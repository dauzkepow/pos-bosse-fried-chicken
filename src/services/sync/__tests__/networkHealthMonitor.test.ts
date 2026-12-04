/**
 * Unit Test: NetworkHealthMonitor (`src/services/sync/__tests__/networkHealthMonitor.test.ts`).
 *
 * Menguji klasifikasi sinyal nyata berbasis HTTP `HEAD` ke endpoint Supabase:
 * - Latensi `< 1500 ms` -> `'online'` (Lancar / Hijau)
 * - Latensi `>= 1500 ms` -> `'slow'` (Tidak Lancar / Kuning)
 * - Gagal jaringan / abort timeout / `navigator.onLine === false` -> `'offline'` (Putus / Merah)
 * - Timer berhenti otomatis ketika tab disembunyikan (`visibilitychange` -> `document.hidden = true`).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkNetworkHealth,
  startNetworkHealthMonitor,
} from '@/services/sync/networkHealthMonitor';
import { useNetworkStore } from '@/stores/useNetworkStore';

describe('NetworkHealthMonitor (Phase 8)', () => {
  const originalOnLine = navigator.onLine;

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: originalOnLine,
    });
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mengklasifikasikan online (<1500ms), slow (>=1500ms), dan offline (gagal/timeout)', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });

    // 1. Online cepat (120 ms)
    let fakeClock = 0;
    const fastRes = await checkNetworkHealth({
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-demo-key',
      nowMs: () => {
        fakeClock += 120;
        return fakeClock;
      },
      fetchImpl: vi.fn(async (_url, init) => {
        expect(init?.method).toBe('HEAD');
        return new Response(null, { status: 200 });
      }) as unknown as typeof fetch,
    });
    expect(fastRes.status).toBe('online');
    expect(fastRes.latencyMs).toBe(120);
    expect(useNetworkStore.getState().status).toBe('online');

    // 2. Lambat (1850 ms >= 1500 ms)
    fakeClock = 0;
    const slowRes = await checkNetworkHealth({
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-demo-key',
      nowMs: () => {
        fakeClock += 1850;
        return fakeClock;
      },
      fetchImpl: vi.fn(
        async () => new Response(null, { status: 200 })
      ) as unknown as typeof fetch,
    });
    expect(slowRes.status).toBe('slow');
    expect(slowRes.latencyMs).toBe(1850);
    expect(useNetworkStore.getState().status).toBe('slow');

    // 3. Blackhole / jaringan putus (fetch throw error)
    const offlineRes = await checkNetworkHealth({
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon-demo-key',
      fetchImpl: vi.fn(async () => {
        throw new Error('Network error');
      }) as unknown as typeof fetch,
    });
    expect(offlineRes.status).toBe('offline');
    expect(offlineRes.latencyMs).toBeNull();
    expect(useNetworkStore.getState().status).toBe('offline');
  });

  it('menghentikan interval timer saat document.hidden = true untuk hemat baterai & kuota', () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(globalThis, 'clearInterval');

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });

    const stop = startNetworkHealthMonitor(15000);

    // Simulasikan layar HP dimatikan / tab diminimize
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(clearSpy).toHaveBeenCalled();
    stop();
  });
});
