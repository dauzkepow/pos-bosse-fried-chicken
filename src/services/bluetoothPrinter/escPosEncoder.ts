/**
 * Encoder Perintah ESC/POS Printer Thermal 58mm (`src/services/bluetoothPrinter/escPosEncoder.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.6 & Bab 9 (Phase 7).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Printer thermal 58mm memiliki lebar cetak standar **32 karakter per baris** (font A 12x24)
 *   dan kapasitas buffer BLE GATT terbatas (sering kali hanya MTU 20 byte pada printer kasir
 *   ekonomis seperti Eppos, Panda, RPP02N, atau VSC).
 * - Karena itu kita menyusun byte ESC/POS secara eksplisit (`Uint8Array`) dan menyediakan
 *   `chunkBytes(bytes, 20)` agar transmisi ke BLE characteristic tidak pernah memutus koneksi
 *   atau membuat huruf berantakan (*buffer overflow*).
 * - Juga disediakan `encodeMonochromeBitmapToEscPos()` (`GS v 0`) untuk mencetak logo BFC
 *   dalam skala hitam-putih murni (1 bit per piksel, lebar kelipatan 8 maks 192px) serta
 *   `buildRawBtIntentUrl()` sebagai jalur cadangan di Android via aplikasi RawBT.
 */
import type { ReceiptPreviewTransaction } from '@/components/organisms/ReceiptPreview';
import type { StoreSettingsRecord } from '@/db/types';
import { formatIDR } from '@/lib/currency';

export const THERMAL_58MM_COLS = 32;

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export const ESC_POS_CMD = {
  INIT: [ESC, 0x40],
  ALIGN_LEFT: [ESC, 0x61, 0x00],
  ALIGN_CENTER: [ESC, 0x61, 0x01],
  ALIGN_RIGHT: [ESC, 0x61, 0x02],
  BOLD_ON: [ESC, 0x45, 0x01],
  BOLD_OFF: [ESC, 0x45, 0x00],
  SIZE_NORMAL: [GS, 0x21, 0x00],
  DOUBLE_HEIGHT_ON: [GS, 0x21, 0x01],
  PARTIAL_CUT: [GS, 0x56, 0x42, 0x00],
} as const;

export type ReceiptPrintSettings = Pick<
  StoreSettingsRecord,
  | 'store_name'
  | 'store_address'
  | 'wa_contact'
  | 'logo_url'
  | 'logo_blob'
  | 'receipt_header'
  | 'receipt_footer'
>;

/**
 * Membersihkan karakter non-ASCII agar aman dicetak oleh firmware ESC/POS standar
 * yang umumnya hanya mendukung halaman kode CP437 / ASCII dasar.
 */
export function toPrinterAscii(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Membungkus teks panjang menjadi beberapa baris dengan lebar maksimum `width` kolom. */
export function wrapText(text: string, width = THERMAL_58MM_COLS): string[] {
  const clean = toPrinterAscii(text);
  if (!clean) return [];
  if (clean.length <= width) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= width) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

/** Memformat 1 baris dua kolom (label kiri, nominal kanan) selebar tepat 32 karakter. */
export function formatTwoColumns(
  leftText: string,
  rightText: string,
  width = THERMAL_58MM_COLS
): string {
  const left = toPrinterAscii(leftText);
  const right = toPrinterAscii(rightText);

  if (left.length + right.length + 1 <= width) {
    const spaces = ' '.repeat(width - left.length - right.length);
    return `${left}${spaces}${right}`;
  }

  const maxLeft = Math.max(4, width - right.length - 1);
  const truncatedLeft =
    left.length > maxLeft ? `${left.slice(0, maxLeft - 1)}.` : left;
  const spaces = ' '.repeat(Math.max(1, width - truncatedLeft.length - right.length));
  return `${truncatedLeft}${spaces}${right}`;
}

function encodeAsciiLine(line: string): number[] {
  const safe = toPrinterAscii(line);
  const bytes: number[] = [];
  for (let i = 0; i < safe.length; i += 1) {
    bytes.push(safe.charCodeAt(i) & 0x7f);
  }
  bytes.push(LF);
  return bytes;
}

/**
 * Mengonversi data piksel RGBA menjadi perintah raster bitmap ESC/POS (`GS v 0`)
 * dalam mode 1-bit monochrome (threshold luminance < 140 = hitam).
 */
export function encodeMonochromeBitmapToEscPos(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const safeWidth = Math.max(8, Math.min(192, Math.floor(width / 8) * 8));
  const bytesPerRow = safeWidth / 8;
  const output: number[] = [
    ...ESC_POS_CMD.ALIGN_CENTER,
    GS,
    0x76,
    0x30,
    0x00,
    bytesPerRow & 0xff,
    (bytesPerRow >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ];

  for (let y = 0; y < height; y += 1) {
    for (let byteIdx = 0; byteIdx < bytesPerRow; byteIdx += 1) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit += 1) {
        const x = byteIdx * 8 + bit;
        const offset = (y * width + x) * 4;
        const r = rgba[offset] ?? 255;
        const g = rgba[offset + 1] ?? 255;
        const b = rgba[offset + 2] ?? 255;
        const a = rgba[offset + 3] ?? 255;
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        // Piksel gelap dan tidak transparan dicetak sebagai titik hitam (bit = 1)
        if (a > 128 && luminance < 140) {
          byte |= 1 << (7 - bit);
        }
      }
      output.push(byte);
    }
  }

  output.push(LF);
  return new Uint8Array(output);
}

