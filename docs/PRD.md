# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# HANI STUDI
### Personal Learning Management & AI Study Companion

**Versi:** 1.0  
**Platform:** Responsive Web Application (PWA-ready)  
**Target:** Desktop, Tablet, dan Mobile  
**Bahasa:** Indonesia  
**Status:** Development Specification

---

# 1. PROJECT OVERVIEW

## 1.1 Nama Produk
**Hani Studi**

## 1.2 Deskripsi

Hani Studi adalah platform pembelajaran pribadi berbasis web yang dirancang untuk membantu pengguna mengatur kegiatan belajar, mengerjakan tugas harian, melakukan evaluasi akademik, dan meningkatkan pemahaman materi perkuliahan dengan bantuan Artificial Intelligence.

Platform ini memiliki dua tipe akun:

1. **Admin:** Bertugas memantau aktivitas belajar pengguna, mengelola akun, melihat hasil pengerjaan, dan berkomunikasi melalui fitur chat.
2. **Pengguna:** Bertugas melakukan kegiatan belajar, membuat tugas menggunakan AI, mengerjakan soal, mengunggah jawaban, dan melihat hasil evaluasi.

Sistem AI menggunakan Google Gemini API untuk menghasilkan soal berdasarkan materi yang dipelajari dan mengevaluasi hasil pengerjaan pengguna.

## 1.3 Tujuan Produk

- Membuat aktivitas belajar lebih terstruktur.
- Memberikan latihan soal yang relevan dengan materi perkuliahan.
- Membantu pengguna memahami kesalahan melalui evaluasi AI.
- Memantau konsistensi belajar harian.
- Menyediakan komunikasi langsung antara admin dan pengguna.
- Menciptakan pengalaman belajar yang menyenangkan dan tidak membosankan.

---

# 2. TECHNOLOGY STACK

Gunakan teknologi berikut. Jangan mengganti stack tanpa alasan teknis yang kuat.

| Komponen | Teknologi |
|---|---|
| Frontend | Next.js (App Router) |
| Bahasa frontend | TypeScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Icon | Lucide React |
| Animation | Framer Motion / Motion |
| Backend | Rust |
| Backend Framework | Axum |
| Database | Supabase PostgreSQL |
| Database Query | SQLx |
| Authentication | Custom NPM + Password |
| AI | Google Gemini API |
| Image Storage | Cloudinary |
| Realtime Chat | Supabase Realtime |
| Frontend Hosting | Vercel |
| Backend Hosting | Vercel Rust Runtime (jika kompatibilitas Axum terpenuhi) |

### Ketentuan deployment

Target deployment adalah satu project Vercel untuk frontend Next.js dan Rust API Functions.

Backend Rust harus mengikuti batasan runtime serverless Vercel. Jangan membuat asumsi bahwa Axum dapat berjalan sebagai server permanen di Vercel.

Jika implementasi Axum penuh tidak kompatibel dengan runtime yang tersedia, gunakan handler Rust yang kompatibel dengan Vercel Functions atau siapkan backend Rust terpisah sebagai alternatif.

Supabase digunakan sebagai database utama. Cloudinary digunakan untuk menyimpan gambar hasil pengerjaan tugas.

Semua API key, database credentials, dan secret harus berada di environment variables.

---

# 3. DESIGN SYSTEM & VISUAL IDENTITY

## 3.1 Konsep Visual

Buat tampilan dengan konsep:

**Soft Feminine Modern + Minimalist Academic + Premium Dashboard.**

Website harus memiliki karakter:
- Manis tetapi tidak kekanak-kanakan.
- Feminin tetapi tidak berlebihan.
- Profesional dan elegan.
- Modern seperti aplikasi SaaS premium.
- Memiliki sentuhan personal yang hangat.

Jangan membuat tampilan seperti template dashboard AI generik.

Hindari desain norak, terlalu banyak gradient, warna pink berlebihan, terlalu banyak card, shadow tebal, dan elemen dekoratif yang tidak memiliki fungsi.

## 3.2 Color Palette

Gunakan warna berikut sebagai pedoman utama.

| Nama | Hex | Fungsi |
|---|---|---|
| Primary Pink | #FF80BE | Tombol utama dan aksen |
| Soft Pink | #FFF0F7 | Background aksen |
| Pale Pink | #FFF7FA | Background alternatif |
| White | #FFFFFF | Background utama |
| Dark | #29232A | Teks utama |
| Secondary | #827681 | Teks sekunder |
| Border | #F0E5EB | Garis pembatas |
| Success | #36A879 | Status berhasil |
| Warning | #E8A34A | Peringatan |
| Danger | #E56B78 | Kesalahan |

Gunakan pink secara proporsional.

Jangan menjadikan seluruh halaman berwarna pink. Dominasi putih harus tetap dipertahankan.

## 3.3 Typography

Gunakan:
- Plus Jakarta Sans sebagai font utama.
- Inter sebagai alternatif untuk elemen data dan angka.

Judul menggunakan weight 600–700.
Isi menggunakan weight 400–500.

Gunakan ukuran font konsisten dan hierarki visual yang jelas.

## 3.4 UI Components

Gunakan:
- Border radius modern sekitar 12–18px.
- Shadow sangat lembut.
- Border tipis.
- Button dengan hover dan active state.
- Input dengan focus ring pink.
- Modal dengan backdrop blur ringan.
- Toast notification.
- Skeleton loading.
- Empty state yang didesain dengan baik.

