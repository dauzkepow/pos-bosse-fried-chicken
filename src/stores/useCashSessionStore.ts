/**
 * Global Store Status Sesi Kas Harian — Zustand v5 (`src/stores/useCashSessionStore.ts`).
 *
 * Menyimpan hasil evaluasi `evaluateCashSessionState()` agar guard rute (`RequireCashSession`),
 * `OpenCashierPage`, `InventoryPage`, `PosPage`, dan `CloseDayPage` selalu merujuk pada
 * status sesi harian yang seragam dan reaktif.
 */
import { create } from 'zustand';
import { db, type BfcLocalDatabase } from '@/db/database';
import type { CashSessionRecord } from '@/db/types';
import {
  evaluateCashSessionState,
  type CashSessionPhase,
} from '@/features/cash-session/cashSessionService';
import { syncLowStockBadgeCount } from '@/features/inventory/inventoryService';

export type CashSessionStorePhase = 'loading' | CashSessionPhase;

interface CashSessionState {
  phase: CashSessionStorePhase;
  businessDateToday: string;
  activeSession: CashSessionRecord | null;
  staleSession: CashSessionRecord | null;
  refreshSessionState: (database?: BfcLocalDatabase) => Promise<void>;
}

export const useCashSessionStore = create<CashSessionState>((set) => ({
  phase: 'loading',
  businessDateToday: '',
  activeSession: null,
  staleSession: null,

  refreshSessionState: async (database = db) => {
    const [evaluation] = await Promise.all([
      evaluateCashSessionState(database),
      syncLowStockBadgeCount(database),
    ]);

    set({
      phase: evaluation.phase,
      businessDateToday: evaluation.businessDateToday,
      activeSession: evaluation.activeSession,
      staleSession: evaluation.staleSession,
    });
  },
}));
