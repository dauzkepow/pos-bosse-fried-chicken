/**
 * Bottom Sheet Form Produk & Komponen Resep Paket (`src/features/products/ProductFormSheet.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.2 & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Ketika Owner memilih file gambar dari galeri/kamera HP, `compressImageToWebP()`
 *    langsung dijalankan di client sehingga Owner langsung melihat ukuran hasil kompresi
 *    (misal `WebP • 48 KB`) sebelum menekan Simpan.
 * 2. Untuk produk bertipe `bundle`, daftar komponen disaring hanya ke produk satuan
 *    yang dilacak stoknya (`product_type === 'single' && is_track_stock`) agar Owner
 *    tidak keliru memilih Minuman atau Paket lain sebagai bahan baku paket.
 */
import { useEffect, useRef, useState, type ChangeEvent, type FC } from 'react';
import { Image as ImageIcon, Plus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Input } from '@/components/atoms';
import type { CategoryRecord, ProductType } from '@/db/types';
import {
  saveProductOfflineFirst,
  type BundleComponentInput,
} from '@/features/products/catalogService';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import { parseIDRInput } from '@/lib/currency';
import { compressImageToWebP } from '@/lib/imageCompressor';
import { formatBytes } from '@/lib/storageHealth';
import type { ProductWithBundle } from '@/services/dataAdapter/types';

export interface ProductFormSheetProps {
  open: boolean;
  editingProduct: ProductWithBundle | null;
  categories: CategoryRecord[];
  singleStockProducts: ProductWithBundle[];
  onClose: () => void;
  onSaved: (syncedToCloud: boolean) => void;
}