Gunakan Lucide Icons untuk seluruh ikon antarmuka.

Jangan gunakan emoji sebagai pengganti ikon navigasi, tombol, atau elemen dashboard.

---

# 4. RESPONSIVE DESIGN

Website wajib memiliki tiga breakpoint utama:

- Mobile: 320px–767px.
- Tablet: 768px–1023px.
- Desktop: 1024px ke atas.

## 4.1 Desktop Navigation

Sidebar atau navbar desktop berada di bagian atas atau kiri dengan struktur navigasi yang konsisten.

Menu pengguna:
1. Beranda
2. Tugas
3. Histori
4. Pengaturan

Logo Hani Studi berada di sisi kiri.

Profile pengguna berada di sisi kanan.

## 4.2 Mobile Navigation

Untuk perangkat mobile, navigasi utama wajib berada di bawah layar seperti aplikasi mobile.

Gunakan fixed bottom navigation dengan empat menu:

- Beranda
- Tugas
- Histori
- Pengaturan

Ketentuan:
- Background putih.
- Active icon dan label berwarna #FF80BE.
- Inactive icon berwarna abu-abu.
- Border atau shadow tipis pada bagian atas.
- Memiliki safe-area inset untuk iOS.
- Tidak menutupi konten utama.
- Animasi perpindahan active state yang halus.

Tambahkan tombol chat floating di kanan bawah halaman beranda, dengan posisi yang tidak bertabrakan dengan bottom navigation.

---

# 5. AUTHENTICATION SYSTEM

## 5.1 Halaman Login Pengguna

Route:

`/login`

Halaman login menjadi halaman pertama ketika pengguna membuka website tanpa sesi aktif.

Tampilan:
- Logo Hani Studi.
- Judul sambutan.
- Subjudul singkat.
- Input NPM.
- Input Password.
- Tombol tampil/sembunyikan password.
- Tombol Login.
- Loading state.
- Error message yang informatif.

Contoh tulisan:

"Selamat datang kembali."

"Tempat kecil untuk belajar, bertumbuh, dan menjadi lebih baik setiap harinya."

Form:
- NPM.
- Password.

Login menggunakan NPM sebagai identifier pengguna.

Password harus di-hash dengan Argon2id atau algoritma password hashing yang aman.

Jangan pernah menyimpan password dalam bentuk plaintext.

## 5.2 Login Admin

Route khusus:

`/admin`

Ketika seseorang mengakses `/admin`, tampilkan halaman login admin yang berbeda dari halaman login pengguna.

Form:
- Username atau email admin.
- Password admin.

Admin tidak boleh login hanya berdasarkan URL.

Validasi role wajib dilakukan di backend.

Pengguna biasa yang mencoba membuka `/admin` harus mendapatkan halaman Unauthorized atau diarahkan kembali.

## 5.3 Role Management

Terdapat dua role:

**ADMIN**
- Akses seluruh dashboard admin.
- Memantau aktivitas pengguna.
- Melihat tugas dan hasil evaluasi.
- Mengakses histori.
- Menggunakan fitur chat.
- Mengelola pengaturan pengguna.

**USER**
- Mengakses beranda.
- Membuat dan mengerjakan tugas.
- Melihat histori.
- Mengatur profil.
- Mengakses chat admin.

Semua endpoint harus memiliki middleware atau pemeriksaan authorization berdasarkan role.

Jangan hanya menyembunyikan tombol berdasarkan frontend.

---

# 6. USER DASHBOARD

Route:

`/dashboard`

Dashboard merupakan halaman utama setelah pengguna berhasil login.

## 6.1 Header

Tampilkan:
- Sapaan berdasarkan waktu.
- Nama pengguna.
- Tanggal hari ini.
- Foto profil.
- Notifikasi.

Contoh:

"Selamat malam, Hani."

"Sudah siap belajar hari ini?"

Gunakan sapaan yang dinamis berdasarkan waktu lokal Asia/Jakarta.

## 6.2 Learning Overview

Tampilkan ringkasan aktivitas:

- Total tugas selesai.
- Total tugas dikerjakan.
- Rata-rata nilai.
- Streak belajar.

Setiap statistik menggunakan card minimalis dengan ikon.

## 6.3 Daily Learning Card

Tampilkan kartu aktivitas belajar hari ini.

Informasi:
- Status belajar hari ini.
- Tugas yang sedang berlangsung.
- Waktu pengerjaan.
- Progress.
- Tombol mulai belajar.

Status:
- Belum mulai.
- Sedang dikerjakan.
- Menunggu penilaian.
- Selesai.

## 6.4 Motivational Section

Tambahkan area motivasi yang tidak berlebihan.

Contoh:
- "Sedikit demi sedikit, kamu sedang berkembang."
- "Tidak harus sempurna, yang penting terus mencoba."
- "Setiap usaha kecil tetap berarti."

Konten dapat diambil secara acak dari database atau konfigurasi aplikasi.

Jangan membuat kata-kata motivasi memenuhi seluruh dashboard.

## 6.5 Chat Floating Button

Pada kanan bawah halaman beranda terdapat tombol chat.

