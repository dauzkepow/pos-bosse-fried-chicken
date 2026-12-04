/**
 * Wrapper Type-Safe untuk Fungsi RPC Atomik Supabase (`src/services/supabase/rpc.ts`).
 *
 * Fungsi-fungsi ini memanggil prosedur PostgreSQL yang didefinisikan pada
 * `supabase/migrations/0003_rpc_functions.sql` agar operasi transaksi & stok
 * dieksekusi secara atomik dan idempoten berbasis UUID.
 */
import type {
  StockMovementRecord,
  TransactionItemRecord,
  TransactionRecord,
} from '@/db/types';
import { getSupabaseClient } from './client';

export interface UpsertTransactionRpcResult {
  status: 'synced' | 'already_synced';
  transaction_id: string;
  applied_movements: number;
}

export interface ApplyStockMovementBatchRpcResult {
  applied_count: number;
  skipped_count: number;
}

export interface VoidTransactionRpcResult {
  status: 'voided' | 'already_voided';
  transaction_id: string;
  restored_movements: number;
}

function requireSupabaseClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada .env.local.'
    );
  }
  return client;
}

/**
 * Mengirim 1 transaksi beserta rincian item dan mutasi stoknya secara atomik ke Supabase.
 * Jika UUID transaksi sudah pernah diterima cloud, server membalas `already_synced`.
 */
export async function rpcUpsertTransactionWithStock(
  transaction: Omit<TransactionRecord, 'sync_status'>,
  items: TransactionItemRecord[],
  movements: Array<Omit<StockMovementRecord, 'sync_status'>>
): Promise<UpsertTransactionRpcResult> {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('upsert_transaction_with_stock', {
    p_transaction: transaction,
    p_items: items,
    p_movements: movements,
  });

  if (error) {
    throw new Error(`RPC upsert_transaction_with_stock gagal: ${error.message}`);
  }

  return data as UpsertTransactionRpcResult;
}

/**
 * Mengirim batch mutasi stok (Buka Kasir, Tambah Stok Harian, atau Tutup Hari) ke Supabase.
 */
export async function rpcApplyStockMovementBatch(
  movements: Array<Omit<StockMovementRecord, 'sync_status'>>
): Promise<ApplyStockMovementBatchRpcResult> {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('apply_stock_movement_batch', {
    p_movements: movements,
  });

  if (error) {
    throw new Error(`RPC apply_stock_movement_batch gagal: ${error.message}`);
  }

  return data as ApplyStockMovementBatchRpcResult;
}

/**
 * Membatalkan (Void) transaksi khusus akun Owner dan mengembalikan stok secara opsional.
 * Jika dipanggil oleh akun Kasir, RLS / SECURITY DEFINER server akan menolak dengan kode 42501.
 */
export async function rpcVoidTransactionWithStock(
  transactionId: string,
  reason: string,
  restoreStock: boolean,
  movements: Array<Omit<StockMovementRecord, 'sync_status'>> = []
): Promise<VoidTransactionRpcResult> {
  const client = requireSupabaseClient();
  const { data, error } = await client.rpc('void_transaction_with_stock', {
    p_transaction_id: transactionId,
    p_reason: reason,
    p_restore_stock: restoreStock,
    p_movements: movements,
  });

  if (error) {
    throw new Error(`RPC void_transaction_with_stock gagal: ${error.message}`);
  }

  return data as VoidTransactionRpcResult;
}
