/**
 * Halaman Dashboard Penjualan Owner (`src/features/dashboard/DashboardPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-08, Bab 3.8, & `2-ui-ux-spec.md`.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Menampilkan metrik terpenting Owner di paling atas dalam Hero Card Navy (`Kas Bersih`,
 *   `Omzet Kotor`, dan `Pengeluaran Harian`) dengan angka `tabular-nums` kontras tinggi.
 * - Memisahkan pemasukan per metode bayar (`Cash` vs `QRIS` vs `Transfer`), jumlah stok
 *   terjual & sisa etalase saat ini, grafik tren harian ringan (tanpa library chart berat),
 *   dan daftar **Menu Terlaris** berdasarkan qty terjual.
 * - Menyediakan panel ekspor laporan **Excel (`.xlsx`)**, **PDF (`.pdf`)** (*Rekap Harian*,
 *   *Rekap Bulanan*, *Rincian per Item*), serta tombol **Backup Google Drive** (`.json` / `.xlsx`)
 *   via *Web Share API* dengan lazy-loading agar tidak membebani bundle Kasir POS.
 */
import { useCallback, useEffect, useState, type FC } from 'react';
import {
  Award,
  BarChart3,
  CloudUpload,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, CurrencyText, Input } from '@/components/atoms';
import { db } from '@/db/database';
import {
  getOwnerDashboardMetrics,
  resolveDashboardDatePreset,
  type DateRangePreset,
  type OwnerDashboardMetrics,
} from '@/features/dashboard/dashboardService';
import {
  exportSalesExcel,
  exportSalesPdf,
  shareOrDownloadBackup,
  type ReportType,
} from '@/features/reports';
import { cn } from '@/lib/cn';
import { formatIDR } from '@/lib/currency';

