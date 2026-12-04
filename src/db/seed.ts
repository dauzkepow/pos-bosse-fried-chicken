/**
 * Seed Data Awal Katalog BFC & Fungsi `seedLocalDatabaseIfEmpty` (`src/db/seed.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.2.
 *
 * PENTING:
 * Seluruh UUID di `SEED_IDS` 100% IDENTIK dengan `supabase/migrations/0004_seed_bfc_catalog.sql`.
 * Kesamaan UUID ini menjamin transaksi offline pada 27 menu awal langsung cocok
 * dengan tabel PostgreSQL Supabase tanpa konflik foreign key.
 */
import { db, type BfcLocalDatabase } from './database';
import type {
  CategoryRecord,
  ProductBundleItemRecord,
  ProductRecord,
  StoreSettingsRecord,
} from './types';

export const SEED_IDS = {
  storeSettings: '00000000-0000-4000-8000-000000000001',
  categories: {
    makanan: '10000000-0000-4000-8000-000000000001',
    minuman: '10000000-0000-4000-8000-000000000002',
    paketOriginal: '10000000-0000-4000-8000-000000000003',
    paketGeprek: '10000000-0000-4000-8000-000000000004',
  },
  products: {
    dada: '20000000-0000-4000-8000-000000000001',
    tepong: '20000000-0000-4000-8000-000000000002',
    pahaBawah: '20000000-0000-4000-8000-000000000003',
    sayap: '20000000-0000-4000-8000-000000000004',
    kepala: '20000000-0000-4000-8000-000000000005',
    atiAmpela: '20000000-0000-4000-8000-000000000006',
    ususCrispy: '20000000-0000-4000-8000-000000000007',
    cekerJurcy: '20000000-0000-4000-8000-000000000008',
    nasiPutih: '20000000-0000-4000-8000-000000000009',
    saosKeju: '20000000-0000-4000-8000-000000000010',
    saosRicis: '20000000-0000-4000-8000-000000000011',
    sambalMatah: '20000000-0000-4000-8000-000000000012',
    esTeh: '20000000-0000-4000-8000-000000000013',
    lemonTea: '20000000-0000-4000-8000-000000000014',
    esMilo: '20000000-0000-4000-8000-000000000015',
    esJeruk: '20000000-0000-4000-8000-000000000016',
    dadaOriginalNasi: '20000000-0000-4000-8000-000000000017',
    tepongOriginalNasi: '20000000-0000-4000-8000-000000000018',
    pahaOriginalNasi: '20000000-0000-4000-8000-000000000019',
    sayapOriginalNasi: '20000000-0000-4000-8000-000000000020',
    kepalaOriginalNasi: '20000000-0000-4000-8000-000000000021',
    atiOriginalNasi: '20000000-0000-4000-8000-000000000022',
    dadaGeprekNasi: '20000000-0000-4000-8000-000000000023',
    tepongGeprekNasi: '20000000-0000-4000-8000-000000000024',
    pahaGeprekNasi: '20000000-0000-4000-8000-000000000025',
    sayapGeprekNasi: '20000000-0000-4000-8000-000000000026',
    kepalaGeprekNasi: '20000000-0000-4000-8000-000000000027',
  },
} as const;

const BASE_TIMESTAMP = '2026-12-03T06:00:00.000Z';

export const INITIAL_STORE_SETTINGS: StoreSettingsRecord = {
  id: SEED_IDS.storeSettings,
  store_name: 'BFC - Bosse Fried Chicken',
  store_address: 'Alamat Warung BFC (Ubah di Menu Kelola Owner)',
  wa_contact: '0851-7851-8256',
  logo_url: null,
  logo_blob: null,
  qris_image_url: null,
  qris_image_blob: null,
  bank_name: null,
  bank_account_number: null,
  bank_account_holder: null,
  receipt_header: 'Ayam Geprek & Original Crispy',
  receipt_footer: 'Terima kasih telah berbelanja di Bosse Fried Chicken!',
  updated_by: null,
  updated_at: BASE_TIMESTAMP,
  sync_status: 'synced',
};

export const INITIAL_CATEGORIES: CategoryRecord[] = [
  {
    id: SEED_IDS.categories.makanan,
    name: 'Makanan',
    sort_order: 1,
    is_active: true,
    updated_at: BASE_TIMESTAMP,
    sync_status: 'synced',
  },
  {
    id: SEED_IDS.categories.minuman,
    name: 'Minuman',
    sort_order: 2,
    is_active: true,
    updated_at: BASE_TIMESTAMP,
    sync_status: 'synced',
  },
  {
    id: SEED_IDS.categories.paketOriginal,
    name: 'Paket Original',
    sort_order: 3,
    is_active: true,
    updated_at: BASE_TIMESTAMP,
    sync_status: 'synced',
  },
  {
    id: SEED_IDS.categories.paketGeprek,
    name: 'Paket Geprek',
    sort_order: 4,
    is_active: true,
    updated_at: BASE_TIMESTAMP,
    sync_status: 'synced',
  },
];

