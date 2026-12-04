/**
 * Unit Test: Generator Laporan Excel (.xlsx), PDF (.pdf), & Backup Google Drive (`src/features/reports/__tests__/reportExportService.test.ts`).
 *
 * Memverifikasi:
 * 1. `buildSalesExcelBuffer` menghasilkan file `.xlsx` valid yang bisa dibaca kembali dengan 3 sheet.
 * 2. `buildSalesPdfBuffer` menghasilkan header binary PDF valid (`%PDF-`).
 * 3. `shareOrDownloadBackup` memanggil `navigator.share({ files })` saat didukung (Google Drive)
 *    dan fallback rapi ke download saat `navigator.share` tidak tersedia.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { BfcLocalDatabase } from '@/db/database';
import { seedLocalDatabaseIfEmpty } from '@/db/seed';
import type { OwnerDashboardMetrics } from '@/features/dashboard/dashboardService';
import {
  buildFullBackupPayload,
  buildSalesExcelBuffer,
  buildSalesPdfBuffer,
  shareOrDownloadBackup,
} from '@/features/reports/reportExportService';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_reports_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  vi.restoreAllMocks();
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

const SAMPLE_METRICS: OwnerDashboardMetrics = {
  startDate: '2026-12-05',
  endDate: '2026-12-05',
  source: 'local',
  grossRevenue: 150000,
  totalExpenses: 22000,
  netCash: 128000,
  completedCount: 5,
  voidedCount: 1,
  totalItemsSold: 9,
  currentRemainingStock: 24,
  paymentBreakdown: {
    cash: { method: 'cash', label: 'Cash', amount: 100000, count: 3, percentage: 67 },
    qris: { method: 'qris', label: 'QRIS', amount: 35000, count: 1, percentage: 23 },
    transfer: {
      method: 'transfer',
      label: 'Transfer',
      amount: 15000,
      count: 1,
      percentage: 10,
    },
  },
  topProducts: [
    {
      productId: 'p-1',
      name: 'Dada Geprek + Nasi',
      qtySold: 5,
      revenue: 90000,
    },
  ],
  dailyTrend: [
    {
      date: '2026-12-05',
      revenue: 150000,
      expenses: 22000,
      transactions: 5,
    },
  ],
  transactions: [],
  completedItems: [],
  expenses: [],
};

describe('Report Export & Backup Google Drive Service (Phase 9)', () => {
  it('membangun workbook Excel (.xlsx) dengan 3 sheet dan PDF (%PDF-) yang valid', async () => {
    const excelBytes = await buildSalesExcelBuffer(SAMPLE_METRICS);
    expect(excelBytes.length).toBeGreaterThan(100);

    const parsedWb = XLSX.read(excelBytes, { type: 'array' });
    expect(parsedWb.SheetNames).toEqual([
      'Rekap Harian',
      'Rekap Bulanan',
      'Rincian Item',
    ]);

    const pdfBytes = await buildSalesPdfBuffer(
      'daily_summary',
      SAMPLE_METRICS,
      'BFC - Bosse Fried Chicken'
    );
    const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(pdfHeader).toBe('%PDF-');
  });

  it('membuat snapshot backup lengkap dan mendukung Web Share API (Google Drive) maupun fallback download', async () => {
    const testDb = createTestDb('backup');
    await seedLocalDatabaseIfEmpty(testDb);

    const snapshot = await buildFullBackupPayload(testDb);
    expect(snapshot.app).toBe('POS Ayam Goreng BFC');
    expect((snapshot.products as unknown[]).length).toBe(27);
    expect((snapshot.categories as unknown[]).length).toBe(4);

    // 1. Uji Web Share API (Google Drive Android)
    const shareMock = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: shareMock,
    });
    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: () => true,
    });

    const shareRes = await shareOrDownloadBackup('json', testDb);
    expect(shareRes.method).toBe('web_share');
    expect(shareRes.filename).toMatch(/^backup-pos-bfc-.*\.json$/);
    expect(shareMock).toHaveBeenCalledTimes(1);

    // 2. Uji Fallback Download saat Web Share API tidak tersedia
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: undefined,
    });
    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-backup');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const dlRes = await shareOrDownloadBackup('xlsx', testDb);
    expect(dlRes.method).toBe('download');
    expect(dlRes.filename).toMatch(/^backup-pos-bfc-.*\.xlsx$/);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);

    URL.createObjectURL = origCreateUrl;
    URL.revokeObjectURL = origRevokeUrl;
  });
});
