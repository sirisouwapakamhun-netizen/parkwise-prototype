-- =====================================================================
-- ParkWise · Supabase schema
-- วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run
-- รันซ้ำได้ (ใช้ if not exists / or replace / drop ... if exists)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) profiles: 1 แถวต่อผู้ใช้ (id = auth.users.id)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  nickname               text,
  avatar_url             text,
  preference             text not null default 'cheapest'
                         check (preference in ('cheapest', 'least_walk', 'most_available')),
  plus_until             timestamptz,                       -- ParkWise Plus ถึงวันไหน (จ่ายเงินแบบจำลอง)
  notif_permission_asked boolean not null default false,
  setup_done             boolean not null default false,    -- ผ่านขั้น "ตั้งค่าเริ่มต้น" แล้ว (ใช้แยกบัญชี Google ใหม่/เดิม)
  settings               jsonb   not null default '{}'::jsonb, -- การตั้งค่าแจ้งเตือน เวลาเดินทาง ฯลฯ
  created_at             timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2) favorites: สถานที่โปรด
-- ---------------------------------------------------------------------
create table if not exists public.favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_name  text not null,
  label       text,
  arrive_time time,                 -- null = ไม่ได้ตั้งเวลา (แอปใช้ตอนนี้ + 30 นาที)
  weekly      jsonb,                -- ตารางรายสัปดาห์ของ Plus เช่น {"1":"09:00","3":"08:45"} (0 = อาทิตย์)
  regular_lot text,                 -- ที่จอดประจำ (lot id ใน data.js) ถ้ามี
  created_at  timestamptz not null default now()
);
create index if not exists favorites_user_idx on public.favorites (user_id, created_at);

-- ---------------------------------------------------------------------
-- 3) parking_history: ประวัติการจอด (ค่าใช้จ่ายรายเดือน/รายปีคำนวณจากตารางนี้)
-- ---------------------------------------------------------------------
create table if not exists public.parking_history (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lot_id      text not null,
  started_at  timestamptz not null,
  hours       numeric not null check (hours > 0),
  cost        numeric not null default 0 check (cost >= 0),
  place_name  text,                                -- ปลายทางของการจอดครั้งนั้น
  followed_ai boolean not null default false,      -- เลือกตามการ์ด "✦ AI เลือกให้" หรือไม่ (ใช้ในสถิติ)
  created_at  timestamptz not null default now()
);
create index if not exists parking_history_user_idx on public.parking_history (user_id, started_at desc);

-- ---------------------------------------------------------------------
-- 4) status_reports: รายงานสถานะที่จอดจากผู้ใช้
-- ---------------------------------------------------------------------
create table if not exists public.status_reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lot_id     text not null,
  status     text not null check (status in ('available', 'almost_full', 'full', 'road_closed')),
  created_at timestamptz not null default now()
);
create index if not exists status_reports_lot_idx  on public.status_reports (lot_id, created_at desc);
create index if not exists status_reports_user_idx on public.status_reports (user_id, lot_id, created_at desc);

-- ---------------------------------------------------------------------
-- 5) สร้าง profile อัตโนมัติเมื่อมีผู้ใช้ใหม่ (เติมชื่อและรูปจาก Google ถ้ามี)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 6) รายงานสถานะ: เวลาบันทึกใช้เวลาเซิร์ฟเวอร์ และจำกัด 1 รายงานต่อลานต่อ 10 นาที (ต่อผู้ใช้)
--    (ตรวจใน trigger เพราะนโยบาย RLS มองไม่เห็นแถวในตารางนี้ — ห้าม select)
--    รันจาก SQL Editor (auth.uid() = null) ไม่ถูกจำกัด เพื่อให้ seed ตั้งเวลาตัวอย่างได้
-- ---------------------------------------------------------------------
create or replace function public.status_report_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.user_id    := auth.uid();
    new.created_at := now();
    if exists (
      select 1 from public.status_reports r
      where r.user_id = new.user_id
        and r.lot_id  = new.lot_id
        and r.created_at > now() - interval '10 minutes'
    ) then
      raise exception 'report_rate_limited' using errcode = 'P0001',
        hint = 'รายงานลานนี้ได้ 1 ครั้งต่อ 10 นาที';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists status_report_guard on public.status_reports;
create trigger status_report_guard
  before insert on public.status_reports
  for each row execute function public.status_report_guard();

