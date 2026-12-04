/**
 * Layanan Koneksi & Cetak Web Bluetooth BLE Printer Thermal 58mm (`src/services/bluetoothPrinter/blePrinterService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.6 & Bab 9 (Phase 7).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Printer thermal Bluetooth 58mm dari berbagai merek memakai UUID service GATT yang
 *   beragam (`000018f0-...`, `0000ff00-...`, `49535343-...`, `e7810a71-...`). Karena itu
 *   `requestDevice` menggunakan `acceptAllDevices: true` dengan daftar `optionalServices`
 *   lengkap lalu mencari characteristic pertama yang memiliki properti `write` / `writeWithoutResponse`.
 * - Setiap pengiriman data dipecah memakai `chunkBytes(bytes, 20)` + jeda singkat `20ms`
 *   antar-paket agar printer thermal ekonomis sempat menulis ke kertas tanpa hang.
 * - Jika HP/browser tidak mendukung Web Bluetooth (misal iOS Safari atau mode darurat),
 *   tersedia fallback `printReceiptViaBrowser()` (`@media print` 58mm) dan `openRawBtPrint()`.
 */
import type { ReceiptPreviewTransaction } from '@/components/organisms/ReceiptPreview';
import { usePrinterStore } from '@/stores/usePrinterStore';
import {
  buildRawBtIntentUrl,
  buildReceiptEscPosBytes,
  chunkBytes,
  encodeMonochromeBitmapToEscPos,
  type ReceiptPrintSettings,
} from './escPosEncoder';

/** Daftar UUID GATT Service standar yang umum dipakai printer thermal Bluetooth 58mm */
export const THERMAL_PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
] as const;

export const LAST_PRINTER_NAME_KEY = 'bfc_last_printer_name';

export type PrintMode = 'auto' | 'ble' | 'browser' | 'rawbt';

interface BleCharacteristicLike {
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue: (value: BufferSource) => Promise<void>;
}

interface BleServiceLike {
  getCharacteristics: () => Promise<BleCharacteristicLike[]>;
}

interface BleGattServerLike {
  connected: boolean;
  connect: () => Promise<BleGattServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BleServiceLike>;
  getPrimaryServices?: () => Promise<BleServiceLike[]>;
}

interface BleDeviceLike {
  id?: string;
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener?: (event: string, listener: () => void) => void;
}

let activeDevice: BleDeviceLike | null = null;
let activeCharacteristic: BleCharacteristicLike | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'bluetooth' in navigator &&
    typeof (navigator as unknown as { bluetooth?: { requestDevice?: unknown } })
      .bluetooth?.requestDevice === 'function'
  );
}

export function getSavedPrinterName(): string | null {
  try {
    return typeof localStorage !== 'undefined'
      ? localStorage.getItem(LAST_PRINTER_NAME_KEY)
      : null;
  } catch {
    return null;
  }
}

async function resolveWritableCharacteristic(
  server: BleGattServerLike
): Promise<BleCharacteristicLike> {
  // 1. Coba daftar service UUID populer terlebih dahulu
  for (const serviceUuid of THERMAL_PRINTER_SERVICE_UUIDS) {
    try {
      const service = await server.getPrimaryService(serviceUuid);
      const chars = await service.getCharacteristics();
      const writable = chars.find(
        (c) => c.properties?.writeWithoutResponse || c.properties?.write
      );
      if (writable) return writable;
    } catch {
      // Service tidak tersedia pada model printer ini, lanjut ke kandidat berikutnya
    }
  }

  // 2. Fallback: scan semua primary services yang diekspos printer
  if (typeof server.getPrimaryServices === 'function') {
    const services = await server.getPrimaryServices();
    for (const service of services) {
      const chars = await service.getCharacteristics();
      const writable = chars.find(
        (c) => c.properties?.writeWithoutResponse || c.properties?.write
      );
      if (writable) return writable;
    }
  }

  throw new Error(
    'Characteristic tulis ESC/POS tidak ditemukan pada printer Bluetooth ini.'
  );
}

/**
 * Membuka dialog pairing Web Bluetooth dan menyambungkan ke printer thermal 58mm.
 */
export async function connectBlePrinter(): Promise<{ deviceName: string }> {
  if (!isWebBluetoothSupported()) {
    throw new Error(
      'Browser/perangkat ini belum mendukung Web Bluetooth. Gunakan opsi Cetak Sistem / RawBT.'
    );
  }

  const store = usePrinterStore.getState();
  store.setStatus('connecting');

  try {
    const bt = (
      navigator as unknown as {
        bluetooth: {
          requestDevice: (opts: {
            acceptAllDevices: boolean;
            optionalServices: string[];
          }) => Promise<BleDeviceLike>;
        };
      }
    ).bluetooth;

    const device = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: [...THERMAL_PRINTER_SERVICE_UUIDS],
    });

    if (!device.gatt) {
      throw new Error('Perangkat Bluetooth tidak memiliki layanan GATT.');
    }

    const server = await device.gatt.connect();
    const characteristic = await resolveWritableCharacteristic(server);

    activeDevice = device;
    activeCharacteristic = characteristic;

    device.addEventListener?.('gattserverdisconnected', () => {
      activeCharacteristic = null;
      usePrinterStore
        .getState()
        .setDisconnected('Koneksi printer Bluetooth terputus.');
    });

    const deviceName = device.name?.trim() || 'Printer Thermal 58mm';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LAST_PRINTER_NAME_KEY, deviceName);
      }
    } catch {
      // Abaikan jika storage private terbatas
    }

    store.setConnected(deviceName);
    return { deviceName };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Gagal menyambungkan printer BLE.';
    store.setDisconnected(msg);
    throw err instanceof Error ? err : new Error(msg);
  }
}

