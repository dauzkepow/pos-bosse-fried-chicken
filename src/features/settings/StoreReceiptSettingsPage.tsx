/**
 * Halaman Pengaturan Info Warung & Struk Thermal 58mm (`src/features/settings/StoreReceiptSettingsPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-09, Bab 3.6, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Menggabungkan formulir identitas warung (Logo, Nama, Alamat, WA Pesanan Partai
 *   Besar default `0851-7851-8256`, Header/Footer Nota) langsung dengan `<ReceiptPreview />`
 *   real-time agar Owner dapat langsung melihat apakah teks terlalu panjang untuk lebar
 *   kertas thermal 58mm sebelum menyimpannya.
 */
import { useEffect, useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { ArrowLeft, Trash2, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, BfcLogoMark, Button, Card, Input } from '@/components/atoms';
import { ReceiptPreview } from '@/components/organisms';
import {
  getStoreSettingsLocal,
  saveStoreSettingsOfflineFirst,
} from '@/features/settings/settingsService';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { compressImageToWebP } from '@/lib/imageCompressor';
import { formatBytes } from '@/lib/storageHealth';
import { useAuthStore } from '@/stores/useAuthStore';

const SAMPLE_RECEIPT_TX = {
  code: 'BFC-20261204-0014',
  createdAtLabel: '04/12/2026 14:18 WIB',
  cashierName: 'Rina',
  paymentMethod: 'cash' as const,
  totalAmount: 39000,
  amountPaid: 50000,
  changeAmount: 11000,
  items: [
    {
      name: 'Dada Geprek + Nasi',
      price: 18000,
      quantity: 2,
      notes: 'Level 3, Sambal Pisah',
    },
    {
      name: 'Es Teh',
      price: 3000,
      quantity: 1,
      notes: '',
    },
  ],
};

export const StoreReceiptSettingsPage: FC = () => {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.user_id ?? null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const [storeName, setStoreName] = useState('BFC - Bosse Fried Chicken');
  const [storeAddress, setStoreAddress] = useState('');
  const [waContact, setWaContact] = useState('0851-7851-8256');
  const [receiptHeader, setReceiptHeader] = useState('');
  const [receiptFooter, setReceiptFooter] = useState('');

  const [existingLogoUrl, setExistingLogoUrl] = useState<string | null>(null);
  const [existingLogoBlob, setExistingLogoBlob] = useState<Blob | null>(null);
  const [newLogoBlob, setNewLogoBlob] = useState<Blob | null | undefined>(undefined);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'pending' | 'failed'>(
    'synced'
  );

  useEffect(() => {
    (async () => {
      try {
        const s = await getStoreSettingsLocal();
        setStoreName(s.store_name);
        setStoreAddress(s.store_address);
        setWaContact(s.wa_contact);
        setReceiptHeader(s.receipt_header ?? '');
        setReceiptFooter(s.receipt_footer);
        setExistingLogoUrl(s.logo_url);
        setExistingLogoBlob(s.logo_blob ?? null);
        setSyncStatus(s.sync_status);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const activeLogoBlob = removeLogo
    ? null
    : newLogoBlob !== undefined
      ? newLogoBlob
      : existingLogoBlob;
  const activeLogoUrl = removeLogo ? null : existingLogoUrl;
  const logoPreviewSrc = useBlobUrl(activeLogoBlob, activeLogoUrl);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    try {
      const res = await compressImageToWebP(file, {
        maxDimension: 512,
        maxBytes: 100 * 1024,
      });
      setNewLogoBlob(res.blob);
      setRemoveLogo(false);
      toast.success(
        `Logo dikompres ke WebP (${formatBytes(res.sizeBytes)}).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memproses gambar logo.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveStoreSettingsOfflineFirst({
        store_name: storeName,
        store_address: storeAddress,
        wa_contact: waContact,
        receipt_header: receiptHeader,
        receipt_footer: receiptFooter,
        logoBlob: newLogoBlob,
        removeLogo,
        updated_by: userId,
      });
      setSyncStatus(res.settings.sync_status);
      toast.success(
        res.syncedToCloud
          ? 'Identitas warung & format struk diperbarui ke cloud!'
          : 'Pengaturan nota tersimpan offline di HP (Pending Sync).'
      );
      navigate('/kelola');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan nota.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/kelola')}
            aria-label="Kembali ke menu Kelola"
            className="w-11 h-11 rounded-lg bg-bg-surface border border-border-base flex items-center justify-center text-text-primary cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[16px] font-extrabold text-text-primary">
            Info Warung &amp; Struk 58mm
          </h1>
        </div>
        {syncStatus === 'pending' && <Badge variant="warning">Pending</Badge>}
      </div>

      {loading ? (
        <Card className="text-center text-[13px] text-text-secondary">
          Memuat info warung...
        </Card>
      ) : (
        <>
          <Card className="space-y-3">
            {/* Upload Logo Warung */}
            <div className="bg-bg-canvas border border-dashed border-border-strong rounded-xl p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 rounded-lg bg-bg-surface border border-border-base flex items-center justify-center overflow-hidden shrink-0">
                  {logoPreviewSrc ? (
                    <img
                      src={logoPreviewSrc}
                      alt="Logo Warung"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <BfcLogoMark size={36} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-text-primary truncate">
                    Logo Struk BFC
                  </p>
                  <p className="text-[11px] text-text-secondary truncate">
                    {activeLogoBlob
                      ? `WebP • ${formatBytes(activeLogoBlob.size)}`
                      : 'Menggunakan emblem default BFC'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadLogo(e)}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={compressing}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{compressing ? 'Kompres...' : 'Logo'}</span>
                </Button>
                {logoPreviewSrc && (
                  <button
                    type="button"
                    aria-label="Reset logo ke default"
                    onClick={() => {
                      setNewLogoBlob(null);
                      setRemoveLogo(true);
                    }}
                    className="w-9 h-9 rounded-lg bg-danger-bg text-danger-fg flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-name"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Nama Warung
              </label>
              <Input
                id="store-name"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-address"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Alamat Lengkap Warung
              </label>
              <Input
                id="store-address"
                required
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="store-wa"
                className="block text-[12px] font-bold text-text-secondary"
              >
                WA Pesanan Partai Besar
              </label>
              <Input
                id="store-wa"
                required
                value={waContact}
                onChange={(e) => setWaContact(e.target.value)}
                className="font-mono font-bold"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="receipt-header"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Tagline / Header Nota (Opsional)
              </label>
              <Input
                id="receipt-header"
                value={receiptHeader}
                onChange={(e) => setReceiptHeader(e.target.value)}
                placeholder="Contoh: Ayam Geprek & Original Crispy"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="receipt-footer"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Pesan Footer Struk
              </label>
              <textarea
                id="receipt-footer"
                rows={2}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full rounded-lg border border-border-strong bg-bg-surface p-3 text-[13px] font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-bfc-navy"
              />
            </div>
          </Card>

          {/* Live Preview Struk Thermal 58mm */}
          <div className="space-y-1.5">
            <p className="text-[11.5px] font-extrabold text-text-secondary text-center uppercase tracking-wider">
              Live Preview Struk Thermal 58mm
            </p>
            <ReceiptPreview
              compact
              settings={{
                store_name: storeName || 'BFC - Bosse Fried Chicken',
                store_address: storeAddress || '-',
                wa_contact: waContact || '0851-7851-8256',
                logo_url: activeLogoUrl,
                logo_blob: activeLogoBlob,
                receipt_header: receiptHeader || null,
                receipt_footer:
                  receiptFooter ||
                  'Terima kasih telah berbelanja di Bosse Fried Chicken!',
              }}
              transaction={SAMPLE_RECEIPT_TX}
            />
          </div>

          <Button
            type="submit"
            variant="navy"
            className="w-full"
            disabled={saving || compressing}
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Nota'}
          </Button>
        </>
      )}
    </form>
  );
};
