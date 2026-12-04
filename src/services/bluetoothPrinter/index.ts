/**
 * Barrel export layanan Cetak Struk Thermal Bluetooth 58mm (`src/services/bluetoothPrinter/index.ts`).
 */
export {
  THERMAL_58MM_COLS,
  ESC_POS_CMD,
  toPrinterAscii,
  wrapText,
  formatTwoColumns,
  encodeMonochromeBitmapToEscPos,
  buildReceiptEscPosBytes,
  chunkBytes,
  bytesToBase64,
  buildRawBtIntentUrl,
  type ReceiptPrintSettings,
} from './escPosEncoder';

export {
  THERMAL_PRINTER_SERVICE_UUIDS,
  LAST_PRINTER_NAME_KEY,
  isWebBluetoothSupported,
  getSavedPrinterName,
  connectBlePrinter,
  disconnectBlePrinter,
  writeEscPosBytesBle,
  renderLogoBlobToEscPosBytes,
  printReceiptViaBle,
  printReceiptViaBrowser,
  buildRawBtReceiptUrl,
  openRawBtPrint,
  printReceiptSmart,
  type PrintMode,
} from './blePrinterService';
