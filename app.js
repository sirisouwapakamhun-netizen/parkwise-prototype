/* =====================================================================
 * ParkWise — app.js : ตรรกะของแอป
 * ข้อมูลทั้งหมดมาจาก data.js (window.PW_DATA) — ไม่ต้องแก้ไฟล์นี้เวลาเปลี่ยนข้อมูล
 * หน้าจอ (HTML) อยู่ใน index.html <template id="tpl"> ใช้ {{ชื่อ}} อ้างค่าที่ renderVals() คืนมา
 * ===================================================================== */

/* ---------- ฐานของ component (จากต้นแบบเดิม) ---------- */
function DCLogic() { this.props = {}; this.state = null; this._h = null; }
DCLogic.prototype.setState = function (p) {
  this.state = Object.assign({}, this.state || {}, p);
  if (this._h) this._h(p);
};
var ext = function (a, b, c) { return Object.assign({}, a, b, c); };

/* ---------- ตัวช่วยเรื่องข้อมูล ---------- */
var PW = (function () {
  var D = window.PW_DATA;
  var TH_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
  var TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  var DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var FIRST = D.densityMeta.firstHour, LAST = D.densityMeta.lastHour;
  var HOURS = [];
  for (var h = FIRST; h <= LAST; h++) HOURS.push(h);

  // สถานะ 3 ระดับ + ปิด — ใช้เกณฑ์เดียวกันทั้งแอป (สี + ไอคอน + คำ เสมอ)
  var LEVELS = [
    { icon: "🟢", word: "น่าจะว่าง", bg: "#DDF2EA", fg: "#1B6E52", bar: "#2E9E7A" },
    { icon: "🟡", word: "ลุ้น", bg: "#FFF3D1", fg: "#6B4E00", bar: "#F2C14E" },
    { icon: "🔴", word: "น่าจะเต็ม", bg: "#FDE3EB", fg: "#9E2A4D", bar: "#E0587F" },
    { icon: "⛔", word: "ปิด", bg: "#EEF2F7", fg: "#475467", bar: "#98A2B3" }
  ];
  var CLOSED = 3;
  function levelOf(v) { return v < 40 ? 0 : v < 70 ? 1 : 2; }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function hhmm(h) { return pad(h) + ":00"; }
  function toMin(s) { var p = s.split(":"); return +p[0] * 60 + +p[1]; }
  function minToStr(m) { return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function thDate(d) { return TH_DAYS[d.getDay()] + " " + d.getDate() + " " + TH_MONTHS[d.getMonth()]; }
  function thYmd(s) { var p = s.split("-"); return +p[2] + " " + TH_MONTHS[+p[1] - 1] + " " + (+p[0] + 543); }
  function isWeekend(d) { var w = d.getDay(); return w === 0 || w === 6; }
  function nowHour() { var h = new Date().getHours(); return Math.min(LAST, Math.max(FIRST, h)); }

  function lotById(id) { return D.lots.filter(function (l) { return l.id === id; })[0]; }
  // ไอคอนประจำสถานที่จอด (แทนเลขลำดับ) · ไม่อยู่ใน map → 🅿️
  var LOT_ICON = { "wat-mahathat": "🛕", "tha-maharaj": "🛍️", "sanam-luang": "🌳", "navy-club": "⚓", "wat-chana": "🪷", "tu": "🎓" };
  // วงกลมไอคอน: พื้นสีสถานะอ่อน (~15%) + ขอบสีสถานะ · ⛔ ปิด = เทา + ไอคอนจาง · aria-label = ชื่อ + สถานะ
  function badge(lot, st) {
    var closed = !st || st.closed, L = LEVELS[closed ? CLOSED : st.idx];
    return {
      icon: LOT_ICON[lot.id] || "🅿️",
      iconBg: closed ? "#EEF2F7" : L.bar + "26", iconBorder: closed ? "#98A2B3" : L.bar, iconOp: closed ? "0.5" : "1",
      iconAria: lot.name + " · " + (closed ? (st && st.short ? st.short : "⛔ ปิด") : L.icon + " " + L.word)
    };
  }
  function lotNo(lot) { for (var i = 0; i < D.lots.length; i++) if (D.lots[i].id === lot.id) return i + 1; return 0; }
  // สีวงกลมเลขลาน/หมุด = สีตามสถานะ (คู่กับไอคอนและคำเสมอ)
  function stColor(idx) { return [LEVELS[idx].bar, idx === 1 ? "#5C4400" : "#FFFFFF"]; }

  // ช่วงเวลาเปิดของวันนั้น เป็นนาที [เปิด, ปิด] · null = ไม่เปิดให้บุคคลทั่วไป
  function hoursRange(lot, date) {
    var h = isWeekend(date) ? lot.hours.weekend : lot.hours.weekday;
    if (h == null) return null;
    if (h === "24h") return [0, 24 * 60];
    return [toMin(h[0]), toMin(h[1])];
  }
  function hoursText(lot, date) {
    var r = hoursRange(lot, date);
    if (!r) return lot.hours.text;
    if (r[0] === 0 && r[1] === 1440) return "เปิด 24 ชม.";
    return minToStr(r[0]) + "–" + minToStr(r[1]);
  }
  function densityAt(lot, date, hour) { return D.density[lot.id][DAY_KEYS[date.getDay()]][Math.floor(hour) - FIRST]; }

  // ค่าจอดตามกติกาใน data.js · null = ไม่ทราบราคา
  function cost(lot, hrs) {
    var p = lot.price;
    if (p.value === null) return null;
    if (hrs <= p.firstHours) return p.firstBaht;
    if (p.flatAfter != null) return p.flatAfter;
    return p.firstBaht + (hrs - p.firstHours) * p.perHourAfter;
  }
  function money(v) { return v === null ? "ไม่ทราบราคา" : v === 0 ? "ฟรี" : "฿" + v; }
  // ที่มาของข้อมูล (real/simulated) เก็บไว้ใน data.js และ DATA_SOURCES.md เท่านั้น ไม่แสดงในแอป

  return {
    D: D, HOURS: HOURS, LEVELS: LEVELS, CLOSED: CLOSED, levelOf: levelOf, hhmm: hhmm, toMin: toMin, minToStr: minToStr,
    today: today, addDays: addDays, ymd: ymd, thDate: thDate, thYmd: thYmd, isWeekend: isWeekend, nowHour: nowHour,
    lotById: lotById, lotNo: lotNo, stColor: stColor, hoursRange: hoursRange, hoursText: hoursText,
    densityAt: densityAt, cost: cost, money: money, badge: badge
  };
})();

/* ---------- 3. บัญชีและข้อมูล: Supabase ----------
 * Cloud  = เชื่อม Supabase (supabase-js จาก CDN) — ล็อกอิน · โหลด/บันทึกข้อมูลบัญชี · รายงานสถานะ · ลบบัญชี
 * Store  = สถานะในเครื่อง (ผ่าน onboarding · โหมดดูก่อน · ถามสิทธิ์แจ้งเตือน) + การ์ด "ถึงแล้วใช่ไหม?" ต่อบัญชี
 * บัญชีที่เข้าอยู่ถูกโหลดมาเป็นวัตถุเดียว (acct) ให้หน้าจอใช้เหมือนเดิม · Store.save() ส่งเฉพาะส่วนที่เปลี่ยนขึ้น Supabase
 * localStorage ห่อ try/catch ทุกครั้ง · ไม่มี service_role key หรือ secret ในหน้าเว็บ
 */
var Cloud = (function () {
  var CFG = window.PW_CONFIG || {};
  var sb = null;
  try {
    if (window.supabase && CFG.supabaseUrl && CFG.supabaseAnonKey) {
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "parkwise.auth" }
      });
    }
  } catch (e) { sb = null; }
  var NET = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
  var TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  var TO_PREF = { money: "cheapest", walk: "least_walk", avail: "most_available" };
  var FROM_PREF = { cheapest: "money", least_walk: "walk", most_available: "avail" };
  var REPORT = {
    available: { icon: "🟢", word: "ว่าง" }, almost_full: { icon: "🟡", word: "เกือบเต็ม" },
    full: { icon: "🔴", word: "เต็ม" }, road_closed: { icon: "⛔", word: "ถนนปิด" }
  };

  // ทุกคำขอมีเวลาจำกัด → เน็ตหลุดแล้วขึ้นข้อความ ไม่ค้าง
  function timeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms || 15000); })]);
  }
  async function call(p, ms) { var r = await timeout(p, ms); if (r && r.error) throw r.error; return r ? r.data : null; }
  function uuid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    var b = new Uint8Array(16); try { crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  // ข้อความผิดพลาดภาษาไทย
  function errText(e) {
    var m = String((e && e.message) || ""), code = String((e && e.code) || ""), st = e && e.status;
    if (!e || m === "timeout" || /fetch|network|load failed/i.test(m) || (e && e.name === "AuthRetryableFetchError")) return NET;
    if (/report_rate_limited/.test(m)) return "รายงานสถานที่จอดนี้ได้ 1 ครั้งต่อ 10 นาที";
    if (code === "exists") return "มีบัญชีนี้แล้ว";
    if (code === "rate_limited") return "สมัครหรือขอตั้งรหัสบ่อยเกินไป รอ 1 ชั่วโมงแล้วลองใหม่";
    if (code === "not_found") return "ไม่พบบัญชีของเบอร์นี้ ตรวจเบอร์อีกครั้ง หรือสมัครสมาชิก";
    if (code === "demo_account") return "บัญชีเดโมตั้งรหัสใหม่ไม่ได้";
    if (code === "bad_otp") return "รหัสไม่ถูกต้องหรือหมดอายุ ลองอีกครั้ง";
    if (code === "server_not_configured" || code === "upstream_error" || code === "create_failed") return "ระบบยังสมัครด้วยเบอร์ไม่ได้ตอนนี้ ลองอีกครั้ง";
    if (code === "invalid_credentials" || /invalid login credentials/i.test(m)) return "อีเมลหรือรหัสผ่านไม่ถูกต้อง ลองอีกครั้งหรือกด “ลืมรหัสผ่าน?”";
    if (code === "email_not_confirmed" || /email not confirmed/i.test(m)) return "ยังไม่ได้ยืนยันอีเมล กด “สมัครสมาชิก” ด้วยอีเมลนี้เพื่อรับรหัสยืนยันอีกครั้ง";
    if (st === 429 || /rate.?limit|security purposes|too many/i.test(m + " " + code)) return "ส่งรหัสบ่อยเกินไป รอสักครู่แล้วลองใหม่";
    if (code === "otp_expired" || /token has expired|invalid/i.test(m)) return "รหัสไม่ถูกต้องหรือหมดอายุ ลองอีกครั้ง";
    if (code === "weak_password") return "รหัสผ่านง่ายเกินไป ลองตั้งให้ยาวขึ้น";
    if (code === "same_password") return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม";
    if (code === "email_address_not_authorized" || /not authorized/i.test(m)) return "ตอนนี้ระบบส่งอีเมลไปที่อีเมลนี้ไม่ได้ ลองอีเมลอื่น";
    return "เกิดข้อผิดพลาด ลองอีกครั้ง";
  }

  // ---------- แปลงแถวในฐานข้อมูล ↔ บัญชีในแอป ----------
  function monthKey(d) { return d.getFullYear() * 12 + d.getMonth(); }
  function tripOf(r, now) {
    var d = new Date(r.started_at);
    var same = d.toDateString() === now.toDateString();
    return {
      dbId: r.id, startedAt: r.started_at, d: same ? "วันนี้" : d.getDate() + " " + TH_M[d.getMonth()],
      time: ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2),
      place: r.place_name || "", lotId: r.lot_id, hrs: Number(r.hours), cost: Number(r.cost), followed: !!r.followed_ai
    };
  }
  function build(user, prof, favRows, histRows, notifs) {
    var now = new Date(), cur = monthKey(now);
    var settings = (prof && prof.settings) || {};
    var until = prof && prof.plus_until ? new Date(prof.plus_until) : null;
    var byMonth = {};
    histRows.forEach(function (r) { var k = monthKey(new Date(r.started_at)); byMonth[k] = (byMonth[k] || 0) + Number(r.cost); });
    var hasPast = Object.keys(byMonth).some(function (k) { return +k < cur; });
    var months3 = [];
    if (hasPast) for (var i = 3; i >= 1; i--) { var k = cur - i; months3.push({ m: TH_M[((k % 12) + 12) % 12], v: byMonth[k] || 0 }); }
    var yearMonths = [], y0 = now.getFullYear() * 12;
    if (Object.keys(byMonth).some(function (k) { return +k >= y0 && +k < cur; })) for (var k2 = y0; k2 < cur; k2++) yearMonths.push({ m: TH_M[k2 - y0], v: byMonth[k2] || 0 });
    var email = (user.email || "").toLowerCase();
    var providers = (user.app_metadata && user.app_metadata.providers) || [];
    return {
      uid: user.id, id: email, email: email, demo: email === Store.DEMO_ID,
      nickname: (prof && prof.nickname) || "", picture: (prof && prof.avatar_url) || "",
      setupDone: !!(prof && prof.setup_done), notifAsked: !!(prof && prof.notif_permission_asked),
      onboarded: !!(prof && prof.onboarded), pwSet: !!settings.pwSet,
      phone: (prof && prof.phone) || "", viaPhone: /@phone\.parkwise\.local$/.test(email),
      activeTrip: (prof && prof.active_trip) || null,
      lastDuration: prof && prof.last_duration != null ? prof.last_duration : 3,
      viaGoogle: providers.indexOf("google") !== -1, hasPassword: providers.indexOf("email") !== -1,
      prefs: { sort: FROM_PREF[prof && prof.preference] || "money", notif: settings.notif || {} },
      plus: until && until > now ? Object.assign({ plan: "monthly", method: "card", startedAt: Date.now(), trialEnds: until.getTime() }, settings.plus || {}) : null,
      favorites: favRows.map(function (r) {
        var f = { id: r.id, place: r.place_name, label: r.label || "", time: r.arrive_time ? String(r.arrive_time).slice(0, 5) : null };
        if (r.weekly) f.weekly = r.weekly;
        if (r.regular_lot) f.regularLot = r.regular_lot;
        if (r.travel_minutes) f.travelMinutes = r.travel_minutes;
        if (r.preference && FROM_PREF[r.preference]) f.pref = FROM_PREF[r.preference];
        return f;
      }),
      trips: histRows.filter(function (r) { return monthKey(new Date(r.started_at)) === cur; }).map(function (r) { return tripOf(r, now); }),
      monthsHistory: months3, yearHistory: { year: now.getFullYear(), months: yearMonths },
      notifs: notifs
    };
  }
  function plusUntil(p) {
    if (!p) return null;
    var base = p.trialEnds || Date.now();
    return new Date(base + (p.plan === "yearly" ? 365 : 30) * 864e5).toISOString(); // ทดลองฟรี 7 วัน + รอบที่จ่าย (จำลอง)
  }
  function rowsOf(a) {
    var favs = {};
    a.favorites.forEach(function (f) {
      favs[f.id] = { place_name: f.place, label: f.label || null, arrive_time: f.time || null, weekly: f.weekly && Object.keys(f.weekly).length ? f.weekly : null, regular_lot: f.regularLot || null, travel_minutes: f.travelMinutes || null, preference: TO_PREF[f.pref] || null };
    });
    return {
      profile: {
        nickname: a.nickname || null, preference: TO_PREF[a.prefs.sort] || "cheapest",
        settings: { notif: a.prefs.notif || {}, plus: a.plus || null, pwSet: !!a.pwSet },
        plus_until: plusUntil(a.plus), notif_permission_asked: !!a.notifAsked, setup_done: !!a.setupDone,
        onboarded: !!a.onboarded, active_trip: a.activeTrip || null,
        last_duration: a.lastDuration != null ? a.lastDuration : 3
      },
      favs: favs
    };
  }

  // ---------- บันทึกเฉพาะส่วนที่เปลี่ยน (ทีละคำขอ ตามลำดับ) ----------
  var current = null, snap = null, chain = Promise.resolve(), onError = function () {};
  var J = JSON.stringify;
  function setCurrent(a) { current = a; snap = a ? JSON.parse(J(rowsOf(a))) : null; }
  async function push(a) {
    if (!sb || !a || a !== current) return;
    var now = rowsOf(a);
    if (J(now.profile) !== J(snap.profile)) {
      await call(sb.from("profiles").update(now.profile).eq("id", a.uid));
      snap.profile = JSON.parse(J(now.profile)); // เก็บสำเนา (ไม่ใช่ตัวเดียวกับในแอป) เพื่อให้เห็นการแก้ในที่เดิมครั้งต่อไป
    }
    var ids = Object.keys(now.favs);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], row = now.favs[id];
      if (!snap.favs[id]) await call(sb.from("favorites").insert(Object.assign({ id: id, user_id: a.uid }, row)));
      else if (J(row) !== J(snap.favs[id])) await call(sb.from("favorites").update(row).eq("id", id));
      else continue;
      snap.favs[id] = JSON.parse(J(row));
    }
    var gone = Object.keys(snap.favs).filter(function (id) { return !now.favs[id]; });
    for (var g = 0; g < gone.length; g++) { await call(sb.from("favorites").delete().eq("id", gone[g])); delete snap.favs[gone[g]]; }
    var fresh = a.trips.filter(function (t) { return !t.dbId; });
    for (var t = 0; t < fresh.length; t++) {
      var tr = fresh[t], tid = uuid(), at = tr.startedAt || new Date().toISOString();
      await call(sb.from("parking_history").insert({ id: tid, user_id: a.uid, lot_id: tr.lotId, started_at: at, hours: tr.hrs, cost: tr.cost || 0, place_name: tr.place || null, followed_ai: !!tr.followed }));
      tr.dbId = tid; tr.startedAt = at;
    }
  }
  function sync(a) { chain = chain.then(function () { return push(a); }).catch(function (e) { onError(errText(e)); }); return chain; }

  // ---------- รายงานสถานะจากผู้ใช้ (view: ไม่มีข้อมูลว่าใครรายงาน) ----------
  var reports = {};
  async function loadReports() {
    if (!sb) return reports;
    var rows = await call(sb.from("recent_status_reports").select("lot_id,status,created_at").order("created_at", { ascending: false }), 10000);
    var next = {};
    (rows || []).forEach(function (r) { if (!next[r.lot_id]) next[r.lot_id] = { status: r.status, at: new Date(r.created_at).getTime() }; });
    reports = next;
    return reports;
  }
  function reportLine(lotId) {
    var r = reports[lotId];
    if (!r || !REPORT[r.status]) return "";
    var mins = Math.floor((Date.now() - r.at) / 60000);
    if (mins > 90) return "";
    return REPORT[r.status].icon + " มีผู้ใช้รายงานว่า" + REPORT[r.status].word + " · " + (mins < 1 ? "เมื่อสักครู่" : mins + " นาทีที่แล้ว");
  }

  function takeUrlError() {
    var q = new URLSearchParams(location.search), h = new URLSearchParams((location.hash || "").replace(/^#/, ""));
    var err = q.get("error") || h.get("error") || q.get("error_code") || h.get("error_code");
    if (err) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    return err || null;
  }

  return {
    enabled: !!sb, NET: NET, errText: errText, uuid: uuid, REPORT: REPORT, reportLine: reportLine, takeUrlError: takeUrlError,
    onError: function (f) { onError = f; },
    sync: sync, setCurrent: setCurrent,
    // บัญชีที่ล็อกอินค้างไว้ (session ของ Supabase)
    currentUser: async function () { if (!sb) return null; var d = await call(sb.auth.getSession(), 10000); return d && d.session ? d.session.user : null; },
    load: async function (user, notifs) {
      var res = await Promise.all([
        call(sb.from("profiles").select("*").eq("id", user.id).maybeSingle()),
        call(sb.from("favorites").select("*").order("created_at", { ascending: true })),
        call(sb.from("parking_history").select("*").order("started_at", { ascending: false }))
      ]);
      var prof = res[0];
      if (!prof) { await call(sb.from("profiles").insert({ id: user.id })); prof = { id: user.id }; }
      return build(user, prof, res[1] || [], res[2] || [], notifs);
    },
    signInPassword: async function (email, pw) { var d = await call(sb.auth.signInWithPassword({ email: email, password: pw })); return d.user; },
    emailRegistered: function (email) { return call(sb.rpc("email_registered", { p_email: email })); },
    sendSignupOtp: function (email) { return call(sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } })); },
    sendResetOtp: function (email) { return call(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    verify: async function (email, token, type) { var d = await call(sb.auth.verifyOtp({ email: email, token: token, type: type })); return d.user; },
    setPassword: async function (pw) { var d = await call(sb.auth.updateUser({ password: pw })); return d.user; },
    google: function () { return call(sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } })); },
    signOut: async function () { setCurrent(null); if (sb) { try { await timeout(sb.auth.signOut({ scope: "local" }), 5000); } catch (e) {} } },
    report: async function (lotId, status) {
      await call(sb.from("status_reports").insert({ lot_id: lotId, status: status }));
      reports[lotId] = { status: status, at: Date.now() };
    },
    // เบอร์โทร (จำลอง OTP): สมัคร / ตั้งรหัสใหม่ ผ่าน Vercel Function · เข้าสู่ระบบด้วยอีเมลแทนของเบอร์
    phoneEmail: function (p) { return "66" + p.slice(1) + "@phone.parkwise.local"; },
    phoneApi: async function (path, body) {
      var r = await timeout(fetch("/api/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
      var j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok) { var e2 = new Error(j.error || "failed"); e2.status = r.status; e2.code = j.error; throw e2; }
      return j;
    },
    loadReports: loadReports,
    // ลบบัญชี: Vercel Function ตรวจ token ของผู้ใช้ แล้วลบด้วย service_role key ฝั่งเซิร์ฟเวอร์
    deleteAccount: async function () {
      var d = await call(sb.auth.getSession(), 10000), tok = d && d.session && d.session.access_token;
      if (!tok) throw new Error("no session");
      var r = await timeout(fetch("/api/delete-account", { method: "POST", headers: { Authorization: "Bearer " + tok } }));
      var body = {}; try { body = await r.json(); } catch (e) {}
      if (!r.ok) { var e2 = new Error(body.error || "delete failed"); e2.status = r.status; throw e2; }
      return true;
    }
  };
})();

