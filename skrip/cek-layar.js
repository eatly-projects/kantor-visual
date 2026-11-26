// Cek otomatis dengan Playwright: buka kantor, rekam gerakan + peran yang bekerja, ambil screenshot
// di desktop (1440), tablet (820), dan HP (390). Satu browser saja, ditutup di akhir.
// Syarat: npm run server, npm run dev, dan npm run simulasi sedang jalan.
// Jalankan: npm run cek            (merekam 50 detik di desktop)
//           npm run cek -- 40      (merekam 40 detik)
// Hasil gambar masuk folder bukti/ (tidak ikut di-commit).

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ALAMAT = 'http://localhost:5195';
const FOLDER = path.resolve('bukti');
const durasi = (Number(process.argv[2]) || 50) * 1000;
fs.mkdirSync(FOLDER, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const galat = [];

async function buka(viewport, query = '') {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => galat.push(`halaman: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') galat.push(`console: ${m.text()}`); });
  await page.goto(ALAMAT + query);
  await page.waitForFunction(() => window.__kantor && window.__kantor.siap, null, { timeout: 30000 });
  return page;
}
const foto = async (page, nama, ket = '') => {
  await page.screenshot({ path: path.join(FOLDER, nama) });
  console.log(`foto: bukti/${nama}${ket ? `  (${ket})` : ''}`);
};
const lebarHalaman = (page) => page.evaluate(() => document.documentElement.scrollWidth);

try {
  // 1) Desktop 1440: rekam gerakan, foto seluruh lantai dan ruangan dari dekat
  const page = await buka({ width: 1440, height: 900 });
  const rekaman = new Map();
  const jadwal = [
    [4000, async () => foto(page, 'desktop-lantai.png', 'seluruh lantai')],
    [6000, async () => page.evaluate(() => window.__kantor.fokus('operasional'))],
    [14000, async () => foto(page, 'desktop-ruang-1.png', 'Operasional dari dekat')],
    [24000, async () => foto(page, 'desktop-ruang-2.png', 'Operasional dari dekat')],
    [34000, async () => foto(page, 'desktop-ruang-3.png', 'Operasional dari dekat')],
    [38000, async () => page.evaluate(() => window.__kantor.fokus('asisten'))],
    [41000, async () => foto(page, 'desktop-asisten.png', 'Ruang Asisten')],
    [43000, async () => page.evaluate(() => window.__kantor.fokus('lobi'))],
    [47000, async () => foto(page, 'desktop-lobi.png', 'lobi')],
  ].filter(([t]) => t < durasi);
  const mulai = Date.now();
  while (Date.now() - mulai < durasi) {
    const t = Date.now() - mulai;
    for (const k of await page.evaluate(() => window.__kantor.karakter())) {
      const id = `${k.ruang}/${k.nama}`;
      if (!rekaman.has(id)) rekaman.set(id, { posisi: new Set(), anim: new Set(), status: new Set() });
      const r = rekaman.get(id);
      r.posisi.add(`${k.x},${k.y}`);
      if (k.anim) r.anim.add(k.anim.replace(/-\d+$/, ''));
      r.status.add(k.status);
    }
    while (jadwal.length && t >= jadwal[0][0]) await jadwal.shift()[1]();
    await page.waitForTimeout(250);
  }
  // jadwal yang tertinggal (komputer lambat) tetap dijalankan
  while (jadwal.length) { await jadwal.shift()[1](); await page.waitForTimeout(2500); }
  console.log(`desktop: lebar halaman ${await lebarHalaman(page)}px (layar 1440px)`);
  await page.close();

  // 2) Suasana malam (jam 20)
  const malam = await buka({ width: 1440, height: 900 }, '?jam=20');
  await malam.waitForTimeout(2500);
  await foto(malam, 'desktop-malam.png', 'suasana malam, seluruh lantai');
  await malam.evaluate(() => window.__kantor.fokus('operasional'));
  await malam.waitForTimeout(1500);
  await foto(malam, 'desktop-malam-ruang.png', 'suasana malam, ruangan');
  await malam.close();

  // 3) Tablet dan HP
  for (const [nama, viewport] of [['tablet', { width: 820, height: 1180 }], ['hp', { width: 390, height: 844 }]]) {
    const p = await buka(viewport);
    await p.waitForTimeout(2000);
    await p.screenshot({ path: path.join(FOLDER, `${nama}.png`), fullPage: true });
    const lebar = await lebarHalaman(p);
    console.log(`foto: bukti/${nama}.png  (lebar halaman ${lebar}px, layar ${viewport.width}px${lebar > viewport.width ? ' -> ADA GULIR SAMPING!' : ''})`);
    await p.evaluate(() => window.__kantor.fokus('operasional'));
    await p.waitForTimeout(1500);
    await foto(p, `${nama}-ruang.png`, 'ruangan dari dekat');
    await p.close();
  }

  // 4) Ringkasan
  console.log('\nRingkasan per orang (yang terekam di desktop):');
  const animSemua = new Set();
  let bergerak = 0;
  for (const [id, r] of rekaman) {
    r.anim.forEach((a) => animSemua.add(a));
    if (r.posisi.size > 5) bergerak++;
    if ([...r.status].some((s) => s !== 'idle')) console.log(`- ${id}: ${r.posisi.size} posisi, animasi [${[...r.anim].join(', ')}], status [${[...r.status].join(', ')}]`);
  }
  console.log(`\nOrang yang berjalan: ${bergerak} dari ${rekaman.size}`);
  console.log(`Animasi yang muncul: ${[...animSemua].join(', ')}`);
  console.log(`Error di halaman: ${galat.length ? [...new Set(galat)].join(' | ') : 'tidak ada'}`);
  process.exitCode = bergerak > 0 && animSemua.has('ketik') && !galat.length ? 0 : 1;
} catch (err) {
  console.error('Cek gagal:', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
