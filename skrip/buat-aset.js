// Membuat semua gambar dan peta sementara dengan kode (tanpa unduh aset apa pun).
// Hasil: public/aset/tileset-kantor.png, karakter-placeholder.png, ikon.png, ruang-contoh.json
// Jalankan: npm run aset

import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TILE, LEBAR_PETA, TINGGI_PETA, FRAME_PER_VARIAN, JUMLAH_VARIAN,
} from '../src/ukuran.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folderAset = path.join(akar, 'public', 'aset');
fs.mkdirSync(folderAset, { recursive: true });

// ---------- alat gambar pixel ----------
function kotak(ctx, x, y, w, h, warna) {
  ctx.fillStyle = warna;
  ctx.fillRect(x, y, w, h);
}
function titik(ctx, x, y, warna) {
  kotak(ctx, x, y, 1, 1, warna);
}

// ---------- TILESET (8 kolom x 3 baris, 16 px) ----------
// Nomor tile (id) dipakai di peta. gid di Tiled = id + 1.
const T = {
  lantaiA: 0, lantaiB: 1, tepi: 2, dinding: 3, jendela: 4, papanKiri: 5, papanKanan: 6, rakBuku: 7,
  mejaMonitor: 8, mejaKertas: 9, kursi: 10, tanaman: 11, sofaKiri: 12, sofaKanan: 13, dispenser: 14, karpet: 15,
  keset: 16, mejaKopi: 17,
};
const MENGHALANGI = [
  T.tepi, T.dinding, T.jendela, T.papanKiri, T.papanKanan, T.rakBuku, T.mejaMonitor, T.mejaKertas,
  T.tanaman, T.sofaKiri, T.sofaKanan, T.dispenser, T.mejaKopi,
];
const KOLOM_TILESET = 8;
const BARIS_TILESET = 3;

const W = {
  kayu: '#c9a27e', kayuGaris: '#b08a66', kayuTerang: '#d4b08e',
  tepi: '#3b3347', tepiTerang: '#4e4358',
  dinding: '#ece3cf', dindingGaris: '#e2d7bf', plint: '#b9a58a', plintAtas: '#a08c72',
  meja: '#dcb68a', mejaTerang: '#e9c9a0', mejaDepan: '#a97c50',
  gelap: '#2f3240', layar: '#6fc3df', putih: '#fafafa', abu: '#9aa3ad',
};

function lantai(ctx, ox, oy, varian) {
  kotak(ctx, ox, oy, 16, 16, W.kayu);
  for (const y of [3, 7, 11, 15]) kotak(ctx, ox, oy + y, 16, 1, W.kayuGaris);
  const sambungan = varian === 0 ? [[5, 0], [12, 4], [2, 8], [9, 12]] : [[10, 0], [3, 4], [13, 8], [6, 12]];
  for (const [x, y] of sambungan) kotak(ctx, ox + x, oy + y, 1, 3, W.kayuGaris);
  titik(ctx, ox + (varian ? 7 : 2), oy + 1, W.kayuTerang);
  titik(ctx, ox + (varian ? 1 : 14), oy + 9, W.kayuTerang);
  if (varian) titik(ctx, ox + 12, oy + 13, W.kayuGaris);
}
function dinding(ctx, ox, oy) {
  kotak(ctx, ox, oy, 16, 16, W.dinding);
  for (const x of [3, 7, 11, 15]) kotak(ctx, ox + x, oy, 1, 13, W.dindingGaris);
  kotak(ctx, ox, oy + 12, 16, 1, W.plintAtas);
  kotak(ctx, ox, oy + 13, 16, 3, W.plint);
}
function permukaanMeja(ctx, ox, oy) {
  kotak(ctx, ox, oy + 3, 16, 10, W.meja);
  kotak(ctx, ox, oy + 3, 16, 1, W.mejaTerang);
  kotak(ctx, ox, oy + 13, 16, 2, W.mejaDepan);
  kotak(ctx, ox + 1, oy + 15, 14, 1, 'rgba(0,0,0,0.25)');
}

