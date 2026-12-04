# Walkthrough — Phase 1 s/d Phase 4: POS Ayam Goreng BFC

---

## Ringkasan Phase 4: Master Katalog Produk, Komponen Paket, & Pengaturan Nota/QRIS

Seluruh modul administrasi toko khusus **Owner** telah selesai diimplementasikan secara **Offline-First** sesuai [1-prd.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/1-prd.md) Bab 2.1 (FR-02, FR-09), Bab 3.2, Bab 10.4, & [2-ui-ux-spec.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/2-ui-ux-spec.md) Screen 10.

### 1. File yang Ditambahkan & Diperbarui di Phase 4
- **Kompresi WebP & Manajemen Memori Blob:** [imageCompressor.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/imageCompressor.ts) & [useBlobUrl.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/hooks/useBlobUrl.ts).
- **Supabase Storage & Layanan Offline-First:**
  - [storage.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/services/supabase/storage.ts)
  - [catalogService.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/products/catalogService.ts)
  - [settingsService.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/settingsService.ts)
- **Organism Struk 58mm & Layar Owner:**
  - [ReceiptPreview.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/organisms/ReceiptPreview.tsx)
  - [ProductCatalogPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/products/ProductCatalogPage.tsx) & [ProductFormSheet.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/products/ProductFormSheet.tsx)
  - [PaymentSettingsPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/PaymentSettingsPage.tsx)
  - [StoreReceiptSettingsPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/StoreReceiptSettingsPage.tsx)
  - [ManageHubPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/ManageHubPage.tsx) & [router.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/router.tsx).

### 2. Alasan Teknis ("Kenapa Kode Ditulis Seperti Itu?")
1. **Kompresi WebP iteratif di sisi client (`<= 100 KB`, maks `512×512 px`):** Foto HP mentah 3–8 MB langsung dikompres via `<canvas>` sebelum disimpan ke IndexedDB / diunggah ke Storage, menghemat paket data warung dan menjaga ukuran total 30 foto tetap `< 3 MB`.
2. **Simpan `Blob` lokal dulu, lalu sinkron ke Storage & PostgreSQL:** Owner tetap bisa mengubah harga, resep paket, atau foto QRIS meski sinyal warung sedang putus (`sync_status: 'pending'`), dan kasir tetap bisa menampilkan gambar tersebut dari cache `Blob` lokal.
3. **`useBlobUrl` dengan `URL.revokeObjectURL` cleanup:** Mencegah kebocoran memori RAM ketika preview gambar dari IndexedDB dirender berulang kali.
4. **Soft-Disable (`is_active = false`), bukan HARD DELETE:** Menjaga integritas histori nota & laporan penjualan lama di `transaction_items`.
5. **Validasi Resep Bundle Anti-Circular:** Produk bertipe `bundle` hanya boleh mengikat komponen bertipe `single`, agar kalkulasi stok etalase selalu pasti dan tidak melingkar.

---

## Hasil Verifikasi Otomatis (Phase 1 s/d Phase 4)

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Type Check TypeScript | `npm run typecheck` | **PASS** (0 error) |
| Unit, Integration, & Component Tests | `npm run test` | **PASS** — **13 file test, 39 test kasus lulus seluruhnya** (termasuk `imageCompressor.test.ts`, `catalogService.test.ts`, `settingsService.test.tsx`) |
| Production & PWA Build | `npm run build` | **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, 57 aset precache `1328.67 KiB`) |

---

## Tes Manual yang Perlu Anda Lakukan Setelah Phase 4

1. **Uji CRUD Produk & Kompresi Foto WebP (Online):**
   - Login sebagai **Owner** → buka **Kelola → Katalog Produk & Paket** (`/kelola/products`).
   - Klik **+ Produk**, unggah foto JPG/PNG dari perangkat, pastikan muncul indikator ukuran hasil kompresi `WebP • XX KB (<= 100 KB)`, isi nama/harga, lalu simpan.
   - Uji juga membuat produk bertipe **Paket / Bundle** (misal 2 komponen), lalu cek apakah file WebP terunggah di bucket **Storage → `product-images`** dan baris muncul di **Table Editor → `products` & `product_bundle_items`**.
2. **Uji Pengaturan QRIS, Rekening, & Live Preview Struk 58mm:**
   - Buka **Kelola → Pengaturan QRIS & Rekening** (`/kelola/payment`), unggah gambar QRIS & isi rekening bank, lalu simpan.
   - Buka **Kelola → Info Warung & Struk 58mm** (`/kelola/store`), ubah alamat warung/footer nota dan amati **Live Preview Struk Thermal 58mm** berubah real-time sebelum disimpan.
3. **Uji Offline-First & Sinkronisasi Antrean Master:**
   - Aktifkan **DevTools → Network → Offline** → ubah harga 1 produk atau tambah kategori baru → pastikan berhasil tersimpan dengan badge kuning **Pending** di kartu dan counter di *TopBar* bertambah.
   - Matikan mode Offline → buka **Kelola** → tekan **Sinkronkan Data Master Sekarang** → pastikan antrean berubah menjadi `0 pending` dan perubahan masuk ke Supabase.
4. **Uji RBAC Kasir:** Login sebagai **Kasir** dan coba buka `/kelola/products` atau `/kelola/payment` → pastikan sistem menolak dan mengembalikan ke `/pos`.
