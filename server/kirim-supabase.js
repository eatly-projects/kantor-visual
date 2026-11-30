// PENGIRIM PAPAN ONLINE: memantau papan tugas Asisten (<folderAsisten>/data/papan.json) lalu mengirim isinya
// (sudah disaring, tanpa isi chat) ke Supabase kantor, tabel kantor_visual.papan. Website Kantor Visual di Vercel
// membaca tabel itu secara realtime.
//
//   - isi berubah  -> dikirim setelah tenang 2 detik (debounce)
//   - setiap 1 menit -> "detak" (tanda PC masih menyala); website menampilkan "kantor sedang mati" kalau detak berhenti
//   - koneksi putus -> dicoba lagi (5, 10, 20, 40, 60 detik, lalu tiap 60 detik). Tidak pernah crash.
//
// Kunci dibaca dari berkas .env di folder kantor-visual (diisi Lutfi): KV_SUPABASE_URL, KV_SUPABASE_SERVICE_KEY.
// Berkas .env dibaca ulang setiap kali mengirim, jadi kalau baru diisi tidak perlu menyalakan ulang.
//
// Jalankan:  npm run kirim-supabase            (terus berjalan; dijaga Satpam)
//            npm run kirim-supabase -- --lihat (cetak isi yang AKAN dikirim, tanpa mengirim apa pun)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { muatConfig } from './ruangan.js';
import { papanUntukWeb } from './papan-web.js';
import { bacaEnvBerkas, kunciSupabase, minta } from './supabase-rest.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BERKAS_ENV = path.join(akar, '.env');
const BERKAS_PID = path.join(akar, 'data', 'kirim-supabase.pid');
const TENANG_MS = 2000;
const DETAK_MS = 60_000;
const BACA_MS = 2000;

const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
const BERKAS_PAPAN = path.join(config.folderAsisten, 'data', 'papan.json');

const jamWib = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(11, 19);
const log = (...a) => console.log(jamWib(), '[papan online]', ...a);

const bacaKunci = () => kunciSupabase(bacaEnvBerkas(BERKAS_ENV));

// ---------- satu pengirim saja ----------
function pastikanSatu() {
  try {
    const pid = Number(fs.readFileSync(BERKAS_PID, 'utf8'));
    if (pid && pid !== process.pid) {
      try { process.kill(pid, 0); log(`pengirim lain masih jalan (PID ${pid}). Yang ini berhenti.`); process.exit(0); } catch { /* sudah mati */ }
    }
  } catch { /* belum ada */ }
  try { fs.mkdirSync(path.dirname(BERKAS_PID), { recursive: true }); fs.writeFileSync(BERKAS_PID, String(process.pid)); } catch { /* tidak wajib */ }
  const hapus = () => { try { if (Number(fs.readFileSync(BERKAS_PID, 'utf8')) === process.pid) fs.unlinkSync(BERKAS_PID); } catch { /* abaikan */ } };
  process.on('exit', hapus);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => process.exit(0));
}

// ---------- baca papan ----------
let mentahTerakhir = '';
let isiTerakhir = null; // isi yang sudah disaring (objek)
let teksIsiTerakhir = '';
let diperbarui = null; // kapan isi terakhir berubah (ISO)

function bacaPapan() {
  let mentah;
  try { mentah = fs.readFileSync(BERKAS_PAPAN, 'utf8'); } catch { return false; }
  if (mentah === mentahTerakhir) return false;
  let json;
  try { json = JSON.parse(mentah); } catch { return false; } // sedang ditulis; dicoba lagi 2 detik lagi
  mentahTerakhir = mentah;
  const isi = papanUntukWeb(config, json);
  const teks = JSON.stringify(isi);
  if (teks === teksIsiTerakhir) return false;
  isiTerakhir = isi;
  teksIsiTerakhir = teks;
  diperbarui = new Date().toISOString();
  return true;
}

// ---------- kirim (tidak pernah dua sekaligus) ----------
let sedangKirim = false;
let perluIsi = false; // ada isi baru yang belum terkirim
let perluDetak = false;
let gagalBeruntun = 0;
let timerTenang = null;
let timerUlang = null;
let pesanKunciSudah = false;

async function kirimSekarang() {
  if (sedangKirim) return;
  if (!perluIsi && !perluDetak) return;
  const k = bacaKunci();
  if (!k) {
    if (!pesanKunciSudah) log('KV_SUPABASE_URL / KV_SUPABASE_SERVICE_KEY belum diisi di berkas .env. Menunggu diisi (dicek lagi tiap menit).');
    pesanKunciSudah = true;
    return;
  }
  if (pesanKunciSudah) { log('kunci Supabase ditemukan, mulai mengirim.'); pesanKunciSudah = false; }
  sedangKirim = true;
  const kirimIsi = perluIsi && isiTerakhir;
  perluIsi = false;
  perluDetak = false;
  const kini = new Date().toISOString();
  try {
    if (kirimIsi) {
      const baris = {
        id: 'utama', isi: isiTerakhir, diperbarui, detak: kini,
        waktu_papan: isiTerakhir.waktu ? new Date(isiTerakhir.waktu).toISOString() : null,
      };
      await minta(k, 'papan?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: baris });
    } else {
      await minta(k, 'papan?id=eq.utama', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { detak: kini } });
    }
    if (gagalBeruntun) log(`tersambung lagi setelah ${gagalBeruntun} kali gagal.`);
    else if (kirimIsi) log(`papan terkirim (${isiTerakhir.tugas.length} tugas).`);
    gagalBeruntun = 0;
  } catch (err) {
    if (kirimIsi) perluIsi = true; // isi belum sampai: kirim lagi nanti
    perluDetak = true;
    gagalBeruntun++;
    const tunggu = Math.min(60_000, 5000 * 2 ** (gagalBeruntun - 1));
    if (gagalBeruntun <= 3 || gagalBeruntun % 30 === 0) log(`gagal mengirim (ke-${gagalBeruntun}): ${err.message}. Dicoba lagi ${Math.round(tunggu / 1000)} detik lagi.`);
    clearTimeout(timerUlang);
    timerUlang = setTimeout(() => { kirimSekarang().catch(() => {}); }, tunggu);
  } finally {
    sedangKirim = false;
  }
  if ((perluIsi || perluDetak) && gagalBeruntun === 0) kirimSekarang().catch(() => {});
}

function jadwalkanIsi() {
  perluIsi = true;
  clearTimeout(timerTenang);
  timerTenang = setTimeout(() => { if (!gagalBeruntun) kirimSekarang().catch(() => {}); }, TENANG_MS);
}

// ---------- mulai ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  process.on('uncaughtException', (err) => log('galat tidak terduga:', err && err.message));
  process.on('unhandledRejection', (err) => log('janji gagal:', err && err.message));
  if (process.argv.includes('--lihat')) {
    bacaPapan();
    console.log(JSON.stringify(isiTerakhir, null, 2));
    process.exit(0);
  }
  pastikanSatu();
  log(`memantau ${BERKAS_PAPAN}`);
  if (bacaPapan()) jadwalkanIsi();
  else log('papan tugas belum bisa dibaca, menunggu.');
  setInterval(() => { try { if (bacaPapan()) jadwalkanIsi(); } catch (err) { log('gagal membaca papan:', err.message); } }, BACA_MS);
  setInterval(() => { perluDetak = true; if (!gagalBeruntun) kirimSekarang().catch(() => {}); }, DETAK_MS);
}
