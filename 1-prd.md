# Product Requirements Document (PRD)
# POS Ayam Goreng BFC (Bosse Fried Chicken)

- **Versi Dokumen:** 1.0 (Final Baseline)
- **Status:** Siap Development
- **Pendekatan Sistem:** Offline-First Mobile PWA (Progressive Web App)
- **Target Operasional:** Harian 06.00 – 21.00 WIB (Tanpa Shift)

---

## 1. Project Overview

### 1.1 Latar Belakang Masalah
Operasional harian Warung **Bosse Fried Chicken (BFC)** saat ini masih mengandalkan pencatatan manual dengan kendala utama sebagai berikut:
1. **Pencatatan transaksi masih manual**, rawan salah hitung harga maupun uang kembalian saat warung ramai.
2. **Nota menggunakan kertas tulis manual** yang mudah hilang, rusak terkena minyak/air, dan tidak memiliki arsip digital.
3. **Tidak ada rekapitulasi penjualan terbanyak (produk terlaris)** maupun pemisahan omzet tunai dan non-tunai untuk evaluasi bisnis Owner.
4. **Pencatatan stok ayam sering selisih/salah**, terutama karena produk dijual dalam bentuk satuan sekaligus paket (*Paket Original* & *Paket Geprek*) yang mengambil potongan ayam dari etalase yang sama, serta tidak tercatatnya sisa ayam saat tutup warung.
5. **Keterbatasan perangkat & koneksi internet**, di mana warung hanya menggunakan *smartphone* Android (tanpa laptop/PC) dengan risiko sinyal seluler melambat, terputus, atau kehabisan kuota di tengah jam jualan.

### 1.2 Tujuan Produk (Goals)
Membangun aplikasi kasir **Point of Sales (POS) berbasis Web Mobile-First (PWA & SPA)** dengan arsitektur **Offline-First** agar:
- Transaksi kasir, perhitungan kembalian, pemotongan stok etalase, dan pencetakan struk thermal Bluetooth 58mm berjalan **instan tanpa bergantung pada koneksi internet**.
- Stok potongan ayam, nasi kepal, dan saus cup terkendali secara presisi melalui mekanisme **pemotongan komponen resep otomatis** (*bundle stock deduction*), **peringatan goreng ulang (`stok ≤ 3`)**, **kunci produk habis (`stok = 0`)**, serta **rekonsiliasi Tutup Hari pukul 21.00 WIB**.
- Uang tunai di laci kasir akurat setiap hari melalui pencatatan **Modal Kembalian Pagi**, **Pengeluaran Harian Warung**, dan **Rekonsiliasi Kas Tutup Hari**.
- Owner dapat memantau omzet kotor, pengeluaran, kas bersih, rincian metode bayar (*Cash, QRIS, Transfer*), sisa stok, dan daftar menu terlaris dari HP pribadi kapan saja, serta mengunduh laporan Excel/PDF dan melakukan backup ke Google Drive.
- Struktur kode modular yang siap dijadikan **template dasar (*blueprint*)** untuk proyek usaha kuliner serupa di masa depan (mudah diperluas ke skenario multi-cabang atau integrasi backend lain seperti Laravel, Express.js, maupun Golang).

