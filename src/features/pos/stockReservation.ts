/**
 * Mesin Reservasi Stok Komponen Real-Time (`src/features/pos/stockReservation.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.3 & Bab 6.2 (Aturan Anti-Minus & Reservasi Komponen).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Di warung BFC, 1 potongan ayam fisik (misal `Dada`) bisa dijual sebagai:
 *   1. Produk satuan (`Dada`),
 *   2. Paket Original (`Dada Original + Nasi`),
 *   3. Paket Geprek (`Dada Geprek + Nasi`).
 * - Jika sisa `Dada = 1`, lalu kasir memasukkan `1x Dada` satuan ke keranjang, maka
 *   sisa `Dada` di etalase secara efektif sudah tereservasi (`available = 0`).
 *   Artinya `Dada`, `Dada Original + Nasi`, dan `Dada Geprek + Nasi` semuanya wajib
 *   terkunci seketika sebelum transaksi dibayar.
 * - Mesin ini ditulis sebagai **fungsi murni (pure functions)** tanpa ketergantungan UI
 *   atau database langsung agar:
 *   1. Bisa dipakai bersama oleh `ProductCard`, `useCartStore`, `CartPaymentSheet`, dan `posService`.
 *   2. Mudah diuji secara matematis pada unit test skenario rebutan stok.
 */
import type { ProductWithBundle } from '@/services/dataAdapter/types';

export interface CartItemStockInput {
  productId: string;
  quantity: number;
}

export type StockLockReason = 'out_of_stock' | 'reserved_in_cart' | null;

export interface ProductAvailability {
  /** Stok fisik maksimal sebelum dikurangi isi keranjang (Infinity untuk non-stok/Minuman) */
  rawStock: number;
  /** Sisa porsi efektif yang masih boleh ditambah ke keranjang */
  available: number;
  /** True jika produk tidak boleh ditambah lagi ke keranjang */
  isLocked: boolean;
  /** Alasan terkunci agar UI StockBadge bisa membedakan "HABIS" vs "Stok di Keranjang" */
  lockReason: StockLockReason;
  /** Apakah produk (atau salah satu komponennya) dilacak stoknya */
  isTrackStock: boolean;
}

/**
 * Menghitung peta pemakaian stok per `componentProductId` dari seluruh item di keranjang aktif.
 * Contoh: keranjang berisi `1x Dada` dan `1x Dada Geprek + Nasi`
 * -> menghasilkan `{ id_dada: 2, id_nasi_putih: 1 }`.
 */
export function calculateReservedComponents(
  cartItems: readonly CartItemStockInput[],
  productsById: ReadonlyMap<string, ProductWithBundle>
): Map<string, number> {
  const reserved = new Map<string, number>();

  for (const item of cartItems) {
    if (item.quantity <= 0) continue;
    const product = productsById.get(item.productId);
    if (!product) continue;

    if (product.product_type === 'bundle') {
      // Urai resep paket menjadi kebutuhan masing-masing komponen satuan
      for (const comp of product.bundle_items) {
        const compProduct = productsById.get(comp.component_product_id);
        if (!compProduct || !compProduct.is_track_stock) continue;

        const prev = reserved.get(comp.component_product_id) ?? 0;
        reserved.set(
          comp.component_product_id,
          prev + item.quantity * comp.quantity
        );
      }
    } else if (product.is_track_stock) {
      // Produk satuan yang dilacak stoknya mereservasi dirinya sendiri
      const prev = reserved.get(product.id) ?? 0;
      reserved.set(product.id, prev + item.quantity);
    }
  }

  return reserved;
}

/**
 * Menghitung ketersediaan efektif sebuah produk (satuan atau paket)
 * berdasarkan stok fisik etalase dikurangi reservasi keranjang saat ini.
 */
