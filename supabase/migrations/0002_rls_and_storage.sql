-- ============================================================================
-- Migrasi 0002: Kebijakan Row Level Security (RLS) & Bucket Storage Supabase
-- Sumber kebenaran: 1-prd.md Bab 6.1 (Matriks RBAC) & Bab 10 (Security)
--
-- Mengapa wajib dikunci di PostgreSQL?
-- Menyembunyikan tombol di UI React saja tidak aman karena request API bisa ditembak
-- langsung memakai DevTools/curl. Dengan RLS aktif di seluruh 10 tabel, akun `kasir`
-- ditolak keras oleh server database jika mencoba mengubah harga, hapus produk,
-- membatalkan transaksi (Void), atau mengubah pengaturan toko.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. FUNGSI HELPER OTORISASI (`SECURITY DEFINER`)
-- Catatan: Memakai `SECURITY DEFINER` agar query ke `users_profile` tidak memicu
-- infinite recursion ketika policy RLS pada `users_profile` memanggil fungsi ini.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.users_profile
  WHERE id = auth.uid()
    AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() IN ('owner', 'kasir'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'owner', FALSE);
$$;

-- ----------------------------------------------------------------------------
-- 2. AKTIFKAN RLS DI SELURUH 10 TABEL UTAMA
-- ----------------------------------------------------------------------------
ALTER TABLE public.users_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_bundle_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. KEBIJAKAN RLS PER TABEL
-- ----------------------------------------------------------------------------

-- [1] users_profile: Owner lihat & kelola semua; Kasir hanya bisa baca profilnya sendiri
DROP POLICY IF EXISTS "users_profile_select" ON public.users_profile;
CREATE POLICY "users_profile_select" ON public.users_profile
  FOR SELECT TO authenticated
  USING (public.is_owner() OR id = auth.uid());

DROP POLICY IF EXISTS "users_profile_owner_insert" ON public.users_profile;
CREATE POLICY "users_profile_owner_insert" ON public.users_profile
  FOR INSERT TO authenticated
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS "users_profile_owner_update" ON public.users_profile;
CREATE POLICY "users_profile_owner_update" ON public.users_profile
  FOR UPDATE TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS "users_profile_owner_delete" ON public.users_profile;
CREATE POLICY "users_profile_owner_delete" ON public.users_profile
  FOR DELETE TO authenticated
  USING (public.is_owner());

-- [2] store_settings: Staff aktif baca; hanya Owner yang boleh ubah QRIS/rekening/nota
DROP POLICY IF EXISTS "store_settings_staff_select" ON public.store_settings;
CREATE POLICY "store_settings_staff_select" ON public.store_settings
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "store_settings_owner_write" ON public.store_settings;
CREATE POLICY "store_settings_owner_write" ON public.store_settings
  FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- [3] categories: Kasir Read-Only; Owner CRUD penuh
DROP POLICY IF EXISTS "categories_staff_select" ON public.categories;
CREATE POLICY "categories_staff_select" ON public.categories
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "categories_owner_write" ON public.categories;
CREATE POLICY "categories_owner_write" ON public.categories
  FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- [4] products: Kasir Read-Only (stok diubah lewat RPC atomik); Owner CRUD penuh
DROP POLICY IF EXISTS "products_staff_select" ON public.products;
CREATE POLICY "products_staff_select" ON public.products
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "products_owner_write" ON public.products;
CREATE POLICY "products_owner_write" ON public.products
  FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- [5] product_bundle_items: Kasir Read-Only; Owner CRUD penuh
DROP POLICY IF EXISTS "bundle_items_staff_select" ON public.product_bundle_items;
CREATE POLICY "bundle_items_staff_select" ON public.product_bundle_items
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "bundle_items_owner_write" ON public.product_bundle_items;
CREATE POLICY "bundle_items_owner_write" ON public.product_bundle_items
  FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- [6] cash_sessions: Staff aktif boleh baca, buka pagi (INSERT), & tutup hari (UPDATE); tidak boleh DELETE
