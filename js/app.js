/* เก็บตก KepTok landing page: mobile nav and icons. The shop back office lives in admin.html. */
(() => {
  const links = document.querySelector("#navLinks");
  document.querySelector("#navToggle").addEventListener("click", () => links.classList.toggle("open"));
  links.querySelectorAll("a").forEach(a => a.addEventListener("click", () => links.classList.remove("open")));
  if (window.lucide) window.lucide.createIcons();
})();
