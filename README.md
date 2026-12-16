# Hani Study · Autentikasi, dashboard, latihan dan pesan

Belajar dengan tenang, bertumbuh setiap hari.

Masuk dengan akun yang sudah dibuat. Akses dashboard memerlukan sesi aktif. Baca [panduan akun](docs/AUTH.md) untuk akses, provisioning dan pengujian.

## Latihan

Buka /tasks/new sebagai pengguna. Masukkan mata kuliah dan topik, lalu isi materi lewat teks, beberapa foto atau PDF. Kerjakan di kertas, beri nomor setiap jawaban dan tulis huruf untuk pilihan ganda. Periksa urutan foto atau PDF di Lembar jawaban dan kumpulkan sebelum waktu 120 menit berakhir. Pilihan berkas belum tersimpan sampai dikirim. Maksimal 8 berkas per pengiriman dengan total 3 MiB setelah kompresi foto.

Pada **Buat tugas**, pilih fokus otomatis, hitungan dan rumus, analisis tabel, atau jurnal umum. Tulis nomor soal dan judul kolom dengan jelas. Untuk soal hitungan, tulis satu langkah per baris. Server memeriksa operasi sederhana yang terbaca dan menjumlahkan kolom debit serta kredit. Cocokkan transkripsi dengan lembar asli sebelum mengandalkan hasilnya.

AI membaca semua lembar sebelum menilai. Histori menampilkan lampiran, transkripsi, skor dan pembahasan. Tanpa berkas saat tenggat, latihan baru memerlukan tinjauan tanpa nilai. Latihan lama tetap dapat dilihat. Jika melanjutkan draf ketik lama, salin jawabannya ke kertas sebelum mengirim.

