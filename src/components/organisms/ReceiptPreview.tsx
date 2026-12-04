/**
 * Organism: ReceiptPreview (`src/components/organisms/ReceiptPreview.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.6 & `2-ui-ux-spec.md` Bab 2.2 (JetBrains Mono).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Komponen reusable ini digunakan di 3 tempat sekaligus:
 *   1. Live Mini Preview pada halaman Pengaturan Info Warung & Struk 58mm (Phase 4).
 *   2. Struk Digital langsung setelah transaksi kasir selesai (Phase 6 & 7).
 *   3. Detail Struk & Cetak Ulang pada Riwayat Transaksi (Phase 9).
 * - Memakai font monospace (`font-mono`), angka `tabular-nums`, lebar maksimal
 *   kertas thermal 58mm (`max-w-[300px]`), dan menampilkan logo custom dari `useBlobUrl`
 *   (atau `<BfcLogoMark mono />` bila Owner belum mengunggah logo).
 */
import type { FC } from 'react';
import { BfcLogoMark } from '@/components/atoms/BfcLogoMark';
import type { PaymentMethod, StoreSettingsRecord, TransactionStatus } from '@/db/types';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { cn } from '@/lib/cn';
import { formatIDR } from '@/lib/currency';

export interface ReceiptPreviewItem {
  name: string;
  price: number;
  quantity: number;
  notes?: string | null;
}

export interface ReceiptPreviewTransaction {
  code: string;
  createdAtLabel: string;
  cashierName: string;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  amountPaid: number;
  changeAmount: number;
  status?: TransactionStatus;
  items: ReceiptPreviewItem[];
}

export interface ReceiptPreviewProps {
  settings: Pick<
    StoreSettingsRecord,
    | 'store_name'
    | 'store_address'
    | 'wa_contact'
    | 'logo_url'
    | 'logo_blob'
    | 'receipt_header'
    | 'receipt_footer'
  >;
  transaction: ReceiptPreviewTransaction;
  compact?: boolean;
  className?: string;
}

export const ReceiptPreview: FC<ReceiptPreviewProps> = ({
  settings,
  transaction,
  compact = false,
  className,
}) => {
  const logoSrc = useBlobUrl(settings.logo_blob, settings.logo_url);

  return (
    <div
      className={cn(
        'w-full max-w-[300px] mx-auto bg-bg-surface border border-border-base p-4 font-mono text-text-primary overflow-hidden',
        className
      )}
    >
      {/* Tepi gerigi kertas thermal bagian atas */}
      <div
        aria-hidden="true"
        className="h-1.5 -mt-4 -mx-4 mb-3 opacity-70"
        style={{
          backgroundImage:
            'repeating-linear-gradient(135deg, #DDD7CC 0 4px, transparent 4px 8px)',
        }}
      />

      {/* Header Identitas Warung */}
      <div className="flex flex-col items-center text-center mb-2.5">
        {logoSrc ? (
          <img
            src={logoSrc}
            alt="Logo Warung"
            className={cn(
              'object-contain rounded',
              compact ? 'w-9 h-9' : 'w-11 h-11'
            )}
          />
        ) : (
          <BfcLogoMark size={compact ? 28 : 34} mono />
        )}
        <p className="font-bold text-[12px] mt-1.5 leading-tight">
          {settings.store_name}
        </p>
        <p className="text-[10px] text-text-secondary leading-snug mt-0.5">
          {settings.store_address}
        </p>
        <p className="text-[10px] font-bold mt-0.5">
          WA Partai Besar: {settings.wa_contact}
        </p>
        {settings.receipt_header && (
          <p className="text-[10px] text-text-secondary mt-0.5">
            {settings.receipt_header}
          </p>
        )}
      </div>

      <div className="border-t border-dashed border-border-strong my-2" />

      {/* Metadata Nota */}
      <div className="space-y-0.5 text-[10.5px]">
        <div className="flex justify-between gap-2">
          <span>No:</span>
          <span className="font-bold tabular-nums">{transaction.code}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Waktu:</span>
          <span className="tabular-nums">{transaction.createdAtLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Kasir:</span>
          <span>{transaction.cashierName}</span>
        </div>
        {transaction.status === 'voided' && (
          <div className="mt-1 bg-danger-bg text-danger-fg font-bold text-center py-0.5">
            *** TRANSAKSI DIBATALKAN (VOID) ***
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-border-strong my-2" />

      {/* Rincian Item & Catatan Pedas */}
      <div className="space-y-1.5 text-[11px]">
        {transaction.items.map((item, idx) => (
          <div key={`${item.name}-${idx}`}>
            <div className="flex justify-between gap-2">
              <span className="font-semibold leading-tight">{item.name}</span>
              <span className="tabular-nums shrink-0">
                {formatIDR(item.price * item.quantity)}
              </span>
            </div>
            <div className="text-[10px] text-text-secondary tabular-nums">
              {item.quantity} x {formatIDR(item.price)}
            </div>
            {item.notes && (
              <div className="text-[10px] font-bold text-text-primary pl-2">
                - {item.notes}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-border-strong my-2" />

      {/* Ringkasan Pembayaran */}
      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between font-bold text-[12px]">
          <span>TOTAL</span>
          <span className="tabular-nums">{formatIDR(transaction.totalAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span>Bayar ({transaction.paymentMethod.toUpperCase()})</span>
          <span className="tabular-nums">{formatIDR(transaction.amountPaid)}</span>
        </div>
        {transaction.paymentMethod === 'cash' && (
          <div className="flex justify-between font-bold">
            <span>Kembalian</span>
            <span className="tabular-nums">
              {formatIDR(transaction.changeAmount)}
            </span>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-border-strong my-2.5" />

      <p className="text-center text-[10px] text-text-secondary leading-snug">
        {settings.receipt_footer}
      </p>

      {/* Tepi gerigi kertas thermal bagian bawah */}
      <div
        aria-hidden="true"
        className="h-1.5 -mb-4 -mx-4 mt-3 opacity-70"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #DDD7CC 0 4px, transparent 4px 8px)',
        }}
      />
    </div>
  );
};
