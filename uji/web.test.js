// Uji website online Kantor Visual: penyaring privasi, pengubah papan, status project, waktu WIB, tampilan,
// hash kata sandi, cookie sesi, token realtime, dan alur masuk/sesi/papan/keluar terhadap Supabase palsu.
// Jalankan: npm run uji

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { saringPrivasi } from '../server/privasi.js';
import { papanUntukWeb } from '../server/papan-web.js';
import { ringkasProyek } from '../server/papan.js';
import { uraiEnv } from '../server/supabase-rest.js';
import { hashSandi, cocokSandi, periksaSandi } from '../server/sandi.js';
import { statusRuangan, urutkanTugas, bandingTugas, waktuTerakhir, notulenRuangan } from '../src/lib/papan-tugas.js';
import { kalimatNotulen } from '../src/lib/obrolan.js';
import { waktuWib, waktuLengkap, lamanya, tanggalPanjang } from '../src/web/waktu.js';
import { keadaanKantor, htmlKartuTugas, htmlDaftarTugas, hitungRingkasan, susunProyek, htmlProyek, htmlKeadaan, htmlPitaMenunggu, htmlMenunggu } from '../src/web/tampilan.js';
import { susunDaftarKerja, saringDaftarKerja, htmlTombolSaringan, htmlDaftarKerja, bacaKode, tanggalJam } from '../src/web/daftar-kerja.js';
import { buatCookieSesi, bacaCookieSesi, buatTokenRealtime, ROLE_PENONTON } from '../api/_alat.js';
import { buatSupabasePalsu, KUNCI_PALSU } from './supabase-palsu.js';
import { buatServerUji } from './server-uji.js';

// Kata sandi uji dibuat acak setiap kali uji jalan (tidak ada kata sandi yang tertulis di berkas).
const acak = () => `uji-${crypto.randomBytes(12).toString('base64url')}`;
const SANDI = acak();
const SANDI_LAIN = acak();

const config = () => ({
  ruangan: [
    { id: 'absensi', nama: 'Absensi', folder: ['c:/projects/absensi'] },
    { id: 'pos', nama: 'POS Boomboo', folder: ['c:/projects/pos_boomboo'] },
    { id: 'kantor-digital', nama: 'Kantor Digital', folder: ['c:/projects/kantor-digital'] },
  ],
  ruanganLain: { id: 'lain', nama: 'Project lain' },
});

