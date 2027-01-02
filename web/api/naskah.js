import { createHash, timingSafeEqual } from "node:crypto";
import { buatIde, buatNaskah, Salah } from "../lib/gemini.js";

export const config = { maxDuration: 120 };
const sidik = s => createHash("sha256").update(String(s)).digest();
const json = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

export async function POST(req) {
  try {
    if (!process.env.LAB_KODE || !process.env.GEMINI_API_KEY) return json({ pesan: "Studio Naskah belum dipasang: LAB_KODE atau GEMINI_API_KEY belum diisi." }, 503);
    // Kode akses menjaga jatah Gemini supaya tidak dipakai orang asing yang menemukan alamat ini.
    if (!timingSafeEqual(sidik(req.headers.get("x-lab-kode") || ""), sidik(process.env.LAB_KODE))) return json({ pesan: "Kode akses salah." }, 401);
    const teks = await req.text();
    if (teks.length > 12000) return json({ pesan: "Permintaan terlalu besar." }, 413);
    const b = JSON.parse(teks);
    return json(b.langkah === "naskah" ? await buatNaskah(b) : await buatIde(b));
  } catch (e) {
    if (e instanceof Salah) return json({ pesan: e.message }, e.status);
    console.error(e?.name, e?.message);
    return json({ pesan: "Ada gangguan di server. Coba sekali lagi." }, 500);
  }
}