Fitur:
- Ikon message-circle.
- Badge jumlah pesan belum dibaca.
- Badge hanya muncul jika terdapat pesan baru.
- Animasi pulse sangat halus ketika ada pesan baru.
- Klik membuka halaman chat.

Badge menampilkan jumlah pesan yang belum dibaca, bukan total seluruh pesan.

---

# 7. TASK MANAGEMENT SYSTEM

Route:

`/tasks`

Halaman tugas merupakan fitur utama Hani Studi.

Konsepnya adalah Daily Learning Assignment.

Pengguna mendapatkan tugas belajar harian yang dibuat berdasarkan materi yang sedang dipelajari.

## 7.1 Halaman Utama Tugas

Tampilkan:
- Tugas hari ini.
- Status pengerjaan.
- Riwayat tugas sebelumnya.
- Tombol buat tugas.
- Filter berdasarkan status dan tanggal.

Filter:
- Semua.
- Belum dikerjakan.
- Sedang dikerjakan.
- Menunggu penilaian.
- Selesai.

Tampilkan daftar tugas dalam card yang rapi.

## 7.2 Create Task Form

Ketika pengguna memilih tombol "Mulai Belajar", tampilkan form pembuatan tugas.

Form memiliki beberapa field:

**A. Informasi Mata Kuliah**
- Nama mata kuliah.
- Materi yang dipelajari.
- Topik atau subbab.

**B. Penjelasan Materi**

Textarea:

"Ceritakan materi apa yang kamu pelajari hari ini."

Pengguna dapat menjelaskan dengan bahasanya sendiri.

**C. Upload Materi**

Pengguna dapat mengunggah:
- Foto catatan.
- Foto buku.
- Screenshot materi.
- PDF materi jika didukung.

Format gambar:
- JPG.
- JPEG.
- PNG.
- WEBP.

PDF harus memiliki batas ukuran yang ditentukan.

**D. Tingkat Kesulitan**

Pilihan:
- Mudah.
- Menengah.
- Sulit.
- Campuran.

**E. Jumlah Soal**

Pilihan:
- 5 soal.
- 10 soal.
- 15 soal.
- 20 soal.

**F. Tombol Generate**

Tombol:
"Buat Latihan Soal"

Saat ditekan:
1. Validasi form.
2. Upload file materi ke Cloudinary.
3. Simpan metadata tugas.
4. Kirim konteks materi ke backend Rust.
5. Backend memanggil Gemini API.
6. Gemini menghasilkan soal.
7. Backend menyimpan soal ke database.
8. Frontend menampilkan halaman pengerjaan.

Jangan mengekspos Gemini API Key di browser.

## 7.3 AI Question Generator

Gunakan Google Gemini API.

AI harus berperan sebagai pembuat latihan akademik, bukan sekadar generator soal acak.

Konteks akademik:

Universitas Islam Negeri Raden Intan Lampung.

Program Studi:

Akuntansi Syariah.

Soal harus sesuai dengan konteks keilmuan Akuntansi Syariah dan tingkat perkuliahan.

Bidang materi yang dapat dipelajari:
- Akuntansi Keuangan Syariah.
- Akuntansi Perbankan Syariah.
- Akuntansi Zakat dan Wakaf.
- Fiqih Muamalah.
- Akuntansi Manajemen.
- Audit Syariah.
- Ekonomi Islam.
- Standar Akuntansi Syariah.
- Pelaporan Keuangan Syariah.

AI wajib mengikuti materi yang diberikan pengguna.

Jangan membuat soal di luar materi hanya karena berkaitan dengan Akuntansi Syariah.

Jika materi tidak jelas, AI harus meminta klarifikasi atau memberikan soal berdasarkan bagian yang benar-benar dapat dipahami.

Standar akademik harus dapat disesuaikan dengan silabus, RPS, dan materi perkuliahan yang diberikan. Jangan mengklaim soal merupakan soal resmi universitas.

### Format soal

Gunakan variasi:
- Pilihan ganda.
- Esai.
- Studi kasus.
- Analisis transaksi.
- Perhitungan akuntansi.

Komposisi soal dapat disesuaikan dengan materi.

Untuk soal pilihan ganda, gunakan empat atau lima opsi jawaban.

Untuk soal esai dan perhitungan, sertakan rubrik penilaian internal yang disimpan di backend.

**PENTING:** Jangan pernah menampilkan kunci jawaban atau rubrik jawaban kepada pengguna sebelum submission selesai.

## 7.4 AI Prompt Requirements

Buat system prompt yang terstruktur untuk Gemini.

AI harus:
- Bertindak sebagai dosen atau tutor akademik.
- Menggunakan bahasa Indonesia formal yang mudah dipahami.
- Menghasilkan soal yang relevan dengan materi.
- Menghindari soal ambigu.
- Menghindari pengulangan pertanyaan.
- Memastikan perhitungan memiliki data yang cukup.
- Menyesuaikan kesulitan dengan pilihan pengguna.
- Memberikan instruksi pengerjaan yang jelas.

Gunakan structured JSON output agar soal dapat diproses dengan konsisten.

Simpan prompt template di backend agar dapat dikembangkan tanpa mengubah frontend.

## 7.5 Exam / Task Workspace

Setelah soal berhasil dibuat, pengguna diarahkan ke halaman pengerjaan.

Route:

`/tasks/[taskId]/work`

Durasi pengerjaan:

**2 jam (120 menit).**

