/**
 * Halaman Stok & Kas Harian (`src/features/inventory/InventoryPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-04, Bab 3.3, Bab 3.4, & `2-ui-ux-spec.md` Screen 6.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Menggabungkan dua tugas tengah hari kasir ke dalam 1 tab navigasi agar BottomNav
 *   tetap 4 tombol:
 *   1. Sub-tab **Tambah Stok**: kasir cepat mengetuk `+5` / `+10` saat mengangkat
 *      gorengan ayam baru dari wajan, lengkap dengan banner peringatan `Segera Goreng! (<= 3)`.
 *   2. Sub-tab **Pengeluaran Laci**: kasir langsung melihat estimasi uang tunai di
 *      laci saat ini dan mencatat pembelian gas/es batu/minyak/plastik/teh lewat
 *      *Bottom Sheet* dengan *Quick Chips*.
 */
import { useCallback, useEffect, useMemo, useState, type FC } from 'react';
import { Flame, Minus, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CurrencyText, Input } from '@/components/atoms';
import type { ProductRecord } from '@/db/types';
import {
  addCashExpenseOfflineFirst,
  EXPENSE_QUICK_CHIPS,
  getSessionCashSummary,
  type SessionCashSummary,
} from '@/features/cash-session/cashSessionService';
import {
  addDailyRestockOfflineFirst,
  getTrackedInventoryProducts,
} from '@/features/inventory/inventoryService';
import { parseIDRInput } from '@/lib/currency';
import { formatWibTime } from '@/lib/date';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

