// Tileset 16 px "kantor mewah" digambar dengan kode: lantai kayu, marmer, teraso, karpet,
// dinding luar, jendela pemandangan kota (siang/malam), dinding kaca, lift.

import fs from 'node:fs';
import { createCanvas, kotak, titik, acak } from './alat.js';

const UKURAN = 16;
const KOLOM = 16;

const W = {
  kayu: '#b98252', kayuTerang: '#c9935f', kayuGelap: '#9a6a40', kayuGaris: '#86592f', kayuKilap: '#d8a671',
  marmer: '#ece7df', marmerUrat: '#d3cabc', marmerUratTerang: '#f8f5f0', nat: '#ddd6cb',
  teraso: '#d8d2c8', terasoA: '#b8b0a3', terasoB: '#efe9e0', terasoC: '#c9a45c',
  gelap: '#1f2028', gelapUrat: '#353642', emas: '#c9a45c', emasTerang: '#e8c987', emasGelap: '#8f7035',
  barKayu: '#4a3222', barKayuTerang: '#5d4030', barKayuGaris: '#3a271a',
  karpetHijau: '#1d5a4c', karpetHijauTerang: '#246b5b', karpetMerah: '#5e1c2b', karpetMerahTerang: '#702536',
  luar: '#24262f', luarAtas: '#353846', luarGaris: '#43475a',
  kacaRangka: '#8b94a8', kacaRangkaTerang: '#c3cad8',
  dalam: '#efe6d6', panel: '#7a5434', panelTerang: '#8f6640',
};

const registri = [];
export const T = {};
const MENGHALANGI = new Set();

function daftar(nama, gambar, { halang = false } = {}) {
  const id = registri.length;
  registri.push({ nama, gambar });
  T[nama] = id;
  if (halang) MENGHALANGI.add(id);
  return id;
}

// ---------- lantai ----------
function lantaiKayu(c, x, y, v) {
  const r = acak(100 + v);
  kotak(c, x, y, 16, 16, W.kayu);
  for (let p = 0; p < 4; p++) {
    const py = y + p * 4;
    const nada = [W.kayu, W.kayuTerang, W.kayu, W.kayuGelap][(p + v) % 4];
    kotak(c, x, py, 16, 4, nada);
    kotak(c, x, py + 3, 16, 1, W.kayuGaris);
    const sambung = (v * 5 + p * 7) % 16;
    kotak(c, x + sambung, py, 1, 3, W.kayuGaris);
    for (let i = 0; i < 3; i++) titik(c, x + Math.floor(r() * 16), py + Math.floor(r() * 3), r() > 0.5 ? W.kayuKilap : W.kayuGelap);
  }
}
function lantaiMarmer(c, x, y, v) {
  const r = acak(200 + v);
  kotak(c, x, y, 16, 16, W.marmer);
  // urat marmer
  let ux = Math.floor(r() * 16);
  for (let uy = 0; uy < 16; uy++) {
    titik(c, x + ((ux % 16) + 16) % 16, y + uy, W.marmerUrat);
    if (r() > 0.55) titik(c, x + ((ux + 1) % 16 + 16) % 16, y + uy, W.marmerUratTerang);
    ux += r() > 0.5 ? 1 : (r() > 0.5 ? -1 : 0);
  }
  for (let i = 0; i < 5; i++) titik(c, x + Math.floor(r() * 16), y + Math.floor(r() * 16), W.marmerUratTerang);
  // nat tipis tiap 16 px
  kotak(c, x, y + 15, 16, 1, W.nat);
  kotak(c, x + 15, y, 1, 16, W.nat);
  if (v === 3) { kotak(c, x + 6, y + 6, 4, 4, W.emas); kotak(c, x + 7, y + 7, 2, 2, W.emasTerang); }
}
function lantaiTeraso(c, x, y, v) {
  const r = acak(300 + v);
  kotak(c, x, y, 16, 16, W.teraso);
  for (let i = 0; i < 22; i++) titik(c, x + Math.floor(r() * 16), y + Math.floor(r() * 16), [W.terasoA, W.terasoB, W.terasoB, W.terasoC][Math.floor(r() * 4)]);
}
function lantaiGelap(c, x, y, v) {
  const r = acak(400 + v);
  kotak(c, x, y, 16, 16, W.gelap);
  let ux = Math.floor(r() * 16);
  for (let uy = 0; uy < 16; uy++) {
    titik(c, x + ((ux % 16) + 16) % 16, y + uy, r() > 0.75 ? W.emasGelap : W.gelapUrat);
    ux += r() > 0.5 ? 1 : -1;
  }
  kotak(c, x, y + 15, 16, 1, '#17181e');
  kotak(c, x + 15, y, 1, 16, '#17181e');
}
function lantaiBar(c, x, y) {
  // parket tulang ikan gelap
  kotak(c, x, y, 16, 16, W.barKayu);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const px = x + i * 4;
      const py = y + j * 4;
      if ((i + j) % 2) { kotak(c, px, py, 4, 2, W.barKayuTerang); kotak(c, px, py + 3, 4, 1, W.barKayuGaris); }
      else { kotak(c, px, py, 2, 4, W.barKayuTerang); kotak(c, px + 3, py, 1, 4, W.barKayuGaris); }
    }
  }
}

