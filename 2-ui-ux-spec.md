# UI/UX Specification & Design System
# POS Ayam Goreng BFC (Bosse Fried Chicken)

- **Versi Dokumen:** 1.0 (Baseline Siap Development)
- **Target Perangkat:** Mobile-First Android PWA (`360px – 430px`, orientasi vertikal)
- **Referensi Terkait:** `docs/1-prd.md` (Aturan Bisnis, DB, & Arsitektur), `docs/pos-bfc-prototype.jsx` (Referensi Visual & Interaksi)
- **Stack UI:** React 19 + Tailwind CSS v4 + Shadcn UI + Lucide Icons + Sonner

---

## 1. Visual Direction & Design System

### 1.1 Karakter Visual & Tone Produk
Antarmuka POS **BFC (Bosse Fried Chicken)** mengadopsi karakter **"Utilitarian Warung Modern"**: tegas, kontras tinggi, cepat dipindai di bawah silau cahaya siang (area warung semi-terbuka), dan bebas elemen dekoratif yang menghambat kecepatan input.

Alih-alih menyalin dinding merah pekat spanduk fisik menjadi latar aplikasi—yang memicu kelelahan mata selama jam kerja **06.00–21.00 WIB tanpa shift**—sistem membalik rasio warna dari identitas fisik warung:

- **Latar Cerah Hangat (Anti-Silau):** Kanvas utama menggunakan *Warm Off-White* (`#F7F5F0`) dengan permukaan kartu putih bersih (`#FFFFFF`) agar keterbacaan di luar ruangan tetap tajam tanpa efek menyilaukan.
- **Identitas Warna BFC yang Fungsional:** **Merah BFC** (`#C62026`), **Biru Navy** (`#1B2B4B`), dan **Kuning Emas** (`#EAB308`) dipetakan ke peran fungsional yang tegas, bukan sekadar hiasan.
- **Kepadatan Informasi Adaptif per Role:**
  - **Mode Kasir (POS):** *Medium-Low Density* dengan ruang tekan lega (minimal `48×48 px`) untuk operasi satu tangan saat antrean ramai.
  - **Mode Owner (Dashboard & Riwayat):** *Medium-High Density* dengan hierarki angka ketat (`tabular-nums`) agar omzet kotor, kas bersih, dan ranking menu terlaris terbaca cepat.

### 1.2 Prinsip Komponen Utama & Perilaku Interaktif
- **Flat-Tactile, Tanpa Shadow Berat:** Kartu produk, baris transaksi, dan input dibedakan lewat kontras permukaan dan garis tepi `1px` tajam (`#DDD7CC`). Shadow hanya dipakai pada lapisan mengambang (*Sticky Cart Bar*, *Bottom Sheet*, *Toast*).
- **Respon Instan (`< 100 ms`) & Optimistic-First:** Aksi tambah keranjang, hitung kembalian, dan simpan transaksi dieksekusi langsung ke IndexedDB tanpa *blocking spinner*. Umpan balik diberikan lewat perubahan angka instan, *scale press* (`0.97`, `80ms`), dan *toast* Sonner non-blokir.
- **Ergonomi Zona Jempol:** Pemicu aksi berfrekuensi tinggi (tab navigasi bawah, tombol total keranjang, pecahan uang tunai, konfirmasi bayar) diletakkan di 40% area bawah layar; area atas layar dikhususkan untuk informasi pasif (indikator sinyal, status printer BLE, pencarian).
- **Hierarki Asimetris Berbasis Prioritas Tugas:** Tidak ada grid seragam tanpa fokus. Pada POS, harga dan sisa stok mendominasi kartu; pada Dashboard Owner, **Kas Bersih** dan **Omzet Kotor** menempati porsi visual terbesar.