export const DashboardPage: FC = () => {
  const initialRange = resolveDashboardDatePreset('today');
  const [preset, setPreset] = useState<DateRangePreset>('today');
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);

  const [metrics, setMetrics] = useState<OwnerDashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportType, setReportType] = useState<ReportType>('daily_summary');
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | 'backup' | null>(
    null
  );

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getOwnerDashboardMetrics({ startDate, endDate });
      setMetrics(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memuat data dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const handleSelectPreset = (nextPreset: DateRangePreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'custom') return;
    const range = resolveDashboardDatePreset(nextPreset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const handleExportExcel = async () => {
    if (!metrics) return;
    setExporting('xlsx');
    try {
      const filename = await exportSalesExcel(reportType, metrics);
      toast.success(`Laporan Excel ${filename} berhasil diunduh.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengekspor laporan Excel.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    if (!metrics) return;
    setExporting('pdf');
    try {
      const settings = await db.store_settings.toArray();
      const filename = await exportSalesPdf(
        reportType,
        metrics,
        settings[0]?.store_name
      );
      toast.success(`Laporan PDF ${filename} berhasil diunduh.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengekspor laporan PDF.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleBackupDrive = async (format: 'json' | 'xlsx') => {
    setExporting('backup');
    try {
      const res = await shareOrDownloadBackup(format);
      toast.success(
        res.method === 'web_share'
          ? `Backup ${res.filename} siap disimpan ke Google Drive!`
          : `Backup ${res.filename} berhasil diunduh ke perangkat.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membuat file backup.'
      );
    } finally {
      setExporting(null);
    }
  };

  const maxTrendRevenue = metrics
    ? Math.max(1, ...metrics.dailyTrend.map((d) => d.revenue))
    : 1;

  return (
    <div className="space-y-3 pb-6">
      {/* Header & Filter Rentang Tanggal */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutDashboard className="w-5 h-5 text-bfc-navy" />
            <h1 className="text-[16px] font-extrabold text-text-primary">
              Dashboard Penjualan Owner
            </h1>
          </div>
          {metrics && (
            <Badge variant={metrics.source === 'hybrid' ? 'info' : 'neutral'}>
              {metrics.source === 'hybrid' ? 'Lokal + Cloud' : 'Data Lokal'}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: 'yesterday', label: 'Kemarin' },
              { id: 'last_7_days', label: '7 Hari' },
              { id: 'this_month', label: 'Bulan Ini' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item.id)}
              className={cn(
                'min-h-[34px] px-3 rounded-full text-[11.5px] font-bold border cursor-pointer',
                preset === item.id
                  ? 'bg-bfc-red text-white border-bfc-red'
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
                Mulai
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-text-secondary block mb-1">
                Sampai
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        )}
      </Card>

      {loading || !metrics ? (
        <Card className="py-10 text-center text-[13px] text-text-secondary">
          Menghitung laporan penjualan...
        </Card>
      ) : (
        <>
          {/* Hero Card Navy: Kas Bersih, Omzet Kotor, & Pengeluaran */}
          <Card className="bg-bfc-navy text-white border-bfc-navy space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11.5px] text-white/75 font-semibold">
                  Kas Bersih ({metrics.startDate} s/d {metrics.endDate})
                </p>
                <CurrencyText
                  amount={metrics.netCash}
                  className="text-[26px] font-extrabold text-white block mt-0.5"
                />
              </div>
              <TrendingUp className="w-6 h-6 text-bfc-gold shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15">
              <div>
                <p className="text-[11px] text-white/70">Omzet Kotor (Non-Void)</p>
                <CurrencyText
                  amount={metrics.grossRevenue}
                  className="text-[15px] font-extrabold text-white block"
                />
              </div>
              <div>
                <p className="text-[11px] text-white/70">Pengeluaran Laci</p>
                <CurrencyText
                  amount={metrics.totalExpenses}
                  className="text-[15px] font-extrabold text-bfc-gold block"
                />
              </div>
            </div>
          </Card>

          {/* Grid KPI Operasional */}
          <div className="grid grid-cols-3 gap-2">
            <Card className="p-3 space-y-0.5">
              <p className="text-[11px] font-semibold text-text-secondary">
                Transaksi
              </p>
              <p className="text-[18px] font-extrabold text-text-primary tabular-nums">
                {metrics.completedCount}
              </p>
              {metrics.voidedCount > 0 && (
                <p className="text-[10.5px] font-bold text-danger-fg tabular-nums">
                  {metrics.voidedCount} void
                </p>
              )}
            </Card>
            <Card className="p-3 space-y-0.5">
              <p className="text-[11px] font-semibold text-text-secondary">
                Stok Terjual
              </p>
              <p className="text-[18px] font-extrabold text-text-primary tabular-nums">
                {metrics.totalItemsSold}
              </p>
              <p className="text-[10.5px] text-text-muted">porsi/item</p>
            </Card>
            <Card className="p-3 space-y-0.5">
              <p className="text-[11px] font-semibold text-text-secondary">
                Sisa Etalase
              </p>
              <p className="text-[18px] font-extrabold text-bfc-navy tabular-nums">
                {metrics.currentRemainingStock}
              </p>
              <p className="text-[10.5px] text-text-muted">unit aktif</p>
            </Card>
          </div>

          {/* Rincian Metode Bayar (Cash vs QRIS vs Transfer) */}
          <Card className="space-y-2.5">
            <p className="text-[13.5px] font-extrabold text-text-primary">
              Rincian Metode Pembayaran
            </p>
            <div className="space-y-2">
              {(['cash', 'qris', 'transfer'] as const).map((key) => {
                const entry = metrics.paymentBreakdown[key];
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-bold text-text-primary">
                        {entry.label}{' '}
                        <span className="text-text-muted font-semibold">
                          ({entry.count}x • {entry.percentage}%)
                        </span>
                      </span>
                      <CurrencyText
                        amount={entry.amount}
                        className="font-extrabold text-text-primary"
                      />
                    </div>
                    <div className="h-2 rounded-full bg-bg-subtle overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          key === 'cash'
                            ? 'bg-success-fg'
                            : key === 'qris'
                              ? 'bg-bfc-navy'
                              : 'bg-bfc-red'
                        )}
                        style={{ width: `${Math.max(entry.percentage, 2)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Grafik Batang Tren Omzet Harian (Ringan Tanpa Library Berat) */}
          {metrics.dailyTrend.length > 0 && (
            <Card className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-bfc-navy" />
                <p className="text-[13.5px] font-extrabold text-text-primary">
                  Tren Omzet Harian
                </p>
              </div>
              <div className="space-y-2">
                {metrics.dailyTrend.map((point) => {
                  const pct = Math.round((point.revenue / maxTrendRevenue) * 100);
                  return (
                    <div key={point.date} className="space-y-0.5">
                      <div className="flex justify-between text-[11.5px]">
                        <span className="font-mono font-bold text-text-secondary">
                          {point.date}
                        </span>
                        <span className="font-extrabold text-text-primary tabular-nums">
                          {formatIDR(point.revenue)} ({point.transactions}x)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-bg-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full bg-bfc-navy"
                          style={{ width: `${Math.max(pct, 3)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Ranking Menu Terlaris */}
          <Card className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-bfc-gold" />
              <p className="text-[13.5px] font-extrabold text-text-primary">
                Ranking Menu Terlaris
              </p>
            </div>
            {metrics.topProducts.length === 0 ? (
              <p className="text-[12px] text-text-secondary py-2">
                Belum ada penjualan pada periode ini.
              </p>
            ) : (
              <div className="divide-y divide-bg-subtle">
                {metrics.topProducts.slice(0, 10).map((prod, idx) => (
                  <div
                    key={prod.productId}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums',
                          idx === 0
                            ? 'bg-bfc-gold text-text-primary'
                            : idx < 3
                              ? 'bg-bfc-navy text-white'
                              : 'bg-bg-subtle text-text-secondary'
                        )}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-text-primary truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-text-secondary tabular-nums">
                          Terjual {prod.qtySold} porsi
                        </p>
                      </div>
                    </div>
                    <CurrencyText
                      amount={prod.revenue}
                      className="text-[13px] font-extrabold text-bfc-navy shrink-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Panel Ekspor Laporan Excel/PDF & Backup Google Drive */}
          <Card className="space-y-3">
            <div>
              <p className="text-[13.5px] font-extrabold text-text-primary">
                Ekspor Laporan &amp; Backup Google Drive
              </p>
              <p className="text-[11.5px] text-text-secondary">
                Pilih format laporan lalu unduh Excel/PDF atau bagikan backup ke Google Drive.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'daily_summary', label: 'Rekap Harian' },
                  { id: 'monthly_summary', label: 'Rekap Bulanan' },
                  { id: 'item_details', label: 'Rincian Item' },
                ] as const
              ).map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setReportType(rt.id)}
                  className={cn(
                    'min-h-[36px] px-2 rounded-lg text-[11px] font-bold border cursor-pointer',
                    reportType === rt.id
                      ? 'bg-bfc-navy text-white border-bfc-navy'
                      : 'bg-bg-canvas text-text-secondary border-border-base'
                  )}
                >
                  {rt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={exporting !== null}
                onClick={() => void handleExportExcel()}
              >
                <FileSpreadsheet className="w-4 h-4 text-success-fg" />
                <span>
                  {exporting === 'xlsx' ? 'Membuat...' : 'Unduh Excel (.xlsx)'}
                </span>
              </Button>
              <Button
                variant="outline"
                disabled={exporting !== null}
                onClick={() => void handleExportPdf()}
              >
                <FileText className="w-4 h-4 text-bfc-red" />
                <span>
                  {exporting === 'pdf' ? 'Membuat...' : 'Unduh PDF (.pdf)'}
                </span>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border-base">
              <Button
                variant="navy"
                disabled={exporting !== null}
                onClick={() => void handleBackupDrive('json')}
              >
                <CloudUpload className="w-4 h-4" />
                <span>Backup Drive (.json)</span>
              </Button>
              <Button
                variant="soft"
                disabled={exporting !== null}
                onClick={() => void handleBackupDrive('xlsx')}
              >
                <CloudUpload className="w-4 h-4" />
                <span>Backup Drive (.xlsx)</span>
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