// ---------- karpet 9 potong ----------
function karpet(c, x, y, posisi, dasar, terang) {
  kotak(c, x, y, 16, 16, dasar);
  for (let i = 0; i < 16; i += 4) for (let j = 0; j < 16; j += 4) if ((i + j) % 8 === 0) titik(c, x + i + 1, y + j + 1, terang);
  const [kol, bar] = posisi; // -1 kiri/atas, 0 tengah, 1 kanan/bawah
  const tepi = (cond, fx, fy, fw, fh) => { if (cond) { kotak(c, fx, fy, fw, fh, W.emas); } };
  tepi(bar === -1, x, y + 2, 16, 1);
  tepi(bar === 1, x, y + 13, 16, 1);
  tepi(kol === -1, x + 2, y, 1, 16);
  tepi(kol === 1, x + 13, y, 1, 16);
  if (bar === -1) kotak(c, x, y, 16, 2, dasar);
  if (bar === 1) kotak(c, x, y + 14, 16, 2, dasar);
  if (kol === -1) kotak(c, x, y, 2, 16, dasar);
  if (kol === 1) kotak(c, x + 14, y, 2, 16, dasar);
  // jumbai emas di tepi
  if (bar === -1) for (let i = 0; i < 16; i += 2) titik(c, x + i, y, W.emasGelap);
  if (bar === 1) for (let i = 0; i < 16; i += 2) titik(c, x + i, y + 15, W.emasGelap);
}

// ---------- dinding ----------
function luarAtas(c, x, y) {
  kotak(c, x, y, 16, 16, W.luar);
  kotak(c, x, y, 16, 2, W.luarAtas);
  kotak(c, x, y + 13, 16, 1, W.emas);
  kotak(c, x, y + 14, 16, 2, W.luarGaris);
}
function luarSisi(c, x, y) {
  kotak(c, x, y, 16, 16, W.luar);
  kotak(c, x + 7, y, 2, 16, W.luarGaris);
}

