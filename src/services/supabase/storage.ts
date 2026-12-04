/**
 * Utilitas Upload & Public URL Supabase Storage (`src/services/supabase/storage.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 5.1 & Migrasi `0002_rls_and_storage.sql`.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Bucket `'product-images'` dan `'store-assets'` memakai nama file deterministik
 *   (contoh: `products/<uuid>.webp`, `qris.webp`, `logo.webp`) dengan `upsert: true`
 *   agar saat Owner mengganti foto menu atau plakat QRIS, file lama langsung ditimpa
 *   tanpa meninggalkan sampah file yatim di Storage.
 * - Tambahan query `?v=${Date.now()}` pada public URL berfungsi sebagai *cache-buster*
 *   sehingga gambar baru langsung muncul di HP tanpa tertahan cache HTTP lama.
 */
import { getSupabaseClient } from './client';

export type StorageBucketName = 'product-images' | 'store-assets';

export async function uploadBlobToStorage(
  bucket: StorageBucketName,
  objectPath: string,
  blob: Blob
): Promise<string> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase belum dikonfigurasi.');
  }

  const contentType = blob.type || 'image/webp';
  const { error: uploadError } = await client.storage
    .from(bucket)
    .upload(objectPath, blob, {
      contentType,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadError) {
    throw new Error(`Gagal mengunggah gambar ke Storage: ${uploadError.message}`);
  }

  const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
  return `${data.publicUrl}?v=${Date.now()}`;
}
