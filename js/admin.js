/* KepTok shop back office. Shares the marketplace state (keptok_v4) with index.html,
   and keeps the shop's own stock in keptok_admin_v1. No backend. */
(() => {
  "use strict";

  const STORE_KEY = "keptok_v4";
  const ADMIN_KEY = "keptok_admin_v1";
  const SHOP = "บ้านอบอุ่น เบเกอรี่", AREA = "อารีย์";
  const COMMISSION = 0.15;
  const KG_PER_PIECE = 0.12; // assumption: average weight of one bakery item

  const PRODUCTS = [
    { id: "p1", name: "ครัวซองต์เนยสด", cat: "bakery", img: "croissant", icon: "croissant", price: 55, baked: 40, soldStore: 26, avgBaked: 40, avgLeft: 11 },
    { id: "p2", name: "ซาวร์โดว์", cat: "bakery", img: "sourdough", icon: "wheat", price: 120, baked: 12, soldStore: 8, avgBaked: 12, avgLeft: 2 },
    { id: "p3", name: "เดนิชผลไม้", cat: "bakery", img: "pastries", icon: "cake-slice", price: 65, baked: 24, soldStore: 15, avgBaked: 24, avgLeft: 7 },
    { id: "p4", name: "เค้กชิ้น", cat: "cafe", img: "cakes", icon: "cake", price: 90, baked: 16, soldStore: 12, avgBaked: 16, avgLeft: 2 },
    { id: "p5", name: "โดนัทเคลือบน้ำตาล", cat: "bakery", img: "donuts", icon: "donut", price: 30, baked: 36, soldStore: 24, avgBaked: 36, avgLeft: 9 },
    { id: "p6", name: "ครัวซองต์แซนด์วิช", cat: "cafe", img: "croissant-sandwich", icon: "sandwich", price: 75, baked: 15, soldStore: 11, avgBaked: 15, avgLeft: 3 },
  ];
  // Walk-in pickups so the queue is not empty on first visit. Kept out of the shared state.
  const SAMPLE_ORDERS = [
    { id: "x1", code: "BK7Q", title: "ถุงเซอร์ไพรส์ขนมปัง", n: 1, total: 99, from: "19:30", to: "20:30", picked: false, who: "คุณมายด์", method: "promptpay" },
    { id: "x2", code: "HT4M", title: "ถุงเซอร์ไพรส์ขนมปัง", n: 2, total: 198, from: "19:30", to: "20:30", picked: false, who: "คุณต้น", method: "card" },
    { id: "x3", code: "RW9P", title: "ถุงเซอร์ไพรส์ขนมปัง", n: 1, total: 99, from: "19:30", to: "20:30", picked: true, who: "คุณแพร", method: "promptpay" },
  ];
  // Previous 6 days, in pieces. Today is computed live.
  const HISTORY = [
    { baked: 150, store: 101, rescued: 26, donated: 8, wasted: 15 },
    { baked: 145, store: 104, rescued: 22, donated: 6, wasted: 13 },
    { baked: 160, store: 109, rescued: 30, donated: 9, wasted: 12 },
    { baked: 148, store: 112, rescued: 24, donated: 4, wasted: 8 },
    { baked: 143, store: 100, rescued: 29, donated: 6, wasted: 8 },
    { baked: 152, store: 110, rescued: 31, donated: 5, wasted: 6 },
  ];
  const TH_DAY = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

  // ---------- state ----------
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let shared = read(STORE_KEY) || { listings: window.KEPTOK_SEED.map(x => ({ ...x })), orders: [], mine: [] };
  let admin = read(ADMIN_KEY) || freshAdmin();
  function freshAdmin() {
    return { products: PRODUCTS.map(p => ({ ...p, listed: 0, donated: 0, wasted: 0 })), samples: SAMPLE_ORDERS.map(o => ({ ...o })), closed: false };
  }
  const save = () => {
    localStorage.setItem(STORE_KEY, JSON.stringify(shared));
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
  };

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const baht = (n) => "฿" + Math.round(n).toLocaleString("th-TH");
  const ic = (n) => `<i data-lucide="${esc(n)}"></i>`;
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };
  const toast = (msg) => {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2400);
  };
  const left = (p) => p.baked - p.soldStore - p.listed - p.donated - p.wasted;
  const myListings = () => shared.listings.filter(l => l.shop === SHOP);
  const myIds = () => new Set(myListings().map(l => l.id));
  const webOrders = () => shared.orders.filter(o => myIds().has(o.listingId)).map(o => ({ ...o, who: "ลูกค้าเว็บ", web: true }));
  const allOrders = () => [...webOrders(), ...admin.samples];
  const reservedOf = (l) => shared.orders.filter(o => o.listingId === l.id).reduce((s, o) => s + o.n, 0);
  const soldUnits = () => myListings().filter(l => l.productId).reduce((s, l) => s + reservedOf(l) * (l.pack || 1), 0);

  $("#today").textContent = new Date().toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // ---------- navigation ----------
  const TITLES = { overview: "ภาพรวมวันนี้", stock: "สต็อกวันนี้", listings: "รายการบน KepTok", orders: "ออเดอร์และรับของ", report: "รายงานของเหลือ" };
  let view = "overview";
  const go = (v) => {
    view = v;
    $$(".side-nav button").forEach(b => b.classList.toggle("on", b.dataset.view === v));
    $$(".view").forEach(s => s.classList.toggle("on", s.id === "view-" + v));
    $("#viewTitle").textContent = TITLES[v];
    render();
  };
  $$(".side-nav button").forEach(b => b.addEventListener("click", () => go(b.dataset.view)));

  // ---------- render ----------
  function render() {
    $("#navPending").textContent = allOrders().filter(o => !o.picked).length;
    ({ overview: renderOverview, stock: renderStock, listings: renderListings, orders: renderOrders, report: renderReport })[view]();
    icons();
  }

  function stat(label, value, note, cls = "") {
    return `<div class="stat ${cls}"><dt>${label}</dt><dd>${value}</dd>${note ? `<p>${note}</p>` : ""}</div>`;
  }

  function renderOverview() {
    const P = admin.products;
    const baked = P.reduce((s, p) => s + p.baked, 0);
    const store = P.reduce((s, p) => s + p.soldStore, 0);
    const rem = P.reduce((s, p) => s + left(p), 0);
    const listedUnsold = myListings().filter(l => l.productId).reduce((s, l) => s + l.qty * (l.pack || 1), 0);
    const rescued = soldUnits();
    const handed = P.reduce((s, p) => s + p.donated, 0);
    const wasted = P.reduce((s, p) => s + p.wasted, 0);
    const orders = allOrders();
    const net = orders.reduce((s, o) => s + o.total, 0) * (1 - COMMISSION);

    $("#stats").innerHTML =
      stat("อบวันนี้", baked + " ชิ้น", `${P.length} รายการ`) +
      stat("ขายหน้าร้าน", store + " ชิ้น", `${Math.round(store / baked * 100) || 0}% ของที่อบ`) +
      stat("รายได้จาก KepTok", baht(net), `${orders.length} ออเดอร์ หลังหักค่าคอม 15%`) +
      stat("ยังไม่ได้จัดการ", rem + " ชิ้น", rem ? "ลงขายหรือส่งต่อก่อนปิดร้าน" : "จัดการครบแล้ว", rem ? "warn" : "ok") +
      stat("อาหารที่ไม่ถูกทิ้ง", ((rescued + handed) * KG_PER_PIECE).toFixed(1) + " กก.", `${rescued + handed} ชิ้น`);

    const parts = [
      ["ขายหน้าร้าน", store, "var(--ink)"],
      ["ขายผ่าน KepTok", rescued, "var(--leaf)"],
      ["ลงขายแล้ว รอคนจอง", listedUnsold, "#7fb89a"],
      ["ส่งมูลนิธิ", handed, "#9aa3c7"],
      ["ทิ้ง", wasted, "var(--red)"],
      ["ยังไม่ได้จัดการ", rem, "var(--yellow)"],
    ];
    const tot = parts.reduce((s, p) => s + p[1], 0) || 1;
    $("#flowbar").innerHTML = parts.filter(p => p[1] > 0).map(([n, v, c]) => `<span style="flex:${v};background:${c}" title="${n} ${v} ชิ้น"></span>`).join("");
    $("#flowLegend").innerHTML = parts.map(([n, v, c]) => `<li><i style="background:${c}"></i>${n}<b>${v}</b><span>${Math.round(v / tot * 100)}%</span></li>`).join("");

    const todo = [];
    P.filter(p => left(p) > 0).sort((a, b) => left(b) - left(a)).forEach(p =>
      todo.push(`<li><span class="dot warn"></span><div><b>${esc(p.name)} เหลือ ${left(p)} ชิ้น</b><small>ยังไม่ได้ลงขาย</small></div><button class="btn btn-ink btn-sm" data-list="${p.id}">ลงขาย</button></li>`));
    const pend = orders.filter(o => !o.picked).length;
    if (pend) todo.push(`<li><span class="dot"></span><div><b>รอลูกค้ามารับ ${pend} ออเดอร์</b><small>ตรวจรหัสก่อนส่งของ</small></div><button class="btn btn-line btn-sm" data-go="orders">ดูคิว</button></li>`);
    myListings().filter(l => l.qty > 0 && l.qty <= 1 && !l.paused).forEach(l =>
      todo.push(`<li><span class="dot"></span><div><b>${esc(l.title)} เหลือชุดสุดท้าย</b><small>เพิ่มจำนวนได้ถ้ายังมีของ</small></div><button class="btn btn-line btn-sm" data-go="listings">ดูรายการ</button></li>`));
    if (!admin.closed) todo.push(`<li><span class="dot"></span><div><b>ปิดยอดหลังร้านปิด</b><small>บันทึกของที่ส่งต่อหรือทิ้ง เพื่อใช้ทำรายงาน</small></div><button class="btn btn-line btn-sm" data-close>ปิดยอด</button></li>`);
    $("#todo").innerHTML = todo.join("") || `<li class="empty-li">ไม่มีอะไรค้าง</li>`;
  }

  function renderStock() {
    $("#stockTbl tbody").innerHTML = admin.products.map(p => {
      const r = left(p);
      const pct = (v) => p.baked ? (v / p.baked * 100) : 0;
      return `<tr>
        <td><div class="prod"><img src="assets/img/${esc(p.img || "croissant")}.jpg" alt=""><div><b>${esc(p.name)}</b><small>${baht(p.price)} ต่อชิ้น</small>
          <span class="mini-bar"><i style="width:${pct(p.soldStore)}%;background:var(--ink)"></i><i style="width:${pct(p.listed)}%;background:var(--leaf)"></i><i style="width:${pct(p.donated + p.wasted)}%;background:var(--red)"></i></span></div></div></td>
        <td><input class="num" type="number" min="0" max="999" value="${p.baked}" data-baked="${p.id}" aria-label="จำนวนที่อบ ${esc(p.name)}"></td>
        <td><div class="step"><button data-store="${p.id}" data-d="-1" aria-label="ลด">−</button><b>${p.soldStore}</b><button data-store="${p.id}" data-d="1" aria-label="เพิ่ม" ${r < 1 ? "disabled" : ""}>+</button></div></td>
        <td>${p.listed}</td>
        <td>${p.donated + p.wasted}</td>
        <td><span class="pill ${r > 0 ? "warn" : r < 0 ? "bad" : "ok"}">${r}</span></td>
        <td><button class="btn btn-ink btn-sm" data-list="${p.id}" ${r < 1 ? "disabled" : ""}>ลงขาย</button></td>
      </tr>`;
    }).join("");
  }

  function renderListings() {
    const L = myListings();
    $("#listTbl tbody").innerHTML = L.length ? L.map(l => `<tr class="${l.paused ? "paused" : ""}">
        <td><b>${esc(l.title)}</b>${l.pack > 1 ? `<small>ชุดละ ${l.pack} ชิ้น</small>` : ""}</td>
        <td>${baht(l.price)} <s class="muted small">${baht(l.orig)}</s></td>
        <td><div class="step"><button data-lq="${esc(l.id)}" data-d="-1" aria-label="ลด" ${l.qty < 1 ? "disabled" : ""}>−</button><b>${l.qty}</b><button data-lq="${esc(l.id)}" data-d="1" aria-label="เพิ่ม">+</button></div></td>
        <td>${reservedOf(l)}</td>
        <td>${esc(l.from)}-${esc(l.to)}</td>
        <td><label class="switch"><input type="checkbox" data-pause="${esc(l.id)}" ${l.paused ? "" : "checked"}><span></span>${l.paused ? "พัก" : l.qty ? "เปิดขาย" : "ขายหมด"}</label></td>
        <td><button class="linkish danger" data-del="${esc(l.id)}">ลบ</button></td>
      </tr>`).join("") : `<tr><td colspan="7" class="muted">ยังไม่มีรายการ กด "ลงขายของเหลือ" เพื่อเริ่ม</td></tr>`;
  }

  function renderOrders() {
    const O = allOrders().sort((a, b) => a.picked - b.picked);
    $("#orderList").innerHTML = O.length ? O.map(o => `
      <div class="q ${o.picked ? "done" : ""}">
        <span class="code">${esc(o.code)}</span>
        <div><b>${esc(o.title)} × ${o.n}</b><small>${esc(o.who)}, รับ ${esc(o.from)}-${esc(o.to)}, ${baht(o.total)} ${o.method === "card" ? "บัตร" : "PromptPay"}</small></div>
        ${o.picked ? `<span class="pill ok">${ic("check")} รับแล้ว</span>` : `<button class="btn btn-line btn-sm" data-pick="${esc(o.id)}">ยืนยันรับของ</button>`}
      </div>`).join("") : `<p class="muted">ยังไม่มีออเดอร์</p>`;
  }

  function todayRow() {
    const P = admin.products;
    return {
      baked: P.reduce((s, p) => s + p.baked, 0), store: P.reduce((s, p) => s + p.soldStore, 0),
      rescued: soldUnits(), donated: P.reduce((s, p) => s + p.donated, 0), wasted: P.reduce((s, p) => s + p.wasted, 0),
    };
  }

  function renderReport() {
    const d = new Date();
    const rows = [...HISTORY, todayRow()].map((r, i) => ({ ...r, label: i === 6 ? "วันนี้" : TH_DAY[(d.getDay() - 6 + i + 7) % 7] }));
    const past = HISTORY;
    const avg = (k) => past.reduce((s, r) => s + r[k], 0) / past.length;
    const rescueRate = past.reduce((s, r) => s + r.rescued + r.donated, 0) / past.reduce((s, r) => s + r.baked - r.store, 0);
    $("#repStats").innerHTML =
      stat("ขายได้ก่อนปิดร้าน", Math.round((avg("store") + avg("rescued")) / avg("baked") * 100) + "%", "หน้าร้านรวม KepTok เฉลี่ย 6 วัน") +
      stat("ของเหลือที่ไม่ถูกทิ้ง", Math.round(rescueRate * 100) + "%", "ขายผ่าน KepTok หรือส่งต่อ") +
      stat("ทิ้งเฉลี่ยต่อวัน", avg("wasted").toFixed(1) + " ชิ้น", `ลดจาก ${past[0].wasted} เหลือ ${past[5].wasted} ชิ้น`, "ok");

    const keys = [["store", "ขายหน้าร้าน", "var(--ink)"], ["rescued", "ขายผ่าน KepTok", "var(--leaf)"], ["donated", "ส่งมูลนิธิ", "#9aa3c7"], ["wasted", "ทิ้ง", "var(--red)"]];
    const max = Math.max(...rows.map(r => r.baked));
    $("#chart").innerHTML = rows.map(r => `
      <div class="col ${r.label === "วันนี้" ? "now" : ""}">
        <div class="stack" style="height:${r.baked / max * 100}%" title="อบ ${r.baked} ชิ้น">
          ${keys.map(([k, , c]) => r[k] ? `<i style="flex:${r[k]};background:${c}"></i>` : "").join("")}
          ${(r.baked - r.store - r.rescued - r.donated - r.wasted) > 0 ? `<i style="flex:${r.baked - r.store - r.rescued - r.donated - r.wasted};background:var(--yellow)"></i>` : ""}
        </div>
        <span>${r.label}</span>
      </div>`).join("");
    $("#chartLegend").innerHTML = keys.map(([, n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join("") + `<li><i style="background:var(--yellow)"></i>ยังไม่ได้จัดการ</li>`;

    $("#suggestTbl tbody").innerHTML = admin.products.map(p => {
      const rate = p.avgLeft / p.avgBaked;
      const cut = Math.round(p.avgLeft * 0.6);
      const tip = rate > 0.2 ? `<span class="pill warn">อบน้อยลง ${cut} ชิ้น</span> เหลือ ${Math.round(rate * 100)}% ทุกวัน` : `<span class="pill ok">ปริมาณพอดี</span>`;
      return `<tr><td><b>${esc(p.name)}</b></td><td>${p.avgBaked}</td><td>${p.avgLeft}</td><td>${tip}</td></tr>`;
    }).join("");
  }

  // ---------- modal ----------
  const modal = $("#modal"), body = $("#modalBody");
  const closeModal = () => { modal.hidden = true; };
  const openModal = (html) => { body.innerHTML = html; modal.hidden = false; icons(); };
  $("#modalClose").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  // list leftovers from one product on KepTok
  function openList(pid) {
    const avail = admin.products.filter(p => left(p) > 0);
    if (!avail.length) { toast("ไม่มีของเหลือให้ลงขาย"); return; }
    const p0 = admin.products.find(p => p.id === pid && left(p) > 0) || avail[0];
    openModal(`
      <h3>ลงขายของเหลือ</h3>
      <form class="form plain" id="lf">
        <label>สินค้า<select name="pid">${avail.map(p => `<option value="${p.id}" ${p.id === p0.id ? "selected" : ""}>${esc(p.name)} (เหลือ ${left(p)})</option>`).join("")}</select></label>
        <div class="row">
          <label>ชิ้นต่อชุด<input name="pack" type="number" min="1" max="10" value="1"></label>
          <label>จำนวนชุด<input name="qty" type="number" min="1" value="1"></label>
          <label>ส่วนลด<select name="disc"><option value="50">50%</option><option value="60" selected>60%</option><option value="70">70%</option></select></label>
        </div>
        <div class="row">
          <label>รับตั้งแต่<input name="from" type="time" value="19:30"></label>
          <label>ถึง<input name="to" type="time" value="20:30"></label>
          <span></span>
        </div>
        <p class="calc" id="lfCalc"></p>
        <button class="btn btn-ink" type="submit">ลงขายบน KepTok</button>
      </form>`);
    const f = $("#lf");
    const calc = () => {
      const p = admin.products.find(x => x.id === f.pid.value);
      const pack = Math.max(1, +f.pack.value || 1);
      const maxQ = Math.floor(left(p) / pack);
      f.qty.max = maxQ; if (+f.qty.value > maxQ) f.qty.value = maxQ;
      const price = Math.round(p.price * pack * (1 - f.disc.value / 100));
      $("#lfCalc").innerHTML = maxQ < 1 ? "ของเหลือไม่พอสำหรับชุดขนาดนี้"
        : `ชุดละ <b>${baht(price)}</b> จาก ${baht(p.price * pack)}. ขายหมด ${f.qty.value} ชุด ร้านได้ <b>${baht(price * f.qty.value * (1 - COMMISSION))}</b>`;
    };
    if (left(p0) > 1) { f.qty.value = left(p0); }
    calc(); f.addEventListener("input", calc);
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const p = admin.products.find(x => x.id === f.pid.value);
      const pack = Math.max(1, +f.pack.value || 1), qty = +f.qty.value;
      if (qty < 1 || qty * pack > left(p)) { toast("ของเหลือไม่พอ"); return; }
      if (f.from.value >= f.to.value) { toast("เวลาเริ่มต้องก่อนเวลาสิ้นสุด"); return; }
      const orig = p.price * pack;
      shared.listings.unshift({
        id: "a" + Date.now(), shop: SHOP, area: AREA, cat: p.cat, icon: p.icon, img: p.img,
        title: pack > 1 ? `${p.name} ${pack} ชิ้น` : p.name, desc: "อบวันนี้ จากหลังบ้านร้าน",
        orig, price: Math.round(orig * (1 - f.disc.value / 100)), qty, initQty: qty, pack, productId: p.id,
        from: f.from.value, to: f.to.value, isNew: true,
      });
      p.listed += qty * pack;
      save(); closeModal(); render(); toast(`ลงขาย ${p.name} ${qty} ชุดแล้ว`);
    });
  }

  function openAddProduct() {
    openModal(`
      <h3>เพิ่มสินค้า</h3>
      <form class="form plain" id="pf">
        <label>ชื่อสินค้า<input name="name" required maxlength="40" placeholder="เช่น ขนมปังเนยโสด"></label>
        <div class="row">
          <label>ราคาต่อชิ้น<input name="price" type="number" min="5" value="45" required></label>
          <label>อบวันนี้<input name="baked" type="number" min="0" value="20" required></label>
          <label>ประเภท<select name="cat"><option value="bakery">เบเกอรี่</option><option value="cafe">คาเฟ่</option><option value="dessert">ของหวาน</option></select></label>
        </div>
        <button class="btn btn-ink" type="submit">เพิ่มสินค้า</button>
      </form>`);
    $("#pf").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const baked = +f.baked.value;
      admin.products.push({ id: "p" + Date.now(), name: f.elements.name.value.trim(), cat: f.cat.value, img: "", icon: "croissant",
        price: +f.price.value, baked, soldStore: 0, avgBaked: baked || 1, avgLeft: 0, listed: 0, donated: 0, wasted: 0 });
      save(); closeModal(); render(); toast("เพิ่มสินค้าแล้ว");
    });
  }

  function openCloseDay() {
    const unsold = myListings().filter(l => l.productId && l.qty > 0);
    const rows = admin.products.map(p => ({ p, n: left(p) + unsold.filter(l => l.productId === p.id).reduce((s, l) => s + l.qty * (l.pack || 1), 0) })).filter(r => r.n > 0);
    openModal(`
      <h3>ปิดยอดวันนี้</h3>
      <p class="muted">เลือกว่าของที่เหลือแต่ละอย่างไปไหน ข้อมูลนี้ใช้ทำรายงานและคำแนะนำการอบ</p>
      ${unsold.length ? `<p class="note">${ic("info")} รายการบน KepTok ที่ยังไม่มีคนจอง ${unsold.reduce((s, l) => s + l.qty * (l.pack || 1), 0)} ชิ้น จะถูกปิดและนับรวมด้านล่าง</p>` : ""}
      <form id="cf" class="close-list">
        ${rows.length ? rows.map(({ p, n }) => `<div class="cl"><b>${esc(p.name)}</b><span>${n} ชิ้น</span>
            <select name="${p.id}" data-n="${n}" aria-label="${esc(p.name)} ไปไหน"><option value="donated">ส่งมูลนิธิ</option><option value="wasted">ทิ้ง</option></select></div>`).join("")
          : `<p>ไม่มีของเหลือ ขายหมดทุกอย่าง</p>`}
        <button class="btn btn-ink" type="submit">ยืนยันปิดยอด</button>
      </form>`);
    $("#cf").addEventListener("submit", (e) => {
      e.preventDefault();
      unsold.forEach(l => {
        const p = admin.products.find(x => x.id === l.productId);
        if (p) p.listed -= l.qty * (l.pack || 1);
        l.qty = 0; l.paused = true;
      });
      $$("select", e.target).forEach(s => {
        const p = admin.products.find(x => x.id === s.name);
        p[s.value] += +s.dataset.n;
      });
      admin.closed = true;
      save(); closeModal(); render(); toast("ปิดยอดแล้ว");
    });
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-go]");
    if (!t) return;
    if (t.dataset.list) return openList(t.dataset.list);
    if (t.dataset.go) return go(t.dataset.go);
    if (t.hasAttribute("data-close")) return openCloseDay();
    if (t.dataset.store) {
      const p = admin.products.find(x => x.id === t.dataset.store);
      const d = +t.dataset.d;
      if (d > 0 && left(p) < 1) return;
      p.soldStore = Math.max(0, p.soldStore + d); save(); render(); return;
    }
    if (t.dataset.lq) {
      const l = shared.listings.find(x => x.id === t.dataset.lq);
      const p = l.productId && admin.products.find(x => x.id === l.productId);
      const d = +t.dataset.d, pack = l.pack || 1;
      if (d > 0 && p && left(p) < pack) { toast("สต็อกหน้าร้านไม่พอ"); return; }
      if (d < 0 && l.qty < 1) return;
      l.qty += d; l.initQty = (l.initQty || l.qty) + d;
      if (p) p.listed += d * pack;
      save(); render(); return;
    }
    if (t.dataset.del) {
      const l = shared.listings.find(x => x.id === t.dataset.del);
      const p = l.productId && admin.products.find(x => x.id === l.productId);
      if (p) p.listed -= l.qty * (l.pack || 1);
      shared.listings = shared.listings.filter(x => x !== l);
      save(); render(); toast("ลบรายการแล้ว ของที่ยังไม่ขายกลับเข้าสต็อก"); return;
    }
    if (t.dataset.pick) return pick(t.dataset.pick);
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.baked) {
      const p = admin.products.find(x => x.id === t.dataset.baked);
      const min = p.soldStore + p.listed + p.donated + p.wasted;
      p.baked = Math.max(min, +t.value || 0);
      if (p.baked !== +t.value) toast(`ต้องไม่น้อยกว่า ${min} ชิ้นที่ใช้ไปแล้ว`);
      save(); render();
    }
    if (t.dataset.pause) {
      const l = shared.listings.find(x => x.id === t.dataset.pause);
      l.paused = !t.checked; save(); render();
      toast(l.paused ? "พักการขายแล้ว ลูกค้าจะไม่เห็นรายการนี้" : "เปิดขายแล้ว");
    }
  });

  function pick(id) {
    const o = shared.orders.find(x => x.id === id) || admin.samples.find(x => x.id === id);
    if (!o || o.picked) return false;
    o.picked = true; save(); render(); return true;
  }
  $("#verifyForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = $("#codeIn").value.trim().toUpperCase();
    const o = allOrders().find(x => x.code === code);
    const msg = $("#verifyMsg");
    if (!o) { msg.textContent = `ไม่พบรหัส ${code} ตรวจตัวอักษรอีกครั้ง`; msg.className = "small bad"; return; }
    if (o.picked) { msg.textContent = `รหัส ${code} รับของไปแล้ว`; msg.className = "small bad"; return; }
    pick(o.id);
    msg.textContent = `ถูกต้อง ส่ง ${o.title} × ${o.n} ให้ลูกค้าได้เลย`; msg.className = "small good";
    $("#codeIn").value = "";
  });

  $("#quickListBtn").addEventListener("click", () => openList());
  $("#closeDayBtn").addEventListener("click", openCloseDay);
  $("#addProdBtn").addEventListener("click", openAddProduct);
  $("#resetBtn").addEventListener("click", () => {
    admin = freshAdmin();
    shared.listings = shared.listings.filter(l => !l.productId);
    save(); render(); toast("รีเซ็ตสต็อกเดโมแล้ว");
  });

  // live updates when a customer books on index.html in another tab
  window.addEventListener("storage", (e) => {
    if (e.key === STORE_KEY) { shared = read(STORE_KEY) || shared; render(); }
  });

  if (!read(STORE_KEY)) save();
  render();
})();
