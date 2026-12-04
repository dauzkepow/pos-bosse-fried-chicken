# Walkthrough — Phase 1 s/d Phase 5: POS Ayam Goreng BFC

---

## Ringkasan Phase 5: Siklus Operasional Harian (06.00 – 21.00 WIB)

Seluruh alur operasional harian kasir warung telah selesai dibangun secara **Offline-First** sesuai [1-prd.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/1-prd.md) Bab 2.1 (FR-04), Bab 3.4, Bab 4.1, Bab 6.2, dan [2-ui-ux-spec.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/2-ui-ux-spec.md) Screen 2, 6, & 7.

### 1. File yang Ditambahkan & Diperbarui di Phase 5
- **Layanan & Store:**
  - [cashSessionService.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/cash-session/cashSessionService.ts)
  - [inventoryService.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/inventory/inventoryService.ts)
  - [useCashSessionStore.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/stores/useCashSessionStore.ts)
- **3 Layar Utama:**
  - [OpenCashierPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/cash-session/OpenCashierPage.tsx) (Buka Kasir Pagi + blocking card sesi kemarin)
  - [InventoryPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/inventory/InventoryPage.tsx) (Tambah Stok Gorengan + Pengeluaran Laci + Bottom Sheet)
  - [CloseDayPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/cash-session/CloseDayPage.tsx) (Wizard 2 Langkah Tutup Hari 21.00 WIB + Dialog Konfirmasi)
- **Guard & Integrasi:** [RouteGuards.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/RouteGuards.tsx) (`RequireCashSession`), [router.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/router.tsx), [providers.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/providers.tsx), & [ManageHubPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/ManageHubPage.tsx).

### 2. Ringkasan Code Review Phase 5
- **Temuan & Perbaikan selama Review:**
  1. Menghapus import `Plus` yang tidak terpakai pada `OpenCashierPage.tsx` (ditemukan oleh `tsc -b`).
  2. Memperjelas label selisih fisik pada Step 1 `CloseDayPage.tsx` (`Kurang X (tercatat selisih)` vs `Lebih +X dari sistem`) ketika total hitung fisik melebihi stok sistem.
- **Audit Aturan Bisnis & Keamanan:**
  - Urutan `sync_queue` menjamin `cash_session` memiliki `seq` lebih kecil dari `stock_movement_batch` sehingga tidak melanggar *foreign key* PostgreSQL saat sinkronisasi.
  - Rumus `expectedDrawerCash` hanya menghitung transaksi `status === 'completed'` & `payment_method === 'cash'` (mengabaikan QRIS, Transfer, & transaksi `voided`).
  - Item saus cup 25ml (`reset_stock_on_close === false`) tidak pernah tersentuh reset ke `0`.
  - Seluruh tombol stepper dan form mematuhi target sentuh minimal `44×44 px` / `48×48 px` serta guard `submitting` anti *double-tap*.

---

## Hasil Verifikasi Otomatis (Phase 1 s/d Phase 5)

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Type Check TypeScript | `npm run typecheck` | **PASS** (0 error) |
| Unit, Integration, & Component Tests | `npm run test` | **PASS** — **15 file test, 42 test kasus lulus seluruhnya** (termasuk `cashSessionLifecycle.test.ts` & `cashSessionUi.test.tsx`) |
| Production & PWA Build | `npm run build` | **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, 57 aset precache `1370.01 KiB`) |

---

## Tes Manual yang Perlu Anda Lakukan Setelah Phase 5

1. **Uji Guard & Buka Kasir Pagi:** Login sebagai **Kasir** → pastikan otomatis diarahkan ke `/buka-kasir` → isi modal `Rp 200.000` dan stok awal (isi salah satu potongan ayam `<= 3`, misal `Dada = 2`) → klik **Buka Kasir & Mulai Jualan** → pastikan masuk ke `/pos` dan badge kuning angka `1` muncul pada tab **Stok & Kas**.
2. **Uji Tambah Stok & Pengeluaran Laci:** Buka tab **Stok & Kas** → lihat banner kuning *"1 Menu Segera Goreng (Stok ≤ 3)"* → tambahkan `+5` pada `Dada` dan simpan → pindah ke sub-tab **Pengeluaran Laci** → catat `Gas LPG 3kg` sebesar `Rp 22.000` → pastikan estimasi uang laci langsung turun menjadi `Rp 178.000`.
3. **Uji Wizard Tutup Hari 21.00 WIB:** Buka tab **Tutup Hari** → pada Langkah 1, cek item bersisa & kartu biru *Carry-Over Cup 25ml* → lanjut ke Langkah 2 → coba ketik uang aktual `175000` tanpa catatan (pastikan tombol konfirmasi nonaktif), lalu isi catatan → konfirmasi 2 langkah.
4. **Cek IndexedDB (`bfc_pos_db`) di DevTools:** Pastikan seluruh item ayam/nasi kembali `0`, saus cup 25ml tetap utuh, dan `cash_sessions` berubah menjadi `closed`.
