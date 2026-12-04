/**
 * Molecule: ProductCard (`src/components/molecules/ProductCard.tsx`).
 *
 * Sumber kebenaran: `2-ui-ux-spec.md` Bab 4 (Grid 2 Kolom Produk Mobile) & `1-prd.md` Bab 3.2–3.3.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Kartu produk didesain flat-tactile dengan target sentuh besar (seluruh area kartu bisa
 *   ditap satu tangan oleh kasir) dan animasi tekan ringan (`active:scale-[0.98]`).
 * - Foto produk dimuat lewat `useBlobUrl(product.image_blob, product.image_url)` agar tetap
 *   tampil mulus saat HP dalam Airplane Mode sekaligus mencegah kebocoran RAM (`revokeObjectURL`).
 * - Jika stok komponen habis atau sudah tereservasi penuh di keranjang (`availability.isLocked`),
 *   tombol dinonaktifkan (`disabled`), visual diredupkan, dan `<StockBadge />` menampilkan alasan
 *   yang jelas (`HABIS` vs `Stok di Keranjang`).
 */
import type { FC } from 'react';
import { Drumstick, Layers } from 'lucide-react';
import { CurrencyText } from '@/components/atoms/CurrencyText';
import { StockBadge } from '@/components/molecules/StockBadge';
import type { ProductAvailability } from '@/features/pos/stockReservation';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { cn } from '@/lib/cn';
import type { ProductWithBundle } from '@/services/dataAdapter/types';

export interface ProductCardProps {
  product: ProductWithBundle;
  availability: ProductAvailability;
  /** Total kuantitas produk ini yang sudah ada di keranjang aktif */
  inCartQty?: number;
  onSelect: (product: ProductWithBundle) => void;
}

export const ProductCard: FC<ProductCardProps> = ({
  product,
  availability,
  inCartQty = 0,
  onSelect,
}) => {
  const imageSrc = useBlobUrl(product.image_blob, product.image_url);
  const { isLocked, rawStock, available, isTrackStock } = availability;
  const isLowStockWarning =
    !isLocked &&
    isTrackStock &&
    product.reset_stock_on_close &&
    rawStock <= product.low_stock_threshold;

  return (
    <button
      type="button"
      disabled={isLocked}
      onClick={() => onSelect(product)}
      aria-label={`Tambah ${product.name}`}
      className={cn(
        'relative w-full rounded-xl border bg-bg-surface text-left p-2.5 flex flex-col justify-between transition-transform duration-75 select-none',
        isLocked
          ? 'opacity-55 cursor-not-allowed border-border-base bg-bg-subtle/60'
          : 'cursor-pointer active:scale-[0.98] border-border-base hover:border-border-strong',
        isLowStockWarning && 'border-bfc-gold/80',
        inCartQty > 0 && !isLocked && 'border-bfc-red/60 ring-1 ring-bfc-red/20'
      )}
    >
      {/* Badge kuantitas di keranjang (pojok kanan atas kartu) */}
      {inCartQty > 0 && (
        <span className="absolute top-2 right-2 z-10 min-w-[24px] h-6 px-1.5 rounded-full bg-bfc-red text-white text-[11px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
          {inCartQty}x
        </span>
      )}

      <div>
        {/* Thumbnail Foto Produk / Placeholder Rapi */}
        <div className="relative w-full aspect-[4/3] rounded-lg bg-bg-canvas border border-border-base/70 overflow-hidden mb-2 flex items-center justify-center">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-text-muted gap-1">
              {product.product_type === 'bundle' ? (
                <Layers className="w-6 h-6 text-bfc-navy/50" />
              ) : (
                <Drumstick className="w-6 h-6 text-bfc-red/45" />
              )}
              <span className="text-[10px] font-bold uppercase tracking-wide">
                {product.product_type === 'bundle' ? 'Paket' : 'BFC'}
              </span>
            </div>
          )}
        </div>

        {/* Nama Menu */}
        <p className="text-[13.5px] font-extrabold text-text-primary leading-snug line-clamp-2 min-h-[36px]">
          {product.name}
        </p>
      </div>

      {/* Harga & Indikator Stok */}
      <div className="mt-2 space-y-1.5">
        <CurrencyText
          amount={product.price}
          className="text-[15px] font-extrabold text-bfc-navy block"
        />
        <StockBadge
          isTrackStock={isTrackStock}
          rawStock={rawStock}
          available={available}
          lowStockThreshold={product.low_stock_threshold}
          resetOnClose={product.reset_stock_on_close}
          className="w-full justify-center"
        />
      </div>
    </button>
  );
};
