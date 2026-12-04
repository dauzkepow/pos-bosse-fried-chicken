/**
 * Molecule: StockBadge
 *
 * Menampilkan status stok produk pada kartu menu POS sesuai aturan bisnis PRD Bab 6.2:
 * 1. Produk non-stok (contoh: Minuman Es Teh, Es Milo) -> Badge `Tersedia`.
 * 2. Stok etalase habis (`rawStock <= 0`) -> Badge bahaya `HABIS` (berpasangan dengan ikon).
 * 3. Stok etalase masih ada, namun habis tereservasi di keranjang aktif (`available <= 0`)
 *    -> Badge `Stok di Keranjang` (mencegah double-counting paket + satuan).
 * 4. Item matang harian tersisa `1..lowStockThreshold` (default `<= 3`)
 *    -> Badge kuning mencolok `Segera Goreng! (x)` sesuai SOP dapur BFC.
 * 5. Stok aman -> Badge netral `Stok x`.
 */
import type { FC } from 'react';
import { AlertTriangle, Ban, CheckCircle2, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/atoms/Badge';

export interface StockBadgeProps {
  isTrackStock: boolean;
  /** Sisa stok fisik di database sebelum dikurangi keranjang */
  rawStock: number;
  /** Sisa stok efektif setelah dikurangi pemakaian komponen di keranjang aktif */
  available: number;
  /** Batas peringatan goreng ulang (default PRD: 3 potong) */
  lowStockThreshold?: number;
  /** Apakah item ini wajib di-reset saat tutup hari (true = ayam & nasi, false = saus cup) */
  resetOnClose?: boolean;
  className?: string;
}

export const StockBadge: FC<StockBadgeProps> = ({
  isTrackStock,
  rawStock,
  available,
  lowStockThreshold = 3,
  resetOnClose = true,
  className,
}) => {
  if (!isTrackStock) {
    return (
      <Badge variant="info" className={className}>
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>Tersedia</span>
      </Badge>
    );
  }

  if (rawStock <= 0) {
    return (
      <Badge variant="danger" className={className}>
        <Ban className="w-3 h-3 shrink-0" />
        <span>HABIS</span>
      </Badge>
    );
  }

  if (available <= 0) {
    return (
      <Badge variant="warning" className={className}>
        <ShoppingBag className="w-3 h-3 shrink-0" />
        <span>Stok di Keranjang</span>
      </Badge>
    );
  }

  if (resetOnClose && rawStock <= lowStockThreshold) {
    return (
      <Badge variant="warning" className={className}>
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>Segera Goreng! ({available})</span>
      </Badge>
    );
  }

  return (
    <Badge variant="neutral" className={className}>
      <span>Stok {available}</span>
    </Badge>
  );
};
