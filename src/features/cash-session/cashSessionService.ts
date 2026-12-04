/**
 * Layanan Siklus Sesi Kas & Rekonsiliasi Tutup Hari (`src/features/cash-session/cashSessionService.ts`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-04, Bab 3.4, Bab 4.1, & Bab 6.2.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Tanggal bisnis dikunci ke zona WIB (`getWibBusinessDate()`) bukan tanggal UTC,
 *    karena jam operasional warung BFC adalah 06.00 - 21.00 WIB. Jika memakai UTC,
 *    pukul 06.30 WIB masih terbaca pukul 23.30 UTC hari kemarin.
 * 2. Mutasi Tutup Hari (`close_reset`) mencatat delta negatif terpisah per status fisik
 *    (`sisa_matang`, `dibawa_pulang`, `dibuang`, `rusak`, dan `selisih` otomatis) yang
 *    jumlah totalnya tepat `-current_stock`. Mengapa? Karena di Phase 2 & Phase 8 kita
 *    memakai buku besar delta idempoten (`apply_stock_movement_batch`), bukan menimpa angka
 *    `SET stock = 0`, sehingga stok di HP maupun di PostgreSQL Cloud selalu sinkron persis `0`.
 * 3. Produk dengan `reset_stock_on_close = false` (3 saus cup 25ml: Saos Keju, Saos Ricis,
 *    Sambal Matah) TIDAK disentuh saat Buka Kasir maupun Tutup Hari agar saldonya otomatis
 *    berlanjut (*carry-over*) ke hari berikutnya.
 * 4. Rumus laci kas hanya menjumlah transaksi `status === 'completed'` dan
 *    `payment_method === 'cash'`, karena pembayaran QRIS/Transfer masuk ke rekening bank,
 *    bukan ke laci uang tunai kasir.
 */
import { db, type BfcLocalDatabase } from '@/db/database';
import { seedLocalDatabaseIfEmpty } from '@/db/seed';
import type {
  CashExpenseRecord,
  CashSessionRecord,
  CloseStockStatus,
  StockMovementRecord,
} from '@/db/types';
import { getWibBusinessDate } from '@/lib/date';
import { generateUUID } from '@/lib/uuid';
import { getSupabaseClient } from '@/services/supabase/client';
import { rpcApplyStockMovementBatch } from '@/services/supabase/rpc';
import { useNetworkStore } from '@/stores/useNetworkStore';

export const EXPENSE_QUICK_CHIPS = [
  'Gas LPG 3kg',
  'Es Batu Kristal',
  'Minyak Goreng 2L',
  'Plastik & Kertas Nasi',
  'Teh & Gula Pasir',
] as const;

export type CashSessionPhase =
  | 'needs_close_previous'
  | 'needs_open_today'
  | 'open_today';

export interface CashSessionEvaluation {
  phase: CashSessionPhase;
  businessDateToday: string;
  activeSession: CashSessionRecord | null;
  staleSession: CashSessionRecord | null;
}

export interface SessionCashSummary {
  openingCash: number;
  cashSalesTotal: number;
  totalExpenses: number;
  expectedDrawerCash: number;
  expenses: CashExpenseRecord[];
}

export interface CloseStockItemInput {
  productId: string;
  sisa_matang: number;
  dibawa_pulang: number;
  dibuang: number;
  rusak: number;
}

async function syncPendingBadgeIfProd(database: BfcLocalDatabase) {
  if (database !== db) return;
  const count = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .count();
  useNetworkStore.getState().setPendingSyncCount(count);
}

/**
 * Mengevaluasi status sesi kas lokal berdasarkan tanggal bisnis WIB hari ini.
 * Jika ditemukan sesi `'open'` dari tanggal sebelum hari ini, kasir WAJIB
 * menyelesaikannya terlebih dahulu sebelum bisa membuka kasir hari ini.
 */
