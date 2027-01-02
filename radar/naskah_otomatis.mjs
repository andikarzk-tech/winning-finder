// Dipanggil radar.py: menerima daftar pesanan lewat stdin, mengembalikan 3 tema + 3 naskah per video lewat stdout.
import { buatIde, buatNaskah } from "../web/lib/gemini.js";
let masuk = "";
for await (const c of process.stdin) masuk += c;
const sabar = async f => { // jatah per menit Gemini gratis kecil: tunggu lalu ulangi
  for (let i = 0; ; i++) try { return await f(); } catch (e) { if (e.status !== 429 || i >= 2) throw e; await new Promise(r => setTimeout(r, 35000)); }
};
const hasil = [];
for (const p of JSON.parse(masuk)) {
  try {
    const ide = await sabar(() => buatIde(p)), naskah = [];
    for (const i of ide.ide) naskah.push(await sabar(() => buatNaskah({ ...p, ide: i, analisis: ide.analisis })).catch(e => (console.error(`[naskah gagal] ${p.ref.id}: ${e.message}`), null)));
    if (naskah.some(Boolean)) hasil.push({ ...p, ide, naskah });
  } catch (e) { console.error(`[tema gagal] ${p.ref.id}: ${e.message}`); }
}
process.stdout.write(JSON.stringify(hasil));
