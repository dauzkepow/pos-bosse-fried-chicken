/**
 * Layanan Offline-First Katalog Produk, Kategori, & Resep Paket (`src/features/products/catalogService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-02, Bab 3.2, Bab 6.1, & Bab 10.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Offline-First & Optimistic Local Persistence:
 *    Setiap kali Owner menambah/mengedit kategori atau produk (termasuk foto WebP),
 *    perubahan LANGSUNG disimpan ke IndexedDB (`categories`, `products`,
 *    `product_bundle_items`, dan `sync_queue`) dalam 1 transaksi atomik.
 *    Setelah itu barulah sistem mencoba mengirim ke Supabase bila internet aktif.
 *    Jika internet sedang putus, tidak ada error yang menghentikan Owner — item tetap
 *    tersimpan lokal dengan status `'pending'` dan siap dikirim saat online kembali.
 * 2. Soft-Disable (`is_active: false`), bukan HARD DELETE:
 *    Produk yang sudah pernah terjual terikat oleh foreign key `transaction_items`.
 *    Menghapus permanen akan merusak laporan historis; menonaktifkan menjaga arsip utuh.
 * 3. Validasi Resep Paket Anti-Circular:
 *    Produk `bundle` hanya boleh berisi komponen produk bertipe `'single'` (bukan paket
 *    di dalam paket) dan wajib >= 1 komponen, agar perhitungan stok paket selalu presisi.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import { seedLocalDatabaseIfEmpty } from '@/db/seed';
import type {
  CategoryRecord,
  ProductBundleItemRecord,
  ProductRecord,
  ProductType,
} from '@/db/types';
import { generateUUID } from '@/lib/uuid';
import type { ProductWithBundle } from '@/services/dataAdapter/types';
import { getSupabaseClient } from '@/services/supabase/client';
import { uploadBlobToStorage } from '@/services/supabase/storage';
import { useNetworkStore } from '@/stores/useNetworkStore';

export interface SaveCategoryInput {
  id?: string;
  name: string;
  sort_order: number;
  is_active?: boolean;
}

export interface BundleComponentInput {
  component_product_id: string;
  quantity: number;
}

export interface SaveProductInput {
  id?: string;
  category_id: string;
  name: string;
  price: number;
  product_type: ProductType;
  is_track_stock: boolean;
  reset_stock_on_close: boolean;
  current_stock?: number;
  low_stock_threshold?: number;
  is_active?: boolean;
  imageBlob?: Blob | null;
  removeImage?: boolean;
  bundleItems?: BundleComponentInput[];
}

async function refreshPendingBadge(database: BfcLocalDatabase) {
  if (database !== db) return;
  const count = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .count();
  useNetworkStore.getState().setPendingSyncCount(count);
}

/** Mengambil seluruh kategori (termasuk yang nonaktif) terurut `sort_order` untuk Owner. */
export async function getAllCategoriesForOwner(
  database: BfcLocalDatabase = db
): Promise<CategoryRecord[]> {
  await seedLocalDatabaseIfEmpty(database);
  return database.categories.orderBy('sort_order').toArray();
}

/** Mengambil seluruh produk + komponen resep paketnya untuk halaman Kelola Owner. */
export async function getAllProductsWithBundlesForOwner(
  database: BfcLocalDatabase = db
): Promise<ProductWithBundle[]> {
  await seedLocalDatabaseIfEmpty(database);
  const [products, bundleItems] = await Promise.all([
    database.products.toArray(),
    database.product_bundle_items.toArray(),
  ]);

  const bundleMap = new Map<string, ProductBundleItemRecord[]>();
  for (const item of bundleItems) {
    const existing = bundleMap.get(item.bundle_product_id) ?? [];
    existing.push(item);
    bundleMap.set(item.bundle_product_id, existing);
  }

  return products
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((p) => ({
      ...p,
      bundle_items: bundleMap.get(p.id) ?? [],
    }));
}