### 1.3 Resolusi Ambiguitas (PRD vs. Referensi Fisik Warung)
1. **Penulisan Merek:** Seluruh teks UI dan header struk menggunakan **BFC (Bosse Fried Chicken)** sesuai PRD, sedangkan file logo gambar mendukung emblem asli *BOSS'E* yang diunggah Owner.
2. **Pengelompokan & Stok Menu:** Katalog mengikuti **4 kategori & 27 produk di PRD** (*Makanan, Minuman, Paket Original, Paket Geprek*) dengan stok **Dada** dan **Tepong** dipisah agar pemotongan stok paket tidak bentrok.
3. **Saluran Ojek Online:** Stiker *GrabFood/GoFood/ShopeeFood* di papan fisik diabaikan sesuai batasan *Non-Goals* PRD; hanya nomor WA pesanan partai besar (`0851-7851-8256`) yang masuk ke pengaturan dan struk 58mm.
4. **Pemisahan Merah Brand vs. Merah Bahaya:** Merah BFC (`#C62026`) khusus CTA primer & penanda aktif; status bahaya (*Offline / Void / Habis*) menggunakan *tinted surface* (`#FEE2E2` + teks `#991B1B`) dan wajib berpasangan dengan ikon.

---

## 2. Design Tokens

### 2.1 Color Tokens
Seluruh pasangan warna teks menjaga rasio kontras minimal **4.5:1 (WCAG AA)** untuk teks tubuh dan **7:1 (WCAG AAA)** untuk nominal uang serta judul utama.

| Kategori | Token | Hex | Rasio Kontras | Fungsi Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Brand Primary** | `--color-bfc-red` | `#C62026` | 5.7:1 (vs `#FFF`) | CTA utama (*Bayar*, *Selesaikan Transaksi*) & penanda tab aktif. |
| **Primary Active** | `--color-bfc-red-dark` | `#9E161B` | 7.6:1 (vs `#FFF`) | State *active/pressed* tombol CTA utama. |
| **Primary Soft** | `--color-bfc-red-soft` | `#FDECEC` | 8.2:1 (teks `#9E161B`) | Latar chip kategori terpilih & kontrol mini keranjang. |
| **Secondary Anchor** | `--color-bfc-navy` | `#1B2B4B` | 14.1:1 (vs `#FFF`) | Header sesi, Hero Card KPI, tombol sekunder kuat (*Print Nota*, *Buka Kasir*). |
| **Accent Gold** | `--color-bfc-gold` | `#EAB308` | Border / Ikon | Lis aksen & border peringatan stok menipis (`≤ 3`). |
| **Surface Canvas** | `--color-bg-canvas` | `#F7F5F0` | — | Latar dasar layar (*warm off-white* anti-silau). |
| **Surface Elevated** | `--color-bg-surface` | `#FFFFFF` | — | Kartu produk, baris daftar riwayat, form, modal. |
| **Surface Muted** | `--color-bg-subtle` | `#EFECE6` | — | Latar *disabled* (stok `0`), input *read-only*, area tab nonaktif. |
| **Border Default** | `--color-border-base` | `#DDD7CC` | — | Garis tepi `1px` pemisah kartu tanpa shadow berat. |
| **Border Strong** | `--color-border-strong` | `#B8AFA0` | — | Border input fokus & garis putus-putus struk 58mm. |
| **Text Primary** | `--color-text-primary` | `#18181B` | 16.4:1 | Nama menu, nominal Rupiah utama, isi formulir. |
| **Text Secondary** | `--color-text-secondary` | `#52525B` | 7.2:1 | Metadata jam transaksi, nama kasir, label kolom. |
| **Text Muted** | `--color-text-muted` | `#71717A` | 4.6:1 | Placeholder input & teks item stok habis. |
| **Success** | `--color-success-fg` / `bg` | `#15803D` / `#DCFCE7` | 5.1:1 | Sinyal **Lancar**, status `synced`, kembalian valid, kas cocok. |
| **Warning** | `--color-warning-fg` / `bg` | `#92400E` / `#FEF3C7` | 6.8:1 | Badge **"Segera Goreng! (≤3)"**, sinyal **Lambat**, antrean `pending`. |
| **Danger** | `--color-danger-fg` / `bg` | `#991B1B` / `#FEE2E2` | 7.3:1 | Sinyal **Putus**, **HABIS (`0`)**, **VOID**, selisih kas minus, *Incognito alert*. |
| **Info** | `--color-info-fg` / `bg` | `#1E40AF` / `#DBEAFE` | 7.9:1 | Metode **Transfer/QRIS**, info *carry-over* saus cup 25ml, printer BLE aktif. |

