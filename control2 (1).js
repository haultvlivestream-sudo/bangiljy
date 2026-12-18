(() => {
  const CFG = (window.IHYA_CONFIG || {}).supabase || {};
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  let sb, items = [], slots = null, filter = "all", pollT = null;
  const fmt = (d) => (d ? new Date(d).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " WIB" : "-");
  const dur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":"); };
  function toast(msg, type = "success") {
    const t = document.createElement("div"); t.className = "toast " + type;
    t.innerHTML = `<i data-lucide="${type === "success" ? "check-circle" : "alert-circle"}"></i><span></span>`; t.lastChild.textContent = msg;
    $("#toast-container").append(t); lucide.createIcons({ root: t }); setTimeout(() => t.remove(), 4500);
  }
  async function api(action, body) {
    const { data } = await sb.auth.getSession();
    const r = await fetch("/api/control" + (body ? "" : "?action=" + action), {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (data.session ? data.session.access_token : ""), "x-sb-key": CFG.key },
      body: body ? JSON.stringify({ action, ...body }) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || j.error || "HTTP " + r.status);
    return j;
  }
  const secret = (n) => /key|token|secret|rahasia|sandi|pass/i.test(n);
  function fieldHtml(f) {
    const lab = `<label>${esc(f.description || f.name)}${f.required ? " *" : ""}</label>`, v = esc(f.default);
    if (f.options.length) return `<div>${lab}<select class="input-control" data-in="${esc(f.name)}">${f.options.map((o) => `<option ${o === f.default ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
    if (f.type === "boolean") return `<div>${lab}<select class="input-control" data-in="${esc(f.name)}"><option ${f.default === "true" ? "selected" : ""}>true</option><option ${f.default !== "true" ? "selected" : ""}>false</option></select></div>`;
    return `<div>${lab}<input class="input-control" ${secret(f.name) ? 'type="password" autocomplete="off"' : 'type="text"'} data-in="${esc(f.name)}" data-req="${f.required ? 1 : 0}" value="${v}" placeholder="${esc(f.name)}"></div>`;
  }
  function make(it) {
    const el = document.createElement("article"); el.className = "run-card"; el.dataset.id = it.id;
    el.innerHTML = `<div class="rc-head"><h3>${esc(it.title || it.name)}</h3><span class="rc-state"></span></div><p class="rc-file">${esc(it.file)}</p><p class="rc-meta"></p><div class="rc-fields">${it.inputs.map(fieldHtml).join("")}</div><div class="rc-actions"><button class="btn btn-primary" data-start><i data-lucide="play"></i><span>Mulai Live</span></button><button class="btn btn-danger-soft" data-stop><i data-lucide="square"></i><span>Berhenti</span></button><a class="btn btn-secondary" data-gh target="_blank" rel="noopener noreferrer" title="Buka di GitHub"><i data-lucide="external-link"></i></a></div>`;
    return el;
  }
  const stateOf = (it) => (!it.run ? "none" : it.run.active ? "on" : "off");
  function paint(el, it) {
    el.querySelector("h3").textContent = it.title || it.name;
    const st = stateOf(it), r = it.run, s = el.querySelector(".rc-state");
    s.className = "rc-state " + st;
    s.textContent = st === "on" ? "SEDANG AKTIF" : st === "none" ? "BELUM PERNAH JALAN" : "SELESAI" + (r.conclusion === "failure" ? " · GAGAL" : r.conclusion === "cancelled" ? " · DIHENTIKAN" : "");
    el.querySelector(".rc-meta").innerHTML = st === "none" ? "Belum ada riwayat jalan."
      : st === "on" ? `Mulai: ${esc(fmt(r.startedAt))}<br>Berjalan: <b class="elapsed" data-s="${esc(r.startedAt)}">${dur(Date.now() - new Date(r.startedAt))}</b>`
      : `Mulai: ${esc(fmt(r.startedAt))}<br>Selesai: ${esc(fmt(r.updatedAt))} · Durasi ${dur(new Date(r.updatedAt) - new Date(r.startedAt))}`;
    el.querySelector("[data-start]").disabled = st === "on";
    el.querySelector("[data-stop]").disabled = st !== "on";
    const g = el.querySelector("[data-gh]"); if (r) g.href = r.url; else g.style.display = "none";
    el.dataset.st = st;
  }
  const view = () => {
    if (!slots || !slots.length) return items.map((i) => ({ ...i, title: i.name }));
    return slots.map((sl) => { const it = items.find((i) => i.file === sl.file); return it ? { ...it, title: (sl.title || "").trim() || it.name } : null; }).filter(Boolean);
  };
  function render() {
    const grid = $("#grid"), v = view();
    if (!v.length) {
      grid.innerHTML = `<div class="ctl-empty">${items.length ? "Belum ada script yang dipilih. Klik tombol Atur Script di kanan atas." : "Belum ada workflow yang bisa dijalankan manual (workflow_dispatch) di repo ini."}</div>`;
    } else {
      grid.querySelector(".ctl-empty")?.remove();
      const ids = new Set(v.map((i) => String(i.id)));
      grid.querySelectorAll(".run-card").forEach((c) => !ids.has(c.dataset.id) && c.remove());
      v.forEach((it) => {
        let el = grid.querySelector(`.run-card[data-id="${it.id}"]`);
        if (!el) { el = make(it); lucide.createIcons({ root: el }); }
        paint(el, it); grid.append(el);
      });
    }
    const n = (f) => v.filter((i) => f === "all" || stateOf(i) === f).length;
    $("#filters").innerHTML = [["all", "Semua"], ["on", "Sedang Aktif"], ["off", "Selesai"]].map(([k, l]) => `<button data-f="${k}" class="${filter === k ? "active" : ""}">${l} (${n(k)})</button>`).join("");
    applyFilter();
  }
  const TABLE = () => CFG.table || "site_content";
  async function loadSlots() {
    try { const { data } = await sb.from(TABLE()).select("data").eq("id", "control").maybeSingle(); slots = data && data.data && Array.isArray(data.data.slots) ? data.data.slots : null; } catch (e) {}
  }
  function openSettings() {
    const box = $("#settings"), cur = slots && slots.length ? slots : items.slice(0, 15).map((i) => ({ file: i.file, title: i.name }));
    const opts = (sel) => `<option value="">— tidak dipakai —</option>` + items.map((i) => `<option value="${esc(i.file)}" ${i.file === sel ? "selected" : ""}>${esc(i.file)}</option>`).join("");
    box.innerHTML = `<h3 style="margin:0 0 10px">Token GitHub</h3><p style="margin:0 0 8px;font-size:13px;opacity:.75">Tempel token <b>github_pat_...</b> di sini lalu Simpan. Disimpan terkunci di Supabase (hanya admin yang bisa membaca). Kosongkan jika tidak ingin mengganti.</p><div class="ss-row" style="grid-template-columns:1fr"><input class="input-control" id="ss-token" type="password" autocomplete="off" placeholder="github_pat_..."></div><h3 style="margin:18px 0 4px">Atur Script Live</h3><p style="margin:0 0 14px;font-size:13px;opacity:.75">Untuk tiap slot (maksimal 15): beri judul dan pilih file .yml tujuannya. Judul kosong = memakai nama workflow. Slot "tidak dipakai" tidak ditampilkan.</p>`
      + Array.from({ length: 15 }, (_, n) => { const sl = cur[n] || {}; return `<div class="ss-row"><b>${n + 1}</b><input class="input-control" data-st="${n}" maxlength="60" placeholder="Judul (mis. Live Kajian Malam)" value="${esc(sl.title || "")}"><select class="input-control" data-sf="${n}">${opts(sl.file || "")}</select></div>`; }).join("")
      + `<div class="rc-actions"><button class="btn btn-primary" id="ss-save"><i data-lucide="check"></i><span>Simpan</span></button><button class="btn btn-secondary" id="ss-cancel"><span>Batal</span></button><button class="btn btn-danger-soft" id="ss-reset"><span>Kembalikan otomatis</span></button></div>`;
    box.hidden = false; lucide.createIcons({ root: box }); box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function saveSettings(reset) {
    const box = $("#settings"), next = [], used = new Set();
    if (!reset) for (let n = 0; n < 15; n++) {
      const f = box.querySelector(`[data-sf="${n}"]`).value, t = box.querySelector(`[data-st="${n}"]`).value.trim();
      if (!f) continue;
      if (used.has(f)) return toast(`File ${f} dipilih dua kali. Pilih file yang berbeda tiap slot.`, "danger");
      used.add(f); next.push({ file: f, title: t });
    }
    const tk = box.querySelector("#ss-token"), tokenNew = !reset && tk && tk.value.trim();
    if (tokenNew) {
      const r2 = await sb.from("control_secrets").upsert({ id: "github", data: { token: tk.value.trim() } }, { onConflict: "id" });
      if (r2.error) return toast("Gagal menyimpan token: " + r2.error.message, "danger");
      tk.value = "";
    }
    if (items.length || reset) {
      const { error } = await sb.from(TABLE()).upsert({ id: "control", data: { slots: next } }, { onConflict: "id" });
      if (error) return toast("Gagal menyimpan: " + error.message, "danger");
      slots = next.length ? next : null;
    }
    box.hidden = true; render(); if (tokenNew) { toast("Token tersimpan. Memuat daftar script..."); return load(false); }
    toast(reset ? "Dikembalikan ke mode otomatis." : "Pengaturan tersimpan.");
  }
  const applyFilter = () => document.querySelectorAll(".run-card").forEach((c) => (c.hidden = !(filter === "all" || c.dataset.st === filter || (filter === "off" && c.dataset.st === "none"))));
  async function load(quiet) {
    try { const d = await api("list"); items = d.items; $("#repo-label").textContent = `${d.repo} · cabang ${d.branch}`; render(); }
    catch (e) { if (!quiet) $("#grid").innerHTML = `<div class="ctl-empty"></div>`, ($("#grid .ctl-empty").textContent = "Gagal memuat: " + e.message); else toast(e.message, "danger"); }
  }
  const burst = () => [3000, 7000, 12000, 20000].forEach((t) => setTimeout(() => load(true), t));
  document.addEventListener("click", async (e) => {
    if (e.target.closest("#ss-save")) return saveSettings(false);
    if (e.target.closest("#ss-reset")) return saveSettings(true);
    if (e.target.closest("#ss-cancel")) { $("#settings").hidden = true; return; }
    const f = e.target.closest("[data-f]"); if (f) { filter = f.dataset.f; render(); return; }
    const b = e.target.closest("button[data-start],button[data-stop]"); if (!b) return;
    const card = b.closest(".run-card"), it = view().find((i) => String(i.id) === card.dataset.id);
    if (b.hasAttribute("data-start")) {
      const inputs = {}; let miss = null;
      card.querySelectorAll("[data-in]").forEach((x) => { inputs[x.dataset.in] = x.value.trim(); if (x.dataset.req === "1" && !x.value.trim()) miss = miss || x; });
      if (miss) { miss.focus(); return toast("Isi dulu kolom yang wajib (bertanda *).", "danger"); }
      b.disabled = true;
      try { await api("start", { workflowId: it.id, inputs }); toast(it.title + ": perintah live dikirim, menunggu GitHub memulai..."); card.querySelectorAll('input[type="password"]').forEach((x) => (x.value = "")); burst(); }
      catch (err) { toast("Gagal memulai: " + err.message, "danger"); b.disabled = false; }
    } else {
      if (!it.run || !confirm(`Hentikan live "${it.title}" sekarang?`)) return;
      b.disabled = true;
      try { await api("stop", { runId: it.run.id }); toast(it.title + ": perintah berhenti dikirim."); burst(); }
      catch (err) { toast("Gagal menghentikan: " + err.message, "danger"); b.disabled = false; }
    }
  });
  setInterval(() => document.querySelectorAll(".elapsed").forEach((x) => (x.textContent = dur(Date.now() - new Date(x.dataset.s)))), 1000);
  const gate = $("#admin-auth-gate"), form = $("#admin-login-form"), eb = $("#admin-login-error");
  const err = (m) => { eb.textContent = m || ""; eb.classList.toggle("hidden", !m); };
  function showApp(session) {
    document.body.classList.remove("auth-locked"); gate.classList.add("hidden");
    $("#admin-user-email").textContent = session.user.email; $("#admin-user-pill").classList.remove("hidden"); $("#admin-logout-btn").classList.remove("hidden");
    loadSlots().then(() => load(false)); clearInterval(pollT); pollT = setInterval(() => !document.hidden && load(true), 10000);
  }
  function showLogin(m) { document.body.classList.add("auth-locked"); gate.classList.remove("hidden"); $("#admin-auth-loading").classList.add("hidden"); form.classList.remove("hidden"); err(m); }
  document.addEventListener("DOMContentLoaded", async () => {
    lucide.createIcons();
    if (!CFG.url || !CFG.key) return showLogin("Supabase belum diisi di config.js (url dan key).");
    sb = supabase.createClient(CFG.url, CFG.key);
    $("#reload-btn").addEventListener("click", () => load(false));
    $("#settings-btn").addEventListener("click", openSettings);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); err(""); const b = $("#admin-login-submit"); b.disabled = true;
      const { data, error } = await sb.auth.signInWithPassword({ email: $("#admin-login-email").value.trim(), password: $("#admin-login-password").value });
      b.disabled = false; $("#admin-login-password").value = "";
      if (error) return err("Email atau sandi salah."); showApp(data.session);
    });
    $("#admin-logout-btn").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
    const { data } = await sb.auth.getSession(); data.session ? showApp(data.session) : showLogin();
  });
})();
