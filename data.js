/* =====================================================================
 * ParkWise — data.js
 * ข้อมูลทั้งหมดของแอปอยู่ในไฟล์นี้ไฟล์เดียว (แก้ตรงนี้ แอปจะเปลี่ยนตาม)
 *
 * กฎเรื่องข้อมูล (สำคัญที่สุด)
 *   source: "real"      = ค้นเจอจากเว็บจริง ต้องมี url (ลิงก์) + checked (วันที่ค้น YYYY-MM-DD)
 *   source: "simulated" = ข้อมูลจำลองเพื่อสาธิต (แอปจะขึ้นป้าย "ค่าประมาณ" / "ข้อมูลจำลอง")
 *   ห้ามแต่งข้อมูลแล้วใส่ source: "real"
 *   ถ้าค้นไม่เจอ ให้ใช้ "simulated" และเขียน note ว่าค้นที่ไหนแล้วไม่เจอ
 *
 * วิธีใส่ที่มา: ค่า real ใช้ ...REAL.<ชื่อแหล่ง> (ด้านล่าง) ซึ่งจะเติม
 *   source:"real", sourceName, url, checked ให้อัตโนมัติ
 *   ค่า simulated ใช้ ...SIM แล้วเขียน note อธิบายว่าประมาณจากอะไร
 * ตารางสรุปทุกค่า → DATA_SOURCES.md
 * ===================================================================== */