const makeProduct = (
  id: string,
  category_id: string,
  name: string,
  price: number,
  product_type: 'single' | 'bundle',
  is_track_stock: boolean,
  reset_stock_on_close: boolean,
  low_stock_threshold: number = 3
): ProductRecord => ({
  id,
  category_id,
  name,
  price,
  image_url: null,
  image_blob: null,
  product_type,
  is_track_stock,
  reset_stock_on_close,
  current_stock: 0,
  low_stock_threshold,
  is_active: true,
  updated_at: BASE_TIMESTAMP,
  sync_status: 'synced',
});

export const INITIAL_PRODUCTS: ProductRecord[] = [
  // Kategori 1: Makanan (9 item matang reset ke 0 + 3 saus cup carry-over)
  makeProduct(SEED_IDS.products.dada, SEED_IDS.categories.makanan, 'Dada', 12000, 'single', true, true),
  makeProduct(SEED_IDS.products.tepong, SEED_IDS.categories.makanan, 'Tepong', 12000, 'single', true, true),
  makeProduct(SEED_IDS.products.pahaBawah, SEED_IDS.categories.makanan, 'Paha Bawah', 9000, 'single', true, true),
  makeProduct(SEED_IDS.products.sayap, SEED_IDS.categories.makanan, 'Sayap', 8000, 'single', true, true),
  makeProduct(SEED_IDS.products.kepala, SEED_IDS.categories.makanan, 'Kepala', 5000, 'single', true, true),
  makeProduct(SEED_IDS.products.atiAmpela, SEED_IDS.categories.makanan, 'Ati Ampela', 5000, 'single', true, true),
  makeProduct(SEED_IDS.products.ususCrispy, SEED_IDS.categories.makanan, 'Usus Crispy', 10000, 'single', true, true),
  makeProduct(SEED_IDS.products.cekerJurcy, SEED_IDS.categories.makanan, 'Ceker Jurcy', 1000, 'single', true, true),
  makeProduct(SEED_IDS.products.nasiPutih, SEED_IDS.categories.makanan, 'Nasi Putih', 3000, 'single', true, true),
  makeProduct(SEED_IDS.products.saosKeju, SEED_IDS.categories.makanan, 'Saos Keju', 3000, 'single', true, false),
  makeProduct(SEED_IDS.products.saosRicis, SEED_IDS.categories.makanan, 'Saos Ricis', 3000, 'single', true, false),
  makeProduct(SEED_IDS.products.sambalMatah, SEED_IDS.categories.makanan, 'Sambal Matah', 3000, 'single', true, false),

  // Kategori 2: Minuman (4 item non-stok)
  makeProduct(SEED_IDS.products.esTeh, SEED_IDS.categories.minuman, 'Es Teh', 3000, 'single', false, false, 0),
  makeProduct(SEED_IDS.products.lemonTea, SEED_IDS.categories.minuman, 'Lemon Tea', 4000, 'single', false, false, 0),
  makeProduct(SEED_IDS.products.esMilo, SEED_IDS.categories.minuman, 'Es Milo', 5000, 'single', false, false, 0),
  makeProduct(SEED_IDS.products.esJeruk, SEED_IDS.categories.minuman, 'Es Jeruk', 5000, 'single', false, false, 0),

  // Kategori 3: Paket Original (6 bundle)
  makeProduct(SEED_IDS.products.dadaOriginalNasi, SEED_IDS.categories.paketOriginal, 'Dada Original + Nasi', 15000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.tepongOriginalNasi, SEED_IDS.categories.paketOriginal, 'Tepong Original + Nasi', 15000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.pahaOriginalNasi, SEED_IDS.categories.paketOriginal, 'Paha Bawah Original + Nasi', 12000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.sayapOriginalNasi, SEED_IDS.categories.paketOriginal, 'Sayap Original + Nasi', 11000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.kepalaOriginalNasi, SEED_IDS.categories.paketOriginal, 'Kepala Original + Nasi', 8000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.atiOriginalNasi, SEED_IDS.categories.paketOriginal, 'Ati Ampela Original + Nasi', 8000, 'bundle', true, true),

  // Kategori 4: Paket Geprek (5 bundle)
  makeProduct(SEED_IDS.products.dadaGeprekNasi, SEED_IDS.categories.paketGeprek, 'Dada Geprek + Nasi', 18000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.tepongGeprekNasi, SEED_IDS.categories.paketGeprek, 'Tepong Geprek + Nasi', 18000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.pahaGeprekNasi, SEED_IDS.categories.paketGeprek, 'Paha Bawah Geprek + Nasi', 15000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.sayapGeprekNasi, SEED_IDS.categories.paketGeprek, 'Sayap Geprek + Nasi', 14000, 'bundle', true, true),
  makeProduct(SEED_IDS.products.kepalaGeprekNasi, SEED_IDS.categories.paketGeprek, 'Kepala Geprek + Nasi', 11000, 'bundle', true, true),
];

