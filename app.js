/* ParkWise — ตรรกะของแอป (ขั้นที่ 0: แยกจากไฟล์ต้นฉบับ ยังทำงานเหมือนเดิม)
   ข้อมูลทั้งหมดอยู่ใน data.js (window.PW_DATA) */
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) =>
  key in obj
    ? __defProp(obj, key, {
        enumerable: true,
        configurable: true,
        writable: true,
        value,
      })
    : (obj[key] = value);
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop)) __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop)) __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
function DCLogic() {
  this.props = {};
  this.state = null;
  this._h = null;
}
DCLogic.prototype.setState = function (p) {
  this.state = Object.assign({}, this.state || {}, p);
  if (this._h) this._h(p);
};
var Component = (function () {
  class Component2 extends DCLogic {
    slots() {
      return window.PW_DATA.slots;
    }
    places() {
      return window.PW_DATA.places;
    }
    lotData() {
      return window.PW_DATA.lots;
    }
    defaultTrips() {
      return JSON.parse(JSON.stringify(window.PW_DATA.trips));
    }
    cost(id, h, shop) {
      if (id === "A") return 20 + 40 * (h - 1);
      if (id === "B") return 10 + 20 * (h - 1);
      return shop ? Math.max(0, h - 3) * 50 : 40 * h;
    }
    money(v) {
      return v === 0 ? "ฟรี" : "฿" + v;
    }
    distLabel(m) {
      return m >= 1e3
        ? (m / 1e3).toFixed(1) + " กม."
        : m + " ม.";
    }
    level(p) {
      return p < 50
        ? "ว่างมาก"
        : p < 80
          ? "ปานกลาง"
          : "ใกล้เต็ม";
    }
    findMin(p) {
      return p < 50 ? 1 : p < 65 ? 2 : p < 80 ? 4 : p < 90 ? 7 : 10;
    }
    lv(p) {
      if (p < 50) return { bg: "#DDF2EA", fg: "#1B6E52", bar: "#3F7FE0" };
      if (p < 80) return { bg: "#FFF3D1", fg: "#6B4E00", bar: "#F2C14E" };
      return { bg: "#FDE3EB", fg: "#9E2A4D", bar: "#EC7FA0" };
    }
    tog(on) {
      return {
        pressed: on,
        track: on ? "#2F6BD0" : "#C5CEDB",
        just: on ? "flex-end" : "flex-start",
      };
    }
    chip(on) {
      return {
        pressed: on,
        bg: on ? "#2F6BD0" : "#FFFFFF",
        fg: on ? "#FFFFFF" : "#344054",
        border: on ? "#2F6BD0" : "#D0D8E6",
      };
    }
    flash(msg) {
      this.setState({ toast: msg });
      clearTimeout(this._t);
      this._t = setTimeout(() => this.setState({ toast: null }), 2600);
    }
    componentWillUnmount() {
      clearTimeout(this._t);
    }
    renderVals() {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p;
      const s = this.state || {};
      const set = (p) => this.setState(p);
      const startMap = {
        splash: ["splash", "list"],
        onb1: ["onb1", "list"],
        onb2: ["onb2", "list"],
        onb3: ["onb3", "list"],
        login: ["login", "list"],
        home: ["home", "list"],
        search: ["search", "list"],
        plan: ["plan", "list"],
        map: ["map", "list"],
        compare: ["compare", "list"],
        detail: ["detail", "list"],
        simulate: ["simulate", "list"],
        avail: ["avail", "list"],
        history: ["history", "list"],
        monthly: ["history", "month"],
        profile: ["profile", "list"],
        notif: ["notif", "list"],
        settings: ["settings", "list"],
        empty: ["empty", "list"],
      };
      const start = (_a = this.props.start) != null ? _a : "splash";
      const sm = startMap[start] || startMap.splash;
      const screen = (_b = s.screen) != null ? _b : sm[0];
      const htab = (_c = s.htab) != null ? _c : sm[1];
      const dest =
        (_d = s.dest) != null
          ? _d
          : start === "empty"
            ? "ตลาดนัดตอนเย็น"
            : "มธ. ท่าพระจันทร์";
      const destLabel =
        dest.trim() || "ปลายทาง";
      const q = (_e = s.q) != null ? _e : start === "search" ? "ท่า" : "";
      const arr = (_f = s.arr) != null ? _f : "14:00";
      const hours = (_g = s.hours) != null ? _g : 3;
      const pri = (_h = s.pri) != null ? _h : "money";
      const shop = (_i = s.shop) != null ? _i : false;
      const trips = (_j = s.trips) != null ? _j : this.defaultTrips();
      const defHours = (_k = s.defHours) != null ? _k : 3;
      const n1on = (_l = s.n1) != null ? _l : true,
        n2on = (_m = s.n2) != null ? _m : true,
        n3on = (_n = s.n3) != null ? _n : true;
      const PRI = [
        {
          k: "money",
          label:
            "ประหยัดเงิน",
          short: "ราคา",
        },
        {
          k: "walk",
          label: "เดินน้อย",
          short: "ระยะทาง",
        },
        {
          k: "time",
          label:
            "ประหยัดเวลา",
          short: "เวลา",
        },
        {
          k: "value",
          label:
            "คุ้มค่าที่สุด",
          short:
            "ความคุ้มค่า",
        },
      ];
      const priLabel = PRI.find((p) => p.k === pri).label;
      const LOTS = this.lotData();
      const PLACES = this.places();
      const placeOf = (name) =>
        PLACES.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
      const destArea = (
        placeOf(dest) || {
          area: "กรุงเทพฯ",
        }
      ).area;
      const known = (name) => {
        const n = name.trim().toLowerCase();
        return (
          n.length >= 3 &&
          PLACES.some(
            (p) =>
              p.name.toLowerCase().includes(n) ||
              n.includes(p.name.toLowerCase()),
          )
        );
      };
      let scored = LOTS.map((l) => {
        const cost = this.cost(l.id, hours, shop);
        const pct = l.full[arr];
        const find = this.findMin(pct);
        const total2 = l.walk + find;
        const score =
          pri === "money"
            ? cost * 100 + l.walk
            : pri === "walk"
              ? l.walk * 1e3 + cost
              : pri === "time"
                ? total2 * 1e3 + cost
                : cost + l.walk * 4 + find * 4;
        return __spreadProps(__spreadValues({}, l), {
          cost,
          pct,
          find,
          total: total2,
          score,
        });
      }).sort((a, b) => a.score - b.score);
      const cheapest = scored
        .slice()
        .sort((a, b) => a.cost - b.cost || a.walk - b.walk)[0];
      const nearest = scored.slice().sort((a, b) => a.walk - b.walk)[0];
      const bestId = scored[0].id;
      const go = (l) => {
        const cur = (this.state && this.state.trips) || this.defaultTrips();
        const trip = {
          d: "วันนี้",
          time: arr,
          place: destLabel,
          cat: "mall",
          lot: l.name,
          hrs: hours,
          cost: l.cost,
          followed: l.id === bestId,
        };
        this.setState({ trips: [trip].concat(cur) });
        this.flash(
          "เริ่มนำทางไป " +
            l.name +
            " · บันทึกลงประวัติแล้ว",
        );
      };
      scored = scored.map((l, i) => {
        const c = this.lv(l.pct);
        let tag = { t: "", bg: "#FFFFFF", fg: "#344054" };
        if (i === 0)
          tag = {
            t: "แนะนำ",
            bg: "#DDF2EA",
            fg: "#1B6E52",
          };
        else if (l.id === cheapest.id)
          tag = {
            t: "คุ้มค่า",
            bg: "#FDE3EB",
            fg: "#9E2A4D",
          };
        else if (l.id === nearest.id)
          tag = {
            t: "ใกล้ที่สุด",
            bg: "#E3F0FC",
            fg: "#1F5BB8",
          };
        return __spreadProps(__spreadValues({}, l), {
          costLabel: this.money(l.cost),
          distLabel: this.distLabel(l.dist),
          sub2:
            this.money(l.cost) +
            " / " +
            hours +
            " ชม. · " +
            this.distLabel(l.dist),
          meta:
            this.distLabel(l.dist) +
            " · เดิน " +
            l.walk +
            " นาที · หาที่จอด ~" +
            l.find +
            " นาที",
          avText: "ช่วง " + arr + " " + this.level(l.pct),
          avBg: c.bg,
          avFg: c.fg,
          hasTag: tag.t !== "",
          tag: tag.t,
          tagBg: tag.bg,
          tagFg: tag.fg,
          border: i === 0 ? "2px solid #3F7FE0" : "1px solid #E4E9F2",
          open: () => set({ screen: "detail", detailId: l.id }),
          go: () => go(l),
        });
      });
      const best = scored[0];
      const second = scored[1];
      const pins = scored.map((l, i) => ({
        id: l.id,
        x: l.px,
        y: l.py,
        bg: l.id === "C" ? "#E0A82E" : l.color,
        size: i === 0 ? 40 : 34,
        aria: l.name + " " + l.costLabel,
        open: l.open,
      }));
      let reason = "";
      if (pri === "money") {
        const diff = second.cost - best.cost;
        if (best.cost === 0)
          reason =
            "จอดฟรี " +
            hours +
            " ชม. เมื่อซื้อครบ ฿500 ประหยัดกว่า " +
            second.name +
            " " +
            this.money(second.cost) +
            " แต่ต้องเดิน " +
            best.walk +
            " นาที";
        else if (diff > 0)
          reason =
            "ถ้าจอดประมาณ " +
            hours +
            " ชม. " +
            best.name +
            " เสียค่าจอด ฿" +
            best.cost +
            " ถูกกว่า " +
            second.name +
            " ฿" +
            diff +
            " แลกกับการเดิน " +
            best.walk +
            " นาที";
        else
          reason =
            best.name +
            " ราคาเท่ากับ " +
            second.name +
            " (฿" +
            best.cost +
            ") แต่เดินใกล้กว่า";
      } else if (pri === "walk") {
        reason =
          best.name +
          " เดินเพียง " +
          best.walk +
          " นาที (" +
          best.distLabel +
          ") ใกล้ที่สุดในสามตัวเลือก" +
          (best.cost > cheapest.cost
            ? " แต่แพงกว่า " +
              cheapest.name +
              " ฿" +
              (best.cost - cheapest.cost)
            : "");
      } else if (pri === "time") {
        reason =
          "ถ้าไปถึง " +
          arr +
          " " +
          best.name +
          " ใช้เวลาจากรถถึงปลายทางราว " +
          best.total +
          " นาที (หาที่จอด ~" +
          best.find +
          " นาที + เดิน " +
          best.walk +
          " นาที) เร็วที่สุด";
      } else {
        reason =
          best.name +
          " สมดุลที่สุดระหว่างราคา (" +
          best.costLabel +
          ") ระยะเดิน (" +
          best.walk +
          " นาที) และเวลาหาที่จอด (~" +
          best.find +
          " นาที)";
      }
      let tip = "";
      if (best.pct >= 80)
        tip =
          "ช่วง " +
          arr +
          " " +
          best.name +
          " มีโอกาสเต็มถึง " +
          best.pct +
          "% ลองมาเร็วขึ้น หรือดู “โอกาสที่ว่าง”";
      else if (pri === "money" && !shop)
        tip =
          "ถ้าวางแผนซื้อของเกิน ฿500 Parking C จอดฟรีได้ 3 ชม. อาจคุ้มกว่า";
      else if (shop && hours > 3)
        tip =
          "Parking C คิด ฿50/ชม. หลัง 3 ชม. ถ้าอยู่นานขึ้นที่อื่นอาจถูกกว่า";
      else if (pri !== "money" && best.id !== cheapest.id)
        tip =
          "ถ้าอยากประหยัด " +
          cheapest.name +
          " จะเสียแค่ " +
          this.money(cheapest.cost);
      const dl =
        scored.find((l) => {
          var _a2;
          return l.id === ((_a2 = s.detailId) != null ? _a2 : bestId);
        }) || best;
      let detailNote = "";
      if (dl.id === bestId) detailNote = reason + (tip ? " " + tip : "");
      else {
        const parts2 = [];
        if (dl.cost > best.cost)
          parts2.push(
            "แพงกว่า ฿" +
              (dl.cost - best.cost),
          );
        if (dl.cost < best.cost)
          parts2.push(
            "ถูกกว่า ฿" +
              (best.cost - dl.cost),
          );
        if (dl.walk < best.walk)
          parts2.push(
            "เดินใกล้กว่า " +
              (best.walk - dl.walk) +
              " นาที",
          );
        if (dl.walk > best.walk)
          parts2.push(
            "เดินไกลกว่า " +
              (dl.walk - best.walk) +
              " นาที",
          );
        detailNote =
          "สำหรับ “" +
          priLabel +
          "” AI แนะนำ " +
          best.name +
          " มากกว่า " +
          dl.name +
          (parts2.length
            ? " (ที่นี่" +
              parts2.join(" และ") +
              ")"
            : "");
      }
      const cheapAt = (h) =>
        LOTS.map((l) => ({
          id: l.id,
          name: l.name,
          c: this.cost(l.id, h, shop),
        })).sort((a, b) => a.c - b.c)[0];
      const nowCheap = cheapAt(hours);
      let simChange = "";
      for (let h = hours + 1; h <= 6 && !simChange; h++) {
        const c = cheapAt(h);
        if (c.id !== nowCheap.id)
          simChange =
            "แต่ถ้าอยู่ " +
            h +
            " ชม. ขึ้นไป " +
            c.name +
            " จะถูกที่สุด";
      }
      if (!simChange) {
        for (let h = hours - 1; h >= 1 && !simChange; h--) {
          const c = cheapAt(h);
          if (c.id !== nowCheap.id)
            simChange =
              "ถ้าอยู่ไม่เกิน " +
              h +
              " ชม. " +
              c.name +
              " จะถูกกว่า";
        }
      }
      if (!simChange)
        simChange =
          nowCheap.name +
          " ถูกที่สุดตลอดช่วง 1–6 ชม.";
      const rows = [1, 2, 3, 4, 5, 6].map((h) => {
        const cs = LOTS.map((l) => this.cost(l.id, h, shop));
        const mn = Math.min(...cs);
        const sel = h === hours;
        return {
          label: h + " ชม.",
          aria:
            "จอด " +
            h +
            " ชั่วโมง: A " +
            this.money(cs[0]) +
            ", B " +
            this.money(cs[1]) +
            ", C " +
            this.money(cs[2]),
          bg: sel ? "#E3F0FC" : "transparent",
          fw: sel ? "700" : "500",
          pick: () => set({ hours: h }),
          cells: cs.map((c) => ({
            v: this.money(c),
            fg: c === mn ? "#1F5BB8" : "#344054",
            fw: c === mn ? "700" : "500",
            deco: c === mn ? "underline" : "none",
          })),
        };
      });
      const simId = (_o = s.simLot) != null ? _o : bestId;
      const simL = LOTS.find((l) => l.id === simId);
      const simBase =
        simId === "C" ? 40 * hours : this.cost(simId, hours, shop);
      const simTotal = this.cost(simId, hours, shop);
      const simDisc = simBase - simTotal;
      const avId = (_p = s.avLot) != null ? _p : bestId;
      const avL = LOTS.find((l) => l.id === avId);
      const avPct = avL.full[arr];
      const peak = this.slots().reduce(
        (a, t) => (avL.full[t] > avL.full[a] ? t : a),
        "10:00",
      );
      const quiet = this.slots().reduce(
        (a, t) => (avL.full[t] < avL.full[a] ? t : a),
        "10:00",
      );
      const av = {
        headline:
          "ช่วง " +
          arr +
          " เต็มประมาณ " +
          avPct +
          "% · " +
          this.level(avPct),
        chance:
          (avPct < 50
            ? "สูง"
            : avPct < 80
              ? "ปานกลาง"
              : "ต่ำ") +
          " (ว่าง ~" +
          (100 - avPct) +
          "%)",
        quiet: quiet + " (เต็ม " + avL.full[quiet] + "%)",
        find: this.findMin(avPct),
        warn:
          avL.full[peak] >= 80
            ? "ช่วง " +
              peak +
              " " +
              avL.name +
              " มีโอกาสเต็มสูง (" +
              avL.full[peak] +
              "%) แนะนำให้มาก่อนเวลานี้ หรือเลือกที่จอดอื่นไว้สำรอง"
            : avL.name +
              " มีที่ว่างเพียงพอตลอดวัน ช่วงที่คนเยอะที่สุดคือ " +
              peak +
              " (" +
              avL.full[peak] +
              "%)",
      };
      const avBars = this.slots().map((t) => {
        const p = avL.full[t];
        const on = t === arr;
        return {
          t,
          pct: p,
          bar: this.lv(p).bar,
          rowBg: on ? "#E3F0FC" : "transparent",
          fw: on ? "700" : "500",
          aria: t + " เต็ม " + p + "% " + this.level(p),
          pick: () => set({ arr: t }),
        };
      });
      const total = trips.reduce((a, t) => a + t.cost, 0);
      const followedN = trips.filter((t) => t.followed).length;
      const aug = 860;
      const months = [
        { m: "มิ.ย.", v: 980 },
        { m: "ก.ค.", v: 1240 },
        { m: "ส.ค.", v: aug },
        { m: "ก.ย.", v: total },
      ];
      const maxV = Math.max(...months.map((m) => m.v));
      const changePct = Math.round(((total - aug) / aug) * 100);
      const byPlace = {};
      trips.forEach((t) => {
        byPlace[t.place] = (byPlace[t.place] || 0) + t.cost;
      });
      const ranked = Object.keys(byPlace)
        .map((k) => ({ k, v: byPlace[k] }))
        .sort((a, b) => b.v - a.v);
      const top = ranked.slice(0, 3);
      const rest = ranked.slice(3).reduce((a, r) => a + r.v, 0);
      const parts = top.concat([
        { k: "อื่น ๆ", v: rest },
      ]);
      const colors = ["#3F7FE0", "#A9DCC8", "#FFD978", "#F6B6C9"];
      const C = 2 * Math.PI * 42;
      let acc = 0;
      const segs = parts.map((p, i) => {
        const frac = total ? p.v / total : 0;
        const len = frac * C;
        const seg = {
          label: p.k,
          color: colors[i],
          pct: Math.round(frac * 100),
          dash: len.toFixed(1) + " " + (C - len).toFixed(1),
          offset: (-acc).toFixed(1),
        };
        acc += len;
        return seg;
      });
      const hist = {
        total,
        count: trips.length,
        avg: trips.length ? Math.round(total / trips.length) : 0,
        change:
          (changePct <= 0 ? "↓ " : "↑ ") +
          Math.abs(changePct) +
          "% จาก ส.ค.",
        changeFg: changePct <= 0 ? "#1B6E52" : "#9E2A4D",
        changeBg: changePct <= 0 ? "#DDF2EA" : "#FDE3EB",
        months: months.map((m) =>
          __spreadProps(__spreadValues({}, m), {
            h: Math.max(6, Math.round((m.v / maxV) * 80)),
            bg: m.m === "ก.ย." ? "#3F7FE0" : "#C7DDF5",
          }),
        ),
        insight:
          "เดือนนี้คุณใช้จ่ายน้อยกว่าเดือนก่อน " +
          Math.abs(Math.min(0, changePct)) +
          "% ค่าจอดที่ " +
          top[0].k +
          " สูงที่สุด (฿" +
          top[0].v +
          ") ลองให้ AI หาที่จอดรายวันที่ถูกกว่าใกล้ ๆ และคุณเลือกตามคำแนะนำ AI " +
          followedN +
          " จาก " +
          trips.length +
          " ครั้ง",
        trips: trips.map((t) =>
          __spreadProps(__spreadValues({}, t), {
            costLabel: this.money(t.cost),
          }),
        ),
      };
      const mallN = trips.filter((t) => t.cat === "mall").length;
      const stats = [
        {
          k: "เลือกตามคำแนะนำ AI",
          v: Math.round((followedN / trips.length) * 100) + "%",
          bg: "#DDF2EA",
          fg: "#1B6E52",
        },
        {
          k: "จอดที่ห้างสรรพสินค้า",
          v: Math.round((mallN / trips.length) * 100) + "%",
          bg: "#E3F0FC",
          fg: "#1F5BB8",
        },
        {
          k: "ค่าจอดเฉลี่ยต่อครั้ง",
          v: "฿" + hist.avg,
          bg: "#FFF3D1",
          fg: "#6B4E00",
        },
      ];
      const learned = n3on
        ? "จาก " +
          trips.length +
          " ทริปล่าสุด คุณเลือกตาม AI " +
          followedN +
          " ครั้ง และมักเลือกที่จอดราคาถูกมากกว่าเดินใกล้ ตอนนี้ AI ใช้ “" +
          priLabel +
          "” เป็นค่าเริ่มต้นในการจัดอันดับ"
        : "ปิดการเรียนรู้อยู่ AI จะจัดอันดับจากความชอบที่คุณตั้งไว้เท่านั้น";
      const bl = LOTS.find((l) => l.id === bestId);
      const pk = this.slots().reduce(
        (a, t) => (bl.full[t] > bl.full[a] ? t : a),
        "10:00",
      );
      const notes = {
        n1t: "ที่จอดใกล้เต็มในช่วงที่คุณจะไป",
        n1d:
          bl.name +
          " · " +
          destLabel +
          " ช่วง " +
          pk +
          " คาดว่าเต็ม " +
          bl.full[pk] +
          "%",
        n2t: "มีที่จอดราคาคุ้มกว่าใกล้คุณ",
        n2d:
          cheapest.name +
          " · " +
          this.money(cheapest.cost) +
          " / " +
          hours +
          " ชม. (เดิน " +
          cheapest.walk +
          " นาที)",
        n3d:
          "เดือนนี้คุณใช้จ่าย ฿" +
          total +
          " (" +
          hist.change +
          ")",
        n4t: n3on
          ? "เปิดใช้งาน AI Personalization แล้ว"
          : "AI Personalization ปิดอยู่",
        n4d: n3on
          ? "ระบบจะเรียนรู้พฤติกรรมเพื่อแนะนำที่จอดที่เหมาะกับคุณ"
          : "เปิดได้ที่หน้าโปรไฟล์",
        a1: () => set({ screen: "avail", avLot: bl.id }),
        a2: () => set({ screen: "detail", detailId: cheapest.id }),
        a3: () => set({ screen: "history", htab: "month" }),
        a4: () => set({ screen: "profile" }),
      };
      const navItem = (on) => ({
        cur: on ? "page" : "false",
        fg: on ? "#2F6BD0" : "#667085",
        fw: on ? "700" : "500",
      });
      const segItem = (on) => ({
        sel: on,
        bg: on ? "#2F6BD0" : "transparent",
        fg: on ? "#FFFFFF" : "#475467",
      });
      const qn = q.trim().toLowerCase();
      const results = PLACES.filter(
        (p) => !qn || p.name.toLowerCase().includes(qn),
      ).slice(0, 6);
      const pickDest = (name) => set({ dest: name, q: name, screen: "plan" });
      return {
        isSplash: screen === "splash",
        isOnb1: screen === "onb1",
        isOnb2: screen === "onb2",
        isOnb3: screen === "onb3",
        isLogin: screen === "login",
        isHome: screen === "home",
        isSearch: screen === "search",
        isPlan: screen === "plan",
        isMap: screen === "map",
        isCompare: screen === "compare",
        isDetail: screen === "detail",
        isSimulate: screen === "simulate",
        isAvail: screen === "avail",
        isHistory: screen === "history",
        isProfile: screen === "profile",
        isNotif: screen === "notif",
        isSettings: screen === "settings",
        isEmpty: screen === "empty",
        isHList: htab === "list",
        isHMonth: htab === "month",
        showNav:
          ["home", "history", "profile", "notif", "settings"].indexOf(
            screen,
          ) !== -1,
        toOnb1: () => set({ screen: "onb1" }),
        toOnb2: () => set({ screen: "onb2" }),
        toOnb3: () => set({ screen: "onb3" }),
        toLogin: () => set({ screen: "login" }),
        login: () => set({ screen: "home" }),
        logout: () => set({ screen: "login" }),
        forgot: () =>
          this.flash(
            "ต้นแบบ: ยังไม่มีหน้ารีเซ็ตรหัสผ่าน",
          ),
        soon: () =>
          this.flash(
            "ต้นแบบ: ยังไม่มีหน้านี้",
          ),
        locate: () =>
          this.flash(
            "กำลังใช้ตำแหน่งปัจจุบันของคุณ",
          ),
        goHome: () => set({ screen: "home" }),
        goSearch: () => {
          var _a2;
          return set({ screen: "search", q: (_a2 = s.q) != null ? _a2 : "" });
        },
        goPlan: () => set({ screen: "plan" }),
        goMap: () => set({ screen: "map" }),
        goCompare: () => set({ screen: "compare" }),
        goSimulate: () => set({ screen: "simulate" }),
        goAvail: () => set({ screen: "avail" }),
        goHistory: () => set({ screen: "history", htab: "list" }),
        goMonthly: () => set({ screen: "history", htab: "month" }),
        goProfile: () => set({ screen: "profile" }),
        goNotif: () => set({ screen: "notif" }),
        goSettings: () => set({ screen: "settings" }),
        nearMe: () => set({ screen: "map" }),
        q,
        onQ: (e) => set({ q: e.target.value }),
        results: results.map((p) =>
          __spreadProps(__spreadValues({}, p), {
            pick: () => pickDest(p.name),
          }),
        ),
        showFree:
          qn.length > 0 && !PLACES.some((p) => p.name.toLowerCase() === qn),
        pickQ: () => pickDest(q.trim()),
        popular: [
          { name: "ท่าเรือท่าพระจันทร์", km: "0.3", pct: 35 },
          { name: "มธ. ท่าพระจันทร์", km: "0.4", pct: 70 },
          { name: "ตลาดท่าพระจันทร์", km: "0.9", pct: 85 },
        ].map((p) => {
          const c = this.lv(p.pct);
          return {
            name: p.name,
            near:
              "ห่าง " +
              p.km +
              " กม. · ที่จอด 3 แห่ง",
            avText: "ตอนนี้" + this.level(p.pct),
            avBg: c.bg,
            avFg: c.fg,
            pick: () => set({ dest: p.name, q: p.name, screen: "map" }),
          };
        }),
        dest,
        destLabel,
        destArea,
        arr,
        hours,
        priLabel,
        defHours,
        summary:
          "วันนี้ " +
          arr +
          " | " +
          hours +
          " ชม. · " +
          priLabel +
          (shop
            ? " · ซื้อครบ ฿500"
            : ""),
        arrOpts: this.slots().map((t) =>
          __spreadProps(__spreadValues({ t }, this.chip(t === arr)), {
            pick: () => set({ arr: t }),
          }),
        ),
        dec: () => set({ hours: Math.max(1, hours - 1) }),
        inc: () => set({ hours: Math.min(6, hours + 1) }),
        priOpts: PRI.map((p) =>
          __spreadProps(
            __spreadValues(__spreadValues({}, p), this.chip(p.k === pri)),
            { pick: () => set({ pri: p.k }) },
          ),
        ),
        sortOpts: PRI.map((p) =>
          __spreadProps(
            __spreadValues(__spreadValues({}, p), this.chip(p.k === pri)),
            { pick: () => set({ pri: p.k }) },
          ),
        ),
        shopT: this.tog(shop),
        toggleShop: () => set({ shop: !shop }),
        find: () => set({ screen: known(dest) ? "map" : "empty" }),
        best,
        scored,
        pins,
        reason,
        tip,
        hasTip: tip !== "",
        detail: __spreadProps(__spreadValues({}, dl), {
          sim: () => set({ screen: "simulate", simLot: dl.id }),
          avail: () => set({ screen: "avail", avLot: dl.id }),
          go: () => go(dl),
        }),
        detailNote,
        simLot: simL,
        simLots: LOTS.map((l) =>
          __spreadProps(
            __spreadValues({ name: l.name }, this.chip(l.id === simId)),
            { pick: () => set({ simLot: l.id }) },
          ),
        ),
        hourOpts: [1, 2, 3, 4, 5, 6].map((h) =>
          __spreadProps(
            __spreadValues(
              { label: h + " ชม." },
              this.chip(h === hours),
            ),
            { pick: () => set({ hours: h }) },
          ),
        ),
        sim: {
          base: simBase,
          discLabel: simDisc > 0 ? "−฿" + simDisc : "฿0",
          total: this.money(simTotal),
        },
        rows,
        simInsight:
          "ที่ " +
          hours +
          " ชม. " +
          nowCheap.name +
          " ถูกที่สุด (" +
          this.money(nowCheap.c) +
          ")",
        simChange,
        simOpen: () => set({ screen: "detail", detailId: simId }),
        avLot: avL,
        avLots: LOTS.map((l) =>
          __spreadProps(
            __spreadValues({ name: l.name }, this.chip(l.id === avId)),
            { pick: () => set({ avLot: l.id }) },
          ),
        ),
        avBars,
        av,
        histTitle:
          htab === "month"
            ? "สรุปค่าใช้จ่ายรายเดือน"
            : "ประวัติการจอดรถ",
        hist,
        segs,
        seg0: segs[0],
        seg1: segs[1],
        seg2: segs[2],
        seg3: segs[3],
        htabs: {
          list: segItem(htab === "list"),
          month: segItem(htab === "month"),
        },
        hList: () => set({ htab: "list" }),
        hMonth: () => set({ htab: "month" }),
        stats,
        learned,
        notes,
        emptyText:
          "ยังไม่มีข้อมูลที่จอดสำหรับ “" +
          destLabel +
          "” ช่วง " +
          arr +
          " ลองเปลี่ยนช่วงเวลาหรือสถานที่ใกล้เคียง เราจะแจ้งเตือนเมื่อมีข้อมูลที่จอด",
        defDec: () =>
          set({
            defHours: Math.max(1, defHours - 1),
            hours: Math.max(1, defHours - 1),
          }),
        defInc: () =>
          set({
            defHours: Math.min(6, defHours + 1),
            hours: Math.min(6, defHours + 1),
          }),
        n1: this.tog(n1on),
        n2: this.tog(n2on),
        n3: this.tog(n3on),
        toggleN1: () => set({ n1: !n1on }),
        toggleN2: () => set({ n2: !n2on }),
        toggleN3: () => set({ n3: !n3on }),
        hasToast: !!s.toast,
        toast: s.toast || "",
        nav: {
          home: navItem(screen === "home"),
          history: navItem(screen === "history"),
          notif: navItem(screen === "notif"),
          profile: navItem(screen === "profile" || screen === "settings"),
        },
      };
    }
  }
  return Component2;
})();
(function () {
  var TEMPLATE = document.getElementById("tpl");
  var HOST = document.getElementById("app");
  var HIDE = {
    "hint-placeholder-val": 1,
    "hint-placeholder-count": 1,
    "hint-size": 1,
  };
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
    var i, c;
    if (node.nodeType === 3) {
      parent.appendChild(document.createTextNode(text(node.nodeValue, scope)));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === "sc-if") {
      var m = whole.exec(node.getAttribute("value") || "");
      if (m && lookup(scope, m[1]))
        for (i = 0; i < node.childNodes.length; i++)
          build(node.childNodes[i], scope, parent);
      return;
    }
    if (tag === "sc-for") {
      var lm = whole.exec(node.getAttribute("list") || "");
      var list = lm ? lookup(scope, lm[1]) : null;
      var as = node.getAttribute("as") || "item";
      if (list)
        for (var k = 0; k < list.length; k++) {
          var s2 = Object.create(scope);
          s2[as] = list[k];
          s2.$index = k;
          for (i = 0; i < node.childNodes.length; i++)
            build(node.childNodes[i], s2, parent);
        }
      return;
    }
    var el = document.createElementNS(node.namespaceURI, node.localName);
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i],
        name = a.name,
        val = a.value;
      if (HIDE[name]) continue;
      var wm = whole.exec(val);
      var low = name.toLowerCase();
      if (wm) {
        var v = lookup(scope, wm[1]);
        if (low === "onclick" || low === "onchange") {
          if (typeof v === "function")
            el.addEventListener(low === "onclick" ? "click" : "input", v);
          continue;
        }
        if (v === void 0 || v === null) continue;
        if (low === "value" && el.localName === "input") {
          el.setAttribute("value", String(v));
          el.value = String(v);
          continue;
        }
        el.setAttribute(name, String(v));
      } else {
        el.setAttribute(name, text(val, scope));
      }
    }
    for (i = 0; i < node.childNodes.length; i++)
      build(node.childNodes[i], scope, el);
    parent.appendChild(el);
  }
  var inst = new Component();
  inst.props = {};
  var frag;
  function render(patch) {
    var ae = document.activeElement,
      aid = ae && ae.id,
      sel = null;
    if (ae && ae.tagName === "INPUT") {
      try {
        sel = [ae.selectionStart, ae.selectionEnd];
      } catch (e) {}
    }
    var sc = HOST.querySelector('[style*="overflow-y: auto"]');
    var top = sc ? sc.scrollTop : 0;
    var vals = inst.renderVals();
    var out = document.createDocumentFragment();
    for (var i = 0; i < TEMPLATE.content.childNodes.length; i++)
      build(TEMPLATE.content.childNodes[i], vals, out);
    HOST.innerHTML = "";
    HOST.appendChild(out);
    var sc2 = HOST.querySelector('[style*="overflow-y: auto"]');
    if (sc2 && !(patch && patch.screen !== void 0)) sc2.scrollTop = top;
    if (aid) {
      var again = document.getElementById(aid);
      if (again) {
        again.focus();
        if (sel) {
          try {
            again.setSelectionRange(sel[0], sel[1]);
          } catch (e) {}
        }
      }
    }
  }
  inst._h = render;
  render();
  var holder = document.getElementById("holder");
  function fit() {
    var w = window.innerWidth,
      h = window.innerHeight;
    var s = Math.min(w / 390, h / 844);
    if (s > 1.25) s = 1.25;
    holder.style.width = Math.round(390 * s) + "px";
    holder.style.height = Math.round(844 * s) + "px";
    HOST.style.transform = "scale(" + s + ")";
  }
  window.addEventListener("resize", fit);
  fit();
})();
