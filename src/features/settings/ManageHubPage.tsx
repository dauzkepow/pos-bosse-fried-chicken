/**
 * Halaman Hub Kelola Khusus Owner (`src/features/settings/ManageHubPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 6.1, Bab 11, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Menjadi pusat navigasi administrasi Owner agar menu bawah tetap ringkas (4 tab).
 * - Kartu "Status Penyimpanan Perangkat" langsung memanggil `checkStorageHealth()`
 *   nyata untuk memantau kuota IndexedDB dan persentase terpakai (PRD Bab 11.4).
 * - Menyediakan aksi cepat "Kunci Layar (PIN)" tanpa membuang sesi offline dan
 *   "Keluar dari Perangkat" untuk berpindah akun di HP yang sama.
 */
import { useEffect, type FC } from 'react';
import {
  ChevronRight,
  HardDrive,
  Lock,
  LogOut,
  Package,
  QrCode,
  Receipt,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, BfcLogoMark, Button, Card } from '@/components/atoms';
import { formatBytes } from '@/lib/storageHealth';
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

  useEffect(() => {
    void refreshStorageHealth();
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

  const menuItems = [
    {
      id: 'users',
      title: 'Kelola Akun User (Kasir/Owner)',
      desc: 'Tambah, nonaktifkan, ubah role & reset status PIN (Aktif Phase 3)',
      icon: Users,
      ready: true,
      onClick: () => navigate('/kelola/users'),
    },
    {
      id: 'products',
      title: 'Katalog Produk & Paket',
      desc: 'CRUD 27 menu, resep paket, & kompresi foto WebP (Phase 4)',
      icon: Package,
      ready: false,
      onClick: () =>
        toast.info('Katalog Produk & Resep Paket akan diaktifkan di Phase 4.'),
    },
    {
      id: 'payment',
      title: 'Pengaturan QRIS & Rekening',
      desc: 'Upload plakat QRIS statis & rekening bank transfer (Phase 4)',
      icon: QrCode,
      ready: false,
      onClick: () =>
        toast.info('Pengaturan QRIS & Rekening akan diaktifkan di Phase 4.'),
    },
    {
      id: 'store',
      title: 'Info Warung & Struk 58mm',
      desc: 'Alamat, WA 0851-7851-8256, & header/footer nota (Phase 4)',
      icon: Receipt,
      ready: false,
      onClick: () =>
        toast.info('Pengaturan Info Warung & Struk akan diaktifkan di Phase 4.'),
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
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-extrabold text-text-primary truncate">
                      {item.title}
                    </p>
                    {item.ready && <Badge variant="success">Aktif</Badge>}
                  </div>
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
