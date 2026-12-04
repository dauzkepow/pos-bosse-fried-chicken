/**
 * Organism: BottomNav
 *
 * Bilah navigasi bawah zona jempol setinggi minimal `60px` + `env(safe-area-inset-bottom)`
 * agar nyaman dioperasikan satu tangan pada layar HP Android (`360px - 430px`).
 *
 * Menampilkan 4 tab utama sesuai role:
 * - Mode `kasir`: Kasir (`/pos`), Stok & Kas (`/stok` + badge stok <= 3), Riwayat (`/riwayat`), Tutup Hari (`/tutup-hari`).
 * - Mode `owner`: Dashboard (`/dashboard`), Kasir (`/pos`), Riwayat (`/riwayat`), Kelola (`/kelola`).
 */
import type { FC } from 'react';
import { NavLink } from 'react-router-dom';
import {
  History,
  LayoutDashboard,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import type { UserRole } from '@/stores/useUiStore';

export interface BottomNavProps {
  mode: UserRole;
  /** Jumlah item ayam yang stoknya <= 3 untuk badge kuning peringatan di tab Stok & Kas */
  lowStockCount?: number;
}

interface NavItemConfig {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export const BottomNav: FC<BottomNavProps> = ({ mode, lowStockCount = 0 }) => {
  const items: NavItemConfig[] =
    mode === 'kasir'
      ? [
          { to: '/pos', label: 'Kasir', icon: ShoppingBag },
          {
            to: '/stok',
            label: 'Stok & Kas',
            icon: Package,
            badge: lowStockCount > 0 ? lowStockCount : undefined,
          },
          { to: '/riwayat', label: 'Riwayat', icon: History },
          { to: '/tutup-hari', label: 'Tutup Hari', icon: Moon },
        ]
      : [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/pos', label: 'Kasir', icon: ShoppingBag },
          { to: '/riwayat', label: 'Riwayat', icon: History },
          { to: '/kelola', label: 'Kelola', icon: Settings },
        ];

  return (
    <nav
      aria-label="Navigasi Utama"
      className="no-print min-h-[60px] pb-[env(safe-area-inset-bottom)] bg-bg-surface border-t border-border-base grid grid-cols-4 shrink-0 z-20"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'relative min-h-[60px] flex flex-col items-center justify-center gap-0.5 transition-colors select-none',
                isActive ? 'text-bfc-red' : 'text-text-muted hover:text-text-secondary'
              )
            }
          >
            {({ isActive }) => (
              <>
                {/* Garis penanda aktif Merah BFC di tepi atas tab */}
                {isActive && (
                  <span className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b bg-bfc-red" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-bfc-gold text-text-primary text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold leading-tight">{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
};
