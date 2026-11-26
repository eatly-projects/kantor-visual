// Server kantor: menerima kejadian hook Claude Code (HTTP POST /kejadian),
// opsional membaca transkrip JSONL, lalu mengirim status sederhana ke browser lewat WebSocket.
// Jalankan: npm run server   (tambahkan -- --tanpa-transkrip untuk mematikan jalur cadangan)

import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { muatConfig } from './ruangan.js';
import { ringkasHook, tafsirkan } from './kejadian.js';
import { mengandungTerlarang } from './saringan.js';
import { DaftarSesi } from './sesi.js';
import { pantauTranskrip } from './transkrip.js';
import { ringkasAsisten, bacaKejadianAsisten } from './asisten.js';
import { pantauPapan } from './papan.js';

const PORT = 4195;
const HOST = '127.0.0.1'; // hanya bisa diakses dari laptop ini
const BODY_MAKS = 2 * 1024 * 1024;

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
const tanpaTranskrip = process.argv.includes('--tanpa-transkrip');

const jam = () => new Date().toLocaleTimeString('id-ID', { hour12: false });
const log = (...a) => console.log(jam(), ...a);

// Jangan sampai server mati karena satu kesalahan kecil.
process.on('uncaughtException', (err) => log('[galat] tidak terduga:', err && err.message));
process.on('unhandledRejection', (err) => log('[galat] janji gagal:', err && err.message));

// ---------- WebSocket ----------
let wss;
function siarkan(pesan) {
  if (!wss) return;
  const data = JSON.stringify(pesan);
  for (const klien of wss.clients) {
    if (klien.readyState === 1) klien.send(data, () => {});
  }
}

const daftar = new DaftarSesi({ config, siarkan, log });
let jumlahDibuang = 0;
// Papan tugas Asisten: daftar tugas per ruangan, disiarkan setiap berubah (juga memetakan folder worktree ke ruangannya).
const papan = pantauPapan({ config, log, padaUbah: (p) => siarkan({ jenis: 'papan', papan: p }) });
let kabarAsisten = null; // kabar terakhir dari program asisten (untuk ditampilkan saat Asisten diklik)

// ---------- HTTP ----------
function kirimJson(res, kode, isi) {
  res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(isi));
}

