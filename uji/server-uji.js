// Server kecil untuk uji: menjalankan fungsi api/*.js (seperti Vercel) dan, kalau diminta, menyajikan folder dist/.
// Hanya untuk uji di laptop. Di Vercel, fungsi api/ dijalankan Vercel sendiri.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import masuk from '../api/masuk.js';
import sesi from '../api/sesi.js';
import keluar from '../api/keluar.js';
import papan from '../api/papan.js';

const RUTE = { '/api/masuk': masuk, '/api/sesi': sesi, '/api/keluar': keluar, '/api/papan': papan };
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };

export function buatServerUji({ folderStatis } = {}) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const fungsi = RUTE[url.pathname];
    if (fungsi) {
      try { await fungsi(req, res); } catch (err) { res.statusCode = 500; res.end(String(err && err.message)); }
      return;
    }
    if (!folderStatis) { res.statusCode = 404; res.end(); return; }
    const relatif = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const berkas = path.join(folderStatis, path.normalize(relatif).replace(/^([/\\])+/, ''));
    if (!berkas.startsWith(folderStatis)) { res.statusCode = 403; res.end(); return; }
    fs.readFile(berkas, (err, isi) => {
      if (err) { res.statusCode = 404; res.end(); return; }
      res.setHeader('Content-Type', JENIS[path.extname(berkas)] || 'application/octet-stream');
      res.end(isi);
    });
  });
  return {
    server,
    mulai: (port = 0) => new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(`http://127.0.0.1:${server.address().port}`))),
    henti: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(ok); }),
  };
}
