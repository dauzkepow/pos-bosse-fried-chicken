/**
 * Utilitas Kriptografi PIN Lokal 6-Digit (`src/lib/crypto.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 10.3 (Keamanan PIN Offline Lokal).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Tidak pernah menyimpan PIN dalam bentuk plaintext (`"123456"`), maupun hash
 *    cepat seperti SHA-256 polos, karena PIN 6-digit hanya memiliki 1.000.000
 *    kombinasi yang sangat mudah ditebak oleh serangan brute-force.
 * 2. Menggunakan Web Crypto API bawaan browser (`PBKDF2` + `SHA-256` + `100.000`
 *    iterasi + `unique random salt 16-byte`) yang memperlambat upaya tebakan
 *    tanpa memerlukan library eksternal tambahan.
 * 3. Perbandingan hash memakai `constantTimeEqual` (operasi XOR bitwise pada
 *    setiap karakter) agar waktu eksekusi selalu sama, mencegah *timing attack*.
 */

export const PIN_LENGTH = 6;
export const MAX_PIN_ATTEMPTS = 5;
export const PBKDF2_ITERATIONS = 100_000;

/** Memastikan PIN tepat 6 digit angka (`0`-`9`). */
export function isValidSixDigitPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

/** Mengonversi array byte ke string heksadesimal huruf kecil. */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Mengonversi string heksadesimal kembali ke `Uint8Array`. */
function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length === 0 || clean.length % 2 !== 0) {
    throw new Error('Format salt heksadesimal tidak valid');
  }
  const result = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    result[i / 2] = Number.parseInt(clean.slice(i, i + 2), 16);
  }
  return result;
}

/** Menghasilkan salt acak unik (default 16 byte = 32 karakter hex) per user/perangkat. */
export function generateSaltHex(byteLength: number = 16): string {
  if (
    typeof globalThis.crypto === 'undefined' ||
    typeof globalThis.crypto.getRandomValues !== 'function'
  ) {
    throw new Error('Web Crypto API getRandomValues tidak tersedia di perangkat ini.');
  }
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Mengubah PIN 6-digit + salt menjadi hash PBKDF2-HMAC-SHA256 256-bit (64 char hex).
 */
export async function hashPin(pin: string, saltHex: string): Promise<string> {
  if (!isValidSixDigitPin(pin)) {
    throw new Error('PIN wajib berupa 6 digit angka.');
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      'Web Crypto SubtleCrypto tidak tersedia. Pastikan aplikasi berjalan di konteks HTTPS atau localhost.'
    );
  }

  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  // Salin ke ArrayBuffer baru agar kompatibel ketat dengan TypeScript DOM lib terbaru
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = new Uint8Array(saltBytes.length);
  saltBuffer.set(saltBytes);

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(derivedBits));
}

/** Perbandingan string constant-time agar tidak membocorkan posisi karakter yang cocok. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Memverifikasi kecocokan PIN 6-digit terhadap `saltHex` dan `expectedHashHex` tersimpan.
 */
export async function verifyPin(
  pin: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  if (!isValidSixDigitPin(pin) || !saltHex || !expectedHashHex) {
    return false;
  }
  const computed = await hashPin(pin, saltHex);
  return constantTimeEqual(computed, expectedHashHex);
}
