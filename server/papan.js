// PAPAN TUGAS dari Asisten (<folderAsisten>/data/papan.json, ditulis Mandor setiap antrian berubah).
// Dibaca HANYA-BACA, disaring, lalu disiarkan ke tampilan: daftar tugas per ruangan + ruangan menyala kalau ada tugas.
// Juga: folder kerja pekerja (worktree, misalnya C:\projects\kantor-digital\worktree\absensi\T3-...) dipetakan ke
// ruangan project-nya, supaya kerjaan Absensi tidak terbaca sebagai ruangan Kantor Digital.

import fs from 'node:fs';
import path from 'node:path';
import { mengandungTerlarang } from './saringan.js';
import { cariRuangan, rapikanPath } from './ruangan.js';

const STATUS_DIKENAL = new Set(['berjalan', 'antri', 'menunggu_izin', 'dikerjakan_lutfi', 'selesai', 'setengah', 'gagal', 'batal', 'berhenti']);
const teks = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');

// Folder worktree tiap project ditambahkan ke ruangan yang sama dengan folder project-nya (kecocokan terpanjang menang).
function pasangFolderWorktree(config, papan) {
  const akar = rapikanPath(papan.worktree);
  if (!akar) return;
  for (const p of Array.isArray(papan.proyek) ? papan.proyek : []) {
    if (!p || typeof p.kode !== 'string' || !/^[a-z0-9-]+$/.test(p.kode)) continue;
    const idRuang = cariRuangan(config, p.folder).id; // kecocokan terpanjang (Asisten ≠ Kantor Digital)
    const ruang = config.ruangan.find((r) => r.id === idRuang);
    const folderWt = `${akar}/${p.kode}`;
    if (ruang && !ruang.folder.includes(folderWt)) ruang.folder.push(folderWt);
  }
}

export function ringkasPapan(config, papan) {
  if (!papan || typeof papan !== 'object') return { ada: false, tugas: [], riset: [] };
  pasangFolderWorktree(config, papan);
  const tugas = [];
  for (const t of Array.isArray(papan.tugas) ? papan.tugas : []) {
    if (!t || typeof t !== 'object' || !STATUS_DIKENAL.has(t.status)) continue;
    if (mengandungTerlarang(t.folder, t.judul, t.proyek)) continue; // saringan wajib
    const ruang = t.folder ? cariRuangan(config, t.folder) : { id: config.ruanganLain.id, nama: t.proyek || config.ruanganLain.nama };
    tugas.push({
      id: teks(t.id, 12), proyek: teks(t.proyek, 60), ruangan: ruang.id, namaRuangan: ruang.nama, judul: teks(t.judul, 100),
      peminta: teks(t.peminta, 80), status: t.status, sejak: Date.parse(t.sejak) || null, selesai: Date.parse(t.selesai_pada) || null,
      urutan: Number.isFinite(t.urutan) ? t.urutan : null, kode: teks(t.kode, 8),
    });
  }
  const riset = (Array.isArray(papan.riset) ? papan.riset : []).filter((r) => r && !mengandungTerlarang(r.permintaan))
    .map((r) => ({ id: teks(r.id, 12), untuk: teks(r.untuk, 60), permintaan: teks(r.permintaan, 80), status: r.status === 'antri' ? 'antri' : 'berjalan', sejak: Date.parse(r.sejak) || null }));
  return { ada: true, waktu: Date.parse(papan.waktu) || Date.now(), tugas, riset };
}

// Pantau berkas papan; panggil `padaUbah(ringkasan)` setiap isinya berubah. Tidak pernah melempar galat.
export function pantauPapan({ config, log, padaUbah }) {
  const berkas = path.join(config.folderAsisten, 'data', 'papan.json');
  let terakhir = '';
  let ringkasan = { ada: false, tugas: [], riset: [] };
  const baca = () => {
    let isi = '';
    try { isi = fs.readFileSync(berkas, 'utf8'); } catch { return; }
    if (isi === terakhir) return;
    terakhir = isi;
    try {
      ringkasan = ringkasPapan(config, JSON.parse(isi));
      padaUbah(ringkasan);
    } catch (err) { log('[papan] berkas belum bisa dibaca:', err.message); }
  };
  baca();
  setInterval(baca, 2000).unref();
  log(`[papan] daftar tugas Asisten dibaca dari ${berkas}`);
  return () => ringkasan;
}
