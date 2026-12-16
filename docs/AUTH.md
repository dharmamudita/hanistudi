# Akses dan pengujian akun

- Pengguna masuk di /login. Pengelola mengetik /admin langsung. Tidak ada tautan antarformulir.
- Dashboard untuk pengguna di /dashboard. Dashboard pemantauan di /admin/dashboard.
- Pengaturan memuat nama, NPM atau ID akun dan tombol Keluar dari akun. Logout mencabut sesi saat ini.
- Jalankan npm run db:check lalu npm run db:migrate untuk menyiapkan database baru. Migrasi ketiga membuat credentials, sessions dan login_limits di schema hani_internal. Tidak ada akun atau kata sandi di migrasi.
- Provisioning awal hanya untuk database baru. Binary Rust provision membaca dua pasangan ID numerik dan kata sandi lewat stdin dalam bentuk array JSON, urutan pengguna lalu pengelola. Gunakan input rahasia dari pengelola kredensial. Jangan gunakan argumen command line atau simpan kata sandi di repositori. Kedua INSERT atomik. Duplikat membatalkan transaksi.
- npm test menguji migrasi terisolasi, akses anonim, validasi dan kegagalan formulir tanpa akun nyata. Pengujian dengan akun sungguhan tersedia melalui fungsi run di tests/auth.mjs. Masukkan pasangan melalui proses uji tepercaya di memori. Pengujian ini memperbarui waktu login, melakukan satu percobaan lintas peran untuk setiap akun dan mencabut sesi uji.
- Profil dan kata sandi bisa diubah melalui Pengaturan. Pengguna juga dapat menyimpan program studi. Setelah mengganti kata sandi, login kembali di setiap perangkat.
- Sesi berakhir 12 jam sejak masuk. Masuk ulang untuk melanjutkan tugas yang masih aktif. Tenggat tugas tetap berjalan selama pengguna keluar.
- Pengguna dapat membuat latihan melalui /tasks/new dan melanjutkan tugas dari /tasks.
- Pengguna membuka /chat dan pengelola membuka /admin/chat. Riwayat percakapan disimpan di PostgreSQL.
- Admin mengelola akun melalui /admin/users. Perubahan NPM, reset kata sandi dan penonaktifan mencabut sesi pengguna. Tombol chat berada di kanan bawah beranda untuk kedua peran.
- Pembuatan sesi, penggantian kata sandi dan perubahan akun mengunci baris profil yang sama. Login memeriksa ulang NPM/ID, peran, status aktif dan hash kata sandi setelah verifikasi Argon2, sehingga perubahan admin yang selesai selama verifikasi tidak dapat dilewati. Uji regresi ada di tests/login-session.test.mjs dan dijalankan melalui npm test.
