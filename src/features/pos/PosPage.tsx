/**
 * Halaman Kasir POS Produksi (`src/features/pos/PosPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.3, Bab 3.5 & `2-ui-ux-spec.md` Screen 4.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Katalog kategori, produk, resep paket, dan pengaturan warung dipantau secara reaktif
 *   memakai `useLiveQuery` dari `dexie-react-hooks`. Begitu Owner mengubah harga/stok
 *   atau transaksi baru selesai, tampilan langsung ter-update otomatis tanpa reload.
 * - Setiap render menghitung `reservedMap = calculateReservedComponents(cartItems, productsById)`
 *   secara langsung di memori sehingga kartu produk satuan (`Dada`) dan produk paket
 *   (`Dada Original + Nasi`, `Dada Geprek + Nasi`) selalu sinkron dalam hitungan milidetik.
 * - Sticky Cart Bar mengambang di bagian bawah `<main>` agar selalu mudah dijangkau
 *   jempol kanan/kiri tanpa menutupi `BottomNav`.
 */
import { useMemo, useState, type FC } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ShoppingBag, ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Card, CurrencyText } from '@/components/atoms';
import { ProductCard, SearchBar } from '@/components/molecules';
import { db } from '@/db/database';
import type { StoreSettingsRecord } from '@/db/types';
import { CartPaymentSheet } from '@/features/pos/CartPaymentSheet';
import {
  calculateReservedComponents,
  getEffectiveProductAvailability,
} from '@/features/pos/stockReservation';
import { cn } from '@/lib/cn';
import type { ProductWithBundle } from '@/services/dataAdapter/types';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCartStore } from '@/stores/useCartStore';
import { useCashSessionStore } from '@/stores/useCashSessionStore';

const FALLBACK_STORE_SETTINGS: StoreSettingsRecord = {
  id: 'default',
  store_name: 'BFC - Bosse Fried Chicken',
  store_address: 'Warung Ayam Goreng BFC',
  wa_contact: '0851-7851-8256',
  logo_url: null,
  logo_blob: null,
  qris_image_url: null,
  qris_image_blob: null,
  bank_name: null,
  bank_account_number: null,
  bank_account_holder: null,
  receipt_header: null,
  receipt_footer: 'Terima kasih telah berbelanja di Bosse Fried Chicken!',
  updated_by: null,
  updated_at: '',
  sync_status: 'synced',
};