var Store = (function () {
  var KEY = "parkwise.v2", NKEY = "parkwise.notifs:", DEMO_ID = "demo@parkwise.app";
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var db = read(KEY) || {};        // onboarded · guest · permAsked · perm · guestNotifs (สถานะของเครื่องนี้)
  delete db.session; delete db.accounts;
  var acct = null;                 // บัญชีที่เข้าอยู่ (โหลดจาก Supabase)
  // ตรวจรูปแบบอีเมล → { id, kind } หรือ { err }
  function parseId(raw, kind) {
    var v = (raw || "").trim();
    if (kind === "phone") {
      var d = v.replace(/[\s-]/g, "");
      if (!d) return { err: "กรุณากรอกเบอร์โทร" };
      if (/^\+66\d{9}$/.test(d)) d = "0" + d.slice(3);
      return /^0[689]\d{8}$/.test(d) ? { id: d, kind: "phone" } : { err: "เบอร์มือถือต้องมี 10 หลัก ขึ้นต้นด้วย 06 08 หรือ 09" };
    }
    if (!v) return { err: "กรุณากรอกอีเมล" };
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? { id: v.toLowerCase(), kind: "email" } : { err: "รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com" };
  }
  // แสดงเบอร์แบบ 081-234-5678 · อีเมลแสดงตามเดิม
  function display(id) { return /^\d{10}$/.test(id) ? id.slice(0, 3) + "-" + id.slice(3, 6) + "-" + id.slice(6) : id; }
  function notifsOf(uid) {
    var n = read(NKEY + uid);
    return Array.isArray(n) ? n : [];
  }
  function save() {
    write(KEY, db);
    if (acct) { write(NKEY + acct.uid, acct.notifs || []); Cloud.sync(acct); }
  }
  return {
    db: db, save: save, parseId: parseId, display: display, DEMO_ID: DEMO_ID, notifsOf: notifsOf,
    user: function () { return acct; },
    setUser: function (a) { acct = a; Cloud.setCurrent(a); },
    signOut: function () { acct = null; Cloud.setCurrent(null); db.guest = false; write(KEY, db); },
    // หน้าแรกที่เปิด: เข้าระบบอยู่/ดูก่อน → หน้าแรก · เคยผ่าน onboarding → หน้าเข้าใช้ · ครั้งแรก → splash
    startScreen: function () { return acct || db.guest ? "home" : db.onboarded ? "login" : "splash"; }
  };
})();

/* ---------- ปฏิทินปิดพื้นที่ (data.js → closures) ---------- */
// วันที่ของประกาศ: ใช้ date ถ้ามี ไม่งั้นนับ dayOffset จากวันที่เปิดแอป (รายการตัวอย่าง)
function closureDate(c) { return c.date ? new Date(c.date + "T00:00:00") : PW.addDays(PW.today(), c.dayOffset); }
function closuresOn(date, includeCancelled) {
  var key = PW.ymd(date);
  return PW.D.closures.filter(function (c) { return PW.ymd(closureDate(c)) === key && (includeCancelled || !c.cancelled); });
}
function rangeText(c) { return c.start + "–" + c.end; }
// ชื่อประกาศสำหรับแสดงบนหน้าจอ (ตัดวงเล็บ "(ตัวอย่าง…)" ที่ใช้กำกับใน data.js ออก)
function closureTitle(c) { return c.title.replace(/ \((ตัวอย่าง)[^)]*\)/, ""); }
function overlaps(a0, a1, b0, b1) { return a0 < b1 && b0 < a1; }

/* ---------- สถานะของลาน ณ วัน/ชั่วโมงหนึ่ง ----------
 * คืน { idx 0–3, closed, text, short, v, note, closure } — idx ใช้กับ PW.LEVELS
 * ลำดับ: จำกัดสิทธิ์ → นอกเวลาเปิด → ปิดตามประกาศ → ความหนาแน่น (+1 ระดับถ้ามีงานข้างเคียง)
 */
function lotStatus(lot, date, hour) {
  if (lot.access.value !== "public") {
    return { idx: PW.CLOSED, closed: true, text: "⛔ " + lot.access.text, short: "⛔ ปิด · เฉพาะบุคลากร (ยังไม่ยืนยัน)", note: "" };
  }
  var r = PW.hoursRange(lot, date), m = hour * 60;
  if (!r || m < r[0] || m >= r[1]) {
    return { idx: PW.CLOSED, closed: true, text: "⛔ ปิด · เปิด " + PW.hoursText(lot, date), short: "⛔ ปิด (นอกเวลาเปิด)", note: "" };
  }
  var cs = closuresOn(date), i, c;
  for (i = 0; i < cs.length; i++) {
    c = cs[i];
    if (c.closedLots.indexOf(lot.id) !== -1 && overlaps(m, m + 60, PW.toMin(c.start), PW.toMin(c.end))) {
      return { idx: PW.CLOSED, closed: true, text: "⛔ ปิด " + rangeText(c) + " · " + closureTitle(c), short: "⛔ ปิด " + rangeText(c), note: "", closure: c };
    }
  }
  var v = PW.densityAt(lot, date, hour);
  var idx = PW.levelOf(v), note = "", bumped = null;
  for (i = 0; i < cs.length; i++) {
    c = cs[i];
    if (c.busierLots.indexOf(lot.id) !== -1 && overlaps(m, m + 60, PW.toMin(c.start), PW.toMin(c.end))) bumped = c;
  }
  if (bumped) { idx = Math.min(2, idx + 1); note = "แน่นขึ้น 1 ระดับ เพราะมีประกาศ " + typeLabel(bumped.type) + " " + rangeText(bumped); }
  for (i = 0; i < cs.length; i++) {
    c = cs[i];
    var end = PW.toMin(c.end);
    if (c.closedLots.indexOf(lot.id) !== -1 && m >= end && m < end + 120) note = "เพิ่งเปิดหลังปิด " + rangeText(c) + " อาจแน่นกว่าปกติ";
  }
  var L = PW.LEVELS[idx];
  return { idx: idx, closed: false, v: v, text: L.icon + " " + L.word, short: L.icon + " " + L.word, note: note, bumped: !!bumped };
}

/* ---------- เวลาที่ควรไป (คำนวณจากความหนาแน่นรายชั่วโมง) ---------- */
function statusMap(lot, date) {
  var st = {};
  PW.HOURS.forEach(function (h) { st[h] = lotStatus(lot, date, h); });
  return st;
}
// ช่วงที่ระดับดีที่สุดของทั้งวัน · ถ้าเท่ากันหลายช่วง เลือกช่วงที่ใกล้เวลาที่ผู้ใช้เลือก (refH) ที่สุด
function bestHour(st, refH) {
  var open = PW.HOURS.filter(function (h) { return !st[h].closed; });
  if (!open.length) return null;
  var minIdx = Math.min.apply(null, open.map(function (h) { return st[h].idx; }));
  return open.filter(function (h) { return st[h].idx === minIdx; })
    .sort(function (a, b) { return (Math.abs(a - refH) - Math.abs(b - refH)) || (a - b); })[0];
}
// ประเภทประกาศที่แสดงบนจอ (ค่าใน data.js คงเดิม)
function typeLabel(t) { return t === "ลานปิด" ? "สถานที่จอดปิด" : t; }
function bestTime(lot, date, refH) {
  refH = Math.floor(refH); // เวลาที่เลือกเป็นนาทีได้ (เช่น 09:15) → ใช้แถวของชั่วโมงนั้น
  var H = PW.HOURS, st = statusMap(lot, date), cur = st[refH];
  var L = function (h) { return PW.LEVELS[st[h].idx]; };
  if (cur.closed) {
    if (cur.closure) return "ปิดถึง " + cur.closure.end + " · หลังเปิดอาจแน่นกว่าปกติ";
    var nxt = H.filter(function (h) { return h > refH && !st[h].closed; })[0];
    return nxt ? "เปิดอีกครั้ง " + PW.hhmm(nxt) : "";
  }
  // ไม่ต้องรู้เวลาเดินทาง: บอกว่า "ควรถึงลานก่อนกี่โมง" (คำนวณจากความหนาแน่นรายชั่วโมงใน data.js ของวันที่เลือก)
  var b = bestHour(st, refH), who = "ควรถึง " + lot.name + " ก่อน ";
  if (st[b].idx >= cur.idx) {
    // เวลาที่เลือกอยู่ในระดับดีที่สุดของวันแล้ว → บอกว่าดีถึงเมื่อไร
    var onset = H.filter(function (h) { return h > refH && (st[h].closed || st[h].idx > cur.idx); })[0];
    if (!onset) return cur.idx === 0 ? "น่าจะว่างไปจนปิด" : "ช่วงนี้" + L(refH).word + " ซึ่งดีที่สุดของวันแล้ว";
    return who + PW.minToStr(onset * 60 - 30) + " " + L(refH).word + " · หลัง " + PW.hhmm(onset) + (st[onset].closed ? " ปิด" : " เริ่มแน่น");
  }
  if (b < refH) return who + PW.minToStr((b + 1) * 60 - 30) + " " + L(b).word + " · หลัง " + PW.hhmm(b + 1) + " เริ่มแน่น";
  return "ช่วงนี้" + L(refH).word + " · หลัง " + PW.hhmm(b) + " เริ่มเบาลง";
}

