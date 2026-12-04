/**
 * Unit Test: Skema 11 Tabel Dexie.js & Seed Katalog BFC (`src/db/`).
 *
 * Memverifikasi:
 * 1. Ke-11 tabel IndexedDB terbentuk dengan benar.
 * 2. Seed mengisi 4 kategori, 27 produk, 22 resep paket, & 1 store_settings.
 * 3. Aturan harga, `is_track_stock`, dan `reset_stock_on_close` cocok 100% dengan PRD Bab 2.2.
 * 4. Fungsi `seedLocalDatabaseIfEmpty` bersifat idempoten (aman dipanggil berkali-kali).
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  BfcLocalDatabase,
  SEED_IDS,
  seedLocalDatabaseIfEmpty,
} from '@/db';

const createdDbs: BfcLocalDatabase[] = [];

function createIsolatedDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_test_seed_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const dbInstance = createdDbs.pop();
    if (dbInstance) {
      await dbInstance.delete();
    }
  }
});

describe('Dexie Local DB & Seed BFC', () => {
  it('membuat seluruh 11 tabel lokal sesuai PRD Bab 7.2', async () => {
    const testDb = createIsolatedDb('tables');
    await testDb.open();

    const tableNames = testDb.tables.map((t) => t.name).sort();
    expect(tableNames).toEqual(
      [
        'local_auth',
        'store_settings',
        'categories',
        'products',
        'product_bundle_items',
        'cash_sessions',
        'cash_expenses',
        'transactions',
        'transaction_items',
        'stock_movements',
        'sync_queue',
      ].sort()
    );
  });

  it('mengisi seed 4 kategori, 27 produk, 22 resep paket, & store settings BFC secara idempoten', async () => {
    const testDb = createIsolatedDb('catalog');

    // Pemanggilan pertama: wajib mengisi database
    const first = await seedLocalDatabaseIfEmpty(testDb);
    expect(first.seeded).toBe(true);
    expect(first.counts).toEqual({
      categories: 4,
      products: 27,
      bundleItems: 22,
    });

    // Pemanggilan kedua: wajib idempoten (tidak menggandakan baris)
    const second = await seedLocalDatabaseIfEmpty(testDb);
    expect(second.seeded).toBe(false);
    expect(second.counts).toEqual({
      categories: 4,
      products: 27,
      bundleItems: 22,
    });

    const settings = await testDb.store_settings.get(SEED_IDS.storeSettings);
    expect(settings?.wa_contact).toBe('0851-7851-8256');
    expect(settings?.store_name).toBe('BFC - Bosse Fried Chicken');
  });

  it('mematuhi aturan harga, stok minuman non-stok, dan carry-over saus cup 25ml', async () => {
    const testDb = createIsolatedDb('rules');
    await seedLocalDatabaseIfEmpty(testDb);

    const dada = await testDb.products.get(SEED_IDS.products.dada);
    const tepong = await testDb.products.get(SEED_IDS.products.tepong);
    const ceker = await testDb.products.get(SEED_IDS.products.cekerJurcy);
    const saosKeju = await testDb.products.get(SEED_IDS.products.saosKeju);
    const esTeh = await testDb.products.get(SEED_IDS.products.esTeh);
    const dadaGeprek = await testDb.products.get(SEED_IDS.products.dadaGeprekNasi);

    expect(dada?.price).toBe(12000);
    expect(dada?.reset_stock_on_close).toBe(true);

    // Dada & Tepong terpisah stoknya sesuai PRD Bab 2.1 FR-03
    expect(tepong?.id).not.toBe(dada?.id);

    expect(ceker?.price).toBe(1000);
    expect(saosKeju?.is_track_stock).toBe(true);
    // Saus cup 25ml carry-over ke esok hari (tidak di-reset saat tutup jam 21.00)
    expect(saosKeju?.reset_stock_on_close).toBe(false);

    // Minuman non-stok (selalu tersedia)
    expect(esTeh?.is_track_stock).toBe(false);

    // Paket Geprek ber-tipe bundle
    expect(dadaGeprek?.product_type).toBe('bundle');
    expect(dadaGeprek?.price).toBe(18000);
  });
});
