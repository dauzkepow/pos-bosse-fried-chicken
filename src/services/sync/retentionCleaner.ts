/**
 * Pembersih Otomatis Retensi Lokal 14 Hari (`src/services/sync/retentionCleaner.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 11 (Memory & Storage Management).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - HP Android warung memiliki ruang penyimpanan terbatas. Agar IndexedDB tetap ringan,
 *   data riwayat lama (`> 14 hari`) yang SUDAH aman tersinkron ke Supabase dibersihkan
 *   secara otomatis saat aplikasi dibuka maupun seusai Tutup Hari 21.00 WIB.
 * - **ATURAN PROTEKSI MUTLAK:** Baris apa pun yang masih berstatus `'pending'` atau `'failed'`
 *   **DILARANG KERAS** dihapus oleh pembersih otomatis meskipun usianya sudah lewat 14 hari
 *   (misal HP kasir sempat mati/offline berminggu-minggu). Data 14 hari terakhir juga
 *   dipertahankan penuh di HP agar kasir tetap bisa cek riwayat & cetak ulang nota saat offline.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import {
  checkStorageHealth,
  type StorageHealthReport,
} from '@/lib/storageHealth';

export const DEFAULT_RETENTION_DAYS = 14;
const MS_PER_DAY = 86_400_000;

export interface RetentionCleanupResult {
  cutoffIso: string;
  deletedTransactions: number;
  deletedTransactionItems: number;
  deletedExpenses: number;
  deletedMovements: number;
  deletedQueueItems: number;
  protectedPendingCount: number;
}

/**
 * Menghapus baris riwayat lokal (`transactions`, `transaction_items`, `cash_expenses`,
 * `stock_movements`, `sync_queue`) HANYA jika `sync_status === 'synced'` DAN `created_at < cutoffIso`.
 */
export async function runRetentionCleanup(
  database: BfcLocalDatabase = db,
  now: Date = new Date(),
  retentionDays = DEFAULT_RETENTION_DAYS
): Promise<RetentionCleanupResult> {
  const cutoffIso = new Date(
    now.getTime() - Math.max(1, retentionDays) * MS_PER_DAY
  ).toISOString();

  return database.transaction(
    'rw',
    [
      database.transactions,
      database.transaction_items,
      database.cash_expenses,
      database.stock_movements,
      database.sync_queue,
    ],
    async () => {
      const [allTx, allExpenses, allMovements, allQueue] = await Promise.all([
        database.transactions.toArray(),
        database.cash_expenses.toArray(),
        database.stock_movements.toArray(),
        database.sync_queue.toArray(),
      ]);

      // 1. Transaksi & Item: hapus hanya yang `synced` DAN `< cutoffIso`
      const expiredSyncedTxIds = allTx
        .filter((tx) => tx.sync_status === 'synced' && tx.created_at < cutoffIso)
        .map((tx) => tx.id);

      let deletedTransactionItems = 0;
      if (expiredSyncedTxIds.length > 0) {
        const itemsToDelete = await database.transaction_items
          .where('transaction_id')
          .anyOf(expiredSyncedTxIds)
          .primaryKeys();
        deletedTransactionItems = itemsToDelete.length;
        if (itemsToDelete.length > 0) {
          await database.transaction_items.bulkDelete(itemsToDelete);
        }
        await database.transactions.bulkDelete(expiredSyncedTxIds);
      }

      // 2. Pengeluaran Laci Kas: hapus hanya yang `synced` DAN `< cutoffIso`
      const expiredExpenseIds = allExpenses
        .filter((e) => e.sync_status === 'synced' && e.created_at < cutoffIso)
        .map((e) => e.id);
      if (expiredExpenseIds.length > 0) {
        await database.cash_expenses.bulkDelete(expiredExpenseIds);
      }

      // 3. Mutasi Stok: hapus hanya yang `synced` DAN `< cutoffIso`
      const expiredMovementIds = allMovements
        .filter((m) => m.sync_status === 'synced' && m.created_at < cutoffIso)
        .map((m) => m.id);
      if (expiredMovementIds.length > 0) {
        await database.stock_movements.bulkDelete(expiredMovementIds);
      }

      // 4. Antrean Sync yang sudah selesai: hapus hanya yang `synced` DAN `< cutoffIso`
      const expiredQueueSeqs = allQueue
        .filter(
          (q) =>
            q.sync_status === 'synced' &&
            q.created_at < cutoffIso &&
            q.seq !== undefined
        )
        .map((q) => q.seq as number);
      if (expiredQueueSeqs.length > 0) {
        await database.sync_queue.bulkDelete(expiredQueueSeqs);
      }

      // Hitung jumlah baris pending yang sengaja diproteksi agar tidak hilang
      const protectedPendingCount =
        allTx.filter((t) => t.sync_status !== 'synced').length +
        allExpenses.filter((e) => e.sync_status !== 'synced').length +
        allMovements.filter((m) => m.sync_status !== 'synced').length +
        allQueue.filter((q) => q.sync_status !== 'synced').length;

      return {
        cutoffIso,
        deletedTransactions: expiredSyncedTxIds.length,
        deletedTransactionItems,
        deletedExpenses: expiredExpenseIds.length,
        deletedMovements: expiredMovementIds.length,
        deletedQueueItems: expiredQueueSeqs.length,
        protectedPendingCount,
      };
    }
  );
}

/**
 * Memeriksa pemakaian kuota penyimpanan browser via `navigator.storage.estimate()`.
 * Berguna untuk mendeteksi pemakaian `>= 80%` sesuai PRD Bab 11.
 */
export async function inspectStorageQuotaStatus(): Promise<StorageHealthReport> {
  return checkStorageHealth();
}