(function () {
  "use strict";

  // วันที่ทีมค้นข้อมูลจากเว็บ (ใช้เป็นค่า checked ของทุกค่า real)
  var CHECKED = "2026-11-19";

  // ---------- ทะเบียนแหล่งข้อมูลจริง ----------
  // sourceName = ชื่อที่โชว์ในแอป ("ที่มา: [sourceName] · ตรวจเมื่อ [checked]")
  // published  = วันที่บทความเผยแพร่ (ถ้ามี) — ใช้บอกความสดของข้อมูล
  var REAL = {
    thairath_parking: { source: "real", sourceName: "ไทยรัฐออนไลน์", published: "2025-12-11", checked: CHECKED,
      url: "https://www.thairath.co.th/lifestyle/life/2832989" },
    insurverse_parking: { source: "real", sourceName: "Insurverse", published: "2025-02-28", checked: CHECKED,
      url: "https://insurverse.co.th/lifestyle/sanam-luang-parking-guide/" },
    carro_parking: { source: "real", sourceName: "Carro", published: "2022-08-08", checked: CHECKED,
      url: "https://th.carro.co/blog/parking-sanam-luang/" },
    wiki_phranakhon: { source: "real", sourceName: "วิกิพีเดีย: เขตพระนคร", published: null, checked: CHECKED,
      url: "https://th.wikipedia.org/wiki/%E0%B9%80%E0%B8%82%E0%B8%95%E0%B8%9E%E0%B8%A3%E0%B8%B0%E0%B8%99%E0%B8%84%E0%B8%A3" },
    thairath_close_1031: { source: "real", sourceName: "ไทยรัฐออนไลน์ (อ้างประกาศ บช.น.)", published: "2026-10-30", checked: CHECKED,
      url: "https://www.thairath.co.th/news/local/2969308" },
    thaipbs_close_1115: { source: "real", sourceName: "Thai PBS (อ้างประกาศ บช.น.)", published: "2026-11-15", checked: CHECKED,
      url: "https://www.thaipbs.or.th/news/content/572745" },
    thaipbs_schedule: { source: "real", sourceName: "Thai PBS", published: "2026-10-31", checked: CHECKED,
      url: "https://www.thaipbs.or.th/news/content/571965" },
    thairath_1125: { source: "real", sourceName: "ไทยรัฐออนไลน์", published: "2026-11-17", checked: CHECKED,
      url: "https://www.thairath.co.th/news/royal/2972924" }
  };
  var SIM = { source: "simulated" };

  /* ---------- ลานจอดรถ ----------
   * id          รหัสลาน (ห้ามซ้ำ ใช้อ้างในปฏิทินปิดพื้นที่/ประวัติ)
   * name        ชื่อเต็ม · short = ชื่อย่อใช้ในตาราง/หมุด
   * kind        ประเภทลาน (คำบรรยายสั้นใต้ชื่อ)
   * mapsQuery   คำค้นที่ใช้เปิด Google Maps ตอนกด "นำทาง" (ถ้าพาไปผิดที่ ให้แก้คำค้นตรงนี้)
   * map         พิกัดบนแผนที่ในแอป (แผนที่เป็นภาพจำลอง ไม่ใช่ GPS) x 0–358, y 0–290
   * walk        เวลาเดินไป มธ. ท่าพระจันทร์ (นาที) + ระยะ (เมตร)
   * hours       เวลาเปิด–ปิด แยก weekday (จ.–ศ.) / weekend (ส.–อา.) · "24h" = เปิด 24 ชม.
   *             · null = ไม่เปิดให้บุคคลทั่วไป
   * access      "public" = ใครก็จอดได้ · "restricted" = จำกัดสิทธิ์ (แอปแสดง ⛔ และไม่แนะนำ)
   * price       กติกาค่าจอด (แอปคำนวณจากตรงนี้)
   *               firstHours/firstBaht = กี่ชั่วโมงแรก คิดรวมกี่บาท
   *               perHourAfter         = ชั่วโมงถัดไปคิดชั่วโมงละ
   *               flatAfter            = ถ้าเกินชั่วโมงแรก คิดเหมาจ่าย (แทน perHourAfter)
   *               text                 = ข้อความแสดงในแอป
   *             · price.value = null แปลว่าไม่ทราบราคา
   * payment     วิธีชำระเงิน
   * overnight   จอดข้ามคืนได้ไหม (value: true/false/null) + text
   * notes       หมายเหตุที่แสดงในหน้ารายละเอียด
   */
  var lots = [
    {
      id: "wat-mahathat", name: "วัดมหาธาตุ", short: "มหาธาตุ", kind: "ลานจอดในวัด · ติด มธ.",
      mapsQuery: "ลานจอดรถ วัดมหาธาตุยุวราชรังสฤษฎิ์ กรุงเทพ",
      map: { x: 127, y: 166, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง วางตามแผนที่จริงโดยประมาณ" },
      walk: { minutes: 4, meters: 250, ...SIM, note: "ประมาณจากแผนที่ ไปประตูท่าพระจันทร์ ยังไม่ได้วัดจริง" },
      hours: { weekday: "24h", weekend: "24h", text: "เปิด 24 ชม.", ...REAL.thairath_parking },
      access: { value: "public", ...REAL.thairath_parking },
      price: { firstHours: 1, firstBaht: 20, perHourAfter: 20, text: "ชั่วโมงละ ฿20", ...REAL.thairath_parking,
        note: "Insurverse (28 ก.พ. 68) และ Carro (8 ส.ค. 65) ระบุตรงกัน ฿20/ชม." },
      payment: { text: "เงินสด", ...SIM, note: "ไม่พบข้อมูลวิธีชำระในแหล่งที่ค้น (ไทยรัฐ, Insurverse, Carro) → ค่าประมาณ" },
      overnight: { value: null, text: "น่าจะได้ (เปิด 24 ชม.)", ...SIM, note: "แหล่งข้อมูลบอกแค่เปิด 24 ชม. ไม่ได้ยืนยันเรื่องจอดค้างคืน" },
      notes: ["วิกิพีเดียแนะนำให้คนที่ขับรถมา มธ. ท่าพระจันทร์ จอดที่วัดมหาธาตุแล้วเดินเข้าประตูท่าพระจันทร์"]
    },
    {
      id: "tha-maharaj", name: "ท่ามหาราช", short: "ท่ามหาราช", kind: "อาคารจอดรถ · ริมแม่น้ำ",
      mapsQuery: "ท่ามหาราช กรุงเทพ",
      map: { x: 65, y: 178, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง" },
      walk: { minutes: 6, meters: 450, ...SIM, note: "ประมาณจากแผนที่ ยังไม่ได้วัดจริง" },
      hours: { weekday: ["06:00", "22:00"], weekend: ["06:00", "22:00"], text: "06:00–22:00", ...REAL.thairath_parking,
        note: "เว็บรีวิวท่องเที่ยวบางแห่งระบุเวลาร้านค้า 10:00–21:00 แต่ใช้เวลาของลานจอดตามไทยรัฐ" },
      access: { value: "public", ...REAL.thairath_parking },
      price: { firstHours: 2, firstBaht: 20, perHourAfter: 40, text: "15 นาทีแรกฟรี · 2 ชม.แรก ฿20 · ชม.ต่อไป ฿40 · หลังเที่ยงคืน ฿100/ชม.", ...REAL.thairath_parking,
        note: "Insurverse ระบุอัตราเดียวกัน" },
      payment: { text: "เงินสด", ...SIM, note: "ไม่พบข้อมูลวิธีชำระ → ค่าประมาณ" },
      overnight: { value: false, text: "ไม่แนะนำ · หลังเที่ยงคืนคิด ฿100/ชม.", ...REAL.thairath_parking },
      notes: []
    },
    {
      id: "sanam-luang", name: "ลานจอดรถสนามหลวง", short: "สนามหลวง", kind: "ลานจอดกลางแจ้ง · จอดฟรี",
      mapsQuery: "ลานจอดรถ สนามหลวง กรุงเทพ",
      map: { x: 225, y: 150, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง" },
      walk: { minutes: 6, meters: 450, ...SIM, note: "ประมาณจากแผนที่ ยังไม่ได้วัดจริง" },
      hours: { weekday: ["07:00", "18:00"], weekend: ["06:00", "18:00"], text: "จ.–ศ. 07:00–18:00 · ส.–อา. 06:00–18:00", ...REAL.thairath_parking,
        note: "Insurverse ระบุเวลาเดียวกัน · ช่วงพระราชพิธีปี 2569 พื้นที่สนามหลวงใช้จัดพระเมรุมาศ ยังไม่พบประกาศว่าลานเปิดตามปกติหรือไม่" },
      access: { value: "public", ...REAL.thairath_parking },
      price: { firstHours: 24, firstBaht: 0, perHourAfter: 0, text: "จอดฟรี", ...REAL.thairath_parking,
        note: "บางแหล่งเก่า (Carro 2565) ไม่ได้ระบุ · มีกระทู้เก่าบอก ฿20/ชม. แต่ใช้ข้อมูลล่าสุดของไทยรัฐ" },
      payment: { text: "ไม่มีค่าจอด", ...REAL.thairath_parking },
      overnight: { value: false, text: "ไม่ได้ · ปิด 18:00", ...REAL.thairath_parking },
      notes: ["สนามหลวงมักปิดเมื่อมีพระราชพิธีหรืองานใหญ่ ตรวจปฏิทินปิดพื้นที่ก่อนไป"]
    },
    {
      id: "navy-club", name: "ราชนาวีสโมสร", short: "ราชนาวี", kind: "ลานจอด · ใกล้ท่าช้าง",
      mapsQuery: "ราชนาวีสโมสร กรุงเทพ",
      map: { x: 65, y: 254, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง" },
      walk: { minutes: 10, meters: 800, ...SIM, note: "ประมาณจากแผนที่ ยังไม่ได้วัดจริง" },
      hours: { weekday: ["06:00", "22:00"], weekend: ["06:00", "22:00"], text: "06:00–22:00", ...REAL.thairath_parking },
      access: { value: "public", ...REAL.thairath_parking },
      price: { firstHours: 3, firstBaht: 30, flatAfter: 100, text: "3 ชม.แรก ฿30 · 4 ชม.ขึ้นไป เหมา ฿100", ...REAL.thairath_parking,
        note: "แหล่งเขียนว่า 'จอด 4 ชั่วโมง เหมา 100 บาท' ทีมตีความว่าเกิน 3 ชม. คิดเหมา ฿100 · Carro (2565) ระบุต่างออกไป (ชม.แรก ฿30 ต่อไป ฿20) ใช้ข้อมูลใหม่กว่า" },
      payment: { text: "เงินสด", ...SIM, note: "ไม่พบข้อมูลวิธีชำระ → ค่าประมาณ" },
      overnight: { value: false, text: "ไม่ได้ · ปิด 22:00", ...REAL.thairath_parking },
      notes: []
    },
    {
      id: "wat-chana", name: "วัดชนะสงคราม", short: "ชนะสงคราม", kind: "ลานจอดในวัด · บางลำพู",
      mapsQuery: "วัดชนะสงครามราชวรมหาวิหาร กรุงเทพ",
      map: { x: 222, y: 24, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง" },
      walk: { minutes: 15, meters: 1200, ...SIM, note: "ประมาณจากแผนที่ ยังไม่ได้วัดจริง" },
      hours: { weekday: ["06:00", "22:00"], weekend: ["06:00", "22:00"], text: "06:00–22:00", ...REAL.insurverse_parking },
      access: { value: "public", ...REAL.insurverse_parking },
      price: { firstHours: 1, firstBaht: 10, perHourAfter: 10, text: "ชั่วโมงละ ฿10", ...REAL.insurverse_parking,
        note: "พบใน Insurverse แหล่งเดียว (ไทยรัฐไม่ได้กล่าวถึง)" },
      payment: { text: "เงินสด", ...SIM, note: "ไม่พบข้อมูลวิธีชำระ → ค่าประมาณ" },
      overnight: { value: false, text: "ไม่ได้ · ปิด 22:00", ...REAL.insurverse_parking },
      notes: []
    },
    {
      id: "tu", name: "ที่จอดใน มธ. ท่าพระจันทร์", short: "มธ.", kind: "ใต้ดินฝั่งประตูท่าพระจันทร์ / รอบสนามฟุตบอล",
      mapsQuery: "มหาวิทยาลัยธรรมศาสตร์ ท่าพระจันทร์",
      map: { x: 74, y: 86, ...SIM, note: "ตำแหน่งบนแผนที่จำลอง" },
      walk: { minutes: 0, meters: 0, ...SIM, note: "อยู่ในมหาวิทยาลัย" },
      // ไม่พบแหล่งทางการของ มธ. → simulated ทั้งหมด (ที่พบมีแค่วิกิพีเดีย ซึ่งไม่ใช่ประกาศทางการ)
      hours: { weekday: null, weekend: null, text: "เฉพาะบุคลากร (ยังไม่ยืนยัน)", ...SIM, note: "ไม่พบเวลาเปิดจากแหล่งทางการ" },
      access: { value: "restricted", text: "ข้อมูลยังไม่ยืนยัน · เท่าที่พบ จอดได้เฉพาะบุคลากร", ...SIM,
        note: "เท่าที่พบมีแค่วิกิพีเดีย (หน้า มหาวิทยาลัยธรรมศาสตร์ หัวข้อการเดินทาง) ระบุว่านอกจากบุคลากร ไม่อนุญาตรถของนักศึกษา/บุคคลภายนอกในเวลาปกติ · ค้นเว็บ มธ. แล้วไม่พบประกาศทางการ จึงยังไม่ยืนยัน" },
      price: { value: null, text: "ไม่ทราบ", ...SIM, note: "ค้นเว็บ มธ. และเว็บรวมที่จอด (thailand-parking.com เข้าไม่ได้ 503) ไม่พบอัตราค่าจอด" },
      payment: { text: "ไม่ทราบ", ...SIM, note: "ไม่พบข้อมูล" },
      overnight: { value: false, text: "ไม่ได้ (ยังไม่ยืนยัน)", ...SIM, note: "อนุมานจากข้อมูลที่ยังไม่ยืนยันข้างต้น" },
      notes: ["ถ้ามหาวิทยาลัยประกาศเปิดให้จอดในวันพิเศษ ผู้ใช้กด “แจ้งข้อมูลผิด” เพื่ออัปเดตได้"]
    }
  ];

  /* ---------- ความหนาแน่นรายชั่วโมง (0–100) ----------
   * ข้อมูลจำลองทั้งหมด (ไม่ได้มาจาก Google และไม่ได้นับจริง)
   * แต่ละลานมี 7 วัน (mon..sun) × 24 ค่า = เวลา 00:00, 01:00, … 23:00
   * ช่วง 23:00–05:00 เป็นค่าต่ำ (คนน้อย) ยกเว้นวัดชนะสงคราม (ย่านข้าวสาร) ที่คึกคักช่วงดึก โดยเฉพาะคืนวันศุกร์/เสาร์
   * เกณฑ์สถานะ (ใช้ทั้งแอป): < 40 = 🟢 น่าจะว่าง · 40–69 = 🟡 ลุ้น · ≥ 70 = 🔴 น่าจะเต็ม
   * สมมติฐานที่ใช้สร้าง → README หัวข้อ "สมมติฐานของข้อมูลจำลอง"
   */
  var densityMeta = { ...SIM, firstHour: 0, lastHour: 23,
    label: "ⓘ ข้อมูลจำลองเพื่อสาธิต อิงรูปแบบจากผลสำรวจผู้ใช้ · ระบบจริงจะใช้ความคึกคักย้อนหลังของ Google",
    shortLabel: "ⓘ สถานะเป็นข้อมูลจำลอง" };
  var density = {
    //            00  01  02  03  04  05  06  07  08  09  10  11  12  13  14  15  16  17  18  19  20  21  22  23
    "wat-mahathat": {
      mon: [  7,   6,   5,   4,   5,   9,  13,  22,  52,  83,  55,  49,  75,  55,  42,  43,  35,  24,  20,  17,  13,  12,  16,  10],
      tue: [  7,   6,   5,   4,   5,   9,  12,  19,  52,  78,  55,  52,  74,  57,  40,  46,  39,  26,  15,  18,  18,  15,  18,  11],
      wed: [  7,   6,   5,   4,   5,   9,  16,  19,  50,  82,  57,  51,  70,  54,  43,  47,  36,  28,  20,  15,  13,  18,  16,  10],
      thu: [  7,   6,   5,   4,   5,   9,  16,  22,  50,  79,  56,  50,  70,  52,  43,  48,  39,  28,  21,  18,  14,  14,  16,  10],
      fri: [  9,   7,   6,   5,   5,   9,  17,  18,  51,  83,  54,  52,  75,  57,  39,  47,  40,  36,  23,  24,  23,  22,  23,  14],
      sat: [  9,   7,   6,   5,   5,   9,  20,  21,  34,  48,  71,  76,  69,  52,  28,  19,  15,  18,  14,  15,  15,  16,  18,  11],
      sun: [  7,   6,   5,   4,   5,   9,  15,  24,  28,  51,  71,  77,  67,  46,  34,  18,  14,  18,  18,  18,  15,  15,  15,   9]
    },
    "tha-maharaj": {
      mon: [  5,   4,   3,   3,   4,   6,  11,  11,  40,  67,  39,  32,  55,  48,  20,   9,  15,  32,  54,  51,  33,  18,  11,   7],
      tue: [  5,   4,   3,   3,   4,   6,  10,  12,  40,  65,  39,  32,  58,  50,  22,  11,  18,  33,  49,  51,  29,  20,   8,   5],
      wed: [  5,   4,   3,   3,   4,   6,  11,  10,  37,  65,  37,  30,  60,  49,  21,  12,  19,  30,  50,  51,  35,  18,  10,   6],
      thu: [  5,   4,   3,   3,   4,   6,  11,  15,  39,  63,  42,  31,  55,  48,  22,  10,  19,  31,  49,  53,  31,  15,   9,   5],
      fri: [  8,   6,   4,   3,   4,   6,   9,  15,  34,  68,  43,  30,  55,  47,  19,  14,  16,  42,  59,  60,  38,  23,  20,  12],
      sat: [  8,   6,   4,   3,   4,   6,  15,  18,  18,  25,  39,  55,  71,  79,  70,  55,  47,  59,  71,  70,  47,  24,  21,  13],
      sun: [  5,   4,   3,   3,   4,   6,  18,  19,  17,  22,  40,  56,  71,  75,  68,  54,  50,  60,  72,  70,  45,  26,  17,  10]
    },
    "sanam-luang": {
      mon: [  4,   3,   3,   3,   4,   7,  12,  14,  21,  34,  47,  66,  67,  52,  31,  15,  10,  13,   8,  12,   7,   9,  13,   8],
      tue: [  4,   3,   3,   3,   4,   7,   9,  11,  21,  32,  51,  63,  66,  50,  33,  19,  11,  11,   7,   9,  11,  10,  13,   8],
      wed: [  4,   3,   3,   3,   4,   7,   9,  14,  19,  32,  49,  65,  66,  52,  31,  18,  13,  12,   8,  10,  11,   7,   9,   5],
      thu: [  4,   3,   3,   3,   4,   7,   8,  11,  15,  30,  50,  65,  63,  51,  29,  17,  10,   8,  13,  11,   8,   8,  12,   7],
      fri: [  6,   4,   3,   3,   4,   8,  13,  10,  15,  29,  48,  64,  63,  47,  34,  20,  12,  15,  20,  20,  15,  20,  20,  12],
      sat: [  6,   4,   3,   3,   4,   8,  20,  24,  30,  54,  70,  85,  87,  69,  48,  32,  22,  14,  17,  18,  13,  17,  17,  10],
      sun: [  4,   3,   3,   3,   4,   7,  14,  25,  35,  53,  69,  82,  83,  68,  48,  36,  23,  20,  17,  14,  18,  16,  14,   8]
    },
    "navy-club": {
      mon: [  4,   3,   3,   3,   4,   7,  11,  18,  31,  51,  65,  66,  50,  33,  20,  15,   9,  12,   9,  12,  11,  11,   7,   4],
      tue: [  4,   3,   3,   3,   4,   7,  16,  22,  34,  50,  62,  64,  51,  30,  18,  16,  13,  10,  11,  13,   7,  12,   7,   4],
      wed: [  4,   3,   3,   3,   4,   7,  16,  19,  29,  48,  62,  61,  52,  33,  21,  10,  14,  11,  10,   8,   9,   7,   7,   4],
      thu: [  4,   3,   3,   3,   4,   7,  10,  19,  33,  49,  65,  61,  51,  34,  17,  11,   9,   8,  10,  13,   9,  13,  13,   8],
      fri: [  5,   4,   3,   3,   4,   8,  15,  18,  33,  48,  60,  64,  51,  34,  17,  12,  11,  17,  18,  15,  20,  16,  21,  13],
      sat: [  5,   4,   3,   3,   4,   8,  20,  25,  39,  63,  80,  88,  76,  59,  41,  24,  21,  17,  16,  12,  16,  15,  12,   7],
      sun: [  4,   3,   3,   3,   4,   7,  16,  25,  43,  63,  81,  84,  78,  57,  43,  29,  22,  13,  16,  17,  14,  16,  17,  10]
    },
    "wat-chana": {
      mon: [ 18,  12,   8,   5,   4,   5,  14,  14,  31,  39,  27,  14,  10,  10,  12,  12,  22,  40,  61,  68,  64,  43,  26,  24],
      tue: [ 18,  12,   8,   5,   4,   5,  10,  18,  30,  35,  29,  14,  12,  12,  11,  15,  26,  41,  64,  67,  60,  45,  21,  24],
      wed: [ 18,  12,   8,   5,   4,   5,  11,  15,  28,  41,  26,  14,  12,  13,  14,  12,  23,  45,  62,  68,  60,  42,  25,  24],
      thu: [ 18,  12,   8,   5,   4,   5,  11,  17,  26,  37,  30,  16,  12,  13,  11,  17,  21,  41,  60,  68,  62,  42,  22,  24],
      fri: [ 30,  22,  14,   8,   5,   5,  10,  17,  27,  35,  26,  16,  12,  11,   9,  17,  23,  49,  69,  75,  69,  49,  35,  38],
      sat: [ 30,  22,  14,   8,   5,   5,  19,  18,  22,  27,  37,  45,  50,  48,  39,  31,  27,  37,  52,  72,  82,  76,  50,  38],
      sun: [ 18,  12,   8,   5,   4,   5,  13,  17,  21,  29,  35,  48,  50,  44,  38,  30,  27,  33,  53,  72,  84,  77,  53,  24]
    },
    "tu": {
      mon: [  3,   3,   3,   3,   3,   5,  18,  40,  64,  79,  86,  62,  48,  44,  42,  32,  20,  10,  11,   9,  13,  12,  13,   8],
      tue: [  3,   3,   3,   3,   3,   5,  22,  38,  65,  81,  81,  67,  50,  45,  46,  34,  18,  13,  14,   9,  12,  12,   8,   5],
      wed: [  3,   3,   3,   3,   3,   5,  21,  41,  59,  83,  85,  66,  48,  43,  44,  33,  23,  14,  13,  10,   9,  10,  11,   7],
      thu: [  3,   3,   3,   3,   3,   5,  19,  39,  62,  85,  82,  62,  51,  46,  45,  36,  21,  11,  12,  10,   9,  12,  11,   7],
      fri: [  3,   3,   3,   3,   3,   4,  24,  36,  62,  79,  80,  63,  50,  46,  42,  34,  24,  18,  20,  15,  18,  15,  17,  10],
      sat: [  3,   3,   3,   3,   3,   4,   8,  15,  21,  26,  29,  27,  19,  15,   8,   4,   7,   5,   3,   3,   4,   5,   7,   4],
      sun: [  3,   3,   3,   3,   3,   5,  11,  14,  22,  24,  31,  30,  23,  14,   6,   4,   7,   5,   8,   7,   5,   3,   3,   4]
    }
  };

  /* ---------- ปฏิทินปิดพื้นที่ ----------
   * date        วันที่ (YYYY-MM-DD) · ถ้าเป็นรายการตัวอย่างใช้ dayOffset แทน (0 = วันนี้, 1 = พรุ่งนี้)
   *             เพื่อให้เดโมได้ทุกวันที่เปิดแอป
   * start/end   เวลาเริ่ม–สิ้นสุด · timeSource บอกว่าเวลานี้จริงหรือคาดการณ์
   * type        "ลานปิด" / "ปิดถนน" / "มีงาน"
   * title       ชื่อประกาศสั้น ๆ · area = บริเวณ · roads = ถนนที่ปิด
   * closedLots  ลานที่ปิด/เข้าไม่ได้ · busierLots = ลานที่จะแน่นขึ้น 1 ระดับ
   * impact      ที่มาของ closedLots/busierLots (ประกาศจริงไม่ได้ระบุลานจอด ทีมอนุมานจากถนนที่ปิด → simulated)
   * urgent      true = ประกาศด่วน (ส่งทันที) · cancelled = true = ยกเลิกแล้ว
   * source      real/simulated ของตัวประกาศ (+ url, checked ถ้า real)
   */
  var IMPACT_SIM = { source: "simulated", note: "ประกาศไม่ได้ระบุลานจอด ทีมอนุมานจากรายชื่อถนนที่ปิด" };
  var ROADS_AM = ["ถ.หน้าหับเผย", "ถ.หลักเมือง", "ถ.มหาราช", "ถ.ท้ายวัง", "ถ.เชตุพน", "ถ.เศรษฐการ", "ถ.พระพิพิธ", "ถ.สนามไชย",
    "ถ.ราชดำเนินใน", "ถ.พระจันทร์", "ถ.หน้าพระธาตุ", "ถ.หน้าพระลาน", "ถ.ราชินี", "ถ.เจริญกรุง (วงเวียน นรด.–แยกสะพานมอญ)", "ถ.กัลยาณไมตรี", "ซ.สราญรมย์"];
  var ROADS_PM = ["ถ.หน้าหับเผย", "ถ.หลักเมือง", "ถ.ท้ายวัง", "ถ.สนามไชย", "ถ.ราชดำเนินใน", "ถ.ราชดำเนินกลาง (ขาเข้า)", "ถ.หน้าพระธาตุ", "ถ.หน้าพระลาน",
    "ถ.ราชินี", "ถ.สมเด็จพระปิ่นเกล้า (ขาเข้า)", "ถ.เจริญกรุง (วงเวียน นรด.–แยกสะพานมอญ)", "ถ.กัลยาณไมตรี", "ซ.สราญรมย์", "ถ.ดินสอ", "ถ.พระสุเมรุ", "ถ.อัษฎางค์"];

  var closures = [
    // ----- ประกาศจริง (ผ่านมาแล้ว) -----
    { id: "c-1031-am", date: "2026-10-31", start: "06:30", end: "12:00", timeSource: "real", type: "ปิดถนน",
      title: "ซ้อมริ้วขบวนพระบรมราชอิสริยยศ (ริ้วที่ 1–3)", area: "รอบพระบรมมหาราชวังและท้องสนามหลวง", roads: ROADS_AM,
      closedLots: ["sanam-luang", "wat-mahathat", "tha-maharaj", "navy-club"], busierLots: ["wat-chana"], impact: IMPACT_SIM,
      ...REAL.thairath_close_1031 },
    { id: "c-1031-pm", date: "2026-10-31", start: "15:30", end: "19:30", timeSource: "real", type: "ปิดถนน",
      title: "ซ้อมริ้วขบวนพระบรมราชอิสริยยศ (ริ้วที่ 6)", area: "สนามหลวง–ราชดำเนิน–ถ.หน้าพระลาน", roads: ROADS_PM,
      closedLots: ["sanam-luang"], busierLots: ["wat-mahathat", "tha-maharaj", "navy-club"], impact: IMPACT_SIM,
      ...REAL.thairath_close_1031 },
    { id: "c-1115-am", date: "2026-11-15", start: "06:30", end: "12:00", timeSource: "real", type: "ปิดถนน",
      title: "ซ้อมริ้วขบวนพระบรมราชอิสริยยศ (ริ้วที่ 1–3)", area: "รอบพระบรมมหาราชวังและท้องสนามหลวง", roads: ROADS_AM,
      closedLots: ["sanam-luang", "wat-mahathat", "tha-maharaj", "navy-club"], busierLots: ["wat-chana"], impact: IMPACT_SIM,
      ...REAL.thaipbs_close_1115 },
    { id: "c-1115-pm", date: "2026-11-15", start: "15:00", end: "20:30", timeSource: "real", type: "ปิดถนน",
      title: "ซ้อมริ้วขบวนพระบรมราชอิสริยยศ (ริ้วที่ 6)", area: "สนามหลวง–ราชดำเนิน–ถ.หน้าพระลาน", roads: ROADS_PM,
      closedLots: ["sanam-luang"], busierLots: ["wat-mahathat", "tha-maharaj", "navy-club"], impact: IMPACT_SIM,
      ...REAL.thaipbs_close_1115 },

    // ----- ประกาศจริง (ล่วงหน้า): วันที่จริง แต่ยังไม่ประกาศเวลา/ถนน → เวลาเป็นค่าคาดการณ์ -----
    { id: "c-1122", date: "2026-11-22", start: "06:30", end: "12:00", timeSource: "simulated", type: "ปิดถนน",
      title: "ซ้อมย่อยริ้วขบวนพระบรมราชอิสริยยศ", area: "รอบพระบรมมหาราชวังและท้องสนามหลวง", roads: ["คาดว่าใกล้เคียงการซ้อม 15 พ.ย."],
      closedLots: ["sanam-luang", "wat-mahathat", "tha-maharaj", "navy-club"], busierLots: ["wat-chana"], impact: IMPACT_SIM,
      note: "Thai PBS ระบุวันซ้อม 22 พ.ย. แต่ยังไม่พบประกาศเวลาและถนน · เวลาที่แสดงคาดตามการซ้อม 15 พ.ย.",
      ...REAL.thaipbs_schedule },
    { id: "c-1125", date: "2026-11-25", start: "16:00", end: "21:00", timeSource: "simulated", type: "มีงาน",
      title: "พระราชพิธียกพระนพปฎลมหาเศวตฉัตร ยอดพระเมรุมาศ (18:00)", area: "ท้องสนามหลวง", roads: [],
      closedLots: ["sanam-luang"], busierLots: ["wat-mahathat", "tha-maharaj", "navy-club"], impact: IMPACT_SIM,
      note: "ไทยรัฐระบุพิธีเวลา 18:00 แต่ไม่ได้ระบุการปิดถนน · ช่วง 16:00–21:00 และลานที่กระทบเป็นค่าคาดการณ์",
      ...REAL.thairath_1125 },
    { id: "c-1206", date: "2026-12-06", start: "06:30", end: "20:30", timeSource: "simulated", type: "ปิดถนน",
      title: "ซ้อมใหญ่ริ้วขบวนพระบรมราชอิสริยยศ", area: "รอบพระบรมมหาราชวังและท้องสนามหลวง", roads: ["รอประกาศจาก บช.น."],
      closedLots: ["sanam-luang", "wat-mahathat", "tha-maharaj", "navy-club"], busierLots: ["wat-chana"], impact: IMPACT_SIM,
      note: "Thai PBS ระบุวันซ้อมใหญ่ 6 ธ.ค. (และ 12 ธ.ค.) · เวลาที่แสดงคาดตามการซ้อมครั้งก่อน",
      ...REAL.thaipbs_schedule },
    { id: "c-1219", date: "2026-12-19", start: "06:00", end: "22:00", timeSource: "simulated", type: "มีงาน",
      title: "พระราชพิธีถวายพระเพลิงพระบรมศพ", area: "ท้องสนามหลวงและโดยรอบ", roads: ["รอประกาศจาก บช.น."],
      closedLots: ["sanam-luang", "wat-mahathat", "tha-maharaj", "navy-club"], busierLots: ["wat-chana"], impact: IMPACT_SIM,
      note: "Thai PBS ระบุพระราชพิธี 16–17 และ 19 ธ.ค. · เวลาปิดและลานที่กระทบเป็นค่าคาดการณ์ ต้องติดตามประกาศทางการ",
      ...REAL.thaipbs_schedule },

    // ----- ประกาศตัวอย่างเพื่อสาธิต (simulated) — วันที่นับจากวันที่เปิดแอป -----
    { id: "demo-tomorrow-road", dayOffset: 1, start: "06:00", end: "12:00", timeSource: "simulated", type: "ปิดถนน",
      title: "ปิด ถ.ราชดำเนินใน และ ถ.หน้าพระธาตุ (ตัวอย่าง)", area: "สนามหลวง", roads: ["ถ.ราชดำเนินใน", "ถ.หน้าพระธาตุ"],
      closedLots: ["sanam-luang"], busierLots: ["wat-mahathat", "tha-maharaj"], impact: SIM,
      ...SIM, note: "ประกาศตัวอย่างเพื่อสาธิต" },
    { id: "demo-tomorrow-event", dayOffset: 1, start: "15:00", end: "19:00", timeSource: "simulated", type: "มีงาน",
      title: "งานกิจกรรมที่ท้องสนามหลวง (ตัวอย่าง)", area: "สนามหลวง", roads: [],
      closedLots: [], busierLots: ["navy-club", "sanam-luang"], impact: SIM,
      ...SIM, note: "ประกาศตัวอย่างเพื่อสาธิต (ใช้สาธิตการรวมหลายประกาศในวันเดียว)" },
    { id: "demo-today-urgent", dayOffset: 0, start: "13:00", end: "15:00", timeSource: "simulated", type: "ลานปิด", urgent: true,
      title: "ลานท่ามหาราชปิดชั่วคราว (ตัวอย่าง)", area: "ท่ามหาราช", roads: [],
      closedLots: ["tha-maharaj"], busierLots: ["wat-mahathat"], impact: SIM,
      ...SIM, note: "ประกาศตัวอย่างเพื่อสาธิตแจ้งเตือนด่วน" },
    { id: "demo-cancelled", dayOffset: 2, start: "07:00", end: "10:00", timeSource: "simulated", type: "ปิดถนน", cancelled: true,
      title: "ปิด ถ.หน้าพระลาน (ตัวอย่าง · ยกเลิกแล้ว)", area: "ถ.หน้าพระลาน", roads: ["ถ.หน้าพระลาน"],
      closedLots: ["sanam-luang"], busierLots: [], impact: SIM,
      ...SIM, note: "ประกาศตัวอย่างเพื่อสาธิตการแจ้งยกเลิก" }
  ];

  /* ---------- สถานที่ (ใช้ในหน้าค้นหา) ----------
   area = เขต · map = ตำแหน่งบนแผนที่จำลองในแอป (ไม่ใช่ GPS)
   source ของแต่ละรายการหมายถึงข้อมูลเขต */
  var places = [
    { name: "มธ. ท่าพระจันทร์", area: "พระนคร, กรุงเทพฯ", map: { x: 124, y: 76 }, ...REAL.wiki_phranakhon },
    { name: "ท่าเรือท่าพระจันทร์", area: "พระนคร, กรุงเทพฯ", map: { x: 40, y: 92 }, ...SIM, note: "หน้าเขตพระนครกล่าวถึงท่าพระจันทร์เป็นชื่อย่าน ไม่ได้ระบุท่าเรือโดยตรง" },
    { name: "ตลาดท่าพระจันทร์", area: "พระนคร, กรุงเทพฯ", map: { x: 70, y: 122 }, ...SIM, note: "เหมือนข้างบน" },
    { name: "วัดมหาธาตุ", area: "พระนคร, กรุงเทพฯ", map: { x: 128, y: 140 }, ...REAL.wiki_phranakhon },
    { name: "พระบรมมหาราชวัง", area: "พระนคร, กรุงเทพฯ", map: { x: 196, y: 266 }, ...REAL.wiki_phranakhon },
    { name: "สนามหลวง", area: "พระนคร, กรุงเทพฯ", map: { x: 225, y: 110 }, ...REAL.wiki_phranakhon }
  ];

  /* ---------- ผู้ใช้ตัวอย่าง (simulated) ----------
   * displayName/handle = ชื่อผู้ใช้ตัวอย่าง · favoritePlace = สถานที่โปรด · regularLot = ที่จอดประจำ · usualTime = เวลาที่ไปประจำ (เช่น เข้าเรียน)
   * ใช้ตัดสินว่าประกาศไหน "กระทบคุณ" (ส่งแจ้งเตือนเฉพาะคนที่ได้รับผลกระทบ)
   */
  var user = { displayName: "น้องพาร์ค", handle: "@parkwise_demo",
    favoritePlace: "มธ. ท่าพระจันทร์", favoriteLabel: "เรียน", usualTime: "09:00", regularLot: "wat-mahathat", ...SIM };

  /* ---------- ประวัติการจอดตัวอย่าง (simulated ทั้งหมด) ----------
   * d = วันที่ · time = เวลา · place = ปลายทาง · lotId = ลาน · hrs = ชั่วโมง · cost = ค่าจอด (คำนวณตามราคาด้านบน)
   * followed = เลือกตามคำแนะนำ AI หรือไม่
   */
  var trips = [
    { d: "18 พ.ย.", time: "08:40", place: "มธ. ท่าพระจันทร์", lotId: "sanam-luang", hrs: 4, cost: 0, followed: true },
    { d: "16 พ.ย.", time: "11:00", place: "ตลาดท่าพระจันทร์", lotId: "tha-maharaj", hrs: 2, cost: 20, followed: true },
    { d: "13 พ.ย.", time: "09:10", place: "มธ. ท่าพระจันทร์", lotId: "wat-mahathat", hrs: 3, cost: 60, followed: false },
    { d: "11 พ.ย.", time: "13:00", place: "มธ. ท่าพระจันทร์", lotId: "tha-maharaj", hrs: 3, cost: 60, followed: true },
    { d: "8 พ.ย.", time: "10:30", place: "วัดมหาธาตุ", lotId: "wat-mahathat", hrs: 2, cost: 40, followed: true },
    { d: "5 พ.ย.", time: "09:00", place: "มธ. ท่าพระจันทร์", lotId: "navy-club", hrs: 3, cost: 30, followed: true },
    { d: "3 พ.ย.", time: "17:30", place: "ท่าเรือท่าพระจันทร์", lotId: "wat-chana", hrs: 2, cost: 20, followed: false }
  ];
  // ค่าใช้จ่ายรวมเดือนก่อน ๆ (simulated) ใช้ในกราฟย้อนหลัง 4 เดือน · เดือนปัจจุบันแอปคำนวณจาก trips
  var monthsHistory = [{ m: "ส.ค.", v: 520 }, { m: "ก.ย.", v: 640 }, { m: "ต.ค.", v: 480 }];
  var currentMonthLabel = { short: "พ.ย.", long: "พฤศจิกายน 2026" };

  // ค่าใช้จ่ายรายเดือนทั้งปี (simulated) ใช้ในแท็บ "ทั้งปี" ของ Plus · เดือนปัจจุบันแอปคำนวณจาก trips
  var yearHistory = { year: 2026, months: [
    { m: "ม.ค.", v: 410 }, { m: "ก.พ.", v: 560 }, { m: "มี.ค.", v: 390 }, { m: "เม.ย.", v: 220 }, { m: "พ.ค.", v: 300 },
    { m: "มิ.ย.", v: 610 }, { m: "ก.ค.", v: 700 }, { m: "ส.ค.", v: 520 }, { m: "ก.ย.", v: 640 }, { m: "ต.ค.", v: 480 }
  ], ...SIM, note: "ตัวอย่างสำหรับเดโม (ส.ค.–ต.ค. ตรงกับ monthsHistory)" };

  /* ---------- โฆษณาและผู้สนับสนุน (simulated ทั้งหมด · ชื่อสมมติ ไม่ใช่แบรนด์จริง) ----------
   * ads      = แบนเนอร์เล็กท้ายหน้าแรก/หน้าเปรียบเทียบ (เฉพาะบัญชีฟรี) หมุนตามวัน
   * sponsor  = ลานจอดผู้สนับสนุน แสดงเป็นการ์ดแยกบนสุด ไม่มีผลต่ออันดับและการ์ด AI
   */
  var ads = [
    { title: "ร้านกาแฟหน้ามอ", text: "ลด 10% เมื่อแสดงแอป ParkWise ที่เคาน์เตอร์", ...SIM },
    { title: "ร้านถ่ายเอกสารริมน้ำ", text: "ปริ้นต์ขาวดำแผ่นละ 50 สตางค์ สำหรับนักศึกษา", ...SIM },
    { title: "ข้าวแกงป้าท่าช้าง", text: "ซื้อครบ 2 จาน แถมน้ำเปล่า 1 ขวด", ...SIM }
  ];
  var sponsor = { name: "ลานจอดรถบ้านริมน้ำ (สมมติ)", displayName: "ลานจอดรถบ้านริมน้ำ", walkMin: 9, priceText: "฿20/ชม.", hoursText: "07:00–20:00",
    offer: "จอดครบ 3 ชม. ฟรีน้ำดื่ม 1 ขวด", ...SIM, note: "ลานสมมติเพื่อสาธิตพื้นที่ผู้สนับสนุน" };

  /* ---------- ช่องทางช่วยเหลือ ---------- */
  var help = {
    trafficHotline: { number: "1197", text: "สายด่วนจราจร บช.น. (24 ชม.)", ...REAL.thaipbs_close_1115 }
  };

  window.PW_DATA = {
    checked: CHECKED, sources: REAL, lots: lots, densityMeta: densityMeta, density: density,
    closures: closures, places: places, user: user, trips: trips,
    monthsHistory: monthsHistory, currentMonthLabel: currentMonthLabel, help: help,
    yearHistory: yearHistory, ads: ads, sponsor: sponsor
  };
})();
