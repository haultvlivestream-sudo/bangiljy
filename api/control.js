// Vercel Serverless Function untuk halaman /control: daftar, jalankan, dan hentikan workflow GitHub Actions.
// Hanya admin yang login (akun Supabase yang sama dengan /admin) yang bisa memakainya.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://knjeygdckuaekqjepspc.supabase.co";
const INLINE_TOKEN = "";        // sebaiknya pakai Environment Variable GH_TOKEN (lihat penjelasan)
const INLINE_REPO = "haultvlivestream-sudo/liveyt-denganlogo2026-amanlag"; // repo script live (bukan rahasia)
const INLINE_ADMIN_EMAIL = "";  // email admin yang sama dengan login /admin
const TOKEN = (process.env.GH_TOKEN || process.env.GITHUB_TOKEN || INLINE_TOKEN).trim();
const REPO = (process.env.GH_REPO || INLINE_REPO).trim();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || INLINE_ADMIN_EMAIL).trim().toLowerCase();

let CUR = TOKEN; // token untuk request yang sedang berjalan
async function gh(path, opt = {}) {
  const r = await fetch("https://api.github.com" + path, {
    method: opt.method || "GET",
    headers: { Authorization: "Bearer " + CUR, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ihya7tv-control", "Content-Type": "application/json" },
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  const text = await r.text(); let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}
const fail = (r) => new Error((r.data && r.data.message) || "GitHub HTTP " + r.status);

async function authed(req) {
  const tok = String(req.headers.authorization || "").replace(/^Bearer /i, ""), key = req.headers["x-sb-key"];
  if (!tok || !key) return null;
  try {
    const r = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + tok } });
    if (!r.ok) return null;
    const u = await r.json();
    if (ADMIN_EMAIL && String(u.email || "").toLowerCase() !== ADMIN_EMAIL) return null;
    return u;
  } catch (e) { return null; }
}

