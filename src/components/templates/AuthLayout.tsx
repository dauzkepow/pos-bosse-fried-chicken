/**
 * Template: AuthLayout
 *
 * Kerangka layar penuh tanpa TopBar dan tanpa BottomNav,
 * digunakan untuk layar Login Supabase, Pembuatan & Buka Kunci PIN 6-Digit Offline,
 * serta layar wajib Buka Kasir Pagi.
 */
import type { FC, ReactNode } from 'react';
import { Outlet } from 'react-router-dom';

export interface AuthLayoutProps {
  children?: ReactNode;
}

export const AuthLayout: FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-[100dvh] w-full max-w-[430px] mx-auto bg-bg-canvas flex flex-col overflow-y-auto sm:border-x sm:border-border-base">
      <main className="flex-1 flex flex-col">{children ?? <Outlet />}</main>
    </div>
  );
};