export const InventoryPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const activeSession = useCashSessionStore((s) => s.activeSession);
  const refreshSessionState = useCashSessionStore((s) => s.refreshSessionState);

  const [subTab, setSubTab] = useState<'restock' | 'expenses'>('restock');

  // State Tambah Stok
  const [trackedItems, setTrackedItems] = useState<ProductRecord[]>([]);
  const [lowStockItems, setLowStockItems] = useState<ProductRecord[]>([]);
  const [restockDelta, setRestockDelta] = useState<Record<string, number>>({});
  const [savingRestock, setSavingRestock] = useState(false);

  // State Pengeluaran Laci
  const [cashSummary, setCashSummary] = useState<SessionCashSummary | null>(null);
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmountText, setExpenseAmountText] = useState('');
  const [expenseNotes, setExpenseNotes] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  const loadData = useCallback(async () => {
    const inv = await getTrackedInventoryProducts();
    setTrackedItems(inv.allTracked);
    setLowStockItems(inv.lowStockItems);

    if (activeSession) {
      const summary = await getSessionCashSummary(activeSession.id);
      setCashSummary(summary);
    } else {
      setCashSummary(null);
    }
  }, [activeSession]);

  useEffect(() => {
    void refreshSessionState();
  }, [refreshSessionState]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalRestockAdded = useMemo(
    () =>
      Object.values(restockDelta).reduce(
        (sum, val) => sum + (Number(val) || 0),
        0
      ),
    [restockDelta]
  );

  const updateDelta = (productId: string, nextVal: number) => {
    setRestockDelta((prev) => ({
      ...prev,
      [productId]: Math.max(0, Math.round(nextVal)),
    }));
  };

  const handleSaveRestock = async () => {
    if (!user || totalRestockAdded <= 0) return;

    setSavingRestock(true);
    try {
      const additions = Object.entries(restockDelta)
        .filter(([, qty]) => qty > 0)
        .map(([productId, addQty]) => ({ productId, addQty }));

      const res = await addDailyRestockOfflineFirst({
        sessionId: activeSession?.id ?? null,
        userId: user.user_id,
        additions,
      });

      setRestockDelta({});
      await loadData();
      toast.success(
        `Berhasil menambah +${res.totalAddedQty} stok ke etalase${
          res.syncedToCloud ? '' : ' (Tersimpan Lokal)'
        }!`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan penambahan stok.'
      );
    } finally {
      setSavingRestock(false);
    }
  };

  const handleSaveExpense = async () => {
    if (!user || !activeSession) return;
    const amountNum = parseIDRInput(expenseAmountText);

    setSavingExpense(true);
    try {
      const res = await addCashExpenseOfflineFirst({
        sessionId: activeSession.id,
        itemName: expenseName,
        amount: amountNum,
        notes: expenseNotes,
        createdBy: user.user_id,
      });

      setExpenseName('');
      setExpenseAmountText('');
      setExpenseNotes('');
      setShowExpenseSheet(false);
      await loadData();
      toast.success(
        `Pengeluaran "${res.expense.item_name}" tercatat${
          res.syncedToCloud ? '' : ' (Tersimpan Lokal)'
        }.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mencatat pengeluaran.'
      );
    } finally {
      setSavingExpense(false);
    }
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Segmented Sub-Tab */}
      <div className="grid grid-cols-2 gap-1.5 bg-bg-subtle p-1 rounded-xl border border-border-base">
        <button
          type="button"
          onClick={() => setSubTab('restock')}
          className={`min-h-[44px] rounded-lg text-[13px] font-extrabold cursor-pointer ${
            subTab === 'restock'
              ? 'bg-bg-surface text-bfc-navy border border-border-base'
              : 'text-text-secondary'
          }`}
        >
          Tambah Stok
        </button>
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`min-h-[44px] rounded-lg text-[13px] font-extrabold cursor-pointer ${
            subTab === 'expenses'
              ? 'bg-bg-surface text-bfc-navy border border-border-base'
              : 'text-text-secondary'
          }`}
        >
          Pengeluaran Laci
        </button>
      </div>

      {subTab === 'restock' ? (
        <>
          {lowStockItems.length > 0 && (
            <div className="bg-warning-bg border border-bfc-gold rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-warning-fg text-[12.5px] font-extrabold">
                <Flame className="w-4 h-4 shrink-0" />
                <span>
                  {lowStockItems.length} Menu Segera Goreng (Stok &le; 3)
                </span>
              </div>
              <p className="text-[12px] text-warning-fg mt-1 font-medium">
                {lowStockItems
                  .map((i) => `${i.name} (${i.current_stock})`)
                  .join(' • ')}
              </p>
            </div>
          )}

          <Card className="p-0 overflow-hidden divide-y divide-bg-subtle">
            {trackedItems.map((item) => {
              const addVal = restockDelta[item.id] ?? 0;
              const isLow =
                item.reset_stock_on_close &&
                item.current_stock > 0 &&
                item.current_stock <= item.low_stock_threshold;

              return (
                <div
                  key={item.id}
                  className="p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[13.5px] font-bold text-text-primary truncate">
                        {item.name}
                      </p>
                      {!item.reset_stock_on_close && (
                        <Badge variant="info">Cup 25ml</Badge>
                      )}
                    </div>
                    <p
                      className={`text-[12px] font-bold tabular-nums mt-0.5 ${
                        item.current_stock === 0
                          ? 'text-danger-fg'
                          : isLow
                            ? 'text-warning-fg'
                            : 'text-text-secondary'
                      }`}
                    >
                      Saat ini: {item.current_stock}
                      {addVal > 0 && (
                        <span className="text-success-fg">
                          {' '}
                          &rarr; {item.current_stock + addVal}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Kurangi tambah stok ${item.name}`}
                      onClick={() => updateDelta(item.id, addVal - 1)}
                      className="w-11 h-11 rounded-lg bg-bg-canvas border border-border-base flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center text-[13px] font-extrabold tabular-nums text-success-fg">
                      +{addVal}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateDelta(item.id, addVal + 5)}
                      className="h-11 px-2.5 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary active:scale-95 cursor-pointer"
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDelta(item.id, addVal + 10)}
                      className="h-11 px-2.5 rounded-lg bg-bfc-navy text-white text-[12px] font-bold active:scale-95 cursor-pointer"
                    >
                      +10
                    </button>
                  </div>
                </div>
              );
            })}
          </Card>

          {totalRestockAdded > 0 && (
            <div className="sticky bottom-2 z-20 pt-1">
              <Button
                variant="navy"
                size="lg"
                className="w-full"
                style={{ boxShadow: 'var(--shadow-float)' }}
                disabled={savingRestock}
                onClick={() => void handleSaveRestock()}
              >
                {savingRestock
                  ? 'Menyimpan...'
                  : `Simpan Penambahan Stok (+${totalRestockAdded} potong)`}
              </Button>
            </div>
          )}
        </>
      ) : !activeSession || !cashSummary ? (
        <Card className="text-center space-y-3 py-6">
          <p className="text-[13.5px] font-bold text-text-primary">
            Belum ada sesi kas aktif hari ini
          </p>
          <p className="text-[12.5px] text-text-secondary">
            Buka kasir pagi terlebih dahulu sebelum mencatat pengeluaran dari laci.
          </p>
          <Button
            variant="navy"
            onClick={() => navigate('/buka-kasir')}
          >
            Buka Kasir Pagi
          </Button>
        </Card>
      ) : (
        <>
          {/* Hero Estimasi Uang Laci */}
          <Card className="bg-bfc-navy text-white border-bfc-navy space-y-2.5">
            <div>
              <p className="text-[11.5px] text-white/80 font-semibold">
                Estimasi Uang Tunai di Laci Saat Ini
              </p>
              <CurrencyText
                amount={cashSummary.expectedDrawerCash}
                className="text-[26px] font-extrabold text-white block mt-0.5"
              />
            </div>

            <div className="pt-2.5 border-t border-white/15 grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <span className="text-white/70 block">Modal Pagi</span>
                <CurrencyText
                  amount={cashSummary.openingCash}
                  className="text-white"
                />
              </div>
              <div>
                <span className="text-white/70 block">Jual Cash</span>
                <span className="font-bold tabular-nums text-green-300">
                  +<CurrencyText amount={cashSummary.cashSalesTotal} />
                </span>
              </div>
              <div>
                <span className="text-white/70 block">Keluar</span>
                <span className="font-bold tabular-nums text-red-300">
                  -<CurrencyText amount={cashSummary.totalExpenses} />
                </span>
              </div>
            </div>
          </Card>

          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[13px] font-extrabold text-text-primary">
              Daftar Pengeluaran Hari Ini ({cashSummary.expenses.length})
            </h2>
            <span className="text-[12px] font-bold text-danger-fg tabular-nums">
              Total -<CurrencyText amount={cashSummary.totalExpenses} />
            </span>
          </div>

          {cashSummary.expenses.length === 0 ? (
            <Card className="text-center text-[13px] text-text-secondary py-5">
              Belum ada pengeluaran tunai laci hari ini. Setiap pengeluaran operasional
              (gas, es batu, minyak goreng, plastik) langsung memotong estimasi kas laci.
            </Card>
          ) : (
            <Card className="p-0 overflow-hidden divide-y divide-bg-subtle">
              {cashSummary.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[13.5px] font-bold text-text-primary truncate">
                        {exp.item_name}
                      </p>
                      {exp.sync_status === 'pending' && (
                        <Badge variant="warning">Pending</Badge>
                      )}
                    </div>
                    <p className="text-[11.5px] text-text-muted mt-0.5">
                      {formatWibTime(exp.created_at)}
                      {exp.notes ? ` • ${exp.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-[13.5px] font-extrabold text-danger-fg tabular-nums shrink-0">
                    -<CurrencyText amount={exp.amount} />
                  </span>
                </div>
              ))}
            </Card>
          )}

          <div className="sticky bottom-2 z-20 pt-1">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              style={{ boxShadow: 'var(--shadow-float)' }}
              onClick={() => setShowExpenseSheet(true)}
            >
              <Plus className="w-5 h-5" />
              <span>Catat Pengeluaran Laci</span>
            </Button>
          </div>
        </>
      )}

      {/* Bottom Sheet Form Tambah Pengeluaran */}
      {showExpenseSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Catat Pengeluaran Laci"
          className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end items-center"
        >
          <div
            className="w-full max-w-[430px] bg-bg-surface rounded-t-2xl p-4 space-y-3"
            style={{ boxShadow: 'var(--shadow-sheet)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-text-primary">
                Catat Pengeluaran Laci
              </h3>
              <button
                type="button"
                aria-label="Tutup sheet pengeluaran"
                onClick={() => setShowExpenseSheet(false)}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-text-muted cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_QUICK_CHIPS.map((chip) => {
                const active = expenseName === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setExpenseName(chip)}
                    className={`min-h-[36px] px-3 rounded-full text-[12px] font-bold border cursor-pointer ${
                      active
                        ? 'bg-bfc-navy text-white border-bfc-navy'
                        : 'bg-bg-canvas text-text-primary border-border-base'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <Input
                value={expenseName}
                onChange={(e) => setExpenseName(e.target.value)}
                placeholder="Nama keperluan (misal: Gas LPG 3kg)"
              />
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-[14px] font-bold text-text-secondary">
                  Rp
                </span>
                <Input
                  inputMode="numeric"
                  value={expenseAmountText}
                  onChange={(e) =>
                    setExpenseAmountText(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Nominal pengeluaran"
                  className="pl-10 text-[16px] font-extrabold tabular-nums"
                />
              </div>
              <Input
                value={expenseNotes}
                onChange={(e) => setExpenseNotes(e.target.value)}
                placeholder="Catatan singkat (opsional)"
              />
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={savingExpense}
              onClick={() => void handleSaveExpense()}
            >
              {savingExpense ? 'Menyimpan...' : 'Simpan Pengeluaran'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
