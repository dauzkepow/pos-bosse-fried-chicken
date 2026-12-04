/**
 * Verification Test: Integritas Migrasi SQL Supabase & Keselarasan UUID Seed (`supabase/migrations/`).
 *
 * Memastikan:
 * 1. Ke-10 tabel utama PRD didefinisikan di `0001_initial_schema.sql`.
 * 2. RLS & 2 Storage bucket (`product-images`, `store-assets`) ada di `0002_rls_and_storage.sql`.
 * 3. Ke-3 fungsi RPC atomik + validasi Owner untuk Void ada di `0003_rpc_functions.sql`.
 * 4. Seluruh UUID seed kategori, produk, dan resep paket di `src/db/seed.ts`
 *    100% cocok dengan `0004_seed_bfc_catalog.sql`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCT_BUNDLE_ITEMS,
  INITIAL_PRODUCTS,
  SEED_IDS,
} from '@/db/seed';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
}

describe('Supabase SQL Migrations Integrity', () => {
  it('0001_initial_schema.sql mendefinisikan 10 tabel PRD dan constraint anti-minus', () => {
    const sql = readMigration('0001_initial_schema.sql');
    const requiredTables = [
      'users_profile',
      'store_settings',
      'categories',
      'products',
      'product_bundle_items',
      'cash_sessions',
      'cash_expenses',
      'transactions',
      'transaction_items',
      'stock_movements',
    ];

    for (const table of requiredTables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
    }
    expect(sql).toContain('CHECK (current_stock >= 0)');
  });

  it('0002_rls_and_storage.sql mengaktifkan RLS dan membuat 2 bucket storage', () => {
    const sql = readMigration('0002_rls_and_storage.sql');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.is_owner()');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.is_active_staff()');
    expect(sql).toContain("'product-images'");
    expect(sql).toContain("'store-assets'");
  });

  it('0003_rpc_functions.sql mendefinisikan 3 RPC atomik, idempoten, & proteksi Void Owner', () => {
    const sql = readMigration('0003_rpc_functions.sql');
    expect(sql).toContain('FUNCTION public.upsert_transaction_with_stock');
    expect(sql).toContain('FUNCTION public.apply_stock_movement_batch');
    expect(sql).toContain('FUNCTION public.void_transaction_with_stock');
    expect(sql).toContain('ON CONFLICT (id) DO NOTHING');
    expect(sql).toContain("USING ERRCODE = '42501'");
  });

  it('0004_seed_bfc_catalog.sql memiliki UUID 100% identik dengan src/db/seed.ts', () => {
    const sql = readMigration('0004_seed_bfc_catalog.sql');

    expect(sql).toContain(SEED_IDS.storeSettings);

    for (const cat of INITIAL_CATEGORIES) {
      expect(sql).toContain(cat.id);
      expect(sql).toContain(cat.name);
    }

    for (const prod of INITIAL_PRODUCTS) {
      expect(sql).toContain(prod.id);
      expect(sql).toContain(prod.name);
    }

    for (const bundle of INITIAL_PRODUCT_BUNDLE_ITEMS) {
      expect(sql).toContain(bundle.id);
    }
  });
});
