(() => {
  const drawer = document.getElementById("mobile-drawer");
  if (!drawer) return;
  const $ = (s) => document.querySelector(s);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Buka/tutup: tombol buka & tutup ditangani skrip halaman; di sini tambahan (klik latar, Esc, fokus). */
  const close = () => { drawer.classList.remove("open"); document.body.style.overflow = ""; };
  drawer.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drawer.classList.contains("open")) { close(); const b = $("#open-menu-btn"); if (b) b.focus(); } });
  new MutationObserver(() => {
    const open = drawer.classList.contains("open");
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    if (open) { const c = $("#close-menu-btn"); if (c) setTimeout(() => c.focus({ preventScroll: true }), 120); tickPrayer(); }
  }).observe(drawer, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", () => { if (window.innerWidth > 1024) close(); });

  /* Status live: diperbarui oleh skrip halaman lewat event "ihya:live" */
  window.addEventListener("ihya:live", (e) => {
    const on = !!(e.detail && e.detail.live), card = $("#menu-live"), dot = document.querySelector(".hb-dot");
    if (card) card.classList.toggle("on", on);
    if (dot) dot.classList.toggle("on", on);
    const t = $("#md-live-title"), s = $("#md-live-sub");
    if (t) t.textContent = on ? "Sedang LIVE sekarang" : "Belum ada siaran langsung";
    if (s) s.textContent = on ? "Ketuk untuk menonton" : "Lihat jadwal dan arsip siaran";
  });

  /* Mini jadwal sholat: memakai data yang disimpan beranda (localStorage). Tersembunyi jika belum ada. */
  const NAMES = [["Fajr", "Subuh"], ["Sunrise", "Terbit"], ["Dhuhr", "Dzuhur"], ["Asr", "Ashar"], ["Maghrib", "Maghrib"], ["Isha", "Isya"]];
  const toSec = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 3600 + m * 60; };
  const fmt = (n) => [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((x) => String(x).padStart(2, "0")).join(":");
  let cur = null, ticking = null;
  try { cur = JSON.parse(localStorage.getItem("ihya-pt-cur")); } catch (e) {}
  function tickPrayer() {
    const box = $("#menu-prayer");
    if (!box || !cur || !cur.t || !cur.tz) return;
    clearInterval(ticking);
    const run = () => {
      let now;
      try {
        const p = new Intl.DateTimeFormat("en-GB", { timeZone: cur.tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
        const g = (t) => Number(p.find((x) => x.type === t).value);
        now = g("hour") * 3600 + g("minute") * 60 + g("second");
        const today = new Intl.DateTimeFormat("en-GB", { timeZone: cur.tz, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date()).replace(/\//g, "-");
        if (cur.day && cur.day !== today) { box.hidden = true; return; }
      } catch (e) { return; }
      let next = null;
      for (const [k, n] of NAMES) { if (cur.t[k] && toSec(cur.t[k]) > now) { next = { n, in: toSec(cur.t[k]) - now }; break; } }
      if (!next && cur.t.Fajr) next = { n: "Subuh (besok)", in: 86400 - now + toSec(cur.t.Fajr) };
      if (!next) return;
      box.hidden = false; $("#md-pn").textContent = next.n; $("#md-pc").textContent = fmt(next.in); $("#md-pl").textContent = cur.label || "";
    };
    run(); ticking = setInterval(() => { if (!drawer.classList.contains("open")) { clearInterval(ticking); return; } run(); }, 1000);
  }
})();
