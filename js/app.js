/* เก็บตก KepTok — prototype logic (no backend; state lives in localStorage) */
(() => {
  "use strict";

  const CO2_PER_BAG = 2.5; // kg CO2e per rescued bag (TGTG / Yindii estimate)
  const KG_PER_BAG = 1;    // assumption: ~1 kg of food per bag
  const COMMISSION = 0.15;
  const STORE_KEY = "keptok_v1";

  // Fictional demo shops
  const SEED = [
    { id: "s1", shop: "บ้านอบอุ่น เบเกอรี่", area: "อารีย์", cat: "bakery", emoji: "🥐", bg: "#fde6cf", title: "ถุงเซอร์ไพรส์ขนมปัง", desc: "ครัวซองต์ ขนมปังโฮลวีต และเดนิช 3–5 ชิ้น อบเช้าวันนี้", orig: 300, price: 99, qty: 4, from: "19:30", to: "20:30", rating: 4.8 },
    { id: "s2", shop: "Slow Morning Café", area: "สามย่าน", cat: "cafe", emoji: "🍰", bg: "#f6dde4", title: "เค้กชิ้น 2 ชิ้น", desc: "ชีสเค้กหน้าไหม้ + บราวนี่ หรือเมนูที่เหลือของวัน", orig: 260, price: 109, qty: 3, from: "18:00", to: "19:00", rating: 4.7 },
    { id: "s3", shop: "แป้งนุ่ม", area: "รังสิต", cat: "bakery", emoji: "🍞", bg: "#f3e7c9", title: "ขนมปังปอนด์ + ปังไส้", desc: "ขนมปังปอนด์ 1 แถว และปังไส้สังขยา/หมูหยอง 3 ชิ้น", orig: 180, price: 69, qty: 6, from: "20:00", to: "21:00", rating: 4.6 },
    { id: "s4", shop: "ขนมบ้านยาย", area: "บางรัก", cat: "dessert", emoji: "🍡", bg: "#e2efd9", title: "ขนมไทยรวม 1 กล่อง", desc: "ขนมชั้น ตะโก้ ขนมถ้วย คละ 8–10 ชิ้น", orig: 150, price: 59, qty: 5, from: "17:30", to: "18:30", rating: 4.9 },
    { id: "s5", shop: "Dough & Co.", area: "อารีย์", cat: "bakery", emoji: "🥯", bg: "#efe1d1", title: "ซาวร์โดว์ + เบเกิล", desc: "ซาวร์โดว์ครึ่งก้อน + เบเกิล 2 ชิ้น", orig: 320, price: 129, qty: 2, from: "19:00", to: "20:00", rating: 4.8 },
    { id: "s6", shop: "Corner Brew", area: "สามย่าน", cat: "cafe", emoji: "🥪", bg: "#e4eaf6", title: "แซนด์วิช + ครัวซองต์", desc: "แซนด์วิชเย็น 1 ชิ้น + ครัวซองต์เนยสด 1 ชิ้น", orig: 190, price: 79, qty: 7, from: "16:30", to: "17:30", rating: 4.5 },
    { id: "s7", shop: "หวานละมุน", area: "บางรัก", cat: "dessert", emoji: "🧁", bg: "#f8e3ef", title: "คัพเค้กคละรส 4 ชิ้น", desc: "วานิลลา ช็อกโกแลต เรดเวลเวท อัญชัน", orig: 220, price: 89, qty: 1, from: "19:00", to: "20:00", rating: 4.7 },
    { id: "s8", shop: "Kanom Pang House", area: "รังสิต", cat: "bakery", emoji: "🍩", bg: "#fbe7d4", title: "โดนัทคละ 6 ชิ้น", desc: "โดนัทเคลือบน้ำตาล ช็อกโกแลต และสตรอว์เบอร์รี", orig: 210, price: 75, qty: 8, from: "20:30", to: "21:30", rating: 4.4 },
  ];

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
    let list = state.listings.filter(l =>
      (!q || (l.shop + l.title + l.desc).toLowerCase().includes(q)) &&
      (!area || l.area === area) && (!cat || l.cat === cat));
    const sorters = {
      time: (a, b) => a.from.localeCompare(b.from),
      price: (a, b) => a.price - b.price,
      discount: (a, b) => pct(b) - pct(a),
    };
    list.sort((a, b) => (b.qty > 0) - (a.qty > 0) || sorters[sort](a, b));

    $("#listings").innerHTML = list.map(l => `
      <article class="item">
        <div class="item-top" style="background:${esc(l.bg)}">
          <span class="off">-${pct(l)}%</span>
          <span class="left ${l.qty <= 2 ? "low" : ""}">${l.qty > 0 ? "เหลือ " + l.qty : "หมดแล้ว"}</span>
          ${l.isNew ? '<span class="new">ลงใหม่</span>' : ""}
          ${esc(l.emoji)}
        </div>
        <div class="item-body">
          <div class="item-shop"><span>${esc(l.shop)}</span><span>⭐ ${l.rating ?? "ใหม่"}</span></div>
          <div class="item-title">${esc(l.title)}</div>
          <p class="item-desc">${esc(l.desc)}</p>
          <div class="item-meta">⏰ รับ ${esc(l.from)}–${esc(l.to)} · 📍 ${esc(l.area)}</div>
          <div class="item-foot">
            <span class="price">${baht(l.price)}<s>${baht(l.orig)}</s></span>
            <button class="btn btn-primary btn-sm" data-reserve="${esc(l.id)}" ${l.qty ? "" : "disabled"}>จอง</button>
          </div>
        </div>
      </article>`).join("");
    $("#emptyMsg").hidden = list.length > 0;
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
        <h3>${esc(l.emoji)} ${esc(l.title)}</h3>
        <p class="muted">${esc(l.shop)} · ${esc(l.area)}<br>⏰ มารับวันนี้ ${esc(l.from)}–${esc(l.to)}</p>
        <div class="qty"><button data-q="-1">−</button><b>${n}</b><button data-q="1">+</button><span class="muted small">(เหลือ ${l.qty})</span></div>
        <b>ชำระเงิน</b>
        <div class="pay-opts">
          <label><input type="radio" name="pay" value="promptpay" checked> 📱 PromptPay</label>
          <label><input type="radio" name="pay" value="card"> 💳 บัตร</label>
        </div>
        <div class="sum">
          <div><span>ราคาปกติ</span><s>${baht(l.orig * n)}</s></div>
          <div><span>ประหยัดไป</span><span>−${baht((l.orig - l.price) * n)}</span></div>
          <div class="tot"><span>ยอดชำระ</span><span>${baht(l.price * n)}</span></div>
        </div>
        <button class="btn btn-primary" style="width:100%" id="payBtn">ยืนยันและชำระเงิน</button>
        <p class="muted small" style="text-align:center">ต้นแบบนี้ไม่มีการตัดเงินจริง</p>`;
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
      <h3>สแกนจ่ายด้วย PromptPay</h3>
      <p class="muted">ยอดชำระ <b>${baht(l.price * n)}</b> ให้ KepTok (ร้าน ${esc(l.shop)})</p>
      <div class="qr">${cells}</div>
      <button class="btn btn-primary" style="width:100%" id="paidBtn">ฉันชำระเงินแล้ว (จำลอง)</button>`;
    $("#paidBtn").addEventListener("click", () => confirmOrder(l, n, "promptpay"));
  }

  function confirmOrder(l, n, method) {
    if (l.qty < n) { toast("ขออภัย จำนวนไม่พอแล้ว"); return closeModal(); }
    l.qty -= n;
    const order = { id: "o" + Date.now(), code: genCode(), listingId: l.id, shop: l.shop, title: l.title, emoji: l.emoji, area: l.area, from: l.from, to: l.to, n, total: l.price * n, saved: (l.orig - l.price) * n, method, picked: false, at: Date.now() };
    state.orders.unshift(order);
    save();
    body.innerHTML = `
      <div class="success">
        <div class="big">🎉</div>
        <h3>จองสำเร็จ!</h3>
        <p>โชว์รหัสนี้ที่ร้าน <b>${esc(l.shop)}</b><br>วันนี้ ${esc(l.from)}–${esc(l.to)}</p>
        <div class="order" style="display:block;border:0"><span class="code">${order.code}</span></div>
        <p class="muted">คุณประหยัดไป ${baht(order.saved)} และช่วยลด CO₂e ได้ ~${(CO2_PER_BAG * n).toFixed(1)} กก. 🌱</p>
        <button class="btn btn-primary" id="goOrders">ดูการจองของฉัน</button>
      </div>`;
    $("#goOrders").addEventListener("click", () => { closeModal(); openTab("orders"); });
    renderListings(); updateBadge();
  }

  // ---------- orders ----------
  const updateBadge = () => { $("#orderCount").textContent = state.orders.filter(o => !o.picked).length; };

  function renderOrders() {
    const el = $("#orders");
    if (!state.orders.length) {
      el.innerHTML = `<div class="card" style="text-align:center"><p>ยังไม่มีการจอง</p><button class="btn btn-primary" id="goBuy">ไปเลือกขนม</button></div>`;
      $("#goBuy").addEventListener("click", () => openTab("buyer"));
      return;
    }
    const saved = state.orders.reduce((s, o) => s + o.saved, 0);
    const bags = state.orders.reduce((s, o) => s + o.n, 0);
    el.innerHTML = `
      <div class="card" style="background:var(--green-l);border-color:transparent">
        🌱 ผลกระทบของคุณ: ช่วยอาหาร <b>${bags}</b> ถุง · ประหยัด <b>${baht(saved)}</b> · ลด CO₂e <b>${(bags * CO2_PER_BAG).toFixed(1)} กก.</b>
      </div>` +
      state.orders.map(o => `
        <div class="order ${o.picked ? "done" : ""}">
          <span class="code">${esc(o.code)}</span>
          <div>
            <b>${esc(o.emoji)} ${esc(o.title)} × ${o.n}</b><br>
            <span class="muted small">${esc(o.shop)} · ${esc(o.area)} · รับ ${esc(o.from)}–${esc(o.to)} · ชำระ ${baht(o.total)} (${o.method === "card" ? "บัตร" : "PromptPay"})</span><br>
            <span class="status ${o.picked ? "ok" : ""}">${o.picked ? "✔ รับของแล้ว" : "⏳ รอรับที่ร้าน"}</span>
          </div>
          ${o.picked ? "" : `<button class="btn btn-ghost btn-sm" data-pick="${esc(o.id)}">ร้านสแกนรับแล้ว</button>`}
        </div>`).join("");
    $$("[data-pick]", el).forEach(b => b.addEventListener("click", () => {
      const o = state.orders.find(x => x.id === b.dataset.pick);
      o.picked = true; save(); renderOrders(); updateBadge(); toast("ขอบคุณที่ช่วยลดขยะอาหาร 💚");
    }));
  }

  // ---------- shop backoffice ----------
  const form = $("#listForm");
  const shopCalc = () => {
    const f = new FormData(form);
    const orig = Number(f.get("orig")) || 0, disc = Number(f.get("disc")), qty = Number(f.get("qty")) || 0;
    const price = Math.round(orig * (1 - disc / 100));
    const net = price * qty * (1 - COMMISSION);
    $("#shopCalc").innerHTML = `ราคาขาย <b>${baht(price)}</b> ต่อชิ้น · ถ้าขายหมด ${qty} ชิ้น ร้านได้รับ <b>${baht(net)}</b> หลังหักค่าคอม 15% แทนที่จะต้องทิ้ง`;
  };
  form.addEventListener("input", shopCalc);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(form);
    if (f.get("from") >= f.get("to")) { toast("เวลาเริ่มรับต้องก่อนเวลาสิ้นสุด"); return; }
    const orig = Number(f.get("orig")), disc = Number(f.get("disc"));
    const cat = f.get("cat");
    const l = {
      id: "m" + Date.now(), shop: f.get("shop").trim(), area: "ร้านของฉัน", cat,
      emoji: { bakery: "🥐", cafe: "☕", dessert: "🍮" }[cat], bg: "#e3f2e8",
      title: f.get("title").trim(), desc: f.get("desc").trim() || "ของสดอบวันนี้",
      orig, price: Math.round(orig * (1 - disc / 100)), qty: Number(f.get("qty")),
      initQty: Number(f.get("qty")), from: f.get("from"), to: f.get("to"), rating: null, isNew: true,
    };
    state.listings.unshift(l); state.mine.push(l.id); save();
    form.elements.title.value = ""; form.elements.desc.value = "";
    renderShop(); toast("ลงขายแล้ว! ผู้ติดตามร้านจะได้รับแจ้งเตือน 🔔");
  });

  function renderShop() {
    $("#myShopName").textContent = form.elements.shop.value || "ร้านของฉัน";
    shopCalc();
    const mine = state.listings.filter(l => state.mine.includes(l.id));
    const box = $("#myListings");
    box.innerHTML = mine.length ? mine.map(l => `
      <div class="mini"><span>${esc(l.emoji)} <b>${esc(l.title)}</b> · ${baht(l.price)} · เหลือ ${l.qty}/${l.initQty}</span>
      <button data-del="${esc(l.id)}">ลบ</button></div>`).join("")
      : '<p class="muted">ยังไม่มีรายการ ลองลงขายทางซ้าย แล้วสลับไปแท็บผู้ซื้อเพื่อดูผล</p>';
    $$("[data-del]", box).forEach(b => b.addEventListener("click", () => {
      state.listings = state.listings.filter(l => l.id !== b.dataset.del);
      state.mine = state.mine.filter(id => id !== b.dataset.del); save(); renderShop();
    }));
    // KPIs: orders on my listings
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

  // ---------- count-up stats ----------
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target, target = parseFloat(el.dataset.count), dec = Number(el.dataset.dec || 0), suf = el.dataset.suffix || "";
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 1200), e = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * e).toFixed(dec) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step); io.unobserve(el);
    });
  }, { threshold: .5 });
  $$("[data-count]").forEach(el => io.observe(el));

  // ---------- init ----------
  renderListings(); updateBadge(); calc(); shopCalc();
})();
