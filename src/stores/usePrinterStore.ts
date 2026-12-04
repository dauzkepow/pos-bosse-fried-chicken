/**
 * Global Store Status Printer Thermal Bluetooth 58mm — Zustand v5.
 *
 * Menyimpan status koneksi GATT BLE ke printer thermal warung.
 * Pada Phase 7, service `bluetoothPrinter/` akan mengendalikan store ini
 * saat kasir melakukan pairing dan pencetakan struk ESC/POS 58mm secara offline.
 */
import { create } from 'zustand';

export type PrinterConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface PrinterState {
  status: PrinterConnectionStatus;
  deviceName: string | null;
  lastError: string | null;
  setStatus: (status: PrinterConnectionStatus) => void;
  setConnected: (deviceName: string) => void;
  setDisconnected: (error?: string | null) => void;
}

export const usePrinterStore = create<PrinterState>((set) => ({
  status: 'disconnected',
  deviceName: null,
  lastError: null,

  setStatus: (status) => set({ status }),
  setConnected: (deviceName) =>
    set({
      status: 'connected',
      deviceName,
      lastError: null,
    }),
  setDisconnected: (error = null) =>
    set({
      status: 'disconnected',
      deviceName: null,
      lastError: error,
    }),
}));
