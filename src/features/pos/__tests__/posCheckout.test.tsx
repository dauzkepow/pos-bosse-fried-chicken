/**
 * Integration Test UI: Kasir POS, Reservasi Paket, Catatan Pedas, & Checkout Cash/QRIS (`src/features/pos/__tests__/posCheckout.test.tsx`).
 *
 * Menguji alur transaksi lengkap pada layar `<PosPage />`:
 * 1. Buka sesi kasir + atur stok `Dada = 1`, `Nasi Putih = 2`.
 * 2. Ketuk `Dada` satuan -> `Dada Geprek + Nasi` otomatis terkunci (`disabled`).
 * 3. Buka panel keranjang -> tambahkan chip `Level 3` + `Sambal Pisah` -> bayar Cash Rp 20.000 ->
 *    tampil kembalian Rp 8.000 + `<ReceiptPreview />` + stok `Dada` terpotong menjadi `0` + masuk `sync_queue`.
 * 4. Transaksi kedua pakai `Tepong Original + Nasi` (stok `Tepong = 3`, `Nasi = 2`) dengan metode `QRIS` ->
 *    memotong `1x Tepong` & `1x Nasi Putih` secara atomik.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import { openCashSessionOfflineFirst } from '@/features/cash-session/cashSessionService';
import { PosPage } from '@/features/pos/PosPage';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCartStore } from '@/stores/useCartStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

describe('PosPage End-to-End Flow (Phase 6)', () => {
  beforeEach(async () => {
    await Promise.all([
      db.transactions.clear(),
      db.transaction_items.clear(),
      db.stock_movements.clear(),
      db.cash_sessions.clear(),
      db.cash_expenses.clear(),
      db.sync_queue.clear(),
      db.products.clear(),
      db.categories.clear(),
      db.product_bundle_items.clear(),
      db.store_settings.clear(),
    ]);

    await seedLocalDatabaseIfEmpty(db);
    useCartStore.getState().clearCart();

    await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-test-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 1,
          [SEED_IDS.products.tepong]: 3,
          [SEED_IDS.products.nasiPutih]: 2,
        },
      },
      db
    );

    useAuthStore.setState({
      status: 'authenticated',
      user: {
        user_id: 'kasir-test-1',
        full_name: 'Siti Kasir',
        username: 'kasir1',
        role: 'kasir',
      },
    });
    await useCashSessionStore.getState().refreshSessionState(db);
  });

  it('mengunci paket saat stok Dada = 1 masuk keranjang, lalu menyelesaikan checkout Cash & potong stok atomik', async () => {
    render(
      <MemoryRouter>
        <PosPage />
      </MemoryRouter>
    );

    const dadaBtn = await screen.findByRole('button', { name: 'Tambah Dada' });
    const dadaGeprekBtn = screen.getByRole('button', {
      name: 'Tambah Dada Geprek + Nasi',
    });

    expect(dadaBtn).toBeEnabled();
    expect(dadaGeprekBtn).toBeEnabled();

    // Pilih 1x Dada satuan
    fireEvent.click(dadaBtn);

    // Dada & seluruh paket Dada harus langsung terkunci
    expect(dadaBtn).toBeDisabled();
    expect(dadaGeprekBtn).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Tambah Dada Original + Nasi' })
    ).toBeDisabled();

    // Buka Bottom Sheet Keranjang
    fireEvent.click(
      screen.getByRole('button', { name: 'Buka keranjang pembayaran' })
    );

    // Tambahkan catatan cepat Level 3 & Sambal Pisah
    fireEvent.click(screen.getByRole('button', { name: 'Catatan Pedas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Level 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sambal Pisah' }));

    // Lanjut ke Pembayaran
    fireEvent.click(screen.getByRole('button', { name: /Lanjut Pembayaran/i }));

    // Pilih pecahan cepat Rp 20.000 (belanja Rp 12.000 -> kembalian Rp 8.000)
    fireEvent.click(screen.getByRole('button', { name: 'Rp 20.000' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Selesaikan Transaksi/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/Pembayaran CASH Lunas/i)).toBeInTheDocument();
    });

    // Pastikan catatan pedas ikut tampil di struk digital
    expect(screen.getByText(/Level 3, Sambal Pisah/i)).toBeInTheDocument();

    // Pastikan DB lokal terupdate atomik
    const dadaDb = await db.products.get(SEED_IDS.products.dada);
    expect(dadaDb?.current_stock).toBe(0);

    const txRows = await db.transactions.toArray();
    expect(txRows).toHaveLength(1);
    expect(txRows[0].total_amount).toBe(12000);
    expect(txRows[0].amount_paid).toBe(20000);
    expect(txRows[0].change_amount).toBe(8000);
    expect(txRows[0].sync_status).toBe('pending');
  });

  it('menyelesaikan transaksi paket via QRIS dan memotong komponen Tepong + Nasi Putih otomatis', async () => {
    render(
      <MemoryRouter>
        <PosPage />
      </MemoryRouter>
    );

    const tepongOriBtn = await screen.findByRole('button', {
      name: 'Tambah Tepong Original + Nasi',
    });
    fireEvent.click(tepongOriBtn);

    fireEvent.click(
      screen.getByRole('button', { name: 'Buka keranjang pembayaran' })
    );
    fireEvent.click(screen.getByRole('button', { name: /Lanjut Pembayaran/i }));

    // Pindah ke tab QRIS
    fireEvent.click(screen.getByRole('tab', { name: /QRIS/i }));
    expect(screen.getByText(/Total Scan QRIS/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Selesaikan Transaksi/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/Pembayaran QRIS Lunas/i)).toBeInTheDocument();
    });

    const tepongDb = await db.products.get(SEED_IDS.products.tepong);
    const nasiDb = await db.products.get(SEED_IDS.products.nasiPutih);
    expect(tepongDb?.current_stock).toBe(2); // 3 - 1
    expect(nasiDb?.current_stock).toBe(1); // 2 - 1
  });
});
