# Panduan Setup & Deploy: GitHub, Supabase, dan Vercel
**Proyek:** POS Bosse Fried Chicken (BFC) — Mobile PWA

Dokumen ini merangkum urutan langkah setup dari awal sampai aplikasi live dan bisa langsung dites di HP pada setiap akhir *phase* pengembangan.

---

## Ringkasan Alur (Urutan Paling Benar)

```text
1. GitHub   ──► Simpan source code & jadi pemicu auto-deploy
      │
      ▼
2. Supabase ──► Buat database, jalankan 4 migrasi SQL, ambil URL & API Key
      │
      ▼
3. Vercel   ──► Hubungkan repo GitHub + pasang API Key Supabase ──► LIVE (HTTPS)
```

> **Kenapa urutan ini?**
> Vercel membutuhkan repo GitHub untuk di-import dan membutuhkan API Key dari Supabase untuk dipasang di *Environment Variables* sebelum build pertama dijalankan.

---

## Tahap 1: Buat Repository GitHub & Push Kode Lokal

### 1.1 Buat Repository Baru di GitHub
1. Buka [github.com/new](https://github.com/new).
2. Isi pengaturan berikut:
   - **Repository name**: misal `pos-boss-fried-chicken`
   - **Visibility**: pilih **Private** (disarankan agar dokumen PRD/bisnis tidak terbuka ke publik).
   - **Add README**: biarkan **Off**.
   - **Add .gitignore**: biarkan **No .gitignore** (proyek sudah memiliki `.gitignore`).
   - **Add license**: biarkan **No license**.
3. Klik **Create repository**.
4. Salin URL repository (contoh: `https://github.com/<username>/pos-boss-fried-chicken.git`).

### 1.2 Hubungkan Folder Lokal & Push Pertama
Buka terminal (PowerShell) di root folder proyek (`boss_fried_chicken`), lalu jalankan perintah berikut secara berurutan:

```powershell
git init
git add .
git commit -m "Initial commit: Phase 1 foundation"
git branch -M main
git remote add origin https://github.com/<username>/pos-boss-fried-chicken.git
git push -u origin main
```

> **Checklist Tahap 1:**
> - [ ] Repo GitHub sudah terbuat (Private).
> - [ ] Seluruh kode lokal sudah ter-push ke branch `main`.
> - [ ] File `.env.local` **tidak** ikut ter-push (otomatis diabaikan oleh `.gitignore`).

---

## Tahap 2: Buat Project Supabase & Integrasi Lokal

### 2.1 Buat Project Baru di Supabase
1. Buka dashboard [supabase.com](https://supabase.com/dashboard) → klik **New project**.
2. Isi pengaturan berikut:
   - **Organization**: pilih organisasi milikmu.
   - **GitHub (optional)**: kosongkan saja agar lebih simpel.
   - **Project name**: misal `pos-boss-fried-chicken`.
   - **Database password**: klik **Generate a password**, lalu **simpan di tempat aman** (Notepad / Password Manager).
   - **Region**: pilih **Southeast Asia (Singapore)** agar latensi rendah dari Indonesia.
   - **Data access**: biarkan default (`Enable Data API` tercentang; dua opsi di bawahnya biarkan tidak tercentang karena migrasi SQL proyek sudah mengatur RLS & hak akses secara eksplisit).
3. Klik **Create new project** dan tunggu ±2 menit hingga status project aktif.

### 2.2 Jalankan 4 File Migrasi SQL (Harus Berurutan)
Buka menu **SQL Editor** di sidebar Supabase, klik **New query**, lalu copy-paste isi tiap file di bawah ini satu per satu dan klik **Run**:

1. `supabase/migrations/0001_initial_schema.sql` — Membuat tabel utama & relasi.
2. `supabase/migrations/0002_rls_and_storage.sql` — Mengaktifkan Row Level Security (RLS) & storage bucket.
3. `supabase/migrations/0003_rpc_functions.sql` — Membuat fungsi RPC database (transaksi, shift, dll).
4. `supabase/migrations/0004_seed_bfc_catalog.sql` — Mengisi data awal katalog menu BFC.

### 2.3 Ambil API Key & Hubungkan ke Proyek Lokal
1. Di Supabase, buka **Project Settings → API** (atau tombol **Connect**).
2. Salin dua nilai ini:
   - **Project URL** (`https://xxxxxxxxxxxx.supabase.co`)
   - **anon / public key** (atau *Publishable key*)
3. Di root folder proyek lokal, buat/edit file `.env.local` (mengikuti template `.env.example`):

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tempel-anon-key-disini
VITE_APP_NAME=POS Bosse Fried Chicken
```

> **Checklist Tahap 2:**
> - [ ] Project Supabase aktif di region Singapore.
> - [ ] 4 file migrasi SQL sukses dijalankan tanpa error.
> - [ ] File `.env.local` lokal sudah terisi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.

---

## Tahap 3: Deploy ke Vercel

### 3.1 Import Repository & Pasang Environment Variables
1. Buka dashboard [vercel.com](https://vercel.com) → klik **Import Project** (atau **Add New → Project**).
2. Hubungkan akun GitHub jika diminta, lalu pilih repo `pos-boss-fried-chicken` → klik **Import**.
3. Pengaturan **Build & Output** biarkan default (Vercel otomatis mendeteksi **Vite**):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - *(File `vercel.json` di proyek sudah otomatis mengatur routing SPA dan header cache PWA).*
4. Buka bagian **Environment Variables**, lalu tambahkan 3 variabel yang sama persis dengan `.env.local`:
   - `VITE_SUPABASE_URL` → `https://xxxxxxxxxxxx.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` → `<anon-key-supabase>`
   - `VITE_APP_NAME` → `POS Bosse Fried Chicken`
5. Klik **Deploy** dan tunggu ±1 menit hingga build selesai.

### 3.2 Konfigurasi Auth URL di Supabase (Wajib untuk Login)
Setelah deploy selesai, salin domain aplikasi dari Vercel (misal `https://pos-boss-fried-chicken.vercel.app`), lalu:
1. Buka Supabase → **Authentication → URL Configuration**.
2. Isi **Site URL** dengan URL Vercel kamu:
   `https://pos-boss-fried-chicken.vercel.app`
3. Di bagian **Redirect URLs**, tambahkan:
   - `https://pos-boss-fried-chicken.vercel.app/**`
   - `http://localhost:5173/**`
4. Klik **Save**.

> **Checklist Tahap 3:**
> - [ ] Deploy pertama di Vercel berstatus **Ready**.
> - [ ] URL Vercel bisa dibuka di browser HP.
> - [ ] Site URL & Redirect URLs di Supabase Auth sudah diatur.

---

## Alur Kerja Setiap Selesai Phase (Tes di HP)

Setelah setup awal selesai, kamu **tidak perlu deploy manual lagi**. Cukup ikuti 3 langkah rutin ini di setiap akhir phase (Phase 2, 3, 4, dst.):

1. **Update Database (jika ada migrasi baru)**
   Jika phase tersebut menambahkan file baru di `supabase/migrations/`, jalankan SQL-nya di **SQL Editor** Supabase.
2. **Commit & Push ke GitHub**
   ```powershell
   git add .
   git commit -m "Selesai Phase 2: integrasi auth & katalog"
   git push
   ```
3. **Auto-Deploy & Tes di HP**
   - Vercel otomatis mendeteksi push baru dan melakukan build ulang dalam ±1 menit.
   - Buka URL Vercel di HP → refresh halaman (atau tutup & buka ulang PWA jika sudah di-*Add to Home Screen*).

---

## Tips & Troubleshooting Singkat

- **Keamanan API Key:**
  - `VITE_SUPABASE_ANON_KEY` aman digunakan di frontend karena memang dirancang sebagai kunci publik yang dilindungi oleh **RLS (Row Level Security)**.
  - **Jangan pernah** menaruh `service_role` key di `.env.local` atau di variabel `VITE_*` Vercel.
- **Perubahan di HP belum muncul (PWA Cache):**
  - Tutup penuh aplikasi PWA di HP lalu buka kembali, atau buka lewat browser Chrome → tarik ke bawah (*pull to refresh*).
- **Deploy gagal di Vercel:**
  - Jalankan `npm run build` di komputer lokal terlebih dahulu sebelum `git push`. Jika lokal sukses tanpa error TypeScript, hampir pasti build di Vercel juga sukses.
- **Ubah Environment Variable di Vercel:**
  - Jika suatu saat kamu mengubah *Environment Variables* di dashboard Vercel, lakukan **Redeploy** pada tab **Deployments** agar nilai baru terbaca saat build.
