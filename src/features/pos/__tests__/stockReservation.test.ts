/**
 * Unit Test: Mesin Reservasi Stok Komponen Real-Time (`src/features/pos/__tests__/stockReservation.test.ts`).
 *
 * Menguji skenario wajib PRD Bab 6.2 & Phase 6:
 * 1. Sisa `Dada = 1`, `Nasi Putih = 5`:
 *    - Jika `1x Dada` masuk keranjang -> `Dada`, `Dada Original + Nasi`, & `Dada Geprek + Nasi`
 *      semuanya terkunci (`isLocked: true`, `lockReason: 'reserved_in_cart'`).
 *    - Jika `1x Dada Geprek + Nasi` masuk keranjang -> `Dada` satuan & `Dada Original + Nasi`
 *      juga langsung terkunci, sementara `Tepong` tidak terpengaruh.
 * 2. Jika `Nasi Putih = 0` dan `Dada = 4`:
 *    - `Dada` satuan tetap bisa dibeli (`available = 4`), tetapi seluruh paket bernasi
 *      terkunci (`lockReason: 'out_of_stock'`).
 * 3. Minuman non-stok (`Es Teh`) selalu tersedia tanpa batas.
 */
import { describe, expect, it } from 'vitest';
import { SEED_IDS } from '@/db/seed';
import {
  calculateReservedComponents,
  canAddQuantityToCart,
  getEffectiveProductAvailability,
} from '@/features/pos/stockReservation';
import type { ProductWithBundle } from '@/services/dataAdapter/types';
import { useCartStore } from '@/stores/useCartStore';

function buildCatalogMap(overrides?: {
  dadaStock?: number;
  tepongStock?: number;
  nasiStock?: number;
}): Map<string, ProductWithBundle> {
  const now = '2026-12-05T06:00:00.000Z';
  const dada: ProductWithBundle = {
    id: SEED_IDS.products.dada,
    category_id: SEED_IDS.categories.makanan,
    name: 'Dada',
    price: 12000,
    image_url: null,
    product_type: 'single',
    is_track_stock: true,
    reset_stock_on_close: true,
    current_stock: overrides?.dadaStock ?? 1,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [],
  };

  const tepong: ProductWithBundle = {
    id: SEED_IDS.products.tepong,
    category_id: SEED_IDS.categories.makanan,
    name: 'Tepong',
    price: 12000,
    image_url: null,
    product_type: 'single',
    is_track_stock: true,
    reset_stock_on_close: true,
    current_stock: overrides?.tepongStock ?? 5,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [],
  };

  const nasi: ProductWithBundle = {
    id: SEED_IDS.products.nasiPutih,
    category_id: SEED_IDS.categories.makanan,
    name: 'Nasi Putih',
    price: 3000,
    image_url: null,
    product_type: 'single',
    is_track_stock: true,
    reset_stock_on_close: true,
    current_stock: overrides?.nasiStock ?? 5,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [],
  };

  const esTeh: ProductWithBundle = {
    id: SEED_IDS.products.esTeh,
    category_id: SEED_IDS.categories.minuman,
    name: 'Es Teh',
    price: 3000,
    image_url: null,
    product_type: 'single',
    is_track_stock: false,
    reset_stock_on_close: false,
    current_stock: 0,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [],
  };

  const dadaOri: ProductWithBundle = {
    id: SEED_IDS.products.dadaOriginalNasi,
    category_id: SEED_IDS.categories.paketOriginal,
    name: 'Dada Original + Nasi',
    price: 15000,
    image_url: null,
    product_type: 'bundle',
    is_track_stock: true,
    reset_stock_on_close: true,
    current_stock: 0,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [
      {
        id: 'b-1',
        bundle_product_id: SEED_IDS.products.dadaOriginalNasi,
        component_product_id: SEED_IDS.products.dada,
        quantity: 1,
      },
      {
        id: 'b-2',
        bundle_product_id: SEED_IDS.products.dadaOriginalNasi,
        component_product_id: SEED_IDS.products.nasiPutih,
        quantity: 1,
      },
    ],
  };

  const dadaGeprek: ProductWithBundle = {
    id: SEED_IDS.products.dadaGeprekNasi,
    category_id: SEED_IDS.categories.paketGeprek,
    name: 'Dada Geprek + Nasi',
    price: 18000,
    image_url: null,
    product_type: 'bundle',
    is_track_stock: true,
    reset_stock_on_close: true,
    current_stock: 0,
    low_stock_threshold: 3,
    is_active: true,
    updated_at: now,
    sync_status: 'synced',
    bundle_items: [
      {
        id: 'b-3',
        bundle_product_id: SEED_IDS.products.dadaGeprekNasi,
        component_product_id: SEED_IDS.products.dada,
        quantity: 1,
      },
      {
        id: 'b-4',
        bundle_product_id: SEED_IDS.products.dadaGeprekNasi,
        component_product_id: SEED_IDS.products.nasiPutih,
        quantity: 1,
      },
    ],
  };

  return new Map([
    [dada.id, dada],
    [tepong.id, tepong],
    [nasi.id, nasi],
    [esTeh.id, esTeh],
    [dadaOri.id, dadaOri],
    [dadaGeprek.id, dadaGeprek],
  ]);
}

