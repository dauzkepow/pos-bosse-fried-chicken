/**
 * Pelindung Rute SPA & Penegakan RBAC di UI (`src/features/auth/RouteGuards.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 6.1 & `2-ui-ux-spec.md` Bab 3.1.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. `RequireAuth`: Memastikan tidak ada halaman operasional (`/pos`, `/dashboard`,
 *    `/kelola`) yang bisa diakses sebelum sesi lokal terbuka oleh PIN 6-Digit.
 * 2. `RequireRole`: Mengarahkan paksa akun `kasir` kembali ke `/pos` jika mencoba
 *    membuka URL khusus Owner (`/dashboard`, `/kelola`, `/kelola/users`), sekaligus
 *    memberi umpan balik toast (sementara keamanan keras di server ditangani RLS).
 * 3. `RoleAwareLayout`: Halaman bersama seperti `/pos` dan `/riwayat` dapat dibuka
 *    baik oleh Kasir maupun Owner — layout navigasi bawah otomatis menyesuaikan role.
 */
import { useEffect, type FC } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { toast } from 'sonner';
import { BfcLogoMark } from '@/components/atoms';
import { MobilePosLayout, OwnerDashboardLayout } from '@/components/templates';
import type { UserRole } from '@/db/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

export const RequireAuth: FC = () => {
  const status = useAuthStore((s) => s.status);

  if (status === 'initializing') {
    return (
      <div className="min-h-[100dvh] w-full max-w-[430px] mx-auto bg-bg-canvas flex flex-col items-center justify-center gap-3">
        <BfcLogoMark size={52} />
        <p className="text-[13px] font-bold text-text-secondary">
          Memuat POS Bosse Fried Chicken...
        </p>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  if (status === 'needs_pin_setup') {
    return <Navigate to="/setup-pin" replace />;
  }

  if (status === 'locked') {
    return <Navigate to="/pin" replace />;
  }

  return <Outlet />;
};

export interface RequireRoleProps {
  allowedRoles: UserRole[];
}

export const RequireRole: FC<RequireRoleProps> = ({ allowedRoles }) => {
  const user = useAuthStore((s) => s.user);
  const isDenied = Boolean(user && !allowedRoles.includes(user.role));

  useEffect(() => {
    if (isDenied) {
      toast.error('Akses ditolak: halaman ini hanya dapat diakses oleh Owner.');
    }
  }, [isDenied]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (isDenied) {
    return <Navigate to="/pos" replace />;
  }

  return <Outlet />;
};

export const RoleHomeRedirect: FC = () => {
  const user = useAuthStore((s) => s.user);
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.role === 'owner' ? '/dashboard' : '/pos'}
      replace
    />
  );
};

export const RoleAwareLayout: FC = () => {
  const role = useAuthStore((s) => s.user?.role ?? 'kasir');
  return role === 'owner' ? <OwnerDashboardLayout /> : <MobilePosLayout />;
};

/**
 * Guard Siklus Kas Harian (`RequireCashSession`).
 *
 * Sesuai PRD Bab 3.4:
 * - Untuk akun `kasir`, jika masih ada sesi hari kemarin yang berstatus `'open'`
 *   (`needs_close_previous`), kasir dipaksa ke `/tutup-hari` terlebih dahulu.
 * - Jika belum ada sesi aktif hari ini (`needs_open_today`), kasir diarahkan ke `/buka-kasir`.
 * - Akun `owner` tidak diblokir agar tetap dapat meninjau layar POS kapan saja.
 */
export const RequireCashSession: FC = () => {
  const role = useAuthStore((s) => s.user?.role);
  const sessionPhase = useCashSessionStore((s) => s.phase);
  const refreshSessionState = useCashSessionStore((s) => s.refreshSessionState);

  useEffect(() => {
    if (sessionPhase === 'loading') {
      void refreshSessionState();
    }
  }, [sessionPhase, refreshSessionState]);

  if (role !== 'kasir') {
    return <Outlet />;
  }

  if (sessionPhase === 'loading') {
    return (
      <div className="py-12 text-center text-[13px] font-bold text-text-secondary">
        Memeriksa status sesi kasir...
      </div>
    );
  }

  if (sessionPhase === 'needs_close_previous') {
    return <Navigate to="/tutup-hari" replace />;
  }

  if (sessionPhase === 'needs_open_today') {
    return <Navigate to="/buka-kasir" replace />;
  }

  return <Outlet />;
};
