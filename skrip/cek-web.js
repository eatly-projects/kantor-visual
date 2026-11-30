// Cek tampilan website online di lebar HP (375), tablet (768), dan desktop (1440) dengan Playwright.
// Memakai hasil "npm run build:web" (folder dist/), fungsi api/ asli, dan Supabase PALSU di memori
// (tidak menyentuh database sungguhan). Isi papan diambil dari papan tugas Asisten yang asli (hanya-baca),
// disaring dengan aturan yang sama seperti pengirim papan.
// Hasil: tangkapan layar di bukti/web/ (folder ini tidak ikut ke git) + laporan masalah di terminal.
//
// Jalankan: npm run build:web && node skrip/cek-web.js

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
const folderBukti = path.join(akar, 'bukti', 'web');
fs.mkdirSync(folderBukti, { recursive: true });
const SANDI = `uji-${crypto.randomBytes(12).toString('base64url')}`; // acak, tidak tertulis di mana pun

const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
let mentah = {};
try { mentah = JSON.parse(fs.readFileSync(path.join(config.folderAsisten, 'data', 'papan.json'), 'utf8')); } catch { console.log('papan Asisten tidak terbaca, pakai papan kosong'); }
const isi = papanUntukWeb(config, mentah);

const sb = buatSupabasePalsu();
const urlSb = await sb.mulai();
Object.assign(process.env, { KV_SUPABASE_URL: urlSb, KV_SUPABASE_SERVICE_KEY: KUNCI_PALSU, KV_SUPABASE_ANON_KEY: '', KV_SUPABASE_JWT_SECRET: '' });
sb.tabel.akun.push({ id: crypto.randomUUID(), email: 'martin@boomboo.id', nama: 'Pak Martin', peran: 'bos', aktif: true, hash_sandi: await hashSandi(SANDI) });
const kini = () => new Date().toISOString();
sb.tabel.papan.push({ id: 'utama', isi, diperbarui: kini(), detak: kini(), waktu_papan: kini() });
const srv = buatServerUji({ folderStatis: path.join(akar, 'dist') });
const alamat = await srv.mulai();

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const masalah = [];

// tangkapan layar kadang gagal sesaat di peramban tanpa layar: coba sampai 3 kali
async function foto(target, opsi) {
  for (let i = 0; i < 3; i++) {
    try { await target.screenshot({ timeout: 15000, ...opsi }); return; } catch (err) { if (i === 2) masalah.push(`tangkapan layar ${path.basename(opsi.path)} gagal: ${err.message.split(/\r?\n/)[0]}`); }
    await new Promise((ok) => setTimeout(ok, 500));
  }
}

async function periksaLayout(page, nama) {
  const hasil = await page.evaluate(() => {
    const geserSamping = document.documentElement.scrollWidth > window.innerWidth + 1;
    const terpotong = [];
    for (const el of document.querySelectorAll('.nilai, .label, .pil, h1, h2, h3, h4, .waktu, dd, .nama, .tombol, .nama-pengguna, .banner')) {
      if (el.classList.contains('tersembunyi')) continue;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') terpotong.push(el.textContent.trim().slice(0, 40));
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1) terpotong.push(`keluar layar: ${el.textContent.trim().slice(0, 40)}`);
    }
    return { geserSamping, terpotong };
  });
  if (hasil.geserSamping) masalah.push(`${nama}: halaman bisa digeser ke samping`);
  for (const t of hasil.terpotong) masalah.push(`${nama}: teks terpotong "${t}"`);
}

