/**
 * Mesin Sinkronisasi Offline-First & Pembersih Retensi 14 Hari (`src/services/sync/index.ts`).
 *
 * STATUS PHASE 1: Kerangka struktur PRD Bab 5.2 & Bab 11.
 * Akan menampung `NetworkHealthMonitor` (HTTP HEAD 15 detik), `SyncEngine` (4 pemicu),
 * dan `RetentionCleaner` (hapus transaksi `synced` > 14 hari) pada Phase 8.
 */
export const SYNC_ENGINE_READY_IN_PHASE = 8;
