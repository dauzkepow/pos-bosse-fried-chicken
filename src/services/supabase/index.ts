/**
 * Barrel export Klien & Pemanggil RPC Supabase (`src/services/supabase/index.ts`).
 */
export { getSupabaseClient, isSupabaseConfigured } from './client';
export {
  rpcUpsertTransactionWithStock,
  rpcApplyStockMovementBatch,
  rpcVoidTransactionWithStock,
  type UpsertTransactionRpcResult,
  type ApplyStockMovementBatchRpcResult,
  type VoidTransactionRpcResult,
} from './rpc';
export { uploadBlobToStorage, type StorageBucketName } from './storage';