### 2.2 Typography Tokens
- **Font Utama:** `Plus Jakarta Sans` (fallback `Inter`, `system-ui`, `sans-serif`).
- **Font Struk & Kode:** `JetBrains Mono` (fallback `ui-monospace`, `monospace`) untuk pratinjau struk 58mm, kode transaksi (`BFC-YYYYMMDD-XXXX`), dan nomor rekening.
- **Aturan Wajib Angka:** Seluruh nominal Rupiah, stok, counter keranjang, kembalian, dan KPI wajib memakai `font-variant-numeric: tabular-nums` (`tabular-nums`).

| Token | Ukuran | Weight | Line-Height | Letter-Spacing | Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--text-kpi` | `28px` | `800` | `1.15` | `-0.02em` | Nominal kembalian di struk, Total Bayar modal, Hero KPI *Kas Bersih*. |
| `--text-h1` | `20px` | `700` | `1.25` | `-0.015em` | Judul halaman utama. |
| `--text-h2` | `16px` | `700` | `1.3` | `-0.01em` | Judul Bottom Sheet, nama seksi rekap, total di Sticky Cart Bar. |
| `--text-price` | `15px` | `700` | `1.2` | `0em` | Harga kartu produk (`Rp 18.000`). |
| `--text-body` | `14px` | `500` | `1.45` | `0em` | Nama produk di kartu/keranjang, teks form, daftar transaksi. |
| `--text-label` | `13px` | `600` | `1.3` | `0em` | Tab kategori, tombol sekunder, chip catatan pedas. |
| `--text-caption` | `12px` | `600` | `1.3` | `+0.01em` | Badge stok, status sinyal, jam nota, label navigasi bawah. |
| `--text-receipt` | `12px` | `500` | `1.4` | `0em` | Teks monospace khusus pratinjau struk 58mm (32 karakter/baris). |

### 2.3 Spacing, Grid, Radius & Elevation
- **Grid Mobile (`360px – 430px`):** Margin sisi `12px`, *gutter* katalog 2 kolom `8px`.
- **Skala Spacing (4px base):** `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`.
- **Dimensi Ergonomis:**
  - Minimum touch target: **`48×48 px`** (stepper `+`/`-` minimal `44×44 px`).
  - Top Bar: `52px` (*sticky*).
  - Sticky Cart Bar: `56px` (melayang `8px` di atas Bottom Nav).
  - Bottom Navigation Bar: `60px` + `env(safe-area-inset-bottom)`.
- **Radius:** `4px` (badge), `8px` (kartu menu, input), `12px` (kartu KPI, dialog, cart bar), `16px 16px 0 0` (Bottom Sheet), `9999px` (pil/chip), `0px` (struk 58mm).

### 2.4 Konfigurasi Siap Pakai — Tailwind CSS v4 (`src/index.css`)
```css
@import "tailwindcss";

@theme {
  /* Typography */
  --font-sans: "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;

  /* Brand Colors */
  --color-bfc-red: #C62026;
  --color-bfc-red-dark: #9E161B;
  --color-bfc-red-soft: #FDECEC;
  --color-bfc-navy: #1B2B4B;
  --color-bfc-gold: #EAB308;

  /* Surfaces & Borders */
  --color-bg-canvas: #F7F5F0;
  --color-bg-surface: #FFFFFF;
  --color-bg-subtle: #EFECE6;
  --color-border-base: #DDD7CC;
  --color-border-strong: #B8AFA0;

  /* Text */
  --color-text-primary: #18181B;
  --color-text-secondary: #52525B;
  --color-text-muted: #71717A;

  /* Semantic */
  --color-success-fg: #15803D;
  --color-success-bg: #DCFCE7;
  --color-warning-fg: #92400E;
  --color-warning-bg: #FEF3C7;
  --color-danger-fg: #991B1B;
  --color-danger-bg: #FEE2E2;
  --color-info-fg: #1E40AF;
  --color-info-bg: #DBEAFE;

  /* Shadows (Hanya untuk floating layer) */
  --shadow-float: 0 8px 20px -4px rgba(27, 43, 75, 0.18);
  --shadow-sheet: 0 -6px 24px rgba(24, 24, 27, 0.16);
}