### 1.3 Batasan Sistem (Non-Goals)
- **Hanya untuk penggunaan internal** (**Owner** dan **Kasir**), bukan aplikasi pemesanan mandiri untuk pelanggan umum.
- **Tidak mencatat pesanan Ojek Online (*GrabFood, GoFood, ShopeeFood*) maupun Pesanan Partai Kecil/Besar via WhatsApp**, karena saluran tersebut memiliki skema harga dan pencatatan terpisah.
- **Tidak terintegrasi dengan Payment Gateway QRIS dinamis otomatis**; pembayaran QRIS dan Transfer menggunakan tampilan plakat QRIS statis serta informasi rekening bank di layar HP kasir dengan konfirmasi manual oleh kasir (sehingga tetap berfungsi 100% saat *offline*).
- **Tidak menggunakan integrasi Google Cloud OAuth API penuh** untuk backup; fitur backup menggunakan ekspor file lokal (`.json` / `.xlsx`) yang dibagikan langsung ke aplikasi Google Drive bawaan HP melalui *Web Share API* atau *Direct Download*.
- **Tidak melayani input pesanan paralel bersamaan dari beberapa HP kasir**; operasional menggunakan 1 HP Kasir aktif, 1 laci kas, dan 1 printer thermal 58mm di warung (dengan dukungan pindah ke HP cadangan/*failover* jika HP utama kehabisan baterai atau bermasalah).

### 1.4 Target Pengguna Aplikasi (User Personas)
| Persona | Perangkat | Jam Penggunaan | Fokus Utama |
| :--- | :--- | :--- | :--- |
| **Kasir Warung** | 1x HP Android Warung + Printer Thermal Bluetooth 58mm | 06.00 – 21.00 WIB (Tanpa Shift) | Buka kasir pagi, input pesanan cepat satu tangan, tambah stok gorengan baru, catat pengeluaran tunai harian, cetak struk saat diminta pembeli, dan tutup hari pukul 21.00 WIB. |
| **Owner (Pemilik)** | HP Pribadi Owner (Android/iOS) | Fleksibel (Real-time / Harian / Bulanan) | Pantau dashboard penjualan & menu terlaris, kelola akun user, kelola katalog produk/kategori/harga/foto, batalkan transaksi (*Void*), atur QRIS/rekening/nota, ekspor Excel/PDF, dan backup data. |

*(Catatan: Warga perkampungan sekitar usia 10–40 tahun merupakan profil pelanggan pembeli di warung yang dilayani oleh Kasir melalui sistem ini).*

---

## 2. Requirements

### 2.1 Functional Requirements (FR)
- **FR-01 (Manajemen Pengguna & Akses Offline):** Owner dapat melakukan CRUD akun pengguna (`Owner` dan `Kasir`). Perangkat yang sudah pernah login online minimal 1 kali dapat menetapkan PIN 6-digit lokal sehingga Kasir/Owner tetap bisa masuk ke aplikasi saat pagi hari tanpa sinyal internet.
- **FR-02 (Master Kategori & Produk):** Sistem mendukung pengelolaan 4 kategori awal (*Makanan, Minuman, Paket Original, Paket Geprek*) dan produk lengkap dengan foto, harga Rupiah (IDR), tipe produk (*Satuan* vs *Paket/Bundle*), aturan lacak stok, dan komponen resep paket. Seluruh aksi tambah/ubah/hapus produk, kategori, harga, dan foto hanya dapat dilakukan oleh **Owner** (termasuk saat *offline* melalui antrean sinkronisasi).
- **FR-03 (Manajemen Stok & Pemotongan Resep Paket):** Penjualan produk bertipe *Paket* wajib memotong stok komponen satuan pembentuknya secara otomatis (contoh: *Dada Geprek + Nasi* memotong `1x Dada` dan `1x Nasi Putih`). Produk `Dada` dan `Tepong` memiliki stok terpisah masing-masing.
- **FR-04 (Siklus Kas & Stok Harian):** Mendukung alur **Buka Kasir Pagi** (input modal uang kembalian pagi & stok awal), **Tambah Stok Harian** (saat menggoreng ayam/menanak nasi/isi cup saus baru), **Catat Pengeluaran Tunai Laci** (gas, es batu, minyak goreng, plastik, teh), serta **Tutup Hari Pukul 21.00 WIB** (input rincian sisa ayam/nasi berdasarkan status *Sisa Matang / Dibuang / Dibawa Pulang / Rusak*, reset stok ayam & nasi ke `0`, *carry-over* sisa saus cup 25ml ke esok hari, dan hitung selisih uang tunai laci).
- **FR-05 (Transaksi Kasir POS & Catatan Pesanan):** Kasir dapat memilih produk per kategori, menambahkan catatan cepat per item (*Level 1–5, Tidak Pedas, Sambal Pisah*, atau ketik singkat), melihat rincian keranjang & total harga secara langsung, serta menyelesaikan pembayaran menggunakan **Cash** (hitung kembalian otomatis), **QRIS** (tampil plakat QRIS di layar HP), atau **Transfer** (tampil nama bank, nomor rekening, dan nama pemilik rekening).
- **FR-06 (Cetak Struk Thermal 58mm):** Menyediakan tombol **Print Nota** opsional (dicetak hanya jika diminta pembeli, serta mendukung cetak ulang dari riwayat) menggunakan **Web Bluetooth API (BLE ESC/POS)** secara *offline* dengan mode cadangan (*fallback*) **Browser Print / RawBT**.
- **FR-07 (Riwayat Transaksi & Pembatalan/Void):** Menampilkan riwayat transaksi (14 hari terakhir dari IndexedDB lokal baik online maupun offline; >14 hari diambil langsung dari Supabase saat online). Pembatalan transaksi (*Void*) hanya dapat dieksekusi oleh akun **Owner** dengan pilihan mengembalikan item ke stok etalase atau tidak.
- **FR-08 (Dashboard Penjualan & Laporan Excel/PDF):** Menampilkan ringkasan metrik bisnis untuk Owner (Omzet Kotor, Pengeluaran, Kas Bersih, Total Transaksi, rincian *Cash vs QRIS vs Transfer*, Stok Terjual, Stok Sisa, dan **Daftar Menu Terlaris**) dengan filter rentang tanggal serta fitur unduh laporan **Excel (`.xlsx`)** dan **PDF (`.pdf`)** untuk Rekap Harian, Bulanan, dan Rincian per Item.
- **FR-09 (Pengaturan Pembayaran & Nota Khusus Owner):** Owner dapat mengunggah gambar plakat QRIS, mengubah informasi rekening bank transfer, logo, alamat warung, nomor WA pesanan partai besar (`0851-7851-8256`), serta teks header/footer nota.
- **FR-10 (Sinkronisasi Offline-First, Indikator Sinyal, & Backup):** Transaksi tersimpan instan ke IndexedDB dengan UUID unik dan disinkronkan otomatis ke Supabase saat koneksi aktif. Tersedia indikator status sinyal nyata (*Lancar / Tidak Lancar / Putus*) ke endpoint *health-check* Supabase dan tombol ekspor file backup manual ke Google Drive via *Web Share API / Download*.

### 2.2 Spesifikasi Katalog Menu Awal (Seed Data BFC)
Berdasarkan rekonsiliasi brief dan spanduk resmi warung (dengan pemisahan stok `Dada` dan `Tepong`), berikut daftar **4 Kategori** dan **27 Produk Awal**:

#### Kategori 1: Makanan (Satuan)
| No | Nama Produk | Harga (IDR) | Lacak Stok | Perlakuan Saat Tutup Hari (21.00) | Keterangan Operasional |
| :-: | :--- | ---: | :-: | :--- | :--- |
| 1 | Dada | Rp 12.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 2 | Tepong | Rp 12.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 3 | Paha Bawah | Rp 9.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 4 | Sayap | Rp 8.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 5 | Kepala | Rp 5.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 6 | Ati Ampela | Rp 5.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 7 | Usus Crispy | Rp 10.000 | Ya | Reset ke `0` (Catat sisa) | Peringatan goreng ulang jika `≤ 3` |
| 8 | Ceker Jurcy | Rp 1.000 | Ya | Reset ke `0` (Catat sisa) | Ejaan sesuai spanduk warung |
| 9 | Nasi Putih | Rp 3.000 | Ya | Reset ke `0` (Catat sisa) | Satuan porsi bungkus kepal |
| 10 | Saos Keju | Rp 3.000 | Ya | **Lanjut (*Carry-over*)** | Kemasan cup plastik 25ml |
| 11 | Saos Ricis | Rp 3.000 | Ya | **Lanjut (*Carry-over*)** | Kemasan cup plastik 25ml |
| 12 | Sambal Matah | Rp 3.000 | Ya | **Lanjut (*Carry-over*)** | Kemasan cup plastik 25ml |

#### Kategori 2: Minuman
| No | Nama Produk | Harga (IDR) | Lacak Stok | Perlakuan Saat Tutup Hari | Keterangan Operasional |
| :-: | :--- | ---: | :-: | :--- | :--- |
| 13 | Es Teh | Rp 3.000 | Tidak | Selalu Tersedia | Dispenser isi ulang langsung |
| 14 | Lemon Tea | Rp 4.000 | Tidak | Selalu Tersedia | Dispenser isi ulang langsung |
| 15 | Es Milo | Rp 5.000 | Tidak | Selalu Tersedia | Selalu tersedia (non-stok) |
| 16 | Es Jeruk | Rp 5.000 | Tidak | Selalu Tersedia | Selalu tersedia (non-stok) |

#### Kategori 3: Paket Original (Bundling Otomatis)
| No | Nama Produk | Harga (IDR) | Komponen Stok yang Dipotong Otomatis |
| :-: | :--- | ---: | :--- |
| 17 | Dada Original + Nasi | Rp 15.000 | `1x Dada` + `1x Nasi Putih` |
| 18 | Tepong Original + Nasi | Rp 15.000 | `1x Tepong` + `1x Nasi Putih` |
| 19 | Paha Bawah Original + Nasi | Rp 12.000 | `1x Paha Bawah` + `1x Nasi Putih` |
| 20 | Sayap Original + Nasi | Rp 11.000 | `1x Sayap` + `1x Nasi Putih` |
| 21 | Kepala Original + Nasi | Rp 8.000 | `1x Kepala` + `1x Nasi Putih` |
| 22 | Ati Ampela Original + Nasi | Rp 8.000 | `1x Ati Ampela` + `1x Nasi Putih` |

#### Kategori 4: Paket Geprek (Bundling Otomatis)
*(Catatan: Sambal Geprek diulek/disiapkan langsung sehingga dianggap selalu tersedia tanpa memotong stok cup saus 25ml).*

| No | Nama Produk | Harga (IDR) | Komponen Stok yang Dipotong Otomatis |
| :-: | :--- | ---: | :--- |
| 23 | Dada Geprek + Nasi | Rp 18.000 | `1x Dada` + `1x Nasi Putih` |
| 24 | Tepong Geprek + Nasi | Rp 18.000 | `1x Tepong` + `1x Nasi Putih` |
| 25 | Paha Bawah Geprek + Nasi | Rp 15.000 | `1x Paha Bawah` + `1x Nasi Putih` |
| 26 | Sayap Geprek + Nasi | Rp 14.000 | `1x Sayap` + `1x Nasi Putih` |
| 27 | Kepala Geprek + Nasi | Rp 11.000 | `1x Kepala` + `1x Nasi Putih` |

### 2.3 Non-Functional Requirements (NFR)
1. **Mobile-First Ergonomics:** Seluruh antarmuka dirancang khusus layar vertikal *smartphone* Android (`360px – 430px`) dengan area sentuh tombol minimal `44x44 px` agar nyaman dioperasikan satu tangan saat kasir melayani pembeli.
2. **Kecepatan Respon Instan (`< 100 ms`):** Penambahan keranjang, perhitungan kembalian, dan penyimpanan transaksi wajib selesai di bawah `100 ms` karena dieksekusi langsung ke IndexedDB lokal tanpa menunggu jaringan.
3. **Installable PWA & Full Offline App Shell:** Aplikasi dapat diinstal ke layar utama HP Android (*Add to Home Screen*) tanpa bilah URL browser dan mampu dimuat penuh meskipun dibuka dalam kondisi *Airplane Mode*.
4. **Efisiensi Kuota & Baterai:** Pengecekan sinyal menggunakan HTTP `HEAD` tanpa *body payload* setiap 15 detik dan wajib berhenti otomatis (*pause*) ketika layar HP mati atau aplikasi sedang di-*minimize*.
5. **Pengujian Berlapis (Phase Testing & TestSprite):** Pengujian unit/integrasi dilakukan setiap selesai satu fase tugas (*per task phase*), dan diakhiri pengujian menyeluruh berbasis AI menggunakan **TestSprite**.

---

## 3. Core Features

### 3.1 Autentikasi Hybrid & PIN Lokal Offline
- Login pertama kali pada perangkat baru menggunakan email/username & password ke Supabase Auth, dilanjutkan pembuatan **PIN 6-digit lokal**.
- Saat pagi hari sinyal internet putus total atau kuota habis, Kasir/Owner tetap dapat membuka kunci sesi aplikasi menggunakan PIN 6-digit lokal yang tersimpan terenkripsi/*hashed* di perangkat.

### 3.2 Katalog Produk Bergambar & Komponen Paket (Owner)
- Menampilkan foto produk pada kartu menu kasir dalam format harga Rupiah (`Rp 15.000`).
- Saat Owner menambah/mengubah foto produk atau plakat QRIS, sistem melakukan **kompresi otomatis di sisi client ke format WebP (`≤ 100 KB`, maks `512x512 px`)**. Jika dilakukan saat *offline*, perubahan data & blob gambar masuk ke antrean IndexedDB dan diunggah otomatis saat kembali *online*.
- Saat Owner membuat produk bertipe *Paket*, Owner memilih daftar komponen produk satuan beserta jumlah potongannya.

### 3.3 Kontrol Stok Real-Time & Alert Penggorengan
- **Kalkulasi Stok Paket Dinamis:** Sisa porsi pada kartu *Paket* dihitung otomatis dari nilai minimum stok komponennya (`min(stok_ayam, stok_nasi)`), dikurangi jumlah komponen yang sedang berada di keranjang aktif.
- **Badge "Segera Goreng!":** Kartu potongan ayam menampilkan indikator kuning mencolok ketika sisa stok menyentuh angka `1` s/d `3` potong sesuai SOP dapur BFC.
- **Auto-Lock Stok Habis (`0`):** Kartu produk (maupun paket yang salah satu komponennya `0`) otomatis terkunci (*disabled*) sehingga stok tidak pernah bernilai negatif (`-`).

### 3.4 Siklus Kasir Harian (Buka Kasir, Pengeluaran, & Tutup Hari 21.00)
- **Buka Kasir Pagi (06.00 WIB):** Input *Modal Uang Kembalian Pagi* dan stok awal potongan ayam serta nasi kepal. Jika sesi hari sebelumnya belum ditutup, sistem mewajibkan penyelesaian *Tutup Hari* kemarin terlebih dahulu.
- **Tambah Stok & Pengeluaran Harian:** Tombol cepat bagi kasir untuk menambah stok hasil gorengan baru dan mencatat pengeluaran uang tunai dari laci (beli gas, es batu, minyak goreng, plastik, teh).
- **Penyesuaian Stok / Tutup Hari (21.00 WIB):**
  - Kasir menginput jumlah fisik ayam & nasi yang tersisa beserta kategori keterangannya: **Sisa Matang**, **Dibuang**, **Dibawa Pulang**, atau **Rusak** (selisih antara stok sistem dan total input fisik dicatat otomatis sebagai *Selisih Stok*).
  - Sistem mereset stok potongan ayam & nasi ke `0`, sedangkan stok saus cup 25ml (*Saos Keju, Saos Ricis, Sambal Matah*) tetap dipertahankan untuk esok hari.
  - Sistem menghitung **Uang Tunai Seharusnya di Laci** (`Modal Pagi + Total Penjualan Cash - Total Pengeluaran Harian`) dan membandingkannya dengan uang tunai aktual yang dihitung kasir.

### 3.5 Transaksi POS, Catatan Cepat, & Modal Pembayaran
- **Catatan Pesanan & Level Pedas:** Setiap item di keranjang dapat diberi *Quick Chips* (`Level 1`, `Level 2`, `Level 3`, `Level 4`, `Level 5`, `Tidak Pedas`, `Sambal Pisah`) dan/atau catatan singkat bebas yang ikut tercetak pada struk.
- **Modal Konfirmasi Pembayaran:**
  - **Cash:** Input nominal uang diterima + tombol cepat (`Uang Pas`, `Rp 10.000`, `Rp 20.000`, `Rp 50.000`, `Rp 100.000`) → kalkulasi kembalian otomatis.
  - **QRIS:** Menampilkan gambar plakat QRIS statis warung secara jelas di layar HP kasir untuk di-*scan* pembeli, lalu tombol konfirmasi lunas.
  - **Transfer:** Menampilkan Nama Bank, Nomor Rekening (dengan tombol salin), dan Nama Pemilik Rekening, lalu tombol konfirmasi lunas.

### 3.6 Pencetakan Struk Thermal Bluetooth 58mm
- Struk digital beserta nominal kembalian langsung tampil begitu transaksi selesai; pencetakan kertas bersifat opsional melalui tombol **Print Nota** (hemat kertas).
- Mendukung koneksi langsung **Web Bluetooth API (BLE ESC/POS)** ke printer thermal 58mm tanpa kuota internet, dilengkapi opsi cadangan **Cetak Sistem / RawBT** (`@media print` ukuran 58mm).
- Konten wajib struk: **Logo BFC**, nama & alamat lengkap warung, **WA Pesanan Partai Besar: `0851-7851-8256`**, kode transaksi, tanggal & jam, nama kasir, daftar item & catatan pedas/sambal, rincian total/bayar/metode/kembalian, serta ucapan terima kasih di bagian bawah.

### 3.7 Riwayat Transaksi & Void Eksklusif Owner
- Pencarian transaksi berdasarkan kode nota, tanggal, atau metode pembayaran, dilengkapi tombol **Cetak Ulang Nota**.
- Akun **Owner** memiliki fitur **Batalkan Transaksi (Void)** dengan input alasan wajib serta dua opsi mutasi stok:
  1. **Kembalikan ke stok etalase** (untuk kasus kasir salah input item/nominal).
  2. **Jangan kembalikan stok** (untuk kasus makanan sudah terpakai/jatuh/rusak).

### 3.8 Dashboard Penjualan Owner, Laporan Excel/PDF, & Backup Google Drive
- **Dashboard Analitik Owner:** Filter rentang tanggal (*Hari Ini, Kemarin, 7 Hari, Bulan Ini, Custom*) yang menampilkan:
  - **Omzet Kotor (Total Pemasukan)**, **Total Pengeluaran Harian**, dan **Kas Bersih (`Total Pemasukan - Total Pengeluaran`)**.
  - **Pemisahan Omzet per Metode Bayar:** *Cash* vs *QRIS* vs *Transfer*.
  - **Total Transaksi**, **Total Stok Terjual**, dan **Stok Sisa Saat Ini**.
  - **Ranking History Penjualan Terbanyak (Menu Terlaris)** berdasarkan kuantitas terjual & kontribusi omzet.
- **Ekspor Laporan:** Unduh file **Excel (`.xlsx`)** dan **PDF (`.pdf`)** untuk *Rekap Harian*, *Rekap Bulanan*, dan *Rincian Penjualan per Item*.
- **Backup Manual ke Google Drive:** Tombol **Download / Bagikan File Backup** (`.json` / `.xlsx`) yang memanggil *Web Share API* Android agar pengguna dapat langsung memilih simpan ke aplikasi **Google Drive** di HP tanpa integrasi OAuth yang rumit.

---

## 4. User Flow

### 4.1 Alur Operasional Harian Kasir (06.00 – 21.00 WIB)
```mermaid
flowchart TD
    A["06.00 WIB: Kasir Buka Aplikasi PWA"] --> B{"Sudah Login / Ada Sesi Lokal?"}
    B -- "Belum (HP Baru)" --> C["Login Online ke Supabase + Buat PIN 6-Digit"]
    B -- "Sudah" --> D["Masuk Cepat dengan PIN 6-Digit (Bisa Offline)"]
    C --> E{"Hari Kemarin Sudah Ditutup?"}
    D --> E
    E -- "Belum" --> F["Wajib Selesaikan Tutup Hari Kemarin"]
    F --> G["Buka Kasir Pagi: Input Modal Kembalian & Stok Awal Ayam/Nasi"]
    E -- "Sudah" --> G
    G --> H["Operasional Kasir Harian"]
    H --> H1["Layani Transaksi POS (Cash / QRIS / Transfer)"]
    H --> H2["Stok Ayam <= 3: Goreng Baru & Klik Tambah Stok"]
    H --> H3["Beli Kebutuhan Warung: Input Pengeluaran Laci"]
    H1 --> I["21.00 WIB: Klik Penyesuaian Stok / Tutup Hari"]
    H2 --> I
    H3 --> I
    I --> J["Input Fisik Sisa Ayam & Nasi (Sisa Matang/Dibuang/Dibawa Pulang/Rusak)"]
    J --> K["Sistem Reset Ayam & Nasi ke 0 (Saus Cup 25ml Lanjut ke Besok)"]
    K --> L["Input Uang Tunai Aktual Laci -> Rekap Selisih Kas & Simpan Log"]
```

### 4.2 Alur Transaksi POS & Sinkronisasi Offline-First
```mermaid
flowchart TD
    P1["Kasir Pilih Menu (Makanan / Minuman / Paket Original / Paket Geprek)"] --> P2["Validasi Real-Time Sisa Stok Komponen di Keranjang"]
    P2 --> P3["Tambah Catatan Cepat (Level Pedas / Sambal Pisah) Jika Perlu"]
    P3 --> P4["Klik Tombol Total Harga -> Muncul Modal Pembayaran"]
    P4 --> P5{"Pilih Metode Pembayaran"}
    P5 -- "Cash" --> P6["Input Uang Diterima -> Hitung Kembalian"]
    P5 -- "QRIS" --> P7["Tampilkan Plakat QRIS di Layar HP -> Pembeli Scan"]
    P5 -- "Transfer" --> P8["Tampilkan Info Bank & No Rekening -> Cek Bukti"]
    P6 --> P9["Klik Selesaikan Transaksi"]
    P7 --> P9
    P8 --> P9
    P9 --> P10["Buat UUID Unik, Potong Stok Lokal & Simpan ke IndexedDB (Status: pending)"]
    P10 --> P11["Tampilkan Struk Digital & Kembalian Instan (<100ms)"]
    P11 --> P12{"Pembeli Minta Nota Kertas?"}
    P12 -- "Ya" --> P13["Klik Print Nota -> Kirim ESC/POS via Web Bluetooth 58mm"]
    P12 -- "Tidak" --> P14["Selesai / Transaksi Baru"]
    P13 --> P14
    P10 -. "Background Sync Non-Blocking" .-> S1{"Cek Koneksi Nyata ke Supabase"}
    S1 -- "Koneksi Aktif" --> S2["Upsert UUID Transaksi & Mutasi Stok ke Supabase"]
    S2 --> S3["Ubah Status Lokal Jadi 'synced'"]
    S1 -- "Offline / Timeout" --> S4["Tetap Simpan Aman di Antrean 'pending' IndexedDB"]
```

### 4.3 Alur Pergantian HP Darurat (Failover Saat HP Kasir Mati)
1. Jika HP Kasir utama mati kehabisan baterai atau *error*, kasir membuka aplikasi PWA pada HP Android cadangan di warung.
2. Kasir login ke akun Kasir saat terhubung ke internet → aplikasi menarik data katalog, pengaturan QRIS/rekening, sesi kas aktif, dan saldo stok terakhir dari Supabase.
3. Jika pada HP utama sebelumnya masih terdapat transaksi *offline* yang belum sempat tersinkron, kasir dapat menyesuaikan stok fisik etalase secara cepat di HP cadangan dan melanjutkan jualan.
4. Saat HP utama dinyalakan kembali dan mendapat koneksi internet, antrean `pending` dari HP utama terkirim ke Supabase berbasis **mutasi delta ber-UUID (`stock_movements`)** sehingga riwayat omzet tetap utuh tanpa merusak angka stok terbaru.

---

## 5. Architecture

### 5.1 High-Level Offline-First Architecture
```mermaid
flowchart LR
    subgraph Device["HP Android Kasir / Owner (PWA Client)"]
        UI["React 19 UI (Atomic + Shadcn)"]
        Store["Zustand v5 State"]
        Repo["Repository & Sync Engine"]
        IDB[("IndexedDB (Dexie.js)\nProduk, Sesi Kas, Transaksi 14 Hari,\nSync Queue, Local PIN")]
        BLE["Print Service\nWeb Bluetooth ESC/POS + Print Fallback"]
        UI <--> Store
        UI <--> Repo
        Repo <--> IDB
        UI --> BLE
    end

    subgraph Hardware["Perangkat Warung"]
        Printer["Printer Thermal 58mm\n(Bluetooth BLE)"]
    end

    subgraph Cloud["Cloud Backend (Supabase)"]
        PG[("Supabase PostgreSQL\nRLS + Atomic RPC")]
        Auth["Supabase Auth"]
        Storage["Supabase Storage\n(Foto Menu, Logo, QRIS)"]
    end

    BLE == "BLE GATT (Offline)" ==> Printer
    Repo <== "HTTPS Upsert UUID & Health-Check" ==> PG
    Repo <--> Auth
    Repo <--> Storage
```

### 5.2 Arsitektur Direktori Frontend (Feature-Based + Atomic Design)
Menggabungkan **Atomic Design** untuk komponen UI *reusable* dan **Feature-Based Architecture** (satu folder per fitur domain) agar mudah dipelihara dan siap dijadikan *template* proyek lain:

```text
src/
├── app/                        # App router, providers, PWA service worker registration
├── components/                 # Atomic Design Reusable UI
│   ├── atoms/                  # Button, Badge, CurrencyText, ConnectionDot, PinInput
│   ├── molecules/              # ProductCard, StockBadge, QuickNoteChips, SearchBar
│   ├── organisms/              # Navbar, ReceiptPreview, PaymentModal, ConfirmDialog
│   └── templates/              # MobilePosLayout, OwnerDashboardLayout, AuthLayout
├── db/                         # Konfigurasi Dexie.js IndexedDB, skema tabel lokal, seed awal
├── services/
│   ├── dataAdapter/            # Abstraksi Repository (memudahkan migrasi ke Laravel/Express/Go)
│   ├── supabase/               # Klien Supabase, tipe database, pemanggilan RPC
│   ├── sync/                   # SyncEngine, NetworkHealthMonitor, RetentionCleaner (14 hari)
│   └── bluetoothPrinter/       # Encoder ESC/POS 58mm, Web Bluetooth GATT chunker, Print fallback
├── features/                   # Feature-Based Modules (Satu Folder Satu Fitur)
│   ├── auth/                   # Login online, setup PIN 6-digit, layar kunci PIN offline, CRUD user
│   ├── products/               # CRUD kategori, produk, resep paket, kompresi gambar WebP (Owner)
│   ├── inventory/              # Tambah stok harian, mutasi stok, alert stok <= 3
│   ├── cash-session/           # Buka kasir pagi, pengeluaran laci harian, rekonsiliasi Tutup Hari
│   ├── pos/                    # Keranjang kasir, kalkulasi stok paket, catatan pedas, checkout
│   ├── transactions/           # Riwayat transaksi 14 hari vs cloud, detail struk, Void (Owner)
│   ├── dashboard/              # Kartu KPI, grafik omzet, kas bersih, ranking menu terlaris
│   ├── reports/                # Generator laporan Excel (.xlsx), PDF (.pdf), & Backup Google Drive
│   └── settings/               # Upload QRIS, info rekening transfer, alamat, WA & footer nota
├── stores/                     # Global Zustand v5 stores (cart, network, activeSession, printer)
└── lib/                        # Formatter IDR, UUID generator, image compressor, tanggal WIB
```

---

## 6. Rules

### 6.1 Matriks Hak Akses Role (RBAC)
| Modul / Aksi | Kasir | Owner | Keterangan Aturan |
| :--- | :-: | :-: | :--- |
| Login Aplikasi & Buka Kunci PIN Offline | Ya | Ya | Wajib 1x login online awal per perangkat |
| Kelola Akun User (CRUD Owner/Kasir) | Tidak | **Ya** | Hanya Owner |
| Lihat Daftar Kategori & Produk di POS | Ya | Ya | Kasir bersifat *Read-Only* terhadap master produk |
| Tambah / Edit / Hapus Kategori, Produk, Harga, & Foto | Tidak | **Ya** | Kasir dilarang keras mengubah harga atau menghapus produk |
| Buka Kasir Pagi & Input Pengeluaran Tunai Laci | Ya | Ya | Pengeluaran memotong saldo tunai laci aktif |
| Tambah Stok Harian & Tutup Hari (Reset 21.00) | Ya | Ya | Seluruh perubahan tercatat di log mutasi stok |
| Eksekusi Transaksi POS & Cetak / Cetak Ulang Nota | Ya | Ya | Pembayaran *Cash, QRIS, Transfer* |
| Lihat Riwayat Transaksi | Ya | Ya | Lokal ≤ 14 hari; Cloud > 14 hari (saat online) |
| **Batalkan Transaksi (*Void*)** | Tidak | **Ya** | Wajib pilih *Kembalikan Stok* atau *Jangan Kembalikan Stok* |
| Akses Dashboard Penjualan, Kas Bersih, & Menu Terlaris | Tidak | **Ya** | Khusus Owner |
| Download Laporan Excel/PDF & Backup File Database | Tidak | **Ya** | Khusus Owner |
| Ubah Gambar QRIS, Rekening Bank, & Info Nota | Tidak | **Ya** | Khusus Owner |

### 6.2 Aturan Bisnis Stok, Paket, & Kas Laci
1. **Aturan Anti-Minus (*Zero-Negative Stock*):** Stok item yang dilacak (`is_track_stock = true`) tidak boleh bernilai `< 0`. Produk dengan stok `0` otomatis berstatus *disabled* dan tidak dapat dimasukkan ke keranjang.
2. **Aturan Reservasi Komponen di Keranjang:** Validasi stok dilakukan secara *real-time* dengan menjumlahkan pemakaian komponen dari seluruh item satuan maupun paket di dalam keranjang aktif. Contoh: jika sisa `Dada` adalah `1`, dan di keranjang sudah ada `1x Dada` satuan, maka tombol tambah pada `Dada`, `Dada Original + Nasi`, dan `Dada Geprek + Nasi` semuanya otomatis terkunci.
3. **Aturan Alert Penggorengan (`≤ 3`):** Potongan ayam yang stoknya tersisa `1`, `2`, atau `3` menampilkan *badge* peringatan **"Segera Goreng!"**.
4. **Aturan Tutup Hari Pukul 21.00 WIB:**
   - Item matang harian (`Dada, Tepong, Paha Bawah, Sayap, Kepala, Ati Ampela, Usus Crispy, Ceker Jurcy, Nasi Putih`) wajib diinput rincian sisanya (*Sisa Matang / Dibuang / Dibawa Pulang / Rusak*) lalu di-reset ke `0`.
   - Item saus cup 25ml (`Saos Keju, Saos Ricis, Sambal Matah`) **tidak di-reset ke `0`**, melainkan saldonya berlanjut (*carry-over*) ke hari berikutnya.
   - Item kategori `Minuman` dan komponen `Sambal Geprek` bersifat non-stok (`is_track_stock = false` / selalu tersedia).
5. **Aturan Mutasi Stok Berbasis Ledger (`Delta`):** Perubahan stok tidak boleh disinkronkan dengan cara menimpa angka total (`SET stock = X`), melainkan wajib melalui pencatatan mutasi bertanda (`+` / `-`) ber-UUID agar aman terhadap keterlambatan sinkronisasi *offline*.
6. **Aturan Kas Laci & Kas Bersih:**
   - Seluruh pengeluaran operasional harian (gas, es batu, minyak goreng, plastik, teh) memotong **Uang Tunai di Laci Kasir**.
   - Rumus **Uang Tunai Seharusnya di Laci** = `Modal Kembalian Pagi + Total Penjualan Cash (Non-Void) - Total Pengeluaran Harian`.
   - Rumus **Kas Bersih di Dashboard Owner** = `Total Pemasukan Semua Metode (Non-Void) - Total Pengeluaran Harian`.

### 6.3 Aturan Pengecekan Koneksi Nyata & Pemicu Sinkronisasi
1. **Mekanisme Health-Check Ringan:** Sistem mengirim HTTP `HEAD` ke endpoint ringan Supabase (`/rest/v1/` dengan header API key tanpa menarik *payload* tabel) setiap **15 detik** saat aplikasi berada di *foreground* (dan dihentikan otomatis saat aplikasi di-*minimize* / layar mati).
2. **Klasifikasi Indikator Sinyal:**
   - **Lancar (Hijau):** Balasan sukses dengan latensi cepat (`< 1.500 ms`) tanpa *timeout*.
   - **Tidak Lancar (Kuning):** Balasan lambat (`≥ 1.500 ms`) atau sempat mengalami kegagalan sesaat namun pulih.
   - **Putus (Merah):** Request gagal total atau tidak ada balasan hingga batas **15 detik** (atau `navigator.onLine === false`).
3. **4 Pemicu Sinkronisasi Otomatis & Manual:**
   - Saat aplikasi pertama kali dibuka atau di-*refresh* (*Initial Load*).
   - Saat browser mendeteksi jaringan kembali terhubung (`window.addEventListener('online')`).
   - Saat kasir/owner menekan tombol manual **"Sinkronkan Sekarang"**.
   - Interval latar belakang otomatis setiap **15–30 detik** yang **hanya berjalan jika terdapat antrean berstatus `pending`** dan aplikasi sedang aktif.

---

## 7. Database Schema

### 7.1 Cloud Database Schema (Supabase PostgreSQL)

```mermaid
erDiagram
    users_profile ||--o{ cash_sessions : "opens/closes"
    users_profile ||--o{ transactions : "processes"
    categories ||--o{ products : "has"
    products ||--o{ product_bundle_items : "bundle_parent"
    products ||--o{ product_bundle_items : "component_item"
    cash_sessions ||--o{ transactions : "records"
    cash_sessions ||--o{ cash_expenses : "deducts"
    transactions ||--|{ transaction_items : "contains"
    products ||--o{ stock_movements : "tracks"
```

#### Rincian Tabel Utama PostgreSQL:
1. **`users_profile`**
   - `id` (`UUID`, PK, FK ke `auth.users.id`)
   - `full_name` (`TEXT`, NOT NULL)
   - `username` (`TEXT`, UNIQUE, NOT NULL)
   - `role` (`TEXT`, CHECK `role IN ('owner', 'kasir')`, NOT NULL)
   - `pin_hash` (`TEXT`, nullable — hash PBKDF2 untuk buka kunci offline)
   - `is_active` (`BOOLEAN`, DEFAULT `true`)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

2. **`store_settings`** *(1 baris per toko; siap diperluas dengan `branch_id` untuk template multi-cabang)*
   - `id` (`UUID`, PK)
   - `store_name` (`TEXT`, DEFAULT `'BFC - Bosse Fried Chicken'`)
   - `store_address` (`TEXT`, NOT NULL)
   - `wa_contact` (`TEXT`, DEFAULT `'0851-7851-8256'`)
   - `logo_url` (`TEXT`, nullable)
   - `qris_image_url` (`TEXT`, nullable)
   - `bank_name` (`TEXT`, nullable)
   - `bank_account_number` (`TEXT`, nullable)
   - `bank_account_holder` (`TEXT`, nullable)
   - `receipt_header` (`TEXT`, nullable)
   - `receipt_footer` (`TEXT`, DEFAULT `'Terima kasih telah berbelanja di Bosse Fried Chicken!'`)
   - `updated_by` (`UUID`, FK `users_profile.id`)
   - `updated_at` (`TIMESTAMPTZ`)

3. **`categories`**
   - `id` (`UUID`, PK)
   - `name` (`TEXT`, NOT NULL — *Makanan, Minuman, Paket Original, Paket Geprek*)
   - `sort_order` (`INT`, NOT NULL)
   - `is_active` (`BOOLEAN`, DEFAULT `true`)
   - `updated_at` (`TIMESTAMPTZ`)

4. **`products`**
   - `id` (`UUID`, PK)
   - `category_id` (`UUID`, FK `categories.id`, NOT NULL)
   - `name` (`TEXT`, NOT NULL)
   - `price` (`INTEGER`, NOT NULL — disimpan dalam satuan Rupiah bulat, misal `12000`)
   - `image_url` (`TEXT`, nullable)
   - `product_type` (`TEXT`, CHECK `product_type IN ('single', 'bundle')`, NOT NULL)
   - `is_track_stock` (`BOOLEAN`, NOT NULL)
   - `reset_stock_on_close` (`BOOLEAN`, NOT NULL — `true` untuk ayam & nasi, `false` untuk saus cup & minuman)
   - `current_stock` (`INTEGER`, NOT NULL, DEFAULT `0`, CHECK `current_stock >= 0`)
   - `low_stock_threshold` (`INTEGER`, NOT NULL, DEFAULT `3`)
   - `is_active` (`BOOLEAN`, DEFAULT `true`)
   - `updated_at` (`TIMESTAMPTZ`)

5. **`product_bundle_items`** *(Resep Pemotongan Stok Paket)*
   - `id` (`UUID`, PK)
   - `bundle_product_id` (`UUID`, FK `products.id` ON DELETE CASCADE)
   - `component_product_id` (`UUID`, FK `products.id`)
   - `quantity` (`INTEGER`, NOT NULL, DEFAULT `1`)

6. **`cash_sessions`** *(Sesi Buka Kasir Pagi s/d Tutup Hari 21.00)*
   - `id` (`UUID`, PK — dibuat di client)
   - `business_date` (`DATE`, NOT NULL)
   - `opened_by` (`UUID`, FK `users_profile.id`)
   - `opened_at` (`TIMESTAMPTZ`, NOT NULL)
   - `opening_cash` (`INTEGER`, NOT NULL, DEFAULT `0`)
   - `closed_by` (`UUID`, FK `users_profile.id`, nullable)
   - `closed_at` (`TIMESTAMPTZ`, nullable)
   - `expected_closing_cash` (`INTEGER`, nullable)
   - `actual_closing_cash` (`INTEGER`, nullable)
   - `cash_difference` (`INTEGER`, nullable)
   - `status` (`TEXT`, CHECK `status IN ('open', 'closed')`, DEFAULT `'open'`)
   - `notes` (`TEXT`, nullable)

7. **`cash_expenses`** *(Pengeluaran Harian Laci Kasir)*
   - `id` (`UUID`, PK — dibuat di client)
   - `session_id` (`UUID`, FK `cash_sessions.id`, NOT NULL)
   - `item_name` (`TEXT`, NOT NULL — contoh: *Gas LPG, Es Batu, Plastik, Teh, Minyak Goreng*)
   - `amount` (`INTEGER`, NOT NULL, CHECK `amount > 0`)
   - `notes` (`TEXT`, nullable)
   - `created_by` (`UUID`, FK `users_profile.id`)
   - `created_at` (`TIMESTAMPTZ`, NOT NULL)

8. **`transactions`**
   - `id` (`UUID`, PK — dibuat di client untuk idempoten `UPSERT`)
   - `transaction_code` (`TEXT`, UNIQUE, NOT NULL — format `BFC-YYYYMMDD-XXXX`)
   - `session_id` (`UUID`, FK `cash_sessions.id`, NOT NULL)
   - `cashier_id` (`UUID`, FK `users_profile.id`, NOT NULL)
   - `cashier_name_snapshot` (`TEXT`, NOT NULL)
   - `total_amount` (`INTEGER`, NOT NULL)
   - `payment_method` (`TEXT`, CHECK `payment_method IN ('cash', 'qris', 'transfer')`, NOT NULL)
   - `amount_paid` (`INTEGER`, NOT NULL)
   - `change_amount` (`INTEGER`, NOT NULL, DEFAULT `0`)
   - `status` (`TEXT`, CHECK `status IN ('completed', 'voided')`, DEFAULT `'completed'`)
   - `voided_by` (`UUID`, FK `users_profile.id`, nullable)
   - `voided_at` (`TIMESTAMPTZ`, nullable)
   - `void_reason` (`TEXT`, nullable)
   - `restore_stock_on_void` (`BOOLEAN`, nullable)
   - `created_at` (`TIMESTAMPTZ`, NOT NULL)

9. **`transaction_items`**
   - `id` (`UUID`, PK — dibuat di client)
   - `transaction_id` (`UUID`, FK `transactions.id` ON DELETE CASCADE)
   - `product_id` (`UUID`, FK `products.id`)
   - `product_name_snapshot` (`TEXT`, NOT NULL)
   - `unit_price_snapshot` (`INTEGER`, NOT NULL)
   - `quantity` (`INTEGER`, NOT NULL, CHECK `quantity > 0`)
   - `subtotal` (`INTEGER`, NOT NULL)
   - `notes` (`TEXT`, nullable — catatan *Level Pedas / Sambal Pisah*)

10. **`stock_movements`** *(Buku Besar Mutasi Stok Anti-Bentrok)*
    - `id` (`UUID`, PK — dibuat di client untuk mencegah duplikasi mutasi saat retry sync)
    - `product_id` (`UUID`, FK `products.id`, NOT NULL)
    - `session_id` (`UUID`, FK `cash_sessions.id`, nullable)
    - `movement_type` (`TEXT`, CHECK `movement_type IN ('open_initial', 'restock_in', 'sale_out', 'void_return', 'close_reset')`, NOT NULL)
    - `close_status` (`TEXT`, CHECK `close_status IN ('sisa_matang', 'dibuang', 'dibawa_pulang', 'rusak', 'selisih')`, nullable)
    - `qty_delta` (`INTEGER`, NOT NULL — positif untuk masuk, negatif untuk keluar)
    - `reference_id` (`UUID`, nullable — mengacu ke `transactions.id` atau `cash_sessions.id`)
    - `notes` (`TEXT`, nullable)
    - `created_by` (`UUID`, FK `users_profile.id`)
    - `created_at` (`TIMESTAMPTZ`, NOT NULL)

### 7.2 Local Database Schema (IndexedDB via Dexie.js)
```typescript
// Definisi indeks tabel lokal Dexie.js di HP Android
db.version(1).stores({
  local_auth: 'user_id, username, role',               // Sesi tersimpan + PBKDF2 PIN hash + failed_attempts
  store_settings: 'id, updated_at',                    // Termasuk Blob cache gambar Logo & QRIS agar tampil offline
  categories: 'id, sort_order, is_active',
  products: 'id, category_id, product_type, is_active',// Termasuk Blob cache gambar produk terkompresi WebP
  product_bundle_items: 'id, bundle_product_id, component_product_id',
  cash_sessions: 'id, business_date, status, sync_status',
  cash_expenses: 'id, session_id, created_at, sync_status',
  transactions: 'id, transaction_code, session_id, status, payment_method, created_at, sync_status',
  transaction_items: 'id, transaction_id, product_id',
  stock_movements: 'id, product_id, session_id, movement_type, created_at, sync_status',
  sync_queue: '++seq, id, entity_type, operation, sync_status, created_at'
});
```

---

## 8. Tech Stack

| Lapisan | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Pendekatan Utama** | **Offline-First PWA & SPA** (`vite-plugin-pwa` / Workbox) | Menjamin operasional kasir tetap berjalan 100% saat sinyal putus, lambat, atau kehabisan kuota, serta bisa diinstal di HP Android tanpa bar browser. |
| **Frontend Framework** | **React 19.x + Vite + TypeScript** | Performa tinggi, *build* cepat, dan *type-safety* ketat untuk logika uang & stok. |
| **Styling & Komponen UI** | **Tailwind CSS v4 + Shadcn UI + Lucide Icons** | Desain *Mobile-First* yang konsisten, bersih, aksesibel, dan siap kustomisasi cepat. |
| **State Management** | **Zustand v5** | Sangat ringan untuk mengelola keranjang aktif, status jaringan, sesi kas, dan koneksi printer Bluetooth. |
| **Database Lokal (HP)** | **IndexedDB via Dexie.js** (`dexie-react-hooks`) | Penyimpanan persisten bawaan browser Android untuk katalog, transaksi 14 hari, dan antrean sinkronisasi dengan query reaktif instan. |
| **Backend & Cloud DB** | **Supabase (PostgreSQL, Auth, Storage, RLS, RPC)** | Penyimpanan terpusat jangka panjang, autentikasi user, bucket gambar, dan eksekusi transaksi/mutasi stok secara atomik via RPC. |
| **Notifikasi UI** | **Sonner** | Toast ringan dan responsif untuk notifikasi transaksi sukses, stok menipis (`≤ 3`), serta status sinkronisasi. |
| **Pencetakan Nota 58mm** | **Web Bluetooth API (BLE ESC/POS)** + Fallback **CSS `@media print` / RawBT** | Cetak langsung dari HP Android ke printer thermal Bluetooth 58mm tanpa kabel/internet, ditambah mode cadangan agar kompatibel ke semua tipe printer. |
| **Laporan & Backup** | **SheetJS (`xlsx`)**, **`jspdf` + `jspdf-autotable`**, & **Web Share API** | Pembuatan laporan Excel & PDF langsung di perangkat serta pengiriman file backup ke aplikasi Google Drive HP tanpa OAuth rumit. |
| **QA & Pengujian** | **Vitest + React Testing Library** & **TestSprite (AI Full Testing)** | Verifikasi unit/integrasi per fase tugas dan pengujian skenario *end-to-end* menyeluruh berbasis AI sebelum rilis. |
| **Hosting & CI/CD** | **GitHub + Vercel** | Otomatisasi *build*, CDN global ber-HTTPS (wajib untuk Service Worker PWA & Web Bluetooth API). |

---

## 9. Phase / Task

Setiap fase diakhiri dengan pengujian terfokus (*per task phase testing*), lalu ditutup dengan pengujian penuh menggunakan **TestSprite**.

### Phase 1: Inisialisasi Proyek, PWA App Shell, & Atomic UI Foundation
- [ ] Setup proyek React 19 + Vite + TypeScript + Tailwind CSS v4 + Shadcn UI + Zustand v5 + Sonner.
- [ ] Konfigurasi `vite-plugin-pwa` (manifest aplikasi BFC, ikon, *offline precaching* seluruh aset statis, deteksi *update* versi baru).
- [ ] Pembuatan struktur folder *Feature-Based + Atomic Design*, formatter Rupiah (`IDR`), dan layout *Mobile-First* (navigasi bawah jempol).
- [ ] **Testing Phase 1:** Verifikasi instalasi PWA di Chrome Android dan pemuatan halaman saat *Airplane Mode*.

### Phase 2: Skema Database Supabase, RLS, RPC, & Local DB Dexie.js
- [ ] Pembuatan migrasi SQL Supabase (10 tabel utama), kebijakan *Row Level Security (RLS)* untuk `owner` vs `kasir`, bucket Storage (`product-images`, `store-assets`), dan fungsi PostgreSQL RPC untuk `upsert_transaction_with_stock` secara atomik.
- [ ] Implementasi skema Dexie.js beserta *Data Adapter Layer* dan *seeding* awal **4 Kategori + 27 Produk BFC** (beserta pemetaan resep *Paket Original* & *Paket Geprek*).
- [ ] **Testing Phase 2:** Unit test skema Dexie, idempotensi RPC UUID, dan uji tolak RLS untuk aksi terlarang Kasir.

### Phase 3: Autentikasi Hybrid (Online Auth + PIN Lokal 6-Digit) & CRUD User
- [ ] Implementasi halaman Login Supabase, layar pembuatan PIN 6-digit lokal (PBKDF2 hash), layar buka kunci PIN saat *offline*, dan proteksi rute berbasis Role (`Owner` vs `Kasir`).
- [ ] Implementasi halaman Manajemen User (CRUD akun Kasir/Owner & reset status aktif) khusus Owner.
- [ ] **Testing Phase 3:** Uji login awal online, *restart* HP dalam kondisi *offline*, dan masuk menggunakan PIN 6-digit.

### Phase 4: Master Katalog Produk, Komponen Paket, & Pengaturan Nota/QRIS (Owner)
- [ ] Halaman CRUD Kategori & Produk khusus Owner, termasuk pemilih komponen resep untuk tipe *Paket* dan kompresi otomatis foto produk ke WebP (`≤ 100 KB`) dengan dukungan antrean *offline*.
- [ ] Halaman Pengaturan Pembayaran & Nota khusus Owner (upload plakat QRIS, rekening bank transfer, logo BFC, alamat, nomor WA `0851-7851-8256`, teks header/footer nota) lengkap dengan caching Blob gambar lokal.
- [ ] **Testing Phase 4:** Uji tambah/ubah produk & gambar QRIS saat *online* maupun *offline*, lalu verifikasi sinkronisasi ke Supabase Storage.

### Phase 5: Siklus Operasional Harian (Buka Kasir, Stok, Pengeluaran, & Tutup Hari)
- [ ] Fitur **Buka Kasir Pagi** (input modal uang kembalian pagi & stok awal ayam/nasi + *guard* wajib tutup sesi kemarin jika terlewat).
- [ ] Fitur **Tambah Stok Harian** (gorengan baru/nasi/cup saus) dan **Catat Pengeluaran Harian Laci** (gas, es batu, minyak, plastik, teh).
- [ ] Fitur **Penyesuaian Stok / Tutup Hari (21.00 WIB)**: form sisa fisik ayam/nasi (*Sisa Matang / Dibuang / Dibawa Pulang / Rusak*), reset otomatis ayam & nasi ke `0`, *carry-over* saus cup 25ml, dan rekonsiliasi uang tunai laci.
- [ ] **Testing Phase 5:** Simulasi siklus penuh 06.00–21.00 WIB, verifikasi saus cup tidak ter-reset, dan akurasi hitungan selisih laci kas.

### Phase 6: Modul Kasir POS, Reservasi Stok Paket, & Modal Pembayaran
- [ ] Antarmuka katalog kasir 4 tab kategori, pencarian cepat, badge kuning **"Segera Goreng! (≤ 3)"**, dan penguncian otomatis item/paket saat stok komponen `= 0`.
- [ ] Keranjang belanja reaktif dengan *Real-Time Component Stock Reservation* (mencegah stok tembus minus saat beli satuan + paket bersamaan) serta input *Quick Chips* catatan pesanan (*Level Pedas / Sambal Pisah*).
- [ ] Modal pembayaran **Cash** (pecahan uang cepat & kembalian), **QRIS** (tampil plakat QRIS penuh), dan **Transfer** (tampil info bank & rekening), lalu simpan instan ke IndexedDB.
- [ ] **Testing Phase 6:** Uji skenario stok terakhir (`sisa Dada = 1`) diperebutkan oleh menu satuan & paket di keranjang yang sama.

### Phase 7: Integrasi Printer Thermal Bluetooth 58mm (BLE ESC/POS + Fallback)
- [ ] Pembuatan modul penyambung **Web Bluetooth API (GATT BLE)**, manajemen pairing printer tersimpan, dan generator byte **ESC/POS 58mm** (termasuk cetak bitmap Logo BFC dengan *packet chunking* agar buffer printer aman).
- [ ] Pembuatan tampilan struk layar & opsi cetak cadangan (`@media print` 58mm / RawBT Intent) serta tombol **Print Nota** & **Cetak Ulang Nota**.
- [ ] **Testing Phase 7:** Uji tata letak struk 58mm (logo, alamat, WA `0851-7851-8256`, item + catatan pedas, metode bayar, kembalian, footer) dalam kondisi tanpa internet.

### Phase 8: Mesin Sinkronisasi Offline-First, Indikator Koneksi, & Pembersih 14 Hari
- [ ] Implementasi `NetworkHealthMonitor` (HTTP `HEAD` tiap 15 detik ke Supabase, berhenti saat *background/minimized*, status *Lancar / Tidak Lancar / Putus*).
- [ ] Implementasi `SyncEngine` dengan 4 pemicu (*Initial Load*, event `online`, tombol *Sinkronkan Sekarang*, dan interval 15–30 detik saat ada item `pending`), menggunakan `UPSERT` berbasis UUID.
- [ ] Implementasi pembersih otomatis (`RetentionCleaner`) untuk menghapus transaksi lokal berstatus `synced` yang berusia `> 14 hari` dengan proteksi penuh terhadap item `pending`, disertai pemantauan `navigator.storage.estimate()`.
- [ ] **Testing Phase 8:** Simulasi transaksi saat internet putus, kuota habis (*blackhole timeout*), aplikasi di-*refresh*/HP di-*restart*, lalu internet nyala kembali.

### Phase 9: Riwayat Transaksi, Void (Owner), Dashboard, Laporan Excel/PDF, & Backup
- [ ] Halaman Riwayat Transaksi (sumber lokal untuk ≤ 14 hari, sumber Supabase untuk > 14 hari saat online) dan fitur **Void Transaksi** khusus Owner (dengan pilihan kembalikan stok etalase atau tidak).
- [ ] Halaman **Dashboard Penjualan Owner**: Omzet Kotor, Pengeluaran, Kas Bersih, rincian *Cash vs QRIS vs Transfer*, Stok Terjual & Sisa, dan **Ranking History Penjualan Terbanyak** dengan filter tanggal.
- [ ] Generator laporan **Excel (`.xlsx`)** & **PDF (`.pdf`)** (*Rekap Harian, Bulanan, Rincian Item*) serta tombol **Download / Bagikan File Backup** ke Google Drive via *Web Share API*.
- [ ] **Testing Phase 9:** Verifikasi akurasi angka Dashboard & Excel/PDF terhadap transaksi sukses, pengeluaran harian, dan transaksi yang di-*Void*.

### Phase 10: Full AI Testing (TestSprite), Optimasi Perangkat, & Go-Live
- [ ] Eksekusi pengujian menyeluruh *end-to-end* menggunakan **TestSprite** mencakup seluruh alur *role*, *edge-case* stok paket, *offline-to-online sync*, keamanan akses, dan pembuatan laporan.
- [ ] Deployment produksi ke Vercel, konfigurasi domain HTTPS, input data awal BFC, dan pendampingan instalasi PWA di HP Kasir & Owner.

---

## 10. Security

1. **Penegakan Hak Akses di Level Server (Supabase RLS):**
   - Pembatasan hak akses tidak hanya mengandalkan penyembunyian menu di tampilan React, melainkan dikunci langsung melalui kebijakan **Row Level Security (RLS)** di PostgreSQL:
     - Akun dengan `role = 'kasir'` ditolak oleh database jika mencoba melakukan `INSERT/UPDATE/DELETE` pada `categories`, `products` (harga/nama/hapus), `product_bundle_items`, `store_settings`, dan `users_profile`.
     - Akun `kasir` ditolak jika mencoba mengubah status `transactions` menjadi `voided` atau menghapus baris transaksi/riwayat apa pun.
2. **Immutability Transaksi & Audit Trail Lengkap:**
   - Tidak ada fitur hapus permanen (`HARD DELETE`) untuk transaksi yang sudah selesai maupun mutasi stok. Pembatalan wajib menggunakan mekanisme **Void oleh Owner** yang mencatat siapa yang membatalkan, waktu pembatalan, alasan wajib, dan keputusan pengembalian stok.
3. **Keamanan PIN Offline Lokal:**
   - PIN 6-digit tidak pernah disimpan dalam bentuk teks polos (*plaintext*), melainkan di-*hash* menggunakan **Web Crypto API (`PBKDF2` + *unique salt*)**.
   - Dilengkapi pembatas percobaan (*rate-limiter*): jika salah memasukkan PIN **5 kali berturut-turut**, sesi lokal otomatis dikunci dan pengguna diwajibkan login ulang secara online menggunakan password akun.
4. **Deteksi Mode Incognito & Validasi Input:**
   - Saat dibuka, aplikasi memeriksa ketersediaan penyimpanan persisten; jika terdeteksi berjalan di *Incognito / Private Mode* (di mana data IndexedDB akan terhapus saat tab ditutup), aplikasi memunculkan peringatan keras kepada kasir sebelum bertransaksi.
   - Seluruh unggahan gambar (foto menu, logo, plakat QRIS) divalidasi tipe MIME-nya (`image/jpeg`, `image/png`, `image/webp`) dengan batas ukuran ketat.

---

## 11. Memory

Untuk memastikan aplikasi tetap ringan, responsif, dan tidak pernah memenuhi memori internal HP Android kasir meskipun digunakan setiap hari pukul 06.00–21.00 WIB:

1. **Proteksi Mutlak Antrean `pending`:**
   - Seluruh transaksi, pengeluaran kas, sesi tutup hari, dan mutasi stok yang berstatus `pending` **dilarang keras dihapus** oleh pembersih otomatis dalam kondisi apa pun sebelum mendapat konfirmasi berhasil tersimpan di Supabase.
2. **Pembersihan Terjadwal Transaksi Lama (`> 14 Hari`):**
   - Setiap kali aplikasi dibuka atau seusai proses *Tutup Hari*, job pembersih lokal memeriksa tabel `transactions`, `transaction_items`, `cash_expenses`, dan `stock_movements` di IndexedDB.
   - Baris yang berstatus **`synced` DAN berusia lebih dari 14 hari** dihapus secara otomatis dari IndexedDB HP karena datanya sudah aman di Supabase.
   - Data **14 hari terakhir** tetap dipertahankan di HP agar kasir tetap dapat mengecek riwayat harian dan mencetak ulang nota pelanggan saat internet mati di siang hari.
   - Untuk rekap bulanan, tahunan, atau pencarian nota di atas 14 hari, aplikasi mengambil data langsung secara *on-demand* (dengan *pagination*) dari Supabase saat terhubung ke internet.
3. **Aktivasi Penyimpanan Persisten OS (`Persistent Storage`):**
   - Aplikasi memanggil `navigator.storage.persist()` saat instalasi awal PWA agar sistem operasi Android menandai penyimpanan IndexedDB kasir sebagai data penting dan tidak membersihkannya secara sepihak.
4. **Pemantauan Kuota Penyimpanan (`Storage Quota Monitor`):**
   - Memanfaatkan `navigator.storage.estimate()` secara berkala untuk menampilkan persentase pemakaian ruang penyimpanan lokal di halaman indikator sistem, serta memunculkan peringatan dini apabila pemakaian penyimpanan perangkat melebihi **80%**.
5. **Kompresi Aset & Penghematan RAM/Baterai:**
   - Setiap gambar produk & plakat QRIS dikompresi ke format **WebP `≤ 100 KB`** (estimasi 30 foto produk hanya memakan `< 3 MB` ruang penyimpanan).
   - Seluruh *interval timer* pengecekan koneksi dan sinkronisasi latar belakang menggunakan `document.addEventListener('visibilitychange')` sehingga **berhenti total saat layar HP dimatikan atau aplikasi di-*minimize***, mencegah kebocoran memori (*memory leak*) serta menghemat baterai dan kuota internet.

---

## 12. Deployment

### 12.1 Alur CI/CD (GitHub -> Vercel)
```mermaid
flowchart LR
    Dev["Kode Sumber (GitHub Repo)"] -- "Push ke Branch Feature/PR" --> Preview["Vercel Preview Deployment\n(Uji Staging & TestSprite)"]
    Preview -- "Merge ke Branch main" --> Prod["Vercel Production (HTTPS Global CDN)"]
    Prod <--> Supa["Supabase Cloud Production\n(PostgreSQL + Auth + Storage)"]
```

### 12.2 Konfigurasi Infrastruktur & Environment
1. **Vercel SPA & PWA Configuration (`vercel.json`):**
   - Mengatur *rewrite* `/(.*) -> /index.html` agar navigasi *Single Page Application (SPA)* tidak menghasilkan `404` saat di-*refresh*.
   - Mengatur header `Cache-Control: public, max-age=0, must-revalidate` pada `sw.js` dan `manifest.webmanifest` agar setiap ada pembaruan fitur/perbaikan bug, HP kasir langsung menerima versi terbaru.
   - Domain produksi wajib berjalan di atas **HTTPS** (syarat wajib browser Android untuk mengaktifkan **Service Worker Offline** dan **Web Bluetooth API**).
2. **Environment Variables di Vercel:**
   - `VITE_SUPABASE_URL`: URL project Supabase produksi.
   - `VITE_SUPABASE_ANON_KEY`: Public anon key Supabase (diamankan penuh oleh kebijakan RLS).
   - `VITE_APP_NAME`: `POS Bosse Fried Chicken`.
3. **Persiapan Go-Live di Perangkat HP Warung:**
   - Jalankan migrasi SQL & *seed* 4 kategori + 27 menu awal BFC di Supabase Production.
   - Buat 1 akun **Owner** dan 1 akun **Kasir** awal.
   - Owner login pertama kali → unggah Logo BFC, gambar plakat QRIS resmi warung, rekening bank transfer, alamat lengkap, dan pastikan nomor WA `0851-7851-8256` tersimpan.
   - Pada HP Android Kasir di warung: buka URL produksi di Google Chrome → pilih **"Install App / Tambahkan ke Layar Utama"** → login akun Kasir → buat PIN 6-digit lokal → *pairing* uji cetak ke printer thermal Bluetooth 58mm → uji transaksi simulasi dalam kondisi *Airplane Mode* sebelum resmi digunakan jam 06.00 WIB.
4. **Kesiapan Sebagai Template Proyek Serupa:**
   - Seluruh konstanta merek dipusatkan pada `store_settings` dan koneksi database diabstraksikan di `src/services/dataAdapter/`, sehingga repositori ini siap di-*clone* untuk klien warung baru (1 deployment per klien), diperluas dengan kolom `branch_id` untuk sistem multi-cabang, maupun dihubungkan ke REST API backend kustom (Laravel, Express.js, Golang) di VPS.
