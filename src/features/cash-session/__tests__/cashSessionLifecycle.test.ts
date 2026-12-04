/**
 * Integration Test: Siklus Penuh Operasional Harian 06.00 – 21.00 WIB (`src/features/cash-session/__tests__/cashSessionLifecycle.test.ts`).
 *
 * Menguji seluruh aturan bisnis PRD Phase 5 di dalam `fake-indexeddb`:
 * 1. Guard wajib tutup sesi kemarin (`needs_close_previous`) memblokir buka kasir hari ini.
 * 2. Buka Kasir Pagi: modal kembalian + stok awal 9 item matang (`open_initial`) tanpa
 *    mengubah stok carry-over saus cup 25ml (`Saos Keju = 12`).
 * 3. Tambah Stok Harian (`addDailyRestockOfflineFirst` -> `restock_in`) + alert stok `<= 3`.
 * 4. Rumus Kas Laci (`openingCash + cashSales - expenses`): transaksi QRIS dan transaksi
 *    `voided` wajib diabaikan dari hitungan uang tunai laci!
 * 5. Tutup Hari (21.00 WIB):
 *    - Wajib isi catatan bila terdapat selisih kas laci.
 *    - Catat rincian fisik (`sisa_matang`, `dibuang`, `selisih` otomatis) -> total delta = `-current_stock`.
 *    - Reset 9 item matang ke `0`, sedangkan 3 saus cup 25ml TIDAK ter-reset (`carry-over` utuh!).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import {
  addCashExpenseOfflineFirst,
  closeCashSessionOfflineFirst,
  evaluateCashSessionState,
  getSessionCashSummary,
  openCashSessionOfflineFirst,
} from '@/features/cash-session/cashSessionService';
import {
  addDailyRestockOfflineFirst,
  getTrackedInventoryProducts,
} from '@/features/inventory/inventoryService';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_cash_cycle_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('Siklus Operasional Harian BFC (06.00 - 21.00 WIB)', () => {
  it('memblokir buka kasir jika sesi kemarin belum ditutup dan memvalidasi siklus penuh hari ini', async () => {
    const testDb = createTestDb('full_day');
    await seedLocalDatabaseIfEmpty(testDb);

    const kasirId = 'u-kasir-rina';
    const yesterday = new Date('2026-12-04T08:00:00+07:00');
    const today = new Date('2026-12-05T06:05:00+07:00');

    // 1. Sesi kemarin terbuka & belum ditutup
    const yesterdayOpen = await openCashSessionOfflineFirst(
      {
        openingCash: 150_000,
        initialStocks: { [SEED_IDS.products.dada]: 4 },
        openedBy: kasirId,
        now: yesterday,
      },
      testDb
    );

    const evalStale = await evaluateCashSessionState(testDb, today);
    expect(evalStale.phase).toBe('needs_close_previous');
    expect(evalStale.staleSession?.id).toBe(yesterdayOpen.session.id);

    // Mencoba buka kasir hari ini sebelum tutup sesi kemarin -> wajib ditolak!
    await expect(
      openCashSessionOfflineFirst(
        {
          openingCash: 200_000,
          initialStocks: {},
          openedBy: kasirId,
          now: today,
        },
        testDb
      )
    ).rejects.toThrow(/belum ditutup/i);

    // Tutup sesi kemarin (uang aktual cocok Rp 150.000)
    await closeCashSessionOfflineFirst(
      {
        sessionId: yesterdayOpen.session.id,
        closedBy: kasirId,
        stockCounts: [
          {
            productId: SEED_IDS.products.dada,
            sisa_matang: 4,
            dibawa_pulang: 0,
            dibuang: 0,
            rusak: 0,
          },
        ],
        actualClosingCash: 150_000,
        now: yesterday,
      },
      testDb
    );
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(0);

    // 2. Siapkan saldo carry-over Saos Keju = 12 cup sebelum Buka Kasir Hari Ini
    await testDb.products.update(SEED_IDS.products.saosKeju, { current_stock: 12 });

    const evalToday = await evaluateCashSessionState(testDb, today);
    expect(evalToday.phase).toBe('needs_open_today');

    const todaySessionRes = await openCashSessionOfflineFirst(
      {
        openingCash: 200_000,
        initialStocks: {
          [SEED_IDS.products.dada]: 10,
          [SEED_IDS.products.sayap]: 2, // memicu low stock <= 3
          [SEED_IDS.products.nasiPutih]: 15,
        },
        openedBy: kasirId,
        now: today,
      },
      testDb
    );

    expect(todaySessionRes.session.business_date).toBe('2026-12-05');
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(10);
    expect((await testDb.products.get(SEED_IDS.products.saosKeju))?.current_stock).toBe(12);

    const invBeforeRestock = await getTrackedInventoryProducts(testDb);
    expect(invBeforeRestock.lowStockItems.map((p) => p.id)).toContain(
      SEED_IDS.products.sayap
    );

    // 3. Tambah Stok Harian (+5 Dada, +3 Saos Keju)
    await addDailyRestockOfflineFirst(
      {
        sessionId: todaySessionRes.session.id,
        userId: kasirId,
        additions: [
          { productId: SEED_IDS.products.dada, addQty: 5 },
          { productId: SEED_IDS.products.saosKeju, addQty: 3 },
        ],
      },
      testDb
    );
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(15);
    expect((await testDb.products.get(SEED_IDS.products.saosKeju))?.current_stock).toBe(15);

    // 4. Simulasi transaksi (Cash completed + QRIS completed + Cash voided) & pengeluaran laci
    await testDb.transactions.bulkPut([
      {
        id: 'tx-cash-1',
        transaction_code: 'BFC-20261205-0001',
        session_id: todaySessionRes.session.id,
        cashier_id: kasirId,
        cashier_name_snapshot: 'Rina',
        total_amount: 72_000,
        payment_method: 'cash',
        amount_paid: 100_000,
        change_amount: 28_000,
        status: 'completed',
        voided_by: null,
        voided_at: null,
        void_reason: null,
        restore_stock_on_void: null,
        created_at: '2026-12-05T04:00:00.000Z',
        sync_status: 'pending',
      },
      {
        id: 'tx-qris-1',
        transaction_code: 'BFC-20261205-0002',
        session_id: todaySessionRes.session.id,
        cashier_id: kasirId,
        cashier_name_snapshot: 'Rina',
        total_amount: 35_000,
        payment_method: 'qris',
        amount_paid: 35_000,
        change_amount: 0,
        status: 'completed',
        voided_by: null,
        voided_at: null,
        void_reason: null,
        restore_stock_on_void: null,
        created_at: '2026-12-05T05:00:00.000Z',
        sync_status: 'pending',
      },
      {
        id: 'tx-void-cash',
        transaction_code: 'BFC-20261205-0003',
        session_id: todaySessionRes.session.id,
        cashier_id: kasirId,
        cashier_name_snapshot: 'Rina',
        total_amount: 18_000,
        payment_method: 'cash',
        amount_paid: 20_000,
        change_amount: 2_000,
        status: 'voided',
        voided_by: 'u-owner',
        voided_at: '2026-12-05T05:10:00.000Z',
        void_reason: 'Salah ketik',
        restore_stock_on_void: true,
        created_at: '2026-12-05T05:05:00.000Z',
        sync_status: 'pending',
      },
    ]);

    await addCashExpenseOfflineFirst(
      {
        sessionId: todaySessionRes.session.id,
        itemName: 'Gas LPG 3kg',
        amount: 22_000,
        createdBy: kasirId,
      },
      testDb
    );
    await addCashExpenseOfflineFirst(
      {
        sessionId: todaySessionRes.session.id,
        itemName: 'Es Batu Kristal',
        amount: 10_000,
        createdBy: kasirId,
      },
      testDb
    );

    const summary = await getSessionCashSummary(todaySessionRes.session.id, testDb);
    // 200.000 + 72.000 (QRIS 35k & Void 18k diabaikan) - 32.000 = 240.000
    expect(summary.cashSalesTotal).toBe(72_000);
    expect(summary.totalExpenses).toBe(32_000);
    expect(summary.expectedDrawerCash).toBe(240_000);

    // 5. Tutup Hari: wajib ditolak jika ada selisih kas tanpa catatan
    await expect(
      closeCashSessionOfflineFirst(
        {
          sessionId: todaySessionRes.session.id,
          closedBy: kasirId,
          stockCounts: [],
          actualClosingCash: 235_000,
          notes: '',
        },
        testDb
      )
    ).rejects.toThrow(/wajib diisi/i);

    // Tutup Hari valid dengan rincian fisik Dada (2 matang + 1 dibuang, 12 otomatis tercatat sebagai selisih)
    const closedRes = await closeCashSessionOfflineFirst(
      {
        sessionId: todaySessionRes.session.id,
        closedBy: kasirId,
        stockCounts: [
          {
            productId: SEED_IDS.products.dada,
            sisa_matang: 2,
            dibawa_pulang: 0,
            dibuang: 1,
            rusak: 0,
          },
        ],
        actualClosingCash: 235_000,
        notes: 'Kurang Rp 5.000 uang receh',
        now: new Date('2026-12-05T21:00:00+07:00'),
      },
      testDb
    );

    expect(closedRes.session.status).toBe('closed');
    expect(closedRes.session.cash_difference).toBe(-5_000);

    // Verifikasi semua item matang harian reset ke 0, sedangkan Saos Keju tetap 15 (Carry-Over!)
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(0);
    expect((await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock).toBe(0);
    expect((await testDb.products.get(SEED_IDS.products.sayap))?.current_stock).toBe(0);
    expect((await testDb.products.get(SEED_IDS.products.saosKeju))?.current_stock).toBe(15);

    const dadaCloseMovs = closedRes.movements.filter(
      (m) => m.product_id === SEED_IDS.products.dada && m.movement_type === 'close_reset'
    );
    expect(dadaCloseMovs.map((m) => m.close_status)).toEqual([
      'sisa_matang',
      'dibuang',
      'selisih',
    ]);
    const totalDadaDelta = dadaCloseMovs.reduce((s, m) => s + m.qty_delta, 0);
    expect(totalDadaDelta).toBe(-15);
  });
});
