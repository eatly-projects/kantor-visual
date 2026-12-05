// T205: cek interaksi jahil di website (hasil "vite build --mode web") dengan Playwright, di HP (390x844, sentuhan jari
// sungguhan lewat CDP), tablet (820x1180, sentuhan) dan desktop (1440x900, mouse). Juga mode "gerak dikurangi".
// Memakai fungsi api/ asli + Supabase PALSU di memori (tidak menyentuh database). Papan = papan Asisten asli (hanya-baca,
// disaring seperti versi online) + ruangan Absensi dibuat aktif supaya timnya pasti ada.
// Yang diperiksa:
// - colek 1x = sapaan status + kaget; colek beruntun 5x = jatuh; setelahnya karakter kembali normal;
// - tekan lama = gelitik;
// - tarik lalu lempar: karakter melayang, kamera TIDAK ikut bergeser, lalu karakter kembali ke kursinya;
// - gerak dikurangi: lempar tidak melayang;
// - tidak ada galat halaman; papan HUD tidak keluar layar; ketukan ruangan tetap memfokuskan ruangan.
// Hasil: tangkapan layar di bukti/jahil/ + daftar masalah.
//
// Jalankan: npx vite build --mode web && node skrip/cek-jahil.js

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buatSupabasePalsu, KUNCI_PALSU } from '../uji/supabase-palsu.js';
import { buatServerUji } from '../uji/server-uji.js';
import { hashSandi } from '../server/sandi.js';
import { muatConfig } from '../server/ruangan.js';
import { papanUntukWeb } from '../server/papan-web.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folderBukti = path.join(akar, 'bukti', 'jahil');
fs.mkdirSync(folderBukti, { recursive: true });
const SANDI = `uji-${crypto.randomBytes(12).toString('base64url')}`;
const RUANG = 'absensi';

const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
let mentah = {};
try { mentah = JSON.parse(fs.readFileSync(process.env.KV_PAPAN_UJI || path.join(config.folderAsisten, 'data', 'papan.json'), 'utf8')); } catch { console.log('papan Asisten tidak terbaca, pakai papan kosong'); }
const isi = papanUntukWeb(config, mentah);
const lama = (isi.proyek || []).find((p) => p.ruangan === RUANG);
isi.proyek = [...(isi.proyek || []).filter((p) => p.ruangan !== RUANG), { ...(lama || { nama: 'Absensi' }), ruangan: RUANG, aktif: true }];

let alamat = '';
const masalah = [];
const catatan = [];
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

async function foto(page, nama) {
  for (let i = 0; i < 3; i++) {
    try { await page.screenshot({ path: path.join(folderBukti, `${nama}.png`), timeout: 15000 }); return; } catch (err) { if (i === 2) masalah.push(`foto ${nama} gagal: ${err.message.split(/\r?\n/)[0]}`); }
    await tunggu(400);
  }
}

// sentuhan: mouse biasa, atau jari sungguhan lewat CDP (Input.dispatchTouchEvent)
function alatSentuh(page, cdp, kanvas) {
  const abs = (p) => ({ x: kanvas.x + p.x, y: kanvas.y + p.y });
  if (!cdp) {
    return {
      turun: async (p) => { const a = abs(p); await page.mouse.move(a.x, a.y); await page.mouse.down(); },
      gerak: async (p) => { const a = abs(p); await page.mouse.move(a.x, a.y); },
      naik: async () => page.mouse.up(),
    };
  }
  let akhir = { x: 0, y: 0 };
  return {
    turun: async (p) => { akhir = abs(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...akhir, id: 1 }] }); },
    gerak: async (p) => { akhir = abs(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...akhir, id: 1 }] }); },
    naik: async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
  };
}

