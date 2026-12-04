/**
 * Klien Singleton Supabase (`src/services/supabase/client.ts`).
 *
 * Prinsip Offline-First:
 * - Jika environment variable `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
 *   belum diisi (misal saat development offline awal atau di mesin uji lokal),
 *   `getSupabaseClient()` mengembalikan `null` alih-alih melempar error crash
 *   sehingga aplikasi kasir lokal tetap dapat berjalan 100%.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

/**
 * Mengecek apakah kredensial Supabase sudah dikonfigurasi dengan nilai nyata.
 */
export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) return false;
  if (url.includes('your-project-ref') || anonKey.includes('your-public-anon-key')) {
    return false;
  }
  return url.startsWith('http://') || url.startsWith('https://');
}

/**
 * Mengambil instance SupabaseClient singleton, atau `null` jika belum dikonfigurasi.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      {
        auth: {
          // Simpan sesi token Supabase di localStorage agar tidak hilang saat refresh
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      }
    );
  }

  return cachedClient;
}