export function getEffectiveProductAvailability(
  product: ProductWithBundle,
  productsById: ReadonlyMap<string, ProductWithBundle>,
  reservedMap: ReadonlyMap<string, number>
): ProductAvailability {
  // Kasus 1: Produk satuan non-stok (contoh: Es Teh, Lemon Tea, Es Milo, Es Jeruk)
  if (product.product_type === 'single' && !product.is_track_stock) {
    return {
      rawStock: Number.POSITIVE_INFINITY,
      available: Number.POSITIVE_INFINITY,
      isLocked: false,
      lockReason: null,
      isTrackStock: false,
    };
  }

  // Kasus 2: Produk satuan berstok (ayam, nasi, saus cup)
  if (product.product_type === 'single') {
    const rawStock = Math.max(0, Math.floor(product.current_stock));
    const reserved = reservedMap.get(product.id) ?? 0;
    const available = Math.max(0, rawStock - reserved);
    const isLocked = available <= 0;
    const lockReason: StockLockReason =
      rawStock <= 0 ? 'out_of_stock' : available <= 0 ? 'reserved_in_cart' : null;

    return {
      rawStock,
      available,
      isLocked,
      lockReason,
      isTrackStock: true,
    };
  }

  // Kasus 3: Produk Paket / Bundle -> batas porsi adalah nilai minimum dari semua komponennya
  const trackedComponents = product.bundle_items.filter((comp) => {
    const compProduct = productsById.get(comp.component_product_id);
    return Boolean(compProduct && compProduct.is_track_stock && comp.quantity > 0);
  });

  if (trackedComponents.length === 0) {
    return {
      rawStock: Number.POSITIVE_INFINITY,
      available: Number.POSITIVE_INFINITY,
      isLocked: false,
      lockReason: null,
      isTrackStock: false,
    };
  }

  let minRawPortions = Number.POSITIVE_INFINITY;
  let minAvailablePortions = Number.POSITIVE_INFINITY;

  for (const comp of trackedComponents) {
    const compProduct = productsById.get(comp.component_product_id);
    if (!compProduct) continue;

    const compRaw = Math.max(0, Math.floor(compProduct.current_stock));
    const compReserved = reservedMap.get(comp.component_product_id) ?? 0;
    const compRemaining = Math.max(0, compRaw - compReserved);

    const rawPortions = Math.floor(compRaw / comp.quantity);
    const availablePortions = Math.floor(compRemaining / comp.quantity);

    if (rawPortions < minRawPortions) minRawPortions = rawPortions;
    if (availablePortions < minAvailablePortions) {
      minAvailablePortions = availablePortions;
    }
  }

  const safeRaw = Number.isFinite(minRawPortions) ? minRawPortions : 0;
  const safeAvailable = Number.isFinite(minAvailablePortions)
    ? minAvailablePortions
    : 0;
  const isLocked = safeAvailable <= 0;
  const lockReason: StockLockReason =
    safeRaw <= 0 ? 'out_of_stock' : safeAvailable <= 0 ? 'reserved_in_cart' : null;

  return {
    rawStock: safeRaw,
    available: safeAvailable,
    isLocked,
    lockReason,
    isTrackStock: true,
  };
}

/**
 * Memeriksa apakah penambahan sejumlah `deltaQty` untuk produk tertentu masih diizinkan
 * tanpa membuat stok komponen mana pun menjadi negatif.
 */
export function canAddQuantityToCart(
  product: ProductWithBundle,
  deltaQty: number,
  currentCartItems: readonly CartItemStockInput[],
  productsById: ReadonlyMap<string, ProductWithBundle>
): { allowed: boolean; availability: ProductAvailability } {
  const reservedMap = calculateReservedComponents(currentCartItems, productsById);
  const availability = getEffectiveProductAvailability(
    product,
    productsById,
    reservedMap
  );

  if (!availability.isTrackStock) {
    return { allowed: deltaQty > 0, availability };
  }

  return {
    allowed: deltaQty > 0 && availability.available >= deltaQty,
    availability,
  };
}
