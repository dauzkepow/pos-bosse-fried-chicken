/**
 * Unit & Integration Test: Void Transaksi Eksklusif Owner (`src/features/transactions/__tests__/voidTransaction.test.ts`).
 *
 * Menguji seluruh aturan PRD Bab 3.7, Bab 6.1, & Bab 10.2:
 * 1. Akun `kasir` WAJIB ditolak ketika mencoba mem-Void transaksi.
 * 2. Akun `owner` bisa mem-Void transaksi dengan `restoreStock: true` ->
 *    stok komponen paket (`Dada` & `Nasi Putih`) kembali utuh lewat mutasi `void_return`.
 * 3. Akun `owner` bisa mem-Void transaksi dengan `restoreStock: false` ->
 *    status transaksi menjadi `'voided'`, alasan tercatat, tetapi stok tetap berkurang.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BfcLocalDatabase } from '@/db/database';
import { SEED_IDS, seedLocalDatabaseIfEmpty } from '@/db/seed';
import { openCashSessionOfflineFirst } from '@/features/cash-session/cashSessionService';
import { checkoutPosTransaction } from '@/features/pos/posService';
import { voidTransactionOwnerOnly } from '@/features/transactions/transactionService';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_void_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('Void Transaksi Eksklusif Owner (Phase 9)', () => {
  it('menolak Void dari akun Kasir dan mengizinkan Owner mem-Void dengan pengembalian stok paket', async () => {
    const testDb = createTestDb('restore');
    await seedLocalDatabaseIfEmpty(testDb);

    const { session } = await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 5,
          [SEED_IDS.products.nasiPutih]: 5,
        },
      },
      testDb
    );

    const checkout = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: 'l-1',
            productId: SEED_IDS.products.dadaGeprekNasi,
            name: 'Dada Geprek + Nasi',
            unitPrice: 18000,
            quantity: 2,
            notes: 'Level 3',
          },
        ],
        paymentMethod: 'cash',
        amountPaid: 50000,
        sessionId: session.id,
        cashierId: 'kasir-1',
        cashierName: 'Siti Kasir',
      },
      testDb
    );

    // Setelah jual 2 paket: Dada = 3, Nasi = 3
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(3);
    expect((await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock).toBe(3);

    // Kasir mencoba Void -> harus ditolak!
    await expect(
      voidTransactionOwnerOnly(
        {
          transactionId: checkout.transaction.id,
          reason: 'Salah ketik',
          restoreStock: true,
          actor: { user_id: 'kasir-1', role: 'kasir' },
        },
        testDb
      )
    ).rejects.toThrow(/Hanya akun Owner/i);

    // Owner melakukan Void dengan restoreStock: true
    const voidRes = await voidTransactionOwnerOnly(
      {
        transactionId: checkout.transaction.id,
        reason: 'Pembeli batal sebelum digoreng',
        restoreStock: true,
        actor: { user_id: 'owner-1', role: 'owner' },
      },
      testDb
    );

    expect(voidRes.transaction.status).toBe('voided');
    expect(voidRes.transaction.void_reason).toBe('Pembeli batal sebelum digoreng');
    expect(voidRes.restoredMovements).toHaveLength(2);

    // Stok Dada & Nasi kembali menjadi 5
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(5);
    expect((await testDb.products.get(SEED_IDS.products.nasiPutih))?.current_stock).toBe(5);

    const queue = await testDb.sync_queue.toArray();
    expect(queue.some((q) => q.operation === 'void')).toBe(true);
  });

  it('membiarkan stok tidak berubah saat Owner memilih restoreStock: false', async () => {
    const testDb = createTestDb('norestore');
    await seedLocalDatabaseIfEmpty(testDb);

    const { session } = await openCashSessionOfflineFirst(
      {
        openedBy: 'kasir-1',
        openingCash: 100000,
        initialStocks: {
          [SEED_IDS.products.dada]: 4,
          [SEED_IDS.products.nasiPutih]: 4,
        },
      },
      testDb
    );

    const checkout = await checkoutPosTransaction(
      {
        cartItems: [
          {
            lineId: 'l-1',
            productId: SEED_IDS.products.dada,
            name: 'Dada',
            unitPrice: 12000,
            quantity: 1,
            notes: '',
          },
        ],
        paymentMethod: 'qris',
        amountPaid: 12000,
        sessionId: session.id,
        cashierId: 'kasir-1',
        cashierName: 'Siti Kasir',
      },
      testDb
    );

    const voidRes = await voidTransactionOwnerOnly(
      {
        transactionId: checkout.transaction.id,
        reason: 'Ayam jatuh ke lantai',
        restoreStock: false,
        actor: { user_id: 'owner-1', role: 'owner' },
      },
      testDb
    );

    expect(voidRes.transaction.status).toBe('voided');
    expect(voidRes.restoredMovements).toHaveLength(0);
    // Stok Dada tetap 3 (tidak dikembalikan)
    expect((await testDb.products.get(SEED_IDS.products.dada))?.current_stock).toBe(3);
  });
});
