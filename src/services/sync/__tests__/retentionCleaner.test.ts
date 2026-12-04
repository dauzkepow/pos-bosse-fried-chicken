/**
 * Unit Test: Pembersih Retensi 14 Hari (`src/services/sync/__tests__/retentionCleaner.test.ts`).
 *
 * Menguji aturan mutlak PRD Bab 11:
 * 1. Transaksi, item nota, pengeluaran, & mutasi stok berstatus `'synced'` berusia `> 14 hari`
 *    wajib DIHAPUS dari IndexedDB HP.
 * 2. Data berstatus `'synced'` berusia `<= 14 hari` wajib DIPERTAHANKAN (untuk cetak ulang & riwayat offline).
 * 3. Data berstatus `'pending'` atau `'failed'` berusia `> 14 hari` (misal 30 hari) **DILARANG KERAS**
 *    dihapus agar tidak ada data penjualan yang hilang sebelum tersinkron ke cloud.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS } from '@/db/seed';
import { runRetentionCleanup } from '@/services/sync/retentionCleaner';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_retention_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('RetentionCleaner 14 Hari (Phase 8)', () => {
  it('menghapus data synced > 14 hari dan melindungi penuh seluruh item pending/recent', async () => {
    const testDb = createTestDb('14d');
    const now = new Date('2026-12-20T12:00:00.000Z');
    const old20DaysIso = new Date(
      now.getTime() - 20 * 86_400_000
    ).toISOString();
    const recent5DaysIso = new Date(
      now.getTime() - 5 * 86_400_000
    ).toISOString();

    // 1. Transaksi LAMA (20 hari) & SYNCED -> harus terhapus
    await testDb.transactions.put({
      id: 'tx-old-synced',
      transaction_code: 'BFC-20261130-0001',
      session_id: 'sess-1',
      cashier_id: 'kasir-1',
      cashier_name_snapshot: 'Kasir',
      total_amount: 12000,
      payment_method: 'cash',
      amount_paid: 12000,
      change_amount: 0,
      status: 'completed',
      voided_by: null,
      voided_at: null,
      void_reason: null,
      restore_stock_on_void: null,
      created_at: old20DaysIso,
      sync_status: 'synced',
    });
    await testDb.transaction_items.put({
      id: 'item-old-synced',
      transaction_id: 'tx-old-synced',
      product_id: SEED_IDS.products.dada,
      product_name_snapshot: 'Dada',
      unit_price_snapshot: 12000,
      quantity: 1,
      subtotal: 12000,
      notes: null,
    });

    // 2. Transaksi LAMA (20 hari) tapi masih PENDING -> WAJIB DIPERTAHANKAN!
    await testDb.transactions.put({
      id: 'tx-old-pending',
      transaction_code: 'BFC-20261130-0002',
      session_id: 'sess-1',
      cashier_id: 'kasir-1',
      cashier_name_snapshot: 'Kasir',
      total_amount: 15000,
      payment_method: 'qris',
      amount_paid: 15000,
      change_amount: 0,
      status: 'completed',
      voided_by: null,
      voided_at: null,
      void_reason: null,
      restore_stock_on_void: null,
      created_at: old20DaysIso,
      sync_status: 'pending',
    });
    await testDb.transaction_items.put({
      id: 'item-old-pending',
      transaction_id: 'tx-old-pending',
      product_id: SEED_IDS.products.tepong,
      product_name_snapshot: 'Tepong',
      unit_price_snapshot: 15000,
      quantity: 1,
      subtotal: 15000,
      notes: null,
    });

    // 3. Transaksi BARU (5 hari) & SYNCED -> harus dipertahankan (<= 14 hari)
    await testDb.transactions.put({
      id: 'tx-recent-synced',
      transaction_code: 'BFC-20261215-0001',
      session_id: 'sess-2',
      cashier_id: 'kasir-1',
      cashier_name_snapshot: 'Kasir',
      total_amount: 18000,
      payment_method: 'cash',
      amount_paid: 20000,
      change_amount: 2000,
      status: 'completed',
      voided_by: null,
      voided_at: null,
      void_reason: null,
      restore_stock_on_void: null,
      created_at: recent5DaysIso,
      sync_status: 'synced',
    });

    // 4. Pengeluaran & Mutasi lama (synced vs pending)
    await testDb.cash_expenses.bulkPut([
      {
        id: 'exp-old-synced',
        session_id: 'sess-1',
        item_name: 'Es Batu',
        amount: 5000,
        notes: null,
        created_by: 'kasir-1',
        created_at: old20DaysIso,
        sync_status: 'synced',
      },
      {
        id: 'exp-old-pending',
        session_id: 'sess-1',
        item_name: 'Gas LPG',
        amount: 22000,
        notes: null,
        created_by: 'kasir-1',
        created_at: old20DaysIso,
        sync_status: 'pending',
      },
    ]);

    await testDb.stock_movements.bulkPut([
      {
        id: 'mov-old-synced',
        product_id: SEED_IDS.products.dada,
        session_id: 'sess-1',
        movement_type: 'sale_out',
        close_status: null,
        qty_delta: -1,
        reference_id: 'tx-old-synced',
        notes: null,
        created_by: 'kasir-1',
        created_at: old20DaysIso,
        sync_status: 'synced',
      },
      {
        id: 'mov-old-pending',
        product_id: SEED_IDS.products.tepong,
        session_id: 'sess-1',
        movement_type: 'sale_out',
        close_status: null,
        qty_delta: -1,
        reference_id: 'tx-old-pending',
        notes: null,
        created_by: 'kasir-1',
        created_at: old20DaysIso,
        sync_status: 'pending',
      },
    ]);

    const result = await runRetentionCleanup(testDb, now, 14);

    expect(result.deletedTransactions).toBe(1);
    expect(result.deletedTransactionItems).toBe(1);
    expect(result.deletedExpenses).toBe(1);
    expect(result.deletedMovements).toBe(1);
    expect(result.protectedPendingCount).toBe(3); // tx + exp + mov pending

    expect(await testDb.transactions.get('tx-old-synced')).toBeUndefined();
    expect(await testDb.transaction_items.get('item-old-synced')).toBeUndefined();
    expect(await testDb.transactions.get('tx-old-pending')).toBeDefined();
    expect(await testDb.transaction_items.get('item-old-pending')).toBeDefined();
    expect(await testDb.transactions.get('tx-recent-synced')).toBeDefined();
    expect(await testDb.cash_expenses.get('exp-old-pending')).toBeDefined();
    expect(await testDb.stock_movements.get('mov-old-pending')).toBeDefined();
  });
});
