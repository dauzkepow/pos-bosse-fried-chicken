# Walkthrough — Phase 1 s/d Phase 3: POS Ayam Goreng BFC

---

## Ringkasan Phase 3: Autentikasi Hybrid, PIN Lokal 6-Digit, & CRUD User Owner

Sistem akses **Hybrid Offline-First** dan **Manajemen Akun (RBAC)** telah selesai dibangun sesuai [1-prd.md](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/1-prd.md) Bab 3.1, 6.1, dan 10, lengkap dengan komentar edukatif Bahasa Indonesia di setiap file.

### 1. File yang Ditambahkan & Diperbarui di Phase 3
- **SQL Migration RPC:** [0005_auth_user_management_rpc.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0005_auth_user_management_rpc.sql) — RPC `set_my_pin_hash` & `bootstrap_first_owner`.
- **Kriptografi & Kesehatan Storage:** [crypto.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/crypto.ts) (`PBKDF2` 100.000 iterasi + salt acak + constant-time verify) & [storageHealth.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/lib/storageHealth.ts) (deteksi Incognito, persistent storage, & kuota 80%).
- **Auth Service & Store:** [authService.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/authService.ts) & [useAuthStore.ts](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/stores/useAuthStore.ts).
- **Layar Auth & Manajemen User:**
  - [LoginPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/LoginPage.tsx) (Login online + blokir Incognito)
  - [SetupPinPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/SetupPinPage.tsx) (Buat & konfirmasi PIN 6-digit)
  - [PinLockPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/PinLockPage.tsx) & [PinKeypad.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/PinKeypad.tsx) (Keypad 3×4 + batas 5x salah PIN)
  - [RouteGuards.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/RouteGuards.tsx) (`RequireAuth`, `RequireRole`, `RoleHomeRedirect`, `RoleAwareLayout`)
  - [UserManagementPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/auth/UserManagementPage.tsx) (CRUD Owner/Kasir di `/kelola/users`)
- **Integrasi App Shell:** [ManageHubPage.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/features/settings/ManageHubPage.tsx), [TopBar.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/components/organisms/TopBar.tsx) (tombol kunci layar PIN), [providers.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/providers.tsx), & [router.tsx](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/src/app/router.tsx).

### 2. Alasan Teknis ("Kenapa Kode Ditulis Seperti Itu?")
1. **PIN di-hash PBKDF2 + Random Salt (bukan SHA-256 polos / plaintext):** PIN 6-digit hanya punya 1 juta kombinasi; PBKDF2 100.000 iterasi memperlambat brute-force offline secara drastis, dan perbandingan XOR *constant-time* mencegah *timing attack*.
2. **Status `authenticated` hanya di RAM Zustand (bukan `localStorage`):** Agar setiap aplikasi ditutup/di-refresh/HP di-restart, kasir tetap melewati layar PIN 6-Digit (bisa offline) sebelum masuk ke layar POS.
3. **Klien Auth Sekunder `persistSession: false` saat Owner membuat akun baru:** Memanggil `supabase.auth.signUp()` pada klien utama akan mengganti token login Owner menjadi token user yang baru dibuat. Klien terpisah sementara mencegah sesi Owner terputus.
4. **RPC `set_my_pin_hash` (`SECURITY DEFINER`):** Kasir tidak diberi hak `UPDATE` tabel `users_profile` agar tidak bisa menaikkan rolenya sendiri menjadi `owner`; RPC ini membatasi update hanya ke kolom `pin_hash` milik `auth.uid()` sendiri.
5. **Logout tidak menghapus tabel transaksi/stok:** `clearLocalAuthSession` hanya membersihkan tabel `local_auth` agar antrean `sync_queue` offline tidak hilang.

---

## Hasil Verifikasi Otomatis (Phase 1 + Phase 2 + Phase 3)

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Type Check TypeScript | `npm run typecheck` | **PASS** (0 error) |
| Unit, Integration, & Component Tests | `npm run test` | **PASS** — **10 file test, 31 test kasus lulus seluruhnya** (termasuk `crypto.test.ts`, `auth-flow.test.ts`, `rbac-routes.test.tsx`) |
| Production & PWA Build | `npm run build` | **PASS** (`dist/sw.js`, `dist/manifest.webmanifest`, 57 aset precache `1279.07 KiB`) |

---

## Tes Manual yang Perlu Anda Lakukan Setelah Phase 3

1. **Jalankan Migrasi SQL `0005` di Supabase SQL Editor:** Eksekusi [0005_auth_user_management_rpc.sql](file:///c:/Users/IP1Teknik/Downloads/boss_fried_chicken/supabase/migrations/0005_auth_user_management_rpc.sql).
2. **Buat Akun Owner Pertama:** Buat user di *Supabase Authentication → Users* → login di `/login` jika perlu atau jalankan `SELECT public.bootstrap_first_owner('Pak Hendra', 'hendra_owner');` dari sesi SQL/user tersebut (atau sisipkan profil `owner` pertama di `users_profile`).
3. **Uji Login Pertama -> Setup PIN -> Offline Restart:**
   - Jalankan `npm run preview` (`http://localhost:4173`), login pakai akun Owner di `/login`.
   - Buat PIN 6-digit 2x di `/setup-pin` → masuk otomatis ke `/dashboard`.
   - Buka **DevTools → Network → Offline**, lalu tekan **Refresh (`F5`)** → aplikasi otomatis membuka layar `/pin` tanpa internet! Masukkan PIN 6-digit dan pastikan masuk kembali ke `/dashboard`.
4. **Uji Salah PIN 5x:** Klik ikon **Gembok** di *TopBar* → masukkan PIN salah 5x berturut-turut → pastikan muncul kartu merah **Terkunci** tanpa keypad, lalu uji login ulang online untuk membuka kembali.
5. **Uji CRUD User & RBAC Kasir:**
   - Login sebagai Owner → buka tab **Kelola → Kelola Akun User (Kasir/Owner)** → buat 1 akun **Kasir** baru.
   - Logout dari perangkat → login sebagai **Kasir** → buat PIN kasir → masuk ke `/pos`.
   - Coba ketik manual `http://localhost:4173/dashboard` atau `/kelola/users` di address bar → pastikan sistem menolak dan mengembalikan kasir ke `/pos`.
6. **Uji Mode Incognito:** Buka `http://localhost:4173` di jendela *Incognito Chrome* dan cek apakah banner peringatan/blokir Incognito muncul bila kuota terdeteksi terbatas.
