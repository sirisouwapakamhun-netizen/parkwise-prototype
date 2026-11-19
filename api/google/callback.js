// POST /api/google/callback  (login_uri ของปุ่ม Google แบบ redirect · ใช้บนมือถือที่ popup อาจถูกบล็อก)
// Google ส่ง credential (ID token) + g_csrf_token มาแบบฟอร์ม
// 1) ตรวจ g_csrf_token ในฟอร์มกับคุกกี้ (double-submit)  2) ให้ Google ตรวจ ID token
// 3) ตรวจผู้รับ ผู้ออก อายุ  4) ส่งแค่ ชื่อ / อีเมล / รูป / nonce กลับหน้าแอป (หน้าแอปเทียบ nonce อีกชั้น)
const { formBody, cookies, same, backToApp } = require("../_lib/http");

// Client ID ไม่ใช่ความลับ (ค่าเดียวกับ config.js) · เปลี่ยนได้ด้วย env GOOGLE_CLIENT_ID
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "583689467856-5jf9llmrl2l0vjr22r48onj9crfbp527.apps.googleusercontent.com";

module.exports = async (req, res) => {
  const fail = () => backToApp(res, "login_error", "google", {}, 303);
  if (req.method !== "POST") return fail();
  try {
    const body = await formBody(req);
    if (!same(body.g_csrf_token, cookies(req).g_csrf_token) || !body.credential) return fail();

    const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(body.credential));
    if (!r.ok) return fail();
    const t = await r.json();
    const issOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
    if (t.aud !== CLIENT_ID || !issOk || !(Number(t.exp) * 1000 > Date.now()) || !t.sub) return fail();

    const verified = t.email_verified === true || t.email_verified === "true";
    return backToApp(res, "google", { sub: t.sub, email: verified ? t.email || "" : "", name: t.name || "", picture: t.picture || "", nonce: t.nonce || "" }, {}, 303);
  } catch (e) {
    return fail();
  }
};
