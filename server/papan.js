// PAPAN TUGAS dari Asisten (<folderAsisten>/data/papan.json, ditulis Mandor setiap antrian berubah).
// Dibaca HANYA-BACA, disaring, lalu disiarkan ke tampilan: daftar tugas per ruangan + ruangan menyala kalau ada tugas.
// Juga: folder kerja pekerja (worktree, misalnya C:\projects\kantor-digital\worktree\absensi\T3-...) dipetakan ke
// ruangan project-nya, supaya kerjaan Absensi tidak terbaca sebagai ruangan Kantor Digital.

import fs from 'node:fs';
import path from 'node:path';
import { mengandungTerlarang } from './saringan.js';
import { cariRuangan, rapikanPath } from './ruangan.js';

// belum_pasti (27 Nov 2026): kiriman WA yang kemungkinan sudah terkirim tapi tidak terlihat pasti oleh Jembatan WA.
const STATUS_DIKENAL = new Set(['berjalan', 'antri', 'menunggu_izin', 'dikerjakan_lutfi', 'selesai', 'setengah', 'gagal', 'batal', 'berhenti', 'belum_pasti']);
// Keadaan chat yang sedang ditangani Mandor (papan.percakapan). Keadaan lain dibuang.
const KEADAAN_CHAT = new Set(['dipikirkan', 'menulis_balasan', 'antre', 'mengetik', 'dicoba_lagi', 'menunggu_lutfi', 'dijeda', 'menunggu_jam_kerja']);
const teks = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const angka = (v) => (Number.isFinite(v) ? v : null);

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

// Tugas yang sedang berjalan di sebuah project (field gelombang 2 `tugas_berjalan`): teks, daftar teks/objek, atau angka.
function teksTugasBerjalan(v) {
  if (typeof v === 'string') return teks(v, 100);
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? x.judul || x.nama || '' : '')).map((x) => teks(x, 100)).filter(Boolean).slice(0, 3).join('; ');
  if (v && typeof v === 'object') return teks(v.judul || v.nama || '', 100);
  return '';
}
function jumlahTugasBerjalan(v) {
  if (Number.isFinite(v)) return Math.max(0, v);
  if (Array.isArray(v)) return v.length;
  if (typeof v === 'string') return v.trim() ? 1 : 0;
  if (v && typeof v === 'object') return 1;
  return 0;
}

// Notulen terbaru project (Asisten lib/notulen.js, T174): perubahan nyata dari commit (siapa, kapan, apa) + ringkasan hari
// terakhir + berkas yang belum disimpan. null kalau tidak ada / Mandor versi lama / mengandung kata terlarang.
export function ringkasNotulen(n) {
  if (!n || typeof n !== 'object' || mengandungTerlarang(n)) return null;
  const r = n.ringkas_hari && typeof n.ringkas_hari === 'object' ? n.ringkas_hari : null;
  const bulat = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const hasil = {
    terakhir: Date.parse(n.terakhir) || null, judul: teks(n.judul, 140), oleh: teks(n.oleh, 60),
    hariIni: bulat(n.hari_ini), tujuhHari: bulat(n.tujuh_hari), belumDisimpan: bulat(n.belum_disimpan),
    ringkasHari: r && typeof r.tanggal === 'string' ? { tanggal: teks(r.tanggal, 10), teks: teks(r.teks, 400), jumlah: bulat(r.jumlah), ai: r.ai === true } : null,
  };
  return hasil.terakhir || hasil.belumDisimpan ? hasil : null;
}

// Status tiap project dari papan.proyek: { nama, aktif, sedang_bekerja, tugas_berjalan, folder } (Mandor gelombang 2).
// null kalau Mandor versi lama belum menulis daftar project: tampilan memakai perilaku lama (menyala karena sesi/tugas).
export function ringkasProyek(config, papan) {
  if (!papan || !Array.isArray(papan.proyek) || !papan.proyek.some((p) => p && typeof p === 'object' && typeof p.aktif === 'boolean')) return null;
  return papan.proyek
    .filter((p) => p && typeof p === 'object' && !mengandungTerlarang(p.nama, p.folder, p.kode))
    .map((p) => {
      const ruang = p.folder ? cariRuangan(config, p.folder) : { id: config.ruanganLain.id, nama: config.ruanganLain.nama };
      const jumlah = jumlahTugasBerjalan(p.tugas_berjalan);
      const sb = p.sedang_bekerja;
      return {
        nama: teks(p.nama, 60) || ruang.nama, ruangan: ruang.id, namaRuangan: ruang.nama, aktif: p.aktif === true,
        sedangBekerja: sb === true || (Number.isFinite(sb) && sb > 0) || jumlah > 0,
        tugasBerjalan: teksTugasBerjalan(p.tugas_berjalan), jumlahBerjalan: jumlah,
        ...(ringkasNotulen(p.notulen) ? { notulen: ringkasNotulen(p.notulen) } : {}),
      };
    });
}

// Hitungan dari Mandor (papan.ringkasan, Asisten lib/papan.js): izin pekerjaan & pertanyaan yang menunggu jawaban Lutfi,
// janji ke orang yang belum ditepati, pengingat yang masih aktif. HANYA angka (tanpa isi pesan / nama orang).
// null = Mandor versi lama belum mengirimnya (tampilan mengosongkan, bukan menganggap 0).
export function ringkasAngka(r) {
  if (!r || typeof r !== 'object') return null;
  const n = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
  const a = { izinMenunggu: n(r.izin_menunggu), pertanyaanMenunggu: n(r.pertanyaan_menunggu), janjiTerbuka: n(r.janji_terbuka), pengingatAktif: n(r.pengingat_aktif) };
  return Object.values(a).some((v) => v != null) ? a : null;
}

