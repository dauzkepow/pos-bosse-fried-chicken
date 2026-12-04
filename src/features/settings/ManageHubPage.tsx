/**
 * Halaman Hub Kelola Khusus Owner (`src/features/settings/ManageHubPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 6.1, Bab 11, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Seluruh 4 sub-halaman administrasi Owner kini aktif: Katalog Produk & Paket,
 *   Pengaturan QRIS & Rekening, Info Warung & Struk 58mm, dan Kelola Akun User.
 * - Membaca ringkasan jumlah produk/kategori & status antrean lokal langsung dari
 *   IndexedDB, plus tombol cepat "Sinkronkan Data Master" jika ada perubahan yang
 *   dibuat Owner saat offline.
 */
import { useEffect, useState, type FC } from 'react';
import {
  ChevronRight,
  HardDrive,
  Lock,
  LogOut,
  Package,
  QrCode,
  Receipt,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, BfcLogoMark, Button, Card } from '@/components/atoms';
import {
  getAllCategoriesForOwner,
  getAllProductsWithBundlesForOwner,
} from '@/features/products/catalogService';
import { formatBytes } from '@/lib/storageHealth';
import { syncNow } from '@/services/sync';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNetworkStore } from '@/stores/useNetworkStore';

export const ManageHubPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const storageHealth = useAuthStore((s) => s.storageHealth);
  const refreshStorageHealth = useAuthStore((s) => s.refreshStorageHealth);
  const lockScreen = useAuthStore((s) => s.lockScreen);
  const logout = useAuthStore((s) => s.logout);
  const pendingSyncCount = useNetworkStore((s) => s.pendingSyncCount);

  const [catalogCounts, setCatalogCounts] = useState({ products: 27, categories: 4 });
  const [syncingMaster, setSyncingMaster] = useState(false);

  useEffect(() => {
    void refreshStorageHealth();
    (async () => {
      try {
        const [cats, prods] = await Promise.all([
          getAllCategoriesForOwner(),
          getAllProductsWithBundlesForOwner(),
        ]);
        setCatalogCounts({ products: prods.length, categories: cats.length });
      } catch {
        // Biarkan nilai default jika DB belum siap
      }
    })();
  }, [refreshStorageHealth]);

  const handleLock = () => {
    lockScreen();
    navigate('/pin');
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Sesi perangkat dihapus. Silakan login kembali.');
    navigate('/login', { replace: true });
  };

  const handleManualSyncMaster = async () => {
    setSyncingMaster(true);
    try {
      const res = await syncNow();
      if (res.syncedCount > 0) {
        toast.success(`${res.syncedCount} perubahan lokal berhasil disinkronkan.`);
      } else if (res.failedCount > 0) {
        toast.warning(`${res.failedCount} item gagal sinkron. Periksa koneksi internet.`);
      } else if (res.skippedReason === 'offline') {
        toast.error('Koneksi terputus. Sinkronisasi ditunda sampai internet kembali aktif.');
      } else {
        toast.info('Tidak ada antrean data yang dapat disinkronkan saat ini.');
      }
    } finally {
      setSyncingMaster(false);
    }
  };

  const menuItems = [
    {
      id: 'products',
      title: 'Katalog Produk & Paket',
      desc: `${catalogCounts.products} produk • ${catalogCounts.categories} kategori • Resep bundle & WebP`,
      icon: Package,
      onClick: () => navigate('/kelola/products'),
    },
    {
      id: 'payment',
      title: 'Pengaturan QRIS & Rekening',
      desc: 'Plakat QRIS offline cache & info bank transfer',
      icon: QrCode,
      onClick: () => navigate('/kelola/payment'),
    },
    {
      id: 'store',
      title: 'Info Warung & Struk 58mm',
      desc: 'Alamat, WA partai besar & live preview nota',
      icon: Receipt,
      onClick: () => navigate('/kelola/store'),
    },
    {
      id: 'users',
      title: 'Kelola Akun User (Kasir/Owner)',
      desc: 'Tambah, nonaktifkan, ubah role & reset status PIN',
      icon: Users,
      onClick: () => navigate('/kelola/users'),
    },
  ];

  const usagePercent = storageHealth?.usagePercent ?? 0;

  return (
    <div className="space-y-3 pb-6">
      {/* Header Mode Administrasi Owner */}
      <Card className="bg-bfc-navy text-white border-bfc-navy flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-white/75 font-semibold">
            Mode Administrasi Owner • {user?.full_name ?? 'Owner'}
          </p>
          <p className="text-[16px] font-extrabold truncate">
            BFC — Bosse Fried Chicken
          </p>
        </div>
        <BfcLogoMark size={38} />
      </Card>

      {/* Daftar Menu Pengelolaan Owner */}
      <Card className="p-0 overflow-hidden divide-y divide-bg-subtle">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="w-full p-3.5 flex items-center justify-between gap-3 text-left active:bg-bg-subtle cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-bg-canvas border border-border-base flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-bfc-navy" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-extrabold text-text-primary truncate">
                    {item.title}
                  </p>
                  <p className="text-[11.5px] text-text-secondary truncate mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />
            </button>
          );
        })}
      </Card>

      {/* Kartu Status Penyimpanan Perangkat (Real Navigator Storage Estimate) */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-bfc-navy" />
            <p className="text-[13px] font-extrabold text-text-primary">
              Status Penyimpanan Perangkat
            </p>
          </div>
          <Badge variant={storageHealth?.persisted ? 'success' : 'neutral'}>
            {storageHealth?.persisted ? 'Persistent Aktif' : 'Standar'}
          </Badge>
        </div>

        <div>
          <div className="flex justify-between text-[12px] mb-1">
            <span className="text-text-secondary">
              IndexedDB Lokal (Katalog + Antrean)
            </span>
            <span className="font-extrabold text-text-primary tabular-nums">
              {formatBytes(storageHealth?.usageBytes ?? 0)} ({usagePercent}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-bg-subtle overflow-hidden">
            <div
              className={`h-full rounded-full ${
                storageHealth?.isNearLimit ? 'bg-danger-fg' : 'bg-bfc-navy'
              }`}
              style={{ width: `${Math.max(usagePercent, 2)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-0.5 text-[11.5px] text-text-secondary">
          <span>Antrean sinkronisasi lokal:</span>
          <strong
            className={
              pendingSyncCount > 0 ? 'text-warning-fg' : 'text-success-fg'
            }
          >
            {pendingSyncCount} pending
          </strong>
        </div>

        {pendingSyncCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            disabled={syncingMaster}
            onClick={() => void handleManualSyncMaster()}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${syncingMaster ? 'animate-spin' : ''}`}
            />
            <span>
              {syncingMaster ? 'Menyinkronkan...' : 'Sinkronkan Data Master Sekarang'}
            </span>
          </Button>
        )}
      </Card>

      {/* Kontrol Sesi Perangkat */}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={handleLock}>
          <Lock className="w-4 h-4" />
          <span>Kunci Layar (PIN)</span>
        </Button>
        <Button variant="soft" onClick={() => void handleLogout()}>
          <LogOut className="w-4 h-4" />
          <span>Keluar Akun</span>
        </Button>
      </div>
    </div>
  );
};
