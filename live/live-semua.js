// Vercel Serverless Function: arsip SEMUA live yang sudah selesai (untuk halaman /live).
// Diambil sekali lalu disimpan di cache server 1 jam; pencarian berjalan di browser.
// Opsional: /api/live-semua?max=10  (jumlah halaman x 50 video yang dibaca, maksimal 20)
const CHANNEL_ID = process.env.YT_CHANNEL_ID || "UC2TptaJdg05H5zrIyffgPiQ";
const INLINE_KEY = "AIzaSyC8btQ9bxxa0Bli2W8myBOQP6M_A6GZ0gw";
const KEY = (process.env.YOUTUBE_API_KEY || process.env.YT_API_KEY || process.env.GOOGLE_API_KEY || INLINE_KEY).trim() || null;
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "accept-language": "id,en;q=0.8", cookie: "CONSENT=YES+1" };

async function viaApi(maxPages) {
  const pl = "UU" + CHANNEL_ID.slice(2), ids = [];
  let token = "";
  for (let p = 0; p < maxPages; p++) {
    const a = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${pl}&key=${KEY}${token ? "&pageToken=" + token : ""}`)).json();
    if (a.error) throw new Error("api: " + JSON.stringify(a.error.message || a.error));
    ids.push(...(a.items || []).map((i) => i.contentDetails.videoId));
    token = a.nextPageToken; if (!token) break;
  }
  if (!ids.length) throw new Error("api: kosong");
  const chunks = []; for (let i = 0; i < ids.length; i += 50) chunks.push(ids.slice(i, i + 50));
  const res = await Promise.all(chunks.map((c) => fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${c.join(",")}&key=${KEY}`).then((r) => r.json())));
  const items = res.flatMap((r) => r.items || [])
    .filter((v) => v.liveStreamingDetails && v.liveStreamingDetails.actualEndTime)
    .sort((a, b) => new Date(b.liveStreamingDetails.actualEndTime) - new Date(a.liveStreamingDetails.actualEndTime))
    .map((v) => ({ id: v.id, t: v.snippet.title, d: v.liveStreamingDetails.actualEndTime }));
  return { source: "api", total: items.length, items };
}
async function viaRss() {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, { headers: H });
  if (!r.ok) throw new Error("rss: HTTP " + r.status);
  const xml = await r.text();
  const items = [...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([\w-]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)<\/published>/g)]
    .map((x) => ({ id: x[1], t: x[2].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'), d: x[3] }));
  if (!items.length) throw new Error("rss: kosong");
  return { source: "rss", total: items.length, items };
}
module.exports = async (req, res) => {
  const errors = [], max = Math.min(Math.max(parseInt(req.query && req.query.max) || 10, 1), 20);
  let out = { source: "error", total: 0, items: [] };
  for (const fn of [KEY && (() => viaApi(max)), viaRss].filter(Boolean)) {
    try { out = await fn(); break; } catch (e) { errors.push(String(e.message || e)); }
  }
  res.setHeader("Cache-Control", out.items.length ? "s-maxage=3600, stale-while-revalidate=86400" : "no-store");
  res.status(200).json(req.query && req.query.debug ? { ...out, items: out.items.slice(0, 3), errors, hasKey: !!KEY } : out);
};
