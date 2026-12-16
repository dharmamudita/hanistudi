# Performa navigasi

Pengukuran 16 Desember 2026 dari koneksi pengembangan Indonesia, tiga sampel berurutan tanpa sesi pengguna:

| Endpoint | Sebelum perubahan region |
| --- | --- |
| Health | 269–414 ms |
| Pemeriksaan sesi tidak valid | 690–806 ms |
| Dashboard → login untuk sesi tidak valid | 721–756 ms |

Header respons menunjukkan `sin1::iad1`, sedangkan host pooler database menunjukkan `eu-west-1` (Irlandia). Angka ini mencakup jaringan dan waktu server; bukan waktu SQL murni, bukan p95, dan tidak mewakili dashboard dengan sesi pengguna aktif.

## Perubahan

- `apps/web/vercel.json` menempatkan fungsi di `dub1` dekat database, mengikuti [panduan region Vercel](https://vercel.com/docs/functions/configuring-functions/region). Data statis tetap dilayani CDN. Verifikasi region melalui header setelah deployment; jika database dipindahkan, tinjau konfigurasi ini kembali.
- Filter memakai `next/form` agar pencarian tidak memuat ulang dokumen browser. Uji browser memastikan dokumen tetap sama dan hasil filter tetap benar.
- Badge dan koneksi Realtime chat hanya aktif di beranda atau halaman chat. Heartbeat tetap berjalan untuk mempertahankan status online saat pengguna membuka halaman lain. Saat kembali ke beranda, badge diambil kembali.
- Menu memberi indikator ketika navigasi menunggu. Indikator ini hanya memberi umpan balik; bukan pengganti pengurangan waktu respons.

Tidak ada cache lintas pengguna atau penghapusan pemeriksaan sesi/role. API tetap memakai cookie dan validasi database pada setiap permintaan.

## Bingkai halaman dan tema

Navigasi Hani Study kini berada pada layout bersama untuk halaman pengguna dan pengelola. Layout hanya berisi navigasi publik, tanpa data pribadi atau permintaan sesi tambahan. Setiap halaman tetap memeriksa akun, dan API tetap memeriksa izin secara mandiri. Halaman pengerjaan latihan mempertahankan tampilan fokus tersendiri.

Loading dan error halaman berada di dalam bingkai tersebut sehingga navbar tetap terpasang saat isi berganti. `scrollbar-gutter: stable` mencegah pergeseran horizontal akibat panjang halaman. Penanda menu memakai perubahan warna CSS tanpa pustaka animasi pada navbar. Tes browser memeriksa identitas elemen header dan kestabilan geometrinya setelah navigasi pada lebar 390 dan 1280 piksel.

Tema memakai pink pastel, rose untuk menu aktif, serta motif pita dari gambar referensi pengguna. Aset motif berukuran sekitar 26 KB; gambar referensi lainnya tidak dimuat oleh aplikasi.

## Verifikasi

Jalankan `node --env-file=.env.vercel scripts/check-performance.mjs` untuk sembilan permintaan ringan yang sama setelah deployment. Skrip hanya memakai token dummy, tidak membuat akun atau tugas, dan tidak mencetak isi respons. Bandingkan beberapa sampel dengan mempertimbangkan cold start dan kondisi jaringan. Uji navigasi dengan akun aktif tetap diperlukan untuk pengukuran pengalaman pengguna lengkap.

`npm run test:dashboard` mencakup kedua peran, filter tanpa reload, pembatasan akses, dan pengaturan. `HANI_CHAT_BROWSER=1` dengan `node --test tests/dashboard.mjs` menguji percakapan dua sesi menggunakan database sementara.

## Batas pemeriksaan keamanan

Pemeriksaan ini bukan audit keamanan menyeluruh. Aset browser hasil build diperiksa terhadap nilai rahasia backend lokal, file environment tidak dilacak Git, dan `npm audit --omit=dev` tidak melaporkan advisori dependency produksi pada saat pemeriksaan. Kredensial yang pernah dibagikan tetap harus dirotasi dan diperbarui pada environment terkait.
