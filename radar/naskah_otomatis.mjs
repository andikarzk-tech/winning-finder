// Dipanggil radar.py: menerima daftar pesanan lewat stdin, mengembalikan tema + naskah jadi lewat stdout.
import { buatIde, buatNaskah } from "../web/lib/gemini.js";
let masuk = "";
for await (const c of process.stdin) masuk += c;
const hasil = [];
for (const p of JSON.parse(masuk)) {
  try {
    const ide = await buatIde(p);
    const naskah = await buatNaskah({ ...p, ide: ide.ide[0], analisis: ide.analisis });
    hasil.push({ ...p, ide, naskah, n: 0 });
  } catch (e) { console.error(`[naskah gagal] ${p.ref.id}: ${e.message}`); }
}
process.stdout.write(JSON.stringify(hasil));
