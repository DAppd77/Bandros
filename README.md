# Bandros (Bandung Tour On Bus) — Sistem Pemesanan Tiket Bus Wisata

Aplikasi web pemesanan tiket resmi **Bandros (Bandung Tour on Bus)** Kota Bandung dengan alur booking transportasi modern (pencarian jadwal & kuota real-time → form data pemesan → simulasi pembayaran → E-Ticket digital dengan QR Code & penyimpanan `localStorage`).

## Fitur Utama

1. **Data Operasional Resmi Bandros Kota Bandung**
   - **Jam Operasional:** Hari Kerja (Senin–Jumat) `08.00 – 16.00 WIB` dan Akhir Pekan (Sabtu–Minggu) `08.00 – 19.00 WIB` termasuk sesi **Bandros Malam**.
   - **5 Koridor Warna & Rute Tematik:** Bandros Kuning, Biru, Hijau, Pink, dan Ungu beserta linimasa halte & landmark wisata.
   - **3 Titik Keberangkatan Utama:** Alun-Alun Bandung, Jl. Diponegoro (Museum Geologi / Gasibu), dan Kawasan Braga.
   - **Tarif Resmi:** Single Trip (`Rp20.000`) dan Multi Trip Terusan (`Rp40.000`).

2. **Sistem Kuota per Jam (Tanpa Denah Kursi)**
   - Kapasitas `20 kursi` per bus per sesi keberangkatan.
   - Filter berdasarkan Tanggal, Halte Keberangkatan, Koridor Warna, Sesi Waktu (`Pagi`, `Siang`, `Sore/Malam`), Pencarian teks, dan Urutan.
   - Sisa kuota berkurang otomatis saat tiket dibayar dan kembali saat tiket dibatalkan.

3. **Alur Transaksi Lengkap & Validasi**
   - **Langkah 1 (Pilih Jadwal & Promo):** Kalkulasi otomatis jumlah penumpang, tipe tiket, serta validasi kode promo (`BANDROS10`, `WISATABDG`, `AKHIRPEKAN`).
   - **Langkah 2 (Data Pemesan):** Validasi Nama Lengkap, Nomor WhatsApp/HP Indonesia, dan Email.
   - **Langkah 3 (Simulasi Pembayaran):** Pilihan metode **QRIS**, **E-Wallet (GoPay / OVO / DANA)**, dan **Transfer Virtual Account (BCA / Mandiri / BNI / BRI)** lengkap dengan batas waktu bayar dan salin kode pembayaran.

4. **E-Ticket Digital & `localStorage`**
   - Penerbitan E-Ticket dengan Kode Booking unik dan QR Code SVG deterministik.
   - Halaman **Tiket Saya** menyimpan seluruh riwayat tiket di `localStorage`, dilengkapi fitur **Lihat E-Ticket**, **Unduh PNG**, dan **Batalkan Tiket**.

5. **Desain Responsif (Desktop & Mobile)**
   - **Desktop:** Navbar atas, workspace 2 kolom (daftar jadwal + ringkasan pesanan sticky).
   - **Mobile:** Kartu bertumpuk vertikal, tombol ramah jempol, dan navigasi bawah sticky, serta tombol pratinjau Desktop/Mobile di navbar.

## Menjalankan Aplikasi
Buka `index.html` langsung di browser, atau jalankan server lokal:
```powershell
python -m http.server 8000
```
Lalu akses `http://localhost:8000`.
