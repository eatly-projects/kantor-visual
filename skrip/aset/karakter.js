// Merakit karakter dari "lemari baju" Pixel Agents (MIT): badan, mata, rambut, baju, celana, sepatu, aksesori.
// Tiap lembar 128x96: 3 baris arah (bawah, atas, kanan) x 8 frame 16x32
// (jalan 1-3, mengetik 1-2, membaca 1-2, duduk).

import fs from 'node:fs';
import path from 'node:path';
import { PA_ART, bacaPiksel, tukarWarna, warnaiAbu, imageDataKeKanvas, createCanvas, kotak, titik } from './alat.js';

const lemari = JSON.parse(fs.readFileSync(path.join(PA_ART, 'wardrobe.json'), 'utf8'));
const LEBAR = 128;
const TINGGI = 96;

function swapBadan(id, kulit) {
  const part = lemari.parts.body.find((p) => p.id === id);
  return part && part.swaps ? part.swaps[kulit] : null;
}
function swapBernama(slot, id, nama) {
  const part = (lemari.parts[slot] || []).find((p) => p.id === id);
  return part && part.swaps ? part.swaps[nama] : null;
}

async function lapisan(berkas, { warna, swap, mentah } = {}) {
  if (!fs.existsSync(berkas)) return null;
  const data = await bacaPiksel(berkas);
  if (swap) tukarWarna(data, swap);
  else if (warna && !mentah) warnaiAbu(data, warna);
  return imageDataKeKanvas(data);
}

// Urutan gambar dari bawah ke atas, sama seperti Pixel Agents.
export async function rakitKarakter(r) {
  const kanvas = createCanvas(LEBAR, TINGGI);
  const ctx = kanvas.getContext('2d');
  const tambah = async (berkas, opsi) => {
    const l = await lapisan(berkas, opsi);
    if (l) ctx.drawImage(l, 0, 0);
  };
  const p = (...bagian) => path.join(PA_ART, ...bagian);

  await tambah(p('body', `${r.badan}.png`), { swap: r.kulit ? swapBadan(r.badan, r.kulit) : null });
  await tambah(p('eyes', r.mata || 'plain', 'whites.png'), { mentah: true });
  await tambah(p('eyes', r.mata || 'plain', 'iris.both.png'), { warna: r.warnaMata || '#3b2a20' });
  await tambah(p('eyes', r.mata || 'plain', 'lashes.png'), { mentah: true });
  if (r.celana) await tambah(p('pants', `${r.celana}.png`), { warna: r.warnaCelana });
  if (r.atasan) await tambah(p('top', `${r.atasan}.png`), { warna: r.warnaAtasan });
  if (r.setelan) await tambah(p('full', `${r.setelan}.png`), { warna: r.warnaSetelan, mentah: !r.warnaSetelan });
  if (r.dasi) await tambah(p('tie', `${r.dasi}.png`), { warna: r.warnaDasi });
  if (r.jaket) await tambah(p('jacket', `${r.jaket}.png`), { warna: r.warnaJaket });
  if (r.tali) await tambah(p('lanyard', 'lanyard.png'), { warna: r.warnaTali || '#2f6fd0' });
  if (r.kalung) await tambah(p('necklace', `${r.kalung}.png`), { swap: swapBernama('necklace', r.kalung, 'Silver') });
  if (r.jam) await tambah(p('watch', `${r.jam}.png`), { swap: swapBernama('watch', r.jam, r.warnaJam || 'Silver') });
  if (r.sepatu) await tambah(p('shoes', `${r.sepatu}.png`), { warna: r.warnaSepatu });
  if (r.rambut) await tambah(p('hair', `${r.rambut}.png`), { warna: r.warnaRambut });
  if (r.anting) await tambah(p('earrings', 'earrings.png'), { swap: swapBernama('earrings', 'earrings', 'Rose gold') });
  if (r.jenggot) await tambah(p('beard', `${r.jenggot}.png`), { swap: swapBernama('beard', r.jenggot, r.warnaJenggot || 'Black') });
  if (r.kacamata) await tambah(p('shades', `${r.kacamata}.png`), { swap: swapBernama('shades', r.kacamata, r.warnaKacamata || 'Tortoise') });
  // properti kertas muncul di frame membaca
  await tambah(p('props', 'paper.png'), { mentah: true });

  if (r.papanKlip) gambarPapanKlip(ctx);
  return kanvas;
}

