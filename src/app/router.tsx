/**
 * Konfigurasi Router SPA (`src/app/router.tsx`).
 *
 * Memetakan seluruh rute halaman berdasarkan template masing-masing:
 * - Kasir (`MobilePosLayout`): `/pos`, `/stok`, `/riwayat`, `/tutup-hari`
 * - Owner (`OwnerDashboardLayout`): `/dashboard`, `/kelola`
 * - Auth & Sesi (`AuthLayout`): `/login`, `/pin`, `/buka-kasir`
 *
 * Catatan Phase 1:
 * Rute root `/` langsung mengarah ke `/pos` agar App Shell dan komponen fondasi bisa
 * langsung diinspeksi dan diuji. Pada Phase 3, rute akan dibungkus guard Auth & RBAC.
 */
import type { FC } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  AuthLayout,
  MobilePosLayout,
  OwnerDashboardLayout,
} from '@/components/templates';
import { LoginPage } from '@/features/auth/LoginPage';
import { PinLockPage } from '@/features/auth/PinLockPage';
import { CloseDayPage } from '@/features/cash-session/CloseDayPage';
import { OpenCashierPage } from '@/features/cash-session/OpenCashierPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { PosPage } from '@/features/pos/PosPage';
import { ManageHubPage } from '@/features/settings/ManageHubPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

export const AppRouter: FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/pos" replace />} />

        {/* Rute Operasional Kasir (Navigasi Bawah Mode Kasir) */}
        <Route element={<MobilePosLayout />}>
          <Route path="/pos" element={<PosPage />} />
          <Route path="/stok" element={<InventoryPage />} />
          <Route path="/riwayat" element={<TransactionsPage />} />
          <Route path="/tutup-hari" element={<CloseDayPage />} />
        </Route>

        {/* Rute Owner (Navigasi Bawah Mode Owner) */}
        <Route element={<OwnerDashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/kelola" element={<ManageHubPage />} />
        </Route>

        {/* Rute Layar Penuh Tanpa Navigasi Bawah */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/pin" element={<PinLockPage />} />
          <Route path="/buka-kasir" element={<OpenCashierPage />} />
        </Route>

        {/* Fallback untuk URL tidak dikenal */}
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
