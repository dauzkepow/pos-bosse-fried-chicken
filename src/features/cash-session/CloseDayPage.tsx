/**
 * Halaman Tutup Hari 21.00 WIB (`src/features/cash-session/CloseDayPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 5.
 * Akan memuat Wizard 2 Langkah:
 * 1. Input fisik sisa ayam & nasi (Sisa Matang / Dibuang / Dibawa Pulang / Rusak)
 *    + reset ayam & nasi ke 0 + carry-over saus cup 25ml ke esok hari.
 * 2. Rekonsiliasi uang tunai aktual di laci kasir.
 */
import type { FC } from 'react';
import { Moon } from 'lucide-react';
import { Badge, Card } from '@/components/atoms';

export const CloseDayPage: FC = () => {
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Tutup Hari (21.00 WIB)
            </h1>
          </div>
          <Badge variant="info">Phase 5</Badge>
        </div>
        <p className="text-[13px] text-text-secondary leading-relaxed">
          Wizard penutupan warung pukul 21.00 WIB untuk mencatat sisa ayam &amp; nasi,
          mereset stok matang harian ke 0, melanjutkan saldo saus cup 25ml, serta
          menghitung selisih uang tunai di laci kasir.
        </p>
      </Card>
    </div>
  );
};
