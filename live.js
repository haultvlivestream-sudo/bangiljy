document.addEventListener("DOMContentLoaded", async () => {
  const cfg = window.IHYA_CONFIG || {}, reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  if (window.lucide) lucide.createIcons();
  const hasGsap = typeof gsap !== "undefined";
  if (hasGsap && typeof ScrollTrigger !== "undefined") gsap.registerPlugin(ScrollTrigger);

  /* Teks dari admin (Supabase). Gagal atau kosong = pakai isi bawaan. */
  const sbc = cfg.supabase || {};
  let R = {};
  if (sbc.url && sbc.key) {
    R = (await Promise.race([
      fetch(`${sbc.url}/rest/v1/${sbc.table || "site_content"}?id=eq.${encodeURIComponent(sbc.rowId || "main")}&select=data`, { headers: { apikey: sbc.key } }).then((r) => r.json()).then((a) => (Array.isArray(a) && a[0] && a[0].data) || null),
      new Promise((r) => setTimeout(() => r(null), 2500))
    ]).catch(() => null)) || {};
  }
  const txt = (sel, v) => { if (v) document.querySelectorAll(sel).forEach((e) => (e.textContent = v)); };
  const head = (sel, v) => { const e = document.querySelector(sel); if (!e || !v) return; const w = v.trim().split(/\s+/), last = w.pop(); e.textContent = ""; if (w.length) e.append(w.join(" ") + " "); const sp = document.createElement("span"); sp.className = "highlight"; sp.textContent = last; e.append(sp); };
  const b = R.brand || {}, l = R.live || {}, f = R.footer || {};
  txt(".nav-brand > span, .mobile-nav-brand > span", b.name);
  if (b.logoImg && /^(https:\/\/|\/)/.test(b.logoImg)) document.querySelectorAll(".nav-brand-logo img").forEach((i) => (i.src = b.logoImg));
  head("#live .cascade-title", l.title);
  txt(".footer-brand h2", f.heading); txt(".footer-brand p", f.about); txt(".footer-bottom span, .md-copy", f.copyright);
  ["YouTube", "Instagram", "TikTok", "Facebook"].forEach((n) => { const u = f[n.toLowerCase()]; if (u && /^https:\/\//i.test(u)) document.querySelectorAll(".footer-socials a, .footer-column a").forEach((a) => { if ((a.title || a.textContent.trim()) === n) a.href = u; }); });

  /* Menu dan scroll */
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
  const bar = $(".scroll-progress-bar");
  if (bar) window.addEventListener("scroll", () => { bar.style.transform = `scaleX(${scrollY / Math.max(1, document.body.scrollHeight - innerHeight)})`; }, { passive: true });

  /* LIVE STREAMING (sama seperti di beranda) */
  const frame = $("#live-frame"), state = $("#live-state");
  let currentId = null, manualId = null;
  const offHtml = `<div class="live-off"><h3>${esc(l.offTitle || "Belum ada siaran langsung")}</h3><p>${esc(l.offText || "Siaran akan tampil di sini otomatis begitu IHYA' 7 TV mulai live. Cari video siaran sebelumnya di arsip di bawah, atau tonton lewat channel YouTube.")}</p><a class="btn-pill primary" href="${esc(cfg.channelUrl)}" target="_blank" rel="noopener noreferrer">Buka Channel YouTube</a></div>`;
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
      frame.innerHTML = id ? `<iframe src="https://www.youtube.com/embed/${esc(id)}?autoplay=1&mute=1&playsinline=1&rel=0" title="IHYA' 7 TV Live Streaming" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>` : offHtml;
    } catch (e) { if (!frame.innerHTML) frame.innerHTML = offHtml; }
  }
  checkLive(); setInterval(checkLive, Math.min(cfg.livePollMs || 30000, 30000));
  const back = document.createElement("div");
  back.className = "live-back"; back.hidden = true;
  back.innerHTML = '<button type="button" class="btn-pill secondary">Kembali ke siaran langsung</button>';
  frame.after(back);
  back.firstElementChild.addEventListener("click", () => { manualId = null; currentId = "__reset"; back.hidden = true; checkLive(); });
  function playInLive(id) {
    manualId = id; currentId = "__manual";
    state.classList.remove("on"); state.lastElementChild.textContent = "PUTAR ULANG";
    frame.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0" title="Putar ulang IHYA' 7 TV" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    back.hidden = false;
    $("#live").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  /* ARSIP: semua live selesai, pencarian, dan muat bertahap */
  const grid = $("#vid-grid"), moreBox = $("#more"), qEl = $("#q"), clr = $("#q-clear"), countEl = $("#count"), sentinel = $("#sentinel");
  const PAGE = 30;
  let all = [], list = [], shown = 0, note = "";
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }); };
  const card = (v, i) => `<div class="vid-card" style="--i:${i % 10}" data-id="${esc(v.id)}"><button class="vid-thumb" aria-label="Putar: ${esc(v.t)}"><img src="https://i.ytimg.com/vi/${esc(v.id)}/mqdefault.jpg" alt="" loading="lazy"><span class="vid-play" aria-hidden="true"></span></button><div class="vid-meta"><b>${esc(v.t)}</b><small>${esc(fmtDate(v.d))}</small></div></div>`;
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && shown < list.length) more(); }, { rootMargin: "500px" });
  function status() {
    const q = qEl.value.trim();
    countEl.textContent = !all.length ? "" : list.length ? `Menampilkan ${shown} dari ${list.length} video${q ? ` untuk "${q}"` : ""}${note}` : "";
    moreBox.hidden = shown >= list.length;
    if (!list.length && all.length) grid.innerHTML = `<p class="vid-note">Tidak ada video untuk "${esc(q)}". Coba kata kunci lain.</p>`;
    if (shown < list.length) { io.unobserve(sentinel); io.observe(sentinel); }
  }
  function more() {
    const next = list.slice(shown, shown + PAGE);
    grid.insertAdjacentHTML("beforeend", next.map((v, i) => card(v, i)).join(""));
    shown += next.length; status();
  }
  function apply() {
    const q = norm(qEl.value).split(/\s+/).filter(Boolean);
    list = q.length ? all.filter((v) => q.every((w) => v.n.includes(w))) : all;
    shown = 0; grid.innerHTML = ""; clr.hidden = !qEl.value; more();
  }
  let tm; qEl.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(apply, 160); });
  clr.addEventListener("click", () => { qEl.value = ""; apply(); qEl.focus(); });
  $("#more-btn").addEventListener("click", more);
  grid.addEventListener("click", (e) => { const t = e.target.closest(".vid-thumb"); if (t) playInLive(t.parentElement.dataset.id); });
  try {
    const d = await (await fetch("/api/live-semua")).json();
    if (!d.items || !d.items.length) throw new Error("kosong");
    all = d.items.map((v) => ({ ...v, n: norm(v.t) }));
    if (d.source !== "api") note = " (arsip lengkap belum tersedia, hanya video terbaru)";
    apply();
  } catch (e) {
    console.warn("Arsip gagal dimuat:", e);
    grid.innerHTML = `<p class="vid-note">Arsip belum bisa dimuat. <a href="${esc(cfg.channelUrl)}/streams" target="_blank" rel="noopener noreferrer" style="color:var(--gold-bright)">Lihat di YouTube</a></p>`;
  }

  /* Gerakan masuk saat scroll (ringan) */
  if (hasGsap && !reduce && typeof ScrollTrigger !== "undefined") {
    gsap.utils.toArray(".reveal").forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 0.75, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
    const ft = $(".footer");
    if (ft) {
      const cols = [...ft.querySelectorAll(".footer-brand > :not(.footer-socials), .footer-column")], icons = [...ft.querySelectorAll(".footer-socials .icon-btn")];
      [...cols, ...icons].forEach((e) => (e.style.transition = "none"));
      const done = (els) => () => { gsap.set(els, { clearProps: "transform,opacity" }); els.forEach((e) => (e.style.transition = "")); };
      const trig = { trigger: ft, start: "top 90%", once: true };
      gsap.from(cols, { y: 28, opacity: 0, duration: 0.8, stagger: 0.08, ease: "power3.out", scrollTrigger: trig, onComplete: done(cols) });
      gsap.from(icons, { scale: 0.5, opacity: 0, rotate: -25, duration: 0.7, stagger: 0.1, delay: 0.35, ease: "back.out(1.7)", scrollTrigger: trig, onComplete: done(icons) });
    }
    setTimeout(() => ScrollTrigger.refresh(), 2500);
  }
});
