/**
 * Global Store Jaringan & Antrean Sinkronisasi — Zustand v5.
 *
 * Peran pada arsitektur Offline-First:
 * - Menyimpan status sinyal nyata (`online` / `slow` / `offline`), latensi terakhir (ms),
 *   dan jumlah item yang menunggu dikirim ke Supabase (`pendingSyncCount`).
 * - Pada Phase 1, status terhubung ke event browser `online` / `offline`.
 * - Pada Phase 8, `NetworkHealthMonitor` akan memperbarui store ini setiap 15 detik
 *   menggunakan HTTP HEAD ke Supabase agar deteksi "kuota habis" akurat.
 */
import { create } from 'zustand';

export type NetworkStatus = 'online' | 'slow' | 'offline';

interface NetworkState {
  status: NetworkStatus;
  latencyMs: number | null;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  setStatus: (status: NetworkStatus) => void;
  setLatencyMs: (latencyMs: number | null) => void;
  setPendingSyncCount: (count: number) => void;
  markSyncedNow: () => void;
  setIsSyncing: (isSyncing: boolean) => void;
}

const getInitialNetworkStatus = (): NetworkStatus => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  return 'online';
};

export const useNetworkStore = create<NetworkState>((set) => ({
  status: getInitialNetworkStatus(),
  latencyMs: null,
  pendingSyncCount: 0,
  lastSyncedAt: null,
  isSyncing: false,

  setStatus: (status) => set({ status }),
  setLatencyMs: (latencyMs) => set({ latencyMs }),
  setPendingSyncCount: (count) => set({ pendingSyncCount: Math.max(0, count) }),
  markSyncedNow: () =>
    set({
      lastSyncedAt: new Date().toISOString(),
      pendingSyncCount: 0,
      isSyncing: false,
    }),
  setIsSyncing: (isSyncing) => set({ isSyncing }),
}));
