// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'ui',
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'chrome110',
    rollupOptions: { input: { overlay: resolve('ui/overlay.html'), popup: resolve('ui/popup.html'), aide: resolve('ui/aide.html'), choix: resolve('ui/choix.html'), edition: resolve('ui/edition.html'), media: resolve('ui/media.html'), icone: resolve('ui/icone.html') } },
  },
  test: { root: '.', include: ['ui/js/__tests__/**/*.test.js'], environment: 'node' },
});
