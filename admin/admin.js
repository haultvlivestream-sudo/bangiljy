(() => {
  const CFG = (window.IHYA_CONFIG || {}).supabase || {};
  const $ = (s) => document.querySelector(s);
  const DEF = {
    brand: { name: "IHYA' 7 TV", logoImg: "" },
    hero: { badge: "IHYA' 7 TV", pill: "Sejak 1444 H", label: "JADWAL LIVE MENDATANG", thumbnails: ["thumbnail1.jpg", "thumbnail2.jpg", "thumbnail3.jpg"], autoplayMs: 3500,
      intro: "IHYA' 7 TV adalah televisi Islam Ahlussunnah wal Jama'ah yang menampilkan live streaming di channel YouTube, Instagram, TikTok, dan platform lainnya.", since: "Berdiri 1 Ramadhan 1444 Hijriyah" },
    prayer: { show: "ya", label: "Jakarta", lat: -6.2088, lon: 106.8456, tz: "Asia/Jakarta" },
    live: { title: "Live Streaming", offTitle: "Belum ada siaran langsung", offText: "Siaran akan tampil di sini otomatis begitu IHYA' 7 TV mulai live. Cek jadwal di bagian atas atau tonton lewat channel YouTube." },
    terbaru: { label: "10 SIARAN TERAKHIR", title: "Live Terbaru", videoIds: "" },
    program: { label: "PROGRAM SIARAN", title: "Program Siaran", sub: "Acara-acara yang disiarkan langsung oleh IHYA' 7 TV.",
      cards: [
        { tag: "Haul", title: "Live Acara Haul", desc: "Siaran langsung acara haul para ulama, habaib, kyai, ustadz, dan tokoh lainnya, di seluruh Indonesia dan luar negeri." },
        { tag: "Maulid", title: "Live Acara Maulid", desc: "Siaran langsung Maulid Nabi Muhammad SAW bersama para ulama, habaib, kyai, dan ustadz, termasuk setiap Kamis dari Dar Al Musthafa, Hadramaut, Yaman, serta dari seluruh Indonesia dan luar negeri." },
        { tag: "Kajian", title: "Live Acara Kajian", desc: "Menayangkan kajian dari para ulama, habaib, kyai, ustadz, dan lainnya." },
        { tag: "Sholawat", title: "Live Acara Sholawat", desc: "Siaran langsung majelis sholawat, terutama di kota-kota di Indonesia, di antaranya Majelis Habib Syech Bin Abdul Qodir Assegaf dan Majelis Habib Ali Zainal Abidin Assegaf (AZZAHIR)." },
        { tag: "Isra' Mi'raj", title: "Live Acara Isra' Mi'raj", desc: "Siaran langsung peringatan Isra' Mi'raj Nabi Muhammad SAW, di Indonesia maupun luar negeri, dan acara lainnya." }] },
    footer: { heading: "Televisi Islam Ahlussunnah wal Jama'ah.", about: "IHYA' 7 TV adalah televisi Islam Ahlussunnah Wal Jama'ah yang menyiarkan acara Haul, Maulid, Isra' Mi'raj, kajian, dan lainnya melalui YouTube, Instagram, Facebook, TikTok, serta website resmi IHYA' 7 TV.", copyright: "TIM MULTIMEDIA IHYA' 7 TV © 2026",
      youtube: "https://www.youtube.com/@IHYA7TV", instagram: "https://www.instagram.com/ihya7tv", tiktok: "https://www.tiktok.com/@ihya.7.tv", facebook: "https://www.facebook.com/profile.php?id=61572810135447" }
  };
  const T = (path, label, type = "text", hint = "", opts = null) => ({ path, label, type, hint, opts });
  const SECTIONS = [
    { id: "hero", icon: "images", title: "Jadwal Live & Beranda", sub: "Foto jadwal, teks penjelasan", groups: [
      { title: "Foto Jadwal Live Mendatang", desc: "Maksimal 5 foto. Foto otomatis dipotong rasio 16:9 saat di-upload.", fields: [T("hero.thumbnails", "", "thumbs")] },
      { title: "Teks Beranda", fields: [T("hero.badge", "Nama di atas (HUD)"), T("hero.pill", "Label kanan atas"), T("hero.label", "Judul bagian jadwal"), T("hero.intro", "Teks penjelasan", "textarea"), T("hero.since", "Label tanggal berdiri"), T("hero.autoplayMs", "Kecepatan geser otomatis (ms)", "number", "3500 = 3,5 detik")] }] },
    { id: "prayer", icon: "clock", title: "Jadwal Sholat", sub: "Kota & lokasi", groups: [{ title: "Jadwal Sholat di Beranda", desc: "Data Kemenag RI otomatis. Pengunjung bisa menekan tombol Gunakan lokasi saya agar jadwal menyesuaikan; kolom di bawah adalah lokasi bawaan.", fields: [
      T("prayer.show", "Tampilkan jadwal sholat", "select", "", [["ya", "Ya, tampilkan"], ["tidak", "Tidak, sembunyikan"]]),
      T("prayer.label", "Nama kota bawaan", "text", "Tulis nama kota/kabupaten sesuai Kemenag, mis. Jakarta, Surabaya, Jombang."),
      T("prayer.lat", "Lintang (latitude)", "number", "Cara cari: buka Google Maps, klik kanan di kotamu, angka pertama = lintang. Contoh Jombang: -7.5467"),
      T("prayer.lon", "Bujur (longitude)", "number", "Angka kedua dari Google Maps. Contoh Jombang: 112.2335"),
      T("prayer.tz", "Zona waktu", "select", "", [["Asia/Jakarta", "WIB (Asia/Jakarta)"], ["Asia/Makassar", "WITA (Asia/Makassar)"], ["Asia/Jayapura", "WIT (Asia/Jayapura)"]])] }] },
    { id: "brand", icon: "badge", title: "Logo & Nama", sub: "Identitas website", groups: [{ title: "Identitas", fields: [T("brand.name", "Nama di navbar & footer"), T("brand.logoImg", "Logo", "logo", "PNG transparan, otomatis dikecilkan.")] }] },
    { id: "live", icon: "radio", title: "Live Streaming", sub: "Judul & pesan saat offline", groups: [{ title: "Teks Live Streaming", fields: [T("live.title", "Judul bagian"), T("live.offTitle", "Judul saat tidak live"), T("live.offText", "Pesan saat tidak live", "textarea")] }] },
    { id: "terbaru", icon: "history", title: "Live Terbaru", sub: "Judul & video cadangan", groups: [{ title: "Teks Live Terbaru", fields: [T("terbaru.label", "Label kecil"), T("terbaru.title", "Judul bagian"), T("terbaru.videoIds", "Video cadangan (opsional)", "textarea", "Satu link atau ID video per baris. Dipakai hanya jika daftar otomatis gagal.")] }] },
    { id: "program", icon: "layout-grid", title: "Program Siaran", sub: "5 kartu program", groups: [
      { title: "Judul Bagian", fields: [T("program.label", "Label kecil"), T("program.title", "Judul", "text", "Kata terakhir otomatis berwarna emas."), T("program.sub", "Kalimat pengantar", "textarea")] },
      ...[0, 1, 2, 3, 4].map((i) => ({ title: "Kartu " + (i + 1), fields: [T(`program.cards.${i}.tag`, "Label"), T(`program.cards.${i}.title`, "Judul"), T(`program.cards.${i}.desc`, "Deskripsi", "textarea")] }))] },
    { id: "footer", icon: "link", title: "Footer & Sosial Media", sub: "Teks bawah & tautan", groups: [
      { title: "Teks Footer", fields: [T("footer.heading", "Judul besar"), T("footer.about", "Deskripsi", "textarea"), T("footer.copyright", "Teks hak cipta")] },
      { title: "Tautan Sosial Media", fields: ["youtube", "instagram", "tiktok", "facebook"].map((k) => T("footer." + k, k[0].toUpperCase() + k.slice(1), "url")) }] }
  ];
  const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const set = (o, p, v) => { const ks = p.split("."); const last = ks.pop(); ks.reduce((a, k) => (a[k] = a[k] ?? {}), o)[last] = v; };
  const merge = (d, s) => { for (const k in s) { if (Array.isArray(s[k])) d[k] = s[k]; else if (s[k] && typeof s[k] === "object") merge((d[k] = d[k] || {}), s[k]); else if (s[k] != null) d[k] = s[k]; } return d; };
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  let sb, state = JSON.parse(JSON.stringify(DEF)), dirty = false;

  function toast(msg, type = "success") {
    const t = document.createElement("div"); t.className = "toast " + type;
    t.innerHTML = `<i data-lucide="${type === "success" ? "check-circle" : "alert-circle"}"></i><span></span>`; t.lastChild.textContent = msg;
    $("#toast-container").append(t); lucide.createIcons({ root: t }); setTimeout(() => t.remove(), 3800);
  }
  function mark(d) { dirty = d; const p = $("#save-status-pill"); p.classList.toggle("unsaved", d); p.querySelector(".status-text").textContent = d ? "Ada perubahan belum disimpan" : "Semua perubahan tersimpan"; }
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  async function processImage(file, mode) {
    const bmp = await createImageBitmap(file); const c = document.createElement("canvas"), x = c.getContext("2d");
    if (mode === "thumb") { c.width = 1280; c.height = 720; const s = Math.max(1280 / bmp.width, 720 / bmp.height), w = bmp.width * s, h = bmp.height * s; x.drawImage(bmp, (1280 - w) / 2, (720 - h) / 2, w, h); }
    else { const m = mode === "logo" ? 512 : 1600, s = Math.min(1, m / Math.max(bmp.width, bmp.height)); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); x.drawImage(bmp, 0, 0, c.width, c.height); }
    const type = mode === "logo" ? "image/png" : "image/jpeg";
    return new Promise((r) => c.toBlob(r, type, 0.86));
  }
  async function upload(file, mode) {
    const blob = await processImage(file, mode), path = `ihya/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${mode === "logo" ? "png" : "jpg"}`;
    const { error } = await sb.storage.from(CFG.bucket || "portfolio").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw error;
    return sb.storage.from(CFG.bucket || "portfolio").getPublicUrl(path).data.publicUrl;
  }
  const src = (u) => (/^(https?:|\/|data:)/.test(u) ? u : "/" + u);

  function fieldHtml(f) {
    if (f.type === "thumbs") return `<div class="thumbs" data-thumbs></div><button type="button" class="btn btn-secondary btn-sm" data-addthumb><i data-lucide="plus"></i><span>Tambah Foto</span></button>`;
    const hint = f.hint ? `<p class="form-hint">${esc(f.hint)}</p>` : "";
    if (f.type === "logo") return `<div class="form-group"><label class="form-label">${f.label}</label><div class="img-single"><img data-prev="${f.path}" alt=""><input class="input-control" data-path="${f.path}" placeholder="URL logo"><label class="btn btn-sm btn-upload"><i data-lucide="upload-cloud"></i><span>Upload</span><input type="file" accept="image/*" hidden data-up="${f.path}" data-mode="logo"></label></div>${hint}</div>`;
    if (f.type === "select") return `<div class="form-group"><label class="form-label">${f.label}</label><select class="input-control" data-path="${f.path}">${f.opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>${hint}</div>`;
    const ctl = f.type === "textarea" ? `<textarea class="input-control" data-path="${f.path}"></textarea>` : `<input class="input-control" type="${f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}"${f.type === "number" ? ' step="any"' : ""} data-path="${f.path}">`;
    return `<div class="form-group"><label class="form-label">${f.label}</label>${ctl}${hint}</div>`;
  }
  function build() {
    $("#nav").innerHTML = SECTIONS.map((s, i) => `<button class="nav-tab-btn ${i ? "" : "active"}" data-tab="${s.id}"><i data-lucide="${s.icon}"></i><div class="tab-label-wrap"><span class="tab-main-label">${s.title}</span><span class="tab-sub-label">${s.sub}</span></div></button>`).join("");
    $("#panels").innerHTML = SECTIONS.map((s, i) => `<section class="tab-content-panel ${i ? "" : "active"}" id="p-${s.id}"><div class="panel-header"><div><h2 class="panel-title">${s.title}</h2></div></div>${s.groups.map((g) => `<div class="content-card"><div class="content-card-header"><div><h3>${g.title}</h3>${g.desc ? `<p>${g.desc}</p>` : ""}</div></div><div class="content-card-body">${g.fields.map(fieldHtml).join("")}</div></div>`).join("")}</section>`).join("");
    fill(); lucide.createIcons();
  }
  function fill() {
    document.querySelectorAll("[data-path]").forEach((i) => { i.value = get(state, i.dataset.path) ?? ""; });
    document.querySelectorAll("[data-prev]").forEach((i) => { const v = get(state, i.dataset.prev); i.src = v ? src(v) : ""; i.style.visibility = v ? "visible" : "hidden"; });
    thumbs();
  }
  function thumbs() {
    const box = document.querySelector("[data-thumbs]"); if (!box) return;
    const a = state.hero.thumbnails;
    box.innerHTML = a.map((u, i) => `<div class="thumb-row"><img src="${esc(src(u))}" alt=""><input class="input-control" data-ti="${i}" value="${esc(u)}"><label class="btn btn-sm btn-upload"><i data-lucide="upload-cloud"></i><span>Ganti</span><input type="file" accept="image/*" hidden data-tu="${i}"></label><button type="button" class="btn btn-danger-soft btn-sm" data-td="${i}" ${a.length <= 1 ? "disabled" : ""}><i data-lucide="trash-2"></i></button></div>`).join("");
    document.querySelector("[data-addthumb]").style.display = a.length >= 5 ? "none" : "";
    lucide.createIcons({ root: box });
  }
  async function pick(file, mode, apply) {
    if (!file) return; toast("Mengupload gambar...");
    try { apply(await upload(file, mode)); mark(true); toast("Gambar ter-upload. Klik Simpan Perubahan."); } catch (e) { toast("Upload gagal: " + (e.message || e), "danger"); }
  }
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.path) { set(state, t.dataset.path, t.type === "number" ? Number(t.value) || 0 : t.value); mark(true); const p = document.querySelector(`[data-prev="${t.dataset.path}"]`); if (p) { p.src = src(t.value); p.style.visibility = t.value ? "visible" : "hidden"; } }
    else if (t.dataset.ti) { state.hero.thumbnails[t.dataset.ti] = t.value; mark(true); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target, f = t.files && t.files[0];
    if (t.dataset.up) pick(f, t.dataset.mode, (u) => { set(state, t.dataset.up, u); fill(); });
    else if (t.dataset.tu !== undefined) pick(f, "thumb", (u) => { state.hero.thumbnails[t.dataset.tu] = u; thumbs(); });
    if (t.type === "file") t.value = "";
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tab) { document.querySelectorAll(".nav-tab-btn").forEach((x) => x.classList.toggle("active", x === b)); document.querySelectorAll(".tab-content-panel").forEach((p) => p.classList.toggle("active", p.id === "p-" + b.dataset.tab)); }
    if (b.dataset.td !== undefined) { state.hero.thumbnails.splice(b.dataset.td, 1); thumbs(); mark(true); }
    if (b.dataset.addthumb !== undefined) { state.hero.thumbnails.push(""); thumbs(); mark(true); }
  });
  async function save() {
    const btn = $("#save-all-btn"); btn.disabled = true;
    state.hero.thumbnails = state.hero.thumbnails.filter(Boolean);
    const { error } = await sb.from(CFG.table || "site_content").upsert({ id: CFG.rowId || "main", data: state }, { onConflict: "id" });
    btn.disabled = false;
    if (error) return toast("Gagal menyimpan: " + error.message, "danger");
    mark(false); fill(); toast("Tersimpan! Website sudah diperbarui.");
  }
  $("#save-all-btn").addEventListener("click", save);

  async function load() {
    const { data, error } = await sb.from(CFG.table || "site_content").select("data").eq("id", CFG.rowId || "main").maybeSingle();
    if (error) toast("Gagal memuat data: " + error.message, "danger");
    if (data && data.data) merge(state, data.data);
    build(); mark(false);
  }
  /* Login */
  const gate = $("#admin-auth-gate"), form = $("#admin-login-form"), errBox = $("#admin-login-error");
  const err = (m) => { errBox.textContent = m || ""; errBox.classList.toggle("hidden", !m); };
  function showApp(session) {
    document.body.classList.remove("auth-locked"); gate.classList.add("hidden");
    $("#admin-user-email").textContent = session.user.email; $("#admin-user-pill").classList.remove("hidden"); $("#admin-logout-btn").classList.remove("hidden");
    load();
  }
  function showLogin(msg) { document.body.classList.add("auth-locked"); gate.classList.remove("hidden"); $("#admin-auth-loading").classList.add("hidden"); form.classList.remove("hidden"); err(msg); }
  document.addEventListener("DOMContentLoaded", async () => {
    lucide.createIcons();
    if (!CFG.url || !CFG.key) return showLogin("Supabase belum diisi di config.js (url dan key).");
    sb = supabase.createClient(CFG.url, CFG.key);
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); err(""); const b = $("#admin-login-submit"); b.disabled = true;
      const { data, error } = await sb.auth.signInWithPassword({ email: $("#admin-login-email").value.trim(), password: $("#admin-login-password").value });
      b.disabled = false; $("#admin-login-password").value = "";
      if (error) return err("Email atau sandi salah.");
      showApp(data.session);
    });
    $("#admin-logout-btn").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
    const { data } = await sb.auth.getSession();
    data.session ? showApp(data.session) : showLogin();
  });
})();
