-- =====================================================================
-- ParkWise · migration 001: ขั้นตอนสมัครครบ · เบอร์โทร (จำลอง) · การเดินทางที่กำลังไป · เวลาเดินทางต่อสถานที่โปรด
-- วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้)
-- (schema.sql รวมทุกอย่างในไฟล์นี้แล้ว · โปรเจกต์ที่รัน schema.sql ไปแล้วรันไฟล์นี้เพิ่มไฟล์เดียว)
-- =====================================================================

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
