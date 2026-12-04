/**
 * Layanan Analitik Dashboard Penjualan Owner (`src/features/dashboard/dashboardService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-08, Bab 3.8, & Bab 6.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Rumus resmi PRD wajib dijaga konsisten:
 *   1. **Omzet Kotor** = Total `transactions.total_amount` dengan `status === 'completed'`
 *      (transaksi `voided` WAJIB dikecualikan agar omzet tidak menggelembung palsu).
 *   2. **Kas Bersih** = `Omzet Kotor (Semua Metode Non-Void) - Total Pengeluaran Harian`.
 *   3. **Menu Terlaris** = Agregasi item dari transaksi `completed` (diurutkan kuantitas terjual
 *      tertinggi lalu kontribusi omzet terbesar).
 * - Karena `queryTransactions()` mendukung penarikan hibrida (`<= 14 hari` lokal + `> 14 hari`
 *   Supabase), Dashboard Owner tetap akurat baik untuk pantauan hari ini maupun bulanan.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import type {
  CashExpenseRecord,
  PaymentMethod,
  TransactionItemRecord,
  TransactionRecord,
} from '@/db/types';
import {
  queryTransactions,
  type HistoryDataSource,
} from '@/features/transactions/transactionService';
import { getWibBusinessDate } from '@/lib/date';
import { getSupabaseClient } from '@/services/supabase/client';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'this_month'
  | 'custom';

export interface PaymentBreakdownEntry {
  method: PaymentMethod;
  label: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface TopProductMetric {
  productId: string;
  name: string;
  qtySold: number;
  revenue: number;
}

export interface DailyTrendPoint {
  date: string;
  revenue: number;
  expenses: number;
  transactions: number;
}

export interface OwnerDashboardMetrics {
  startDate: string;
  endDate: string;
  source: HistoryDataSource;
  grossRevenue: number;
  totalExpenses: number;
  netCash: number;
  completedCount: number;
  voidedCount: number;
  totalItemsSold: number;
  currentRemainingStock: number;
  paymentBreakdown: Record<PaymentMethod, PaymentBreakdownEntry>;
  topProducts: TopProductMetric[];
  dailyTrend: DailyTrendPoint[];
  transactions: TransactionRecord[];
  completedItems: TransactionItemRecord[];
  expenses: CashExpenseRecord[];
}

function shiftWibDate(baseDateStr: string, deltaDays: number): string {
  const date = new Date(`${baseDateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

/** Menghasilkan rentang tanggal WIB `YYYY-MM-DD` dari preset cepat Dashboard Owner. */
export function resolveDashboardDatePreset(
  preset: Exclude<DateRangePreset, 'custom'>,
  now: Date = new Date()
): { startDate: string; endDate: string } {
  const today = getWibBusinessDate(now);
  if (preset === 'today') {
    return { startDate: today, endDate: today };
  }
  if (preset === 'yesterday') {
    const yesterday = shiftWibDate(today, -1);
    return { startDate: yesterday, endDate: yesterday };
  }
  if (preset === 'last_7_days') {
    return { startDate: shiftWibDate(today, -6), endDate: today };
  }
  // 'this_month'
  return { startDate: `${today.slice(0, 8)}01`, endDate: today };
}

/**
 * Menghitung seluruh metrik KPI, pemisahan metode bayar, tren harian, dan
 * ranking Menu Terlaris untuk rentang tanggal `[startDate, endDate]` WIB.
 */