export const PosPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const activeSession = useCashSessionStore((s) => s.activeSession);

  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);

  // Pantau data katalog & pengaturan secara reaktif dari IndexedDB lokal
  const categories = useLiveQuery(
    async () => {
      const list = await db.categories.orderBy('sort_order').toArray();
      return list.filter((c) => c.is_active);
    },
    [],
    []
  );

  const productsWithBundles = useLiveQuery(
    async (): Promise<ProductWithBundle[]> => {
      const [products, bundleItems] = await Promise.all([
        db.products.toArray(),
        db.product_bundle_items.toArray(),
      ]);

      const bundleMap = new Map<string, typeof bundleItems>();
      for (const bi of bundleItems) {
        const arr = bundleMap.get(bi.bundle_product_id) ?? [];
        arr.push(bi);
        bundleMap.set(bi.bundle_product_id, arr);
      }

      return products
        .filter((p) => p.is_active)
        .sort((a, b) => a.name.localeCompare(b.name, 'id'))
        .map((p) => ({
          ...p,
          bundle_items: bundleMap.get(p.id) ?? [],
        }));
    },
    [],
    [] as ProductWithBundle[]
  );

  const storeSettingsList = useLiveQuery(() => db.store_settings.toArray(), [], []);
  const storeSettings = storeSettingsList[0] ?? FALLBACK_STORE_SETTINGS;

  const productsById = useMemo(
    () => new Map(productsWithBundles.map((p) => [p.id, p])),
    [productsWithBundles]
  );

  // Hitung reservasi stok komponen dari seluruh isi keranjang aktif secara real-time
  const reservedMap = useMemo(
    () => calculateReservedComponents(cartItems, productsById),
    [cartItems, productsById]
  );

  const cartQtyByProduct = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of cartItems) {
      counts.set(item.productId, (counts.get(item.productId) ?? 0) + item.quantity);
    }
    return counts;
  }, [cartItems]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return productsWithBundles.filter((p) => {
      const matchCat =
        selectedCategoryId === 'all' || p.category_id === selectedCategoryId;
      const matchQuery = !q || p.name.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [productsWithBundles, selectedCategoryId, searchQuery]);

  const totalCartItems = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalCartAmount = cartItems.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  const handleSelectProduct = (product: ProductWithBundle) => {
    const result = addItem(product, productsById);
    if (!result.ok && result.reason) {
      toast.warning(result.reason);
    }
  };

  // Pengaman tambahan jika Kasir/Owner membuka POS tanpa sesi kas aktif
  if (!activeSession) {
    return (
      <Card className="space-y-3 text-center py-6">
        <ShoppingBag className="w-8 h-8 text-bfc-navy mx-auto" />
        <div className="space-y-1">
          <h1 className="text-[16px] font-extrabold text-text-primary">
            Sesi Kasir Belum Dibuka
          </h1>
          <p className="text-[12.5px] text-text-secondary">
            Buka kasir pagi terlebih dahulu untuk mencatat modal kembalian &amp; stok awal.
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate('/buka-kasir')}>
          Buka Kasir Sekarang
        </Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col min-h-full space-y-3 pb-2">
      {/* Pencarian Cepat Menu */}
      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Cari dada, tepong, paket geprek..."
      />

      {/* 4 Tab Kategori + Semua (Scroll Horizontal) */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="tablist"
        aria-label="Kategori Menu BFC"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategoryId === 'all'}
          onClick={() => setSelectedCategoryId('all')}
          className={cn(
            'min-h-[38px] px-3.5 rounded-full text-[12px] font-extrabold border whitespace-nowrap shrink-0 cursor-pointer transition-colors',
            selectedCategoryId === 'all'
              ? 'bg-bfc-red text-white border-bfc-red'
              : 'bg-bg-surface text-text-secondary border-border-base'
          )}
        >
          Semua ({productsWithBundles.length})
        </button>

        {categories.map((cat) => {
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategoryId(cat.id)}
              className={cn(
                'min-h-[38px] px-3.5 rounded-full text-[12px] font-extrabold border whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                active
                  ? 'bg-bfc-red text-white border-bfc-red'
                  : 'bg-bg-surface text-text-secondary border-border-base'
              )}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Grid 2 Kolom Kartu Produk */}
      {filteredProducts.length === 0 ? (
        <Card className="py-10 text-center space-y-1">
          <p className="text-[13.5px] font-bold text-text-primary">
            Menu tidak ditemukan
          </p>
          <p className="text-[12px] text-text-secondary">
            Ubah kata kunci pencarian atau pilih tab kategori lain.
          </p>
        </Card>
      ) : (
        <div
          className={cn(
            'grid grid-cols-2 gap-2.5',
            totalCartItems > 0 ? 'pb-20' : 'pb-4'
          )}
        >
          {filteredProducts.map((product) => {
            const availability = getEffectiveProductAvailability(
              product,
              productsById,
              reservedMap
            );
            return (
              <ProductCard
                key={product.id}
                product={product}
                availability={availability}
                inCartQty={cartQtyByProduct.get(product.id) ?? 0}
                onSelect={handleSelectProduct}
              />
            );
          })}
        </div>
      )}

      {/* Sticky Cart Bar Mengambang di Atas BottomNav */}
      {totalCartItems > 0 && (
        <div className="sticky bottom-1 z-10 pt-1">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Buka keranjang pembayaran"
            className="w-full min-h-[54px] px-4 rounded-xl bg-bfc-red hover:bg-bfc-red-dark text-white shadow-[var(--shadow-float)] flex items-center justify-between gap-3 transition-transform active:scale-[0.99] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center relative">
                <ShoppingCart className="w-4 h-4" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-bfc-gold text-text-primary text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                  {totalCartItems}
                </span>
              </div>
              <div className="text-left">
                <p className="text-[11px] text-white/85 font-semibold leading-none">
                  {totalCartItems} item di keranjang
                </p>
                <CurrencyText
                  amount={totalCartAmount}
                  className="text-[15.5px] font-extrabold text-white leading-tight mt-0.5 block"
                />
              </div>
            </div>

            <span className="px-3 py-1.5 rounded-lg bg-white text-bfc-red text-[12.5px] font-extrabold shrink-0">
              Bayar &rarr;
            </span>
          </button>
        </div>
      )}

      {/* Bottom Sheet Keranjang, Pembayaran (Cash/QRIS/Transfer), & Struk */}
      <CartPaymentSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        productsById={productsById}
        storeSettings={storeSettings}
        sessionId={activeSession.id}
        cashierId={user?.user_id ?? activeSession.opened_by}
        cashierName={user?.full_name ?? 'Kasir BFC'}
      />
    </div>
  );
};