// Jendela kota: 2 kotak tinggi (atas = langit, bawah = gedung). varian gedung beda-beda.
function jendelaKota(c, x, y, bagian, malam, varian) {
  const r = acak(500 + varian * 13 + (malam ? 7 : 0));
  // bingkai
  if (bagian === 'atas') {
    const langit = malam ? ['#131a35', '#1b2447', '#25305a', '#2f3b6a'] : ['#7fb6e6', '#92c3ec', '#a7d0f0', '#bcdcf3'];
    for (let i = 0; i < 4; i++) kotak(c, x, y + i * 4, 16, 4, langit[i]);
    if (malam) for (let i = 0; i < 3; i++) titik(c, x + Math.floor(r() * 16), y + Math.floor(r() * 10), '#e8eaf7');
    else if (varian % 3 === 0) { kotak(c, x + 3, y + 4, 6, 2, '#eef6fc'); kotak(c, x + 5, y + 3, 4, 1, '#eef6fc'); }
    // gedung tinggi yang menyentuh bagian atas
    const tinggi = [6, 9, 4, 11, 7][varian % 5];
    const gx = x + 2 + (varian * 5) % 9;
    kotak(c, gx, y + 16 - tinggi, 5, tinggi, malam ? '#0f1428' : '#5d7a9c');
    for (let wy = y + 17 - tinggi; wy < y + 16; wy += 2) for (let wx = gx + 1; wx < gx + 5; wx += 2) if (r() > 0.35) titik(c, wx, wy, malam ? '#f3d27a' : '#a9c4de');
  } else {
    kotak(c, x, y, 16, 16, malam ? '#2f3b6a' : '#bcdcf3');
    const gedung = [[0, 12, 5], [5, 15, 4], [9, 9, 4], [13, 13, 3]];
    for (const [gx, gt, gw] of gedung) {
      const sx = x + ((gx + varian * 3) % 16);
      const lebar = Math.min(gw, x + 16 - sx);
      const atas = y + 16 - gt;
      kotak(c, sx, atas, lebar, gt, malam ? '#141a33' : '#6e8aab');
      for (let wy = atas + 1; wy < y + 15; wy += 2) for (let wx = sx + 1; wx < sx + lebar; wx += 2) if (r() > 0.4) titik(c, wx, wy, malam ? '#ffd877' : '#c4d7ea');
    }
    kotak(c, x, y + 14, 16, 2, '#3a3d4c');
    kotak(c, x, y + 13, 16, 1, W.emas);
  }
  // pantulan kaca
  if (!malam) for (let i = 0; i < 4; i++) titik(c, x + 10 + i, y + (bagian === 'atas' ? 2 : 1) + i, 'rgba(255,255,255,0.55)');
  kotak(c, x, y, 1, 16, '#2e313d');
}
function tiang(c, x, y, bagian) {
  kotak(c, x, y, 16, 16, W.luar);
  kotak(c, x + 5, y, 6, 16, '#3c4050');
  kotak(c, x + 6, y, 1, 16, '#565b70');
  if (bagian === 'bawah') { kotak(c, x, y + 13, 16, 1, W.emas); kotak(c, x, y + 14, 16, 2, '#3a3d4c'); }
}

