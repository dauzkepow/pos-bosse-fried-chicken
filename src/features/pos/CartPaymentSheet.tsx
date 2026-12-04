/**
 * Bottom Sheet Keranjang, Pembayaran (Cash/QRIS/Transfer), & Struk Digital (`src/features/pos/CartPaymentSheet.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.5–3.6 & `2-ui-ux-spec.md` Bab 4–5.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Seluruh alur pasca-pilih menu (cek item + catatan pedas -> pilih metode bayar -> tampil
 *   struk & kembalian) dikemas dalam 1 Bottom Sheet bertahap (`'cart' | 'payment' | 'receipt'`)
 *   agar kasir tidak berpindah halaman berulang kali saat antrean warung ramai.
 * - Setiap item keranjang menyediakan `<QuickNoteChips />` (Level 1–5, Tidak Pedas, Sambal Pisah)
 *   dan input catatan singkat yang tersimpan per baris dan langsung ikut tercetak pada nota.
 * - Plakat QRIS dibaca melalui `useBlobUrl(settings.qris_image_blob, settings.qris_image_url)`
 *   sehingga tetap muncul seketika walau HP dalam Airplane Mode.
 * - Pencetakan nota kertas bersifat opsional di tahap `'receipt'` (sesuai PRD: hemat kertas,
 *   cetak hanya jika diminta pembeli).
 */
import { useEffect, useRef, useState, type FC } from 'react';
import {
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  Copy,
  MessageSquarePlus,
  Minus,
  Plus,
  Printer,
  QrCode,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, CurrencyText, Input } from '@/components/atoms';
import { QuickNoteChips } from '@/components/molecules';
import { ReceiptPreview } from '@/components/organisms';
import type { PaymentMethod, StoreSettingsRecord } from '@/db/types';
import {
  checkoutPosTransaction,
  type CheckoutPosResult,
} from '@/features/pos/posService';
import { canAddQuantityToCart } from '@/features/pos/stockReservation';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { cn } from '@/lib/cn';
import { formatIDR } from '@/lib/currency';
import { printReceiptSmart } from '@/services/bluetoothPrinter';
import type { ProductWithBundle } from '@/services/dataAdapter/types';
import { useCartStore } from '@/stores/useCartStore';

export type SheetStage = 'cart' | 'payment' | 'receipt';

export interface CartPaymentSheetProps {
  open: boolean;
  onClose: () => void;
  productsById: ReadonlyMap<string, ProductWithBundle>;
  storeSettings: StoreSettingsRecord;
  sessionId: string;
  cashierId: string;
  cashierName: string;
  /** Opsional: handler cetak nota (terhubung ke BLE ESC/POS & fallback di Phase 7) */
  onPrintReceipt?: (receipt: CheckoutPosResult['receiptData']) => Promise<void> | void;
}

const CASH_PRESETS = [10000, 20000, 50000, 100000] as const;

