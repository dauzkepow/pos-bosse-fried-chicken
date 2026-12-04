/**
 * Integration Test: Alur Autentikasi Hybrid & Kunci PIN 6-Digit (`src/features/auth/authService.ts` & `useAuthStore`).
 *
 * Menguji skenario nyata PRD Phase 3:
 * 1. Simpan profil hasil login online -> status `needs_pin_setup`.
 * 2. Buat PIN 6-digit -> tersimpan dalam bentuk hash PBKDF2 (bukan plaintext).
 * 3. Simulasi refresh/restart HP dalam kondisi offline (`initializeAuth()`) -> status `locked`.
 * 4. Buka kunci PIN benar -> status `authenticated`.
 * 5. Salah PIN 5x berturut-turut -> akun terkunci (`is_locked: true`), PIN benar pun
 *    ditolak hingga login ulang online mereset `failed_attempts`.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import {
  saveLocalAuthFromProfile,
  setupLocalPin,
  verifyLocalPin,
  type UserProfileRow,
} from '@/features/auth/authService';
import { useAuthStore } from '@/stores/useAuthStore';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(name: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_auth_test_${name}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

const SAMPLE_KASIR_PROFILE: UserProfileRow = {
  id: 'aaaa1111-1111-4111-8111-111111111111',
  full_name: 'Rina',
  username: 'rina_kasir',
  role: 'kasir',
  pin_hash: null,
  is_active: true,
  created_at: '2026-12-03T06:00:00.000Z',
  updated_at: '2026-12-03T06:00:00.000Z',
};

beforeEach(() => {
  useAuthStore.setState({
    status: 'initializing',
    user: null,
    localAuth: null,
    storageHealth: null,
  });
});

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('Hybrid Auth & Offline 6-Digit PIN Flow', () => {
  it('menyimpan PIN terenkripsi PBKDF2, mengunci saat restart, dan membuka saat PIN benar', async () => {
    const testDb = createTestDb('setup_unlock');

    // 1. Simulasi setelah login online pertama kali
    const saved = await saveLocalAuthFromProfile(SAMPLE_KASIR_PROFILE, testDb);
    useAuthStore.getState().completeOnlineLogin(saved);
    expect(useAuthStore.getState().status).toBe('needs_pin_setup');

    // 2. Buat PIN 6-digit lokal
    const withPin = await setupLocalPin('246810', testDb);
    expect(withPin.pin_hash).toBeTruthy();
    expect(withPin.pin_salt).toBeTruthy();
    expect(withPin.pin_hash).not.toBe('246810');
    useAuthStore.getState().completePinSetup(withPin);
    expect(useAuthStore.getState().status).toBe('authenticated');

    // 3. Simulasi restart/refresh HP (memori store reset, baca lagi dari IndexedDB)
    useAuthStore.setState({ status: 'initializing', user: null, localAuth: null });
    await useAuthStore.getState().initializeAuth(testDb);
    expect(useAuthStore.getState().status).toBe('locked');
    expect(useAuthStore.getState().user?.full_name).toBe('Rina');

    // 4. Buka kunci dengan PIN yang benar (offline)
    const unlockRes = await verifyLocalPin('246810', testDb);
    expect(unlockRes.ok).toBe(true);
    if (unlockRes.ok) {
      useAuthStore.getState().completePinUnlock(unlockRes.record);
    }
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('mengunci akses lokal setelah 5x salah PIN dan membuka kembali saat login online ulang', async () => {
    const testDb = createTestDb('rate_limit');

    await saveLocalAuthFromProfile(SAMPLE_KASIR_PROFILE, testDb);
    await setupLocalPin('135790', testDb);

    // Salah 4x pertama: belum terkunci, sisa percobaan menurun 4 -> 1
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const res = await verifyLocalPin('000000', testDb);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.locked).toBe(false);
        expect(res.remainingAttempts).toBe(5 - attempt);
      }
    }

    // Salah ke-5: langsung terkunci
    const fifth = await verifyLocalPin('000000', testDb);
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.locked).toBe(true);
      expect(fifth.remainingAttempts).toBe(0);
    }

    // Meski memasukkan PIN yang benar setelah terkunci, tetap wajib ditolak!
    const afterLock = await verifyLocalPin('135790', testDb);
    expect(afterLock.ok).toBe(false);
    if (!afterLock.ok) {
      expect(afterLock.locked).toBe(true);
    }

    // Login online ulang -> mereset failed_attempts & membuka kunci, tetap menjaga PIN lama
    const resetByOnline = await saveLocalAuthFromProfile(SAMPLE_KASIR_PROFILE, testDb);
    expect(resetByOnline.is_locked).toBe(false);
    expect(resetByOnline.failed_attempts).toBe(0);

    const unlockAfterReset = await verifyLocalPin('135790', testDb);
    expect(unlockAfterReset.ok).toBe(true);
  });
});