export const ProductFormSheet: FC<ProductFormSheetProps> = ({
  open,
  editingProduct,
  categories,
  singleStockProducts,
  onClose,
  onSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priceText, setPriceText] = useState('12000');
  const [productType, setProductType] = useState<ProductType>('single');
  const [isTrackStock, setIsTrackStock] = useState(true);
  const [resetOnClose, setResetOnClose] = useState(true);
  const [lowThresholdText, setLowThresholdText] = useState('3');
  const [bundleComponents, setBundleComponents] = useState<BundleComponentInput[]>([]);

  const [imageBlob, setImageBlob] = useState<Blob | null | undefined>(undefined);
  const [removeImage, setRemoveImage] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sinkronkan state form setiap kali sheet dibuka
  useEffect(() => {
    if (!open) return;

    if (editingProduct) {
      setName(editingProduct.name);
      setCategoryId(editingProduct.category_id);
      setPriceText(String(editingProduct.price));
      setProductType(editingProduct.product_type);
      setIsTrackStock(editingProduct.is_track_stock);
      setResetOnClose(editingProduct.reset_stock_on_close);
      setLowThresholdText(String(editingProduct.low_stock_threshold));
      setBundleComponents(
        editingProduct.bundle_items.length > 0
          ? editingProduct.bundle_items.map((b) => ({
              component_product_id: b.component_product_id,
              quantity: b.quantity,
            }))
          : singleStockProducts[0]
            ? [{ component_product_id: singleStockProducts[0].id, quantity: 1 }]
            : []
      );
      setImageBlob(undefined);
      setRemoveImage(false);
    } else {
      setName('');
      setCategoryId(categories[0]?.id ?? '');
      setPriceText('12000');
      setProductType('single');
      setIsTrackStock(true);
      setResetOnClose(true);
      setLowThresholdText('3');
      setBundleComponents(
        singleStockProducts.slice(0, 2).map((p) => ({
          component_product_id: p.id,
          quantity: 1,
        }))
      );
      setImageBlob(undefined);
      setRemoveImage(false);
    }
  }, [open, editingProduct, categories, singleStockProducts]);

  const previewBlob = removeImage
    ? null
    : imageBlob !== undefined
      ? imageBlob
      : editingProduct?.image_blob ?? null;
  const previewFallbackUrl = removeImage ? null : editingProduct?.image_url ?? null;
  const previewUrl = useBlobUrl(previewBlob, previewFallbackUrl);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    try {
      const result = await compressImageToWebP(file, {
        maxDimension: 512,
        maxBytes: 100 * 1024,
      });
      setImageBlob(result.blob);
      setRemoveImage(false);
      toast.success(
        `Foto dikompres ke WebP (${formatBytes(result.sizeBytes)}).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal memproses gambar.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleAddBundleRow = () => {
    const fallbackId = singleStockProducts[0]?.id ?? '';
    if (!fallbackId) return;
    setBundleComponents((prev) => [
      ...prev,
      { component_product_id: fallbackId, quantity: 1 },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveProductOfflineFirst({
        id: editingProduct?.id,
        category_id: categoryId,
        name,
        price: parseIDRInput(priceText),
        product_type: productType,
        is_track_stock: productType === 'bundle' ? true : isTrackStock,
        reset_stock_on_close: productType === 'bundle' ? true : resetOnClose,
        low_stock_threshold: Math.max(0, Number(lowThresholdText) || 3),
        imageBlob,
        removeImage,
        bundleItems: productType === 'bundle' ? bundleComponents : [],
      });
      onSaved(res.syncedToCloud);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan produk.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
      className="fixed inset-0 z-50 bg-black/50 flex flex-col justify-end items-center"
    >
      <div
        className="w-full max-w-[430px] bg-bg-surface rounded-t-2xl p-4 max-h-[90dvh] overflow-y-auto space-y-3.5"
        style={{ boxShadow: 'var(--shadow-sheet)' }}
      >
        {/* Header Sheet */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-extrabold text-text-primary">
            {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form produk"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-text-muted hover:bg-bg-subtle cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Upload & Kompresi Foto WebP */}
        <div className="bg-bg-canvas border border-dashed border-border-strong rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-12 h-12 rounded-lg bg-bg-surface border border-border-base flex items-center justify-center overflow-hidden shrink-0">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview foto produk"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-5 h-5 text-bfc-navy" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold text-text-primary truncate">
                Foto Menu (WebP &le; 100 KB)
              </p>
              {previewBlob ? (
                <p className="text-[11px] font-bold text-success-fg">
                  Tersimpan lokal • {formatBytes(previewBlob.size)}
                </p>
              ) : previewUrl ? (
                <p className="text-[11px] font-semibold text-text-secondary">
                  Foto cloud aktif
                </p>
              ) : (
                <p className="text-[11px] text-text-muted">
                  Opsional (JPG / PNG / WebP)
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={compressing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{compressing ? 'Kompres...' : 'Pilih'}</span>
            </Button>
            {previewUrl && (
              <button
                type="button"
                aria-label="Hapus foto produk"
                onClick={() => {
                  setImageBlob(null);
                  setRemoveImage(true);
                }}
                className="w-9 h-9 rounded-lg bg-danger-bg text-danger-fg flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Nama Produk */}
        <div className="space-y-1">
          <label
            htmlFor="prod-name"
            className="block text-[12px] font-bold text-text-secondary"
          >
            Nama Produk
          </label>
          <Input
            id="prod-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Kulit Crispy atau Dada Geprek + Nasi"
          />
        </div>

        {/* Kategori & Harga */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label
              htmlFor="prod-cat"
              className="block text-[12px] font-bold text-text-secondary"
            >
              Kategori
            </label>
            <select
              id="prod-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-lg border border-border-strong bg-bg-surface text-[13.5px] font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-bfc-navy"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="prod-price"
              className="block text-[12px] font-bold text-text-secondary"
            >
              Harga (Rp)
            </label>
            <Input
              id="prod-price"
              inputMode="numeric"
              value={priceText}
              onChange={(e) =>
                setPriceText(e.target.value.replace(/\D/g, ''))
              }
              className="font-bold tabular-nums"
              placeholder="12000"
            />
          </div>
        </div>

        {/* Pilihan Tipe Produk */}
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'single', label: 'Produk Satuan' },
              { id: 'bundle', label: 'Paket / Bundle' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setProductType(opt.id)}
              className={`min-h-[44px] rounded-lg text-[13px] font-bold border cursor-pointer ${
                productType === opt.id
                  ? 'bg-bfc-navy text-white border-bfc-navy'
                  : 'bg-bg-canvas text-text-secondary border-border-base'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Pengaturan Komponen Paket vs Aturan Stok Satuan */}
        {productType === 'bundle' ? (
          <div className="bg-bfc-red-soft border border-bfc-red/30 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-extrabold text-bfc-red-dark">
                Resep Pemotongan Stok Otomatis
              </p>
              <Badge variant="redSoft">Bundle</Badge>
            </div>

            <div className="space-y-2">
              {bundleComponents.map((comp, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    aria-label={`Komponen paket ${idx + 1}`}
                    value={comp.component_product_id}
                    onChange={(e) =>
                      setBundleComponents((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, component_product_id: e.target.value }
                            : row
                        )
                      )
                    }
                    className="flex-1 min-h-[44px] px-2.5 rounded-lg border border-border-base bg-bg-surface text-[13px] font-semibold text-text-primary"
                  >
                    {singleStockProducts.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={1}
                    aria-label={`Jumlah komponen ${idx + 1}`}
                    value={comp.quantity}
                    onChange={(e) =>
                      setBundleComponents((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                quantity: Math.max(1, Number(e.target.value) || 1),
                              }
                            : row
                        )
                      )
                    }
                    className="w-16 min-h-[44px] px-2 rounded-lg border border-border-base bg-bg-surface text-center text-[13.5px] font-extrabold tabular-nums"
                  />

                  {bundleComponents.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus komponen ${idx + 1}`}
                      onClick={() =>
                        setBundleComponents((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="w-10 h-10 rounded-lg bg-bg-surface border border-border-base text-danger-fg flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={handleAddBundleRow}
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Komponen Resep</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between bg-bg-canvas border border-border-base rounded-lg px-3 py-2.5">
              <div>
                <p className="text-[12.5px] font-bold text-text-primary">
                  Lacak Stok Etalase
                </p>
                <p className="text-[11px] text-text-muted">
                  Matikan untuk minuman / item selalu tersedia
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTrackStock((v) => !v)}
                className={`min-h-[36px] px-3 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                  isTrackStock
                    ? 'bg-bfc-navy text-white'
                    : 'bg-info-bg text-info-fg'
                }`}
              >
                {isTrackStock ? 'Ya (Lacak)' : 'Selalu Tersedia'}
              </button>
            </div>

            {isTrackStock && (
              <>
                <div className="flex items-center justify-between bg-bg-canvas border border-border-base rounded-lg px-3 py-2.5">
                  <div>
                    <p className="text-[12.5px] font-bold text-text-primary">
                      Reset ke 0 saat Tutup Hari (21.00)
                    </p>
                    <p className="text-[11px] text-text-muted">
                      Ayam/nasi di-reset, saus cup 25ml carry-over
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetOnClose((v) => !v)}
                    className={`min-h-[36px] px-3 rounded-lg text-[11.5px] font-bold cursor-pointer ${
                      resetOnClose
                        ? 'bg-bfc-navy text-white'
                        : 'bg-info-bg text-info-fg'
                    }`}
                  >
                    {resetOnClose ? 'Reset 21.00' : 'Carry-Over'}
                  </button>
                </div>

                <div className="flex items-center justify-between bg-bg-canvas border border-border-base rounded-lg px-3 py-2">
                  <label
                    htmlFor="low-threshold"
                    className="text-[12.5px] font-bold text-text-primary"
                  >
                    Batas Alert &ldquo;Segera Goreng!&rdquo;
                  </label>
                  <input
                    id="low-threshold"
                    type="number"
                    min={0}
                    value={lowThresholdText}
                    onChange={(e) => setLowThresholdText(e.target.value)}
                    className="w-16 min-h-[38px] px-2 rounded-lg border border-border-strong bg-bg-surface text-center font-bold tabular-nums"
                  />
                </div>
              </>
            )}
          </div>
        )}

        <Button
          variant="primary"
          className="w-full"
          disabled={saving || compressing}
          onClick={() => void handleSave()}
        >
          {saving ? 'Menyimpan...' : 'Simpan Produk'}
        </Button>
      </div>
    </div>
  );
};
