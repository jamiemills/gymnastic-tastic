import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:4320',
    },
  },
  preview: {
    port: 5174,
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