Tampilan:
- Nama mata kuliah.
- Judul materi.
- Jumlah soal.
- Progress pengerjaan.
- Countdown timer.
- Daftar pertanyaan.
- Area jawaban.
- Tombol submit.

Countdown timer harus disinkronkan dengan waktu server.

Ketentuan:
- Timer dimulai ketika tugas resmi dibuat dan sesi pengerjaan diaktifkan.
- Waktu tersimpan di database.
- Refresh halaman tidak mereset timer.
- Navigasi keluar tidak menghentikan timer.
- Ketika waktu habis, sistem melakukan auto-submit.
- Pengguna tidak dapat mengubah waktu melalui manipulasi browser.

Tambahkan peringatan:
- 30 menit tersisa.
- 10 menit tersisa.
- 5 menit tersisa.

Gunakan notifikasi visual yang tidak mengganggu.

## 7.6 Answer Submission

Pengguna dapat mengerjakan soal melalui form jawaban.

Untuk setiap pertanyaan:
- Textarea jawaban.
- Input angka untuk soal perhitungan jika relevan.
- Autosave jawaban.
- Indikator tersimpan.

Ketika selesai:
- Tombol "Kumpulkan Jawaban".
- Confirmation dialog.
- Submit seluruh jawaban.

Setelah submit, tampilkan halaman status:

"Jawaban berhasil dikumpulkan."

"Sedang diperiksa oleh Hani Studi AI."

Status tugas berubah menjadi:

`PENDING_GRADING`

Pengguna kemudian dapat mengunggah foto hasil pekerjaan sebagai bukti pengerjaan.

Fitur upload foto:
- Kamera mobile.
- Galeri.
- Preview gambar.
- Hapus sebelum upload.
- Kompresi gambar jika diperlukan.

Foto disimpan di Cloudinary.

Hubungkan foto dengan task ID dan user ID.

---

# 8. AI GRADING SYSTEM

Fitur ini menjadi salah satu fitur terpenting.

AI akan memeriksa hasil pekerjaan berdasarkan:
1. Soal yang diberikan.
2. Jawaban ideal.
3. Rubrik penilaian.
4. Jawaban pengguna.
5. Foto hasil pengerjaan jika tersedia.

Gunakan Gemini API dengan kemampuan vision untuk membaca gambar.

## 8.1 Evaluation Process

Alur:

1. Pengguna mengumpulkan jawaban.
2. Backend menyimpan submission.
3. Foto hasil pengerjaan diambil dari Cloudinary.
4. Backend mengirim soal, rubrik, jawaban, dan foto ke Gemini.
5. AI membaca dan mengevaluasi.
6. Backend memvalidasi hasil JSON.
7. Hasil disimpan ke database.
8. Status berubah menjadi `GRADED`.
9. Hasil dapat dilihat di halaman histori.

Jika foto tidak terbaca, AI harus memberikan status perlu pemeriksaan, bukan mengarang isi jawaban.

Jika AI gagal atau API mengalami error, simpan status `GRADING_FAILED` dan sediakan retry untuk admin.

## 8.2 Penilaian

Gunakan rentang nilai 0–100.

Komponen evaluasi:
- Ketepatan konsep.
- Ketepatan jawaban.
- Proses perhitungan.
- Analisis.
- Kelengkapan jawaban.
- Kesesuaian dengan materi.

Bobot penilaian dapat diatur berdasarkan tipe soal.

Jangan menggunakan satu bobot untuk semua jenis soal.

## 8.3 Evaluation Result

AI wajib memberikan:

**A. Nilai Akhir**

Contoh: 87/100.

**B. Rincian Nilai**

Tampilkan nilai per pertanyaan.

**C. Catatan Kesalahan**

Contoh:
- Konsep yang kurang tepat.
- Rumus yang salah.
- Kesalahan perhitungan.
- Jawaban kurang lengkap.

**D. Jawaban yang Benar**

Berikan penjelasan dan pembahasan yang benar.

**E. Rekomendasi Belajar**

AI memberikan saran materi yang perlu dipelajari kembali.

**F. Feedback Personal**

Berikan komentar yang hangat tetapi tetap akademis.

Contoh:

"Pemahaman kamu sudah cukup baik, terutama pada konsep dasar transaksi syariah. Namun, bagian perhitungan masih perlu diperhatikan. Coba pelajari kembali tahapan pencatatan transaksi agar hasilnya lebih akurat."

Hindari pujian berlebihan dan nilai yang tidak berdasarkan bukti.

AI tidak boleh memberikan nilai tinggi hanya untuk menyenangkan pengguna.

---

# 9. HISTORY SYSTEM

Route:

`/history`

Halaman ini menyimpan seluruh aktivitas pengerjaan tugas pengguna.

## 9.1 History Overview

Tampilkan:
- Total tugas.
- Total selesai.
- Rata-rata nilai.
- Nilai tertinggi.
- Aktivitas belajar terakhir.

## 9.2 History List

Setiap item menampilkan:
- Nama mata kuliah.
- Materi.
- Tanggal pengerjaan.
- Status.
- Nilai.
- Waktu pengerjaan.

## 9.3 Filter

Filter berdasarkan:
- Tanggal.
- Mata kuliah.
- Status.
- Rentang nilai.

Search bar untuk mencari nama materi.

## 9.4 History Detail

Route:

`/history/[taskId]`