-- ---------------------------------------------------------------------
-- 6b) หน้าสมัคร: อีเมลนี้มีบัญชีที่ใช้งานได้แล้วหรือยัง ("มีบัญชีนี้แล้ว เข้าสู่ระบบ?")
--     นับเฉพาะบัญชีที่ยืนยันอีเมลแล้ว และตั้งรหัสผ่านแล้วหรือเข้าด้วย Google
--     (สมัครค้างไว้ก่อนตั้งรหัสผ่าน = ยังไม่นับ จะสมัครต่อได้) · ตอบแค่ true/false
-- ---------------------------------------------------------------------
create or replace function public.email_registered(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where lower(u.email) = lower(trim(p_email))
      and u.email_confirmed_at is not null
      and (
        coalesce(u.encrypted_password, '') <> ''
        or exists (select 1 from auth.identities i where i.user_id = u.id and i.provider <> 'email')
      )
  );
$$;
revoke all on function public.email_registered(text) from public;
grant execute on function public.email_registered(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7) Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.favorites       enable row level security;
alter table public.parking_history enable row level security;
alter table public.status_reports  enable row level security;

-- ผู้ไม่ได้ล็อกอิน (anon) แตะตารางไม่ได้เลย
revoke all on public.profiles, public.favorites, public.parking_history, public.status_reports from anon;
-- ผู้ล็อกอิน: ให้สิทธิ์ตารางชัด ๆ (โปรเจกต์ที่ปิด "expose new tables" จะไม่ให้สิทธิ์อัตโนมัติ) · แถวไหนเห็นได้ ควบคุมด้วย RLS ด้านล่าง
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.favorites, public.parking_history to authenticated;
grant select, delete on public.profiles to authenticated; -- insert/update ของ profiles ให้ทีละคอลัมน์ (ดู migration 001 ด้านล่าง)

-- profiles: เฉพาะของตัวเอง
drop policy if exists "profiles: own select" on public.profiles;
drop policy if exists "profiles: own insert" on public.profiles;
drop policy if exists "profiles: own update" on public.profiles;
drop policy if exists "profiles: own delete" on public.profiles;
create policy "profiles: own select" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "profiles: own insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "profiles: own update" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: own delete" on public.profiles for delete to authenticated using (auth.uid() = id);

-- favorites: เฉพาะของตัวเอง
drop policy if exists "favorites: own select" on public.favorites;
drop policy if exists "favorites: own insert" on public.favorites;
drop policy if exists "favorites: own update" on public.favorites;
drop policy if exists "favorites: own delete" on public.favorites;
create policy "favorites: own select" on public.favorites for select to authenticated using (auth.uid() = user_id);
create policy "favorites: own insert" on public.favorites for insert to authenticated with check (auth.uid() = user_id);
create policy "favorites: own update" on public.favorites for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "favorites: own delete" on public.favorites for delete to authenticated using (auth.uid() = user_id);

-- parking_history: เฉพาะของตัวเอง
drop policy if exists "history: own select" on public.parking_history;
drop policy if exists "history: own insert" on public.parking_history;
drop policy if exists "history: own update" on public.parking_history;
drop policy if exists "history: own delete" on public.parking_history;
create policy "history: own select" on public.parking_history for select to authenticated using (auth.uid() = user_id);
create policy "history: own insert" on public.parking_history for insert to authenticated with check (auth.uid() = user_id);
create policy "history: own update" on public.parking_history for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "history: own delete" on public.parking_history for delete to authenticated using (auth.uid() = user_id);

-- status_reports: insert ได้เฉพาะผู้ล็อกอิน ในชื่อตัวเอง · ไม่มีนโยบาย select/update/delete = ทำไม่ได้
revoke select, update, delete on public.status_reports from authenticated;
grant insert on public.status_reports to authenticated;
drop policy if exists "reports: insert own" on public.status_reports;
create policy "reports: insert own" on public.status_reports for insert to authenticated with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 8) view สาธารณะ: รายงาน 90 นาทีล่าสุด ไม่มี user_id (อ่านได้ทั้ง anon และ authenticated)
--    view นี้ตั้งใจให้ทำงานด้วยสิทธิ์เจ้าของ (security_invoker = false) เพื่ออ่านข้ามแถวโดยไม่เปิดตารางจริง
--    Supabase Security Advisor จะเตือน "Security Definer View" — เป็นความตั้งใจ (เลือกเฉพาะ 3 คอลัมน์)
-- ---------------------------------------------------------------------
drop view if exists public.recent_status_reports;
create view public.recent_status_reports
with (security_invoker = false) as
  select lot_id, status, created_at
  from public.status_reports
  where created_at > now() - interval '90 minutes';

