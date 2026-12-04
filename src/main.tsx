/**
 * Entry Point Utama Aplikasi POS BFC (Bosse Fried Chicken).
 *
 * Hal penting di file ini (Arsitektur Offline-First):
 * - Font `Plus Jakarta Sans` dan `JetBrains Mono` di-import langsung dari paket `@fontsource`
 *   lokal (bukan CDN Google Fonts), sehingga Vite membungkus file `.woff2` ke dalam folder `dist/`
 *   dan Service Worker Workbox menyimpannya di cache HP. Saat Airplane Mode aktif, font tetap tajam!
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Font lokal offline untuk tipografi UI & struk thermal 58mm
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';

import './index.css';
import { App } from '@/app/App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemen #root tidak ditemukan pada index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
