import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/website/',
  server: { port: 4391, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        lab: resolve(import.meta.dirname, 'index.html'),
        quick: resolve(import.meta.dirname, 'quick/index.html'),
        attention: resolve(import.meta.dirname, 'attention/index.html'),
        archive: resolve(import.meta.dirname, 'archive/index.html'),
      },
    },
  },
});
