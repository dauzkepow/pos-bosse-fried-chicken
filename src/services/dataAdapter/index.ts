/**
 * Barrel export Abstraksi Data Adapter (`src/services/dataAdapter/index.ts`).
 *
 * UI & feature modules memanggil `posDataAdapter` tanpa perlu mengetahui
 * implementasi database di baliknya (Dexie.js atau backend lain di masa depan).
 */
import { localDexieAdapter } from './localDexieAdapter';

export const posDataAdapter = localDexieAdapter;
export { createLocalDexieAdapter, localDexieAdapter } from './localDexieAdapter';
export type * from './types';
