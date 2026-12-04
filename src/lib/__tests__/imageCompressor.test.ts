/**
 * Unit Test: Validasi & Kalkulasi Dimensi Kompresor Gambar WebP (`src/lib/imageCompressor.ts`).
 */
import { describe, expect, it } from 'vitest';
import {
  calculateTargetDimensions,
  MAX_RAW_IMAGE_BYTES,
  validateImageFile,
} from '@/lib/imageCompressor';

describe('imageCompressor utilities', () => {
  it('menerima file JPG, PNG, dan WebP berukuran wajar', () => {
    expect(() =>
      validateImageFile({ type: 'image/jpeg', size: 250_000, name: 'dada.jpg' })
    ).not.toThrow();
    expect(() =>
      validateImageFile({ type: 'image/png', size: 500_000, name: 'qris.png' })
    ).not.toThrow();
    expect(() =>
      validateImageFile({ type: 'image/webp', size: 50_000, name: 'logo.webp' })
    ).not.toThrow();
  });

  it('menolak file SVG, PDF, kosong, atau melebihi batas 10 MB', () => {
    expect(() =>
      validateImageFile({ type: 'image/svg+xml', size: 2048, name: 'xss.svg' })
    ).toThrow(/tidak didukung/i);
    expect(() =>
      validateImageFile({ type: 'application/pdf', size: 2048, name: 'nota.pdf' })
    ).toThrow(/tidak didukung/i);
    expect(() =>
      validateImageFile({ type: 'image/png', size: 0, name: 'kosong.png' })
    ).toThrow(/kosong/i);
    expect(() =>
      validateImageFile({
        type: 'image/jpeg',
        size: MAX_RAW_IMAGE_BYTES + 1,
        name: 'besar.jpg',
      })
    ).toThrow(/terlalu besar/i);
  });

  it('mengecilkan dimensi secara proporsional tanpa memperbesar gambar kecil', () => {
    expect(calculateTargetDimensions(1024, 512, 512)).toEqual({
      width: 512,
      height: 256,
    });
    expect(calculateTargetDimensions(600, 1200, 512)).toEqual({
      width: 256,
      height: 512,
    });
    expect(calculateTargetDimensions(300, 200, 512)).toEqual({
      width: 300,
      height: 200,
    });
  });
});
