/**
 * Atom: ConnectionDot
 *
 * Pil indikator kesehatan jaringan nyata yang tampil di TopBar:
 * - `online` (Lancar - Hijau): koneksi ke Supabase cepat (< 1500 ms)
 * - `slow` (Lambat - Kuning): latensi tinggi (>= 1500 ms)
 * - `offline` (Putus - Merah): internet putus / kuota habis / timeout
 *
 * Jika terdapat transaksi atau mutasi di antrean lokal (`pendingCount > 0`),
 * pil menampilkan badge angka `pending` dan dapat diketuk untuk memicu sinkronisasi manual.
 */
import type { FC } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { NetworkStatus } from '@/stores/useNetworkStore';

export interface ConnectionDotProps {
  status: NetworkStatus;
  pendingCount?: number;
  isSyncing?: boolean;
  onClick?: () => void;
  className?: string;
}

const STATUS_META: Record<
  NetworkStatus,
  { label: string; containerClass: string; dotClass: string }
> = {
  online: {
    label: 'Lancar',
    containerClass: 'bg-success-bg text-success-fg border-success-fg/40',
    dotClass: 'bg-success-fg',
  },
  slow: {
    label: 'Lambat',
    containerClass: 'bg-warning-bg text-warning-fg border-bfc-gold',
    dotClass: 'bg-bfc-gold',
  },
  offline: {
    label: 'Putus',
    containerClass: 'bg-danger-bg text-danger-fg border-danger-fg/40',
    dotClass: 'bg-danger-fg',
  },
};

export const ConnectionDot: FC<ConnectionDotProps> = ({
  status,
  pendingCount = 0,
  isSyncing = false,
  onClick,
  className,
}) => {
  const meta = STATUS_META[status];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Status koneksi ${meta.label}${pendingCount > 0 ? `, ${pendingCount} antrean pending` : ''}`}
      title="Ketuk untuk cek koneksi atau sinkronisasi manual"
      className={cn(
        'min-h-[36px] px-2.5 rounded-full border inline-flex items-center gap-1.5 text-[11.5px] font-extrabold transition-transform duration-75 active:scale-95 cursor-pointer',
        meta.containerClass,
        className
      )}
    >
      {isSyncing ? (
        <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
      ) : (
        <span className={cn('w-2 h-2 rounded-full shrink-0', meta.dotClass)} />
      )}
      <span>{meta.label}</span>
      {pendingCount > 0 && (
        <span className="px-1.5 py-0.2 rounded-full bg-text-primary text-white text-[10px] leading-tight tabular-nums">
          {pendingCount}
        </span>
      )}
    </button>
  );
};
