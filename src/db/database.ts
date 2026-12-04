/**
 * Konfigurasi Database Lokal IndexedDB via Dexie.js (`src/db/database.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 7.2.
 *
 * Mengapa IndexedDB (Dexie.js)?
 * - Tersedia bawaan di Chrome Android, Safari, dan WebView tanpa izin khusus.
 * - Data tetap bertahan meski tab di-refresh, PWA ditutup dari recent apps,
 *   atau HP di-restart saat mati lampu/kehabisan baterai.
 * - Konstruktor menerima `dbName` opsional agar setiap file unit test Vitest
 *   bisa membuat database uji terisolasi di memori (`fake-indexeddb`).
 */
import Dexie, { type EntityTable } from 'dexie';
import type {
  CashExpenseRecord,
  CashSessionRecord,
  CategoryRecord,
  LocalAuthRecord,
  ProductBundleItemRecord,
  ProductRecord,
  StockMovementRecord,
  StoreSettingsRecord,
  SyncQueueRecord,
  TransactionItemRecord,
  TransactionRecord,
} from './types';

export const DEFAULT_LOCAL_DB_NAME = 'bfc_pos_db';

export class BfcLocalDatabase extends Dexie {
  local_auth!: EntityTable<LocalAuthRecord, 'user_id'>;
  store_settings!: EntityTable<StoreSettingsRecord, 'id'>;
  categories!: EntityTable<CategoryRecord, 'id'>;
  products!: EntityTable<ProductRecord, 'id'>;
  product_bundle_items!: EntityTable<ProductBundleItemRecord, 'id'>;
  cash_sessions!: EntityTable<CashSessionRecord, 'id'>;
  cash_expenses!: EntityTable<CashExpenseRecord, 'id'>;
  transactions!: EntityTable<TransactionRecord, 'id'>;
  transaction_items!: EntityTable<TransactionItemRecord, 'id'>;
  stock_movements!: EntityTable<StockMovementRecord, 'id'>;
  sync_queue!: EntityTable<SyncQueueRecord, 'seq'>;

  constructor(dbName: string = DEFAULT_LOCAL_DB_NAME) {
    super(dbName);

    // Skema versi 1 persis mengikuti indeks di 1-prd.md Bab 7.2
    this.version(1).stores({
      local_auth: 'user_id, username, role',
      store_settings: 'id, updated_at',
      categories: 'id, sort_order, is_active',
      products: 'id, category_id, product_type, is_active',
      product_bundle_items: 'id, bundle_product_id, component_product_id',
      cash_sessions: 'id, business_date, status, sync_status',
      cash_expenses: 'id, session_id, created_at, sync_status',
      transactions:
        'id, transaction_code, session_id, status, payment_method, created_at, sync_status',
      transaction_items: 'id, transaction_id, product_id',
      stock_movements:
        'id, product_id, session_id, movement_type, created_at, sync_status',
      sync_queue: '++seq, id, entity_type, operation, sync_status, created_at',
    });
  }
}

/** Instance singleton database lokal untuk dipakai di aplikasi produksi */
export const db = new BfcLocalDatabase();
