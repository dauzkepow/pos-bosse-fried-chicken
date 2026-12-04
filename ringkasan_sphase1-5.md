# Ringkasan Handoff Proyek — POS Ayam Goreng BFC (Phase 1 s/d Phase 5)

**Workspace:** `c:\Users\IP1Teknik\Downloads\boss_fried_chicken`  
**Sumber Kebenaran:**
- Arsitektur & aturan bisnis: `1-prd.md`
- Spesifikasi UI/UX & design tokens: `2-ui-ux-spec.md`
- Referensi visual/interaksi saja (**JANGAN** salin sebagai 1 file & **JANGAN** sertakan bar *Prototype Inspector*): `pos_bfc_bosse_fried_chicken_prototipe_ui_ux.tsx`
- Arsip walkthrough tiap fase: `walkthrough_phase1.md` s/d `walkthrough_phase5.md`

**Stack & Aturan Wajib:**
- React 19 + Vite 6 + TypeScript (`strict`) + Tailwind CSS v4 (`@theme` di `src/index.css`) + React Router v7 + Zustand v5 + Sonner + Lucide React + font lokal `@fontsource` + `vite-plugin-pwa` (Workbox) + Dexie.js (`bfc_pos_db`) + Supabase (PostgreSQL, Auth, Storage, RLS, RPC) + Vitest (`fake-indexeddb` + React Testing Library).
- Arsitektur: **Offline-First Mobile PWA** (`360–430px`, touch target min `44–48px`, `tabular-nums`) + **Atomic Design** + **Feature-Based**.
- Catatan khusus user pada setiap fase:
  1. Berikan komentar edukatif Bahasa Indonesia di setiap file kode.
  2. Jelaskan langkah-langkah / alur workflow yang dilakukan.
  3. Jelaskan alasan teknis kenapa kode ditulis seperti itu.
  4. Jalankan Tes Otomatis dan sertakan panduan Tes Manual.
  5. Lakukan Code Review.

---

## Status Terakhir: Phase 1 s/d Phase 5 SELESAI & LULUS

1. **Phase 1 — PWA App Shell & Atomic UI Foundation:**
   - Setup Vite/Tailwind v4/PWA (`dist/sw.js`, `manifest.webmanifest`, font lokal offline `@fontsource`), `vercel.json`, utilitas inti (`src/lib/`: `cn`, `currency` IDR, `date` WIB `Asia/Jakarta`, `uuid`), store dasar (`useNetworkStore`, `usePrinterStore`, `useUiStore`), serta komponen Atomic (`Atoms`, `Molecules`, `Organisms` `TopBar`/`BottomNav`, `Templates` `MobilePosLayout`/`OwnerDashboardLayout`/`AuthLayout`).
2. **Phase 2 — Supabase Schema, RLS, RPC, & Dexie.js:**
   - Migrasi SQL `0001`–`0004` di `supabase/migrations/` (10 tabel utama, RLS ketat `owner` vs `kasir`, bucket `product-images` & `store-assets`, 3 RPC atomik & idempoten UUID: `upsert_transaction_with_stock`, `apply_stock_movement_batch`, `void_transaction_with_stock`, + seed 4 kategori, 27 produk, 22 resep paket dengan UUID deterministik identik dengan lokal) + `supabase/tests/verify_rls_and_rpc.sql`.
   - Local DB Dexie (`src/db/`: 11 tabel `bfc_pos_db` + `seedLocalDatabaseIfEmpty`), klien/RPC Supabase (`src/services/supabase/`), dan Data Adapter (`src/services/dataAdapter/localDexieAdapter.ts` dengan pemotongan komponen paket otomatis, anti-minus `>= 0`, & `sync_queue`).
3. **Phase 3 — Autentikasi Hybrid & CRUD User Owner:**
   - Migrasi `0005_auth_user_management_rpc.sql` (`set_my_pin_hash`, `bootstrap_first_owner`).
   - Kriptografi PBKDF2 100.000 iterasi + salt acak + *constant-time verify* (`src/lib/crypto.ts`), deteksi Incognito & storage quota (`src/lib/storageHealth.ts`).
   - Alur Login Supabase (`LoginPage`), Setup PIN 6-Digit (`SetupPinPage`), Kunci PIN Offline 3×4 + lock 5× salah (`PinLockPage`), `useAuthStore` (status unlock hanya di RAM), Route Guards (`RequireAuth`, `RequireRole`, `RoleAwareLayout`), & CRUD User Owner (`/kelola/users` via klien sekunder `persistSession: false`).
