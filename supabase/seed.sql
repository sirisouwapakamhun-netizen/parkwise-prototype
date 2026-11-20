-- =====================================================================
-- ParkWise · ข้อมูลตัวอย่างสำหรับบัญชีเดโม
-- ก่อนรัน: Authentication → Users → Add user → Create new user
--          อีเมล demo@parkwise.app · รหัสผ่าน parkwise123 · ติ๊ก Auto Confirm User
-- แล้ว SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้ จะล้างของเดโมแล้วใส่ใหม่)
-- ค่าทั้งหมดเป็นข้อมูลตัวอย่าง (ตรงกับที่แอปเคยแสดงในบัญชีเดโม)
-- =====================================================================
do $$
declare
  uid uuid;
begin
  select id into uid from auth.users where email = 'demo@parkwise.app';
  if uid is null then
    raise exception 'ไม่พบ demo@parkwise.app — สร้าง user ในหน้า Authentication → Users ก่อน';
  end if;

  -- โปรไฟล์ (trigger สร้างแถวให้แล้วตอนสร้าง user)
  insert into public.profiles (id) values (uid) on conflict (id) do nothing;
  update public.profiles
     set nickname = 'น้องพาร์ค', preference = 'cheapest', setup_done = true, onboarded = true, active_trip = null,
         notif_permission_asked = true, plus_until = null, settings = '{}'::jsonb
   where id = uid;

  -- สถานที่โปรด: มธ. ท่าพระจันทร์ "เรียน" 09:00 · ที่จอดประจำ วัดมหาธาตุ
  delete from public.favorites where user_id = uid;
  insert into public.favorites (user_id, place_name, label, arrive_time, regular_lot)
  values (uid, 'มธ. ท่าพระจันทร์', 'เรียน', '09:00', 'wat-mahathat');

  -- ประวัติการจอด พ.ย. 2569 (7 ครั้ง)
  delete from public.parking_history where user_id = uid;
  insert into public.parking_history (user_id, lot_id, started_at, hours, cost, place_name, followed_ai) values
    (uid, 'sanam-luang',  '2026-11-18 08:40+07', 4, 0,  'มธ. ท่าพระจันทร์',  true),
    (uid, 'tha-maharaj',  '2026-11-16 11:00+07', 2, 20, 'ตลาดท่าพระจันทร์',  true),
    (uid, 'wat-mahathat', '2026-11-13 09:10+07', 3, 60, 'มธ. ท่าพระจันทร์',  false),
    (uid, 'tha-maharaj',  '2026-11-11 13:00+07', 3, 60, 'มธ. ท่าพระจันทร์',  true),
    (uid, 'wat-mahathat', '2026-11-08 10:30+07', 2, 40, 'วัดมหาธาตุ',        true),
    (uid, 'navy-club',    '2026-11-05 09:00+07', 3, 30, 'มธ. ท่าพระจันทร์',  true),
    (uid, 'wat-chana',    '2026-11-03 17:30+07', 2, 20, 'ท่าเรือท่าพระจันทร์', false);

  -- ค่าใช้จ่ายย้อนหลัง ม.ค.–ต.ค. 2569 (ยอดรวมต่อเดือนเท่ากับกราฟเดิม) · แบ่งเป็น 4 ครั้งต่อเดือน
  insert into public.parking_history (user_id, lot_id, started_at, hours, cost, place_name, followed_ai)
  select uid,
         (array['wat-mahathat', 'tha-maharaj', 'navy-club', 'wat-chana'])[n],
         make_timestamptz(2026, m.mon, 2 + (n - 1) * 7, 9, 0, 0, 'Asia/Bangkok'),
         3,
         case n
           when 1 then floor(m.total * 0.30 / 10) * 10
           when 2 then floor(m.total * 0.25 / 10) * 10
           when 3 then floor(m.total * 0.25 / 10) * 10
           else m.total - floor(m.total * 0.30 / 10) * 10 - 2 * floor(m.total * 0.25 / 10) * 10
         end,
         'มธ. ท่าพระจันทร์',
         n <> 3
  from (values (1, 410), (2, 560), (3, 390), (4, 220), (5, 300), (6, 610),
               (7, 700), (8, 520), (9, 640), (10, 480)) as m(mon, total)
  cross join generate_series(1, 4) as n;

  -- รายงานสถานะตัวอย่าง (แสดงในแอป 90 นาทีหลังรันไฟล์นี้)
  delete from public.status_reports where user_id = uid;
  insert into public.status_reports (user_id, lot_id, status, created_at) values
    (uid, 'wat-mahathat', 'almost_full', now() - interval '12 minutes'),
    (uid, 'sanam-luang',  'available',   now() - interval '35 minutes');
end;
$$;

-- ตรวจผล
select
  (select count(*) from public.favorites       f join auth.users u on u.id = f.user_id where u.email = 'demo@parkwise.app') as favorites,
  (select count(*) from public.parking_history h join auth.users u on u.id = h.user_id where u.email = 'demo@parkwise.app') as history_rows,
  (select count(*) from public.recent_status_reports) as recent_reports;
