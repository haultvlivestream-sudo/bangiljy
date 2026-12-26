// Jadwal Live YouTube di /control. Data jadwal diambil langsung dari YouTube.
(() => {
  let sb, streams = [], items = [], openId = "", editId = "";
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
  async function call(action, extra = {}) {
    const { data, error } = await sb.functions.invoke("yt-jadwal-live", { body: { action, ...extra } });
    if (error) {
      const detail = await error.context?.json?.().catch(() => null);
      throw new Error(detail?.error ?? error.message);
    }
    return data;
  }
  const wib = (iso) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
  const PRIVACY = { public: "Publik", unlisted: "Tidak publik", private: "Pribadi" };

  const grid = el("div", { className: "fbl-grid" });
  const panel = el("section", { className: "fbl-panel", hidden: true },
    el("h3", { className: "fbl-title" }, el("span", { className: "fbl-logo ytl-logo", textContent: "▶" }), "Live YouTube"), grid);

  const dialog = el("dialog", { className: "fbl-dialog" });
  dialog.innerHTML = `
    <div class="fbl-head"><h3>Jadwal live YouTube</h3><button type="button" class="btn btn-secondary btn-sm" data-close>Tutup</button></div>
    <form class="fbl-form">
      <label>Thumbnail (JPG/PNG, maks 2 MB)<input class="input-control" type="file" name="thumb" accept="image/jpeg,image/png"></label>
      <label>Judul<input class="input-control" name="title" maxlength="100" required></label>
      <label>Deskripsi<textarea class="input-control textarea" name="description" maxlength="5000" rows="4"></textarea></label>
      <label>Tag (pisahkan dengan koma)<input class="input-control" name="tags" maxlength="400"></label>
      <label>Visibilitas<select class="input-control" name="privacy">
        <option value="public">Publik</option><option value="unlisted">Tidak publik</option><option value="private">Pribadi</option>
      </select></label>
      <label>Tanggal dan jam (WIB, kosong = sekarang)<input class="input-control" type="datetime-local" name="scheduled_at"></label>
      <label>Stream key<select class="input-control" name="streamId"></select></label>
      <label>Latensi<select class="input-control" name="latency">
        <option value="normal">Normal (kualitas terbaik)</option><option value="low">Rendah</option><option value="ultraLow">Sangat rendah</option>
      </select></label>
      <label class="ytl-check"><input type="checkbox" name="dvr" checked> Penonton bisa memutar ulang saat live (DVR)</label>
      <label class="ytl-check"><input type="checkbox" name="kids"> Dibuat untuk anak-anak</label>
      <label class="ytl-check"><input type="checkbox" name="ai"> Berisi konten AI / diubah secara realistis</label>
      <label class="ytl-check"><input type="checkbox" name="monetize"> Aktifkan monetisasi iklan</label>
      <label class="ytl-check"><input type="checkbox" name="autostop"> Berhenti otomatis saat software berhenti</label>
      <p class="fbl-note">Mulai otomatis selalu aktif. Batasan umur dan pengaturan chat diatur di YouTube Studio.</p>
      <p class="fbl-error" role="alert"></p>
      <div class="fbl-actions"><button type="submit" class="btn btn-primary">Buat jadwal</button></div>
    </form>`;
  const form = dialog.querySelector("form");
  // Jendela detail satu jadwal
  const body = el("div", { className: "fbl-detail" });
  const detail = el("dialog", { className: "fbl-dialog" },
    el("div", { className: "fbl-head" }, el("h3", { textContent: "Detail live YouTube" }),
      el("button", { type: "button", className: "btn btn-secondary btn-sm", textContent: "Tutup", onclick: () => detail.close() })),
    body);
  detail.onclose = () => { openId = ""; body.replaceChildren(); };
  dialog.querySelector("[data-close]").onclick = () => dialog.close();

  function setMode(id) {
    editId = id;
    form.reset();
    form.querySelector(".fbl-error").textContent = "";
    dialog.querySelector(".fbl-head h3").textContent = id ? "Ubah jadwal YouTube" : "Jadwal live YouTube";
    form.querySelector("[type=submit]").textContent = id ? "Simpan perubahan" : "Buat jadwal";
    form.elements.streamId.closest("label").style.display = id ? "none" : ""; // key diganti dari jendela detail
    form.elements.thumb.closest("label").firstChild.textContent = id ? "Ganti thumbnail (kosongkan kalau tidak diganti)" : "Thumbnail (JPG/PNG, maks 2 MB)";
  }
  async function openEdit(id) {
    const v = await call("get", { id });
    setMode(id);
    const f = form.elements;
    for (const k of ["title", "description", "tags", "privacy", "latency"]) f[k].value = v[k];
    for (const k of ["dvr", "kids", "ai", "autostop", "monetize"]) f[k].checked = v[k];
    f.scheduled_at.value = v.scheduled ? new Date(Date.parse(v.scheduled) + 7 * 3600000).toISOString().slice(0, 16) : "";
    detail.close();
    dialog.showModal();
  }
  const readFile = (file) => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok({ type: file.type, data: r.result.split(",")[1] });
    r.onerror = () => no(new Error("Gambar tidak bisa dibaca"));
    r.readAsDataURL(file);
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = form.querySelector(".fbl-error"), submit = form.querySelector("[type=submit]");
    err.textContent = "";
    submit.disabled = true;
    try {
      const f = form.elements, file = f.thumb.files[0];
      if (file && file.size > 2 * 1024 * 1024) throw new Error("Thumbnail lebih dari 2 MB.");
      const res = await call(editId ? "update" : "create", {
        id: editId,
        title: f.title.value, description: f.description.value, tags: f.tags.value, privacy: f.privacy.value,
        scheduled_at: f.scheduled_at.value ? new Date(f.scheduled_at.value + "+07:00").toISOString() : null,
        kids: f.kids.checked, ai: f.ai.checked, monetize: f.monetize.checked, autostop: f.autostop.checked, streamId: f.streamId.value, latency: f.latency.value, dvr: f.dvr.checked,
        thumbnail: file ? await readFile(file) : null,
      });
      const done = editId ? "Jadwal diubah" : "Jadwal dibuat";
      dialog.close();
      setMode("");
      toast(res.warnings.length ? done + ", tapi ada yang gagal. " + res.warnings.join(" | ") : done + ".", res.warnings.length ? "danger" : "success");
      await load();
    } catch (error) {
      err.textContent = error.message;
    }
    submit.disabled = false;
  };

  function keyRow(label, value, secret) {
    const input = el("input", { className: "input-control", readOnly: true, value, type: secret ? "password" : "text" });
    input.setAttribute("aria-label", label);
    const show = secret ? button("Lihat", () => { input.type = input.type === "password" ? "text" : "password"; }, "btn-secondary btn-sm") : el("i");
    const copy = button("Salin", async () => { await navigator.clipboard.writeText(input.value); toast(label + " disalin."); }, "btn-secondary btn-sm");
    return el("div", { className: "fbl-key" }, el("span", { textContent: label }), input, show, copy);
  }
  const act = (action, id, ask) => async () => {
    if (ask && !confirm(ask)) return;
    await call(action, { id });
    await load();
  };

  // Saklar yang bisa diubah kapan saja, termasuk saat sedang tayang
  function autoStopSwitch(b) {
    const box = el("input", { type: "checkbox", checked: b.autoStop });
    box.onchange = async () => {
      box.disabled = true;
      try {
        await call("autostop", { id: b.id, on: box.checked });
        b.autoStop = box.checked;
        toast("Berhenti otomatis " + (box.checked ? "AKTIF." : "MATI."));
      } catch (e) {
        box.checked = b.autoStop;
        toast(e.message, "danger");
      }
      box.disabled = false;
    };
    return el("label", { className: "ytl-check" }, box, "Berhenti otomatis");
  }

  const options = (selected, empty) => [
    empty && el("option", { value: "", textContent: empty }),
    ...streams.map((s) => el("option", { value: s.id, textContent: s.title, selected: s.id === selected })),
  ].filter(Boolean);

  // Ganti key untuk jadwal yang belum tayang
  function keyPicker(b) {
    const select = el("select", { className: "input-control" }, ...options(b.streamId, b.streamId ? "" : "Pilih stream key..."));
    select.setAttribute("aria-label", "Stream key");
    select.onchange = async () => {
      if (!select.value) return;
      select.disabled = true;
      try { await call("use", { id: b.id, streamId: select.value }); toast("Stream key dipasang."); }
      catch (e) { toast(e.message, "danger"); }
      await load();
    };
    const add = button("Buat key baru", async () => {
      const name = prompt("Nama stream key baru:");
      if (!name?.trim()) return;
      await call("newkey", { name });
      toast("Key baru dibuat, silakan pilih.");
      await load();
    }, "btn-secondary btn-sm");
    return el("div", { className: "fbl-detail" }, el("p", { className: "fbl-sub", textContent: "Stream key" }), select, add);
  }

  const info = (b) => {
    const done = ["complete", "revoked"].includes(b.state);
    const [text, cls] = b.state === "live" ? ["SEDANG TAYANG", "live"] : done ? ["SELESAI", ""] : b.streamId ? ["SIAP", "wait"] : ["BELUM ADA KEY", ""];
    return { done, live: b.state === "live", text, cls };
  };
  function head(b) {
    const { text, cls } = info(b);
    return el("div", { className: "ytl-head" },
      b.thumb && el("img", { className: "ytl-thumb", src: b.thumb, alt: "" }),
      el("div", {},
        el("span", { className: "fbl-badge " + cls, textContent: text }),
        el("strong", { textContent: b.title }),
        el("span", { className: "fbl-sub", textContent: (PRIVACY[b.privacy] || b.privacy) + (b.scheduled ? " · " + wib(b.scheduled) : "") })));
  }

  // Daftar: ringkas, klik untuk membuka detail
  function tile(b) {
    const t = el("button", { type: "button", className: "fbl-card fbl-tile " + (info(b).live ? "live" : "") }, head(b));
    t.onclick = () => { openId = b.id; renderDetail(); detail.showModal(); };
    return t;
  }

  function renderDetail() {
    const b = items.find((x) => x.id === openId);
    if (!b) return detail.close();
    const { live, done } = info(b);
    const stream = streams.find((s) => s.id === b.streamId);
    const actions = el("div", { className: "fbl-actions" },
      el("a", { className: "btn btn-secondary", href: "https://www.youtube.com/watch?v=" + encodeURIComponent(b.id), target: "_blank", rel: "noopener", textContent: "Lihat di YouTube" }),
      !live && !done && button("Ubah", () => openEdit(b.id), "btn-primary"),
      live && button("Akhiri live", act("end", b.id, `Akhiri live "${b.title}"?`), "btn-danger-soft"),
      !live && button("Hapus", act("delete", b.id, `Hapus "${b.title}" dari YouTube? Tidak bisa dikembalikan.`), "btn-danger-soft"));
    body.replaceChildren(...[
      head(b),
      !done && stream && keyRow("Server", stream.server),
      !done && stream && keyRow("Stream Key", stream.key, true),
      !live && !done && keyPicker(b),
      !done && autoStopSwitch(b),
      actions,
    ].filter(Boolean));
  }

  async function load() {
    try {
      const d = await call("list");
      streams = d.streams;
      items = d.items;
      const chosen = form.elements.streamId.value;
      form.elements.streamId.replaceChildren(...options(chosen, "Otomatis (key bawaan control)"));
      grid.replaceChildren(...items.map(tile));
      panel.hidden = !items.length;
      if (detail.open) renderDetail();
    } catch (e) {
      toast("YouTube: " + e.message, "danger");
    }
  }

  document.addEventListener("ihya:login", (e) => {
    if (sb) return;
    sb = e.detail;
    document.querySelector("main.ctl-wrap").prepend(panel);
    document.body.append(dialog, detail);
    load();
    sb.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      detail.close(); detail.remove(); dialog.close(); dialog.remove(); panel.remove(); sb = null;
    });
  });
  // Tombol YouTube di jendela "Live ke mana?"
  document.addEventListener("ihya:youtube", () => { if (editId) setMode(""); form.querySelector(".fbl-error").textContent = ""; dialog.showModal(); });
  // Tombol "Muat Ulang" di atas ikut memperbarui daftar
  document.addEventListener("click", (e) => { if (sb && e.target.closest("#reload-btn")) load(); });
})();
