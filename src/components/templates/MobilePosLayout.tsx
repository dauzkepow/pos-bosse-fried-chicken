/**
 * Template: MobilePosLayout
 *
 * Kerangka utama halaman operasional Kasir (`1-prd.md` Bab 5.2 & `2-ui-ux-spec.md`):
 * - Menggunakan tinggi layar penuh `100dvh` agar stabil di Chrome Android saat address bar muncul/sembunyi.
 * - Lebar penuh di layar HP (`w-full`), serta terpusat rapi (`max-w-[430px]`) jika dibuka di layar besar.
 * - Tanpa bezel mock HP maupun bar Prototype Inspector.
 */
import type { FC, ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { BottomNav } from '@/components/organisms/BottomNav';
import { TopBar } from '@/components/organisms/TopBar';
import { useUiStore } from '@/stores/useUiStore';

export interface MobilePosLayoutProps {
  /** Opsional untuk kebutuhan unit testing langsung tanpa React Router Outlet */
  children?: ReactNode;
}

export const MobilePosLayout: FC<MobilePosLayoutProps> = ({ children }) => {
  const lowStockAlertCount = useUiStore((s) => s.lowStockAlertCount);

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full max-w-[430px] mx-auto bg-bg-canvas flex flex-col overflow-hidden sm:border-x sm:border-border-base">
      <TopBar roleOverride="kasir" />
      <main className="flex-1 overflow-y-auto px-3 py-3">
        {children ?? <Outlet />}
      </main>
      <BottomNav mode="kasir" lowStockCount={lowStockAlertCount} />
    </div>
  );
};
