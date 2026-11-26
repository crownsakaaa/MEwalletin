# MEwalletin

Aplikasi Dompet Digital (E-Wallet) fullstack berbasis **Next.js (App Router) + Tailwind CSS + SQLite (`node:sqlite`)**.

## Fitur Utama
- **Autentikasi & Keamanan**: Login/Register dengan hashing `scrypt`, cookie sesi `HttpOnly`, serta **PIN transaksi 6 digit** untuk seluruh transaksi keluar.
- **Transfer Antar Pengguna & Auto-Sync**: Cari penerima berdasarkan nama/email/nomor HP, konfirmasi akun tujuan, verifikasi PIN 6 digit, dan mutasi otomatis tercatat di akun pengirim maupun penerima (layar penerima tersinkron otomatis tiap 4 detik).
- **Top Up & Tarik Dana**: Simulasi Top Up via Virtual Account bank (BCA, Mandiri, BNI, BRI) / Retail (Alfamart, Indomaret) dan Tarik Dana ke rekening bank.
- **Minta Uang & QRIS**: Di PC tersedia tombol **Minta** (QR code akun + salin nomor kartu + unduh QR PNG); di HP tersedia tombol **QRIS** (pindai kamera, unggah gambar QR, merchant demo, dan tab Minta).
- **Bayar Tagihan & Isi Ulang**: Pulsa, Paket Data, Token PLN (generate 20 digit token), Tagihan PLN, Internet/WiFi, dan Langganan Digital lengkap dengan **Struk Transaksi** yang dapat dicetak/disimpan ke PDF.
- **Kantong Tabungan, Staking Demo, & Tukar Valas**: Kelola target tabungan, simulasi staking 8 aset kripto, dan tukar/jual 7 mata uang asing (`USD`, `EUR`, `MYR`, `SGD`, `JPY`, `AUD`, `GBP`) dengan efek *flip* kartu saldo.
- **Kartu Virtual & Pengaturan**: Bekukan/aktifkan kartu, lihat/salin nomor & CVV, ubah profil, ganti password/PIN, tema (`Gelap`/`Terang`/`Sistem`), dan bahasa (`ID`/`EN`).

## Akun Demo Siap Uji
Semua akun demo menggunakan kata sandi **`demo123`** dan PIN transaksi **`123456`**:
- `demo@mewalletin.id` / `081200001111` — Daved Pratama (`Rp 8.406.620`)
- `siti@mewalletin.id` / `081200002222` — Siti Rahma (`Rp 2.500.000`)
- `budi@mewalletin.id` / `081200003333` — Budi Santoso (`Rp 1.750.000`)

## Cara Menjalankan
- **Cepat (Windows)**: Klik dua kali `start-mewalletin.bat` untuk menyalakan server di `http://localhost:3000`.
- **Via Terminal**:
  ```bash
  npm install
  npm run dev
  ```
- **Akses Publik via Ngrok**: Pastikan server sudah menyala di port `3000`, lalu jalankan `start-ngrok.bat` (membutuhkan authtoken ngrok dari `dashboard.ngrok.com`).