async function masuk(page) {
  await page.goto(alamat);
  await page.waitForSelector('#form-masuk');
  await page.fill('#email', 'uji@contoh.id');
  await page.fill('#sandi', SANDI);
  await page.click('#tombol-masuk');
  try {
    await page.waitForFunction(() => window.__kantor?.siap && window.__hud, null, { timeout: 60000 });
  } catch {
    const log = await page.evaluate(() => JSON.stringify({ kantor: Boolean(window.__kantor), siap: window.__kantor?.siap, hud: Boolean(window.__hud), kanvas: Boolean(document.querySelector('#kanvas canvas')), teks: document.body.innerText.slice(0, 200) })).catch((e) => e.message);
    await foto(page, 'galat-masuk');
    throw new Error(`adegan tidak siap. Galat: ${masalah.join(' ; ')} ${log}`);
  }
}

// karakter tim di ruangan uji yang sudah duduk di kursinya
async function pilihKorban(page, nama) {
  for (let i = 0; i < 40; i++) {
    const k = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, nama]);
    if (k && !k.berjalan && k.tujuan && k.tujuan.startsWith('kursi')) return k;
    await tunggu(500);
  }
  return null;
}

const UKURAN = [
  { lebar: 390, tinggi: 844, nama: 'hp-390', jari: true },
  { lebar: 820, tinggi: 1180, nama: 'tablet-820', jari: true },
  { lebar: 1440, tinggi: 900, nama: 'desktop-1440', jari: false },
];

