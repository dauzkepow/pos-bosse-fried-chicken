/**
 * Molecule: PwaUpdatePrompt
 *
 * Komponen pendeteksi status Service Worker PWA (`vite-plugin-pwa`):
 * 1. `offlineReady`: Menampilkan toast info sekali saat aset app shell selesai di-precache
 *    sehingga kasir tahu aplikasi siap dipakai meski internet putus.
 * 2. `needRefresh`: Menampilkan banner mengambang (menggunakan `--shadow-float`) ketika
 *    versi baru aplikasi terdeteksi di server, agar kasir bisa menekan "Perbarui"
 *    di waktu senggang tanpa kehilangan transaksi yang sedang berjalan.
 */
import { useEffect, type FC } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from 'sonner';
import { Button } from '@/components/atoms/Button';

export const PwaUpdatePrompt: FC = () => {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      // Hanya catat ke console di dev/produksi tanpa memblokir operasional kasir
      console.error('Gagal mendaftarkan Service Worker PWA:', error);
    },
  });

  useEffect(() => {
    if (offlineReady) {
      toast.info('POS BFC siap digunakan offline (tanpa internet).');
      setOfflineReady(false);
    }
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-[76px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[406px] rounded-xl bg-bfc-navy text-white p-3.5 border border-white/15 flex items-center justify-between gap-3"
      style={{ boxShadow: 'var(--shadow-float)' }}
    >
      <div className="min-w-0">
        <p className="text-[13px] font-extrabold leading-tight">
          Versi baru POS BFC tersedia
        </p>
        <p className="text-[11.5px] text-white/80 mt-0.5 leading-snug">
          Perbarui saat senggang agar fitur & perbaikan terbaru aktif.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          variant="primary"
          onClick={() => updateServiceWorker(true)}
          className="min-h-[38px] px-3 text-[12px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Perbarui</span>
        </Button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label="Tutup pemberitahuan update"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
