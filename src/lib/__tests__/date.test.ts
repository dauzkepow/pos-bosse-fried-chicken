/**
 * Unit Test: Utilitas Tanggal WIB & Generator Kode Nota (`src/lib/date.ts`).
 * Memastikan zona waktu `Asia/Jakarta` selalu konsisten untuk pembukuan harian BFC.
 */
import { describe, expect, it } from 'vitest';
import {
  formatWibTime,
  generateTransactionCode,
  getWibBusinessDate,
} from '@/lib/date';

describe('date WIB utilities', () => {
  it('menghasilkan tanggal bisnis YYYY-MM-DD sesuai zona WIB', () => {
    // 2026-12-03T18:30:00Z = 2026-12-04 01:30 WIB (sudah ganti hari di Jakarta)
    const lateUtcDate = new Date('2026-12-03T18:30:00Z');
    expect(getWibBusinessDate(lateUtcDate)).toBe('2026-12-04');
  });

  it('memformat jam WIB dengan pemisah titik dua yang konsisten', () => {
    const sample = new Date('2026-12-03T14:18:00+07:00');
    expect(formatWibTime(sample)).toBe('14:18 WIB');
  });

  it('membuat kode transaksi sesuai format PRD BFC-YYYYMMDD-XXXX', () => {
    const sample = new Date('2026-12-03T09:00:00+07:00');
    expect(generateTransactionCode(14, sample)).toBe('BFC-20261203-0014');
    expect(generateTransactionCode(1, sample)).toBe('BFC-20261203-0001');
  });
});
