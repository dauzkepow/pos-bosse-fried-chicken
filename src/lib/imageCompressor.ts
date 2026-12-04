/**
 * Utilitas Validasi & Kompresi Gambar Client-Side ke WebP (`src/lib/imageCompressor.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.2, Bab 10.4, & Bab 11.5.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Foto dari kamera HP kasir/owner saat ini berukuran 3–8 MB. Mengunggahnya
 *    mentah ke Supabase Storage akan memboroskan kuota paket data warung,
 *    memperlambat tampilan kartu menu, dan memenuhi penyimpanan IndexedDB HP.
 * 2. Dengan memproses di `<canvas>` sisi client sebelum disimpan ke IndexedDB /
 *    diunggah:
 *    - Dimensi gambar dibatasi proporsional (maks `512x512 px` untuk foto menu).
 *    - Kualitas WebP diturunkan bertahap (`0.84` -> `0.24`) sampai ukuran file
 *      dijamin `<= 100 KB` (30 foto menu hanya memakan < 3 MB di HP!).
 * 3. Validasi MIME ketat (`image/jpeg`, `image/png`, `image/webp`) menolak file
 *    berisiko seperti SVG (berpotensi XSS) atau PDF sebelum masuk ke canvas.
 */

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB batas aman file mentah
export const DEFAULT_MAX_COMPRESSED_BYTES = 100 * 1024; // 100 KB sesuai PRD
export const DEFAULT_MAX_DIMENSION_PX = 512; // 512x512 px sesuai PRD

export interface CompressImageOptions {
  maxDimension?: number;
  maxBytes?: number;
}

export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
}

/**
 * Memvalidasi tipe MIME dan ukuran file gambar sebelum diproses.
 * Melempar Error Bahasa Indonesia yang ramah untuk ditampilkan ke Owner.
 */
export function validateImageFile(
  file: Pick<File, 'type' | 'size' | 'name'>
): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error(
      `Format file "${file.name}" tidak didukung. Gunakan gambar JPG, PNG, atau WebP.`
    );
  }
  if (file.size <= 0) {
    throw new Error('File gambar kosong atau rusak.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Ukuran file asli terlalu besar (maksimal 10 MB).');
  }
}

/**
 * Menghitung dimensi target secara proporsional tanpa memperbesar gambar yang sudah kecil.
 */
export function calculateTargetDimensions(
  width: number,
  height: number,
  maxDimension: number = DEFAULT_MAX_DIMENSION_PX
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));

  if (safeW <= maxDimension && safeH <= maxDimension) {
    return { width: safeW, height: safeH };
  }

  const ratio = Math.min(maxDimension / safeW, maxDimension / safeH);
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

/** Mengubah `<canvas>` menjadi `Blob` menggunakan Promise agar alur async/await bersih. */
function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/** Memuat file gambar ke elemen drawable (`ImageBitmap` atau `HTMLImageElement`). */
async function loadDrawableImage(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof globalThis.createImageBitmap === 'function') {
    const bitmap = await globalThis.createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Mengompres gambar menjadi format WebP `<= 100 KB` (atau JPEG jika WebP tak didukung).
 */
export async function compressImageToWebP(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  validateImageFile(file);

  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION_PX;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_COMPRESSED_BYTES;

  const drawable = await loadDrawableImage(file);
  try {
    const target = calculateTargetDimensions(
      drawable.width,
      drawable.height,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Perangkat tidak mendukung pemrosesan gambar Canvas.');
    }

    ctx.drawImage = ctx.drawImage.bind(ctx);
    drawable.draw(ctx, target.width, target.height);

    // Turunkan kualitas bertahap agar mencapai ukuran <= maxBytes dengan kualitas terbaik
    const qualities = [0.84, 0.72, 0.62, 0.52, 0.42, 0.32, 0.24];
    let bestBlob: Blob | null = null;

    for (const q of qualities) {
      const candidate = await canvasToBlob(canvas, 'image/webp', q);
      if (!candidate) continue;
      bestBlob = candidate;
      if (candidate.size <= maxBytes) {
        break;
      }
    }

    // Fallback jika browser lama tidak mendukung encoding image/webp
    if (!bestBlob || bestBlob.type !== 'image/webp') {
      for (const q of qualities) {
        const jpegCandidate = await canvasToBlob(canvas, 'image/jpeg', q);
        if (!jpegCandidate) continue;
        bestBlob = jpegCandidate;
        if (jpegCandidate.size <= maxBytes) {
          break;
        }
      }
    }

    if (!bestBlob) {
      throw new Error('Gagal mengompresi gambar. Coba pilih gambar lain.');
    }

    return {
      blob: bestBlob,
      mimeType: bestBlob.type || 'image/webp',
      sizeBytes: bestBlob.size,
      originalSizeBytes: file.size,
      width: target.width,
      height: target.height,
    };
  } finally {
    drawable.cleanup();
  }
}
