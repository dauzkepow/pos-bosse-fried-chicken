/**
 * Integration & Component Test: Pengaturan QRIS/Nota & ReceiptPreview (`src/features/settings/`).
 *
 * Memastikan:
 * 1. `saveStoreSettingsOfflineFirst` menyimpan Blob QRIS, Blob Logo, info bank, alamat,
 *    WA partai besar `0851-7851-8256`, dan footer nota ke Dexie + `sync_queue`.
 * 2. `<ReceiptPreview />` merender seluruh elemen wajib struk 58mm (PRD Bab 3.6).
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ReceiptPreview } from '@/components/organisms';
import { BfcLocalDatabase } from '@/db/database';
import {
  getStoreSettingsLocal,
  saveStoreSettingsOfflineFirst,
} from '@/features/settings/settingsService';

const createdDbs: BfcLocalDatabase[] = [];

function createTestDb(suffix: string): BfcLocalDatabase {
  const testDb = new BfcLocalDatabase(`bfc_settings_test_${suffix}_${Date.now()}`);
  createdDbs.push(testDb);
  return testDb;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const inst = createdDbs.pop();
    if (inst) await inst.delete();
  }
});

describe('settingsService & ReceiptPreview 58mm', () => {
  it('menyimpan plakat QRIS Blob, rekening transfer, dan info nota ke Dexie + sync_queue', async () => {
    const testDb = createTestDb('save_settings');

    const fakeQrisBlob = new Blob(['qris-webp'], { type: 'image/webp' });
    const fakeLogoBlob = new Blob(['logo-webp'], { type: 'image/webp' });

    const saved = await saveStoreSettingsOfflineFirst(
      {
        store_name: 'BFC - Bosse Fried Chicken',
        store_address: 'Jl. Mangesti No. 14, Baki',
        wa_contact: '0851-7851-8256',
        bank_name: 'Bank BRI',
        bank_account_number: '3142-01-024819-53-8',
        bank_account_holder: 'Hendra Wijaya',
        receipt_footer: 'Terima kasih banyak!',
        qrisBlob: fakeQrisBlob,
        logoBlob: fakeLogoBlob,
      },
      testDb
    );

    expect(saved.settings.qris_image_blob).toBeTruthy();
    expect(saved.settings.logo_blob).toBeTruthy();
    expect(saved.settings.bank_name).toBe('Bank BRI');
    expect(saved.settings.sync_status).toBe('pending');

    const reloaded = await getStoreSettingsLocal(testDb);
    expect(reloaded.store_address).toBe('Jl. Mangesti No. 14, Baki');
    expect(reloaded.wa_contact).toBe('0851-7851-8256');
    expect(
      await testDb.sync_queue.where('entity_type').equals('store_settings').count()
    ).toBe(1);
  });

  it('ReceiptPreview menampilkan seluruh informasi wajib struk 58mm', () => {
    render(
      <ReceiptPreview
        settings={{
          store_name: 'BFC - Bosse Fried Chicken',
          store_address: 'Jl. Mangesti No. 14, Sukoharjo',
          wa_contact: '0851-7851-8256',
          logo_url: null,
          logo_blob: null,
          receipt_header: 'Ayam Geprek & Original Crispy',
          receipt_footer: 'Terima kasih telah jajan di BFC!',
        }}
        transaction={{
          code: 'BFC-20261204-0014',
          createdAtLabel: '04/12/2026 14:18 WIB',
          cashierName: 'Rina',
          paymentMethod: 'cash',
          totalAmount: 36000,
          amountPaid: 50000,
          changeAmount: 14000,
          items: [
            {
              name: 'Dada Geprek + Nasi',
              price: 18000,
              quantity: 2,
              notes: 'Level 3, Sambal Pisah',
            },
          ],
        }}
      />
    );

    expect(screen.getByText('BFC - Bosse Fried Chicken')).toBeInTheDocument();
    expect(screen.getByText(/0851-7851-8256/)).toBeInTheDocument();
    expect(screen.getByText('BFC-20261204-0014')).toBeInTheDocument();
    expect(screen.getByText('Dada Geprek + Nasi')).toBeInTheDocument();
    expect(screen.getByText('- Level 3, Sambal Pisah')).toBeInTheDocument();
    expect(screen.getByText('Rp 14.000')).toBeInTheDocument();
    expect(screen.getByText('Terima kasih telah jajan di BFC!')).toBeInTheDocument();
  });
});
