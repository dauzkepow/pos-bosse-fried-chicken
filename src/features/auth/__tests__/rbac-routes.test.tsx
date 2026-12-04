/**
 * Component & RBAC Route Guard Test (`src/features/auth/__tests__/rbac-routes.test.tsx`).
 *
 * Memastikan:
 * 1. `PinLockPage` menampilkan status terkunci saat `failed_attempts === 5`
 *    dan menyembunyikan keypad numerik.
 * 2. `RequireRole`: akun `kasir` ditolak & diarahkan ke `/pos` jika mencoba membuka
 *    `/dashboard` atau `/kelola/users`, sedangkan `owner` diizinkan masuk.
 */
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  PinLockPage,
  RequireAuth,
  RequireRole,
} from '@/features/auth';
import { useAuthStore } from '@/stores/useAuthStore';

beforeEach(() => {
  useAuthStore.setState({
    status: 'authenticated',
    user: {
      user_id: 'u-kasir',
      full_name: 'Rina',
      username: 'rina_kasir',
      role: 'kasir',
    },
    localAuth: {
      user_id: 'u-kasir',
      full_name: 'Rina',
      username: 'rina_kasir',
      role: 'kasir',
      pin_hash: 'abcd',
      pin_salt: '1234',
      failed_attempts: 0,
      is_locked: false,
      last_online_login_at: '2026-12-03T06:00:00.000Z',
    },
    storageHealth: {
      supported: true,
      persisted: true,
      usageBytes: 1024,
      quotaBytes: 500_000_000,
      usagePercent: 1,
      isNearLimit: false,
      isIncognitoLikely: false,
    },
  });
});

describe('PinLockPage & RBAC Route Guards', () => {
  it('PinLockPage menyembunyikan keypad dan menampilkan tombol Login Ulang Online saat terkunci 5x', () => {
    useAuthStore.setState({
      status: 'locked',
      localAuth: {
        user_id: 'u-kasir',
        full_name: 'Rina',
        username: 'rina_kasir',
        role: 'kasir',
        pin_hash: 'abcd',
        pin_salt: '1234',
        failed_attempts: 5,
        is_locked: true,
        last_online_login_at: '2026-12-03T06:00:00.000Z',
      },
    });

    render(
      <MemoryRouter initialEntries={['/pin']}>
        <Routes>
          <Route path="/pin" element={<PinLockPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Akses PIN Lokal Terkunci')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Login Ulang Online' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Keypad angka PIN' })
    ).not.toBeInTheDocument();
  });

  it('menolak role kasir mengakses rute Owner (/kelola/users, /kelola/products, /kelola/payment) dan mengarahkannya ke /pos', () => {
    for (const ownerPath of ['/kelola/users', '/kelola/products', '/kelola/payment']) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[ownerPath]}>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/pos" element={<div>Halaman Kasir POS</div>} />
              <Route element={<RequireRole allowedRoles={['owner']} />}>
                <Route path="/kelola/users" element={<div>Manajemen User Owner</div>} />
                <Route path="/kelola/products" element={<div>Katalog Produk Owner</div>} />
                <Route path="/kelola/payment" element={<div>Pengaturan Payment Owner</div>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Halaman Kasir POS')).toBeInTheDocument();
      expect(screen.queryByText('Manajemen User Owner')).not.toBeInTheDocument();
      expect(screen.queryByText('Katalog Produk Owner')).not.toBeInTheDocument();
      expect(screen.queryByText('Pengaturan Payment Owner')).not.toBeInTheDocument();
      unmount();
    }
  });

  it('mengizinkan role owner mengakses rute /kelola/users', () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: {
        user_id: 'u-owner',
        full_name: 'Pak Hendra',
        username: 'hendra_owner',
        role: 'owner',
      },
    });

    render(
      <MemoryRouter initialEntries={['/kelola/users']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/pos" element={<div>Halaman Kasir POS</div>} />
            <Route element={<RequireRole allowedRoles={['owner']} />}>
              <Route path="/kelola/users" element={<div>Manajemen User Owner</div>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Manajemen User Owner')).toBeInTheDocument();
  });
});
