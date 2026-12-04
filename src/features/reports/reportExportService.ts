/**
 * Layanan Ekspor Laporan Excel (.xlsx), PDF (.pdf), & Backup Google Drive (`src/features/reports/reportExportService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-08, Bab 3.8, & Bab 9 (Phase 9).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Dynamic `import()` (*Lazy Loading*):
 *    Pustaka `xlsx` (~400 KB) dan `jspdf` + `jspdf-autotable` (~350 KB) tidak dimuat saat
 *    kasir membuka halaman POS. Keduanya hanya diunduh/dijalankan di memori ketika Owner
 *    menekan tombol Unduh Excel, PDF, atau Backup, sehingga layar POS tetap ringan & < 100 ms.
 * 2. Fungsi Pembangun Buffer Murni (`buildSalesExcelBuffer`, `buildSalesPdfBuffer`):
 *    Memisahkan pembuatan byte file dari pemanggilan DOM (`<a>.click()` / `navigator.share`),
 *    sehingga keakuratan isi sheet Excel, tabel PDF, & JSON backup bisa diuji otomatis di Vitest.
 * 3. Backup Google Drive Tanpa OAuth Rumit:
 *    Menggunakan Web Share API (`navigator.share({ files })`) agar di HP Android pengguna
 *    dapat langsung memilih "Simpan ke Google Drive", dengan fallback otomatis ke *Direct Download*.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import type { StoreSettingsRecord } from '@/db/types';
import type { OwnerDashboardMetrics } from '@/features/dashboard/dashboardService';
import { formatIDR } from '@/lib/currency';
import { getWibBusinessDate } from '@/lib/date';

export type ReportType = 'daily_summary' | 'monthly_summary' | 'item_details';

export interface FullBackupSnapshot {
  exported_at: string;
  app: string;
  version: number;
  store_settings: Array<Omit<StoreSettingsRecord, 'logo_blob' | 'qris_image_blob'>>;
  categories: unknown[];
  products: unknown[];
  product_bundle_items: unknown[];
  cash_sessions: unknown[];
  cash_expenses: unknown[];
  transactions: unknown[];
  transaction_items: unknown[];
  stock_movements: unknown[];
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  }, 1000);
}

/**
 * Membangun file Excel (`.xlsx`) multi-sheet berisi Rekap Harian, Rekap Bulanan,
 * dan Rincian Penjualan per Item dalam bentuk `Uint8Array`.
 */
export async function buildSalesExcelBuffer(
  metrics: OwnerDashboardMetrics
): Promise<Uint8Array> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan KPI & Rekap Harian
  const summaryRows = [
    ['Laporan Penjualan POS Ayam Goreng BFC'],
    ['Periode', `${metrics.startDate} s/d ${metrics.endDate}`],
    ['Omzet Kotor (Non-Void)', metrics.grossRevenue],
    ['Total Pengeluaran Harian', metrics.totalExpenses],
    ['Kas Bersih', metrics.netCash],
    ['Total Transaksi Sukses', metrics.completedCount],
    ['Total Transaksi Void', metrics.voidedCount],
    ['Cash', metrics.paymentBreakdown.cash.amount],
    ['QRIS', metrics.paymentBreakdown.qris.amount],
    ['Transfer', metrics.paymentBreakdown.transfer.amount],
    [],
    ['Tanggal', 'Omzet Harian (Rp)', 'Pengeluaran (Rp)', 'Kas Bersih (Rp)', 'Jumlah Transaksi'],
    ...metrics.dailyTrend.map((d) => [
      d.date,
      d.revenue,
      d.expenses,
      d.revenue - d.expenses,
      d.transactions,
    ]),
  ];
  const dailySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, dailySheet, 'Rekap Harian');

  // Sheet 2: Rekap Bulanan (agregasi YYYY-MM)
  const monthlyMap = new Map<
    string,
    { revenue: number; expenses: number; transactions: number }
  >();
  for (const d of metrics.dailyTrend) {
    const monthKey = d.date.slice(0, 7);
    const cur = monthlyMap.get(monthKey) ?? {
      revenue: 0,
      expenses: 0,
      transactions: 0,
    };
    cur.revenue += d.revenue;
    cur.expenses += d.expenses;
    cur.transactions += d.transactions;
    monthlyMap.set(monthKey, cur);
  }
  const monthlyRows = [
    ['Bulan (YYYY-MM)', 'Omzet Kotor (Rp)', 'Pengeluaran (Rp)', 'Kas Bersih (Rp)', 'Transaksi'],
    ...Array.from(monthlyMap.entries()).map(([month, val]) => [
      month,
      val.revenue,
      val.expenses,
      val.revenue - val.expenses,
      val.transactions,
    ]),
  ];
  const monthlySheet = XLSX.utils.aoa_to_sheet(monthlyRows);
  XLSX.utils.book_append_sheet(wb, monthlySheet, 'Rekap Bulanan');

  // Sheet 3: Rincian Penjualan per Item (Menu Terlaris)
  const itemRows = [
    ['Peringkat', 'Nama Menu', 'Qty Terjual', 'Kontribusi Omzet (Rp)'],
    ...metrics.topProducts.map((p, idx) => [
      idx + 1,
      p.name,
      p.qtySold,
      p.revenue,
    ]),
  ];
  const itemsSheet = XLSX.utils.aoa_to_sheet(itemRows);
  XLSX.utils.book_append_sheet(wb, itemsSheet, 'Rincian Item');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

