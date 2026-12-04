/**
 * Halaman Buka Kasir Pagi 06.00 WIB (`src/features/cash-session/OpenCashierPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.4 & `2-ui-ux-spec.md` Screen 2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Guard Sesi Kemarin: Jika ditemukan sesi kemarin yang masih berstatus `'open'`
 *    (`phase === 'needs_close_previous'`), formulir Buka Kasir diganti total oleh
 *    *blocking card* merah agar kasir tidak membuka 2 sesi tumpang tindih.
 * 2. Pemisahan Item Matang vs Saus Cup 25ml: Hanya 9 item matang (`reset_stock_on_close = true`)
 *    yang diinput stok awalnya; 3 saus cup (`Saos Keju`, `Saos Ricis`, `Sambal Matah`)
 *    ditampilkan pada kartu biru *Carry-Over* karena saldonya otomatis berlanjut dari kemarin.
 */
import { useEffect, useState, type FC } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Minus,
  Sun,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Card, CurrencyText } from '@/components/atoms';
import type { ProductRecord } from '@/db/types';
import { openCashSessionOfflineFirst } from '@/features/cash-session/cashSessionService';
import { getTrackedInventoryProducts } from '@/features/inventory/inventoryService';
import { formatIDR, parseIDRInput } from '@/lib/currency';
import { formatWibFullDate } from '@/lib/date';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

const QUICK_MODAL_AMOUNTS = [100_000, 200_000, 300_000] as const;