// PM membawa papan klip di frame jalan/berdiri (arah bawah dan kanan).
function gambarPapanKlip(ctx) {
  for (const baris of [0, 2]) {
    for (const f of [0, 1, 2]) {
      const ox = f * 16 + (baris === 2 ? 9 : 10);
      const oy = baris * 32 + 19;
      kotak(ctx, ox, oy, 4, 5, '#7a5230');
      kotak(ctx, ox + 1, oy + 1, 2, 3, '#f4f1ea');
      titik(ctx, ox + 1, oy, '#c9a45c');
      titik(ctx, ox + 2, oy, '#c9a45c');
    }
  }
}

// Resep tiap peran. Variasi supaya tiap ruangan tidak kembar.
export const RESEP = {
  pm: [
    { badan: 'flat', kulit: 'Tan', rambut: 'parted', warnaRambut: '#2a1c14', atasan: 'long_sleeved_shirt', warnaAtasan: '#eceae4', jaket: 'blazer', warnaJaket: '#263659', celana: 'jeans', warnaCelana: '#2f3340', sepatu: 'boots', warnaSepatu: '#4a2f1d', kacamata: 'glasses', jam: 'watch', papanKlip: true },
    { badan: 'bust', rambut: 'bob', warnaRambut: '#3b2418', atasan: 'long_sleeved_shirt', warnaAtasan: '#f1ede6', jaket: 'blazer', warnaJaket: '#5a2a3a', celana: 'skirt', warnaCelana: '#2b2b33', sepatu: 'boots', warnaSepatu: '#1f1f24', anting: true, jam: 'watch', papanKlip: true },
  ],
  engineer: [
    { badan: 'flat', rambut: 'short', warnaRambut: '#342218', atasan: 'tshirt', warnaAtasan: '#2f6fd0', celana: 'jeans', warnaCelana: '#2d4a7a', sepatu: 'sneakers', warnaSepatu: '#e8e8ee' },
    { badan: 'flat', kulit: 'Dark', rambut: 'mop', warnaRambut: '#1a1412', atasan: 'tshirt', warnaAtasan: '#1f2233', jaket: 'bomber', warnaJaket: '#3fa37a', celana: 'jeans', warnaCelana: '#262a36', sepatu: 'sneakers', warnaSepatu: '#f0f0f0', kacamata: 'glasses' },
    { badan: 'bust', kulit: 'Pale', rambut: 'high_ponytail', warnaRambut: '#8d2d27', atasan: 'tshirt', warnaAtasan: '#e0b45c', celana: 'low_cut_jeans', warnaCelana: '#2d4a7a', sepatu: 'sneakers', warnaSepatu: '#ffffff' },
    { badan: 'flat', kulit: 'Tan', rambut: 'spiky', warnaRambut: '#57351a', atasan: 'long_sleeved_shirt', warnaAtasan: '#6b5a4a', celana: 'jeans', warnaCelana: '#1f2233', sepatu: 'sneakers', warnaSepatu: '#d9d9e3', jenggot: 'stubble' },
    { badan: 'bust', kulit: 'Tan', rambut: 'long', warnaRambut: '#241812', atasan: 'tshirt', warnaAtasan: '#a0386e', jaket: 'open_shirt', warnaJaket: '#35406b', celana: 'jeans', warnaCelana: '#2d4a7a', sepatu: 'sneakers', warnaSepatu: '#e8e8ee', kacamata: 'glasses' },
    { badan: 'flat', kulit: 'Pale', rambut: 'side_swept', warnaRambut: '#cc741d', atasan: 'tshirt', warnaAtasan: '#3fa37a', celana: 'jeans', warnaCelana: '#35406b', sepatu: 'sneakers', warnaSepatu: '#1f2233' },
  ],
  tester: [
    { badan: 'flat', rambut: 'short', warnaRambut: '#1f1612', atasan: 'turtleneck', warnaAtasan: '#e07b39', celana: 'jeans', warnaCelana: '#2f3340', sepatu: 'sneakers', warnaSepatu: '#f0f0f0', kacamata: 'glasses', tali: true, warnaTali: '#d14249' },
    { badan: 'bust', kulit: 'Dark', rambut: 'shoulder_length', warnaRambut: '#1a1412', atasan: 'long_sleeved_shirt', warnaAtasan: '#e8c07a', celana: 'jeans', warnaCelana: '#262a36', sepatu: 'boots', warnaSepatu: '#3a2a1e', tali: true, warnaTali: '#d14249' },
  ],
  designer: [
    { badan: 'bust', rambut: 'long_waves', warnaRambut: '#31a595', atasan: 'turtleneck', warnaAtasan: '#1f1f26', celana: 'long_skirt', warnaCelana: '#c9a45c', sepatu: 'boots', warnaSepatu: '#1f1f24', anting: true, kalung: 'necklace' },
    { badan: 'flat', kulit: 'Tan', rambut: 'bowl_cut', warnaRambut: '#a53175', atasan: 'tshirt', warnaAtasan: '#f4efe6', jaket: 'vest', warnaJaket: '#d14249', celana: 'jeans', warnaCelana: '#1f2233', sepatu: 'sneakers', warnaSepatu: '#e0b45c' },
    { badan: 'bust', kulit: 'Pale', rambut: 'low_ponytail', warnaRambut: '#e6c27a', atasan: 'tank_long', warnaAtasan: '#7531a5', celana: 'jeans', warnaCelana: '#35406b', sepatu: 'sneakers', warnaSepatu: '#ffffff', anting: true },
    { badan: 'flat', kulit: 'Dark', rambut: 'mop', warnaRambut: '#75a531', atasan: 'turtleneck', warnaAtasan: '#ff8d14', celana: 'jeans', warnaCelana: '#262a36', sepatu: 'boots', warnaSepatu: '#2b2b33', kacamata: 'glasses', warnaKacamata: 'Pink' },
  ],
  // T174: petugas Notulen (rompi hijau tua + tali tanda pengenal + papan klip), dua variasi bergantian antar ruangan.
  notulen: [
    { badan: 'flat', kulit: 'Pale', rambut: 'parted', warnaRambut: '#4a3222', atasan: 'long_sleeved_shirt', warnaAtasan: '#f4efe6', jaket: 'vest', warnaJaket: '#2f6f62', celana: 'jeans', warnaCelana: '#2b2b33', sepatu: 'boots', warnaSepatu: '#3a2a1e', kacamata: 'glasses', tali: true, warnaTali: '#2f6f62', papanKlip: true },
    { badan: 'bust', kulit: 'Tan', rambut: 'bob', warnaRambut: '#1f1612', atasan: 'long_sleeved_shirt', warnaAtasan: '#f1ede6', jaket: 'vest', warnaJaket: '#2f6f62', celana: 'long_skirt', warnaCelana: '#35406b', sepatu: 'boots', warnaSepatu: '#1f1f24', kacamata: 'glasses', tali: true, warnaTali: '#2f6f62', papanKlip: true },
  ],
  asisten: [
    { badan: 'flat', kulit: 'Tan', rambut: 'slicked_back', warnaRambut: '#16110e', setelan: 'suit_and_tie', dasi: 'suit_and_tie', warnaDasi: '#c9a45c', sepatu: 'boots', warnaSepatu: '#141418', jam: 'watch', warnaJam: 'Rose gold', kacamata: 'glasses', warnaKacamata: 'Aviator' },
  ],
};

// Semua lembar ditumpuk ke bawah dalam satu PNG (128 x 96*n). Hasil: indeks lembar per peran.
export async function buatLembarKarakter(berkasHasil) {
  const daftar = [];
  for (const [peran, resep] of Object.entries(RESEP)) resep.forEach((r, i) => daftar.push({ peran, ke: i, r }));
  const kanvas = createCanvas(LEBAR, TINGGI * daftar.length);
  const ctx = kanvas.getContext('2d');
  const indeks = {};
  for (let i = 0; i < daftar.length; i++) {
    const { peran, r } = daftar[i];
    ctx.drawImage(await rakitKarakter(r), 0, i * TINGGI);
    (indeks[peran] ||= []).push(i);
  }
  fs.writeFileSync(berkasHasil, kanvas.toBuffer('image/png'));
  return indeks;
}
