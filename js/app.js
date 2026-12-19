/* เก็บตก KepTok: prototype logic (no backend; state lives in localStorage) */
(() => {
  "use strict";

  const CO2_PER_BAG = 2.5; // kg CO2e per rescued bag (TGTG / Yindii estimate)
  const KG_PER_BAG = 1;    // assumption: ~1 kg of food per bag
  const COMMISSION = 0.15;
  const STORE_KEY = "keptok_v4";

  // Fictional demo shops. `icon` is a Lucide icon name.
  const SEED = [
    { id: "s1", shop: "บ้านอบอุ่น เบเกอรี่", area: "อารีย์", cat: "bakery", icon: "croissant", img: "croissant", bg: "#fde6cf", title: "ถุงเซอร์ไพรส์ขนมปัง", desc: "ครัวซองต์ โฮลวีต เดนิช 3-5 ชิ้น อบเช้านี้", orig: 300, price: 99, qty: 4, from: "19:30", to: "20:30", rating: 4.8 },
    { id: "s2", shop: "Slow Morning Café", area: "สามย่าน", cat: "cafe", icon: "cake-slice", img: "pastries", bg: "#f6dde4", title: "เค้ก 2 ชิ้น", desc: "ชีสเค้กหน้าไหม้และบราวนี่ หรือเมนูที่เหลือของวัน", orig: 260, price: 109, qty: 3, from: "18:00", to: "19:00", rating: 4.7 },
    { id: "s3", shop: "แป้งนุ่ม", area: "รังสิต", cat: "bakery", icon: "wheat", img: "cakes", bg: "#f3e7c9", title: "ขนมปังปอนด์และปังไส้", desc: "ขนมปังปอนด์ 1 แถว ปังไส้สังขยาหรือหมูหยอง 3 ชิ้น", orig: 180, price: 69, qty: 6, from: "20:00", to: "21:00", rating: 4.6 },
    { id: "s4", shop: "ขนมบ้านยาย", area: "บางรัก", cat: "dessert", icon: "candy", img: "thai-sweets-vendor", bg: "#e2efd9", title: "ขนมไทยรวม 1 กล่อง", desc: "ขนมชั้น ตะโก้ ขนมถ้วย 8-10 ชิ้น", orig: 150, price: 59, qty: 5, from: "17:30", to: "18:30", rating: 4.9 },
    { id: "s5", shop: "Dough & Co.", area: "อารีย์", cat: "bakery", icon: "croissant", img: "sourdough", bg: "#efe1d1", title: "ซาวร์โดว์และเบเกิล", desc: "ซาวร์โดว์ครึ่งก้อนกับเบเกิล 2 ชิ้น", orig: 320, price: 129, qty: 2, from: "19:00", to: "20:00", rating: 4.8 },
    { id: "s6", shop: "Corner Brew", area: "สามย่าน", cat: "cafe", icon: "sandwich", img: "croissant-sandwich", bg: "#e4eaf6", title: "แซนด์วิชและครัวซองต์", desc: "แซนด์วิช 1 ชิ้น ครัวซองต์เนยสด 1 ชิ้น", orig: 190, price: 79, qty: 7, from: "16:30", to: "17:30", rating: 4.5 },
    { id: "s7", shop: "หวานละมุน", area: "บางรัก", cat: "dessert", icon: "cake", img: "thai-sweets", bg: "#f8e3ef", title: "ทองหยอดและฝอยทอง", desc: "ทองหยอด ฝอยทอง และขนมหวานรวม 1 กล่อง", orig: 220, price: 89, qty: 1, from: "19:00", to: "20:00", rating: 4.7 },
    { id: "s8", shop: "Kanom Pang House", area: "รังสิต", cat: "bakery", icon: "donut", img: "donuts", bg: "#fbe7d4", title: "โดนัท 6 ชิ้น", desc: "เคลือบน้ำตาล ช็อกโกแลต และสตรอว์เบอร์รี", orig: 210, price: 75, qty: 8, from: "20:30", to: "21:30", rating: 4.4 },
  ];
  const CAT_ICON = { bakery: "croissant", cafe: "coffee", dessert: "cake" };

  // ---------- state ----------
  const load = () => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || null; } catch { return null; }
  };
  let state = load() || { listings: SEED.map(x => ({ ...x })), orders: [], mine: [] };
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const baht = (n) => "฿" + Math.round(n).toLocaleString("th-TH");
  const pct = (l) => Math.round((1 - l.price / l.orig) * 100);
  const ic = (name) => `<i data-lucide="${esc(name)}"></i>`;
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };
  const toast = (msg) => {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2400);
  };
  const genCode = () => Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[O0I1]/g, "K");

  // ---------- nav ----------
  $("#navToggle").addEventListener("click", () => $("#navLinks").classList.toggle("open"));
  $$("#navLinks a").forEach(a => a.addEventListener("click", () => $("#navLinks").classList.remove("open")));

  // ---------- tabs ----------
  const openTab = (name) => {
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === name));
    $$(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
    if (name === "orders") renderOrders();
    if (name === "shop") renderShop();
    if (name === "buyer") renderListings();
  };
  $$(".tab").forEach(t => t.addEventListener("click", () => openTab(t.dataset.tab)));
  $$("[data-open-tab]").forEach(a => a.addEventListener("click", () => openTab(a.dataset.openTab)));

  // ---------- buyer ----------
  const areaSel = $("#area");
  const refreshAreas = () => {
    const cur = areaSel.value;
    const areas = [...new Set(state.listings.map(l => l.area))];
    areaSel.innerHTML = '<option value="">ทุกย่าน</option>' + areas.map(a => `<option ${a === cur ? "selected" : ""}>${esc(a)}</option>`).join("");
  };

  function renderListings() {
    refreshAreas();
    const q = $("#q").value.trim().toLowerCase();
    const area = areaSel.value, cat = $("#cat").value, sort = $("#sort").value;
    const list = state.listings.filter(l =>
      (!q || (l.shop + l.title + l.desc).toLowerCase().includes(q)) &&
      (!area || l.area === area) && (!cat || l.cat === cat));
    const sorters = {
      time: (a, b) => a.from.localeCompare(b.from),
      price: (a, b) => a.price - b.price,
      discount: (a, b) => pct(b) - pct(a),
    };
    list.sort((a, b) => (b.qty > 0) - (a.qty > 0) || sorters[sort](a, b));

    $("#listings").innerHTML = list.map(l => `
      <article class="tag ${l.qty ? "" : "soldout"}">
        <span class="hole"></span>
        ${l.isNew ? '<span class="t-new">ใหม่</span>' : ""}
        <span class="sticker">ลด<br><b>${pct(l)}%</b></span>
        ${l.img ? `<img class="t-photo" src="assets/img/${esc(l.img)}.jpg" alt="${esc(l.title)}" loading="lazy">` : `<span class="t-icon">${ic(l.icon)}</span>`}
        <p class="tag-shop">${esc(l.shop)}, ${esc(l.area)}</p>
        <p class="tag-title">${esc(l.title)}</p>
        <p class="t-desc">${esc(l.desc)}</p>
        <p class="t-meta"><span>มารับ ${esc(l.from)}-${esc(l.to)}</span><span class="t-left ${l.qty && l.qty <= 2 ? "low" : ""}">${l.qty > 0 ? "เหลือ " + l.qty : "หมดแล้ว"}</span></p>
        <div class="t-foot">
          <span class="price">${baht(l.price)}<s>${baht(l.orig)}</s></span>
          <button class="btn btn-ink btn-sm" data-reserve="${esc(l.id)}" ${l.qty ? "" : "disabled"} aria-label="จอง ${esc(l.title)}">จอง</button>
        </div>
      </article>`).join("");
    $("#emptyMsg").hidden = list.length > 0;
    icons();
  }
  ["#q", "#area", "#cat", "#sort"].forEach(s => $(s).addEventListener("input", renderListings));
  $("#listings").addEventListener("click", (e) => {
    const b = e.target.closest("[data-reserve]");
    if (b) openReserve(b.dataset.reserve);
  });

  // ---------- reserve modal ----------
  const modal = $("#modal"), body = $("#modalBody");
  const closeModal = () => { modal.hidden = true; };
  $("#modalClose").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  function openReserve(id) {
    const l = state.listings.find(x => x.id === id);
    if (!l || l.qty < 1) return;
    let n = 1;
    const draw = () => {
      body.innerHTML = `
        <h3 class="ih">${ic(l.icon)} ${esc(l.title)}</h3>
        <p class="muted">${esc(l.shop)}, ${esc(l.area)}<br>รับวันนี้ ${esc(l.from)}-${esc(l.to)}</p>
        <div class="qty"><button data-q="-1">−</button><b>${n}</b><button data-q="1">+</button><span class="muted small">เหลือ ${l.qty}</span></div>
        <b>ชำระเงิน</b>
        <div class="pay-opts">
          <label><input type="radio" name="pay" value="promptpay" checked> ${ic("qr-code")} PromptPay</label>
          <label><input type="radio" name="pay" value="card"> ${ic("credit-card")} บัตร</label>
        </div>
        <div class="sum">
          <div><span>ราคาปกติ</span><s>${baht(l.orig * n)}</s></div>
          <div><span>ส่วนลด</span><span>−${baht((l.orig - l.price) * n)}</span></div>
          <div class="tot"><span>ยอดชำระ</span><span>${baht(l.price * n)}</span></div>
        </div>
        <button class="btn btn-ink" style="width:100%" id="payBtn">ชำระเงิน</button>
        <p class="muted small" style="text-align:center">เดโม ไม่มีการตัดเงินจริง</p>`;
      icons();
      $$("[data-q]", body).forEach(b => b.addEventListener("click", () => {
        n = Math.min(l.qty, Math.max(1, n + Number(b.dataset.q))); draw();
      }));
      $("#payBtn").addEventListener("click", () => {
        const method = $("input[name=pay]:checked", body).value;
        method === "promptpay" ? showQR(l, n) : confirmOrder(l, n, method);
      });
    };
    draw();
    modal.hidden = false;
  }

  function showQR(l, n) {
    let cells = "";
    for (let i = 0; i < 144; i++) {
      const r = Math.floor(i / 12), c = i % 12;
      const finder = (r < 3 && c < 3) || (r < 3 && c > 8) || (r > 8 && c < 3);
      cells += `<i class="${finder || Math.random() > 0.5 ? "" : "w"}"></i>`;
    }
    body.innerHTML = `
      <h3>สแกนจ่าย PromptPay</h3>
      <p class="muted">${baht(l.price * n)} ให้ร้าน ${esc(l.shop)}</p>
      <div class="qr">${cells}</div>
      <button class="btn btn-ink" style="width:100%" id="paidBtn">จ่ายแล้ว (จำลอง)</button>`;
    $("#paidBtn").addEventListener("click", () => confirmOrder(l, n, "promptpay"));
  }

  function confirmOrder(l, n, method) {
    if (l.qty < n) { toast("ของไม่พอแล้ว"); return closeModal(); }
    l.qty -= n;
    const order = { id: "o" + Date.now(), code: genCode(), listingId: l.id, shop: l.shop, title: l.title, icon: l.icon, area: l.area, from: l.from, to: l.to, n, total: l.price * n, saved: (l.orig - l.price) * n, method, picked: false, at: Date.now() };
    state.orders.unshift(order);
    save();
    body.innerHTML = `
      <div class="success">
        <div class="big">${ic("circle-check")}</div>
        <h3>จองแล้ว</h3>
        <p>แสดงรหัสนี้ที่ร้าน <b>${esc(l.shop)}</b><br>วันนี้ ${esc(l.from)}-${esc(l.to)}</p>
        <span class="code">${order.code}</span>
        <p class="muted">ประหยัด ${baht(order.saved)} และลด CO₂e ราว ${(CO2_PER_BAG * n).toFixed(1)} กก.</p>
        <button class="btn btn-ink" id="goOrders">ดูการจอง</button>
      </div>`;
    icons();
    $("#goOrders").addEventListener("click", () => { closeModal(); openTab("orders"); });
    renderListings(); updateBadge();
  }

  // ---------- orders ----------
  const updateBadge = () => { $("#orderCount").textContent = state.orders.filter(o => !o.picked).length; };

  function renderOrders() {
    const el = $("#orders");
    if (!state.orders.length) {
      el.innerHTML = `<p>ยังไม่มีการจอง</p><button class="btn btn-ink" id="goBuy">เลือกขนม</button>`;
      $("#goBuy").addEventListener("click", () => openTab("buyer"));
      return;
    }
    const saved = state.orders.reduce((s, o) => s + o.saved, 0);
    const bags = state.orders.reduce((s, o) => s + o.n, 0);
    el.innerHTML = `
      <div class="impact">
        ${ic("leaf")} คุณช่วยอาหารไว้ <b>${bags}</b> ถุง ประหยัด <b>${baht(saved)}</b> ลด CO₂e <b>${(bags * CO2_PER_BAG).toFixed(1)} กก.</b>
      </div>` +
      state.orders.map(o => `
        <div class="order ${o.picked ? "done" : ""}">
          <span class="code">${esc(o.code)}</span>
          <div>
            <b class="ih">${ic(o.icon)} ${esc(o.title)} × ${o.n}</b><br>
            <span class="muted small">${esc(o.shop)}, ${esc(o.area)}<br>มารับ ${esc(o.from)}-${esc(o.to)}, จ่าย ${baht(o.total)} (${o.method === "card" ? "บัตร" : "PromptPay"})</span><br>
            <span class="status ${o.picked ? "ok" : ""}">${o.picked ? "รับแล้ว" : "รอรับที่ร้าน"}</span>
          </div>
          ${o.picked ? "" : `<button class="btn btn-line btn-sm" data-pick="${esc(o.id)}">ร้านสแกนแล้ว</button>`}
        </div>`).join("");
    icons();
    $$("[data-pick]", el).forEach(b => b.addEventListener("click", () => {
      const o = state.orders.find(x => x.id === b.dataset.pick);
      o.picked = true; save(); renderOrders(); updateBadge(); toast("รับของแล้ว");
    }));
  }

  // ---------- shop backoffice ----------
  const form = $("#listForm");
  const shopCalc = () => {
    const f = new FormData(form);
    const orig = Number(f.get("orig")) || 0, disc = Number(f.get("disc")), qty = Number(f.get("qty")) || 0;
    const price = Math.round(orig * (1 - disc / 100));
    const net = price * qty * (1 - COMMISSION);
    $("#shopCalc").innerHTML = `ขายชิ้นละ <b>${baht(price)}</b> ถ้าขายหมด ${qty} ชิ้น ร้านได้ <b>${baht(net)}</b> หลังหักค่าคอม 15%`;
  };
  form.addEventListener("input", shopCalc);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(form);
    if (f.get("from") >= f.get("to")) { toast("เวลาเริ่มต้องก่อนเวลาสิ้นสุด"); return; }
    const orig = Number(f.get("orig")), disc = Number(f.get("disc"));
    const cat = f.get("cat");
    const l = {
      id: "m" + Date.now(), shop: f.get("shop").trim(), area: "ร้านของฉัน", cat,
      icon: CAT_ICON[cat], bg: "#e3f2e8",
      title: f.get("title").trim(), desc: f.get("desc").trim() || "อบวันนี้",
      orig, price: Math.round(orig * (1 - disc / 100)), qty: Number(f.get("qty")),
      initQty: Number(f.get("qty")), from: f.get("from"), to: f.get("to"), rating: null, isNew: true,
    };
    state.listings.unshift(l); state.mine.push(l.id); save();
    form.elements.title.value = ""; form.elements.desc.value = "";
    renderShop(); toast("ลงขายแล้ว แจ้งเตือนผู้ติดตามร้านแล้ว");
  });

  function renderShop() {
    $("#myShopName").textContent = form.elements.shop.value || "ร้านของฉัน";
    shopCalc();
    const mine = state.listings.filter(l => state.mine.includes(l.id));
    const box = $("#myListings");
    box.innerHTML = mine.length ? mine.map(l => `
      <div class="mini"><span class="ih">${ic(l.icon)} <b>${esc(l.title)}</b> ${baht(l.price)}, เหลือ ${l.qty}/${l.initQty}</span>
      <button data-del="${esc(l.id)}">ลบ</button></div>`).join("")
      : '<p class="muted">ยังไม่มีรายการ</p>';
    icons();
    $$("[data-del]", box).forEach(b => b.addEventListener("click", () => {
      state.listings = state.listings.filter(l => l.id !== b.dataset.del);
      state.mine = state.mine.filter(id => id !== b.dataset.del); save(); renderShop();
    }));
    const my = state.orders.filter(o => state.mine.includes(o.listingId));
    const sold = my.reduce((s, o) => s + o.n, 0);
    $("#kSold").textContent = sold;
    $("#kRev").textContent = baht(my.reduce((s, o) => s + o.total, 0) * (1 - COMMISSION));
    $("#kKg").textContent = (sold * KG_PER_BAG).toFixed(1) + " กก.";
    $("#kCo2").textContent = (sold * CO2_PER_BAG).toFixed(1) + " กก.";
  }

  // sample stock insight bars
  const waste = [["จ", 14], ["อ", 9], ["พ", 10], ["พฤ", 8], ["ศ", 4], ["ส", 3], ["อา", 7]];
  const max = Math.max(...waste.map(w => w[1]));
  $("#wasteBars").innerHTML = waste.map(([d, v]) =>
    `<div class="bar ${v === max ? "max" : ""}"><span>${v}</span><i style="height:${(v / max) * 100}%"></i><span>${d}</span></div>`).join("");

  // ---------- business calculator ----------
  const sl = { shops: "#sShops", bags: "#sBags", price: "#sPrice", comm: "#sComm", plus: "#sPlus" };
  const fmtM = (n) => n >= 1e6 ? "฿" + (n / 1e6).toFixed(2) + "M" : baht(n);
  function calc() {
    const v = Object.fromEntries(Object.entries(sl).map(([k, s]) => [k, Number($(s).value)]));
    $("#vShops").textContent = v.shops.toLocaleString(); $("#vBags").textContent = v.bags;
    $("#vPrice").textContent = v.price; $("#vComm").textContent = v.comm; $("#vPlus").textContent = v.plus;
    const bagsMonth = v.shops * v.bags * 30;
    const gmv = bagsMonth * v.price;
    const commission = gmv * v.comm / 100;
    const plus = v.shops * v.plus / 100 * 299;
    $("#oGmv").textContent = fmtM(gmv);
    $("#oRev").textContent = fmtM(commission + plus);
    $("#oShop").textContent = fmtM(gmv - commission);
    $("#oCo2").textContent = Math.round(bagsMonth * 12 * CO2_PER_BAG / 1000).toLocaleString() + " ตัน";
  }
  Object.values(sl).forEach(s => $(s).addEventListener("input", calc));

  // ---------- init ----------
  renderListings(); updateBadge(); calc(); shopCalc(); icons();
})();
