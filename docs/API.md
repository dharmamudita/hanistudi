# API Hani Studi

Router Rust berada di `apps/api/src`. Server lokal membaca .env dari akar dan mendengarkan 127.0.0.1 port 4000. Next.js meneruskan permintaan lokal /api/v1/* ke sana. Di Vercel satu binary api-router menangani semua endpoint melalui VercelLayer.

## Penilaian terjadwal di Vercel

GET /api/v1/jobs/grading memeriksa kesiapan dan POST memproses satu tugas dari antrean. Keduanya memerlukan token HMAC khusus scheduler, berbeda dari cookie pengguna. POST juga memerlukan x-hani-request: 1. Klaim dan revision yang sudah ada mencegah dua proses menyimpan hasil penilaian yang saling menimpa.

Setelah deployment dan environment aktif, jalankan `node --env-file=.env.vercel scripts/grading-scheduler.mjs --apply`. Skrip memeriksa endpoint, mengaktifkan pg_net, menyimpan URL/token di Supabase Vault, dan menjadwalkan pemeriksaan setiap menit lewat pg_cron. API hanya dipanggil jika ada tugas siap dinilai. Tidak perlu menambahkan environment rahasia baru. Jalankan lagi setelah mengganti SESSION_SECRET atau domain. Untuk menonaktifkan jadwal, jalankan `select cron.unschedule('hani-studi-grade-pending')` melalui SQL Editor Supabase.

Pengujian terisolasi: atur HANI_TEST_SCHEDULER=1 lalu jalankan `node --test tests/dashboard.mjs`. Uji mematikan worker lokal dan tidak memakai kunci Gemini; memastikan permintaan tanpa token ditolak dan tugas kedaluwarsa diproses melalui pemicu HTTP. Aktivasi cloud dan penilaian AI nyata perlu diverifikasi terpisah.

| Metode | Path | Fungsi |
| --- | --- | --- |
| GET | /api/v1/health | Liveness Rust tanpa pemeriksaan database |
| POST | /api/v1/auth/login | Login NPM dengan role USER |
| POST | /api/v1/auth/admin/login | Login ID akun dengan role ADMIN |
| GET | /api/v1/auth/me | Identitas, statistik dan aktivitas sesuai sesi |
| POST | /api/v1/auth/logout | Cabut sesi aktif dan hapus cookie |
| PATCH | /api/v1/users/me | Perbarui nama akun sendiri dan program studi pengguna |
| PATCH | /api/v1/users/me/password | Verifikasi kata sandi lama, ubah hash dan cabut semua sesi akun |
| POST | /api/v1/tasks | Buat latihan dari materi dengan Gemini |
| GET | /api/v1/tasks/{id} | Soal, jawaban pengguna, revisi dan waktu server |
| PATCH | /api/v1/tasks/{id} | Simpan draf |
| POST | /api/v1/tasks/{id} | Kumpulkan jawaban |
| GET | /api/v1/tasks/{id}/evaluation | Lihat jawaban dan hasil sebagai pemilik atau admin |
| POST | /api/v1/tasks/{id}/evaluation | Mulai penilaian atau ulangi pemeriksaan sebagai admin |
| POST | /api/v1/tasks/{id}/paper | Kumpulkan semua lembar jawaban sebelum tenggat |
| GET | /api/v1/tasks/{id}/paper/{n}.pdf | Unduh PDF jawaban sebagai pemilik atau pengelola |
| POST | /api/v1/tasks/{id}/evidence | Lampiran tambahan khusus pengumpulan lama |
| GET | /api/v1/chat | Badge, daftar pengguna atau riwayat percakapan |
| POST | /api/v1/chat | Kirim pesan dengan request berupa UUID, text dan file opsional |
| PATCH | /api/v1/chat | Perbarui waktu aktif atau tandai pesan dibaca |

POST /api/v1/manage menerima action avatar, preferences, notices, account, system atau note. Pengelolaan akun, konfigurasi latihan dan catatan tugas memerlukan sesi admin. Migrasi ketujuh menambahkan preferensi profil, konfigurasi latihan, catatan admin dan pemberitahuan tugas.

## Pesan

Parameter view menerima badge, inbox atau thread. Inbox khusus admin mendukung q, unread dan page dengan 20 pengguna per halaman. Thread menampilkan 30 pesan terakhir. Gunakan before berisi UUID pesan paling awal untuk melihat halaman sebelumnya. Admin menyertakan student berupa UUID profil pengguna pada thread dan saat mengirim atau membaca pesan. Akun pengguna otomatis memakai identitas sesi sendiri.

POST menerima hingga 4.000 karakter dan gambar JPG, PNG atau WebP maksimal 3 MiB dalam format lampiran yang sama dengan latihan. Gunakan request yang sama jika pengiriman perlu diulang. PATCH dengan objek kosong mengirim tanda aktif. PATCH dengan through berupa UUID pesan terakhir menandai pesan masuk sampai batas tersebut. Status online berdasarkan aktivitas dalam 65 detik terakhir.

## Latihan

Hanya pengguna pemilik yang dapat membuka dan memperbarui latihan. Pembuatan menerima request (UUID unik per formulir), course, topic, description, difficulty (EASY, MEDIUM, HARD, MIXED), count (5, 10, 15, 20) dan array files opsional (file tunggal lama masih diterima). Gunakan kembali UUID yang sama saat mencoba ulang permintaan yang terputus. Materi teks tanpa lampiran memerlukan minimal 30 karakter. Lampiran memakai objek name, mime dan data (base64 tanpa awalan). Maksimal 8 berkas, total 3 MiB. Materi mendukung PDF, PNG, JPEG dan WebP. Permintaan evidence menerima objek gambar langsung.

Parameter opsional `focus` menerima `auto` (bawaan), `calculation`, `table`, atau `journal`. Dua pilihan terakhir menyertakan tabel di teks soal. Kunci jurnal harus memiliki debit dan kredit seimbang. Pada hasil penilaian, `items[].checks` dapat berisi catatan pemeriksaan angka. Server memeriksa operasi dua bilangan nonnegatif dengan hasil eksak, termasuk perkalian persentase, serta total debit dan kredit dengan format angka Indonesia hingga dua tempat desimal. Rumus kompleks dan pembulatan tetap dinilai AI. Uji PDF jurnal sintetis memakai HANI_API_EXERCISE_ONLY=1, HANI_TEST_JOURNAL=1 dan HANI_TEST_GEMINI=1 dengan perintah uji di bawah. Uji ini menggunakan kuota Gemini.

POST /paper menerima revision dan files dengan minimal satu berkas. Server memeriksa pemilik, waktu dan revisi sebelum mengunci kiriman lengkap. Foto tersimpan di Cloudinary, PDF jawaban di hani_internal.answer_pdfs melalui migrasi kedelapan. AI membaca seluruh lampiran sesuai urutan tanpa melihat kunci, lalu menilai transkripsi per nomor. Huruf pilihan ganda dicocokkan dengan opsi di server. Jika waktu habis tanpa berkas, pengumpulan kertas masuk NEEDS_REVIEW tanpa skor. Uji integrasi opsional memakai HANI_API_EXERCISE_ONLY=1, HANI_TEST_PAPER=1 dan HANI_TEST_GEMINI=1 dengan node --env-file=.env.vercel --test tests/dashboard.mjs. Uji ini menggunakan layanan eksternal dengan lembar contoh dan database lokal sementara.

Khusus latihan lama, PATCH dan POST pada tugas menerima revision dan answers berupa pemetaan UUID soal ke teks hingga 5.000 karakter. Pilihan ganda memakai teks opsi. Status 409 menandakan revisi berbeda atau unggahan sudah ditutup. Status 410 menandakan tugas sudah ditutup. Muat ulang untuk mendapatkan jawaban terakhir yang tersimpan. Setelah tenggat, server mengunci perubahan. Migrasi keempat mengaktifkan pengumpulan otomatis per menit jika pg_cron tersedia. API juga memeriksa tenggat saat membaca data. Filter min dan max menerima nilai bulat 0 sampai 100 pada daftar tugas dan histori.

## Penilaian

Migrasi kelima menambahkan grading_started_at. Backend mengambil satu tugas dengan pembaruan atomik, lalu memeriksa revisi sebelum menyimpan hasil. Jika proses terhenti, tugas dapat diambil lagi setelah tiga menit. Tugas dengan foto dapat dinilai segera. Foto dan PDF diteruskan ke Gemini untuk transkripsi dan pemeriksaan. Foto kosong atau tidak terbaca menghasilkan NEEDS_REVIEW tanpa skor. Kegagalan layanan atau format menghasilkan GRADING_FAILED. Pengelola bisa mengulang kedua status tersebut.

Nilai akhir adalah rata-rata tertimbang dari persentase tiap soal, dibulatkan ke dua angka desimal. Pilihan ganda berbobot 1, uraian 2, hitungan dan analisis 3, studi kasus 4. Kunci pilihan ganda diperiksa oleh server. Pembahasan dan jawaban acuan tersedia sesudah penilaian selesai.

## Sesi

Login membutuhkan JSON dengan dua string identifier dan password. Setiap POST dan PATCH membutuhkan header X-Hani-Request bernilai 1. Jangan aktifkan CORS lintas origin untuk rute sesi. Respons autentikasi memakai Cache-Control private, no-store. Status 401 menandakan sesi atau kredensial tidak valid. Status 403 menandakan permintaan ditolak. Status 429 menandakan batas percobaan tercapai. Status 503 menandakan layanan belum siap.

Cookie hani_session bersifat HttpOnly, SameSite=Lax dan Secure kecuali untuk konfigurasi pengembangan HTTP lokal. Token acak berlaku 12 jam tanpa perpanjangan otomatis. Server menyimpan digest dengan HMAC menggunakan SESSION_SECRET. Penggantian kunci mengakhiri sesi lama. Akun nonaktif tidak dapat mengakses data.

Halaman dilindungi di server Next.js menggunakan /auth/me. SQL membatasi data berdasarkan role profil di database. Ringkasan menggunakan zona waktu Asia/Jakarta. Jumlah masuk hari ini mencakup akun pengguna yang terakhir berhasil login hari ini, termasuk pengujian.

### Kueri dashboard

Gunakan `GET /api/v1/auth/me?view=history&page=2`. Daftar tugas, histori dan pengguna memakai 10 entri per halaman. Nilai matches menunjukkan jumlah hasil setelah penyaringan. Dashboard pengelola memuat lima tugas dan empat pengguna terbaru.

| Parameter | Arti |
| --- | --- |
| view | dashboard, users, history atau tasks |
| q | Kata kunci, maksimal 100 karakter |
| page | Nomor halaman mulai 1 |
| days | 0 semua waktu, 1 hari ini, -1 kemarin, 7 atau 30 hari terakhir |
| status | Status tugas sesuai skema atau active dan inactive untuk daftar pengguna |
| student | UUID pengguna untuk membatasi daftar tugas pengelola |

Histori memakai tanggal pengumpulan, daftar tugas memakai tanggal dibuat. Grafik dan statistik keseluruhan tetap menggunakan seluruh data yang boleh diakses. Aktivitas harian dihitung dari pengumpulan tugas. Hari beruntun dihitung sampai hari ini atau kemarin jika hari ini belum ada pengumpulan.

### Pengaturan

PATCH memerlukan cookie sesi dan header X-Hani-Request bernilai 1. Kirim JSON profil dengan name (1–80 karakter) dan program (maksimal 160 karakter, kosong untuk menghapus). NPM, role dan status aktivasi tidak dapat diubah di sini.

Perubahan kata sandi memakai currentPassword dan newPassword. Kata sandi baru harus berbeda dan panjangnya minimal 8 karakter hingga 128 byte. Setelah sukses, server mengembalikan 204 dan mengakhiri semua sesi akun. Status 422 menunjukkan input tidak valid. Verifikasi kata sandi dibatasi enam percobaan per sepuluh menit.

Untuk Vercel, aktifkan variabel sistem VERCEL_URL dan VERCEL_ENV serta atur DATABASE_URL, SESSION_SECRET dan NEXT_PUBLIC_APP_URL. Pada production, pemeriksaan sesi memakai origin HTTPS NEXT_PUBLIC_APP_URL (atau VERCEL_PROJECT_PRODUCTION_URL jika belum diisi), bukan URL deployment unik yang dapat dilindungi Vercel Authentication. Pada Preview, pemeriksaan tetap menuju VERCEL_URL deployment itu sendiri; siapkan VERCEL_AUTOMATION_BYPASS_SECRET bila Deployment Protection aktif. Domain produksi yang dilindungi juga memerlukan bypass tersebut. Redirect API ditolak tanpa meneruskan cookie ke tujuan lain. Uji routing dan cookie lewat HTTPS sebelum produksi.
