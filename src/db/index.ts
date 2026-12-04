/**
 * Barrel export Modul Database Lokal IndexedDB via Dexie.js (`src/db/index.ts`).
 */
export { db, BfcLocalDatabase, DEFAULT_LOCAL_DB_NAME } from './database';
export {
  SEED_IDS,
  INITIAL_STORE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_PRODUCT_BUNDLE_ITEMS,
  seedLocalDatabaseIfEmpty,
  type SeedResult,
} from './seed';
export type * from './types';
