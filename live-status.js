// Vercel Serverless Function: cek apakah channel sedang live (tanpa API key).
const CHANNEL_ID = process.env.YT_CHANNEL_ID || "UC2TptaJdg05H5zrIyffgPiQ";
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
  try {
    const r = await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/live`, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; IHYA7TV/1.0)", "accept-language": "id,en;q=0.8", cookie: "CONSENT=YES+1" }
    });
    const html = await r.text();
    const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
    const live = !!m && /"isLiveNow":true/.test(html);
    const t = html.match(/<title>([^<]*)<\/title>/);
    res.status(200).json({ live, videoId: live ? m[1] : null, title: live && t ? t[1].replace(/ - YouTube$/, "") : null });
  } catch (e) {
    res.status(200).json({ live: false, videoId: null, error: true });
  }
};