Jalankan migrasi kedelapan untuk PDF jawaban dan siapkan GEMINI_MODEL, GEMINI_API_KEY serta variabel CLOUDINARY. Worker lokal memeriksa antrean setiap 20 detik. Di Vercel aktifkan [penilaian terjadwal](docs/API.md#penilaian-terjadwal-di-vercel) agar penilaian tetap berjalan saat browser tertutup.

## Pesan

Buka /chat sebagai pengguna atau /admin/chat sebagai pengelola. Jalankan migrasi keenam. Isi SUPABASE_URL dan SUPABASE_ANON_KEY dengan URL proyek dan kunci publishable atau anon di .env lalu mulai ulang Rust. Tanpa kunci publik atau saat koneksi Realtime terputus, percakapan diperbarui secara berkala.

Jalankan `node --test tests/dashboard.mjs` dengan HANI_TEST_CHAT=1 untuk uji API atau HANI_CHAT_BROWSER=1 untuk dua sesi Chrome. Pengujian browser memerlukan build web dan Rust terbaru. Untuk menguji Realtime juga, sertakan HANI_LIVE_CHAT=1 dan jalankan `node --env-file=.env --test tests/dashboard.mjs`. Akun dan pesan disimpan di PGlite sementara. Hanya sinyal kosong pada kanal acak yang dikirim ke proyek Supabase.

## Menjalankan aplikasi

Gunakan Node.js 24, npm, Rust stable dan toolchain linker yang sesuai. Jalankan dari akar proyek.

```sh
npm ci
npm run dev
```

Di terminal kedua jalankan `cargo run --bin local`. Buka [login](http://localhost:3000/login), [login admin](http://localhost:3000/admin) atau [health](http://localhost:3000/api/v1/health). Login memerlukan Rust dan Supabase. Konfigurasi integrasi tersedia di [.env.example](.env.example). NEXT_PUBLIC_APP_URL boleh dibaca browser. Simpan semua variabel lainnya hanya di backend.

### Windows tanpa linker MSVC

Mesin pengembangan ini memakai Rust GNU dengan rust-lld dan dlltool dari LLVM-MinGW. Skrip hanya mengatur sesi PowerShell aktif. Skrip juga memeriksa dlltool bawaan Rust GNU. Jika keduanya tidak tersedia, ekstrak [LLVM-MinGW](https://github.com/mstorsjo/llvm-mingw/releases) versi x86_64 dengan dlltool.exe dan berikan direktori bin melalui parameter -LlvmBin.

```powershell
& "$HOME/.cargo/bin/rustup.exe" toolchain install stable-x86_64-pc-windows-gnu --profile minimal --component clippy,rustfmt
. .\scripts\windows-gnu.ps1
cargo run --bin local
```

## Arsitektur

Folder awal kosong. npm workspaces mengelola aplikasi web. Cargo workspace mengelola pustaka API, server lokal, pemeriksa database dan fungsi Vercel. Rust memvalidasi kredensial, sesi dan cakupan data. Next.js memeriksa sesi di server sebelum merender dashboard.

| Lokasi | Tanggung jawab |
| --- | --- |
| apps/web/app | App Router, redirect / ke /login, /admin, dan dua grup (protected) untuk halaman yang memerlukan autentikasi |
| apps/web/components | Formulir, identitas, layout, navigasi, ringkasan dan status kosong |
| apps/web/app/globals.css, components/ui | Token Tailwind, Button dan Input bergaya shadcn/ui, fokus, motion dan responsivitas |
| apps/web/lib/navigation.ts | Daftar halaman, ikon dan deskripsi |
| apps/web/public/studi.webp | Ilustrasi asli yang dibuat untuk halaman masuk |
| apps/web/api/router.rs | Satu fungsi Vercel untuk seluruh API Axum |
| apps/api/src | Router, pool SQLx, bin/local.rs dan bin/check_db.rs |
| supabase/migrations | 10 tabel PRD dengan RLS dan riwayat migrasi |
| tests | Pengujian HTTP, migrasi dan browser |
| docs | [PRD](docs/PRD.md), [API](docs/API.md), [database](docs/DATABASE.md), [laporan](docs/TAHAP-1.md) |

## Verifikasi

Catatan pengukuran, region server, dan optimasi navigasi tersedia di [performa navigasi](docs/PERFORMANCE.md).

Pastikan port 4098 dan 4099 tersedia untuk uji HTTP. Playwright menggunakan Google Chrome dan port 3210. Alternatifnya jalankan `npx playwright install chromium` lalu atur BROWSER_CHANNEL menjadi chromium.

```sh
npm run lint
npm run typecheck
npm run build
npm test
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo build --workspace
node --test tests/api.mjs
npm run test:dashboard
```

Uji dashboard memerlukan build web dan Rust terbaru, Chrome dan port 3287 yang kosong. Uji ini menjalankan Rust dengan database PGlite sementara serta akun uji acak. Skenario mencakup pembatasan data antarperan, histori lintas halaman, filter tugas, profil, perubahan kata sandi dan pencabutan sesi. Kredensial Supabase asli tidak digunakan.

Uji dashboard juga memeriksa alur pengerjaan dan pengumpulan. Jalankan pengujian API tugas terisolasi dengan perintah berikut.

```powershell
$env:HANI_API_EXERCISE_ONLY='1'
node --test tests/dashboard.mjs
Remove-Item Env:HANI_API_EXERCISE_ONLY
```

Untuk uji integrasi opsional yang memakai kuota penyedia, aktifkan HANI_TEST_GEMINI=1 atau HANI_TEST_CLOUDINARY=1 bersama HANI_API_EXERCISE_ONLY=1 dan gunakan `node --env-file=.env --test tests/dashboard.mjs`. Uji Cloudinary mengunggah gambar kosong dan menghapusnya kembali. Aktifkan HANI_TEST_READABLE=1 untuk menguji gambar berisi contoh jawaban. Uji antrean terpisah menggunakan HANI_TEST_QUEUE=1 dengan node --test tests/dashboard.mjs tanpa kunci Gemini.

## Target satu proyek Vercel

1. Impor repositori dengan Root Directory **apps/web**, preset Next.js dan akses berkas di luar Root Directory aktif agar Cargo workspace, apps/api dan lockfile tersedia. Gunakan perintah build bawaan preset.
2. Manifest apps/web/Cargo.toml mendaftarkan satu binary `api-router`. Konfigurasi apps/web/vercel.json meneruskan `/api/v1/:path*` ke `/api/router`, mengikuti [contoh resmi Rust Axum](https://github.com/vercel/examples/tree/main/rust/axum). Router Axum menangani seluruh endpoint dengan pemeriksaan autentikasi yang sama. Jangan menambahkan satu file Rust per endpoint: setiap file di direktori api menjadi fungsi terpisah dan dapat melampaui batas 12 fungsi Hobby. Rewrite port 4000 hanya aktif di luar Vercel.
3. Atur variabel lingkungan per target. Health tidak memerlukan kunci. Saat menghubungkan Supabase ikuti [panduan database](docs/DATABASE.md). Login memerlukan SESSION_SECRET dan DATABASE_URL. Lihat [API](docs/API.md) untuk konfigurasi panggilan internal.
4. Pada Preview, periksa log build Next.js dan fungsi Rust. Pastikan /login dan /admin tampil, lalu uji GET /api/v1/health untuk HTTP 200 dan JSON status ok. Periksa bahwa fungsi ditemukan pada jalur tersebut. Build dan routing di cloud masih perlu diverifikasi sebelum produksi.
