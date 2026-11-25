import { defineConfig } from 'vite';

// Port 5195 (bukan 4000 / 5173 / 5180 / 5190). strictPort: kalau dipakai program lain, Vite berhenti
// dengan pesan jelas, bukan diam-diam pindah port.
export default defineConfig({
  server: { port: 5195, strictPort: true },
  preview: { port: 5196, strictPort: true },
  build: { chunkSizeWarningLimit: 2000 },
});