/**
 * Membangun payload byte ESC/POS 58mm lengkap untuk 1 transaksi struk BFC.
 * Mencakup semua konten wajib PRD Bab 3.6:
 * - Logo bitmap (opsional) + Nama Warung + Alamat + WA Partai Besar `0851-7851-8256`
 * - Kode Transaksi, Waktu WIB, Nama Kasir, Banner VOID (jika dibatalkan)
 * - Rincian Item + Catatan Pedas / Sambal Pisah
 * - Total, Metode Bayar, Nominal Bayar, Kembalian, dan Footer Nota.
 */
export function buildReceiptEscPosBytes(
  settings: ReceiptPrintSettings,
  transaction: ReceiptPreviewTransaction,
  logoRasterBytes?: Uint8Array | null
): Uint8Array {
  const buf: number[] = [...ESC_POS_CMD.INIT];
  const divider = '-'.repeat(THERMAL_58MM_COLS);

  // 1. Header & Logo Warung
  if (logoRasterBytes && logoRasterBytes.length > 0) {
    for (const b of logoRasterBytes) buf.push(b);
  }

  buf.push(...ESC_POS_CMD.ALIGN_CENTER, ...ESC_POS_CMD.BOLD_ON);
  for (const line of wrapText(settings.store_name || 'BFC - Bosse Fried Chicken')) {
    buf.push(...encodeAsciiLine(line));
  }
  buf.push(...ESC_POS_CMD.BOLD_OFF);

  for (const line of wrapText(settings.store_address || '')) {
    buf.push(...encodeAsciiLine(line));
  }
  buf.push(
    ...encodeAsciiLine(`WA Partai Besar: ${settings.wa_contact || '0851-7851-8256'}`)
  );

  if (settings.receipt_header) {
    for (const line of wrapText(settings.receipt_header)) {
      buf.push(...encodeAsciiLine(line));
    }
  }

  buf.push(...ESC_POS_CMD.ALIGN_LEFT, ...encodeAsciiLine(divider));

  // 2. Metadata Nota
  buf.push(...encodeAsciiLine(formatTwoColumns('No', transaction.code)));
  buf.push(...encodeAsciiLine(formatTwoColumns('Waktu', transaction.createdAtLabel)));
  buf.push(...encodeAsciiLine(formatTwoColumns('Kasir', transaction.cashierName)));

  if (transaction.status === 'voided') {
    buf.push(
      ...ESC_POS_CMD.ALIGN_CENTER,
      ...ESC_POS_CMD.BOLD_ON,
      ...encodeAsciiLine('*** TRANSAKSI VOID ***'),
      ...ESC_POS_CMD.BOLD_OFF,
      ...ESC_POS_CMD.ALIGN_LEFT
    );
  }

  buf.push(...encodeAsciiLine(divider));

  // 3. Rincian Item & Catatan Pedas
  for (const item of transaction.items) {
    const subtotalText = formatIDR(item.price * item.quantity);
    buf.push(...ESC_POS_CMD.BOLD_ON);
    buf.push(...encodeAsciiLine(formatTwoColumns(item.name, subtotalText)));
    buf.push(...ESC_POS_CMD.BOLD_OFF);
    buf.push(...encodeAsciiLine(`  ${item.quantity} x ${formatIDR(item.price)}`));

    if (item.notes && item.notes.trim()) {
      for (const noteLine of wrapText(`- ${item.notes}`, THERMAL_58MM_COLS - 2)) {
        buf.push(...encodeAsciiLine(`  ${noteLine}`));
      }
    }
  }

  buf.push(...encodeAsciiLine(divider));

  // 4. Total & Pembayaran
  buf.push(...ESC_POS_CMD.BOLD_ON);
  buf.push(
    ...encodeAsciiLine(formatTwoColumns('TOTAL', formatIDR(transaction.totalAmount)))
  );
  buf.push(...ESC_POS_CMD.BOLD_OFF);
  buf.push(
    ...encodeAsciiLine(
      formatTwoColumns(
        `Bayar (${transaction.paymentMethod.toUpperCase()})`,
        formatIDR(transaction.amountPaid)
      )
    )
  );

  if (transaction.paymentMethod === 'cash') {
    buf.push(...ESC_POS_CMD.BOLD_ON);
    buf.push(
      ...encodeAsciiLine(
        formatTwoColumns('Kembalian', formatIDR(transaction.changeAmount))
      )
    );
    buf.push(...ESC_POS_CMD.BOLD_OFF);
  }

  buf.push(...encodeAsciiLine(divider));

  // 5. Footer Ucapan Terima Kasih & Feed Kertas
  buf.push(...ESC_POS_CMD.ALIGN_CENTER);
  for (const line of wrapText(
    settings.receipt_footer || 'Terima kasih telah berbelanja di BFC!'
  )) {
    buf.push(...encodeAsciiLine(line));
  }
  buf.push(LF, LF, LF, ...ESC_POS_CMD.PARTIAL_CUT);

  return new Uint8Array(buf);
}

/**
 * Memecah array byte menjadi potongan kecil (default 20 byte per paket BLE GATT)
 * agar buffer printer thermal 58mm tidak meluap saat menerima struk panjang.
 */
export function chunkBytes(
  data: Uint8Array,
  chunkSize = 20
): Uint8Array[] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < data.length; offset += safeSize) {
    chunks.push(data.slice(offset, offset + safeSize));
  }
  return chunks;
}

/** Mengonversi Uint8Array menjadi Base64 standar untuk RawBT Intent URL Android. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

/** Membangun URL Intent RawBT (`rawbt:base64,...`) untuk cetak cadangan di HP Android. */
export function buildRawBtIntentUrl(bytes: Uint8Array): string {
  return `rawbt:base64,${bytesToBase64(bytes)}`;
}
