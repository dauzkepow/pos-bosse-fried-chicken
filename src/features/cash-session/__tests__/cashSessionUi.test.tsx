/**
 * Component & UI Test: Layar Buka Kasir & Wizard Tutup Hari (`src/features/cash-session/__tests__/cashSessionUi.test.tsx`).
 *
 * Memastikan:
 * 1. `OpenCashierPage` menampilkan *blocking card* merah "Sesi Kemarin Belum Ditutup"
 *    ketika `phase === 'needs_close_previous'`.
 * 2. `CloseDayPage` menuntut pengisian catatan saat terdapat selisih kas laci dan
 *    menampilkan Dialog Konfirmasi 2 Langkah sebelum menutup hari.
 */
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import { CloseDayPage } from '@/features/cash-session/CloseDayPage';
import { OpenCashierPage } from '@/features/cash-session/OpenCashierPage';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

beforeEach(async () => {
  await db.cash_sessions.clear();
  await db.cash_expenses.clear();
  await db.transactions.clear();
  await db.stock_movements.clear();
  await db.sync_queue.clear();
  await seedLocalDatabaseIfEmpty(db);

  useAuthStore.setState({
    status: 'authenticated',
    user: {
      user_id: 'u-kasir',
      full_name: 'Rina',
      username: 'rina_kasir',
      role: 'kasir',
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('OpenCashierPage & CloseDayPage UI', () => {
  it('OpenCashierPage memblokir form saat sesi hari kemarin masih berstatus open', async () => {
    await db.cash_sessions.put({
      id: 'sess-kemarin',
      business_date: '2020-01-01',
      opened_by: 'u-kasir',
      opened_at: '2020-01-01T01:00:00.000Z',
      opening_cash: 100_000,
      closed_by: null,
      closed_at: null,
      expected_closing_cash: null,
      actual_closing_cash: null,
      cash_difference: null,
      status: 'open',
      notes: null,
      sync_status: 'pending',
    });

    await useCashSessionStore.getState().refreshSessionState(db);

    render(
      <MemoryRouter initialEntries={['/buka-kasir']}>
        <Routes>
          <Route path="/buka-kasir" element={<OpenCashierPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Sesi Kemarin Belum Ditutup')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Selesaikan Tutup Hari Kemarin' })
    ).toBeInTheDocument();
  });

  it('CloseDayPage memvalidasi catatan wajib saat selisih kas & menampilkan dialog konfirmasi 2 langkah', async () => {
    const user = userEvent.setup();

    await db.products.update(SEED_IDS.products.dada, { current_stock: 3 });
    await db.products.update(SEED_IDS.products.saosKeju, { current_stock: 8 });

    await db.cash_sessions.put({
      id: 'sess-hari-ini',
      business_date: '2026-12-05',
      opened_by: 'u-kasir',
      opened_at: '2026-12-05T00:00:00.000Z',
      opening_cash: 200_000,
      closed_by: null,
      closed_at: null,
      expected_closing_cash: null,
      actual_closing_cash: null,
      cash_difference: null,
      status: 'open',
      notes: null,
      sync_status: 'pending',
    });

    useCashSessionStore.setState({
      phase: 'open_today',
      businessDateToday: '2026-12-05',
      activeSession: await db.cash_sessions.get('sess-hari-ini') ?? null,
      staleSession: null,
    });
    // Hindari refresh menimpa business_date test jika tanggal sistem berbeda
    vi.spyOn(useCashSessionStore.getState(), 'refreshSessionState').mockResolvedValue();

    render(
      <MemoryRouter initialEntries={['/tutup-hari']}>
        <Routes>
          <Route path="/tutup-hari" element={<CloseDayPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Langkah 1 tampil: Dada (Sisa Sistem: 3) dan kartu Carry-Over Saos Keju (8 cup)
    expect(await screen.findByText('Dada')).toBeInTheDocument();
    expect(screen.getByText('8 cup')).toBeInTheDocument();

    // Lanjut ke Langkah 2 (Hitung Kas Laci)
    await user.click(
      screen.getByRole('button', { name: /Lanjut ke Hitung Kas Laci/i })
    );

    const cashInput = await screen.findByLabelText(
      /Uang Tunai Aktual Hasil Hitungan Laci/i
    );
    await user.type(cashInput, '195000');

    // Karena ada selisih -Rp 5.000 tanpa catatan, tombol Konfirmasi harus disabled
    const confirmBtn = screen.getByRole('button', {
      name: 'Konfirmasi Tutup Hari',
    });
    expect(confirmBtn).toBeDisabled();

    // Isi catatan wajib -> tombol aktif & klik membuka dialog konfirmasi 2 langkah
    await user.type(
      screen.getByLabelText(/Catatan Tutup Hari/i),
      'Receh kurang Rp 5.000'
    );
    await waitFor(() => expect(confirmBtn).toBeEnabled());

    await user.click(confirmBtn);
    expect(
      await screen.findByRole('alertdialog')
    ).toHaveTextContent(/Yakin Tutup Hari Sekarang\?/i);
  });
});