const gambarTile = {
  [T.lantaiA]: (c, x, y) => lantai(c, x, y, 0),
  [T.lantaiB]: (c, x, y) => lantai(c, x, y, 1),
  [T.tepi]: (c, x, y) => { kotak(c, x, y, 16, 16, W.tepi); kotak(c, x, y, 16, 1, W.tepiTerang); },
  [T.dinding]: (c, x, y) => dinding(c, x, y),
  [T.jendela]: (c, x, y) => {
    dinding(c, x, y);
    kotak(c, x + 2, y + 1, 12, 10, '#8d7a66');
    kotak(c, x + 3, y + 2, 10, 8, '#a9d8ea');
    for (let i = 0; i < 4; i++) titik(c, x + 4 + i, y + 6 - i, '#d6f0f8');
    kotak(c, x + 7, y + 2, 2, 8, '#8d7a66');
    kotak(c, x + 3, y + 5, 10, 1, '#8d7a66');
  },
  [T.papanKiri]: (c, x, y) => {
    dinding(c, x, y);
    kotak(c, x + 1, y + 1, 15, 10, W.abu);
    kotak(c, x + 2, y + 2, 14, 8, W.putih);
    kotak(c, x + 3, y + 3, 3, 3, '#f6d55c');
    kotak(c, x + 7, y + 3, 3, 3, '#f28da0');
    kotak(c, x + 11, y + 3, 3, 3, '#7cc4f0');
    kotak(c, x + 3, y + 7, 3, 2, '#7cc4f0');
    kotak(c, x + 7, y + 7, 3, 2, '#f6d55c');
    kotak(c, x + 1, y + 11, 15, 1, '#7d8690');
  },
  [T.papanKanan]: (c, x, y) => {
    dinding(c, x, y);
    kotak(c, x, y + 1, 15, 10, W.abu);
    kotak(c, x, y + 2, 14, 8, W.putih);
    for (const [gy, p] of [[3, 9], [5, 11], [7, 7]]) kotak(c, x + 2, y + gy, p, 1, '#b8c0c8');
    kotak(c, x, y + 11, 15, 1, '#7d8690');
  },
  [T.rakBuku]: (c, x, y) => {
    kotak(c, x, y, 16, 16, '#8b5e3c');
    const warnaBuku = ['#e76f51', '#2a9d8f', '#e9c46a', '#5b6ee1', '#f4a261', '#8e7dbe'];
    for (const [rak, mulai] of [[0, 1], [1, 6], [2, 11]]) {
      for (let i = 0; i < 6; i++) {
        const tinggi = 3 + ((i + rak) % 2);
        kotak(c, x + 2 + i * 2, y + mulai + (4 - tinggi), 2, tinggi, warnaBuku[(i + rak * 2) % warnaBuku.length]);
      }
      kotak(c, x + 1, y + mulai + 4, 14, 1, '#6b4429');
    }
    kotak(c, x, y, 1, 16, '#6b4429');
    kotak(c, x + 15, y, 1, 16, '#6b4429');
  },
  [T.mejaMonitor]: (c, x, y) => {
    lantai(c, x, y, 0);
    permukaanMeja(c, x, y);
    kotak(c, x + 3, y, 10, 8, W.gelap);
    kotak(c, x + 4, y + 1, 8, 6, W.layar);
    for (const [gy, p] of [[2, 4], [4, 6], [5, 3]]) kotak(c, x + 5, y + gy, p, 1, '#2f6f86');
    kotak(c, x + 7, y + 8, 2, 2, W.gelap);
    kotak(c, x + 4, y + 10, 8, 2, '#e6e6e6');
    for (let i = 0; i < 4; i++) titik(c, x + 5 + i * 2, y + 10, '#9a9a9a');
  },
  [T.mejaKertas]: (c, x, y) => {
    lantai(c, x, y, 1);
    permukaanMeja(c, x, y);
    kotak(c, x + 2, y + 5, 6, 6, W.putih);
    for (const gy of [6, 8]) kotak(c, x + 3, y + gy, 4, 1, '#b8c0c8');
    kotak(c, x + 10, y + 5, 3, 4, '#e07a5f');
    kotak(c, x + 13, y + 6, 1, 2, '#e07a5f');
    kotak(c, x + 10, y + 5, 3, 1, '#7a3b2e');
  },
  [T.kursi]: (c, x, y) => {
    lantai(c, x, y, 1);
    kotak(c, x + 4, y + 13, 8, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x + 4, y + 6, 8, 6, '#4a5568');
    kotak(c, x + 4, y + 6, 8, 1, '#5a6578');
    kotak(c, x + 5, y + 12, 1, 2, '#2d3748');
    kotak(c, x + 10, y + 12, 1, 2, '#2d3748');
  },
  [T.tanaman]: (c, x, y) => {
    lantai(c, x, y, 0);
    kotak(c, x + 4, y + 14, 8, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x + 5, y + 10, 6, 5, '#c26a4a');
    kotak(c, x + 4, y + 10, 8, 1, '#d98262');
    const daun = [[7, 1], [5, 3], [9, 3], [3, 5], [7, 5], [11, 5], [5, 7], [9, 7]];
    for (const [dx, dy] of daun) kotak(c, x + dx, y + dy, 3, 3, (dx + dy) % 4 ? '#4caf6a' : '#2f8a54');
  },
  [T.sofaKiri]: (c, x, y) => {
    lantai(c, x, y, 0);
    kotak(c, x, y + 14, 16, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x + 2, y + 3, 14, 6, '#4a5bc4');
    kotak(c, x + 2, y + 9, 14, 4, '#6f80ea');
    kotak(c, x, y + 5, 3, 9, '#4a5bc4');
    kotak(c, x + 3, y + 13, 1, 2, '#2d3748');
  },
  [T.sofaKanan]: (c, x, y) => {
    lantai(c, x, y, 1);
    kotak(c, x, y + 14, 16, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x, y + 3, 14, 6, '#4a5bc4');
    kotak(c, x, y + 9, 14, 4, '#6f80ea');
    kotak(c, x + 13, y + 5, 3, 9, '#4a5bc4');
    kotak(c, x + 12, y + 13, 1, 2, '#2d3748');
  },
  [T.dispenser]: (c, x, y) => {
    lantai(c, x, y, 1);
    kotak(c, x + 4, y + 14, 8, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x + 4, y + 6, 8, 9, '#b8c2cc');
    kotak(c, x + 5, y + 7, 6, 7, '#e8edf2');
    kotak(c, x + 5, y, 6, 6, '#8fd3f4');
    kotak(c, x + 6, y + 1, 1, 4, '#c9ecfb');
    titik(c, x + 6, y + 9, '#e25b5b');
    titik(c, x + 9, y + 9, '#4b8be0');
  },
  [T.karpet]: (c, x, y) => {
    kotak(c, x, y, 16, 16, '#7fb7a8');
    for (let gy = 1; gy < 16; gy += 4) for (let gx = 1; gx < 16; gx += 4) titik(c, x + gx + ((gy >> 2) % 2) * 2, y + gy, '#6ca596');
  },
  [T.keset]: (c, x, y) => {
    kotak(c, x, y, 16, 16, W.kayu);
    kotak(c, x + 1, y + 2, 14, 12, '#6d5a4a');
    for (let gy = 4; gy < 13; gy += 3) kotak(c, x + 2, y + gy, 12, 1, '#7f6b5a');
  },
  [T.mejaKopi]: (c, x, y) => {
    kotak(c, x, y, 16, 16, '#7fb7a8');
    kotak(c, x + 2, y + 12, 12, 2, 'rgba(0,0,0,0.25)');
    kotak(c, x + 2, y + 5, 12, 7, '#a0703f');
    kotak(c, x + 2, y + 5, 12, 1, '#b98552');
    kotak(c, x + 6, y + 6, 3, 3, W.putih);
    titik(c, x + 7, y + 7, '#7a3b2e');
  },
};

