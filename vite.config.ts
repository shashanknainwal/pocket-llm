import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Multi-threaded CPU inference needs cross-origin isolation.
// The dev/preview servers send the headers directly; in production the
// service worker (public/sw.js) adds them, so any static host works.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { headers: isolation, host: true },
  preview: { headers: isolation, host: true },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
