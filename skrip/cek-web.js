// Cek tampilan website online di HP tegak (375x812), HP diputar (812x375), tablet (768), dan desktop (1440) dengan Playwright.
// Memakai hasil "npm run build:web" (folder dist/), fungsi api/ asli, dan Supabase PALSU di memori
// (tidak menyentuh database sungguhan). Isi papan diambil dari papan tugas Asisten yang asli (hanya-baca),
// disaring dengan aturan yang sama seperti pengirim papan.
// Tampilan utama = adegan kantor + papan HUD (sama seperti lokal); daftar kartu di lembar "Lihat daftar".
// Juga diperiksa: adegan memenuhi layar (tanpa ruang kosong), papan HUD terbuka sejak awal, tombol "Layar penuh",
// petunjuk "Tambah ke Layar Utama" di iPhone, dan manifest untuk layar utama HP.
// Hasil: tangkapan layar di bukti/<folder>/ (bawaan bukti/web, folder ini tidak ikut ke git) + laporan masalah di terminal.
//
// Jalankan: npm run build:web && node skrip/cek-web.js [nama-folder-bukti]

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
const folderBukti = path.join(akar, 'bukti', (process.argv[2] || 'web').replace(/[^\w-]/g, ''));
fs.mkdirSync(folderBukti, { recursive: true });
const SANDI = `uji-${crypto.randomBytes(12).toString('base64url')}`; // acak, tidak tertulis di mana pun

const config = muatConfig(path.join(akar, 'config', 'ruangan.json'));
let mentah = {};
// KV_PAPAN_UJI = berkas papan lain (misalnya papan contoh berisi notulen) sebagai pengganti papan Asisten asli.
try { mentah = JSON.parse(fs.readFileSync(process.env.KV_PAPAN_UJI || path.join(config.folderAsisten, 'data', 'papan.json'), 'utf8')); } catch { console.log('papan Asisten tidak terbaca, pakai papan kosong'); }
const isi = papanUntukWeb(config, mentah);

const sb = buatSupabasePalsu();
const urlSb = await sb.mulai();
Object.assign(process.env, { KV_SUPABASE_URL: urlSb, KV_SUPABASE_SERVICE_KEY: KUNCI_PALSU, KV_SUPABASE_ANON_KEY: '', KV_SUPABASE_JWT_SECRET: '' });
sb.tabel.akun.push({ id: crypto.randomUUID(), email: 'martin@boomboo.id', nama: 'Pak Martin', peran: 'bos', aktif: true, hash_sandi: await hashSandi(SANDI) });
const kini = () => new Date().toISOString();
sb.tabel.papan.push({ id: 'utama', isi, diperbarui: kini(), detak: kini(), waktu_papan: kini() });
const srv = buatServerUji({ folderStatis: path.join(akar, 'dist') });
const alamat = await srv.mulai();

const bukaBrowser = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let browser = await bukaBrowser();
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

// teks papan HUD (di dalam kanvas) tidak boleh keluar dari kanvas
async function periksaHud(page, nama) {
  const keluar = await page.evaluate(() => {
    const r = document.getElementById('kanvas').getBoundingClientRect();
    return window.__hud.kotakTeks().filter((t) => t.x < -1 || t.x + t.w > r.width + 1 || t.y + t.h > r.height + 1).map((t) => t.teks);
  });
  for (const t of keluar) masalah.push(`${nama}: teks papan keluar dari layar "${t}"`);
}

// adegan harus memenuhi layar: kanvas menempel di kiri, kanan, dan bawah; di atasnya hanya bilah atas yang ringkas
async function periksaPenuh(page, nama, { maksBilah }) {
  const u = await page.evaluate(() => {
    const r = document.getElementById('kanvas').getBoundingClientRect();
    const c = document.querySelector('#kanvas canvas')?.getBoundingClientRect();
    return { r: { x: r.x, y: r.y, w: r.width, h: r.height, kanan: r.right, bawah: r.bottom }, c: c && { w: c.width, h: c.height }, W: innerWidth, H: innerHeight, bilah: document.getElementById('bilah').getBoundingClientRect().height };
  });
  if (u.r.x > 0.5 || Math.abs(u.r.kanan - u.W) > 0.5 || Math.abs(u.r.bawah - u.H) > 0.5) masalah.push(`${nama}: adegan tidak memenuhi layar (${JSON.stringify(u.r)})`);
  if (!u.c || Math.abs(u.c.w - u.r.w) > 1 || Math.abs(u.c.h - u.r.h) > 1) masalah.push(`${nama}: kanvas tidak mengikuti ukuran layar (${JSON.stringify(u.c)} vs ${u.r.w}x${u.r.h})`);
  if (u.bilah > maksBilah) masalah.push(`${nama}: bilah atas terlalu tinggi (${Math.round(u.bilah)}px, batas ${maksBilah}px)`);
  return u;
}

