// GET /api/line/callback?code=…&state=…  (Callback URL ที่ลงทะเบียนใน LINE Developers)
// 1) ตรวจ state กับคุกกี้ (กัน CSRF)  2) แลก code เป็น token ด้วย LINE_CHANNEL_ID / LINE_CHANNEL_SECRET
// 3) ตรวจ ID token กับ LINE (ผู้รับ อายุ nonce)  4) ส่งแค่ ชื่อ / รูป / อีเมล(ถ้ามี) / userId กลับหน้าแอป
// access token ไม่ถูกส่งกลับไปที่หน้าเว็บ และไม่ถูกเก็บ
const { origin, query, cookies, same, backToApp } = require("../_lib/http");

const CLEAR = "pw_line=; Path=/api/line; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
const form = (o) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });

module.exports = async (req, res) => {
  const fail = () => backToApp(res, "login_error", "line", { "Set-Cookie": CLEAR });
  const q = query(req);
  if (q.error) return fail(); // ผู้ใช้กดยกเลิก หรือ LINE แจ้ง error

  const [savedState, nonce] = String(cookies(req).pw_line || "").split(".");
  if (!q.code || !same(q.state, savedState) || !nonce) return fail();

  const channelId = process.env.LINE_CHANNEL_ID;
  const channelSecret = process.env.LINE_CHANNEL_SECRET;
  if (!channelId || !channelSecret) return fail();

  try {
    const tokenRes = await fetch("https://api.line.me/oauth2/v2.1/token", form({
      grant_type: "authorization_code", code: q.code, redirect_uri: origin(req) + "/api/line/callback",
      client_id: channelId, client_secret: channelSecret
    }));
    if (!tokenRes.ok) return fail();
    const token = await tokenRes.json();
    if (!token.id_token) return fail();

    // LINE ตรวจลายเซ็น ผู้รับ (client_id) อายุ และ nonce ให้
    const verifyRes = await fetch("https://api.line.me/oauth2/v2.1/verify", form({ id_token: token.id_token, client_id: channelId, nonce: nonce }));
    if (!verifyRes.ok) return fail();
    const idt = await verifyRes.json();
    if (!idt.sub) return fail();

    let name = idt.name || "", picture = idt.picture || "";
    if ((!name || !picture) && token.access_token) {
      const pr = await fetch("https://api.line.me/v2/profile", { headers: { Authorization: "Bearer " + token.access_token } });
      if (pr.ok) { const p = await pr.json(); name = name || p.displayName || ""; picture = picture || p.pictureUrl || ""; }
    }
    // อีเมลมีเฉพาะเมื่อ channel ได้สิทธิ์อีเมลและผู้ใช้ยินยอม · ไม่มีก็ล็อกอินได้ (แอปใช้ userId แทน)
    return backToApp(res, "line", { sub: idt.sub, name: name, picture: picture, email: idt.email || "", state: savedState }, { "Set-Cookie": CLEAR });
  } catch (e) {
    return fail();
  }
};
