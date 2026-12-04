/**
 * Layanan Autentikasi Hybrid (Online Supabase Auth + PIN Lokal 6-Digit) & CRUD User (`src/features/auth/authService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.1, Bab 6.1, & Bab 10.3.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Pemisahan `local_auth` vs data operasional: Saat user logout/ganti akun, fungsi
 *    `clearLocalAuthSession` HANYA menghapus tabel `local_auth` — tidak pernah menghapus
 *    `transactions`, `stock_movements`, atau `sync_queue` agar transaksi offline kasir
 *    sebelumnya tetap aman menunggu sinkronisasi.
 * 2. Klien Auth Sekunder (`persistSession: false`) pada `createUserAccount`:
 *    Di Supabase, memanggil `supabase.auth.signUp()` pada klien utama akan OTOMATIS
 *    mengganti sesi aktif di browser menjadi user yang baru dibuat! Jika Owner sedang
 *    mendaftarkan kasir baru, Owner akan tiba-tiba berubah login menjadi kasir.
 *    Dengan membuat instance `createClient(..., { auth: { persistSession: false } })`
 *    sementara khusus untuk `signUp`, sesi Owner utama tetap utuh dan aman.
 * 3. Rate Limiter PIN (`MAX_PIN_ATTEMPTS = 5`): Disimpan langsung di IndexedDB (`local_auth`),
 *    bukan di state React biasa, sehingga melakukan Refresh browser tidak bisa mereset
 *    hitungan salah PIN. Satu-satunya cara membuka kunci adalah login ulang online.
 */
import { createClient } from '@supabase/supabase-js';
import { db, type BfcLocalDatabase } from '@/db/database';
import type { LocalAuthRecord, UserRole } from '@/db/types';
import {
  generateSaltHex,
  hashPin,
  isValidSixDigitPin,
  MAX_PIN_ATTEMPTS,
  verifyPin,
} from '@/lib/crypto';
import { requestPersistentStorage } from '@/lib/storageHealth';
import { getSupabaseClient } from '@/services/supabase/client';

export interface UserProfileRow {
  id: string;
  full_name: string;
  username: string;
  role: UserRole;
  pin_hash: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  fullName: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

export type UnlockPinResult =
  | { ok: true; record: LocalAuthRecord }
  | {
      ok: false;
      locked: boolean;
      remainingAttempts: number;
      message: string;
    };

/** Membaca sesi lokal yang tersimpan di IndexedDB perangkat. */
export async function getStoredLocalAuth(
  database: BfcLocalDatabase = db
): Promise<LocalAuthRecord | null> {
  const all = await database.local_auth.toArray();
  return all[0] ?? null;
}

/**
 * Menyimpan atau memperbarui profil user hasil login online ke tabel `local_auth`.
 * - Jika user yang sama login ulang (misal setelah terkunci 5x salah PIN), `pin_hash`
 *   & `pin_salt` lama dipertahankan namun `failed_attempts` direset menjadi 0.
 * - Jika user berbeda yang masuk di HP ini, sesi user lama diganti baru (`pin_hash: null`).
 */
export async function saveLocalAuthFromProfile(
  profile: UserProfileRow,
  database: BfcLocalDatabase = db
): Promise<LocalAuthRecord> {
  const nowIso = new Date().toISOString();

  return database.transaction('rw', database.local_auth, async () => {
    const existing = await database.local_auth.get(profile.id);

    if (existing) {
      const updated: LocalAuthRecord = {
        ...existing,
        full_name: profile.full_name,
        username: profile.username,
        role: profile.role,
        failed_attempts: 0,
        is_locked: false,
        last_online_login_at: nowIso,
      };
      await database.local_auth.put(updated);
      return updated;
    }

    // Pastikan 1 perangkat hanya menyimpan 1 akun aktif di `local_auth`
    await database.local_auth.clear();

    const freshRecord: LocalAuthRecord = {
      user_id: profile.id,
      full_name: profile.full_name,
      username: profile.username,
      role: profile.role,
      pin_hash: null,
      pin_salt: null,
      failed_attempts: 0,
      is_locked: false,
      last_online_login_at: nowIso,
    };
    await database.local_auth.put(freshRecord);
    return freshRecord;
  });
}

/**
 * Login online ke Supabase Auth (wajib 1x per perangkat baru atau saat membuka kunci PIN).
 */
export async function loginOnlineWithSupabase(
  email: string,
  password: string,
  database: BfcLocalDatabase = db
): Promise<{ profile: UserProfileRow; localRecord: LocalAuthRecord }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Koneksi Supabase belum dikonfigurasi di .env.local (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).'
    );
  }

  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Email dan password wajib diisi.');
  }

  const { data: authData, error: authError } =
    await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

  if (authError || !authData.user) {
    throw new Error(
      authError?.message || 'Login gagal. Periksa kembali email dan password Anda.'
    );
  }

  // Ambil profil & role resmi dari tabel PostgreSQL `users_profile`
  const { data: profile, error: profileError } = await client
    .from('users_profile')
    .select('*')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (profileError) {
    await client.auth.signOut().catch(() => undefined);
    throw new Error(`Gagal memuat profil pengguna: ${profileError.message}`);
  }

  if (!profile) {
    await client.auth.signOut().catch(() => undefined);
    throw new Error(
      'Akun login ditemukan, tetapi profil belum terdaftar di tabel users_profile. Minta Owner menambahkan akun atau jalankan bootstrap_first_owner.'
    );
  }

  const typedProfile = profile as UserProfileRow;
  if (!typedProfile.is_active) {
    await client.auth.signOut().catch(() => undefined);
    throw new Error(
      'Akun Anda sedang dinonaktifkan oleh Owner. Hubungi Owner warung.'
    );
  }

  const localRecord = await saveLocalAuthFromProfile(typedProfile, database);
  // Minta izin Persistent Storage agar data offline tidak dihapus OS Android (non-blokir)
  void requestPersistentStorage();

  return { profile: typedProfile, localRecord };
}

