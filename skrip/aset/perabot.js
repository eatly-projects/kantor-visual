// Atlas perabot: furnitur Pixel Agents (MIT, sebagian diwarnai ulang) + properti kecil buatan kode.
// Dikemas jadi satu atlas Phaser dengan free-tex-packer-core.

import fs from 'node:fs';
import path from 'node:path';
import texturePacker from 'free-tex-packer-core';
import { PA_ASET, bacaPiksel, ganti_nada, imageDataKeKanvas, createCanvas, kotak, titik } from './alat.js';

const F = (nama, berkas) => path.join(PA_ASET, 'furniture', nama, berkas || `${nama}.png`);

// [nama di atlas, berkas sumber, warna baru (null = asli)]
const DARI_PIXEL_AGENTS = [
  ['meja-putih', F('DESK', 'DESK_FRONT.png'), '#e9e4da'],
  ['meja-walnut', F('DESK', 'DESK_FRONT.png'), '#6b4428'],
  ['monitor-belakang', F('PC', 'PC_BACK.png'), null],
  ['kursi-kantor', F('CUSHIONED_CHAIR', 'CUSHIONED_CHAIR_FRONT.png'), '#2c2d36'],
  ['sofa-hijau-depan', F('SOFA', 'SOFA_FRONT.png'), '#1f6b5a'],
  ['sofa-hijau-belakang', F('SOFA', 'SOFA_BACK.png'), '#1f6b5a'],
  ['sofa-hijau-samping', F('SOFA', 'SOFA_SIDE.png'), '#1f6b5a'],
  ['sofa-cokelat-depan', F('SOFA', 'SOFA_FRONT.png'), '#9a5628'],
  ['sofa-cokelat-belakang', F('SOFA', 'SOFA_BACK.png'), '#9a5628'],
  ['sofa-cokelat-samping', F('SOFA', 'SOFA_SIDE.png'), '#9a5628'],
  ['meja-kopi', F('COFFEE_TABLE'), '#5d3b22'],
  ['kopi', F('COFFEE'), null],
  ['tanaman', F('PLANT'), null],
  ['tanaman-2', F('PLANT_2'), null],
  ['tanaman-besar', F('LARGE_PLANT'), null],
  ['tanaman-gantung', F('HANGING_PLANT'), null],
  ['kaktus', F('CACTUS'), null],
  ['rak-buku-ganda', F('DOUBLE_BOOKSHELF'), null],
  ['rak-buku', F('BOOKSHELF'), null],
  ['papan-tulis', F('WHITEBOARD'), null],
  ['lukisan-besar', F('LARGE_PAINTING'), null],
  ['lukisan-kecil', F('SMALL_PAINTING'), null],
  ['lukisan-kecil-2', F('SMALL_PAINTING_2'), null],
  ['jam-dinding', F('CLOCK'), null],
  ['tempat-sampah', F('BIN'), null],
  ['meja-rapat', F('TABLE_FRONT'), '#5d3b22'],
  ['bangku-biru', F('CUSHIONED_BENCH'), '#2b3a67'],
];

// ---------- properti buatan kode ----------
const EMAS = '#c9a45c';
const EMAS_TERANG = '#e8c987';

function buat(w, h, gambar) {
  const c = createCanvas(w, h);
  gambar(c.getContext('2d'));
  return c;
}

