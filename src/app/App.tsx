/**
 * Komponen Root Aplikasi (`src/app/App.tsx`).
 * Menghubungkan AppProviders (Sonner, PWA, Network Listener) dengan AppRouter.
 */
import type { FC } from 'react';
import { AppProviders } from '@/app/providers';
import { AppRouter } from '@/app/router';

export const App: FC = () => {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
};
