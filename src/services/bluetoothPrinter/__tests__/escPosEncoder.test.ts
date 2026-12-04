/**
 * Unit Test: Encoder ESC/POS 58mm & Packet Chunker (`src/services/bluetoothPrinter/__tests__/escPosEncoder.test.ts`).
 *
 * Memverifikasi seluruh konten wajib struk PRD Bab 3.6:
 * - Header ESC/POS (`ESC @`), lebar format 32 kolom, nama warung, alamat,
 *   WA Partai Besar `0851-7851-8256`, kode nota, item + catatan pedas, metode bayar,
 *   kembalian, footer, `encodeMonochromeBitmapToEscPos()`, `chunkBytes()`, dan RawBT URL.
 */
import { describe, expect, it } from 'vitest';
import {
  buildRawBtIntentUrl,
  buildReceiptEscPosBytes,
  chunkBytes,
  encodeMonochromeBitmapToEscPos,
  formatTwoColumns,
  THERMAL_58MM_COLS,
  wrapText,
} from '@/services/bluetoothPrinter/escPosEncoder';

describe('ESC/POS 58mm Encoder (Phase 7)', () => {
  it('memformat baris dua kolom tepat 32 karakter dan membungkus teks panjang', () => {
    const line = formatTwoColumns('Dada Geprek + Nasi', 'Rp 18.000');
    expect(line.length).toBe(THERMAL_58MM_COLS);
    expect(line).toContain('Dada Geprek + Nasi');
    expect(line).toContain('Rp 18.000');

    const wrapped = wrapText(
      'Jl. Raya Perkampungan Sejahtera No. 88 RT 04 RW 02',
      32
    );
    expect(wrapped.length).toBeGreaterThan(1);
    for (const part of wrapped) {
      expect(part.length).toBeLessThanOrEqual(32);
    }
  });

  it('menyusun payload ESC/POS lengkap dengan WA 0851-7851-8256, catatan pedas, & kembalian', () => {
    const bytes = buildReceiptEscPosBytes(
      {
        store_name: 'BFC - Bosse Fried Chicken',
        store_address: 'Jl. Melati No. 12',
        wa_contact: '0851-7851-8256',
        logo_url: null,
        logo_blob: null,
        receipt_header: 'Crispy & Gurih',
        receipt_footer: 'Terima kasih telah berbelanja!',
      },
      {
        code: 'BFC-20261205-0007',
        createdAtLabel: '14:20 WIB',
        cashierName: 'Siti Kasir',
        paymentMethod: 'cash',
        totalAmount: 30000,
        amountPaid: 50000,
        changeAmount: 20000,
        status: 'completed',
        items: [
          {
            name: 'Dada Geprek + Nasi',
            price: 18000,
            quantity: 1,
            notes: 'Level 4, Sambal Pisah',
          },
          {
            name: 'Dada',
            price: 12000,
            quantity: 1,
            notes: null,
          },
        ],
      }
    );

    // Header inisialisasi printer ESC @ (0x1B 0x40)
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);

    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toContain('BFC - Bosse Fried Chicken');
    expect(decoded).toContain('0851-7851-8256');
    expect(decoded).toContain('BFC-20261205-0007');
    expect(decoded).toContain('Level 4, Sambal Pisah');
    expect(decoded).toContain('Bayar (CASH)');
    expect(decoded).toContain('Kembalian');
    expect(decoded).toContain('Terima kasih telah berbelanja!');

    // Verifikasi chunking MTU 20 byte + RawBT Base64 URL
    const chunks = chunkBytes(bytes, 20);
    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks[0].length).toBe(20);
    expect(chunks[chunks.length - 1].length).toBeLessThanOrEqual(20);

    const rawbtUrl = buildRawBtIntentUrl(bytes);
    expect(rawbtUrl.startsWith('rawbt:base64,')).toBe(true);
  });

  it('mengonversi raster piksel menjadi perintah bitmap monochrome GS v 0', () => {
    const width = 16;
    const height = 2;
    const rgba = new Uint8ClampedArray(width * height * 4);
    // Baris 0 piksel hitam penuh, baris 1 putih penuh
    for (let x = 0; x < width; x += 1) {
      const idx0 = x * 4;
      rgba[idx0] = 0;
      rgba[idx0 + 1] = 0;
      rgba[idx0 + 2] = 0;
      rgba[idx0 + 3] = 255;

      const idx1 = (width + x) * 4;
      rgba[idx1] = 255;
      rgba[idx1 + 1] = 255;
      rgba[idx1 + 2] = 255;
      rgba[idx1 + 3] = 255;
    }

    const bitmapCmd = encodeMonochromeBitmapToEscPos(rgba, width, height);
    // Mengandung GS v 0 (0x1D 0x76 0x30)
    expect(Array.from(bitmapCmd)).toContain(0x1d);
    expect(Array.from(bitmapCmd)).toContain(0x76);
    expect(Array.from(bitmapCmd)).toContain(0x30);
  });
});