function buatTileset() {
  const kanvas = createCanvas(KOLOM_TILESET * TILE, BARIS_TILESET * TILE);
  const ctx = kanvas.getContext('2d');
  for (const [id, gambar] of Object.entries(gambarTile)) {
    const n = Number(id);
    gambar(ctx, (n % KOLOM_TILESET) * TILE, Math.floor(n / KOLOM_TILESET) * TILE);
  }
  fs.writeFileSync(path.join(folderAset, 'tileset-kantor.png'), kanvas.toBuffer('image/png'));
}

// ---------- KARAKTER PLACEHOLDER (16 x 16 per frame) ----------
const VARIAN = [
  { baju: '#2a9d8f', bajuGelap: '#21867a', rambut: '#3b2a20', celana: '#264653', kulit: '#f1c27d' },
  { baju: '#f4a261', bajuGelap: '#e08a48', rambut: '#1f1a17', celana: '#3d405b', kulit: '#e0ac69' },
  { baju: '#8e7dbe', bajuGelap: '#7564a8', rambut: '#6b4226', celana: '#2f3e46', kulit: '#c68642' },
  { baju: '#e76f51', bajuGelap: '#cc5a3e', rambut: '#2b2118', celana: '#354f52', kulit: '#f5d0a9' },
];
const SEPATU = '#2b2b33';
const MATA = '#2b2b33';

