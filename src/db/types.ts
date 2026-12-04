/**
 * Definisi Tipe Data Lokal IndexedDB (Dexie.js) — POS Ayam Goreng BFC.
 *
 * Sumber kebenaran: `1-prd.md` Bab 7.1 & Bab 7.2.
 * Seluruh 11 tabel lokal dirancang agar aplikasi dapat berjalan 100% tanpa internet:
 * - Tabel master (`store_settings`, `categories`, `products`, `product_bundle_items`)
 *   menyimpan salinan katalog + cache `Blob` gambar WebP/QRIS lokal.
 * - Tabel transaksi & kas (`cash_sessions`, `cash_expenses`, `transactions`, `transaction_items`,
 *   `stock_movements`) membawa field `sync_status` ('pending' | 'synced' | 'failed').
 * - `sync_queue` bertindak sebagai daftar antrean sinkronisasi yang diproses Phase 8.
 */

export type UserRole = 'owner' | 'kasir';
export type ProductType = 'single' | 'bundle';
export type CashSessionStatus = 'open' | 'closed';
export type PaymentMethod = 'cash' | 'qris' | 'transfer';
export type TransactionStatus = 'completed' | 'voided';
export type StockMovementType =
  | 'open_initial'
  | 'restock_in'
  | 'sale_out'
  | 'void_return'
  | 'close_reset';
export type CloseStockStatus =
  | 'sisa_matang'
  | 'dibuang'
  | 'dibawa_pulang'
  | 'rusak'
  | 'selisih';

export type SyncStatus = 'pending' | 'synced' | 'failed';
export type SyncEntityType =
  | 'transaction'
  | 'stock_movement_batch'
  | 'cash_session'
  | 'cash_expense'
  | 'product'
  | 'category'
  | 'store_settings';
export type SyncOperation =
  | 'upsert_transaction_with_stock'
  | 'apply_stock_movement_batch'
  | 'upsert'
  | 'void';

/** [1] Sesi user tersimpan & PIN 6-digit lokal (hash PBKDF2 + salt) */
export interface LocalAuthRecord {
  user_id: string;
  full_name: string;
  username: string;
  role: UserRole;
  pin_hash: string | null;
  pin_salt: string | null;
  failed_attempts: number;
  is_locked: boolean;
  last_online_login_at: string;
}

/** [2] Pengaturan warung & cache Blob lokal untuk Logo + Plakat QRIS */
export interface StoreSettingsRecord {
  id: string;
  store_name: string;
  store_address: string;
  wa_contact: string;
  logo_url: string | null;
  logo_blob?: Blob | null;
  qris_image_url: string | null;
  qris_image_blob?: Blob | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  receipt_header: string | null;
  receipt_footer: string;
  updated_by: string | null;
  updated_at: string;
  sync_status: SyncStatus;
}

/** [3] Kategori menu BFC (Makanan, Minuman, Paket Original, Paket Geprek) */
export interface CategoryRecord {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  updated_at: string;
  sync_status: SyncStatus;
}

/** [4] Katalog produk satuan & paket + cache Blob gambar WebP lokal */
export interface ProductRecord {
  id: string;
  category_id: string;
  name: string;
  price: number;
  image_url: string | null;
  image_blob?: Blob | null;
  product_type: ProductType;
  is_track_stock: boolean;
  reset_stock_on_close: boolean;
  current_stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  updated_at: string;
  sync_status: SyncStatus;
}

/** [5] Resep pemotongan stok paket (bundle -> komponen satuan) */
export interface ProductBundleItemRecord {
  id: string;
  bundle_product_id: string;
  component_product_id: string;
  quantity: number;
}

/** [6] Sesi kasir harian (Buka Kasir Pagi 06.00 s/d Tutup Hari 21.00 WIB) */
export interface CashSessionRecord {
  id: string;
  business_date: string;
  opened_by: string;
  opened_at: string;
  opening_cash: number;
  closed_by: string | null;
  closed_at: string | null;
  expected_closing_cash: number | null;
  actual_closing_cash: number | null;
  cash_difference: number | null;
  status: CashSessionStatus;
  notes: string | null;
  sync_status: SyncStatus;
}

/** [7] Pengeluaran uang tunai harian dari laci kasir */
export interface CashExpenseRecord {
  id: string;
  session_id: string;
  item_name: string;
  amount: number;
  notes: string | null;
  created_by: string;
  created_at: string;
  sync_status: SyncStatus;
}

/** [8] Header transaksi POS (disimpan instan < 100ms ke IndexedDB) */
export interface TransactionRecord {
  id: string;
  transaction_code: string;
  session_id: string;
  cashier_id: string;
  cashier_name_snapshot: string;
  total_amount: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_amount: number;
  status: TransactionStatus;
  voided_by: string | null;
  voided_at: string | null;
  void_reason: string | null;
  restore_stock_on_void: boolean | null;
  created_at: string;
  sync_status: SyncStatus;
}

/** [9] Rincian item per transaksi */
export interface TransactionItemRecord {
  id: string;
  transaction_id: string;
  product_id: string;
  product_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  subtotal: number;
  notes: string | null;
}

/** [10] Buku besar mutasi stok ber-UUID (ledger delta +/-) */
export interface StockMovementRecord {
  id: string;
  product_id: string;
  session_id: string | null;
  movement_type: StockMovementType;
  close_status: CloseStockStatus | null;
  qty_delta: number;
  reference_id: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  sync_status: SyncStatus;
}

/** [11] Antrean sinkronisasi lokal menuju Supabase */
export interface SyncQueueRecord {
  seq?: number;
  id: string;
  entity_type: SyncEntityType;
  entity_id: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  sync_status: SyncStatus;
  retry_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}
