# API tahap pertama

Satu endpoint publik untuk memeriksa proses Rust.

| Metode | Path | Respons |
| --- | --- | --- |
| GET | /api/v1/health | HTTP 200 dengan `{"status":"ok"}` |

Tidak memeriksa database atau layanan eksternal. Endpoint autentikasi dan data belum dibuat. Permintaan POST ke health ditolak dengan 405. Router aplikasi berada di `apps/api/src/lib.rs`. Hanya `bin/local.rs` membuka port 4000. Fungsi `apps/web/api/v1/health.rs` memakai VercelLayer.

Saat lokal, Next.js meneruskan /api/v1/* ke 127.0.0.1 port 4000. Di Vercel setiap fungsi Rust memerlukan entri [[bin]] unik di apps/web/Cargo.toml. Tambahkan validasi sesi dan role di Rust sebelum membuka endpoint bisnis.