// Tampak depan (berdiri / berjalan). langkah: 0 = netral, 1 = kaki kiri maju, 2 = kaki kanan maju.
function depan(ctx, ox, oy, v, { langkah = 0, napas = 0, kedip = false } = {}) {
  kotak(ctx, ox + 4, oy + 15, 8, 1, 'rgba(0,0,0,0.25)');
  // kaki
  const kakiKiri = langkah === 2 ? 1 : 2;
  const kakiKanan = langkah === 1 ? 1 : 2;
  kotak(ctx, ox + 5, oy + 12, 3, kakiKiri, v.celana);
  kotak(ctx, ox + 5, oy + 12 + kakiKiri, 3, 1, SEPATU);
  kotak(ctx, ox + 8, oy + 12, 3, kakiKanan, v.celana);
  kotak(ctx, ox + 8, oy + 12 + kakiKanan, 3, 1, SEPATU);
  const y = oy + napas;
  // badan
  kotak(ctx, ox + 4, y + 8, 8, 4, v.baju);
  kotak(ctx, ox + 7, y + 8, 2, 1, v.kulit);
  // lengan + tangan (berayun saat jalan)
  const tanganKiri = langkah === 1 ? 10 : 11;
  const tanganKanan = langkah === 2 ? 10 : 11;
  kotak(ctx, ox + 3, y + 8, 1, tanganKiri - 8, v.bajuGelap);
  titik(ctx, ox + 3, y + tanganKiri, v.kulit);
  kotak(ctx, ox + 12, y + 8, 1, tanganKanan - 8, v.bajuGelap);
  titik(ctx, ox + 12, y + tanganKanan, v.kulit);
  // kepala
  kotak(ctx, ox + 5, y + 3, 6, 5, v.kulit);
  kotak(ctx, ox + 6, y + 1, 4, 1, v.rambut);
  kotak(ctx, ox + 5, y + 2, 6, 2, v.rambut);
  titik(ctx, ox + 5, y + 4, v.rambut);
  titik(ctx, ox + 10, y + 4, v.rambut);
  titik(ctx, ox + 6, y + 5, kedip ? v.kulit : MATA);
  titik(ctx, ox + 9, y + 5, kedip ? v.kulit : MATA);
  if (kedip) { titik(ctx, ox + 6, y + 5, v.rambut); titik(ctx, ox + 9, y + 5, v.rambut); }
  kotak(ctx, ox + 7, y + 7, 2, 1, 'rgba(120,60,50,0.45)');
}

