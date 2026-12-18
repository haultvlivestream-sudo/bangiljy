// Vercel Serverless Function: cek apakah channel sedang live.
// Urutan: (1) YouTube Data API bila YOUTUBE_API_KEY ada, (2) halaman /live, (3) tab /streams.
// Tes: buka /api/live-status?debug=1
const CHANNEL_ID = process.env.YT_CHANNEL_ID || "UC2TptaJdg05H5zrIyffgPiQ";
// Jalan pintas: tempel API key di antara tanda kutip di bawah ini bila Environment Variable Vercel belum terbaca.
const INLINE_KEY = "AIzaSyC8btQ9bxxa0Bli2W8myBOQP6M_A6GZ0gw";
const KEY = (process.env.YOUTUBE_API_KEY || process.env.YT_API_KEY || process.env.GOOGLE_API_KEY || INLINE_KEY).trim() || null;
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "accept-language": "id,en;q=0.8", cookie: "CONSENT=YES+1; SOCS=CAI" };

async function viaApi() {
  const pl = "UU" + CHANNEL_ID.slice(2);
  const a = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=15&playlistId=${pl}&key=${KEY}`)).json();
  const ids = (a.items || []).map((i) => i.contentDetails.videoId);
  if (!ids.length) throw new Error("api: " + JSON.stringify(a.error || "kosong"));
  const b = await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${ids.join(",")}&key=${KEY}`)).json();
  const v = (b.items || []).find((x) => x.snippet && x.snippet.liveBroadcastContent === "live");
  return v ? { live: true, videoId: v.id, title: v.snippet.title } : { live: false };
}

async function viaLivePage() {
  const r = await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/live?hl=id`, { headers: H });
  const html = await r.text();
  const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
  if (m && /"isLiveNow":\s*true|"isLive":\s*true/.test(html)) {
    const t = html.match(/<title>([^<]*)<\/title>/);
    return { live: true, videoId: m[1], title: t ? t[1].replace(/ - YouTube$/, "") : null };
  }
  return { live: false, note: `live-page http ${r.status}, ${html.length} byte, canonical=${!!m}` };
}

async function viaStreams() {
  const html = await (await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/streams?hl=id`, { headers: H })).text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) throw new Error("streams: ytInitialData tidak ditemukan");
  let found = null;
  (function walk(o) {
    if (found || !o || typeof o !== "object") return;
    const v = o.videoRenderer;
    if (v && v.videoId) {
      const st = (v.thumbnailOverlays || []).map((x) => x.thumbnailOverlayTimeStatusRenderer && x.thumbnailOverlayTimeStatusRenderer.style).filter(Boolean)[0];
      const badge = JSON.stringify(v.badges || "");
      if (!v.upcomingEventData && (st === "LIVE" || /BADGE_STYLE_TYPE_LIVE_NOW/.test(badge))) {
        found = { live: true, videoId: v.videoId, title: v.title && (v.title.runs ? v.title.runs.map((r) => r.text).join("") : v.title.simpleText) };
      }
      return;
    }
    (Array.isArray(o) ? o : Object.values(o)).forEach(walk);
  })(JSON.parse(m[1]));
  return found || { live: false };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "s-maxage=20, stale-while-revalidate=40");
  const errors = [], notes = [];
  let out = null, method = null;
  const chain = [KEY && ["api", viaApi], ["live-page", viaLivePage], ["streams", viaStreams]].filter(Boolean);
  for (const [name, fn] of chain) {
    try {
      const r = await fn();
      if (r.note) notes.push(r.note);
      if (r.live) { out = r; method = name; break; }
      if (name === "api") { out = r; method = name; break; } // API = jawaban pasti
    } catch (e) { errors.push(`${name}: ${e.message || e}`); }
  }
  const final = out && out.live ? { live: true, videoId: out.videoId, title: out.title || null } : { live: false, videoId: null, title: null };
  res.status(200).json(req.query && req.query.debug ? { ...final, method, notes, errors, hasKey: !!KEY, vercelEnv: process.env.VERCEL_ENV || null, commit: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7) || null, envNames: Object.keys(process.env).filter((k) => /KEY|YOUTUBE|^YT_/i.test(k)) } : final);
};
