/**
 * App Providers Global (`src/app/providers.tsx`).
 *
 * Bertanggung jawab atas layanan lintas-halaman yang selalu aktif selama aplikasi berjalan:
 * 1. `<Toaster />` dari Sonner untuk notifikasi non-blokir (< 100ms).
 * 2. `<PwaUpdatePrompt />` untuk pemberitahuan siap offline & pembaruan versi aplikasi.
 * 3. Listener event browser `online` / `offline` yang memperbarui `useNetworkStore`
 *    (pada Phase 8 akan diperkuat oleh `NetworkHealthMonitor` dengan HTTP HEAD 15 detik).
 */
import { useEffect, type FC, type ReactNode } from 'react';
import { Toaster, toast } from 'sonner';
import { PwaUpdatePrompt } from '@/components/molecules/PwaUpdatePrompt';
import { posDataAdapter } from '@/services/dataAdapter';
import {
  inspectStorageQuotaStatus,
  runRetentionCleanup,
  startNetworkHealthMonitor,
  startSyncEngine,
} from '@/services/sync';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';
import { useNetworkStore } from '@/stores/useNetworkStore';

export interface AppProvidersProps {
  children: ReactNode;
}

export const AppProviders: FC<AppProvidersProps> = ({ children }) => {
  const setNetworkStatus = useNetworkStore((s) => s.setStatus);
  const setPendingSyncCount = useNetworkStore((s) => s.setPendingSyncCount);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const refreshSessionState = useCashSessionStore((s) => s.refreshSessionState);

  useEffect(() => {
    // Bootstrap IndexedDB lokal (isi 4 kategori & 27 produk BFC jika masih kosong),
    // bersihkan transaksi `synced` > 14 hari (aman terhadap `pending`),
    // cek status sesi Auth/PIN lokal, evaluasi sesi kas harian, serta muat jumlah antrean pending.
    let cancelled = false;
    (async () => {
      try {
        await posDataAdapter.initializeCatalog();
        await runRetentionCleanup();
        await Promise.all([initializeAuth(), refreshSessionState()]);
        const [pendingCount, quotaReport] = await Promise.all([
          posDataAdapter.getPendingSyncCount(),
          inspectStorageQuotaStatus(),
        ]);
        if (!cancelled) {
          setPendingSyncCount(pendingCount);
          if (quotaReport.isNearLimit) {
            toast.warning(
              `Penyimpanan perangkat hampir penuh (${quotaReport.usagePercent}%). Pastikan antrean sinkronisasi terkirim.`
            );
          }
        }
      } catch (err) {
        console.error('Gagal menginisialisasi database lokal / sesi auth:', err);
      }
    })();

    // Aktifkan NetworkHealthMonitor (HTTP HEAD 15 detik, pause saat background)
    // dan SyncEngine (4 pemicu otomatis: initial, online, manual, interval 20s)
    const stopNetworkMonitor = startNetworkHealthMonitor();
    const stopSyncEngine = startSyncEngine();

    const handleOnline = () => {
      setNetworkStatus('online');
      toast.success('Koneksi internet kembali tersambung. Menyinkronkan antrean...');
    };

    const handleOffline = () => {
      setNetworkStatus('offline');
      toast.warning(
        'Koneksi internet terputus. Aplikasi berjalan dalam mode Offline-First.'
      );
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      cancelled = true;
      stopNetworkMonitor();
      stopSyncEngine();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkStatus, setPendingSyncCount, initializeAuth, refreshSessionState]);

  return (
    <>
      {children}
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{
          className: 'font-sans text-[13px] font-semibold',
        }}
      />
      <PwaUpdatePrompt />
    </>
  );
};
