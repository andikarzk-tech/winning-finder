# Winning Content Finder

Setiap hari pukul 04.17 WIB, mesin ini:

1. Mencari Shorts YouTube 7 hari terakhir berdasarkan keyword di `config.json`.
2. Memberi skor = views ÷ subscriber channel. Video dari channel kecil yang meledak naik ke atas.
3. Mengirim 10 teratas ke Telegram, lalu Gemini mengubahnya jadi 5 ide video karikatur original.
4. Menyimpan laporan di folder `reports/` dan mencatat video yang sudah dilaporkan supaya tidak muncul lagi selama 30 hari.

## Setup (sekali saja)

1. Buat repo baru di GitHub, set ke **Public** (menit Actions gratis).
2. Upload `winning_finder.py`, `config.json`, `README.md`.
3. Buat file workflow: **Add file → Create new file**, ketik nama `.github/workflows/winning.yml`, lalu tempel isi file `winning.yml`.
4. Buka **Settings → Secrets and variables → Actions → New repository secret**, isi 4 secret:
   - `YT_API_KEY`: API key YouTube Data API v3 dari Google Cloud Console (aktifkan "YouTube Data API v3" dulu)
   - `GEMINI_API_KEY`: dari Google AI Studio (bisa pakai key yang sama dengan Parallel Earth)
   - `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`: bisa pakai bot yang sama dengan Parallel Earth
5. Tes: tab **Actions → Winning Content Finder → Run workflow**.

## Mengatur (cukup edit `config.json`)

| Kunci | Fungsi |
|---|---|
| `keywords` | Topik yang dicari. Tiap keyword makan 100 unit dari jatah gratis 10.000 unit/hari, jadi aman sampai ±90 keyword. |
| `region` | Kosong = global. Isi `"ID"` untuk Indonesia, `"US"` untuk Amerika. |
| `language` | `"en"` Inggris, `"id"` Indonesia. |
| `min_views` | Batas views minimum. |
| `top_n` | Jumlah video yang dilaporkan. |
| `ideas_per_day` | Jumlah ide dari Gemini. |
| `idea_prompt` | Instruksi ke Gemini. Ubah di sini kalau konsep channel berubah. |

Jika Gemini error karena nama model berubah, tambahkan secret `GEMINI_MODEL` lalu tambahkan baris `GEMINI_MODEL: ${{ secrets.GEMINI_MODEL }}` di bagian `env` workflow.
