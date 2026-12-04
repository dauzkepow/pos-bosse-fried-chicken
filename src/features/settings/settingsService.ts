/**
 * Layanan Offline-First Pengaturan Toko, Plakat QRIS, Rekening, & Nota 58mm (`src/features/settings/settingsService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-09, Bab 3.2, & Bab 7.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Plakat QRIS & Logo BFC disimpan dalam bentuk `Blob` di IndexedDB (`qris_image_blob`,
 *    `logo_blob`), sekaligus diunggah ke Supabase Storage bucket `'store-assets'` ketika
 *    online. Tujuannya agar saat jam sibuk dan sinyal putus, kasir TETAP bisa menampilkan
 *    plakat QRIS statis ke pembeli serta mencetak logo di struk 58mm secara instan!
 * 2. Fungsi `syncPendingMasterData()` menyatukan sinkronisasi tertunda untuk kategori,
 *    produk, dan pengaturan toko sehingga dapat dipicu langsung dari Hub Kelola Owner
 *    maupun mesin sinkronisasi otomatis di Phase 8.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import {
  INITIAL_STORE_SETTINGS,
  SEED_IDS,
  seedLocalDatabaseIfEmpty,
} from '@/db/seed';
import type { StoreSettingsRecord } from '@/db/types';
import { generateUUID } from '@/lib/uuid';
import {
  pushCategoryToCloud,
  pushProductToCloud,
} from '@/features/products/catalogService';
import { getSupabaseClient } from '@/services/supabase/client';
import { uploadBlobToStorage } from '@/services/supabase/storage';
import { useNetworkStore } from '@/stores/useNetworkStore';

export interface SaveStoreSettingsInput {
  store_name?: string;
  store_address?: string;
  wa_contact?: string;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;
  receipt_header?: string | null;
  receipt_footer?: string;
  updated_by?: string | null;
  logoBlob?: Blob | null;
  removeLogo?: boolean;
  qrisBlob?: Blob | null;
  removeQris?: boolean;
}

async function refreshPendingBadge(database: BfcLocalDatabase) {
  if (database !== db) return;
  const count = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .count();
  useNetworkStore.getState().setPendingSyncCount(count);
}

/** Mengambil pengaturan warung lokal (otomatis menjalankan seed jika DB masih kosong). */
export async function getStoreSettingsLocal(
  database: BfcLocalDatabase = db
): Promise<StoreSettingsRecord> {
  await seedLocalDatabaseIfEmpty(database);
  const existing = await database.store_settings.get(SEED_IDS.storeSettings);
  if (existing) return existing;

  const first = (await database.store_settings.toArray())[0];
  return first ?? INITIAL_STORE_SETTINGS;
}

