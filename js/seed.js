/* Shared demo data for index.html and admin.html. Shops are fictional.
   Every listing is a shop's box of leftovers: the shop packs whatever is left, so buyers cannot
   wait for one favourite item to be discounted, and slow sellers still find a buyer.
   `orig` is the box's value at normal prices. */
// Fictional demo shops. `icon` is a Lucide icon name.
window.KEPTOK_SEED = [
  // ใน มธ. (Thammasat Rangsit campus)
  { id: "s1", shop: "ข้าวมันไก่ป้านวล", area: "ใน มธ.", cat: "food", icon: "utensils", img: "khao-man-kai", bg: "#fbe7d4", title: "อาหารเหลือท้ายวัน", desc: "", orig: 160, price: 59, qty: 6, from: "15:30", to: "16:30", rating: 4.7 },
  { id: "s2", shop: "ครัวตามสั่งพี่ต้น", area: "ใน มธ.", cat: "food", icon: "utensils", img: "kaphrao", bg: "#e2efd9", title: "อาหารเหลือท้ายวัน", desc: "", orig: 180, price: 65, qty: 4, from: "16:00", to: "17:00", rating: 4.6 },
  { id: "s3", shop: "ข้าวผัดลุงชัย", area: "ใน มธ.", cat: "food", icon: "utensils", img: "khao-phat", bg: "#fdf0c8", title: "อาหารเหลือท้ายวัน", desc: "", orig: 190, price: 79, qty: 5, from: "16:30", to: "17:30", rating: 4.5 },
  { id: "s4", shop: "บ้านอบอุ่น เบเกอรี่", area: "ใน มธ.", cat: "bakery", icon: "croissant", img: "croissant", bg: "#fde6cf", title: "ขนมเหลือท้ายวัน", desc: "", orig: 300, price: 99, qty: 3, from: "17:00", to: "18:00", rating: 4.8 },
  // รอบ มธ. (around campus)
  { id: "s5", shop: "ขนมบ้านยาย", area: "รอบ มธ.", cat: "dessert", icon: "candy", img: "thai-sweets-vendor", bg: "#e2efd9", title: "ขนมเหลือท้ายวัน", desc: "", orig: 150, price: 59, qty: 5, from: "18:00", to: "19:00", rating: 4.9 },
  { id: "s6", shop: "Dough & Co.", area: "รอบ มธ.", cat: "bakery", icon: "croissant", img: "sourdough", bg: "#efe1d1", title: "ขนมเหลือท้ายวัน", desc: "", orig: 320, price: 129, qty: 2, from: "19:00", to: "20:00", rating: 4.8 },
  { id: "s7", shop: "หวานละมุน", area: "รอบ มธ.", cat: "dessert", icon: "cake", img: "thai-sweets", bg: "#f8e3ef", title: "ขนมเหลือท้ายวัน", desc: "", orig: 220, price: 89, qty: 1, from: "19:30", to: "20:30", rating: 4.7 },
  { id: "s8", shop: "Kanom Pang House", area: "รอบ มธ.", cat: "bakery", icon: "donut", img: "donuts", bg: "#fbe7d4", title: "ขนมเหลือท้ายวัน", desc: "", orig: 210, price: 75, qty: 8, from: "20:30", to: "21:30", rating: 4.4 },
];