const BUATAN = {
  laptop: () => buat(16, 16, (g) => {
    kotak(g, 3, 6, 10, 8, '#aeb4bf');
    kotak(g, 3, 6, 10, 1, '#d9dde4');
    kotak(g, 4, 7, 8, 6, '#c3c8d1');
    kotak(g, 7, 9, 2, 2, '#f2f4f8');
    kotak(g, 2, 14, 12, 1, '#7d8390');
  }),
  'tablet-gambar': () => buat(16, 16, (g) => {
    kotak(g, 2, 9, 12, 6, '#22232b');
    kotak(g, 3, 10, 10, 4, '#3a3d4a');
    kotak(g, 4, 11, 5, 1, '#e76f51');
    kotak(g, 6, 12, 4, 1, '#2a9d8f');
    titik(g, 12, 7, '#e8e8ee');
    titik(g, 13, 8, '#e8e8ee');
    titik(g, 14, 9, '#22232b');
  }),
  'papan-klip-meja': () => buat(16, 16, (g) => {
    kotak(g, 4, 6, 8, 9, '#7a5230');
    kotak(g, 5, 7, 6, 7, '#f4f1ea');
    kotak(g, 6, 5, 4, 2, EMAS);
    for (const y of [9, 11]) kotak(g, 6, y, 4, 1, '#b8c0c8');
  }),
  'lampu-meja': () => buat(16, 16, (g) => {
    kotak(g, 6, 13, 5, 2, EMAS);
    kotak(g, 8, 6, 1, 7, EMAS);
    kotak(g, 5, 3, 7, 4, '#1f5a4c');
    kotak(g, 5, 6, 7, 1, EMAS_TERANG);
    kotak(g, 6, 7, 5, 1, 'rgba(255, 230, 160, 0.8)');
  }),
  'bar-kiri': () => buat(16, 24, (g) => konter(g, 'kiri')),
  'bar-tengah': () => buat(16, 24, (g) => konter(g, 'tengah')),
  'bar-kanan': () => buat(16, 24, (g) => konter(g, 'kanan')),
  'mesin-kopi': () => buat(16, 16, (g) => {
    kotak(g, 2, 3, 12, 10, '#b9c0cc');
    kotak(g, 3, 4, 10, 3, '#dfe3ea');
    kotak(g, 2, 3, 12, 1, '#eef1f5');
    kotak(g, 4, 8, 2, 3, '#2b2b33');
    kotak(g, 10, 8, 2, 3, '#2b2b33');
    kotak(g, 7, 9, 2, 2, '#f4f1ea');
    titik(g, 12, 5, '#e25b5b');
    kotak(g, 2, 13, 12, 1, '#6d7486');
  }),
  'kursi-bar': () => buat(16, 16, (g) => {
    kotak(g, 4, 3, 8, 4, '#2b2b33');
    kotak(g, 4, 3, 8, 1, '#4a4b58');
    kotak(g, 7, 7, 2, 6, EMAS);
    kotak(g, 5, 13, 6, 1, EMAS);
    kotak(g, 4, 14, 8, 1, 'rgba(0,0,0,0.25)');
  }),
  'lampu-gantung': () => buat(16, 16, (g) => {
    kotak(g, 7, 0, 1, 7, '#2b2b33');
    kotak(g, 4, 7, 8, 3, EMAS);
    kotak(g, 3, 9, 10, 2, EMAS_TERANG);
    kotak(g, 5, 11, 6, 1, 'rgba(255, 236, 180, 0.9)');
  }),
  'meja-resepsionis': () => buat(64, 24, (g) => {
    kotak(g, 0, 0, 64, 7, '#efe9e0');
    kotak(g, 0, 0, 64, 1, '#ffffff');
    for (let x = 3; x < 64; x += 9) titik(g, x, 3, '#d3cabc');
    kotak(g, 0, 7, 64, 1, EMAS);
    kotak(g, 0, 8, 64, 15, '#4a3222');
    for (let x = 2; x < 64; x += 4) kotak(g, x, 8, 1, 15, '#5d4030');
    kotak(g, 26, 11, 12, 9, EMAS);
    kotak(g, 28, 13, 8, 5, '#4a3222');
    kotak(g, 30, 14, 4, 3, EMAS_TERANG);
    kotak(g, 1, 23, 62, 1, 'rgba(0,0,0,0.3)');
  }),
  'meja-eksekutif': () => buat(48, 32, (g) => {
    kotak(g, 0, 2, 48, 18, '#5a3520');
    kotak(g, 0, 2, 48, 1, '#7a4c30');
    kotak(g, 2, 4, 44, 14, '#6b4428');
    kotak(g, 2, 4, 44, 1, EMAS);
    kotak(g, 2, 17, 44, 1, EMAS);
    kotak(g, 0, 20, 48, 9, '#3f2516');
    kotak(g, 4, 22, 40, 5, '#4d2e1b');
    kotak(g, 22, 23, 4, 3, EMAS);
    kotak(g, 1, 29, 4, 3, '#2a1a10');
    kotak(g, 43, 29, 4, 3, '#2a1a10');
    // laptop emas & kertas di atas meja
    kotak(g, 8, 7, 9, 6, '#d8dde5');
    kotak(g, 11, 9, 3, 2, EMAS_TERANG);
    kotak(g, 32, 8, 7, 5, '#f4f1ea');
  }),
  'kursi-eksekutif': () => buat(16, 24, (g) => {
    kotak(g, 2, 0, 12, 16, '#7a3f1e');
    kotak(g, 3, 1, 10, 14, '#9a5628');
    for (let y = 3; y < 15; y += 4) for (let x = 5; x < 13; x += 3) titik(g, x, y, '#6b3518');
    kotak(g, 1, 12, 14, 6, '#7a3f1e');
    kotak(g, 2, 13, 12, 4, '#9a5628');
    kotak(g, 7, 18, 2, 4, '#2b2b33');
    kotak(g, 3, 22, 10, 1, EMAS);
  }),
  'air-mancur': () => buat(48, 48, (g) => {
    // kolam bundar marmer bertepi emas, air biru, pancuran di tengah
    const cx = 24;
    const cy = 30;
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const dx = (x - cx) / 22;
        const dy = (y - cy) / 14;
        const r = dx * dx + dy * dy;
        if (r <= 1) {
          let w = '#e9e3d8';
          if (r > 0.82) w = r > 0.93 ? '#b8954f' : '#f4efe6';
          else if (r <= 0.62) w = (x + y) % 7 === 0 ? '#7fd0f0' : '#3f9fd0';
          g.fillStyle = w;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    kotak(g, 2, 37, 44, 6, '#d9d2c5');
    kotak(g, 2, 42, 44, 1, '#b8954f');
    kotak(g, 4, 43, 40, 2, 'rgba(0,0,0,0.25)');
    // tiang dan mangkuk atas
    kotak(g, 22, 14, 4, 16, '#efe9e0');
    kotak(g, 23, 14, 1, 16, '#ffffff');
    kotak(g, 16, 12, 16, 3, '#e9e3d8');
    kotak(g, 16, 14, 16, 1, '#b8954f');
    kotak(g, 18, 11, 12, 1, '#3f9fd0');
    // pancuran air
    for (let i = 0; i < 9; i++) {
      titik(g, 24, 2 + i, '#bfe9fb');
      titik(g, 22 - Math.floor(i / 2), 4 + i, i % 2 ? '#bfe9fb' : '#7fd0f0');
      titik(g, 26 + Math.floor(i / 2), 4 + i, i % 2 ? '#bfe9fb' : '#7fd0f0');
    }
    for (const [x, y] of [[12, 27], [33, 26], [20, 33], [29, 31]]) titik(g, x, y, '#ffffff');
  }),
  akuarium: () => buat(48, 32, (g) => {
    kotak(g, 0, 0, 48, 22, '#8bb7c9');
    kotak(g, 1, 3, 46, 18, '#2f7fa6');
    kotak(g, 1, 3, 46, 3, '#4fa3c7');
    for (let x = 2; x < 46; x += 6) kotak(g, x, 18 - (x % 4), 2, 3 + (x % 4), '#2f9b63');
    kotak(g, 1, 20, 46, 1, '#e3d4a8');
    const ikan = [[8, 8, '#ff8d14'], [20, 12, '#ffd166'], [33, 7, '#e76f51'], [40, 14, '#ffffff'], [14, 15, '#ff8d14']];
    for (const [x, y, w] of ikan) { kotak(g, x, y, 3, 2, w); titik(g, x - 1, y, w); titik(g, x - 1, y + 1, w); }
    for (const [x, y] of [[12, 5], [27, 10], [37, 4]]) titik(g, x, y, 'rgba(255,255,255,0.7)');
    kotak(g, 0, 0, 48, 1, '#c3cad8');
    kotak(g, 0, 22, 48, 8, '#2b2b33');
    kotak(g, 0, 22, 48, 1, EMAS);
    kotak(g, 2, 30, 44, 2, 'rgba(0,0,0,0.3)');
  }),
};

function konter(g, bagian) {
  kotak(g, 0, 0, 16, 7, '#1f2028');
  for (let x = 1; x < 16; x += 5) titik(g, x, 3, '#3a3a46');
  kotak(g, 0, 0, 16, 1, '#3a3b46');
  kotak(g, 0, 7, 16, 1, EMAS);
  kotak(g, 0, 8, 16, 15, '#4a3222');
  for (let x = 1; x < 16; x += 3) kotak(g, x, 8, 1, 15, '#5d4030');
  if (bagian === 'kiri') kotak(g, 0, 0, 1, 23, EMAS);
  if (bagian === 'kanan') kotak(g, 15, 0, 1, 23, EMAS);
  kotak(g, 0, 23, 16, 1, 'rgba(0,0,0,0.3)');
}

export async function buatAtlasPerabot(folderHasil) {
  const gambar = [];
  const ukuran = {};
  for (const [nama, berkas, warna] of DARI_PIXEL_AGENTS) {
    const data = await bacaPiksel(berkas);
    if (warna) ganti_nada(data, warna);
    const kanvas = imageDataKeKanvas(data);
    ukuran[nama] = [kanvas.width, kanvas.height];
    gambar.push({ path: `${nama}.png`, contents: kanvas.toBuffer('image/png') });
  }
  for (const [nama, fn] of Object.entries(BUATAN)) {
    const kanvas = fn();
    ukuran[nama] = [kanvas.width, kanvas.height];
    gambar.push({ path: `${nama}.png`, contents: kanvas.toBuffer('image/png') });
  }
  const hasil = await texturePacker.packAsync(gambar, {
    textureName: 'perabot',
    width: 512,
    height: 512,
    fixedSize: false,
    padding: 2,
    allowRotation: false,
    allowTrim: false,
    detectIdentical: false,
    exporter: 'PhaserHash',
    removeFileExtension: true,
    prependFolderName: false,
    packer: 'MaxRectsBin',
  });
  if (hasil.length !== 2) throw new Error(`Atlas perabot tidak muat dalam satu lembar (${hasil.length} berkas).`);
  for (const f of hasil) fs.writeFileSync(path.join(folderHasil, f.name), f.buffer);
  return ukuran;
}
