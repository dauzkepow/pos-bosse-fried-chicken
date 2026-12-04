/**
 * Layanan Riwayat Transaksi Hibrida & Void Khusus Owner (`src/features/transactions/transactionService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-07, Bab 3.7, Bab 6.1, & Bab 10.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Sumber Data Hibrida (<= 14 Hari Lokal vs > 14 Hari Cloud):
 *    Transaksi 14 hari terakhir selalu tersimpan di IndexedDB HP sehingga riwayat & cetak
 *    ulang nota tetap instan dalam Airplane Mode. Saat Kasir/Owner mencari tanggal > 14 hari
 *    lalu dan internet aktif, fungsi ini otomatis menarik arsip lama dari Supabase lalu
 *    menggabungkannya (*deduplicate by id*) dengan data lokal (prioritas data lokal jika ada
 *    perubahan `pending` yang belum tersinkron).
 * 2. Void Transaksi Eksklusif Owner & Immutability:
 *    Sesuai PRD Bab 10.2, transaksi tidak pernah dihapus (`HARD DELETE`). Pembatalan hanya
 *    boleh dilakukan oleh akun `role === 'owner'`, wajib menyertakan alasan, dan memberi 2 opsi:
 *    - `restoreStock = true`: mengurai item/resep paket menjadi mutasi `void_return` (`+qty`)
 *      untuk mengembalikan stok ke etalase (misal kasir salah pencet menu).
 *    - `restoreStock = false`: mencatat status `voided` tanpa mengembalikan stok (misal
 *      ayam sudah tergoreng/jatuh/rusak).
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import type {
  PaymentMethod,
  StockMovementRecord,
  TransactionItemRecord,
  TransactionRecord,
  TransactionStatus,
  UserRole,
} from '@/db/types';
import { syncLowStockBadgeCount } from '@/features/inventory/inventoryService';
import { getWibBusinessDate } from '@/lib/date';
import { generateUUID } from '@/lib/uuid';
import { getSupabaseClient } from '@/services/supabase/client';
import { useNetworkStore } from '@/stores/useNetworkStore';

export type HistoryDataSource = 'local' | 'hybrid' | 'local_offline_warning';

export interface QueryTransactionsInput {
  startDate: string;
  endDate: string;
  paymentMethod?: PaymentMethod | 'all';
  status?: TransactionStatus | 'all';
  search?: string;
  now?: Date;
}

export interface QueryTransactionsResult {
  transactions: TransactionRecord[];
  source: HistoryDataSource;
}

export interface TransactionDetailResult {
  transaction: TransactionRecord;
  items: TransactionItemRecord[];
}

export interface VoidTransactionInput {
  transactionId: string;
  reason: string;
  restoreStock: boolean;
  actor: {
    user_id: string;
    role: UserRole;
  };
  now?: Date;
}

export interface VoidTransactionResult {
  transaction: TransactionRecord;
  restoredMovements: StockMovementRecord[];
}

function getDaysBetweenDates(olderDateStr: string, newerDateStr: string): number {
  const older = new Date(`${olderDateStr}T00:00:00Z`).getTime();
  const newer = new Date(`${newerDateStr}T00:00:00Z`).getTime();
  if (!Number.isFinite(older) || !Number.isFinite(newer)) return 0;
  return Math.floor((newer - older) / 86_400_000);
}

/**
 * Mengambil riwayat transaksi dengan penggabungan otomatis IndexedDB (<= 14 hari)
 * dan Supabase Cloud (> 14 hari bila online).
 */
export async function queryTransactions(
  input: QueryTransactionsInput,
  database: BfcLocalDatabase = db
): Promise<QueryTransactionsResult> {
  const todayWib = getWibBusinessDate(input.now ?? new Date());
  const needsArchiveCloud = getDaysBetweenDates(input.startDate, todayWib) > 14;

  const localAll = await database.transactions.toArray();
  const mergedMap = new Map<string, TransactionRecord>();

  for (const tx of localAll) {
    const txDate = getWibBusinessDate(tx.created_at);
    if (txDate >= input.startDate && txDate <= input.endDate) {
      mergedMap.set(tx.id, tx);
    }
  }

  let source: HistoryDataSource = 'local';

  if (needsArchiveCloud) {
    const client = getSupabaseClient();
    const isOnline =
      typeof navigator === 'undefined' ? true : navigator.onLine !== false;

    if (client && isOnline) {
      try {
        const startIso = `${input.startDate}T00:00:00+07:00`;
        const endIso = `${input.endDate}T23:59:59+07:00`;
        const { data, error } = await client
          .from('transactions')
          .select('*')
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: false })
          .limit(500);

        if (!error && Array.isArray(data)) {
          for (const row of data) {
            const id = String(row.id);
            // Data lokal tetap prioritas apabila masih menyimpan perubahan pending terbaru
            if (!mergedMap.has(id)) {
              mergedMap.set(id, {
                ...(row as Omit<TransactionRecord, 'sync_status'>),
                sync_status: 'synced',
              });
            }
          }
          source = 'hybrid';
        }
      } catch {
        source = 'local_offline_warning';
      }
    } else {
      source = 'local_offline_warning';
    }
  }

  const queryText = input.search?.trim().toLowerCase() ?? '';
  const filtered = Array.from(mergedMap.values())
    .filter((tx) => {
      if (
        input.paymentMethod &&
        input.paymentMethod !== 'all' &&
        tx.payment_method !== input.paymentMethod
      ) {
        return false;
      }
      if (input.status && input.status !== 'all' && tx.status !== input.status) {
        return false;
      }
      if (queryText) {
        const matchCode = tx.transaction_code.toLowerCase().includes(queryText);
        const matchCashier = tx.cashier_name_snapshot
          .toLowerCase()
          .includes(queryText);
        if (!matchCode && !matchCashier) return false;
      }
      return true;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return { transactions: filtered, source };
}

/**
 * Mengambil detail 1 transaksi beserta rincian itemnya untuk Struk & Cetak Ulang.
 */
export async function getTransactionDetail(
  transactionId: string,
  database: BfcLocalDatabase = db
): Promise<TransactionDetailResult | null> {
  const localTx = await database.transactions.get(transactionId);
  if (localTx) {
    const items = await database.transaction_items
      .where('transaction_id')
      .equals(transactionId)
      .toArray();
    return { transaction: localTx, items };
  }

  const client = getSupabaseClient();
  const isOnline =
    typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!client || !isOnline) return null;

  const [{ data: cloudTx }, { data: cloudItems }] = await Promise.all([
    client.from('transactions').select('*').eq('id', transactionId).maybeSingle(),
    client
      .from('transaction_items')
      .select('*')
      .eq('transaction_id', transactionId),
  ]);

  if (!cloudTx) return null;

  return {
    transaction: {
      ...(cloudTx as Omit<TransactionRecord, 'sync_status'>),
      sync_status: 'synced',
    },
    items: (cloudItems ?? []) as TransactionItemRecord[],
  };
}