const UKURAN = [[375, 812, '375-tegak'], [812, 375, '812-mendatar'], [768, 1024, '768'], [1440, 900, '1440'], [320, 640, '320-tegak-kecil']];
// CEK_UKURAN=1440,375-tegak  -> hanya ukuran itu (untuk mencari masalah satu ukuran)
const saja = (process.env.CEK_UKURAN || '').split(',').filter(Boolean);
for (const [lebar, tinggi, nama] of UKURAN.filter((u) => !saja.length || saja.includes(u[2]))) {
  const hp = lebar <= 600 || tinggi <= 500;
  // browser baru per ukuran: setelah uji layar penuh, peramban tanpa layar kadang memperlambat halaman berikutnya
  await browser.close();
  browser = await bukaBrowser();
  const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: 1, hasTouch: hp, isMobile: hp });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => masalah.push(`${nama}: galat di halaman: ${e.message}`));
  await page.goto(alamat);
  await page.waitForSelector('#form-masuk');
  await foto(page, { path: path.join(folderBukti, `${nama}-1-masuk.png`) });
  await periksaLayout(page, `${nama} masuk`);

  // sandi salah dulu (hanya di 4 ukuran pertama: server mengunci akun setelah 5 kali salah dalam 15 menit)
  await page.fill('#email', 'martin@boomboo.id');
  if (UKURAN.findIndex((u) => u[2] === nama) < 4) {
    await page.fill('#sandi', 'salah-sekali-ini');
    await page.click('#tombol-masuk');
    await page.waitForFunction(() => document.getElementById('galat')?.textContent.includes('salah'));
  }
  // tombol lihat sandi
  await page.fill('#sandi', SANDI);
  await page.click('#lihat-sandi');
  if (await page.getAttribute('#sandi', 'type') !== 'text') masalah.push(`${lebar}px: tombol Lihat tidak memperlihatkan sandi`);
  await page.click('#tombol-masuk');
  // tampilan utama = adegan kantor + papan HUD di semua lebar layar
  const t0 = Date.now();
  const adaKanvas = await page.waitForSelector('#kanvas canvas', { timeout: 20000 }).then(() => true).catch(() => false);
  console.log(`${nama}: kanvas ${Date.now() - t0} ms`);
  if (!adaKanvas) masalah.push(`${nama}: adegan kantor tidak muncul`);
  await page.waitForFunction(() => window.__kantor?.siap && window.__hud, null, { timeout: 15000 }).catch(() => masalah.push(`${nama}: adegan belum siap`));
  await page.waitForTimeout(3500); // tim berjalan masuk ke ruangan
  await foto(page, { path: path.join(folderBukti, `${nama}-2-adegan.png`) });
  await periksaLayout(page, `${nama} adegan`);
  await periksaHud(page, `${nama} adegan`);
  await periksaPenuh(page, `${nama} adegan`, { maksBilah: hp ? 50 : 140 });
  // papan HUD terbuka sejak awal di semua layar (bukan laci tertutup)
  if (!(await page.evaluate(() => window.__hud.terbuka()))) masalah.push(`${nama}: papan HUD tidak terbuka sejak awal`);
  const letak = await page.evaluate(() => ({ k: window.__hud.kotakPapan(), r: document.getElementById('kanvas').getBoundingClientRect().toJSON() }));
  const diBawah = letak.k.y > letak.r.height * 0.3 && Math.abs(letak.k.x + letak.k.w / 2 - letak.r.width / 2) < 2; // di tengah bawah
  if (tinggi > lebar && !diBawah) masalah.push(`${nama}: layar tegak, papan HUD seharusnya di bawah`);
  if (lebar > tinggi && (diBawah || letak.k.x < letak.r.width * 0.5)) masalah.push(`${nama}: layar mendatar, papan HUD seharusnya di kanan`);
  if (hp) {
    // HP: tombol kamera (Seluruh lantai, Ruang Asisten, -, +) muat satu baris
    const tb = await page.evaluate(() => ['Seluruh lantai', 'Ruang Asisten', '−', '+'].map((l) => window.__hud.tombol(l)));
    if (tb.some((t) => !t)) masalah.push(`${nama}: tombol kamera ringkas tidak lengkap`);
    else if (new Set(tb.map((t) => Math.round(t.y))).size !== 1) masalah.push(`${nama}: tombol kamera tidak satu baris`);
  }
  // T174: satu karakter Notulen di tiap ruangan; diklik = notulen terbaru project itu
  const jumlahNotulen = await page.evaluate(() => window.__kantor.karakter().filter((k) => k.peran === 'notulen').length);
  if (jumlahNotulen < 2) masalah.push(`${nama}: karakter Notulen tidak ada di ruangan (${jumlahNotulen})`);
  const ruangNotulen = (isi.proyek || []).find((p) => p.notulen && p.notulen.terakhir && p.ruangan && p.ruangan !== 'lain' && p.ruangan !== 'asisten')?.ruangan;
  if (ruangNotulen) {
    await page.evaluate((r) => window.__kantor.fokus(r), ruangNotulen);
    await page.waitForTimeout(1200);
    await page.evaluate((r) => window.__kantor.sapa(r, 'notulen'), ruangNotulen);
    await page.waitForTimeout(600);
    const g = await page.evaluate(() => window.__kantor.gelembung());
    if (!g || !/Notulen/.test(g) || !/Terakhir berubah/.test(g)) masalah.push(`${nama}: gelembung Notulen tidak berisi notulen terbaru (${g})`);
    await foto(page, { path: path.join(folderBukti, `${nama}-2d-notulen.png`) });
    await page.evaluate(() => window.__kantor.lihatSemua());
    await page.waitForTimeout(500);
  }
  // tombol "Layar penuh" (Fullscreen API): seluruh halaman jadi penuh, adegan ikut menyesuaikan
  if (lebar <= 600) await page.click('#tombol-menu');
  if (lebar <= 600) await foto(page, { path: path.join(folderBukti, `${nama}-2b-menu.png`) });
  const tPenuh = page.locator('#tombol-layar-penuh');
  if (!(await tPenuh.isVisible())) masalah.push(`${nama}: tombol Layar penuh tidak terlihat`);
  else {
    await tPenuh.click();
    const masuk = await page.waitForFunction(() => Boolean(document.fullscreenElement), null, { timeout: 5000 }).then(() => true).catch(() => false);
    if (!masuk) masalah.push(`${nama}: tombol Layar penuh tidak membuat halaman penuh`);
    else {
      await page.waitForTimeout(800);
      const label = await tPenuh.textContent();
      if (label !== 'Keluar layar penuh') masalah.push(`${nama}: label tombol saat layar penuh "${label}"`);
      await foto(page, { path: path.join(folderBukti, `${nama}-2c-layar-penuh.png`) });
      await periksaPenuh(page, `${nama} layar penuh`, { maksBilah: hp ? 50 : 140 });
      await periksaHud(page, `${nama} layar penuh`);
      await page.evaluate(() => document.exitFullscreen());
      await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 }).catch(() => masalah.push(`${nama}: tidak bisa keluar dari layar penuh`));
      await page.waitForTimeout(500);
    }
  }
  if (lebar === 375) {
    // laci papan di bawah: tertutup bawaan, ditarik ke atas = terbuka
    await page.evaluate(() => window.__hud.buka(false));
    await page.waitForTimeout(300);
    const kotak = await page.evaluate(() => { const k = window.__hud.kotakPapan(); const r = document.getElementById('kanvas').getBoundingClientRect(); return { x: r.x + k.x + k.w / 2, y: r.y + k.y + 20 }; });
    await page.mouse.move(kotak.x, kotak.y);
    await page.mouse.down();
    await page.mouse.move(kotak.x, kotak.y - 90, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    if (!(await page.evaluate(() => window.__hud.terbuka()))) masalah.push('375px: laci papan tidak terbuka saat ditarik ke atas');
    await foto(page, { path: path.join(folderBukti, `${nama}-3-laci-ditarik.png`) });
    await periksaHud(page, '375px laci terbuka');
  }
  // lembar sekunder "Lihat daftar"
  if (lebar <= 600) await page.click('#tombol-menu');
  await page.click('#tombol-daftar');
  await page.waitForSelector('#lembar:not([hidden]) #ringkasan .angka');
  await page.waitForTimeout(400);
  await foto(page, { path: path.join(folderBukti, `${nama}-4-daftar.png`) });
  await periksaLayout(page, `${nama} daftar`);
  await page.keyboard.press('Escape');
  if (!(await page.$('#lembar[hidden]'))) masalah.push(`${nama}: lembar daftar tidak tertutup dengan Esc`);
  // ubah papan di "database" -> adegan dan daftar berubah sendiri tanpa muat ulang
  await page.evaluate(() => window.__hud.buka(true));
  sb.tabel.papan[0].isi = { ...isi, tugas: [{ judul: 'Tugas uji berubah sendiri', proyek: 'Absensi', ruangan: 'absensi', namaRuangan: 'Absensi', status: 'berjalan', sejak: Date.now(), pelaksana: 'pekerja Absensi', peminta: 'Lutfi' }, ...isi.tugas] };
  sb.tabel.papan[0].diperbarui = kini();
  sb.tabel.papan[0].detak = kini();
  // di HP/tablet tugas baru bisa berada di bawah gulir panel, jadi teks HUD hanya dicek di desktop
  const berubah = await page.waitForFunction((cekHud) => document.getElementById('tugas').textContent.includes('Tugas uji berubah sendiri')
    && (!cekHud || window.__hud.kotakTeks().some((t) => t.teks.includes('Tugas uji berubah sendiri'))), lebar >= 1024, { timeout: 8000 }).then(() => true).catch(() => false);
  if (!berubah) masalah.push(`${nama}: papan tidak berubah sendiri dalam 8 detik`);
  sb.tabel.papan[0].isi = isi;
  await ctx.close();
}