DROP POLICY IF EXISTS "cash_sessions_staff_select" ON public.cash_sessions;
CREATE POLICY "cash_sessions_staff_select" ON public.cash_sessions
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "cash_sessions_staff_insert" ON public.cash_sessions;
CREATE POLICY "cash_sessions_staff_insert" ON public.cash_sessions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff());

DROP POLICY IF EXISTS "cash_sessions_staff_update" ON public.cash_sessions;
CREATE POLICY "cash_sessions_staff_update" ON public.cash_sessions
  FOR UPDATE TO authenticated
  USING (public.is_active_staff())
  WITH CHECK (public.is_active_staff());

-- [7] cash_expenses: Staff aktif boleh baca & catat pengeluaran laci; tidak boleh DELETE
DROP POLICY IF EXISTS "cash_expenses_staff_select" ON public.cash_expenses;
CREATE POLICY "cash_expenses_staff_select" ON public.cash_expenses
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "cash_expenses_staff_insert" ON public.cash_expenses;
CREATE POLICY "cash_expenses_staff_insert" ON public.cash_expenses
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff());

-- [8] transactions:
-- - Staff aktif boleh baca dan membuat transaksi baru berstatus `'completed'`.
-- - Hanya Owner yang boleh UPDATE (untuk Void transaksi).
-- - DELETE tidak diberikan kepada siapa pun (Audit Trail Immutability).
DROP POLICY IF EXISTS "transactions_staff_select" ON public.transactions;
CREATE POLICY "transactions_staff_select" ON public.transactions
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "transactions_staff_insert" ON public.transactions;
CREATE POLICY "transactions_staff_insert" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff() AND status = 'completed');

DROP POLICY IF EXISTS "transactions_owner_update" ON public.transactions;
CREATE POLICY "transactions_owner_update" ON public.transactions
  FOR UPDATE TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- [9] transaction_items: Staff aktif boleh baca & tambah item; tidak boleh ubah/hapus
DROP POLICY IF EXISTS "transaction_items_staff_select" ON public.transaction_items;
CREATE POLICY "transaction_items_staff_select" ON public.transaction_items
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "transaction_items_staff_insert" ON public.transaction_items;
CREATE POLICY "transaction_items_staff_insert" ON public.transaction_items
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff());

-- [10] stock_movements: Buku besar append-only (hanya baca & sisip; tidak boleh ubah/hapus)
DROP POLICY IF EXISTS "stock_movements_staff_select" ON public.stock_movements;
CREATE POLICY "stock_movements_staff_select" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS "stock_movements_staff_insert" ON public.stock_movements;
CREATE POLICY "stock_movements_staff_insert" ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_staff());

-- ----------------------------------------------------------------------------
-- 4. STORAGE BUCKETS & POLICY (`product-images` & `store-assets`)
-- Upload dan hapus foto menu, logo, maupun plakat QRIS khusus untuk Owner.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'product-images',
    'product-images',
    TRUE,
    524288,
    ARRAY['image/webp', 'image/jpeg', 'image/png']
  ),
  (
    'store-assets',
    'store-assets',
    TRUE,
    1048576,
    ARRAY['image/webp', 'image/jpeg', 'image/png']
  )
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "bfc_storage_public_read" ON storage.objects;
CREATE POLICY "bfc_storage_public_read" ON storage.objects
  FOR SELECT
  USING (bucket_id IN ('product-images', 'store-assets'));

DROP POLICY IF EXISTS "bfc_storage_owner_insert" ON storage.objects;
CREATE POLICY "bfc_storage_owner_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('product-images', 'store-assets') AND public.is_owner());

DROP POLICY IF EXISTS "bfc_storage_owner_update" ON storage.objects;
CREATE POLICY "bfc_storage_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id IN ('product-images', 'store-assets') AND public.is_owner())
  WITH CHECK (bucket_id IN ('product-images', 'store-assets') AND public.is_owner());

DROP POLICY IF EXISTS "bfc_storage_owner_delete" ON storage.objects;
CREATE POLICY "bfc_storage_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id IN ('product-images', 'store-assets') AND public.is_owner());
