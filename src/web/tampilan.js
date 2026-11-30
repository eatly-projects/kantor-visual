// Penyusun tampilan website online (HTML murni dari data papan). Tidak menyentuh DOM supaya bisa diuji di Node.
// Aturan tampilan Lutfi: bahasa awam, tanpa singkatan, angka utuh, jam WIB eksplisit, tanpa ID mentah.

import { labelTugas } from '../lib/papan-tugas.js';
import { waktuWib, waktuLengkap, lamanya } from './waktu.js';

export const BATAS_MATI_MS = 3 * 60_000; // detak tiap 1 menit; 3 menit tanpa detak = kantor dianggap mati

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const kapital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const AKHIR = new Set(['selesai', 'gagal', 'belum_pasti', 'setengah', 'batal', 'berhenti']);

// ---------- keadaan kantor (detak) ----------
// baris = { isi, diperbarui, detak, waktu_papan } dari tabel kantor_visual.papan, atau null.
export function keadaanKantor(baris, kini = Date.now()) {
  if (!baris || !baris.detak) return { jenis: 'kosong' };
  const detak = Date.parse(baris.detak);
  const diperbarui = Date.parse(baris.diperbarui) || null;
  if (!Number.isFinite(detak)) return { jenis: 'kosong' };
  return { jenis: kini - detak > BATAS_MATI_MS ? 'mati' : 'menyala', detak, diperbarui };
}

export function htmlKeadaan(k, kini = Date.now()) {
  if (k.jenis === 'kosong') {
    return `<div class="banner banner-abu"><strong>Belum ada kabar dari kantor.</strong> Papan akan muncul begitu komputer kantor menyala dan mengirim data.</div>`;
  }
  if (k.jenis === 'mati') {
    return `<div class="banner banner-merah" role="status"><strong>Kantor sedang mati sejak ${esc(waktuLengkap(k.detak))}.</strong>
      Yang terlihat di bawah adalah keadaan terakhir sebelum komputer kantor mati (sudah ${esc(lamanya(k.detak, kini))}).</div>`;
  }
  return `<div class="banner banner-hijau" role="status"><span class="titik-hidup" aria-hidden="true"></span>
    <strong>Kantor menyala.</strong> Papan berubah sendiri tanpa perlu dimuat ulang.
    ${k.diperbarui ? `<span class="redup">Isi terakhir berubah ${esc(waktuWib(k.diperbarui, kini))}.</span>` : ''}</div>`;
}

// ---------- pengelompokan tugas (urutan sama dengan papan di adegan kantor) ----------
export function kelompokTugas(tugas = []) {
  const per = { gagal: [], jalan: [], antri: [], selesai: [] };
  for (const t of tugas) {
    if (!t || typeof t !== 'object') continue;
    if (t.status === 'gagal' || t.status === 'belum_pasti') per.gagal.push(t);
    else if (['menunggu_izin', 'berjalan', 'dikerjakan_lutfi'].includes(t.status)) per.jalan.push(t);
    else if (t.status === 'antri') per.antri.push(t);
    else per.selesai.push(t);
  }
  const urutJalan = (t) => (t.status === 'menunggu_izin' ? 0 : t.status === 'berjalan' && t.dicobaUlang ? 1 : t.status === 'berjalan' ? 2 : 3);
  per.gagal.sort((a, b) => (b.selesai || 0) - (a.selesai || 0));
  per.jalan.sort((a, b) => (urutJalan(a) - urutJalan(b)) || ((a.sejak || 0) - (b.sejak || 0)));
  per.antri.sort((a, b) => (Number(a.dijeda) - Number(b.dijeda)) || ((a.urutan ?? 99) - (b.urutan ?? 99)) || ((a.sejak || 0) - (b.sejak || 0)));
  per.selesai.sort((a, b) => (b.selesai || 0) - (a.selesai || 0));
  return per;
}

export function hitungRingkasan(tugas = []) {
  const n = { dikerjakan: 0, izin: 0, menunggu: 0, berhasil: 0, gagal: 0 };
  for (const t of tugas) {
    if (t.status === 'berjalan' || t.status === 'dikerjakan_lutfi') n.dikerjakan++;
    else if (t.status === 'menunggu_izin') n.izin++;
    else if (t.status === 'antri') n.menunggu++;
    else if (t.status === 'selesai') n.berhasil++;
    else if (t.status === 'gagal' || t.status === 'belum_pasti') n.gagal++;
  }
  return n;
}

