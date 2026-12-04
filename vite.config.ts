/**
 * Konfigurasi Vite & PWA Offline-First untuk POS Bosse Fried Chicken (BFC).
 *
 * Peran file ini:
 * 1. Mengaktifkan compiler React + Tailwind CSS v4 (via @tailwindcss/vite).
 * 2. Menyiapkan path alias '@' -> './src' agar import antar modul rapi.
 * 3. Mengonfigurasi Service Worker & Web App Manifest lewat vite-plugin-pwa
 *    agar aplikasi dapat diinstal di HP Android dan tetap terbuka saat Airplane Mode.
 */
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    // Plugin resmi React (mendukung React 19 JSX transform)
    react(),

    // Plugin Tailwind CSS v4 (membaca konfigurasi @theme langsung dari src/index.css)
    tailwindcss(),

    // Konfigurasi PWA Offline-First menggunakan Workbox
    VitePWA({
      // Gunakan mode 'prompt' agar aplikasi TIDAK me-reload paksa secara mendadak
      // ketika kasir sedang melayani pembeli. Update baru diterapkan saat kasir klik "Perbarui".
      registerType: 'prompt',

      // Aset statis tambahan di folder public/ yang wajib di-precache untuk mode offline
      includeAssets: [
        'favicon.svg',
        'icons/apple-touch-icon-180x180.png',
        'icons/pwa-192x192.png',
        'icons/pwa-512x512.png',
        'icons/pwa-maskable-512x512.png',
      ],

      // Web App Manifest agar Chrome Android mengenali aplikasi sebagai PWA installable
      manifest: {
        name: 'POS BFC - Bosse Fried Chicken',
        short_name: 'POS BFC',
        description:
          'Aplikasi Kasir Point of Sales Offline-First untuk Warung Bosse Fried Chicken (BFC)',
        lang: 'id',
        start_url: '/',
        scope: '/',
        // 'standalone' menghilangkan bilah URL browser sehingga terasa seperti aplikasi native
        display: 'standalone',
        // Mengunci orientasi potret sesuai ergonomi satu tangan HP kasir (360px - 430px)
        orientation: 'portrait',
        theme_color: '#1B2B4B',
        background_color: '#F7F5F0',
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },

      // Aturan caching Workbox untuk Offline App Shell
      workbox: {
        // Semua file hasil build termasuk font offline (.woff, .woff2) ikut di-cache lokal
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        // Saat halaman SPA di-refresh dalam kondisi offline, kembalikan index.html dari cache
        navigateFallback: '/index.html',
        // Bersihkan cache versi lama secara otomatis agar memori HP Android tidak membengkak
        cleanupOutdatedCaches: true,
      },

      // Nonaktifkan SW di dev server agar HMR tetap cepat; uji PWA lewat `npm run build && npm run preview`
      devOptions: {
        enabled: false,
      },
    }),
  ],

  resolve: {
    alias: {
      // Memungkinkan import seperti `import { formatIDR } from '@/lib/currency'`
      '@': path.resolve(__dirname, './src'),
    },
  },

  build: {
    rollupOptions: {
      output: {
        /**
         * Memisahkan pustaka laporan berat (`xlsx` dan `jspdf`) ke dalam chunk lazy terpisah
         * agar bundel inti Kasir POS tetap sangat ringan saat dibuka di HP kasir, sekaligus
         * menjaga ukuran aset precache Workbox tetap di bawah batas 2 MiB.
         */
        manualChunks(id) {
          if (id.includes('node_modules/xlsx')) {
            return 'vendor-xlsx';
          }
          if (
            id.includes('node_modules/jspdf') ||
            id.includes('node_modules/jspdf-autotable')
          ) {
            return 'vendor-pdf';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
          if (id.includes('node_modules/dexie')) {
            return 'vendor-dexie';
          }
          return undefined;
        },
      },
    },
  },
});