/* ---------- Component หลัก ---------- */
var Component = (function () {
  // ===== 1.1 navigation stack: ทุกครั้งที่เปลี่ยนหน้า push หน้าปัจจุบัน · ปุ่ม ← / back ของเบราว์เซอร์ pop กลับหน้าก่อนหน้าจริง =====
  // หน้าในขั้นเข้าใช้งาน: ออกจากกลุ่มนี้ไปหน้าในแอปแล้ว จะไม่ย้อนกลับเข้ามาอีก
  var AUTH_SCREENS = { splash: 1, onb1: 1, onb2: 1, onb3: 1, login: 1, signin: 1, signupId: 1, forgotId: 1, otp: 1, setpw: 1, setup: 1, perm: 1, terms: 1 };
  // ค่าที่บอกว่าอยู่หน้าไหน (เก็บลง stack) · ค่าอื่น เช่น ปลายทาง/เวลา ใช้ค่าล่าสุดเสมอ
  var VIEW_KEYS = ["screen", "htab", "detailId", "avLot", "simLot", "searchMode", "annDate", "authId", "permNext"];
  // ย้อนกลับแล้วปิด sheet และล้างข้อความผิดพลาดที่ค้างอยู่
  var ON_BACK = { upsell: null, guestSheet: null, favSheet: null, confirmDel: false, report: null, confirmCancel: false, dayPicker: false, delAcct: 0,
    authErr: null, pwErr: null, otpErr: null, setErr: null, cpErr: null, editNick: false };
  class App extends DCLogic {
    setState(p) {
      if (p && p.screen === "compare" && !p.planReady && !(this.state && this.state.planReady)) p = Object.assign({}, p, { screen: "plan" });
      if (p && p.screen !== void 0 && !this._silent && this._cur && p.screen !== this._cur.screen) this._navTo(this._cur, p.screen);
      DCLogic.prototype.setState.call(this, p);
    }
    _stk() { return this._stack || (this._stack = []); }
    _navTo(cur, target) {
      var st = this._stk();
      if (target === "home" || target === "login") { st.length = 0; return; } // หน้าแรก / ออกจากระบบ = จุดเริ่มต้นใหม่
      if (cur.screen === "loading" || cur.screen === "offline") return;
      if (AUTH_SCREENS[cur.screen] && !AUTH_SCREENS[target]) {
        // เข้าระบบเสร็จ → ตัดหน้าขั้นเข้าใช้งานทิ้ง แล้วกลับไปหน้าที่กดค้างไว้ (ถ้าตรงกับหน้าบนสุดของ stack = กลับมา ไม่ต้อง push)
        while (st.length && AUTH_SCREENS[st[st.length - 1].screen]) st.pop();
        if (st.length && st[st.length - 1].screen === target) st.pop();
        return;
      }
      st.push(cur);
      try { history.pushState({ pw: st.length }, ""); this._hist = (this._hist || 0) + 1; } catch (e) {}
    }
    _go(patch) { this._silent = true; try { DCLogic.prototype.setState.call(this, patch); } finally { this._silent = false; } }
    _pop() {
      var st = this._stk();
      if (!st.length) { if (!this._cur || this._cur.screen !== "home") this._go(ext(ON_BACK, { screen: "home" })); return; } // stack ว่าง → หน้าแรก
      this._go(ext(ON_BACK, st.pop()));
    }
    // ปุ่ม ← ในแอป: เดินผ่าน history ของเบราว์เซอร์ เพื่อให้ปุ่ม back / ปัดกลับบนมือถือนับตรงกัน
    navBack() {
      if (this._stk().length && this._hist > 0) {
        clearTimeout(this._popWait);
        this._popWait = setTimeout(() => { this._hist = 0; this._pop(); }, 500); // กันกรณี popstate ไม่มา
        try { history.back(); return; } catch (e) { clearTimeout(this._popWait); }
      }
      this._pop();
    }
    onPopState() { clearTimeout(this._popWait); this._hist = Math.max(0, (this._hist || 0) - 1); this._pop(); }
    // กลับไปหน้าที่เคยเข้า (ถ้ามีใน stack) พร้อมค่าใหม่ · ถ้าไม่เคยเข้า = เปิดหน้าใหม่ตามปกติ
    navBackTo(screen, patch) {
      var st = this._stk(), i = -1;
      for (var k = st.length - 1; k >= 0; k--) if (st[k].screen === screen) { i = k; break; }
      if (i === -1) return this.setState(ext(patch, { screen: screen }));
      var entry = st[i]; st.length = i;
      this._go(ext(ON_BACK, entry, patch));
    }
    // ===== 3. Supabase: เข้าบัญชี (โหลดข้อมูล) / เปิดแอป / รายงานล่าสุด =====
    async enter(user) {
      const a = await Cloud.load(user, Store.notifsOf(user.id));
      // บัญชีเดโม: การ์ด "ถึงแล้วใช่ไหม?" ตัวอย่าง 1 ใบ (การ์ดเก็บในเครื่อง)
      Store.setUser(a); Store.db.guest = false;
      const live = a.activeTrip && Date.now() - a.activeTrip.startedAt < 3 * 3600e3;
      if (a.demo && !live) a.activeTrip = { id: "tdemo-" + Date.now(), lotId: "wat-mahathat", lotName: "วัดมหาธาตุ", altId: "tha-maharaj", altName: "ท่ามหาราช", startedAt: Date.now() - 40 * 60000, sendAt: Date.now() - 20 * 60000, answered: null };
      Store.save();
      return a;
    }
    async boot() {
      const urlErr = Cloud.takeUrlError();
      const keep = !!this.props.start; // เปิดหน้าตรง ๆ (?start=) สำหรับเดโม/ทดสอบ → ไม่เปลี่ยนหน้า
      if (!Cloud.enabled) { if (!keep) this._go({ screen: Store.startScreen() }); return; }
      if (!keep) this._go({ screen: "loading" });
      try {
        const user = await Cloud.currentUser();
        if (user) {
          const a = await this.enter(user);
          let pd = null;
          try { pd = JSON.parse(sessionStorage.getItem("pw_pending") || "null"); sessionStorage.removeItem("pw_pending"); } catch (e) {}
          if (pd) this._pending = pd;
          if (!keep) { if (this._afterSignIn) this._afterSignIn(); else this._go({ screen: "home" }); }
        } else if (!keep) {
          this._go({ screen: urlErr ? "login" : Store.startScreen(), loginErr: urlErr ? "เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง" : null });
        }
      } catch (e) {
        if (!keep) this._go({ screen: "offline" });
      }
      this.refreshReports();
      clearInterval(this._repTimer);
      this._repTimer = setInterval(() => this.refreshReports(), 60000); // รายงานใหม่ + "n นาทีที่แล้ว"
    }
    refreshReports() { Cloud.loadReports().then(() => this.setState({ repTick: Date.now() })).catch(() => {}); }
    flash(msg) {
      this.setState({ toast: msg });
      clearTimeout(this._t);
      this._t = setTimeout(() => this.setState({ toast: null }), 2600);
    }
    tog(on) { return { pressed: on, track: on ? "#2F6BD0" : "#C5CEDB", just: on ? "flex-end" : "flex-start" }; }
    chip(on) {
      return { pressed: on, bg: on ? "#2F6BD0" : "#FFFFFF", fg: on ? "#FFFFFF" : "#344054", border: on ? "#2F6BD0" : "#D0D8E6" };
    }

    renderVals() {
      const D = PW.D;
      const s = this.state || {};
      const set = (p) => this.setState(p);
      const startMap = {
        splash: ["splash", "list"], onb1: ["onb1", "list"], onb2: ["onb2", "list"], onb3: ["onb3", "list"],
        login: ["login", "list"], home: ["home", "list"], search: ["search", "list"], plan: ["plan", "list"],
        map: ["map", "list"], compare: ["compare", "list"], detail: ["detail", "list"], simulate: ["simulate", "list"],
        avail: ["avail", "list"], history: ["history", "list"], monthly: ["history", "month"], profile: ["profile", "list"],
        notif: ["notif", "list"], settings: ["settings", "list"], empty: ["empty", "list"],
        perm: ["perm", "list"], ann: ["ann", "list"], lock: ["lock", "list"], notifSettings: ["notifSettings", "list"], help: ["help", "list"],
        signin: ["signin", "list"], signupId: ["signupId", "list"], forgotId: ["forgotId", "list"],
        otp: ["otp", "list"], setpw: ["setpw", "list"], setup: ["setup", "list"], changepw: ["changepw", "list"]
      };
      const sm = startMap[this.props.start] || startMap[Store.startScreen()];
      const screen = s.screen != null ? s.screen : sm[0];
      const htab = s.htab != null ? s.htab : sm[1];
      // หน้าปัจจุบัน (ใช้ตอน push ลง navigation stack)
      this._cur = VIEW_KEYS.reduce((o, k) => { o[k] = k === "screen" ? screen : k === "htab" ? htab : s[k]; return o; }, {});
      const dest = s.dest != null ? s.dest : this.props.start === "empty" ? "ตลาดนัดตอนเย็น" : D.user.favoritePlace;
      const destLabel = dest.trim() || "ปลายทาง";
      const q = s.q != null ? s.q : this.props.start === "search" ? "ท่า" : "";
      // ระยะเวลาจอด: ค่าล่าสุดที่ใช้ (profiles.last_duration · 0 = ทั้งวัน) แต่แสดงให้เห็นและเปลี่ยนได้ทุกครั้ง
      const lastDur = (Store.user() ? Store.user().lastDuration : Store.db.lastDuration);
      const allDay = s.allDay != null ? !!s.allDay : lastDur === 0;
      const hours = s.hours != null ? s.hours : lastDur > 0 ? lastDur : 3;
      // ผู้ใช้ปัจจุบัน (null = ยังไม่เข้าระบบ / โหมดดูก่อน)
      const acct = Store.user();
      const guest = !acct;
      const favs = (acct && acct.favorites) || [];
      const fav0 = favs.find((f) => f.id === s.activeFav) || favs[0] || null; // สถานที่โปรดที่เลือกบนหน้าแรก
      // ค่าที่ใช้ทั่วแอป: ชื่อเล่น สถานที่โปรด เวลาไปถึง ที่จอดประจำ (ถ้ายังไม่ตั้ง ใช้ค่าเริ่มต้นใน data.js)
      const U = {
        displayName: acct ? acct.nickname || "ผู้ใช้ ParkWise" : "ผู้เยี่ยมชม",
        handle: acct ? (acct.phone ? Store.display("0" + acct.phone.slice(2)) : acct.viaPhone ? "" : acct.email) : "", // ไม่แสดงอีเมลแทนของเบอร์
        favoritePlace: fav0 ? fav0.place : D.user.favoritePlace,
        favoriteLabel: fav0 ? fav0.label : D.user.favoriteLabel,
        usualTime: (fav0 && fav0.time) || "09:00",      // ใช้แนะนำที่จอดในแจ้งเตือนปิดถนน
        regularLot: (fav0 && fav0.regularLot) || null
      };
      const pri = s.pri != null ? s.pri : (acct && acct.prefs.sort) || "money";
      // ParkWise Plus (ชำระเงินจำลอง) และการตั้งค่าแจ้งเตือน (เก็บต่อบัญชีใน localStorage)
      const isPlus = !!(acct && acct.plus);
      const NP = (acct && acct.prefs.notif) || {};
      const setPref = (k, v) => { if (acct) { acct.prefs.notif = Object.assign({}, acct.prefs.notif, { [k]: v }); Store.save(); } set({ prefTick: Date.now() }); };
      const n1on = NP.n1 != null ? NP.n1 : true, n2on = NP.n2 != null ? NP.n2 : true, n3on = s.n3 != null ? s.n3 : true;
      const nbOn = NP.nb != null ? NP.nb : true;             // เตือนคืนก่อน 20:00 (ฟรี)
      const allArea = isPlus && !!NP.allArea;                 // แจ้งทุกประกาศในย่านท่าพระจันทร์ (Plus)
      const mornT = isPlus && NP.mt ? NP.mt : "06:00";        // เวลาเตือนเช้า (ฟรี = 06:00 · Plus ตั้งเองได้)
      const leaveOn = isPlus && NP.leave !== false;           // แจ้งเตือน "ออกจากบ้านกี่โมงดี" (Plus)
      const aheadDays = isPlus ? 3 : 1;                       // เตือนปิดถนนล่วงหน้า (ฟรี 1 วัน · Plus 3 วัน)
      const maxDays = isPlus ? 7 : 1;                         // เลือกวันล่วงหน้า (ฟรี ถึงพรุ่งนี้ · Plus 7 วัน)
      // จุดของ Plus ในบัญชีฟรี → sheet ชวนอัปเกรด (ปิดได้) · โหมดดูก่อน → ชวนเข้าสู่ระบบ
      const upsell = (feature) => () => (acct ? set({ upsell: feature }) : set({ guestSheet: "ใช้ " + feature }));

      // ----- วันและเวลาที่จะไปถึง (06:00–22:00 ทุก 1 ชม.) -----
      const T0 = PW.today();
      const dayOffset = s.dayOffset != null ? s.dayOffset : this.props.dayOffset || 0;
      const date = PW.addDays(T0, dayOffset);
      // เวลาที่จะไปถึง (ชั่วโมงแบบมีทศนิยม เช่น 9.25 = 09:15) · 00:00–23:45 ทีละ 15 นาที
      const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
      const q15 = (m) => Math.min(23 * 60 + 45, Math.floor(m / 15) * 15);
      const quickMatch = (m, d) => [480, 540, 780, 1020].indexOf(m) !== -1 || (d === 0 && (m === nowMin || m === q15(nowMin + 44)));
      const arrH = s.arrH != null ? s.arrH : this.props.arrH != null ? this.props.arrH : (dayOffset === 0 ? q15(nowMin) / 60 : 9);
      const arrM = Math.round(arrH * 60);
      const arr = PW.minToStr(arrM);
      const dayWord = dayOffset === 0 ? "วันนี้" : dayOffset === 1 ? "พรุ่งนี้" : PW.thDate(date);
      const dayLabel = dayOffset <= 1 ? dayWord + " (" + PW.thDate(date) + ")" : dayWord;

      // การเรียง 3 หมวด (ค่าเริ่มต้นตามโปรไฟล์ · ปุ่มในหน้าเปรียบเทียบเปลี่ยนชั่วคราว)
      const PRI = [{ k: "money", label: "ถูกสุด", short: "ถูกสุด" }, { k: "walk", label: "เดินน้อยสุด", short: "เดินน้อยสุด" }, { k: "avail", label: "ว่างสุด", short: "ว่างสุด" }];
      const priK = PRI.some((p) => p.k === pri) ? pri : "money";
      const priLabel = PRI.find((p) => p.k === priK).label;
      const profSort = acct ? (PRI.some((p) => p.k === acct.prefs.sort) ? acct.prefs.sort : "money") : PRI.some((p) => p.k === Store.db.guestSort) ? Store.db.guestSort : "money";
      const profLabel = PRI.find((p) => p.k === profSort).label;
      const LOTS = D.lots;
      const PLACES = D.places;
      const placeOf = (name) => PLACES.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
      const destPlace = placeOf(dest) || PLACES[0];
      const destArea = (placeOf(dest) || { area: "กรุงเทพฯ" }).area;
      const destMap = { x: destPlace.map.x - 11, y: destPlace.map.y - 11 };
      const known = (name) => {
        const n = name.trim().toLowerCase();
        return n.length >= 3 && PLACES.some((p) => p.name.toLowerCase().includes(n) || n.includes(p.name.toLowerCase()));
      };

      // ===== 4.1 การเรียง: ถูกสุด / เดินน้อยสุด / ว่างสุด · ลานที่ปิดอยู่ท้ายรายการเสมอ =====
      const costKey = (c) => (c == null ? 1e6 : c);
      const cmpBy = (k) => (a, b) => {
        if (a.st.closed !== b.st.closed) return a.st.closed ? 1 : -1;
        if (a.st.closed) return PW.lotNo(a) - PW.lotNo(b);
        if (k === "money") return (costKey(a.cost) - costKey(b.cost)) || (a.st.idx - b.st.idx) || (a.walk.minutes - b.walk.minutes);
        if (k === "walk") return (a.walk.minutes - b.walk.minutes) || (a.st.idx - b.st.idx);
        return (a.st.idx - b.st.idx) || (a.st.v - b.st.v) || (costKey(a.cost) - costKey(b.cost));
      };
      // ป้าย "แนะนำ" = อันดับบนสุดที่ไม่ปิดและไม่ "น่าจะเต็ม" (ถ้ามีลานอื่นที่ไม่เต็ม) → ยกขึ้นบนสุดของรายการ
      // ===== 6. ลานที่ปิดก่อนครบเวลาจอด: ไม่ได้ป้าย "แนะนำ" และไม่ถูกเลือกในการ์ด AI (ถ้ามีลานอื่นที่จอดได้ครบเวลา)
      const fits = (x) => !(x.stay && x.stay.early);
      const rankList = (items, k) => {
        const sorted = items.slice().sort(cmpBy(k));
        const open = sorted.filter((x) => !x.st.closed);
        const top = open.find((x) => x.st.idx < 2 && fits(x)) || open.find(fits) || open[0] || null;
        const skipped = top ? open.slice(0, open.indexOf(top)) : [];
        return { list: top ? [top].concat(sorted.filter((x) => x !== top)) : sorted, top: top, skipped: skipped };
      };
      // ===== 4.2 การ์ด "✦ AI เลือกให้": คะแนนรวม = ราคา 1/3 + เวลาเดิน 1/3 + โอกาสว่าง 1/3 (normalize 0–1 · น้อย = ดี)
      // ไม่เลือกลานที่ปิด และไม่เลือกลานที่น่าจะเต็มถ้ามีลานอื่น · ไม่เปลี่ยนตามปุ่มเรียง
      const aiScore = (items) => {
        const open0 = items.filter((x) => !x.st.closed);
        const open = open0.some(fits) ? open0.filter(fits) : open0;
        const pool = open.some((x) => x.st.idx < 2) ? open.filter((x) => x.st.idx < 2) : open;
        if (!pool.length) return null;
        const norm = (vals) => { const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals); return vals.map((v) => (mx === mn ? 0 : (v - mn) / (mx - mn))); };
        const Pn = norm(pool.map((x) => costKey(x.cost))), Wn = norm(pool.map((x) => x.walk.minutes)), An = norm(pool.map((x) => x.st.idx * 100 + x.st.v));
        const ranked = pool.map((x, i) => ({ x: x, p: Pn[i], w: Wn[i], a: An[i], total: (Pn[i] + Wn[i] + An[i]) / 3 }))
          .sort((a, b) => (a.total - b.total) || (a.x.walk.minutes - b.x.walk.minutes));
        const r = ranked[0];
        // เหตุผล 1 ประโยค: เรียงจากเรื่องที่เด่นที่สุดก่อน
        const bits = [
          [r.p, r.p === 0 ? (r.x.cost === 0 ? "จอดฟรี" : "ราคาถูกที่สุด") : r.p <= 0.34 ? "ราคาถูกเกือบที่สุด" : r.p <= 0.67 ? "ราคากลาง ๆ" : "ราคาสูงกว่าที่อื่นเล็กน้อย"],
          [r.w, r.w === 0 ? "เดินใกล้ที่สุด" : r.w <= 0.5 ? "เดินไม่ไกล" : "เดิน " + r.x.walk.minutes + " นาที"],
          [r.x.st.idx * 0.5 + r.a * 0.01, r.x.st.idx === 0 ? "น่าจะว่าง" : r.x.st.idx === 1 ? "อาจต้องลุ้นที่ว่าง" : "ช่วงนี้น่าจะเต็ม"]
        ].sort((u, v) => u[0] - v[0]).map((z) => z[1]);
        if (pool.length === 1) return { pick: r.x, reason: (open.length === 1 ? "สถานที่จอดเดียวที่เปิดช่วงนี้ · " : "สถานที่จอดเดียวที่ไม่เต็มช่วงนี้ · ") + bits[bits.length - 1] }; // ไม่มีลานให้เทียบ
        return { pick: r.x, reason: bits[0] + " " + bits[1] + " และ" + bits[2] };
      };

      // ----- คำนวณทุกลานสำหรับวัน/เวลาที่เลือก (หน้าเปรียบเทียบ / แผนที่ / รายละเอียด) -----
      // จอดได้นานเท่าไรจริงที่ลานนั้น: "ทั้งวัน" = ถึงเวลาปิด (ลาน 24 ชม. นับ 12 ชม.) · เกินเวลาปิด = จอดได้ถึงเวลาปิด + เตือน
      // ค่าจอดคิดเฉพาะช่วงที่ลานเปิดจริง
      const stayOf = (l, d, aM, hrs, whole) => {
        const r = PW.hoursRange(l, d);
        const open24 = !!r && r[0] === 0 && r[1] === 1440;
        if (!r || open24) return { h: whole ? 12 : hrs, early: false, untilM: null, open24: open24 };
        if (aM >= r[1] || aM < r[0]) return { h: whole ? 12 : hrs, early: false, untilM: r[1] }; // ปิดตอนไปถึง → ⛔ ปิด ตามเดิม
        const left = (r[1] - aM) / 60;
        if (whole) return { h: Math.max(1, Math.ceil(left)), early: false, untilM: r[1] };
        if (hrs > left) return { h: Math.max(1, Math.ceil(left)), early: true, untilM: r[1] };
        return { h: hrs, early: false, untilM: r[1] };
      };
      const lotsFor = (d, aH, hrs, whole) => LOTS.map((l) => { const sy = stayOf(l, d, Math.round(aH * 60), hrs, whole); return ext(l, { cost: PW.cost(l, sy.h), stay: sy, st: lotStatus(l, d, aH) }); });
      const baseLots = lotsFor(date, arrH, hours, allDay);
      const R = rankList(baseLots, priK);
      const AI = aiScore(baseLots);
      const usable = baseLots.filter((l) => !l.st.closed);
      const best = AI ? AI.pick : usable[0] || baseLots[0];
      const bestId = best.id;
      const topId = R.top ? R.top.id : null;
      const cheapest = usable.slice().sort((a, b) => (costKey(a.cost) - costKey(b.cost)) || (a.walk.minutes - b.walk.minutes))[0] || best;
      const skipWord = priK === "money" ? "ถูกกว่า" : priK === "walk" ? "ใกล้กว่า" : "ว่างกว่า";
      const sk0 = R.skipped[0];
      const skipNote = sk0 ? sk0.name + skipWord + (sk0.stay && sk0.stay.early ? " แต่ปิด " + PW.minToStr(sk0.stay.untilM) + " ก่อนครบเวลาจอด" : " แต่ช่วงนี้น่าจะเต็ม") : "";

      // ===== 6.1 รายงานสถานะผ่านแจ้งเตือน (กดนำทาง → แจ้งเตือนจำลอง "ถึงแล้วใช่ไหม?") =====
      // เวลาส่ง = ตอนกดนำทาง + เวลาเดินทางจากบ้าน + 10 นาที · ตอบได้ในหน้าแจ้งเตือนและล็อกสกรีน
      // การเดินทางที่กำลังไป: ผู้ล็อกอินเก็บใน profiles.active_trip (เห็นทุกเครื่อง) · โหมดดูก่อนเก็บในเครื่อง (ไม่มีการ์ดรายงาน)
      const TRIP_TTL = 3 * 3600e3;
      const trip = acct ? acct.activeTrip : Store.db.guestTrip || null;
      const THANKS = "ขอบคุณ ข้อมูลของคุณช่วยให้คนอื่นตัดสินใจได้ดีขึ้น";
      const DEFAULT_TRAVEL = 20; // นาที · ใช้ตั้งเวลาการ์ด "ถึงแล้วใช่ไหม?" เมื่อสถานที่โปรดไม่ได้ใส่เวลาเดินทาง
      // ส่งรายงานขึ้น Supabase (คนอื่นเห็นแบบไม่ระบุตัวตน) แล้วโหลดรายงานล่าสุดใหม่
      const sendReport = (lotId, status) => Cloud.report(lotId, status).then(() => this.refreshReports()).catch((e) => this.flash(Cloud.errText(e)));
      // แสดงเฉพาะการ์ดที่ถึงเวลาส่งแล้ว · ตอบแล้วขึ้น "ขอบคุณที่ช่วยรายงาน" แล้วหายไปภายใน 3 วิ
      const nowMs = Date.now();
      const tripLive = !!trip && nowMs - trip.startedAt < TRIP_TTL;
      // แสดงเมื่อถึงเวลา (เวลาเดินทาง + 10 นาที) · ตอบแล้วขึ้น "ขอบคุณที่ช่วยรายงาน" แล้วหายใน 3 วิ · เกิน 3 ชม. ไม่ตอบ = หาย
      const showCard = acct && tripLive && ((!trip.answered && trip.sendAt <= nowMs) || (trip.answered && nowMs - (trip.answeredAt || 0) < 2500));
      const statusNotifs = !showCard ? [] : [trip].map((n) => {
        const d = new Date(n.sendAt);
        return {
          title: "ถึง " + n.lotName + " แล้วใช่ไหม?", body: "แตะเพื่อบอกว่าที่จอดเป็นอย่างไร",
          when: "ส่งเมื่อ " + PW.minToStr(d.getHours() * 60 + d.getMinutes()),
          thanks: !!n.answered, ask: !n.answered,
          opts: [["🟢", "ว่าง", "available"], ["🟡", "เกือบเต็ม", "almost_full"], ["🔴", "เต็ม", "full"]].map((o) => ({ icon: o[0], t: o[1], aria: o[1] + " ที่ " + n.lotName,
            pick: () => {
              if (!acct || acct.activeTrip !== n) return;
              n.answered = o[2]; n.answeredAt = Date.now(); Store.save(); set({ prefTick: Date.now() });
              setTimeout(() => this.setState({ prefTick: Date.now() }), 2600); // ซ่อนการ์ดหลังขอบคุณ
              sendReport(n.lotId, o[2]);
            } }))
        };
      });

      // ลิงก์นำทาง Google Maps (ชื่อสถานที่จาก data.js → mapsQuery)
      const mapsUrl = (l) => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(l.mapsQuery) + "&travelmode=driving";
      // กด "นำทาง": <a target="_blank"> เปิด Google Maps เอง · ตรงนี้จำการเดินทาง + บันทึกประวัติ
      // กด "นำทาง": <a target="_blank"> เปิด Google Maps เอง · ในแอปกลับหน้าแรก (ล้าง stack) + บันทึกการเดินทาง
      const startNav = (l, time, place, c, followed) => {
        const nowH0 = new Date().getHours();
        const alt = LOTS.filter((x) => x.id !== l.id).map((x) => ({ x: x, st: lotStatus(x, T0, nowH0) })).filter((o) => !o.st.closed && o.x.access.value === "public")
          .sort((p, q) => (p.st.idx - q.st.idx) || (p.x.walk.minutes - q.x.walk.minutes))[0];
        const fav = favs.find((f) => f.place === place);
        const travel = (fav && fav.travelMinutes) || DEFAULT_TRAVEL; // ไม่รู้เวลาเดินทาง → ใช้ค่าประมาณ
        const t = { id: Cloud.uuid(), lotId: l.id, lotName: l.name, altId: alt ? alt.x.id : null, altName: alt ? alt.x.name : "",
          startedAt: Date.now(), sendAt: Date.now() + (travel + 10) * 60000, answered: null };
        if (acct) {
          acct.activeTrip = t; // 1 การเดินทาง = 1 การ์ด (แทนการ์ดเดิมที่ยังไม่ตอบ)
          acct.trips.unshift({ d: "วันนี้", time: time, place: place, lotId: l.id, hrs: hours, cost: c || 0, followed: !!followed, startedAt: new Date().toISOString() });
        } else Store.db.guestTrip = t; // โหมดดูก่อน: ไม่มีการ์ดรายงาน ไม่บันทึกประวัติ
        Store.save();
        // วาดหน้าจอใหม่หลังจบคลิก เพื่อไม่ให้ลิงก์ถูกลบออกก่อนเบราว์เซอร์เปิดแท็บใหม่/แอป Google Maps
        setTimeout(() => { this.setState({ screen: "home", homeDay: null, report: null, favSheet: null }); this.flash("กำลังนำทางไป " + l.name + " · ขอให้ได้ที่จอดนะ"); }, 0);
      };
      // การ์ดเล็กบนหน้าแรก "กำลังไป …" (หายเองหลัง 3 ชม. หรือเมื่อรายงานแล้ว) · แตะ → หน้ารายละเอียด
      const going = tripLive && !trip.answered ? {
        text: "กำลังไป " + trip.lotName + (trip.altName ? " · ⛔ ถ้าเต็ม ไปที่ " + trip.altName : ""),
        open: () => set({ screen: "detail", detailId: trip.lotId })
      } : null;

      const walkText = (l) => (l.walk.minutes === 0 ? "อยู่ใน มธ." : "เดิน " + l.walk.minutes + " นาที ถึง มธ.");
      const decorate = (l, i) => {
        const L = PW.LEVELS[l.st.idx];
        const col = PW.stColor(l.st.idx);
        const isTop = l.id === topId;
        const tag = isTop ? { t: "แนะนำ", bg: "#DDF2EA", fg: "#1B6E52" } : { t: "", bg: "#FFFFFF", fg: "#344054" };
        // ลานที่ปิด → ชี้ไปลานที่ AI แนะนำ (ให้ตรงกับกล่อง AI) · ลานที่เปิด → ลานสำรองที่ระดับดีที่สุดถัดไป
        const alt = l.st.closed && usable.length ? best
          : usable.filter((x) => x.id !== l.id).sort((a, b) => (a.st.idx - b.st.idx) || (a.walk.minutes - b.walk.minutes))[0];
        const altL = alt ? PW.LEVELS[alt.st.idx] : null;
        return ext(l, {
          bestTime: bestTime(l, date, arrH), hasBestTime: l.access.value === "public",
          fallback: alt ? (l.st.closed ? "ไปที่ " + alt.name + " แทน " : "ถ้าเต็ม ไปที่ " + alt.name + " ") + altL.icon + " " + altL.word : "",
          hasFallback: !!alt,
          stNote: l.st.note || "", hasStNote: !!l.st.note,
          report: () => set({ report: l.id }),
          no: i + 1, color: col[0], ink: col[1], ...PW.badge(l, l.st),
          promoNote: isTop ? skipNote : "", hasPromoNote: isTop && !!skipNote,
          costLabel: PW.money(l.cost),
          perHours: l.cost == null ? "" : "/ " + l.stay.h + " ชม.",
          earlyNote: !l.st.closed && l.stay.early ? "⚠️ สถานที่จอดปิด " + PW.minToStr(l.stay.untilM) + " ก่อนครบเวลาจอด" : "", hasEarly: !l.st.closed && l.stay.early,
          untilNote: !l.st.closed && allDay ? (l.stay.untilM ? "จอดได้ถึง " + PW.minToStr(l.stay.untilM) : "เปิด 24 ชม. · คิด 12 ชม.") : "", hasUntil: !l.st.closed && allDay,
          walkLabel: walkText(l),
          sub2: PW.money(l.cost) + (l.cost == null ? "" : " / " + l.stay.h + " ชม.") + " · " + walkText(l),
          meta: walkText(l) + " · " + l.walk.meters + " ม.",
          stText: l.st.closed ? l.st.short : L.icon + " " + L.word + " · " + arr,
          userReport: Cloud.reportLine(l.id), hasUserReport: !!Cloud.reportLine(l.id),
          stBg: L.bg, stFg: L.fg,
          hasTag: tag.t !== "", tag: tag.t, tagBg: tag.bg, tagFg: tag.fg,
          border: isTop ? "2px solid #3F7FE0" : "1px solid #E4E9F2",
          open: () => set({ screen: "detail", detailId: l.id }),
          mapsUrl: mapsUrl(l),
          nav: () => startNav(l, arr, destLabel, l.cost, l.id === bestId)
        });
      };
      let scored = R.list.map(decorate);
      const bestD = scored.find((l) => l.id === bestId);
      // การ์ด AI (หน้าเปรียบเทียบ)
      const aiCardOf = (d, reason, timeLabel) => d ? {
        name: d.name, stText: d.st.closed ? d.st.short : PW.LEVELS[d.st.idx].icon + " " + PW.LEVELS[d.st.idx].word + " · " + timeLabel,
        stBg: PW.LEVELS[d.st.idx].bg, stFg: PW.LEVELS[d.st.idx].fg,
        price: PW.money(d.cost) + (d.cost == null ? "" : " / " + d.stay.h + " ชม."), walk: walkText(d), reason: reason,
        bestTime: d.access.value === "public" ? bestTime(d, date, arrH) : "", hasBestTime: d.access.value === "public" && !!bestTime(d, date, arrH),
        mapsUrl: mapsUrl(d), nav: d.nav, open: d.open, userReport: Cloud.reportLine(d.id), hasUserReport: !!Cloud.reportLine(d.id)
      } : null;
      const aiCard = AI ? aiCardOf(bestD, AI.reason, arr) : null;
      const pins = scored.map((l) => ({
        no: l.no, x: l.map.x - 24, y: l.map.y - 44, ...PW.badge(l, l.st),
        bg: PW.LEVELS[l.st.idx].bar, size: l.id === topId ? 40 : 34, icon: PW.LEVELS[l.st.idx].icon,
        aria: l.name + " " + l.stText + " " + l.costLabel, open: l.open
      }));

      // ----- หน้ารายละเอียด -----
      const dl = scored.find((l) => l.id === (s.detailId != null ? s.detailId : bestId)) || bestD;
      let detailNote = "";
      if (!AI) detailNote = "ทุกสถานที่จอดปิดในช่วง " + arr + " ลองเปลี่ยนเวลา";
      else if (dl.st.closed) detailNote = dl.name + " ใช้ไม่ได้ในช่วง " + arr + " (" + dl.st.text.replace("⛔ ", "") + ") · AI เลือก " + bestD.name + " แทน";
      else if (dl.id === bestId) detailNote = "AI เลือกสถานที่จอดนี้: " + AI.reason;
      else {
        const parts = [];
        if (dl.cost != null && best.cost != null && dl.cost > best.cost) parts.push("แพงกว่า ฿" + (dl.cost - best.cost));
        if (dl.cost != null && best.cost != null && dl.cost < best.cost) parts.push("ถูกกว่า ฿" + (best.cost - dl.cost));
        if (dl.walk.minutes < best.walk.minutes) parts.push("เดินใกล้กว่า " + (best.walk.minutes - dl.walk.minutes) + " นาที");
        if (dl.walk.minutes > best.walk.minutes) parts.push("เดินไกลกว่า " + (dl.walk.minutes - best.walk.minutes) + " นาที");
        detailNote = "AI เลือก " + best.name + " (" + AI.reason + ")" + (parts.length ? " · สถานที่จอดนี้" + parts.join(" และ") : "");
      }
      const dLevel = PW.LEVELS[dl.st.idx];

      // ----- จำลองค่าจอด (เฉพาะลานที่รู้ราคาและเปิดให้คนทั่วไป) -----
      const PRICED = LOTS.filter((l) => l.price.value !== null && l.access.value === "public");
      const cheapAt = (h) => PRICED.map((l) => ({ id: l.id, name: l.name, c: PW.cost(l, h) })).sort((a, b) => a.c - b.c)[0];
      const nowCheap = cheapAt(hours);
      let simChange = "";
      for (let h = hours + 1; h <= 6 && !simChange; h++) {
        const c = cheapAt(h);
        if (c.id !== nowCheap.id) simChange = "แต่ถ้าอยู่ " + h + " ชม. ขึ้นไป " + c.name + " จะถูกที่สุด";
      }
      if (!simChange) for (let h = hours - 1; h >= 1 && !simChange; h--) {
        const c = cheapAt(h);
        if (c.id !== nowCheap.id) simChange = "ถ้าอยู่ไม่เกิน " + h + " ชม. " + c.name + " จะถูกกว่า";
      }
      if (!simChange) simChange = nowCheap.name + " ถูกที่สุดตลอดช่วง 1–6 ชม.";
      const rows = [1, 2, 3, 4, 5, 6].map((h) => {
        const cs = PRICED.map((l) => PW.cost(l, h));
        const mn = Math.min.apply(null, cs);
        const sel = h === hours;
        return {
          label: h + " ชม.",
          aria: "จอด " + h + " ชั่วโมง: " + PRICED.map((l, i) => l.short + " " + PW.money(cs[i])).join(", "),
          bg: sel ? "#E3F0FC" : "transparent", fw: sel ? "700" : "500",
          pick: () => set({ hours: h }),
          cells: cs.map((c) => ({ v: PW.money(c), fg: c === mn ? "#1F5BB8" : "#344054", fw: c === mn ? "700" : "500", deco: c === mn ? "underline" : "none" }))
        };
      });
      const simId = s.simLot != null && PRICED.some((l) => l.id === s.simLot) ? s.simLot
        : PRICED.some((l) => l.id === bestId) ? bestId : PRICED[0].id;
      const simL = PW.lotById(simId);
      const simCol = PW.stColor(lotStatus(simL, date, arrH).idx);
      const simTotal = PW.cost(simL, hours);

      // ----- โอกาสที่ว่าง (รายชั่วโมง) -----
      const avId = s.avLot != null ? s.avLot : bestId;
      const avL = PW.lotById(avId);
      const avCol = PW.stColor(lotStatus(avL, date, arrH).idx);
      const avStatuses = PW.HOURS.map((h) => ({ h: h, st: lotStatus(avL, date, h) }));
      const avNow = lotStatus(avL, date, arrH);
      const openHours = avStatuses.filter((x) => !x.st.closed);
      const qH = bestHour(statusMap(avL, date), arrH);
      const quietest = qH == null ? null : avStatuses.find((x) => x.h === qH);
      const peakest = openHours.slice().sort((a, b) => b.st.v - a.st.v)[0];
      const avNowL = PW.LEVELS[avNow.idx];
      const lvTxt = (x) => PW.LEVELS[x.st.idx].icon + " " + PW.LEVELS[x.st.idx].word;
      const av = {
        headline: dayWord + " ช่วง " + arr + " · " + (avNow.closed ? avNow.text : avNowL.icon + " " + avNowL.word),
        chance: avNow.closed ? "⛔ ปิด" : avNowL.icon + " " + avNowL.word,
        quiet: quietest ? PW.hhmm(quietest.h) + " (" + lvTxt(quietest) + ")" : "—",
        best: avL.access.value === "public" ? bestTime(avL, date, arrH) : "—",
        note: avNow.note || "", hasNote: !!avNow.note,
        warn: !openHours.length ? avL.name + " ไม่เปิดให้บุคคลทั่วไป — ดูสถานที่จอดอื่นแทน"
          : peakest.st.idx === 2 ? "ช่วง " + PW.hhmm(peakest.h) + " " + avL.name + " น่าจะเต็ม แนะนำให้มาก่อนเวลานี้ หรือเลือกที่จอดอื่นไว้สำรอง"
          : avL.name + " น่าจะมีที่ว่างตลอดวัน ช่วงที่คนเยอะที่สุดคือ " + PW.hhmm(peakest.h) + " (" + lvTxt(peakest) + ")"
      };
      const avBars = avStatuses.map((x) => {
        const L = PW.LEVELS[x.st.idx];
        const on = x.h === Math.floor(arrH);
        return {
          t: PW.hhmm(x.h), pct: x.st.closed ? 100 : Math.max(6, x.st.v), bar: L.bar,
          label: x.st.closed ? "⛔ ปิด" : L.icon + " " + L.word, fg: L.fg,
          rowBg: on ? "#E3F0FC" : "transparent", fw: on ? "700" : "500",
          aria: PW.hhmm(x.h) + " " + (x.st.closed ? "ปิด" : L.word),
          pick: () => set({ arrH: x.h })
        };
      });

      // ----- ประวัติ / สรุปรายเดือน (ข้อมูลตัวอย่าง) -----
      const trips = (acct && acct.trips) || [];
      const total = trips.reduce((a, t) => a + t.cost, 0);
      const followedN = trips.filter((t) => t.followed).length;
      const pastMonths = (acct && acct.monthsHistory) || [];
      const prevM = pastMonths[pastMonths.length - 1] || null;
      const months = pastMonths.concat([{ m: D.currentMonthLabel.short, v: total }]);
      const maxV = Math.max(1, Math.max.apply(null, months.map((m) => m.v)));
      const changePct = prevM && prevM.v ? Math.round(((total - prevM.v) / prevM.v) * 100) : 0;
      const byPlace = {};
      trips.forEach((t) => { byPlace[t.place] = (byPlace[t.place] || 0) + t.cost; });
      const ranked = Object.keys(byPlace).map((k) => ({ k: k, v: byPlace[k] })).sort((a, b) => b.v - a.v);
      const top = ranked.slice(0, 3);
      const rest = ranked.slice(3).reduce((a, r) => a + r.v, 0);
      const parts = top.concat([{ k: "อื่น ๆ", v: rest }]);
      const colors = ["#3F7FE0", "#A9DCC8", "#FFD978", "#F6B6C9"];
      const C = 2 * Math.PI * 42;
      let acc = 0;
      const segs = parts.map((p, i) => {
        const frac = total ? p.v / total : 0;
        const len = frac * C;
        const seg = { label: p.k, color: colors[i], pct: Math.round(frac * 100), dash: len.toFixed(1) + " " + (C - len).toFixed(1), offset: (-acc).toFixed(1) };
        acc += len;
        return seg;
      });
      const lotCount = {};
      trips.forEach((t) => { lotCount[t.lotId] = (lotCount[t.lotId] || 0) + 1; });
      const favLotId = Object.keys(lotCount).sort((a, b) => lotCount[b] - lotCount[a])[0];
      const favLot = PW.lotById(favLotId);
      const freeLot = LOTS.find((l) => l.price.value !== null && l.access.value === "public" && PW.cost(l, 3) === 0);
      const hist = {
        total: total, count: trips.length, avg: trips.length ? Math.round(total / trips.length) : 0,
        change: prevM ? (changePct <= 0 ? "↓ " : "↑ ") + Math.abs(changePct) + "% จาก " + prevM.m : "", hasChange: !!prevM,
        empty: trips.length === 0, notEmpty: trips.length > 0,
        changeFg: changePct <= 0 ? "#1B6E52" : "#9E2A4D", changeBg: changePct <= 0 ? "#DDF2EA" : "#FDE3EB",
        monthLong: D.currentMonthLabel.long,
        months: months.map((m, i) => ext(m, { h: Math.max(6, Math.round((m.v / maxV) * 80)), bg: i === months.length - 1 ? "#3F7FE0" : "#C7DDF5" })),
        insight: !trips.length ? "ยังไม่มีค่าใช้จ่ายเดือนนี้ กดนำทางไปที่จอดครั้งแรก แล้วแอปจะสรุปให้ทุกเดือน"
          : "เดือนนี้ใช้จ่าย ฿" + total + (prevM ? " (" + (changePct <= 0 ? "น้อยกว่า" : "มากกว่า") + " " + prevM.m + " " + Math.abs(changePct) + "%)" : "") + " ค่าจอดตอนไป " + top[0].k + " สูงที่สุด (฿" + top[0].v + ")"
          + (freeLot ? " · " + freeLot.name + " จอดฟรีแต่ปิด 18:00 เหมาะกับวันที่เรียนไม่เกินเย็น" : "")
          + " · คุณเลือกตามคำแนะนำ AI " + followedN + " จาก " + trips.length + " ครั้ง",
        trips: trips.map((t) => { const l = PW.lotById(t.lotId); return ext(t, { lot: l ? l.name : t.lotId, costLabel: PW.money(t.cost) }); })
      };
      const stats = [
        { k: "เลือกตามคำแนะนำ AI", v: trips.length ? Math.round((followedN / trips.length) * 100) + "%" : "—", bg: "#DDF2EA", fg: "#1B6E52" },
        { k: "สถานที่จอดที่ใช้บ่อยที่สุด", v: favLot ? favLot.short : "—", bg: "#E3F0FC", fg: "#1F5BB8" },
        { k: "ค่าจอดเฉลี่ยต่อครั้ง", v: trips.length ? "฿" + hist.avg : "—", bg: "#FFF3D1", fg: "#6B4E00" }
      ];
      const learned = !trips.length ? "ยังไม่มีประวัติการจอด AI จะเรียนรู้หลังจากคุณเริ่มใช้งาน" : n3on
        ? "จาก " + trips.length + " ทริปล่าสุด คุณเลือกตาม AI " + followedN + " ครั้ง และใช้ " + (favLot ? favLot.name : "-") + " บ่อยที่สุด ตอนนี้ AI ใช้ “" + priLabel + "” เป็นค่าเริ่มต้นในการจัดอันดับ"
        : "ปิดการเรียนรู้อยู่ AI จะจัดอันดับจากความชอบที่คุณตั้งไว้เท่านั้น";

      // ที่จอดใกล้ที่สุด (ใช้เมื่อสถานที่โปรดไม่ได้ตั้งที่จอดประจำ)
      const nearestLot = LOTS.filter((l) => l.access.value === "public").sort((a, b) => a.walk.minutes - b.walk.minutes)[0];
      const regular = PW.lotById(U.regularLot) || nearestLot;

      // ----- ตัวเลือกวัน -----
      const dayPicker = !!s.dayPicker;
      const dayOpts = [
        ext({ t: "วันนี้" }, this.chip(dayOffset === 0 && !dayPicker), { pick: () => set({ dayOffset: 0, dayPicker: false, pastWarn: !!s.timeChosen && arrM < nowMin - 1 }) }),
        ext({ t: "พรุ่งนี้" }, this.chip(dayOffset === 1 && !dayPicker), { pick: () => set({ dayOffset: 1, dayPicker: false, pastWarn: false }) }),
        ext({ t: dayOffset > 1 ? PW.thDate(date) : isPlus ? "เลือกวัน" : "เลือกวัน 🔒" }, this.chip(dayOffset > 1 || dayPicker),
          { pick: isPlus ? () => set({ dayPicker: !dayPicker }) : upsell("ดูล่วงหน้าได้ 7 วัน") })
      ];
      const moreDays = [];
      for (let i = 2; i <= 7; i++) {
        const d = PW.addDays(T0, i);
        moreDays.push(ext({ t: PW.thDate(d) }, this.chip(dayOffset === i), { pick: () => set({ dayOffset: i, dayPicker: false, pastWarn: false }) }));
      }


      // ===== ขั้นที่ 3: ปิดถนน / แจ้งเตือน / ประกาศ =====
      const usualH = parseInt(U.usualTime, 10);
      const dayDiff = (d) => Math.round((d - T0) / 86400000);
      const relWord = (n) => (n === 0 ? "วันนี้" : n === 1 ? "พรุ่งนี้" : n === 2 ? "มะรืนนี้" : n === -1 ? "เมื่อวาน" : "");
      const dayName = (d) => { const w = relWord(dayDiff(d)); return w ? w + " (" + PW.thDate(d) + ")" : PW.thDate(d) + " " + (d.getFullYear() + 543); };
      const lotPlace = (id) => PW.lotById(id).name;
      const cleanTitle = closureTitle;
      // ข้อความสั้นของประกาศ เช่น "ถ.ราชดำเนินใน ปิด 06:00–12:00"
      const shortPart = (c) => (c.type === "ปิดถนน"
        ? (c.roads.length && c.roads.length <= 2 && c.roads[0].indexOf("ถ.") === 0 ? c.roads.join(", ") + " ปิด" : "ปิดถนน" + (c.area.indexOf("รอบ") === 0 ? "" : "รอบ") + c.area)
        : cleanTitle(c)) + " " + rangeText(c);
      const pushPart = (c) => (c.type === "ปิดถนน" ? "ปิดถนนบริเวณ" + c.area : c.type === "มีงาน" ? "มีงานที่" + c.area : cleanTitle(c)) + " " + rangeText(c);
      const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);
      const closedNames = (cs) => uniq([].concat.apply([], cs.map((c) => c.closedLots))).map(lotPlace);
      const busierNames = (cs) => uniq([].concat.apply([], cs.map((c) => c.busierLots))).map(lotPlace);

      // จัดกลุ่มประกาศตามวัน (วันเดียวมีหลายประกาศ → รวมเป็นอันเดียว)
      const groups = {};
      D.closures.forEach((c) => {
        const d = closureDate(c), k = PW.ymd(d);
        (groups[k] = groups[k] || { key: k, date: d, items: [] }).items.push(c);
      });
      const groupList = Object.keys(groups).sort().map((k) => groups[k]);

      // ใครได้รับผลกระทบ: ที่จอดประจำ / ลานรอบสถานที่โปรด / ลานในแผนเดินทาง (หรือเลือกรับทุกประกาศ)
      const nearFav = LOTS.filter((l) => l.access.value === "public" && l.walk.minutes <= 6).map((l) => l.id);
      const plannedLot = s.detailId || null;
      const affectReason = (cs) => {
        const ids = [].concat.apply([], cs.map((c) => c.closedLots.concat(c.busierLots)));
        const regs = favs.map((f) => f.regularLot).filter(Boolean).concat([U.regularLot]);
        const hit = regs.find((r) => ids.indexOf(r) !== -1);
        if (hit) return "ที่จอดประจำของคุณ (" + PW.lotById(hit).name + ") ได้รับผลกระทบ";
        if (cs.some((c) => c.closedLots.some((id) => nearFav.indexOf(id) !== -1))) return "สถานที่จอดรอบ" + U.favoritePlace + " (สถานที่โปรด) ได้รับผลกระทบ";
        if (plannedLot && ids.indexOf(plannedLot) !== -1) return "สถานที่จอดในแผนเดินทางของคุณได้รับผลกระทบ";
        if (!favs.length) return "ประกาศในย่านท่าพระจันทร์";
        return allArea ? "คุณเลือกรับทุกประกาศในย่านท่าพระจันทร์" : "";
      };
      const recommendFor = (d, h) => LOTS.map((l) => ({ l: l, st: lotStatus(l, d, h) })).filter((x) => !x.st.closed)
        .sort((a, b) => (a.st.idx - b.st.idx) || (a.l.walk.minutes - b.l.walk.minutes))[0] || null;
      const recText = (d, h) => {
        const r = recommendFor(d, h);
        if (!r) return "ทุกสถานที่จอดปิด ลองเปลี่ยนเวลา";
        const bt = bestTime(r.l, d, h);
        const m = /ก่อน (\d\d):(\d\d)/.exec(bt);
        const soon = m && (+m[1] * 60 + +m[2]) - h * 60 <= 180; // บอกเวลาเฉพาะเมื่อใกล้เวลาที่จะไป
        return r.l.name + " " + PW.LEVELS[r.st.idx].icon + " " + PW.LEVELS[r.st.idx].word + (soon ? " ควรถึงก่อน " + m[1] + ":" + m[2] : "");
      };
      const openAnn = (key) => () => set({ screen: "ann", annDate: key });
      const aiPickFor = (d, h) => { const r = aiScore(LOTS.map((l) => ext(l, { cost: PW.cost(l, hours), st: lotStatus(l, d, h) }))); return r ? { l: r.pick, st: r.pick.st, reason: r.reason } : null; };

      // แถบเตือนบนหน้าแรก (วันนี้–มะรืนนี้ สูงสุด 2 แถบ)
      const banners = groupList.filter((g) => dayDiff(g.date) >= 0 && dayDiff(g.date) <= aheadDays)
        .map((g) => ({ g: g, act: g.items.filter((c) => !c.cancelled && (dayDiff(g.date) > 0 || PW.toMin(c.end) > nowMin)) }))
        .filter((x) => x.act.length).slice(0, 2)
        .map((x) => {
          const cn = closedNames(x.act.filter((c) => c.type !== "ลานปิด"));
          return {
            text: "⚠️ " + relWord(dayDiff(x.g.date)) + ": " + x.act.map(shortPart).join(" · ") + (cn.length ? " · " + cn.join(", ") + "ปิด" : ""),
            isSim: x.act.every((c) => c.source === "simulated"), urgent: x.act.some((c) => c.urgent),
            bg: x.act.some((c) => c.urgent) ? "#FDE3EB" : "#FFF3D1", border: x.act.some((c) => c.urgent) ? "#F6B6C9" : "#FFD978",
            fg: x.act.some((c) => c.urgent) ? "#9E2A4D" : "#5C4400",
            open: openAnn(x.g.key)
          };
        });

      // Push notification 4 แบบ (ส่งเฉพาะคนที่ได้รับผลกระทบ)
      const pushes = [];
      const nightG = groupList.find((g) => dayDiff(g.date) >= 1 && dayDiff(g.date) <= aheadDays && g.items.some((c) => !c.cancelled) && affectReason(g.items.filter((c) => !c.cancelled)));
      if (nightG) {
        const act = nightG.items.filter((c) => !c.cancelled);
        const dd = dayDiff(nightG.date);
        if (nbOn) pushes.push({
          kind: dd > 1 ? "ล่วงหน้า " + dd + " วัน (Plus)" : "คืนก่อน 20:00", when: dd === 1 ? "คืนนี้ 20:00" : PW.thDate(PW.addDays(nightG.date, -1)) + " 20:00",
          title: "🚧 " + (dd === 1 ? "พรุ่งนี้" : relWord(dd) || PW.thDate(nightG.date)) + uniq(act.map(pushPart)).join(" · "),
          body: affectReason(act) + " · แนะนำ " + recText(nightG.date, usualH),
          bg: "#FFF3D1", border: "#FFD978", dot: "#E0A82E", isSim: act.every((c) => c.source === "simulated"), open: openAnn(nightG.key)
        });
        pushes.push({
          kind: "เช้าวันนั้น " + mornT, when: (dd === 1 ? "พรุ่งนี้ " : PW.thDate(nightG.date) + " ") + mornT,
          title: "⛔ วันนี้ " + act.map(shortPart).join(" · "),
          body: (closedNames(act).length ? closedNames(act).join(", ") + "ปิด · " : "") + "แนะนำ " + recText(nightG.date, usualH),
          bg: "#FDE3EB", border: "#F6B6C9", dot: "#E0587F", isSim: act.every((c) => c.source === "simulated"), open: openAnn(nightG.key)
        });
      }
      D.closures.filter((c) => c.urgent && !c.cancelled && dayDiff(closureDate(c)) === 0 && affectReason([c])).forEach((c) => {
        const sh = Math.min(PW.HOURS[PW.HOURS.length - 1], Math.max(PW.HOURS[0], parseInt(c.start, 10)));
        pushes.unshift({
          kind: "ประกาศด่วน (ส่งทันทีที่รู้)", when: "วันนี้ " + PW.minToStr(Math.max(0, PW.toMin(c.start) - 30)),
          title: "📢 ด่วน: " + cleanTitle(c) + " วันนี้ " + rangeText(c),
          body: (busierNames([c]).length ? busierNames([c]).join(", ") + "จะแน่นขึ้น · " : "") + "แนะนำ " + recText(T0, sh),
          bg: "#FDE3EB", border: "#E0587F", dot: "#E0587F", isSim: c.source === "simulated", open: openAnn(PW.ymd(T0))
        });
      });
      D.closures.filter((c) => c.cancelled && dayDiff(closureDate(c)) >= 0 && affectReason([c])).forEach((c) => {
        const d = closureDate(c);
        pushes.push({
          kind: "ยกเลิกการปิด", when: "วันนี้",
          title: "✅ ยกเลิกการปิดถนน ใช้ที่จอดได้ตามปกติ",
          body: (c.roads.length ? c.roads.join(", ") : c.area) + " · " + relWord(dayDiff(d)) + " " + rangeText(c) + " · " + closedNames([c]).join(", ") + "เปิดตามปกติ",
          bg: "#DDF2EA", border: "#A9DCC8", dot: "#2E9E7A", isSim: c.source === "simulated", open: openAnn(PW.ymd(d))
        });
      });

      // หน้าประกาศ
      const firstUpcoming = groupList.find((g) => dayDiff(g.date) >= 0) || groupList[groupList.length - 1];
      const annKey = s.annDate && groups[s.annDate] ? s.annDate : (nightG || firstUpcoming).key;
      const annG = groups[annKey];
      const annDD = dayDiff(annG.date);
      const annRec = recommendFor(annG.date, usualH);
      const TYPE_COL = { "ปิดถนน": ["#FDE3EB", "#9E2A4D"], "ลานปิด": ["#EEF2F7", "#475467"], "มีงาน": ["#E3F0FC", "#1F5BB8"] };
      const ann = {
        dateLabel: dayName(annG.date), past: annDD < 0,
        items: annG.items.map((c) => ({
          title: closureTitle(c), type: c.cancelled ? "ยกเลิกแล้ว" : c.urgent ? "ด่วน · " + typeLabel(c.type) : typeLabel(c.type),
          typeBg: c.cancelled ? "#DDF2EA" : TYPE_COL[c.type][0], typeFg: c.cancelled ? "#1B6E52" : TYPE_COL[c.type][1],
          when: rangeText(c),
          area: c.area, roads: c.roads.length ? c.roads.join(" · ") : "ไม่ได้ระบุ",
          closed: c.closedLots.length ? c.closedLots.map(lotPlace).join(", ") : "ไม่มี",
          busier: c.busierLots.length ? c.busierLots.map(lotPlace).join(", ") : "ไม่มี",
          real: c.source === "real", notReal: c.source !== "real",
          note: c.note || "", hasNote: !!c.note && c.source === "real"
        })),
        hasRec: !!annRec,
        rec: annRec ? annRec.l.name + " " + PW.LEVELS[annRec.st.idx].icon + " " + PW.LEVELS[annRec.st.idx].word + " · ช่วง " + U.usualTime : "ทุกสถานที่จอดปิดช่วง " + U.usualTime,
        recTime: annRec ? bestTime(annRec.l, annG.date, usualH) : "",
        compare: () => set({ screen: "compare", planReady: true, timeChosen: true, dest: U.favoritePlace, dayOffset: annDD, arrH: usualH, dayPicker: false }),
        calendar: groupList.map((g) => {
          const dd = dayDiff(g.date);
          return {
            label: dayName(g.date), on: g.key === annKey,
            bg: g.key === annKey ? "#E3F0FC" : "#FFFFFF",
            summary: g.items.map((c) => cleanTitle(c) + (c.cancelled ? " (ยกเลิก)" : "")).join(" · "),
            tag: g.items.every((c) => c.source === "simulated") ? "ตัวอย่าง" : "ประกาศจริง",
            tagBg: g.items.every((c) => c.source === "simulated") ? "#FFF3D1" : "#DDF2EA",
            tagFg: g.items.every((c) => c.source === "simulated") ? "#6B4E00" : "#1B6E52",
            when: dd < 0 ? "ผ่านมาแล้ว" : "",
            pick: openAnn(g.key)
          };
        })
      };

      // ===== หน้าแรก: การ์ดสถานที่โปรด และ "ที่จอดแนะนำ" ใช้ปลายทาง/วัน/เวลาชุดเดียวกัน =====
      // ปลายทาง+เวลา: แผนล่าสุด (กด "ดูผลการค้นหา") ถ้ามี ไม่งั้นใช้สถานที่โปรด · เลยเวลานั้นของวันนี้แล้ว → พรุ่งนี้
      // เวลาไปถึงของสถานที่โปรดในวันนั้น (Plus ตั้งแยกรายวันได้ในตารางรายสัปดาห์)
      const favTimeOn = (f, d) => (isPlus && f.weekly && f.weekly[d.getDay()]) || f.time || null;
      // แผนล่าสุด = ค่าที่ผู้ใช้กด "ดูที่จอด" ไว้ (เก็บแยกจากค่าที่กำลังแก้ในหน้า "ไปที่ไหน?" และผูกกับบัญชีที่เข้าอยู่)
      const LP = s.lastPlan && s.lastPlan.who === (acct ? acct.id : "") ? s.lastPlan : null;
      const planSet = !!LP;
      const planDest = planSet ? LP.dest : U.favoritePlace;
      const nowM = new Date().getHours() * 60 + new Date().getMinutes();
      const planBase = planSet ? LP.day : 0;
      const soon = Math.round((nowM + 30) / 15) * 15; // ตอนนี้ + 30 นาที ปัดเป็น 15 นาที
      const soonDay = soon >= 1440 ? 1 : 0, soonM = soon % 1440;
      const favHasTime = !!(fav0 && (fav0.time || (isPlus && fav0.weekly && Object.keys(fav0.weekly).length)));
      const baseM = planSet ? LP.m : favHasTime ? PW.toMin(favTimeOn(fav0, T0) || PW.minToStr(soonM)) : soonM;
      const autoDay = planSet ? (planBase === 0 && nowM >= baseM ? 1 : planBase) : favHasTime ? (nowM >= baseM ? 1 : 0) : soonDay; // เลยเวลาของวันนี้แล้ว → พรุ่งนี้
      const homeDay = s.homeDay != null ? s.homeDay : autoDay;
      const homeDate = PW.addDays(T0, homeDay);
      const planM = planSet ? LP.m : favHasTime ? PW.toMin(favTimeOn(fav0, homeDate) || favTimeOn(fav0, T0) || PW.minToStr(soonM)) : soonM;
      const planH = planM / 60;
      const homeDayWord = relWord(homeDay) || PW.thDate(homeDate);
      const homeWhen = homeDayWord + " " + PW.minToStr(planM);
      // สถานะคิดจากช่วงที่จะไปถึง · ลานที่ปิดในช่วงนั้นไม่แสดงในหน้าแรก (ดูได้ในหน้าเปรียบเทียบ)
      const homeBase = LOTS.map((l) => ext(l, { cost: PW.cost(l, hours), st: lotStatus(l, homeDate, planH) })).filter((x) => !x.st.closed);
      const homeAI = aiScore(homeBase);
      const homeNext = rankList(homeBase, profSort).list.filter((x) => !homeAI || x.id !== homeAI.pick.id).slice(0, 2);
      const availKey = (x) => x.st.idx * 1000 + x.st.v;
      const minCost = Math.min.apply(null, homeBase.map((x) => costKey(x.cost)));
      const minWalk = Math.min.apply(null, homeBase.map((x) => x.walk.minutes));
      const minAvail = Math.min.apply(null, homeBase.map(availKey));
      // ป้ายเหตุผล 1 ป้าย ตามเรื่องที่เด่นที่สุด (เป็นจริงเมื่อเทียบกับทุกลานที่เปิด)
      const reasonTag = (x) => {
        const opts = [];
        if (profSort === "walk" && x.walk.minutes === minWalk) opts.push({ t: "เดินน้อยสุด", bg: "#E3F0FC", fg: "#1F5BB8" });
        if (profSort === "avail" && availKey(x) === minAvail) opts.push({ t: "น่าจะว่างที่สุด", bg: "#FFF3D1", fg: "#6B4E00" });
        if (costKey(x.cost) === minCost) opts.push({ t: "ถูกสุด", bg: "#FDE3EB", fg: "#9E2A4D" });
        if (x.walk.minutes === minWalk) opts.push({ t: "เดินน้อยสุด", bg: "#E3F0FC", fg: "#1F5BB8" });
        if (availKey(x) === minAvail) opts.push({ t: "น่าจะว่างที่สุด", bg: "#FFF3D1", fg: "#6B4E00" });
        return opts[0] || { t: "ทางเลือกสำรอง", bg: "#EEF2F7", fg: "#475467" };
      };
      // (เดิม) ทางลัดจากหน้าแรก — ตอนนี้ทุกทางไปหน้า "ไปเมื่อไหร่?" ก่อน ไม่เดาเวลาเอง
      const goHomePlanCompare = () => set({ screen: "plan", dest: planDest, q: planDest, timeChosen: false, planReady: false });
      const homeOpen = () => goHomePlanCompare;
      const homeAiCard = homeAI ? (() => {
        const l = homeAI.pick, L = PW.LEVELS[l.st.idx];
        const bt = bestTime(l, homeDate, planH);
        return { name: l.name, stText: L.icon + " " + L.word + " · " + PW.minToStr(planM), stBg: L.bg, stFg: L.fg, bestTime: bt, hasBestTime: !!bt, userReport: Cloud.reportLine(l.id), hasUserReport: !!Cloud.reportLine(l.id), 
          price: PW.money(l.cost) + (l.cost == null ? "" : " / " + hours + " ชม."), walk: walkText(l), reason: homeAI.reason,
          mapsUrl: mapsUrl(l), nav: () => startNav(l, PW.minToStr(planM), planDest, l.cost, true), open: homeOpen(l) };
      })() : null;
      const homeRecs = homeNext.map((x, i) => {
        const L = PW.LEVELS[x.st.idx], col = PW.stColor(x.st.idx), tg = reasonTag(x);
        return {
          no: i + 1, color: col[0], ink: col[1], name: x.name, ...PW.badge(x, x.st),
          stText: L.icon + " " + L.word + " · " + PW.minToStr(planM), stBg: L.bg, stFg: L.fg, bestTime: bestTime(x, homeDate, planH), hasBestTime: !!bestTime(x, homeDate, planH), userReport: Cloud.reportLine(x.id), hasUserReport: !!Cloud.reportLine(x.id), 
          meta: walkText(x) + " · " + PW.money(x.cost) + (x.cost == null ? "" : " / " + hours + " ชม."),
          tag: tg.t, tagBg: tg.bg, tagFg: tg.fg, border: "1px solid #E4E9F2",
          mapsUrl: mapsUrl(x), nav: () => startNav(x, PW.minToStr(planM), planDest, x.cost, false), open: homeOpen(x)
        };
      });
      const regSt = lotStatus(regular, homeDate, planH);
      const regL = PW.LEVELS[regSt.idx];
      const fav = {
        place: planDest, label: planSet ? "แผนล่าสุด" : "สถานที่โปรด · " + U.favoriteLabel, when: homeWhen,
        dayOpts: [0, 1].map((n) => ext({ t: n === 0 ? "วันนี้" : "พรุ่งนี้" }, this.chip(homeDay === n), { pick: () => set({ homeDay: n }) })),
        reg: "ที่จอดประจำ: " + regular.name, regSt: regSt.closed ? regSt.short : regL.icon + " " + regL.word + " · " + PW.minToStr(planM), regBg: regL.bg, regFg: regL.fg,
        open: goHomePlanCompare
      };
      const home = {
        going: going, hasGoing: !!going,
        planLine: planDest + " · เน้น: " + profLabel, recs: homeRecs, none: !homeAI, ai: homeAiCard, hasAi: !!homeAiCard,
        nextTitle: "ถัดไปตาม “" + profLabel + "”", hasNext: homeRecs.length > 0,
        edit: () => set({ screen: "plan", dest: planDest, q: planDest, timeChosen: false, planReady: false }),
        all: goHomePlanCompare
      };



      // ===== 2. "ที่จอดแนะนำ" บนหน้าแรก — ไม่ใช้เวลาที่จะไป (แอปไม่เดาเวลาเอง) =====
      // ถูกสุด = ค่าจอดชั่วโมงแรก (ฟรีก่อน) → เวลาเดิน · เดินน้อยสุด = เวลาเดินถึง มธ. · ว่างสุด = ความหนาแน่นเฉลี่ยช่วงที่ลานเปิด ทุกวันในสัปดาห์
      // บรรทัด "ตอนนี้" คิดจากเวลาปัจจุบันจริง · ลานที่ปิดทั้งวันวันนี้ (ปฏิทินปิดพื้นที่) / ไม่เปิดให้บุคคลทั่วไป อยู่ท้าย ไม่ได้ป้ายแนะนำ
      const nowHf = nowMin / 60;
      const firstHr = (l) => PW.cost(l, 1);
      const avgDensity = (l) => {
        let sum = 0, n = 0;
        for (let k = 0; k < 7; k++) {
          const d = PW.addDays(T0, k), r = PW.hoursRange(l, d);
          PW.HOURS.forEach((h) => { if (r && (h * 60 < r[0] || h * 60 >= r[1])) return; sum += PW.densityAt(l, d, h); n++; });
        }
        return n ? sum / n : 100;
      };
      const closedAllToday = (l) => {
        const r = PW.hoursRange(l, T0);
        if (!r) return false;
        const hs = PW.HOURS.filter((h) => h * 60 >= r[0] && h * 60 < r[1]);
        return hs.length > 0 && hs.every((h) => { const st = lotStatus(l, T0, h); return st.closed && !!st.closure; });
      };
      const recCmp = {
        money: (a, b) => (costKey(firstHr(a)) - costKey(firstHr(b))) || (a.walk.minutes - b.walk.minutes),
        walk: (a, b) => (a.walk.minutes - b.walk.minutes) || (costKey(firstHr(a)) - costKey(firstHr(b))),
        avail: (a, b) => (a.avgD - b.avgD) || (a.walk.minutes - b.walk.minutes)
      };
      const nowLine = (l) => {
        const st = lotStatus(l, T0, nowHf), r = PW.hoursRange(l, T0);
        if (l.access.value !== "public") return "ตอนนี้: " + st.short;
        if (st.closed) {
          let reopen = st.closure ? st.closure.end : null;
          if (!reopen) { const nx = PW.HOURS.find((h) => h > nowHf && !lotStatus(l, T0, h).closed); if (nx != null) reopen = PW.hhmm(nx); }
          if (!reopen) { const r1 = PW.hoursRange(l, PW.addDays(T0, 1)); return "ตอนนี้: ⛔ ปิด" + (r1 ? " (เปิดพรุ่งนี้ " + PW.minToStr(r1[0]) + ")" : ""); }
          return "ตอนนี้: ⛔ ปิด (เปิด " + reopen + ")";
        }
        const L = PW.LEVELS[st.idx];
        return "ตอนนี้: " + L.icon + " " + L.word + " · " + (r && !(r[0] === 0 && r[1] === 1440) ? "เปิดถึง " + PW.minToStr(r[1]) : "เปิด 24 ชม.");
      };
      const usualWord = (v) => (v < 40 ? "ปกติค่อนข้างว่าง" : v < 70 ? "ปกติปานกลาง" : "ปกติค่อนข้างแน่น");
      const priceWord = (c) => (c == null ? "ไม่ทราบราคา" : c === 0 ? "จอดฟรี" : "฿" + c + "/ชม.");
      const walkWord = (l) => (l.walk.minutes === 0 ? "อยู่ใน มธ." : "เดิน " + l.walk.minutes + " นาที");
      const recAll = LOTS.map((l) => ext(l, { down: closedAllToday(l) || l.access.value !== "public", avgD: avgDensity(l) }))
        .sort((a, b) => ((a.down ? 1 : 0) - (b.down ? 1 : 0)) || recCmp[profSort](a, b))
        .map((l, i) => {
          const main = profSort === "money" ? priceWord(firstHr(l)) : profSort === "walk" ? walkWord(l) : usualWord(l.avgD);
          const rest = [priceWord(firstHr(l)), walkWord(l), usualWord(l.avgD)].filter((x) => x !== main).join(" · ");
          const st = lotStatus(l, T0, nowHf);
          return {
            id: l.id, name: l.name, main: main, rest: rest, now: nowLine(l), ...PW.badge(l, st),
            nowFg: st.closed ? "#9E2A4D" : "#475467",
            hasTag: i === 0 && !l.down, border: i === 0 && !l.down ? "2px solid #3F7FE0" : "1px solid #E4E9F2",
            open: () => set({ screen: "detail", detailId: l.id, planReady: false, dayOffset: 0, arrH: nowHf, picker: null })
          };
        });
      const recs = {
        title: "ที่จอดแนะนำ · เน้น" + profLabel, top: recAll.slice(0, 3), all: recAll,
        goAll: () => set({ screen: "recAll" }),
        change: () => set({ prefSheet: true }),
        sheet: !!s.prefSheet,
        opts: PRI.map((p) => ext(p, this.chip(p.k === profSort), { pick: () => {
          if (acct) { acct.prefs.sort = p.k; } else Store.db.guestSort = p.k;
          Store.save(); set({ prefSheet: false, pri: null });
        } })),
        close: () => set({ prefSheet: false })
      };
      home.recs = recs;

      // ===== 3. สถานที่โปรด (ฟรี ไม่จำกัด): ค้นหา → เลือกสถานที่ → sheet "บันทึกเป็นสถานที่โปรด" =====
      // เก็บแค่ ชื่อเรียก + เวลาที่ต้องไปถึง (ไม่บังคับ) · ไม่ตั้งเวลา = ใช้ตอนนี้ + 30 นาที
      const favSheetFor = (f, place) => ({ favSheet: f
        ? { id: f.id, place: f.place, label: f.label || "", timeOn: !!f.time, time: f.time || "09:00", travel: f.travelMinutes ? String(f.travelMinutes) : "", pref: f.pref || profSort }
        : { id: null, place: place, label: "", timeOn: false, time: "09:00", travel: "", pref: profSort }, confirmDel: false });
      const openFavSheet = (f, place) => (acct ? set(favSheetFor(f, place))
        : set({ guestSheet: "บันทึกสถานที่โปรด", guestAction: place ? { type: "saveFav", place: place } : null }));
      const fs = s.favSheet || null;
      const setFs = (patch) => set({ favSheet: ext(fs, patch) });
      const validTime = (v) => /^\d{2}:\d{2}$/.test(v || "");
      const favSheet = fs ? {
        title: fs.id ? "แก้ไขสถานที่โปรด" : "บันทึกเป็นสถานที่โปรด", place: fs.place, isEdit: !!fs.id,
        label: fs.label, onLabel: (e) => setFs({ label: e.target.value }),
        chips: ["เรียน", "ทำงาน", "อื่น ๆ"].map((x) => ext({ t: x }, this.chip(x === "อื่น ๆ" ? !!fs.label && ["เรียน", "ทำงาน"].indexOf(fs.label) === -1 : fs.label === x), {
          pick: () => { if (x === "อื่น ๆ") { setFs({ label: "" }); const el = document.getElementById("favLabel"); if (el) el.focus(); } else setFs({ label: x }); } })),
        time: this.tog(fs.timeOn), timeOn: fs.timeOn, timeValue: fs.time,
        toggleTime: () => setFs({ timeOn: !fs.timeOn }),
        onTime: (e) => { if (validTime(e.target.value)) setFs({ time: e.target.value }); },
        prefOpts: PRI.map((p) => ext(p, this.chip(p.k === (fs.pref || profSort)), { pick: () => setFs({ pref: p.k }) })),
        openTime: () => set({ picker: { target: "fav", h: parseInt(fs.time, 10) || 9, m: parseInt(fs.time.slice(3), 10) || 0 } }),
        travel: fs.travel || "", onTravel: (e) => setFs({ travel: e.target.value.replace(/\D/g, "").slice(0, 3) }),
        mapsHref: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(fs.place),
        save: () => {
          if (!acct) return;
          const tv = parseInt(fs.travel, 10);
          const item = { id: fs.id || Cloud.uuid(), place: fs.place, label: (fs.label || "").trim() || "ที่ไปบ่อย", time: fs.timeOn ? fs.time : null, travelMinutes: tv >= 1 && tv <= 600 ? tv : null, pref: fs.pref || null };
          const i = acct.favorites.findIndex((f) => f.id === item.id);
          if (i === -1) acct.favorites.push(item); else acct.favorites[i] = ext(acct.favorites[i], item);
          Store.save();
          const after = { favSheet: null, activeFav: item.id, homeDay: null, lastPlan: null, searchMode: null };
          if (screen === "search" && s.searchMode === "fav") this.navBackTo("favList", after); else set(after); // เพิ่มจากหน้ารายการ → กลับหน้ารายการ
          this.flash(i === -1 ? "บันทึก " + item.place + " เป็นสถานที่โปรดแล้ว" : "บันทึกการแก้ไขแล้ว");
        },
        askDelete: () => set({ confirmDel: true }),
        del: () => { if (acct) { acct.favorites = acct.favorites.filter((f) => f.id !== fs.id); Store.save(); } set({ confirmDel: false, favSheet: null, activeFav: null, homeDay: null }); this.flash("ลบสถานที่โปรดแล้ว"); },
        keep: () => set({ confirmDel: false }),
        close: () => set({ favSheet: null, confirmDel: false })
      } : null;
      const favList = favs.map((f) => ({
        label: f.label, place: f.place, when: f.time ? "ต้องไปถึง " + f.time : "ไม่ได้ตั้งเวลา",
        edit: () => openFavSheet(f)
      }));
      // การ์ดสถานที่โปรดบนหน้าแรก (เลื่อนซ้าย-ขวาได้) · การ์ดที่เลือกใช้คำนวณ "ที่จอดสำหรับคุณ"
      const homeFavs = favs.map((f) => {
        const on = fav0 && f.id === fav0.id;
        const t0 = favTimeOn(f, T0);
        const fd = on ? homeDay : t0 ? (nowM >= PW.toMin(t0) ? 1 : 0) : soonDay;
        const fdate = PW.addDays(T0, fd), ft = favTimeOn(f, fdate), fm = ft ? PW.toMin(ft) : soonM;
        const rl = PW.lotById(f.regularLot) || nearestLot, rs = lotStatus(rl, fdate, fm / 60), RL = PW.LEVELS[rs.idx];
        const fp = PRI.find((p) => p.k === (f.pref || profSort));
        return {
          title: (f.label || "ที่ไปบ่อย") + " · " + f.place, sub: (f.time ? "ถึง " + f.time + " · " : "") + "เน้น" + fp.label,
          find: () => openPlanFor(f.place, f),
          label: f.label, place: f.place, when: (relWord(fd) || PW.thDate(fdate)) + " " + PW.minToStr(fm),
          border: on && favs.length > 1 ? "2px solid #3F7FE0" : "1px solid #E4E9F2", width: favs.length > 1 ? "286px" : "100%",
          reg: (f.regularLot ? "ที่จอดประจำ: " : "ที่จอดใกล้สุด: ") + rl.name, regSt: rs.closed ? rs.short : RL.icon + " " + RL.word, regBg: RL.bg, regFg: RL.fg,
          dayOpts: [0, 1].map((n) => ext({ t: n === 0 ? "วันนี้" : "พรุ่งนี้" }, this.chip(on && homeDay === n), { pick: () => set({ activeFav: f.id, homeDay: n, lastPlan: null }) })),
          select: () => set({ activeFav: f.id, homeDay: null, lastPlan: null }),
          edit: () => openFavSheet(f),
          open: () => { const d = on ? homeDay : fd; const tt = favTimeOn(f, PW.addDays(T0, d)); openPlanFor(f.place, f); }
        };
      });
      // ตารางรายสัปดาห์ (Plus) — ตั้งในหน้า ParkWise Plus
      const DAYN = [[1, "จ"], [2, "อ"], [3, "พ"], [4, "พฤ"], [5, "ศ"], [6, "ส"], [0, "อา"]];
      const weekly = favs.map((f) => ({
        title: f.label + " · " + f.place, base: f.time ? "ถ้าไม่ตั้ง ใช้ " + f.time : "ถ้าไม่ตั้ง ต้องเลือกเวลาทุกครั้ง",
        days: DAYN.map((d) => ({
          day: d[1], id: "wk-" + f.id + "-" + d[0], value: (f.weekly && f.weekly[d[0]]) || "", label: (f.weekly && f.weekly[d[0]]) || "ไม่ตั้ง",
          open: () => { const v = (f.weekly && f.weekly[d[0]]) || f.time || "09:00"; set({ picker: { target: "weekly", favId: f.id, day: d[0], h: parseInt(v, 10), m: parseInt(v.slice(3), 10) } }); },
          on: (e) => {
            const v = e.target.value; f.weekly = ext(f.weekly || {}, {});
            if (validTime(v)) f.weekly[d[0]] = v; else delete f.weekly[d[0]];
            Store.save(); set({ prefTick: Date.now() });
          }
        }))
      }));

      // แผ่นล่าง: แจ้งข้อมูลผิด (ข้อ 27) / รายงานสถานะหลังนำทาง (ข้อ 31)
      const repLot = s.report ? PW.lotById(s.report) : null;
      const sheetReport = repLot ? {
        name: repLot.name,
        opts: ["สถานที่จอดปิด", "ราคาผิด", "สถานะผิด", "อื่น ๆ"].map((o) => ({ t: o, pick: () => { set({ report: null }); this.flash("ขอบคุณ! ส่งรายงาน “" + o + "” ของ " + repLot.name + " แล้ว"); } })),
        close: () => set({ report: null })
      } : null;
      // วันนี้เปิด/ปิด สำหรับหน้ารายละเอียด (ข้อ 28)
      const dayStatusOf = (l) => {
        if (l.access.value !== "public") return { t: "⛔ " + l.access.text, bg: "#EEF2F7", fg: "#475467" };
        const r = PW.hoursRange(l, date);
        if (!r) return { t: "⛔ " + dayWord + "ปิด", bg: "#EEF2F7", fg: "#475467" };
        const cl = closuresOn(date).filter((c) => c.closedLots.indexOf(l.id) !== -1);
        if (cl.length) return { t: "⚠️ " + dayWord + "เปิด " + PW.hoursText(l, date) + " แต่ปิด " + cl.map(rangeText).join(", ") + " ตามประกาศ", bg: "#FFF3D1", fg: "#5C4400" };
        return { t: "✅ " + dayWord + "เปิด · " + PW.hoursText(l, date), bg: "#DDF2EA", fg: "#1B6E52" };
      };



      // ===== 2. ParkWise Plus =====
      const PRICE = { monthly: { t: "รายเดือน", p: "฿29", per: "/เดือน" }, yearly: { t: "รายปี", p: "฿290", per: "/ปี" } };
      const METHODS = [
        { k: "card", t: "บัตรเครดิต/เดบิต", d: "บัตรทดสอบ •••• 4242 (ไม่เก็บเลขบัตรจริง)" },
        { k: "promptpay", t: "PromptPay", d: "สแกน QR ในแอปธนาคาร" },
        { k: "appstore", t: "App Store", d: "ชำระผ่านบัญชี Apple" }
      ];
      const payPlan = s.payPlan || "monthly", payMethod = s.payMethod || "card";
      const fmtDate = (ms) => { const d = new Date(ms); return PW.thDate(d) + " " + (d.getFullYear() + 543); };
      const plus = {
        isPlus: isPlus, notPlus: !isPlus,
        rows: [
          ["สถานะ 3 ระดับ · เปรียบเทียบ · นำทาง", "✓", "✓"],
          ["เวลาที่ควรไป", "✓", "✓"],
          ["สถานที่โปรด", "ไม่จำกัด", "ไม่จำกัด"],
          ["เตือนปิดถนนของสถานที่โปรด", "คืนก่อน 20:00 + เช้า 06:00", "ล่วงหน้า 3 วัน + ตั้งเวลาเอง + ทุกประกาศในย่าน"],
          ["ดูล่วงหน้า", "วันนี้–พรุ่งนี้", "7 วัน"],
          ["สรุปค่าใช้จ่าย", "ทุกเดือน (ย้อนหลังรายเดือน)", "ทั้งปี + ส่งออก CSV"],
          ["แจ้งเตือน “ออกจากบ้านกี่โมงดี” ทุกเช้า", "—", "✓"],
          ["ตารางรายสัปดาห์", "—", "✓"],
          ["โฆษณา", "แบนเนอร์เล็ก", "ไม่มี"]
        ].map((r, i) => ({ f: r[0], free: r[1], plus: r[2], bg: i % 2 ? "#FFFFFF" : "#F7F9FC" })),
        plans: ["monthly", "yearly"].map((k) => ext({ k: k, t: PRICE[k].t, p: PRICE[k].p, per: PRICE[k].per, note: k === "yearly" ? "ประหยัด 2 เดือน" : "ยกเลิกได้ทุกเมื่อ" },
          { border: payPlan === k ? "2px solid #2F6BD0" : "1px solid #D0D8E6", bg: payPlan === k ? "#EEF5FD" : "#FFFFFF", pressed: payPlan === k },
          { pick: () => set({ payPlan: k }) })),
        methods: METHODS.map((m) => ext(m, { dot: payMethod === m.k ? "◉" : "○", pressed: payMethod === m.k, border: payMethod === m.k ? "#2F6BD0" : "#D0D8E6" },
          { pick: () => set({ payMethod: m.k }) })),
        isPromptPay: payMethod === "promptpay",
        priceLine: "ทดลองฟรี 7 วัน จากนั้น " + PRICE[payPlan].p + PRICE[payPlan].per,
        open: acct ? () => set({ screen: "plus" }) : () => set({ guestSheet: "สมัคร ParkWise Plus" }),
        start: () => set({ screen: "pay" }),
        subscribe: () => {
          if (!acct) return;
          acct.plus = { plan: payPlan, method: payMethod, startedAt: Date.now(), trialEnds: Date.now() + 7 * 864e5 };
          Store.save(); set({ screen: "paySuccess", upsell: null });
        },
        trialText: acct && acct.plus ? "ทดลองฟรีถึง " + fmtDate(acct.plus.trialEnds) + " จากนั้น " + PRICE[acct.plus.plan].p + PRICE[acct.plus.plan].per : "",
        planText: acct && acct.plus ? "แพ็กเกจ" + PRICE[acct.plus.plan].t + " · " + PRICE[acct.plus.plan].p + PRICE[acct.plus.plan].per : "",
        methodText: acct && acct.plus ? (METHODS.find((m) => m.k === acct.plus.method) || METHODS[0]).t : "",
        switchText: acct && acct.plus ? (acct.plus.plan === "monthly" ? "เปลี่ยนเป็นรายปี (฿290/ปี)" : "เปลี่ยนเป็นรายเดือน (฿29/เดือน)") : "",
        switchPlan: () => { if (acct && acct.plus) { acct.plus.plan = acct.plus.plan === "monthly" ? "yearly" : "monthly"; Store.save(); set({ prefTick: Date.now() }); this.flash("เปลี่ยนแพ็กเกจแล้ว"); } },
        manage: () => set({ screen: "plusManage" }),
        askCancel: () => set({ confirmCancel: true }),
        cancel: () => { if (acct) { acct.plus = null; Store.save(); } this.navBackTo("profile", { confirmCancel: false }); this.flash("ยกเลิกแพ็กเกจแล้ว · กลับเป็นบัญชีฟรี"); },
        keep: () => set({ confirmCancel: false }),
        done: () => set({ screen: "home" })
      };
      const upsellSheet = s.upsell ? {
        feature: s.upsell, go: () => set({ upsell: null, screen: "plus" }), close: () => set({ upsell: null })
      } : null;

      // แจ้งเตือนเช้า "ออกจากบ้านกี่โมงดี" (Plus): มีเวลาเดินทางของสถานที่โปรด → บอกเวลาออก · ไม่มี → บอกว่าควรถึงลานก่อนกี่โมง
      let leavePush = null;
      if (leaveOn && fav0 && fav0.time) {
        const fm = PW.toMin(fav0.time), tm = fav0.travelMinutes || 0;
        const nowMin2 = new Date().getHours() * 60 + new Date().getMinutes();
        let dd2 = 0;
        for (let k = 0; k < 8; k++) { const d = PW.addDays(T0, k); if ((!fav0.days || fav0.days.indexOf(d.getDay()) !== -1) && (k > 0 || nowMin2 < fm - tm)) { dd2 = k; break; } }
        const ld = PW.addDays(T0, dd2);
        const pick = aiPickFor(ld, fm / 60);
        if (pick) {
          const L = PW.LEVELS[pick.st.idx], walk = pick.l.walk.minutes, arriveBy = Math.floor((fm - walk) / 5) * 5; // ปัดลงทีละ 5 นาที
          const tag = (fav0.label && fav0.label !== "ที่ไปบ่อย" ? fav0.label + " " : "เวลา ") + PW.minToStr(fm);
          const base = { kind: "ออกจากบ้านกี่โมงดี (Plus)", bg: "#E3F0FC", border: "#B9DDF7", dot: "#2F6BD0",
            open: () => set({ screen: "compare", planReady: true, timeChosen: true, dest: fav0.place, dayOffset: dd2, arrH: fm / 60, dayPicker: false, pri: fav0.pref || null }) };
          leavePush = tm ? ext(base, {
            when: (relWord(dd2) || PW.thDate(ld)) + " " + PW.minToStr(Math.max(0, arriveBy - tm - 10)),
            title: "ออก " + PW.minToStr(Math.max(0, Math.floor((arriveBy - tm) / 5) * 5)) + " จะได้จอด " + pick.l.name + " " + L.icon + " ทัน " + tag,
            body: "เดินทาง " + tm + " นาที + เดินจากที่จอด " + walk + " นาที · " + fav0.place
          }) : ext(base, {
            when: (relWord(dd2) || PW.thDate(ld)) + " " + PW.minToStr(Math.max(0, arriveBy - 60)),
            title: "ควรถึง " + pick.l.name + " ก่อน " + PW.minToStr(Math.max(0, arriveBy)) + " จะได้จอด " + L.icon,
            body: "เดินจากที่จอด " + walk + " นาที ถึง " + fav0.place + " ทัน " + tag,
            hasLink: true, linkText: "ใส่เวลาเดินทางเพื่อให้บอกเวลาออกจากบ้าน", link: () => openFavSheet(fav0)
          });
        }
      }

      // สรุปค่าใช้จ่ายทั้งปี + ส่งออก CSV (Plus)
      const Y = (acct && acct.yearHistory) || { year: T0.getFullYear(), months: [] };
      const yearMonths = Y.months.concat([{ m: D.currentMonthLabel.short, v: total }]);
      const yearTotal = yearMonths.reduce((a, m) => a + m.v, 0);
      const yMax = Math.max.apply(null, yearMonths.map((m) => m.v));
      const csvCell = (v) => '"' + String(v).replace(/"/g, '""') + '"';
      const csv = "﻿" + [["วันที่", "เวลา", "ปลายทาง", "สถานที่จอด", "ชั่วโมง", "ค่าจอด (บาท)"].map(csvCell).join(",")]
        .concat(trips.map((tr) => { const l = PW.lotById(tr.lotId); return [tr.d, tr.time, tr.place, l ? l.name : tr.lotId, tr.hrs, tr.cost].map(csvCell).join(","); }))
        .concat(["", [csvCell("เดือน (" + (Y.year + 543) + ")"), csvCell("ค่าใช้จ่ายรวม (บาท)")].join(",")])
        .concat(yearMonths.map((m) => [m.m, m.v].map(csvCell).join(","))).join("\n");
      const year = {
        label: "ปี " + (Y.year + 543), total: yearTotal, avg: Math.round(yearTotal / yearMonths.length),
        cols: "repeat(" + yearMonths.length + ", minmax(0, 1fr))",
        months: yearMonths.map((m, i) => ({ m: m.m, v: m.v, h: Math.max(4, Math.round((m.v / (yMax || 1)) * 70)), bg: i === yearMonths.length - 1 ? "#3F7FE0" : "#C7DDF5" })),
        csvHref: "data:text/csv;charset=utf-8," + encodeURIComponent(csv), csvName: "parkwise-" + Y.year + ".csv",
        exported: () => setTimeout(() => this.flash("ส่งออกไฟล์ CSV แล้ว"), 0)
      };

      // โฆษณา (บัญชีฟรีเท่านั้น · แบนเนอร์เล็ก ไม่มี popup) และลานผู้สนับสนุน (ไม่มีผลต่ออันดับ)
      const ad = D.ads[T0.getDate() % D.ads.length];
      const sp = D.sponsor;

      // ===== 1. เข้าใช้งาน =====
      // หน้าแรก: เข้าสู่ระบบ / สมัครสมาชิก / Google / ดูก่อน / ลืมรหัสผ่าน
      const FRESH = { authId: "", authErr: null, authExists: false, pw: "", pwErr: null, showPw: false, otp: "", otpErr: null, pw1: "", pw2: "", setErr: null, accept: false, loginErr: null };
      // หลังเข้าระบบ: ถ้ายังไม่เคยถามเรื่องแจ้งเตือน → หน้าขออนุญาตก่อน
      // แล้วกลับไปหน้าที่กดค้างไว้ในโหมดดูก่อน และทำสิ่งนั้นต่อ (ถ้ามี) ไม่งั้นไปหน้าแรก
      const resume = () => {
        const pd = this._pending; this._pending = null;
        if (!pd) return set(ext({ screen: "home", guestSheet: null }, FRESH));
        set(ext({ screen: pd.screen }, pd.state || {}, FRESH, { guestSheet: null }));
        if (pd.action && pd.action.type === "saveFav") this.setState(favSheetFor(null, pd.action.place));
        if (pd.action && pd.action.type === "screen") this.setState(pd.action.state);
        if (pd.action && pd.action.type === "report") {
          const gn = (Store.db.guestNotifs || []).find((x) => x.id === pd.action.notifId);
          if (gn) { gn.answered = "ส่งแล้ว"; gn.answeredAt = Date.now(); Store.save(); }
          sendReport(pd.action.lotId, pd.action.status); this.flash("ส่งรายงานแล้ว ขอบคุณที่ช่วยรายงาน");
        }
      };
      // ===== 1. ขั้นตอนสมัครให้ครบ: profiles.onboarded = false → พาไปขั้นที่ยังไม่ได้ทำเสมอ (รวมกรณีปิดแอปกลางทาง) =====
      // อีเมล: ตั้งรหัสผ่าน → ตั้งค่าเริ่มต้น → ขอเปิดแจ้งเตือน · Google / เบอร์โทร: ตั้งค่าเริ่มต้น → ขอเปิดแจ้งเตือน
      const onboardStep = (a) => {
        if (!a || a.onboarded) return null;
        if (!a.viaGoogle && !a.viaPhone && !a.pwSet) return "setpw";
        if (!a.setupDone) return "setup";
        return "perm";
      };
      const goStep = (a, step) => {
        if (step === "setpw") return set(ext({ screen: "setpw", otpMode: "signup", otpKind: "email", otpId: a.email }, FRESH));
        if (step === "setup") return set(ext({ screen: "setup", setupSocial: a.viaGoogle, suNick: a.nickname || (a.viaPhone ? "" : a.email.split("@")[0]), suSort: a.prefs.sort || "money" }, FRESH));
        return set(ext({ screen: "perm", permNext: "__resume" }, FRESH));
      };
      const afterSignIn = () => { const u = Store.user(); const st = onboardStep(u); return st ? goStep(u, st) : resume(); };
      this._afterSignIn = afterSignIn;
      // อีเมล / เบอร์โทร (แท็บในหน้าเข้าสู่ระบบ สมัครสมาชิก และลืมรหัสผ่าน)
      const idKind = s.idKind === "phone" ? "phone" : "email";
      const parsed = Store.parseId(s.authId || "", idKind);
      const loginEmail = (p) => (p.kind === "phone" ? Cloud.phoneEmail(p.id) : p.id);
      const PHONE_OTP = "123456"; // OTP จำลองของเบอร์โทร (prototype ไม่ส่ง SMS · ระบุใน README เท่านั้น ไม่แสดงบนจอ)
      // คำขอที่ต้องรอเครือข่าย: กันกดซ้ำ + แสดงแถบ "กำลังเชื่อมต่อ…"
      const run = async (fn) => { if (this.state && this.state.busy) return; this.setState({ busy: true }); try { await fn(); } finally { this.setState({ busy: false }); } };
      const startOtp = (mode, id, kind) => {
        set({ screen: "otp", otpMode: mode, otpId: id, otpKind: kind || "email", otp: "", otpErr: null, otpSentAt: Date.now() });
        clearInterval(this._otpTimer);
        this._otpTimer = setInterval(() => {
          const st = this.state || {};
          if (st.screen !== "otp" || Date.now() - st.otpSentAt > 61000) { clearInterval(this._otpTimer); return; }
          this.setState({ otpTick: Date.now() }); // นับถอยหลัง "ส่งอีกครั้ง"
        }, 1000);
      };
      const LOGIN_FAIL = "เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง";
      const idField = {
        id: s.authId || "", err: s.authErr, border: s.authErr ? "#D92D20" : "#D0D8E6", exists: !!s.authExists,
        label: idKind === "phone" ? "เบอร์โทร" : "อีเมล", placeholder: idKind === "phone" ? "0812345678" : "name@example.com",
        inputmode: idKind === "phone" ? "tel" : "email", autocomplete: idKind === "phone" ? "tel" : "email",
        onId: (e) => set({ authId: e.target.value, authErr: null, authExists: false })
      };
      const idTabs = [["email", "อีเมล"], ["phone", "เบอร์โทร"]].map((o) => ext({ t: o[1] }, this.chip(idKind === o[0]),
        { pick: () => set({ idKind: o[0], authId: "", authErr: null, authExists: false, pwErr: null }) }));
      const pwType = s.showPw ? "text" : "password", eye = s.showPw ? "ซ่อน" : "แสดง";
      const auth = {
        field: idField, tabs: idTabs,
        goSignin: () => set(ext({ screen: "signin" }, FRESH, { authId: s.authId || "" })),
        goSignup: () => set(ext({ screen: "signupId", setupSocial: false }, FRESH)),
        goForgot: () => set(ext({ screen: "forgotId" }, FRESH, { authId: s.authId || "" })),
        back: () => this.navBack(),
        // Google ผ่าน Supabase: ไปหน้า Google แล้วกลับมาที่แอป (บัญชีใหม่ → ตั้งค่าเริ่มต้น · บัญชีเดิม → หน้าแรก)
        google: () => run(async () => {
          if (!Cloud.enabled) return set({ loginErr: LOGIN_FAIL });
          try { if (this._pending) sessionStorage.setItem("pw_pending", JSON.stringify(this._pending)); } catch (e) {}
          try { await Cloud.google(); } catch (e) { set({ loginErr: Cloud.errText(e) === Cloud.NET ? Cloud.NET : LOGIN_FAIL }); }
        }),
        err: s.loginErr || "", hasErr: !!s.loginErr,
        // เข้าสู่ระบบ (อีเมล หรือ เบอร์โทร → อีเมลแทนของเบอร์)
        pw: s.pw || "", pwErr: s.pwErr, pwType: pwType, eye: eye, togglePw: () => set({ showPw: !s.showPw }),
        onPw: (e) => set({ pw: e.target.value, pwErr: null }),
        signin: () => run(async () => {
          if (parsed.err) return set({ authErr: parsed.err });
          if (!s.pw) return set({ pwErr: "กรุณากรอกรหัสผ่าน" });
          try { const user = await Cloud.signInPassword(loginEmail(parsed), s.pw); await this.enter(user); afterSignIn(); }
          catch (e) { const t = Cloud.errText(e); set({ pwErr: idKind === "phone" ? t.replace("อีเมลหรือรหัสผ่าน", "เบอร์โทรหรือรหัสผ่าน") : t }); }
        }),
        // สมัครสมาชิก ①: มีบัญชีแล้ว → ชวนเข้าสู่ระบบ · ยังไม่มี → รหัส 6 หลัก (อีเมลจริง / เบอร์โทรจำลอง)
        signupNext: () => run(async () => {
          if (parsed.err) return set({ authErr: parsed.err });
          try {
            if (await Cloud.emailRegistered(loginEmail(parsed))) return set({ authErr: "มีบัญชีนี้แล้ว", authExists: true });
            if (parsed.kind === "email") await Cloud.sendSignupOtp(parsed.id);
            startOtp("signup", parsed.id, parsed.kind);
          } catch (e) { set({ authErr: Cloud.errText(e) }); }
        }),
        // ลืมรหัสผ่าน ①
        forgotNext: () => run(async () => {
          if (parsed.err) return set({ authErr: parsed.err });
          try { if (parsed.kind === "email") await Cloud.sendResetOtp(parsed.id); startOtp("reset", parsed.id, parsed.kind); }
          catch (e) { set({ authErr: Cloud.errText(e) }); }
        })
      };
      // OTP 6 หลัก (อีเมล: ตรวจกับ Supabase · เบอร์โทร: จำลอง ตรวจซ้ำที่ Vercel Function ตอนสร้าง/รีเซ็ตบัญชี)
      const otpDigits = (s.otp || "").split("");
      const left = Math.max(0, 60 - Math.floor((Date.now() - (s.otpSentAt || 0)) / 1000));
      const toSetpw = (code) => set({ screen: "setpw", otpCode: code, pw1: "", pw2: "", setErr: null, accept: false, showPw: false });
      const verifyOtp = (code) => run(async () => {
        if (s.otpKind === "phone") return code === PHONE_OTP ? toSetpw(code) : set({ otp: "", otpErr: "รหัสไม่ถูกต้องหรือหมดอายุ ลองอีกครั้ง" });
        try { await Cloud.verify(s.otpId, code, s.otpMode === "reset" ? "recovery" : "email"); toSetpw(code); }
        catch (e) { set({ otp: "", otpErr: Cloud.errText(e) }); }
      });
      const otp = {
        mode: s.otpMode, signup: s.otpMode === "signup",
        title: s.otpMode === "reset" ? "ลืมรหัสผ่าน" : "ยืนยันตัวตน",
        to: Store.display(s.otpId || ""), err: s.otpErr, border: s.otpErr ? "#D92D20" : "#D0D8E6",
        boxes: [0, 1, 2, 3, 4, 5].map((i) => ({
          id: "otp" + i, v: otpDigits[i] || "", aria: "รหัสหลักที่ " + (i + 1),
          on: (e) => {
            const raw = e.target.value.replace(/\D/g, "");
            const cur = (s.otp || "").split("");
            if (raw.length > 1) raw.split("").forEach((ch, k) => { if (i + k < 6) cur[i + k] = ch; }); // วางรหัสทั้งชุด
            else cur[i] = raw;
            const code = cur.join("").slice(0, 6);
            this.setState({ otp: code, otpErr: null });
            const nx = document.getElementById("otp" + Math.min(5, raw ? i + raw.length : i));
            if (nx) nx.focus();
            if (/^\d{6}$/.test(code)) verifyOtp(code);
          }
        })),
        verify: () => verifyOtp(s.otp || ""),
        resendText: left > 0 ? "ส่งรหัสอีกครั้งได้ใน " + left + " วินาที" : "ส่งรหัสอีกครั้ง",
        resendFg: left > 0 ? "#98A2B3" : "#2F6BD0",
        resend: () => { if (left === 0) run(async () => {
          try {
            if (s.otpKind !== "phone") await (s.otpMode === "reset" ? Cloud.sendResetOtp(s.otpId) : Cloud.sendSignupOtp(s.otpId));
            startOtp(s.otpMode, s.otpId, s.otpKind); this.flash("ส่งรหัสใหม่แล้ว");
          } catch (e) { set({ otpErr: Cloud.errText(e) }); }
        }); },
        back: () => this.navBack()
      };
      // ตั้งรหัสผ่าน (สมัครใหม่ ③ / ลืมรหัสผ่าน)
      const setpw = {
        signup: s.otpMode === "signup", title: s.otpMode === "reset" ? "ตั้งรหัสผ่านใหม่" : "ตั้งรหัสผ่าน",
        pw1: s.pw1 || "", pw2: s.pw2 || "", type: pwType, eye: eye,
        err: s.setErr, accept: !!s.accept, box: s.accept ? "☑" : "☐",
        on1: (e) => set({ pw1: e.target.value, setErr: null }), on2: (e) => set({ pw2: e.target.value, setErr: null }),
        togglePw: () => set({ showPw: !s.showPw }), toggleAccept: () => set({ accept: !s.accept, setErr: null }),
        cta: s.otpMode === "reset" ? "บันทึกรหัสผ่านใหม่" : "ถัดไป",
        submit: () => run(async () => {
          const a = s.pw1 || "", b = s.pw2 || "";
          if (s.otpMode === "signup" && s.otpKind !== "phone" && !Store.user() && !s.otpCode) return set({ screen: "login" });
          if (a.length < 8) return set({ setErr: "รหัสผ่านต้องมีอย่างน้อย 8 ตัว" });
          if (a !== b) return set({ setErr: "รหัสผ่านทั้งสองช่องไม่ตรงกัน" });
          if (s.otpMode === "signup" && !s.accept) return set({ setErr: "กรุณายอมรับข้อกำหนดการใช้งานและนโยบายความเป็นส่วนตัว" });
          const id = s.otpId, phone = s.otpKind === "phone";
          const backToSignin = () => { this.navBackTo("signin", ext(FRESH, { authId: id, idKind: phone ? "phone" : "email" })); this.flash("ตั้งรหัสผ่านใหม่แล้ว เข้าสู่ระบบได้เลย"); };
          try {
            if (phone) {
              // เบอร์โทร: สร้าง/รีเซ็ตบัญชีที่ Vercel Function (service role) แล้วเข้าสู่ระบบด้วยอีเมลแทนของเบอร์
              await Cloud.phoneApi(s.otpMode === "reset" ? "phone-reset" : "phone-signup", { phone: id, otp: s.otpCode, password: a });
              if (s.otpMode === "reset") return backToSignin();
              const pu = await Cloud.signInPassword(Cloud.phoneEmail(id), a);
              await this.enter(pu); return afterSignIn();
            }
            const user = await Cloud.setPassword(a);
            if (s.otpMode === "reset") { await Cloud.signOut(); Store.signOut(); return backToSignin(); }
            const ac = Store.user() || await this.enter(user);
            ac.pwSet = true; Store.save();
            afterSignIn(); // → ตั้งค่าเริ่มต้น
          } catch (e) {
            if (e.code === "exists") return set({ setErr: "มีบัญชีของเบอร์นี้แล้ว กลับไปเข้าสู่ระบบได้เลย" });
            set({ setErr: Cloud.errText(e) });
          }
        }),
        back: () => this.navBack()
      };
      // ตั้งค่าเริ่มต้น ④ (ข้ามได้) — ชื่อเล่น + อยากได้ที่จอดแบบไหน เท่านั้น
      const SORTS = [{ k: "money", label: "ถูกสุด" }, { k: "walk", label: "เดินน้อยสุด" }, { k: "avail", label: "ว่างสุด" }];
      const setup = {
        social: !!s.setupSocial, notSocial: !s.setupSocial,
        nick: s.suNick || "", onNick: (e) => set({ suNick: e.target.value }),
        sorts: SORTS.map((o) => ext(o, this.chip(o.k === (s.suSort || "money")), { pick: () => set({ suSort: o.k }) })),
        save: () => {
          const ac = Store.user();
          if (!ac) return set({ screen: "login" });
          ac.nickname = (s.suNick || "").trim() || ac.nickname || "ผู้ใช้ ParkWise";
          ac.prefs.sort = s.suSort || "money"; ac.setupDone = true;
          Store.save(); afterSignIn();
        },
        skip: () => { const ac = Store.user(); if (ac) { if (!ac.nickname) ac.nickname = "ผู้ใช้ ParkWise"; ac.setupDone = true; Store.save(); } afterSignIn(); }
      };
      // โปรไฟล์: แก้ชื่อเล่น / เปลี่ยนรหัสผ่าน / ออกจากระบบ / ลบบัญชี (ถามยืนยัน 2 ชั้น)
      const isDemo = !!acct && acct.demo;
      const profile = {
        editing: !!s.editNick, notEditing: !s.editNick, nick: s.nickDraft != null ? s.nickDraft : U.displayName,
        startEdit: () => set({ editNick: true, nickDraft: U.displayName }),
        onNick: (e) => set({ nickDraft: e.target.value }),
        saveNick: () => { if (acct) { acct.nickname = (s.nickDraft || "").trim() || acct.nickname; Store.save(); } set({ editNick: false, nickDraft: null }); this.flash("บันทึกชื่อเล่นแล้ว"); },
        cancelNick: () => set({ editNick: false, nickDraft: null }),
        changePw: () => (isDemo ? this.flash("บัญชีเดโมเปลี่ยนรหัสผ่านไม่ได้") : set({ screen: "changepw", cp0: "", cp1: "", cp2: "", cpErr: null, showPw: false })),
        askDelete: () => (isDemo ? this.flash("บัญชีเดโมลบไม่ได้") : set({ delAcct: 1 })),
        delStep1: s.delAcct === 1, delStep2: s.delAcct === 2,
        delNext: () => set({ delAcct: 2 }),
        delCancel: () => set({ delAcct: 0 }),
        // ลบบัญชีจริงใน Supabase (ผ่าน api/delete-account) · บัญชีเดโมลบไม่ได้
        delConfirm: () => run(async () => {
          if (!acct || isDemo) { set({ delAcct: 0 }); return this.flash("บัญชีเดโมลบไม่ได้"); }
          try { await Cloud.deleteAccount(); await Cloud.signOut(); Store.signOut(); set(ext({ screen: "login", delAcct: 0, editNick: false }, FRESH)); this.flash("ลบบัญชีแล้ว"); }
          catch (e) { set({ delAcct: 0 }); this.flash(e.status === 403 ? "บัญชีเดโมลบไม่ได้" : e.status ? "ลบบัญชีไม่สำเร็จ ลองอีกครั้ง" : Cloud.errText(e)); }
        })
      };
      const changepw = {
        cp0: s.cp0 || "", cp1: s.cp1 || "", cp2: s.cp2 || "", err: s.cpErr, type: pwType, eye: eye,
        on0: (e) => set({ cp0: e.target.value, cpErr: null }), on1: (e) => set({ cp1: e.target.value, cpErr: null }), on2: (e) => set({ cp2: e.target.value, cpErr: null }),
        togglePw: () => set({ showPw: !s.showPw }),
        submit: () => run(async () => {
          if (!acct) return;
          if (acct.hasPassword && !s.cp0) return set({ cpErr: "กรุณากรอกรหัสผ่านปัจจุบัน" });
          if ((s.cp1 || "").length < 8) return set({ cpErr: "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว" });
          if (s.cp1 !== s.cp2) return set({ cpErr: "รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน" });
          try {
            if (acct.hasPassword) {
              try { await Cloud.signInPassword(acct.email, s.cp0); }
              catch (e) { const t = Cloud.errText(e); return set({ cpErr: t === Cloud.NET ? t : "รหัสผ่านปัจจุบันไม่ถูกต้อง" }); }
            }
            await Cloud.setPassword(s.cp1); acct.hasPassword = true;
            this.navBackTo("profile", { cp0: "", cp1: "", cp2: "" }); this.flash("เปลี่ยนรหัสผ่านแล้ว");
          } catch (e) { set({ cpErr: Cloud.errText(e) }); }
        }),
        hasCurrent: !!(acct && acct.hasPassword)
      };
      // โหมดดูก่อน: กดสิ่งที่ต้องมีบัญชี → "สมัครหรือเข้าสู่ระบบเพื่อบันทึก" · เสร็จแล้วกลับมาทำต่อ
      const needLogin = (what, action) => () => set({ guestSheet: what, guestAction: action || null });
      const keepPending = () => {
        this._pending = { screen: screen, state: { q: s.q, dest: s.dest, dayOffset: s.dayOffset, arrH: s.arrH, detailId: s.detailId, htab: s.htab }, action: s.guestAction || null };
        Store.db.guest = false; Store.save();
      };
      const guestSheet = s.guestSheet ? {
        text: "สมัครหรือเข้าสู่ระบบเพื่อ" + s.guestSheet + " ข้อมูลจะเก็บไว้ในบัญชีของคุณ",
        signup: () => { keepPending(); set(ext({ screen: "signupId", guestSheet: null, setupSocial: false }, FRESH)); },
        signin: () => { keepPending(); set(ext({ screen: "signin", guestSheet: null }, FRESH)); },
        close: () => set({ guestSheet: null, guestAction: null })
      } : null;

      const nowH = PW.nowHour();
      const navItem = (on) => ({ cur: on ? "page" : "false", fg: on ? "#2F6BD0" : "#667085", fw: on ? "700" : "500" });
      const segItem = (on) => ({ sel: on, bg: on ? "#2F6BD0" : "transparent", fg: on ? "#FFFFFF" : "#475467" });
      const qn = q.trim().toLowerCase();
      const results = PLACES.filter((p) => !qn || p.name.toLowerCase().includes(qn)).slice(0, 6);
      // ===== 1. หน้า "ไปเมื่อไหร่?" — หน้าเดียวที่ใช้กำหนดแผน: วัน · เวลาถึง · จอดนานเท่าไร · อยากได้แบบไหน =====
      // แอปไม่เดาเวลาเอง: เปิดจากผลค้นหา = ยังไม่เลือกเวลา · เปิดจากสถานที่โปรดที่ตั้งเวลา = เติมเวลานั้น (วันนี้ถ้ายังไม่เลย ไม่งั้นพรุ่งนี้)
      const openPlanFor = (name, fav) => {
        const f = fav || favs.find((x) => x.place === name && (favTimeOn(x, T0) || favTimeOn(x, PW.addDays(T0, 1)))) || favs.find((x) => x.place === name) || null;
        const base = { dest: name, q: name, screen: "plan", dayPicker: false, pastWarn: false, picker: null, planReady: false, planLot: null,
          planPri: (fav && fav.pref) || profSort, hours: hours, allDay: allDay };
        const t0 = f ? favTimeOn(f, T0) : null, t1 = f ? favTimeOn(f, PW.addDays(T0, 1)) : null;
        if (!t0 && !t1) return set(ext(base, { dayOffset: 0, timeChosen: false, timeFav: false, customTime: false }));
        let d = 0, t = t0;
        if (!t || nowMin >= PW.toMin(t)) { if (t1) { d = 1; t = t1; } }
        const m = PW.toMin(t);
        set(ext(base, { dayOffset: d, arrH: m / 60, timeChosen: true, timeFav: true, customTime: !quickMatch(m, d) }));
      };
      const pickDest = (name) => openPlanFor(name, null);
      const timeChosen = !!s.timeChosen;
      const isPast = (d, m) => d === 0 && m < nowMin - 1; // "วันนี้" + เวลาที่ผ่านไปแล้ว
      const pickT = (patch) => {
        const d = patch.dayOffset != null ? patch.dayOffset : dayOffset, m = patch.arrH != null ? Math.round(patch.arrH * 60) : arrM;
        set(ext(patch, { timeChosen: true, timeFav: false, pastWarn: isPast(d, m) }));
      };
      const planPri = PRI.some((p) => p.k === s.planPri) ? s.planPri : profSort;
      const pad2 = (n) => ("0" + n).slice(-2);
      // ตัวเลือกเวลาแบบเดียวทั้งแอป: ชั่วโมง 00–23 + นาที 00/15/30/45 + ตกลง
      const pk = s.picker || null;
      const picker = pk ? {
        title: pk.target === "plan" ? "ถึงกี่โมง" : pk.target === "weekly" ? "เวลาที่ต้องไปถึง (วันนี้ของสัปดาห์)" : "เวลาที่ต้องไปถึง",
        value: pad2(pk.h) + ":" + pad2(pk.m),
        hours: Array.from({ length: 24 }, (_, h) => ext({ t: pad2(h), aria: pad2(h) + " นาฬิกา" }, this.chip(pk.h === h), { pick: () => set({ picker: ext(pk, { h: h }) }) })),
        mins: [0, 15, 30, 45].map((m) => ext({ t: ":" + pad2(m), aria: pad2(m) + " นาที" }, this.chip(pk.m === m), { pick: () => set({ picker: ext(pk, { m: m }) }) })),
        canClear: pk.target === "weekly",
        ok: () => {
          const v = pad2(pk.h) + ":" + pad2(pk.m);
          if (pk.target === "plan") return pickT({ arrH: (pk.h * 60 + pk.m) / 60, customTime: true, picker: null });
          if (pk.target === "fav") return set({ picker: null, favSheet: ext(s.favSheet, { time: v, timeOn: true }) });
          const f = favs.find((x) => x.id === pk.favId);
          if (f) { f.weekly = ext(f.weekly || {}, {}); f.weekly[pk.day] = v; Store.save(); }
          set({ picker: null });
        },
        clear: () => { const f = favs.find((x) => x.id === pk.favId); if (f && f.weekly) { const w = ext(f.weekly, {}); delete w[pk.day]; f.weekly = w; Store.save(); } set({ picker: null }); },
        close: () => set({ picker: null })
      } : null;

      return {
        isLoading: screen === "loading", isOffline: screen === "offline", retryBoot: () => this.boot(), busy: !!s.busy,
        isSplash: screen === "splash", isOnb1: screen === "onb1", isOnb2: screen === "onb2", isOnb3: screen === "onb3",
        isLogin: screen === "login", isHome: screen === "home", isSearch: screen === "search", isPlan: screen === "plan",
        isMap: screen === "map", isCompare: screen === "compare", isDetail: screen === "detail", isSimulate: screen === "simulate",
        isAvail: screen === "avail", isHistory: screen === "history", isProfile: screen === "profile", isNotif: screen === "notif",
        isSettings: screen === "settings", isEmpty: screen === "empty", isRecAll: screen === "recAll",
        isPerm: screen === "perm", isAnn: screen === "ann", isLock: screen === "lock", isNotifSettings: screen === "notifSettings", isHelp: screen === "help",
        isHList: htab === "list", isHMonth: htab === "month",
        showNav: ["home", "history", "profile", "notif", "settings"].indexOf(screen) !== -1,
        toOnb1: () => set({ screen: "onb1" }), toOnb2: () => set({ screen: "onb2" }), toOnb3: () => set({ screen: "onb3" }),
        isFavList: screen === "favList",
        favSheet: favSheet, favSheetOpen: !!favSheet && !s.confirmDel, favList: favList, hasFavs: favs.length > 0, noFavs: favs.length === 0, homeFavs: homeFavs, confirmDel: !!s.confirmDel,
        weekly: weekly, hasWeekly: isPlus && favs.length > 0, weeklyNeedsFav: isPlus && favs.length === 0,
        searchFav: s.searchMode === "fav", searchTitle: s.searchMode === "fav" ? "เลือกสถานที่โปรด" : "ค้นหาสถานที่",
        goFavList: acct ? () => set({ screen: "favList" }) : () => set({ guestSheet: "บันทึกสถานที่โปรด" }),
        addFav: acct ? () => set({ screen: "search", q: "", searchMode: "fav", favSheet: null }) : () => set({ guestSheet: "บันทึกสถานที่โปรด" }),
        isPlusScreen: screen === "plus", isPay: screen === "pay", isPaySuccess: screen === "paySuccess", isPlusManage: screen === "plusManage",
        plus: plus, upsellSheet: upsellSheet, confirmCancel: !!s.confirmCancel,
        showAds: !isPlus, ad: ad, sponsor: { name: sp.displayName, line: sp.priceText + " · เดิน " + sp.walkMin + " นาที · เปิด " + sp.hoursText, offer: sp.offer },
        year: year, isHYear: htab === "year",
        leave: this.tog(leaveOn), toggleLeave: isPlus ? () => setPref("leave", !leaveOn) : upsell("แจ้งเตือนออกจากบ้านกี่โมงดี"),
        lockLeave: isPlus ? "" : " 🔒", lockPlus: isPlus ? "" : " 🔒",
        isSignin: screen === "signin", isSignupId: screen === "signupId", isForgotId: screen === "forgotId",
        isOtp: screen === "otp", isSetpw: screen === "setpw", isSetup: screen === "setup", isChangepw: screen === "changepw",
        auth: auth, otp: otp, setpw: setpw, setup: setup, profile: profile, changepw: changepw, guestSheet: guestSheet, isGuest: guest, isMember: !guest,
        back: () => this.navBack(), // ปุ่ม ← ทุกหน้า
        // แถบความคืบหน้าการสมัคร 4 ขั้น: อีเมล → OTP → รหัสผ่าน → ตั้งค่า
        progress: [1, 2, 3, 4].map((n) => ({ bg: n <= ({ signupId: 1, otp: 2, setpw: 3, setup: 4 }[screen] || 1) ? "#2F6BD0" : "#D6E2F3" })),
        stepText: "ขั้นที่ " + ({ signupId: 1, otp: 2, setpw: 3, setup: 4 }[screen] || 1) + " จาก 4",
        toLogin: () => { Store.db.onboarded = true; Store.save(); set(ext({ screen: "login" }, FRESH)); },
        logout: () => { Cloud.signOut(); Store.signOut(); set(ext({ screen: "login", editNick: false }, FRESH)); this.flash("ออกจากระบบแล้ว"); },
        toPerm: () => set({ screen: "perm", permNext: "login" }),
        allowNotif: () => { if (acct) { acct.notifAsked = true; acct.onboarded = true; } Store.db.permAsked = true; Store.db.perm = "granted"; Store.db.onboarded = true; Store.save(); if (s.permNext === "__resume") resume(); else set({ screen: s.permNext || "login" }); this.flash("เปิดการแจ้งเตือนแล้ว"); },
        laterNotif: () => { if (acct) { acct.notifAsked = true; acct.onboarded = true; } Store.db.permAsked = true; Store.db.perm = "later"; Store.db.onboarded = true; Store.save(); if (s.permNext === "__resume") resume(); else set({ screen: s.permNext || "login" }); },
        guestIn: () => { Store.db.session = null; Store.db.guest = true; Store.db.onboarded = true; Store.save(); set(ext({ screen: "home" }, FRESH)); },
        greeting: guest ? "สวัสดี ผู้เยี่ยมชม" : "สวัสดี " + U.displayName,
        userName: U.displayName, userHandle: U.handle,
        photo: (acct && acct.picture) || "", hasPhoto: !!(acct && acct.picture), noPhoto: !(acct && acct.picture),
        banners: banners, hasBanners: banners.length > 0, fav: fav,
        notifCount: pushes.length + (leavePush ? 1 : 0) + statusNotifs.filter((x) => x.ask).length,
        hasNotifCount: pushes.length + (leavePush ? 1 : 0) + statusNotifs.filter((x) => x.ask).length > 0,
        pushes: leavePush ? [leavePush].concat(pushes) : pushes, hasPushes: pushes.length > 0 || !!leavePush, noPushes: pushes.length === 0 && !leavePush && statusNotifs.length === 0,
        helpReport: () => set({ report: dl.id }),
        ann: ann, goLock: () => set({ screen: "lock" }), goNotifSettings: () => set({ screen: "notifSettings" }), goHelp: () => set({ screen: "help" }),
        goAnn: () => set({ screen: "ann" }),
        sheetReport: sheetReport, home: home,
        statusNotifs: statusNotifs, hasStatusNotifs: statusNotifs.length > 0,
        nb: this.tog(nbOn), toggleNb: () => setPref("nb", !nbOn),
        aa: this.tog(allArea), toggleAa: isPlus ? () => setPref("allArea", !allArea) : upsell("เตือนทุกประกาศในย่านท่าพระจันทร์"),
        mornOpts: ["05:00", "05:30", "06:00", "06:30", "07:00"].map((x) => ext({ t: x }, this.chip(x === mornT),
          { pick: isPlus ? () => setPref("mt", x) : upsell("ตั้งเวลาเตือนปิดถนนเอง") })),
        mornT: mornT,
        lockTime: PW.minToStr(new Date().getHours() * 60 + new Date().getMinutes()),
        lockDate: PW.thDate(T0),
        help: { hotline: D.help.trafficHotline.number, hotlineText: D.help.trafficHotline.text },
        detailReport: () => set({ report: dl.id }),
        soon: () => this.flash("หน้านี้ยังไม่เปิดให้ใช้"),
        locate: () => this.flash("กำลังใช้ตำแหน่งปัจจุบันของคุณ"),
        goHome: () => set({ screen: "home" }),
        goSearch: () => set({ screen: "search", q: s.q != null ? s.q : "", searchMode: null }),
        goPlan: () => set({ screen: "plan" }), goMap: () => set({ screen: "map" }), goCompare: () => set({ screen: "compare" }),
        goSimulate: () => set({ screen: "simulate" }), goAvail: () => set({ screen: "avail" }),
        goHistory: guest ? needLogin("ดูประวัติการจอด") : () => set({ screen: "history", htab: "list" }),
        goMonthly: guest ? needLogin("ดูสรุปค่าใช้จ่าย") : () => set({ screen: "history", htab: "month" }),
        goProfile: guest ? needLogin("บันทึกสถานที่โปรดและการตั้งค่า") : () => set({ screen: "profile", editNick: false }), goNotif: () => set({ screen: "notif" }), goSettings: () => set({ screen: "settings" }),
        nearMe: () => set({ screen: "map", dest: D.user.favoritePlace, dayOffset: 0, arrH: nowH }),
        q: q, onQ: (e) => set({ q: e.target.value }),
        results: results.map((p) => ext(p, { pick: s.searchMode === "fav" ? () => openFavSheet(null, p.name) : () => pickDest(p.name), saveFav: () => openFavSheet(null, p.name), favAria: "บันทึก " + p.name + " เป็นสถานที่โปรด" })),
        showFree: qn.length > 0 && !PLACES.some((p) => p.name.toLowerCase() === qn),
        pickQ: () => pickDest(q.trim()),
        dest: dest, destLabel: destLabel, destArea: destArea, arr: arr, hours: hours, priLabel: priLabel,
        dayLabel: dayLabel, dayWord: dayWord,
        summary: dayWord + " " + arr + " | " + hours + " ชม. · เน้น " + priLabel,
        dayOpts: dayOpts, showDayPicker: dayPicker, moreDays: moreDays,
        // ถึงกี่โมง: ปุ่มลัด + "เลือกเวลาเอง" (sheet) · "ตอนนี้" / "อีก 30 นาที" = วันนี้เสมอ
        timeQuick: [
          { t: "ตอนนี้", sub: PW.minToStr(nowMin), m: nowMin, d: 0 },
          { t: "อีก 30 นาที", sub: PW.minToStr(q15(nowMin + 44)), m: q15(nowMin + 44), d: 0 },
          { t: "08:00", m: 480 }, { t: "09:00", m: 540 }, { t: "13:00", m: 780 }, { t: "17:00", m: 1020 }
        ].map((o) => ext(o, this.chip(timeChosen && !s.customTime && arrM === o.m && (o.d == null || dayOffset === o.d)), { hasSub: !!o.sub,
          pick: () => pickT(o.d != null ? { arrH: o.m / 60, dayOffset: o.d, dayPicker: false, customTime: false } : { arrH: o.m / 60, customTime: false }) })),
        customChip: this.chip(timeChosen && !!s.customTime),
        customLabel: timeChosen && s.customTime ? "เลือกเวลาเอง · " + arr : "เลือกเวลาเอง",
        openPicker: () => set({ picker: { target: "plan", h: timeChosen ? Math.floor(arrM / 60) : 9, m: timeChosen ? arrM % 60 - (arrM % 15) : 0 } }),
        picker: picker, hasPicker: !!picker,
        timeChosen: timeChosen, timeNotChosen: !timeChosen, timeFav: timeChosen && !!s.timeFav,
        pastWarn: !!s.pastWarn && timeChosen && isPast(dayOffset, arrM),
        toTomorrow: () => set({ dayOffset: 1, pastWarn: false }),
        repickTime: () => set({ timeChosen: false, customTime: false, pastWarn: false }),
        findOff: !timeChosen || isPast(dayOffset, arrM) ? "true" : null,
        // จอดนานเท่าไร: 1–4 ชม. · ทั้งวัน · −/+ ทีละ 1 ชม. (สูงสุด 12)
        durOpts: [1, 2, 3, 4].map((h) => ext({ t: h + " ชม." }, this.chip(!allDay && hours === h), { pick: () => set({ hours: h, allDay: false }) }))
          .concat([ext({ t: "ทั้งวัน" }, this.chip(allDay), { pick: () => set({ allDay: true }) })]),
        durText: allDay ? "ทั้งวัน" : hours + " ชม.",
        // อยากได้แบบไหน (เฉพาะครั้งนี้)
        planPriOpts: PRI.map((p) => ext(p, this.chip(p.k === planPri), { pick: () => set({ planPri: p.k }) })),
        // แถบเวลาบนหน้าผล · กด "เปลี่ยน" → หน้า "ไปเมื่อไหร่?" พร้อมค่าปัจจุบัน
        timeBar: {
          text: "🕐 " + dayWord + " · ถึง " + arr + " · จอด " + (allDay ? "ทั้งวัน" : hours + " ชม."),
          change: () => set({ screen: "plan", dayPicker: false, timeChosen: true, timeFav: false, pastWarn: false, planPri: priK, planLot: null, customTime: !quickMatch(arrM, dayOffset) })
        },
        dec: () => set({ hours: Math.max(1, hours - 1), allDay: false }), inc: () => set({ hours: Math.min(12, hours + 1), allDay: false }),
        // โปรไฟล์: ค่าเริ่มต้นของการเรียง (บันทึกในบัญชี) · หน้าเปรียบเทียบ: เปลี่ยนชั่วคราว
        priOpts: PRI.map((p) => ext(p, this.chip(p.k === profSort), { pick: () => { if (acct) { acct.prefs.sort = p.k; Store.save(); } set({ pri: null }); } })),
        sortOpts: PRI.map((p) => ext(p, this.chip(p.k === priK), { pick: () => set({ pri: p.k }) })),
        aiCard: aiCard, hasAiCard: !!aiCard,
        // ดูที่จอด: จำระยะเวลาจอด (profiles.last_duration)
        find: () => {
          if (!timeChosen) return;
          if (isPast(dayOffset, arrM)) return set({ pastWarn: true });
          if (!known(dest)) return set({ screen: "empty" });
          const holder = acct || Store.db;
          holder.lastDuration = allDay ? 0 : hours; Store.save();
          // เปิดมาจาก "วางแผนจอดที่นี่" (หน้ารายละเอียดลาน) → กลับไปที่ลานนั้น ณ เวลาที่เลือก
          if (s.planLot) return set({ screen: "detail", detailId: s.planLot, planReady: true, pri: planPri, hours: hours, allDay: allDay, dayPicker: false });
          this.navBackTo("compare", { planReady: true, pri: planPri, hours: hours, allDay: allDay, dayPicker: false }); // มาจากหน้าผล → กลับไปด้วยค่าใหม่
        },
        retryTime: () => this.navBackTo("plan", {}),
        destMap: destMap, best: bestD, scored: scored, lotCount: scored.length, pins: pins,
        detail: ext(dl, {
          stBig: s.planReady ? (dl.st.closed ? dl.st.text : dLevel.icon + " " + dLevel.word + " · " + dayWord + " " + arr) : nowLine(dl),
          hasPlan: !!s.planReady, noPlan: !s.planReady,
          stayLabel: allDay ? "ทั้งวัน" : (dl.stay ? dl.stay.h : hours) + " ชม.",
          planHere: () => set({ screen: "plan", dest: "มธ. ท่าพระจันทร์", q: "มธ. ท่าพระจันทร์", planLot: dl.id, planReady: false, timeChosen: false, timeFav: false,
            customTime: false, dayOffset: 0, dayPicker: false, pastWarn: false, picker: null, planPri: profSort, hours: hours, allDay: allDay }),
          others: () => set({ screen: "compare", planReady: true }),
          userReport: Cloud.reportLine(dl.id), hasUserReport: !!Cloud.reportLine(dl.id),
          hoursToday: PW.hoursText(dl, date),
          priceText: dl.price.text, priceNote: dl.price.note || "",
          dayStatus: dayStatusOf(dl),
          overnightText: dl.overnight.text, paymentText: dl.payment.text,
          hasNotes: dl.notes.length > 0,
          sim: () => set({ screen: "simulate", simLot: dl.id }),
          avail: () => set({ screen: "avail", avLot: dl.id }),
        }),
        detailNote: detailNote,
        simLot: ext(simL, { color: simCol[0], ink: simCol[1], no: PW.lotNo(simL) }, PW.badge(simL, lotStatus(simL, date, arrH))),
        simLots: PRICED.map((l) => ext({ name: l.short }, this.chip(l.id === simId), { pick: () => set({ simLot: l.id }) })),
        simHead: PRICED.map((l) => ({ name: l.short })),
        simCols: "repeat(" + (PRICED.length + 1) + ", minmax(0, 1fr))",
        hourOpts: [1, 2, 3, 4, 5, 6].map((h) => ext({ label: h + " ชม." }, this.chip(h === hours), { pick: () => set({ hours: h }) })),
        sim: { rate: simL.price.text, total: PW.money(simTotal) },
        rows: rows,
        simInsight: "ที่ " + hours + " ชม. " + nowCheap.name + " ถูกที่สุด (" + PW.money(nowCheap.c) + ")",
        simChange: simChange,
        simOpen: () => set({ screen: "detail", detailId: simId }),
        avLot: ext(avL, { color: avCol[0], ink: avCol[1], no: PW.lotNo(avL) }, PW.badge(avL, avNow)),
        avLots: LOTS.map((l) => ext({ name: l.short }, this.chip(l.id === avId), { pick: () => set({ avLot: l.id }) })),
        avBars: avBars, av: av,
        histTitle: htab === "month" ? "สรุปค่าใช้จ่ายรายเดือน" : htab === "year" ? "สรุปค่าใช้จ่ายทั้งปี" : "ประวัติการจอดรถ",
        hist: hist, segs: segs, seg0: segs[0], seg1: segs[1], seg2: segs[2], seg3: segs[3],
        htabs: { list: segItem(htab === "list"), month: segItem(htab === "month"), year: segItem(htab === "year") },
        hList: () => set({ htab: "list" }), hMonth: () => set({ htab: "month" }),
        hYear: isPlus ? () => set({ htab: "year" }) : upsell("สรุปค่าใช้จ่ายทั้งปี + ส่งออก CSV"), yearTabLabel: isPlus ? "ทั้งปี" : "ทั้งปี 🔒",
        stats: stats, learned: learned,
        emptyText: "ยังไม่มีข้อมูลที่จอดสำหรับ “" + destLabel + "” ตอนนี้แอปครอบคลุมเฉพาะรอบ มธ. ท่าพระจันทร์ ลองค้นสถานที่ใกล้เคียงแทน",
        n1: this.tog(n1on), n2: this.tog(n2on), n3: this.tog(n3on),
        toggleN1: () => setPref("n1", !n1on), toggleN2: () => setPref("n2", !n2on), toggleN3: () => set({ n3: !n3on }),
        hasToast: !!s.toast, toast: s.toast || "",
        nav: {
          home: navItem(screen === "home"), history: navItem(screen === "history"),
          notif: navItem(screen === "notif"), profile: navItem(screen === "profile" || screen === "settings")
        }
      };
    }
  }
  return App;
})();