export function htmlRingkasan(n) {
  const kotak = (angka, label, kelas) => `<div class="angka ${kelas}"><span class="nilai">${angka}</span><span class="label">${label}</span></div>`;
  return [
    kotak(n.dikerjakan, 'Sedang dikerjakan', 'toska'),
    kotak(n.izin, 'Menunggu izin Lutfi', 'kuning'),
    kotak(n.menunggu, 'Menunggu giliran', 'abu'),
    kotak(n.berhasil, 'Berhasil, 24 jam terakhir', 'hijau'),
    kotak(n.gagal, 'Gagal, 24 jam terakhir', 'merah'),
  ].join('');
}

// ---------- kartu tugas ----------
function teksWaktuTugas(t, kini) {
  if (AKHIR.has(t.status)) {
    if (!t.selesai) return '';
    const kata = { selesai: 'Selesai', setengah: 'Berhenti setengah jalan', gagal: 'Gagal', batal: 'Dibatalkan', berhenti: 'Berhenti', belum_pasti: 'Dikirim' }[t.status];
    return `${kata} ${waktuWib(t.selesai, kini)}`;
  }
  if (t.status === 'berjalan' && t.sejak) return `Mulai ${waktuWib(t.sejak, kini)}, sudah ${lamanya(t.sejak, kini)}`;
  return t.sejak ? `Masuk ${waktuWib(t.sejak, kini)}` : '';
}

export function htmlKartuTugas(t, kini = Date.now()) {
  const label = labelTugas(t);
  const project = t.proyek || (t.ruangan && t.ruangan !== 'lain' ? t.namaRuangan : '');
  const waktu = teksWaktuTugas(t, kini);
  const baris = [
    project ? `<div><dt>Project</dt><dd>${esc(project)}</dd></div>` : '',
    t.pelaksana ? `<div><dt>Dikerjakan oleh</dt><dd>${esc(kapital(t.pelaksana))}</dd></div>` : '',
    t.peminta && t.jenis !== 'balasan' ? `<div><dt>Diminta oleh</dt><dd>${esc(kapital(t.peminta))}</dd></div>` : '',
  ].join('');
  return `<article class="kartu-tugas warna-${esc(label.nama)}">
    <div class="kartu-atas"><span class="pil pil-${esc(label.nama)}">${esc(label.teks)}</span>${waktu ? `<span class="waktu">${esc(waktu)}</span>` : ''}</div>
    <h4>${esc(t.judul || 'Tugas tanpa judul')}</h4>
    ${baris ? `<dl>${baris}</dl>` : ''}
    ${t.keterangan ? `<p class="keterangan">${esc(kapital(t.keterangan))}</p>` : ''}
  </article>`;
}

function htmlKartuRiset(r, kini) {
  const label = r.dijeda ? ['ungu', 'Dijeda'] : r.status === 'antri' ? ['abu', 'Menunggu'] : ['toska', 'Sedang mencari'];
  return `<article class="kartu-tugas warna-${label[0]}">
    <div class="kartu-atas"><span class="pil pil-${label[0]}">${label[1]}</span>${r.sejak ? `<span class="waktu">Masuk ${esc(waktuWib(r.sejak, kini))}</span>` : ''}</div>
    <h4>${esc(kapital(r.permintaan) || 'Riset internet')}</h4>
    ${r.untuk ? `<dl><div><dt>Untuk</dt><dd>${esc(kapital(r.untuk))}</dd></div></dl>` : ''}
  </article>`;
}

export function htmlDaftarTugas(isi, kini = Date.now()) {
  const per = kelompokTugas(isi?.tugas || []);
  const riset = Array.isArray(isi?.riset) ? isi.riset : [];
  const bagian = [
    ['Gagal atau belum pasti, 24 jam terakhir', per.gagal, 'merah'],
    ['Sedang dikerjakan', per.jalan, ''],
    ['Menunggu giliran', per.antri, ''],
    ['Riset internet', riset, ''],
    ['Selesai, 24 jam terakhir', per.selesai, 'redup'],
  ].filter(([, daftar]) => daftar.length);
  if (!bagian.length) return '<p class="kosong">Belum ada tugas. Tugas baru akan muncul di sini dengan sendirinya.</p>';
  return bagian.map(([judul, daftar, kelas]) => `<section class="kelompok">
    <h3 class="${kelas}">${esc(judul)} <span class="jumlah">${daftar.length}</span></h3>
    <div class="grid-kartu">${daftar.map((x) => (daftar === riset ? htmlKartuRiset(x, kini) : htmlKartuTugas(x, kini))).join('')}</div>
  </section>`).join('');
}

