/**
 * Implementasi Data Adapter Offline-First Berbasis Dexie.js (`localDexieAdapter.ts`).
 *
 * Seluruh operasi penulisan dijalankan di dalam transaksi atomik Dexie (`database.transaction`)
 * agar kondisi database lokal HP selalu konsisten (misal transaksi tidak mungkin tersimpan
 * tanpa memotong stok dan tanpa tercatat di `sync_queue`).
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import { seedLocalDatabaseIfEmpty } from '@/db/seed';
import type {
  StockMovementRecord,
  SyncQueueRecord,
  TransactionRecord,
} from '@/db/types';
import { generateUUID } from '@/lib/uuid';
import type {
  ApplyStockMovementsResult,
  PosDataAdapter,
  ProductWithBundle,
  SaveTransactionInput,
  SaveTransactionResult,
} from './types';

export function createLocalDexieAdapter(
  database: BfcLocalDatabase = db
): PosDataAdapter {
  return {
    async initializeCatalog() {
      return seedLocalDatabaseIfEmpty(database);
    },

    async getCategories() {
      const all = await database.categories.orderBy('sort_order').toArray();
      return all.filter((cat) => cat.is_active);
    },

    async getProductsWithBundles(): Promise<ProductWithBundle[]> {
      const [products, bundleItems] = await Promise.all([
        database.products.toArray(),
        database.product_bundle_items.toArray(),
      ]);

      const bundleMap = new Map<string, typeof bundleItems>();
      for (const item of bundleItems) {
        const list = bundleMap.get(item.bundle_product_id) ?? [];
        list.push(item);
        bundleMap.set(item.bundle_product_id, list);
      }

      return products
        .filter((p) => p.is_active)
        .map((product) => ({
          ...product,
          bundle_items: bundleMap.get(product.id) ?? [],
        }));
    },

    async getStoreSettings() {
      const list = await database.store_settings.toArray();
      return list[0];
    },

    async saveTransactionLocal(
      input: SaveTransactionInput
    ): Promise<SaveTransactionResult> {
      return database.transaction(
        'rw',
        [
          database.transactions,
          database.transaction_items,
          database.products,
          database.product_bundle_items,
          database.stock_movements,
          database.sync_queue,
        ],
        async () => {
          // 1. Cek idempotensi UUID: jika transaksi sudah pernah disimpan, jangan potong stok lagi
          const existing = await database.transactions.get(input.transaction.id);
          if (existing) {
            return {
              status: 'already_exists',
              transactionId: input.transaction.id,
              movements: [],
            };
          }

          const nowIso = new Date().toISOString();
          const txRecord: TransactionRecord = {
            ...input.transaction,
            sync_status: 'pending',
          };

          // 2. Simpan header transaksi & rincian item nota
          await database.transactions.put(txRecord);
          if (input.items.length > 0) {
            await database.transaction_items.bulkPut(input.items);
          }

          // 3. Hitung total pemakaian komponen stok dari produk satuan maupun resep paket (bundle)
          const componentDeltaMap = new Map<string, number>();
          const productIds = Array.from(
            new Set(input.items.map((item) => item.product_id))
          );
          const products = await database.products.bulkGet(productIds);
          const productById = new Map(
            products
              .filter((p): p is NonNullable<typeof p> => Boolean(p))
              .map((p) => [p.id, p])
          );

          for (const item of input.items) {
            const product = productById.get(item.product_id);
            if (!product) continue;

            if (product.product_type === 'bundle') {
              // Produk paket: urai seluruh komponen resep (misal 1x Dada + 1x Nasi Putih)
              const components = await database.product_bundle_items
                .where('bundle_product_id')
                .equals(product.id)
                .toArray();

              for (const comp of components) {
                const usedQty = item.quantity * comp.quantity;
                componentDeltaMap.set(
                  comp.component_product_id,
                  (componentDeltaMap.get(comp.component_product_id) ?? 0) - usedQty
                );
              }
            } else if (product.is_track_stock) {
              // Produk satuan yang dilacak stoknya (bukan Minuman)
              componentDeltaMap.set(
                product.id,
                (componentDeltaMap.get(product.id) ?? 0) - item.quantity
              );
            }
          }

          // 4. Buat mutasi buku besar `stock_movements` & potong stok produk (Anti-Minus >= 0)
          const movementsToInsert: StockMovementRecord[] = [];
          for (const [componentProductId, qtyDelta] of componentDeltaMap.entries()) {
            if (qtyDelta === 0) continue;

            const componentProduct = await database.products.get(componentProductId);
            if (!componentProduct || !componentProduct.is_track_stock) continue;

            const nextStock = Math.max(0, componentProduct.current_stock + qtyDelta);
            await database.products.update(componentProductId, {
              current_stock: nextStock,
              updated_at: nowIso,
            });

            movementsToInsert.push({
              id: generateUUID(),
              product_id: componentProductId,
              session_id: txRecord.session_id,
              movement_type: 'sale_out',
              close_status: null,
              qty_delta: qtyDelta,
              reference_id: txRecord.id,
              notes: `Penjualan ${txRecord.transaction_code}`,
              created_by: txRecord.cashier_id,
              created_at: txRecord.created_at,
              sync_status: 'pending',
            });
          }

          if (movementsToInsert.length > 0) {
            await database.stock_movements.bulkPut(movementsToInsert);
          }

          // 5. Daftarkan 1 tugas atomik ke antrean sinkronisasi lokal (`sync_queue`)
          const queueItem: SyncQueueRecord = {
            id: generateUUID(),
            entity_type: 'transaction',
            entity_id: txRecord.id,
            operation: 'upsert_transaction_with_stock',
            payload: {
              transaction: input.transaction,
              items: input.items,
              movements: movementsToInsert.map(({ sync_status: _s, ...rest }) => rest),
            },
            sync_status: 'pending',
            retry_count: 0,
            last_error: null,
            created_at: nowIso,
            updated_at: nowIso,
          };

          await database.sync_queue.add(queueItem);

          return {
            status: 'saved',
            transactionId: txRecord.id,
            movements: movementsToInsert,
          };
        }
      );
    },

    async applyStockMovementsLocal(
      movements: Array<Omit<StockMovementRecord, 'sync_status'>>
    ): Promise<ApplyStockMovementsResult> {
      if (movements.length === 0) {
        return { appliedCount: 0, skippedCount: 0 };
      }

      return database.transaction(
        'rw',
        [database.stock_movements, database.products, database.sync_queue],
        async () => {
          const nowIso = new Date().toISOString();
          const newMovements: StockMovementRecord[] = [];
          let skippedCount = 0;

          for (const mov of movements) {
            // Idempoten: lewati jika UUID mutasi sudah pernah dicatat
            const exists = await database.stock_movements.get(mov.id);
            if (exists) {
              skippedCount += 1;
              continue;
            }

            const record: StockMovementRecord = {
              ...mov,
              sync_status: 'pending',
            };
            newMovements.push(record);

            const product = await database.products.get(mov.product_id);
            if (product && product.is_track_stock) {
              const nextStock = Math.max(0, product.current_stock + mov.qty_delta);
              await database.products.update(mov.product_id, {
                current_stock: nextStock,
                updated_at: nowIso,
              });
            }
          }

          if (newMovements.length > 0) {
            await database.stock_movements.bulkPut(newMovements);

            await database.sync_queue.add({
              id: generateUUID(),
              entity_type: 'stock_movement_batch',
              entity_id: newMovements[0].id,
              operation: 'apply_stock_movement_batch',
              payload: {
                movements: newMovements.map(({ sync_status: _s, ...rest }) => rest),
              },
              sync_status: 'pending',
              retry_count: 0,
              last_error: null,
              created_at: nowIso,
              updated_at: nowIso,
            });
          }

          return {
            appliedCount: newMovements.length,
            skippedCount,
          };
        }
      );
    },

    async getPendingSyncItems() {
      return database.sync_queue
        .where('sync_status')
        .equals('pending')
        .sortBy('seq');
    },

    async getPendingSyncCount() {
      return database.sync_queue.where('sync_status').equals('pending').count();
    },

    async markSyncItemCompleted(seq: number) {
      await database.sync_queue.update(seq, {
        sync_status: 'synced',
        updated_at: new Date().toISOString(),
        last_error: null,
      });
    },
  };
}

/** Instance default adapter lokal untuk aplikasi produksi */
export const localDexieAdapter = createLocalDexieAdapter(db);
