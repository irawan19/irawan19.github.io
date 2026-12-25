import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { seo } from './app/seo';

export default defineConfig({
  // user page: served from the domain root
  base: '/',
  root: 'app',
  plugins: [react(), seo()],
  // GitHub Pages serves the root of main, so the finished site is written there and committed
  build: { outDir: '..', emptyOutDir: false, target: 'es2022', chunkSizeWarningLimit: 1400 },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
});