// iPhone (Safari tidak mendukung layar penuh): tombol berubah jadi petunjuk "Tambah ke Layar Utama"
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  await ctx.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
    Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false });
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => masalah.push(`iPhone: galat di halaman: ${e.message}`));
  await page.goto(alamat);
  await page.fill('#email', 'martin@boomboo.id');
  await page.fill('#sandi', SANDI);
  await page.click('#tombol-masuk');
  await page.waitForFunction(() => window.__kantor?.siap && window.__hud, null, { timeout: 20000 }).catch(() => masalah.push('iPhone: adegan belum siap'));
  await page.waitForTimeout(2500);
  await periksaPenuh(page, 'iPhone 390', { maksBilah: 50 });
  await page.click('#tombol-menu');
  const label = await page.textContent('#tombol-layar-penuh');
  if (!(await page.isVisible('#tombol-layar-penuh')) || label !== 'Tampil penuh') masalah.push(`iPhone: tombol petunjuk layar penuh tidak tampil ("${label}")`);
  else {
    await page.click('#tombol-layar-penuh');
    await page.waitForSelector('#petunjuk-layar:not([hidden])', { timeout: 3000 }).catch(() => masalah.push('iPhone: petunjuk Tambah ke Layar Utama tidak muncul'));
    await foto(page, { path: path.join(folderBukti, 'iphone-390-petunjuk-layar-utama.png') });
    await periksaLayout(page, 'iPhone petunjuk');
    await page.click('#tutup-petunjuk');
    if (!(await page.$('#petunjuk-layar[hidden]'))) masalah.push('iPhone: petunjuk tidak bisa ditutup');
  }
  await ctx.close();
}

