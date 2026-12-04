/**
 * Layanan Checkout Transaksi Kasir POS (`src/features/pos/posService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.3 (< 100ms Offline-First), Bab 3.5, & Bab 7.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Fungsi `checkoutPosTransaction` mengeksekusi penyimpanan transaksi murni ke IndexedDB
 *   lokal via `createLocalDexieAdapter(database).saveTransactionLocal()` tanpa menunggu
 *   jaringan Supabase, sehingga respon di HP kasir dijamin instan (< 100 ms).
 * - Sebelum menyimpan, kita melakukan validasi ulang stok komponen terhadap kondisi terkini
 *   di IndexedDB sebagai lapisan pengaman kedua (selain `useCartStore`) agar race condition
 *   atau sisa stok yang baru berubah tidak pernah menyebabkan stok minus.
 * - Pengiriman ke Supabase ditangani secara non-blocking di background oleh `SyncEngine`
 *   melalui `sync_queue` ber-UUID idempoten.
 */
import type { ReceiptPreviewTransaction } from '@/components/organisms/ReceiptPreview';
import { db, type BfcLocalDatabase } from '@/db/database';
import type {
  PaymentMethod,
  StockMovementRecord,
  TransactionItemRecord,
  TransactionRecord,
} from '@/db/types';
import { syncLowStockBadgeCount } from '@/features/inventory/inventoryService';
import {
  formatWibTime,
  generateTransactionCode,
  getWibBusinessDate,
} from '@/lib/date';
import { generateUUID } from '@/lib/uuid';
import { createLocalDexieAdapter } from '@/services/dataAdapter/localDexieAdapter';
import type { ProductWithBundle } from '@/services/dataAdapter/types';
import type { CartItem } from '@/stores/useCartStore';
import { useNetworkStore } from '@/stores/useNetworkStore';
import {
  calculateReservedComponents,
  getEffectiveProductAvailability,
} from './stockReservation';

export interface CheckoutPosInput {
  cartItems: CartItem[];
  paymentMethod: PaymentMethod;
  /** Nominal uang diterima (khusus Cash; untuk QRIS/Transfer otomatis diset = totalAmount) */
  amountPaid: number;
  sessionId: string;
  cashierId: string;
  cashierName: string;
  now?: Date;
}

export interface CheckoutPosResult {
  transaction: Omit<TransactionRecord, 'sync_status'>;
  items: TransactionItemRecord[];
  movements: StockMovementRecord[];
  receiptData: ReceiptPreviewTransaction;
}

/**
 * Menghasilkan nomor urut nota lokal harian (`BFC-YYYYMMDD-XXXX`) dengan memeriksa
 * jumlah transaksi yang sudah tersimpan pada tanggal bisnis WIB tersebut.
 */
export async function generateNextLocalTransactionCode(
  now: Date = new Date(),
  database: BfcLocalDatabase = db
): Promise<string> {
  const businessDate = getWibBusinessDate(now);
  const prefix = `BFC-${businessDate.replace(/-/g, '')}-`;

  const todaysTx = await database.transactions
    .where('transaction_code')
    .startsWith(prefix)
    .toArray();

  let maxSeq = 0;
  for (const tx of todaysTx) {
    const suffix = tx.transaction_code.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > maxSeq) {
      maxSeq = parsed;
    }
  }

  return generateTransactionCode(maxSeq + 1, now);
}

/**
 * Menyelesaikan pembayaran transaksi POS secara instan ke IndexedDB lokal:
 * 1. Validasi keranjang, nominal bayar Cash, dan ketersediaan stok komponen aktual.
 * 2. Bangun header `transactions` + `transaction_items` ber-UUID unik.
 * 3. Simpan atomik via `localDexieAdapter.saveTransactionLocal()` (potong komponen paket + masuk `sync_queue`).
 * 4. Perbarui badge stok menipis (`<= 3`) & jumlah antrean `pendingSyncCount`.
 */