// Dinding kaca ruangan. Atas = muka kaca setinggi 12 px; sisi & bawah = kaca tipis dilihat dari atas.
function kacaAtas(c, x, y, rangka, rangkaTerang) {
  kotak(c, x, y + 1, 16, 12, 'rgba(165, 215, 238, 0.42)');
  for (let i = 0; i < 6; i++) titik(c, x + 3 + i, y + 10 - i, 'rgba(255,255,255,0.7)');
  for (let i = 0; i < 3; i++) titik(c, x + 11 + i, y + 10 - i, 'rgba(255,255,255,0.45)');
  kotak(c, x, y, 16, 1, rangkaTerang);
  kotak(c, x, y + 13, 16, 2, rangka);
  kotak(c, x, y + 15, 16, 1, 'rgba(0,0,0,0.25)');
}
function kacaV(c, x, y, rangka, rangkaTerang) {
  kotak(c, x + 5, y, 6, 16, 'rgba(165, 215, 238, 0.45)');
  kotak(c, x + 5, y, 1, 16, rangka);
  kotak(c, x + 10, y, 1, 16, rangka);
  kotak(c, x + 6, y, 1, 16, rangkaTerang);
  kotak(c, x + 11, y, 1, 16, 'rgba(0,0,0,0.18)');
}
function kacaH(c, x, y, rangka, rangkaTerang) {
  kotak(c, x, y + 4, 16, 7, 'rgba(165, 215, 238, 0.45)');
  kotak(c, x, y + 4, 16, 1, rangkaTerang);
  kotak(c, x, y + 10, 16, 1, rangka);
  for (let i = 0; i < 3; i++) titik(c, x + 4 + i * 4, y + 6, 'rgba(255,255,255,0.6)');
  kotak(c, x, y + 11, 16, 1, 'rgba(0,0,0,0.2)');
}
function tiangKaca(c, x, y, rangka, rangkaTerang) {
  kotak(c, x + 4, y + 2, 8, 12, rangka);
  kotak(c, x + 5, y + 3, 2, 10, rangkaTerang);
  kotak(c, x + 4, y + 14, 8, 1, 'rgba(0,0,0,0.25)');
}
function pintuKaca(c, x, y, kiri, rangka, rangkaTerang) {
  // daun pintu geser terbuka, menempel di sisi
  const dx = kiri ? 0 : 9;
  kotak(c, x + dx, y + 4, 7, 7, 'rgba(165, 215, 238, 0.5)');
  kotak(c, x + dx, y + 4, 7, 1, rangkaTerang);
  kotak(c, x + dx, y + 10, 7, 1, rangka);
  kotak(c, x + (kiri ? 7 : 8), y + 3, 1, 9, '#e8c987');
}
function dindingDalam(c, x, y) {
  kotak(c, x, y, 16, 16, W.dalam);
  for (let i = 0; i < 16; i += 4) kotak(c, x + i, y, 1, 12, '#e3d8c4');
  kotak(c, x, y + 12, 16, 1, W.emas);
  kotak(c, x, y + 13, 16, 3, W.panel);
}
function dindingPanel(c, x, y) {
  kotak(c, x, y, 16, 16, W.panel);
  for (let i = 0; i < 16; i += 3) kotak(c, x + i, y, 1, 13, W.panelTerang);
  kotak(c, x, y + 12, 16, 1, W.emas);
  kotak(c, x, y + 13, 16, 3, '#5a3c24');
}
function lift(c, x, y, bagian, kiri) {
  kotak(c, x, y, 16, 16, W.luar);
  if (bagian === 'atas') {
    kotak(c, x + (kiri ? 2 : 0), y + 4, kiri ? 14 : 14, 12, '#9aa3b5');
    kotak(c, x + (kiri ? 2 : 0), y + 3, 14, 1, W.emas);
    if (kiri) { kotak(c, x + 2, y + 3, 1, 13, W.emas); kotak(c, x + 12, y + 0, 8, 3, '#111'); titik(c, x + 14, y + 1, '#ffb347'); titik(c, x + 15, y + 1, '#ffb347'); }
    else { kotak(c, x + 13, y + 3, 1, 13, W.emas); }
    kotak(c, x + (kiri ? 15 : 0), y + 4, 1, 12, '#6d7486');
  } else {
    kotak(c, x + (kiri ? 2 : 0), y, 14, 13, '#9aa3b5');
    kotak(c, x + (kiri ? 15 : 0), y, 1, 13, '#6d7486');
    if (kiri) kotak(c, x + 2, y, 1, 13, W.emas); else kotak(c, x + 13, y, 1, 13, W.emas);
    kotak(c, x, y + 13, 16, 1, W.emas);
    kotak(c, x, y + 14, 16, 2, '#3a3d4c');
  }
}

