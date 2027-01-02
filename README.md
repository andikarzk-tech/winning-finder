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

## PAPIBAKUL YouTube Lab (`radar/`)

Mencari Shorts dan video panjang di 18 niche (Indonesia dan global), mencatat views dua kali sehari, lalu
menandai topik dan video yang sedang naik. Ringkasan dan dashboard HTML dikirim ke Telegram.

- **Ubah niche atau kata kunci:** edit `radar/config.json`. Tiap kata kunci memakai 1 pencarian setiap hari; jatah YouTube 100 per hari untuk satu project Google Cloud, dipakai bersama mesin lain.
- **Cek topik bebas:** tab Actions > PAPIBAKUL YouTube Lab > Run workflow, isi kolom topik (2 pencarian per topik).
- **Data:** cabang `radar-data`, selalu 1 commit. Video lebih tua dari 28 hari dihapus otomatis.

### Studio Naskah (`web/`)

Tombol "Buat naskah" di tiap video: Gemini menonton video acuan, menawarkan 3 ide baru, lalu menulis naskah dan script per adegan.

- **Tanpa server** (file HTML dibuka langsung): tombolnya menyalin perintah lengkap untuk ditempel ke Gemini, Claude, atau ChatGPT.
- **Dengan server** (Vercel, root directory `web`): hasilnya langsung muncul di halaman. Isi dua environment variable: `GEMINI_API_KEY` dan `LAB_KODE` (kode akses). Opsional: `GEMINI_MODEL`, daftar model dipisah koma.
- **Terbitan otomatis:** tiap run, mesin memilih 6 video channel kecil yang tembus (niche bergiliran) dan menulis 3 tema beserta 3 naskahnya. Tombol di video itu berubah jadi "Buka tema dan naskah". Atur di `radar/config.json` bagian `naskah_otomatis`: `jumlah`, `niche` (kosong = semua), dan `telegram` (`true` = ikut dikirim ke Telegram, bawaannya `false`).
- **Tombol Kirim ke Telegram** di server butuh `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`. Tanpa server, tombolnya membuka aplikasi Telegram dengan teks yang sudah terisi.
- Semua perintah AI ada di `web/lib/naskah.js`.
