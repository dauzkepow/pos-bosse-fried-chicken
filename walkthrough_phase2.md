# Walkthrough — Phase 1 & Phase 2: POS Ayam Goreng BFC

---

## Ringkasan Phase 2: Skema Database Supabase, RLS, RPC, & Local DB Dexie.js

Lapisan penyimpanan **Offline-First (IndexedDB Dexie.js)** dan **Cloud Backend (Supabase PostgreSQL + RLS + Atomic RPC + Storage)** telah selesai dibangun sesuai [1-prd.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/1-prd.md) Bab 2.2, 6, 7, dan 10, dengan **komentar edukatif berbahasa Indonesia** di setiap file SQL maupun TypeScript.

### 1. Migrasi SQL Supabase (`supabase/`)
- [0001_initial_schema.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0001_initial_schema.sql) — 10 tabel utama (`users_profile`, `store_settings`, `categories`, `products`, `product_bundle_items`, `cash_sessions`, `cash_expenses`, `transactions`, `transaction_items`, `stock_movements`), constraint `CHECK (current_stock >= 0)`, indeks query, dan trigger `updated_at`.
- [0002_rls_and_storage.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0002_rls_and_storage.sql) — Helper `get_my_role()`, `is_active_staff()`, `is_owner()` (`SECURITY DEFINER`), RLS ketat di seluruh 10 tabel (`kasir` ditolak ubah produk/kategori/harga/settings maupun Void), serta 2 bucket Storage (`product-images`, `store-assets`).
- [0003_rpc_functions.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0003_rpc_functions.sql) — 3 fungsi RPC PostgreSQL atomik & idempoten berbasis UUID (`upsert_transaction_with_stock`, `apply_stock_movement_batch`, `void_transaction_with_stock` khusus Owner).
- [0004_seed_bfc_catalog.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0004_seed_bfc_catalog.sql) — Seed awal **4 Kategori, 27 Produk, 22 Resep Paket (`product_bundle_items`), & `store_settings` default** dengan UUID deterministik identik dengan lokal.
- [verify_rls_and_rpc.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/tests/verify_rls_and_rpc.sql) — Skrip uji SQL (aman dalam `BEGIN ... ROLLBACK`) untuk menguji langsung penolakan RLS Kasir dan idempotensi RPC di Supabase SQL Editor.

### 2. Local DB IndexedDB via Dexie.js (`src/db/`)
- [types.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/db/types.ts) — Tipe TypeScript lengkap untuk 11 tabel lokal termasuk `sync_status` dan cache `Blob` lokal.
- [database.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/db/database.ts) — Kelas `BfcLocalDatabase` (`bfc_pos_db`) beserta 11 tabel & indeks sesuai PRD Bab 7.2.
- [seed.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/db/seed.ts) — Konstanta `SEED_IDS` & `seedLocalDatabaseIfEmpty()` idempoten.
- [index.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/db/index.ts) — Barrel export DB lokal.

### 3. Klien Supabase & Abstraksi Data Adapter (`src/services/`)
- [client.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/services/supabase/client.ts) & [rpc.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/services/supabase/rpc.ts) — Klien Supabase singleton yang aman saat mode offline/belum ada `.env.local` + wrapper RPC type-safe.
- [types.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/services/dataAdapter/types.ts) & [localDexieAdapter.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/services/dataAdapter/localDexieAdapter.ts) — Implementasi transaksi atomik lokal, penguraian stok komponen paket (`bundle`) otomatis, aturan Anti-Minus (`>= 0`), idempotensi UUID, dan pencatatan ke `sync_queue`.
- [providers.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/providers.tsx) — Memanggil `posDataAdapter.initializeCatalog()` dan memuat `pendingSyncCount` saat aplikasi dibuka.

---

## Hasil Verifikasi Otomatis (Phase 1 + Phase 2)

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Type Check TypeScript | `npm run typecheck` | **PASS** (0 error) |
| Unit & Integration Tests | `npm run test` | **PASS** — **7 file test, 24 test kasus lulus seluruhnya**: `currency.test.ts` (5), `date.test.ts` (3), `uuid.test.ts` (1), `atomic-ui.test.tsx` (6), `database-seed.test.ts` (3), `localDexieAdapter.test.ts` (2), `migrations-check.test.ts` (4) |
| Production & PWA Build | `npm run build` | **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, 57 aset precache `1011.22 KiB`) |

---

## Tes Manual yang Perlu Anda Lakukan Setelah Phase 2

1. **Verifikasi IndexedDB Otomatis di Browser:**
   - Jalankan `npm run preview`, buka `http://localhost:4173` di Chrome → tekan `F12` → tab **Application** → **IndexedDB** → `bfc_pos_db`.
   - Pastikan terbentuk 11 store, `categories` = **4**, `products` = **27**, `product_bundle_items` = **22**, dan `store_settings` = **1** (`0851-7851-8256`). Refresh dalam mode Offline dan pastikan data tetap utuh tanpa duplikasi.
2. **Verifikasi SQL Migrasi, RLS, & RPC di Supabase (jika project Supabase sudah siap):**
   - Jalankan berurutan di Supabase SQL Editor: `0001_initial_schema.sql` → `0002_rls_and_storage.sql` → `0003_rpc_functions.sql` → `0004_seed_bfc_catalog.sql`.
   - Cek **Table Editor** (10 tabel + 4 kategori + 27 produk) dan **Storage** (`product-images`, `store-assets`).
   - Jalankan [verify_rls_and_rpc.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/tests/verify_rls_and_rpc.sql) di SQL Editor dan pastikan muncul notice: `SELURUH TEST RLS & IDEMPOTENSI RPC BFC LULUS!`.

---

## Arsip Ringkas Phase 1
- Fondasi proyek React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + PWA App Shell (`vite-plugin-pwa`, Workbox precache + font lokal `@fontsource`), utilitas inti (`IDR`, `WIB`, `UUID`), global store Zustand v5, dan komponen Atomic Design (`Atoms`, `Molecules`, `Organisms`, `Templates`) tanpa *Prototype Inspector*.
