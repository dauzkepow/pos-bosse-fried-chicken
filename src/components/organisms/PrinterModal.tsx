/**
 * Organism: PrinterModal (`src/components/organisms/PrinterModal.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.6 & Bab 9 (Phase 7).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Kasir dapat menyambungkan printer thermal Bluetooth 58mm kapan saja melalui ikon Printer
 *   di `TopBar`, mengecek status koneksi, dan langsung melakukan **Uji Cetak 58mm** sebelum
 *   warung ramai di pagi hari.
 * - Juga menjelaskan 2 jalur cadangan (`Browser Print 58mm` dan `RawBT Android`) agar kasir
 *   tetap bisa mencetak nota meskipun menggunakan perangkat yang belum mendukung Web Bluetooth.
 */
import { useState, type FC } from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  CheckCircle2,
  Printer,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card } from '@/components/atoms';
import { db } from '@/db/database';
import { formatWibTime } from '@/lib/date';
import {
  connectBlePrinter,
  disconnectBlePrinter,
  getSavedPrinterName,
  isWebBluetoothSupported,
  printReceiptViaBle,
} from '@/services/bluetoothPrinter';
import { usePrinterStore } from '@/stores/usePrinterStore';

export interface PrinterModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrinterModal: FC<PrinterModalProps> = ({ open, onClose }) => {
  const status = usePrinterStore((s) => s.status);
  const deviceName = usePrinterStore((s) => s.deviceName);
  const lastError = usePrinterStore((s) => s.lastError);
  const [testingPrint, setTestingPrint] = useState(false);

  if (!open) return null;

  const bleSupported = isWebBluetoothSupported();
  const savedName = getSavedPrinterName();

  const handleConnect = async () => {
    try {
      const res = await connectBlePrinter();
      toast.success(`Printer terhubung: ${res.deviceName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyambungkan printer BLE.'
      );
    }
  };

  const handleDisconnect = () => {
    disconnectBlePrinter();
    toast.info('Koneksi printer Bluetooth diputuskan.');
  };

  const handleTestPrint = async () => {
    setTestingPrint(true);
    try {
      const settingsList = await db.store_settings.toArray();
      const settings = settingsList[0] ?? {
        store_name: 'BFC - Bosse Fried Chicken',
        store_address: 'Warung Ayam Goreng BFC',
        wa_contact: '0851-7851-8256',
        logo_url: null,
        logo_blob: null,
        receipt_header: null,
        receipt_footer: 'Terima kasih telah berbelanja di Bosse Fried Chicken!',
      };

      await printReceiptViaBle(settings, {
        code: 'BFC-TEST-58MM',
        createdAtLabel: formatWibTime(new Date()),
        cashierName: 'Uji Cetak Kasir',
        paymentMethod: 'cash',
        totalAmount: 18000,
        amountPaid: 20000,
        changeAmount: 2000,
        status: 'completed',
        items: [
          {
            name: 'Dada Geprek + Nasi',
            price: 18000,
            quantity: 1,
            notes: 'Level 3, Sambal Pisah',
          },
        ],
      });
      toast.success('Struk uji 58mm berhasil dikirim ke printer!');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mencetak struk uji.'
      );
    } finally {
      setTestingPrint(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Printer Thermal 58mm"
    >
      <div className="w-full max-w-[430px] bg-bg-surface rounded-t-2xl sm:rounded-2xl shadow-[var(--shadow-sheet)] overflow-hidden">
        <div className="px-4 py-3 border-b border-border-base flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-bfc-navy" />
            <h2 className="text-[15px] font-extrabold text-text-primary">
              Printer Thermal 58mm (BLE)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan printer"
            className="w-9 h-9 rounded-lg border border-border-base bg-bg-subtle flex items-center justify-center text-text-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 bg-bg-canvas">
          <Card className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {status === 'connected' ? (
                  <BluetoothConnected className="w-5 h-5 text-info-fg shrink-0" />
                ) : (
                  <Bluetooth className="w-5 h-5 text-text-muted shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-[13.5px] font-extrabold text-text-primary truncate">
                    {status === 'connected'
                      ? deviceName ?? 'Printer BLE 58mm'
                      : savedName
                        ? `Terakhir: ${savedName}`
                        : 'Belum Terhubung'}
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    {bleSupported
                      ? 'Web Bluetooth siap (ESC/POS 32 kolom)'
                      : 'Web Bluetooth tidak tersedia di browser ini'}
                  </p>
                </div>
              </div>

              <Badge
                variant={
                  status === 'connected'
                    ? 'info'
                    : status === 'connecting'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {status === 'connected'
                  ? 'Terhubung'
                  : status === 'connecting'
                    ? 'Menghubungkan'
                    : 'Terputus'}
              </Badge>
            </div>

            {lastError && (
              <p className="text-[11.5px] font-semibold text-danger-fg bg-danger-bg rounded-lg px-2.5 py-2">
                {lastError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2 pt-1">
              {status !== 'connected' ? (
                <Button
                  variant="navy"
                  disabled={!bleSupported || status === 'connecting'}
                  onClick={() => void handleConnect()}
                >
                  <Bluetooth className="w-4 h-4" />
                  <span>
                    {status === 'connecting'
                      ? 'Mencari Printer...'
                      : 'Hubungkan Printer Bluetooth'}
                  </span>
                </Button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="primary"
                    disabled={testingPrint}
                    onClick={() => void handleTestPrint()}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{testingPrint ? 'Mencetak...' : 'Uji Cetak'}</span>
                  </Button>
                  <Button variant="outline" onClick={handleDisconnect}>
                    <BluetoothOff className="w-4 h-4" />
                    <span>Putuskan</span>
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <Card className="space-y-1.5 bg-bg-surface">
            <p className="text-[12px] font-extrabold text-text-primary">
              Mode Cetak Cadangan (Fallback)
            </p>
            <p className="text-[11.5px] text-text-secondary leading-relaxed">
              Jika printer BLE tidak terhubung, tombol <strong>Print Nota</strong> pada
              struk otomatis memakai <strong>Cetak Sistem (@media print 58mm)</strong>{' '}
              atau Anda dapat memilih <strong>Cetak via RawBT</strong> di HP Android.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
};