// ---------- daftar tile (urutan = id) ----------
for (let v = 0; v < 3; v++) daftar(`kayu${v}`, (c, x, y) => lantaiKayu(c, x, y, v));
for (let v = 0; v < 4; v++) daftar(`marmer${v}`, (c, x, y) => lantaiMarmer(c, x, y, v));
for (let v = 0; v < 2; v++) daftar(`teraso${v}`, (c, x, y) => lantaiTeraso(c, x, y, v));
for (let v = 0; v < 2; v++) daftar(`gelap${v}`, (c, x, y) => lantaiGelap(c, x, y, v));
daftar('bar', lantaiBar);
const POS9 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
POS9.forEach((p, i) => daftar(`karpetHijau${i}`, (c, x, y) => karpet(c, x, y, p, W.karpetHijau, W.karpetHijauTerang)));
POS9.forEach((p, i) => daftar(`karpetMerah${i}`, (c, x, y) => karpet(c, x, y, p, W.karpetMerah, W.karpetMerahTerang)));
POS9.forEach((p, i) => daftar(`karpetBiru${i}`, (c, x, y) => karpet(c, x, y, p, '#1e2947', '#28355c')));
daftar('luarAtas', luarAtas, { halang: true });
daftar('luarSisi', luarSisi, { halang: true });
for (const malam of [false, true]) {
  for (let v = 0; v < 4; v++) {
    daftar(`jendelaAtas${malam ? 'Malam' : 'Siang'}${v}`, (c, x, y) => jendelaKota(c, x, y, 'atas', malam, v), { halang: true });
    daftar(`jendelaBawah${malam ? 'Malam' : 'Siang'}${v}`, (c, x, y) => jendelaKota(c, x, y, 'bawah', malam, v), { halang: true });
  }
}
daftar('tiangAtas', (c, x, y) => tiang(c, x, y, 'atas'), { halang: true });
daftar('tiangBawah', (c, x, y) => tiang(c, x, y, 'bawah'), { halang: true });
for (const [nama, rangka, terang] of [['', W.kacaRangka, W.kacaRangkaTerang], ['Emas', W.emasGelap, W.emasTerang]]) {
  daftar(`kacaAtas${nama}`, (c, x, y) => kacaAtas(c, x, y, rangka, terang), { halang: true });
  daftar(`kacaV${nama}`, (c, x, y) => kacaV(c, x, y, rangka, terang), { halang: true });
  daftar(`kacaH${nama}`, (c, x, y) => kacaH(c, x, y, rangka, terang), { halang: true });
  daftar(`tiangKaca${nama}`, (c, x, y) => tiangKaca(c, x, y, rangka, terang), { halang: true });
  daftar(`pintuKiri${nama}`, (c, x, y) => pintuKaca(c, x, y, true, rangka, terang));
  daftar(`pintuKanan${nama}`, (c, x, y) => pintuKaca(c, x, y, false, rangka, terang));
}
daftar('dindingDalam', dindingDalam, { halang: true });
daftar('dindingPanel', dindingPanel, { halang: true });
daftar('liftKiriAtas', (c, x, y) => lift(c, x, y, 'atas', true), { halang: true });
daftar('liftKananAtas', (c, x, y) => lift(c, x, y, 'atas', false), { halang: true });
daftar('liftKiriBawah', (c, x, y) => lift(c, x, y, 'bawah', true), { halang: true });
daftar('liftKananBawah', (c, x, y) => lift(c, x, y, 'bawah', false), { halang: true });

export const KOLOM_TILESET = KOLOM;

export function buatTileset(berkasHasil) {
  const baris = Math.ceil(registri.length / KOLOM);
  const kanvas = createCanvas(KOLOM * UKURAN, baris * UKURAN);
  const ctx = kanvas.getContext('2d');
  registri.forEach((t, id) => t.gambar(ctx, (id % KOLOM) * UKURAN, Math.floor(id / KOLOM) * UKURAN));
  fs.writeFileSync(berkasHasil, kanvas.toBuffer('image/png'));
  return {
    jumlah: registri.length,
    lebar: KOLOM * UKURAN,
    tinggi: baris * UKURAN,
    halang: [...MENGHALANGI],
  };
}