export const CartPaymentSheet: FC<CartPaymentSheetProps> = ({
  open,
  onClose,
  productsById,
  storeSettings,
  sessionId,
  cashierId,
  cashierName,
  onPrintReceipt,
}) => {
  const items = useCartStore((s) => s.items);
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateItemNotes = useCartStore((s) => s.updateItemNotes);
  const clearCart = useCartStore((s) => s.clearCart);

  const [stage, setStage] = useState<SheetStage>('cart');
  const [expandedNoteLineId, setExpandedNoteLineId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashInputText, setCashInputText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<CheckoutPosResult | null>(
    null
  );

  const qrisSrc = useBlobUrl(
    storeSettings.qris_image_blob,
    storeSettings.qris_image_url
  );

  const totalAmount = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const wasOpenRef = useRef(false);

  // Reset stage ke 'cart' hanya saat transisi sheet dari tertutup -> terbuka (bukan tiap total berubah)
  useEffect(() => {
    if (open && !wasOpenRef.current && !completedReceipt) {
      setStage('cart');
      setPaymentMethod('cash');
      setCashInputText(totalAmount > 0 ? String(totalAmount) : '');
    }
    wasOpenRef.current = open;
  }, [open, completedReceipt, totalAmount]);

  if (!open) return null;

  const parsedCashPaid = Number.parseInt(
    cashInputText.replace(/[^0-9]/g, '') || '0',
    10
  );
  const effectiveCashPaid = Number.isFinite(parsedCashPaid) ? parsedCashPaid : 0;
  const cashChange = Math.max(0, effectiveCashPaid - totalAmount);
  const isCashSufficient = effectiveCashPaid >= totalAmount && totalAmount > 0;

  const handleGoToPayment = () => {
    if (items.length === 0) {
      toast.error('Keranjang masih kosong.');
      return;
    }
    setCashInputText(String(totalAmount));
    setStage('payment');
  };

  const handleCompleteCheckout = async () => {
    if (isSubmitting) return;
    if (paymentMethod === 'cash' && !isCashSufficient) {
      toast.error('Uang diterima kurang dari total belanja.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await checkoutPosTransaction({
        cartItems: items,
        paymentMethod,
        amountPaid: paymentMethod === 'cash' ? effectiveCashPaid : totalAmount,
        sessionId,
        cashierId,
        cashierName,
      });

      clearCart();
      setCompletedReceipt(result);
      setStage('receipt');
      toast.success(`Transaksi ${result.transaction.transaction_code} tersimpan!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyelesaikan transaksi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyAccount = async () => {
    if (!storeSettings.bank_account_number) return;
    try {
      await navigator.clipboard.writeText(storeSettings.bank_account_number);
      toast.success('Nomor rekening disalin.');
    } catch {
      toast.info(`No. Rekening: ${storeSettings.bank_account_number}`);
    }
  };

  const handleStartNewTransaction = () => {
    setCompletedReceipt(null);
    setExpandedNoteLineId(null);
    setStage('cart');
    onClose();
  };

  const handlePrint = async () => {
    if (!completedReceipt) return;
    if (onPrintReceipt) {
      await onPrintReceipt(completedReceipt.receiptData);
      return;
    }
    try {
      const res = await printReceiptSmart(
        storeSettings,
        completedReceipt.receiptData,
        'auto'
      );
      if (res.usedMode === 'ble') {
        toast.success('Nota berhasil dicetak ke printer Bluetooth 58mm!');
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `${err.message} Membuka dialog cetak sistem...`
          : 'Gagal cetak BLE. Membuka cetak sistem...'
      );
      await printReceiptSmart(
        storeSettings,
        completedReceipt.receiptData,
        'browser'
      );
    }
  };

  const handlePrintRawBt = async () => {
    if (!completedReceipt) return;
    await printReceiptSmart(storeSettings, completedReceipt.receiptData, 'rawbt');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang dan Pembayaran POS"
    >
      <div className="w-full max-w-[430px] max-h-[92dvh] bg-bg-surface rounded-t-2xl shadow-[var(--shadow-sheet)] flex flex-col overflow-hidden">
        {/* Header Bottom Sheet */}
        <div className="no-print px-4 py-3 border-b border-border-base flex items-center justify-between gap-2 shrink-0 bg-bg-surface">
          <div className="flex items-center gap-2 min-w-0">
            {stage === 'payment' && (
              <button
                type="button"
                onClick={() => setStage('cart')}
                aria-label="Kembali ke keranjang"
                className="w-9 h-9 rounded-lg border border-border-base bg-bg-subtle flex items-center justify-center text-text-primary cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="text-[15px] font-extrabold text-text-primary leading-tight">
                {stage === 'cart' && `Keranjang Pesanan (${totalQty} item)`}
                {stage === 'payment' && 'Pilih Metode Pembayaran'}
                {stage === 'receipt' && 'Transaksi Berhasil'}
              </h2>
              {stage !== 'receipt' && (
                <p className="text-[11.5px] font-semibold text-text-secondary tabular-nums">
                  Total Tagihan: {formatIDR(totalAmount)}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={
              stage === 'receipt' ? handleStartNewTransaction : onClose
            }
            aria-label="Tutup panel"
            className="w-9 h-9 rounded-lg border border-border-base bg-bg-subtle flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Konten Scrollable per Tahap */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg-canvas">
          {/* === TAHAP 1: KERANJANG & CATATAN PEDAS === */}
          {stage === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <ShoppingBag className="w-10 h-10 text-text-muted mx-auto" />
                  <p className="text-[14px] font-bold text-text-secondary">
                    Keranjang masih kosong
                  </p>
                  <Button variant="outline" size="sm" onClick={onClose}>
                    Pilih Menu BFC
                  </Button>
                </div>
              ) : (
                items.map((item) => {
                  const product = productsById.get(item.productId);
                  const canIncrement = product
                    ? canAddQuantityToCart(product, 1, items, productsById).allowed
                    : false;
                  const noteOpen =
                    expandedNoteLineId === item.lineId || item.notes.trim() !== '';

                  return (
                    <div
                      key={item.lineId}
                      className="rounded-xl bg-bg-surface border border-border-base p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-text-primary leading-snug">
                            {item.name}
                          </p>
                          <p className="text-[12px] text-text-secondary tabular-nums mt-0.5">
                            {formatIDR(item.unitPrice)} x {item.quantity} ={' '}
                            <strong className="text-text-primary">
                              {formatIDR(item.unitPrice * item.quantity)}
                            </strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.lineId)}
                          aria-label={`Hapus ${item.name}`}
                          className="w-9 h-9 rounded-lg text-danger-fg bg-danger-bg/60 hover:bg-danger-bg flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Baris Kontrol Stepper & Toggle Catatan */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => decrementItem(item.lineId)}
                            aria-label={`Kurangi ${item.name}`}
                            className="w-11 h-11 rounded-xl border border-border-base bg-bg-subtle text-text-primary flex items-center justify-center active:scale-95 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-9 text-center text-[15px] font-extrabold text-text-primary tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={!canIncrement}
                            onClick={() => {
                              const res = incrementItem(item.lineId, productsById);
                              if (!res.ok && res.reason) {
                                toast.warning(res.reason);
                              }
                            }}
                            aria-label={`Tambah ${item.name}`}
                            className={cn(
                              'w-11 h-11 rounded-xl border flex items-center justify-center transition-transform active:scale-95',
                              canIncrement
                                ? 'border-bfc-red bg-bfc-red-soft text-bfc-red-dark cursor-pointer'
                                : 'border-border-base bg-bg-subtle text-text-muted opacity-50 cursor-not-allowed'
                            )}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNoteLineId((prev) =>
                              prev === item.lineId ? null : item.lineId
                            )
                          }
                          className="min-h-[40px] px-3 rounded-lg border border-border-base bg-bg-canvas text-[12px] font-bold text-text-secondary inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5 text-bfc-red" />
                          <span>{item.notes ? 'Ubah Catatan' : 'Catatan Pedas'}</span>
                        </button>
                      </div>

                      {/* Panel QuickNoteChips + Catatan Bebas */}
                      {noteOpen && (
                        <div className="pt-2 border-t border-border-base space-y-2">
                          <QuickNoteChips
                            value={item.notes}
                            onChange={(next) => updateItemNotes(item.lineId, next)}
                          />
                          <Input
                            placeholder="Catatan singkat (misal: dada agak kering)"
                            value={item.notes}
                            onChange={(e) =>
                              updateItemNotes(item.lineId, e.target.value)
                            }
                            aria-label={`Catatan untuk ${item.name}`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {/* === TAHAP 2: MODAL PEMBAYARAN (CASH / QRIS / TRANSFER) === */}
          {stage === 'payment' && (
            <div className="space-y-3">
              {/* Selector 3 Metode Bayar */}
              <div
                className="grid grid-cols-3 gap-2"
                role="tablist"
                aria-label="Metode Pembayaran"
              >
                {(
                  [
                    { id: 'cash', label: 'Cash', icon: Banknote },
                    { id: 'qris', label: 'QRIS', icon: QrCode },
                    { id: 'transfer', label: 'Transfer', icon: Building2 },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = paymentMethod === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPaymentMethod(tab.id)}
                      className={cn(
                        'min-h-[52px] rounded-xl border flex flex-col items-center justify-center gap-1 text-[12.5px] font-extrabold transition-colors cursor-pointer',
                        active
                          ? 'bg-bfc-navy text-white border-bfc-navy'
                          : 'bg-bg-surface text-text-secondary border-border-base'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab CASH */}
              {paymentMethod === 'cash' && (
                <div className="rounded-xl bg-bg-surface border border-border-base p-3.5 space-y-3">
                  <div>
                    <label
                      htmlFor="cash-received-input"
                      className="block text-[12px] font-bold text-text-secondary mb-1.5"
                    >
                      Uang Tunai Diterima (Rp)
                    </label>
                    <Input
                      id="cash-received-input"
                      type="text"
                      inputMode="numeric"
                      value={cashInputText}
                      onChange={(e) =>
                        setCashInputText(e.target.value.replace(/[^0-9]/g, ''))
                      }
                      placeholder="Masukkan nominal uang..."
                      className="text-[18px] font-extrabold tabular-nums h-12"
                    />
                  </div>

                  {/* Tombol Pecahan Cepat */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashInputText(String(totalAmount))}
                      className="min-h-[38px] px-3 rounded-lg border border-bfc-red bg-bfc-red-soft text-bfc-red-dark text-[12px] font-extrabold cursor-pointer"
                    >
                      Uang Pas
                    </button>
                    {CASH_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCashInputText(String(preset))}
                        className="min-h-[38px] px-3 rounded-lg border border-border-base bg-bg-canvas text-text-primary text-[12px] font-bold tabular-nums cursor-pointer"
                      >
                        {formatIDR(preset)}
                      </button>
                    ))}
                  </div>

                  {/* Kalkulasi Kembalian Real-Time */}
                  <div
                    className={cn(
                      'rounded-xl border p-3 flex items-center justify-between',
                      isCashSufficient
                        ? 'bg-success-bg/70 border-success-fg/30'
                        : 'bg-danger-bg/70 border-danger-fg/30'
                    )}
                  >
                    <span className="text-[12.5px] font-bold text-text-primary">
                      {isCashSufficient ? 'Kembalian' : 'Uang Kurang'}
                    </span>
                    <CurrencyText
                      amount={
                        isCashSufficient
                          ? cashChange
                          : totalAmount - effectiveCashPaid
                      }
                      className={cn(
                        'text-[18px] font-extrabold',
                        isCashSufficient ? 'text-success-fg' : 'text-danger-fg'
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Tab QRIS */}
              {paymentMethod === 'qris' && (
                <div className="rounded-xl bg-bg-surface border border-border-base p-4 text-center space-y-3">
                  <div className="flex items-center justify-between border-b border-border-base pb-2">
                    <span className="text-[12px] font-bold text-text-secondary">
                      Total Scan QRIS
                    </span>
                    <CurrencyText
                      amount={totalAmount}
                      className="text-[16px] font-extrabold text-bfc-red"
                    />
                  </div>

                  {qrisSrc ? (
                    <div className="bg-white rounded-xl border border-border-base p-2 inline-block mx-auto">
                      <img
                        src={qrisSrc}
                        alt="Plakat QRIS Warung BFC"
                        className="w-56 h-56 object-contain mx-auto"
                      />
                    </div>
                  ) : (
                    <div className="py-8 px-4 rounded-xl bg-bg-canvas border border-dashed border-border-strong text-text-secondary space-y-1">
                      <QrCode className="w-8 h-8 mx-auto text-text-muted" />
                      <p className="text-[12.5px] font-bold">
                        Plakat QRIS belum diunggah Owner.
                      </p>
                      <p className="text-[11px]">
                        Owner dapat mengunggah plakat QRIS di menu Kelola &rarr; QRIS &amp; Rekening.
                      </p>
                    </div>
                  )}

                  <p className="text-[11.5px] text-text-secondary">
                    Minta pembeli memindai QRIS dan pastikan notifikasi masuk sebelum konfirmasi.
                  </p>
                </div>
              )}

              {/* Tab TRANSFER */}
              {paymentMethod === 'transfer' && (
                <div className="rounded-xl bg-bg-surface border border-border-base p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-border-base pb-2">
                    <span className="text-[12px] font-bold text-text-secondary">
                      Nominal Transfer
                    </span>
                    <CurrencyText
                      amount={totalAmount}
                      className="text-[16px] font-extrabold text-bfc-red"
                    />
                  </div>

                  {storeSettings.bank_account_number ? (
                    <div className="rounded-xl bg-bg-canvas border border-border-base p-3 space-y-1.5">
                      <p className="text-[11.5px] font-bold text-text-secondary">
                        {storeSettings.bank_name || 'Bank Transfer'}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-[18px] font-extrabold text-text-primary tracking-tight">
                          {storeSettings.bank_account_number}
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCopyAccount()}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </Button>
                      </div>
                      <p className="text-[12px] font-semibold text-text-secondary">
                        a.n. {storeSettings.bank_account_holder || storeSettings.store_name}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[12.5px] text-text-secondary py-4 text-center">
                      Nomor rekening belum diatur oleh Owner di menu Kelola.
                    </p>
                  )}

                  <p className="text-[11.5px] text-text-secondary">
                    Periksa bukti transfer pembeli sebelum menekan tombol Selesaikan Transaksi.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* === TAHAP 3: STRUK DIGITAL & KEMBALIAN INSTAN === */}
          {stage === 'receipt' && completedReceipt && (
            <div className="space-y-3">
              {/* Kartu Sorotan Kembalian / Status Lunas */}
              <div className="no-print rounded-xl bg-success-bg border border-success-fg/30 p-3.5 text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-success-fg font-extrabold text-[13px]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Pembayaran {completedReceipt.transaction.payment_method.toUpperCase()} Lunas
                  </span>
                </div>
                {completedReceipt.transaction.payment_method === 'cash' ? (
                  <div>
                    <p className="text-[11.5px] font-semibold text-text-secondary">
                      Kembalian untuk Pembeli
                    </p>
                    <CurrencyText
                      amount={completedReceipt.transaction.change_amount}
                      className="text-[26px] font-extrabold text-success-fg block"
                    />
                  </div>
                ) : (
                  <p className="text-[12px] font-bold text-text-primary tabular-nums">
                    Total Diterima: {formatIDR(completedReceipt.transaction.total_amount)}
                  </p>
                )}
                <Badge variant="neutral">Tersimpan Offline-First</Badge>
              </div>

              {/* Area Struk 58mm (dapat dicetak langsung) */}
              <div className="print-receipt-area">
                <ReceiptPreview
                  settings={storeSettings}
                  transaction={completedReceipt.receiptData}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA Bottom Sheet */}
        <div className="no-print p-3 border-t border-border-base bg-bg-surface shrink-0">
          {stage === 'cart' && (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={items.length === 0}
              onClick={handleGoToPayment}
            >
              <span>Lanjut Pembayaran • {formatIDR(totalAmount)}</span>
            </Button>
          )}

          {stage === 'payment' && (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={
                isSubmitting || (paymentMethod === 'cash' && !isCashSufficient)
              }
              onClick={() => void handleCompleteCheckout()}
            >
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : `Selesaikan Transaksi (${formatIDR(totalAmount)})`}
              </span>
            </Button>
          )}

          {stage === 'receipt' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="navy"
                  size="lg"
                  onClick={() => void handlePrint()}
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Nota</span>
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleStartNewTransaction}
                >
                  <span>Transaksi Baru</span>
                </Button>
              </div>
              <button
                type="button"
                onClick={() => void handlePrintRawBt()}
                className="w-full py-1.5 text-[11.5px] font-bold text-text-secondary hover:text-text-primary underline cursor-pointer"
              >
                Alternatif Android: Cetak via Aplikasi RawBT (58mm)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
