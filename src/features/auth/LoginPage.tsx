/**
 * Halaman Login Online Supabase (`src/features/auth/LoginPage.tsx`).
 *
 * STATUS PHASE 1: Placeholder terstruktur untuk Phase 3.
 * Wajib dilakukan 1 kali pada perangkat HP baru sebelum membuat PIN 6-Digit lokal.
 */
import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { BfcLogoMark, Button, Card } from '@/components/atoms';

export const LoginPage: FC = () => {
  return (
    <div className="p-5 flex-1 flex flex-col justify-center">
      <Card className="space-y-4">
        <div className="flex flex-col items-center text-center gap-2">
          <BfcLogoMark size={52} />
          <h1 className="text-[18px] font-extrabold text-text-primary">
            Login Perangkat Baru
          </h1>
          <p className="text-[13px] text-text-secondary">
            Autentikasi Supabase Auth &amp; pembuatan PIN 6-Digit lokal akan
            diaktifkan pada Phase 3.
          </p>
        </div>
        <Link to="/pos" className="block">
          <Button variant="primary" className="w-full">
            Masuk ke App Shell (/pos)
          </Button>
        </Link>
      </Card>
    </div>
  );
};
