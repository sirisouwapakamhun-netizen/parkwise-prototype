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
  function densityAt(lot, date, hour) { return D.density[lot.id][DAY_KEYS[date.getDay()]][hour - FIRST]; }

  // ค่าจอดตามกติกาใน data.js · null = ไม่ทราบราคา
  function cost(lot, hrs) {
    var p = lot.price;
    if (p.value === null) return null;
    if (hrs <= p.firstHours) return p.firstBaht;
    if (p.flatAfter != null) return p.flatAfter;
    return p.firstBaht + (hrs - p.firstHours) * p.perHourAfter;
  }
  function money(v) { return v === null ? "ไม่ทราบราคา" : v === 0 ? "ฟรี" : "฿" + v; }

  // ป้ายที่มาข้อมูล: real → "ที่มา: … · ตรวจเมื่อ …" (กดเปิดลิงก์ได้) · simulated → "ค่าประมาณ"
  function src(v) {
    if (!v) return { real: false, sim: true, text: "", url: "" };
    if (v.source === "real") return { real: true, sim: false, text: "ที่มา: " + v.sourceName + " · ตรวจเมื่อ " + thYmd(v.checked), url: v.url };
    return { real: false, sim: true, text: "ค่าประมาณ", url: "" };
  }

  // มีข้อมูล simulated เหลืออยู่ไหม (ใช้โชว์ป้าย Prototype บนหน้าแรก)
  function hasSimulated() {
    var found = false;
    (function walk(o) {
      if (found || !o || typeof o !== "object") return;
      if (o.source === "simulated") { found = true; return; }
      for (var k in o) walk(o[k]);
    })(D);
    return found;
  }

  return {
    D: D, HOURS: HOURS, LEVELS: LEVELS, CLOSED: CLOSED, levelOf: levelOf, hhmm: hhmm, toMin: toMin, minToStr: minToStr,
    today: today, addDays: addDays, ymd: ymd, thDate: thDate, thYmd: thYmd, isWeekend: isWeekend, nowHour: nowHour,
    lotById: lotById, lotNo: lotNo, stColor: stColor, hoursRange: hoursRange, hoursText: hoursText,
    densityAt: densityAt, cost: cost, money: money, src: src, hasSimulated: hasSimulated
  };
})();

/* ---------- สถานะของลาน ณ วัน/ชั่วโมงหนึ่ง ----------
 * คืน { idx 0–3, closed, text, short, v } — idx ใช้กับ PW.LEVELS
 */
function lotStatus(lot, date, hour) {
  if (lot.access.value !== "public") {
    return { idx: PW.CLOSED, closed: true, text: "⛔ " + lot.access.text, short: "⛔ ปิด · เฉพาะบุคลากร" };
  }
  var r = PW.hoursRange(lot, date), m = hour * 60;
  if (!r || m < r[0] || m >= r[1]) {
    return { idx: PW.CLOSED, closed: true, text: "⛔ ปิด · เปิด " + PW.hoursText(lot, date), short: "⛔ ปิด" };
  }
  var v = PW.densityAt(lot, date, hour);
  var idx = PW.levelOf(v);
  var L = PW.LEVELS[idx];
  return { idx: idx, closed: false, v: v, text: L.icon + " " + L.word, short: L.icon + " " + L.word };
}

