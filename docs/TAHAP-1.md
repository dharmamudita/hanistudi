# Hasil tahap pertama

## Cakupan berjalan

- Login pengguna dengan NPM dan login admin dengan username atau email. Validasi lokal, pesan kesalahan, tampil atau sembunyikan kata sandi, serta tautan antarhalaman.
- Pratinjau /dashboard dengan sapaan WIB, tanggal, empat statistik kosong dan tautan tugas serta chat. Pratinjau /admin/dashboard dengan enam statistik dan bagian aktivitas harian.
- Menu atas mulai 768 px dan menu bawah tetap di ponsel dengan safe area. Indikator aktif menggunakan Motion. Rute tugas, histori, pengaturan, pengguna admin dan chat menampilkan keterangan ketersediaan.
- Plus Jakarta Sans dan Inter lokal, Lucide, warna PRD, fokus keyboard, skeleton rute dan preferensi pengurangan animasi.

## Bukti visual

| Tampilan | Desktop | Ponsel |
| --- | --- | --- |
| Login pengguna | [1440](preview/login1440.png) | [390](preview/login390.png) |
| Login admin | [1440](preview/admin1440.png) | [390](preview/admin390.png) |
| Dashboard pengguna | [1440](preview/home1440.png) | [390](preview/home390.png) |
| Dashboard admin | [1440](preview/monitor1440.png) | [390](preview/monitor390.png) |

## Verifikasi lokal

ESLint, TypeScript strict, build Next.js, rustfmt, Clippy dan build Cargo lulus. Sepuluh skenario Chrome mencakup dua peran pada lebar 320, 390, 768, 1024 dan 1440 piksel. Dua tes Rust memeriksa router dan pool. Dua tes HTTP memeriksa server lokal dan binary Vercel dalam mode pengembangan. Satu tes PGlite memeriksa migrasi, constraint, izin dan RLS.

## Belum diverifikasi atau belum dibangun

- Deployment Vercel. Koneksi dan migrasi Supabase sudah diverifikasi setelah tahap pertama, lihat [database](DATABASE.md). Pengujian browser menggunakan emulasi lebar layar Chrome, belum di perangkat iOS atau Android fisik.
- Tahap 2 mencakup verifikasi kredensial, loading permintaan login, Argon2id, cookie sesi, CSRF, rate limit, RBAC dan proteksi halaman.
- Data dashboard, profil, notifikasi, filter, tugas, timer, penilaian Gemini, upload Cloudinary, chat realtime dan pengaturan tetap dalam tahap berikutnya. Status kosong tidak mewakili performa akademik pengguna.
