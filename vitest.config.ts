/**
 * Konfigurasi Vitest untuk pengujian unit & komponen Phase 1 ke atas.
 *
 * Menggunakan lingkungan 'jsdom' agar komponen React dapat dirender
 * dan diuji interaksinya menggunakan @testing-library/react tanpa browser nyata.
 */
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Memetakan modul virtual vite-plugin-pwa ke mock ringan saat test Vitest berjalan
      'virtual:pwa-register/react': path.resolve(
        __dirname,
        './src/test/mocks/pwaRegisterReact.ts'
      ),
    },
  },
  test: {
    // Simulasi DOM browser di Node.js
    environment: 'jsdom',
    // Mengaktifkan fungsi describe, it, expect secara global
    globals: true,
    // File setup yang memuat matcher tambahan seperti toBeInTheDocument()
    setupFiles: ['./src/test/setup.ts'],
    // Lewati pemrosesan CSS penuh saat unit test agar eksekusi cepat
    css: false,
  },
});
