/**
 * Global Store Autentikasi Hybrid & Status Kunci Layar — Zustand v5 (`src/stores/useAuthStore.ts`).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Status `'authenticated'` HANYA hidup di memori RAM (Zustand), TIDAK disimpan di
 *   `localStorage` atau `IndexedDB`. Akibatnya, setiap kali tab di-refresh, aplikasi PWA
 *   ditutup, atau HP di-restart, `initializeAuth()` membaca `local_auth` dari IndexedDB
 *   dan memulai dalam keadaan `'locked'` (layar PIN 6-Digit Offline).
 * - Hal ini memenuhi standar keamanan warung: jika HP ditemukan orang lain saat mati/restart,
 *   kasir/owner tetap wajib mengetik PIN 6-digit lokal (bisa 100% tanpa internet).
 */
import { create } from 'zustand';
import { db, type BfcLocalDatabase } from '@/db/database';
import type { LocalAuthRecord, UserRole } from '@/db/types';
import {
  clearLocalAuthSession,
  getStoredLocalAuth,
} from '@/features/auth/authService';
import {
  checkStorageHealth,
  type StorageHealthReport,
} from '@/lib/storageHealth';
import { useUiStore } from '@/stores/useUiStore';

export type AuthStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'needs_pin_setup'
  | 'locked'
  | 'authenticated';

export interface AuthSessionUser {
  user_id: string;
  full_name: string;
  username: string;
  role: UserRole;
}

interface AuthState {
  status: AuthStatus;
  user: AuthSessionUser | null;
  localAuth: LocalAuthRecord | null;
  storageHealth: StorageHealthReport | null;

  initializeAuth: (database?: BfcLocalDatabase) => Promise<void>;
  refreshStorageHealth: () => Promise<StorageHealthReport>;
  completeOnlineLogin: (record: LocalAuthRecord) => void;
  completePinSetup: (record: LocalAuthRecord) => void;
  completePinUnlock: (record: LocalAuthRecord) => void;
  updateLocalAuthCache: (record: LocalAuthRecord) => void;
  lockScreen: () => void;
  logout: (database?: BfcLocalDatabase) => Promise<void>;
}

const toSessionUser = (record: LocalAuthRecord): AuthSessionUser => ({
  user_id: record.user_id,
  full_name: record.full_name,
  username: record.username,
  role: record.role,
});

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  user: null,
  localAuth: null,
  storageHealth: null,

  initializeAuth: async (database = db) => {
    const [storageHealth, localRecord] = await Promise.all([
      checkStorageHealth(),
      getStoredLocalAuth(database),
    ]);

    if (!localRecord) {
      set({
        status: 'unauthenticated',
        user: null,
        localAuth: null,
        storageHealth,
      });
      return;
    }

    useUiStore
      .getState()
      .setActiveUser(localRecord.full_name, localRecord.role);

    const hasPin = Boolean(localRecord.pin_hash && localRecord.pin_salt);
    set({
      status: hasPin ? 'locked' : 'needs_pin_setup',
      user: toSessionUser(localRecord),
      localAuth: localRecord,
      storageHealth,
    });
  },

  refreshStorageHealth: async () => {
    const report = await checkStorageHealth();
    set({ storageHealth: report });
    return report;
  },

  completeOnlineLogin: (record) => {
    useUiStore.getState().setActiveUser(record.full_name, record.role);
    const hasPin = Boolean(record.pin_hash && record.pin_salt);
    set({
      status: hasPin ? 'authenticated' : 'needs_pin_setup',
      user: toSessionUser(record),
      localAuth: record,
    });
  },

  completePinSetup: (record) => {
    useUiStore.getState().setActiveUser(record.full_name, record.role);
    set({
      status: 'authenticated',
      user: toSessionUser(record),
      localAuth: record,
    });
  },

  completePinUnlock: (record) => {
    useUiStore.getState().setActiveUser(record.full_name, record.role);
    set({
      status: 'authenticated',
      user: toSessionUser(record),
      localAuth: record,
    });
  },

  updateLocalAuthCache: (record) => {
    set({
      localAuth: record,
      user: toSessionUser(record),
    });
  },

  lockScreen: () => {
    const current = get().localAuth;
    if (current && current.pin_hash && current.pin_salt) {
      set({ status: 'locked' });
    }
  },

  logout: async (database = db) => {
    await clearLocalAuthSession(database);
    useUiStore.getState().setActiveUser('Kasir Warung', 'kasir');
    set({
      status: 'unauthenticated',
      user: null,
      localAuth: null,
    });
  },
}));