/** Mengunggah aset gambar (jika ada Blob) & upsert baris `store_settings` ke Supabase. */
export async function pushStoreSettingsToCloud(
  settings: StoreSettingsRecord,
  database: BfcLocalDatabase = db
): Promise<StoreSettingsRecord> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  let nextLogoUrl = settings.logo_url;
  let nextQrisUrl = settings.qris_image_url;

  if (settings.logo_blob) {
    nextLogoUrl = await uploadBlobToStorage(
      'store-assets',
      'logo.webp',
      settings.logo_blob
    );
  }
  if (settings.qris_image_blob) {
    nextQrisUrl = await uploadBlobToStorage(
      'store-assets',
      'qris.webp',
      settings.qris_image_blob
    );
  }

  const { error } = await client.from('store_settings').upsert(
    {
      id: settings.id,
      store_name: settings.store_name,
      store_address: settings.store_address,
      wa_contact: settings.wa_contact,
      logo_url: nextLogoUrl,
      qris_image_url: nextQrisUrl,
      bank_name: settings.bank_name,
      bank_account_number: settings.bank_account_number,
      bank_account_holder: settings.bank_account_holder,
      receipt_header: settings.receipt_header,
      receipt_footer: settings.receipt_footer,
      updated_by: settings.updated_by,
      updated_at: settings.updated_at,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Gagal sinkron pengaturan warung: ${error.message}`);
  }

  const syncedRecord: StoreSettingsRecord = {
    ...settings,
    logo_url: nextLogoUrl,
    qris_image_url: nextQrisUrl,
    sync_status: 'synced',
  };

  await database.store_settings.update(settings.id, {
    logo_url: nextLogoUrl,
    qris_image_url: nextQrisUrl,
    sync_status: 'synced',
  });

  return syncedRecord;
}

/**
 * Menyimpan perubahan QRIS, rekening transfer, logo, alamat, WA, atau footer nota
 * secara Offline-First (langsung aman di IndexedDB + antrean sync).
 */
export async function saveStoreSettingsOfflineFirst(
  input: SaveStoreSettingsInput,
  database: BfcLocalDatabase = db
): Promise<{ settings: StoreSettingsRecord; syncedToCloud: boolean }> {
  const current = await getStoreSettingsLocal(database);
  const nowIso = new Date().toISOString();

  const nextStoreName =
    input.store_name !== undefined ? input.store_name.trim() : current.store_name;
  const nextAddress =
    input.store_address !== undefined
      ? input.store_address.trim()
      : current.store_address;
  const nextWa =
    input.wa_contact !== undefined ? input.wa_contact.trim() : current.wa_contact;

  if (!nextStoreName) {
    throw new Error('Nama warung wajib diisi.');
  }
  if (!nextAddress) {
    throw new Error('Alamat warung wajib diisi.');
  }

  const nextLogoBlob = input.removeLogo
    ? null
    : input.logoBlob !== undefined
      ? input.logoBlob
      : (current.logo_blob ?? null);
  const nextLogoUrl = input.removeLogo
    ? null
    : input.logoBlob
      ? null
      : current.logo_url;

  const nextQrisBlob = input.removeQris
    ? null
    : input.qrisBlob !== undefined
      ? input.qrisBlob
      : (current.qris_image_blob ?? null);
  const nextQrisUrl = input.removeQris
    ? null
    : input.qrisBlob
      ? null
      : current.qris_image_url;

  let nextRecord: StoreSettingsRecord = {
    ...current,
    store_name: nextStoreName,
    store_address: nextAddress,
    wa_contact: nextWa || '0851-7851-8256',
    logo_blob: nextLogoBlob,
    logo_url: nextLogoUrl,
    qris_image_blob: nextQrisBlob,
    qris_image_url: nextQrisUrl,
    bank_name:
      input.bank_name !== undefined
        ? input.bank_name?.trim() || null
        : current.bank_name,
    bank_account_number:
      input.bank_account_number !== undefined
        ? input.bank_account_number?.trim() || null
        : current.bank_account_number,
    bank_account_holder:
      input.bank_account_holder !== undefined
        ? input.bank_account_holder?.trim() || null
        : current.bank_account_holder,
    receipt_header:
      input.receipt_header !== undefined
        ? input.receipt_header?.trim() || null
        : current.receipt_header,
    receipt_footer:
      input.receipt_footer !== undefined
        ? input.receipt_footer.trim() ||
          'Terima kasih telah berbelanja di Bosse Fried Chicken!'
        : current.receipt_footer,
    updated_by: input.updated_by ?? current.updated_by,
    updated_at: nowIso,
    sync_status: 'pending',
  };

  let queueSeq: number | undefined;
  await database.transaction(
    'rw',
    [database.store_settings, database.sync_queue],
    async () => {
      await database.store_settings.put(nextRecord);
      queueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'store_settings',
        entity_id: nextRecord.id,
        operation: 'upsert',
        payload: { settingsId: nextRecord.id },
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
      nextRecord = await pushStoreSettingsToCloud(nextRecord, database);
      if (queueSeq !== undefined) {
        await database.sync_queue.update(queueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }
      syncedToCloud = true;
    } catch {
      // Tetap tersimpan lokal berstatus 'pending'
    }
  }

  await refreshPendingBadge(database);
  return { settings: nextRecord, syncedToCloud };
}

/**
 * Menyinkronkan seluruh antrean master data (`category`, `product`, `store_settings`)
 * yang tertunda di `sync_queue` ke Supabase Cloud & Storage.
 */
export async function syncPendingMasterData(
  database: BfcLocalDatabase = db
): Promise<{ syncedCount: number; failedCount: number }> {
  const client = getSupabaseClient();
  if (!client || navigator.onLine === false) {
    return { syncedCount: 0, failedCount: 0 };
  }

  const pendingItems = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .sortBy('seq');

  let syncedCount = 0;
  let failedCount = 0;

  for (const item of pendingItems) {
    if (
      item.entity_type !== 'category' &&
      item.entity_type !== 'product' &&
      item.entity_type !== 'store_settings'
    ) {
      continue;
    }

    try {
      if (item.entity_type === 'category') {
        const cat = await database.categories.get(item.entity_id);
        if (cat) {
          await pushCategoryToCloud(cat);
          await database.categories.update(cat.id, { sync_status: 'synced' });
        }
      } else if (item.entity_type === 'product') {
        const prod = await database.products.get(item.entity_id);
        if (prod) {
          const bundles = await database.product_bundle_items
            .where('bundle_product_id')
            .equals(prod.id)
            .toArray();
          await pushProductToCloud(prod, bundles, database);
        }
      } else if (item.entity_type === 'store_settings') {
        const settings = await database.store_settings.get(item.entity_id);
        if (settings) {
          await pushStoreSettingsToCloud(settings, database);
        }
      }

      if (item.seq !== undefined) {
        await database.sync_queue.update(item.seq, {
          sync_status: 'synced',
          last_error: null,
          updated_at: new Date().toISOString(),
        });
      }
      syncedCount += 1;
    } catch (err) {
      failedCount += 1;
      if (item.seq !== undefined) {
        await database.sync_queue.update(item.seq, {
          retry_count: item.retry_count + 1,
          last_error: err instanceof Error ? err.message : 'Gagal sinkron',
          updated_at: new Date().toISOString(),
        });
      }
    }
  }

  await refreshPendingBadge(database);
  return { syncedCount, failedCount };
}
