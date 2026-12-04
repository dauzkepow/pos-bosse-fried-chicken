/**
 * Halaman Pengaturan Plakat QRIS & Rekening Bank Transfer (`src/features/settings/PaymentSettingsPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-09, Bab 3.2, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Plakat QRIS dikompres menjadi WebP (`<= 100 KB`, maks `800 px` agar QR code tetap
 *   tajam dan mudah di-scan kamera HP pembeli) dan disimpan sebagai `qris_image_blob`
 *   di IndexedDB sehingga tampil instan 100% tanpa internet saat pembayaran di kasir.
 */
import { useEffect, useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react';
import { ArrowLeft, QrCode, Trash2, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, Input } from '@/components/atoms';
import {
  getStoreSettingsLocal,
  saveStoreSettingsOfflineFirst,
} from '@/features/settings/settingsService';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { compressImageToWebP } from '@/lib/imageCompressor';
import { formatBytes } from '@/lib/storageHealth';
import { useAuthStore } from '@/stores/useAuthStore';

export const PaymentSettingsPage: FC = () => {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.user_id ?? null);
  const qrisInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [existingQrisUrl, setExistingQrisUrl] = useState<string | null>(null);
  const [existingQrisBlob, setExistingQrisBlob] = useState<Blob | null>(null);
  const [newQrisBlob, setNewQrisBlob] = useState<Blob | null | undefined>(undefined);
  const [removeQris, setRemoveQris] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'pending' | 'failed'>(
    'synced'
  );

  useEffect(() => {
    (async () => {
      try {
        const s = await getStoreSettingsLocal();
        setBankName(s.bank_name ?? '');
        setBankAccount(s.bank_account_number ?? '');
        setBankHolder(s.bank_account_holder ?? '');
        setExistingQrisUrl(s.qris_image_url);
        setExistingQrisBlob(s.qris_image_blob ?? null);
        setSyncStatus(s.sync_status);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const activeQrisBlob = removeQris
    ? null
    : newQrisBlob !== undefined
      ? newQrisBlob
      : existingQrisBlob;
  const activeQrisFallback = removeQris ? null : existingQrisUrl;
  const qrisPreviewSrc = useBlobUrl(activeQrisBlob, activeQrisFallback);

  const handleUploadQris = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    try {
      const res = await compressImageToWebP(file, {
        maxDimension: 800,
        maxBytes: 100 * 1024,
      });
      setNewQrisBlob(res.blob);
      setRemoveQris(false);
      toast.success(
        `Plakat QRIS dikompres ke WebP (${formatBytes(res.sizeBytes)}).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memproses gambar QRIS.'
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
        bank_name: bankName,
        bank_account_number: bankAccount,
        bank_account_holder: bankHolder,
        qrisBlob: newQrisBlob,
        removeQris,
        updated_by: userId,
      });
      setSyncStatus(res.settings.sync_status);
      toast.success(
        res.syncedToCloud
          ? 'Pengaturan QRIS & Rekening tersimpan & tersinkron ke cloud!'
          : 'Pengaturan QRIS & Rekening tersimpan offline di HP (Pending Sync).'
      );
      navigate('/kelola');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.'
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
            Pengaturan QRIS &amp; Rekening
          </h1>
        </div>
        {syncStatus === 'pending' && <Badge variant="warning">Pending</Badge>}
      </div>

      {loading ? (
        <Card className="text-center text-[13px] text-text-secondary">
          Memuat pengaturan pembayaran...
        </Card>
      ) : (
        <>
          {/* Plakat QRIS Statis */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-extrabold text-text-primary">
                Plakat QRIS Statis (Offline Cache)
              </h2>
              {activeQrisBlob && (
                <Badge variant="success">
                  WebP • {formatBytes(activeQrisBlob.size)}
                </Badge>
              )}
            </div>

            <div className="rounded-xl bg-bg-canvas border border-dashed border-border-strong p-4 flex flex-col items-center justify-center gap-2.5 min-h-[210px]">
              {qrisPreviewSrc ? (
                <img
                  src={qrisPreviewSrc}
                  alt="Plakat QRIS Warung BFC"
                  className="max-h-[240px] w-auto object-contain rounded-lg border border-border-base bg-white p-1"
                />
              ) : (
                <div className="text-center space-y-1.5 text-text-muted">
                  <QrCode className="w-10 h-10 mx-auto text-bfc-navy/50" />
                  <p className="text-[12.5px] font-bold text-text-secondary">
                    Belum ada gambar plakat QRIS
                  </p>
                  <p className="text-[11px]">
                    Unggah foto/screenshot QRIS resmi warung agar kasir bisa
                    menunjukkannya langsung saat offline.
                  </p>
                </div>
              )}
            </div>

            <input
              ref={qrisInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleUploadQris(e)}
              className="hidden"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={compressing}
                onClick={() => qrisInputRef.current?.click()}
              >
                <Upload className="w-4 h-4" />
                <span>
                  {compressing
                    ? 'Mengompres...'
                    : qrisPreviewSrc
                      ? 'Ganti Gambar QRIS'
                      : 'Upload Gambar QRIS'}
                </span>
              </Button>
              {qrisPreviewSrc && (
                <Button
                  type="button"
                  variant="soft"
                  aria-label="Hapus gambar QRIS"
                  onClick={() => {
                    setNewQrisBlob(null);
                    setRemoveQris(true);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </Card>

          {/* Rekening Bank Transfer */}
          <Card className="space-y-3">
            <h2 className="text-[13.5px] font-extrabold text-text-primary">
              Rekening Bank Transfer
            </h2>

            <div className="space-y-1">
              <label
                htmlFor="bank-name"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Nama Bank
              </label>
              <Input
                id="bank-name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Contoh: Bank BRI / BCA / Mandiri"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="bank-account"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Nomor Rekening
              </label>
              <Input
                id="bank-account"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="Contoh: 3142-01-024819-53-8"
                className="font-mono font-bold"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="bank-holder"
                className="block text-[12px] font-bold text-text-secondary"
              >
                Atas Nama Pemilik Rekening
              </label>
              <Input
                id="bank-holder"
                value={bankHolder}
                onChange={(e) => setBankHolder(e.target.value)}
                placeholder="Contoh: Hendra Wijaya (BFC)"
              />
            </div>
          </Card>

          <Button
            type="submit"
            variant="navy"
            className="w-full"
            disabled={saving || compressing}
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Pembayaran'}
          </Button>
        </>
      )}
    </form>
  );
};
