// POST /api/delete-account  · Authorization: Bearer <access token ของผู้ใช้>
// 1) ถาม Supabase ว่า token นี้เป็นของใคร (ตรวจ JWT)  2) บัญชีเดโมลบไม่ได้
// 3) ลบผู้ใช้ด้วย SUPABASE_SERVICE_ROLE_KEY (Vercel Environment Variables เท่านั้น) → ข้อมูลทุกตารางถูกลบตาม (on delete cascade)
// ไม่ log token หรือ key ใด ๆ

// ค่าที่ไม่ใช่ความลับ (เหมือน config.js) · เปลี่ยนได้ด้วย env SUPABASE_URL / SUPABASE_ANON_KEY
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://vpquzzqynczmnwealpuq.supabase.co").replace(/\/$/, "");
const ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_35R8RilF7LQ0naedvMMZjw_L9BhtTQ3";
const DEMO_EMAIL = "demo@parkwise.app";

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!serviceKey) return send(res, 500, { error: "server_not_configured" });

  const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  if (!m) return send(res, 401, { error: "no_token" });

  try {
    // ตรวจ token กับ Supabase Auth (หมดอายุ/ปลอม → 401)
    const who = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: ANON_KEY, Authorization: "Bearer " + m[1] } });
    if (!who.ok) return send(res, 401, { error: "invalid_token" });
    const user = await who.json();
    if (!user || !user.id) return send(res, 401, { error: "invalid_token" });
    if (String(user.email || "").toLowerCase() === DEMO_EMAIL) return send(res, 403, { error: "demo_account" });

    // ลบด้วยสิทธิ์ผู้ดูแล (ฝั่งเซิร์ฟเวอร์เท่านั้น)
    // key แบบใหม่ (sb_secret_…) ส่งใน apikey อย่างเดียว · service_role แบบเดิม (JWT) ส่งทั้ง apikey และ Authorization
    const adminHeaders = /^sb_secret_/.test(serviceKey) ? { apikey: serviceKey } : { apikey: serviceKey, Authorization: "Bearer " + serviceKey };
    const del = await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + encodeURIComponent(user.id), { method: "DELETE", headers: adminHeaders });
    if (!del.ok) return send(res, 502, { error: "delete_failed" });
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 502, { error: "upstream_error" });
  }
};