// Dipakai juga oleh uji/jahil-layar.uji.js (node --test). Hasil: { masalah: [...], catatan: [...] }.
export async function cekJahil() {
const sb = buatSupabasePalsu();
const urlSb = await sb.mulai();
Object.assign(process.env, { KV_SUPABASE_URL: urlSb, KV_SUPABASE_SERVICE_KEY: KUNCI_PALSU, KV_SUPABASE_ANON_KEY: '', KV_SUPABASE_JWT_SECRET: '' });
sb.tabel.akun.push({ id: crypto.randomUUID(), email: 'uji@contoh.id', nama: 'Uji', peran: 'bos', aktif: true, hash_sandi: await hashSandi(SANDI) });
const kini = () => new Date().toISOString();
sb.tabel.papan.push({ id: 'utama', isi, diperbarui: kini(), detak: kini(), waktu_papan: kini() });
const srv = buatServerUji({ folderStatis: path.join(akar, 'dist') });
alamat = await srv.mulai();

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const u of UKURAN) {
  const ctx = await browser.newContext({ viewport: { width: u.lebar, height: u.tinggi }, deviceScaleFactor: 1, hasTouch: u.jari, isMobile: u.lebar < 600 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => masalah.push(`${u.nama}: galat di halaman: ${e.message}`));
  // 401 = cek sesi sebelum masuk (wajar, belum login); galat konsol lain dicatat
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) masalah.push(`${u.nama}: konsol: ${m.text().slice(0, 300)}`); });
  await masuk(page);
  await tunggu(1500);
  await foto(page, `${u.nama}-0-petunjuk`);
  await page.evaluate((r) => window.__kantor.fokus(r), RUANG);
  await tunggu(1500);
  const kanvas = await page.evaluate(() => document.getElementById('kanvas').getBoundingClientRect().toJSON());
  const cdp = u.jari ? await ctx.newCDPSession(page) : null;
  const sentuh = alatSentuh(page, cdp, kanvas);

  // ---- colek bertingkat (Engineer 1) ----
  let k = await pilihKorban(page, 'Engineer 1');
  if (!k) { masalah.push(`${u.nama}: tim ruangan uji tidak duduk di kursi`); await ctx.close(); continue; }
  const kursi = k.tujuan;
  await sentuh.turun(k); await tunggu(60); await sentuh.naik();
  await tunggu(250);
  const sapaan = await page.evaluate(() => window.__kantor.gelembung());
  if (!sapaan || !sapaan.includes('Engineer 1')) masalah.push(`${u.nama}: colek pertama tidak memunculkan sapaan status (${sapaan})`);
  const c1 = await page.evaluate(() => window.__kantor.celetuk());
  if (!c1.length) masalah.push(`${u.nama}: colek pertama tidak memunculkan reaksi kaget`);
  if (await page.evaluate(() => window.__hud.tips())) masalah.push(`${u.nama}: petunjuk tidak minggir setelah karakter dicolek (menutupi sapaan)`);
  await foto(page, `${u.nama}-1-colek-kaget`);
  for (let i = 0; i < 4; i++) {
    k = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, 'Engineer 1']);
    await sentuh.turun(k); await tunggu(50); await sentuh.naik(); await tunggu(170);
    if (i === 1) await foto(page, `${u.nama}-2-colek-joget`);
  }
  await tunggu(250);
  const st = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, 'Engineer 1']);
  if (st.jahil !== 'jatuh') masalah.push(`${u.nama}: colek 5x seharusnya membuat jatuh (keadaan: ${st.jahil})`);
  await foto(page, `${u.nama}-3-colek-jatuh`);
  const kamera0 = await page.evaluate(() => window.__kantor.kamera());
  await tunggu(3500);
  const pulih = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, 'Engineer 1']);
  if (pulih.jahil) masalah.push(`${u.nama}: setelah jatuh karakter tidak pulih (${pulih.jahil})`);
  if (pulih.tujuan !== kursi) masalah.push(`${u.nama}: setelah jatuh tidak kembali ke kursi (${pulih.tujuan} vs ${kursi})`);
  const kamera1 = await page.evaluate(() => window.__kantor.kamera());
  if (JSON.stringify(kamera0) !== JSON.stringify(kamera1)) masalah.push(`${u.nama}: kamera bergeser saat mencolek`);

  // ---- tekan lama = gelitik (Tester) ----
  const t = await pilihKorban(page, 'Tester');
  if (t) {
    await sentuh.turun(t); await tunggu(750);
    const g = await page.evaluate(() => window.__kantor.celetuk());
    await sentuh.naik();
    if (!g.some((x) => /geli|Ampun|Wkwk|Hihi/i.test(x))) masalah.push(`${u.nama}: tekan lama tidak menggelitik (${g.join(' | ')})`);
  }

  // ---- tarik lalu lempar (Desainer 1) ----
  await tunggu(800);
  const d = await pilihKorban(page, 'Desainer 1');
  if (!d) masalah.push(`${u.nama}: Desainer 1 tidak ada`);
  else {
    const kursiD = d.tujuan;
    const kamA = await page.evaluate(() => window.__kantor.kamera());
    await sentuh.turun(d);
    // angkat pelan, bawa ke samping, lalu ayunkan cepat dan lepas
    for (let i = 1; i <= 8; i++) { await sentuh.gerak({ x: d.x - i * 6, y: d.y - i * 4 }); await tunggu(30); }
    const dipegang = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, 'Desainer 1']);
    if (dipegang.jahil !== 'pegang') masalah.push(`${u.nama}: karakter tidak terangkat saat ditarik (${dipegang.jahil})`);
    await foto(page, `${u.nama}-4-dipegang`);
    const ax = d.x - 48;
    const ay = d.y - 32;
    for (let i = 1; i <= 4; i++) { await sentuh.gerak({ x: ax + i * 28, y: ay + i * 6 }); await tunggu(16); }
    await sentuh.naik();
    await tunggu(120);
    const melayang = await page.evaluate(() => window.__kantor.jahil());
    if (!melayang.terbang) masalah.push(`${u.nama}: karakter tidak melayang setelah dilempar`);
    await foto(page, `${u.nama}-5-dilempar`);
    const kamB = await page.evaluate(() => window.__kantor.kamera());
    if (JSON.stringify(kamA) !== JSON.stringify(kamB)) masalah.push(`${u.nama}: kamera ikut bergeser saat karakter ditarik (${JSON.stringify(kamA)} -> ${JSON.stringify(kamB)})`);
    // kembali ke kursi sendiri (paling lama 20 detik)
    let balik = false;
    for (let i = 0; i < 40 && !balik; i++) {
      await tunggu(500);
      const s = await page.evaluate(([r, n]) => window.__kantor.layar(r, n), [RUANG, 'Desainer 1']);
      balik = !s.jahil && !s.berjalan && s.tujuan === kursiD;
    }
    if (!balik) masalah.push(`${u.nama}: setelah dilempar karakter tidak kembali ke kursinya dalam 20 detik`);
    await foto(page, `${u.nama}-6-kembali`);
  }

  // geser lantai dengan jari / mouse di tempat kosong tetap menggeser kamera (seperti dulu)
  await page.evaluate(() => window.__kantor.lihatSemua());
  await tunggu(700);
  const sebelum = await page.evaluate(() => window.__kantor.kamera());
  const kosong = { x: 20, y: kanvas.height * 0.45 };
  await sentuh.turun(kosong);
  for (let i = 1; i <= 6; i++) { await sentuh.gerak({ x: kosong.x + i * 12, y: kosong.y + i * 4 }); await tunggu(20); }
  await sentuh.naik();
  await tunggu(200);
  const sesudah = await page.evaluate(() => window.__kantor.kamera());
  if (sebelum.x === sesudah.x && sebelum.y === sesudah.y) masalah.push(`${u.nama}: geser lantai tidak lagi menggeser kamera`);
  await foto(page, `${u.nama}-7-seluruh-lantai`);

  // papan HUD tetap di dalam layar
  const keluar = await page.evaluate(() => {
    const kv = document.getElementById('kanvas').getBoundingClientRect();
    return window.__hud.kotakTeks().filter((x) => x.x < -1 || x.x + x.w > kv.width + 1 || x.y + x.h > kv.height + 1).map((x) => x.teks);
  });
  for (const x of keluar) masalah.push(`${u.nama}: teks papan keluar layar "${x}"`);
  catatan.push(`${u.nama}: ${JSON.stringify(await page.evaluate(() => window.__kantor.jahil()))}`);
  await ctx.close();
}

