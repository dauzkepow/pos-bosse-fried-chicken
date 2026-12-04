/**
 * Integration Test: Akurasi Analitik Dashboard Owner (`src/features/dashboard/__tests__/dashboardAnalytics.test.ts`).
 *
 * Memverifikasi rumus resmi PRD Bab 6.2 & FR-08:
 * - Omzet Kotor = total transaksi `completed` (mengabaikan transaksi `voided`).
 * - Pemisahan Cash vs QRIS vs Transfer tepat 100%.
 * - Kas Bersih = `Omzet Kotor - Total Pengeluaran Harian`.
 * - Ranking Menu Terlaris mengurutkan produk berdasarkan qty terjual tertinggi.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import {
  addCashExpenseOfflineFirst,
  openCashSessionOfflineFirst,
} from '@/features/cash-session/cashSessionService';
import { getOwnerDashboardMetrics } from '@/features/dashboard/dashboardService';
import { checkoutPosTransaction } from '@/features/pos/posService';
import { voidTransactionOwnerOnly } from '@/features/transactions/transactionService';
import { getWibBusinessDate } from '@/lib/date';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_dash_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('Dashboard Owner Analytics (Phase 9)', () => {
  it('menghitung Omzet Kotor, Pengeluaran, Kas Bersih, Metode Bayar, & Menu Terlaris dengan mengecualikan Void', async () => {
    const testDb = createTestDb('kpi');
    await seedLocalDatabaseIfEmpty(testDb);

    const now = new Date('2026-12-05T10:00:00+07:00');
    const todayWib = getWibBusinessDate(now);

    const { session } = await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 10,
          [SEED_IDS.products.tepong]: 10,
          [SEED_IDS.products.nasiPutih]: 10,
        },
        now,
      },
      testDb
    );

    // Tx 1 (Cash): 2x Dada Geprek + Nasi (36.000) + 1x Es Teh (3.000) = 39.000
    await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: '1',
            productId: SEED_IDS.products.dadaGeprekNasi,
            name: 'Dada Geprek + Nasi',
            unitPrice: 18000,
            quantity: 2,
            notes: 'Level 3',
          },
          {
            lineId: '2',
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
        cashierId: 'kasir-1',
        cashierName: 'Siti',
        now,
      },
      testDb
    );

    // Tx 2 (QRIS): 1x Tepong Original + Nasi = 15.000
    await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: '3',
            productId: SEED_IDS.products.tepongOriginalNasi,
            name: 'Tepong Original + Nasi',
            unitPrice: 15000,
            quantity: 1,
            notes: '',
          },
        ],
        paymentMethod: 'qris',
        amountPaid: 15000,
        sessionId: session.id,
        cashierId: 'kasir-1',
        cashierName: 'Siti',
        now,
      },
      testDb
    );

    // Tx 3 (Transfer): 1x Dada (12.000) -> lalu di-VOID oleh Owner (tidak boleh masuk omzet!)
    const tx3 = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: '4',
            productId: SEED_IDS.products.dada,
            name: 'Dada',
            unitPrice: 12000,
            quantity: 1,
            notes: '',
          },
        ],
        paymentMethod: 'transfer',
        amountPaid: 12000,
        sessionId: session.id,
        cashierId: 'kasir-1',
        cashierName: 'Siti',
        now,
      },
      testDb
    );

    await voidTransactionOwnerOnly(
      {
        transactionId: tx3.transaction.id,
        reason: 'Batal transfer',
        restoreStock: true,
        actor: { user_id: 'owner-1', role: 'owner' },
        now,
      },
      testDb
    );

    // Pengeluaran Gas LPG Rp 22.000 (created_at perlu berada di hari WIB yg sama;
    // addCashExpenseOfflineFirst memakai new Date(), jadi kita put langsung untuk presisi tanggal test)
    await testDb.cash_expenses.put({
      id: 'exp-gas-1',
      session_id: session.id,
      item_name: 'Gas LPG',
      amount: 22000,
      notes: null,
      created_by: 'kasir-1',
      created_at: now.toISOString(),
      sync_status: 'pending',
    });

    const metrics = await getOwnerDashboardMetrics(
      { startDate: todayWib, endDate: todayWib, now },
      testDb
    );

    expect(metrics.grossRevenue).toBe(54000); // 39.000 + 15.000 (Tx3 Void diabaikan!)
    expect(metrics.totalExpenses).toBe(22000);
    expect(metrics.netCash).toBe(32000); // 54.000 - 22.000
    expect(metrics.completedCount).toBe(2);
    expect(metrics.voidedCount).toBe(1);
    expect(metrics.totalItemsSold).toBe(4); // 2 + 1 + 1

    expect(metrics.paymentBreakdown.cash.amount).toBe(39000);
    expect(metrics.paymentBreakdown.qris.amount).toBe(15000);
    expect(metrics.paymentBreakdown.transfer.amount).toBe(0);

    // Menu Terlaris #1 harus Dada Geprek + Nasi (qty 2)
    expect(metrics.topProducts[0].name).toBe('Dada Geprek + Nasi');
    expect(metrics.topProducts[0].qtySold).toBe(2);
    expect(addCashExpenseOfflineFirst).toBeDefined();
  });
});
