// Membuat semua aset kantor: tileset mewah, karakter dari lemari baju Pixel Agents, atlas perabot,
// ikon gelembung, dan denah lantai (Tiled JSON) dari config/ruangan.json.
// Jalankan: npm run aset   (otomatis juga dijalankan oleh npm run dev / npm run build)

import fs from 'node:fs';
import path from 'node:path';
import { AKAR, createCanvas, kotak, titik } from './aset/alat.js';
import { buatTileset } from './aset/tileset.js';
import { buatLembarKarakter } from './aset/karakter.js';
import { buatAtlasPerabot } from './aset/perabot.js';
import { buatPeta } from './aset/peta.js';

const folderAset = path.join(AKAR, 'public', 'aset');
fs.mkdirSync(folderAset, { recursive: true });

// ---------- daftar ruangan dari config ----------
let config = {};
try {
  config = JSON.parse(fs.readFileSync(path.join(AKAR, 'config', 'ruangan.json'), 'utf8'));
} catch (err) {
  console.warn(`config/ruangan.json tidak bisa dibaca (${err.message}). Hanya ruangan "Project lain" yang dibuat.`);
}
const ruangan = (Array.isArray(config.ruangan) ? config.ruangan : [])
  .filter((r) => r && typeof r.id === 'string' && typeof r.nama === 'string')
  .filter((r) => r.jenis !== 'eksekutif' && r.tampil !== false)
  .map((r) => ({ id: r.id, nama: r.nama }));
const lain = config.ruanganLain && typeof config.ruanganLain.nama === 'string' ? config.ruanganLain : { id: 'lain', nama: 'Project lain' };
ruangan.push({ id: lain.id, nama: lain.nama });