/* ---------- ตัวเรนเดอร์ template (จากต้นแบบเดิม) ----------
 * <sc-if value="{{x}}"> แสดงเมื่อ x เป็นจริง · <sc-for list="{{xs}}" as="x"> วนซ้ำ
 * onClick="{{fn}}" ผูกฟังก์ชัน · ข้อความ {{a.b}} แทนค่า
 * เปิดหน้าใดหน้าหนึ่งตรง ๆ ได้ด้วย ?start=home&day=1&arr=9 (ใช้ตอนเดโม/ถ่ายภาพหน้าจอ)
 */
(function () {
  var TEMPLATE = document.getElementById("tpl");
  var HOST = document.getElementById("app");
  var HIDE = { "hint-placeholder-val": 1, "hint-placeholder-count": 1, "hint-size": 1 };
  var whole = /^\{\{\s*([^}]*?)\s*\}\}$/;
  var inline = /\{\{\s*([^}]*?)\s*\}\}/g;
  function lookup(scope, path) {
    if (path === "true") return true;
    if (path === "false") return false;
    var parts = path.split(".");
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v === void 0 || v === null) return void 0;
      v = v[parts[i]];
    }
    return v;
  }
  function text(str, scope) {
    return str.replace(inline, function (_, p) {
      var v = lookup(scope, p);
      return v === void 0 || v === null ? "" : String(v);
    });
  }
  function build(node, scope, parent) {
    var i;
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(text(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === "sc-if") {
      var m = whole.exec(node.getAttribute("value") || "");
      if (m && lookup(scope, m[1])) for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, parent);
      return;
    }
    if (tag === "sc-for") {
      var lm = whole.exec(node.getAttribute("list") || "");
      var list = lm ? lookup(scope, lm[1]) : null;
      var as = node.getAttribute("as") || "item";
      if (list) for (var k = 0; k < list.length; k++) {
        var s2 = Object.create(scope);
        s2[as] = list[k];
        s2.$index = k;
        for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], s2, parent);
      }
      return;
    }
    var el = document.createElementNS(node.namespaceURI, node.localName);
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i], name = a.name, val = a.value;
      if (HIDE[name]) continue;
      var wm = whole.exec(val);
      var low = name.toLowerCase();
      if (wm) {
        var v = lookup(scope, wm[1]);
        if (low === "onclick" || low === "onchange") {
          if (typeof v === "function") el.addEventListener(low === "onclick" ? "click" : "input", v);
          continue;
        }
        if (v === void 0 || v === null) continue;
        if (low === "value" && el.localName === "input") { el.setAttribute("value", String(v)); el.value = String(v); continue; }
        el.setAttribute(name, String(v));
      } else {
        el.setAttribute(name, text(val, scope));
      }
    }
    for (i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, el);
    parent.appendChild(el);
  }
  var inst = new Component();
  var qs = new URLSearchParams(location.search);
  inst.props = {
    start: qs.get("start") || undefined,
    dayOffset: qs.has("day") ? +qs.get("day") : undefined,
    arrH: qs.has("arr") ? +qs.get("arr") : undefined
  };
  window.__pw = inst; // ใช้ตอนทดสอบ/เดโม
  window.addEventListener("popstate", function () { inst.onPopState(); }); // ปุ่ม back ของเบราว์เซอร์ / ปัดกลับ = stack เดียวกับปุ่ม ←
  function render(patch) {
    var ae = document.activeElement, aid = ae && ae.id, sel = null;
    if (ae && ae.tagName === "INPUT") { try { sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) {} }
    var sc = HOST.querySelector('[style*="overflow-y: auto"]');
    var top = sc ? sc.scrollTop : 0;
    var vals = inst.renderVals();
    var out = document.createDocumentFragment();
    for (var i = 0; i < TEMPLATE.content.childNodes.length; i++) build(TEMPLATE.content.childNodes[i], vals, out);
    HOST.innerHTML = "";
    HOST.appendChild(out);
    var sc2 = HOST.querySelector('[style*="overflow-y: auto"]');
    if (sc2 && !(patch && patch.screen !== void 0)) sc2.scrollTop = top;
    if (aid) {
      var again = document.getElementById(aid);
      if (again) { again.focus(); if (sel) { try { again.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
    }
  }
  inst._h = render;
  // เปิดแอป: ตรวจ session ของ Supabase ก่อน (แสดง "กำลังโหลด") แล้วค่อยไปหน้าที่ควรไป
  if (Cloud.enabled && !inst.props.start) inst.state = { screen: "loading" };
  render();
  Cloud.onError(function (msg) { inst.flash(msg); });                     // บันทึกไม่สำเร็จ (เน็ตหลุด) → ข้อความ ไม่ค้าง
  window.addEventListener("online", function () { if (Store.user()) Store.save(); }); // เน็ตกลับมา → ส่งที่ค้างอยู่
  inst.boot();
  var holder = document.getElementById("holder");
  function fit() {
    var w = window.innerWidth, h = window.innerHeight;
    var s = Math.min(w / 390, h / 844);
    if (s > 1.25) s = 1.25;
    holder.style.width = Math.round(390 * s) + "px";
    holder.style.height = Math.round(844 * s) + "px";
    HOST.style.transform = "scale(" + s + ")";
  }
  window.addEventListener("resize", fit);
  fit();
})();
