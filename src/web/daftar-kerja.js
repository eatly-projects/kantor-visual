// "Daftar kerja" di lembar "Lihat daftar" website (permintaan Lutfi 4 Des 2026): SATU daftar berisi pekerjaan (T…),
// riset internet (R…), janji yang belum ditepati (J…), dan pengingat aktif (PG…), yang bisa DISARING menurut status dan
// DICARI menurut kode (T178, L44, J38, PG9) atau sebagian judul. Saringan dan pencarian bisa digabung.
// HTML murni dari data papan (tanpa DOM) supaya bisa diuji di Node. Status = status nyata papan (tanpa ditebak).
// Isi janji / pengingat yang rahasia Lutfi (urusan pribadi, kontak pribadi) tidak pernah sampai ke sini: dibuang Asisten.

import { labelTugas, bandingTugas } from '../lib/papan-tugas.js';
import { esc } from './tampilan.js';

const WIB = 7 * 3600_000;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const dua = (n) => String(n).padStart(2, '0');
const kapital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

// "Kamis, 4 Desember 09.00" (WIB; tahun ditulis kalau beda dengan tahun sekarang).
export function tanggalJam(ms, kini = Date.now()) {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms + WIB);
  const tahun = new Date(kini + WIB).getUTCFullYear() === d.getUTCFullYear() ? '' : ` ${d.getUTCFullYear()}`;
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}${tahun} ${dua(d.getUTCHours())}.${dua(d.getUTCMinutes())}`;
}

// ---------- saringan ----------
// selalu = tombol selalu tampil (angka 0 tetap tampil); yang lain hanya kalau ada isinya (status nyata papan).
export const SARINGAN = [
  { kunci: 'semua', label: 'Semua', selalu: true },
  { kunci: 'belum', label: 'Belum dikerjakan', selalu: true, kosong: 'Tidak ada pekerjaan yang menunggu giliran.' },
  { kunci: 'jalan', label: 'Sedang dikerjakan', selalu: true, kosong: 'Tidak ada pekerjaan yang sedang dikerjakan.' },
  { kunci: 'izin', label: 'Menunggu izin Lutfi', kosong: 'Tidak ada pekerjaan yang menunggu izin Lutfi.' },
  { kunci: 'selesai', label: 'Berhasil', selalu: true, kosong: 'Belum ada pekerjaan yang berhasil dalam 24 jam terakhir.' },
  { kunci: 'gagal', label: 'Gagal', selalu: true, kosong: 'Tidak ada pekerjaan yang gagal dalam 24 jam terakhir.' },
  { kunci: 'setengah', label: 'Setengah jadi', kosong: 'Tidak ada pekerjaan yang berhenti setengah jalan.' },
  { kunci: 'batal', label: 'Dibatalkan', kosong: 'Tidak ada pekerjaan yang dibatalkan dalam 24 jam terakhir.' },
  { kunci: 'berhenti', label: 'Berhenti', kosong: 'Tidak ada pekerjaan yang berhenti.' },
  { kunci: 'belum_pasti', label: 'Belum pasti terkirim', kosong: 'Tidak ada kiriman yang belum pasti.' },
  { kunci: 'janji', label: 'Janji belum ditepati', selalu: true, kosong: 'Semua janji sudah ditepati.' },
  { kunci: 'pengingat', label: 'Pengingat aktif', selalu: true, kosong: 'Tidak ada pengingat yang aktif.' },
];
const KELOMPOK_STATUS = { antri: 'belum', berjalan: 'jalan', dikerjakan_lutfi: 'jalan', menunggu_izin: 'izin', selesai: 'selesai', gagal: 'gagal',
  setengah: 'setengah', batal: 'batal', berhenti: 'berhenti', belum_pasti: 'belum_pasti' };
const ULANG = { sekali: 'Sekali saja', harian: 'Setiap hari', mingguan: 'Setiap minggu' };
const AKHIR = new Set(['selesai', 'gagal', 'belum_pasti', 'setengah', 'batal', 'berhenti']);

// ---------- menyusun baris ----------
// Hasil: [{ jenis, kode, kodeLain[], kelompok, judul, pil: {nama, teks}, rincian: [[label, isi]], keterangan, urut }]
export function susunDaftarKerja(isi) {
  const baris = [];
  const tugas = (Array.isArray(isi?.tugas) ? isi.tugas : []).filter((t) => t && typeof t === 'object').slice().sort(bandingTugas);
  for (const t of tugas) {
    const label = labelTugas(t);
    const project = t.proyek || (t.ruangan && t.ruangan !== 'lain' ? t.namaRuangan : '');
    const rincian = [];
    if (project) rincian.push(['Project', project]);
    if (t.peminta) rincian.push([t.jenis === 'balasan' ? 'Untuk' : 'Diminta oleh', kapital(t.peminta)]);
    if (t.pelaksana) rincian.push(['Dikerjakan oleh', kapital(t.pelaksana)]);
    if (t.sejak) rincian.push([t.status === 'berjalan' ? 'Mulai' : 'Dibuat', { waktu: t.sejak }]);
    if (AKHIR.has(t.status) && t.selesai) rincian.push([t.status === 'selesai' ? 'Selesai' : 'Berakhir', { waktu: t.selesai }]);
    if (t.kodeIzin) rincian.push(['Kode izin', t.kodeIzin]);
    baris.push({ jenis: 'Pekerjaan', kode: t.kodeTugas || '', kodeLain: [t.kodeIzin].filter(Boolean), kelompok: KELOMPOK_STATUS[t.status] || 'lain',
      judul: t.judul || 'Pekerjaan tanpa judul', pil: { nama: label.nama, teks: label.teks }, rincian, keterangan: t.keterangan ? kapital(t.keterangan) : '' });
  }
  for (const r of Array.isArray(isi?.riset) ? isi.riset : []) {
    if (!r || typeof r !== 'object') continue;
    const pil = r.dijeda ? { nama: 'ungu', teks: 'Dijeda' } : r.status === 'antri' ? { nama: 'abu', teks: 'Menunggu' } : { nama: 'toska', teks: 'Sedang mencari' };
    baris.push({ jenis: 'Riset internet', kode: r.kode || '', kodeLain: [], kelompok: r.status === 'antri' ? 'belum' : 'jalan',
      judul: kapital(r.permintaan) || 'Riset internet', pil, rincian: [...(r.untuk ? [['Untuk', kapital(r.untuk)]] : []), ...(r.sejak ? [['Dibuat', { waktu: r.sejak }]] : [])], keterangan: '' });
  }
  for (const j of Array.isArray(isi?.janji) ? isi.janji : []) {
    if (!j || typeof j !== 'object') continue;
    const rincian = [];
    if (j.untuk) rincian.push(['Dijanjikan ke', kapital(j.untuk)]);
    if (j.dibuat) rincian.push(['Dibuat', { waktu: j.dibuat }]);
    if (j.tugas) rincian.push(['Terkait pekerjaan', j.tugas]);
    if (j.kodeIzin) rincian.push(['Terkait izin', j.kodeIzin]);
    baris.push({ jenis: 'Janji', kode: j.kode || '', kodeLain: [j.tugas, j.kodeIzin].filter(Boolean), kelompok: 'janji', judul: kapital(j.apa) || 'Janji',
      pil: j.lewatTempo ? { nama: 'oranye', teks: 'Belum ditepati, lewat 1 jam' } : { nama: 'ungu', teks: 'Belum ditepati' }, rincian, keterangan: '' });
  }
  const pengingat = (Array.isArray(isi?.pengingat) ? isi.pengingat : []).filter((p) => p && typeof p === 'object')
    .slice().sort((a, b) => (a.berikut || Infinity) - (b.berikut || Infinity));
  for (const p of pengingat) {
    const rincian = [];
    if (p.untuk) rincian.push(['Untuk', kapital(p.untuk)]);
    if (p.peminta) rincian.push(['Diminta oleh', kapital(p.peminta)]);
    if (p.berikut) rincian.push(['Jatuh tempo', { waktu: p.berikut }]);
    rincian.push(['Diulang', ULANG[p.ulang] || ULANG.sekali]);
    baris.push({ jenis: 'Pengingat', kode: p.kode || '', kodeLain: [], kelompok: 'pengingat', judul: kapital(p.isi) || 'Pengingat',
      pil: { nama: 'biru', teks: 'Aktif' }, rincian, keterangan: '' });
  }
  return baris;
}

// ---------- mencari ----------
const rapikan = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
// "t 178", "T-178", "pg9", "Pg 9" → "T178" / "PG9". null = bukan bentuk kode.
export function bacaKode(q) {
  const m = String(q ?? '').trim().match(/^(pg|t|l|j|r)\s*[-.]?\s*(\d{1,5})$/i);
  return m ? `${m[1].toUpperCase()}${Number(m[2])}` : null;
}
export function cocokCari(b, q) {
  const kata = rapikan(q);
  if (!kata) return true;
  const kode = bacaKode(kata);
  if (kode) return b.kode === kode || b.kodeLain.includes(kode);
  const tumpukan = rapikan([b.kode, ...b.kodeLain, b.judul, b.jenis, b.keterangan, ...b.rincian.map(([, v]) => (typeof v === 'string' ? v : ''))].join(' '));
  return kata.split(' ').every((k) => tumpukan.includes(k));
}
export function saringDaftarKerja(baris, { saring = 'semua', cari = '' } = {}) {
  return baris.filter((b) => (saring === 'semua' || b.kelompok === saring) && cocokCari(b, cari));
}
export function hitungSaringan(baris) {
  const n = { semua: baris.length };
  for (const s of SARINGAN) if (s.kunci !== 'semua') n[s.kunci] = 0;
  for (const b of baris) if (b.kelompok in n) n[b.kelompok] += 1;
  return n;
}

// ---------- HTML ----------
// Tombol saringan. `isi` dipakai untuk tahu apakah daftar janji / pengingat sudah dikirim kantor (null = belum).
export function htmlTombolSaringan(baris, aktif = 'semua', isi = {}) {
  const n = hitungSaringan(baris);
  return SARINGAN.filter((s) => s.selalu || n[s.kunci] > 0 || s.kunci === aktif).map((s) => {
    const belumAda = (s.kunci === 'janji' || s.kunci === 'pengingat') && !Array.isArray(isi?.[s.kunci]);
    const angka = belumAda ? '' : ` <span class="angka-saring">${n[s.kunci]}</span>`;
    return `<button type="button" class="tombol-saring${s.kunci === aktif ? ' aktif' : ''}" data-saring="${s.kunci}" aria-pressed="${s.kunci === aktif}">${esc(s.label)}${angka}</button>`;
  }).join('');
}

function htmlBaris(b, kini) {
  const rincian = b.rincian.map(([label, v]) => `<div><dt>${esc(label)}</dt><dd>${esc(typeof v === 'string' ? v : tanggalJam(v.waktu, kini))}</dd></div>`).join('');
  return `<article class="baris-kerja warna-${esc(b.pil.nama)}">
    <div class="baris-atas">${b.kode ? `<span class="kode-kerja">${esc(b.kode)}</span>` : ''}<span class="pil pil-${esc(b.pil.nama)}">${esc(b.pil.teks)}</span><span class="jenis-kerja">${esc(b.jenis)}</span></div>
    <h4>${esc(b.judul)}</h4>
    ${rincian ? `<dl>${rincian}</dl>` : ''}
    ${b.keterangan ? `<p class="keterangan">${esc(b.keterangan)}</p>` : ''}
  </article>`;
}

const CATATAN_24_JAM = 'Daftar ini memuat pekerjaan yang masih terbuka dan yang berakhir dalam 24 jam terakhir.';
// Hasil: { info, isi } (info = kalimat jumlah di atas daftar, isi = HTML daftar atau tulisan kosong yang jelas).
export function htmlDaftarKerja(baris, { saring = 'semua', cari = '' } = {}, isi = {}, kini = Date.now()) {
  const s = SARINGAN.find((x) => x.kunci === saring) || SARINGAN[0];
  const hasil = saringDaftarKerja(baris, { saring: s.kunci, cari });
  const q = String(cari || '').trim();
  const di = s.kunci === 'semua' ? '' : ` di pilihan “${s.label}”`;
  const info = q ? `${hasil.length} hasil untuk “${q}”${di}.` : `Menampilkan ${hasil.length} dari ${baris.length}${di}.`;
  if (hasil.length) return { info, isi: `<div class="daftar-baris">${hasil.map((b) => htmlBaris(b, kini)).join('')}</div>` };
  let pesan;
  if (q) pesan = `Tidak ada yang cocok dengan “${esc(q)}”${esc(di)}.${s.kunci === 'semua' ? '' : ' Coba pilih “Semua”.'} ${CATATAN_24_JAM}`;
  else if ((s.kunci === 'janji' || s.kunci === 'pengingat') && !Array.isArray(isi?.[s.kunci])) pesan = `Daftar ${s.kunci === 'janji' ? 'janji' : 'pengingat'} belum dikirim oleh komputer kantor.`;
  else if (s.kunci === 'semua') pesan = 'Belum ada pekerjaan, janji, atau pengingat. Yang baru akan muncul di sini dengan sendirinya.';
  else pesan = esc(s.kosong);
  return { info: q || s.kunci !== 'semua' ? info : '', isi: `<p class="kosong">${pesan}</p>` };
}
