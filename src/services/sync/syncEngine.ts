/**
 * Mesin Sinkronisasi Offline-First FIFO Terpadu (`src/services/sync/syncEngine.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 6.3, Bab 9 (Phase 8), & Bab 11.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Seluruh transaksi POS, Void Owner, mutasi stok delta, sesi kas, pengeluaran laci,
 *   kategori, produk (plus foto WebP), dan pengaturan toko dicatat lebih dulu ke `sync_queue`
 *   di IndexedDB dengan UUID unik.
 * - `SyncEngine` memakai **mutex tunggal (`activeSyncPromise`)** agar ke-4 pemicu sinkronisasi:
 *   1. Saat aplikasi pertama dibuka (*Initial Load*),
 *   2. Saat event `window.addEventListener('online')`,
 *   3. Saat kasir/owner menekan tombol manual **"Sinkronkan Sekarang"**,
 *   4. Interval latar belakang (20 detik) yang HANYA berjalan jika `pendingSyncCount > 0`
 *      dan layar aktif,
 *   tidak pernah mengirim antrean yang sama dua kali secara bersamaan.
 * - Jika 1 antrean gagal dikirim (misal sinyal putus di tengah jalan), item tetap bertahan
 *   dengan status `'pending'`, `retry_count` bertambah, dan **tidak pernah dihapus**.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import type {
  StockMovementRecord,
  SyncQueueRecord,
  TransactionItemRecord,
  TransactionRecord,
} from '@/db/types';
import {
  pushCashExpenseToCloud,
  pushCashSessionToCloud,
} from '@/features/cash-session/cashSessionService';
import {
  pushCategoryToCloud,
  pushProductToCloud,
} from '@/features/products/catalogService';
import { pushStoreSettingsToCloud } from '@/features/settings/settingsService';
import { getSupabaseClient } from '@/services/supabase/client';
import {
  rpcApplyStockMovementBatch,
  rpcUpsertTransactionWithStock,
  rpcVoidTransactionWithStock,
} from '@/services/supabase/rpc';
import { useNetworkStore } from '@/stores/useNetworkStore';

export const SYNC_INTERVAL_MS = 20_000;

export interface SyncCycleResult {
  syncedCount: number;
  failedCount: number;
  remainingPendingCount: number;
  skippedReason?: 'already_running' | 'offline' | 'no_supabase_client';
}

export interface SyncNowOptions {
  database?: BfcLocalDatabase;
  /** Khusus unit test agar RPC mock bisa diuji tanpa harus men-set env Supabase asli */
  bypassClientCheck?: boolean;
}

let activeSyncPromise: Promise<SyncCycleResult> | null = null;

async function processSingleQueueItem(
  item: SyncQueueRecord,
  database: BfcLocalDatabase
): Promise<void> {
  if (item.entity_type === 'transaction' && item.operation === 'upsert_transaction_with_stock') {
    const payload = item.payload as {
      transaction?: Omit<TransactionRecord, 'sync_status'>;
      items?: TransactionItemRecord[];
      movements?: Array<Omit<StockMovementRecord, 'sync_status'>>;
    };

    let txRecord = payload.transaction;
    if (!txRecord) {
      const row = await database.transactions.get(item.entity_id);
      if (row) {
        const { sync_status: _s, ...rest } = row;
        txRecord = rest;
      }
    }

    if (!txRecord) return;

    const txItems: TransactionItemRecord[] =
      payload.items ??
      (await database.transaction_items
        .where('transaction_id')
        .equals(txRecord.id)
        .toArray());

    const txMovements: Array<Omit<StockMovementRecord, 'sync_status'>> =
      payload.movements ??
      (
        await database.stock_movements
          .where('reference_id')
          .equals(txRecord.id)
          .toArray()
      ).map(({ sync_status: _s, ...rest }) => rest);

    await rpcUpsertTransactionWithStock(txRecord, txItems, txMovements);

    await database.transaction(
      'rw',
      [database.transactions, database.stock_movements],
      async () => {
        await database.transactions.update(txRecord.id, { sync_status: 'synced' });
        if (txMovements.length > 0) {
          await database.stock_movements.bulkUpdate(
            txMovements.map((m) => ({
              key: m.id,
              changes: { sync_status: 'synced' as const },
            }))
          );
        }
      }
    );
    return;
  }

  if (item.entity_type === 'transaction' && item.operation === 'void') {
    const payload = item.payload as {
      transaction_id?: string;
      reason?: string;
      restore_stock?: boolean;
      movements?: Array<Omit<StockMovementRecord, 'sync_status'>>;
    };

    const txId = payload.transaction_id ?? item.entity_id;
    const tx = await database.transactions.get(txId);
    const reason = payload.reason ?? tx?.void_reason ?? 'Dibatalkan oleh Owner';
    const restoreStock =
      payload.restore_stock ?? Boolean(tx?.restore_stock_on_void);
    const movements = payload.movements ?? [];

    await rpcVoidTransactionWithStock(txId, reason, restoreStock, movements);

    await database.transaction(
      'rw',
      [database.transactions, database.stock_movements],
      async () => {
        await database.transactions.update(txId, { sync_status: 'synced' });
        if (movements.length > 0) {
          await database.stock_movements.bulkUpdate(
            movements.map((m) => ({
              key: m.id,
              changes: { sync_status: 'synced' as const },
            }))
          );
        }
      }
    );
    return;
  }

  if (item.entity_type === 'stock_movement_batch') {
    const movs = (item.payload.movements ?? []) as Array<
      Omit<StockMovementRecord, 'sync_status'>
    >;
    if (movs.length > 0) {
      await rpcApplyStockMovementBatch(movs);
      await database.stock_movements.bulkUpdate(
        movs.map((m) => ({
          key: m.id,
          changes: { sync_status: 'synced' as const },
        }))
      );
    }
    return;
  }

  if (item.entity_type === 'cash_session') {
    const session = await database.cash_sessions.get(item.entity_id);
    if (session) {
      await pushCashSessionToCloud(session);
      await database.cash_sessions.update(session.id, { sync_status: 'synced' });
    }
    return;
  }

  if (item.entity_type === 'cash_expense') {
    const expense = await database.cash_expenses.get(item.entity_id);
    if (expense) {
      await pushCashExpenseToCloud(expense);
      await database.cash_expenses.update(expense.id, { sync_status: 'synced' });
    }
    return;
  }

  if (item.entity_type === 'category') {
    const cat = await database.categories.get(item.entity_id);
    if (cat) {
      await pushCategoryToCloud(cat);
      await database.categories.update(cat.id, { sync_status: 'synced' });
    }
    return;
  }

  if (item.entity_type === 'product') {
    const prod = await database.products.get(item.entity_id);
    if (prod) {
      const bundles = await database.product_bundle_items
        .where('bundle_product_id')
        .equals(prod.id)
        .toArray();
      await pushProductToCloud(prod, bundles, database);
    }
    return;
  }

  if (item.entity_type === 'store_settings') {
    const settings = await database.store_settings.get(item.entity_id);
    if (settings) {
      await pushStoreSettingsToCloud(settings, database);
    }
  }
}