// Tampak belakang, duduk di kursi menghadap meja. tangan: 'ketik1' | 'ketik2' | 'diam' | 'baca'
function belakangDuduk(ctx, ox, oy, v, tangan) {
  // kepala (rambut dari belakang)
  kotak(ctx, ox + 6, oy + 1, 4, 1, v.rambut);
  kotak(ctx, ox + 5, oy + 2, 6, 5, v.rambut);
  titik(ctx, ox + 4, oy + 4, v.kulit);
  titik(ctx, ox + 11, oy + 4, v.kulit);
  kotak(ctx, ox + 6, oy + 7, 4, 1, v.kulit);
  // badan
  kotak(ctx, ox + 4, oy + 8, 8, 4, v.baju);
  kotak(ctx, ox + 4, oy + 8, 1, 4, v.bajuGelap);
  kotak(ctx, ox + 11, oy + 8, 1, 4, v.bajuGelap);
  // tangan
  if (tangan === 'ketik1' || tangan === 'ketik2') {
    const kiriNaik = tangan === 'ketik1';
    kotak(ctx, ox + 3, oy + 8, 1, 2, v.bajuGelap);
    titik(ctx, ox + 3, oy + (kiriNaik ? 6 : 7), v.kulit);
    kotak(ctx, ox + 12, oy + 8, 1, 2, v.bajuGelap);
    titik(ctx, ox + 12, oy + (kiriNaik ? 7 : 6), v.kulit);
  } else if (tangan === 'baca') {
    kotak(ctx, ox + 1, oy + 5, 3, 4, W.putih);
    kotak(ctx, ox + 1, oy + 6, 3, 1, '#b8c0c8');
    titik(ctx, ox + 3, oy + 9, v.kulit);
    kotak(ctx, ox + 12, oy + 8, 1, 3, v.bajuGelap);
    titik(ctx, ox + 12, oy + 11, v.kulit);
  } else {
    kotak(ctx, ox + 3, oy + 8, 1, 3, v.bajuGelap);
    titik(ctx, ox + 3, oy + 11, v.kulit);
    kotak(ctx, ox + 12, oy + 8, 1, 3, v.bajuGelap);
    titik(ctx, ox + 12, oy + 11, v.kulit);
  }
  // sandaran kursi menutupi badan bawah
  kotak(ctx, ox + 3, oy + 11, 10, 4, '#4a5568');
  kotak(ctx, ox + 3, oy + 11, 10, 1, '#5a6578');
  kotak(ctx, ox + 4, oy + 15, 8, 1, 'rgba(0,0,0,0.25)');
}

function buatKarakter() {
  const kanvas = createCanvas(FRAME_PER_VARIAN * 16, JUMLAH_VARIAN * 16);
  const ctx = kanvas.getContext('2d');
  VARIAN.forEach((v, baris) => {
    const oy = baris * 16;
    const fx = (f) => f * 16;
    depan(ctx, fx(0), oy, v, {});
    depan(ctx, fx(1), oy, v, { napas: 1, kedip: true });
    depan(ctx, fx(2), oy, v, { langkah: 1 });
    depan(ctx, fx(3), oy, v, { langkah: 0, napas: -1 });
    depan(ctx, fx(4), oy, v, { langkah: 2 });
    depan(ctx, fx(5), oy, v, { langkah: 0, napas: -1 });
    belakangDuduk(ctx, fx(6), oy, v, 'ketik1');
    belakangDuduk(ctx, fx(7), oy, v, 'ketik2');
    belakangDuduk(ctx, fx(8), oy, v, 'diam');
    belakangDuduk(ctx, fx(9), oy, v, 'baca');
  });
  fs.writeFileSync(path.join(folderAset, 'karakter-placeholder.png'), kanvas.toBuffer('image/png'));
}