Halaman detail memuat:
- Informasi tugas.
- Semua pertanyaan.
- Jawaban pengguna.
- Foto hasil pekerjaan.
- Nilai akhir.
- Nilai per soal.
- Pembahasan AI.
- Kesalahan.
- Rekomendasi pembelajaran.

Gunakan tampilan akademik yang mudah dibaca.

Nilai akhir harus menjadi elemen visual utama, tetapi jangan terlalu besar hingga mengganggu konten evaluasi.

---

# 10. CHAT SYSTEM

Chat adalah fitur komunikasi antara pengguna dan admin.

Admin bertindak sebagai pemilik akun yang dapat berkomunikasi dengan pengguna.

## 10.1 Chat Floating Button

Pada halaman beranda pengguna, tampilkan tombol chat pada bagian kanan bawah.

Fitur:
- Ikon message-circle.
- Badge jumlah pesan belum dibaca.
- Real-time notification.
- Animasi ringan jika ada pesan baru.

## 10.2 Chat Interface

Route:

`/chat`

Desain percakapan terinspirasi WhatsApp, tetapi menggunakan identitas visual Hani Studi.

Elemen:
- Header dengan foto profil admin.
- Status online atau offline.
- Area pesan.
- Bubble chat.
- Timestamp.
- Read receipt.
- Input pesan.
- Tombol kirim.
- Emoji picker.
- Upload gambar opsional.

Gunakan bubble:
- Pesan pengguna di sisi kanan.
- Pesan admin di sisi kiri.

Warna bubble tetap lembut dan mudah dibaca.

Gunakan emoji hanya dalam isi percakapan, bukan sebagai ikon navigasi.

## 10.3 Realtime

Gunakan Supabase Realtime untuk menerima pesan baru.

Ketentuan:
- Pesan tersimpan di PostgreSQL.
- Pesan baru tampil tanpa refresh.
- Badge unread bertambah secara otomatis.
- Pesan ditandai read ketika percakapan dibuka.
- Percakapan memiliki pagination.
- Realtime subscription harus dibersihkan ketika komponen dilepas.

## 10.4 Admin Chat

Admin memiliki halaman khusus untuk melihat percakapan pengguna.

Fitur:
- Daftar percakapan.
- Unread count.
- Search pengguna.
- Filter pesan belum dibaca.
- Preview pesan terakhir.
- Waktu pesan terakhir.
- Detail percakapan.

Jika nantinya ada lebih dari satu pengguna, admin tetap dapat memilih percakapan masing-masing.

---

# 11. SETTINGS PAGE

Route:

`/settings`

Pengguna dapat mengatur:

## 11.1 Profile
- Nama.
- NPM.
- Program studi.
- Foto profil.

## 11.2 Account Security
- Ganti password.
- Konfirmasi password.
- Logout.

## 11.3 Learning Preferences
- Preferensi tingkat kesulitan.
- Target belajar.
- Preferensi jumlah soal.

## 11.4 Notifications
- Notifikasi tugas baru.
- Notifikasi penilaian selesai.
- Notifikasi pesan baru.

Jangan menyediakan fitur yang hanya tampak bisa digunakan tetapi belum memiliki backend.

---

# 12. ADMIN DASHBOARD

Route:

`/admin/dashboard`

Admin memiliki dashboard terpisah dari pengguna.

Fokus utama admin adalah monitoring aktivitas belajar harian.

## 12.1 Admin Overview

Tampilkan:
- Total pengguna.
- Pengguna aktif hari ini.
- Tugas dibuat hari ini.
- Tugas selesai hari ini.
- Tugas belum selesai.
- Rata-rata nilai.

## 12.2 Daily Activity Monitoring

Buat bagian monitoring harian.

Tampilkan tabel aktivitas dengan kolom:

| Kolom | Keterangan |
|---|---|
| Tanggal | Tanggal aktivitas |
| Pengguna | Nama pengguna |
| Status | Status belajar |
| Mata Kuliah | Mata kuliah |
| Materi | Materi yang dipelajari |
| Durasi | Waktu pengerjaan |
| Nilai | Nilai akhir |

Filter:
- Hari ini.
- Kemarin.
- 7 hari terakhir.
- 30 hari terakhir.
- Custom date range.

Tambahkan filter berdasarkan status dan mata kuliah.

## 12.3 User Monitoring

Admin dapat membuka profil aktivitas pengguna.

Informasi:
- Nama.
- NPM.
- Total tugas.
- Total selesai.
- Rata-rata nilai.
- Streak.
- Aktivitas terakhir.

Tambahkan kalender aktivitas belajar.

Gunakan indikator visual untuk membedakan:
- Belum mengerjakan.
- Sedang mengerjakan.
- Selesai.
- Tidak ada aktivitas.

Jangan menyamakan tidak adanya tugas dengan kegagalan pengguna.

## 12.4 Task Monitoring

Admin dapat:
- Melihat semua tugas.
- Melihat detail soal.
- Melihat jawaban.
- Melihat foto submission.
- Melihat hasil evaluasi AI.
- Melakukan penilaian ulang jika AI gagal.
- Memberikan catatan tambahan.

Admin tidak boleh mengubah nilai secara diam-diam. Setiap perubahan nilai harus memiliki alasan dan audit log.

## 12.5 User Management

