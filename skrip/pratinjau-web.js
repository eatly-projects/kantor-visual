// PRATINJAU LOKAL website online: tampilan PERSIS seperti di Vercel, tetapi datanya langsung dari papan tugas
// Asisten di PC ini (<folderAsisten>/data/papan.json), disaring dengan aturan yang sama seperti pengirim papan.
// Tanpa Supabase, tanpa Vercel, tanpa akun: halaman langsung terbuka (tombol Keluar -> layar Masuk, isi apa saja).
// Hanya bisa dibuka dari laptop ini (127.0.0.1).
//
// Jalankan: npm run pratinjau:web   lalu buka http://localhost:5196   (berhenti: Ctrl+C)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { muatConfig } from '../server/ruangan.js';
import { papanUntukWeb } from '../server/papan-web.js';

const PORT = 5196;
const HOST = '127.0.0.1';
const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folderDist = path.join(akar, 'dist');
const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
const BERKAS_PAPAN = path.join(config.folderAsisten, 'data', 'papan.json');
const JENIS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

if (!fs.existsSync(path.join(folderDist, 'index.html'))) {
  console.log('Hasil build website belum ada. Jalankan: npm run pratinjau:web (sudah termasuk build).');
  process.exit(1);
}

// papan dibaca ulang setiap diminta (paling sering 1x per detik); detak = sekarang selama pratinjau jalan
let simpanan = { waktu: 0, baris: null };
function bacaPapan() {
  if (Date.now() - simpanan.waktu < 1000) return simpanan.baris;
  let baris = null;
  try {
    const st = fs.statSync(BERKAS_PAPAN);
    const isi = papanUntukWeb(config, JSON.parse(fs.readFileSync(BERKAS_PAPAN, 'utf8')));
    baris = { isi, diperbarui: st.mtime.toISOString(), detak: new Date().toISOString(), waktu_papan: isi.waktu ? new Date(isi.waktu).toISOString() : null };
  } catch { baris = simpanan.baris; } // berkas sedang ditulis: pakai yang terakhir
  simpanan = { waktu: Date.now(), baris };
  return baris;
}

const SESI = { pengguna: { email: '', nama: 'Lutfi', peran: 'pemilik' }, realtime: null, pratinjau: true };

function json(res, kode, isi) {
  res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(isi));
}

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/api/sesi' || url.pathname === '/api/masuk') { req.resume(); return json(res, 200, SESI); }
    if (url.pathname === '/api/keluar') { req.resume(); return json(res, 200, { keluar: true }); }
    if (url.pathname === '/api/papan') return json(res, 200, { papan: bacaPapan() });
    const relatif = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const berkas = path.join(folderDist, path.normalize(relatif).replace(/^([/\\])+/, ''));
    if (!berkas.startsWith(folderDist)) { res.writeHead(403); res.end(); return; }
    fs.readFile(berkas, (err, isi) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Tidak ditemukan'); return; }
      res.writeHead(200, { 'Content-Type': JENIS[path.extname(berkas)] || 'application/octet-stream' });
      res.end(isi);
    });
  } catch {
    try { res.writeHead(500); res.end(); } catch { /* abaikan */ }
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.log(`Port ${PORT} sedang dipakai program lain. Tutup dulu program itu, lalu coba lagi.`);
  else console.log('Pratinjau gagal jalan:', err.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Pratinjau website online jalan di http://localhost:${PORT}`);
  console.log(`Data: ${BERKAS_PAPAN} (disaring seperti versi online, isi chat tidak ditampilkan).`);
  console.log('Berhenti: tekan Ctrl+C di jendela ini.');
});
