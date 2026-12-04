/**
 * Kontrak Abstraksi Data Adapter (`src/services/dataAdapter/types.ts`).
 *
 * Tujuan Arsitektur (1-prd.md Bab 5.2 & Bab 12.2):
 * Memisahkan kode UI React dan fitur bisnis dari detail penyimpanan lokal (Dexie.js)
 * maupun backend cloud (Supabase). Jika di masa depan proyek ini dijadikan template
 * untuk klien lain yang memakai backend Laravel, Express.js, atau Golang,
 * cukup buat adapter baru yang mengimplementasikan interface `PosDataAdapter`.
 */
import type {
  CategoryRecord,
  ProductBundleItemRecord,
  ProductRecord,
  StockMovementRecord,
  StoreSettingsRecord,
  SyncQueueRecord,
  TransactionItemRecord,
  TransactionRecord,
} from '@/db/types';
import type { SeedResult } from '@/db/seed';

export interface ProductWithBundle extends ProductRecord {
  bundle_items: ProductBundleItemRecord[];
}

export interface SaveTransactionInput {
  transaction: Omit<TransactionRecord, 'sync_status'>;
  items: TransactionItemRecord[];
}

export interface SaveTransactionResult {
  status: 'saved' | 'already_exists';
  transactionId: string;
  movements: StockMovementRecord[];
}

export interface ApplyStockMovementsResult {
  appliedCount: number;
  skippedCount: number;
}

export interface PosDataAdapter {
  /** Mengisi seed katalog awal BFC secara idempoten bila IndexedDB masih kosong */
  initializeCatalog(): Promise<SeedResult>;

  /** Mengambil daftar kategori aktif terurut berdasarkan `sort_order` */
  getCategories(): Promise<CategoryRecord[]>;

  /** Mengambil seluruh produk aktif beserta pemetaan komponen paketnya (`bundle_items`) */
  getProductsWithBundles(): Promise<ProductWithBundle[]>;

  /** Mengambil pengaturan toko, logo, QRIS, rekening, & footer nota */
  getStoreSettings(): Promise<StoreSettingsRecord | undefined>;

  /**
   * Menyimpan transaksi secara instan & atomik ke IndexedDB lokal:
   * - Idempoten berbasis `transaction.id` UUID.
   * - Otomatis mengurai produk tipe `bundle` menjadi pemotongan stok komponennya.
   * - Menjaga `current_stock >= 0` (Anti-Minus) dan memasukkan ke `sync_queue`.
   */
  saveTransactionLocal(input: SaveTransactionInput): Promise<SaveTransactionResult>;

  /**
   * Menerapkan batch mutasi delta stok (Buka Kasir, Tambah Stok, Tutup Hari, Void Return)
   * secara idempoten berbasis UUID mutasi dan menambahkan ke `sync_queue`.
   */
  applyStockMovementsLocal(
    movements: Array<Omit<StockMovementRecord, 'sync_status'>>
  ): Promise<ApplyStockMovementsResult>;

  /** Mengambil antrean sinkronisasi lokal berstatus `'pending'` terurut FIFO */
  getPendingSyncItems(): Promise<SyncQueueRecord[]>;

  /** Menghitung jumlah item yang masih menunggu sinkronisasi ke cloud */
  getPendingSyncCount(): Promise<number>;

  /** Menandai 1 antrean di `sync_queue` telah berhasil disinkronkan */
  markSyncItemCompleted(seq: number): Promise<void>;
}
