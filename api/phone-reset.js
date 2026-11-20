// POST /api/phone-reset  { phone, otp, password }
// ลืมรหัสผ่านของบัญชีที่สมัครด้วยเบอร์ (prototype: OTP จำลอง) → ตั้งรหัสใหม่ด้วย service role
// ห้ามรีเซ็ตบัญชีเดโม · จำกัด 5 ครั้งต่อ IP ต่อชั่วโมง
// หมายเหตุ: OTP จำลองแปลว่าใครรู้เบอร์ก็ตั้งรหัสใหม่ได้ — ใช้กับ prototype เท่านั้น ต้องเปลี่ยนเป็น SMS จริงก่อนใช้งานจริง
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
    if (await S.rateLimited(S.clientIp(req), "reset")) return S.send(res, 429, { error: "rate_limited" });
    const prof = await S.profileByPhone(S.phoneKey(phone));
    if (!prof) return S.send(res, 404, { error: "not_found" });
    const u = await S.admin("users/" + encodeURIComponent(prof.id), { method: "GET" });
    if (!u.ok) return S.send(res, 502, { error: "lookup_failed" });
    const user = await u.json();
    if (String(user.email || "").toLowerCase() === S.DEMO_EMAIL) return S.send(res, 403, { error: "demo_account" });
    const up = await S.admin("users/" + encodeURIComponent(prof.id), { method: "PUT", body: JSON.stringify({ password: String(b.password) }) });
    if (!up.ok) return S.send(res, 502, { error: "update_failed" });
    return S.send(res, 200, { ok: true });
  } catch (e) {
    return S.send(res, 502, { error: "upstream_error", stage: String((e && e.message) || "").slice(0, 60), key: S.keyKind() }); // ขั้นที่ล้มเหลว + HTTP status (ไม่มีข้อมูลลับ)
  }
};
