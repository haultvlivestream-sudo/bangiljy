// Jadwal Live Instagram di /control. Mulai otomatis begitu video dari software masuk.
(() => {
  let sb, rows = [], timer = null, openId = "", editing = null, tick = 0, busy = false;
  const info = {}; // status terakhir dari Instagram per jadwal
  const TABLE = "ig_jadwal_live";

  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(Boolean));
    return node;
  }
  function toast(msg, type = "success") {
    const t = el("div", { className: "toast " + type }, el("span", { textContent: msg }));
    (document.querySelector("dialog[open]") || document.querySelector("#toast-container")).append(t);
    setTimeout(() => t.remove(), 7000);
  }
  function button(text, fn, cls = "btn-secondary") {
    const b = el("button", { type: "button", className: "btn " + cls, textContent: text });
    b.onclick = async () => {
      b.disabled = true;
      try { await fn(); } catch (e) { toast(e.message, "danger"); }
      b.disabled = false;
    };
    return b;
  }
  const check = ({ error }) => { if (error) throw new Error(error.message); };
  async function call(action, id) {
    const { data, error } = await sb.functions.invoke("ig-jadwal-live", { body: { action, id } });
    if (error) {
      const detail = await error.context?.json?.().catch(() => null);
      throw new Error(detail?.error ?? error.message);
    }
    return data;
  }
  const wib = (iso) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
  const toInput = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 16) : "");

  const grid = el("div", { className: "fbl-grid" });
  const panel = el("section", { className: "fbl-panel", hidden: true },
    el("h3", { className: "fbl-title" }, el("span", { className: "fbl-logo igl-logo", textContent: "IG" }), "Live Instagram"), grid);

  const close = (d) => el("button", { type: "button", className: "btn btn-secondary btn-sm", textContent: "Tutup", onclick: () => d.close() });
  const dialog = el("dialog", { className: "fbl-dialog" });
  const heading = el("h3", { textContent: "Jadwal live Instagram" });
  const form = el("form", { className: "fbl-form" });
  form.innerHTML = `
    <label>Judul live<input class="input-control" name="title" maxlength="254" required></label>
    <label>Waktu rencana (WIB, opsional)<input class="input-control" type="datetime-local" name="scheduled_at"></label>
    <label class="ytl-check"><input type="checkbox" name="practice">Mode latihan (cuma kamu yang lihat)</label>
    <p class="fbl-note">Video harus tegak 720x1280. Durasi 1 jam, atau 4 jam kalau akunmu memenuhi syarat. Ambil key paling cepat 4 jam sebelum acara.</p>
    <p class="fbl-error" role="alert"></p>
    <div class="fbl-actions">
      <button type="submit" class="btn btn-secondary" value="save">Simpan dulu</button>
      <button type="submit" class="btn btn-primary" value="prepare">Simpan &amp; ambil key</button>
    </div>`;
  dialog.append(el("div", { className: "fbl-head" }, heading, close(dialog)), form);
  const body = el("div", { className: "fbl-detail" });
  const detail = el("dialog", { className: "fbl-dialog" });
  detail.append(el("div", { className: "fbl-head" }, el("h3", { textContent: "Detail live Instagram" }), close(detail)), body);
  detail.onclose = () => { openId = ""; body.replaceChildren(); };

  function openDialog(row) {
    if (!sb) return;
    editing = row || null;
    form.reset();
    form.querySelector(".fbl-error").textContent = "";
    if (row) {
      form.elements.title.value = row.title;
      form.elements.scheduled_at.value = toInput(row.scheduled_at);
      form.elements.practice.checked = row.practice;
    }
    heading.textContent = row ? "Ubah jadwal Instagram" : "Jadwal live Instagram";
    dialog.showModal();
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const prepare = e.submitter?.value === "prepare";
    const title = form.elements.title.value.trim();
    if (!title) return;
    const at = form.elements.scheduled_at.value;
    const v = { title, practice: form.elements.practice.checked, scheduled_at: at ? new Date(at + "+07:00").toISOString() : null };
    const buttons = form.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    try {
      const q = editing ? sb.from(TABLE).update(v).eq("id", editing.id) : sb.from(TABLE).insert(v);
      const { data, error } = await q.select("id").single();
      check({ error });
      dialog.close();
      if (prepare) await call("prepare", data.id);
      toast(prepare ? "Key siap. Buka detailnya, lalu salin ke software." : "Jadwal tersimpan.");
    } catch (err) {
      if (dialog.open) form.querySelector(".fbl-error").textContent = err.message;
      else toast(err.message, "danger");
    }
    buttons.forEach((b) => (b.disabled = false));
    await load();
  };

  function keyRow(label, value, secret) {
    const input = el("input", { className: "input-control", readOnly: true, value: value || "", type: secret ? "password" : "text" });
    input.setAttribute("aria-label", label);
    const show = secret ? button("Lihat", () => { input.type = input.type === "password" ? "text" : "password"; }, "btn-secondary btn-sm") : el("i");
    const copy = button("Salin", async () => { await navigator.clipboard.writeText(input.value); toast(label + " disalin."); }, "btn-secondary btn-sm");
    return el("div", { className: "fbl-key" }, el("span", { textContent: label }), input, show, copy);
  }
  const removeRow = async (id) => { check(await sb.from(TABLE).delete().eq("id", id)); detail.close(); await load(); };

  async function renew(r) {
    if (!confirm("Buat key baru? Key lama tidak bisa dipakai lagi.")) return;
    const { title, practice, scheduled_at } = r;
    const { data, error } = await sb.from(TABLE).insert({ title, practice, scheduled_at }).select("id").single();
    check({ error });
    try { await call("prepare", data.id); }
    catch (e) { await sb.from(TABLE).delete().eq("id", data.id); throw e; }
    try { await call("end", r.id); } catch (e) { /* siaran lama mungkin sudah hangus */ }
    check(await sb.from(TABLE).delete().eq("id", r.id));
    openId = String(data.id);
    await load();
    toast("Key baru siap, ganti juga di software.");
  }

  function badge(r) {
    const s = info[r.id] || {};
    if (r.status === "draft") return ["DRAF", ""];
    if (r.status === "ended") return ["SELESAI", ""];
    if (r.status === "live") return s.state === "INTERRUPTED" ? ["SINYAL TERPUTUS", "wait"] : ["SEDANG TAYANG", "live"];
    return s.receiving ? ["VIDEO MASUK, MEMULAI…", "wait"] : ["MENUNGGU SINYAL", "wait"];
  }
  function card(r) {
    const s = info[r.id] || {};
    const [text, cls] = badge(r);
    const actions = el("div", { className: "fbl-actions" });
    const box = el("article", { className: "fbl-card " + (cls === "live" ? "live" : "") },
      el("span", { className: "fbl-badge " + cls, textContent: text }),
      el("h4", { textContent: r.title }),
      r.practice && el("p", { className: "fbl-sub", textContent: "Mode latihan" }),
      r.scheduled_at && el("p", { className: "fbl-sub", textContent: "Rencana: " + wib(r.scheduled_at) }));

    if (r.status === "draft") {
      actions.append(
        button("Ambil key", async () => { await call("prepare", r.id); await load(); }, "btn-primary"),
        button("Ubah", () => { detail.close(); openDialog(r); }),
        button("Hapus", async () => { if (confirm("Hapus jadwal ini?")) await removeRow(r.id); }, "btn-danger-soft"));
    } else if (r.status === "ended") {
      actions.append(button("Hapus dari daftar", () => removeRow(r.id), "btn-danger-soft"));
    } else {
      box.append(keyRow("Server", r.rtmp_server), keyRow("Stream Key", r.stream_key, true));
      if (r.status === "ready") {
        const expiry = window.ihyaExpiry?.(r.key_at, 4);
        if (expiry) box.append(expiry);
        actions.append(button("Key baru", () => renew(r)));
      }
      if (s.width && (s.width !== 720 || s.height !== 1280)) {
        box.append(el("p", { className: "fbl-error", textContent: `Ukuran video ${s.width}x${s.height}. Seharusnya 720x1280.` }));
      }
      if (r.status === "ready") {
        box.append(el("p", { className: "fbl-note", textContent: "Mulai otomatis aktif. Cukup mulai streaming dari software, halaman ini boleh ditutup." }));
        actions.append(button("Mulai sekarang", async () => { await call("golive", r.id); await load(); }, "btn-primary"));
      }
      if (s.url) actions.append(el("a", { className: "btn btn-secondary", href: s.url, target: "_blank", rel: "noopener", textContent: "Lihat di Instagram" }));
      actions.append(button(r.status === "live" ? "Akhiri live" : "Batalkan", async () => {
        if (!confirm(`${r.status === "live" ? "Akhiri" : "Batalkan"} live "${r.title}"?`)) return;
        try { await call("end", r.id); }
        catch (e) {
          if (!confirm(`Gagal di Instagram: ${e.message}\n\nHapus dari daftar ini saja?`)) return;
          return removeRow(r.id);
        }
        await load();
      }, "btn-danger-soft"));
    }
    box.append(actions);
    return box;
  }
  function tile(r) {
    const [text, cls] = badge(r);
    return el("button", { type: "button", className: "fbl-card fbl-tile " + (cls === "live" ? "live" : ""), onclick: () => { openId = r.id; renderDetail(); detail.showModal(); } },
      el("span", { className: "fbl-badge " + cls, textContent: text }),
      el("strong", { textContent: r.title }),
      r.scheduled_at && el("span", { className: "fbl-sub", textContent: wib(r.scheduled_at) }));
  }
  function renderDetail() {
    const r = rows.find((x) => String(x.id) === String(openId));
    if (!r) return detail.close();
    body.replaceChildren(card(r));
  }
  function render() {
    panel.hidden = !rows.length;
    grid.replaceChildren(...rows.map(tile));
    if (detail.open) renderDetail();
  }
  async function load(draw = true) {
    const { data, error } = await sb.from(TABLE).select("*").order("created_at", { ascending: false }).limit(30);
    // Tabel belum dibuat = fitur Instagram belum dipasang, cukup diam
    if (error) return;
    let kept = 0;
    rows = data.filter((r) => r.status !== "ended" || (Date.now() - new Date(r.ended_at || r.created_at) < 86400000 && ++kept <= 5));
    if (draw) render();
  }
  // Tiap 5 detik untuk yang menunggu sinyal, tiap 15 detik untuk yang sedang tayang
  async function poll() {
    if (busy) return;
    busy = true;
    const slow = tick++ % 3 === 0;
    let changed = false, reload = false;
    // Server bisa sudah memulai siaran sendiri, jadi daftar ikut disegarkan
    if (slow && rows.some((x) => x.status === "ready")) reload = true;
    for (const r of rows.filter((x) => x.status === "ready" || (x.status === "live" && slow))) {
      try {
        const s = await call("check", r.id);
        const prev = info[r.id];
        info[r.id] = s;
        if (!prev || ["state", "receiving", "width", "height", "url"].some((k) => prev[k] !== s[k])) changed = true;
        if (s.state && s.state !== "PREVIEW" && r.status === "ready") reload = true;
        if (s.state === "STOPPED" || s.state === "EXPIRED") reload = true;
        // Video benar-benar mengalir (heartbeat maju) baru dimulai
        if (r.status === "ready" && s.state === "PREVIEW" && s.ready && s.receiving && prev?.heartbeat && s.heartbeat !== prev.heartbeat) {
          await call("golive", r.id);
          toast(`"${r.title}" sekarang tayang di Instagram.`);
          reload = true;
        }
      } catch (e) {
        if (info[r.id]?.error !== e.message) toast("Instagram: " + e.message, "danger");
        info[r.id] = { ...info[r.id], error: e.message };
      }
    }
    const before = JSON.stringify(rows);
    if (reload) await load(false);
    if (changed || JSON.stringify(rows) !== before) render();
    busy = false;
  }

  function start(client) {
    if (sb) return;
    sb = client;
    document.querySelector("main.ctl-wrap").prepend(panel);
    document.body.append(dialog, detail);
    load();
    timer = setInterval(poll, 5000);
    sb.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      clearInterval(timer); detail.close(); detail.remove(); dialog.close(); dialog.remove(); panel.remove(); sb = null;
    });
  }
  document.addEventListener("ihya:login", (e) => start(e.detail));
  document.addEventListener("ihya:instagram", () => openDialog());
})();
