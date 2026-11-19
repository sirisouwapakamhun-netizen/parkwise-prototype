// GET /api/line/login?state=<ค่าสุ่มจากหน้าเว็บ>
// เริ่ม LINE Login v2.1: จำ state + nonce ไว้ในคุกกี้ HttpOnly แล้วพาไปหน้า access.line.me
// LINE_CHANNEL_ID อ่านจาก Vercel Environment Variables
const { origin, query, randomHex, redirect, backToApp } = require("../_lib/http");

module.exports = (req, res) => {
  const channelId = process.env.LINE_CHANNEL_ID;
  const state = String(query(req).state || "");
  if (!channelId || !/^[a-f0-9]{16,64}$/.test(state)) return backToApp(res, "login_error", "line");

  const nonce = randomHex(16);
  const params = new URLSearchParams({
    response_type: "code",
    client_id: channelId,
    redirect_uri: origin(req) + "/api/line/callback",
    state: state,
    scope: "profile openid email",
    nonce: nonce
  });
  const cookie = "pw_line=" + state + "." + nonce + "; Path=/api/line; HttpOnly; Secure; SameSite=Lax; Max-Age=600";
  redirect(res, "https://access.line.me/oauth2/v2.1/authorize?" + params.toString(), 302, { "Set-Cookie": cookie });
};
