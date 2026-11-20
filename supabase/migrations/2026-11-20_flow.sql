-- =====================================================================
-- ParkWise · migration 2026-11-20_flow: ถามวัน/เวลา/ระยะเวลาจอดทุกครั้ง · แผนล่าสุด · ความชอบต่อสถานที่โปรด
-- วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้)
-- =====================================================================

-- ระยะเวลาจอดที่ใช้ครั้งล่าสุด (ชั่วโมง 1–12 · 0 = ทั้งวัน) และแผนล่าสุดที่กด "ดูที่จอด"
alter table public.profiles add column if not exists last_duration int not null default 3 check (last_duration between 0 and 12);
alter table public.profiles add column if not exists last_plan jsonb;

-- อยากได้ที่จอดแบบไหน ต่อสถานที่โปรด (null = ใช้ของโปรไฟล์)
alter table public.favorites add column if not exists preference text check (preference in ('cheapest', 'least_walk', 'most_available'));

-- "ระยะเวลาจอดเริ่มต้น" ในโปรไฟล์เลิกใช้แล้ว (ถ้าเคยเก็บไว้ใน settings)
update public.profiles set settings = settings - 'defHours' where settings ? 'defHours';

-- ผู้ใช้แก้คอลัมน์ใหม่ของตัวเองได้ (profiles ให้สิทธิ์แก้ทีละคอลัมน์ · RLS ยังจำกัดให้แก้ได้เฉพาะแถวของตัวเอง)
grant update (last_duration, last_plan) on public.profiles to authenticated;
