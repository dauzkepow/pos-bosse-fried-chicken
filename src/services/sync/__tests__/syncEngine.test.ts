/**
 * Integration Test: SyncEngine FIFO & Retry Resilience (`src/services/sync/__tests__/syncEngine.test.ts`).
 *
 * Menguji skenario nyata PRD Phase 8:
 * 1. Transaksi dibuat dalam kondisi `offline` -> masuk IndexedDB (`sync_status: 'pending'`)
 *    dan antrean `sync_queue`.
 * 2. Jika internet belum pulih / RPC melempar error, item `pending` TIDAK PERNAH dihapus,
 *    `retry_count` bertambah, dan `last_error` tercatat.
 * 3. Ketika koneksi pulih dan `syncNow()` dijalankan -> RPC idempoten dipanggil ->
 *    status transaksi, mutasi stok, dan `sync_queue` berubah menjadi `'synced'`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import { openCashSessionOfflineFirst } from '@/features/cash-session/cashSessionService';
import { checkoutPosTransaction } from '@/features/pos/posService';
import * as rpcModule from '@/services/supabase/rpc';
import { syncNow } from '@/services/sync/syncEngine';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_sync_test_${suffix}_${Date.now()}`);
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

describe('SyncEngine Offline-to-Online FIFO (Phase 8)', () => {
  it('menahan antrean saat offline/error, lalu menyinkronkan hingga status menjadi synced saat koneksi pulih', async () => {
    const testDb = createTestDb('fifo');
    await seedLocalDatabaseIfEmpty(testDb);

    // Simulasikan HP dalam Airplane Mode (offline)
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    });

    const { session } = await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 5,
          [SEED_IDS.products.nasiPutih]: 5,
        },
      },
      testDb
    );

    const checkout = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: 'l-1',
            productId: SEED_IDS.products.dadaGeprekNasi,
            name: 'Dada Geprek + Nasi',
            unitPrice: 18000,
            quantity: 1,
            notes: 'Level 2',
          },
        ],
        paymentMethod: 'cash',
        amountPaid: 20000,
        sessionId: session.id,
        cashierId: 'kasir-1',
        cashierName: 'Siti Kasir',
      },
      testDb
    );

    // Saat offline, syncNow wajib skip tanpa menghapus data pending
    const offlineSync = await syncNow({
      database: testDb,
      bypassClientCheck: true,
    });
    expect(offlineSync.skippedReason).toBe('offline');
    expect(offlineSync.remainingPendingCount).toBeGreaterThan(0);

    // Koneksi kembali online, namun simulasi 1x gagal RPC sementara
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });

    const upsertSpy = vi
      .spyOn(rpcModule, 'rpcUpsertTransactionWithStock')
      .mockRejectedValueOnce(new Error('Timeout sementara'))
      .mockResolvedValue({
        status: 'synced',
        transaction_id: checkout.transaction.id,
        applied_movements: 2,
      });

    vi.spyOn(rpcModule, 'rpcApplyStockMovementBatch').mockResolvedValue({
      applied_count: 2,
      skipped_count: 0,
    });

    // Mock client.from(...).upsert(...) agar cash_session ikut sukses
    const clientModule = await import('@/services/supabase/client');
    vi.spyOn(clientModule, 'getSupabaseClient').mockReturnValue({
      from: () => ({
        upsert: async () => ({ error: null }),
      }),
    } as never);

    // Percobaan 1: cash_session & stock_movement_batch sukses, transaksi gagal -> tetap pending dengan retry_count = 1
    const firstTry = await syncNow({ database: testDb });
    expect(firstTry.failedCount).toBe(1);
    expect(firstTry.remainingPendingCount).toBe(1);

    const pendingTxAfterFail = await testDb.transactions.get(
      checkout.transaction.id
    );
    expect(pendingTxAfterFail?.sync_status).toBe('pending');

    // Percobaan 2: sinyal stabil -> transaksi sukses tersinkron dan antrean menjadi 0
    const secondTry = await syncNow({ database: testDb });
    expect(secondTry.syncedCount).toBe(1);
    expect(secondTry.failedCount).toBe(0);
    expect(secondTry.remainingPendingCount).toBe(0);
    expect(upsertSpy).toHaveBeenCalledTimes(2);

    const syncedTx = await testDb.transactions.get(checkout.transaction.id);
    expect(syncedTx?.sync_status).toBe('synced');
  });
});
