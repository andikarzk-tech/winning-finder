import { FORMAT, GAYA, BAHASA, promptIde, promptNaskah, promptPerpanjang, lamaBaca, targetKata } from "./naskah.js";

// Model pertama lebih pintar tapi jatah gratisnya kecil; kalau habis, otomatis turun ke model kedua.
const MODEL = (process.env.GEMINI_MODEL || "gemini-3.7-flash,gemini-3.5-flash-lite").split(",");
let m = 0; // model yang sedang dipakai di instance ini
export const modelDipakai = () => MODEL[m];
const str = (x, n) => String(x ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
export class Salah extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function gemini(parts) {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL[m]}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.9 } }),
    });
    if (r.ok) {
      const t = (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      try { return JSON.parse(t); } catch { if (i < 1) continue; throw new Salah(502, "Jawaban AI terpotong. Coba sekali lagi."); }
    }
    if ([403, 404, 429, 503].includes(r.status) && m < MODEL.length - 1) { console.error("model", MODEL[m], "ditolak", r.status); m++; continue; }
    if ([500, 503].includes(r.status) && i < 2) { await new Promise(s => setTimeout(s, 2500 * (i + 1))); continue; }
    if (r.status === 429) throw new Salah(429, "Jatah Gemini sedang habis. Tunggu sebentar, atau pakai tombol Salin perintah.");
    console.error("gemini", r.status, (await r.text()).slice(0, 300));
    throw new Salah(r.status === 400 || r.status === 403 ? 422 : 502, "Gemini menolak permintaan ini. Coba lagi sebentar.");
  }
}

export function bersih(b) {
  const r = b?.ref || {}, o = b?.opsi || {};
  if (!/^[\w-]{11}$/.test(r.id || "")) throw new Salah(400, "Video acuan tidak dikenal.");
  if (!Object.hasOwn(FORMAT, o.format) || !Object.hasOwn(GAYA, o.gaya) || !Object.hasOwn(BAHASA, o.bahasa)) throw new Salah(400, "Pilihan format, gaya, atau bahasa tidak dikenal.");
  return {
    ref: { id: r.id, judul: str(r.judul, 150), niche: str(r.niche, 60), topik: str(r.topik, 60), detik: +r.detik || 0, views: +r.views || 0,
      subs: r.subs == null ? null : +r.subs || 0, lain: (Array.isArray(r.lain) ? r.lain : []).slice(0, 4).map(j => str(j, 120)) },
    opsi: { format: o.format, gaya: o.gaya, bahasa: o.bahasa, catatan: str(o.catatan, 600) },
  };
}

export async function buatIde(b) {
  const { ref, opsi } = bersih(b);
  const video = { file_data: { file_uri: `https://www.youtube.com/watch?v=${ref.id}` } };
  if (ref.detik > 240) video.video_metadata = { end_offset: "240s" }; // video panjang: 4 menit pertama sudah cukup untuk membaca polanya
  let out, menonton = true;
  try { out = await gemini([video, { text: promptIde(ref, opsi, true) }]); }
  catch (e) { if (e.status === 429) throw e; menonton = false; out = await gemini([{ text: promptIde(ref, opsi, false) }]); }
  const a = out?.analisis || {}, ide = (Array.isArray(out?.ide) ? out.ide : []).slice(0, 3).map(i => ({ judul: str(i?.judul, 120), sudut: str(i?.sudut, 500), hook: str(i?.hook, 300) })).filter(i => i.judul);
  if (!ide.length) throw new Salah(502, "AI tidak memberi ide. Coba sekali lagi.");
  return { menonton, analisis: { hook: str(a.hook, 500), alur: str(a.alur, 700), kunci: str(a.kunci, 500) }, ide };
}

export async function buatNaskah(b) {
  const { ref, opsi } = bersih(b), i = b.ide || {}, a = b.analisis || {};
  const ide = { judul: str(i.judul, 120), sudut: str(i.sudut, 500), hook: str(i.hook, 300) };
  if (!ide.judul) throw new Salah(400, "Pilih satu ide dulu.");
  let out = await gemini([{ text: promptNaskah(ref, opsi, ide, { hook: str(a.hook, 500), alur: str(a.alur, 700), kunci: str(a.kunci, 500) }) }]);
  const kata = x => (x?.adegan || []).map(a => str(a?.narasi, 2000)).join(" ").split(/\s+/).length;
  for (let n = 0; n < 2 && Array.isArray(out?.adegan) && kata(out) < targetKata(opsi) * .8; n++) {
    const lagi = await gemini([{ text: promptPerpanjang(opsi, out, kata(out)) }]).catch(() => null);
    if (!Array.isArray(lagi?.adegan) || kata(lagi) <= kata(out)) break;
    out = lagi;
  }
  const tokoh = str(out?.tokoh, 400);
  let t = 0;
  const adegan = (Array.isArray(out?.adegan) ? out.adegan : []).slice(0, 30).map(x => {
    const narasi = str(x?.narasi, 1500), lama = Math.max(2, lamaBaca(narasi, opsi.bahasa)), mulai = t;
    t += lama;
    return { mulai, selesai: t, narasi, visual: str(x?.visual, 600).replaceAll("[TOKOH]", "tokoh utama").replace(/^./, c => c.toUpperCase()), teks: str(x?.teks, 80), prompt: str(str(x?.prompt, 900).replaceAll("[TOKOH]", tokoh || "the main character"), 1400) };
  }).filter(x => x.narasi || x.visual);
  if (!adegan.length) throw new Salah(502, "AI tidak memberi naskah. Coba sekali lagi.");
  const daftar = (x, n, k) => (Array.isArray(x) ? x : []).slice(0, n).map(y => str(y, k)).filter(Boolean);
  return { model: modelDipakai(), target: FORMAT[opsi.format].detik, tokoh, judul: daftar(out.judul, 3, 120), adegan, detik: t, caption: str(out.caption, 1200), tagar: daftar(out.tagar, 12, 40), cek: daftar(out.cek, 12, 300) };
}