for (const [lebar, tinggi] of [[375, 812], [768, 1024], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => masalah.push(`${lebar}px: galat di halaman: ${e.message}`));
  await page.goto(alamat);
  await page.waitForSelector('#form-masuk');
  await foto(page, { path: path.join(folderBukti, `${lebar}-1-masuk.png`) });
  await periksaLayout(page, `${lebar}px masuk`);

  // sandi salah dulu
  await page.fill('#email', 'martin@boomboo.id');
  await page.fill('#sandi', 'salah-sekali-ini');
  await page.click('#tombol-masuk');
  await page.waitForFunction(() => document.getElementById('galat')?.textContent.includes('salah'));
  // tombol lihat sandi
  await page.fill('#sandi', SANDI);
  await page.click('#lihat-sandi');
  if (await page.getAttribute('#sandi', 'type') !== 'text') masalah.push(`${lebar}px: tombol Lihat tidak memperlihatkan sandi`);
  await page.click('#tombol-masuk');
  await page.waitForSelector('#ringkasan .angka');
  await page.waitForTimeout(lebar >= 1024 ? 3500 : 500); // desktop: adegan kantor dimuat otomatis
  await foto(page, { path: path.join(folderBukti, `${lebar}-2-papan.png`), fullPage: true });
  await periksaLayout(page, `${lebar}px papan`);
  const adaKanvas = await page.$('#kanvas canvas');
  if (lebar >= 1024 && !adaKanvas) masalah.push(`${lebar}px: adegan kantor tidak muncul otomatis`);
  if (lebar < 1024 && adaKanvas) masalah.push(`${lebar}px: adegan kantor dimuat padahal layar kecil`);
  if (lebar === 375) {
    await page.click('#tombol-adegan');
    await page.waitForSelector('#kanvas canvas', { timeout: 15000 }).catch(() => masalah.push('375px: adegan kantor tidak bisa dibuka'));
    await page.waitForTimeout(2500);
    await foto(page.locator('#wadah-adegan'), { path: path.join(folderBukti, '375-3-adegan.png') });
  }
  // realtime / ambil berkala: ubah papan di "database" -> halaman berubah sendiri
  const awal = await page.textContent('#ringkasan');
  sb.tabel.papan[0].isi = { ...isi, tugas: [{ judul: 'Tugas uji berubah sendiri', proyek: 'Absensi', status: 'berjalan', sejak: Date.now(), pelaksana: 'pekerja Absensi', peminta: 'Lutfi' }, ...isi.tugas] };
  sb.tabel.papan[0].diperbarui = kini();
  sb.tabel.papan[0].detak = kini();
  const berubah = await page.waitForFunction(() => document.body.textContent.includes('Tugas uji berubah sendiri'), null, { timeout: 8000 }).then(() => true).catch(() => false);
  if (!berubah) masalah.push(`${lebar}px: papan tidak berubah sendiri dalam 8 detik`);
  if (awal === await page.textContent('#ringkasan') && berubah) { /* angka bisa sama kalau sudah ada tugas berjalan; cukup judulnya */ }
  sb.tabel.papan[0].isi = isi;
  await ctx.close();
}

// kantor mati + tidak punya akses (lebar HP)
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  sb.tabel.papan[0].detak = new Date(Date.now() - 25 * 60_000).toISOString();
  await page.goto(alamat);
  await page.fill('#email', 'martin@boomboo.id');
  await page.fill('#sandi', SANDI);
  await page.click('#tombol-masuk');
  await page.waitForSelector('.banner-merah');
  const teks = await page.textContent('.banner-merah');
  if (!/Kantor sedang mati sejak .+ pukul \d\d\.\d\d WIB/.test(teks)) masalah.push(`tanda kantor mati tidak jelas: ${teks}`);
  await foto(page, { path: path.join(folderBukti, '375-4-kantor-mati.png') });
  sb.tabel.akun[0].aktif = false;
  await page.waitForSelector('text=Akun ini belum punya akses', { timeout: 8000 }).catch(() => masalah.push('akun dinonaktifkan tapi papan masih tampil'));
  await foto(page, { path: path.join(folderBukti, '375-5-tanpa-akses.png') });
  await ctx.close();
}

await browser.close();
await srv.henti();
await sb.henti();
console.log(`Tangkapan layar: ${folderBukti}`);
console.log(masalah.length ? `MASALAH (${masalah.length}):\n- ${masalah.join('\n- ')}` : 'Tidak ada masalah tata letak, teks terpotong, atau galat halaman.');
process.exit(masalah.length ? 1 : 0);
