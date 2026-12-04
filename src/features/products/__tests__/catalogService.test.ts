/**
 * Integration Test: Offline-First CRUD Kategori, Produk, & Resep Paket (`src/features/products/catalogService.ts`).
 *
 * Memastikan:
 * 1. Tambah & edit kategori berjalan offline ke Dexie dan masuk ke `sync_queue`.
 * 2. Tambah produk satuan beserta Blob foto WebP tersimpan di IndexedDB.
 * 3. Tambah produk Paket (`bundle`) menyimpan resep `product_bundle_items`,
 *    menolak paket kosong, dan menolak paket yang berisi sesama paket (anti-circular).
 * 4. Soft-disable menandai `is_active: false` tanpa menghapus histori data.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import {
  getAllCategoriesForOwner,
  getAllProductsWithBundlesForOwner,
  saveCategoryOfflineFirst,
  saveProductOfflineFirst,
  toggleProductActiveOfflineFirst,
} from '@/features/products/catalogService';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_catalog_test_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('catalogService (Offline-First Owner CRUD)', () => {
  it('menyimpan kategori baru ke IndexedDB & sync_queue', async () => {
    const testDb = createTestDb('category');
    await seedLocalDatabaseIfEmpty(testDb);

    const res = await saveCategoryOfflineFirst(
      { name: 'Cemilan', sort_order: 5 },
      testDb
    );

    expect(res.record.name).toBe('Cemilan');
    expect(res.record.sync_status).toBe('pending');

    const categories = await getAllCategoriesForOwner(testDb);
    expect(categories).toHaveLength(5);
    expect(await testDb.sync_queue.where('entity_type').equals('category').count()).toBe(1);
  });

  it('menyimpan produk satuan dengan Blob WebP & produk bundle beserta komponennya', async () => {
    const testDb = createTestDb('product_bundle');
    await seedLocalDatabaseIfEmpty(testDb);

    const sampleBlob = new Blob(['fake-webp-bytes'], { type: 'image/webp' });
    const singleRes = await saveProductOfflineFirst(
      {
        category_id: SEED_IDS.categories.makanan,
        name: 'Kulit Crispy',
        price: 7000,
        product_type: 'single',
        is_track_stock: true,
        reset_stock_on_close: true,
        imageBlob: sampleBlob,
      },
      testDb
    );

    expect(singleRes.product.name).toBe('Kulit Crispy');
    expect(singleRes.product.image_blob).toBeTruthy();
    expect(singleRes.product.sync_status).toBe('pending');

    // Simpan produk paket baru berisi 1x Sayap + 1x Nasi Putih + 1x Saos Keju
    const bundleRes = await saveProductOfflineFirst(
      {
        category_id: SEED_IDS.categories.paketGeprek,
        name: 'Paket Hemat Keju',
        price: 13000,
        product_type: 'bundle',
        is_track_stock: true,
        reset_stock_on_close: true,
        bundleItems: [
          { component_product_id: SEED_IDS.products.sayap, quantity: 1 },
          { component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
          { component_product_id: SEED_IDS.products.saosKeju, quantity: 1 },
        ],
      },
      testDb
    );

    expect(bundleRes.bundleItems).toHaveLength(3);

    const allProducts = await getAllProductsWithBundlesForOwner(testDb);
    const savedBundle = allProducts.find((p) => p.id === bundleRes.product.id);
    expect(savedBundle?.bundle_items).toHaveLength(3);
  });

  it('menolak paket tanpa komponen atau komponen bertipe paket, serta mendukung soft-disable', async () => {
    const testDb = createTestDb('validation');
    await seedLocalDatabaseIfEmpty(testDb);

    await expect(
      saveProductOfflineFirst(
        {
          category_id: SEED_IDS.categories.paketOriginal,
          name: 'Paket Kosong',
          price: 10000,
          product_type: 'bundle',
          is_track_stock: true,
          reset_stock_on_close: true,
          bundleItems: [],
        },
        testDb
      )
    ).rejects.toThrow(/minimal 1 komponen/i);

    await expect(
      saveProductOfflineFirst(
        {
          category_id: SEED_IDS.categories.paketOriginal,
          name: 'Paket Bersarang',
          price: 20000,
          product_type: 'bundle',
          is_track_stock: true,
          reset_stock_on_close: true,
          bundleItems: [
            {
              component_product_id: SEED_IDS.products.dadaGeprekNasi,
              quantity: 1,
            },
          ],
        },
        testDb
      )
    ).rejects.toThrow(/bertipe Paket/i);

    // Soft-disable produk tanpa menghapus baris dari DB
    const toggled = await toggleProductActiveOfflineFirst(
      SEED_IDS.products.cekerJurcy,
      false,
      testDb
    );
    expect(toggled.product.is_active).toBe(false);
    expect(await testDb.products.get(SEED_IDS.products.cekerJurcy)).toBeTruthy();
  });
});
