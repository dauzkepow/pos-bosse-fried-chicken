/**
 * Halaman Kelola Katalog Produk, Kategori, & Resep Paket (`src/features/products/ProductCatalogPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-02, Bab 3.2, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Seluruh operasi tambah/edit/nonaktifkan produk & kategori membaca & menulis
 *   langsung ke IndexedDB lokal terlebih dahulu (`catalogService`), sehingga Owner
 *   tetap bisa mengedit harga atau menambah menu baru saat sinyal di warung putus,
 *   lalu status `Pending Sync` ditandai jelas pada kartu item sampai tersinkron.
 */
import { useCallback, useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import {
  ArrowLeft,
  Edit3,
  Image as ImageIcon,
  Layers,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CurrencyText, Input } from '@/components/atoms';
import { SearchBar } from '@/components/molecules';
import type { CategoryRecord } from '@/db/types';
import {
  getAllCategoriesForOwner,
  getAllProductsWithBundlesForOwner,
  saveCategoryOfflineFirst,
  toggleCategoryActiveOfflineFirst,
  toggleProductActiveOfflineFirst,
} from '@/features/products/catalogService';
import { ProductFormSheet } from '@/features/products/ProductFormSheet';
import { useBlobUrl } from '@/hooks/useBlobUrl';
import type { ProductWithBundle } from '@/services/dataAdapter/types';

/** Sub-komponen thumbnail produk agar pemanggilan hook `useBlobUrl` aman per baris. */
const ProductThumb: FC<{ product: ProductWithBundle }> = ({ product }) => {
  const src = useBlobUrl(product.image_blob, product.image_url);
  return (
    <div className="w-11 h-11 rounded-lg bg-bg-canvas border border-border-base flex items-center justify-center overflow-hidden shrink-0">
      {src ? (
        <img src={src} alt={product.name} className="w-full h-full object-cover" />
      ) : (
        <ImageIcon className="w-5 h-5 text-text-muted" />
      )}
    </div>
  );
};

export const ProductCatalogPage: FC = () => {
  const navigate = useNavigate();

  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [products, setProducts] = useState<ProductWithBundle[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');

  // State modal sheet produk
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<ProductWithBundle | null>(null);

  // State form tambah/edit kategori
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatOrder, setEditCatOrder] = useState('1');

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, prods] = await Promise.all([
        getAllCategoriesForOwner(),
        getAllProductsWithBundlesForOwner(),
      ]);
      setCategories(cats);
      setProducts(prods);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const singleStockProducts = useMemo(
    () =>
      products.filter((p) => p.product_type === 'single' && p.is_track_stock),
    [products]
  );

  const productNameById = useMemo(
    () => new Map(products.map((p) => [p.id, p.name])),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category_id !== catFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, catFilter, search]);

  const handleToggleProduct = async (prod: ProductWithBundle) => {
    try {
      const res = await toggleProductActiveOfflineFirst(prod.id, !prod.is_active);
      await loadCatalog();
      toast.success(
        `${res.product.name} ${res.product.is_active ? 'diaktifkan' : 'dinonaktifkan'}${
          res.syncedToCloud ? '' : ' (Pending Sync)'
        }.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengubah status produk.'
      );
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await saveCategoryOfflineFirst({
        name: newCatName,
        sort_order: categories.length + 1,
      });
      setNewCatName('');
      await loadCatalog();
      toast.success(
        `Kategori "${res.record.name}" ditambahkan${
          res.syncedToCloud ? '' : ' (Tersimpan lokal, Pending Sync)'
        }.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menambah kategori.'
      );
    }
  };

  const handleSaveEditCategory = async (cat: CategoryRecord) => {
    try {
      await saveCategoryOfflineFirst({
        id: cat.id,
        name: editCatName,
        sort_order: Number(editCatOrder) || cat.sort_order,
        is_active: cat.is_active,
      });
      setEditingCatId(null);
      await loadCatalog();
      toast.success('Kategori diperbarui.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan kategori.'
      );
    }
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/kelola')}
            aria-label="Kembali ke menu Kelola"
            className="w-11 h-11 rounded-lg bg-bg-surface border border-border-base flex items-center justify-center text-text-primary shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[16px] font-extrabold text-text-primary truncate">
              Katalog Produk &amp; Paket
            </h1>
            <p className="text-[11.5px] text-text-secondary truncate">
              {products.length} produk • {categories.length} kategori • Offline Ready
            </p>
          </div>
        </div>

        {tab === 'products' && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setEditingProduct(null);
              setSheetOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Produk</span>
          </Button>
        )}
      </div>

      {/* Segmented Tab: Produk vs Kategori */}
      <div className="grid grid-cols-2 gap-1.5 bg-bg-subtle p-1 rounded-xl border border-border-base">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`min-h-[42px] rounded-lg text-[13px] font-extrabold cursor-pointer ${
            tab === 'products'
              ? 'bg-bg-surface text-bfc-navy border border-border-base'
              : 'text-text-secondary'
          }`}
        >
          Produk ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`min-h-[42px] rounded-lg text-[13px] font-extrabold cursor-pointer ${
            tab === 'categories'
              ? 'bg-bg-surface text-bfc-navy border border-border-base'
              : 'text-text-secondary'
          }`}
        >
          Kategori ({categories.length})
        </button>
      </div>

      {tab === 'products' ? (
        <div className="space-y-2.5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Cari nama menu atau paket..."
          />

          {/* Filter Kategori Horizontal */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`min-h-[36px] px-3 rounded-full text-[12px] font-bold whitespace-nowrap border cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-bfc-navy text-white border-bfc-navy'
                  : 'bg-bg-surface text-text-secondary border-border-base'
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCatFilter(cat.id)}
                className={`min-h-[36px] px-3 rounded-full text-[12px] font-bold whitespace-nowrap border cursor-pointer ${
                  catFilter === cat.id
                    ? 'bg-bfc-navy text-white border-bfc-navy'
                    : 'bg-bg-surface text-text-secondary border-border-base'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {loading ? (
            <Card className="text-center text-[13px] text-text-secondary">
              Memuat katalog produk...
            </Card>
          ) : filteredProducts.length === 0 ? (
            <Card className="text-center space-y-2">
              <p className="text-[13px] text-text-muted font-medium">
                Produk tidak ditemukan.
              </p>
              {search && (
                <Button size="sm" variant="outline" onClick={() => setSearch('')}>
                  Reset Pencarian
                </Button>
              )}
            </Card>
          ) : (
            <div className="space-y-2">
              {filteredProducts.map((p) => {
                const recipeSummary =
                  p.product_type === 'bundle'
                    ? p.bundle_items
                        .map(
                          (b) =>
                            `${b.quantity}x ${productNameById.get(b.component_product_id) ?? 'Komponen'}`
                        )
                        .join(' + ')
                    : null;

                return (
                  <Card
                    key={p.id}
                    className={`p-2.5 flex items-center justify-between gap-2.5 ${
                      !p.is_active ? 'opacity-65 bg-bg-subtle' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <ProductThumb product={p} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-[13.5px] font-extrabold text-text-primary truncate">
                            {p.name}
                          </p>
                          <Badge
                            variant={
                              p.product_type === 'bundle' ? 'redSoft' : 'neutral'
                            }
                          >
                            {p.product_type === 'bundle' ? 'PAKET' : 'SATUAN'}
                          </Badge>
                          {p.sync_status === 'pending' && (
                            <Badge variant="warning">Pending</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <CurrencyText
                            amount={p.price}
                            className="text-[13px] text-bfc-navy"
                          />
                          {recipeSummary ? (
                            <span className="text-[11px] text-text-secondary truncate">
                              • {recipeSummary}
                            </span>
                          ) : !p.is_track_stock ? (
                            <span className="text-[11px] text-info-fg font-semibold">
                              • Non-Stok
                            </span>
                          ) : !p.reset_stock_on_close ? (
                            <span className="text-[11px] text-info-fg font-semibold">
                              • Carry-Over
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${p.name}`}
                        onClick={() => {
                          setEditingProduct(p);
                          setSheetOpen(true);
                        }}
                        className="w-10 h-10 rounded-lg bg-bg-canvas border border-border-base flex items-center justify-center text-text-primary cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleProduct(p)}
                        className={`min-h-[40px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          p.is_active
                            ? 'bg-success-bg text-success-fg border-success-fg/30'
                            : 'bg-bg-subtle text-text-muted border-border-base'
                        }`}
                      >
                        {p.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <Card className="p-0 overflow-hidden divide-y divide-bg-subtle">
            {categories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              return (
                <div key={cat.id} className="p-3 space-y-2">
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Input
                          value={editCatName}
                          onChange={(e) => setEditCatName(e.target.value)}
                          placeholder="Nama kategori"
                          className="flex-1"
                        />
                        <Input
                          type="number"
                          min={1}
                          value={editCatOrder}
                          onChange={(e) => setEditCatOrder(e.target.value)}
                          className="w-20 text-center tabular-nums"
                          aria-label="Urutan kategori"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="navy"
                          className="flex-1"
                          onClick={() => void handleSaveEditCategory(cat)}
                        >
                          Simpan
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCatId(null)}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers className="w-4 h-4 text-bfc-navy shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-[13.5px] font-extrabold text-text-primary truncate">
                              {cat.name}
                            </p>
                            {cat.sync_status === 'pending' && (
                              <Badge variant="warning">Pending</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-text-muted tabular-nums">
                            Urutan tampil: #{cat.sort_order}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit kategori ${cat.name}`}
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditCatName(cat.name);
                            setEditCatOrder(String(cat.sort_order));
                          }}
                          className="w-9 h-9 rounded-lg bg-bg-canvas border border-border-base flex items-center justify-center cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleCategoryActiveOfflineFirst(
                              cat.id,
                              !cat.is_active
                            );
                            await loadCatalog();
                          }}
                          className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            cat.is_active
                              ? 'bg-success-bg text-success-fg border-success-fg/30'
                              : 'bg-bg-subtle text-text-muted border-border-base'
                          }`}
                        >
                          {cat.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </Card>

          {/* Form Tambah Kategori */}
          <Card>
            <form onSubmit={handleCreateCategory} className="space-y-2.5">
              <h2 className="text-[13.5px] font-extrabold text-text-primary">
                Tambah Kategori Baru
              </h2>
              <Input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Misal: Tambahan / Cemilan"
              />
              <Button type="submit" variant="primary" className="w-full">
                <Plus className="w-4 h-4" />
                <span>+ Tambah Kategori</span>
              </Button>
            </form>
          </Card>
        </div>
      )}

      <ProductFormSheet
        open={sheetOpen}
        editingProduct={editingProduct}
        categories={categories}
        singleStockProducts={singleStockProducts}
        onClose={() => setSheetOpen(false)}
        onSaved={(synced) => {
          setSheetOpen(false);
          void loadCatalog();
          toast.success(
            synced
              ? 'Produk tersimpan & tersinkron ke Supabase!'
              : 'Produk tersimpan lokal di HP (Pending Sync).'
          );
        }}
      />
    </div>
  );
};
