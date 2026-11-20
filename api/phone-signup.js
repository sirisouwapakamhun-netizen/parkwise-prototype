// POST /api/phone-signup  { phone, otp, password }
// สมัครด้วยเบอร์โทร (prototype: OTP จำลอง ไม่ส่ง SMS จริง)
// สร้างผู้ใช้ใน Supabase ด้วยอีเมลแทน 66xxxxxxxxx@phone.parkwise.local + รหัสผ่าน (ยืนยันแล้ว) และเก็บเบอร์ใน profiles.phone
// จำกัด 5 ครั้งต่อ IP ต่อชั่วโมง · ใช้ SUPABASE_SERVICE_ROLE_KEY จาก env
const S = require("./_lib/supa");

module.exports = async (req, res) => {
  if (req.method !== "POST") return S.send(res, 405, { error: "method_not_allowed" });
  if (!S.serviceKey()) return S.send(res, 500, { error: "server_not_configured" });
  const b = await S.jsonBody(req);
  const phone = S.normPhone(b.phone);
  if (!phone) return S.send(res, 400, { error: "bad_phone" });
  if (String(b.otp || "") !== S.MOCK_OTP) return S.send(res, 400, { error: "bad_otp" });
  if (String(b.password || "").length < 8) return S.send(res, 400, { error: "weak_password" });
  try {
    if (await S.rateLimited(S.clientIp(req), "signup")) return S.send(res, 429, { error: "rate_limited" });
    const key = S.phoneKey(phone);
    if (await S.profileByPhone(key)) return S.send(res, 409, { error: "exists" });
    const cr = await S.admin("users", { method: "POST", body: JSON.stringify({ email: S.phoneEmail(phone), password: String(b.password), email_confirm: true, user_metadata: { phone: key } }) });
    if (cr.status === 422 || cr.status === 409) return S.send(res, 409, { error: "exists" });
    if (!cr.ok) return S.send(res, 502, { error: "create_failed" });
    const user = await cr.json();
    const up = await S.rest("profiles?id=eq." + encodeURIComponent(user.id), { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ phone: key }) });
    if (!up.ok) return S.send(res, 502, { error: "profile_failed" });
    return S.send(res, 200, { ok: true });
  } catch (e) {
    return S.send(res, 502, { error: "upstream_error", stage: String((e && e.message) || "").slice(0, 60), key: S.keyKind() }); // ขั้นที่ล้มเหลว + HTTP status (ไม่มีข้อมูลลับ)
  }
};