Admin dapat:
- Membuat akun pengguna.
- Mengubah nama.
- Mengubah NPM.
- Reset password.
- Mengaktifkan atau menonaktifkan akun.

Jangan menyediakan registrasi publik.

Akun pengguna dibuat melalui admin atau proses provisioning yang terotorisasi.

## 12.6 Admin Settings

Admin dapat mengatur:
- Profil admin.
- Pengaturan AI.
- Batas jumlah soal.
- Konfigurasi mata kuliah.
- Template instruksi AI.
- Pengaturan sistem.

API Key Gemini hanya boleh diubah melalui environment variables atau sistem secret management yang aman.

---

# 13. DATABASE DESIGN

Gunakan Supabase PostgreSQL.

Buat migration SQL yang terstruktur.

Tabel utama:

## 13.1 profiles

| Field | Type |
|---|---|
| id | UUID |
| npm | VARCHAR |
| full_name | VARCHAR |
| role | ENUM |
| avatar_url | TEXT |
| study_program | VARCHAR |
| is_active | BOOLEAN |
| created_at | TIMESTAMPTZ |

## 13.2 tasks

| Field | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| course_name | VARCHAR |
| topic | TEXT |
| study_description | TEXT |
| material_urls | JSONB |
| difficulty | VARCHAR |
| question_count | INTEGER |
| status | VARCHAR |
| started_at | TIMESTAMPTZ |
| deadline_at | TIMESTAMPTZ |
| submitted_at | TIMESTAMPTZ |
| created_at | TIMESTAMPTZ |

## 13.3 questions

| Field | Type |
|---|---|
| id | UUID |
| task_id | UUID |
| question_text | TEXT |
| question_type | VARCHAR |
| options | JSONB |
| correct_answer | JSONB |
| rubric | JSONB |
| points | NUMERIC |

Kunci jawaban dan rubric tidak boleh dikirim ke frontend sebelum submission.

## 13.4 submissions

| Field | Type |
|---|---|
| id | UUID |
| task_id | UUID |
| user_id | UUID |
| answers | JSONB |
| evidence_urls | JSONB |
| status | VARCHAR |
| submitted_at | TIMESTAMPTZ |

## 13.5 evaluations

| Field | Type |
|---|---|
| id | UUID |
| submission_id | UUID |
| final_score | NUMERIC |
| question_scores | JSONB |
| feedback | JSONB |
| grading_status | VARCHAR |
| graded_at | TIMESTAMPTZ |
| model_version | VARCHAR |

## 13.6 conversations

| Field | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| created_at | TIMESTAMPTZ |
| updated_at | TIMESTAMPTZ |

## 13.7 messages

| Field | Type |
|---|---|
| id | UUID |
| conversation_id | UUID |
| sender_id | UUID |
| content | TEXT |
| attachment_url | TEXT |
| read_at | TIMESTAMPTZ |
| created_at | TIMESTAMPTZ |

## 13.8 notifications

| Field | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| type | VARCHAR |
| title | VARCHAR |
| message | TEXT |
| is_read | BOOLEAN |
| created_at | TIMESTAMPTZ |

## 13.9 activity_logs

Menyimpan:
- User ID.
- Activity type.
- Description.
- Metadata.
- Timestamp.

## 13.10 grading_audit_logs

Menyimpan:
- Submission ID.
- Evaluator.
- Previous score.
- New score.
- Reason.
- Timestamp.

Tambahkan foreign keys, indexes, unique constraints, dan timestamps.

Gunakan UUID sebagai primary key.

Pastikan NPM memiliki unique constraint.

---

# 14. SECURITY REQUIREMENTS

Keamanan merupakan persyaratan wajib.

1. Semua password di-hash menggunakan Argon2id.
2. Gunakan secure HTTP-only cookie untuk sesi autentikasi.
3. Terapkan CSRF protection sesuai mekanisme autentikasi.
4. Validasi seluruh request di backend Rust.
5. Terapkan RBAC untuk admin dan pengguna.
6. Pengguna hanya dapat mengakses data miliknya.
7. Admin memiliki akses berdasarkan role.
8. Aktifkan RLS Supabase sebagai lapisan perlindungan tambahan.
9. Gemini API Key hanya berada di backend.
10. Cloudinary API Secret hanya berada di backend.
11. Batasi ukuran file upload.
12. Validasi MIME type dan ekstensi.
13. Lindungi endpoint dari brute force.
14. Terapkan rate limiting.
15. Jangan pernah mengekspos service role key Supabase.
16. Gunakan signed upload atau mekanisme upload aman untuk Cloudinary.
17. Validasi ownership task sebelum submission dan grading.
18. Jangan pernah mempercayai nilai timer dari browser.

Untuk autentikasi kustom, backend Rust bertanggung jawab mengelola password, sesi, refresh, dan validasi role. Jangan mencampurkan Supabase Auth dengan sistem autentikasi kustom tanpa desain integrasi yang jelas.

---

# 15. API ARCHITECTURE

Semua API menggunakan prefix:

`/api/v1`

Kelompok endpoint:

## Authentication

- POST `/auth/login`
- POST `/auth/admin/login`
- POST `/auth/logout`
- GET `/auth/me`
- POST `/auth/refresh`

## User

- GET `/users/me`
- PATCH `/users/me`
- PATCH `/users/me/password`

## Tasks

