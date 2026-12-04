/**
 * Unit Test: Layanan Web Bluetooth BLE Printer & Fallback (`src/services/bluetoothPrinter/__tests__/blePrinterService.test.ts`).
 *
 * Menguji:
 * 1. Pairing BLE via mock `navigator.bluetooth` -> update `usePrinterStore`.
 * 2. Pengiriman payload struk terpecah (chunked) ke GATT characteristic.
 * 3. Putus koneksi & mode fallback `rawbt` + `browser`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildRawBtReceiptUrl,
  connectBlePrinter,
  disconnectBlePrinter,
  printReceiptSmart,
  writeEscPosBytesBle,
} from '@/services/bluetoothPrinter/blePrinterService';
import { usePrinterStore } from '@/stores/usePrinterStore';

describe('Web Bluetooth Printer Service (Phase 7)', () => {
  const originalNavigatorBluetooth = (
    navigator as unknown as { bluetooth?: unknown }
  ).bluetooth;

  afterEach(() => {
    disconnectBlePrinter();
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: originalNavigatorBluetooth,
    });
    vi.restoreAllMocks();
  });

  it('melakukan pairing BLE, mengirim data chunked 20 byte, dan memutus koneksi dengan bersih', async () => {
    const writtenChunks: Uint8Array[] = [];
    const disconnectSpy = vi.fn();

    const mockChar = {
      properties: { writeWithoutResponse: true, write: true },
      writeValueWithoutResponse: vi.fn(async (buf: BufferSource) => {
        writtenChunks.push(new Uint8Array(buf as ArrayBuffer));
      }),
      writeValue: vi.fn(async () => {}),
    };

    const mockServer = {
      connected: true,
      connect: vi.fn(),
      disconnect: disconnectSpy,
      getPrimaryService: vi.fn(async () => ({
        getCharacteristics: async () => [mockChar],
      })),
    };
    mockServer.connect.mockResolvedValue(mockServer);

    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: {
        requestDevice: vi.fn(async () => ({
          id: 'printer-bfc-58',
          name: 'RPP02N-BFC',
          gatt: mockServer,
        })),
      },
    });

    const conn = await connectBlePrinter();
    expect(conn.deviceName).toBe('RPP02N-BFC');
    expect(usePrinterStore.getState().status).toBe('connected');

    const payload = new Uint8Array(45).fill(0x41);
    const writeRes = await writeEscPosBytesBle(payload, 20, 0);
    expect(writeRes.sentChunks).toBe(3); // 20 + 20 + 5
    expect(writtenChunks).toHaveLength(3);
    expect(writtenChunks[2].length).toBe(5);

    // Uji printReceiptSmart('auto') saat BLE terhubung
    const smartRes = await printReceiptSmart(
      {
        store_name: 'BFC Warung',
        store_address: 'Jl. Mawar',
        wa_contact: '0851-7851-8256',
        logo_url: null,
        logo_blob: null,
        receipt_header: null,
        receipt_footer: 'Terima kasih',
      },
      {
        code: 'BFC-20261205-0001',
        createdAtLabel: '08:00 WIB',
        cashierName: 'Kasir 1',
        paymentMethod: 'cash',
        totalAmount: 12000,
        amountPaid: 12000,
        changeAmount: 0,
        items: [{ name: 'Dada', price: 12000, quantity: 1 }],
      },
      'auto'
    );
    expect(smartRes.usedMode).toBe('ble');

    disconnectBlePrinter();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(usePrinterStore.getState().status).toBe('disconnected');
  });

  it('menggunakan fallback browser print saat printer BLE tidak terhubung dan menghasilkan URL RawBT valid', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const settings = {
      store_name: 'BFC Warung',
      store_address: 'Jl. Mawar',
      wa_contact: '0851-7851-8256',
      logo_url: null,
      logo_blob: null,
      receipt_header: null,
      receipt_footer: 'Terima kasih',
    };
    const tx = {
      code: 'BFC-20261205-0002',
      createdAtLabel: '09:00 WIB',
      cashierName: 'Kasir 1',
      paymentMethod: 'qris' as const,
      totalAmount: 15000,
      amountPaid: 15000,
      changeAmount: 0,
      items: [{ name: 'Dada Original + Nasi', price: 15000, quantity: 1 }],
    };

    const res = await printReceiptSmart(settings, tx, 'auto');
    expect(res.usedMode).toBe('browser');
    expect(printSpy).toHaveBeenCalledTimes(1);

    const rawbtUrl = buildRawBtReceiptUrl(settings, tx);
    expect(rawbtUrl.startsWith('rawbt:base64,')).toBe(true);
  });
});