// manifest layar utama HP: tampil penuh, ikon bisa diunduh
{
  const r = await fetch(new URL('/manifest.webmanifest', alamat));
  let m = null;
  try { m = await r.json(); } catch { /* dicatat di bawah */ }
  if (!m) masalah.push('manifest.webmanifest tidak terbaca');
  else {
    if (m.display !== 'fullscreen' || !(m.display_override || []).includes('standalone')) masalah.push('manifest: display bukan fullscreen (dengan cadangan standalone)');
    for (const ikon of m.icons || []) {
      const ri = await fetch(new URL(ikon.src, alamat));
      if (ri.status !== 200) masalah.push(`manifest: ikon ${ikon.src} tidak ada`);
    }
  }
  const html = await (await fetch(alamat)).text();
  if (!html.includes('viewport-fit=cover') || !html.includes('rel="manifest"')) masalah.push('halaman: viewport-fit=cover / link manifest tidak ada');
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
  await page.waitForSelector('#pita .banner-merah');
  await page.waitForTimeout(3000);
  const teks = await page.textContent('#pita .banner-merah');
  if (!/Kantor sedang mati sejak .+ pukul \d\d\.\d\d WIB/.test(teks)) masalah.push(`tanda kantor mati tidak jelas: ${teks}`);
  await foto(page, { path: path.join(folderBukti, '375-5-kantor-mati.png') });
  sb.tabel.akun[0].aktif = false;
  await page.waitForSelector('text=Akun ini belum punya akses', { timeout: 8000 }).catch(() => masalah.push('akun dinonaktifkan tapi papan masih tampil'));
  await foto(page, { path: path.join(folderBukti, '375-6-tanpa-akses.png') });
  await ctx.close();
}

await browser.close();
await srv.henti();
await sb.henti();
console.log(`Tangkapan layar: ${folderBukti}`);
console.log(masalah.length ? `MASALAH (${masalah.length}):\n- ${masalah.join('\n- ')}` : 'Tidak ada masalah tata letak, teks terpotong, atau galat halaman.');
process.exit(masalah.length ? 1 : 0);
