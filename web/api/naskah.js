import { createHash, timingSafeEqual } from "node:crypto";
import { buatIde, buatNaskah, Salah } from "../lib/gemini.js";

export const config = { maxDuration: 120 };
const sidik = s => createHash("sha256").update(String(s)).digest();
const json = (x, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

async function telegram(teks) {
  const { TELEGRAM_BOT_TOKEN: bot, TELEGRAM_CHAT_ID: chat } = process.env;
  if (!bot || !chat) throw new Salah(503, "Telegram belum dipasang: TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID belum diisi.");
  teks = String(teks ?? "").trim();
  if (!teks) throw new Salah(400, "Tidak ada yang dikirim.");
  for (let sisa = teks; sisa;) {
    let n = sisa.length <= 3900 ? sisa.length : sisa.lastIndexOf("\n\n", 3900);
    if (n < 500) n = Math.min(sisa.length, 3900);
    const r = await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: sisa.slice(0, n), link_preview_options: { is_disabled: true } }) });
    if (!r.ok) { console.error("telegram", r.status); throw new Salah(502, "Telegram menolak kiriman. Cek token dan chat ID."); }
    sisa = sisa.slice(n).trim();
  }
  return { ok: true };
}

export async function POST(req) {
  try {
    if (!process.env.LAB_KODE || !process.env.GEMINI_API_KEY) return json({ pesan: "Studio Naskah belum dipasang: LAB_KODE atau GEMINI_API_KEY belum diisi." }, 503);
    // Kode akses menjaga jatah Gemini supaya tidak dipakai orang asing yang menemukan alamat ini.
    if (!timingSafeEqual(sidik(req.headers.get("x-lab-kode") || ""), sidik(process.env.LAB_KODE))) return json({ pesan: "Kode akses salah." }, 401);
    const teks = await req.text();
    if (teks.length > 40000) return json({ pesan: "Permintaan terlalu besar." }, 413);
    const b = JSON.parse(teks);
    if (b.langkah === "telegram") return json(await telegram(b.teks));
    return json(b.langkah === "naskah" ? await buatNaskah(b) : await buatIde(b));
  } catch (e) {
    if (e instanceof Salah) return json({ pesan: e.message }, e.status);
    console.error(e?.name, e?.message);
    return json({ pesan: "Ada gangguan di server. Coba sekali lagi." }, 500);
  }
}
