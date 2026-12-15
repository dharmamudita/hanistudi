# Hani Studi · Tahap 1

Belajar dengan tenang, bertumbuh setiap hari.

Antarmuka ini merupakan pratinjau publik. Formulir memvalidasi data uji secara lokal dan mengosongkan kata sandi saat isian valid. Belum ada autentikasi, sesi, hak akses atau data akun. Jangan masukkan kredensial asli. Tautan pratinjau di bawah formulir membuka layout tanpa login.

## Menjalankan aplikasi

Gunakan Node.js 24, npm, Rust stable dan toolchain linker yang sesuai. Jalankan dari akar proyek.

```sh
npm ci
npm run dev
```

Di terminal kedua jalankan `cargo run --bin local`. Buka [login](http://localhost:3000/login), [login admin](http://localhost:3000/admin) atau [health](http://localhost:3000/api/v1/health). UI dapat dijalankan tanpa database. Konfigurasi integrasi tersedia di [.env.example](.env.example). NEXT_PUBLIC_APP_URL boleh dibaca browser. Simpan semua variabel lainnya hanya di backend.

### Windows tanpa linker MSVC

Mesin pengembangan ini memakai Rust GNU dengan rust-lld dan dlltool dari LLVM-MinGW. Skrip hanya mengatur sesi PowerShell aktif. Jika folder sementara sudah dibersihkan, ekstrak [LLVM-MinGW](https://github.com/mstorsjo/llvm-mingw/releases) versi x86_64 dengan dlltool.exe dan berikan direktori bin melalui parameter -LlvmBin.

```powershell
& "$HOME/.cargo/bin/rustup.exe" toolchain install stable-x86_64-pc-windows-gnu --profile minimal --component clippy,rustfmt
. .\scripts\windows-gnu.ps1
cargo run --bin local
```

## Arsitektur

Folder awal kosong. npm workspaces mengelola aplikasi web. Cargo workspace mengelola pustaka API, server lokal, pemeriksa database dan fungsi Vercel. Batas antarperan di UI saat ini hanya untuk navigasi. Sebelum menghubungkan data, hapus pratinjau publik, wajibkan sesi dan periksa role serta kepemilikan di Rust.

| Lokasi | Tanggung jawab |
| --- | --- |
| apps/web/app | App Router, redirect / ke /login, /admin, dan dua grup (preview) dengan daftar rute statis |
| apps/web/components | Formulir, identitas, layout, navigasi, ringkasan dan status kosong |
| apps/web/app/globals.css, components/ui | Token Tailwind, Button dan Input bergaya shadcn/ui, fokus, motion dan responsivitas |
| apps/web/lib/navigation.ts | Daftar halaman, ikon dan deskripsi |
| apps/web/public/studi.webp | Ilustrasi asli yang dibuat untuk halaman masuk |
| apps/web/api/v1/health.rs | Adaptor Vercel untuk Axum |
| apps/api/src | Router, pool SQLx, bin/local.rs dan bin/check_db.rs |
| supabase/migrations | 10 tabel PRD dengan RLS dan riwayat migrasi |
| tests | Pengujian HTTP, migrasi dan browser |
| docs | [PRD](docs/PRD.md), [API](docs/API.md), [database](docs/DATABASE.md), [laporan](docs/TAHAP-1.md) |

## Verifikasi

Hentikan server lokal sebelum uji HTTP agar port 4000 dan 4099 tersedia. Playwright menggunakan Google Chrome dan port 3210. Alternatifnya jalankan `npx playwright install chromium` lalu atur BROWSER_CHANNEL menjadi chromium.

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
```

## Target satu proyek Vercel

1. Impor repositori dengan Root Directory **apps/web**, preset Next.js dan akses berkas di luar Root Directory aktif agar Cargo workspace, apps/api dan lockfile tersedia. Gunakan perintah build bawaan preset.
2. Periksa [panduan runtime Rust Vercel](https://vercel.com/docs/functions/runtimes/rust). Manifest apps/web/Cargo.toml mendaftarkan health sebagai binary. Adaptor Vercel memakai router bersama tanpa menjalankan server lokal. Rewrite port 4000 hanya aktif di luar Vercel.
3. Atur variabel lingkungan per target. Health tidak memerlukan kunci. Saat menghubungkan Supabase ikuti [panduan database](docs/DATABASE.md). Gemini, Cloudinary dan sesi belum digunakan.
4. Pada Preview, periksa log build Next.js dan fungsi Rust. Pastikan /login dan /admin tampil, lalu uji GET /api/v1/health untuk HTTP 200 dan JSON status ok. Periksa bahwa fungsi ditemukan pada jalur tersebut. Build dan routing di cloud masih perlu diverifikasi sebelum produksi.
