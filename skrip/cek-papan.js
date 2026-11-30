// Cek tampilan "Daftar tugas" dengan PAPAN CONTOH (tanpa server kantor dan tanpa data Asisten asli):
// sambungan WebSocket ke port 4195 dicegat Playwright dan diisi papan contoh, jadi server asli tidak pernah disentuh.
// Yang dicek di desktop 1440 px dan HP 390 px: label status berwarna, chat yang sedang ditangani, banner istirahat,
// teks tidak keluar dari papan dan tidak tumpang tindih (juga setelah digulir).
//
// Syarat: hasil build sedang disajikan, misalnya  npx vite build  lalu  npx vite preview --port 5297 --strictPort
// Jalankan:  node skrip/cek-papan.js [alamat]     (bawaan http://localhost:5297)   Foto masuk folder bukti/.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { muatConfig } from '../server/ruangan.js';
import { ringkasPapan } from '../server/papan.js';

const ALAMAT = process.argv[2] || 'http://localhost:5297';
const FOLDER = path.resolve(process.env.FOLDER_BUKTI || 'bukti');
fs.mkdirSync(FOLDER, { recursive: true });

const kini = Date.now();
const iso = (menitLalu) => new Date(kini - menitLalu * 60000).toISOString();
const tugas = (x) => ({ proyek: '', folder: '', model: null, model_terpakai: null, selesai_pada: null, ...x });
const CONTOH = {
  waktu: iso(0),
  jeda: { aktif: true, sejak: iso(5), perkiraan_pulih: new Date(kini + 95 * 60000).toISOString() },
  worktree: 'C:\\projects\\kantor-digital\\worktree',
  proyek: [{ nama: 'Absensi', kode: 'absensi', folder: 'C:\\projects\\absensi', aktif: true }],
  tugas: [
    tugas({ id: 'T14', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Perbaiki tombol absen pulang yang tidak muncul di HP', peminta: 'Kak Nisya', status: 'berjalan', sejak: iso(18), pelaksana: 'pekerja Absensi', jenis: 'pekerja', model: 'opus' }),
    tugas({ id: 'T15', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Tambah laporan lembur bulanan', peminta: 'Bu Ari', status: 'menunggu_izin', kode: 'L7', sejak: iso(40), pelaksana: 'pekerja Absensi', jenis: 'pekerja', keterangan: 'menunggu izin Lutfi (bales "izin L7")' }),
    tugas({ id: 'P3', judul: 'Kirim pesan WA ke Pak Martin (dari terminal)', peminta: 'Lutfi', status: 'berjalan', sejak: iso(3), pelaksana: 'agent Kimpul', jenis: 'kiriman', dicoba_ulang: 2, keterangan: 'gagal: chat tidak mau terbuka, dicoba ulang ke-2 dari 4' }),
    tugas({ id: 'P4', judul: 'Kirim pesan WA ke Kak Indri (dari terminal)', peminta: 'Lutfi', status: 'antri', sejak: iso(1), pelaksana: 'agent Kimpul', jenis: 'kiriman', keterangan: 'menunggu dikirim' }),
    tugas({ id: 'T16', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Ubah warna kartu karyawan', peminta: 'Pakde Amin', status: 'antri', urutan: 1, sejak: iso(30), pelaksana: 'pekerja Absensi', jenis: 'pekerja' }),
    tugas({ id: 'T12', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Rapikan halaman rekap absen', peminta: 'Lutfi', status: 'antri', urutan: 0, dijeda: true, sejak: iso(50), pelaksana: 'pekerja Absensi', jenis: 'pekerja', keterangan: 'dijeda: Kimpul istirahat sebentar, dilanjutkan otomatis' }),
    tugas({ id: 'P2', judul: 'Kirim pesan WA ke Orang Antah (dari terminal)', peminta: 'Lutfi', status: 'gagal', sejak: iso(90), selesai_pada: iso(80), pelaksana: 'agent Kimpul', jenis: 'kiriman', keterangan: 'gagal setelah dicoba ulang 4 kali: chat bernama "Orang Antah" tidak ketemu' }),
    tugas({ id: '', judul: 'Balasan WA ke Pak Willi (Lilik)', peminta: 'Pak Willi (Lilik)', status: 'belum_pasti', sejak: iso(70), selesai_pada: iso(65), pelaksana: 'Kimpul (lewat Jembatan WA)', jenis: 'balasan', keterangan: 'kemungkinan sudah terkirim, tapi belum terlihat pasti di WhatsApp' }),
    tugas({ id: 'T13', judul: 'Operasi missil harian Marketing Dashboard', peminta: 'Pak Martin', status: 'dikerjakan_lutfi', sejak: iso(120), pelaksana: 'Lutfi sendiri', jenis: 'manual' }),
    tugas({ id: 'P1', judul: 'Kirim pesan WA ke Kak Nisya (dari terminal)', peminta: 'Lutfi', status: 'selesai', sejak: iso(200), selesai_pada: iso(198), pelaksana: 'agent Kimpul', jenis: 'kiriman', keterangan: 'terkirim setelah dicoba ulang 1 kali' }),
    tugas({ id: 'T11', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Cek akun Kak Nisya yang terkunci', peminta: 'Kak Nisya', status: 'selesai', sejak: iso(300), selesai_pada: iso(260), pelaksana: 'pekerja Absensi', jenis: 'pekerja' }),
    tugas({ id: 'T10', judul: 'Riset harga sewa proyektor', peminta: 'Bu Inge', status: 'batal', sejak: iso(400), selesai_pada: iso(380), pelaksana: 'agent Kimpul', jenis: 'tugas_luar' }),
    tugas({ id: 'T9', proyek: 'Absensi', folder: 'C:\\projects\\absensi', judul: 'Import data karyawan baru dari Excel', peminta: 'Bu Ari', status: 'setengah', sejak: iso(500), selesai_pada: iso(470), pelaksana: 'pekerja Absensi', jenis: 'pekerja' }),
  ],
  riset: [{ id: 'R2', untuk: 'Kak Ema', permintaan: 'lowongan desainer grafis di Jakarta minggu ini', status: 'berjalan', sejak: iso(6) }],
  percakapan: [
    { siapa: 'Pak Martin', grup: '', keadaan: 'dipikirkan', keterangan: 'sedang dipikirkan', model: 'opus', potongan: 'lut, laporan penjualan minggu ini sudah bisa dikirim?', jumlah_pesan: 2, sejak: iso(2), keadaan_sejak: iso(1) },
    { siapa: 'Kak Nisya', grup: '', keadaan: 'antre', keterangan: 'antre ke-1', urutan: 1, potongan: 'kak, akun absen saya kok ditolak ya', jumlah_pesan: 1, sejak: iso(2), keadaan_sejak: iso(2) },
    { siapa: 'Beyyy', grup: '', keadaan: 'mengetik', keterangan: 'menunggu dia selesai mengetik', potongan: 'sayang nanti malem jadi', jumlah_pesan: 1, sejak: iso(0.3), keadaan_sejak: iso(0.3) },
    { siapa: 'Bu Ari', grup: '', keadaan: 'menunggu_lutfi', keterangan: 'menunggu jawaban Lutfi (L6)', kode: 'L6', potongan: 'lut, minta tolong transfer ke rekening [nomor disamarkan] y…', jumlah_pesan: 1, sejak: iso(25), keadaan_sejak: iso(25) },
    { siapa: 'Bu Inge', grup: '', keadaan: 'dijeda', keterangan: 'dijeda karena Kimpul istirahat', lanjut_sekitar: new Date(kini + 95 * 60000).toISOString(), potongan: 'bu inge di sini, minta laporan kas', jumlah_pesan: 1, sejak: iso(4), keadaan_sejak: iso(4) },
    { siapa: 'Pakde Amin', grup: '', keadaan: 'dicoba_lagi', keterangan: 'belum berhasil dipikirkan', coba_lagi: new Date(kini + 8 * 60000).toISOString(), potongan: 'lut, absen om kok merah', jumlah_pesan: 1, sejak: iso(12), keadaan_sejak: null },
    { siapa: 'Kak Ema', grup: '', keadaan: 'menunggu_jam_kerja', keterangan: 'menunggu jam kerja (mulai jam 08.00)', potongan: 'kak, minta materi promo', jumlah_pesan: 1, sejak: iso(600), keadaan_sejak: iso(600) },
  ],
};

const config = muatConfig(path.resolve('config', 'ruangan.json'));
const papan = ringkasPapan(config, CONTOH);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const galat = [];
const hasil = [];
const catat = (ok, teks) => { hasil.push(ok); console.log(`${ok ? 'OK   ' : 'GAGAL'} ${teks}`); };

// Teks harus di dalam papan (tidak terpotong) dan tidak saling menimpa.
async function periksaTeks(page, nama) {
  const [kotak, panel] = await page.evaluate(() => [window.__hud.kotakTeks(), window.__hud.kotakPapan()]);
  const diPanel = kotak.filter((k) => k.x >= panel.x - 1 && k.x < panel.x + panel.w && k.y >= panel.y - 1 && k.y < panel.y + panel.h);
  const keluar = diPanel.filter((k) => k.x + k.w > panel.x + panel.w + 1 || k.y + k.h > panel.y + panel.h + 1);
  catat(!keluar.length, `${nama}: ${diPanel.length} teks di papan, tidak ada yang keluar batas${keluar.length ? ` → ${keluar.map((k) => k.teks).join(' | ')}` : ''}`);
  const tumpang = [];
  for (let i = 0; i < diPanel.length; i++) {
    for (let j = i + 1; j < diPanel.length; j++) {
      const a = diPanel[i];
      const b = diPanel[j];
      const lebar = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const tinggi = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (lebar > 2 && tinggi > 2) tumpang.push(`"${a.teks}" × "${b.teks}"`);
    }
  }
  catat(!tumpang.length, `${nama}: tidak ada teks yang tumpang tindih${tumpang.length ? ` → ${tumpang.slice(0, 4).join(' ; ')}` : ''}`);
  return diPanel.map((k) => k.teks);
}

try {
  for (const [nama, viewport] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 820, height: 1180 }], ['hp', { width: 390, height: 844 }]]) {
    console.log(`\n== ${nama} (${viewport.width} px) ==`);
    const page = await browser.newPage({ viewport });
    page.on('pageerror', (e) => galat.push(`halaman: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket/i.test(m.text())) galat.push(`console: ${m.text()}`); });
    await page.routeWebSocket(/:4195\/ws$/, (ws) => {
      ws.send(JSON.stringify({ jenis: 'snapshot', sesi: [], asisten: null, papan }));
    });
    await page.goto(ALAMAT);
    await page.waitForFunction(() => window.__kantor && window.__kantor.siap && window.__hud, null, { timeout: 30000 });
    await page.evaluate(() => window.__hud.buka(true));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(FOLDER, `papan-${nama}.png`) });
    console.log(`      foto: ${path.join(FOLDER, `papan-${nama}.png`)}`);
    const teks = await periksaTeks(page, nama);
    const semua = teks.join(' ');
    catat(/Daftar tugas/.test(semua) && /Kimpul sedang istirahat/.test(semua), `${nama}: judul Daftar tugas + banner istirahat tampil`);
    catat(/Sedang dikerjakan/.test(semua) && !/Gagal atau belum pasti/.test(semua), `${nama}: bagian sedang dikerjakan paling atas`);
    // gulir per beberapa baris sampai paling bawah, foto setiap langkah
    for (let i = 1; i <= 40; i++) {
      await page.evaluate((n) => window.__hud.gulir(n), nama === 'desktop' ? 4 : 1);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(FOLDER, `papan-${nama}-gulir${i}.png`) });
      console.log(`      foto: ${path.join(FOLDER, `papan-${nama}-gulir${i}.png`)}`);
      const sekarang = await periksaTeks(page, `${nama} gulir ${i}`);
      teks.push(...sekarang);
      if (sekarang.some((t) => t.includes('sudah paling bawah'))) break;
    }
    const isi = teks.join(' ');
    for (const kata of ['Berhasil', 'Sedang dikerjakan', 'Dicoba ulang ke-2', 'Menunggu izin', 'Dijeda', 'Dibatalkan', 'Belum pasti terkirim', 'Chat WhatsApp yang sedang ditangani', 'Sedang dipikirkan', 'Dia masih mengetik', 'Menunggu Lutfi (L6)', 'Dicoba lagi', 'Menunggu jam kerja', 'dilanjutkan sekitar hari ini']) {
      catat(isi.includes(kata), `${nama}: label "${kata}" tampil`);
    }
    catat(/dikerjakan pekerja Absensi/.test(isi) && /diminta Kak Nisya/.test(isi), `${nama}: pelaksana dan peminta tampil`);
    const lebarHalaman = await page.evaluate(() => document.documentElement.scrollWidth);
    catat(lebarHalaman <= viewport.width, `${nama}: tanpa gulir samping (lebar halaman ${lebarHalaman}px)`);
    await page.close();
  }
  console.log(`\nError di halaman: ${galat.length ? [...new Set(galat)].join(' | ') : 'tidak ada'}`);
  process.exitCode = hasil.every(Boolean) && !galat.length ? 0 : 1;
} catch (err) {
  console.error('Cek gagal:', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
