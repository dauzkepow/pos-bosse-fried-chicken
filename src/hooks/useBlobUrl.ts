/**
 * Custom Hook `useBlobUrl` (`src/hooks/useBlobUrl.ts`).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Dalam mode Offline-First, foto menu, logo, dan plakat QRIS disimpan langsung
 *   sebagai `Blob` biner di IndexedDB agar tetap tampil meskipun sinyal mati total.
 * - Untuk menampilkan `Blob` di tag `<img src={...}>`, browser perlu `URL.createObjectURL(blob)`.
 * - Jika tidak dibersihkan, object URL menumpuk di memori RAM browser. Hook ini otomatis
 *   memanggil `URL.revokeObjectURL(url)` pada cleanup `useEffect` agar RAM HP kasir
 *   tetap ringan sepanjang hari (06.00 - 21.00 WIB).
 */
import { useEffect, useState } from 'react';

export function useBlobUrl(
  blob?: Blob | null,
  fallbackUrl?: string | null
): string | null {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      setObjectUrl(null);
      return;
    }

    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return;
    }

    const created = URL.createObjectURL(blob);
    setObjectUrl(created);

    return () => {
      URL.revokeObjectURL(created);
    };
  }, [blob]);

  return objectUrl ?? fallbackUrl ?? null;
}
