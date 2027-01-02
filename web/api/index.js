// Menyajikan dashboard terbaru dari cabang radar-data, jadi halaman ikut diperbarui tanpa deploy ulang.
const SUMBER = "https://raw.githubusercontent.com/andikarzk-tech/winning-finder/radar-data/radar.html";
export async function GET() {
  const r = await fetch(SUMBER);
  if (!r.ok) return new Response("Dashboard sedang tidak bisa dimuat. Coba lagi sebentar.", { status: 502 });
  return new Response((await r.text()).replace("const API=false;", "const API=true;"), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, s-maxage=600, stale-while-revalidate=3600", "x-robots-tag": "noindex" } });
}
