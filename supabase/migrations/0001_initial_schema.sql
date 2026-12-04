-- ============================================================================
-- Migrasi 0001: Skema Awal Database Cloud POS BFC (Bosse Fried Chicken)
-- Sumber kebenaran: 1-prd.md Bab 7.1
--
-- Catatan belajar:
-- 1. Seluruh harga & nominal uang menggunakan `INTEGER` (Rupiah bulat, misal 15000)
--    untuk menghindari galat pembulatan desimal (`float`).
-- 2. ID transaksi, item, sesi kas, pengeluaran, dan mutasi stok bertipe `UUID`
--    yang dibuat di HP client agar proses sinkronisasi offline -> cloud bersifat
--    idempoten (aman jika diulang berkali-kali saat sinyal putus-nyambung).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Fungsi trigger untuk memperbarui kolom `updated_at` secara otomatis saat baris diubah
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. TABEL `users_profile` (Profil Pengguna Internal: Owner & Kasir)
-- Terhubung 1-ke-1 dengan `auth.users` milik Supabase Auth.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users_profile (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'kasir')),
  -- Hash PBKDF2 PIN 6-digit lokal (opsional disinkronkan/disimpan aman per perangkat)
  pin_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_users_profile_updated_at ON public.users_profile;
CREATE TRIGGER trg_users_profile_updated_at
  BEFORE UPDATE ON public.users_profile
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. TABEL `store_settings` (Pengaturan Warung, QRIS, Rekening, & Nota 58mm)
-- Disiapkan 1 baris per warung (siap dikembangkan dengan branch_id jika multi-cabang).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_settings (
  id UUID PRIMARY KEY,
  store_name TEXT NOT NULL DEFAULT 'BFC - Bosse Fried Chicken',
  store_address TEXT NOT NULL,
  wa_contact TEXT NOT NULL DEFAULT '0851-7851-8256',
  logo_url TEXT,
  qris_image_url TEXT,
  bank_name TEXT,
  bank_account_number TEXT,
  bank_account_holder TEXT,
  receipt_header TEXT,
  receipt_footer TEXT NOT NULL DEFAULT 'Terima kasih telah berbelanja di Bosse Fried Chicken!',
  updated_by UUID REFERENCES public.users_profile(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. TABEL `categories` (4 Kategori Utama Menu BFC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. TABEL `products` (Master Katalog Produk Satuan & Paket)
-- Aturan ketat: `current_stock >= 0` dijaga di level database (Anti-Minus).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.categories(id),
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  image_url TEXT,
  product_type TEXT NOT NULL CHECK (product_type IN ('single', 'bundle')),
  is_track_stock BOOLEAN NOT NULL DEFAULT TRUE,
  -- true untuk ayam & nasi (reset ke 0 saat tutup jam 21.00), false untuk saus cup & minuman
  reset_stock_on_close BOOLEAN NOT NULL DEFAULT TRUE,
  current_stock INTEGER NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category_active
  ON public.products (category_id, is_active);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. TABEL `product_bundle_items` (Resep Pemotongan Stok Paket)
-- Contoh: Paket Dada Geprek + Nasi memotong 1x Dada dan 1x Nasi Putih.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_bundle_items (
  id UUID PRIMARY KEY,
  bundle_product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  component_product_id UUID NOT NULL REFERENCES public.products(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE (bundle_product_id, component_product_id)
);

CREATE INDEX IF NOT EXISTS idx_bundle_items_bundle_id
  ON public.product_bundle_items (bundle_product_id);

-- ----------------------------------------------------------------------------
-- 6. TABEL `cash_sessions` (Sesi Buka Kasir Pagi s/d Tutup Hari 21.00 WIB)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_sessions (
  id UUID PRIMARY KEY,
  business_date DATE NOT NULL,
  opened_by UUID NOT NULL REFERENCES public.users_profile(id),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  opening_cash INTEGER NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
  closed_by UUID REFERENCES public.users_profile(id),
  closed_at TIMESTAMPTZ,
  expected_closing_cash INTEGER,
  actual_closing_cash INTEGER,
  cash_difference INTEGER,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_cash_sessions_date_status
  ON public.cash_sessions (business_date DESC, status);

-- ----------------------------------------------------------------------------
-- 7. TABEL `cash_expenses` (Pengeluaran Tunai Harian dari Laci Kasir)
-- Contoh: Gas LPG, Es Batu, Minyak Goreng, Plastik, Teh.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_expenses (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.cash_sessions(id),
  item_name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.users_profile(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cash_expenses_session_id
  ON public.cash_expenses (session_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. TABEL `transactions` (Header Nota Penjualan POS)
-- Immutability: Tidak pernah di-HARD DELETE; pembatalan wajib lewat status `'voided'`.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY,
  transaction_code TEXT NOT NULL UNIQUE,
  session_id UUID NOT NULL REFERENCES public.cash_sessions(id),
  cashier_id UUID NOT NULL REFERENCES public.users_profile(id),
  -- Snapshot nama kasir agar histori nota tetap utuh meski nama user diubah di kemudian hari
  cashier_name_snapshot TEXT NOT NULL,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris', 'transfer')),
  amount_paid INTEGER NOT NULL CHECK (amount_paid >= 0),
  change_amount INTEGER NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'voided')),
  voided_by UUID REFERENCES public.users_profile(id),
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  restore_stock_on_void BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_session_created
  ON public.transactions (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_created_status
  ON public.transactions (created_at DESC, status);

-- ----------------------------------------------------------------------------
-- 9. TABEL `transaction_items` (Rincian Item per Nota)
-- Menyimpan snapshot nama & harga saat transaksi terjadi agar laporan historis akurat.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transaction_items (
  id UUID PRIMARY KEY,
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  product_name_snapshot TEXT NOT NULL,
  unit_price_snapshot INTEGER NOT NULL CHECK (unit_price_snapshot >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_transaction_items_tx_id
  ON public.transaction_items (transaction_id);

-- ----------------------------------------------------------------------------
-- 10. TABEL `stock_movements` (Buku Besar Mutasi Stok Anti-Bentrok)
-- Setiap perubahan stok dicatat sebagai delta (+/-) ber-UUID, bukan menimpa angka total.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id),
  session_id UUID REFERENCES public.cash_sessions(id),
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('open_initial', 'restock_in', 'sale_out', 'void_return', 'close_reset')
  ),
  close_status TEXT CHECK (
    close_status IS NULL
    OR close_status IN ('sisa_matang', 'dibuang', 'dibawa_pulang', 'rusak', 'selisih')
  ),
  qty_delta INTEGER NOT NULL,
  reference_id UUID,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.users_profile(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_created
  ON public.stock_movements (product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_session_id
  ON public.stock_movements (session_id);
