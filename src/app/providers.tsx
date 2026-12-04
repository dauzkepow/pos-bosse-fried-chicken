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
import { useAuthStore } from '@/stores/useAuthStore';
import { useNetworkStore } from '@/stores/useNetworkStore';

export interface AppProvidersProps {
  children: ReactNode;
}

export const AppProviders: FC<AppProvidersProps> = ({ children }) => {
  const setNetworkStatus = useNetworkStore((s) => s.setStatus);
  const setPendingSyncCount = useNetworkStore((s) => s.setPendingSyncCount);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  useEffect(() => {
    // Bootstrap IndexedDB lokal (isi 4 kategori & 27 produk BFC jika masih kosong),
    // cek status sesi Auth/PIN lokal, serta muat jumlah antrean pending di TopBar.
    let cancelled = false;
    (async () => {
      try {
        await Promise.all([
          posDataAdapter.initializeCatalog(),
          initializeAuth(),
        ]);
        const pendingCount = await posDataAdapter.getPendingSyncCount();
        if (!cancelled) {
          setPendingSyncCount(pendingCount);
        }
      } catch (err) {
        console.error('Gagal menginisialisasi database lokal / sesi auth:', err);
      }
    })();

    const handleOnline = () => {
      setNetworkStatus('online');
      toast.success('Koneksi internet kembali tersambung.');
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
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkStatus, setPendingSyncCount, initializeAuth]);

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
