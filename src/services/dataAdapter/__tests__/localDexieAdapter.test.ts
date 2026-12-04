/**
 * Unit Test: Local Dexie Data Adapter (`src/services/dataAdapter/localDexieAdapter.ts`).
 *
 * Menguji logika bisnis inti Offline-First:
 * 1. Pemotongan stok otomatis komponen paket (bundle) + item satuan dalam 1 transaksi.
 * 2. Produk non-stok (Minuman) tidak membuat mutasi stok.
 * 3. Idempotensi transaksi berbasis UUID (kirim ulang UUID sama tidak memotong stok 2x).
 * 4. Aturan Anti-Minus (`current_stock >= 0`) dan idempotensi batch mutasi stok.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase, SEED_IDS } from '@/db';
import { createLocalDexieAdapter } from '@/services/dataAdapter';

const createdDbs: BfcLocalDatabase[] = [];

function setupAdapter(suffix: string) {
  const testDb = new BfcLocalDatabase(`bfc_test_adapter_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return {
    db: testDb,
    adapter: createLocalDexieAdapter(testDb),
  };
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const dbInstance = createdDbs.pop();
    if (dbInstance) {
      await dbInstance.delete();
    }
  }
});

describe('localDexieAdapter', () => {
  it('memotong stok komponen bundle & satuan secara atomik serta menjaga idempotensi UUID', async () => {
    const { db, adapter } = setupAdapter('tx_bundle');
    await adapter.initializeCatalog();

    // Siapkan stok awal Dada = 5, Nasi Putih = 5
    await db.products.update(SEED_IDS.products.dada, { current_stock: 5 });
    await db.products.update(SEED_IDS.products.nasiPutih, { current_stock: 5 });

    const txId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const sessionId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const cashierId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    const payload = {
      transaction: {
        id: txId,
        transaction_code: 'BFC-20261203-0001',
        session_id: sessionId,
        cashier_id: cashierId,
        cashier_name_snapshot: 'Rina',
        total_amount: 54000,
        payment_method: 'cash' as const,
        amount_paid: 60000,
        change_amount: 6000,
        status: 'completed' as const,
        voided_by: null,
        voided_at: null,
        void_reason: null,
        restore_stock_on_void: null,
        created_at: '2026-12-03T10:00:00.000Z',
      },
      items: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          transaction_id: txId,
          product_id: SEED_IDS.products.dadaGeprekNasi, // 2x Paket Dada Geprek + Nasi
          product_name_snapshot: 'Dada Geprek + Nasi',
          unit_price_snapshot: 18000,
          quantity: 2,
          subtotal: 36000,
          notes: 'Level 3',
        },
        {
          id: '11111111-1111-4111-8111-111111111112',
          transaction_id: txId,
          product_id: SEED_IDS.products.dada, // 1x Dada satuan
          product_name_snapshot: 'Dada',
          unit_price_snapshot: 12000,
          quantity: 1,
          subtotal: 12000,
          notes: null,
        },
        {
          id: '11111111-1111-4111-8111-111111111113',
          transaction_id: txId,
          product_id: SEED_IDS.products.esTeh, // 2x Es Teh (non-stok)
          product_name_snapshot: 'Es Teh',
          unit_price_snapshot: 3000,
          quantity: 2,
          subtotal: 6000,
          notes: null,
        },
      ],
    };

    // Simpan pertama kali
    const res1 = await adapter.saveTransactionLocal(payload);
    expect(res1.status).toBe('saved');
    // Hanya 2 komponen yang terpotong (Dada: -3, Nasi Putih: -2); Es Teh tidak dicatat di stock_movements
    expect(res1.movements).toHaveLength(2);

    const dadaAfter1 = await db.products.get(SEED_IDS.products.dada);
    const nasiAfter1 = await db.products.get(SEED_IDS.products.nasiPutih);
    expect(dadaAfter1?.current_stock).toBe(2); // 5 - (2 + 1)
    expect(nasiAfter1?.current_stock).toBe(3); // 5 - 2
    expect(await adapter.getPendingSyncCount()).toBe(1);

    // Panggilan ulang dengan UUID transaksi yang sama -> wajib idempoten
    const res2 = await adapter.saveTransactionLocal(payload);
    expect(res2.status).toBe('already_exists');
    expect(res2.movements).toHaveLength(0);

    // Stok dan antrean tidak boleh berubah setelah panggilan duplikat
    const dadaAfter2 = await db.products.get(SEED_IDS.products.dada);
    expect(dadaAfter2?.current_stock).toBe(2);
    expect(await db.transactions.count()).toBe(1);
    expect(await adapter.getPendingSyncCount()).toBe(1);
  });

  it('menjaga aturan anti-minus dan idempotensi pada applyStockMovementsLocal', async () => {
    const { db, adapter } = setupAdapter('stock_batch');
    await adapter.initializeCatalog();

    await db.products.update(SEED_IDS.products.dada, { current_stock: 2 });

    const movId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const mov = {
      id: movId,
      product_id: SEED_IDS.products.dada,
      session_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      movement_type: 'close_reset' as const,
      close_status: 'sisa_matang' as const,
      qty_delta: -10, // lebih besar dari stok 2 -> harus dijepit ke 0 (anti-minus)
      reference_id: null,
      notes: 'Tutup hari uji anti-minus',
      created_by: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      created_at: '2026-12-03T14:00:00.000Z',
    };

    const batch1 = await adapter.applyStockMovementsLocal([mov]);
    expect(batch1).toEqual({ appliedCount: 1, skippedCount: 0 });
    expect((await db.products.get(SEED_IDS.products.dada))?.current_stock).toBe(0);

    // Kirim ulang UUID mutasi yang sama -> harus di-skip
    const batch2 = await adapter.applyStockMovementsLocal([mov]);
    expect(batch2).toEqual({ appliedCount: 0, skippedCount: 1 });
  });
});
