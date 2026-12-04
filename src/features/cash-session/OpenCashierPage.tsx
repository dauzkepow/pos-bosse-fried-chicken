/**
 * Halaman Buka Kasir Pagi (`src/features/cash-session/OpenCashierPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 5.
 * Digunakan pukul 06.00 WIB untuk memasukkan modal kembalian pagi dan stok awal etalase.
 */
import type { FC } from 'react';
import { Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '@/components/atoms';

export const OpenCashierPage: FC = () => {
  return (
    <div className="p-4 flex-1 flex flex-col justify-center">
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-bfc-gold" />
            <h1 className="text-[17px] font-extrabold text-text-primary">
              Buka Kasir Pagi (06.00 WIB)
            </h1>
          </div>
          <Badge variant="info">Phase 5</Badge>
        </div>
        <p className="text-[13px] text-text-secondary leading-relaxed">
          Layar penuh tanpa navigasi bawah untuk menginput modal kembalian laci dan
          stok awal potongan ayam sebelum mulai berjualan.
        </p>
        <Link to="/pos" className="block">
          <Button variant="navy" className="w-full">
            Kembali ke Kasir POS
          </Button>
        </Link>
      </Card>
    </div>
  );
};