export async function checkoutPosTransaction(
  input: CheckoutPosInput,
  database: BfcLocalDatabase = db
): Promise<CheckoutPosResult> {
  if (input.cartItems.length === 0) {
    throw new Error('Keranjang masih kosong. Pilih menu terlebih dahulu.');
  }

  const session = await database.cash_sessions.get(input.sessionId);
  if (!session || session.status !== 'open') {
    throw new Error('Sesi kasir belum dibuka. Lakukan Buka Kasir terlebih dahulu.');
  }

  const adapter = createLocalDexieAdapter(database);
  const products = await adapter.getProductsWithBundles();
  const productsById = new Map<string, ProductWithBundle>(
    products.map((p) => [p.id, p])
  );

  // Validasi ulang kebutuhan total komponen seluruh keranjang terhadap stok aktual DB
  const totalReserved = calculateReservedComponents(input.cartItems, productsById);
  for (const [componentId, neededQty] of totalReserved.entries()) {
    const comp = productsById.get(componentId);
    if (!comp) {
      throw new Error('Salah satu komponen produk tidak ditemukan di katalog.');
    }
    if (comp.is_track_stock && comp.current_stock < neededQty) {
      throw new Error(
        `Stok ${comp.name} tidak mencukupi (tersisa ${comp.current_stock}, dibutuhkan ${neededQty}).`
      );
    }
  }

  // Pastikan setiap produk di keranjang valid & aktif
  for (const item of input.cartItems) {
    const product = productsById.get(item.productId);
    if (!product) {
      throw new Error(`Produk "${item.name}" tidak tersedia atau sudah dinonaktifkan.`);
    }
    // Verifikasi ekstra untuk single/bundle kosong
    const avail = getEffectiveProductAvailability(
      product,
      productsById,
      new Map()
    );
    if (avail.isTrackStock && avail.rawStock < item.quantity) {
      throw new Error(`Stok "${item.name}" tidak mencukupi.`);
    }
  }

  const totalAmount = input.cartItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const normalizedPaid =
    input.paymentMethod === 'cash'
      ? Math.round(Number(input.amountPaid))
      : totalAmount;

  if (
    input.paymentMethod === 'cash' &&
    (!Number.isFinite(normalizedPaid) || normalizedPaid < totalAmount)
  ) {
    throw new Error('Nominal uang tunai diterima kurang dari total belanja.');
  }

  const changeAmount =
    input.paymentMethod === 'cash' ? Math.max(0, normalizedPaid - totalAmount) : 0;

  const now = input.now ?? new Date();
  const createdAtIso = now.toISOString();
  const transactionId = generateUUID();
  const transactionCode = await generateNextLocalTransactionCode(now, database);

  const transaction: Omit<TransactionRecord, 'sync_status'> = {
    id: transactionId,
    transaction_code: transactionCode,
    session_id: input.sessionId,
    cashier_id: input.cashierId,
    cashier_name_snapshot: input.cashierName,
    total_amount: totalAmount,
    payment_method: input.paymentMethod,
    amount_paid: normalizedPaid,
    change_amount: changeAmount,
    status: 'completed',
    voided_by: null,
    voided_at: null,
    void_reason: null,
    restore_stock_on_void: null,
    created_at: createdAtIso,
  };

  const items: TransactionItemRecord[] = input.cartItems.map((item) => ({
    id: generateUUID(),
    transaction_id: transactionId,
    product_id: item.productId,
    product_name_snapshot: item.name,
    unit_price_snapshot: item.unitPrice,
    quantity: item.quantity,
    subtotal: item.unitPrice * item.quantity,
    notes: item.notes.trim() || null,
  }));

  const saveResult = await adapter.saveTransactionLocal({ transaction, items });

  // Sinkronkan badge "Segera Goreng! (<= 3)" dan jumlah antrean pending jika di instance utama
  await syncLowStockBadgeCount(database);
  if (database === db) {
    const pendingCount = await adapter.getPendingSyncCount();
    useNetworkStore.getState().setPendingSyncCount(pendingCount);
  }

  const receiptData: ReceiptPreviewTransaction = {
    code: transaction.transaction_code,
    createdAtLabel: formatWibTime(now),
    cashierName: transaction.cashier_name_snapshot,
    paymentMethod: transaction.payment_method,
    totalAmount: transaction.total_amount,
    amountPaid: transaction.amount_paid,
    changeAmount: transaction.change_amount,
    status: transaction.status,
    items: items.map((item) => ({
      name: item.product_name_snapshot,
      price: item.unit_price_snapshot,
      quantity: item.quantity,
      notes: item.notes,
    })),
  };

  return {
    transaction,
    items,
    movements: saveResult.movements,
    receiptData,
  };
}
