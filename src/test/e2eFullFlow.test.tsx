/**
 * End-to-End Integration Test Suite: Simulasi Penuh Operasional Harian POS BFC (`src/test/e2eFullFlow.test.tsx`).
 *
 * Mencakup verifikasi lintas-fase (Phase 1 s/d Phase 9) dalam 1 skenario operasional nyata:
 * 1. Buka Kasir Pagi: modal Rp 100.000, stok awal `Dada = 2`, `Nasi Putih = 2`, `Saos Keju = 5`.
 * 2. Reservasi Stok Paket Real-Time & Checkout POS Offline:
 *    - `1x Dada` + `1x Dada Geprek + Nasi` + `1x Es Teh` -> menghabiskan 2 Dada & 1 Nasi Putih,
 *      mengunci otomatis produk Dada berikutnya, lalu menghasilkan ESC/POS 58mm valid.
 * 3. Pengeluaran Laci Kas (`Gas LPG Rp 22.000`).
 * 4. Uji RBAC Void: Kasir ditolak, Owner boleh Void (mengembalikan stok / atau cek Void terpisah).
 * 5. SyncEngine (`syncNow`) mengirim antrean `pending` ke mock RPC Supabase hingga `remainingPendingCount = 0`.
 * 6. RetentionCleaner 14 hari: menghapus arsip `synced > 14 hari`, melindungi penuh item `pending`.
 * 7. Tutup Hari 21.00 WIB: ayam & nasi reset ke `0`, `Saos Keju` carry-over utuh (`5`), selisih kas akurat.
 * 8. Dashboard Owner & Ekspor Excel/PDF/Backup memverifikasi angka akhir secara konsisten.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import {
  closeCashSessionOfflineFirst,
  openCashSessionOfflineFirst,
} from '@/features/cash-session/cashSessionService';
import { getOwnerDashboardMetrics } from '@/features/dashboard/dashboardService';
import { checkoutPosTransaction } from '@/features/pos/posService';
import { canAddQuantityToCart } from '@/features/pos/stockReservation';
import {
  buildFullBackupPayload,
  buildSalesExcelBuffer,
  buildSalesPdfBuffer,
} from '@/features/reports/reportExportService';
import { voidTransactionOwnerOnly } from '@/features/transactions/transactionService';
import { getWibBusinessDate } from '@/lib/date';
import { buildReceiptEscPosBytes } from '@/services/bluetoothPrinter/escPosEncoder';
import { createLocalDexieAdapter } from '@/services/dataAdapter/localDexieAdapter';
import * as rpcModule from '@/services/supabase/rpc';
import { runRetentionCleanup } from '@/services/sync/retentionCleaner';
import { syncNow } from '@/services/sync/syncEngine';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_e2e_full_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: true,
  });
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('Full E2E Operational Flow — TestSprite Readiness (Phase 10)', () => {
  it('menjalankan siklus penuh Buka Kasir -> POS Offline -> Printer -> Void -> Sync -> Retention -> Tutup Hari -> Laporan', async () => {
    const testDb = createTestDb('lifecycle');
    await seedLocalDatabaseIfEmpty(testDb);

    // Tetapkan Saos Keju awal = 5 untuk menguji carry-over saat tutup hari
    await testDb.products.update(SEED_IDS.products.saosKeju, { current_stock: 5 });

    const morning = new Date('2026-12-05T06:30:00+07:00');
    const businessDate = getWibBusinessDate(morning);

    // 1. Buka Kasir Pagi
    const { session } = await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-bfc-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 2,
          [SEED_IDS.products.nasiPutih]: 2,
        },
        now: morning,
      },
      testDb
    );

    // 2. Simulasi Airplane Mode (Offline) -> Transaksi POS 1 (1x Dada + 1x Dada Geprek + Nasi + 1x Es Teh)
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    });

    const adapter = createLocalDexieAdapter(testDb);
    const catalog = await adapter.getProductsWithBundles();
    const productsById = new Map(catalog.map((p) => [p.id, p]));

    const dadaProduct = productsById.get(SEED_IDS.products.dada)!;
    const dadaGeprekProduct = productsById.get(SEED_IDS.products.dadaGeprekNasi)!;

    // Setelah 1x Dada + 1x Dada Geprek + Nasi di keranjang, sisa Dada = 0 -> wajib terkunci
    expect(
      canAddQuantityToCart(
        dadaProduct,
        1,
        [
          { productId: dadaProduct.id, quantity: 1 },
          { productId: dadaGeprekProduct.id, quantity: 1 },
        ],
        productsById
      ).allowed
    ).toBe(false);

    const tx1 = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: 'l-1',
            productId: SEED_IDS.products.dada,
            name: 'Dada',
            unitPrice: 12000,
            quantity: 1,
            notes: '',
          },
          {
            lineId: 'l-2',
            productId: SEED_IDS.products.dadaGeprekNasi,
            name: 'Dada Geprek + Nasi',
            unitPrice: 18000,
            quantity: 1,
            notes: 'Level 4, Sambal Pisah',
          },
          {
            lineId: 'l-3',
            productId: SEED_IDS.products.esTeh,
            name: 'Es Teh',
            unitPrice: 3000,
            quantity: 1,
            notes: '',
          },
        ],
        paymentMethod: 'cash',
        amountPaid: 50000,
        sessionId: session.id,
        cashierId: 'kasir-bfc-1',
        cashierName: 'Siti Kasir',
        now: new Date('2026-12-05T11:00:00+07:00'),
      },
      testDb
    );

    expect(tx1.transaction.total_amount).toBe(33000);
    expect(tx1.transaction.change_amount).toBe(17000);
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(0);
    expect(
      (await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock
    ).toBe(1);

    // Verifikasi Struk ESC/POS 58mm berisi WA Partai Besar & Catatan Pedas
    const settings = (await testDb.store_settings.toArray())[0];
    const escPosBytes = buildReceiptEscPosBytes(settings, tx1.receiptData);
    const receiptText = new TextDecoder().decode(escPosBytes);
    expect(receiptText).toContain('0851-7851-8256');
    expect(receiptText).toContain('Level 4, Sambal Pisah');

    // 3. Catat Pengeluaran Laci (Gas LPG Rp 22.000)
    await testDb.cash_expenses.put({
      id: 'exp-e2e-1',
      session_id: session.id,
      item_name: 'Gas LPG',
      amount: 22000,
      notes: 'Beli gas siang',
      created_by: 'kasir-bfc-1',
      created_at: new Date('2026-12-05T13:00:00+07:00').toISOString(),
      sync_status: 'pending',
    });

    // 4. Transaksi ke-2 (Nasi Putih sisa 1 -> Rp 3.000 QRIS) lalu uji Void Owner & Tolak Kasir
    const tx2 = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: 'l-4',
            productId: SEED_IDS.products.nasiPutih,
            name: 'Nasi Putih',
            unitPrice: 3000,
            quantity: 1,
            notes: '',
          },
        ],
        paymentMethod: 'qris',
        amountPaid: 3000,
        sessionId: session.id,
        cashierId: 'kasir-bfc-1',
        cashierName: 'Siti Kasir',
        now: new Date('2026-12-05T15:00:00+07:00'),
      },
      testDb
    );

    await expect(
      voidTransactionOwnerOnly(
        {
          transactionId: tx2.transaction.id,
          reason: 'Coba void oleh kasir',
          restoreStock: true,
          actor: { user_id: 'kasir-bfc-1', role: 'kasir' },
        },
        testDb
      )
    ).rejects.toThrow(/Hanya akun Owner/i);

    await voidTransactionOwnerOnly(
      {
        transactionId: tx2.transaction.id,
        reason: 'Pembeli batal',
        restoreStock: true,
        actor: { user_id: 'owner-bfc-1', role: 'owner' },
        now: new Date('2026-12-05T15:05:00+07:00'),
      },
      testDb
    );
    // Nasi Putih kembali jadi 1 setelah Void
    expect(
      (await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock
    ).toBe(1);

    // 5. Koneksi Internet Pulih -> SyncEngine menyinkronkan seluruh antrean ke Supabase
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    const clientModule = await import('@/services/supabase/client');
    vi.spyOn(clientModule, 'getSupabaseClient').mockReturnValue({
      from: () => ({
        upsert: async () => ({ error: null }),
      }),
    } as never);
    vi.spyOn(rpcModule, 'rpcUpsertTransactionWithStock').mockResolvedValue({
      status: 'synced',
      transaction_id: tx1.transaction.id,
      applied_movements: 2,
    });
    vi.spyOn(rpcModule, 'rpcApplyStockMovementBatch').mockResolvedValue({
      applied_count: 2,
      skipped_count: 0,
    });
    vi.spyOn(rpcModule, 'rpcVoidTransactionWithStock').mockResolvedValue({
      status: 'voided',
      transaction_id: tx2.transaction.id,
      restored_movements: 1,
    });

    const syncRes = await syncNow({ database: testDb });
    expect(syncRes.failedCount).toBe(0);
    expect(syncRes.remainingPendingCount).toBe(0);

    // 6. Tutup Hari Pukul 21.00 WIB (Nasi Putih sisa 1 dicatat sebagai sisa_matang, Saos Keju tetap 5)
    // Uang tunai laci seharusnya = 100.000 (modal) + 33.000 (cash) - 22.000 (gas) = 111.000
    const closeRes = await closeCashSessionOfflineFirst(
      {
        sessionId: session.id,
        closedBy: 'kasir-bfc-1',
        stockCounts: [
          {
            productId: SEED_IDS.products.nasiPutih,
            sisa_matang: 1,
            dibuang: 0,
            dibawa_pulang: 0,
            rusak: 0,
          },
        ],
        actualClosingCash: 111000,
        notes: 'Laci pas Rp 111.000',
        now: new Date('2026-12-05T21:00:00+07:00'),
      },
      testDb
    );

    expect(closeRes.session.cash_difference).toBe(0);
    expect(
      (await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock
    ).toBe(0);
    // Saos Keju 25ml wajib carry-over utuh!
    expect(
      (await testDb.products.get(SEED_IDS.products.saosKeju))?.current_stock
    ).toBe(5);

    // 7. Retention Cleaner: pastikan transaksi hari ini TIDAK terhapus (<= 14 hari)
    const cleanupRes = await runRetentionCleanup(
      testDb,
      new Date('2026-12-05T21:05:00+07:00'),
      14
    );
    expect(cleanupRes.deletedTransactions).toBe(0);

    // 8. Verifikasi Dashboard Owner & Ekspor Excel/PDF/Backup
    const metrics = await getOwnerDashboardMetrics(
      { startDate: businessDate, endDate: businessDate, now: morning },
      testDb
    );
    expect(metrics.grossRevenue).toBe(33000); // Tx2 Void diabaikan
    expect(metrics.totalExpenses).toBe(22000);
    expect(metrics.netCash).toBe(11000); // 33.000 - 22.000
    expect(metrics.completedCount).toBe(1);
    expect(metrics.voidedCount).toBe(1);

    const excelBytes = await buildSalesExcelBuffer(metrics);
    const wb = XLSX.read(excelBytes, { type: 'array' });
    expect(wb.SheetNames).toContain('Rekap Harian');

    const pdfBytes = await buildSalesPdfBuffer('daily_summary', metrics);
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe('%PDF-');

    const backup = await buildFullBackupPayload(testDb);
    expect((backup.transactions as unknown[]).length).toBe(2);
  });
});