export function htmlJeda(jeda, kini = Date.now()) {
  if (!jeda || !jeda.aktif) return '';
  const pulih = jeda.perkiraanPulih ? `Perkiraan lanjut ${waktuWib(jeda.perkiraanPulih, kini)}.` : 'Lanjut sendiri setelah pulih.';
  return `<div class="banner banner-ungu"><strong>Kimpul sedang istirahat sebentar</strong> karena jatah kerja 5 jam hampir habis. ${esc(pulih)} Pekerjaan yang dijeda dilanjutkan otomatis.</div>`;
}

// ---------- status per project ----------
// Dengan daftar project dari Mandor (isi.proyek): aktif / sedang bekerja / tidak aktif.
// Tanpa daftar itu (Mandor versi lama): disusun dari tugas saja.
export function susunProyek(isi) {
  const tugas = Array.isArray(isi?.tugas) ? isi.tugas : [];
  const hitung = (cocok) => {
    const n = { terbuka: 0, berhasil: 0, gagal: 0, berjalan: [] };
    for (const t of tugas) {
      if (!cocok(t)) continue;
      if (['berjalan', 'antri', 'menunggu_izin', 'dikerjakan_lutfi'].includes(t.status)) n.terbuka++;
      if (t.status === 'selesai') n.berhasil++;
      if (t.status === 'gagal' || t.status === 'belum_pasti') n.gagal++;
      if (t.status === 'berjalan' && t.judul) n.berjalan.push(t.judul);
    }
    return n;
  };
  if (Array.isArray(isi?.proyek)) {
    const semua = isi.proyek.filter((p) => p && p.nama).map((p) => {
      const n = hitung((t) => t.proyek === p.nama);
      const keterangan = p.tugasBerjalan || n.berjalan[0] || '';
      const sibuk = Boolean(p.sedangBekerja) || n.berjalan.length > 0;
      return { nama: p.nama, aktif: p.aktif === true, sibuk, keterangan, ...n };
    });
    const urut = (p) => (p.sibuk ? 0 : p.aktif ? 1 : 2);
    return { dariMandor: true, daftar: semua.sort((a, b) => (urut(a) - urut(b)) || a.nama.localeCompare(b.nama, 'id')) };
  }
  const nama = [...new Set(tugas.map((t) => t.proyek || (t.ruangan !== 'lain' ? t.namaRuangan : '')).filter(Boolean))];
  const daftar = nama.map((nm) => {
    const n = hitung((t) => (t.proyek || t.namaRuangan) === nm);
    return { nama: nm, aktif: n.terbuka > 0, sibuk: n.berjalan.length > 0, keterangan: n.berjalan[0] || '', ...n };
  }).sort((a, b) => (Number(b.sibuk) - Number(a.sibuk)) || (Number(b.aktif) - Number(a.aktif)) || a.nama.localeCompare(b.nama, 'id'));
  return { dariMandor: false, daftar };
}

export function htmlProyek(isi) {
  const { dariMandor, daftar } = susunProyek(isi);
  if (!daftar.length) return '<p class="kosong">Belum ada project yang tercatat.</p>';
  return `<ul class="daftar-proyek">${daftar.map((p) => {
    const [kelas, teks] = p.sibuk ? ['toska', 'Sedang bekerja'] : p.aktif ? ['hijau', dariMandor ? 'Aktif, siap bekerja' : 'Ada tugas'] : ['abu', dariMandor ? 'Tidak aktif' : 'Tidak ada tugas terbuka'];
    const akhir = [p.berhasil ? `${p.berhasil} berhasil` : '', p.gagal ? `${p.gagal} gagal` : ''].filter(Boolean).join(' dan ');
    const angka = [p.terbuka ? `${p.terbuka} tugas terbuka` : '', akhir ? `${akhir} dalam 24 jam terakhir` : ''].filter(Boolean).join(' · ');
    return `<li class="proyek ${p.aktif || p.sibuk ? '' : 'mati'}">
      <div class="proyek-atas"><span class="nama">${esc(p.nama)}</span><span class="pil pil-${kelas}">${teks}</span></div>
      ${p.keterangan ? `<p class="sedang">Sedang: ${esc(p.keterangan)}</p>` : ''}
      ${angka ? `<p class="redup">${esc(angka)}</p>` : ''}
    </li>`;
  }).join('')}</ul>`;
}
