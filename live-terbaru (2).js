// Vercel Serverless Function: 10 live yang sudah selesai.
// Urutan sumber: (1) YouTube Data API bila YOUTUBE_API_KEY ada, (2) tab /streams channel, (3) RSS.
// Tes langsung: buka /api/live-terbaru?debug=1 di domain kamu.
const CHANNEL_ID = process.env.YT_CHANNEL_ID || "UC2TptaJdg05H5zrIyffgPiQ";
// Jalan pintas: tempel API key di antara tanda kutip di bawah ini bila Environment Variable Vercel belum terbaca.
const INLINE_KEY = "AIzaSyC8btQ9bxxa0Bli2W8myBOQP6M_A6GZ0gw";
const KEY = (process.env.YOUTUBE_API_KEY || process.env.YT_API_KEY || process.env.GOOGLE_API_KEY || INLINE_KEY).trim() || null;
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "accept-language": "id,en;q=0.8", cookie: "CONSENT=YES+1" };
const thumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

async function viaApi() {
  const pl = "UU" + CHANNEL_ID.slice(2);
  const a = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${pl}&key=${KEY}`)).json();
  const ids = (a.items || []).map((i) => i.contentDetails.videoId);
  if (!ids.length) throw new Error("api: " + JSON.stringify(a.error || "kosong"));
  const b = await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${ids.join(",")}&key=${KEY}`)).json();
  const items = (b.items || [])
    .filter((v) => v.liveStreamingDetails && v.liveStreamingDetails.actualEndTime)
    .sort((x, y) => new Date(y.liveStreamingDetails.actualEndTime) - new Date(x.liveStreamingDetails.actualEndTime))
    .slice(0, 10)
    .map((v) => ({ id: v.id, title: v.snippet.title, thumb: thumb(v.id), date: v.liveStreamingDetails.actualEndTime }));
  if (!items.length) throw new Error("api: tidak ada live selesai");
  return { source: "api", items };
}

async function viaStreams() {
  const html = await (await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/streams?hl=id`, { headers: H })).text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) throw new Error("streams: ytInitialData tidak ditemukan");
  const out = [], seen = new Set();
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    const v = o.videoRenderer;
    if (v && v.videoId) {
      const st = (v.thumbnailOverlays || []).map((x) => x.thumbnailOverlayTimeStatusRenderer && x.thumbnailOverlayTimeStatusRenderer.style).filter(Boolean)[0];
      const notDone = v.upcomingEventData || st === "LIVE" || st === "UPCOMING";
      if (!notDone && !seen.has(v.videoId)) {
        seen.add(v.videoId);
        const t = v.title && (v.title.runs ? v.title.runs.map((r) => r.text).join("") : v.title.simpleText);
        out.push({ id: v.videoId, title: t || "Live IHYA' 7 TV", thumb: thumb(v.videoId), when: v.publishedTimeText && v.publishedTimeText.simpleText });
      }
      return;
    }
    (Array.isArray(o) ? o : Object.values(o)).forEach(walk);
  })(JSON.parse(m[1]));
  if (!out.length) throw new Error("streams: tidak ada video terbaca");
  return { source: "streams", items: out.slice(0, 10) };
}

async function viaRss() {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, { headers: H });
  if (!r.ok) throw new Error("rss: HTTP " + r.status);
  const xml = await r.text();
  const items = [...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([\w-]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)<\/published>/g)]
    .slice(0, 10)
    .map((x) => ({ id: x[1], title: x[2].replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"'), thumb: thumb(x[1]), date: x[3] }));
  if (!items.length) throw new Error("rss: kosong");
  return { source: "rss", items };
}

module.exports = async (req, res) => {
  const errors = [];
  const chain = [KEY && viaApi, viaStreams, viaRss].filter(Boolean);
  let result = { source: "error", items: [] };
  for (const fn of chain) {
    try { result = await fn(); break; } catch (e) { errors.push(String(e.message || e)); }
  }
  res.setHeader("Cache-Control", result.items.length ? "s-maxage=600, stale-while-revalidate=3600" : "no-store");
  res.status(200).json(req.query && req.query.debug ? { ...result, errors, hasKey: !!KEY, vercelEnv: process.env.VERCEL_ENV || null } : result);
};
