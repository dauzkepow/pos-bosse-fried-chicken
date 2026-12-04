/**
 * Global Store UI Ringan — Zustand v5.
 *
 * Menyimpan state tampilan bersama seperti jumlah peringatan stok menipis (<= 3)
 * untuk badge kuning pada tab navigasi bawah `Stok & Kas`, serta informasi pengguna aktif.
 *
 * CATATAN PHASE 1:
 * Nilai `activeUserName` dan `activeRole` di sini masih berupa nilai awal (placeholder)
 * agar App Shell dapat berjalan dan diuji sebelum modul Auth Supabase + PIN 6-Digit
 * dibangun pada Phase 3. Pada Phase 3, nilai ini akan diisi otomatis dari sesi login nyata.
 */
import { create } from 'zustand';

export type UserRole = 'kasir' | 'owner';

interface UiState {
  activeUserName: string;
  activeRole: UserRole;
  lowStockAlertCount: number;
  setActiveUser: (name: string, role: UserRole) => void;
  setLowStockAlertCount: (count: number) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeUserName: 'Kasir Warung',
  activeRole: 'kasir',
  lowStockAlertCount: 0,

  setActiveUser: (activeUserName, activeRole) => set({ activeUserName, activeRole }),
  setLowStockAlertCount: (count) => set({ lowStockAlertCount: Math.max(0, count) }),
}));