async function runSyncCycle(options: SyncNowOptions = {}): Promise<SyncCycleResult> {
  const database = options.database ?? db;
  const isProdDb = database === db;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const remaining = await database.sync_queue
      .where('sync_status')
      .equals('pending')
      .count();
    return {
      syncedCount: 0,
      failedCount: 0,
      remainingPendingCount: remaining,
      skippedReason: 'offline',
    };
  }

  if (!options.bypassClientCheck && !getSupabaseClient()) {
    const remaining = await database.sync_queue
      .where('sync_status')
      .equals('pending')
      .count();
    return {
      syncedCount: 0,
      failedCount: 0,
      remainingPendingCount: remaining,
      skippedReason: 'no_supabase_client',
    };
  }

  const pendingItems = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .sortBy('seq');

  if (isProdDb) {
    useNetworkStore.getState().setIsSyncing(pendingItems.length > 0);
  }

  let syncedCount = 0;
  let failedCount = 0;

  try {
    for (const item of pendingItems) {
      try {
        await processSingleQueueItem(item, database);
        if (item.seq !== undefined) {
          await database.sync_queue.update(item.seq, {
            sync_status: 'synced',
            last_error: null,
            updated_at: new Date().toISOString(),
          });
        }
        syncedCount += 1;
      } catch (err) {
        failedCount += 1;
        if (item.seq !== undefined) {
          await database.sync_queue.update(item.seq, {
            retry_count: item.retry_count + 1,
            last_error:
              err instanceof Error ? err.message : 'Gagal sinkron ke Supabase.',
            updated_at: new Date().toISOString(),
          });
        }
      }
    }

    const remainingPendingCount = await database.sync_queue
      .where('sync_status')
      .equals('pending')
      .count();

    if (isProdDb) {
      const store = useNetworkStore.getState();
      if (remainingPendingCount === 0) {
        store.markSyncedNow();
      } else {
        store.setPendingSyncCount(remainingPendingCount);
        store.setIsSyncing(false);
      }
    }

    return {
      syncedCount,
      failedCount,
      remainingPendingCount,
    };
  } finally {
    if (isProdDb) {
      useNetworkStore.getState().setIsSyncing(false);
    }
  }
}

/**
 * Menjalankan sinkronisasi antrean `pending` secara FIFO dengan mutex anti-duplikasi.
 */
export async function syncNow(
  options: SyncNowOptions = {}
): Promise<SyncCycleResult> {
  if (activeSyncPromise) {
    const remaining = await (options.database ?? db).sync_queue
      .where('sync_status')
      .equals('pending')
      .count();
    return {
      syncedCount: 0,
      failedCount: 0,
      remainingPendingCount: remaining,
      skippedReason: 'already_running',
    };
  }

  activeSyncPromise = runSyncCycle(options).finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}

/**
 * Menghidupkan seluruh 4 pemicu otomatis SyncEngine sesuai PRD Bab 6.3:
 * 1. Initial Load saat aplikasi dibuka.
 * 2. Event `window.online` saat koneksi pulih.
 * 3. Tombol manual via `syncNow()`.
 * 4. Interval 20 detik HANYA saat `pendingSyncCount > 0` dan aplikasi aktif di foreground.
 */
export function startSyncEngine(intervalMs = SYNC_INTERVAL_MS): () => void {
  let timerId: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const stopTimer = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };

  const maybeBackgroundSync = () => {
    if (stopped) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (useNetworkStore.getState().pendingSyncCount <= 0) return;
    void syncNow();
  };

  const startTimer = () => {
    stopTimer();
    if (stopped) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    timerId = setInterval(maybeBackgroundSync, intervalMs);
  };

  const handleOnline = () => {
    void syncNow();
  };

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      stopTimer();
    } else {
      maybeBackgroundSync();
      startTimer();
    }
  };

  // Pemicu 1: Initial Load
  void syncNow();
  startTimer();

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    stopped = true;
    stopTimer();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}
