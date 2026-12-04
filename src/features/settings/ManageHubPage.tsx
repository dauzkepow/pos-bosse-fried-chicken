/**
 * Halaman Hub Kelola Khusus Owner (`src/features/settings/ManageHubPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 3 & Phase 4
 * (CRUD Katalog Produk & Resep Paket, Upload QRIS & Rekening, Info Struk 58mm,
 * CRUD User Kasir/Owner, serta monitor kuota penyimpanan IndexedDB).
 */
import type { FC } from 'react';
import { Settings } from 'lucide-react';
import { Badge, Card } from '@/components/atoms';

export const ManageHubPage: FC = () => {
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Kelola Toko &amp; Katalog (Owner)
            </h1>
          </div>
          <Badge variant="info">Phase 3–4</Badge>
        </div>
        <p className="text-[13px] text-text-secondary leading-relaxed">
          Pusat administrasi khusus Owner untuk mengelola 4 kategori &amp; produk paket,
          kompresi gambar WebP (&le; 100 KB), plakat QRIS statis, rekening transfer,
          info struk 58mm, dan akun pengguna Kasir/Owner.
        </p>
      </Card>
    </div>
  );
};