/**
 * Menyimpan PIN 6-digit lokal dalam bentuk hash PBKDF2 + salt unik ke IndexedDB.
 * Jika internet/Supabase aktif, hash juga disinkronkan via RPC `set_my_pin_hash`.
 */
export async function setupLocalPin(
  pin: string,
  database: BfcLocalDatabase = db
): Promise<LocalAuthRecord> {
  if (!isValidSixDigitPin(pin)) {
    throw new Error('PIN harus tepat 6 digit angka.');
  }

  const current = await getStoredLocalAuth(database);
  if (!current) {
    throw new Error('Sesi lokal tidak ditemukan. Silakan login online terlebih dahulu.');
  }

  const saltHex = generateSaltHex(16);
  const hashHex = await hashPin(pin, saltHex);

  const updated: LocalAuthRecord = {
    ...current,
    pin_hash: hashHex,
    pin_salt: saltHex,
    failed_attempts: 0,
    is_locked: false,
  };

  await database.local_auth.put(updated);

  // Sinkronisasi non-blokir ke Supabase agar Owner bisa melihat status PIN user di cloud
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.rpc('set_my_pin_hash', {
        p_pin_hash: `${saltHex}:${hashHex}`,
      });
    } catch {
      // Tetap lanjutkan tanpa error jika sedang offline
    }
  }

  return updated;
}

/**
 * Memverifikasi PIN 6-digit lokal (berjalan 100% offline).
 * Dilengkapi penguncian otomatis permanen setelah 5x salah berturut-turut.
 */
export async function verifyLocalPin(
  pin: string,
  database: BfcLocalDatabase = db
): Promise<UnlockPinResult> {
  const current = await getStoredLocalAuth(database);
  if (!current || !current.pin_hash || !current.pin_salt) {
    return {
      ok: false,
      locked: false,
      remainingAttempts: 0,
      message: 'PIN lokal belum diatur. Silakan login online untuk membuat PIN.',
    };
  }

  if (current.is_locked || current.failed_attempts >= MAX_PIN_ATTEMPTS) {
    return {
      ok: false,
      locked: true,
      remainingAttempts: 0,
      message: '5x salah PIN. Wajib login ulang dengan internet.',
    };
  }

  const matched = await verifyPin(pin, current.pin_salt, current.pin_hash);
  if (matched) {
    const unlockedRecord: LocalAuthRecord = {
      ...current,
      failed_attempts: 0,
      is_locked: false,
    };
    await database.local_auth.put(unlockedRecord);
    return { ok: true, record: unlockedRecord };
  }

  const nextAttempts = current.failed_attempts + 1;
  const isNowLocked = nextAttempts >= MAX_PIN_ATTEMPTS;
  const remainingAttempts = Math.max(0, MAX_PIN_ATTEMPTS - nextAttempts);

  await database.local_auth.put({
    ...current,
    failed_attempts: nextAttempts,
    is_locked: isNowLocked,
  });

  return {
    ok: false,
    locked: isNowLocked,
    remainingAttempts,
    message: isNowLocked
      ? '5x salah PIN. Akses lokal dikunci, silakan login ulang online.'
      : `PIN salah. Sisa percobaan: ${remainingAttempts} dari ${MAX_PIN_ATTEMPTS}`,
  };
}