/** Memutuskan koneksi printer BLE aktif dengan rapi. */
export function disconnectBlePrinter(): void {
  try {
    if (activeDevice?.gatt?.connected) {
      activeDevice.gatt.disconnect();
    }
  } finally {
    activeDevice = null;
    activeCharacteristic = null;
    usePrinterStore.getState().setDisconnected(null);
  }
}

/**
 * Mengirim buffer ESC/POS melalui GATT BLE secara bertahap (chunked) agar aman
 * terhadap batas MTU 20 byte pada printer thermal mobile.
 */
export async function writeEscPosBytesBle(
  bytes: Uint8Array,
  chunkSize = 20,
  delayMs = 20
): Promise<{ sentChunks: number }> {
  if (!activeCharacteristic || !activeDevice?.gatt?.connected) {
    throw new Error('Printer Bluetooth belum terhubung.');
  }

  const chunks = chunkBytes(bytes, chunkSize);
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    // Salin ke ArrayBuffer baru agar tipe BufferSource strict selalu valid
    const buffer = chunk.slice().buffer;
    if (
      activeCharacteristic.properties?.writeWithoutResponse &&
      typeof activeCharacteristic.writeValueWithoutResponse === 'function'
    ) {
      await activeCharacteristic.writeValueWithoutResponse(buffer);
    } else {
      await activeCharacteristic.writeValue(buffer);
    }

    if (delayMs > 0 && i < chunks.length - 1) {
      await sleep(delayMs);
    }
  }

  return { sentChunks: chunks.length };
}

/**
 * Merasterkan Blob logo warung (opsional) menjadi byte ESC/POS monochrome 160x64px.
 * Jika gagal / berjalan di lingkungan tanpa canvas (seperti test Node), mengembalikan null.
 */
export async function renderLogoBlobToEscPosBytes(
  logoBlob?: Blob | null
): Promise<Uint8Array | null> {
  if (!logoBlob || typeof createImageBitmap !== 'function') return null;

  try {
    const bitmap = await createImageBitmap(logoBlob);
    const targetWidth = 128;
    const ratio = bitmap.height > 0 ? bitmap.height / bitmap.width : 1;
    const targetHeight = Math.max(16, Math.min(96, Math.round(targetWidth * ratio)));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return null;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    return encodeMonochromeBitmapToEscPos(
      imageData.data,
      targetWidth,
      targetHeight
    );
  } catch {
    return null;
  }
}

export async function printReceiptViaBle(
  settings: ReceiptPrintSettings,
  transaction: ReceiptPreviewTransaction
): Promise<{ sentChunks: number }> {
  const logoBytes = await renderLogoBlobToEscPosBytes(settings.logo_blob);
  const escPosBytes = buildReceiptEscPosBytes(settings, transaction, logoBytes);
  return writeEscPosBytesBle(escPosBytes);
}

export function printReceiptViaBrowser(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

export function buildRawBtReceiptUrl(
  settings: ReceiptPrintSettings,
  transaction: ReceiptPreviewTransaction
): string {
  const escPosBytes = buildReceiptEscPosBytes(settings, transaction, null);
  return buildRawBtIntentUrl(escPosBytes);
}

export function openRawBtPrint(
  settings: ReceiptPrintSettings,
  transaction: ReceiptPreviewTransaction
): string {
  const url = buildRawBtReceiptUrl(settings, transaction);
  if (typeof window !== 'undefined') {
    window.location.href = url;
  }
  return url;
}

/**
 * Mencetak struk dengan strategi pintar:
 * - `'ble'`: paksa cetak via Web Bluetooth BLE.
 * - `'rawbt'`: buka intent aplikasi RawBT Android.
 * - `'browser'`: panggil dialog print browser (`@media print` 58mm).
 * - `'auto'`: jika printer BLE sedang terhubung, pakai BLE; jika tidak, pakai Browser Print.
 */
export async function printReceiptSmart(
  settings: ReceiptPrintSettings,
  transaction: ReceiptPreviewTransaction,
  mode: PrintMode = 'auto'
): Promise<{ usedMode: Exclude<PrintMode, 'auto'> }> {
  const printerStatus = usePrinterStore.getState().status;

  if (mode === 'ble' || (mode === 'auto' && printerStatus === 'connected')) {
    await printReceiptViaBle(settings, transaction);
    return { usedMode: 'ble' };
  }

  if (mode === 'rawbt') {
    openRawBtPrint(settings, transaction);
    return { usedMode: 'rawbt' };
  }

  printReceiptViaBrowser();
  return { usedMode: 'browser' };
}
