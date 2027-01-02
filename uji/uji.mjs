import { buatIde, buatNaskah } from "../web/lib/gemini.js";
const kasus = [
  { ref: { id: process.env.V1, judul: "Trik Tokek Buat Lolos dari Maut", niche: "Fakta & Edukasi", topik: "", detik: 41, views: 1233631, subs: 658 }, opsi: { format: "s30", gaya: "narator", bahasa: "id", catatan: "" } },
  { ref: { id: process.env.V2, judul: "Can he get five more minutes?", niche: "Funny Animation", detik: 15, views: 2860686, subs: 1360 }, opsi: { format: "s60", gaya: "dialog", bahasa: "en", catatan: "original big-head cartoon character" } },
  { ref: { id: process.env.V3, judul: "RESEP SAMBAL TERASI UNTUK PECEL LELE LAMONGAN", niche: "Kuliner", detik: 60, views: 118179, subs: 256 }, opsi: { format: "pj", gaya: "tutorial", bahasa: "id", catatan: "" } },
];
const hasil = [];
for (const k of kasus) {
  try {
    let t = Date.now(); const ide = await buatIde(k); const t1 = Date.now() - t; t = Date.now();
    const n = await buatNaskah({ ...k, ide: ide.ide[0], analisis: ide.analisis });
    hasil.push({ k, t1, t2: Date.now() - t, ide, n });
  } catch (e) { hasil.push({ k, gagal: e.message, status: e.status }); }
}
console.log("HASIL:" + JSON.stringify(hasil));
