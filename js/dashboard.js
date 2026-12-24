/* KepTok public dashboard on index.html.
   1. Live totals for today, read from the LINE bot's public /api/stats.
   2. Everything else (indicators, daily chart, 30-day report) is SIMULATED from the demo shops in
      seed.js with a fixed random seed, so every visitor sees the same figures. */
(() => {
  "use strict";

  const SHOPS = window.KEPTOK_SEED || [];
  const DAYS = 30;
  const KG_PER_BOX = 0.6;   // assumption: average weight of one box
  const COMMISSION = 0.15;
  const AREAS = [
    { key: "ใน มธ.", color: "#3d55c9" },   // validated pair (dataviz validator, light, on white)
    { key: "รอบ มธ.", color: "#d99a0b" },
  ];
  const WAYS = [
    { key: "ขายได้", color: "#1f8a55" },   // validated pair (dataviz validator, light, on white)
    { key: "บริจาค", color: "#8a5cc9" },
  ];
  const STATS_URL = "https://ka-oppa-linechatbot.gowat-web.workers.dev/api/stats";
  const RIDER_SHARE = 15;   // baht per delivery; same placeholder as the bot's src/config.ts
  const CATS = { food: "อาหาร", bakery: "เบเกอรี่", cafe: "คาเฟ่", dessert: "ขนมไทย / ของหวาน" };
  // how many boxes each shop sells on a typical day once it is on the platform
  const BASE = { s1: 7, s2: 6, s3: 6, s4: 5, s5: 4, s6: 3, s7: 4, s8: 5 };

  const $ = (s) => document.querySelector(s);
  if (!$("#dashboard") || !SHOPS.length) return;

  // ---------- simulated data ----------
  let seed = 20261224;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const date = new Date(today); date.setDate(today.getDate() - i);
    const growth = 0.55 + 0.45 * (DAYS - 1 - i) / (DAYS - 1);       // more buyers as word spreads
    const weekend = [0, 6].includes(date.getDay()) ? 0.7 : 1;       // campus is quieter at weekends
    const sales = SHOPS.map(s => {
      const boxes = Math.max(0, Math.round((BASE[s.id] || 4) * growth * weekend * (0.75 + rand() * 0.5)));
      return { shop: s, boxes, paid: boxes * s.price, orig: boxes * s.orig };
    });
    days.push({ date, sales });
  }

  // Donations, riders and hidden names use their own sequence, so the sales figures above stay put.
  let seed2 = 720;
  const rand2 = () => ((seed2 = (seed2 * 1664525 + 1013904223) >>> 0) / 4294967296);
  days.forEach(d => {
    const boxes = d.sales.reduce((t, x) => t + x.boxes, 0);
    const part = (min, max) => Math.round(boxes * (min + rand2() * (max - min)));
    d.rider = part(0.25, 0.4);
    d.hidden = part(0.2, 0.35);
    d.given = AREAS.map(a => ({ area: a.key, boxes: Math.round(1 + rand2() * 3) }));
  });

  const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0);
  const boxesIn = (d, area) => sum(d.sales.filter(x => !area || x.shop.area === area), x => x.boxes);
  const givenIn = (d, area) => sum(d.given.filter(x => !area || x.area === area), x => x.boxes);
  const savedIn = (d, area) => boxesIn(d, area) + givenIn(d, area);
  const kg = (boxes) => boxes * KG_PER_BOX;
  // the two ways to split the daily chart
  const SPLITS = {
    way: { series: WAYS, boxes: (d, key) => key === WAYS[0].key ? boxesIn(d) : givenIn(d) },
    area: { series: AREAS, boxes: savedIn },
  };

  // ---------- formatting ----------
  const num = (n, d = 0) => n.toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: d });
  const baht = (n) => "฿" + num(Math.round(n));
  const dShort = (d) => d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  const dLong = (d) => d.toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---------- 1. today's indicators ----------
  const T = days[DAYS - 1], Y = days[DAYS - 2];
  $("#dashToday").textContent = dLong(T.date);
  const delta = (a, b) => {
    const p = b ? Math.round((a - b) / b * 100) : 0;
    return { text: (p > 0 ? "+" : "") + p + "% จากเมื่อวาน", dir: p > 0 ? "up" : p < 0 ? "down" : "flat" };
  };
  const kpi = (label, value, note, d) => {
    const box = el("div", "kpi-pub");
    box.append(el("dt", null, label), el("dd", null, value));
    if (d) box.append(el("p", "delta " + d.dir, d.text));
    if (note) box.append(el("p", "note", note));
    return box;
  };
  const tBoxes = boxesIn(T), yBoxes = boxesIn(Y);
  const tPaid = sum(T.sales, x => x.paid), yPaid = sum(Y.sales, x => x.paid);
  $("#dashKpis").replaceChildren(
    kpi("กล่องที่ขายได้", num(tBoxes) + " กล่อง", null, delta(tBoxes, yBoxes)),
    kpi("กล่องที่บริจาค", num(givenIn(T)) + " กล่อง", null, delta(givenIn(T), givenIn(Y))),
    kpi("เงินเข้าร้าน", baht(tPaid * (1 - COMMISSION)), "หลังหักค่าคอม 15%", delta(tPaid, yPaid)),
    kpi("รายได้ไรเดอร์", baht(T.rider * RIDER_SHARE), `จาก ${num(T.rider)} งานส่ง`, delta(T.rider, Y.rider)),
  );

  // ---------- 2. daily chart (stacked columns, SVG) ----------
  const chartBox = $("#dashChart"), tip = $("#dashTip");
  const SVGNS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  let range = 30, split = SPLITS.way;

  // a column whose top segment gets 4px rounded corners, square at the baseline
  const topRounded = (x, y, w, h, r) => {
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  };
  // clean tick step so the axis reads 0 / 5 / 10 ... with at most 6 ticks
  const tickStep = (v) => [1, 2, 5, 10, 20, 50, 100].find(st => v / st <= 6) || 200;

  function drawChart() {
    $("#dashLegend").replaceChildren(...split.series.map(a => {
      const li = el("li"); const sw = el("i"); sw.style.background = a.color; li.append(sw, a.key); return li;
    }));
    const rows = days.slice(-range);
    const W = chartBox.clientWidth || 900, H = 280;
    const m = { t: 24, r: 8, b: 30, l: 40 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const top = Math.max(...rows.map(d => kg(savedIn(d))));
    const step = tickStep(top), max = Math.ceil(top / step) * step;
    const yOf = (v) => m.t + ih - v / max * ih;
    const band = iw / rows.length;
    const bw = Math.min(24, band * 0.62);

    const root = svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "กราฟอาหารที่ไม่ถูกทิ้งรายวัน" });
    for (let i = 0; i <= max / step; i++) {
      const v = step * i, y = yOf(v);
      root.append(svg("line", { x1: m.l, x2: W - m.r, y1: y, y2: y, class: i ? "grid" : "base" }));
      const t = svg("text", { x: m.l - 8, y: y + 4, class: "tick", "text-anchor": "end" }); t.textContent = num(v); root.append(t);
    }

    const every = range > 7 ? 5 : 1;
    rows.forEach((d, i) => {
      const cx = m.l + band * i + band / 2, x = cx - bw / 2;
      const g = svg("g", { class: "col" + (i === rows.length - 1 ? " now" : ""), tabindex: 0 });
      const parts = split.series.map(a => ({ a, v: kg(split.boxes(d, a.key)) })).filter(p => p.v > 0);
      let base = 0;
      parts.forEach((p, j) => {
        const y0 = yOf(base), y1 = yOf(base + p.v);
        const gap = j > 0 ? 2 : 0;                      // 2px surface gap between stacked segments
        const h = Math.max(0, y0 - y1 - gap);
        const shape = j === parts.length - 1
          ? svg("path", { d: topRounded(x, y1, bw, h, 4), fill: p.a.color })
          : svg("rect", { x, y: y1, width: bw, height: h, fill: p.a.color });
        g.append(shape);
        base += p.v;
      });
      // hit area wider than the column
      g.append(svg("rect", { x: cx - band / 2, y: m.t, width: band, height: ih, class: "hit" }));
      const total = kg(savedIn(d));
      g.setAttribute("aria-label", `${dShort(d.date)} รวม ${num(total, 1)} กก.`);
      g.addEventListener("pointerenter", () => showTip(d, cx));
      g.addEventListener("focus", () => showTip(d, cx));
      g.addEventListener("pointerleave", hideTip);
      g.addEventListener("blur", hideTip);
      root.append(g);

      if (i % every === (rows.length - 1) % every) {
        const t = svg("text", { x: cx, y: H - 8, class: "tick", "text-anchor": "middle" });
        t.textContent = i === rows.length - 1 ? "วันนี้" : dShort(d.date);
        root.append(t);
      }
      if (i === rows.length - 1) {                      // one direct label: today's total
        const t = svg("text", { x: cx, y: yOf(total) - 8, class: "cap", "text-anchor": "middle" });
        t.textContent = num(total, 1); root.append(t);
      }
    });
    chartBox.replaceChildren(root);
    drawTable(rows);
  }

  function showTip(d, cx) {
    const total = kg(savedIn(d));
    const head = el("p", "tip-d", dShort(d.date));
    const lines = split.series.map(a => {
      const p = el("p", "tip-row"); const k = el("i"); k.style.background = a.color;
      p.append(k, el("b", null, num(kg(split.boxes(d, a.key)), 1) + " กก."), el("span", null, a.key));
      return p;
    });
    const tot = el("p", "tip-row tot"); tot.append(el("b", null, num(total, 1) + " กก."), el("span", null, `รวม ${savedIn(d)} กล่อง`));
    tip.replaceChildren(head, ...lines, tot);
    tip.hidden = false;
    const box = chartBox.getBoundingClientRect(), card = chartBox.parentElement.getBoundingClientRect();
    const left = box.left - card.left + cx;
    tip.style.left = Math.min(Math.max(left, 90), card.width - 90) + "px";
    tip.style.top = (box.top - card.top + 8) + "px";
  }
  const hideTip = () => { tip.hidden = true; };

  function drawTable(rows) {
    const t = $("#dashTable");
    const head = el("tr"); ["วันที่", ...split.series.map(a => a.key + " (กก.)"), "รวม (กก.)", "กล่อง"].forEach(h => head.append(el("th", null, h)));
    const body = rows.slice().reverse().map(d => {
      const tr = el("tr");
      tr.append(el("td", null, dShort(d.date)), ...split.series.map(a => el("td", null, num(kg(split.boxes(d, a.key)), 1))),
        el("td", null, num(kg(savedIn(d)), 1)), el("td", null, num(savedIn(d))));
      return tr;
    });
    const th = el("thead"); th.append(head); const tb = el("tbody"); tb.append(...body);
    t.replaceChildren(th, tb);
  }

  document.querySelectorAll("#dashboard .seg button").forEach(b => {
    b.setAttribute("aria-pressed", b.classList.contains("on"));
    b.addEventListener("click", () => {
      if (b.dataset.days) range = Number(b.dataset.days);
      if (b.dataset.split) split = SPLITS[b.dataset.split];
      b.parentElement.querySelectorAll("button").forEach(x => {
        x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b);
      });
      hideTip(); drawChart();
    });
  });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawChart, 120); });
  drawChart();

  // ---------- 3. public report (last 30 days) ----------
  const all = days.flatMap(d => d.sales);
  const boxes = sum(all, x => x.boxes), paid = sum(all, x => x.paid), orig = sum(all, x => x.orig);
  const given = sum(days, d => givenIn(d)), rider = sum(days, d => d.rider), hidden = sum(days, d => d.hidden);
  $("#repRange").textContent = `${dLong(days[0].date)} ถึง ${dLong(T.date)}`;
  const sumItem = (label, value) => { const d = el("div"); d.append(el("dt", null, label), el("dd", null, value)); return d; };
  $("#repSum").replaceChildren(
    sumItem("ขายได้", num(boxes) + " กล่อง"),
    sumItem("บริจาค", num(given) + " กล่อง"),
    sumItem("อาหารที่ไม่ถูกทิ้ง", num(kg(boxes + given)) + " กก."),
    sumItem("รายได้ที่ร้านได้กลับมา", baht(paid * (1 - COMMISSION))),
    sumItem("รายได้ไรเดอร์", baht(rider * RIDER_SHARE)),
    sumItem("ผู้ซื้อประหยัดไป", baht(orig - paid)),
  );

  const byCat = Object.keys(CATS).map(c => {
    const xs = all.filter(x => x.shop.cat === c);
    return { name: CATS[c], shops: new Set(xs.map(x => x.shop.id)).size, boxes: sum(xs, x => x.boxes) };
  }).filter(r => r.shops).sort((a, b) => b.boxes - a.boxes);
  const rt2 = $("#repTbl");
  const h = el("tr"); ["ประเภทร้าน", "ร้าน", "กล่อง", "น้ำหนักที่ขายได้", "สัดส่วน"].forEach(x => h.append(el("th", null, x)));
  const rowsEls = byCat.map(r => {
    const tr = el("tr"); const share = r.boxes / boxes;
    const bar = el("td", "share"); const track = el("span", "track"); const fill = el("i"); fill.style.width = (share * 100) + "%";
    track.append(fill); bar.append(track, el("b", null, Math.round(share * 100) + "%"));
    tr.append(el("td", null, r.name), el("td", null, num(r.shops)), el("td", null, num(r.boxes)), el("td", null, num(kg(r.boxes)) + " กก."), bar);
    return tr;
  });
  const th2 = el("thead"); th2.append(h); const tb2 = el("tbody"); tb2.append(...rowsEls);
  rt2.replaceChildren(th2, tb2);

  // two-part shares, labelled directly so colour is never the only cue
  const share2 = (title, a, b) => {
    const pct = Math.round(a.n / (a.n + b.n) * 100);
    const box = el("div", "split"); box.append(el("h4", null, title));
    const names = el("p", "split-names");
    names.append(el("span", null, `${a.name} ${pct}%`), el("span", null, `${b.name} ${100 - pct}%`));
    const bar = el("div", "split-bar"); const l = el("i"), r = el("i");
    l.style.flexGrow = a.n; r.style.flexGrow = b.n; bar.append(l, r);
    const counts = el("p", "split-names small muted");
    counts.append(el("span", null, num(a.n) + " กล่อง"), el("span", null, num(b.n) + " กล่อง"));
    box.append(names, bar, counts); return box;
  };
  $("#splits").replaceChildren(
    share2("วิธีรับของ", { name: "รับหน้าร้าน", n: boxes - rider }, { name: "ไรเดอร์ส่ง", n: rider }),
    share2("ชื่อร้านตอนลงขาย", { name: "เปิดชื่อ", n: boxes - hidden }, { name: "ปิดชื่อ", n: hidden }),
  );

  $("#repCsv").addEventListener("click", () => {
    const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
    const head = ["วันที่", "ขายได้ (กล่อง)", "บริจาค (กล่อง)", "อาหารที่ไม่ถูกทิ้ง (กก.)", "ยอดขาย (บาท)", "รับหน้าร้าน", "ไรเดอร์ส่ง", "รายได้ไรเดอร์ (บาท)", "เปิดชื่อร้าน", "ปิดชื่อร้าน", "หมายเหตุ"];
    const lines = days.map(d => {
      const b = boxesIn(d);
      return [iso(d.date), b, givenIn(d), kg(savedIn(d)).toFixed(1), sum(d.sales, x => x.paid), b - d.rider, d.rider, d.rider * RIDER_SHARE, b - d.hidden, d.hidden, "ข้อมูลจำลอง"];
    });
    // the BOM makes Excel read Thai correctly
    const url = URL.createObjectURL(new Blob(["\ufeff" + [head, ...lines].map(r => r.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = el("a"); a.href = url; a.download = `keptok-report-simulated-${iso(T.date)}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // ---------- 4. live totals from the LINE bot ----------
  async function loadLive() {
    const note = $("#liveNote"), nums = $("#liveNums");
    try {
      const res = await fetch(STATS_URL, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(String(res.status));
      const { today: t, updated_at } = await res.json();
      const item = (label, value) => { const d = el("div"); d.append(el("dt", null, label), el("dd", null, value)); return d; };
      const items = [
        item("จองแล้ว", num(t.sold) + " กล่อง"),
        item("รับของแล้ว", num(t.received) + " กล่อง"),
        item("บริจาค", num(t.donated) + " กล่อง"),
        item("ไรเดอร์ส่ง", num(t.delivery) + " กล่อง"),
        item("รายได้ไรเดอร์", baht(t.rider_income)),
      ];
      nums.replaceChildren(...items);
      const at = new Date(updated_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
      note.textContent = `ยอดจริงจากแชท ณ ${at} น. ช่วงนี้เป็นการทดลองใช้ ไม่มีการตัดเงิน`;
    } catch {
      // Never fill the gap with made-up numbers.
      if (!nums.children.length) note.textContent = "ดึงยอดจาก LINE OA ไม่ได้ตอนนี้ รีเฟรชหน้าเพื่อลองใหม่";
    }
  }
  loadLive();
  setInterval(() => { if (!document.hidden) loadLive(); }, 60000);
})();
