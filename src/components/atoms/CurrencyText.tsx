/**
 * Atom: CurrencyText
 *
 * Menampilkan nominal Rupiah Indonesia (`formatIDR` / `formatCompactIDR`)
 * dengan aturan wajib `tabular-nums` dari `2-ui-ux-spec.md` agar angka tidak
 * bergeser lebarnya saat kuantitas keranjang atau kembalian berubah cepat.
 */
import type { FC } from 'react';
import { cn } from '@/lib/cn';
import { formatCompactIDR, formatIDR } from '@/lib/currency';

export interface CurrencyTextProps {
  /** Nominal dalam bilangan bulat Rupiah (contoh: 18000) */
  amount: number;
  /** Gunakan format ringkas (misal "Rp 1,25 jt") jika ruang sempit */
  compact?: boolean;
  /** Beri warna hijau jika > 0 atau merah jika < 0 (berguna untuk selisih kas) */
  colorize?: boolean;
  className?: string;
}

export const CurrencyText: FC<CurrencyTextProps> = ({
  amount,
  compact = false,
  colorize = false,
  className,
}) => {
  const formatted = compact ? formatCompactIDR(amount) : formatIDR(amount);
  const colorClass = colorize
    ? amount > 0
      ? 'text-success-fg'
      : amount < 0
        ? 'text-danger-fg'
        : 'text-text-primary'
    : undefined;

  return (
    <span className={cn('tabular-nums font-bold', colorClass, className)}>
      {formatted}
    </span>
  );
};
