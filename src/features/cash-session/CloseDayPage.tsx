/**
 * Halaman Tutup Hari 21.00 WIB — Wizard 2 Langkah (`src/features/cash-session/CloseDayPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.4, Bab 6.2 & `2-ui-ux-spec.md` Screen 7.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Wizard 2 Langkah Memisahkan Fokus Kasir:
 *    - Langkah 1 fokus ke perhitungan fisik dapur (Sisa Matang, Dibawa Pulang, Dibuang,
 *      Rusak) sebelum angka ayam & nasi di-reset ke 0, sementara saus cup 25ml terlihat
 *      jelas berstatus "Lanjut ke Besok (Carry-Over)".
 *    - Langkah 2 fokus ke rekonsiliasi uang tunai laci dengan rumus transparan.
 * 2. Validasi Catatan Wajib Jika Ada Selisih (`cashDiff !== 0`):
 *    Mencegah kasir menutup hari dengan selisih laci tanpa penjelasan untuk Owner.
 * 3. Dialog Konfirmasi 2 Langkah:
 *    Reset stok ke 0 dan penutupan sesi bersifat final untuk hari tersebut, sehingga
 *    konfirmasi ganda mencegah kasir menutup sesi secara tidak sengaja.
 */
import { useCallback, useEffect, useMemo, useState, type FC } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Info,
  Minus,
  Moon,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CurrencyText } from '@/components/atoms';
import { runRetentionCleanup } from '@/services/sync';
import type { ProductRecord } from '@/db/types';
import {
  closeCashSessionOfflineFirst,
  getSessionCashSummary,
  type CloseStockItemInput,
  type SessionCashSummary,
} from '@/features/cash-session/cashSessionService';
import { getTrackedInventoryProducts } from '@/features/inventory/inventoryService';
import { formatIDR, parseIDRInput } from '@/lib/currency';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

type PhysicalCountsMap = Record<
  string,
  { sisa_matang: number; dibawa_pulang: number; dibuang: number; rusak: number }
>;

