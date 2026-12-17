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
    const b = d.brand || {}, h = d.hero || {}, l = d.live || {}, t = d.terbaru || {}, o = d.lainnya || {}, f = d.footer || {};
    txt(".nav-brand > span, .mobile-nav-brand > span", b.name);
    if (b.logoImg && safeUrl(b.logoImg)) document.querySelectorAll(".nav-brand-logo img").forEach((i) => (i.src = b.logoImg));
    txt(".hud-hanun-badge", h.badge); txt(".hud-edition-pill", h.pill); pill(".jl-head .pill-badge", h.label); txt(".jl-desc", h.desc); txt(".jl-since", h.since);
    if (Array.isArray(h.thumbnails) && h.thumbnails.filter(safeUrl).length) cfg.thumbnails = h.thumbnails.filter(safeUrl);
    if (h.autoplayMs > 800) cfg.autoplayMs = h.autoplayMs;
    head("#live .cascade-title", l.title);
    pill("#terbaru .pill-badge", t.label); head("#terbaru .cascade-title", t.title);
    const ids = String(t.videoIds || "").split(/[\s,]+/).map((x) => (x.match(/(?:v=|youtu\.be\/|embed\/|live\/)([\w-]{11})/) || x.match(/^([\w-]{11})$/) || [])[1]).filter(Boolean);
    if (ids.length) cfg.fallbackVideoIds = ids;
    pill("#lainnya .pricing-header .pill-badge", o.label); head("#lainnya .pricing-title", o.title); txt("#lainnya .pricing-sub", o.sub);
    document.querySelectorAll("#lainnya .service-card").forEach((c, i) => { const k = (o.cards || [])[i]; if (!k) return; if (k.tag) c.querySelector(".service-tag").textContent = k.tag; if (k.title) c.querySelector(".service-title").textContent = k.title; if (k.desc) c.querySelector(".service-desc").textContent = k.desc; });
    txt(".footer-brand h2", f.title); txt(".footer-brand p", f.desc); txt(".footer-bottom span", f.copyright);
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

  /* Live streaming otomatis */
  const frame = $("#live-frame"), state = $("#live-state");
  let currentId = null, manualId = null;
  const offHtml = `<div class="live-off"><h3>${esc((R.live && R.live.offTitle) || "Belum ada siaran langsung")}</h3><p>${esc((R.live && R.live.offText) || "Siaran akan tampil di sini otomatis begitu IHYA' 7 TV mulai live. Cek jadwal di bagian atas atau tonton lewat channel YouTube.")}</p><a class="btn-pill primary" href="${esc(cfg.channelUrl)}" target="_blank" rel="noopener noreferrer">Buka Channel YouTube</a></div>`;
  async function checkLive() {
    if (manualId) return;
    try {
      const r = await (await fetch("/api/live-status", { cache: "no-store" })).json();
      const id = r.live ? r.videoId : null;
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
    gsap.utils.toArray(".reveal").forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 0.75, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } }));
    gsap.to(".hud-side-rail", { yPercent: -50, scaleY: 1.08, ease: "none", scrollTrigger: { trigger: ".hero-section", start: "top top", end: "bottom top", scrub: 0.4 } });
  } else {
    const bar = $(".scroll-progress-bar");
    window.addEventListener("scroll", () => { bar.style.transform = `scaleX(${scrollY / Math.max(1, document.body.scrollHeight - innerHeight)})`; }, { passive: true });
  }
});
