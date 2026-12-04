/**
 * Generator UUID v4 di sisi client (Offline-Safe).
 *
 * Mengapa wajib dibuat di HP client?
 * Pada arsitektur Offline-First (PRD Bab 7.1 & Bab 8), transaksi harus langsung memiliki ID unik
 * sebelum dikirim ke Supabase agar proses `UPSERT` bersifat idempoten (aman jika sinkronisasi
 * terputus lalu diulang berkali-kali tanpa membuat transaksi ganda).
 */
export function generateUUID(): string {
  // Gunakan Web Crypto API bawaan browser modern jika tersedia
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  // Fallback RFC 4122 v4 berbasis crypto.getRandomValues untuk WebView lama
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    // Set bit versi 4 (0100xxxx) dan varian RFC 4122 (10xxxxxx)
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  // Fallback darurat terakhir (hanya jika API crypto tidak tersedia sama sekali di environment uji)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = Math.floor(Math.random() * 16);
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}
