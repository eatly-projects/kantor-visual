// Membaca config/ruangan.json dan mencocokkan folder kerja (cwd) sesi ke ruangan project.

import fs from 'node:fs';
import path from 'node:path';
import { mengandungTerlarang } from './saringan.js';

const BAWAAN = {
  ruangan: [],
  ruanganLain: { id: 'lain', nama: 'Project lain' },
  bacaTranskrip: true,
  menganggurSetelahMenit: 10,
  hapusSetelahMenit: 120,
};

// Samakan bentuk path: huruf kecil, garis miring "/", tanpa "/" di akhir.
export function rapikanPath(p) {
  if (typeof p !== 'string') return '';
  return p.trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

export function muatConfig(berkas) {
  let isi = {};
  try {
    isi = JSON.parse(fs.readFileSync(berkas, 'utf8'));
  } catch (err) {
    console.warn(`[config] ${path.basename(berkas)} tidak bisa dibaca (${err.message}). Pakai pengaturan bawaan.`);
  }
  const config = { ...BAWAAN, ...(isi && typeof isi === 'object' ? isi : {}) };
  const daftar = Array.isArray(config.ruangan) ? config.ruangan : [];
  config.ruangan = daftar
    .filter((r) => r && typeof r.id === 'string' && typeof r.nama === 'string')
    .filter((r) => !mengandungTerlarang(r)) // jaga-jaga: ruangan terlarang tidak pernah dimuat
    .map((r) => ({
      id: r.id,
      nama: r.nama,
      folder: (Array.isArray(r.folder) ? r.folder : [r.folder]).map(rapikanPath).filter(Boolean),
    }));
  if (!config.ruanganLain || typeof config.ruanganLain.nama !== 'string') config.ruanganLain = BAWAAN.ruanganLain;
  return config;
}

// Cari ruangan untuk sebuah cwd. Kecocokan terpanjang menang (subfolder bisa punya ruangan sendiri).
export function cariRuangan(config, cwd) {
  const c = rapikanPath(cwd);
  let terbaik = null;
  let panjang = -1;
  for (const r of config.ruangan) {
    for (const f of r.folder) {
      if ((c === f || c.startsWith(`${f}/`)) && f.length > panjang) {
        terbaik = r;
        panjang = f.length;
      }
    }
  }
  return terbaik ? { id: terbaik.id, nama: terbaik.nama } : { id: config.ruanganLain.id, nama: config.ruanganLain.nama };
}
