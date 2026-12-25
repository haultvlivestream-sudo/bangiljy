// Jadwal Live YouTube di /control. Data jadwal diambil langsung dari YouTube.
(() => {
  let sb;
  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(Boolean));
    return node;
  }
  function toast(msg, type = "success") {
    const t = el("div", { className: "toast " + type }, el("span", { textContent: msg }));
    document.querySelector("#toast-container").append(t);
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
  const keys = el("article", { className: "fbl-card" });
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
      <label class="ytl-check"><input type="checkbox" name="kids"> Dibuat untuk anak-anak</label>
      <label class="ytl-check"><input type="checkbox" name="ai"> Berisi konten AI / diubah secara realistis</label>
      <label class="ytl-check"><input type="checkbox" name="monetize"> Aktifkan monetisasi iklan</label>
      <label class="ytl-check"><input type="checkbox" name="autostop"> Berhenti otomatis saat software berhenti</label>
      <p class="fbl-note">Mulai otomatis selalu aktif. Batasan umur dan pengaturan chat diatur di YouTube Studio.</p>
      <p class="fbl-error" role="alert"></p>
      <div class="fbl-actions"><button type="submit" class="btn btn-primary">Buat jadwal</button></div>
    </form>`;
  const form = dialog.querySelector("form");
  dialog.querySelector("[data-close]").onclick = () => dialog.close();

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
      const res = await call("create", {
        title: f.title.value, description: f.description.value, tags: f.tags.value, privacy: f.privacy.value,
        scheduled_at: f.scheduled_at.value ? new Date(f.scheduled_at.value + "+07:00").toISOString() : null,
        kids: f.kids.checked, ai: f.ai.checked, monetize: f.monetize.checked, autostop: f.autostop.checked,
        thumbnail: file ? await readFile(file) : null,
      });
      dialog.close();
      form.reset();
      toast(res.warnings.length ? "Jadwal dibuat, tapi ada yang gagal. " + res.warnings.join(" | ") : "Jadwal YouTube dibuat.", res.warnings.length ? "danger" : "success");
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

  function card(b) {
    const live = b.state === "live", done = ["complete", "revoked"].includes(b.state);
    const [text, cls] = live ? ["SEDANG TAYANG", "live"] : done ? ["SELESAI", ""] : b.bound ? ["SIAP · PAKAI KEY", "wait"] : ["TERJADWAL", ""];
    const actions = el("div", { className: "fbl-actions" },
      el("a", { className: "btn btn-secondary", href: "https://www.youtube.com/watch?v=" + encodeURIComponent(b.id), target: "_blank", rel: "noopener", textContent: "Lihat" }),
      !live && !done && !b.bound && button("Pakai key untuk ini", act("use", b.id), "btn-primary"),
      live && button("Akhiri live", act("end", b.id, `Akhiri live "${b.title}"?`), "btn-danger-soft"),
      !live && button("Hapus", act("delete", b.id, `Hapus "${b.title}" dari YouTube? Tidak bisa dikembalikan.`), "btn-danger-soft"));
    return el("article", { className: "fbl-card " + (live ? "live" : "") },
      el("span", { className: "fbl-badge " + cls, textContent: text }),
      b.thumb && el("img", { className: "ytl-thumb", src: b.thumb, alt: "" }),
      el("h4", { textContent: b.title }),
      el("p", { className: "fbl-sub", textContent: (PRIVACY[b.privacy] || b.privacy) + (b.scheduled ? " · " + wib(b.scheduled) : "") }),
      !done && autoStopSwitch(b),
      actions);
  }

  async function load() {
    try {
      const d = await call("list");
      keys.replaceChildren(el("h4", { textContent: "Stream key tetap" }),
        el("p", { className: "fbl-sub", textContent: "Pasang sekali di software. Dipakai oleh jadwal bertanda SIAP." }),
        keyRow("Server", d.server), keyRow("Stream Key", d.key, true));
      grid.replaceChildren(...[d.key && keys, ...d.items.map(card)].filter(Boolean));
      panel.hidden = !grid.children.length;
    } catch (e) {
      toast("YouTube: " + e.message, "danger");
    }
  }

  document.addEventListener("ihya:login", (e) => {
    if (sb) return;
    sb = e.detail;
    document.querySelector("main.ctl-wrap").prepend(panel);
    document.body.append(dialog);
    load();
    sb.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      dialog.close(); dialog.remove(); panel.remove(); sb = null;
    });
  });
  // Tombol YouTube di jendela "Live ke mana?"
  document.addEventListener("ihya:youtube", () => { form.querySelector(".fbl-error").textContent = ""; dialog.showModal(); });
  // Tombol "Muat Ulang" di atas ikut memperbarui daftar
  document.addEventListener("click", (e) => { if (sb && e.target.closest("#reload-btn")) load(); });
})();