// ---------- IKON GELEMBUNG (16 x 16) ----------
function gelembung(ctx, ox, latar = '#ffffff') {
  const garis = '#3b3347';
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
  const kanvas = createCanvas(5 * 16, 16);
  const ctx = kanvas.getContext('2d');
  const gelap = '#3b3347';
  // 0 berpikir: tiga titik
  gelembung(ctx, 0);
  for (const x of [3, 7, 11]) kotak(ctx, x, 5, 2, 2, gelap);
  // 1 membaca: buku terbuka
  gelembung(ctx, 16);
  kotak(ctx, 16 + 3, 3, 10, 6, '#8b5e3c');
  kotak(ctx, 16 + 4, 3, 3, 5, '#f4e9d0');
  kotak(ctx, 16 + 9, 3, 3, 5, '#f4e9d0');
  kotak(ctx, 16 + 4, 5, 3, 1, '#b8a888');
  kotak(ctx, 16 + 9, 5, 3, 1, '#b8a888');
  // 2 menunggu izin: tanda seru di gelembung kuning
  gelembung(ctx, 32, '#ffd166');
  kotak(ctx, 32 + 7, 2, 2, 5, '#d62828');
  kotak(ctx, 32 + 7, 8, 2, 2, '#d62828');
  // 3 selesai: centang hijau
  gelembung(ctx, 48);
  const centang = [[4, 6], [5, 7], [6, 8], [7, 7], [8, 6], [9, 5], [10, 4], [11, 3]];
  for (const [x, y] of centang) kotak(ctx, 48 + x, y, 2, 2, '#2a9d8f');
  // 4 santai: huruf z
  gelembung(ctx, 64);
  kotak(ctx, 64 + 3, 4, 5, 1, gelap);
  for (let i = 0; i < 4; i++) titik(ctx, 64 + 6 - i, 5 + i, gelap);
  kotak(ctx, 64 + 3, 8, 5, 1, gelap);
  kotak(ctx, 64 + 9, 3, 3, 1, gelap);
  titik(ctx, 64 + 10, 4, gelap);
  kotak(ctx, 64 + 9, 5, 3, 1, gelap);
  fs.writeFileSync(path.join(folderAset, 'ikon.png'), kanvas.toBuffer('image/png'));
}

// ---------- PETA RUANGAN (format Tiled JSON) ----------
function lapisanKosong() {
  return new Array(LEBAR_PETA * TINGGI_PETA).fill(0);
}
function taruh(data, x, y, id) {
  data[y * LEBAR_PETA + x] = id + 1; // gid Tiled = id + 1 (0 berarti kosong)
}

const PINTU = [9, 10];
const MEJA = [[2, 3], [6, 3], [10, 3], [2, 7], [6, 7], [10, 7]]; // kursi ada tepat di bawah tiap meja
const SANTAI = [[16, 3], [13, 8], [16, 8], [14, 10]]; // dibuat berjauhan supaya label tidak bertumpuk

