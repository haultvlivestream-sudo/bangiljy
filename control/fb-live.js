// Jadwal Live Facebook di /control. Terpisah dari control2.js; memakai sesi login yang sama.
(() => {
  let sb, rows = [], timer = null, editing = null, openId = "";
  const fbStatus = {}; // status terakhir dari Facebook per jadwal
  const TABLE = "fb_jadwal_live";

  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(Boolean));
    return node;
  }
  function toast(msg, type = "success") {
    const t = el("div", { className: "toast " + type }, el("span", { textContent: msg }));
    (document.querySelector("dialog[open]") || document.querySelector("#toast-container")).append(t);
    setTimeout(() => t.remove(), 5000);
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
    const { data, error } = await sb.functions.invoke("fb-jadwal-live", { body: { action, id } });
    if (error) {
      const detail = await error.context?.json?.().catch(() => null);
      throw new Error(detail?.error ?? error.message);
    }
    return data;
  }
  // Hitung mundur umur stream key; dipakai juga oleh ig-live.js
  const paintExpiry = (node) => {
    const left = Number(node.dataset.exp) - Date.now(), m = Math.floor(left / 60000);
    node.className = left < 3600000 ? "fbl-error" : "fbl-note";
    node.textContent = left <= 0 ? "KEY SUDAH KEDALUWARSA. Tekan Key baru." : `Key hangus dalam ${Math.floor(m / 60)} jam ${m % 60} menit kalau belum dipakai.`;
  };
  window.ihyaExpiry = (keyAt, hours) => {
    if (!keyAt) return null;
    const node = el("p");
    node.dataset.exp = new Date(keyAt).getTime() + hours * 3600000;
    paintExpiry(node);
    return node;
  };
  setInterval(() => document.querySelectorAll("[data-exp]").forEach(paintExpiry), 30000);
  const wib = (iso) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
  const toInput = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 16) : "");

  /* ---------- kerangka halaman ---------- */
  const grid = el("div", { className: "fbl-grid" });
  const panel = el("section", { className: "fbl-panel", hidden: true },
    el("h3", { className: "fbl-title" }, el("span", { className: "fbl-logo", textContent: "f" }), "Live Facebook"), grid);

  const dialog = el("dialog", { className: "fbl-dialog" });
  dialog.innerHTML = `
    <div class="fbl-head"><h3 id="fbl-heading"></h3><button type="button" class="btn btn-secondary btn-sm" data-close>Tutup</button></div>
    <div class="fbl-platforms">
      <button type="button" class="fbl-platform" data-fb><span class="fbl-logo">f</span>Facebook<small>Halaman</small></button>
      <button type="button" class="fbl-platform" data-yt><span class="fbl-logo ytl-logo">▶</span>YouTube<small>Channel</small></button>
      <button type="button" class="fbl-platform" disabled>TikTok<small>Segera</small></button>
      <button type="button" class="fbl-platform" data-ig><span class="fbl-logo igl-logo">IG</span>Instagram<small>Akun profesional</small></button>
    </div>
    <form class="fbl-form">
      <label>Judul live<input class="input-control" name="title" maxlength="254" required></label>
      <label>Deskripsi<textarea class="input-control textarea" name="description" rows="4"></textarea></label>
      <label>Siapa yang bisa melihat
        <select class="input-control" name="privacy">
          <option value="EVERYONE">Publik (langsung tayang otomatis)</option>
          <option value="SELF">Tersembunyi (tes dulu, publikasikan nanti)</option>
        </select>
      </label>
      <label>Waktu rencana (WIB, opsional)<input class="input-control" type="datetime-local" name="scheduled_at"></label>
      <p class="fbl-note">Halaman Facebook tidak punya pilihan "Teman" atau "Hanya saya". Waktu rencana hanya pengingat, live dimulai saat software mengirim sinyal.</p>
      <p class="fbl-error" role="alert"></p>
      <div class="fbl-actions">
        <button type="submit" class="btn btn-secondary" value="save">Simpan dulu</button>
        <button type="submit" class="btn btn-primary" value="start">Simpan &amp; ambil key</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  // Jendela detail satu jadwal
  const body = el("div", { className: "fbl-detail" });
  const detail = el("dialog", { className: "fbl-dialog" },
    el("div", { className: "fbl-head" }, el("h3", { textContent: "Detail live Facebook" }),
      el("button", { type: "button", className: "btn btn-secondary btn-sm", textContent: "Tutup", onclick: () => detail.close() })),
    body);
  detail.onclose = () => { openId = ""; body.replaceChildren(); };
  const platforms = dialog.querySelector(".fbl-platforms");

  function openDialog(row) {
    editing = row || null;
    form.reset();
    form.querySelector(".fbl-error").textContent = "";
    if (row) {
      form.elements.title.value = row.title;
      form.elements.description.value = row.description;
      form.elements.privacy.value = row.privacy === "SELF" ? "SELF" : "EVERYONE";
      form.elements.scheduled_at.value = toInput(row.scheduled_at);
    }
    showStep(row ? "form" : "platform");
    dialog.showModal();
  }
  function showStep(step) {
    platforms.hidden = step !== "platform";
    form.hidden = step !== "form";
    dialog.querySelector("#fbl-heading").textContent = step === "platform" ? "Live ke mana?" : editing ? "Ubah jadwal Facebook" : "Jadwal live Facebook";
  }
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.querySelector("[data-fb]").onclick = () => showStep("form");
  dialog.querySelector("[data-yt]").onclick = () => { dialog.close(); document.dispatchEvent(new CustomEvent("ihya:youtube")); };

  dialog.querySelector("[data-ig]").onclick = () => { dialog.close(); document.dispatchEvent(new CustomEvent("ihya:instagram")); };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const start = e.submitter?.value === "start";
    const v = Object.fromEntries(new FormData(form));
    v.title = v.title.trim();
    if (!v.title) return;
    v.scheduled_at = v.scheduled_at ? new Date(v.scheduled_at + "+07:00").toISOString() : null;
    const buttons = form.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    try {
      const q = editing ? sb.from(TABLE).update(v).eq("id", editing.id) : sb.from(TABLE).insert(v);
      const { data, error } = await q.select("id").single();
      check({ error });
      dialog.close();
      if (start) await call("start", data.id);
      toast(start ? "Key siap. Tekan Start Streaming di software." : "Jadwal tersimpan.");
    } catch (err) {
      // Dialog menutupi toast, jadi pesan gagal simpan ditulis di dalam dialog
      if (dialog.open) form.querySelector(".fbl-error").textContent = err.message;
      else toast(err.message, "danger");
    }
    buttons.forEach((b) => (b.disabled = false));
    await load();
  };

  /* ---------- daftar jadwal ---------- */
  function keyRow(label, value, secret) {
    const input = el("input", { className: "input-control", readOnly: true, value: value || "", type: secret ? "password" : "text" });
    input.setAttribute("aria-label", label);
    const show = secret ? button("Lihat", () => { input.type = input.type === "password" ? "text" : "password"; }, "btn-secondary btn-sm") : el("i");
    const copy = button("Salin", async () => { await navigator.clipboard.writeText(input.value); toast(label + " disalin."); }, "btn-secondary btn-sm");
    return el("div", { className: "fbl-key" }, el("span", { textContent: label }), input, show, copy);
  }
  const removeRow = async (id) => { check(await sb.from(TABLE).delete().eq("id", id)); await load(); };

  // Buat siaran baru dulu, baru buang yang lama, supaya jadwal tidak hilang kalau gagal
  async function renew(r) {
    if (!confirm("Buat key baru? Key lama tidak bisa dipakai lagi.")) return;
    const { title, description, privacy, scheduled_at } = r;
    const { data, error } = await sb.from(TABLE).insert({ title, description, privacy, scheduled_at }).select("id").single();
    check({ error });
    try { await call("start", data.id); }
    catch (e) { await sb.from(TABLE).delete().eq("id", data.id); throw e; }
    try { await call("delete", r.id); } catch (e) { await sb.from(TABLE).delete().eq("id", r.id); }
    openId = String(data.id);
    await load();
    toast("Key baru siap, ganti juga di software.");
  }

  function card(r) {
    const live = r.status === "ready" && fbStatus[r.id]?.status === "LIVE";
    const hidden = r.privacy === "SELF";
    const [text, cls] = r.status === "draft" ? [hidden ? "DRAF · TERSEMBUNYI" : "DRAF", ""] : r.status === "ended" ? ["SELESAI", ""] : hidden ? ["TERSEMBUNYI (TES)", "wait"] : live ? ["SEDANG TAYANG", "live"] : ["MENUNGGU SINYAL", "wait"];
    const actions = el("div", { className: "fbl-actions" });
    const box = el("article", { className: "fbl-card " + (live ? "live" : "") },
      el("span", { className: "fbl-badge " + cls, textContent: text }),
      el("h4", { textContent: r.title }),
      r.description && el("p", { className: "fbl-sub", textContent: r.description }),
      r.scheduled_at && el("p", { className: "fbl-sub", textContent: "Rencana: " + wib(r.scheduled_at) }));

    if (r.status === "draft") {
      actions.append(
        button("Ambil key", async () => { await call("start", r.id); await load(); }, "btn-primary"),
        button("Ubah", () => { detail.close(); openDialog(r); }),
        button("Hapus", async () => { if (confirm("Hapus jadwal ini?")) await removeRow(r.id); }, "btn-danger-soft"));
    } else {
      if (r.status === "ready") {
        box.append(keyRow("Server", r.rtmp_server), keyRow("Stream Key", r.stream_key, true));
        if (!live) {
          const expiry = window.ihyaExpiry(r.key_at, 24);
          if (expiry) box.append(expiry);
          actions.append(button("Key baru", () => renew(r)));
        }
      }
      const link = fbStatus[r.id]?.url;
      if (link) actions.append(el("a", { className: "btn btn-secondary", href: link, target: "_blank", rel: "noopener", textContent: "Lihat di Facebook" }));
      if (r.status === "ready" && hidden) {
        actions.append(button("Publikasikan", async () => {
          if (!confirm(`Tayangkan "${r.title}" ke publik sekarang? Pastikan software sudah streaming.`)) return;
          await call("publish", r.id); await load();
        }, "btn-primary"));
      }
      if (r.status === "ready") {
        actions.append(button("Akhiri live", async () => {
          if (!confirm(`Akhiri live "${r.title}"?`)) return;
          await call("end", r.id); await load();
        }, "btn-danger-soft"));
      }
      actions.append(button(r.status === "ready" ? "Batalkan & hapus" : "Hapus video", async () => {
        if (!confirm(`Hapus video "${r.title}" dari Facebook? Tidak bisa dikembalikan.`)) return;
        try { await call("delete", r.id); }
        catch (e) {
          if (!confirm(`Gagal menghapus di Facebook: ${e.message}\n\nHapus dari daftar ini saja?`)) return;
          return removeRow(r.id);
        }
        toast("Video dihapus.");
        await load();
      }, "btn-danger-soft"));
      if (r.status === "ended") actions.append(button("Hapus dari daftar", () => removeRow(r.id)));
    }
    box.append(actions);
    return box;
  }
  // Daftar ringkas: status, judul, waktu. Klik untuk membuka detail.
  function tile(r) {
    const full = card(r);
    const t = el("button", { type: "button", className: "fbl-card fbl-tile " + (full.classList.contains("live") ? "live" : "") },
      full.querySelector(".fbl-badge"),
      el("strong", { textContent: r.title }),
      r.scheduled_at && el("span", { className: "fbl-sub", textContent: wib(r.scheduled_at) }));
    t.onclick = () => { openId = r.id; renderDetail(); detail.showModal(); };
    return t;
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
  async function load() {
    const { data, error } = await sb.from(TABLE).select("*").order("created_at", { ascending: false }).limit(30);
    if (error) return toast("Jadwal Facebook gagal dimuat: " + error.message, "danger");
    let kept = 0; // yang selesai: maksimal 5, hilang dari daftar setelah 24 jam
    rows = data.filter((r) => r.status !== "ended" || (Date.now() - new Date(r.ended_at || r.created_at) < 86400000 && ++kept <= 5));
    render();
    refreshStatus();
  }
  // Cek status ke Facebook; gambar ulang hanya kalau ada yang berubah
  async function refreshStatus() {
    let changed = false, ended = false;
    await Promise.all(rows.filter((r) => r.status === "ready" || (r.status === "ended" && !fbStatus[r.id])).map(async (r) => {
      try {
        const s = await call("status", r.id);
        if (JSON.stringify(s) !== JSON.stringify(fbStatus[r.id])) changed = true;
        fbStatus[r.id] = s;
        if (s.ended && r.status === "ready") ended = true;
      } catch (e) { fbStatus[r.id] = {}; }
    }));
    if (ended) load(); else if (changed) render();
  }

  function start(client) {
    if (sb) return;
    sb = client;
    document.querySelector("main.ctl-wrap").prepend(panel);
    document.body.append(dialog, detail);
    const open = button("Buat Jadwal Live", () => openDialog(), "btn-primary");
    document.querySelector(".topbar-actions").prepend(open);
    load();
    timer = setInterval(() => { if (!document.hidden && rows.some((r) => r.status === "ready")) refreshStatus(); }, 15000);
    sb.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      clearInterval(timer); detail.close(); detail.remove(); dialog.close(); dialog.remove(); panel.remove(); open.remove(); sb = null;
    });
  }
  document.addEventListener("ihya:login", (e) => start(e.detail));
})();
