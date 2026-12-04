/**
 * Halaman Riwayat Transaksi (`src/features/transactions/TransactionsPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 9
 * (Riwayat 14 hari dari IndexedDB lokal, riwayat >14 hari dari Supabase saat online,
 * cetak ulang nota 58mm, dan pembatalan transaksi/Void khusus Owner).
 */
import type { FC } from 'react';
import { History } from 'lucide-react';
import { Badge, Card } from '@/components/atoms';

export const TransactionsPage: FC = () => {
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Riwayat Transaksi
            </h1>
          </div>
          <Badge variant="info">Phase 9</Badge>
        </div>
        <p className="text-[13px] text-text-secondary leading-relaxed">
          Menampilkan arsip transaksi 14 hari terakhir langsung dari IndexedDB lokal
          (tetap bisa diakses &amp; cetak ulang saat offline), serta penarikan data
          riwayat &gt;14 hari langsung dari Supabase PostgreSQL saat terhubung internet.
        </p>
      </Card>
    </div>
  );
};
