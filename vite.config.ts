import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // downloaded art lives in assets/ and is copied as-is (see src/core/assets.ts)
  publicDir: 'assets',
  server: { port: 5173 },
  preview: { port: 4173 },
  // three.js alone is about 500 kB minified
  build: { chunkSizeWarningLimit: 800 },
});