/** Mengunduh laporan Excel (.xlsx) ke perangkat Owner. */
export async function exportSalesExcel(
  reportType: ReportType,
  metrics: OwnerDashboardMetrics
): Promise<string> {
  const bytes = await buildSalesExcelBuffer(metrics);
  const blob = new Blob([bytes.slice().buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `BFC-${reportType}-${metrics.startDate}_${metrics.endDate}.xlsx`;
  triggerBrowserDownload(blob, filename);
  return filename;
}

/**
 * Membangun file laporan PDF (`.pdf`) menggunakan `jspdf` & `jspdf-autotable`.
 */
export async function buildSalesPdfBuffer(
  reportType: ReportType,
  metrics: OwnerDashboardMetrics,
  storeName = 'BFC - Bosse Fried Chicken'
): Promise<Uint8Array> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const titleMap: Record<ReportType, string> = {
    daily_summary: 'Laporan Rekap Harian',
    monthly_summary: 'Laporan Rekap Bulanan',
    item_details: 'Laporan Rincian Penjualan per Item',
  };

  doc.setFontSize(15);
  doc.text(storeName, 14, 16);
  doc.setFontSize(11);
  doc.text(`${titleMap[reportType]} (${metrics.startDate} s/d ${metrics.endDate})`, 14, 23);

  doc.setFontSize(9.5);
  doc.text(
    `Omzet Kotor: ${formatIDR(metrics.grossRevenue)}  |  Pengeluaran: ${formatIDR(metrics.totalExpenses)}  |  Kas Bersih: ${formatIDR(metrics.netCash)}`,
    14,
    30
  );
  doc.text(
    `Cash: ${formatIDR(metrics.paymentBreakdown.cash.amount)}  |  QRIS: ${formatIDR(metrics.paymentBreakdown.qris.amount)}  |  Transfer: ${formatIDR(metrics.paymentBreakdown.transfer.amount)}  |  Sukses: ${metrics.completedCount} (Void: ${metrics.voidedCount})`,
    14,
    36
  );

  if (reportType === 'item_details') {
    autoTable(doc, {
      startY: 42,
      head: [['No', 'Nama Menu', 'Qty Terjual', 'Total Omzet']],
      body: metrics.topProducts.map((p, idx) => [
        String(idx + 1),
        p.name,
        String(p.qtySold),
        formatIDR(p.revenue),
      ]),
    });
  } else if (reportType === 'monthly_summary') {
    const monthly = new Map<string, { rev: number; exp: number; tx: number }>();
    for (const d of metrics.dailyTrend) {
      const m = d.date.slice(0, 7);
      const cur = monthly.get(m) ?? { rev: 0, exp: 0, tx: 0 };
      cur.rev += d.revenue;
      cur.exp += d.expenses;
      cur.tx += d.transactions;
      monthly.set(m, cur);
    }
    autoTable(doc, {
      startY: 42,
      head: [['Bulan', 'Omzet Kotor', 'Pengeluaran', 'Kas Bersih', 'Transaksi']],
      body: Array.from(monthly.entries()).map(([m, v]) => [
        m,
        formatIDR(v.rev),
        formatIDR(v.exp),
        formatIDR(v.rev - v.exp),
        String(v.tx),
      ]),
    });
  } else {
    autoTable(doc, {
      startY: 42,
      head: [['Tanggal', 'Omzet Kotor', 'Pengeluaran', 'Kas Bersih', 'Transaksi']],
      body: metrics.dailyTrend.map((d) => [
        d.date,
        formatIDR(d.revenue),
        formatIDR(d.expenses),
        formatIDR(d.revenue - d.expenses),
        String(d.transactions),
      ]),
    });
  }

  const arrBuf = doc.output('arraybuffer');
  return new Uint8Array(arrBuf);
}

/** Mengunduh laporan PDF (.pdf) ke perangkat Owner. */
export async function exportSalesPdf(
  reportType: ReportType,
  metrics: OwnerDashboardMetrics,
  storeName?: string
): Promise<string> {
  const bytes = await buildSalesPdfBuffer(reportType, metrics, storeName);
  const blob = new Blob([bytes.slice().buffer], { type: 'application/pdf' });
  const filename = `BFC-${reportType}-${metrics.startDate}_${metrics.endDate}.pdf`;
  triggerBrowserDownload(blob, filename);
  return filename;
}

/**
 * Mengambil seluruh snapshot data IndexedDB untuk Backup JSON/Excel (tanpa Blob biner foto).
 */
export async function buildFullBackupPayload(
  database: BfcLocalDatabase = db
): Promise<FullBackupSnapshot> {
  const [
    settings,
    categories,
    products,
    bundleItems,
    cashSessions,
    cashExpenses,
    transactions,
    transactionItems,
    stockMovements,
  ] = await Promise.all([
    database.store_settings.toArray(),
    database.categories.toArray(),
    database.products.toArray(),
    database.product_bundle_items.toArray(),
    database.cash_sessions.toArray(),
    database.cash_expenses.toArray(),
    database.transactions.toArray(),
    database.transaction_items.toArray(),
    database.stock_movements.toArray(),
  ]);

  return {
    exported_at: new Date().toISOString(),
    app: 'POS Ayam Goreng BFC',
    version: 1,
    store_settings: settings.map(
      ({ logo_blob: _l, qris_image_blob: _q, ...rest }) => rest
    ),
    categories,
    products: products.map(({ image_blob: _img, ...rest }) => rest),
    product_bundle_items: bundleItems,
    cash_sessions: cashSessions,
    cash_expenses: cashExpenses,
    transactions,
    transaction_items: transactionItems,
    stock_movements: stockMovements,
  };
}

/**
 * Membagikan file backup (`.json` atau `.xlsx`) langsung ke aplikasi Google Drive di HP
 * via Web Share API, atau fallback otomatis ke Direct Download di browser desktop.
 */
export async function shareOrDownloadBackup(
  format: 'json' | 'xlsx' = 'json',
  database: BfcLocalDatabase = db
): Promise<{ filename: string; method: 'web_share' | 'download' }> {
  const today = getWibBusinessDate(new Date());
  const snapshot = await buildFullBackupPayload(database);

  let blob: Blob;
  let filename: string;

  if (format === 'xlsx') {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.transactions),
      'Transactions'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.transaction_items),
      'TransactionItems'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.cash_sessions),
      'CashSessions'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.cash_expenses),
      'CashExpenses'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.stock_movements),
      'StockMovements'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(snapshot.products),
      'Products'
    );
    const arr = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    filename = `backup-pos-bfc-${today}.xlsx`;
    blob = new Blob([arr], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  } else {
    filename = `backup-pos-bfc-${today}.json`;
    blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
  }

  // Coba Web Share API (mendukung kirim langsung ke aplikasi Google Drive Android)
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File === 'function'
  ) {
    const file = new File([blob], filename, { type: blob.type });
    const canShareFiles =
      typeof navigator.canShare !== 'function' ||
      navigator.canShare({ files: [file] });

    if (canShareFiles) {
      try {
        await navigator.share({
          title: `Backup Data POS BFC (${today})`,
          text: 'Simpan file backup database POS Ayam Goreng BFC ke Google Drive.',
          files: [file],
        });
        return { filename, method: 'web_share' };
      } catch (err) {
        // Jika pengguna membatalkan share sheet secara sadar, lempar pesan ramah atau fallback
        if (err instanceof Error && err.name === 'AbortError') {
          triggerBrowserDownload(blob, filename);
          return { filename, method: 'download' };
        }
      }
    }
  }

  triggerBrowserDownload(blob, filename);
  return { filename, method: 'download' };
}