/**
 * Membatalkan (Void) transaksi khusus akun `owner` secara Offline-First + antrean RPC Supabase.
 */
export async function voidTransactionOwnerOnly(
  input: VoidTransactionInput,
  database: BfcLocalDatabase = db
): Promise<VoidTransactionResult> {
  if (input.actor.role !== 'owner') {
    throw new Error(
      'Akses ditolak: Hanya akun Owner yang berhak membatalkan (Void) transaksi.'
    );
  }

  const cleanReason = input.reason.trim();
  if (!cleanReason) {
    throw new Error('Alasan pembatalan (Void) wajib diisi.');
  }

  const nowIso = (input.now ?? new Date()).toISOString();

  const result = await database.transaction(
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
      const tx = await database.transactions.get(input.transactionId);
      if (!tx) {
        throw new Error('Transaksi tidak ditemukan.');
      }
      if (tx.status === 'voided') {
        throw new Error('Transaksi ini sudah pernah dibatalkan (Void).');
      }

      const items = await database.transaction_items
        .where('transaction_id')
        .equals(tx.id)
        .toArray();

      const restoredMovements: StockMovementRecord[] = [];

      if (input.restoreStock && items.length > 0) {
        const componentRestoreMap = new Map<string, number>();

        for (const item of items) {
          const product = await database.products.get(item.product_id);
          if (!product) continue;

          if (product.product_type === 'bundle') {
            const comps = await database.product_bundle_items
              .where('bundle_product_id')
              .equals(product.id)
              .toArray();
            for (const comp of comps) {
              componentRestoreMap.set(
                comp.component_product_id,
                (componentRestoreMap.get(comp.component_product_id) ?? 0) +
                  item.quantity * comp.quantity
              );
            }
          } else if (product.is_track_stock) {
            componentRestoreMap.set(
              product.id,
              (componentRestoreMap.get(product.id) ?? 0) + item.quantity
            );
          }
        }

        for (const [productId, restoreQty] of componentRestoreMap.entries()) {
          if (restoreQty <= 0) continue;
          const compProduct = await database.products.get(productId);
          if (!compProduct || !compProduct.is_track_stock) continue;

          await database.products.update(productId, {
            current_stock: compProduct.current_stock + restoreQty,
            updated_at: nowIso,
          });

          restoredMovements.push({
            id: generateUUID(),
            product_id: productId,
            session_id: tx.session_id,
            movement_type: 'void_return',
            close_status: null,
            qty_delta: restoreQty,
            reference_id: tx.id,
            notes: `Void ${tx.transaction_code}: ${cleanReason}`,
            created_by: input.actor.user_id,
            created_at: nowIso,
            sync_status: 'pending',
          });
        }

        if (restoredMovements.length > 0) {
          await database.stock_movements.bulkPut(restoredMovements);
        }
      }

      const updatedTx: TransactionRecord = {
        ...tx,
        status: 'voided',
        voided_by: input.actor.user_id,
        voided_at: nowIso,
        void_reason: cleanReason,
        restore_stock_on_void: input.restoreStock,
        sync_status: 'pending',
      };

      await database.transactions.put(updatedTx);

      await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'transaction',
        entity_id: tx.id,
        operation: 'void',
        payload: {
          transaction_id: tx.id,
          reason: cleanReason,
          restore_stock: input.restoreStock,
          movements: restoredMovements.map(({ sync_status: _s, ...rest }) => rest),
        },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      return { transaction: updatedTx, restoredMovements };
    }
  );

  await syncLowStockBadgeCount(database);
  if (database === db) {
    const pendingCount = await database.sync_queue
      .where('sync_status')
      .equals('pending')
      .count();
    useNetworkStore.getState().setPendingSyncCount(pendingCount);
  }

  return result;
}
