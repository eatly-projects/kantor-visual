import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

// Port 5195 (bukan 4000 / 5173 / 5180 / 5190). strictPort: kalau dipakai program lain, Vite berhenti
// dengan pesan jelas, bukan diam-diam pindah port.
//
// Dua mode:
//   npm run dev / build            tampilan lokal di PC (index.html, data dari server kantor port 4195)
//   npm run build:web (--mode web) website online untuk Vercel (web.html -> dist/index.html, data dari papan online)
export default defineConfig(({ mode }) => {
  const web = mode === 'web';
  return {
    server: { port: 5195, strictPort: true },
    preview: { port: 5196, strictPort: true },
    build: {
      chunkSizeWarningLimit: 2000,
      ...(web ? { rollupOptions: { input: 'web.html' } } : {}),
    },
    plugins: web ? [{
      // website online: halaman utama harus bernama index.html supaya terbuka di alamat utama
      name: 'web-jadi-index',
      apply: 'build',
      writeBundle(opsi) {
        const dari = path.join(opsi.dir, 'web.html');
        if (fs.existsSync(dari)) fs.renameSync(dari, path.join(opsi.dir, 'index.html'));
      },
    }] : [],
  };
});
