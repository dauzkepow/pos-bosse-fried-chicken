-- ============================================================================
-- Migrasi 0005: RPC Manajemen PIN & Bootstrap Owner Pertama
-- Sumber kebenaran: 1-prd.md Bab 3.1, Bab 6.1, & Bab 10
--
-- MENGAPA KODE DITULIS SEPERTI INI?
-- 1. `set_my_pin_hash`: Pada Migrasi 0002, role `kasir` sengaja TIDAK diberi hak
--    `UPDATE` pada tabel `users_profile` agar kasir tidak bisa menaikkan rolenya
--    sendiri menjadi `'owner'`. Karena itu, ketika kasir membuat/mengubah PIN
--    6-digit miliknya, kita sediakan RPC `SECURITY DEFINER` yang HANYA boleh
--    mengubah kolom `pin_hash` milik `auth.uid()` sendiri.
-- 2. `bootstrap_first_owner`: Saat project Supabase baru dibuat dan tabel
--    `users_profile` masih kosong melompong (0 baris), belum ada Owner yang bisa
--    menambahkan user lain. Fungsi ini mengizinkan user terautentikasi pertama
--    mendaftarkan dirinya sebagai `owner` SATU KALI SAJA (otomatis terkunci begitu
--    sudah ada >= 1 baris di `users_profile`).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_my_pin_hash(p_pin_hash TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_active_staff() THEN
    RAISE EXCEPTION 'Akses ditolak: pengguna tidak aktif atau belum terdaftar'
      USING ERRCODE = '42501';
  END IF;

  IF p_pin_hash IS NULL OR LENGTH(BTRIM(p_pin_hash)) < 16 THEN
    RAISE EXCEPTION 'Format hash PIN tidak valid'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.users_profile
  SET
    pin_hash = BTRIM(p_pin_hash),
    updated_at = NOW()
  WHERE id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.bootstrap_first_owner(
  p_full_name TEXT,
  p_username TEXT
)
RETURNS public.users_profile
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_existing_count INTEGER;
  v_clean_name TEXT;
  v_clean_username TEXT;
  v_inserted public.users_profile;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan login Supabase Auth terlebih dahulu'
      USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_existing_count FROM public.users_profile;
  IF v_existing_count > 0 THEN
    RAISE EXCEPTION 'Bootstrap hanya diizinkan saat tabel users_profile masih kosong'
      USING ERRCODE = '42501';
  END IF;

  v_clean_name := BTRIM(COALESCE(p_full_name, ''));
  v_clean_username := LOWER(BTRIM(COALESCE(p_username, '')));

  IF LENGTH(v_clean_name) = 0 OR LENGTH(v_clean_username) < 3 THEN
    RAISE EXCEPTION 'Nama lengkap wajib diisi dan username minimal 3 karakter'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.users_profile (id, full_name, username, role, is_active)
  VALUES (v_uid, v_clean_name, v_clean_username, 'owner', TRUE)
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.set_my_pin_hash(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.bootstrap_first_owner(TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.set_my_pin_hash(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_owner(TEXT, TEXT) TO authenticated;
