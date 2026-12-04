## POS (Point of Sales) Ayam Goreng BFC (Bosse Fried Chicken)

## Masalah
pencatatan masih manual
nota pakai kertas yang mudah hilang dan rusak
tidak ada history penjualan terbanyak
pencatatan stok ayam sering salah

## Apa yang dibuat
Point of sales sistim agar pencatatan harga,stok ayam bisa terkendali

## Target user
warga perkampungan sekitar dengan rentan usia 10 sampai 40 tahun
untuk jam operasional jam 06.00 WIB sampai jam 21.00 WIB
tidak ada shift

## Goals & Non-goals (batasan sistem)
untuk menu = produk kategori,produk,transaksi POS,dashboard penjualan,Riwayat transaksi
aplikasi hanya untuk internal bukan untuk orang umum
ada user owner dan kasir
owner bisa CRUD user
Role kasir hanya bisa akses CRUD produk kategori,produk,transaksi POS,Riwayat transaksi
owner bisa akses CRUD produk kategori,produk,transaksi,dashboard penjualan,Riwayat transaksi

## menu
Produk kategori :
Makanan
Minuman
Paket

Produk :
Makanan
	Data / Tepong	= 12000
	Paha Bawah		= 9000
	Sayap			= 8000
	Kepala			= 5000
	Ati Ampela		= 5000
	Usus Crispy		= 10000
	Ceker Jurcy		= 1000
	Nasi Putih		= 3000
	Saos Keju		= 3000
	Sambal Matah	= 3000

Minuman
	Es Teh			= 3000
	Lemon Tea		= 4000
	Es Milo			= 5000
	Es Jeruk		= 5000

Paket Original
	Data / Tepong + Nasi	= 15000
	Paham Bawah	+ Nasi 		= 12000
	Sayap + Nasi			= 8000
	Ati Ampela + Nasi		= 11000
	Kepala + Nasi			= 8000
	
Paket Geprek
	Dada / Tepong Geprek + Nasi		= 18000
	Paha Bawah Geprek + Nasi		= 15000
	Sayap Geprek + Nasi				= 14000
	Kepala Geprek + Nasi			= 11000
	
Transaksi
	ketika menambahkan makanan,minuman,paket Original,paket Geprek bisa langsung muncul nominal harga
	jika sudah fix tampilkan total harga dengan memunculkan modal
	transaksi selesai dan tampilkan kembalian dan recipt nota, ada button print nota
	setelah selesai transaksi tersimpan history transaksi
	untuk pembayaran pakai Cash,QRIS,Transfer

Dashboard
	Memunculkan total transaksi,total stok ayam,total pemasukan
	

## core feature
Format harga IDR Rupiah Indonesia
aplikasi web dengan tampilan mobile first karena hanya ada handphone tidak ada laptop atau komputer
kemampuan SPA (Single Page Application)
ada gambar untuk menampilkan produk di menu transaksi
ketika input data produk bisa upload gambar
ada fitur PWA (bisa diinstall di handphone) agar tidak perlu akses browser
ada backup database ke google drive melalui ekspor manual via antarmuka aplikasi
ada report dalam bentuk excel,pdf
ada fitur offline atau aplikasi POS harus tetap jalan saat sinyal putus, kuota habis, atau internet tidak stabil
ada indikator koneksi intenet berdasarkan ping 8.8.8.8, jika ada reply per 10 ping maka koneksi lancar,jika dari 10 ping ada request time out maka koneksi tidak lancar,jika selama 20 detik tidak ada reply maka koneksi putus
Gunakan IndexedDB (Dexie.js). IndexedDB sudah tertanam bawaan di Chrome/Safari/Android WebView, bekerja persis seperti database lokal di HP untuk menyimpan data produk, keranjang, dan antrean transaksi POS.
Test dilakukan per task spase dan TestSprite untuk testing full pake AI

## Ketahanan Data terhadap Refresh & Restart
Data yang tersimpan di IndexedDB tidak akan hilang ketika:
Tab browser di-refresh.
Aplikasi PWA ditutup atau dikeluarkan dari recent apps.
Perangkat HP dimatikan atau di-restart.
Risiko data hilang hanya terjadi apabila: pengguna sengaja menghapus data situs via pengaturan browser, melakukan uninstall PWA, menggunakan Incognito/Private Mode, atau jika sistem operasi HP melakukan pembersihan darurat karena memori penyimpanan internal benar-benar penuh (100% kapabilitas terpakai).

## Agar tidak membebani perangkat hp :
1. Hapus berkala transaksi lama yang sudah sinkron: Misalnya, transaksi berstatus 'berhasil sikronisasi' yang usianya sudah lewat dari 14 hari
2. Pertahankan data aktif saja di HP: Simpan di IndexedDB hanya antrean yang masih 'pending sikronisasi'
3. Untuk rekap bulanan, laporan omzet tahunan, atau pencarian transaksi lama, arahkan kasir/pemilik toko ke tampilan riwayat yang mengambil data langsung dari Supabase PostgreSQL (saat online). HP hanya memikul beban kerja harian/jangka pendek.


