document.addEventListener("DOMContentLoaded", async () => {
  const cfg = window.IHYA_CONFIG;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => document.querySelector(s);
  /* Data dari admin (Supabase). Gagal/kosong = pakai isi bawaan. */
  const sbc = cfg.supabase || {};
  const remoteP = sbc.url && sbc.key
    ? Promise.race([
        fetch(`${sbc.url}/rest/v1/${sbc.table || "site_content"}?id=eq.${encodeURIComponent(sbc.rowId || "main")}&select=data`, { headers: { apikey: sbc.key } })
          .then((r) => r.json()).then((a) => (Array.isArray(a) && a[0] && a[0].data) || null),
        new Promise((r) => setTimeout(() => r(null), 2500))
      ]).catch(() => null)
    : Promise.resolve(null);
  let R = {};
  const safeUrl = (u) => /^(https:\/\/|\/|[\w.-]+\.(png|jpe?g|webp|gif|svg)$)/i.test(u || "");
  function applyRemote(d) {
    if (!d) return; R = d;
    const txt = (sel, v) => { if (v) document.querySelectorAll(sel).forEach((e) => (e.textContent = v)); };
    const head = (sel, v) => { const e = document.querySelector(sel); if (!e || !v) return; const w = v.trim().split(/\s+/), last = w.pop(); e.textContent = ""; if (w.length) e.append(w.join(" ") + " "); const sp = document.createElement("span"); sp.className = "highlight"; sp.textContent = last; e.append(sp); };
    const pill = (sel, v) => { const e = document.querySelector(sel); if (!e || !v) return; [...e.childNodes].filter((n) => n.nodeType === 3).forEach((n) => n.remove()); e.append(v); };
    const b = d.brand || {}, h = d.hero || {}, l = d.live || {}, t = d.terbaru || {}, o = d.program || {}, f = d.footer || {};
    txt(".nav-brand > span, .mobile-nav-brand > span", b.name);
    if (b.logoImg && safeUrl(b.logoImg)) document.querySelectorAll(".nav-brand-logo img").forEach((i) => (i.src = b.logoImg));
    txt(".hud-hanun-badge", h.badge); txt(".hud-edition-pill", h.pill); pill(".jl-head .pill-badge", h.label); txt(".jl-desc", h.intro); txt(".jl-since", h.since);
    if (Array.isArray(h.thumbnails) && h.thumbnails.filter(safeUrl).length) cfg.thumbnails = h.thumbnails.filter(safeUrl);
    if (h.autoplayMs > 800) cfg.autoplayMs = h.autoplayMs;
    head("#live .cascade-title", l.title);
    pill("#terbaru .pill-badge", t.label); head("#terbaru .cascade-title", t.title);
    const ids = String(t.videoIds || "").split(/[\s,]+/).map((x) => (x.match(/(?:v=|youtu\.be\/|embed\/|live\/)([\w-]{11})/) || x.match(/^([\w-]{11})$/) || [])[1]).filter(Boolean);
    if (ids.length) cfg.fallbackVideoIds = ids;
    pill("#program .pricing-header .pill-badge", o.label); head("#program .pricing-title", o.title); txt("#program .pricing-sub", o.sub);
    document.querySelectorAll("#program .service-card").forEach((c, i) => { const k = (o.cards || [])[i]; if (!k) return; if (k.tag) c.querySelector(".service-tag").textContent = k.tag; if (k.title) c.querySelector(".service-title").textContent = k.title; if (k.desc) c.querySelector(".service-desc").textContent = k.desc; });
    txt(".footer-brand h2", f.heading); txt(".footer-brand p", f.about); txt(".footer-bottom span, .md-copy", f.copyright);
    ["YouTube", "Instagram", "TikTok", "Facebook"].forEach((n) => { const u = f[n.toLowerCase()]; if (u && /^https:\/\//i.test(u)) document.querySelectorAll(".footer-socials a, .footer-column a").forEach((a) => { if ((a.title || a.textContent.trim()) === n) a.href = u; }); });
  }

  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  if (window.lucide) lucide.createIcons();
  const hasGsap = typeof gsap !== "undefined";
  if (hasGsap && typeof ScrollTrigger !== "undefined") gsap.registerPlugin(ScrollTrigger);

  /* Drawer menu */
  const drawer = $("#mobile-drawer");
  const setDrawer = (o) => { drawer.classList.toggle("open", o); document.body.style.overflow = o ? "hidden" : ""; };
  $("#open-menu-btn").addEventListener("click", () => setDrawer(true));
  $("#close-menu-btn").addEventListener("click", () => setDrawer(false));
  document.querySelectorAll(".mobile-link").forEach((a) => a.addEventListener("click", () => setDrawer(false)));
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const t = a.getAttribute("href") !== "#" && $(a.getAttribute("href"));
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
  }));
  const navWrap = $(".nav-wrapper");
  const onScroll = () => navWrap.classList.toggle("is-scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* HUD loading loop */
  const pctEl = $("#hud-loading-pct"), bars = document.querySelectorAll(".loading-bars .bar");
  if (pctEl && !reduce) {
    let p = 0, hold = 0;
    setInterval(() => {
      if (p >= 100) { if (++hold < 16) return; p = 0; hold = 0; } else p++;
      pctEl.textContent = p + "%";
      bars.forEach((b, i) => b.classList.toggle("filled", i < Math.round(p / 100 * bars.length)));
    }, 35);
  } else if (pctEl) { pctEl.textContent = "100%"; bars.forEach((b) => b.classList.add("filled")); }

  applyRemote(await remoteP);

  /* Carousel Jadwal Live Mendatang */
  const stage = $("#jl-stage"), dotsEl = $("#jl-dots");
  const files = (cfg.thumbnails || []).slice(0, 5), n = files.length;
  stage.innerHTML = files.map((f, i) => `<div class="jl-slide" tabindex="0" role="img" aria-label="Jadwal live mendatang ${i + 1}"><img src="${esc(f)}" alt="Jadwal live mendatang ${i + 1}" draggable="false"></div>`).join("");
  dotsEl.innerHTML = files.map((_, i) => `<button aria-label="Thumbnail ${i + 1}"></button>`).join("");
  const slides = [...stage.children], dots = [...dotsEl.children];
  let active = 0, timer = null, paused = false;

  function layout(instant) {
    const w = slides[0] ? slides[0].offsetWidth : 0;
    slides.forEach((s, i) => {
      let d = i - active;
      if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      const a = Math.abs(d);
      const v = { x: d * w * (n > 2 ? 0.62 : 0.5), y: a * a * 8, rotation: d * 4, scale: 1 - 0.14 * a, opacity: a > 2 ? 0 : 1 - 0.2 * a, zIndex: 10 - a };
      if (hasGsap) gsap.to(s, { ...v, duration: instant || reduce ? 0 : 0.9, ease: "power3.inOut", overwrite: true });
      else Object.assign(s.style, { transform: `translateX(${v.x}px) scale(${v.scale}) rotate(${v.rotation}deg)`, opacity: v.opacity, zIndex: v.zIndex });
    });
    dots.forEach((b, i) => b.classList.toggle("active", i === active));
  }
  const go = (i) => { active = (i + n) % n; layout(); restart(); };
  function restart() {
    clearInterval(timer);
    if (n > 1 && !reduce) timer = setInterval(() => { if (!paused && !document.hidden) { active = (active + 1) % n; layout(); } }, cfg.autoplayMs || 3500);
  }
  slides.forEach((s, i) => { s.addEventListener("click", () => go(i)); s.addEventListener("keydown", (e) => { if (e.key === "Enter") go(i); }); });
  dots.forEach((b, i) => b.addEventListener("click", () => go(i)));
  stage.addEventListener("mouseenter", () => (paused = true));
  stage.addEventListener("mouseleave", () => (paused = false));
  let sx = null;
  stage.addEventListener("pointerdown", (e) => { sx = e.clientX; paused = true; });
  window.addEventListener("pointerup", (e) => {
    if (sx !== null && Math.abs(e.clientX - sx) > 40) go(active + (e.clientX < sx ? 1 : -1));
    sx = null; paused = false;
  });
  window.addEventListener("resize", () => layout(true));
  layout(true); restart();

  /* Jadwal sholat: data Kemenag RI (via MyQuran), cadangan hitungan standar Kemenag (Aladhan metode 20).
     Bawaan Jakarta; pengunjung boleh memberi izin lokasi agar jadwal menyesuaikan. Diatur di /admin. */
  (async function prayer() {
    const D = Object.assign({ show: "ya", auto: "ya", label: "Jakarta", lat: -6.2088, lon: 106.8456, tz: "Asia/Jakarta" }, cfg.prayer || {}, R.prayer || {});
    if (D.show === "tidak") return;
    const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
    const validTz = (z) => { try { new Intl.DateTimeFormat("id-ID", { timeZone: z }); return z; } catch (e) { return "Asia/Jakarta"; } };
    const defLoc = { label: String(D.label || "Jakarta"), lat: Number(D.lat), lon: Number(D.lon), tz: validTz(D.tz || "Asia/Jakarta"), visitor: false };
    if (!(Math.abs(defLoc.lat) <= 90 && Math.abs(defLoc.lon) <= 180)) Object.assign(defLoc, { label: "Jakarta", lat: -6.2088, lon: 106.8456 });
    const saved = ls.get("ihya-pt-loc");
    let loc = saved && Math.abs(saved.lat) <= 90 && Math.abs(saved.lon) <= 180 ? { ...saved, tz: validTz(saved.tz), visitor: true } : defLoc;
    const NAMES = [["Fajr", "Subuh"], ["Sunrise", "Terbit"], ["Dhuhr", "Dzuhur"], ["Asr", "Ashar"], ["Maghrib", "Maghrib"], ["Isha", "Isya"]];
    const ymd = () => new Intl.DateTimeFormat("en-GB", { timeZone: loc.tz, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date()).replace(/\//g, "-");
    const nowSec = () => {
      const p = new Intl.DateTimeFormat("en-GB", { timeZone: loc.tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
      const g = (t) => Number(p.find((x) => x.type === t).value);
      return g("hour") * 3600 + g("minute") * 60 + g("second");
    };
    const toSec = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 3600 + m * 60; };
    const clean = (n) => String(n || "").replace(/\b(kota|kabupaten|kab\.?|kecamatan|kec\.?|regency|city|administrative)\b/gi, "").replace(/\s+/g, " ").trim();
    const inIndonesia = (l) => l.lat > -11.5 && l.lat < 6.5 && l.lon > 94.5 && l.lon < 141.5;

    async function cityId(name) {
      const q = clean(name); if (!q) return null;
      const ck = "ihya-pt-city-" + q.toLowerCase(), c = ls.get(ck); if (c) return c;
      const j = await (await fetch(`https://api.myquran.com/v2/sholat/kota/cari/${encodeURIComponent(q)}`)).json();
      const hit = ((j && j.data) || []).find((x) => String(x.lokasi || "").toUpperCase().includes(q.toUpperCase()));
      if (hit) ls.set(ck, hit.id); return hit ? hit.id : null;
    }
    async function viaKemenag(l, yy, mm, dd) {
      for (const n of l.names || [l.label]) {
        const id = await cityId(n); if (!id) continue;
        const j = await (await fetch(`https://api.myquran.com/v2/sholat/jadwal/${id}/${yy}/${mm}/${dd}`)).json();
        const jd = j && j.data && j.data.jadwal; if (!jd) continue;
        const t = { Fajr: jd.subuh, Sunrise: jd.terbit, Dhuhr: jd.dzuhur, Asr: jd.ashar, Maghrib: jd.maghrib, Isha: jd.isya };
        if (Object.values(t).every((v) => /^\d{2}:\d{2}/.test(String(v)))) { Object.keys(t).forEach((k) => (t[k] = t[k].slice(0, 5))); return { t, src: "kemenag" }; }
      }
      return null;
    }
    async function viaAladhan(l, d, ina) {
      const r = await fetch(`https://api.aladhan.com/v1/timings/${d}?latitude=${l.lat}&longitude=${l.lon}&method=${ina ? 20 : 3}&timezonestring=${encodeURIComponent(l.tz)}`);
      const j = await r.json();
      if (!j || !j.data || !j.data.timings) throw new Error("data kosong");
      const t = {}; NAMES.forEach(([k]) => (t[k] = String(j.data.timings[k] || "").slice(0, 5)));
      return { t, src: ina ? "hitung" : "mwl" };
    }
    async function fetchDay(l, d) {
      const ck = `ihya-pt2-${l.lat.toFixed(2)}-${l.lon.toFixed(2)}-${d}`, c = ls.get(ck); if (c) return c;
      const [dd, mm, yy] = d.split("-"), ina = inIndonesia(l);
      let out = ina ? await viaKemenag(l, yy, mm, dd).catch(() => null) : null;
      if (!out) out = await viaAladhan(l, d, ina);
      ls.set(ck, out); return out;
    }
    async function reverse(lat, lon) {
      try { const j = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`)).json(); return { city: clean(j.city || j.locality), sub: clean(j.principalSubdivision) }; }
      catch (e) { return { city: "", sub: "" }; }
    }

    let data = null, day = ymd();
    try { data = await fetchDay(loc, day); } catch (e) { console.warn("Jadwal sholat gagal dimuat:", e); return; }

    const wrap = document.createElement("div");
    wrap.className = "pt-wrap"; wrap.id = "jadwal-sholat";
    wrap.innerHTML = `<span class="pill-badge active"><span class="nav-dot"></span><span class="pt-label"></span></span><p class="pt-date"></p><div class="pt-grid">${NAMES.map(([k, n]) => `<div class="pt-item" data-k="${k}"><span>${n}</span><b>--:--</b></div>`).join("")}</div><p class="pt-next">Menuju <b class="pt-nn"></b> dalam <span class="pt-count">--:--:--</span></p><div class="pt-actions"><button type="button" class="pt-loc-btn"></button><span class="pt-src"></span></div><p class="pt-msg" hidden></p>`;
    dotsEl.after(wrap);
    if (location.hash === "#jadwal-sholat") setTimeout(() => wrap.scrollIntoView(), 300);
    if (hasGsap && !reduce) gsap.from(wrap, { y: 16, opacity: 0, duration: 0.7, ease: "power2.out" });
    const q = (c) => wrap.querySelector(c), btn = q(".pt-loc-btn");
    const msg = (t) => { const m = q(".pt-msg"); m.textContent = t; m.hidden = !t; if (t) setTimeout(() => (m.hidden = true), 6000); };
    function hijri() { try { return new Intl.DateTimeFormat("id-u-ca-islamic-umalqura", { timeZone: loc.tz, day: "numeric", month: "long", year: "numeric" }).format(new Date()).replace(/\s?(AH|H)$/, "") + " H"; } catch (e) { return ""; } }
    function paint() {
      q(".pt-label").textContent = "JADWAL SHOLAT · " + loc.label.toUpperCase();
      q(".pt-date").textContent = new Date().toLocaleDateString("id-ID", { timeZone: loc.tz, weekday: "long", day: "numeric", month: "long", year: "numeric" }) + (hijri() ? " · " + hijri() : "");
      NAMES.forEach(([k]) => (q(`[data-k="${k}"] b`).textContent = data.t[k] || "--:--"));
      q(".pt-src").textContent = data.src === "kemenag" ? "Data: Kemenag RI" : data.src === "hitung" ? "Hitungan standar Kemenag RI" : "Hitungan Muslim World League";
      btn.textContent = loc.visitor ? "Kembali ke " + defLoc.label : "Gunakan lokasi saya";
      ls.set("ihya-pt-cur", { label: loc.label, tz: loc.tz, day, t: data.t });
    }
    async function setLoc(nl) {
      try { const d = await fetchDay(nl, (loc = nl, day = ymd())); data = d; paint(); tick(); }
      catch (e) { msg("Jadwal untuk lokasi ini belum bisa dimuat."); }
    }
    function ask(manual) {
      if (!navigator.geolocation) { if (manual) msg("Browser tidak mendukung deteksi lokasi."); return; }
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude, lon = pos.coords.longitude, g = await reverse(lat, lon);
        const nl = { label: g.city || g.sub || "Lokasi Anda", names: [g.city, g.sub].filter(Boolean), lat, lon, tz: validTz(Intl.DateTimeFormat().resolvedOptions().timeZone), visitor: true };
        ls.set("ihya-pt-loc", nl); setLoc(nl);
      }, () => { if (manual) msg("Izin lokasi ditolak. Aktifkan lewat pengaturan situs di browser."); }, { timeout: 12000, maximumAge: 3600000 });
    }
    btn.addEventListener("click", () => {
      if (loc.visitor) { ls.set("ihya-pt-loc", null); ls.set("ihya-pt-asked", 1); setLoc(defLoc); } else ask(true);
    });
    const fmtCount = (sec) => [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map((n) => String(n).padStart(2, "0")).join(":");
    function tick() {
      if (ymd() !== day) { day = ymd(); fetchDay(loc, day).then((d) => { data = d; paint(); }).catch(() => {}); }
      const now = nowSec(); let next = null;
      for (const [k, n] of NAMES) { if (data.t[k] && toSec(data.t[k]) > now) { next = { k, n, in: toSec(data.t[k]) - now }; break; } }
      if (!next && data.t.Fajr) next = { k: "Fajr", n: "Subuh (besok)", in: 86400 - now + toSec(data.t.Fajr) };
      wrap.querySelectorAll(".pt-item").forEach((el) => el.classList.toggle("next", !!next && el.dataset.k === next.k && !next.n.includes("besok")));
      if (next) { q(".pt-nn").textContent = next.n; q(".pt-count").textContent = fmtCount(next.in); }
    }
    paint(); tick(); setInterval(tick, 1000);
  })();

  /* Live streaming otomatis */
  const frame = $("#live-frame"), state = $("#live-state");
  let currentId = null, manualId = null;
  const offHtml = `<div class="live-off"><h3>${esc((R.live && R.live.offTitle) || "Belum ada siaran langsung")}</h3><p>${esc((R.live && R.live.offText) || "Siaran akan tampil di sini otomatis begitu IHYA' 7 TV mulai live. Cek jadwal di bagian atas atau tonton lewat channel YouTube.")}</p><a class="btn-pill primary" href="${esc(cfg.channelUrl)}" target="_blank" rel="noopener noreferrer">Buka Channel YouTube</a></div>`;
  async function checkLive() {
    if (manualId) return;
    try {
      const r = await (await fetch("/api/live-status", { cache: "no-store" })).json();
      const id = r.live ? r.videoId : null;
      window.dispatchEvent(new CustomEvent("ihya:live", { detail: { live: !!id } }));
      if (id === currentId && frame.innerHTML) return;
      currentId = id;
      state.classList.toggle("on", !!id);
      state.lastElementChild.textContent = id ? "SEDANG LIVE" : "OFFLINE";
      frame.innerHTML = id
        ? `<iframe src="https://www.youtube.com/embed/${esc(id)}?autoplay=1&mute=1&playsinline=1&rel=0" title="IHYA' 7 TV Live Streaming" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
        : offHtml;
    } catch (e) { if (!frame.innerHTML) frame.innerHTML = offHtml; }
  }
  checkLive(); setInterval(checkLive, Math.min(cfg.livePollMs || 30000, 30000));

  /* 10 live terbaru yang sudah selesai */
  const grid = $("#vid-grid");
  const card = (v) => {
    const t = esc(v.title || "Live IHYA' 7 TV");
    const when = esc(v.when || (v.date ? new Date(v.date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : ""));
    return `<div class="vid-card" data-id="${esc(v.id)}"><button class="vid-thumb" aria-label="Putar: ${t}"><img src="${esc(v.thumb || "https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg")}" alt="" loading="lazy"><span class="vid-play" aria-hidden="true"></span></button><div class="vid-meta"><b>${t}</b>${when ? `<small>${when}</small>` : ""}</div></div>`;
  };
  const back = document.createElement("div");
  back.className = "live-back"; back.hidden = true;
  back.innerHTML = '<button type="button" class="btn-pill secondary">Kembali ke siaran langsung</button>';
  frame.after(back);
  back.firstElementChild.addEventListener("click", () => { manualId = null; currentId = "__reset"; back.hidden = true; checkLive(); });
  grid.addEventListener("click", (e) => {
    const btn = e.target.closest(".vid-thumb"); if (!btn) return;
    manualId = btn.parentElement.dataset.id;
    currentId = "__manual";
    state.classList.remove("on");
    state.lastElementChild.textContent = "PUTAR ULANG";
    frame.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(manualId)}?autoplay=1&rel=0" title="Putar ulang IHYA' 7 TV" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    back.hidden = false;
    $("#live").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  });
  const showVideos = (items) => {
    grid.innerHTML = items.slice(0, 10).map(card).join("");
    if (hasGsap && !reduce) gsap.from(".vid-card", { y: 26, opacity: 0, duration: 0.6, stagger: 0.06, ease: "power3.out", scrollTrigger: { trigger: grid, start: "top 85%", once: true } });
  };
  fetch("/api/live-terbaru").then((r) => r.json()).then((d) => {
    if (!d.items || !d.items.length) throw new Error("kosong");
    showVideos(d.items);
  }).catch((err) => {
    console.warn("Live terbaru gagal dimuat:", err);
    const ids = cfg.fallbackVideoIds || [];
    if (ids.length) return showVideos(ids.map((id) => ({ id })));
    grid.innerHTML = `<p class="vid-note">Daftar live terbaru belum bisa dimuat. <a href="${esc(cfg.channelUrl)}/streams" target="_blank" rel="noopener noreferrer" style="color:var(--gold-bright)">Lihat di YouTube</a></p>`;
  });

  /* Animasi masuk & scroll */
  if (hasGsap && !reduce) {
    gsap.from(".hero-hud-frame", { y: 36, opacity: 0, duration: 0.9, ease: "power3.out" });
    gsap.from(".hero-hud-topbar, .jl-head, .jl-stage, .jl-dots, .jl-desc, .jl-since, .hero-ctas", { y: 18, opacity: 0, duration: 0.7, stagger: 0.09, delay: 0.2, ease: "power2.out" });
    gsap.to(".scroll-progress-bar", { scaleX: 1, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.2 } });
    gsap.utils.toArray(".reveal:not(.service-card)").forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 0.75, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
    gsap.to(".hud-side-rail", { yPercent: -50, scaleY: 1.08, ease: "none", scrollTrigger: { trigger: ".hero-section", start: "top top", end: "bottom top", scrub: 0.4 } });
  } else {
    const bar = $(".scroll-progress-bar");
    window.addEventListener("scroll", () => { bar.style.transform = `scaleX(${scrollY / Math.max(1, document.body.scrollHeight - innerHeight)})`; }, { passive: true });
  }

  /* Gerakan tambahan (hanya menambah, tampilan & isi tetap): teks muncul per kata, kartu, ikon sosial, shape latar, kursor. */
  if (hasGsap && !reduce && typeof ScrollTrigger !== "undefined") (function motion() {
    const $$ = (sel) => [...document.querySelectorAll(sel)];
    const st = (trigger, start = "top 88%") => ({ trigger, start, once: true });
    const lock = (els) => els.forEach((e) => (e.style.transition = "none"));
    const unlock = (els) => els.forEach((e) => (e.style.transition = ""));

    /* 1. Judul muncul kata demi kata (kata berwarna emas bergerak utuh) */
    function splitWords(el) {
      if (el.dataset.split) return; el.dataset.split = "1";
      el.setAttribute("aria-label", el.textContent.trim());
      const unit = () => { const m = document.createElement("span"); m.className = "wm"; m.setAttribute("aria-hidden", "true"); const i = document.createElement("span"); i.className = "wi"; m.append(i); return [m, i]; };
      [...el.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) frag.append(t); else { const [m, i] = unit(); i.textContent = t; frag.append(m); } });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) { const [m, i] = unit(); n.replaceWith(m); i.append(n); }
      });
    }
    $$(".cascade-title, .pricing-title, .footer-brand h2").forEach((el) => {
      splitWords(el);
      gsap.from(el.querySelectorAll(".wi"), { yPercent: 115, rotate: 3, duration: 0.9, stagger: 0.07, ease: "power3.out", scrollTrigger: st(el) });
    });

    /* 2. Kartu Program Siaran muncul bergantian */
    const cards = $$("#program .service-card");
    if (cards.length) {
      lock(cards); gsap.set(cards, { opacity: 0, y: 40 });
      ScrollTrigger.batch(cards, { start: "top 92%", once: true, onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: "power3.out", overwrite: true, onComplete: () => { gsap.set(b, { clearProps: "transform,opacity" }); unlock(b); } }) });
    }

    /* 3. Footer: kolom muncul bergantian, ikon sosial media memantul masuk */
    const ft = document.querySelector(".footer");
    if (ft) {
      const cols = [...ft.querySelectorAll(".footer-brand > :not(.footer-socials), .footer-column")], icons = [...ft.querySelectorAll(".footer-socials .icon-btn")];
      lock(cols); lock(icons);
      gsap.from(cols, { y: 28, opacity: 0, duration: 0.8, stagger: 0.08, ease: "power3.out", scrollTrigger: st(ft, "top 85%"), onComplete: () => { gsap.set(cols, { clearProps: "transform,opacity" }); unlock(cols); } });
      gsap.from(icons, { scale: 0.5, opacity: 0, rotate: -25, duration: 0.7, stagger: 0.1, delay: 0.35, ease: "back.out(1.7)", scrollTrigger: st(ft, "top 85%"), onComplete: () => { gsap.set(icons, { clearProps: "transform,opacity" }); unlock(icons); } });
      const fb = ft.querySelector(".footer-bottom"); if (fb) gsap.from(fb, { opacity: 0, duration: 1, delay: 0.5, clearProps: "opacity", scrollTrigger: st(ft, "top 85%") });
    }

    /* 4. Penghubung antar bagian */
    $$(".section-connector").forEach((c) => {
      const med = c.querySelector(".connector-medallion");
      if (med) { lock([med]); gsap.from(med, { scale: 0.4, opacity: 0, duration: 0.9, ease: "back.out(1.7)", scrollTrigger: st(c, "top 92%"), onComplete: () => { gsap.set(med, { clearProps: "transform,opacity" }); unlock([med]); } }); }
      gsap.from(c.querySelectorAll(".connector-branch"), { opacity: 0, duration: 1.1, stagger: 0.15, clearProps: "opacity", scrollTrigger: st(c, "top 92%") });
    });

    /* 5. Shape latar bergeser pelan saat scroll (gerak idle-nya lewat CSS) */
    const par = (sel, y) => { const el = document.querySelector(sel); if (el) gsap.to(el, { y, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.6 } }); };
    par(".bg-ambient-orbs", -120);

    /* Hitung ulang posisi pemicu setelah konten dinamis (jadwal sholat, video) masuk */
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", () => setTimeout(refresh, 300));
    setTimeout(refresh, 2000); setTimeout(refresh, 5000);
  })();

  window.addEventListener("load", () => { if (location.hash.length > 1) setTimeout(() => { try { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); } catch (e) {} }, 700); });
});
