// Ringkasan antrean Asisten Pribadi, HANYA ANGKA, dibaca (tidak pernah ditulis) dari
// <folderAsisten>/data/antrian.json dan menunggu-lutfi.json milik project asisten.
// Isi pesan, nama peminta, dan judul tugas tidak pernah dibaca keluar dari fungsi ini.

import fs from 'node:fs';
import path from 'node:path';
import { mengandungTerlarang } from './saringan.js';
import { cariRuangan } from './ruangan.js';

// ---------- kejadian dari program asisten (POST /kejadian dengan "sumber": "asisten") ----------
const JENIS_ASISTEN = new Set(['kirim_tugas', 'tugas_selesai', 'tanya_lutfi']);
let nomorKabar = 0;

// Hasil: null (bukan kejadian asisten), { tolak: alasan }, { dibuang: true }, atau { kabar }.
// Field lain diabaikan. Tidak pernah melempar galat.
export function bacaKejadianAsisten(body, config) {
  if (!body || typeof body !== 'object' || body.sumber !== 'asisten') return null;
  const jenis = typeof body.jenis === 'string' ? body.jenis : '';
  if (!JENIS_ASISTEN.has(jenis)) return { tolak: 'jenis tidak dikenal' };
  const folder = typeof body.proyek_folder === 'string' && body.proyek_folder.length <= 1000 ? body.proyek_folder.trim() : '';
  if (jenis !== 'tanya_lutfi' && !folder) return { tolak: 'proyek_folder kosong' };
  let ringkas = typeof body.ringkas === 'string' ? body.ringkas.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (ringkas.length > 140) ringkas = `${ringkas.slice(0, 139)}…`;
  // saringan wajib juga berlaku untuk folder project dan ringkasan yang akan tampil di layar
  if (mengandungTerlarang(folder, ringkas)) return { dibuang: true };
  const ruang = folder ? cariRuangan(config, folder) : { id: 'asisten', nama: 'Asisten Pribadi' };
  nomorKabar += 1;
  return { kabar: { id: nomorKabar, aksi: jenis, ruangan: ruang.id, namaRuangan: ruang.nama, ringkas, waktu: Date.now() } };
}

function bacaJson(berkas) {
  try {
    return JSON.parse(fs.readFileSync(berkas, 'utf8'));
  } catch {
    return null;
  }
}

export function ringkasAsisten(folderAsisten) {
  if (typeof folderAsisten !== 'string' || !folderAsisten) return { ada: false };
  const antrian = bacaJson(path.join(folderAsisten, 'data', 'antrian.json'));
  const menunggu = bacaJson(path.join(folderAsisten, 'data', 'menunggu-lutfi.json'));
  if (!antrian && !menunggu) return { ada: false };
  let berjalan = 0;
  let antri = 0;
  const proyek = antrian && typeof antrian.proyek === 'object' && antrian.proyek ? antrian.proyek : {};
  for (const [nama, r] of Object.entries(proyek)) {
    if (mengandungTerlarang(nama) || !r || typeof r !== 'object') continue;
    if (r.berjalan) berjalan++;
    if (Array.isArray(r.antri)) antri += r.antri.length;
  }
  const daftar = menunggu && Array.isArray(menunggu.daftar) ? menunggu.daftar : [];
  const menungguLutfi = daftar.filter((x) => x && x.status === 'menunggu').length;
  return { ada: true, berjalan, antri, menungguLutfi };
}