export async function evaluateCashSessionState(
  database: BfcLocalDatabase = db,
  now: Date = new Date()
): Promise<CashSessionEvaluation> {
  await seedLocalDatabaseIfEmpty(database);
  const businessDateToday = getWibBusinessDate(now);

  const openSessions = await database.cash_sessions
    .where('status')
    .equals('open')
    .toArray();

  openSessions.sort((a, b) => a.business_date.localeCompare(b.business_date));

  const staleSession =
    openSessions.find((s) => s.business_date < businessDateToday) ?? null;
  if (staleSession) {
    return {
      phase: 'needs_close_previous',
      businessDateToday,
      activeSession: null,
      staleSession,
    };
  }

  const todaySession =
    openSessions.find((s) => s.business_date >= businessDateToday) ?? null;
  if (todaySession) {
    return {
      phase: 'open_today',
      businessDateToday,
      activeSession: todaySession,
      staleSession: null,
    };
  }

  return {
    phase: 'needs_open_today',
    businessDateToday,
    activeSession: null,
    staleSession: null,
  };
}

/** Mengirim 1 baris `cash_sessions` ke Supabase Cloud. */
export async function pushCashSessionToCloud(
  session: CashSessionRecord
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await client.from('cash_sessions').upsert(
    {
      id: session.id,
      business_date: session.business_date,
      opened_by: session.opened_by,
      opened_at: session.opened_at,
      opening_cash: session.opening_cash,
      closed_by: session.closed_by,
      closed_at: session.closed_at,
      expected_closing_cash: session.expected_closing_cash,
      actual_closing_cash: session.actual_closing_cash,
      cash_difference: session.cash_difference,
      status: session.status,
      notes: session.notes,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Gagal sinkron sesi kas ke Supabase: ${error.message}`);
  }
}

/** Mengirim 1 baris `cash_expenses` ke Supabase Cloud. */
export async function pushCashExpenseToCloud(
  expense: CashExpenseRecord
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await client.from('cash_expenses').upsert(
    {
      id: expense.id,
      session_id: expense.session_id,
      item_name: expense.item_name,
      amount: expense.amount,
      notes: expense.notes,
      created_by: expense.created_by,
      created_at: expense.created_at,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Gagal sinkron pengeluaran kas: ${error.message}`);
  }
}

/**
 * Membuka sesi kasir pagi (06.00 WIB): simpan modal awal + stok awal 9 item matang.
 */