describe('Real-Time Component Stock Reservation Engine (Phase 6)', () => {
  it('mengunci Dada, Dada Original + Nasi, & Dada Geprek + Nasi ketika sisa Dada = 1 sudah masuk keranjang', () => {
    const productsById = buildCatalogMap({ dadaStock: 1, nasiStock: 5 });
    const dada = productsById.get(SEED_IDS.products.dada)!;
    const dadaOri = productsById.get(SEED_IDS.products.dadaOriginalNasi)!;
    const dadaGeprek = productsById.get(SEED_IDS.products.dadaGeprekNasi)!;
    const tepong = productsById.get(SEED_IDS.products.tepong)!;

    // Sebelum keranjang diisi: semua produk Dada tersedia 1
    const emptyReserve = calculateReservedComponents([], productsById);
    expect(
      getEffectiveProductAvailability(dada, productsById, emptyReserve).available
    ).toBe(1);
    expect(
      getEffectiveProductAvailability(dadaOri, productsById, emptyReserve).available
    ).toBe(1);
    expect(
      getEffectiveProductAvailability(dadaGeprek, productsById, emptyReserve).available
    ).toBe(1);

    // Masukkan 1x Dada satuan ke keranjang
    const reserved = calculateReservedComponents(
      [{ productId: dada.id, quantity: 1 }],
      productsById
    );
    expect(reserved.get(dada.id)).toBe(1);

    const dadaAvail = getEffectiveProductAvailability(dada, productsById, reserved);
    const oriAvail = getEffectiveProductAvailability(dadaOri, productsById, reserved);
    const geprekAvail = getEffectiveProductAvailability(
      dadaGeprek,
      productsById,
      reserved
    );
    const tepongAvail = getEffectiveProductAvailability(tepong, productsById, reserved);

    expect(dadaAvail.isLocked).toBe(true);
    expect(dadaAvail.lockReason).toBe('reserved_in_cart');
    expect(oriAvail.isLocked).toBe(true);
    expect(oriAvail.lockReason).toBe('reserved_in_cart');
    expect(geprekAvail.isLocked).toBe(true);
    expect(geprekAvail.lockReason).toBe('reserved_in_cart');

    // Produk lain (Tepong) tidak ikut terkunci
    expect(tepongAvail.isLocked).toBe(false);
    expect(tepongAvail.available).toBe(5);

    // canAddQuantityToCart harus menolak penambahan Dada Geprek + Nasi
    expect(
      canAddQuantityToCart(
        dadaGeprek,
        1,
        [{ productId: dada.id, quantity: 1 }],
        productsById
      ).allowed
    ).toBe(false);
  });

  it('mengunci seluruh paket bernasi saat Nasi Putih = 0, namun Dada satuan tetap tersedia', () => {
    const productsById = buildCatalogMap({ dadaStock: 4, nasiStock: 0 });
    const dada = productsById.get(SEED_IDS.products.dada)!;
    const dadaOri = productsById.get(SEED_IDS.products.dadaOriginalNasi)!;
    const esTeh = productsById.get(SEED_IDS.products.esTeh)!;

    const reserved = calculateReservedComponents([], productsById);
    const dadaAvail = getEffectiveProductAvailability(dada, productsById, reserved);
    const oriAvail = getEffectiveProductAvailability(dadaOri, productsById, reserved);
    const esTehAvail = getEffectiveProductAvailability(esTeh, productsById, reserved);

    expect(dadaAvail.isLocked).toBe(false);
    expect(dadaAvail.available).toBe(4);
    expect(oriAvail.isLocked).toBe(true);
    expect(oriAvail.lockReason).toBe('out_of_stock');
    expect(esTehAvail.isLocked).toBe(false);
    expect(esTehAvail.isTrackStock).toBe(false);
  });

  it('useCartStore menegakkan anti-minus saat addItem & incrementItem dipanggil langsung', () => {
    useCartStore.getState().clearCart();
    const productsById = buildCatalogMap({ dadaStock: 1, nasiStock: 3 });
    const dadaGeprek = productsById.get(SEED_IDS.products.dadaGeprekNasi)!;
    const dada = productsById.get(SEED_IDS.products.dada)!;

    const first = useCartStore.getState().addItem(dadaGeprek, productsById);
    expect(first.ok).toBe(true);

    // Tambah Dada satuan yang berbagi stok Dada=1 harus ditolak
    const second = useCartStore.getState().addItem(dada, productsById);
    expect(second.ok).toBe(false);

    // Increment line Dada Geprek juga ditolak
    const lineId = useCartStore.getState().items[0].lineId;
    const third = useCartStore.getState().incrementItem(lineId, productsById);
    expect(third.ok).toBe(false);
    expect(useCartStore.getState().items[0].quantity).toBe(1);
  });
});