revoke all on public.recent_status_reports from anon, authenticated;
grant select on public.recent_status_reports to anon, authenticated;

-- ---------------------------------------------------------------------
-- 9) migration 001 (รวมไว้ที่นี่ด้วย · ไฟล์แยก: supabase/migrations/001_restore_features.sql)
-- ---------------------------------------------------------------------
-- profiles: ผ่านขั้นตอนสมัครครบแล้วหรือยัง · เบอร์โทร (บัญชีที่สมัครด้วยเบอร์) · การเดินทางที่กำลังไป (การ์ด "ถึงแล้วใช่ไหม?")
alter table public.profiles add column if not exists onboarded boolean not null default false;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists active_trip jsonb;
create unique index if not exists profiles_phone_key on public.profiles (phone) where phone is not null;
update public.profiles set onboarded = true where setup_done = true and onboarded = false; -- บัญชีเดิมที่ตั้งค่าแล้ว

-- favorites: ใช้เวลาเดินทางประมาณกี่นาที (ไม่บังคับ)
alter table public.favorites add column if not exists travel_minutes int check (travel_minutes between 1 and 600);

-- เวลาเดินทางค่าเดียวทั้งแอปเลิกใช้แล้ว
update public.profiles set settings = settings - 'travelMin' where settings ? 'travelMin';

-- ผู้ใช้แก้คอลัมน์ phone เองไม่ได้ (ตั้งได้จาก Vercel Function ด้วย service role เท่านั้น)
revoke insert, update on public.profiles from authenticated;
grant insert (id, nickname, avatar_url) on public.profiles to authenticated;
grant update (nickname, avatar_url, preference, plus_until, notif_permission_asked, setup_done, onboarded, settings, active_trip) on public.profiles to authenticated;

-- จำกัดการสมัคร/รีเซ็ตด้วยเบอร์: ไม่เกิน 5 ครั้งต่อ IP ต่อชั่วโมง (ใช้จาก Vercel Function ด้วย service role เท่านั้น)
create table if not exists public.phone_auth_attempts (
  id         bigserial primary key,
  ip         text not null,
  kind       text not null check (kind in ('signup', 'reset')),
  created_at timestamptz not null default now()
);
create index if not exists phone_auth_attempts_ip_idx on public.phone_auth_attempts (ip, kind, created_at desc);
alter table public.phone_auth_attempts enable row level security; -- ไม่มีนโยบาย = anon/authenticated แตะไม่ได้
revoke all on public.phone_auth_attempts from anon, authenticated;
grant all on public.phone_auth_attempts to service_role;
grant usage, select on sequence public.phone_auth_attempts_id_seq to service_role;
grant select, update on public.profiles to service_role;

-- ---------------------------------------------------------------------
-- 10) migration 2026-11-20_flow (รวมไว้ที่นี่ด้วย · ไฟล์แยก: supabase/migrations/2026-11-20_flow.sql)
-- ---------------------------------------------------------------------
-- ระยะเวลาจอดที่ใช้ครั้งล่าสุด (ชั่วโมง 1–12 · 0 = ทั้งวัน) และแผนล่าสุดที่กด "ดูที่จอด"
alter table public.profiles add column if not exists last_duration int not null default 3 check (last_duration between 0 and 12);
alter table public.profiles add column if not exists last_plan jsonb;

-- อยากได้ที่จอดแบบไหน ต่อสถานที่โปรด (null = ใช้ของโปรไฟล์)
alter table public.favorites add column if not exists preference text check (preference in ('cheapest', 'least_walk', 'most_available'));

-- "ระยะเวลาจอดเริ่มต้น" ในโปรไฟล์เลิกใช้แล้ว (ถ้าเคยเก็บไว้ใน settings)
update public.profiles set settings = settings - 'defHours' where settings ? 'defHours';

-- ผู้ใช้แก้คอลัมน์ใหม่ของตัวเองได้ (profiles ให้สิทธิ์แก้ทีละคอลัมน์ · RLS ยังจำกัดให้แก้ได้เฉพาะแถวของตัวเอง)
grant update (last_duration, last_plan) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 11) migration 2026-11-21: ลบ profiles.last_plan (เลิกใช้การ์ด "แผนล่าสุด")
-- ---------------------------------------------------------------------
alter table public.profiles drop column if exists last_plan;
