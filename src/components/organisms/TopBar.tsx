/**
 * Organism: TopBar
 *
 * Bilah atas sticky setinggi `52px` (`h-[52px]`) sesuai `2-ui-ux-spec.md`.
 * Area atas layar dikhususkan untuk informasi pasif & status perangkat:
 * - Kiri: Emblem `BfcLogoMark`, judul `POS BFC`, nama & role pengguna aktif.
 * - Kanan: `ConnectionDot` (status sinyal + badge `pending`) & tombol status Printer Thermal BLE 58mm.
 *
 * Catatan: Tidak ada bar Prototype Inspector di sini sesuai aturan produksi.
 */
import type { FC } from 'react';
import { Lock, Printer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BfcLogoMark } from '@/components/atoms/BfcLogoMark';
import { ConnectionDot } from '@/components/atoms/ConnectionDot';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNetworkStore } from '@/stores/useNetworkStore';
import { usePrinterStore } from '@/stores/usePrinterStore';
import { useUiStore, type UserRole } from '@/stores/useUiStore';

export interface TopBarProps {
  /** Override role label jika dirender dari layout khusus (misal OwnerDashboardLayout) */
  roleOverride?: UserRole;
}

export const TopBar: FC<TopBarProps> = ({ roleOverride }) => {
  const navigate = useNavigate();
  const networkStatus = useNetworkStore((s) => s.status);
  const pendingSyncCount = useNetworkStore((s) => s.pendingSyncCount);
  const isSyncing = useNetworkStore((s) => s.isSyncing);

  const printerStatus = usePrinterStore((s) => s.status);
  const printerName = usePrinterStore((s) => s.deviceName);

  const activeUserName = useUiStore((s) => s.activeUserName);
  const activeRole = roleOverride ?? useUiStore((s) => s.activeRole);
  const hasLocalPin = useAuthStore((s) =>
    Boolean(s.localAuth?.pin_hash && s.localAuth?.pin_salt)
  );
  const lockScreen = useAuthStore((s) => s.lockScreen);

  const handleCheckConnection = () => {
    if (networkStatus === 'offline') {
      toast.error(
        'Koneksi internet terputus. Transaksi tetap aman tersimpan lokal di perangkat.'
      );
      return;
    }
    if (pendingSyncCount > 0) {
      toast.info(
        `Tersambung (${networkStatus === 'slow' ? 'Lambat' : 'Lancar'}). ${pendingSyncCount} antrean siap disinkronkan di Phase 8.`
      );
      return;
    }
    toast.success('Koneksi internet aktif. Semua data lokal sinkron.');
  };

  const handlePrinterClick = () => {
    if (printerStatus === 'connected') {
      toast.success(`Printer BLE terhubung: ${printerName ?? 'Thermal 58mm'}`);
      return;
    }
    toast.info(
      'Printer Bluetooth 58mm belum terhubung. Modul pairing BLE ESC/POS aktif pada Phase 7.'
    );
  };

  return (
    <header className="no-print h-[52px] bg-bg-surface border-b border-border-base px-3 flex items-center justify-between shrink-0 z-10">
      <div className="flex items-center gap-2 min-w-0">
        <BfcLogoMark size={30} />
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold text-text-primary leading-none truncate">
            POS BFC
          </p>
          <p className="text-[11px] font-semibold text-text-secondary leading-tight truncate mt-0.5">
            {activeRole === 'owner' ? 'Owner' : 'Kasir'}: {activeUserName}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <ConnectionDot
          status={networkStatus}
          pendingCount={pendingSyncCount}
          isSyncing={isSyncing}
          onClick={handleCheckConnection}
        />

        <button
          type="button"
          onClick={handlePrinterClick}
          aria-label={
            printerStatus === 'connected'
              ? 'Printer Bluetooth 58mm terhubung'
              : 'Printer Bluetooth 58mm belum terhubung'
          }
          title={
            printerStatus === 'connected'
              ? `Terhubung: ${printerName ?? 'Thermal 58mm'}`
              : 'Printer BLE 58mm belum terhubung'
          }
          className={cn(
            'w-10 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer',
            printerStatus === 'connected'
              ? 'bg-info-bg border-info-fg/30 text-info-fg'
              : 'bg-bg-subtle border-border-base text-text-muted hover:text-text-primary'
          )}
        >
          <Printer className="w-4 h-4" />
        </button>

        {hasLocalPin && (
          <button
            type="button"
            onClick={() => {
              lockScreen();
              navigate('/pin');
            }}
            aria-label="Kunci layar PIN"
            title="Kunci layar dengan PIN 6-Digit"
            className="w-9 h-9 rounded-lg border bg-bg-subtle border-border-base text-text-secondary hover:text-text-primary flex items-center justify-center cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
};
