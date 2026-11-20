// ตัวช่วยร่วมของ Vercel Functions (โฟลเดอร์ขึ้นต้นด้วย _ ไม่ถูกเปิดเป็น URL)
// service role key อ่านจาก env SUPABASE_SERVICE_ROLE_KEY เท่านั้น · ไม่ log key / token / รหัสผ่าน
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://vpquzzqynczmnwealpuq.supabase.co").replace(/\/$/, "");
const ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_35R8RilF7LQ0naedvMMZjw_L9BhtTQ3";
const DEMO_EMAIL = "demo@parkwise.app";
const PHONE_DOMAIN = "phone.parkwise.local";
const MOCK_OTP = "123456"; // OTP จำลองของเบอร์โทร (prototype · ระบุใน README เท่านั้น)

function serviceKey() { return String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim().replace(/^["']|["']$/g, ""); } // ตัดช่องว่าง/ขึ้นบรรทัด/เครื่องหมายคำพูดที่ติดมาตอนวาง
// ชนิดของ key (ไม่ใช่ค่า) ใช้บอกปัญหาตอนตั้งค่าผิด: sb_secret / sb_publishable / jwt:<role>
function keyKind() {
  const k = serviceKey();
  if (!k) return "empty";
  if (/^sb_secret_/.test(k)) return "sb_secret";
  if (/^sb_publishable_/.test(k)) return "sb_publishable";
  if (/^eyJ/.test(k)) { try { return "jwt:" + JSON.parse(Buffer.from(k.split(".")[1], "base64url").toString()).role; } catch (e) { return "jwt:?"; } }
  return "other";
}
// key แบบใหม่ (sb_secret_…) ส่งใน apikey อย่างเดียว · service_role แบบเดิม (JWT) ส่งทั้งสองหัว
function adminHeaders(extra) {
  const k = serviceKey();
  const h = /^sb_secret_/.test(k) ? { apikey: k } : { apikey: k, Authorization: "Bearer " + k };
  return Object.assign(h, extra || {});
}
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
async function jsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) raw = await new Promise((resolve) => { let d = ""; req.on("data", (c) => { d += c; }); req.on("end", () => resolve(d)); req.on("error", () => resolve("")); });
  try { return JSON.parse(raw || "{}"); } catch (e) { return {}; }
}
// เบอร์ไทย 10 หลัก (06/08/09) หรือ +66 → "0812345678" · ไม่ถูกรูปแบบ → null
function normPhone(raw) {
  let d = String(raw || "").replace(/[\s-]/g, "");
  if (/^\+66\d{9}$/.test(d)) d = "0" + d.slice(3);
  return /^0[689]\d{8}$/.test(d) ? d : null;
}
function phoneKey(p) { return "66" + p.slice(1); }                  // 0812345678 → 66812345678
function phoneEmail(p) { return phoneKey(p) + "@" + PHONE_DOMAIN; } // อีเมลแทน (ไม่แสดงในแอป)
function clientIp(req) { return String(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "unknown").split(",")[0].trim(); }

async function rest(path, opts) {
  return fetch(SUPABASE_URL + "/rest/v1/" + path, Object.assign({}, opts, { headers: adminHeaders(Object.assign({ "Content-Type": "application/json" }, (opts && opts.headers) || {})) }));
}
// จำกัด 5 ครั้งต่อ IP ต่อชั่วโมง (นับทั้งที่สำเร็จและไม่สำเร็จ)
async function rateLimited(ip, kind) {
  const since = new Date(Date.now() - 3600e3).toISOString();
  const r = await rest("phone_auth_attempts?select=id&ip=eq." + encodeURIComponent(ip) + "&kind=eq." + kind + "&created_at=gte." + encodeURIComponent(since));
  if (!r.ok) throw new Error("attempts_read_failed:" + r.status);
  const rows = await r.json();
  if (rows.length >= 5) return true;
  const w = await rest("phone_auth_attempts", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ip: ip, kind: kind }) });
  if (!w.ok) throw new Error("attempts_write_failed:" + w.status);
  return false;
}
async function profileByPhone(key) {
  const r = await rest("profiles?select=id&phone=eq." + encodeURIComponent(key));
  if (!r.ok) throw new Error("profile_read_failed:" + r.status);
  const rows = await r.json();
  return rows[0] || null;
}
function admin(path, opts) {
  return fetch(SUPABASE_URL + "/auth/v1/admin/" + path, Object.assign({}, opts, { headers: adminHeaders({ "Content-Type": "application/json" }) }));
}

module.exports = { keyKind, SUPABASE_URL, ANON_KEY, DEMO_EMAIL, MOCK_OTP, serviceKey, adminHeaders, send, jsonBody, normPhone, phoneKey, phoneEmail, clientIp, rest, rateLimited, profileByPhone, admin };
