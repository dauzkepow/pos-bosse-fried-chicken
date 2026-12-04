/**
 * Pemantau Kesehatan Koneksi Nyata ke Supabase (`src/services/sync/networkHealthMonitor.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.3 (NFR-04), Bab 6.3, & Bab 11.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Di HP Android, `navigator.onLine === true` sering menipu (ikon 4G menyala, tetapi kuota
 *   internet habis atau sinyal mati total / *blackhole*).
 * - Karena itu, `checkNetworkHealth()` mengirim HTTP `HEAD` ringan tanpa body payload ke
 *   `${VITE_SUPABASE_URL}/rest/v1/` (dengan header `apikey`) dan `AbortController`
 *   batas waktu 15.000 ms untuk mengklasifikasikan kondisi nyata:
 *   - `< 1.500 ms` -> `'online'` (Lancar / Hijau)
 *   - `>= 1.500 ms` -> `'slow'` (Tidak Lancar / Kuning)
 *   - Gagal / timeout / `navigator.onLine === false` -> `'offline'` (Putus / Merah)
 * - Demi efisiensi baterai & kuota data warung, interval 15 detik otomatis berhenti total
 *   ketika tab/layar HP dimatikan (`document.hidden === true`) lewat event `visibilitychange`.
 */
import { useNetworkStore, type NetworkStatus } from '@/stores/useNetworkStore';

export const HEALTH_CHECK_INTERVAL_MS = 15_000;
export const HEALTH_CHECK_TIMEOUT_MS = 15_000;
export const SLOW_LATENCY_THRESHOLD_MS = 1_500;

export interface HealthCheckResult {
  status: NetworkStatus;
  latencyMs: number | null;
}

export interface NetworkHealthCheckOptions {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
  updateStore?: boolean;
}

/**
 * Mengeksekusi 1 kali pengecekan sinyal HTTP `HEAD` ke endpoint ringan Supabase.
 */
export async function checkNetworkHealth(
  options: NetworkHealthCheckOptions = {}
): Promise<HealthCheckResult> {
  const shouldUpdateStore = options.updateStore ?? true;
  const store = useNetworkStore.getState();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (shouldUpdateStore) {
      store.setStatus('offline');
      store.setLatencyMs(null);
    }
    return { status: 'offline', latencyMs: null };
  }

  const supabaseUrl =
    options.supabaseUrl ?? (import.meta.env.VITE_SUPABASE_URL as string | undefined);
  const supabaseAnonKey =
    options.supabaseAnonKey ??
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

  // Jika kredensial Supabase belum diisi (mode demo lokal), ikuti navigator.onLine
  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes('your-project-ref')
  ) {
    const fallbackStatus: NetworkStatus = 'online';
    if (shouldUpdateStore) {
      store.setStatus(fallbackStatus);
      store.setLatencyMs(null);
    }
    return { status: fallbackStatus, latencyMs: null };
  }

  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const now = options.nowMs ?? (() => performance.now());
  const timeoutMs = options.timeoutMs ?? HEALTH_CHECK_TIMEOUT_MS;
  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/`;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = now();

  try {
    const response = await fetchFn(endpoint, {
      method: 'HEAD',
      headers: {
        apikey: supabaseAnonKey,
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    const elapsedMs = Math.max(0, Math.round(now() - startedAt));
    // Status HTTP < 500 dari PostgREST menandakan server Supabase dapat dijangkau
    const isReachable = response.status < 500;
    const status: NetworkStatus = !isReachable
      ? 'offline'
      : elapsedMs >= SLOW_LATENCY_THRESHOLD_MS
        ? 'slow'
        : 'online';

    if (shouldUpdateStore) {
      store.setStatus(status);
      store.setLatencyMs(isReachable ? elapsedMs : null);
    }

    return {
      status,
      latencyMs: isReachable ? elapsedMs : null,
    };
  } catch {
    if (shouldUpdateStore) {
      store.setStatus('offline');
      store.setLatencyMs(null);
    }
    return { status: 'offline', latencyMs: null };
  } finally {
    clearTimeout(timeoutHandle);
  }
}

/**
 * Mengaktifkan pemantau koneksi periodik setiap 15 detik yang hemat baterai & kuota:
 * - Berhenti total saat layar HP dimatikan / aplikasi diminimize (`document.hidden`).
 * - Segera melakukan pengecekan ulang begitu aplikasi dibuka kembali.
 * Mengembalikan fungsi `stop()` untuk cleanup saat unmount.
 */
export function startNetworkHealthMonitor(
  intervalMs = HEALTH_CHECK_INTERVAL_MS
): () => void {
  let timerId: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const stopTimer = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    if (stopped) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    timerId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        stopTimer();
        return;
      }
      void checkNetworkHealth();
    }, intervalMs);
  };

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      stopTimer();
    } else {
      void checkNetworkHealth();
      startTimer();
    }
  };

  const handleOnline = () => {
    void checkNetworkHealth();
  };

  const handleOffline = () => {
    useNetworkStore.getState().setStatus('offline');
    useNetworkStore.getState().setLatencyMs(null);
  };

  // Jalankan pengecekan awal bila aplikasi sedang terlihat
  if (typeof document === 'undefined' || !document.hidden) {
    void checkNetworkHealth();
    startTimer();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }

  return () => {
    stopped = true;
    stopTimer();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    }
  };
}
