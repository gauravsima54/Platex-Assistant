/**
 * Vite config for Capacitor (Android / iOS) static builds.
 *
 * Differences from the standard vite.config.ts:
 *  - Does NOT require PORT or BASE_PATH env vars (not needed for static builds)
 *  - Sets base to '/' so all asset paths are root-relative inside the APK
 *  - Strips Replit-only dev plugins (cartographer, dev-banner)
 *  - Outputs to dist/public — the directory Capacitor reads from (webDir)
 */

import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(import.meta.dirname, '..', '..', 'attached_assets'),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    // Increase chunk size warning limit — the bundle will include
    // the full React tree which is fine for an APK asset.
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        // Stable chunk names so Capacitor's asset fingerprinting works
        manualChunks: {
          vendor: ['react', 'react-dom'],
          query: ['@tanstack/react-query'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});