/** Upsert 1 kategori ke Supabase Cloud jika internet & klien siap. */
export async function pushCategoryToCloud(record: CategoryRecord): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await client.from('categories').upsert(
    {
      id: record.id,
      name: record.name,
      sort_order: record.sort_order,
      is_active: record.is_active,
      updated_at: record.updated_at,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Gagal sinkron kategori ke Supabase: ${error.message}`);
  }
}

/**
 * Menyimpan (tambah/edit) kategori secara Offline-First, lalu sinkron otomatis jika online.
 */
export async function saveCategoryOfflineFirst(
  input: SaveCategoryInput,
  database: BfcLocalDatabase = db
): Promise<{ record: CategoryRecord; syncedToCloud: boolean }> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }

  const nowIso = new Date().toISOString();
  const categoryId = input.id ?? generateUUID();
  const record: CategoryRecord = {
    id: categoryId,
    name: cleanName,
    sort_order: Math.max(1, Math.round(input.sort_order)),
    is_active: input.is_active ?? true,
    updated_at: nowIso,
    sync_status: 'pending',
  };

  let queueSeq: number | undefined;
  await database.transaction(
    'rw',
    [database.categories, database.sync_queue],
    async () => {
      await database.categories.put(record);
      queueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'category',
        entity_id: record.id,
        operation: 'upsert',
        payload: { categoryId: record.id },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  );

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false) {
    try {
      await pushCategoryToCloud(record);
      record.sync_status = 'synced';
      await database.categories.update(record.id, { sync_status: 'synced' });
      if (queueSeq !== undefined) {
        await database.sync_queue.update(queueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman berstatus 'pending' di antrean lokal untuk dikirim ulang nanti
    }
  }

  await refreshPendingBadge(database);
  return { record, syncedToCloud };
}

/** Mengaktifkan atau menonaktifkan kategori (soft-disable) secara Offline-First. */
export async function toggleCategoryActiveOfflineFirst(
  categoryId: string,
  isActive: boolean,
  database: BfcLocalDatabase = db
): Promise<{ record: CategoryRecord; syncedToCloud: boolean }> {
  const existing = await database.categories.get(categoryId);
  if (!existing) {
    throw new Error('Kategori tidak ditemukan.');
  }

  return saveCategoryOfflineFirst(
    {
      id: existing.id,
      name: existing.name,
      sort_order: existing.sort_order,
      is_active: isActive,
    },
    database
  );
}

/**
 * Mengunggah foto WebP (jika ada Blob baru) & menyinkronkan produk + resep paket ke Supabase.
 */
export async function pushProductToCloud(
  product: ProductRecord,
  bundleItems: ProductBundleItemRecord[],
  database: BfcLocalDatabase = db
): Promise<ProductRecord> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  let nextImageUrl = product.image_url;
  if (product.image_blob) {
    nextImageUrl = await uploadBlobToStorage(
      'product-images',
      `products/${product.id}.webp`,
      product.image_blob
    );
  }

  const { error: prodError } = await client.from('products').upsert(
    {
      id: product.id,
      category_id: product.category_id,
      name: product.name,
      price: product.price,
      image_url: nextImageUrl,
      product_type: product.product_type,
      is_track_stock: product.is_track_stock,
      reset_stock_on_close: product.reset_stock_on_close,
      current_stock: product.current_stock,
      low_stock_threshold: product.low_stock_threshold,
      is_active: product.is_active,
      updated_at: product.updated_at,
    },
    { onConflict: 'id' }
  );

  if (prodError) {
    throw new Error(`Gagal sinkron produk ke Supabase: ${prodError.message}`);
  }

  // Ganti seluruh daftar komponen resep paket secara bersih di PostgreSQL
  const { error: delError } = await client
    .from('product_bundle_items')
    .delete()
    .eq('bundle_product_id', product.id);
  if (delError) {
    throw new Error(`Gagal memperbarui komponen resep paket: ${delError.message}`);
  }

  if (product.product_type === 'bundle' && bundleItems.length > 0) {
    const { error: insError } = await client
      .from('product_bundle_items')
      .insert(
        bundleItems.map((b) => ({
          id: b.id,
          bundle_product_id: b.bundle_product_id,
          component_product_id: b.component_product_id,
          quantity: b.quantity,
        }))
      );
    if (insError) {
      throw new Error(`Gagal menyimpan komponen resep paket: ${insError.message}`);
    }
  }

  const updatedProduct: ProductRecord = {
    ...product,
    image_url: nextImageUrl,
    sync_status: 'synced',
  };
  await database.products.update(product.id, {
    image_url: nextImageUrl,
    sync_status: 'synced',
  });

  return updatedProduct;
}

/**
 * Menyimpan produk baru atau perubahan produk + foto WebP + resep paket secara Offline-First.
 */
export async function saveProductOfflineFirst(
  input: SaveProductInput,
  database: BfcLocalDatabase = db
): Promise<{
  product: ProductRecord;
  bundleItems: ProductBundleItemRecord[];
  syncedToCloud: boolean;
}> {
  const cleanName = input.name.trim();
  const cleanPrice = Math.round(Number(input.price));

  if (!cleanName) {
    throw new Error('Nama produk wajib diisi.');
  }
  if (!Number.isFinite(cleanPrice) || cleanPrice < 0) {
    throw new Error('Harga produk tidak valid.');
  }
  if (!input.category_id) {
    throw new Error('Kategori produk wajib dipilih.');
  }

  const productId = input.id ?? generateUUID();
  const nowIso = new Date().toISOString();
  const existing = input.id ? await database.products.get(input.id) : undefined;

  // Validasi ketat resep paket (bundle): anti-kosong & anti-circular bundle
  let normalizedBundleItems: ProductBundleItemRecord[] = [];
  if (input.product_type === 'bundle') {
    const rawItems = input.bundleItems ?? [];
    if (rawItems.length === 0) {
      throw new Error('Produk tipe Paket wajib memiliki minimal 1 komponen stok.');
    }

    // Gabungkan komponen ganda bila user memilih komponen yang sama 2 kali
    const mergedMap = new Map<string, number>();
    for (const item of rawItems) {
      if (!item.component_product_id) continue;
      if (item.component_product_id === productId) {
        throw new Error('Paket tidak boleh merujuk pada dirinya sendiri.');
      }
      const qty = Math.round(Number(item.quantity));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Jumlah potongan komponen paket wajib lebih dari 0.');
      }
      mergedMap.set(
        item.component_product_id,
        (mergedMap.get(item.component_product_id) ?? 0) + qty
      );
    }

    if (mergedMap.size === 0) {
      throw new Error('Pilih komponen potongan ayam atau nasi yang valid.');
    }

    const componentProducts = await database.products.bulkGet(
      Array.from(mergedMap.keys())
    );
    for (const compProd of componentProducts) {
      if (!compProd) {
        throw new Error('Salah satu komponen produk tidak ditemukan.');
      }
      if (compProd.product_type !== 'single') {
        throw new Error(
          `Komponen "${compProd.name}" bertipe Paket. Paket hanya boleh berisi produk Satuan.`
        );
      }
    }

    normalizedBundleItems = Array.from(mergedMap.entries()).map(
      ([componentProductId, quantity]) => ({
        id: generateUUID(),
        bundle_product_id: productId,
        component_product_id: componentProductId,
        quantity,
      })
    );
  }

  // Tentukan gambar akhir lokal: pakai foto baru -> atau hapus -> atau pertahankan foto lama
  const nextBlob = input.removeImage
    ? null
    : input.imageBlob !== undefined
      ? input.imageBlob
      : (existing?.image_blob ?? null);
  const nextUrl = input.removeImage
    ? null
    : input.imageBlob
      ? null
      : (existing?.image_url ?? null);

  let productRecord: ProductRecord = {
    id: productId,
    category_id: input.category_id,
    name: cleanName,
    price: cleanPrice,
    image_url: nextUrl,
    image_blob: nextBlob,
    product_type: input.product_type,
    is_track_stock:
      input.product_type === 'bundle' ? true : input.is_track_stock,
    reset_stock_on_close:
      input.product_type === 'bundle'
        ? true
        : input.is_track_stock
          ? input.reset_stock_on_close
          : false,
    current_stock:
      input.product_type === 'bundle'
        ? 0
        : Math.max(
            0,
            Math.round(input.current_stock ?? existing?.current_stock ?? 0)
          ),
    low_stock_threshold: Math.max(
      0,
      Math.round(
        input.low_stock_threshold ?? existing?.low_stock_threshold ?? 3
      )
    ),
    is_active: input.is_active ?? existing?.is_active ?? true,
    updated_at: nowIso,
    sync_status: 'pending',
  };

  let queueSeq: number | undefined;

  await database.transaction(
    'rw',
    [database.products, database.product_bundle_items, database.sync_queue],
    async () => {
      await database.products.put(productRecord);

      // Hapus resep lama lalu tulis resep baru (bersih meski jumlah komponen berubah)
      await database.product_bundle_items
        .where('bundle_product_id')
        .equals(productId)
        .delete();

      if (normalizedBundleItems.length > 0) {
        await database.product_bundle_items.bulkPut(normalizedBundleItems);
      }

      queueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'product',
        entity_id: productRecord.id,
        operation: 'upsert',
        payload: { productId: productRecord.id },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  );

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false) {
    try {
      productRecord = await pushProductToCloud(
        productRecord,
        normalizedBundleItems,
        database
      );
      if (queueSeq !== undefined) {
        await database.sync_queue.update(queueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman di IndexedDB dengan status 'pending' untuk disinkronkan nanti
    }
  }

  await refreshPendingBadge(database);
  return {
    product: productRecord,
    bundleItems: normalizedBundleItems,
    syncedToCloud,
  };
}

/** Menonaktifkan atau mengaktifkan kembali produk tanpa menghapus histori penjualan. */
export async function toggleProductActiveOfflineFirst(
  productId: string,
  isActive: boolean,
  database: BfcLocalDatabase = db
): Promise<{ product: ProductRecord; syncedToCloud: boolean }> {
  const existing = await database.products.get(productId);
  if (!existing) {
    throw new Error('Produk tidak ditemukan.');
  }

  const bundleItems =
    existing.product_type === 'bundle'
      ? await database.product_bundle_items
          .where('bundle_product_id')
          .equals(productId)
          .toArray()
      : [];

  const result = await saveProductOfflineFirst(
    {
      id: existing.id,
      category_id: existing.category_id,
      name: existing.name,
      price: existing.price,
      product_type: existing.product_type,
      is_track_stock: existing.is_track_stock,
      reset_stock_on_close: existing.reset_stock_on_close,
      current_stock: existing.current_stock,
      low_stock_threshold: existing.low_stock_threshold,
      is_active: isActive,
      bundleItems: bundleItems.map((b) => ({
        component_product_id: b.component_product_id,
        quantity: b.quantity,
      })),
    },
    database
  );

  return { product: result.product, syncedToCloud: result.syncedToCloud };
}
