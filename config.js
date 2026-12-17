/* Atur di sini. Ganti thumbnail cukup edit daftar nama file (rasio 16:9, ideal 1280x720). */
window.IHYA_CONFIG = {
  channelId: "UC2TptaJdg05H5zrIyffgPiQ",
  channelUrl: "https://www.youtube.com/@IHYA7TV",
  thumbnails: ["thumbnail1.jpg", "thumbnail2.jpg", "thumbnail3.jpg"], // boleh 3-5 file
  // Cadangan manual: isi ID video live (bagian setelah v= di link YouTube) bila daftar otomatis gagal.
  fallbackVideoIds: [],
  // Isi dari Supabase > Project Settings > API (aman dipublikasikan, ini kunci "publishable"/anon).
  supabase: { url: "https://knjeygdckuaekqjepspc.supabase.co", key: "sb_publishable_TWu2RVsHoTSlvRZPSF0ziw_Qmokmdaz", table: "site_content", rowId: "main", bucket: "portfolio" },
  autoplayMs: 3500,
  livePollMs: 60000
};
