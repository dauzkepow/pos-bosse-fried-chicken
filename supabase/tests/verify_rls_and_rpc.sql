-- ============================================================================
-- Skrip Verifikasi RLS & Idempotensi RPC di Supabase SQL Editor
--
-- CARA PAKAI:
-- Salin seluruh isi file ini, tempel ke Supabase SQL Editor, lalu klik RUN.
-- Seluruh operasi dibungkus dalam `BEGIN; ... ROLLBACK;` sehingga aman dan
-- tidak meninggalkan data uji kotor di database Anda.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_owner_id UUID := '90000000-0000-4000-8000-000000000001';
  v_kasir_id UUID := '90000000-0000-4000-8000-000000000002';
  v_session_id UUID := '91000000-0000-4000-8000-000000000001';
  v_tx_id UUID := '92000000-0000-4000-8000-000000000001';
  v_item_id UUID := '93000000-0000-4000-8000-000000000001';
  v_mov_dada_id UUID := '94000000-0000-4000-8000-000000000001';
  v_mov_nasi_id UUID := '94000000-0000-4000-8000-000000000002';
  v_dada_id UUID := '20000000-0000-4000-8000-000000000001';
  v_nasi_id UUID := '20000000-0000-4000-8000-000000000009';
  v_paket_geprek_dada UUID := '20000000-0000-4000-8000-000000000023';
  v_res_1 JSONB;
  v_res_2 JSONB;
  v_stock_dada INTEGER;
  v_updated_rows INTEGER;
  v_void_denied BOOLEAN := FALSE;
BEGIN
  -- 1. Siapkan 2 mock user di auth.users & users_profile (hanya untuk sesi uji ini)
  INSERT INTO auth.users (id, email)
  VALUES
    (v_owner_id, 'test_owner_bfc@example.com'),
    (v_kasir_id, 'test_kasir_bfc@example.com')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.users_profile (id, full_name, username, role, is_active)
  VALUES
    (v_owner_id, 'Owner Uji', 'owner_uji', 'owner', TRUE),
    (v_kasir_id, 'Kasir Uji', 'kasir_uji', 'kasir', TRUE)
  ON CONFLICT (id) DO NOTHING;

  -- Siapkan stok awal Dada = 10, Nasi Putih = 10 & sesi kas terbuka
  UPDATE public.products SET current_stock = 10 WHERE id IN (v_dada_id, v_nasi_id);

  INSERT INTO public.cash_sessions (id, business_date, opened_by, opening_cash, status)
  VALUES (v_session_id, CURRENT_DATE, v_kasir_id, 200000, 'open');

  -- 2. Simulasikan sesi login sebagai KASIR
  PERFORM set_config('role', 'authenticated', TRUE);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_kasir_id::TEXT, 'role', 'authenticated')::TEXT, TRUE);

  -- TEST A: Kasir mencoba mengubah harga produk -> RLS harus menolak (0 baris terubah)
  UPDATE public.products SET price = 100 WHERE id = v_dada_id;
  GET DIAGNOSTICS v_updated_rows = ROW_COUNT;
  IF v_updated_rows <> 0 THEN
    RAISE EXCEPTION 'GAGAL TEST RLS: Kasir berhasil mengubah harga produk!';
  END IF;

  -- TEST B: Kasir mencoba melakukan Void transaksi -> RPC harus melempar SQLSTATE 42501
  BEGIN
    PERFORM public.void_transaction_with_stock(v_tx_id, 'Coba curang', FALSE, '[]'::jsonb);
  EXCEPTION WHEN SQLSTATE '42501' THEN
    v_void_denied := TRUE;
  END;
  IF NOT v_void_denied THEN
    RAISE EXCEPTION 'GAGAL TEST RBAC: Kasir tidak ditolak saat memanggil void_transaction_with_stock!';
  END IF;

  -- TEST C: Kasir mengirim transaksi Paket Dada Geprek + Nasi (qty 2) sebanyak 2x (simulasi retry sync)
  v_res_1 := public.upsert_transaction_with_stock(
    jsonb_build_object(
      'id', v_tx_id,
      'transaction_code', 'BFC-TEST-0001',
      'session_id', v_session_id,
      'cashier_id', v_kasir_id,
      'cashier_name_snapshot', 'Kasir Uji',
      'total_amount', 36000,
      'payment_method', 'cash',
      'amount_paid', 50000,
      'change_amount', 14000
    ),
    jsonb_build_array(
      jsonb_build_object(
        'id', v_item_id,
        'product_id', v_paket_geprek_dada,
        'product_name_snapshot', 'Dada Geprek + Nasi',
        'unit_price_snapshot', 18000,
        'quantity', 2,
        'subtotal', 36000,
        'notes', 'Level 3'
      )
    ),
    jsonb_build_array(
      jsonb_build_object(
        'id', v_mov_dada_id,
        'product_id', v_dada_id,
        'session_id', v_session_id,
        'movement_type', 'sale_out',
        'qty_delta', -2,
        'created_by', v_kasir_id
      ),
      jsonb_build_object(
        'id', v_mov_nasi_id,
        'product_id', v_nasi_id,
        'session_id', v_session_id,
        'movement_type', 'sale_out',
        'qty_delta', -2,
        'created_by', v_kasir_id
      )
    )
  );

  -- Panggilan ulang kedua dengan UUID transaksi & mutasi yang sama
  v_res_2 := public.upsert_transaction_with_stock(
    jsonb_build_object(
      'id', v_tx_id,
      'transaction_code', 'BFC-TEST-0001',
      'session_id', v_session_id,
      'cashier_id', v_kasir_id,
      'cashier_name_snapshot', 'Kasir Uji',
      'total_amount', 36000,
      'payment_method', 'cash',
      'amount_paid', 50000,
      'change_amount', 14000
    ),
    '[]'::jsonb,
    '[]'::jsonb
  );

  SELECT current_stock INTO v_stock_dada FROM public.products WHERE id = v_dada_id;

  IF (v_res_1->>'status') <> 'synced' OR (v_res_2->>'status') <> 'already_synced' THEN
    RAISE EXCEPTION 'GAGAL TEST IDEMPOTENSI: hasil RPC tidak sesuai (% / %)', v_res_1, v_res_2;
  END IF;

  -- Stok Dada awal 10 dikurangi 2 = wajib 8 (bukan 6!)
  IF v_stock_dada <> 8 THEN
    RAISE EXCEPTION 'GAGAL TEST STOK: stok Dada seharusnya 8, terbaca %', v_stock_dada;
  END IF;

  RAISE NOTICE 'SELURUH TEST RLS & IDEMPOTENSI RPC BFC LULUS! (Dada: 10 -> %)', v_stock_dada;
END;
$$;

ROLLBACK;