export const OpenCashierPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const phase = useCashSessionStore((s) => s.phase);
  const activeSession = useCashSessionStore((s) => s.activeSession);
  const staleSession = useCashSessionStore((s) => s.staleSession);
  const refreshSessionState = useCashSessionStore((s) => s.refreshSessionState);

  const [dailyItems, setDailyItems] = useState<ProductRecord[]>([]);
  const [carryOverItems, setCarryOverItems] = useState<ProductRecord[]>([]);
  const [modalInput, setModalInput] = useState('200000');
  const [stockDraft, setStockDraft] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshSessionState();
        const inv = await getTrackedInventoryProducts();
        if (!cancelled) {
          setDailyItems(inv.dailyItems);
          setCarryOverItems(inv.carryOverItems);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshSessionState]);

  const modalNum = parseIDRInput(modalInput);

  const updateDraftStock = (productId: string, nextQty: number) => {
    setStockDraft((prev) => ({
      ...prev,
      [productId]: Math.max(0, Math.round(nextQty)),
    }));
  };

  const handleOpenCashier = async () => {
    if (!user) {
      toast.error('Sesi pengguna tidak ditemukan.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await openCashSessionOfflineFirst({
        openingCash: modalNum,
        initialStocks: stockDraft,
        openedBy: user.user_id,
      });
      await refreshSessionState();
      toast.success(
        `Kasir dibuka! Modal ${formatIDR(res.session.opening_cash)}${
          res.syncedToCloud ? '' : ' (Tersimpan Lokal)'
        }.`
      );
      navigate('/pos', { replace: true });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membuka sesi kasir.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Blocking state: sesi hari kemarin masih terbuka
  if (!loading && phase === 'needs_close_previous' && staleSession) {
    return (
      <div className="flex-1 flex flex-col justify-center p-4 bg-bg-canvas">
        <Card className="border-danger-fg/40 bg-danger-bg/40 space-y-4">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-full bg-danger-bg text-danger-fg flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-[18px] font-extrabold text-danger-fg">
              Sesi Kemarin Belum Ditutup
            </h1>
            <p className="text-[13px] text-text-primary leading-relaxed">
              Sesi kasir tanggal{' '}
              <strong className="font-mono">{staleSession.business_date}</strong>{' '}
              masih berstatus <strong>OPEN</strong>. Sesuai SOP warung BFC,
              selesaikan Tutup Hari kemarin terlebih dahulu sebelum membuka kasir
              hari ini.
            </p>
          </div>

          <Button
            variant="primary"
            className="w-full"
            onClick={() => navigate('/tutup-hari', { replace: true })}
          >
            Selesaikan Tutup Hari Kemarin
          </Button>

          {user?.role === 'owner' && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate('/dashboard')}
            >
              Kembali ke Dashboard Owner
            </Button>
          )}
        </Card>
      </div>
    );
  }

  // Sesi hari ini sudah terbuka
  if (!loading && phase === 'open_today' && activeSession) {
    return (
      <div className="flex-1 flex flex-col justify-center p-4 bg-bg-canvas">
        <Card className="space-y-4">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-full bg-success-bg text-success-fg flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h1 className="text-[18px] font-extrabold text-text-primary">
              Kasir Hari Ini Sudah Dibuka
            </h1>
            <p className="text-[13px] text-text-secondary">
              Tanggal <span className="font-mono">{activeSession.business_date}</span>{' '}
              • Modal awal{' '}
              <CurrencyText
                amount={activeSession.opening_cash}
                className="text-text-primary"
              />
            </p>
          </div>
          <Button
            variant="navy"
            className="w-full"
            onClick={() => navigate('/pos', { replace: true })}
          >
            Lanjut ke Layar Kasir POS
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-[100dvh] bg-bg-canvas">
      {/* Header Navy */}
      <header className="bg-bfc-navy text-white px-4 py-3.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-bfc-gold shrink-0" />
            <h1 className="text-[17px] font-extrabold">Buka Kasir Pagi</h1>
          </div>
          {user?.role === 'owner' && (
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="min-h-[36px] px-3 rounded-lg bg-white/10 text-[12px] font-bold text-white cursor-pointer"
            >
              Dashboard
            </button>
          )}
        </div>
        <p className="text-[12px] text-white/80 mt-0.5">
          {formatWibFullDate()} • Jam Operasional 06.00–21.00 WIB
        </p>
      </header>

      {/* Isi Form Scrollable */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-24">
        {loading ? (
          <Card className="text-center text-[13px] text-text-secondary">
            Menyiapkan daftar stok pagi...
          </Card>
        ) : (
          <>
            {/* Seksi 1: Modal Kembalian Pagi */}
            <Card className="space-y-2.5">
              <label
                htmlFor="open-modal-cash"
                className="block text-[13px] font-extrabold text-text-primary"
              >
                1. Modal Uang Kembalian Pagi (Laci)
              </label>

              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-[15px] font-bold text-text-secondary">
                  Rp
                </span>
                <input
                  id="open-modal-cash"
                  inputMode="numeric"
                  value={modalInput}
                  onChange={(e) =>
                    setModalInput(e.target.value.replace(/\D/g, ''))
                  }
                  className="w-full min-h-[48px] pl-10 pr-3 rounded-lg border border-border-strong bg-bg-surface text-[20px] font-extrabold text-text-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-bfc-navy"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {QUICK_MODAL_AMOUNTS.map((val) => {
                  const active = modalNum === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setModalInput(String(val))}
                      className={`min-h-[44px] rounded-lg text-[12px] font-bold tabular-nums border cursor-pointer ${
                        active
                          ? 'bg-bfc-navy text-white border-bfc-navy'
                          : 'bg-bg-canvas text-text-primary border-border-base'
                      }`}
                    >
                      {formatIDR(val)}
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Seksi 2: Stok Awal Ayam & Nasi */}
            <Card className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-extrabold text-text-primary">
                  2. Stok Awal Ayam &amp; Nasi ({dailyItems.length} Item)
                </h2>
                <span className="text-[11px] font-semibold text-text-secondary">
                  Reset 21.00
                </span>
              </div>

              <div className="divide-y divide-bg-subtle">
                {dailyItems.map((item) => {
                  const qty = stockDraft[item.id] ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-text-primary truncate">
                          {item.name}
                        </p>
                        <CurrencyText
                          amount={item.price}
                          className="text-[11.5px] text-text-muted font-semibold"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Kurangi stok awal ${item.name}`}
                          onClick={() => updateDraftStock(item.id, qty - 1)}
                          className="w-11 h-11 rounded-lg border border-border-base bg-bg-canvas flex items-center justify-center active:scale-95 cursor-pointer"
                        >
                          <Minus className="w-4 h-4 text-text-primary" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Stok awal ${item.name}`}
                          value={qty}
                          onChange={(e) =>
                            updateDraftStock(
                              item.id,
                              Number(e.target.value) || 0
                            )
                          }
                          className="w-12 h-11 text-center rounded-lg border border-border-strong bg-bg-surface text-[14px] font-extrabold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => updateDraftStock(item.id, qty + 5)}
                          className="h-11 px-2.5 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary active:scale-95 cursor-pointer"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDraftStock(item.id, qty + 10)}
                          className="h-11 px-2.5 rounded-lg bg-bfc-navy text-white text-[12px] font-bold active:scale-95 cursor-pointer"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Seksi 3: Kartu Biru Carry-Over Saus Cup 25ml */}
            <div className="bg-info-bg border border-info-fg/30 rounded-xl p-3.5">
              <div className="flex items-center gap-2 text-info-fg mb-1">
                <Info className="w-4 h-4 shrink-0" />
                <h3 className="text-[12.5px] font-extrabold">
                  Stok Saus Cup 25ml Lanjutan (Carry-Over)
                </h3>
              </div>
              <p className="text-[11px] text-info-fg/85 mb-2.5 leading-snug">
                Saldo sisa kemarin otomatis berlanjut dan tidak di-reset ke 0 saat
                tutup hari.
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {carryOverItems.map((sauce) => (
                  <div
                    key={sauce.id}
                    className="bg-bg-surface rounded-lg px-2 py-1.5 text-center border border-info-fg/20"
                  >
                    <p className="text-[10.5px] font-bold text-text-primary truncate">
                      {sauce.name}
                    </p>
                    <p className="text-[13px] font-extrabold text-info-fg tabular-nums">
                      {sauce.current_stock} cup
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Sticky Bottom CTA */}
      <div className="p-3 bg-bg-surface border-t border-border-base shrink-0">
        <Button
          variant="navy"
          size="lg"
          className="w-full"
          disabled={loading || submitting}
          onClick={() => void handleOpenCashier()}
        >
          {submitting ? 'Membuka Kasir...' : 'Buka Kasir & Mulai Jualan'}
        </Button>
      </div>
    </div>
  );
};
