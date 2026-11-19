// ตัวช่วยร่วมของ Vercel Functions (โฟลเดอร์ที่ขึ้นต้นด้วย _ ไม่ถูกเปิดเป็น URL)
// ไม่มีการเก็บข้อมูลผู้ใช้ และไม่ log ค่า secret / token ใด ๆ
const crypto = require("crypto");

// โดเมนของแอป (ต้องตรงกับ Callback URL ที่ลงทะเบียนไว้)
function origin(req) {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, "");
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (/^localhost(:\d+)?$/.test(host) ? "http" : "https");
  return proto + "://" + host;
}

function query(req) {
  if (req.query) return req.query;
  const out = {};
  new URL(req.url, "http://x").searchParams.forEach((v, k) => { out[k] = v; });
  return out;
}

function cookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

// body แบบ application/x-www-form-urlencoded (Google ส่ง credential มาแบบนี้)
async function formBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = typeof req.body === "string" ? req.body : "";
  if (!raw) raw = await new Promise((resolve) => { let d = ""; req.on("data", (c) => { d += c; }); req.on("end", () => resolve(d)); req.on("error", () => resolve("")); });
  const out = {};
  new URLSearchParams(raw).forEach((v, k) => { out[k] = v; });
  return out;
}

function randomHex(n) { return crypto.randomBytes(n).toString("hex"); }

// เทียบค่าแบบเวลาคงที่ (กันเดาค่า state ทีละตัว)
function same(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

function redirect(res, location, status, extraHeaders) {
  res.statusCode = status || 302;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  Object.entries(extraHeaders || {}).forEach(([k, v]) => res.setHeader(k, v));
  res.end();
}

// ส่งโปรไฟล์กลับหน้าแอปทาง URL fragment (ไม่ถูกส่งไปที่เซิร์ฟเวอร์ ไม่อยู่ใน log)
function backToApp(res, key, data, extraHeaders, status) {
  const frag = key === "login_error" ? "login_error=" + encodeURIComponent(data) : key + "=" + Buffer.from(JSON.stringify(data)).toString("base64url");
  redirect(res, "/#" + frag, status, extraHeaders);
}

module.exports = { origin, query, cookies, formBody, randomHex, same, redirect, backToApp };