- GET `/tasks`
- POST `/tasks`
- GET `/tasks/:id`
- POST `/tasks/:id/generate`
- POST `/tasks/:id/start`
- PATCH `/tasks/:id/answers`
- POST `/tasks/:id/submit`
- GET `/tasks/:id/result`

## Upload

- POST `/uploads/signature`
- POST `/uploads/complete`

## History

- GET `/history`
- GET `/history/:id`

## Chat

- GET `/conversations`
- GET `/conversations/:id/messages`
- POST `/conversations/:id/messages`
- PATCH `/conversations/:id/read`

Realtime chat dapat menggunakan Supabase Realtime secara langsung dengan kebijakan akses yang ketat.

## Admin

- GET `/admin/dashboard`
- GET `/admin/users`
- GET `/admin/users/:id`
- GET `/admin/activity`
- GET `/admin/tasks`
- GET `/admin/tasks/:id`
- POST `/admin/tasks/:id/regrade`
- PATCH `/admin/users/:id`
- POST `/admin/users`

Semua endpoint admin harus memiliki authorization khusus.

---

# 16. ANIMATION & INTERACTION

Website harus terasa hidup tetapi tidak berlebihan.

Gunakan Motion untuk:

1. Page transition.
2. Fade-in saat halaman dibuka.
3. Stagger animation pada card.
4. Hover effect pada button.
5. Smooth modal transition.
6. Sidebar transition.
7. Animated progress bar.
8. Countdown transition.
9. Chat message entrance.
10. Bottom navigation active indicator.

Durasi animasi disarankan 150–350ms untuk interaksi UI.

Gunakan easing yang natural.

Jangan:
- Menggunakan animasi bounce berlebihan.
- Membuat semua elemen bergerak.
- Menggunakan animasi yang memperlambat navigasi.
- Membuat efek loading palsu.

Hormati preferensi `prefers-reduced-motion`.

---

# 17. PERFORMANCE REQUIREMENTS

- Gunakan Server Components jika memungkinkan.
- Gunakan Client Components hanya ketika dibutuhkan.
- Lazy load komponen berat.
- Optimalkan gambar.
- Gunakan pagination untuk histori dan chat.
- Gunakan database indexes.
- Hindari query N+1.
- Gunakan connection pooling Supabase.
- Jangan membuat request Gemini berulang tanpa kebutuhan.
- Implementasikan retry dengan batas percobaan.
- Gunakan loading skeleton.
- Hindari layout shift.

AI grading harus menggunakan proses asynchronous yang tahan terhadap timeout serverless. Simpan job/status di database dan sediakan mekanisme retry atau worker yang sesuai.

Jangan mengandalkan background task yang berjalan setelah response serverless selesai.

---

# 18. ERROR HANDLING

Semua fitur harus memiliki kondisi:

- Loading.
- Success.
- Empty.
- Error.
- Unauthorized.
- Offline.
- Retry.

Contoh pesan:

"Terjadi kendala saat membuat soal. Silakan coba kembali."

"Jawaban kamu berhasil disimpan."

"Penilaian sedang diproses."

"Foto belum berhasil diunggah."

Jangan menampilkan error teknis mentah kepada pengguna.

Simpan detail error di server log.

---

# 19. PROJECT STRUCTURE

Gunakan struktur monorepo agar frontend dan Rust berada dalam satu repository.

```text
hani-studi/
│
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── login/
│   │   │   ├── admin/
│   │   │   ├── dashboard/
│   │   │   ├── tasks/
│   │   │   ├── history/
│   │   │   ├── settings/
│   │   │   └── chat/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   └── public/
│   │
│   └── api/
│       ├── src/
│       │   ├── main.rs
│       │   ├── routes/
│       │   ├── handlers/
│       │   ├── middleware/
│       │   ├── services/
│       │   │   ├── gemini.rs
│       │   │   ├── cloudinary.rs
│       │   │   └── grading.rs
│       │   ├── models/
│       │   ├── database/
│       │   └── config/
│       └── Cargo.toml
│
├── supabase/
│   └── migrations/
│
├── docs/
│   ├── PRD.md
│   ├── DATABASE.md
│   └── API.md
│
├── package.json
└── README.md
```

Sesuaikan struktur akhir dengan persyaratan deployment Vercel Rust Runtime. Jangan memaksakan struktur Axum server biasa jika runtime membutuhkan entrypoint Function khusus.

---

# 20. ENVIRONMENT VARIABLES

Siapkan `.env.example`.

Contoh:

```env
# Frontend
NEXT_PUBLIC_APP_URL=

# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=

# Gemini
GEMINI_API_KEY=
GEMINI_MODEL=

# Cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Authentication
SESSION_SECRET=
```

Jangan pernah commit `.env` ke GitHub.

Pastikan seluruh environment variables rahasia hanya tersedia di backend.

---

# 21. DEVELOPMENT PHASES

Codex harus mengembangkan aplikasi secara bertahap.

Jangan membuat semua fitur sekaligus tanpa pengujian.

## Phase 1 — Foundation

- Setup monorepo.
- Setup Next.js.
- Setup Rust.
- Setup Supabase.
- Setup design system.
- Setup routing.
- Setup responsive layout.

Deliverable: fondasi aplikasi dapat berjalan.

## Phase 2 — Authentication

- Login pengguna.
- Login admin `/admin`.
- Session management.
- RBAC.
- Protected routes.

