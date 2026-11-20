-- =====================================================================
-- ParkWise · migration 2026-11-21: เลิกใช้การ์ด "แผนล่าสุด" → ลบ profiles.last_plan
-- วิธีใช้: Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้ · แอปไม่ได้อ่าน/เขียนคอลัมน์นี้แล้ว)
-- =====================================================================
alter table public.profiles drop column if exists last_plan;
