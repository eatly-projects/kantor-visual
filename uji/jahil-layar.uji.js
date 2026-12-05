// Uji browser T205 (jahil): colek, gelitik, tarik-lempar, kembali ke kursi, kamera, gerak dikurangi di HP / tablet / desktop.
// Tidak ikut "npm run uji" (butuh hasil build + Playwright, sekitar 1-2 menit). Jalankan:
//   npx vite build --mode web && node --test uji/jahil-layar.uji.js

import test from 'node:test';
import assert from 'node:assert/strict';
import { cekJahil } from '../skrip/cek-jahil.js';

test('jahil: colek bertingkat, gelitik, tarik-lempar, kembali ke kursi, gerak dikurangi (390 / 820 / 1440)', { timeout: 300_000 }, async () => {
  try {
    const { masalah } = await cekJahil();
    assert.deepEqual(masalah, []);
  } finally {
    // kalau gagal di tengah, browser / server uji bisa masih terbuka: pastikan proses uji tetap berhenti
    setTimeout(() => process.exit(process.exitCode ?? 0), 1500).unref();
  }
});
