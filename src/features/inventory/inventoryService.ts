/**
 * Layanan Inventori Harian & Tambah Stok Gorengan (`src/features/inventory/inventoryService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-04, Bab 3.3, & Bab 6.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Penambahan stok di tengah hari (ketika kasir menggoreng ayam baru / menanak nasi /
 *   isi cup saus) tidak menimpa angka stok total, melainkan memanggil
 *   `createLocalDexieAdapter(database).applyStockMovementsLocal()` dengan tipe
 *   `'restock_in'` dan UUID unik per item.
 * - Dengan cara ini, jika kasir melakukan transaksi dan tambah stok berurutan dalam
 *   keadaan offline, tidak pernah terjadi konflik angka stok saat disinkronkan ke cloud.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import { seedLocalDatabaseIfEmpty } from '@/db/seed';
import type { ProductRecord, StockMovementRecord } from '@/db/types';
import { generateUUID } from '@/lib/uuid';
import { createLocalDexieAdapter } from '@/services/dataAdapter/localDexieAdapter';
import { getSupabaseClient } from '@/services/supabase/client';
import { rpcApplyStockMovementBatch } from '@/services/supabase/rpc';
import { useNetworkStore } from '@/stores/useNetworkStore';
import { useUiStore } from '@/stores/useUiStore';

export interface TrackedInventorySnapshot {
  dailyItems: ProductRecord[];
  carryOverItems: ProductRecord[];
  allTracked: ProductRecord[];
  lowStockItems: ProductRecord[];
}

/**
 * Mengambil seluruh produk satuan yang dilacak stoknya, dikelompokkan menjadi:
 * - `dailyItems`: ayam & nasi (reset ke 0 jam 21.00)
 * - `carryOverItems`: 3 saus cup 25ml (berlanjut ke esok hari)
 * - `lowStockItems`: ayam/nasi bersisa 1 s/d low_stock_threshold (<= 3)
 */
export async function getTrackedInventoryProducts(
  database: BfcLocalDatabase = db
): Promise<TrackedInventorySnapshot> {
  await seedLocalDatabaseIfEmpty(database);
  const all = await database.products.toArray();

  const allTracked = all
    .filter(
      (p) => p.product_type === 'single' && p.is_track_stock && p.is_active
    )
    .sort((a, b) => {
      // Tampilkan item harian matang dulu, baru saus cup 25ml
      if (a.reset_stock_on_close !== b.reset_stock_on_close) {
        return a.reset_stock_on_close ? -1 : 1;
      }
      return a.name.localeCompare(b.name, 'id');
    });

  const dailyItems = allTracked.filter((p) => p.reset_stock_on_close);
  const carryOverItems = allTracked.filter((p) => !p.reset_stock_on_close);
  const lowStockItems = dailyItems.filter(
    (p) => p.current_stock > 0 && p.current_stock <= p.low_stock_threshold
  );

  return { dailyItems, carryOverItems, allTracked, lowStockItems };
}

/** Memperbarui angka badge kuning di BottomNav tab "Stok & Kas". */
export async function syncLowStockBadgeCount(
  database: BfcLocalDatabase = db
): Promise<number> {
  const { lowStockItems } = await getTrackedInventoryProducts(database);
  if (database === db) {
    useUiStore.getState().setLowStockAlertCount(lowStockItems.length);
  }
  return lowStockItems.length;
}

/**
 * Menambah stok gorengan baru / nasi / cup saus secara Offline-First.
 */
export async function addDailyRestockOfflineFirst(
  input: {
    sessionId: string | null;
    userId: string;
    additions: Array<{ productId: string; addQty: number }>;
    notes?: string;
  },
  database: BfcLocalDatabase = db
): Promise<{
  appliedCount: number;
  totalAddedQty: number;
  syncedToCloud: boolean;
}> {
  const validAdditions = input.additions
    .map((a) => ({
      productId: a.productId,
      addQty: Math.round(Number(a.addQty)),
    }))
    .filter((a) => a.productId && Number.isFinite(a.addQty) && a.addQty > 0);

  if (validAdditions.length === 0) {
    throw new Error('Pilih minimal 1 item untuk ditambah stoknya.');
  }

  const nowIso = new Date().toISOString();
  const movements: Array<Omit<StockMovementRecord, 'sync_status'>> =
    validAdditions.map((a) => ({
      id: generateUUID(),
      product_id: a.productId,
      session_id: input.sessionId,
      movement_type: 'restock_in',
      close_status: null,
      qty_delta: a.addQty,
      reference_id: input.sessionId,
      notes: input.notes?.trim() || 'Tambah stok harian kasir',
      created_by: input.userId,
      created_at: nowIso,
    }));

  const adapter = createLocalDexieAdapter(database);
  const res = await adapter.applyStockMovementsLocal(movements);
  const totalAddedQty = validAdditions.reduce((s, a) => s + a.addQty, 0);

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false && res.appliedCount > 0) {
    try {
      await rpcApplyStockMovementBatch(movements);
      await database.stock_movements.bulkUpdate(
        movements.map((m) => ({
          key: m.id,
          changes: { sync_status: 'synced' as const },
        }))
      );
      const pendingBatch = await database.sync_queue
        .where('entity_id')
        .equals(movements[0].id)
        .first();
      if (pendingBatch?.seq !== undefined) {
        await adapter.markSyncItemCompleted(pendingBatch.seq);
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman berstatus 'pending'
    }
  }

  await syncLowStockBadgeCount(database);
  if (database === db) {
    const pendingCount = await adapter.getPendingSyncCount();
    useNetworkStore.getState().setPendingSyncCount(pendingCount);
  }

  return {
    appliedCount: res.appliedCount,
    totalAddedQty,
    syncedToCloud,
  };
}