export const CloseDayPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const activeSession = useCashSessionStore((s) => s.activeSession);
  const staleSession = useCashSessionStore((s) => s.staleSession);
  const refreshSessionState = useCashSessionStore((s) => s.refreshSessionState);

  const targetSession = staleSession ?? activeSession;

  const [step, setStep] = useState<1 | 2>(1);
  const [dailyItems, setDailyItems] = useState<ProductRecord[]>([]);
  const [carryOverItems, setCarryOverItems] = useState<ProductRecord[]>([]);
  const [cashSummary, setCashSummary] = useState<SessionCashSummary | null>(null);

  const [counts, setCounts] = useState<PhysicalCountsMap>({});
  const [actualCashText, setActualCashText] = useState('');
  const [notes, setNotes] = useState('');
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadClosingContext = useCallback(async () => {
    const inv = await getTrackedInventoryProducts();
    setDailyItems(inv.dailyItems);
    setCarryOverItems(inv.carryOverItems);

    if (targetSession) {
      const summary = await getSessionCashSummary(targetSession.id);
      setCashSummary(summary);
    } else {
      setCashSummary(null);
    }
  }, [targetSession]);

  useEffect(() => {
    void refreshSessionState();
  }, [refreshSessionState]);

  useEffect(() => {
    void loadClosingContext();
  }, [loadClosingContext]);

  const remainingDaily = useMemo(
    () => dailyItems.filter((p) => p.current_stock > 0),
    [dailyItems]
  );
  const soldOutDaily = useMemo(
    () => dailyItems.filter((p) => p.current_stock === 0),
    [dailyItems]
  );

  const updateField = (
    productId: string,
    field: 'sisa_matang' | 'dibawa_pulang' | 'dibuang' | 'rusak',
    delta: number
  ) => {
    setCounts((prev) => {
      const cur = prev[productId] ?? {
        sisa_matang: 0,
        dibawa_pulang: 0,
        dibuang: 0,
        rusak: 0,
      };
      return {
        ...prev,
        [productId]: {
          ...cur,
          [field]: Math.max(0, cur[field] + delta),
        },
      };
    });
  };

  if (!targetSession || !cashSummary) {
    return (
      <div className="space-y-3">
        <Card className="text-center space-y-3 py-6">
          <Moon className="w-8 h-8 text-bfc-navy mx-auto" />
          <h1 className="text-[16px] font-extrabold text-text-primary">
            Belum Ada Sesi Kas Aktif
          </h1>
          <p className="text-[13px] text-text-secondary">
            Buka kasir pagi terlebih dahulu sebelum melakukan penutupan hari pukul
            21.00 WIB.
          </p>
          <Button variant="navy" onClick={() => navigate('/buka-kasir')}>
            Buka Kasir Pagi
          </Button>
        </Card>
      </div>
    );
  }

  const hasActualInput = actualCashText.trim().length > 0;
  const actualCashNum = parseIDRInput(actualCashText);
  const cashDiff = hasActualInput
    ? actualCashNum - cashSummary.expectedDrawerCash
    : 0;
  const needsDiffNote = hasActualInput && cashDiff !== 0 && !notes.trim();
  const canOpenConfirm = hasActualInput && !needsDiffNote;

  const handleConfirmCloseDay = async () => {
    if (!user || !canOpenConfirm) return;
    setSubmitting(true);
    try {
      const stockCounts: CloseStockItemInput[] = remainingDaily.map((p) => {
        const c = counts[p.id] ?? {
          sisa_matang: 0,
          dibawa_pulang: 0,
          dibuang: 0,
          rusak: 0,
        };
        return { productId: p.id, ...c };
      });

      const res = await closeCashSessionOfflineFirst({
        sessionId: targetSession.id,
        closedBy: user.user_id,
        stockCounts,
        actualClosingCash: actualCashNum,
        notes,
      });

      setShowConfirmDialog(false);
      await runRetentionCleanup().catch(() => undefined);
      await refreshSessionState();

      toast.success(
        `Tutup Hari (${res.session.business_date}) selesai! Ayam & nasi di-reset ke 0${res.syncedToCloud ? '.' : ' (Tersimpan Lokal).'
        }`
      );

      if (staleSession) {
        // Setelah menutup sesi kemarin, arahkan kasir untuk membuka kasir hari ini
        navigate('/buka-kasir', { replace: true });
      } else {
        navigate(user.role === 'owner' ? '/dashboard' : '/buka-kasir', {
          replace: true,
        });
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyelesaikan Tutup Hari.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 pb-24">
      {staleSession && (
        <div className="bg-danger-bg border border-danger-fg/40 rounded-xl p-3 flex items-start gap-2 text-danger-fg">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-[12px] font-bold leading-snug">
            Menutup sesi tertunda tanggal{' '}
            <span className="font-mono">{staleSession.business_date}</span>{' '}
            sebelum bisa membuka kasir hari ini.
          </p>
        </div>
      )}

      {/* Header Progress Stepper */}
      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[16px] font-extrabold text-text-primary">
            Tutup Hari (21.00 WIB)
          </h1>
          <Badge variant="neutral">Langkah {step} dari 2</Badge>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`h-1.5 rounded-full ${step >= 1 ? 'bg-bfc-navy' : 'bg-border-base'
              }`}
          />
          <div
            className={`h-1.5 rounded-full ${step >= 2 ? 'bg-bfc-red' : 'bg-border-base'
              }`}
          />
        </div>
      </Card>

      {step === 1 ? (
        <>
          <div className="bg-warning-bg border border-bfc-gold rounded-xl p-3 text-[12px] text-warning-fg font-semibold">
            Input rincian fisik sisa ayam &amp; nasi sebelum sistem mereset saldo
            harian ke <strong>0</strong>.
          </div>

          {remainingDaily.length === 0 ? (
            <Card className="bg-success-bg border-success-fg/30 text-center space-y-1.5 py-5">
              <CheckCircle2 className="w-7 h-7 text-success-fg mx-auto" />
              <p className="text-[13.5px] font-extrabold text-success-fg">
                Semua stok ayam &amp; nasi terjual habis hari ini!
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {remainingDaily.map((item) => {
                const c = counts[item.id] ?? {
                  sisa_matang: 0,
                  dibawa_pulang: 0,
                  dibuang: 0,
                  rusak: 0,
                };
                const totalCounted =
                  c.sisa_matang + c.dibawa_pulang + c.dibuang + c.rusak;
                const diff = item.current_stock - totalCounted;

                return (
                  <Card key={item.id} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-extrabold text-text-primary">
                        {item.name}
                      </p>
                      <Badge variant="neutral">
                        Sisa Sistem: {item.current_stock}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          {
                            key: 'sisa_matang',
                            label: 'Sisa Matang',
                            colorClass: 'text-bfc-navy',
                          },
                          {
                            key: 'dibawa_pulang',
                            label: 'Dibawa Pulang',
                            colorClass: 'text-success-fg',
                          },
                          {
                            key: 'dibuang',
                            label: 'Dibuang',
                            colorClass: 'text-warning-fg',
                          },
                          {
                            key: 'rusak',
                            label: 'Rusak',
                            colorClass: 'text-danger-fg',
                          },
                        ] as const
                      ).map((cat) => (
                        <div
                          key={cat.key}
                          className="flex items-center justify-between bg-bg-canvas border border-border-base rounded-lg px-2 py-1.5"
                        >
                          <span
                            className={`text-[11px] font-bold ${cat.colorClass}`}
                          >
                            {cat.label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Kurangi ${cat.label} ${item.name}`}
                              onClick={() => updateField(item.id, cat.key, -1)}
                              className="w-8 h-8 rounded bg-bg-surface border border-border-base flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-[12.5px] font-extrabold tabular-nums">
                              {c[cat.key]}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah ${cat.label} ${item.name}`}
                              onClick={() => updateField(item.id, cat.key, 1)}
                              className="w-8 h-8 rounded bg-bg-surface border border-border-base flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-[11.5px] pt-1 border-t border-bg-subtle">
                      <span className="text-text-secondary font-semibold tabular-nums">
                        Total Fisik: <strong>{totalCounted}</strong> /{' '}
                        {item.current_stock}
                      </span>
                      {diff === 0 ? (
                        <span className="font-bold text-success-fg">
                          &#10003; Cocok
                        </span>
                      ) : (
                        <Badge variant="warning">
                          Selisih tak tercatat: {diff > 0 ? `+${diff}` : diff}
                        </Badge>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {soldOutDaily.length > 0 && (
            <Card className="space-y-1.5">
              <p className="text-[11.5px] font-bold text-text-secondary">
                Habis Terjual &#10003; (Stok 0)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {soldOutDaily.map((i) => (
                  <Badge key={i.id} variant="success">
                    {i.name}
                  </Badge>
                ))}
              </div>
            </Card>
          )}

          {/* Kartu Biru Carry-Over Saus Cup 25ml */}
          <div className="bg-info-bg border border-info-fg/30 rounded-xl p-3.5">
            <p className="text-[12.5px] font-extrabold text-info-fg flex items-center gap-1.5">
              <Info className="w-4 h-4 shrink-0" />
              <span>Lanjut ke Besok (Carry-Over Cup 25ml)</span>
            </p>
            <div className="grid grid-cols-3 gap-1.5 mt-2">
              {carryOverItems.map((sauce) => (
                <div
                  key={sauce.id}
                  className="bg-bg-surface rounded-lg p-2 text-center border border-info-fg/20"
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

          <div className="sticky bottom-2 z-20 pt-1">
            <Button
              variant="navy"
              size="lg"
              className="w-full"
              style={{ boxShadow: 'var(--shadow-float)' }}
              onClick={() => setStep(2)}
            >
              Lanjut ke Hitung Kas Laci &rarr;
            </Button>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="inline-flex items-center gap-1 text-[12.5px] font-bold text-bfc-navy cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Kembali ke Sisa Stok</span>
          </button>

          {/* Rumus Transparan Kas Laci */}
          <Card className="space-y-2 text-[13px]">
            <h2 className="font-extrabold text-text-primary pb-1.5 border-b border-bg-subtle">
              Rumus Uang Tunai di Laci
            </h2>
            <div className="flex justify-between">
              <span className="text-text-secondary">Modal Kembalian Pagi</span>
              <CurrencyText amount={cashSummary.openingCash} />
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                Total Penjualan Cash (Non-Void)
              </span>
              <span className="font-bold text-success-fg tabular-nums">
                +<CurrencyText amount={cashSummary.cashSalesTotal} />
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                Total Pengeluaran Harian Laci
              </span>
              <span className="font-bold text-danger-fg tabular-nums">
                -<CurrencyText amount={cashSummary.totalExpenses} />
              </span>
            </div>
            <div className="pt-2 border-t border-dashed border-border-strong flex justify-between items-center">
              <span className="font-extrabold text-bfc-navy">
                Seharusnya di Laci
              </span>
              <CurrencyText
                amount={cashSummary.expectedDrawerCash}
                className="text-[18px] font-extrabold text-bfc-navy"
              />
            </div>
          </Card>

          {/* Input Uang Aktual Laci */}
          <Card className="space-y-2.5">
            <label
              htmlFor="actual-drawer-cash"
              className="block text-[13px] font-extrabold text-text-primary"
            >
              Uang Tunai Aktual Hasil Hitungan Laci
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-[15px] font-bold text-text-secondary">
                Rp
              </span>
              <input
                id="actual-drawer-cash"
                inputMode="numeric"
                value={actualCashText}
                onChange={(e) =>
                  setActualCashText(e.target.value.replace(/\D/g, ''))
                }
                placeholder={String(cashSummary.expectedDrawerCash)}
                className="w-full min-h-[48px] pl-10 pr-3 rounded-lg border border-border-strong bg-bg-surface text-[20px] font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-bfc-navy"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setActualCashText(String(cashSummary.expectedDrawerCash))
              }
              className="text-[12px] font-bold text-bfc-navy underline cursor-pointer"
            >
              Isi sesuai hitungan sistem ({formatIDR(cashSummary.expectedDrawerCash)})
            </button>

            {hasActualInput && (
              <div
                className={`rounded-lg p-3 border flex items-center justify-between ${cashDiff === 0
                  ? 'bg-success-bg border-success-fg/30 text-success-fg'
                  : cashDiff > 0
                    ? 'bg-info-bg border-info-fg/30 text-info-fg'
                    : 'bg-danger-bg border-danger-fg/30 text-danger-fg'
                  }`}
              >
                <span className="text-[12.5px] font-bold">
                  {cashDiff === 0
                    ? 'Kas Cocok (Rp 0)'
                    : cashDiff > 0
                      ? 'Selisih Lebih'
                      : 'Selisih Kurang'}
                </span>
                <span className="text-[17px] font-extrabold tabular-nums">
                  {cashDiff > 0 ? `+${formatIDR(cashDiff)}` : formatIDR(cashDiff)}
                </span>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="close-cash-note"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Catatan Tutup Hari{' '}
                {hasActualInput && cashDiff !== 0
                  ? '(Wajib diisi karena ada selisih)'
                  : '(Opsional)'}
              </label>
              <textarea
                id="close-cash-note"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Kembalian receh kurang Rp 5.000 di laci..."
                className="w-full p-2.5 rounded-lg border border-border-strong bg-bg-surface text-[13px] focus:outline-none focus:ring-2 focus:ring-bfc-navy"
              />
            </div>
          </Card>

          <div className="sticky bottom-2 z-20 pt-1">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              style={{ boxShadow: 'var(--shadow-float)' }}
              disabled={!canOpenConfirm}
              onClick={() => setShowConfirmDialog(true)}
            >
              Konfirmasi Tutup Hari
            </Button>
          </div>
        </>
      )}

      {/* Dialog Konfirmasi 2 Langkah */}
      {showConfirmDialog && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-close-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <Card className="w-full max-w-[360px] space-y-3.5 p-4">
            <h2
              id="confirm-close-title"
              className="text-[16px] font-extrabold text-text-primary"
            >
              Yakin Tutup Hari Sekarang?
            </h2>
            <p className="text-[13px] text-text-secondary leading-relaxed">
              Seluruh stok ayam &amp; nasi akan di-reset ke <strong>0</strong>,
              sedangkan stok saus cup 25ml tetap berlanjut ke esok hari. Sesi{' '}
              <span className="font-mono">{targetSession.business_date}</span> akan
              ditutup permanen.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => setShowConfirmDialog(false)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                disabled={submitting}
                onClick={() => void handleConfirmCloseDay()}
              >
                {submitting ? 'Menutup...' : 'Ya, Tutup Hari'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
