/**
 * Halaman Stok & Kas Harian (`src/features/inventory/InventoryPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 5
 * (Tambah Stok Gorengan Baru & Catat Pengeluaran Tunai Laci Warung).
 */
import type { FC } from 'react';
import { Package } from 'lucide-react';
import { Badge, Card } from '@/components/atoms';

export const InventoryPage: FC = () => {
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Stok &amp; Pengeluaran Kas
            </h1>
          </div>
          <Badge variant="info">Phase 5</Badge>
        </div>
        <p className="text-[13px] text-text-secondary leading-relaxed">
          Modul ini akan menampung dua sub-tab operasional harian kasir:
        </p>
        <ul className="text-[12.5px] text-text-secondary list-disc pl-5 space-y-1">
          <li>
            <strong>Tambah Stok Gorengan Baru:</strong> input cepat (+5 / +10) saat
            ayam baru matang atau nasi/cup saus diisi ulang.
          </li>
          <li>
            <strong>Pengeluaran Tunai Laci:</strong> catat pembelian gas LPG, es batu,
            minyak goreng, plastik, dan teh yang memotong saldo kas laci.
          </li>
        </ul>
      </Card>
    </div>
  );
};
