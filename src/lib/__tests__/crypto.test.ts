/**
 * Unit Test: Kriptografi PBKDF2 PIN 6-Digit (`src/lib/crypto.ts`).
 *
 * Memastikan:
 * 1. `hashPin` + `verifyPin` bekerja akurat untuk PIN 6-digit.
 * 2. Salt unik menghasilkan hash yang berbeda meskipun PIN sama.
 * 3. PIN dengan format salah (kurang dari 6 digit atau huruf) ditolak.
 */
import { describe, expect, it } from 'vitest';
import {
  generateSaltHex,
  hashPin,
  isValidSixDigitPin,
  verifyPin,
} from '@/lib/crypto';

describe('crypto PBKDF2 PIN utilities', () => {
  it('memvalidasi format 6 digit angka secara ketat', () => {
    expect(isValidSixDigitPin('123456')).toBe(true);
    expect(isValidSixDigitPin('000000')).toBe(true);
    expect(isValidSixDigitPin('12345')).toBe(false);
    expect(isValidSixDigitPin('12345a')).toBe(false);
    expect(isValidSixDigitPin('1234567')).toBe(false);
  });

  it('menghasilkan hash PBKDF2 non-plaintext yang berbeda tiap salt dan memverifikasi dengan benar', async () => {
    const salt1 = generateSaltHex();
    const salt2 = generateSaltHex();
    expect(salt1).not.toBe(salt2);

    const hash1 = await hashPin('654321', salt1);
    const hash2 = await hashPin('654321', salt2);

    expect(hash1).toHaveLength(64);
    expect(hash1).not.toContain('654321');
    expect(hash1).not.toBe(hash2);

    expect(await verifyPin('654321', salt1, hash1)).toBe(true);
    expect(await verifyPin('111111', salt1, hash1)).toBe(false);
  });
});