// ---------- ikon gelembung (16 x 16) ----------
function gelembung(ctx, ox, latar = '#ffffff') {
  const garis = '#2b2533';
  kotak(ctx, ox + 2, 0, 12, 1, garis);
  kotak(ctx, ox + 1, 1, 14, 10, garis);
  kotak(ctx, ox + 2, 11, 12, 1, garis);
  kotak(ctx, ox + 2, 1, 12, 10, latar);
  kotak(ctx, ox + 1, 2, 1, 8, latar);
  kotak(ctx, ox + 14, 2, 1, 8, latar);
  kotak(ctx, ox + 6, 12, 3, 1, garis);
  kotak(ctx, ox + 7, 12, 1, 1, latar);
  titik(ctx, ox + 7, 13, garis);
}
function buatIkon() {
  const kanvas = createCanvas(11 * 16, 16);
  const g = kanvas.getContext('2d');
  const gelap = '#2b2533';
  // 0 berpikir
  gelembung(g, 0);
  for (const x of [3, 7, 11]) kotak(g, x, 5, 2, 2, gelap);
  // 1 membaca: buku
  gelembung(g, 16);
  kotak(g, 16 + 3, 3, 10, 6, '#8b5e3c');
  kotak(g, 16 + 4, 3, 3, 5, '#f4e9d0');
  kotak(g, 16 + 9, 3, 3, 5, '#f4e9d0');
  // 2 menunggu izin: tanda seru, gelembung kuning
  gelembung(g, 32, '#ffd166');
  kotak(g, 32 + 7, 2, 2, 5, '#d62828');
  kotak(g, 32 + 7, 8, 2, 2, '#d62828');
  // 3 selesai: centang
  gelembung(g, 48);
  for (const [x, y] of [[4, 6], [5, 7], [6, 8], [7, 7], [8, 6], [9, 5], [10, 4], [11, 3]]) kotak(g, 48 + x, y, 2, 2, '#2a9d8f');
  // 4 santai: z
  gelembung(g, 64);
  kotak(g, 64 + 3, 4, 5, 1, gelap);
  for (let i = 0; i < 4; i++) titik(g, 64 + 6 - i, 5 + i, gelap);
  kotak(g, 64 + 3, 8, 5, 1, gelap);
  kotak(g, 64 + 9, 3, 3, 1, gelap);
  titik(g, 64 + 10, 4, gelap);
  kotak(g, 64 + 9, 5, 3, 1, gelap);
  // 5 menguji: kaca pembesar
  gelembung(g, 80);
  kotak(g, 80 + 4, 2, 5, 1, gelap); kotak(g, 80 + 4, 7, 5, 1, gelap);
  kotak(g, 80 + 3, 3, 1, 4, gelap); kotak(g, 80 + 9, 3, 1, 4, gelap);
  kotak(g, 80 + 4, 3, 5, 4, '#bfe6f5');
  titik(g, 80 + 5, 4, '#ffffff');
  for (let i = 0; i < 3; i++) kotak(g, 80 + 9 + i, 7 + i, 2, 1, '#8b5e3c');
  // 6 merencanakan: papan dengan daftar
  gelembung(g, 96);
  kotak(g, 96 + 3, 2, 10, 8, '#8b94a8');
  kotak(g, 96 + 4, 3, 8, 6, '#ffffff');
  for (const y of [4, 6, 8]) { titik(g, 96 + 5, y, '#2a9d8f'); kotak(g, 96 + 7, y, 4, 1, '#b8c0c8'); }
  // 7 mendesain: pena
  gelembung(g, 112);
  for (let i = 0; i < 6; i++) kotak(g, 112 + 4 + i, 8 - i, 2, 1, i < 1 ? gelap : '#e76f51');
  titik(g, 112 + 10, 2, '#ffd166');
  kotak(g, 112 + 3, 9, 3, 1, '#2a9d8f');
  // 8 rehat kopi: cangkir
  gelembung(g, 128);
  kotak(g, 128 + 4, 4, 6, 5, '#ffffff');
  kotak(g, 128 + 4, 4, 6, 1, '#7a4a2a');
  kotak(g, 128 + 10, 5, 2, 2, '#ffffff');
  kotak(g, 128 + 4, 4, 1, 5, '#c9c2b8');
  kotak(g, 128 + 9, 4, 1, 5, '#c9c2b8');
  titik(g, 128 + 6, 2, '#c9c2b8');
  titik(g, 128 + 7, 1, '#c9c2b8');
  // 9 membawa tugas: kertas bergaris dengan klip emas
  gelembung(g, 144, '#fff6e0');
  kotak(g, 144 + 5, 2, 7, 8, '#ffffff');
  kotak(g, 144 + 5, 2, 7, 1, '#c9c2b8');
  kotak(g, 144 + 5, 9, 7, 1, '#c9c2b8');
  for (const y of [4, 6, 8]) kotak(g, 144 + 6, y, 5, 1, '#8b94a8');
  kotak(g, 144 + 7, 1, 3, 2, '#c9a45c');
  // 10 tanya Lutfi: telepon dengan tanda tanya, gelembung kuning
  gelembung(g, 160, '#ffd166');
  kotak(g, 160 + 3, 2, 5, 9, gelap);
  kotak(g, 160 + 4, 3, 3, 6, '#7fd0f0');
  titik(g, 160 + 5, 9, '#ffffff');
  kotak(g, 160 + 9, 2, 3, 1, '#d62828');
  titik(g, 160 + 11, 3, '#d62828');
  kotak(g, 160 + 10, 4, 2, 1, '#d62828');
  titik(g, 160 + 10, 5, '#d62828');
  titik(g, 160 + 10, 7, '#d62828');
  fs.writeFileSync(path.join(folderAset, 'ikon.png'), kanvas.toBuffer('image/png'));
}

// ---------- jalankan ----------
const tileset = buatTileset(path.join(folderAset, 'tileset-mewah.png'));
const indeksKarakter = await buatLembarKarakter(path.join(folderAset, 'karakter.png'));
const ukuranPerabot = await buatAtlasPerabot(folderAset);
buatIkon();
const peta = buatPeta({ ruangan, tileset, ukuranPerabot });
fs.writeFileSync(path.join(folderAset, 'lantai-kantor.json'), JSON.stringify(peta));
fs.writeFileSync(path.join(folderAset, 'karakter.json'), JSON.stringify(indeksKarakter));

// bersihkan aset tahap 1 yang sudah tidak dipakai
for (const lama of ['ruang-contoh.json', 'tileset-kantor.png', 'karakter-placeholder.png']) {
  try { fs.unlinkSync(path.join(folderAset, lama)); } catch { /* sudah tidak ada */ }
}
console.log(`Aset kantor dibuat: ${ruangan.length} ruangan project, lantai ${peta.width} x ${peta.height} kotak.`);
