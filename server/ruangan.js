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
  folderAsisten: 'C:\\projects\\kantor-digital\\asisten', // hanya dibaca untuk angka antrean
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

// Cari ruangan dari nama folder transkrip Claude, misalnya "C--projects-1O1-Cabin-Sales-Pickup".
// Claude mengganti semua tanda selain huruf/angka dengan "-", jadi folder config dikodekan dengan cara yang sama.
export function cariRuanganKlaude(config, namaFolder) {
  if (typeof namaFolder !== 'string' || !namaFolder) return null;
  const n = namaFolder.toLowerCase();
  let terbaik = null;
  let panjang = -1;
  for (const r of config.ruangan) {
    for (const f of r.folder) {
      const kode = f.replace(/[^a-z0-9]/g, '-');
      if ((n === kode || n.startsWith(`${kode}-`)) && kode.length > panjang) {
        terbaik = r;
        panjang = kode.length;
      }
    }
  }
  return terbaik ? { id: terbaik.id, nama: terbaik.nama } : { id: config.ruanganLain.id, nama: config.ruanganLain.nama };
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
