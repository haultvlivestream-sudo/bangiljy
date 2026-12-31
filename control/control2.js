(() => {
  const CFG = (window.IHYA_CONFIG || {}).supabase || {};
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  let sb, items = [], meta = {}, slots = null, filter = "all", pollT = null;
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
    el.innerHTML = `<div class="rc-head" role="button" tabindex="0" aria-expanded="false"><h3>${esc(it.title || it.name)}</h3><span class="rc-state"></span></div><div class="rc-body" hidden><p class="rc-file">${esc(it.file)}</p><p class="rc-meta"></p><div class="rc-runs"></div><div class="rc-fields">${it.inputs.map(fieldHtml).join("")}</div><div class="rc-actions"><button class="btn btn-primary" data-start><i data-lucide="play"></i><span>Mulai Live</span></button><a class="btn btn-secondary" data-gh target="_blank" rel="noopener noreferrer" title="Buka di GitHub"><i data-lucide="external-link"></i></a></div></div>`;
    const head = el.querySelector(".rc-head"), body = el.querySelector(".rc-body");
    const toggle = () => { body.hidden = !body.hidden; head.setAttribute("aria-expanded", String(!body.hidden)); };
    head.addEventListener("click", toggle);
    head.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    return el;
  }
  const stateOf = (it) => (!it.run ? "none" : it.run.active ? "on" : "off");
  function paint(el, it) {
    el.querySelector("h3").textContent = it.title || it.name;
    const st = stateOf(it), r = it.run, s = el.querySelector(".rc-state");
    s.className = "rc-state " + st;
    s.textContent = st === "on" ? "SEDANG AKTIF" : st === "none" ? "BELUM PERNAH JALAN" : "SELESAI" + (r.conclusion === "failure" ? " · GAGAL" : r.conclusion === "cancelled" ? " · DIHENTIKAN" : "");
    const runs = it.actives || [];
    if (runs.length > 1) s.textContent = runs.length + " LIVE AKTIF";
    el.querySelector(".rc-meta").innerHTML = st === "none" ? "Belum ada riwayat jalan."
      : st === "on" ? "" : `Mulai: ${esc(fmt(r.startedAt))}<br>Selesai: ${esc(fmt(r.updatedAt))} · Durasi ${dur(new Date(r.updatedAt) - new Date(r.startedAt))}`;
    // Satu baris per live yang sedang jalan, masing-masing bisa dihentikan sendiri
    el.querySelector(".rc-runs").innerHTML = runs.map((x) => `<div class="rc-run"><p class="rc-meta"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Live #${esc(x.number)}</a><br>Mulai: ${esc(fmt(x.startedAt))}<br>Berjalan: <b class="elapsed" data-s="${esc(x.startedAt)}">${dur(Date.now() - new Date(x.startedAt))}</b></p><button type="button" class="btn btn-danger-soft btn-sm" data-stop data-run="${esc(x.id)}" data-no="${esc(x.number)}">Berhenti</button></div>`).join("");
    el.querySelector("[data-start] span").textContent = runs.length ? "Mulai Live Lagi" : "Mulai Live";
    const g = el.querySelector("[data-gh]"); if (r) g.href = r.url; else g.style.display = "none";
    el.dataset.st = st;
  }
  // Hanya script yang dipilih sendiri di Atur Script yang tampil, sesuai urutan barisnya
  const view = () => (slots || []).map((sl) => { const it = items.find((i) => i.file === sl.file); return it ? { ...it, title: (sl.title || "").trim() || it.name } : null; }).filter(Boolean);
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
    try { const { data } = await sb.from(TABLE()).select("data").eq("id", "control").maybeSingle(); const d = data && data.data, hide = (d && d.hidden) || []; slots = d && Array.isArray(d.slots) ? d.slots.filter((x) => !hide.includes(x.file)) : null; } catch (e) {}
  }
  // Satu baris = satu kartu script: nama bebas + file .yml pilihan
  function slotRow(sl = {}) {
    const row = document.createElement("div"); row.className = "ss-item";
    const opts = items.map((i) => `<option value="${esc(i.file)}" ${i.file === sl.file ? "selected" : ""}>${esc(i.file)}</option>`).join("");
    row.innerHTML = `<input class="input-control" data-st maxlength="60" placeholder="Nama (mis. LIVE FIX AGUSTUS)" aria-label="Nama kartu" value="${esc(sl.title || "")}"><button type="button" class="btn btn-danger-soft btn-sm" data-srm aria-label="Hapus baris">Hapus</button><select class="input-control" data-sf aria-label="File .yml"><option value="">Pilih file .yml...</option>${opts}</select><button type="button" class="btn btn-secondary btn-sm" data-smove="-1">↑ Naik</button><button type="button" class="btn btn-secondary btn-sm" data-smove="1">↓ Turun</button>`;
    return row;
  }
  function openSettings() {
    const box = $("#settings");
    box.innerHTML = `<h3 style="margin:0 0 10px">Token GitHub</h3><p style="margin:0 0 8px;font-size:13px;opacity:.75">Tempel token <b>github_pat_...</b> di sini lalu Simpan. Disimpan terkunci di Supabase (hanya admin yang bisa membaca). Kosongkan jika tidak ingin mengganti.</p><div class="ss-row" style="grid-template-columns:1fr"><input class="input-control" id="ss-token" type="password" autocomplete="off" placeholder="github_pat_..."></div><h3 style="margin:18px 0 4px">Atur Script Live</h3><p style="margin:0 0 14px;font-size:13px;opacity:.75">Tekan + Tambah, beri nama, pilih file .yml, lalu Simpan. Hanya yang ada di daftar ini yang tampil.</p><div id="ss-list"></div><button type="button" class="btn btn-secondary" id="ss-add" style="width:100%;margin-bottom:12px">+ Tambah</button><div class="rc-actions"><button class="btn btn-primary" id="ss-save"><i data-lucide="check"></i><span>Simpan</span></button><button class="btn btn-secondary" id="ss-cancel"><span>Batal</span></button></div>`;
    box.querySelector("#ss-list").append(...(slots && slots.length ? slots : [{}]).map(slotRow));
    box.hidden = false; lucide.createIcons({ root: box }); box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function saveSettings(reset) {
    const box = $("#settings"), next = [], used = new Set();
    for (const row of box.querySelectorAll(".ss-item")) {
      const file = row.querySelector("[data-sf]").value, title = row.querySelector("[data-st]").value.trim();
      if (!file) { if (title) return toast(`"${title}" belum dipilih file .yml-nya.`, "danger"); continue; }
      if (used.has(file)) return toast(`File ${file} dipilih dua kali.`, "danger");
      used.add(file); next.push({ file, title });
    }
    const tk = box.querySelector("#ss-token"), tokenNew = !reset && tk && tk.value.trim();
    if (tokenNew) {
      const r2 = await sb.from("control_secrets").upsert({ id: "github", data: { token: tk.value.trim() } }, { onConflict: "id" });
      if (r2.error) return toast("Gagal menyimpan token: " + r2.error.message, "danger");
      tk.value = "";
    }
    if (items.length) {
      const { error } = await sb.from(TABLE()).upsert({ id: "control", data: { slots: next } }, { onConflict: "id" });
      if (error) return toast("Gagal menyimpan: " + error.message, "danger");
      slots = next;
    }
    box.hidden = true; render(); openSched(); if (tokenNew) { toast("Token tersimpan. Memuat daftar script..."); return load(false); }
    toast(reset ? "Dikembalikan ke mode otomatis." : "Pengaturan tersimpan.");
  }
  const applyFilter = () => document.querySelectorAll(".run-card").forEach((c) => (c.hidden = !(filter === "all" || c.dataset.st === filter || (filter === "off" && c.dataset.st === "none"))));
  async function load(quiet) {
    try { const d = await api("list"); items = d.items; meta = { repo: d.repo, branch: d.branch }; $("#repo-label").textContent = `${d.repo} · cabang ${d.branch}`; render(); if (!$("#sch-wf")) openSched(); }
    catch (e) { if (!quiet) $("#grid").innerHTML = `<div class="ctl-empty"></div>`, ($("#grid .ctl-empty").textContent = "Gagal memuat: " + e.message); else toast(e.message, "danger"); }
  }
  const burst = () => [3000, 7000, 12000, 20000].forEach((t) => setTimeout(() => load(true), t));
  document.addEventListener("click", async (e) => {
    if (e.target.closest("#ss-add")) { const row = slotRow(); $("#ss-list").append(row); row.querySelector("[data-st]").focus(); return; }
    const mv = e.target.closest("[data-smove]");
    if (mv) {
      const row = mv.closest(".ss-item"), other = mv.dataset.smove === "-1" ? row.previousElementSibling : row.nextElementSibling;
      if (other) { mv.dataset.smove === "-1" ? other.before(row) : other.after(row); mv.focus(); }
      return;
    }
    const rm = e.target.closest("[data-srm]"); if (rm) { rm.closest(".ss-item").remove(); return; }
    if (e.target.closest("#ss-save")) return saveSettings(false);
    if (e.target.closest("#ss-reset")) return saveSettings(true);
    if (e.target.closest("#ss-cancel")) { $("#settings").hidden = true; return; }
    if (e.target.closest("#sch-add")) return addSched();
    const sd = e.target.closest("[data-sdel]"); if (sd) return delSched(sd.dataset.sdel, sd.dataset.pending === "1");
    const f = e.target.closest("[data-f]"); if (f) { filter = f.dataset.f; render(); return; }
    const b = e.target.closest("button[data-start],button[data-stop]"); if (!b) return;
    const card = b.closest(".run-card"), it = view().find((i) => String(i.id) === card.dataset.id);
    if (b.hasAttribute("data-start")) {
      const inputs = {}; let miss = null;
      card.querySelectorAll("[data-in]").forEach((x) => { inputs[x.dataset.in] = x.value.trim(); if (x.dataset.req === "1" && !x.value.trim()) miss = miss || x; });
      if (miss) { miss.focus(); return toast("Isi dulu kolom yang wajib (bertanda *).", "danger"); }
      b.disabled = true;
      try { await api("start", { workflowId: it.id, inputs }); b.disabled = false; toast(it.title + ": perintah live dikirim, menunggu GitHub memulai..."); card.querySelectorAll('input[type="password"]').forEach((x) => (x.value = "")); burst(); }
      catch (err) { toast("Gagal memulai: " + err.message, "danger"); b.disabled = false; }
    } else {
      if (!confirm(`Hentikan live "${it.title}" #${b.dataset.no} sekarang?`)) return;
      b.disabled = true;
      try { await api("stop", { runId: b.dataset.run }); toast(it.title + ": perintah berhenti dikirim."); burst(); }
      catch (err) { toast("Gagal menghentikan: " + err.message, "danger"); b.disabled = false; }
    }
  });
  setInterval(() => document.querySelectorAll(".elapsed").forEach((x) => (x.textContent = dur(Date.now() - new Date(x.dataset.s)))), 1000);
  /* ===== Jadwal Live otomatis (dijalankan oleh penjadwal Supabase pg_cron, lihat live-scheduler.sql) ===== */
  const pad = (n) => String(n).padStart(2, "0");
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const LAST = { dikirim: "dikirim...", berhasil: "berhasil", gagal: "gagal", terlewat: "terlewat" };
  const polaText = (r) => { const j = String(r.jam_wib || "").slice(0, 5); return r.pola === "mingguan" ? `Setiap hari ${HARI[r.hari_minggu]}, ${j} WIB` : r.pola === "berkala" ? `Setiap ${r.tiap_n_hari} hari sekali, ${j} WIB` : r.pola === "bulanan" ? `Setiap tanggal ${r.tgl_bulan}, ${j} WIB` : ""; };
  const ST = { menunggu: ["MENUNGGU", "off"], dikirim: ["DIKIRIM...", "off"], berhasil: ["BERHASIL DIJALANKAN", "on"], gagal: ["GAGAL", "bad"], terlewat: ["TERLEWAT", "none"] };
  function injectSched() {
    const st = document.createElement("style");
    st.textContent = ".sch-grid{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}.sch-grid label{font-size:12px;opacity:.75;display:block;margin-bottom:3px}.sch-time{display:grid;grid-template-columns:1fr 1fr;gap:8px;grid-column:span 1}.sch-row{display:flex;gap:12px;align-items:center;justify-content:space-between;border:1px solid var(--border-color,#3a331c);border-radius:12px;padding:10px 12px;margin-bottom:8px}.sch-when{font-size:12px;opacity:.75}.sch-err{font-size:11px;color:#ff9b9b}.sch-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.sch-grid2 .wf{grid-column:span 2}.sch-c[hidden]{display:none}.sch-grid2 label{font-size:12px;opacity:.75;display:block;margin-bottom:3px}.sch-pola{font-size:12px;color:var(--gold-bright,#f2c977)}.rc-state.bad{color:#ff8080;background:rgba(255,128,128,.12)}@media(max-width:700px){.sch-grid{grid-template-columns:1fr}.sch-time{grid-column:auto}}";
    document.head.append(st);
    const b = document.createElement("button"); b.type = "button"; b.className = "btn btn-secondary"; b.id = "sched-btn";
    b.innerHTML = '<i data-lucide="calendar-clock"></i><span>Jadwal Live</span>';
    $("#settings-btn").before(b);
    const sec = document.createElement("section"); sec.className = "ctl-settings"; sec.id = "sched"; sec.innerHTML = '<h3 style="margin:0 0 4px">Jadwal Live Otomatis</h3><p style="margin:0;font-size:13px;opacity:.75">Memuat daftar script...</p>';
    $("#settings").after(sec);
    b.addEventListener("click", () => sec.scrollIntoView({ behavior: "smooth", block: "start" }));
    sec.addEventListener("change", (e) => { if (e.target.id === "sch-wf") schedFields(); if (e.target.id === "sch-pola") setPola(); });
    lucide.createIcons({ root: b });
  }
  function schedFields() {
    const sec = $("#sched"), sel = sec.querySelector("#sch-wf"), it = view().find((x) => String(x.id) === (sel && sel.value));
    sec.querySelector("#sch-fields").innerHTML = it ? it.inputs.map(fieldHtml).join("") : "";
  }
  function setPola() {
    const sec = $("#sched"), p = sec.querySelector("#sch-pola").value;
    sec.querySelectorAll("[data-p]").forEach((el) => (el.hidden = !el.dataset.p.split(" ").includes(p)));
    sec.querySelector("#sch-date-l").textContent = p === "berkala" ? "Mulai tanggal" : "Tanggal";
  }
  function openSched() {
    const sec = $("#sched"), v = view(), t = new Date(Date.now() + 86400000), d = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
    const opt = (n, sel) => Array.from({ length: n }, (_, i) => `<option value="${pad(i)}" ${i === sel ? "selected" : ""}>${pad(i)}</option>`).join("");
    const hari = [1, 2, 3, 4, 5, 6, 0].map((i) => `<option value="${i}" ${i === 4 ? "selected" : ""}>${HARI[i]}</option>`).join("");
    sec.innerHTML = `<h3 style="margin:0 0 4px">Jadwal Live Otomatis</h3><p style="margin:0 0 14px;font-size:13px;opacity:.75">Pilih script, isi link dan key, lalu atur waktunya (WIB). Bisa sekali saja, mingguan, setiap N hari, atau bulanan. Live dijalankan otomatis di menit itu, walau halaman ini ditutup. Untuk jadwal berulang, key tetap tersimpan terkunci di database sampai jadwalnya dihapus.</p>
      <div class="sch-grid2">
        <div class="sch-c wf"><label>Script live</label><select id="sch-wf" class="input-control">${v.map((x) => `<option value="${x.id}">${esc(x.title)} (${esc(x.file)})</option>`).join("")}</select></div>
        <div class="sch-c"><label>Pola jadwal</label><select id="sch-pola" class="input-control"><option value="sekali">Sekali saja</option><option value="mingguan">Mingguan</option><option value="berkala">Setiap N hari sekali</option><option value="bulanan">Bulanan</option></select></div>
        <div class="sch-c" data-p="sekali berkala"><label id="sch-date-l">Tanggal</label><input id="sch-date" type="date" class="input-control" value="${d}"></div>
        <div class="sch-c" data-p="mingguan"><label>Setiap hari</label><select id="sch-dow" class="input-control">${hari}</select></div>
        <div class="sch-c" data-p="berkala"><label>Setiap (hari)</label><input id="sch-n" type="number" min="1" max="365" value="6" class="input-control"></div>
        <div class="sch-c" data-p="bulanan"><label>Setiap tanggal (1-31)</label><input id="sch-dom" type="number" min="1" max="31" value="29" class="input-control"></div>
        <div class="sch-c"><label>Jam</label><select id="sch-h" class="input-control">${opt(24, 5)}</select></div>
        <div class="sch-c"><label>Menit</label><select id="sch-m" class="input-control">${opt(60, 0)}</select></div>
      </div>
      <div class="rc-fields" id="sch-fields" style="margin-top:12px"></div>
      <div class="rc-actions"><button class="btn btn-primary" id="sch-add"><i data-lucide="calendar-plus"></i><span>Jadwalkan</span></button></div>
      <h3 style="margin:18px 0 8px">Daftar Jadwal</h3><div id="sch-list"><div class="ctl-empty">Memuat...</div></div>`;
    setPola(); schedFields(); lucide.createIcons({ root: sec }); loadSched();
  }
  async function loadSched() {
    const box = $("#sch-list"); if (!box) return;
    let { data, error } = await sb.from("live_schedules").select("id,title,run_at,status,error,pola,hari_minggu,tiap_n_hari,tgl_bulan,jam_wib,last_status").order("run_at", { ascending: true }).limit(100);
    if (error && /column|pola|hari_minggu/.test(error.message)) ({ data, error } = await sb.from("live_schedules").select("id,title,run_at,status,error").order("run_at", { ascending: true }).limit(100));
    if (error) { box.innerHTML = `<div class="ctl-empty"></div>`; box.firstChild.textContent = /does not exist|42P01/.test(error.message + error.code) ? "Tabel jadwal belum ada. Jalankan live-scheduler.sql di Supabase (SQL Editor) dulu." : "Gagal memuat jadwal: " + error.message; return; }
    const rec = (r) => r.pola && r.pola !== "sekali";
    const rows = data.filter((r) => rec(r) || r.status === "menunggu" || Date.now() - new Date(r.run_at) < 2 * 86400000);
    box.innerHTML = rows.length ? rows.map((r) => {
      const [l, cl] = rec(r) ? ["BERULANG · AKTIF", "on"] : ST[r.status] || [r.status, "none"], act = rec(r) || r.status === "menunggu";
      return `<div class="sch-row"><div><b>${esc(r.title || "Live")}</b>${rec(r) ? `<br><span class="sch-pola">${esc(polaText(r))}</span>` : ""}<br><span class="sch-when">${rec(r) ? "Berikutnya: " : ""}${esc(fmt(r.run_at))}${rec(r) && r.last_status ? ` · Terakhir: ${esc(LAST[r.last_status] || r.last_status)}` : ""}</span>${r.error ? `<br><span class="sch-err">${esc(r.error)}</span>` : ""}</div><span class="rc-state ${cl}">${l}</span><button class="btn btn-danger-soft btn-sm" title="${act ? "Hentikan/batalkan" : "Hapus"}" data-sdel="${esc(r.id)}" data-pending="${act ? 1 : 0}"><i data-lucide="trash-2"></i></button></div>`;
    }).join("") : `<div class="ctl-empty">Belum ada jadwal.</div>`;
    lucide.createIcons({ root: box });
  }
  async function addSched() {
    const sec = $("#sched"), it = view().find((x) => String(x.id) === sec.querySelector("#sch-wf").value);
    if (!it) return toast("Pilih script live dulu.", "danger");
    const inputs = {}; let miss = null;
    sec.querySelectorAll("#sch-fields [data-in]").forEach((x) => { inputs[x.dataset.in] = x.value.trim(); if (x.dataset.req === "1" && !x.value.trim()) miss = miss || x; });
    if (miss) { miss.focus(); return toast("Isi dulu kolom yang wajib (bertanda *).", "danger"); }
    const pola = sec.querySelector("#sch-pola").value, hh = sec.querySelector("#sch-h").value, mm = sec.querySelector("#sch-m").value;
    const row = { repo: meta.repo, workflow_id: it.id, workflow_file: it.file, title: it.title, ref: meta.branch, inputs };
    if (pola !== "sekali") Object.assign(row, { pola, jam_wib: `${hh}:${mm}:00` });
    if (pola === "mingguan") { row.hari_minggu = Number(sec.querySelector("#sch-dow").value); row.run_at = new Date().toISOString(); }
    else if (pola === "bulanan") {
      const dom = Number(sec.querySelector("#sch-dom").value);
      if (!(dom >= 1 && dom <= 31)) return toast("Tanggal harus antara 1 sampai 31.", "danger");
      row.tgl_bulan = dom; row.run_at = new Date().toISOString();
    } else {
      const date = sec.querySelector("#sch-date").value; if (!date) return toast("Pilih tanggalnya dulu.", "danger");
      const when = new Date(`${date}T${hh}:${mm}:00+07:00`);
      if (isNaN(when) || when.getTime() < Date.now() + 60000) return toast("Waktu harus di masa depan (minimal 1 menit lagi).", "danger");
      row.run_at = when.toISOString();
      if (pola === "berkala") { const n = Number(sec.querySelector("#sch-n").value); if (!(n >= 1 && n <= 365)) return toast("Jumlah hari harus antara 1 sampai 365.", "danger"); row.tiap_n_hari = n; }
    }
    const b = $("#sch-add"); b.disabled = true;
    const { error } = await sb.from("live_schedules").insert(row);
    b.disabled = false;
    if (error) return toast(/pola|jam_wib|hari_minggu|column/.test(error.message) ? "Jalankan live-scheduler-berulang.sql di Supabase dulu untuk jadwal berulang." : "Gagal menjadwalkan: " + error.message, "danger");
    sec.querySelectorAll("#sch-fields input[type=password]").forEach((x) => (x.value = ""));
    toast(pola === "sekali" ? `Terjadwal: ${it.title}` : `Jadwal berulang dibuat: ${it.title}`); loadSched();
  }
  async function delSched(id, pending) {
    if (pending && !confirm("Batalkan jadwal live ini?")) return;
    const { error } = await sb.from("live_schedules").delete().eq("id", id);
    if (error) return toast("Gagal menghapus: " + error.message, "danger");
    toast(pending ? "Jadwal dibatalkan." : "Riwayat dihapus."); loadSched();
  }

  const gate = $("#admin-auth-gate"), form = $("#admin-login-form"), eb = $("#admin-login-error");
  const err = (m) => { eb.textContent = m || ""; eb.classList.toggle("hidden", !m); };
  function showApp(session) {
    document.body.classList.remove("auth-locked"); gate.classList.add("hidden");
    $("#admin-user-email").textContent = session.user.email; $("#admin-user-pill").classList.remove("hidden"); $("#admin-logout-btn").classList.remove("hidden");
    loadSlots().then(() => load(false));
    document.dispatchEvent(new CustomEvent("ihya:login", { detail: sb }));
    clearInterval(pollT); pollT = setInterval(() => { if (document.hidden) return; load(true); const sc = $("#sched"); if (sc && !sc.hidden) loadSched(); }, 10000);
  }
  function showLogin(m) { document.body.classList.add("auth-locked"); gate.classList.remove("hidden"); $("#admin-auth-loading").classList.add("hidden"); form.classList.remove("hidden"); err(m); }
  document.addEventListener("DOMContentLoaded", async () => {
    lucide.createIcons();
    if (!CFG.url || !CFG.key) return showLogin("Supabase belum diisi di config.js (url dan key).");
    sb = supabase.createClient(CFG.url, CFG.key);
    $("#reload-btn").addEventListener("click", () => load(false));
    $("#settings-btn").addEventListener("click", openSettings);
    injectSched();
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
