/**
 * Halaman Dashboard Penjualan Owner (`src/features/dashboard/DashboardPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 9.
 * Menampilkan Kas Bersih, Omzet Kotor, Pengeluaran, rincian Cash/QRIS/Transfer,
 * Ranking Menu Terlaris, serta ekspor Excel/PDF & Backup ke Google Drive.
 */
import type { FC } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { Badge, Card } from '@/components/atoms';

export const DashboardPage: FC = () => {
  return (
    <div className="space-y-3">
      <Card className="bg-bfc-navy text-white border-bfc-navy space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LayoutDashboard className="w-5 h-5 text-bfc-gold" />
            <h1 className="text-[16px] font-extrabold">Dashboard Owner BFC</h1>
          </div>
          <Badge className="bg-bfc-gold text-text-primary border-0">Phase 9</Badge>
        </div>
        <p className="text-[12.5px] text-white/80 leading-relaxed">
          Ringkasan Omzet Kotor, Pengeluaran Harian, Kas Bersih, Ranking Menu Terlaris,
          serta ekspor laporan Excel (.xlsx), PDF (.pdf), dan Backup ke Google Drive.
        </p>
      </Card>
    </div>
  );
};
