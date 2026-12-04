/**
 * Utilitas pemformatan & parsing mata uang Rupiah Indonesia (IDR).
 *
 * Aturan bisnis PRD:
 * - Seluruh nominal harga, kembalian, dan laporan disimpan sebagai integer Rupiah bulat
 *   (contoh: Rp 15.000 -> 15000) untuk menghindari galat presisi floating-point.
 */

/**
 * Memformat angka menjadi string Rupiah resmi (contoh: `15000` -> `"Rp 15.000"`).
 * Menangani angka negatif (contoh selisih kas minus `-5000` -> `"-Rp 5.000"`) dan nilai non-numerik.
 */
export function formatIDR(amount: number): string {
  const safeNumber = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safeNumber < 0 ? '-' : '';
  const formatted = Math.abs(safeNumber).toLocaleString('id-ID');
  return `${sign}Rp ${formatted}`;
}

/**
 * Memformat angka Rupiah secara ringkas untuk ruang sempit/grafik
 * (contoh: `1250000` -> `"Rp 1,25 jt"`, `15000` -> `"Rp 15 rb"`).
 */
export function formatCompactIDR(amount: number): string {
  const safeNumber = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safeNumber < 0 ? '-' : '';
  const abs = Math.abs(safeNumber);

  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 2,
    });
    return `${sign}Rp ${val} M`;
  }

  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 2,
    });
    return `${sign}Rp ${val} jt`;
  }

  if (abs >= 1_000) {
    const val = (abs / 1_000).toLocaleString('id-ID', {
      maximumFractionDigits: 1,
    });
    return `${sign}Rp ${val} rb`;
  }

  return formatIDR(safeNumber);
}

/**
 * Mengonversi input teks dari form uang (misal `"Rp 50.000"` atau `"50000"`)
 * menjadi bilangan bulat non-negatif (`50000`).
 */
export function parseIDRInput(raw: string): number {
  const digitsOnly = raw.replace(/\D/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}
