# Supabase PostgreSQL

Tujuh migrasi telah diterapkan pada proyek Supabase yang ditunjuk .env. Seluruh tabel aplikasi memakai RLS. Hak akses langsung anon dan authenticated dicabut. Akses data aplikasi melalui backend Rust dengan pemeriksaan sesi, role, dan kepemilikan. Sinyal Supabase Realtime hanya memicu pembacaan ulang. Isi pesan dan identitas pengguna tetap diakses melalui API.

| Kelompok | Tabel |
| --- | --- |
| Identitas | profiles |
| Pembelajaran | tasks, questions, submissions, evaluations |
| Percakapan | conversations, messages |
| Informasi dan audit | notifications, activity_logs, grading_audit_logs |

NPM bertipe teks dan unik. Jawaban draf disiapkan melalui submissions. Relasi gabungan membatasi jawaban pada pemilik tugas. Migrasi autentikasi menambahkan tiga tabel internal untuk kredensial, sesi dan pembatasan percobaan. Lihat [panduan akun](AUTH.md). Tidak ada penyalinan dari browser karena implementasi pratinjau belum menyimpan data pengguna. Jangan simpan data aplikasi dalam localStorage, sessionStorage, atau IndexedDB.

## Menjalankan migrasi

1. Gunakan Node.js 24 dan npm ci. Untuk proyek baru, salin .env.example ke .env jika belum ada. Isi SUPABASE_URL dengan origin proyek tanpa /rest/v1/. Pakai DATABASE_URL koneksi langsung proyek yang sama, dengan kata sandi di-URL-encode tanpa tanda kurung placeholder. Koneksi migrasi memerlukan akses jaringan ke host database. Jangan bagikan file .env.
2. Jalankan `npm run db:check` untuk mencoba semua migrasi tertunda dalam transaksi yang dibatalkan. Skrip menggunakan CA Supabase di supabase/prod-ca-2021.crt untuk memverifikasi TLS.
3. Jalankan `npm run db:migrate` untuk menyimpan transaksi. Riwayat berkas dan checksum disimpan dalam hani_internal.migrations. Gunakan satu jalur migrasi ini. Riwayatnya terpisah dari Supabase CLI. Jangan menjalankan ulang SQL secara manual atau mengubah berkas yang sudah diterapkan.
4. Jalankan `cargo run --bin check_db` untuk menguji koneksi Rust dan RLS profiles. Jalankan `node --test tests/migration.test.mjs` untuk tes PGlite terisolasi.

## Konfigurasi

DATABASE_URL lokal memakai koneksi langsung untuk migrasi. Untuk runtime serverless gunakan URL pooler transaksi dari panel Connect Supabase. SQLx memakai maksimum dua koneksi per pool, waktu tunggu lima detik, verifikasi TLS untuk Supabase, dan cache statement dimatikan.

SUPABASE_ANON_KEY menerima kunci publishable atau anon untuk Realtime. Jika kosong, chat memakai sinkronisasi berkala. SUPABASE_SERVICE_ROLE_KEY hanya untuk backend. Kunci ini tidak boleh dipakai sebagai pengganti anon key. SESSION_SECRET digunakan untuk digest sesi. GEMINI_MODEL ditetapkan ke gemini-3.1-flash-lite setelah pengujian pembuatan soal. Lampiran menggunakan Cloudinary dengan akses authenticated.
