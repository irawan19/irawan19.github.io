import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { seo } from './seo';

export default defineConfig({
  // user page: served from the domain root
  base: '/',
  plugins: [react(), seo()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1400 },
  test: { include: ['tests/**/*.test.ts'] },
});
