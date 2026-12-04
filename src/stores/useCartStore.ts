/**
 * Global Store Keranjang Kasir POS — Zustand v5 (`src/stores/useCartStore.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.3 & Bab 3.5.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Setiap item keranjang memiliki `lineId` unik (bukan hanya `productId`) agar di masa depan
 *   atau saat kasir mengedit catatan per baris, catatan pedas (`Level 3` vs `Tidak Pedas`)
 *   tetap rapi per item. Saat kasir mengetuk kartu produk di grid POS, item digabungkan ke
 *   baris berproduk sama yang catatannya masih kosong supaya jumlah baris tetap ringkas.
 * - Seluruh aksi tambah (`addItem` dan `incrementItem`) langsung memanggil
 *   `canAddQuantityToCart()` dari `stockReservation.ts` sehingga stok komponen tidak pernah
 *   bisa ditembus melebihi sisa fisik etalase, baik lewat grid maupun tombol `+` di sheet.
 */
import { create } from 'zustand';
import { canAddQuantityToCart } from '@/features/pos/stockReservation';
import { generateUUID } from '@/lib/uuid';
import type { ProductWithBundle } from '@/services/dataAdapter/types';

export interface CartItem {
  lineId: string;
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  notes: string;
}

export interface CartMutationResult {
  ok: boolean;
  reason?: string;
}

interface CartState {
  items: CartItem[];
  addItem: (
    product: ProductWithBundle,
    productsById: ReadonlyMap<string, ProductWithBundle>
  ) => CartMutationResult;
  incrementItem: (
    lineId: string,
    productsById: ReadonlyMap<string, ProductWithBundle>
  ) => CartMutationResult;
  decrementItem: (lineId: string) => void;
  removeItem: (lineId: string) => void;
  updateItemNotes: (lineId: string, notes: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],

  addItem: (product, productsById) => {
    const currentItems = get().items;
    const { allowed, availability } = canAddQuantityToCart(
      product,
      1,
      currentItems,
      productsById
    );

    if (!allowed) {
      return {
        ok: false,
        reason:
          availability.lockReason === 'out_of_stock'
            ? `Stok ${product.name} sudah habis.`
            : `Sisa stok ${product.name} sudah habis tereservasi di keranjang.`,
      };
    }

    // Gabungkan ke baris yang sama jika produk sama & belum memiliki catatan khusus
    const existingIdx = currentItems.findIndex(
      (item) => item.productId === product.id && item.notes.trim() === ''
    );

    if (existingIdx >= 0) {
      const updated = currentItems.map((item, idx) =>
        idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
      );
      set({ items: updated });
      return { ok: true };
    }

    const newLine: CartItem = {
      lineId: generateUUID(),
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity: 1,
      notes: '',
    };

    set({ items: [...currentItems, newLine] });
    return { ok: true };
  },

  incrementItem: (lineId, productsById) => {
    const currentItems = get().items;
    const target = currentItems.find((item) => item.lineId === lineId);
    if (!target) {
      return { ok: false, reason: 'Item keranjang tidak ditemukan.' };
    }

    const product = productsById.get(target.productId);
    if (!product) {
      return { ok: false, reason: 'Produk tidak ditemukan di katalog.' };
    }

    const { allowed, availability } = canAddQuantityToCart(
      product,
      1,
      currentItems,
      productsById
    );

    if (!allowed) {
      return {
        ok: false,
        reason:
          availability.lockReason === 'out_of_stock'
            ? `Stok ${product.name} sudah habis.`
            : `Maksimal stok komponen untuk ${product.name} telah tercapai.`,
      };
    }

    set({
      items: currentItems.map((item) =>
        item.lineId === lineId ? { ...item, quantity: item.quantity + 1 } : item
      ),
    });
    return { ok: true };
  },

  decrementItem: (lineId) => {
    const currentItems = get().items;
    const target = currentItems.find((item) => item.lineId === lineId);
    if (!target) return;

    if (target.quantity <= 1) {
      set({ items: currentItems.filter((item) => item.lineId !== lineId) });
      return;
    }

    set({
      items: currentItems.map((item) =>
        item.lineId === lineId ? { ...item, quantity: item.quantity - 1 } : item
      ),
    });
  },

  removeItem: (lineId) => {
    set({ items: get().items.filter((item) => item.lineId !== lineId) });
  },

  updateItemNotes: (lineId, notes) => {
    set({
      items: get().items.map((item) =>
        item.lineId === lineId ? { ...item, notes } : item
      ),
    });
  },

  clearCart: () => set({ items: [] }),
}));