/* ---------- Component หลัก ---------- */
var Component = (function () {
  class App extends DCLogic {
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
        notif: ["notif", "list"], settings: ["settings", "list"], empty: ["empty", "list"]
      };
      const sm = startMap[this.props.start] || startMap.splash;
      const screen = s.screen != null ? s.screen : sm[0];
      const htab = s.htab != null ? s.htab : sm[1];
      const dest = s.dest != null ? s.dest : this.props.start === "empty" ? "ตลาดนัดตอนเย็น" : D.user.favoritePlace;
      const destLabel = dest.trim() || "ปลายทาง";
      const q = s.q != null ? s.q : this.props.start === "search" ? "ท่า" : "";
      const hours = s.hours != null ? s.hours : 3;
      const defHours = s.defHours != null ? s.defHours : 3;
      const pri = s.pri != null ? s.pri : "money";
      const n1on = s.n1 != null ? s.n1 : true, n2on = s.n2 != null ? s.n2 : true, n3on = s.n3 != null ? s.n3 : true;

      // ----- วันและเวลาที่จะไปถึง (06:00–22:00 ทุก 1 ชม.) -----
      const T0 = PW.today();
      const dayOffset = s.dayOffset != null ? s.dayOffset : this.props.dayOffset || 0;
      const date = PW.addDays(T0, dayOffset);
      const arrH = s.arrH != null ? s.arrH : this.props.arrH != null ? this.props.arrH : (dayOffset === 0 ? PW.nowHour() : 9);
      const arr = PW.hhmm(arrH);
      const dayWord = dayOffset === 0 ? "วันนี้" : dayOffset === 1 ? "พรุ่งนี้" : PW.thDate(date);
      const dayLabel = dayOffset <= 1 ? dayWord + " (" + PW.thDate(date) + ")" : dayWord;

      const PRI = [
        { k: "money", label: "ประหยัดเงิน", short: "ราคา" },
        { k: "walk", label: "เดินน้อย", short: "ระยะทาง" },
        { k: "avail", label: "โอกาสว่างสูง", short: "โอกาสว่าง" },
        { k: "value", label: "คุ้มค่าที่สุด", short: "ความคุ้มค่า" }
      ];
      const priLabel = PRI.find((p) => p.k === pri).label;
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

      // ----- คำนวณทุกลานสำหรับวัน/เวลาที่เลือก -----
      let scored = LOTS.map((l) => {
        const c = PW.cost(l, hours);
        const st = lotStatus(l, date, arrH);
        const cc = c == null ? 999 : c;
        const score = st.closed ? 1e9 + l.walk.minutes
          : pri === "money" ? cc * 100 + l.walk.minutes
          : pri === "walk" ? l.walk.minutes * 1000 + cc
          : pri === "avail" ? st.idx * 1000 + st.v + l.walk.minutes * 0.1
          : cc + l.walk.minutes * 4 + st.idx * 30;
        return ext(l, { cost: c, st: st, score: score });
      }).sort((a, b) => a.score - b.score);
      const usable = scored.filter((l) => !l.st.closed);
      const best = usable[0] || scored[0];
      const second = usable[1] || best;
      const cheapest = usable.slice().sort((a, b) => (a.cost - b.cost) || (a.walk.minutes - b.walk.minutes))[0] || best;
      const nearest = usable.slice().sort((a, b) => a.walk.minutes - b.walk.minutes)[0] || best;
      const bestId = best.id;

      const go = (l) => {
        const cur = (this.state && this.state.trips) || JSON.parse(JSON.stringify(D.trips));
        const trip = { d: "วันนี้", time: arr, place: destLabel, lotId: l.id, hrs: hours, cost: l.cost || 0, followed: l.id === bestId };
        this.setState({ trips: [trip].concat(cur) });
        this.flash("เริ่มนำทางไป " + l.name + " · บันทึกลงประวัติแล้ว");
      };

      const walkText = (l) => (l.walk.minutes === 0 ? "อยู่ใน มธ." : "เดิน " + l.walk.minutes + " นาที ถึง มธ.");
      const decorate = (l) => {
        const L = PW.LEVELS[l.st.idx];
        const col = PW.stColor(l.st.idx);
        let tag = { t: "", bg: "#FFFFFF", fg: "#344054" };
        if (!l.st.closed) {
          if (l.id === bestId) tag = { t: "แนะนำ", bg: "#DDF2EA", fg: "#1B6E52" };
          else if (l.id === cheapest.id) tag = { t: "คุ้มค่า", bg: "#FDE3EB", fg: "#9E2A4D" };
          else if (l.id === nearest.id) tag = { t: "ใกล้ที่สุด", bg: "#E3F0FC", fg: "#1F5BB8" };
        }
        const priceSrc = PW.src(l.price);
        return ext(l, {
          no: PW.lotNo(l), color: col[0], ink: col[1],
          costLabel: PW.money(l.cost),
          perHours: l.cost == null ? "" : "/ " + hours + " ชม.",
          priceSim: priceSrc.sim,
          walkLabel: walkText(l),
          sub2: PW.money(l.cost) + (l.cost == null ? "" : " / " + hours + " ชม.") + " · " + walkText(l),
          meta: walkText(l) + " · " + l.walk.meters + " ม. (ค่าประมาณ)",
          stText: l.st.closed ? l.st.short : L.icon + " " + L.word + " · " + arr,
          stBg: L.bg, stFg: L.fg,
          hasTag: tag.t !== "", tag: tag.t, tagBg: tag.bg, tagFg: tag.fg,
          border: l.id === bestId ? "2px solid #3F7FE0" : "1px solid #E4E9F2",
          priceSrc: priceSrc,
          open: () => set({ screen: "detail", detailId: l.id }),
          go: () => go(l)
        });
      };
      scored = scored.map(decorate);
      const bestD = scored.find((l) => l.id === bestId);
      const pins = scored.map((l) => ({
        no: l.no, x: l.map.x - 24, y: l.map.y - 44,
        bg: PW.LEVELS[l.st.idx].bar, size: l.id === bestId ? 40 : 34, icon: PW.LEVELS[l.st.idx].icon,
        aria: l.name + " " + l.stText + " " + l.costLabel, open: l.open
      }));

      // ----- เหตุผลที่ AI แนะนำ -----
      let reason = "";
      const stWord = (l) => PW.LEVELS[l.st.idx].icon + " " + PW.LEVELS[l.st.idx].word;
      if (!usable.length) reason = "ทุกลานปิดในช่วง " + arr + " ลองเปลี่ยนเวลา";
      else if (pri === "money") {
        const diff = (second.cost || 0) - (best.cost || 0);
        if (best.cost === 0) reason = best.name + " จอดฟรี (" + stWord(best) + " ช่วง " + arr + ") " + walkText(best);
        else if (diff > 0) reason = "จอด " + hours + " ชม. ที่ " + best.name + " เสีย ฿" + best.cost + " ถูกกว่า " + second.name + " ฿" + diff + " แลกกับเดิน " + best.walk.minutes + " นาที";
        else reason = best.name + " ราคาเท่ากับ " + second.name + " (" + PW.money(best.cost) + ") แต่เดินใกล้กว่า";
      } else if (pri === "walk") {
        reason = best.name + " " + walkText(best) + " ใกล้ที่สุดในลานที่เปิด" + ((best.cost || 0) > (cheapest.cost || 0) ? " แต่แพงกว่า " + cheapest.name + " ฿" + (best.cost - cheapest.cost) : "");
      } else if (pri === "avail") {
        reason = "ช่วง " + arr + " " + best.name + " " + stWord(best) + " มีโอกาสได้ที่จอดสูงที่สุด " + walkText(best);
      } else {
        reason = best.name + " สมดุลที่สุดระหว่างราคา (" + PW.money(best.cost) + ") ระยะเดิน (" + best.walk.minutes + " นาที) และโอกาสว่าง (" + stWord(best) + ")";
      }
      let tip = "";
      if (usable.length && best.st.idx === 2) tip = "ช่วง " + arr + " " + best.name + " น่าจะเต็ม ลองไปให้เร็วขึ้น หรือดู “โอกาสที่ว่าง”";
      else if (pri !== "money" && cheapest.id !== bestId) tip = "ถ้าอยากประหยัด " + cheapest.name + " จะเสียแค่ " + PW.money(cheapest.cost);

      // ----- หน้ารายละเอียด -----
      const dl = scored.find((l) => l.id === (s.detailId != null ? s.detailId : bestId)) || bestD;
      let detailNote = "";
      if (dl.st.closed) detailNote = dl.name + " ใช้ไม่ได้ในช่วง " + arr + " (" + dl.st.text.replace("⛔ ", "") + ") AI แนะนำ " + bestD.name + " แทน";
      else if (dl.id === bestId) detailNote = reason + (tip ? " " + tip : "");
      else {
        const parts = [];
        if (dl.cost != null && best.cost != null && dl.cost > best.cost) parts.push("แพงกว่า ฿" + (dl.cost - best.cost));
        if (dl.cost != null && best.cost != null && dl.cost < best.cost) parts.push("ถูกกว่า ฿" + (best.cost - dl.cost));
        if (dl.walk.minutes < best.walk.minutes) parts.push("เดินใกล้กว่า " + (best.walk.minutes - dl.walk.minutes) + " นาที");
        if (dl.walk.minutes > best.walk.minutes) parts.push("เดินไกลกว่า " + (dl.walk.minutes - best.walk.minutes) + " นาที");
        detailNote = "สำหรับ “" + priLabel + "” AI แนะนำ " + best.name + " มากกว่า " + dl.name + (parts.length ? " (ที่นี่" + parts.join(" และ") + ")" : "");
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
      const quietest = openHours.slice().sort((a, b) => a.st.v - b.st.v)[0];
      const peakest = openHours.slice().sort((a, b) => b.st.v - a.st.v)[0];
      const avNowL = PW.LEVELS[avNow.idx];
      const lvTxt = (x) => PW.LEVELS[x.st.idx].icon + " " + PW.LEVELS[x.st.idx].word;
      const av = {
        headline: dayWord + " ช่วง " + arr + " · " + (avNow.closed ? avNow.text : avNowL.icon + " " + avNowL.word),
        chance: avNow.closed ? "⛔ ปิด" : avNowL.icon + " " + avNowL.word,
        quiet: quietest ? PW.hhmm(quietest.h) + " (" + lvTxt(quietest) + ")" : "—",
        warn: !openHours.length ? avL.name + " ไม่เปิดให้บุคคลทั่วไป — ดูลานอื่นแทน"
          : peakest.st.idx === 2 ? "ช่วง " + PW.hhmm(peakest.h) + " " + avL.name + " น่าจะเต็ม แนะนำให้มาก่อนเวลานี้ หรือเลือกที่จอดอื่นไว้สำรอง"
          : avL.name + " น่าจะมีที่ว่างตลอดวัน ช่วงที่คนเยอะที่สุดคือ " + PW.hhmm(peakest.h) + " (" + lvTxt(peakest) + ")"
      };
      const avBars = avStatuses.map((x) => {
        const L = PW.LEVELS[x.st.idx];
        const on = x.h === arrH;
        return {
          t: PW.hhmm(x.h), pct: x.st.closed ? 100 : Math.max(6, x.st.v), bar: L.bar,
          label: x.st.closed ? "⛔ ปิด" : L.icon + " " + L.word, fg: L.fg,
          rowBg: on ? "#E3F0FC" : "transparent", fw: on ? "700" : "500",
          aria: PW.hhmm(x.h) + " " + (x.st.closed ? "ปิด" : L.word),
          pick: () => set({ arrH: x.h })
        };
      });

      // ----- ประวัติ / สรุปรายเดือน (ข้อมูลตัวอย่าง) -----
      const trips = s.trips != null ? s.trips : JSON.parse(JSON.stringify(D.trips));
      const total = trips.reduce((a, t) => a + t.cost, 0);
      const followedN = trips.filter((t) => t.followed).length;
      const prevM = D.monthsHistory[D.monthsHistory.length - 1];
      const months = D.monthsHistory.concat([{ m: D.currentMonthLabel.short, v: total }]);
      const maxV = Math.max.apply(null, months.map((m) => m.v));
      const changePct = Math.round(((total - prevM.v) / prevM.v) * 100);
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
        change: (changePct <= 0 ? "↓ " : "↑ ") + Math.abs(changePct) + "% จาก " + prevM.m,
        changeFg: changePct <= 0 ? "#1B6E52" : "#9E2A4D", changeBg: changePct <= 0 ? "#DDF2EA" : "#FDE3EB",
        monthLong: D.currentMonthLabel.long,
        months: months.map((m, i) => ext(m, { h: Math.max(6, Math.round((m.v / maxV) * 80)), bg: i === months.length - 1 ? "#3F7FE0" : "#C7DDF5" })),
        insight: "เดือนนี้ใช้จ่าย ฿" + total + " (" + (changePct <= 0 ? "น้อยกว่า" : "มากกว่า") + " " + prevM.m + " " + Math.abs(changePct) + "%) ค่าจอดตอนไป " + top[0].k + " สูงที่สุด (฿" + top[0].v + ")"
          + (freeLot ? " · " + freeLot.name + " จอดฟรีแต่ปิด 18:00 เหมาะกับวันที่เรียนไม่เกินเย็น" : "")
          + " · คุณเลือกตามคำแนะนำ AI " + followedN + " จาก " + trips.length + " ครั้ง",
        trips: trips.map((t) => { const l = PW.lotById(t.lotId); return ext(t, { lot: l ? l.name : t.lotId, costLabel: PW.money(t.cost) }); })
      };
      const stats = [
        { k: "เลือกตามคำแนะนำ AI", v: Math.round((followedN / trips.length) * 100) + "%", bg: "#DDF2EA", fg: "#1B6E52" },
        { k: "ลานที่ใช้บ่อยที่สุด", v: favLot ? favLot.short : "—", bg: "#E3F0FC", fg: "#1F5BB8" },
        { k: "ค่าจอดเฉลี่ยต่อครั้ง", v: "฿" + hist.avg, bg: "#FFF3D1", fg: "#6B4E00" }
      ];
      const learned = n3on
        ? "จาก " + trips.length + " ทริปล่าสุด คุณเลือกตาม AI " + followedN + " ครั้ง และใช้ " + (favLot ? favLot.name : "-") + " บ่อยที่สุด ตอนนี้ AI ใช้ “" + priLabel + "” เป็นค่าเริ่มต้นในการจัดอันดับ"
        : "ปิดการเรียนรู้อยู่ AI จะจัดอันดับจากความชอบที่คุณตั้งไว้เท่านั้น";

      // ----- แจ้งเตือน (ของเดิม ปรับให้ใช้เกณฑ์สถานะเดียวกัน) -----
      const regular = PW.lotById(D.user.regularLot);
      const regOpen = PW.HOURS.map((h) => ({ h: h, st: lotStatus(regular, T0, h) })).filter((x) => !x.st.closed);
      const regPeak = regOpen.slice().sort((a, b) => b.st.v - a.st.v)[0];
      const notes = {
        n1t: "ที่จอดประจำน่าจะเต็มในช่วงที่คุณมักไป",
        n1d: regular.name + " · วันนี้ช่วง " + PW.hhmm(regPeak.h) + " " + lvTxt(regPeak),
        n2t: "มีที่จอดราคาคุ้มกว่าใกล้คุณ",
        n2d: cheapest.name + " · " + PW.money(cheapest.cost) + " / " + hours + " ชม. (เดิน " + cheapest.walk.minutes + " นาที)",
        n3d: "เดือนนี้คุณใช้จ่าย ฿" + total + " (" + hist.change + ")",
        n4t: n3on ? "เปิดใช้งาน AI Personalization แล้ว" : "AI Personalization ปิดอยู่",
        n4d: n3on ? "ระบบจะเรียนรู้พฤติกรรมเพื่อแนะนำที่จอดที่เหมาะกับคุณ" : "เปิดได้ที่หน้าโปรไฟล์",
        a1: () => set({ screen: "avail", avLot: regular.id, dayOffset: 0 }),
        a2: () => set({ screen: "detail", detailId: cheapest.id }),
        a3: () => set({ screen: "history", htab: "month" }),
        a4: () => set({ screen: "profile" })
      };

      // ----- หน้าแรก: สถานะลานรอบ มธ. ตอนนี้ -----
      const nowH = PW.nowHour();
      const nearNow = LOTS.map((l) => ({ l: l, st: lotStatus(l, T0, nowH) }))
        .sort((a, b) => (a.st.closed - b.st.closed) || (a.st.idx - b.st.idx) || (a.l.walk.minutes - b.l.walk.minutes))
        .slice(0, 4)
        .map((x) => {
          const L = PW.LEVELS[x.st.idx];
          const col = PW.stColor(x.st.idx);
          const c = PW.cost(x.l, defHours);
          return {
            no: PW.lotNo(x.l), color: col[0], ink: col[1], name: x.l.name,
            near: walkText(x.l) + " · " + PW.money(c) + (c == null ? "" : " / " + defHours + " ชม."),
            avText: x.st.closed ? x.st.short : L.icon + " " + L.word + " · ตอนนี้", avBg: L.bg, avFg: L.fg,
            pick: () => set({ screen: "detail", detailId: x.l.id, dayOffset: 0, arrH: nowH, dest: D.user.favoritePlace })
          };
        });

      // ----- ตัวเลือกวัน -----
      const dayPicker = !!s.dayPicker;
      const dayOpts = [
        ext({ t: "วันนี้" }, this.chip(dayOffset === 0 && !dayPicker), { pick: () => set({ dayOffset: 0, dayPicker: false }) }),
        ext({ t: "พรุ่งนี้" }, this.chip(dayOffset === 1 && !dayPicker), { pick: () => set({ dayOffset: 1, dayPicker: false }) }),
        ext({ t: dayOffset > 1 ? PW.thDate(date) : "เลือกวัน" }, this.chip(dayOffset > 1 || dayPicker), { pick: () => set({ dayPicker: !dayPicker }) })
      ];
      const moreDays = [];
      for (let i = 2; i <= 13; i++) {
        const d = PW.addDays(T0, i);
        moreDays.push(ext({ t: PW.thDate(d) }, this.chip(dayOffset === i), { pick: () => set({ dayOffset: i, dayPicker: false }) }));
      }

      const navItem = (on) => ({ cur: on ? "page" : "false", fg: on ? "#2F6BD0" : "#667085", fw: on ? "700" : "500" });
      const segItem = (on) => ({ sel: on, bg: on ? "#2F6BD0" : "transparent", fg: on ? "#FFFFFF" : "#475467" });
      const qn = q.trim().toLowerCase();
      const results = PLACES.filter((p) => !qn || p.name.toLowerCase().includes(qn)).slice(0, 6);
      const pickDest = (name) => set({ dest: name, q: name, screen: "plan" });
      const dm = D.densityMeta;

      return {
        isSplash: screen === "splash", isOnb1: screen === "onb1", isOnb2: screen === "onb2", isOnb3: screen === "onb3",
        isLogin: screen === "login", isHome: screen === "home", isSearch: screen === "search", isPlan: screen === "plan",
        isMap: screen === "map", isCompare: screen === "compare", isDetail: screen === "detail", isSimulate: screen === "simulate",
        isAvail: screen === "avail", isHistory: screen === "history", isProfile: screen === "profile", isNotif: screen === "notif",
        isSettings: screen === "settings", isEmpty: screen === "empty",
        isHList: htab === "list", isHMonth: htab === "month",
        showNav: ["home", "history", "profile", "notif", "settings"].indexOf(screen) !== -1,
        toOnb1: () => set({ screen: "onb1" }), toOnb2: () => set({ screen: "onb2" }), toOnb3: () => set({ screen: "onb3" }),
        toLogin: () => set({ screen: "login" }), login: () => set({ screen: "home" }), logout: () => set({ screen: "login" }),
        forgot: () => this.flash("ต้นแบบ: ยังไม่มีหน้ารีเซ็ตรหัสผ่าน"),
        soon: () => this.flash("ต้นแบบ: ยังไม่มีหน้านี้"),
        locate: () => this.flash("กำลังใช้ตำแหน่งปัจจุบันของคุณ"),
        goHome: () => set({ screen: "home" }),
        goSearch: () => set({ screen: "search", q: s.q != null ? s.q : "" }),
        goPlan: () => set({ screen: "plan" }), goMap: () => set({ screen: "map" }), goCompare: () => set({ screen: "compare" }),
        goSimulate: () => set({ screen: "simulate" }), goAvail: () => set({ screen: "avail" }),
        goHistory: () => set({ screen: "history", htab: "list" }), goMonthly: () => set({ screen: "history", htab: "month" }),
        goProfile: () => set({ screen: "profile" }), goNotif: () => set({ screen: "notif" }), goSettings: () => set({ screen: "settings" }),
        nearMe: () => set({ screen: "map", dest: D.user.favoritePlace, dayOffset: 0, arrH: nowH }),
        q: q, onQ: (e) => set({ q: e.target.value }),
        results: results.map((p) => ext(p, { pick: () => pickDest(p.name) })),
        showFree: qn.length > 0 && !PLACES.some((p) => p.name.toLowerCase() === qn),
        pickQ: () => pickDest(q.trim()),
        nearNow: nearNow, nowLabel: PW.hhmm(nowH),
        showProtoBadge: PW.hasSimulated(),
        dest: dest, destLabel: destLabel, destArea: destArea, arr: arr, hours: hours, priLabel: priLabel, defHours: defHours,
        dayLabel: dayLabel, dayWord: dayWord,
        summary: dayWord + " " + arr + " | " + hours + " ชม. · " + priLabel,
        dayOpts: dayOpts, showDayPicker: dayPicker, moreDays: moreDays,
        arrOpts: PW.HOURS.map((h) => ext({ t: PW.hhmm(h) }, this.chip(h === arrH), { pick: () => set({ arrH: h }) })),
        dec: () => set({ hours: Math.max(1, hours - 1) }), inc: () => set({ hours: Math.min(6, hours + 1) }),
        priOpts: PRI.map((p) => ext(p, this.chip(p.k === pri), { pick: () => set({ pri: p.k }) })),
        sortOpts: PRI.map((p) => ext(p, this.chip(p.k === pri), { pick: () => set({ pri: p.k }) })),
        find: () => set({ screen: known(dest) ? "map" : "empty" }),
        destMap: destMap, best: bestD, scored: scored, lotCount: scored.length, pins: pins,
        reason: reason, tip: tip, hasTip: tip !== "",
        densityLabel: dm.label, densityShort: dm.shortLabel,
        detail: ext(dl, {
          stBig: dl.st.closed ? dl.st.text : dLevel.icon + " " + dLevel.word + " · " + dayWord + " " + arr,
          hoursToday: PW.hoursText(dl, date),
          hoursSrc: PW.src(dl.hours), accessSrc: PW.src(dl.access), walkSrc: PW.src(dl.walk),
          priceText: dl.price.text, priceNote: dl.price.note || "",
          hasNotes: dl.notes.length > 0,
          sim: () => set({ screen: "simulate", simLot: dl.id }),
          avail: () => set({ screen: "avail", avLot: dl.id }),
          go: () => go(dl)
        }),
        detailNote: detailNote,
        simLot: ext(simL, { color: simCol[0], ink: simCol[1], no: PW.lotNo(simL), priceSrc: PW.src(simL.price) }),
        simLots: PRICED.map((l) => ext({ name: l.short }, this.chip(l.id === simId), { pick: () => set({ simLot: l.id }) })),
        simHead: PRICED.map((l) => ({ name: l.short })),
        simCols: "repeat(" + (PRICED.length + 1) + ", minmax(0, 1fr))",
        hourOpts: [1, 2, 3, 4, 5, 6].map((h) => ext({ label: h + " ชม." }, this.chip(h === hours), { pick: () => set({ hours: h }) })),
        sim: { rate: simL.price.text, total: PW.money(simTotal) },
        rows: rows,
        simInsight: "ที่ " + hours + " ชม. " + nowCheap.name + " ถูกที่สุด (" + PW.money(nowCheap.c) + ")",
        simChange: simChange,
        simOpen: () => set({ screen: "detail", detailId: simId }),
        avLot: ext(avL, { color: avCol[0], ink: avCol[1], no: PW.lotNo(avL) }),
        avLots: LOTS.map((l) => ext({ name: l.short }, this.chip(l.id === avId), { pick: () => set({ avLot: l.id }) })),
        avBars: avBars, av: av,
        histTitle: htab === "month" ? "สรุปค่าใช้จ่ายรายเดือน" : "ประวัติการจอดรถ",
        hist: hist, segs: segs, seg0: segs[0], seg1: segs[1], seg2: segs[2], seg3: segs[3],
        htabs: { list: segItem(htab === "list"), month: segItem(htab === "month") },
        hList: () => set({ htab: "list" }), hMonth: () => set({ htab: "month" }),
        stats: stats, learned: learned, notes: notes,
        emptyText: "ยังไม่มีข้อมูลที่จอดสำหรับ “" + destLabel + "” ตอนนี้แอปครอบคลุมเฉพาะรอบ มธ. ท่าพระจันทร์ ลองค้นสถานที่ใกล้เคียงแทน",
        defDec: () => set({ defHours: Math.max(1, defHours - 1), hours: Math.max(1, defHours - 1) }),
        defInc: () => set({ defHours: Math.min(6, defHours + 1), hours: Math.min(6, defHours + 1) }),
        n1: this.tog(n1on), n2: this.tog(n2on), n3: this.tog(n3on),
        toggleN1: () => set({ n1: !n1on }), toggleN2: () => set({ n2: !n2on }), toggleN3: () => set({ n3: !n3on }),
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
  render();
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