function buatPeta() {
  const lantaiData = lapisanKosong();
  const dindingData = lapisanKosong();
  const perabotData = lapisanKosong();

  for (let y = 0; y < TINGGI_PETA; y++) {
    for (let x = 0; x < LEBAR_PETA; x++) {
      const tepi = x === 0 || x === LEBAR_PETA - 1 || y === 0 || y === TINGGI_PETA - 1;
      if (y === TINGGI_PETA - 1 && PINTU.includes(x)) { taruh(lantaiData, x, y, T.keset); continue; }
      if (tepi) { taruh(dindingData, x, y, T.tepi); continue; }
      if (y === 1) { taruh(dindingData, x, y, T.dinding); continue; }
      const karpet = x >= 13 && x <= 17 && y >= 8 && y <= 10;
      taruh(lantaiData, x, y, karpet ? T.karpet : ((x * 7 + y * 3) % 5 === 0 ? T.lantaiB : T.lantaiA));
    }
  }
  // hiasan dinding belakang
  taruh(dindingData, 3, 1, T.jendela);
  taruh(dindingData, 5, 1, T.jendela);
  taruh(dindingData, 8, 1, T.papanKiri);
  taruh(dindingData, 9, 1, T.papanKanan);
  taruh(dindingData, 12, 1, T.rakBuku);
  taruh(dindingData, 13, 1, T.rakBuku);
  taruh(dindingData, 16, 1, T.jendela);

  // meja kerja + kursi
  for (const [x, y] of MEJA) {
    taruh(perabotData, x, y, T.mejaMonitor);
    taruh(perabotData, x + 1, y, T.mejaKertas);
    taruh(perabotData, x, y + 1, T.kursi);
  }
  // pojok santai
  taruh(perabotData, 16, 2, T.dispenser);
  taruh(perabotData, 14, 7, T.sofaKiri);
  taruh(perabotData, 15, 7, T.sofaKanan);
  taruh(perabotData, 14, 9, T.mejaKopi);
  taruh(perabotData, 15, 9, T.mejaKopi);
  for (const [x, y] of [[1, 2], [18, 2], [1, 11], [18, 11]]) taruh(perabotData, x, y, T.tanaman);

  // titik penting (dibaca game untuk tujuan berjalan)
  let idObjek = 1;
  const objek = [];
  const titikObjek = (nama, jenis, tx, ty) => objek.push({
    id: idObjek++, name: nama, type: jenis, point: true, rotation: 0, visible: true,
    width: 0, height: 0, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2,
  });
  titikObjek('pintu', 'pintu', PINTU[0], TINGGI_PETA - 1);
  MEJA.forEach(([x, y], i) => titikObjek(`kursi-${i + 1}`, 'kursi', x, y + 1));
  SANTAI.forEach(([x, y], i) => titikObjek(`santai-${i + 1}`, 'santai', x, y));

  const lapisanTile = (id, nama, data) => ({
    id, name: nama, type: 'tilelayer', data, width: LEBAR_PETA, height: TINGGI_PETA,
    opacity: 1, visible: true, x: 0, y: 0,
  });

  const peta = {
    type: 'map', version: '1.10', tiledversion: '1.11.0', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, compressionlevel: -1,
    width: LEBAR_PETA, height: TINGGI_PETA, tilewidth: TILE, tileheight: TILE,
    nextlayerid: 5, nextobjectid: idObjek,
    properties: [{ name: 'nama', type: 'string', value: 'Ruang Contoh' }],
    layers: [
      lapisanTile(1, 'Lantai', lantaiData),
      lapisanTile(2, 'Dinding', dindingData),
      lapisanTile(3, 'Perabot', perabotData),
      { id: 4, name: 'Titik', type: 'objectgroup', draworder: 'topdown', objects: objek, opacity: 1, visible: true, x: 0, y: 0 },
    ],
    tilesets: [{
      firstgid: 1, name: 'kantor', image: 'tileset-kantor.png',
      imagewidth: KOLOM_TILESET * TILE, imageheight: BARIS_TILESET * TILE,
      tilewidth: TILE, tileheight: TILE, columns: KOLOM_TILESET, tilecount: KOLOM_TILESET * BARIS_TILESET,
      margin: 0, spacing: 0,
      tiles: MENGHALANGI.map((id) => ({ id, properties: [{ name: 'menghalangi', type: 'bool', value: true }] })),
    }],
  };
  fs.writeFileSync(path.join(folderAset, 'ruang-contoh.json'), JSON.stringify(peta, null, 1));
}

buatTileset();
buatKarakter();
buatIkon();
buatPeta();
console.log('Aset sementara selesai dibuat di public/aset/');