Deliverable: autentikasi dan pembatasan akses berfungsi.

## Phase 3 — Dashboard

- User dashboard.
- Admin dashboard.
- Responsive navigation.
- Statistik.
- Activity monitoring.

Deliverable: dashboard kedua role dapat digunakan.

## Phase 4 — Task System

- Create task form.
- Upload materi.
- Gemini question generation.
- Timer 120 menit.
- Autosave.
- Submission.

Deliverable: pengguna dapat membuat dan mengerjakan tugas.

## Phase 5 — AI Grading

- Gemini vision.
- Evaluation engine.
- Score calculation.
- Feedback.
- History integration.

Deliverable: AI dapat menilai jawaban dan memberikan catatan.

## Phase 6 — Chat

- Realtime chat.
- Unread badge.
- Admin conversation.
- Message history.

Deliverable: pengguna dan admin dapat berkomunikasi.

## Phase 7 — Settings & Admin Management

- User profile.
- Password management.
- User monitoring.
- Task monitoring.
- Admin controls.

Deliverable: seluruh fungsi manajemen dapat digunakan.

## Phase 8 — Finalization

- Security audit.
- Responsive testing.
- Performance optimization.
- Error handling.
- Deployment.
- Documentation.

Deliverable: aplikasi siap dipublikasikan.

---

# 22. ACCEPTANCE CRITERIA

Project dianggap selesai apabila:

1. Pengguna dapat login menggunakan NPM dan password.
2. Admin dapat login melalui `/admin`.
3. Pengguna tidak dapat mengakses dashboard admin.
4. Dashboard dapat menampilkan aktivitas nyata dari database.
5. Pengguna dapat membuat tugas berdasarkan materi kuliah.
6. Gemini dapat menghasilkan soal sesuai materi.
7. Soal dan kunci jawaban tersimpan dengan aman.
8. Timer 120 menit berjalan berdasarkan waktu server.
9. Jawaban otomatis tersimpan.
10. Pengguna dapat mengumpulkan jawaban.
11. Pengguna dapat mengunggah foto hasil pengerjaan.
12. Gemini dapat mengevaluasi jawaban.
13. Sistem dapat menampilkan nilai dan catatan evaluasi.
14. Hasil evaluasi tersimpan di histori.
15. Admin dapat memantau aktivitas belajar harian.
16. Chat dapat mengirim dan menerima pesan secara realtime.
17. Badge pesan belum dibaca berfungsi.
18. Seluruh halaman responsif.
19. Seluruh fitur utama mempunyai loading, empty, dan error state.
20. Tidak ada API secret yang terekspos di frontend.

---

# 23. SPECIAL INSTRUCTIONS FOR CODEX

Instruksi khusus untuk AI coding agent:

1. Bertindak sebagai senior full-stack engineer dan UI/UX designer.
2. Ikuti seluruh ketentuan PRD ini.
3. Prioritaskan desain sebelum mengimplementasikan seluruh fitur.
4. Jangan menghasilkan tampilan dashboard generik.
5. Jangan membuat data dummy seolah-olah merupakan data asli.
6. Jangan membuat tombol yang tidak berfungsi.
7. Jangan mengarang respons Gemini.
8. Jangan menyimpan data penting hanya di localStorage.
9. Semua data utama harus berasal dari Supabase.
10. Semua proses sensitif dilakukan di backend Rust.
11. Gunakan TypeScript strict mode.
12. Gunakan error handling yang konsisten.
13. Buat komponen reusable.
14. Pisahkan business logic dari UI.
15. Jangan menaruh API Key di frontend.
16. Terapkan authorization pada setiap endpoint sensitif.
17. Buat migration SQL.
18. Buat dokumentasi instalasi dan deployment.
19. Jalankan lint, typecheck, dan test setelah implementasi setiap phase.
20. Jangan mengklaim fitur selesai sebelum benar-benar diuji.

**PENTING:**

Jika ada integrasi yang belum memiliki API key atau kredensial, buat implementasi dan konfigurasi yang diperlukan, lalu dokumentasikan environment variable yang dibutuhkan. Jangan menggantinya dengan simulasi yang seolah-olah sudah terhubung.

Untuk setiap phase, pastikan fitur sebelumnya tetap berfungsi.

Jangan langsung mengerjakan seluruh project dalam satu generasi. Implementasikan bertahap dan verifikasi setiap tahap.

---

# 24. FINAL PRODUCT VISION

Hani Studi harus terasa seperti aplikasi belajar pribadi yang benar-benar dibuat dengan perhatian terhadap kenyamanan penggunanya.

Ketika pengguna membuka website, pengalaman yang diharapkan adalah:

- Login yang sederhana dan elegan.
- Dashboard yang bersih dan personal.
- Navigasi yang mudah dipahami.
- Tugas harian yang terstruktur.
- AI yang membantu memahami materi.
- Evaluasi yang jelas dan objektif.
- Histori perkembangan belajar.
- Komunikasi yang nyaman dengan admin.

Identitas Hani Studi harus konsisten pada seluruh halaman.

**Tagline:**

"Belajar dengan tenang, bertumbuh setiap hari."

Buat hasil akhir yang modern, profesional, responsif, ringan, dan memiliki sentuhan personal tanpa mengorbankan kualitas akademik maupun keamanan sistem.