## Alur Transaksi & Sinkronisasi Offline-First Mobile First
1. Eksekusi Transaksi Lokal
Kasir menekan tombol Bayar.
Aplikasi secara instan membuat ID transaksi unik berbasis UUID di sisi client.
Data transaksi langsung disimpan ke IndexedDB lokal dengan variabel status 'pending sinkronisasi'.
Struk pembelian atau kembalian langsung ditampilkan di layar tanpa menunggu respons dari jaringan (kecepatan respon instan).

2. Pengecekan Jaringan Nyata
Aplikasi tidak hanya mengandalkan navigator.onLine (yang seringkali tidak akurat saat ada sinyal tetapi tidak ada paket data).
Sistem menjalankan proses verifikasi jaringan aktif (ping ringan ke endpoint API dengan durasi timeout singkat).

3. Percabangan Jalur Data
                  [ Transaksi Dibuat di IndexedDB ]
                                  |
                      [ Verifikasi Koneksi Nyata ]
                                  |
                +-----------------+-----------------+
                |                                   |
        (Koneksi Aktif)                     (Offline / Timeout)
                |                                   |
     [ Kirim ke Supabase ]                 [ Biarkan di IndexedDB ]
     (Upsert berbasis UUID)               (Status: Pending Sinkronisasi)
                |                                   |
    [ Update Status Lokal ]                         |
 (Status: Berhasil Sinkronisasi)                    |
                |                                   |
                +-----------------+-----------------+
                                  |
                    [ Pemicu Sinkronisasi Ulang ]


Kondisi Online: Aplikasi mengirimkan antrean transaksi berstatus 'pending sinkronisasi' ke Supabase PostgreSQL menggunakan perintah upsert berbasis UUID (mencegah redundansi data). Jika transaksi berhasil diterima cloud, status lokal di IndexedDB diubah menjadi 'berhasil sinkronisasi'.

Kondisi Offline / Kuota Habis / Timeout: Transaksi dibiarkan aman tersimpan di IndexedDB tetap dengan status 'pending sinkronisasi'.

4. Pemicu Sinkronisasi Ulang (Event-Driven + Interval)
Proses pendorong sinkronisasi ulang dilakukan otomatis melalui 4 pemicu:

Saat aplikasi pertama kali dibuka atau di-refresh (Initial Load).

Saat browser mendeteksi perubahan status jaringan ke online (window.addEventListener('online')).

Pemicu manual melalui tombol Sinkronkan Sekarang pada antarmuka kasir.

Interval otomatis latar belakang (setiap 15–30 detik) yang hanya aktif jika terdapat item berstatus 'pending sinkronisasi'.

5. Strategi Pencegahan Data Penuh & Optimasi Performa
[ Antrean Transaksi di IndexedDB ]
        |
        +---> Status: Pending Sinkronisasi   ---> Dilarang Hapus (Proteksi)
        |
        +---> Status: Berhasil Sinkronisasi ---> Hapus Otomatis (Jika > 14 Hari)

Pembersihan Data Terjadwal: Hapus transaksi lokal berstatus 'berhasil sinkronisasi' yang telah melewati batas retensi 14 hari, karena data utama sudah aman tersimpan di cloud Supabase.

Proteksi Antrean Pending: Transaksi dengan status 'pending sinkronisasi' dilarang keras dihapus oleh sistem otomatis sebelum mendapatkan konfirmasi sukses dari Supabase.

Pelaporan Jangka Panjang: Rekapitulasi laporan bulanan dan tahunan diakses langsung secara real-time ke Supabase PostgreSQL saat perangkat terhubung ke internet.

Pemantauan Kuota: Gunakan API native navigator.storage.estimate() untuk memantau sisa ruang penyimpanan perangkat secara teratur.

Sinkronisasi Data: Lakukan pembaharuan data produk, kategori, dan harga dari Supabase ke IndexedDB secara otomatis setiap kali aplikasi dalam status online, sehingga kasir dapat terus melakukan transaksi pencarian produk saat koneksi terputus.

## Tech Stack
Pendekatan				= Offline First (Arsitektur ini dirancang untuk memastikan operasional kasir tetap berjalan tanpa kendala meskipun koneksi internet terputus, lambat, atau kehabisan kuota)
Frontend 				= Progressive Web App (PWA) Reactjs 19.x + Vite + Typescript
Styling UI				= TailwindCSS V4 (untuk desain yang rapi dan seragam dengan cepat)
Komponen UI				= Shadcn UI (menyediakan button,form,dan table yang sudah jadi dan profesional,sangat bagus untuk aplikasi POS)
Database Lokal			= IndexedDB Dexie.js (Menyimpan katalog produk, daftar harga, dan antrean transaksi kasir secara lokal di perangkat)
Backend	Pusat			= Supabase PostgreSQL
State Management		= Zustand V5
Toast Notification		= Sonner
Deploy Frontend			= Vercel
Arsitektur				= Atomic Design reusable UI,Feature Base Arsitektur(satu folder satu fitur)
Pencetakan & Receipt 	= Browser Print API + CSS @media print (mengatur layout struk thermal standar 58mm/80mm secara native tanpa perlu install plugin atau wrapper tambahan, kompatible dengan semua printer modern yang terhubung ke perangkat)

## Deploy
Github -> Vercel
	
## Note	
Jadikan Project ini sebagai Template untuk project lain yang serupa
