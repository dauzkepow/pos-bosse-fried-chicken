# Walkthrough — Phase 1: Inisialisasi Proyek, PWA App Shell, & Atomic UI Foundation

Fondasi **Phase 1** untuk aplikasi kasir **POS Ayam Goreng BFC (Bosse Fried Chicken)** telah selesai dibangun sesuai [1-prd.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/1-prd.md) dan [2-ui-ux-spec.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/2-ui-ux-spec.md), tanpa menyalin prototipe sebagai 1 file dan tanpa bar *Prototype Inspector*.

Setiap file kode telah dilengkapi **komentar edukatif berbahasa Indonesia** yang menjelaskan fungsi kode, alasan desain, dan perannya dalam arsitektur *Offline-First*.

---

## Ringkasan File yang Dibuat (Peta Belajar)

### 1. Konfigurasi Proyek, PWA, & Deployment
- [package.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/package.json) — Stack React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router v7, Zustand v5, Sonner, Lucide React, font lokal `@fontsource`, serta `vite-plugin-pwa` dan Vitest.
- [vite.config.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/vite.config.ts) — Konfigurasi plugin React, Tailwind v4, path alias `@/*`, dan `VitePWA` (`registerType: 'prompt'`, manifest `standalone` potret, serta precaching aset + font `.woff2`).
- [vitest.config.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/vitest.config.ts) — Konfigurasi unit & component testing dengan `jsdom`.
- [tsconfig.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/tsconfig.json), [tsconfig.app.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/tsconfig.app.json), [tsconfig.node.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/tsconfig.node.json) — Konfigurasi TypeScript ketat (`strict: true`).
- [components.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/components.json) — Konfigurasi Shadcn UI untuk Tailwind v4.
- [vercel.json](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/vercel.json) — SPA rewrite ke `/index.html` dan header `Cache-Control` untuk `sw.js` & `manifest.webmanifest`.
- [.gitignore](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/.gitignore) & [.env.example](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/.env.example).

### 2. Aset PWA & Design System
- [index.html](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/index.html) — Viewport mobile-first (`viewport-fit=cover`) dan meta tag PWA.
- [public/favicon.svg](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/public/favicon.svg) & `public/icons/` (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon-180x180.png`).
- [src/index.css](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/index.css) — Token `@theme` Tailwind v4 (`#C62026`, `#1B2B4B`, `#EAB308`, `#F7F5F0`, warna semantik, `--shadow-float`), `.bfc-shake`, dan `@media print` 58mm.

### 3. Utilitas Inti (`src/lib/`) & Store Zustand v5 (`src/stores/`)
- [cn.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/cn.ts), [currency.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/currency.ts), [date.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/date.ts), [uuid.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/uuid.ts).
- [useNetworkStore.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/stores/useNetworkStore.ts), [usePrinterStore.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/stores/usePrinterStore.ts), [useUiStore.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/stores/useUiStore.ts).

### 4. Komponen Atomic Design (`src/components/`)
- **Atoms:** [BfcLogoMark.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/BfcLogoMark.tsx), [Button.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/Button.tsx), [Badge.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/Badge.tsx), [CurrencyText.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/CurrencyText.tsx), [ConnectionDot.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/ConnectionDot.tsx), [PinInput.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/PinInput.tsx), [Input.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/Input.tsx), [Card.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/atoms/Card.tsx).
- **Molecules:** [StockBadge.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/molecules/StockBadge.tsx), [QuickNoteChips.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/molecules/QuickNoteChips.tsx), [SearchBar.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/molecules/SearchBar.tsx), [PwaUpdatePrompt.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/molecules/PwaUpdatePrompt.tsx).
- **Organisms:** [TopBar.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/organisms/TopBar.tsx) (`52px`), [BottomNav.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/organisms/BottomNav.tsx) (`60px` zona jempol).
- **Templates:** [MobilePosLayout.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/templates/MobilePosLayout.tsx), [OwnerDashboardLayout.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/templates/OwnerDashboardLayout.tsx), [AuthLayout.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/templates/AuthLayout.tsx).

### 5. App Shell, Routing SPA, & Kerangka Feature-Based
- [src/main.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/main.tsx), [src/app/providers.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/providers.tsx), [src/app/router.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/router.tsx), [src/app/App.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/App.tsx).
- Halaman aktif awal & placeholder terstruktur: [PosPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/pos/PosPage.tsx), [InventoryPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/inventory/InventoryPage.tsx), [TransactionsPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/transactions/TransactionsPage.tsx), [CloseDayPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/cash-session/CloseDayPage.tsx), [OpenCashierPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/cash-session/OpenCashierPage.tsx), [DashboardPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/dashboard/DashboardPage.tsx), [ManageHubPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/ManageHubPage.tsx), [LoginPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/LoginPage.tsx), [PinLockPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/PinLockPage.tsx).
- Kerangka folder fase lanjutan: `src/db/`, `src/services/{dataAdapter,supabase,sync,bluetoothPrinter}/`, `src/features/{products,reports}/`.

---

## Hasil Verifikasi Otomatis

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Type Check TypeScript | `npm run typecheck` | **PASS** (0 error) |
| Unit & Component Tests | `npm run test` | **PASS** (4 file test, 15 test kasus lulus seluruhnya: `currency.test.ts`, `date.test.ts`, `uuid.test.ts`, `atomic-ui.test.tsx`) |
| Production & PWA Build | `npm run build` | **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, `dist/workbox-2fbc6a65.js`, 57 aset precache = `896.74 KiB` termasuk font `.woff2` dan ikon PWA) |

---

## Tes Manual yang Perlu Anda Lakukan Sekarang

Jalankan server pratinjau produksi dengan:
```powershell
npm run preview
```
Lalu lakukan 5 pemeriksaan berikut di Google Chrome:
1. **Ergonomi Mobile-First (`390×844` / `360×800`):** Buka `http://localhost:4173`, tekan `F12` → `Ctrl+Shift+M`. Uji pindah seluruh 4 tab bawah (*Kasir, Stok & Kas, Riwayat, Tutup Hari*), coba *SearchBar*, *QuickNoteChips*, dan tombol toast di halaman `/pos`, serta pastikan tidak ada bar *Prototype Inspector*.
2. **Manifest & Service Worker:** Di DevTools → tab **Application** → **Manifest** (pastikan nama & ikon valid) dan **Service Workers** (pastikan `sw.js` berstatus *activated and is running*).
3. **Uji Offline / Airplane Mode:** Di DevTools → tab **Network**, aktifkan **Offline** → tekan **Refresh (`F5`)**. Pastikan halaman tetap termuat penuh, font `Plus Jakarta Sans` tetap aktif, dan indikator sinyal di *TopBar* otomatis berubah menjadi merah **Putus**.
4. **Instalasi PWA:** Klik ikon **Install POS BFC** di bilah alamat Chrome dan buka sebagai jendela aplikasi *standalone*.
5. **Review Komentar Kode:** Periksa gaya komentar di beberapa file (`vite.config.ts`, `src/index.css`, `src/lib/currency.ts`, `src/components/molecules/StockBadge.tsx`) sebelum kita lanjut ke **Phase 2**.