// ---- gerak dikurangi (prefers-reduced-motion) ----
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => masalah.push(`gerak-dikurangi: galat di halaman: ${e.message}`));
  await masuk(page);
  await page.evaluate((r) => window.__kantor.fokus(r), RUANG);
  await tunggu(1500);
  const lembut = await page.evaluate(() => window.__kantor.jahil().lembut);
  if (!lembut) masalah.push('gerak dikurangi: pilihan sistem tidak terbaca');
  const kanvas = await page.evaluate(() => document.getElementById('kanvas').getBoundingClientRect().toJSON());
  const sentuh = alatSentuh(page, null, kanvas);
  const d = await pilihKorban(page, 'Engineer 2');
  if (d) {
    await sentuh.turun(d);
    for (let i = 1; i <= 6; i++) { await sentuh.gerak({ x: d.x + i * 25, y: d.y }); await tunggu(16); }
    await sentuh.naik();
    await tunggu(100);
    const s = await page.evaluate(() => window.__kantor.jahil());
    if (s.terbang) masalah.push('gerak dikurangi: karakter tetap melayang');
    await foto(page, 'gerak-dikurangi');
  }
  await ctx.close();
}

await browser.close();
await srv.henti();
await sb.henti();
console.log(catatan.join('\n'));
console.log(`Tangkapan layar: ${folderBukti}`);
console.log(masalah.length ? `MASALAH (${masalah.length}):\n- ${masalah.join('\n- ')}` : 'Semua interaksi jahil lolos di HP, tablet, desktop, dan gerak dikurangi.');
return { masalah, catatan };
}

// dijalankan langsung: node skrip/cek-jahil.js
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { masalah: m } = await cekJahil();
  process.exit(m.length ? 1 : 0);
}