4. **Phase 4 — Master Katalog Produk, Paket, & Pengaturan Nota/QRIS (Owner):**
   - Kompresi client-side WebP `<= 100 KB` (`src/lib/imageCompressor.ts`), hook `useBlobUrl` (auto `revokeObjectURL`), upload Supabase Storage (`src/services/supabase/storage.ts`), organism reusable `ReceiptPreview` 58mm.
   - Offline-first CRUD Kategori, Produk, & Resep Paket anti-circular (`catalogService.ts`, `/kelola/products`), Pengaturan QRIS & Rekening (`settingsService.ts`, `/kelola/payment`), Info Warung & Live Preview Struk 58mm (`/kelola/store`), & Hub Kelola (`/kelola`).
5. **Phase 5 — Siklus Operasional Harian (06.00 – 21.00 WIB):**
   - `cashSessionService.ts`, `inventoryService.ts`, `useCashSessionStore.ts`, dan guard `RequireCashSession` (wajib tutup sesi kemarin jika masih `open`; wajib buka kasir pagi bagi Kasir).
   - 3 layar produksi: Buka Kasir Pagi (`/buka-kasir`), Stok & Pengeluaran Laci (`/stok` — banner `Segera Goreng <= 3`, stepper `+5/+10`, estimasi kas laci + sheet pengeluaran), & Wizard 2 Langkah Tutup Hari (`/tutup-hari` — 4 status fisik + `selisih` otomatis, reset 9 item matang ke `0`, **3 saus cup 25ml carry-over utuh**, wajib catatan saat selisih kas, & konfirmasi 2 langkah).

---

## Baseline Verifikasi Terakhir (Hijau 100%)
- `npm run typecheck` → **PASS** (0 error)
- `npm run test` → **PASS** (**15 file test, 42 test kasus lulus**)
- `npm run build` → **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, 57 aset precache `1370.01 KiB`)

---

## Target Lanjutan di Session Baru
**Masuk ke Phase 6: Modul Kasir POS, Reservasi Stok Paket Real-Time, & Modal Pembayaran (`Cash / QRIS / Transfer`)**
- Mengganti halaman demo `src/features/pos/PosPage.tsx` menjadi layar Kasir POS produksi: 4 tab kategori + `Semua`, `SearchBar`, grid 2 kolom kartu produk (foto dari `image_blob`/`image_url`, `StockBadge` kuning `Segera Goreng! <= 3`, auto-lock saat stok/komponen `0` atau habis tereservasi keranjang).
- Store keranjang Zustand v5 (`useCartStore`) + mesin **Real-Time Component Stock Reservation** (contoh: sisa `Dada = 1`, masuk `1x Dada` satuan → otomatis mengunci `Dada`, `Dada Original + Nasi`, & `Dada Geprek + Nasi`).
- *Sticky Cart Bar* → *Bottom Sheet* 2 tahap: (1) daftar item + stepper + `QuickNoteChips` pedas & catatan bebas; (2) Modal Pembayaran **Cash** (pecahan cepat + kembalian), **QRIS** (plakat dari `qris_image_blob`), & **Transfer** (info bank + salin rekening) → simpan instan `< 100 ms` via `posDataAdapter.saveTransactionLocal()` → tampilkan Struk Digital (`ReceiptPreview` + kembalian besar).

**Roadmap Tersisa Setelah Phase 6:**
- **Phase 7:** Printer Thermal Bluetooth 58mm (Web Bluetooth BLE ESC/POS + fallback `@media print` / RawBT).
- **Phase 8:** `NetworkHealthMonitor` (HTTP `HEAD` 15 detik), `SyncEngine` (4 pemicu), & `RetentionCleaner` (hapus transaksi `synced` > 14 hari dengan proteksi penuh `pending`).
- **Phase 9:** Riwayat Transaksi (14 hari lokal vs >14 hari cloud), Void khusus Owner, Dashboard Penjualan Owner, Ekspor Excel/PDF, & Backup Google Drive.
- **Phase 10:** Full AI Testing (**TestSprite**) & Go-Live Vercel.