// Janji belum ditepati (J…) dan pengingat aktif (PG…) untuk "Daftar kerja" (permintaan Lutfi 4 Des 2026).
// Asisten (lib/papan.js) sudah membuang urusan pribadi Lutfi + kontak pribadinya; di sini disaring lagi (kata terlarang).
// null = Mandor versi lama belum mengirim daftarnya (tampilan menulis "belum dikirim", bukan "tidak ada").
const KODE_J = /^J\d{1,5}$/;
const KODE_PG = /^PG\d{1,5}$/;
export function ringkasJanji(daftar) {
  if (!Array.isArray(daftar)) return null;
  return daftar.filter((j) => j && typeof j === 'object' && KODE_J.test(j.id) && !mengandungTerlarang(j)).slice(0, 80).map((j) => ({
    id: j.id, untuk: teks(j.untuk, 60), apa: teks(j.apa, 160), dibuat: Date.parse(j.dibuat) || null, lewatTempo: j.lewat_tempo === true,
    tugas: /^T\d{1,5}$/.test(j.tugas || '') ? j.tugas : '', kodeIzin: /^L\d{1,5}$/.test(j.kode_l || '') ? j.kode_l : '',
  }));
}
export function ringkasPengingat(daftar) {
  if (!Array.isArray(daftar)) return null;
  return daftar.filter((p) => p && typeof p === 'object' && KODE_PG.test(p.id) && !mengandungTerlarang(p)).slice(0, 80).map((p) => ({
    id: p.id, untuk: teks(p.untuk, 60), peminta: teks(p.peminta, 60), isi: teks(p.isi, 160),
    ulang: ['sekali', 'harian', 'mingguan'].includes(p.ulang) ? p.ulang : 'sekali', berikut: Date.parse(p.berikut) || null, dibuat: Date.parse(p.dibuat) || null,
  }));
}

export function ringkasPapan(config, papan) {
  if (!papan || typeof papan !== 'object') return { ada: false, tugas: [], riset: [], percakapan: [], jeda: { aktif: false }, proyek: null, angka: null, janji: null, pengingat: null };
  pasangFolderWorktree(config, papan);
  const tugas = [];
  for (const t of Array.isArray(papan.tugas) ? papan.tugas : []) {
    if (!t || typeof t !== 'object' || !STATUS_DIKENAL.has(t.status)) continue;
    if (mengandungTerlarang(t.folder, t.judul, t.proyek, t.keterangan, t.pelaksana, t.peminta)) continue; // saringan wajib
    const ruang = t.folder ? cariRuangan(config, t.folder) : { id: config.ruanganLain.id, nama: t.proyek || config.ruanganLain.nama };
    tugas.push({
      id: teks(t.id, 12), proyek: teks(t.proyek, 60), ruangan: ruang.id, namaRuangan: ruang.nama, judul: teks(t.judul, 100),
      peminta: teks(t.peminta, 80), status: t.status, sejak: Date.parse(t.sejak) || null, selesai: Date.parse(t.selesai_pada) || null,
      urutan: Number.isFinite(t.urutan) ? t.urutan : null, kode: teks(t.kode, 8),
      // tambahan 27 Nov 2026: siapa mengerjakan, jenis pekerjaan, alasan singkat, dicoba ulang ke-n, dijeda
      pelaksana: teks(t.pelaksana, 60), jenis: teks(t.jenis, 20), keterangan: teks(t.keterangan, 140),
      dicobaUlang: angka(t.dicoba_ulang), dijeda: t.dijeda === true, model: teks(t.model, 30),
    });
  }
  const riset = (Array.isArray(papan.riset) ? papan.riset : []).filter((r) => r && !mengandungTerlarang(r.permintaan))
    .map((r) => ({ id: teks(r.id, 12), untuk: teks(r.untuk, 60), permintaan: teks(r.permintaan, 80), status: r.status === 'antri' ? 'antri' : 'berjalan', sejak: Date.parse(r.sejak) || null, dijeda: r.dijeda === true }));
  // Chat WA yang sedang ditangani Mandor (hanya potongan pendek isi pesan; disaring juga).
  const percakapan = (Array.isArray(papan.percakapan) ? papan.percakapan : [])
    .filter((c) => c && typeof c === 'object' && KEADAAN_CHAT.has(c.keadaan) && !mengandungTerlarang(c))
    .slice(0, 30)
    .map((c) => ({
      siapa: teks(c.siapa, 50) || 'tidak diketahui', grup: teks(c.grup, 50), keadaan: c.keadaan, keterangan: teks(c.keterangan, 120),
      urutan: angka(c.urutan), kode: teks(c.kode, 8), model: teks(c.model, 30), potongan: teks(c.potongan, 70),
      jumlahPesan: angka(c.jumlah_pesan), sejak: Date.parse(c.sejak) || null, keadaanSejak: Date.parse(c.keadaan_sejak) || null,
      lanjutSekitar: Date.parse(c.lanjut_sekitar) || null, cobaLagi: Date.parse(c.coba_lagi) || null,
    }));
  const j = papan.jeda && typeof papan.jeda === 'object' ? papan.jeda : {};
  const jeda = { aktif: j.aktif === true, sejak: Date.parse(j.sejak) || null, perkiraanPulih: Date.parse(j.perkiraan_pulih) || null, perkiraanTeks: teks(j.perkiraan_teks, 40) };
  return { ada: true, waktu: Date.parse(papan.waktu) || Date.now(), tugas, riset, percakapan, jeda, proyek: ringkasProyek(config, papan), angka: ringkasAngka(papan.ringkasan),
    janji: ringkasJanji(papan.janji), pengingat: ringkasPengingat(papan.pengingat) };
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
