/**
 * Halaman Riwayat Transaksi & Void Khusus Owner (`src/features/transactions/TransactionsPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-07, Bab 3.7, Bab 6.1, & `2-ui-ux-spec.md`.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Mendukung filter rentang tanggal (`Hari Ini`, `7 Hari`, `14 Hari`, `Custom`), filter
 *   metode bayar (`Semua / Cash / QRIS / Transfer`), dan pencarian kode nota `BFC-...`.
 * - Jika pengguna memilih tanggal > 14 hari lalu, `queryTransactions()` otomatis menarik
 *   data arsip dari Supabase saat online, atau memberi peringatan ramah bila sedang offline.
 * - Tombol **Batalkan Transaksi (Void)** hanya dirender untuk akun `role === 'owner'` (dan tetap
 *   divalidasi di layer service & PostgreSQL RLS), lengkap dengan pilihan wajib alasan serta
 *   opsi **Kembalikan ke stok etalase** vs **Jangan kembalikan stok**.
 */
import { useCallback, useEffect, useState, type FC } from 'react';
import {
  AlertTriangle,
  Ban,
  CloudOff,
  History,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, CurrencyText, Input } from '@/components/atoms';
import { SearchBar } from '@/components/molecules';
import {
  ReceiptPreview,
  type ReceiptPreviewTransaction,
} from '@/components/organisms';
import { db } from '@/db/database';
import type {
  PaymentMethod,
  StoreSettingsRecord,
  TransactionRecord,
} from '@/db/types';
import { resolveDashboardDatePreset } from '@/features/dashboard/dashboardService';
import {
  getTransactionDetail,
  queryTransactions,
  voidTransactionOwnerOnly,
  type HistoryDataSource,
  type TransactionDetailResult,
} from '@/features/transactions/transactionService';
import { cn } from '@/lib/cn';
import { formatIDR } from '@/lib/currency';
import { formatWibTime, getWibBusinessDate } from '@/lib/date';
import { printReceiptSmart } from '@/services/bluetoothPrinter';
import { useAuthStore } from '@/stores/useAuthStore';

const FALLBACK_SETTINGS: StoreSettingsRecord = {
  id: 'default',
  store_name: 'BFC - Bosse Fried Chicken',
  store_address: 'Warung Ayam Goreng BFC',
  wa_contact: '0851-7851-8256',
  logo_url: null,
  logo_blob: null,
  qris_image_url: null,
  qris_image_blob: null,
  bank_name: null,
  bank_account_number: null,
  bank_account_holder: null,
  receipt_header: null,
  receipt_footer: 'Terima kasih telah berbelanja di Bosse Fried Chicken!',
  updated_by: null,
  updated_at: '',
  sync_status: 'synced',
};

type RangePreset = 'today' | '7d' | '14d' | 'custom';

function shiftDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export const TransactionsPage: FC = () => {
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.role === 'owner';

  const today = getWibBusinessDate(new Date());
  const [preset, setPreset] = useState<RangePreset>('today');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'all'>('all');
  const [search, setSearch] = useState('');

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [source, setSource] = useState<HistoryDataSource>('local');
  const [loading, setLoading] = useState(true);

  const [selectedDetail, setSelectedDetail] =
    useState<TransactionDetailResult | null>(null);
  const [storeSettings, setStoreSettings] =
    useState<StoreSettingsRecord>(FALLBACK_SETTINGS);

  // State modal Void khusus Owner
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [restoreStockOnVoid, setRestoreStockOnVoid] = useState(true);
  const [voidSubmitting, setVoidSubmitting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [res, settingsArr] = await Promise.all([
        queryTransactions({
          startDate,
          endDate,
          paymentMethod: paymentFilter,
          status: 'all',
          search,
        }),
        db.store_settings.toArray(),
      ]);
      setTransactions(res.transactions);
      setSource(res.source);
      if (settingsArr[0]) setStoreSettings(settingsArr[0]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memuat riwayat transaksi.'
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, paymentFilter, search]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleSelectPreset = (nextPreset: RangePreset) => {
    setPreset(nextPreset);
    const now = new Date();
    const todayStr = getWibBusinessDate(now);
    if (nextPreset === 'today') {
      const r = resolveDashboardDatePreset('today', now);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (nextPreset === '7d') {
      const r = resolveDashboardDatePreset('last_7_days', now);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
    } else if (nextPreset === '14d') {
      setStartDate(shiftDays(todayStr, -13));
      setEndDate(todayStr);
    }
  };

  const handleOpenDetail = async (txId: string) => {
    const detail = await getTransactionDetail(txId);
    if (!detail) {
      toast.error('Detail transaksi tidak ditemukan.');
      return;
    }
    setSelectedDetail(detail);
  };

  const toReceiptPreview = (
    detail: TransactionDetailResult
  ): ReceiptPreviewTransaction => ({
    code: detail.transaction.transaction_code,
    createdAtLabel: formatWibTime(detail.transaction.created_at),
    cashierName: detail.transaction.cashier_name_snapshot,
    paymentMethod: detail.transaction.payment_method,
    totalAmount: detail.transaction.total_amount,
    amountPaid: detail.transaction.amount_paid,
    changeAmount: detail.transaction.change_amount,
    status: detail.transaction.status,
    items: detail.items.map((item) => ({
      name: item.product_name_snapshot,
      price: item.unit_price_snapshot,
      quantity: item.quantity,
      notes: item.notes,
    })),
  });

  const handleReprint = async (mode: 'auto' | 'rawbt' = 'auto') => {
    if (!selectedDetail) return;
    const preview = toReceiptPreview(selectedDetail);
    try {
      const res = await printReceiptSmart(storeSettings, preview, mode);
      if (res.usedMode === 'ble') {
        toast.success('Nota berhasil dicetak ulang ke printer Bluetooth 58mm.');
      }
    } catch {
      await printReceiptSmart(storeSettings, preview, 'browser');
    }
  };

  const handleSubmitVoid = async () => {
    if (!selectedDetail || !user) return;
    if (!voidReason.trim()) {
      toast.error('Alasan pembatalan (Void) wajib diisi.');
      return;
    }

    setVoidSubmitting(true);
    try {
      await voidTransactionOwnerOnly({
        transactionId: selectedDetail.transaction.id,
        reason: voidReason,
        restoreStock: restoreStockOnVoid,
        actor: { user_id: user.user_id, role: user.role },
      });

      toast.success(
        `Transaksi ${selectedDetail.transaction.transaction_code} berhasil di-VOID${
          restoreStockOnVoid ? ' (stok dikembalikan).' : ' (stok tidak dikembalikan).'
        }`
      );
      setVoidModalOpen(false);
      setVoidReason('');
      const refreshed = await getTransactionDetail(selectedDetail.transaction.id);
      setSelectedDetail(refreshed);
      await loadHistory();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membatalkan transaksi.'
      );
    } finally {
      setVoidSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Header Riwayat */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Riwayat Transaksi
            </h1>
          </div>
          <Badge variant="neutral">{transactions.length} nota</Badge>
        </div>

        {/* Pencarian Kode Nota */}
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari kode nota (BFC-...) atau nama kasir..."
        />

        {/* Filter Preset Tanggal */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '14d', label: '14 Hari Lokal' },
              { id: 'custom', label: 'Pilih Tanggal' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item.id)}
              className={cn(
                'min-h-[34px] px-3 rounded-full text-[11.5px] font-bold border cursor-pointer',
                preset === item.id
                  ? 'bg-bfc-navy text-white border-bfc-navy'
                  : 'bg-bg-canvas text-text-secondary border-border-base'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[11px] font-bold text-text-secondary block mb-1">
                Dari Tanggal
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-text-secondary block mb-1">
                Sampai Tanggal
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Filter Metode Pembayaran */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Semua Metode' },
              { id: 'cash', label: 'Cash' },
              { id: 'qris', label: 'QRIS' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentFilter(m.id)}
              className={cn(
                'min-h-[32px] px-3 rounded-lg text-[11.5px] font-bold border cursor-pointer',
                paymentFilter === m.id
                  ? 'bg-bfc-red-soft text-bfc-red-dark border-bfc-red'
                  : 'bg-bg-surface text-text-secondary border-border-base'
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Peringatan jika mencari arsip > 14 hari dalam keadaan offline */}
      {source === 'local_offline_warning' && (
        <Card className="bg-warning-bg border-warning-fg/30 flex items-start gap-2.5">
          <CloudOff className="w-4 h-4 text-warning-fg shrink-0 mt-0.5" />
          <p className="text-[12px] text-warning-fg font-semibold leading-snug">
            Rentang tanggal melebihi 14 hari. Data &gt;14 hari hanya bisa ditarik dari
            Supabase saat koneksi internet aktif.
          </p>
        </Card>
      )}

      {/* Daftar Nota Transaksi */}
      {loading ? (
        <Card className="py-8 text-center text-[13px] text-text-secondary">
          Memuat riwayat transaksi...
        </Card>
      ) : transactions.length === 0 ? (
        <Card className="py-8 text-center space-y-1">
          <p className="text-[14px] font-bold text-text-primary">
            Belum ada transaksi pada rentang ini
          </p>
          <p className="text-[12px] text-text-secondary">
            Ubah filter tanggal atau selesaikan transaksi di layar Kasir POS.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {transactions.map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => void handleOpenDetail(tx.id)}
              className="w-full text-left rounded-xl bg-bg-surface border border-border-base p-3.5 flex items-center justify-between gap-3 active:bg-bg-subtle cursor-pointer"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[12.5px] font-extrabold text-text-primary">
                    {tx.transaction_code}
                  </span>
                  {tx.status === 'voided' ? (
                    <Badge variant="danger">VOID</Badge>
                  ) : (
                    <Badge variant="success">Lunas</Badge>
                  )}
                  {tx.sync_status !== 'synced' && (
                    <Badge variant="warning">Pending Sync</Badge>
                  )}
                </div>
                <p className="text-[11.5px] text-text-secondary">
                  {getWibBusinessDate(tx.created_at)} • {formatWibTime(tx.created_at)} •{' '}
                  <strong className="uppercase">{tx.payment_method}</strong> •{' '}
                  {tx.cashier_name_snapshot}
                </p>
              </div>

              <div className="text-right shrink-0">
                <CurrencyText
                  amount={tx.total_amount}
                  className={cn(
                    'text-[14.5px] font-extrabold block',
                    tx.status === 'voided'
                      ? 'line-through text-text-muted'
                      : 'text-bfc-navy'
                  )}
                />
                <span className="text-[11px] font-bold text-bfc-red">
                  Detail &rarr;
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Sheet Detail Struk & Cetak Ulang / Void Owner */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Transaksi"
        >
          <div className="w-full max-w-[430px] max-h-[92dvh] bg-bg-surface rounded-t-2xl shadow-[var(--shadow-sheet)] flex flex-col overflow-hidden">
            <div className="no-print px-4 py-3 border-b border-border-base flex items-center justify-between">
              <div>
                <h2 className="text-[14.5px] font-extrabold text-text-primary font-mono">
                  {selectedDetail.transaction.transaction_code}
                </h2>
                <p className="text-[11px] text-text-secondary">
                  Kasir: {selectedDetail.transaction.cashier_name_snapshot}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Tutup detail transaksi"
                className="w-9 h-9 rounded-lg border border-border-base bg-bg-subtle flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg-canvas">
              {selectedDetail.transaction.status === 'voided' && (
                <Card className="no-print bg-danger-bg border-danger-fg/30 space-y-1">
                  <p className="text-[12.5px] font-extrabold text-danger-fg flex items-center gap-1.5">
                    <Ban className="w-4 h-4" />
                    <span>Transaksi Dibatalkan (VOID)</span>
                  </p>
                  <p className="text-[12px] text-text-primary">
                    Alasan: <strong>{selectedDetail.transaction.void_reason}</strong>
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Stok etalase:{' '}
                    {selectedDetail.transaction.restore_stock_on_void
                      ? 'Dikembalikan ke etalase'
                      : 'Tidak dikembalikan'}
                  </p>
                </Card>
              )}

              <div className="print-receipt-area">
                <ReceiptPreview
                  settings={storeSettings}
                  transaction={toReceiptPreview(selectedDetail)}
                />
              </div>
            </div>

            <div className="no-print p-3 border-t border-border-base bg-bg-surface space-y-2">
              <div
                className={cn(
                  'grid gap-2',
                  isOwner && selectedDetail.transaction.status === 'completed'
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                )}
              >
                <Button
                  variant="navy"
                  size="lg"
                  onClick={() => void handleReprint('auto')}
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Ulang Nota</span>
                </Button>

                {isOwner && selectedDetail.transaction.status === 'completed' && (
                  <Button
                    variant="danger"
                    size="lg"
                    onClick={() => {
                      setRestoreStockOnVoid(true);
                      setVoidReason('');
                      setVoidModalOpen(true);
                    }}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Void (Owner)</span>
                  </Button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleReprint('rawbt')}
                className="w-full py-1 text-[11.5px] font-bold text-text-secondary underline cursor-pointer"
              >
                Cetak Ulang via RawBT Android (58mm)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Void Khusus Owner */}
      {voidModalOpen && selectedDetail && isOwner && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Void Transaksi"
        >
          <div className="w-full max-w-[390px] rounded-2xl bg-bg-surface border border-border-base p-4 space-y-3 shadow-xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-danger-fg shrink-0 mt-0.5" />
              <div>
                <h3 className="text-[15px] font-extrabold text-text-primary">
                  Batalkan Transaksi (Void)?
                </h3>
                <p className="text-[12px] text-text-secondary mt-0.5">
                  Nota <strong>{selectedDetail.transaction.transaction_code}</strong>{' '}
                  senilai {formatIDR(selectedDetail.transaction.total_amount)}{' '}
                  akan dikecualikan dari omzet.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="void-reason-input"
                className="block text-[12px] font-bold text-text-primary mb-1"
              >
                Alasan Pembatalan (Wajib)
              </label>
              <Input
                id="void-reason-input"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: Kasir salah input pesanan"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-text-primary">
                Perlakuan Stok Etalase:
              </p>
              <label className="flex items-start gap-2 p-2.5 rounded-xl border border-border-base bg-bg-canvas cursor-pointer">
                <input
                  type="radio"
                  name="restoreStock"
                  checked={restoreStockOnVoid === true}
                  onChange={() => setRestoreStockOnVoid(true)}
                  className="mt-0.5"
                />
                <span className="text-[12px] font-semibold text-text-primary">
                  Kembalikan ke stok etalase (salah pencet / pesanan batal sebelum goreng)
                </span>
              </label>
              <label className="flex items-start gap-2 p-2.5 rounded-xl border border-border-base bg-bg-canvas cursor-pointer">
                <input
                  type="radio"
                  name="restoreStock"
                  checked={restoreStockOnVoid === false}
                  onChange={() => setRestoreStockOnVoid(false)}
                  className="mt-0.5"
                />
                <span className="text-[12px] font-semibold text-text-primary">
                  Jangan kembalikan stok (ayam sudah terpakai / jatuh / rusak)
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => setVoidModalOpen(false)}
                disabled={voidSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="danger"
                disabled={voidSubmitting || !voidReason.trim()}
                onClick={() => void handleSubmitVoid()}
              >
                {voidSubmitting ? 'Memproses...' : 'Konfirmasi Void'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