// Token bisa disimpan aman di Supabase (tabel control_secrets, hanya terbaca oleh admin yang login).
async function secretToken(req) {
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/control_secrets?id=eq.github&select=data", { headers: { apikey: req.headers["x-sb-key"], Authorization: "Bearer " + String(req.headers.authorization || "").replace(/^Bearer /i, "") } });
    const a = await r.json();
    return (Array.isArray(a) && a[0] && a[0].data && String(a[0].data.token || "").trim()) || "";
  } catch (e) { return ""; }
}
// Baca daftar input dari blok "workflow_dispatch: inputs:" di file .yml
const unq = (s) => String(s || "").replace(/\s+#.*$/, "").trim().replace(/^['"]|['"]$/g, "");
function parseInputs(src) {
  const L = src.split(/\r?\n/), ind = (s) => s.match(/^ */)[0].length;
  const i = L.findIndex((l) => /^\s*['"]?workflow_dispatch['"]?\s*:/.test(l));
  if (i < 0) return /workflow_dispatch/.test(src) ? [] : null;
  const base = ind(L[i]); let j = i + 1;
  while (j < L.length && (!L[j].trim() || L[j].trim().startsWith("#"))) j++;
  if (j >= L.length || !/^\s*inputs\s*:/.test(L[j]) || ind(L[j]) <= base) return [];
  const ib = ind(L[j]), out = []; let cur = null, ci = -1;
  for (j = j + 1; j < L.length; j++) {
    const l = L[j]; if (!l.trim() || l.trim().startsWith("#")) continue;
    const d = ind(l); if (d <= ib) break; if (ci < 0) ci = d;
    const t = l.trim(); let m;
    if (d === ci) { m = t.match(/^['"]?([\w.-]+)['"]?\s*:/); if (m) { cur = { name: m[1], description: "", default: "", required: false, type: "string", options: [] }; out.push(cur); } }
    else if (cur) {
      if ((m = t.match(/^description\s*:\s*(.*)$/))) cur.description = unq(m[1]);
      else if ((m = t.match(/^default\s*:\s*(.*)$/))) cur.default = unq(m[1]);
      else if ((m = t.match(/^required\s*:\s*(.*)$/))) cur.required = /true/i.test(m[1]);
      else if ((m = t.match(/^type\s*:\s*(.*)$/))) cur.type = unq(m[1]);
      else if ((m = t.match(/^-\s*(.*)$/))) cur.options.push(unq(m[1]));
    }
  }
  return out;
}
const inputCache = new Map();
async function inputsFor(wf, branch) {
  const k = wf.id + ":" + wf.updated_at;
  if (inputCache.has(k)) return inputCache.get(k);
  const r = await gh(`/repos/${REPO}/contents/${wf.path}?ref=${encodeURIComponent(branch)}`);
  const v = r.ok && r.data.content ? parseInputs(Buffer.from(r.data.content, "base64").toString("utf8")) : [];
  inputCache.set(k, v); return v;
}
async function workflows() {
  const w = await gh(`/repos/${REPO}/actions/workflows?per_page=100`);
  if (!w.ok) throw fail(w);
  return w.data.workflows.filter((x) => x.state === "active" && x.path.startsWith(".github/workflows/"));
}

async function list() {
  const [wfs, runs, repo] = await Promise.all([workflows(), gh(`/repos/${REPO}/actions/runs?per_page=100`), gh(`/repos/${REPO}`)]);
  if (!runs.ok) throw fail(runs); if (!repo.ok) throw fail(repo);
  const branch = repo.data.default_branch, latest = new Map(), actives = new Map();
  (runs.data.workflow_runs || []).forEach((r) => {
    const act = r.status !== "completed", cur = latest.get(r.workflow_id);
    if (act) actives.set(r.workflow_id, [...(actives.get(r.workflow_id) || []), { id: r.id, number: r.run_number, title: r.display_title, startedAt: r.run_started_at || r.created_at, url: r.html_url }]);
    if (!cur || (act && !cur.act)) latest.set(r.workflow_id, { r, act });
  });
  const items = (await Promise.all(wfs.map(async (wf) => {
    const inputs = await inputsFor(wf, branch); if (inputs === null) return null;
    const x = latest.get(wf.id), r = x && x.r;
    return { id: wf.id, name: wf.name, file: wf.path.split("/").pop(), inputs, actives: actives.get(wf.id) || [],
      run: r ? { id: r.id, active: x.act, status: r.status, conclusion: r.conclusion, startedAt: r.run_started_at || r.created_at, updatedAt: r.updated_at, url: r.html_url } : null };
  }))).filter(Boolean).sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));
  return { repo: REPO, branch, items };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const send = (c, o) => res.status(c).json(o);
  if (!(await authed(req))) return send(401, { error: "unauthorized", message: "Sesi login tidak valid. Login ulang." });
  CUR = TOKEN || (await secretToken(req));
  if (!CUR) return send(500, { error: "config", message: "Token GitHub belum diisi. Klik tombol Atur Script, isi kolom Token GitHub, lalu Simpan." });
  if (!REPO) return send(500, { error: "config", message: "Nama repo belum diisi (GH_REPO) di api/control.js." });
  try {
    if (req.method === "GET") return send(200, await list());
    if (req.method !== "POST") return send(405, { error: "method" });
    const b = req.body || {};
    if (b.action === "start") {
      const wf = (await workflows()).find((x) => String(x.id) === String(b.workflowId));
      if (!wf) return send(404, { error: "notfound", message: "Workflow tidak ditemukan." });
      const inputs = {};
      Object.keys(b.inputs || {}).forEach((k) => { if (/^[\w.-]{1,64}$/.test(k)) inputs[k] = String(b.inputs[k]).slice(0, 2000); });
      const repo = await gh(`/repos/${REPO}`);
      const d = await gh(`/repos/${REPO}/actions/workflows/${wf.id}/dispatches`, { method: "POST", body: { ref: repo.data.default_branch, inputs } });
      if (!d.ok) throw fail(d);
      return send(200, { ok: true });
    }
    if (b.action === "stop") {
      const id = String(b.runId || ""); if (!/^\d+$/.test(id)) return send(400, { error: "bad", message: "runId tidak valid." });
      let c = await gh(`/repos/${REPO}/actions/runs/${id}/cancel`, { method: "POST" });
      if (c.status === 409) c = await gh(`/repos/${REPO}/actions/runs/${id}/force-cancel`, { method: "POST" });
      if (!c.ok) throw fail(c);
      return send(200, { ok: true });
    }
    return send(400, { error: "action", message: "Aksi tidak dikenal." });
  } catch (e) { return send(502, { error: "github", message: String(e.message || e) }); }
};
module.exports.parseInputs = parseInputs;