const contohPapan = () => ({
  waktu: '2026-11-30T07:00:00.000Z',
  worktree: 'C:\\projects\\kantor-digital\\worktree',
  proyek: [
    { nama: 'Absensi', kode: 'absensi', folder: 'C:\\projects\\absensi', aktif: true, sedang_bekerja: true, tugas_berjalan: 'Rapikan laporan' },
    { nama: 'POS Boomboo', kode: 'pos', folder: 'C:\\projects\\pos_boomboo', aktif: true },
    { nama: 'Bekal Dulu', kode: 'bekal', folder: 'C:\\projects\\bekal-dulu', aktif: true },
    { nama: 'Jembatan WA', kode: 'jembatan-wa', folder: 'C:\\projects\\kantor-digital\\jembatan-wa', aktif: false },
  ],
  tugas: [
    { id: 'T12', kode: 'L3', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Kirim password: Rahasia123 ke Bu Ani', peminta: '081234567890', status: 'berjalan', sejak: '2026-11-30T06:40:00.000Z', pelaksana: 'pekerja Absensi', model: 'claude-opus', keterangan: 'email ani@contoh.com' },
    { id: 'T13', proyek: 'Bekal', folder: 'C:\\projects\\bekal-dulu', judul: 'rahasia', status: 'antri' },
    { id: 'T14', proyek: 'POS Boomboo', folder: 'C:\\projects\\pos_boomboo', judul: 'Cek <b>stok</b>', peminta: 'Lutfi', status: 'selesai', sejak: '2026-11-30T05:00:00.000Z', selesai_pada: '2026-11-30T05:30:00.000Z' },
    { id: 'T16', proyek: 'Absensi', folder: 'C:\projects\absensi', judul: 'Butuh izin', status: 'menunggu_izin', keterangan: 'Menunggu izin Lutfi (bales "izin L44")' },
    { id: 'T15', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Gagal kirim', status: 'gagal', selesai_pada: '2026-11-30T06:00:00.000Z', keterangan: 'nomor salah' },
  ],
  riset: [],
  percakapan: [{ siapa: 'Bu Ani', keadaan: 'dipikirkan', potongan: 'isi chat rahasia' }],
  jeda: { aktif: false },
});

// ---------- penyaring & pengubah papan ----------
test('penyaring privasi menyamarkan kata sandi, nomor HP, dan email', () => {
  const t = saringPrivasi('password: Rahasia123, hubungi 0812-3456-7890 atau ani@contoh.com');
  assert.ok(!t.includes('Rahasia123'));
  assert.ok(!t.includes('7890 ') && !t.includes('0812-3456-7890'));
  assert.ok(!t.includes('ani@contoh.com'));
});

test('papan untuk web: tanpa chat, folder, kode, model; project terlarang dibuang; teks disaring', () => {
  const w = papanUntukWeb(config(), contohPapan());
  const teks = JSON.stringify(w);
  assert.equal(w.percakapan, undefined);
  // 4 Des 2026: kode tugas T… ikut (untuk dicari di "Daftar kerja"); kode izin L… hanya untuk tugas yang menunggu izin.
  for (const kata of ['isi chat rahasia', 'dipikirkan', 'C:\\\\projects', 'folder', '"L3"', 'claude-opus', 'Rahasia123', '081234567890', 'ani@contoh.com']) {
    assert.ok(!teks.includes(kata), `tidak boleh memuat ${kata}`);
  }
  assert.ok(!/bekal/i.test(teks), 'project terlarang tidak boleh ikut');
  assert.equal(w.tugas.length, 4);
  assert.equal(w.tugas.find((t) => t.status === 'menunggu_izin').keterangan, 'Menunggu izin Lutfi');
  assert.equal(w.tugas[0].ruangan, 'absensi');
  assert.equal(w.tugas[0].pelaksana, 'pekerja Absensi');
  assert.ok(w.tugas[0].peminta.startsWith('nomor tak dikenal'));
  assert.equal(w.proyek.length, 3);
  assert.deepEqual(w.proyek.find((p) => p.nama === 'Absensi'), { nama: 'Absensi', ruangan: 'absensi', namaRuangan: 'Absensi', aktif: true, sedangBekerja: true, tugasBerjalan: 'Rapikan laporan', jumlahBerjalan: 1 });
});

// ---------- "Daftar kerja" (permintaan Lutfi 4 Des 2026): kode, janji, pengingat; saringan + pencarian ----------
const papanDaftarKerja = () => ({
  ...contohPapan(),
  tugas: [
    ...contohPapan().tugas,
    { id: 'T178', proyek: 'POS Boomboo', folder: 'C:\\projects\\pos_boomboo', judul: 'Laporan penjualan harian', peminta: 'Pak Martin', status: 'selesai', sejak: '2026-12-04T01:00:00.000Z', selesai_pada: '2026-12-04T02:00:00.000Z' },
    { id: 'T17', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Rapikan menu cuti', status: 'antri', urutan: 1, sejak: '2026-12-04T01:30:00.000Z' },
    { id: 'T19', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Setengah jalan', status: 'setengah', selesai_pada: '2026-12-04T01:40:00.000Z' },
    { id: '', jenis: 'balasan', judul: 'Balasan WA ke Bu Inge', peminta: 'Bu Inge', status: 'belum_pasti', selesai_pada: '2026-12-04T01:50:00.000Z' },
  ],
  riset: [{ id: 'R4', untuk: 'Lutfi', permintaan: 'harga kertas thermal', status: 'berjalan', sejak: '2026-12-04T01:55:00.000Z' }],
  janji: [
    { id: 'J38', untuk: 'Pak Martin', apa: 'nanti saya kabarin hasil laporan <b>penjualan</b>', dibuat: '2026-12-04T01:00:00.000Z', lewat_tempo: true, tugas: 'T178', kode_l: null },
    { id: 'J40', untuk: 'nomor tak dikenal (…890)', apa: 'password: Rahasia123 saya kirim, hubungi 0812-3456-7890', dibuat: '2026-12-04T01:30:00.000Z', lewat_tempo: false },
    { id: 'J41', untuk: 'Bang Ali', apa: 'laporan bekal dulu', dibuat: '2026-12-04T01:30:00.000Z' },
    { id: 'X1', untuk: 'aneh', apa: 'kode tidak sah', dibuat: '2026-12-04T01:30:00.000Z' },
  ],
  pengingat: [
    { id: 'PG9', untuk: 'Pak Martin', peminta: 'Lutfi', isi: 'rapat evaluasi jam 10', ulang: 'mingguan', berikut: '2026-12-04T03:00:00.000Z', dibuat: '2026-12-03T01:00:00.000Z' },
    { id: 'PG10', untuk: 'Kak Nisya', peminta: 'Lutfi', isi: 'kirim rekap, PIN 482913', ulang: 'harian', berikut: '2026-12-04T02:30:00.000Z' },
  ],
});

test('daftar kerja (papan untuk web): kode, janji, pengingat ikut; yang terlarang & rahasia tetap tersaring', () => {
  const w = papanUntukWeb(config(), papanDaftarKerja());
  const teks = JSON.stringify(w);
  assert.equal(w.tugas.find((t) => t.judul === 'Laporan penjualan harian').kodeTugas, 'T178');
  assert.equal(w.tugas.find((t) => t.status === 'menunggu_izin').kodeTugas, 'T16');
  assert.equal(w.tugas.find((t) => t.status === 'berjalan').kodeIzin, '', 'kode L hanya untuk tugas yang menunggu izin');
  assert.equal(w.tugas.find((t) => t.jenis === 'balasan').kodeTugas, '');
  assert.equal(w.riset[0].kode, 'R4');
  assert.deepEqual(w.janji.map((j) => j.kode), ['J38', 'J40'], 'J41 (kata terlarang) dan kode tidak sah dibuang');
  assert.equal(w.janji[0].tugas, 'T178');
  assert.equal(w.janji[0].lewatTempo, true);
  assert.deepEqual(w.pengingat.map((p) => p.kode), ['PG9', 'PG10']);
  assert.equal(w.pengingat[0].ulang, 'mingguan');
  for (const kata of ['Rahasia123', '0812-3456-7890', '482913', 'bekal', 'Bang Ali']) assert.ok(!teks.includes(kata), `tidak boleh memuat ${kata}`);
  // Mandor versi lama (tanpa daftar) = null, bukan daftar kosong
  const lama = papanUntukWeb(config(), contohPapan());
  assert.equal(lama.janji, null);
  assert.equal(lama.pengingat, null);
});

test('daftar kerja (tampilan): saringan status, cari kode / judul, digabung, tulisan kosong yang jelas', () => {
  const w = papanUntukWeb(config(), papanDaftarKerja());
  const kini = Date.parse('2026-12-04T02:10:00Z'); // Jumat 4 Desember 09.10 WIB
  const baris = susunDaftarKerja(w);
  const kode = (opsi) => saringDaftarKerja(baris, opsi).map((b) => b.kode);
  // saringan = status nyata papan
  assert.deepEqual(kode({ saring: 'belum' }), ['T17']);
  assert.deepEqual(kode({ saring: 'jalan' }), ['T12', 'R4']);
  assert.deepEqual(kode({ saring: 'selesai' }), ['T178', 'T14']);
  assert.deepEqual(kode({ saring: 'gagal' }), ['T15']);
  assert.deepEqual(kode({ saring: 'setengah' }), ['T19']);
  assert.deepEqual(kode({ saring: 'janji' }), ['J38', 'J40']);
  assert.deepEqual(kode({ saring: 'pengingat' }), ['PG10', 'PG9'], 'pengingat: jatuh tempo terdekat dulu');
  // cari kode: persis (T17 bukan T178), huruf kecil / spasi boleh, kode terkait ikut (janji J38 terkait T178)
  assert.deepEqual(kode({ cari: 't17' }), ['T17']);
  assert.deepEqual(kode({ cari: 'T 178' }), ['T178', 'J38']);
  assert.deepEqual(kode({ cari: 'pg9' }), ['PG9']);
  assert.deepEqual(kode({ cari: 'j38' }), ['J38']);
  assert.deepEqual(kode({ cari: 'R4' }), ['R4']);
  // cari sebagian judul, dan digabung dengan saringan
  assert.deepEqual(kode({ cari: 'laporan' }), ['T178', 'J38']);
  assert.deepEqual(kode({ cari: 'laporan', saring: 'janji' }), ['J38']);
  assert.deepEqual(kode({ cari: 'rapat evaluasi' }), ['PG9']);
  assert.deepEqual(kode({ cari: 'laporan', saring: 'gagal' }), []);
  // tombol saringan: yang utama selalu tampil (angka 0 juga), yang lain hanya kalau ada isinya
  const tombol = htmlTombolSaringan(baris, 'semua', w);
  for (const label of ['Semua', 'Belum dikerjakan', 'Sedang dikerjakan', 'Berhasil', 'Gagal', 'Setengah jadi', 'Menunggu izin Lutfi', 'Belum pasti terkirim', 'Janji belum ditepati', 'Pengingat aktif']) assert.ok(tombol.includes(label), label);
  assert.ok(!tombol.includes('Dibatalkan'), 'tidak ada yang dibatalkan → tombolnya tidak tampil');
  assert.match(tombol, /data-saring="semua" aria-pressed="true"/);
  // baris: kode, status, tanggal eksplisit, aman dari HTML
  const h = htmlDaftarKerja(baris, { saring: 'janji' }, w, kini);
  assert.match(h.isi, /<span class="kode-kerja">J38<\/span>/);
  assert.match(h.isi, /Belum ditepati, lewat 1 jam/);
  assert.match(h.isi, /Dijanjikan ke<\/dt><dd>Pak Martin/);
  assert.match(h.isi, /Jumat, 4 Desember 08\.00/);
  assert.ok(h.isi.includes('&lt;b&gt;penjualan&lt;/b&gt;'));
  assert.match(htmlDaftarKerja(baris, { saring: 'pengingat' }, w, kini).isi, /Jatuh tempo<\/dt><dd>Jumat, 4 Desember 10\.00.*Setiap minggu/s);
  assert.equal(h.info, 'Menampilkan 2 dari 13 di pilihan “Janji belum ditepati”.');
  // kosong = tulisan jelas, bukan blank
  const tidakAda = htmlDaftarKerja(baris, { cari: 'T999' }, w, kini);
  assert.match(tidakAda.isi, /Tidak ada yang cocok dengan “T999”/);
  assert.match(tidakAda.isi, /24 jam terakhir/);
  assert.match(htmlDaftarKerja(baris, { saring: 'batal' }, w, kini).isi, /Tidak ada pekerjaan yang dibatalkan/);
  const lama = papanUntukWeb(config(), contohPapan());
  assert.match(htmlDaftarKerja(susunDaftarKerja(lama), { saring: 'janji' }, lama, kini).isi, /belum dikirim oleh komputer kantor/);
  assert.ok(!/data-saring="janji"[^>]*>Janji belum ditepati <span/.test(htmlTombolSaringan(susunDaftarKerja(lama), 'semua', lama)), 'tanpa data: tanpa angka');
  assert.match(htmlDaftarKerja([], {}, { janji: [], pengingat: [] }, kini).isi, /Belum ada pekerjaan, janji, atau pengingat/);
  assert.equal(bacaKode('Pg-9'), 'PG9');
  assert.equal(bacaKode('laporan'), null);
  assert.equal(tanggalJam(Date.parse('2027-01-02T02:00:00Z'), kini), 'Sabtu, 2 Januari 2027 09.00');
});

// ---------- angka yang sedang menunggu (keputusan Lutfi 1 Des: izin, janji, pengingat tampil di website) ----------
test('angka menunggu: ringkasan papan ikut dikirim ke website, hanya angka', () => {
  const papan = { ...contohPapan(), ringkasan: { izin_menunggu: 2, pertanyaan_menunggu: 0, janji_terbuka: 3, pengingat_aktif: 5, rahasia: 'isi pesan' } };
  const w = papanUntukWeb(config(), papan);
  assert.deepEqual(w.angka, { izinMenunggu: 2, pertanyaanMenunggu: 0, janjiTerbuka: 3, pengingatAktif: 5 });
  assert.ok(!JSON.stringify(w).includes('isi pesan'));
  // Mandor versi lama (tanpa ringkasan) = null, bukan 0
  assert.equal(papanUntukWeb(config(), contohPapan()).angka, null);
  // isian aneh: angka negatif / teks = dikosongkan
  assert.deepEqual(papanUntukWeb(config(), { ...contohPapan(), ringkasan: { izin_menunggu: -1, janji_terbuka: '4', pengingat_aktif: 1 } }).angka,
    { izinMenunggu: null, pertanyaanMenunggu: null, janjiTerbuka: null, pengingatAktif: 1 });
});

test('angka menunggu: pita layar utama hanya yang lebih dari 0, kartu daftar menampilkan keempatnya', () => {
  const a = { izinMenunggu: 2, pertanyaanMenunggu: 0, janjiTerbuka: 1, pengingatAktif: 12 };
  const pita = htmlPitaMenunggu(a);
  assert.match(pita, /<strong>2<\/strong> izin menunggu Lutfi/);
  assert.match(pita, /<strong>1<\/strong> janji belum ditepati/);
  assert.match(pita, /<strong>12<\/strong> pengingat aktif/);
  assert.ok(!/pertanyaan/.test(pita), 'yang 0 tidak tampil di pita');
  assert.equal(htmlPitaMenunggu({ izinMenunggu: 0, pertanyaanMenunggu: 0, janjiTerbuka: 0, pengingatAktif: 0 }), '');
  assert.equal(htmlPitaMenunggu(null), '');
  const kartu = htmlMenunggu(a);
  for (const label of ['Izin pekerjaan menunggu jawaban Lutfi', 'Pertanyaan menunggu jawaban Lutfi', 'Janji ke orang yang belum ditepati', 'Pengingat yang masih aktif']) assert.ok(kartu.includes(label), label);
  assert.match(kartu, /<span class="nilai">0<\/span><span class="label">Pertanyaan menunggu jawaban Lutfi/);
  assert.match(htmlMenunggu(null), /belum dikirim oleh komputer kantor/);
  assert.match(htmlMenunggu({ ...a, janjiTerbuka: null }), /Janji ke orang yang belum ditepati: belum ada data/);
});

test('daftar project: Mandor lama (tanpa field aktif) = null, berbagai bentuk tugas_berjalan', () => {
  assert.equal(ringkasProyek(config(), { proyek: undefined }), null);
  assert.equal(ringkasProyek(config(), { proyek: [{ nama: 'X', folder: 'c:/x' }] }), null);
  const r = ringkasProyek(config(), { proyek: [
    { nama: 'A', folder: 'C:\\projects\\absensi', aktif: true, tugas_berjalan: [{ judul: 'satu' }, 'dua'] },
    { nama: 'B', folder: 'C:\\projects\\pos_boomboo', aktif: true, tugas_berjalan: 0 },
    { nama: 'C', folder: 'C:\\lain', aktif: false },
  ] });
  assert.equal(r[0].tugasBerjalan, 'satu; dua');
  assert.equal(r[0].sedangBekerja, true);
  assert.equal(r[1].sedangBekerja, false);
  assert.equal(r[2].ruangan, 'lain');
});

test('status ruangan: aktif = standby, tugas berjalan = sibuk, tanpa daftar project = null', () => {
  assert.equal(statusRuangan({ tugas: [] }), null);
  const s = statusRuangan({
    proyek: [
      { nama: 'POS Boomboo', ruangan: 'pos', aktif: true, sedangBekerja: false },
      { nama: 'Kantor Visual', ruangan: 'kantor-digital', aktif: false },
      { nama: 'Jembatan WA', ruangan: 'kantor-digital', aktif: false },
      { nama: 'Absensi', ruangan: 'absensi', aktif: true },
    ],
    tugas: [{ ruangan: 'absensi', status: 'berjalan', judul: 'Rapikan laporan' }],
  });
  assert.deepEqual(s.get('pos'), { aktif: true, sibuk: false, keterangan: [], proyek: ['POS Boomboo'] });
  assert.equal(s.get('kantor-digital').aktif, false);
  assert.equal(s.get('absensi').sibuk, true);
  assert.deepEqual(s.get('absensi').keterangan, ['Rapikan laporan']);
});

// ---------- waktu WIB ----------
test('waktu WIB tanpa singkatan, tidak bergantung zona waktu komputer', () => {
  const ms = Date.parse('2026-11-30T07:02:00Z'); // 14.02 WIB, Senin
  assert.equal(tanggalPanjang(ms), 'Senin, 30 November 2026');
  assert.equal(waktuWib(ms, ms + 3600_000), 'hari ini, 14.02 WIB');
  assert.equal(waktuWib(ms, ms + 24 * 3600_000), 'kemarin, 14.02 WIB');
  assert.equal(waktuWib(ms, ms + 3 * 24 * 3600_000), 'Senin, 30 November 2026, 14.02 WIB');
  // 23.30 WIB tanggal 30 masih "hari ini" bagi 00.10 WIB? tidak: sudah ganti hari
  const malam = Date.parse('2026-11-30T16:30:00Z'); // 23.30 WIB
  assert.equal(waktuWib(malam, Date.parse('2026-11-30T17:10:00Z')), 'kemarin, 23.30 WIB');
  assert.equal(waktuLengkap(ms), 'Senin, 30 November 2026 pukul 14.02 WIB');
  assert.equal(lamanya(ms, ms + 80 * 60_000), '1 jam 20 menit');
  assert.equal(lamanya(ms, ms + 30_000), 'kurang dari 1 menit');
  assert.equal(lamanya(ms, ms + 51 * 3600_000), '2 hari 3 jam');
});

// ---------- tampilan ----------
test('keadaan kantor: menyala, mati setelah 3 menit tanpa detak, kosong', () => {
  const kini = Date.parse('2026-11-30T07:10:00Z');
  assert.equal(keadaanKantor(null, kini).jenis, 'kosong');
  assert.equal(keadaanKantor({ detak: '2026-11-30T07:09:00Z' }, kini).jenis, 'menyala');
  const mati = keadaanKantor({ detak: '2026-11-30T07:02:00Z' }, kini);
  assert.equal(mati.jenis, 'mati');
  assert.match(htmlKeadaan(mati, kini), /Kantor sedang mati sejak Senin, 30 November 2026 pukul 14\.02 WIB/);
});

test('kartu tugas: aman dari HTML, tanpa kode tugas, label & waktu jelas', () => {
  const w = papanUntukWeb(config(), contohPapan());
  const kini = Date.parse('2026-11-30T07:10:00Z');
  const pos = htmlKartuTugas(w.tugas.find((t) => t.proyek === 'POS Boomboo'), kini);
  assert.ok(pos.includes('Cek &lt;b&gt;stok&lt;/b&gt;'));
  assert.ok(pos.includes('Berhasil'));
  assert.ok(pos.includes('Selesai hari ini, 12.30 WIB'));
  assert.ok(pos.includes('Diminta oleh'));
  const jalan = htmlKartuTugas(w.tugas.find((t) => t.status === 'berjalan'), kini);
  assert.ok(jalan.includes('Mulai hari ini, 13.40 WIB, sudah 30 menit'));
  assert.ok(jalan.includes('Pekerja Absensi'));
  const semua = htmlDaftarTugas(w, kini);
  assert.ok(!/T1[2-5]|L3/.test(semua));
  assert.ok(semua.indexOf('Sedang dikerjakan') < semua.indexOf('Tugas lainnya, terbaru di atas'));
  assert.ok(!semua.includes('Gagal atau belum pasti'));
  assert.deepEqual(hitungRingkasan(w.tugas), { dikerjakan: 1, izin: 1, menunggu: 0, berhasil: 1, gagal: 1 });
});

test('urutan tugas (30 Nov): yang sedang dikerjakan paling atas, sisanya terbaru dulu, satu aturan untuk semua tampilan', () => {
  const m = (jam) => Date.parse(`2026-11-30T${jam}:00Z`);
  const tugas = [
    { id: 'a', status: 'selesai', sejak: m('01:00'), selesai: m('02:00') },
    { id: 'b', status: 'berjalan', sejak: m('03:00') },
    { id: 'c', status: 'gagal', sejak: m('04:00'), selesai: m('06:00') },
    { id: 'd', status: 'antri', sejak: m('05:00') },
    { id: 'e', status: 'menunggu_izin', sejak: m('01:30') },
    { id: 'f', status: 'berjalan', dicobaUlang: 2, sejak: m('02:30') },
    { id: 'g', status: 'selesai', sejak: m('00:10'), selesai: m('07:00') },
    { id: 'h', status: 'belum_pasti', sejak: m('03:30') },
    null,
  ];
  const { jalan, lain } = urutkanTugas(tugas);
  assert.deepEqual(jalan.map((t) => t.id), ['e', 'f', 'b']); // izin → dicoba ulang → berjalan
  assert.deepEqual(lain.map((t) => t.id), ['g', 'c', 'd', 'h', 'a']); // waktu terakhir berubah/dibuat, terbaru dulu
  assert.deepEqual(tugas.slice().filter(Boolean).sort(bandingTugas).map((t) => t.id), ['e', 'f', 'b', 'g', 'c', 'd', 'h', 'a']);
  assert.equal(waktuTerakhir({ sejak: m('01:00'), selesai: m('02:00') }), m('02:00'));
  // batas untuk HUD: hanya tugas yang sudah berakhir yang dipotong, yang menunggu giliran tetap ada
  assert.deepEqual(urutkanTugas(tugas, { maksSelesai: 1 }).lain.map((t) => t.id), ['g', 'd']);
  // lembar "Lihat daftar" memakai urutan yang sama
  const html = htmlDaftarTugas({ tugas: tugas.filter(Boolean).map((t) => ({ ...t, judul: `Tugas ${t.id.toUpperCase()}` })) });
  const posisi = ['E', 'F', 'B', 'G', 'C', 'D', 'H', 'A'].map((x) => html.indexOf(`Tugas ${x}<`));
  assert.ok(posisi.every((p, i) => p > 0 && (i === 0 || p > posisi[i - 1])), `urutan di HTML salah: ${posisi}`);
});

test('status per project: dari Mandor (aktif/sibuk/tidak aktif) dan cadangan dari tugas', () => {
  const w = papanUntukWeb(config(), contohPapan());
  const p = susunProyek(w);
  assert.equal(p.dariMandor, true);
  assert.deepEqual(p.daftar.map((x) => [x.nama, x.sibuk, x.aktif]), [['Absensi', true, true], ['POS Boomboo', false, true], ['Jembatan WA', false, false]]);
  const h = htmlProyek(w);
  assert.ok(h.includes('Sedang bekerja') && h.includes('Aktif, siap bekerja') && h.includes('Tidak aktif'));
  assert.ok(h.includes('Sedang: Rapikan laporan'));
  const lama = susunProyek({ ...w, proyek: null });
  assert.equal(lama.dariMandor, false);
  assert.ok(lama.daftar.some((x) => x.nama === 'Absensi' && x.sibuk));
});

// ---------- notulen per project (T174) ----------
test('notulen: dari papan ke website (kode tugas & kredensial dibuang), per ruangan, kalimat karakter, daftar project', () => {
  const p = contohPapan();
  const kini = Date.parse('2026-11-30T08:00:00.000Z');
  p.proyek[0].notulen = { terakhir: '2026-11-30T14:05:00+07:00', terakhir_teks: 'Senin 30 Nov 14.05', judul: 'Lembur DCK tampil di export (T201) password: Rahasia123',
    oleh: 'pekerja Mandor', hari_ini: 3, tujuh_hari: 9, belum_disimpan: 2, ringkas_hari: { tanggal: '2026-11-30', tanggal_teks: 'Senin 30 Nov', jumlah: 3, ai: true, teks: 'T201: lembur rapi dan kalender libur' } };
  p.proyek[1].notulen = { belum_disimpan: 0 }; // kosong = tidak dikirim
  p.proyek[2].notulen = { terakhir: '2026-11-30T14:00:00+07:00', judul: 'outlet pagi' }; // project terlarang
  p.proyek[3].notulen = { terakhir: '2026-11-30T13:00:00+07:00', judul: 'Program bot diperbarui', oleh: 'agent Claude', hari_ini: 1, tujuh_hari: 4 };
  const w = papanUntukWeb(config(), p);
  const a = w.proyek.find((x) => x.nama === 'Absensi');
  assert.equal(a.notulen.judul, 'Lembur DCK tampil di export password: [disamarkan]');
  assert.equal(a.notulen.oleh, 'pekerja Mandor');
  assert.deepEqual([a.notulen.hariIni, a.notulen.tujuhHari, a.notulen.belumDisimpan], [3, 9, 2]);
  assert.equal(a.notulen.ringkasHari.teks, 'lembur rapi dan kalender libur');
  assert.equal(a.notulen.terakhir, Date.parse('2026-11-30T14:05:00+07:00'));
  assert.equal('notulen' in w.proyek.find((x) => x.nama === 'POS Boomboo'), false);
  assert.ok(!JSON.stringify(w).toLowerCase().includes('bekal') && !JSON.stringify(w).includes('outlet pagi') && !JSON.stringify(w).includes('Rahasia123'));
  // per ruangan: Jembatan WA tinggal di ruangan Kantor Digital
  const per = notulenRuangan(w);
  assert.equal(per.get('absensi').terbaru.judul, a.notulen.judul);
  assert.equal(per.get('kantor-digital').proyek[0].nama, 'Jembatan WA');
  assert.equal(per.has('pos'), false);
  const k = kalimatNotulen(per.get('absensi'), 'Absensi', kini);
  assert.match(k, /Terakhir berubah hari ini, 14\.05 WIB oleh pekerja Mandor: "Lembur DCK tampil di export/);
  assert.match(k, /Ringkasan hari ini: lembur rapi dan kalender libur/);
  assert.doesNotMatch(kalimatNotulen({ ...per.get('absensi'), proyek: [{ ...per.get('absensi').proyek[0], ringkasHari: { ...a.notulen.ringkasHari, ai: false } }] }, 'Absensi', kini), /Ringkasan/);
  assert.match(k, /Hari ini 3 perubahan, 7 hari terakhir 9\./);
  assert.match(k, /2 berkas sedang diubah, belum disimpan\./);
  assert.match(kalimatNotulen(undefined, 'POS Boomboo', kini), /POS Boomboo/);
  const h = htmlProyek(w, kini);
  assert.ok(h.includes('Catatan notulen:') && h.includes('terakhir berubah hari ini, 14.05 WIB oleh pekerja Mandor'));
  assert.ok(h.includes('hari ini 3 perubahan, 7 hari terakhir 9 · 2 berkas sedang diubah, belum disimpan'));
  assert.ok(!h.includes('T201'));
});

// ---------- sandi, cookie, token ----------
test('hash kata sandi: cocok, salah, rusak', async () => {
  const h = await hashSandi(SANDI);
  assert.match(h, /^scrypt\$32768\$8\$1\$/);
  assert.ok(!h.includes(SANDI));
  assert.equal(await cocokSandi(SANDI, h), true);
  assert.equal(await cocokSandi(SANDI_LAIN, h), false);
  assert.equal(await cocokSandi(acak(), null), false);
  assert.equal(await cocokSandi(acak(), 'bukan-hash'), false);
  assert.equal(periksaSandi('pendek'), ''); // aturan dilonggarkan Lutfi 30 Nov
  assert.ok(periksaSandi('   '));
  assert.equal(periksaSandi(SANDI, 'lutfi@boomboo.id'), '');
});

const env = { url: 'https://contoh.supabase.co', kunci: 'kunci-service', anon: 'kunci-anon', jwtSecret: 'rahasia-jwt-uji' };
const akunUji = { id: '7b0c1c7e-0000-4000-8000-000000000001', email: 'lutfi@boomboo.id', hash_sandi: 'scrypt$1$2$3$aaa$bbb' };

test('cookie sesi: sah, diubah, kedaluwarsa', () => {
  const kini = Date.now();
  const c = buatCookieSesi(env, akunUji, kini);
  assert.match(c, /HttpOnly; Secure; SameSite=Strict/);
  const nilai = c.split(';')[0];
  assert.equal(bacaCookieSesi(env, { headers: { cookie: `lain=1; ${nilai}` } }, kini).e, 'lutfi@boomboo.id');
  const palsu = nilai.replace(/\.([^.]+)$/, '.ABCDEF');
  assert.equal(bacaCookieSesi(env, { headers: { cookie: palsu } }, kini), null);
  assert.equal(bacaCookieSesi({ ...env, kunci: 'kunci-lain' }, { headers: { cookie: nilai } }, kini), null);
  assert.equal(bacaCookieSesi(env, { headers: { cookie: nilai } }, kini + 8 * 86_400_000), null);
});

test('token realtime: ditandatangani JWT secret, role penonton, berlaku 1 jam; tanpa secret = null', () => {
  const kini = Date.parse('2026-11-30T07:00:00Z');
  const rt = buatTokenRealtime(env, akunUji, kini);
  const [k, m, t] = rt.token.split('.');
  assert.equal(crypto.createHmac('sha256', env.jwtSecret).update(`${k}.${m}`).digest('base64url'), t);
  const isi = JSON.parse(Buffer.from(m, 'base64url').toString());
  assert.equal(isi.role, ROLE_PENONTON);
  assert.equal(isi.email, 'lutfi@boomboo.id');
  assert.equal(isi.exp - isi.iat, 3600);
  assert.equal(rt.anon, 'kunci-anon');
  assert.equal(JSON.stringify(rt).includes('kunci-service'), false);
  assert.equal(buatTokenRealtime({ ...env, jwtSecret: '' }, akunUji, kini), null);
});

test('isi .env terurai', () => {
  assert.deepEqual(uraiEnv('A=1\n# komentar\nB="dua tiga"\nexport C=4 # catatan\nrusak'), { A: '1', B: 'dua tiga', C: '4' });
});

// ---------- alur masuk lewat fungsi server (Supabase palsu) ----------
let sb; let srv; let alamat;
before(async () => {
  sb = buatSupabasePalsu();
  const urlSb = await sb.mulai();
  Object.assign(process.env, { KV_SUPABASE_URL: urlSb, KV_SUPABASE_SERVICE_KEY: KUNCI_PALSU, KV_SUPABASE_ANON_KEY: '', KV_SUPABASE_JWT_SECRET: '' });
  sb.tabel.akun.push(
    { id: crypto.randomUUID(), email: 'lutfi@boomboo.id', nama: 'Lutfi', peran: 'pemilik', aktif: true, hash_sandi: await hashSandi(SANDI) },
    { id: crypto.randomUUID(), email: 'sementara@boomboo.id', nama: 'Akun tes', peran: 'tes', aktif: false, hash_sandi: await hashSandi(SANDI) },
    { id: crypto.randomUUID(), email: 'martin@boomboo.id', nama: 'Pak Martin', peran: 'bos', aktif: true, hash_sandi: null },
  );
  sb.tabel.papan.push({ id: 'utama', isi: { tugas: [] }, diperbarui: new Date().toISOString(), detak: new Date().toISOString(), waktu_papan: null });
  srv = buatServerUji();
  alamat = await srv.mulai();
});
after(async () => { await srv.henti(); await sb.henti(); });

const masuk = (email, sandi, ip = '10.0.0.1') => fetch(`${alamat}/api/masuk`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify({ email, sandi }) });

test('masuk benar -> cookie httpOnly, sesi & papan bisa dibuka, keluar menghapus cookie', async () => {
  const r = await masuk('Lutfi@Boomboo.id ', SANDI);
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.equal(data.pengguna.nama, 'Lutfi');
  assert.equal(data.realtime, null); // JWT secret kosong -> mode ambil berkala
  assert.equal(JSON.stringify(data).includes('hash'), false);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(`${alamat}/api/sesi`, { headers: { cookie } })).status, 200);
  const p = await (await fetch(`${alamat}/api/papan`, { headers: { cookie } })).json();
  assert.equal(p.papan.isi.tugas.length, 0);
  assert.equal((await fetch(`${alamat}/api/papan`)).status, 401);
  const k = await fetch(`${alamat}/api/keluar`, { method: 'POST', headers: { cookie } });
  assert.match(k.headers.get('set-cookie'), /Max-Age=0/);
});

test('sandi salah, akun nonaktif, sandi belum diatur -> pesan sama "Email atau kata sandi salah."', async () => {
  for (const [email, sandi] of [['lutfi@boomboo.id', acak()], ['sementara@boomboo.id', SANDI], ['martin@boomboo.id', acak()], ['orang@lain.com', acak()]]) {
    const r = await masuk(email, sandi, `10.1.${Math.floor(Math.random() * 250)}.1`);
    assert.equal(r.status, 401);
    assert.equal((await r.json()).pesan, 'Email atau kata sandi salah.');
  }
});

test('akun dinonaktifkan / sandi diganti -> sesi lama berhenti', async () => {
  const r = await masuk('lutfi@boomboo.id', SANDI, '10.2.0.1');
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const akun = sb.tabel.akun.find((a) => a.email === 'lutfi@boomboo.id');
  akun.aktif = false;
  assert.equal((await fetch(`${alamat}/api/papan`, { headers: { cookie } })).status, 403);
  akun.aktif = true;
  const lama = akun.hash_sandi;
  akun.hash_sandi = await hashSandi(acak());
  assert.equal((await fetch(`${alamat}/api/sesi`, { headers: { cookie } })).status, 401);
  akun.hash_sandi = lama;
});

test('batas percobaan: 5 kali salah -> ditolak sementara walau sandi benar', async () => {
  sb.tabel.percobaan_masuk.length = 0;
  for (let i = 0; i < 5; i++) assert.equal((await masuk('lutfi@boomboo.id', acak(), '10.9.9.9')).status, 401);
  const r = await masuk('lutfi@boomboo.id', SANDI, '10.9.9.9');
  assert.equal(r.status, 429);
  assert.match((await r.json()).pesan, /Tunggu 15 menit/);
  assert.ok(sb.tabel.percobaan_masuk.every((x) => !JSON.stringify(x).includes('10.9.9.9')), 'alamat internet disimpan sebagai sidik, bukan aslinya');
});

test('env belum diisi -> 503 dengan pesan ramah', async () => {
  const simpan = process.env.KV_SUPABASE_URL;
  process.env.KV_SUPABASE_URL = '';
  const r = await fetch(`${alamat}/api/sesi`);
  assert.equal(r.status, 503);
  assert.match((await r.json()).pesan, /Kabari Lutfi/);
  process.env.KV_SUPABASE_URL = simpan;
});
