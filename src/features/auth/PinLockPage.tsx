/**
 * Halaman Buka Kunci PIN 6-Digit Offline (`src/features/auth/PinLockPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 3.
 * Memanfaatkan komponen `PinInput` untuk verifikasi PBKDF2 offline saat pagi hari
 * tanpa sinyal internet.
 */
import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { BfcLogoMark, Button, Card, PinInput } from '@/components/atoms';

export const PinLockPage: FC = () => {
  return (
    <div className="p-5 flex-1 flex flex-col justify-center">
      <Card className="space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <BfcLogoMark size={52} />
          <h1 className="text-[18px] font-extrabold text-text-primary">
            Kunci PIN 6-Digit Offline
          </h1>
          <p className="text-[13px] text-text-secondary">
            Layar verifikasi PIN lokal (hash PBKDF2 + batas 5x salah) siap
            dihubungkan pada Phase 3.
          </p>
        </div>

        <PinInput value="1234" />

        <Link to="/pos" className="block">
          <Button variant="navy" className="w-full">
            Kembali ke Kasir POS
          </Button>
        </Link>
      </Card>
    </div>
  );
};