function terimaKejadian(teksBody) {
  let body;
  try {
    body = JSON.parse(teksBody);
  } catch {
    log('[hook] data rusak (bukan JSON), dilewati.');
    return;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    log('[hook] data bukan objek, dilewati.');
    return;
  }
  // Saringan wajib. Sesi yang folder kerja / transkripnya terlarang diblokir seluruhnya.
  if (mengandungTerlarang(body.cwd, body.transcript_path, body.agent_transcript_path)) {
    if (typeof body.session_id === 'string') {
      daftar.diblokir.add(body.session_id);
      daftar.hapus(body.session_id);
    }
    jumlahDibuang++;
    return;
  }
  // Sesi lain yang menyentuh path terlarang: kejadian itu saja yang dibuang, sesinya tetap tampil.
  if (mengandungTerlarang(body.tool_input)) {
    jumlahDibuang++;
    return;
  }
  // Kejadian dari program asisten: kirim tugas, tugas selesai, tanya Lutfi.
  const ka = bacaKejadianAsisten(body, config);
  if (ka) {
    if (ka.dibuang) { jumlahDibuang++; return; }
    if (ka.tolak) { log(`[asisten] dilewati: ${ka.tolak}`); return; }
    kabarAsisten = ka.kabar;
    siarkan({ jenis: 'asisten', kabar: ka.kabar });
    log(`[asisten] ${ka.kabar.aksi} -> ${ka.kabar.namaRuangan}`);
    return;
  }
  const r = ringkasHook(body);
  body = null; // isi lengkap langsung dilepas
  if (!r || !r.sessionId || !r.kejadian) {
    log('[hook] data tidak lengkap (tanpa id sesi atau nama kejadian), dilewati.');
    return;
  }
  const tafsir = tafsirkan(r) || {};
  const hasil = daftar.terapkan({ ...r, ...tafsir, sumber: 'hook' });
  const s = daftar.sesi.get(r.sessionId);
  if (hasil !== 'dibuang') {
    const ket = tafsir.pergi ? 'pergi' : tafsir.subagen ? `subagent ${tafsir.subagen}` : `${tafsir.peran || '-'}/${tafsir.status || 'tetap'}`;
    log(`[hook] ${s ? s.namaRuangan : '-'}: ${r.kejadian}${r.alat ? ` (${r.alat})` : ''}${r.agentId ? ' [subagent]' : ''} -> ${ket} [${hasil}]`);
  } else {
    jumlahDibuang++;
  }
}

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'POST' && url.pathname === '/kejadian') {
      const potongan = [];
      let ukuran = 0;
      let kebesaran = false;
      req.on('data', (c) => {
        ukuran += c.length;
        if (ukuran > BODY_MAKS) { kebesaran = true; return; }
        potongan.push(c);
      });
      req.on('end', () => {
        // Selalu jawab 200 kosong: Claude Code tidak boleh terganggu oleh server kantor.
        res.writeHead(200);
        res.end();
        if (kebesaran) { log('[hook] data terlalu besar, dilewati.'); return; }
        try { terimaKejadian(Buffer.concat(potongan).toString('utf8')); } catch (err) { log('[hook] gagal:', err.message); }
      });
      req.on('error', () => { try { res.writeHead(200); res.end(); } catch { /* sudah ditutup */ } });
      return;
    }

    // ringkasan antrean Asisten Pribadi: hanya angka, dibaca dari berkas project asisten
    if (req.method === 'GET' && url.pathname === '/asisten') {
      kirimJson(res, 200, ringkasAsisten(config.folderAsisten));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/status') {
      kirimJson(res, 200, { sesi: daftar.snapshot(), asisten: kabarAsisten, papan: papan(), kejadianDibuang: jumlahDibuang, waktu: Date.now() });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/papan') {
      kirimJson(res, 200, papan());
      return;
    }

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/sehat')) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Server kantor jalan. Buka tampilan kantor di http://localhost:5195\n');
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Tidak ditemukan\n');
  } catch (err) {
    log('[http] gagal:', err.message);
    try { res.writeHead(500); res.end(); } catch { /* abaikan */ }
  }
});

wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (klien) => {
  klien.hidup = true;
  klien.on('pong', () => { klien.hidup = true; });
  klien.on('error', () => {});
  klien.on('message', () => {}); // browser tidak perlu mengirim apa pun
  klien.send(JSON.stringify({ jenis: 'snapshot', sesi: daftar.snapshot(), asisten: kabarAsisten, papan: papan() }), () => {});
});
wss.on('error', (err) => log('[ws] error:', err.message));

// Putuskan browser yang sudah tidak menjawab.
setInterval(() => {
  for (const klien of wss.clients) {
    if (!klien.hidup) { klien.terminate(); continue; }
    klien.hidup = false;
    try { klien.ping(); } catch { /* abaikan */ }
  }
}, 30_000).unref();

// Sesi diam terlalu lama: jadi santai, lalu dihapus.
setInterval(() => { try { daftar.sapu(); } catch (err) { log('[sapu] gagal:', err.message); } }, 30_000).unref();

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} sudah dipakai program lain. Tutup dulu server kantor yang lama, lalu coba lagi.`);
    process.exit(1);
  }
  log('[server] error:', err.message);
});

server.listen(PORT, HOST, () => {
  log(`Server kantor jalan di http://localhost:${PORT}  (kejadian: POST /kejadian, status: GET /status)`);
  log(`Ruangan dimuat: ${config.ruangan.length}. Folder lain masuk ruangan "${config.ruanganLain.nama}".`);
  if (!tanpaTranskrip && config.bacaTranskrip) {
    pantauTranskrip({
      log,
      padaData: (r) => {
        const hasil = daftar.terapkan({ ...r, sumber: 'transkrip' });
        if (hasil === 'baru') log(`[transkrip] sesi baru di ruangan ${daftar.sesi.get(r.sessionId)?.namaRuangan}`);
      },
    });
  } else {
    log('[transkrip] jalur cadangan dimatikan.');
  }
});