export const INITIAL_PRODUCT_BUNDLE_ITEMS: ProductBundleItemRecord[] = [
  // Paket Original (12 baris komponen)
  { id: '30000000-0000-4000-8000-000000000001', bundle_product_id: SEED_IDS.products.dadaOriginalNasi, component_product_id: SEED_IDS.products.dada, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000002', bundle_product_id: SEED_IDS.products.dadaOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000003', bundle_product_id: SEED_IDS.products.tepongOriginalNasi, component_product_id: SEED_IDS.products.tepong, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000004', bundle_product_id: SEED_IDS.products.tepongOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000005', bundle_product_id: SEED_IDS.products.pahaOriginalNasi, component_product_id: SEED_IDS.products.pahaBawah, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000006', bundle_product_id: SEED_IDS.products.pahaOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000007', bundle_product_id: SEED_IDS.products.sayapOriginalNasi, component_product_id: SEED_IDS.products.sayap, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000008', bundle_product_id: SEED_IDS.products.sayapOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000009', bundle_product_id: SEED_IDS.products.kepalaOriginalNasi, component_product_id: SEED_IDS.products.kepala, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000010', bundle_product_id: SEED_IDS.products.kepalaOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000011', bundle_product_id: SEED_IDS.products.atiOriginalNasi, component_product_id: SEED_IDS.products.atiAmpela, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000012', bundle_product_id: SEED_IDS.products.atiOriginalNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },

  // Paket Geprek (10 baris komponen)
  { id: '30000000-0000-4000-8000-000000000013', bundle_product_id: SEED_IDS.products.dadaGeprekNasi, component_product_id: SEED_IDS.products.dada, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000014', bundle_product_id: SEED_IDS.products.dadaGeprekNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000015', bundle_product_id: SEED_IDS.products.tepongGeprekNasi, component_product_id: SEED_IDS.products.tepong, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000016', bundle_product_id: SEED_IDS.products.tepongGeprekNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000017', bundle_product_id: SEED_IDS.products.pahaGeprekNasi, component_product_id: SEED_IDS.products.pahaBawah, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000018', bundle_product_id: SEED_IDS.products.pahaGeprekNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000019', bundle_product_id: SEED_IDS.products.sayapGeprekNasi, component_product_id: SEED_IDS.products.sayap, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000020', bundle_product_id: SEED_IDS.products.sayapGeprekNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000021', bundle_product_id: SEED_IDS.products.kepalaGeprekNasi, component_product_id: SEED_IDS.products.kepala, quantity: 1 },
  { id: '30000000-0000-4000-8000-000000000022', bundle_product_id: SEED_IDS.products.kepalaGeprekNasi, component_product_id: SEED_IDS.products.nasiPutih, quantity: 1 },
];

export interface SeedResult {
  seeded: boolean;
  counts: {
    categories: number;
    products: number;
    bundleItems: number;
  };
}

/**
 * Mengisi database lokal Dexie secara idempoten bila tabel katalog masih kosong.
 * Aman dipanggil berulang kali setiap kali aplikasi dibuka atau di-refresh.
 */
export async function seedLocalDatabaseIfEmpty(
  database: BfcLocalDatabase = db
): Promise<SeedResult> {
  return database.transaction(
    'rw',
    [
      database.store_settings,
      database.categories,
      database.products,
      database.product_bundle_items,
    ],
    async () => {
      let seeded = false;

      if ((await database.store_settings.count()) === 0) {
        await database.store_settings.put(INITIAL_STORE_SETTINGS);
        seeded = true;
      }

      if ((await database.categories.count()) === 0) {
        await database.categories.bulkPut(INITIAL_CATEGORIES);
        seeded = true;
      }

      if ((await database.products.count()) === 0) {
        await database.products.bulkPut(INITIAL_PRODUCTS);
        seeded = true;
      }

      if ((await database.product_bundle_items.count()) === 0) {
        await database.product_bundle_items.bulkPut(INITIAL_PRODUCT_BUNDLE_ITEMS);
        seeded = true;
      }

      return {
        seeded,
        counts: {
          categories: await database.categories.count(),
          products: await database.products.count(),
          bundleItems: await database.product_bundle_items.count(),
        },
      };
    }
  );
}
