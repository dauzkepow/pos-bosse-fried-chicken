/**
 * Utilitas tanggal & waktu khusus zona waktu Indonesia Barat (WIB / Asia/Jakarta).
 *
 * Alasan pemakaian zona waktu eksplisit `Asia/Jakarta`:
 * Jam operasional warung BFC adalah 06.00 - 21.00 WIB. Dengan mengunci `timeZone: 'Asia/Jakarta'`,
 * tanggal bisnis (`business_date`) dan kode nota tetap konsisten meski pengaturan jam HP bergeser.
 */

export const WIB_TIMEZONE = 'Asia/Jakarta';

/**
 * Mengonversi input Date atau string ISO menjadi objek Date yang aman.
 */
function toValidDate(date: Date | string): Date {
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * Mengambil tanggal bisnis format `YYYY-MM-DD` berdasarkan zona waktu WIB.
 * Digunakan untuk menandai `cash_sessions.business_date` dan filter harian.
 */
export function getWibBusinessDate(date: Date | string = new Date()): string {
  const d = toValidDate(date);
  // Locale 'en-CA' menghasilkan format standar ISO YYYY-MM-DD secara native
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Memformat jam menjadi `"HH:MM WIB"` (contoh: `"14:18 WIB"`).
 * Menggunakan `hour12: false` dan memaksa pemisah `:` agar konsisten di semua perangkat Android.
 */
export function formatWibTime(date: Date | string = new Date()): string {
  const d = toValidDate(date);
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute} WIB`;
}

/**
 * Memformat tanggal lengkap Bahasa Indonesia (contoh: `"Kamis, 3 Des 2026"`).
 */
export function formatWibFullDate(date: Date | string = new Date()): string {
  const d = toValidDate(date);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WIB_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/**
 * Menghasilkan kode transaksi unik format PRD: `BFC-YYYYMMDD-XXXX`.
 * Contoh: `generateTransactionCode(14, new Date('2026-12-03T10:00:00+07:00'))` -> `"BFC-20261203-0014"`.
 */
export function generateTransactionCode(
  sequence: number,
  date: Date | string = new Date()
): string {
  const compactDate = getWibBusinessDate(date).replace(/-/g, '');
  const safeSeq = Math.max(1, Math.floor(sequence));
  const paddedSeq = String(safeSeq).padStart(4, '0');
  return `BFC-${compactDate}-${paddedSeq}`;
}
