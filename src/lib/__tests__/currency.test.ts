/**
 * Unit Test: Utilitas Rupiah (`src/lib/currency.ts`).
 * Memastikan format harga, selisih kas negatif, pembulatan, dan parsing input bekerja akurat.
 */
import { describe, expect, it } from 'vitest';
import { formatCompactIDR, formatIDR, parseIDRInput } from '@/lib/currency';

describe('formatIDR', () => {
  it('memformat bilangan positif ke format Rupiah Indonesia', () => {
    expect(formatIDR(15000)).toBe('Rp 15.000');
    expect(formatIDR(1000)).toBe('Rp 1.000');
    expect(formatIDR(1250000)).toBe('Rp 1.250.000');
  });

  it('memformat nol dan angka negatif (untuk selisih kas minus)', () => {
    expect(formatIDR(0)).toBe('Rp 0');
    expect(formatIDR(-5000)).toBe('-Rp 5.000');
  });

  it('membulatkan desimal dan menjaga nilai NaN/Infinity tetap aman', () => {
    expect(formatIDR(15000.6)).toBe('Rp 15.001');
    expect(formatIDR(Number.NaN)).toBe('Rp 0');
    expect(formatIDR(Number.POSITIVE_INFINITY)).toBe('Rp 0');
  });
});

describe('formatCompactIDR', () => {
  it('memformat jutaan dan ribuan dengan ringkas', () => {
    expect(formatCompactIDR(1_250_000)).toBe('Rp 1,25 jt');
    expect(formatCompactIDR(15_000)).toBe('Rp 15 rb');
    expect(formatCompactIDR(500)).toBe('Rp 500');
  });
});

describe('parseIDRInput', () => {
  it('mengambil digit angka bersih dari teks input user', () => {
    expect(parseIDRInput('Rp 50.000')).toBe(50000);
    expect(parseIDRInput('abc12000xyz')).toBe(12000);
    expect(parseIDRInput('')).toBe(0);
  });
});
