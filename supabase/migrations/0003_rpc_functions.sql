-- ============================================================================
-- Migrasi 0003: Fungsi PostgreSQL RPC Atomik & Idempoten Berbasis UUID
-- Sumber kebenaran: 1-prd.md Bab 6.2 (Ledger Delta), Bab 9 Phase 2, & Bab 10
--
-- Mengapa memakai RPC `SECURITY DEFINER` untuk transaksi & stok?
-- 1. Atomik: Simpan header transaksi, rincian item, mutasi stok, dan pemotongan
--    `products.current_stock` berjalan dalam 1 transaksi SQL. Jika salah satu gagal,
--    semua dibatalkan otomatis (tidak ada nota tersimpan tanpa stok terpotong).
-- 2. Idempoten UUID: Bila HP kasir mengirim ulang transaksi yang sama karena jaringan
--    sempat putus di tengah jalan, `ON CONFLICT (id) DO NOTHING` menjamin stok
--    TIDAK terpotong dua kali.
-- 3. Aman terhadap RLS: Kasir tidak diberi hak `UPDATE` langsung ke tabel `products`
--    (agar tidak bisa mengubah harga), sehingga mutasi stok dari jualan/restok
--    berjalan terkendali hanya melalui fungsi RPC ini.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RPC: `upsert_transaction_with_stock`
-- Menyimpan transaksi POS offline + item + mutasi stok secara atomik & idempoten.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_transaction_with_stock(
  p_transaction JSONB,
  p_items JSONB,
  p_movements JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id UUID;
  v_inserted_tx_id UUID;
  v_item JSONB;
  v_mov JSONB;
  v_inserted_mov_id UUID;
  v_applied_count INTEGER := 0;
BEGIN
  -- Pastikan pemanggil adalah staff aktif (Owner atau Kasir)
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Akses ditolak: pengguna tidak aktif atau belum login'
      USING ERRCODE = '42501';
  END IF;

  v_tx_id := (p_transaction->>'id')::UUID;
  IF v_tx_id IS NULL THEN
    RAISE EXCEPTION 'ID transaksi UUID wajib diisi' USING ERRCODE = '22023';
  END IF;

  -- Sisip transaksi hanya jika UUID belum pernah ada (kunci idempotensi utama)
  INSERT INTO public.transactions (
    id,
    transaction_code,
    session_id,
    cashier_id,
    cashier_name_snapshot,
    total_amount,
    payment_method,
    amount_paid,
    change_amount,
    status,
    created_at
  )
  VALUES (
    v_tx_id,
    p_transaction->>'transaction_code',
    (p_transaction->>'session_id')::UUID,
    (p_transaction->>'cashier_id')::UUID,
    p_transaction->>'cashier_name_snapshot',
    (p_transaction->>'total_amount')::INTEGER,
    p_transaction->>'payment_method',
    (p_transaction->>'amount_paid')::INTEGER,
    COALESCE((p_transaction->>'change_amount')::INTEGER, 0),
    'completed',
    COALESCE((p_transaction->>'created_at')::TIMESTAMPTZ, NOW())
  )
  ON CONFLICT (id) DO NOTHING
  RETURNING id INTO v_inserted_tx_id;

  -- Jika v_inserted_tx_id NULL, berarti UUID transaksi ini sudah pernah tersinkron sebelumnya
  IF v_inserted_tx_id IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'already_synced',
      'transaction_id', v_tx_id,
      'applied_movements', 0
    );
  END IF;

  -- Sisip seluruh rincian item nota
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    INSERT INTO public.transaction_items (
      id,
      transaction_id,
      product_id,
      product_name_snapshot,
      unit_price_snapshot,
      quantity,
      subtotal,
      notes
    )
    VALUES (
      (v_item->>'id')::UUID,
      v_tx_id,
      (v_item->>'product_id')::UUID,
      v_item->>'product_name_snapshot',
      (v_item->>'unit_price_snapshot')::INTEGER,
      (v_item->>'quantity')::INTEGER,
      (v_item->>'subtotal')::INTEGER,
      NULLIF(v_item->>'notes', '')
    )
    ON CONFLICT (id) DO NOTHING;
  END LOOP;

  -- Sisip mutasi stok delta & kurangi current_stock (dijaga >= 0)
  FOR v_mov IN SELECT * FROM jsonb_array_elements(COALESCE(p_movements, '[]'::jsonb))
  LOOP
    INSERT INTO public.stock_movements (
      id,
      product_id,
      session_id,
      movement_type,
      close_status,
      qty_delta,
      reference_id,
      notes,
      created_by,
      created_at
    )
    VALUES (
      (v_mov->>'id')::UUID,
      (v_mov->>'product_id')::UUID,
      NULLIF(v_mov->>'session_id', '')::UUID,
      COALESCE(NULLIF(v_mov->>'movement_type', ''), 'sale_out'),
      NULLIF(v_mov->>'close_status', ''),
      (v_mov->>'qty_delta')::INTEGER,
      COALESCE(NULLIF(v_mov->>'reference_id', '')::UUID, v_tx_id),
      NULLIF(v_mov->>'notes', ''),
      (v_mov->>'created_by')::UUID,
      COALESCE((v_mov->>'created_at')::TIMESTAMPTZ, NOW())
    )
    ON CONFLICT (id) DO NOTHING
    RETURNING id INTO v_inserted_mov_id;

    -- Hanya update stok produk jika baris mutasi benar-benar baru disisipkan
    IF v_inserted_mov_id IS NOT NULL THEN
      UPDATE public.products
      SET
        current_stock = GREATEST(0, current_stock + (v_mov->>'qty_delta')::INTEGER),
        updated_at = NOW()
      WHERE id = (v_mov->>'product_id')::UUID
        AND is_track_stock = TRUE;

      v_applied_count := v_applied_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'status', 'synced',
    'transaction_id', v_tx_id,
    'applied_movements', v_applied_count
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. RPC: `apply_stock_movement_batch`
-- Dipakai untuk Buka Kasir (stok awal), Tambah Stok Gorengan, & Tutup Hari 21.00.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_stock_movement_batch(
  p_movements JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mov JSONB;
  v_inserted_id UUID;
  v_applied_count INTEGER := 0;
  v_skipped_count INTEGER := 0;
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Akses ditolak: pengguna tidak aktif' USING ERRCODE = '42501';
  END IF;

  FOR v_mov IN SELECT * FROM jsonb_array_elements(COALESCE(p_movements, '[]'::jsonb))
  LOOP
    INSERT INTO public.stock_movements (
      id,
      product_id,
      session_id,
      movement_type,
      close_status,
      qty_delta,
      reference_id,
      notes,
      created_by,
      created_at
    )
    VALUES (
      (v_mov->>'id')::UUID,
      (v_mov->>'product_id')::UUID,
      NULLIF(v_mov->>'session_id', '')::UUID,
      v_mov->>'movement_type',
      NULLIF(v_mov->>'close_status', ''),
      (v_mov->>'qty_delta')::INTEGER,
      NULLIF(v_mov->>'reference_id', '')::UUID,
      NULLIF(v_mov->>'notes', ''),
      (v_mov->>'created_by')::UUID,
      COALESCE((v_mov->>'created_at')::TIMESTAMPTZ, NOW())
    )
    ON CONFLICT (id) DO NOTHING
    RETURNING id INTO v_inserted_id;

    IF v_inserted_id IS NOT NULL THEN
      UPDATE public.products
      SET
        current_stock = GREATEST(0, current_stock + (v_mov->>'qty_delta')::INTEGER),
        updated_at = NOW()
      WHERE id = (v_mov->>'product_id')::UUID
        AND is_track_stock = TRUE;

      v_applied_count := v_applied_count + 1;
    ELSE
      v_skipped_count := v_skipped_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'applied_count', v_applied_count,
    'skipped_count', v_skipped_count
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. RPC: `void_transaction_with_stock` (KHUSUS OWNER)
-- Membatalkan transaksi secara audit-safe dan opsional mengembalikan stok komponen.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.void_transaction_with_stock(
  p_transaction_id UUID,
  p_reason TEXT,
  p_restore_stock BOOLEAN,
  p_movements JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_status TEXT;
  v_mov JSONB;
  v_inserted_id UUID;
  v_restored_count INTEGER := 0;
BEGIN
  -- Kunci keras di server: Kasir dilarang membatalkan transaksi
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Owner yang berhak melakukan Void transaksi'
      USING ERRCODE = '42501';
  END IF;

  IF p_reason IS NULL OR LENGTH(BTRIM(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Alasan pembatalan (Void) wajib diisi' USING ERRCODE = '22023';
  END IF;

  SELECT status INTO v_current_status
  FROM public.transactions
  WHERE id = p_transaction_id;

  IF v_current_status IS NULL THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_current_status = 'voided' THEN
    RETURN jsonb_build_object(
      'status', 'already_voided',
      'transaction_id', p_transaction_id,
      'restored_movements', 0
    );
  END IF;

  UPDATE public.transactions
  SET
    status = 'voided',
    voided_by = auth.uid(),
    voided_at = NOW(),
    void_reason = BTRIM(p_reason),
    restore_stock_on_void = p_restore_stock
  WHERE id = p_transaction_id;

  IF p_restore_stock THEN
    FOR v_mov IN SELECT * FROM jsonb_array_elements(COALESCE(p_movements, '[]'::jsonb))
    LOOP
      INSERT INTO public.stock_movements (
        id,
        product_id,
        session_id,
        movement_type,
        close_status,
        qty_delta,
        reference_id,
        notes,
        created_by,
        created_at
      )
      VALUES (
        (v_mov->>'id')::UUID,
        (v_mov->>'product_id')::UUID,
        NULLIF(v_mov->>'session_id', '')::UUID,
        'void_return',
        NULL,
        ABS((v_mov->>'qty_delta')::INTEGER),
        p_transaction_id,
        COALESCE(NULLIF(v_mov->>'notes', ''), BTRIM(p_reason)),
        COALESCE(NULLIF(v_mov->>'created_by', '')::UUID, auth.uid()),
        COALESCE((v_mov->>'created_at')::TIMESTAMPTZ, NOW())
      )
      ON CONFLICT (id) DO NOTHING
      RETURNING id INTO v_inserted_id;

      IF v_inserted_id IS NOT NULL THEN
        UPDATE public.products
        SET
          current_stock = GREATEST(0, current_stock + ABS((v_mov->>'qty_delta')::INTEGER)),
          updated_at = NOW()
        WHERE id = (v_mov->>'product_id')::UUID
          AND is_track_stock = TRUE;

        v_restored_count := v_restored_count + 1;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'status', 'voided',
    'transaction_id', p_transaction_id,
    'restored_movements', v_restored_count
  );
END;
$$;

-- Izinkan eksekusi RPC hanya bagi pengguna terautentikasi
REVOKE ALL ON FUNCTION public.upsert_transaction_with_stock(JSONB, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_stock_movement_batch(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.void_transaction_with_stock(UUID, TEXT, BOOLEAN, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.upsert_transaction_with_stock(JSONB, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_stock_movement_batch(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_transaction_with_stock(UUID, TEXT, BOOLEAN, JSONB) TO authenticated;