export async function getOwnerDashboardMetrics(
  input: {
    startDate: string;
    endDate: string;
    now?: Date;
  },
  database: BfcLocalDatabase = db
): Promise<OwnerDashboardMetrics> {
  const { transactions, source } = await queryTransactions(
    {
      startDate: input.startDate,
      endDate: input.endDate,
      paymentMethod: 'all',
      status: 'all',
      now: input.now,
    },
    database
  );

  const completedTx = transactions.filter((tx) => tx.status === 'completed');
  const voidedTx = transactions.filter((tx) => tx.status === 'voided');

  const completedTxIds = completedTx.map((tx) => tx.id);

  // Ambil item transaksi lokal & fallback Supabase jika transaksi arsip (>14 hari) tidak ada di lokal
  const localItems =
    completedTxIds.length > 0
      ? await database.transaction_items
          .where('transaction_id')
          .anyOf(completedTxIds)
          .toArray()
      : [];

  const itemMap = new Map<string, TransactionItemRecord>(
    localItems.map((it) => [it.id, it])
  );
  const coveredTxIds = new Set(localItems.map((it) => it.transaction_id));
  const missingCloudTxIds = completedTxIds.filter((id) => !coveredTxIds.has(id));

  const client = getSupabaseClient();
  const isOnline =
    typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (missingCloudTxIds.length > 0 && client && isOnline) {
    try {
      const { data } = await client
        .from('transaction_items')
        .select('*')
        .in('transaction_id', missingCloudTxIds.slice(0, 200));
      if (Array.isArray(data)) {
        for (const row of data as TransactionItemRecord[]) {
          itemMap.set(row.id, row);
        }
      }
    } catch {
      // Tetap lanjut dengan data yang tersedia
    }
  }

  const completedItems = Array.from(itemMap.values());

  // Ambil pengeluaran harian dalam rentang tanggal
  const localExpenses = await database.cash_expenses.toArray();
  const expenseMap = new Map<string, CashExpenseRecord>();
  for (const exp of localExpenses) {
    const expDate = getWibBusinessDate(exp.created_at);
    if (expDate >= input.startDate && expDate <= input.endDate) {
      expenseMap.set(exp.id, exp);
    }
  }

  if (source === 'hybrid' && client && isOnline) {
    try {
      const { data } = await client
        .from('cash_expenses')
        .select('*')
        .gte('created_at', `${input.startDate}T00:00:00+07:00`)
        .lte('created_at', `${input.endDate}T23:59:59+07:00`);
      if (Array.isArray(data)) {
        for (const row of data) {
          const id = String(row.id);
          if (!expenseMap.has(id)) {
            expenseMap.set(id, {
              ...(row as Omit<CashExpenseRecord, 'sync_status'>),
              sync_status: 'synced',
            });
          }
        }
      }
    } catch {
      // Tetap pakai pengeluaran lokal
    }
  }

  const expenses = Array.from(expenseMap.values()).sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );

  const grossRevenue = completedTx.reduce((sum, tx) => sum + tx.total_amount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netCash = grossRevenue - totalExpenses;

  // Rincian Cash vs QRIS vs Transfer (hanya Non-Void)
  const methodTotals: Record<PaymentMethod, { amount: number; count: number }> = {
    cash: { amount: 0, count: 0 },
    qris: { amount: 0, count: 0 },
    transfer: { amount: 0, count: 0 },
  };
  for (const tx of completedTx) {
    methodTotals[tx.payment_method].amount += tx.total_amount;
    methodTotals[tx.payment_method].count += 1;
  }

  const makeBreakdown = (
    method: PaymentMethod,
    label: string
  ): PaymentBreakdownEntry => ({
    method,
    label,
    amount: methodTotals[method].amount,
    count: methodTotals[method].count,
    percentage:
      grossRevenue > 0
        ? Math.round((methodTotals[method].amount / grossRevenue) * 100)
        : 0,
  });

  // Ranking Menu Terlaris + Total Stok Terjual
  const productAgg = new Map<string, TopProductMetric>();
  let totalItemsSold = 0;
  for (const item of completedItems) {
    totalItemsSold += item.quantity;
    const prev = productAgg.get(item.product_id);
    if (prev) {
      prev.qtySold += item.quantity;
      prev.revenue += item.subtotal;
    } else {
      productAgg.set(item.product_id, {
        productId: item.product_id,
        name: item.product_name_snapshot,
        qtySold: item.quantity,
        revenue: item.subtotal,
      });
    }
  }

  const topProducts = Array.from(productAgg.values()).sort((a, b) => {
    if (b.qtySold !== a.qtySold) return b.qtySold - a.qtySold;
    return b.revenue - a.revenue;
  });

  // Sisa Stok Etalase Saat Ini (hanya produk satuan yang dilacak stoknya)
  const allProducts = await database.products.toArray();
  const currentRemainingStock = allProducts
    .filter((p) => p.is_active && p.product_type === 'single' && p.is_track_stock)
    .reduce((sum, p) => sum + Math.max(0, p.current_stock), 0);

  // Tren Harian untuk grafik batang ringan
  const trendMap = new Map<string, DailyTrendPoint>();
  for (const tx of completedTx) {
    const d = getWibBusinessDate(tx.created_at);
    const point = trendMap.get(d) ?? {
      date: d,
      revenue: 0,
      expenses: 0,
      transactions: 0,
    };
    point.revenue += tx.total_amount;
    point.transactions += 1;
    trendMap.set(d, point);
  }
  for (const exp of expenses) {
    const d = getWibBusinessDate(exp.created_at);
    const point = trendMap.get(d) ?? {
      date: d,
      revenue: 0,
      expenses: 0,
      transactions: 0,
    };
    point.expenses += exp.amount;
    trendMap.set(d, point);
  }

  const dailyTrend = Array.from(trendMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    startDate: input.startDate,
    endDate: input.endDate,
    source,
    grossRevenue,
    totalExpenses,
    netCash,
    completedCount: completedTx.length,
    voidedCount: voidedTx.length,
    totalItemsSold,
    currentRemainingStock,
    paymentBreakdown: {
      cash: makeBreakdown('cash', 'Cash'),
      qris: makeBreakdown('qris', 'QRIS'),
      transfer: makeBreakdown('transfer', 'Transfer'),
    },
    topProducts,
    dailyTrend,
    transactions,
    completedItems,
    expenses,
  };
}