@layer base {
  body {
    background-color: var(--color-bg-canvas);
    color: var(--color-text-primary);
    font-family: var(--font-sans);
    -webkit-tap-highlight-color: transparent;
  }
}
```

---

## 3. User Flow

### 3.1 Alur A: Autentikasi Hybrid, Proteksi Storage, & Buka Kasir Pagi
1. **Buka PWA → Cek Storage:** Deteksi *Incognito/Private Mode* (blokir transaksi dengan banner merah jika terdeteksi) dan cek kuota penyimpanan (`> 80%` tampilkan peringatan kuning).
2. **Cek Sesi Perangkat:**
   - *Perangkat Baru:* Login online Supabase Auth → wajib buat **PIN 6-Digit Lokal** (hash PBKDF2).
   - *Perangkat Terdaftar:* Langsung tampil **Layar PIN 6-Digit** (100% *offline*).
   - *Edge Case:* 5x salah PIN berturut-turut → sesi lokal terkunci, wajib login ulang online.
3. **Routing Role & Guard Sesi:**
   - **Owner:** Masuk ke **Dashboard Penjualan Owner**.
   - **Kasir:** Cek `cash_sessions` lokal:
     - Sesi kemarin masih `open` → blokir POS, arahkan paksa ke **Tutup Hari Kemarin**.
     - Belum ada sesi hari ini → tampil **Buka Kasir Pagi** (Modal Kembalian + Stok Awal 9 item matang; 3 saus cup 25ml tampil otomatis sebagai *carry-over*).
     - Sesi hari ini sudah `open` → langsung masuk ke **Layar POS**.

### 3.2 Alur B: Transaksi POS, Reservasi Stok Paket, Pembayaran, & Struk 58mm
1. **Pilih Menu & Reservasi Komponen Real-Time:** Sisa stok efektif dihitung `min(stok_komponen) - pemakaian_di_keranjang`. Jika sisa `Dada = 1` dan sudah ada `1x Dada` di keranjang, maka kartu `Dada`, `Dada Original + Nasi`, dan `Dada Geprek + Nasi` otomatis terkunci (`Stok di Keranjang`).
2. **Keranjang & Catatan Pedas:** Ketuk *Sticky Cart Bar* → atur qty atau pilih *Quick Chips* (`Level 1`–`5`, `Tidak Pedas`, `Sambal Pisah`) dan/atau catatan bebas.
3. **Pembayaran (3 Metode):**
   - **Cash:** Tombol pecahan cepat (`Uang Pas`, `Rp 10.000`, `Rp 20.000`, `Rp 50.000`, `Rp 100.000`) + kalkulasi kembalian otomatis. Uang kurang menonaktifkan CTA.
   - **QRIS:** Tampil plakat QRIS statis penuh dari cache Blob lokal → konfirmasi lunas manual.
   - **Transfer:** Tampil Nama Bank, Nomor Rekening + tombol *Salin*, dan Atas Nama → konfirmasi lunas manual.
4. **Simpan Lokal Instan (`< 100 ms`):** Buat UUID, potong stok via ledger `stock_movements`, simpan ke IndexedDB (`pending`), picu sync latar belakang non-blokir, lalu tampilkan **Struk Digital + Kembalian Besar**.
5. **Cetak Opsional:** Tombol **Print Nota** kirim ESC/POS via Web Bluetooth 58mm; jika gagal/putus, tampilkan opsi cepat **Hubungkan Ulang BLE** atau **Cetak via Sistem / RawBT**.

### 3.3 Alur C: Operasional Tengah Hari & Tutup Hari (`21.00 WIB`)
1. **Tambah Stok Gorengan Baru:** Tab *Stok & Kas* → sub-tab *Tambah Stok* → tambah qty (`+5`, `+10`) → stok etalase & paket langsung terbuka.
2. **Pengeluaran Tunai Laci:** Tab *Stok & Kas* → sub-tab *Pengeluaran Laci* → catat pengeluaran (*Gas LPG, Es Batu, Minyak, Plastik, Teh*) → langsung memotong estimasi uang di laci.
3. **Tutup Hari (`21.00 WIB` — Wizard 2 Langkah):**
   - *Langkah 1 (Sisa Stok):* Input fisik per status (**Sisa Matang**, **Dibuang**, **Dibawa Pulang**, **Rusak**) untuk item bersisa `> 0`; selisih dicatat otomatis; 3 saus cup 25ml tampil sebagai **Lanjut ke Besok**.
   - *Langkah 2 (Kas Laci):* Tampilkan rumus `Modal Pagi + Penjualan Cash - Pengeluaran = Seharusnya di Laci` → input uang aktual → hitung selisih → konfirmasi 2 langkah → reset ayam & nasi ke `0` + bersihkan data lokal `synced > 14 hari`.

### 3.4 Alur D: Manajemen Owner & Failover
- **Void Transaksi:** Khusus Owner di detail riwayat; wajib isi alasan + pilih *Kembalikan stok etalase* atau *Jangan kembalikan stok*.
- **CRUD Produk/Paket:** Kompresi gambar client-side ke **WebP (`≤ 100 KB`, maks `512×512 px`)**, mendukung antrean *offline*.
- **Laporan & Backup:** Unduh Excel (`.xlsx`) & PDF (`.pdf`) (*Rekap Harian, Bulanan, Rincian Item*) serta **Backup ke Google Drive** via *Web Share API*.

---

## 4. Layout per Screen (10 Layar Utama)

| No | Layar | Hierarki & Komponen Kunci | Primary CTA | Empty / Loading / Error State |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Login & PIN 6-Digit** | Logo BFC + nama user/role → 6 titik PIN → keypad numerik `3×4` besar di 55% bawah layar. | Input digit ke-6 otomatis verifikasi (Login awal: **Masuk ke POS BFC**). | Salah PIN → *shake* + sisa percobaan (`x/5`). 5x gagal → blokir lokal, wajib login online. Incognito → blokir penuh. |
| **2** | **Buka Kasir Pagi** | Header tanggal WIB → Input Modal Pagi + chip (`100k/200k/300k`) → Daftar 9 item matang (`+5/+10`) → Kartu biru *carry-over* saus cup. | **Buka Kasir & Mulai Jualan** (`#1B2B4B`, sticky bottom). | Jika sesi kemarin `open` → ganti form dengan *blocking card* **Selesaikan Tutup Hari Kemarin**. |
| **3** | **Kasir POS Utama** | Sticky Top Bar (Logo, Status Sinyal + badge `pending`, Ikon Printer BLE) → Search + 4 Tab Kategori → Grid 2 kolom kartu produk (foto 4:3, badge stok/goreng, harga, mini stepper) → Sticky Cart Bar → Bottom Nav 4 tab. | **Sticky Cart Bar (`#C62026`)**: *"X Item • Rp XX.XXX →"*. | Stok `0` / terkunci keranjang → kartu didesaturasi & *disabled*. Pencarian kosong → tombol *Reset Pencarian*. |
| **4** | **Sheet Keranjang & Pembayaran** | Bottom Sheet 2 tahap. Tahap 1: daftar item + stepper + *Quick Chips* pedas inline. Tahap 2: Total besar (`28px`) + 3 tab (**Cash** / **QRIS** / **Transfer**). | Tahap 1: **Pilih Pembayaran**. Tahap 2: **Selesaikan Transaksi** (`#C62026`). | Cash `< total` → CTA nonaktif + kotak merah *"Uang Kurang"*. QRIS belum diunggah → peringatan hubungi Owner. |
| **5** | **Struk Digital 58mm** | Banner sukses hijau + **Angka Kembalian Raksasa** → Pratinjau struk monospace 58mm (Logo, alamat, WA `0851-7851-8256`, item+catatan, footer) → Status sync mini. | Dual CTA: **Print Nota** (secondary `#1B2B4B`) & **Transaksi Baru** (primary `#C62026`). | Printer BLE putus → banner error inline dengan tombol **Hubungkan BLE** & **Cetak Sistem / RawBT**. |
| **6** | **Stok & Kas Harian** | Segmented tab: **Tambah Stok** (banner item `≤ 3` + daftar stepper `+5/+10`) vs **Pengeluaran Laci** (kartu estimasi uang laci + riwayat + sheet tambah dengan chip keperluan). | **Simpan Penambahan Stok** (`#1B2B4B`) / **+ Catat Pengeluaran Laci** (`#C62026`). | Pengeluaran kosong → info edukatif pemotongan laci. Nominal `≤ 0` → tolak simpan. |
| **7** | **Tutup Hari (21.00)** | Wizard 2 langkah berindikator progres. Step 1: input 4 status fisik per item bersisa + kartu biru saus cup *carry-over*. Step 2: rumus kas transparan + input uang aktual + catatan selisih. | Step 1: **Lanjut ke Hitung Kas Laci**. Step 2: **Konfirmasi Tutup Hari** + dialog konfirmasi 2 langkah. | Semua stok `0` → ringkasan hijau habis terjual. Selisih kas ≠ `Rp 0` → catatan wajib diisi. |
| **8** | **Riwayat & Void** | Search kode nota + filter rentang (*Hari Ini, 7 Hari, 14 Hari Lokal, >14 Hari Cloud*) + filter metode → Kartu transaksi + Bottom Sheet detail struk + Modal Void khusus Owner. | **Cetak Ulang Nota** (`#1B2B4B`); Modal Void: **Ya, Void Nota** (`#991B1B`). | Offline pada `>14 Hari Cloud` → empty state informatif dengan tombol kembali ke *14 Hari Lokal*. |
| **9** | **Dashboard Owner** | Filter tanggal + tombol Ekspor → Hero Card `#1B2B4B` (**Kas Bersih**, Omzet Kotor, Pengeluaran) → 3 kolom metode bayar + bar proporsi → 2 kolom transaksi & stok → Ranking Menu Terlaris → Sheet Ekspor Excel/PDF & Backup Drive. | **Unduh Laporan Excel / PDF & Backup Drive**. | Tanggal kosong → semua metrik `Rp 0` rapi. Offline pada *Bulan Ini* → banner kuning info data lokal 14 hari. |
| **10** | **Kelola (Owner)** | Menu hub 4 entri: **Katalog Produk & Paket** (kompresi WebP + resep bundle), **QRIS & Rekening**, **Info Warung & Struk 58mm** (live preview), **Kelola Akun User**, + kartu **Status Penyimpanan Perangkat**. | **Simpan Produk** (`#C62026`) / **Simpan Pengaturan** (`#1B2B4B`). | Format gambar salah → error inline. Kasir akses langsung `/kelola` → redirect ke POS + tolak RLS. |

