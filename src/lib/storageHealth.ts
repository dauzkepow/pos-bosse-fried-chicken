/**
 * Utilitas Kesehatan Penyimpanan & Deteksi Mode Incognito (`src/lib/storageHealth.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 10.4 & Bab 11.3–11.4.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Pada Mode Incognito / Private Browsing, seluruh data IndexedDB (termasuk
 *    antrean transaksi offline yang belum tersinkron) akan LENYAP seketika saat
 *    tab ditutup. Karena itu kita memeriksa ketersediaan `indexedDB` dan kuota
 *    penyimpanan: di mode Incognito Chrome modern, kuota `navigator.storage.estimate()`
 *    biasanya dibatasi sangat kecil (< 60 MB), sehingga dapat dideteksi dini.
 * 2. Memanggil `navigator.storage.persist()` meminta OS Android menandai data
 *    PWA POS BFC sebagai penyimpanan persisten agar tidak ikut terhapus otomatis
 *    saat memori HP mulai penuh.
 */

export interface StorageHealthReport {
  supported: boolean;
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
  usagePercent: number;
  isNearLimit: boolean;
  isIncognitoLikely: boolean;
}

const INCOGNITO_QUOTA_THRESHOLD_BYTES = 60 * 1024 * 1024; // 60 MB
const NEAR_LIMIT_PERCENT = 80;

/**
 * Meminta izin Persistent Storage ke browser agar IndexedDB kasir tidak dihapus sepihak oleh OS.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false;
    }
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/**
 * Mengecek kondisi penyimpanan perangkat: persentase kuota terpakai, status persistent,
 * serta indikasi Mode Incognito / Private Browsing.
 */
export async function checkStorageHealth(): Promise<StorageHealthReport> {
  const hasIndexedDb = typeof globalThis.indexedDB !== 'undefined';

  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== 'function'
  ) {
    return {
      supported: false,
      persisted: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      isNearLimit: false,
      isIncognitoLikely: !hasIndexedDb,
    };
  }

  try {
    const [estimate, persisted] = await Promise.all([
      navigator.storage.estimate(),
      typeof navigator.storage.persisted === 'function'
        ? navigator.storage.persisted()
        : Promise.resolve(false),
    ]);

    const usageBytes = estimate.usage ?? 0;
    const quotaBytes = estimate.quota ?? 0;
    const usagePercent =
      quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 100)) : 0;

    // Kuota di bawah 60 MB pada browser desktop/Android hampir selalu menandakan Private/Incognito Mode
    const isIncognitoLikely =
      !hasIndexedDb ||
      (quotaBytes > 0 && quotaBytes < INCOGNITO_QUOTA_THRESHOLD_BYTES);

    return {
      supported: true,
      persisted,
      usageBytes,
      quotaBytes,
      usagePercent,
      isNearLimit: usagePercent >= NEAR_LIMIT_PERCENT,
      isIncognitoLikely,
    };
  } catch {
    return {
      supported: false,
      persisted: false,
      usageBytes: 0,
      quotaBytes: 0,
      usagePercent: 0,
      isNearLimit: false,
      isIncognitoLikely: !hasIndexedDb,
    };
  }
}

/** Memformat ukuran byte ke satuan manusiawi (KB / MB / GB) untuk kartu Status Penyimpanan. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2).replace('.', ',')} GB`;
}
