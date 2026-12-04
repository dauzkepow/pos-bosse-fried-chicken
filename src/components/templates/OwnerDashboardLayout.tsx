/**
 * Template: OwnerDashboardLayout
 *
 * Kerangka halaman khusus Owner (Dashboard Penjualan, Kelola Produk/QRIS/User, Riwayat Void).
 * Menyediakan navigasi bawah khusus mode `owner` (`Dashboard`, `Kasir`, `Riwayat`, `Kelola`).
 */
import type { FC, ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { BottomNav } from '@/components/organisms/BottomNav';
import { TopBar } from '@/components/organisms/TopBar';

export interface OwnerDashboardLayoutProps {
  children?: ReactNode;
}

export const OwnerDashboardLayout: FC<OwnerDashboardLayoutProps> = ({
  children,
}) => {
  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full max-w-[430px] mx-auto bg-bg-canvas flex flex-col overflow-hidden sm:border-x sm:border-border-base">
      <TopBar roleOverride="owner" />
      <main className="flex-1 overflow-y-auto px-3 py-3">
        {children ?? <Outlet />}
      </main>
      <BottomNav mode="owner" />
    </div>
  );
};