/**
 * Menghapus sesi login lokal dari perangkat ini tanpa menyentuh antrean transaksi offline.
 */
export async function clearLocalAuthSession(
  database: BfcLocalDatabase = db
): Promise<void> {
  await database.local_auth.clear();
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => undefined);
  }
}

// ============================================================================
// OPERASI CRUD MANAJEMEN USER KHUSUS OWNER (ONLINE KE SUPABASE)
// ============================================================================

function requireOnlineSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase belum dikonfigurasi.');
  }
  return client;
}

/** Mengambil seluruh daftar akun Owner & Kasir (diizinkan RLS hanya untuk Owner). */
export async function fetchAllUsers(): Promise<UserProfileRow[]> {
  const client = requireOnlineSupabase();
  const { data, error } = await client
    .from('users_profile')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat daftar user: ${error.message}`);
  }
  return (data ?? []) as UserProfileRow[];
}

/**
 * Membuat akun user baru (Auth + users_profile) oleh Owner tanpa memutus sesi Owner aktif.
 */
export async function createUserAccount(
  input: CreateUserInput
): Promise<UserProfileRow> {
  const ownerClient = requireOnlineSupabase();
  const cleanName = input.fullName.trim();
  const cleanUsername = input.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  const cleanEmail = input.email.trim();

  if (!cleanName || cleanUsername.length < 3 || !cleanEmail || input.password.length < 6) {
    throw new Error(
      'Lengkapi nama, username (min 3 karakter), email valid, dan password minimal 6 karakter.'
    );
  }

  // Klien terisolasi (`persistSession: false`) agar signUp tidak menimpa token login Owner
  const secondaryAuthClient = createClient(
    import.meta.env.VITE_SUPABASE_URL as string,
    import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );

  const { data: signUpData, error: signUpError } =
    await secondaryAuthClient.auth.signUp({
      email: cleanEmail,
      password: input.password,
    });

  if (signUpError || !signUpData.user) {
    throw new Error(
      signUpError?.message || 'Gagal mendaftarkan kredensial akun di Supabase Auth.'
    );
  }

  const { data: profileData, error: insertError } = await ownerClient
    .from('users_profile')
    .insert({
      id: signUpData.user.id,
      full_name: cleanName,
      username: cleanUsername,
      role: input.role,
      is_active: true,
    })
    .select('*')
    .single();

  if (insertError) {
    throw new Error(
      `Akun Auth dibuat, tetapi gagal menyimpan profil: ${insertError.message}`
    );
  }

  return profileData as UserProfileRow;
}

/** Mengubah nama, role, atau status aktif/nonaktif akun user (khusus Owner). */
export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<UserProfileRow, 'full_name' | 'role' | 'is_active'>>
): Promise<UserProfileRow> {
  const client = requireOnlineSupabase();
  const { data, error } = await client
    .from('users_profile')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Gagal memperbarui akun user: ${error.message}`);
  }
  return data as UserProfileRow;
}

/** Mereset status PIN cloud user (memaksa user mengatur PIN baru saat login berikutnya). */
export async function resetUserPinCloud(userId: string): Promise<UserProfileRow> {
  const client = requireOnlineSupabase();
  const { data, error } = await client
    .from('users_profile')
    .update({ pin_hash: null })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Gagal mereset PIN user: ${error.message}`);
  }
  return data as UserProfileRow;
}