export async function openCashSessionOfflineFirst(
  input: {
    openingCash: number;
    initialStocks: Record<string, number>;
    openedBy: string;
    now?: Date;
  },
  database: BfcLocalDatabase = db
): Promise<{
  session: CashSessionRecord;
  movements: StockMovementRecord[];
  syncedToCloud: boolean;
}> {
  const nowDate = input.now ?? new Date();
  const evalResult = await evaluateCashSessionState(database, nowDate);

  if (evalResult.phase === 'needs_close_previous' && evalResult.staleSession) {
    throw new Error(
      `Sesi hari kemarin (${evalResult.staleSession.business_date}) belum ditutup. Selesaikan Tutup Hari kemarin terlebih dahulu.`
    );
  }
  if (evalResult.phase === 'open_today') {
    throw new Error('Kasir hari ini sudah dibuka.');
  }

  const openingCash = Math.round(Number(input.openingCash));
  if (!Number.isFinite(openingCash) || openingCash < 0) {
    throw new Error('Modal kembalian pagi tidak boleh negatif.');
  }

  const nowIso = nowDate.toISOString();
  const session: CashSessionRecord = {
    id: generateUUID(),
    business_date: evalResult.businessDateToday,
    opened_by: input.openedBy,
    opened_at: nowIso,
    opening_cash: openingCash,
    closed_by: null,
    closed_at: null,
    expected_closing_cash: null,
    actual_closing_cash: null,
    cash_difference: null,
    status: 'open',
    notes: null,
    sync_status: 'pending',
  };

  let createdMovements: StockMovementRecord[] = [];
  let sessionQueueSeq: number | undefined;
  let movQueueSeq: number | undefined;

  await database.transaction(
    'rw',
    [
      database.cash_sessions,
      database.products,
      database.stock_movements,
      database.sync_queue,
    ],
    async () => {
      await database.cash_sessions.put(session);

      // Ambil hanya produk harian matang (`reset_stock_on_close = true`)
      // Saus cup 25ml (`reset_stock_on_close = false`) sengaja tidak diubah agar carry-over utuh
      const allProducts = await database.products.toArray();
      const dailyTracked = allProducts.filter(
        (p) =>
          p.product_type === 'single' &&
          p.is_track_stock &&
          p.reset_stock_on_close &&
          p.is_active
      );

      const movements: StockMovementRecord[] = [];
      for (const prod of dailyTracked) {
        const qty = Math.max(0, Math.round(Number(input.initialStocks[prod.id] ?? 0)));
        if (qty <= 0) continue;

        await database.products.update(prod.id, {
          current_stock: prod.current_stock + qty,
          updated_at: nowIso,
        });

        movements.push({
          id: generateUUID(),
          product_id: prod.id,
          session_id: session.id,
          movement_type: 'open_initial',
          close_status: null,
          qty_delta: qty,
          reference_id: session.id,
          notes: 'Stok awal buka kasir pagi',
          created_by: input.openedBy,
          created_at: nowIso,
          sync_status: 'pending',
        });
      }

      if (movements.length > 0) {
        await database.stock_movements.bulkPut(movements);
      }
      createdMovements = movements;

      sessionQueueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'cash_session',
        entity_id: session.id,
        operation: 'upsert',
        payload: { sessionId: session.id },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (movements.length > 0) {
        movQueueSeq = await database.sync_queue.add({
          id: generateUUID(),
          entity_type: 'stock_movement_batch',
          entity_id: movements[0].id,
          operation: 'apply_stock_movement_batch',
          payload: {
            movements: movements.map(({ sync_status: _s, ...rest }) => rest),
          },
          sync_status: 'pending',
          retry_count: 0,
          last_error: null,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
    }
  );

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false) {
    try {
      await pushCashSessionToCloud(session);
      await database.cash_sessions.update(session.id, { sync_status: 'synced' });
      session.sync_status = 'synced';
      if (sessionQueueSeq !== undefined) {
        await database.sync_queue.update(sessionQueueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }

      if (createdMovements.length > 0) {
        await rpcApplyStockMovementBatch(
          createdMovements.map(({ sync_status: _s, ...rest }) => rest)
        );
        await database.stock_movements.bulkUpdate(
          createdMovements.map((m) => ({
            key: m.id,
            changes: { sync_status: 'synced' as const },
          }))
        );
        if (movQueueSeq !== undefined) {
          await database.sync_queue.update(movQueueSeq, {
            sync_status: 'synced',
            updated_at: new Date().toISOString(),
          });
        }
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman berstatus 'pending' di IndexedDB
    }
  }

  await syncPendingBadgeIfProd(database);
  return { session, movements: createdMovements, syncedToCloud };
}

/**
 * Menghitung ringkasan uang tunai laci pada sesi kas aktif atau sesi yang ingin ditutup.
 * Rumus PRD Bab 6.2: `Modal Pagi + Total Penjualan Cash (Non-Void) - Total Pengeluaran Laci`.
 */
export async function getSessionCashSummary(
  sessionId: string,
  database: BfcLocalDatabase = db
): Promise<SessionCashSummary> {
  const session = await database.cash_sessions.get(sessionId);
  if (!session) {
    throw new Error('Sesi kasir tidak ditemukan.');
  }

  const [txList, expenses] = await Promise.all([
    database.transactions.where('session_id').equals(sessionId).toArray(),
    database.cash_expenses.where('session_id').equals(sessionId).toArray(),
  ]);

  const cashSalesTotal = txList
    .filter((tx) => tx.status === 'completed' && tx.payment_method === 'cash')
    .reduce((sum, tx) => sum + tx.total_amount, 0);

  const sortedExpenses = [...expenses].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  const totalExpenses = sortedExpenses.reduce((sum, e) => sum + e.amount, 0);

  return {
    openingCash: session.opening_cash,
    cashSalesTotal,
    totalExpenses,
    expectedDrawerCash: session.opening_cash + cashSalesTotal - totalExpenses,
    expenses: sortedExpenses,
  };
}

/**
 * Mencatat pengeluaran tunai harian dari laci kasir secara Offline-First.
 */
export async function addCashExpenseOfflineFirst(
  input: {
    sessionId: string;
    itemName: string;
    amount: number;
    notes?: string;
    createdBy: string;
  },
  database: BfcLocalDatabase = db
): Promise<{ expense: CashExpenseRecord; syncedToCloud: boolean }> {
  const session = await database.cash_sessions.get(input.sessionId);
  if (!session || session.status !== 'open') {
    throw new Error('Sesi kasir tidak aktif. Buka kasir terlebih dahulu.');
  }

  const cleanName = input.itemName.trim();
  const cleanAmount = Math.round(Number(input.amount));

  if (!cleanName) {
    throw new Error('Nama keperluan pengeluaran wajib diisi.');
  }
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error('Nominal pengeluaran harus lebih dari Rp 0.');
  }

  const nowIso = new Date().toISOString();
  const expense: CashExpenseRecord = {
    id: generateUUID(),
    session_id: session.id,
    item_name: cleanName,
    amount: cleanAmount,
    notes: input.notes?.trim() || null,
    created_by: input.createdBy,
    created_at: nowIso,
    sync_status: 'pending',
  };

  let queueSeq: number | undefined;
  await database.transaction(
    'rw',
    [database.cash_expenses, database.sync_queue],
    async () => {
      await database.cash_expenses.put(expense);
      queueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'cash_expense',
        entity_id: expense.id,
        operation: 'upsert',
        payload: { expenseId: expense.id },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  );

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false) {
    try {
      await pushCashExpenseToCloud(expense);
      await database.cash_expenses.update(expense.id, { sync_status: 'synced' });
      expense.sync_status = 'synced';
      if (queueSeq !== undefined) {
        await database.sync_queue.update(queueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman berstatus 'pending'
    }
  }

  await syncPendingBadgeIfProd(database);
  return { expense, syncedToCloud };
}

/**
 * Menutup hari (21.00 WIB) secara Offline-First:
 * 1. Catat mutasi `close_reset` untuk tiap rincian sisa fisik + selisih otomatis.
 * 2. Reset `current_stock = 0` hanya untuk item `reset_stock_on_close = true` (ayam & nasi).
 * 3. Pertahankan utuh stok saus cup 25ml (`reset_stock_on_close = false`).
 * 4. Simpan hasil rekonsiliasi uang tunai laci (`expected`, `actual`, `cash_difference`, `notes`).
 */
export async function closeCashSessionOfflineFirst(
  input: {
    sessionId: string;
    closedBy: string;
    stockCounts: CloseStockItemInput[];
    actualClosingCash: number;
    notes?: string;
    now?: Date;
  },
  database: BfcLocalDatabase = db
): Promise<{
  session: CashSessionRecord;
  movements: StockMovementRecord[];
  syncedToCloud: boolean;
}> {
  const session = await database.cash_sessions.get(input.sessionId);
  if (!session) {
    throw new Error('Sesi kasir tidak ditemukan.');
  }
  if (session.status === 'closed') {
    throw new Error('Sesi kasir ini sudah ditutup.');
  }

  const actualCash = Math.round(Number(input.actualClosingCash));
  if (!Number.isFinite(actualCash) || actualCash < 0) {
    throw new Error('Nominal uang tunai aktual tidak boleh negatif.');
  }

  const summary = await getSessionCashSummary(session.id, database);
  const cashDifference = actualCash - summary.expectedDrawerCash;
  const cleanNotes = input.notes?.trim() ?? '';

  if (cashDifference !== 0 && !cleanNotes) {
    throw new Error(
      'Catatan Tutup Hari wajib diisi karena terdapat selisih kas laci.'
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const countByProductId = new Map(
    input.stockCounts.map((c) => [c.productId, c])
  );

  let closedSession!: CashSessionRecord;
  let closeMovements: StockMovementRecord[] = [];
  let sessionQueueSeq: number | undefined;
  let movQueueSeq: number | undefined;

  await database.transaction(
    'rw',
    [
      database.cash_sessions,
      database.products,
      database.stock_movements,
      database.sync_queue,
    ],
    async () => {
      const allProducts = await database.products.toArray();
      const dailyTracked = allProducts.filter(
        (p) =>
          p.product_type === 'single' &&
          p.is_track_stock &&
          p.reset_stock_on_close
      );

      const movements: StockMovementRecord[] = [];

      for (const prod of dailyTracked) {
        if (prod.current_stock <= 0) {
          continue;
        }

        const counts = countByProductId.get(prod.id) ?? {
          productId: prod.id,
          sisa_matang: 0,
          dibawa_pulang: 0,
          dibuang: 0,
          rusak: 0,
        };

        const breakdown: Array<{ status: CloseStockStatus; qty: number }> = [
          { status: 'sisa_matang', qty: Math.max(0, Math.round(counts.sisa_matang)) },
          { status: 'dibawa_pulang', qty: Math.max(0, Math.round(counts.dibawa_pulang)) },
          { status: 'dibuang', qty: Math.max(0, Math.round(counts.dibuang)) },
          { status: 'rusak', qty: Math.max(0, Math.round(counts.rusak)) },
        ];

        const totalPhysical = breakdown.reduce((s, b) => s + b.qty, 0);
        let remainingToZero = prod.current_stock;

        for (const entry of breakdown) {
          if (entry.qty <= 0 || remainingToZero <= 0) continue;
          const take = Math.min(remainingToZero, entry.qty);
          remainingToZero -= take;

          movements.push({
            id: generateUUID(),
            product_id: prod.id,
            session_id: session.id,
            movement_type: 'close_reset',
            close_status: entry.status,
            qty_delta: -take,
            reference_id: session.id,
            notes:
              totalPhysical > prod.current_stock
                ? `Input fisik (${totalPhysical}) melebihi stok sistem (${prod.current_stock})`
                : `Tutup hari: ${entry.status}`,
            created_by: input.closedBy,
            created_at: nowIso,
            sync_status: 'pending',
          });
        }

        // Jika masih ada sisa sistem yang tidak dilaporkan pada 4 status fisik -> catat sebagai selisih
        if (remainingToZero > 0) {
          movements.push({
            id: generateUUID(),
            product_id: prod.id,
            session_id: session.id,
            movement_type: 'close_reset',
            close_status: 'selisih',
            qty_delta: -remainingToZero,
            reference_id: session.id,
            notes: 'Selisih stok tidak tercatat saat tutup hari',
            created_by: input.closedBy,
            created_at: nowIso,
            sync_status: 'pending',
          });
        }

        // Reset stok item matang harian ke 0 (saus cup tidak tersentuh loop ini)
        await database.products.update(prod.id, {
          current_stock: 0,
          updated_at: nowIso,
        });
      }

      if (movements.length > 0) {
        await database.stock_movements.bulkPut(movements);
      }
      closeMovements = movements;

      closedSession = {
        ...session,
        closed_by: input.closedBy,
        closed_at: nowIso,
        expected_closing_cash: summary.expectedDrawerCash,
        actual_closing_cash: actualCash,
        cash_difference: cashDifference,
        status: 'closed',
        notes: cleanNotes || null,
        sync_status: 'pending',
      };
      await database.cash_sessions.put(closedSession);

      sessionQueueSeq = await database.sync_queue.add({
        id: generateUUID(),
        entity_type: 'cash_session',
        entity_id: closedSession.id,
        operation: 'upsert',
        payload: { sessionId: closedSession.id },
        sync_status: 'pending',
        retry_count: 0,
        last_error: null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (movements.length > 0) {
        movQueueSeq = await database.sync_queue.add({
          id: generateUUID(),
          entity_type: 'stock_movement_batch',
          entity_id: movements[0].id,
          operation: 'apply_stock_movement_batch',
          payload: {
            movements: movements.map(({ sync_status: _s, ...rest }) => rest),
          },
          sync_status: 'pending',
          retry_count: 0,
          last_error: null,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
    }
  );

  let syncedToCloud = false;
  if (getSupabaseClient() && navigator.onLine !== false) {
    try {
      await pushCashSessionToCloud(closedSession);
      await database.cash_sessions.update(closedSession.id, {
        sync_status: 'synced',
      });
      closedSession.sync_status = 'synced';
      if (sessionQueueSeq !== undefined) {
        await database.sync_queue.update(sessionQueueSeq, {
          sync_status: 'synced',
          updated_at: new Date().toISOString(),
        });
      }

      if (closeMovements.length > 0) {
        await rpcApplyStockMovementBatch(
          closeMovements.map(({ sync_status: _s, ...rest }) => rest)
        );
        await database.stock_movements.bulkUpdate(
          closeMovements.map((m) => ({
            key: m.id,
            changes: { sync_status: 'synced' as const },
          }))
        );
        if (movQueueSeq !== undefined) {
          await database.sync_queue.update(movQueueSeq, {
            sync_status: 'synced',
            updated_at: new Date().toISOString(),
          });
        }
      }
      syncedToCloud = true;
    } catch {
      // Tetap aman di antrean lokal
    }
  }

  await syncPendingBadgeIfProd(database);
  return { session: closedSession, movements: closeMovements, syncedToCloud };
}

/**
 * Menyinkronkan antrean `cash_session`, `cash_expense`, & `stock_movement_batch`
 * yang masih berstatus `'pending'` ke Supabase.
 */
export async function syncPendingCashOperations(
  database: BfcLocalDatabase = db
): Promise<{ syncedCount: number; failedCount: number }> {
  if (!getSupabaseClient() || navigator.onLine === false) {
    return { syncedCount: 0, failedCount: 0 };
  }

  const pendingItems = await database.sync_queue
    .where('sync_status')
    .equals('pending')
    .sortBy('seq');

  let syncedCount = 0;
  let failedCount = 0;

  for (const item of pendingItems) {
    if (
      item.entity_type !== 'cash_session' &&
      item.entity_type !== 'cash_expense' &&
      item.entity_type !== 'stock_movement_batch'
    ) {
      continue;
    }

    try {
      if (item.entity_type === 'cash_session') {
        const sess = await database.cash_sessions.get(item.entity_id);
        if (sess) {
          await pushCashSessionToCloud(sess);
          await database.cash_sessions.update(sess.id, { sync_status: 'synced' });
        }
      } else if (item.entity_type === 'cash_expense') {
        const exp = await database.cash_expenses.get(item.entity_id);
        if (exp) {
          await pushCashExpenseToCloud(exp);
          await database.cash_expenses.update(exp.id, { sync_status: 'synced' });
        }
      } else if (item.entity_type === 'stock_movement_batch') {
        const movs = (item.payload.movements ?? []) as Array<
          Omit<StockMovementRecord, 'sync_status'>
        >;
        if (movs.length > 0) {
          await rpcApplyStockMovementBatch(movs);
          await database.stock_movements.bulkUpdate(
            movs.map((m) => ({
              key: m.id,
              changes: { sync_status: 'synced' as const },
            }))
          );
        }
      }

      if (item.seq !== undefined) {
        await database.sync_queue.update(item.seq, {
          sync_status: 'synced',
          last_error: null,
          updated_at: new Date().toISOString(),
        });
      }
      syncedCount += 1;
    } catch (err) {
      failedCount += 1;
      if (item.seq !== undefined) {
        await database.sync_queue.update(item.seq, {
          retry_count: item.retry_count + 1,
          last_error: err instanceof Error ? err.message : 'Gagal sinkron kas/stok',
          updated_at: new Date().toISOString(),
        });
      }
    }
  }

  await syncPendingBadgeIfProd(database);
  return { syncedCount, failedCount };
}
