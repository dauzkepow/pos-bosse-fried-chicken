/**
 * Mock untuk modul virtual `virtual:pwa-register/react` khusus lingkungan Vitest.
 * Di Vite build/preview nyata, modul ini disediakan otomatis oleh `vite-plugin-pwa`.
 */
import { useState } from 'react';

export function useRegisterSW() {
  const offlineReady = useState(false);
  const needRefresh = useState(false);

  return {
    offlineReady,
    needRefresh,
    updateServiceWorker: async () => {},
  };
}