---

## 5. Panduan Implementasi di Antigravity

Saat menerjemahkan spesifikasi ini dan `docs/pos-bfc-prototype.jsx` ke kode produksi:

1. **Jangan salin `pos-bfc-prototype.jsx` sebagai 1 file:** Pecah komponen ke `src/components/{atoms,molecules,organisms,templates}` dan modul domain ke `src/features/{auth,products,inventory,cash-session,pos,transactions,dashboard,reports,settings}` sesuai `1-prd.md`.
2. **Hapus Prototype Inspector:** Bar simulasi di bagian atas prototipe (`Ganti Role`, `Simulasi Sinyal`, `Pintasan Layar`) **tidak boleh ada** di kode produksi; ganti dengan autentikasi Supabase/PIN dan `NetworkHealthMonitor` nyata.
3. **Hubungkan ke State & Database Nyata:** Ganti seluruh `useState` lokal di prototipe dengan **Zustand v5** (keranjang, jaringan, sesi aktif, printer), **Dexie.js** (IndexedDB lokal 14 hari + `sync_queue`), dan **Supabase** (PostgreSQL + RLS + RPC atomik + Storage).
4. **Pertahankan Ketat:** Seluruh warna token `@theme`, tipografi `Plus Jakarta Sans` + `JetBrains Mono` + `tabular-nums`, logika reservasi stok komponen paket (`getProductStockInfo`), dan ergonomi zona jempol.