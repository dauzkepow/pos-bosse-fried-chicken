/**
 * Konfigurasi Router SPA dengan Auth Guard & RBAC (`src/app/router.tsx`).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Rute dipisahkan ke dalam 3 lapisan keamanan:
 *   1. Publik / Auth (`AuthLayout`): `/login`, `/setup-pin`, `/pin`.
 *   2. Terproteksi Sesi (`RequireAuth`): mewajibkan PIN 6-Digit lokal terbuka terlebih dahulu.
 *   3. Terproteksi Role (`RequireRole`): `/dashboard`, `/kelola`, dan `/kelola/users`
 *      dikunci hanya untuk `role === 'owner'`. Kasir yang mencoba mengetik URL tersebut
 *      otomatis dialihkan ke `/pos`.
 * - `/pos` dan `/riwayat` dibungkus `RoleAwareLayout` karena bisa dibuka baik oleh
 *   Kasir maupun Owner dengan bilah navigasi bawah yang menyesuaikan rolenya.
 */
import type { FC } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthLayout, MobilePosLayout } from '@/components/templates';
import {
  LoginPage,
  PinLockPage,
  RequireAuth,
  RequireCashSession,
  RequireRole,
  RoleAwareLayout,
  RoleHomeRedirect,
  SetupPinPage,
  UserManagementPage,
} from '@/features/auth';
import { CloseDayPage } from '@/features/cash-session/CloseDayPage';
import { OpenCashierPage } from '@/features/cash-session/OpenCashierPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { PosPage } from '@/features/pos/PosPage';
import { ProductCatalogPage } from '@/features/products/ProductCatalogPage';
import { ManageHubPage } from '@/features/settings/ManageHubPage';
import { PaymentSettingsPage } from '@/features/settings/PaymentSettingsPage';
import { StoreReceiptSettingsPage } from '@/features/settings/StoreReceiptSettingsPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

export const AppRouter: FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rute Autentikasi & Kunci PIN Lokal (Tanpa TopBar / BottomNav) */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/setup-pin" element={<SetupPinPage />} />
          <Route path="/pin" element={<PinLockPage />} />
        </Route>

        {/* Seluruh Rute Operasional Wajib Lolos Verifikasi Auth/PIN */}
        <Route element={<RequireAuth />}>
          <Route path="/" element={<RoleHomeRedirect />} />

          {/* Rute Layar Penuh Setelah Terautentikasi */}
          <Route element={<AuthLayout />}>
            <Route path="/buka-kasir" element={<OpenCashierPage />} />
          </Route>

          {/* Rute Bersama (Kasir & Owner, Navigasi Bawah Menyesuaikan Role) */}
          <Route element={<RoleAwareLayout />}>
            <Route element={<RequireCashSession />}>
              <Route path="/pos" element={<PosPage />} />
            </Route>
            <Route path="/riwayat" element={<TransactionsPage />} />
          </Route>

          {/* Rute Operasional Harian Kasir */}
          <Route element={<MobilePosLayout />}>
            <Route element={<RequireCashSession />}>
              <Route path="/stok" element={<InventoryPage />} />
            </Route>
            <Route path="/tutup-hari" element={<CloseDayPage />} />
          </Route>

          {/* Rute Eksklusif Owner (Ditolak jika diakses akun Kasir) */}
          <Route element={<RequireRole allowedRoles={['owner']} />}>
            <Route element={<RoleAwareLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/kelola" element={<ManageHubPage />} />
              <Route path="/kelola/products" element={<ProductCatalogPage />} />
              <Route path="/kelola/payment" element={<PaymentSettingsPage />} />
              <Route path="/kelola/store" element={<StoreReceiptSettingsPage />} />
              <Route path="/kelola/users" element={<UserManagementPage />} />
            </Route>
          </Route>
        </Route>

        {/* Fallback untuk URL tidak dikenal */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
