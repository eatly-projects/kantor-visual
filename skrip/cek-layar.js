// Cek otomatis dengan Playwright: buka kantor, rekam posisi + animasi karakter, ambil screenshot.
// Syarat: npm run server, npm run dev, dan npm run simulasi sedang jalan.
// Jalankan: npm run cek            (merekam 30 detik)
//           npm run cek -- 45      (merekam 45 detik)
// Hasil gambar masuk folder bukti/ (tidak ikut di-commit).

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ALAMAT = 'http://localhost:5195';
const FOLDER = path.resolve('bukti');
const durasi = (Number(process.argv[2]) || 30) * 1000;
fs.mkdirSync(FOLDER, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const galat = [];

async function bukaHalaman(viewport) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => galat.push(`halaman: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') galat.push(`console: ${m.text()}`); });
  await page.goto(ALAMAT);
  await page.waitForFunction(() => window.__kantor && window.__kantor.siap, null, { timeout: 30000 });
  return page;
}

try {
  // 1) Desktop: rekam gerakan
  const page = await bukaHalaman({ width: 1280, height: 900 });
  const jadwalFoto = [2000, 5000, 8000, 11000, 14000, 18000, 23000, 28000].filter((t) => t < durasi);
  const rekaman = new Map(); // id -> { posisi:Set, anim:Set, status:Set }
  const mulai = Date.now();
  while (Date.now() - mulai < durasi) {
    const t = Date.now() - mulai;
    const daftar = await page.evaluate(() => window.__kantor.karakter());
    for (const k of daftar) {
      if (!rekaman.has(k.id)) rekaman.set(k.id, { posisi: new Set(), anim: new Set(), status: new Set() });
      const r = rekaman.get(k.id);
      r.posisi.add(`${k.x},${k.y}`);
      if (k.anim) r.anim.add(k.anim.replace(/-\d+$/, ''));
      r.status.add(k.status);
    }
    if (jadwalFoto.length && t >= jadwalFoto[0]) {
      jadwalFoto.shift();
      const nama = `desktop-${String(Math.round(t / 1000)).padStart(2, '0')}s.png`;
      await page.screenshot({ path: path.join(FOLDER, nama) });
      console.log(`foto: bukti/${nama}  (${daftar.map((k) => `${k.status}/${k.anim}`).join(', ') || 'kosong'})`);
    }
    await page.waitForTimeout(200);
  }
  await page.close();

  // 2) HP dan tablet: cek tata letak
  for (const [nama, viewport] of [['hp', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
    const p = await bukaHalaman(viewport);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(FOLDER, `${nama}.png`), fullPage: true });
    const lebarHalaman = await p.evaluate(() => document.documentElement.scrollWidth);
    console.log(`foto: bukti/${nama}.png  (lebar halaman ${lebarHalaman}px, layar ${viewport.width}px${lebarHalaman > viewport.width ? ' -> ADA GULIR SAMPING!' : ''})`);
    await p.close();
  }

  // 3) Ringkasan
  console.log('\nRingkasan per karakter:');
  let adaGerak = false;
  let adaKetik = false;
  for (const [id, r] of rekaman) {
    console.log(`- ${id}: ${r.posisi.size} posisi berbeda, animasi [${[...r.anim].join(', ')}], status [${[...r.status].join(', ')}]`);
    if (r.posisi.size > 5) adaGerak = true;
    if (r.anim.has('ketik')) adaKetik = true;
  }
  console.log(`\nKarakter berjalan: ${adaGerak ? 'YA' : 'TIDAK'}`);
  console.log(`Karakter mengetik: ${adaKetik ? 'YA' : 'TIDAK'}`);
  console.log(`Error di halaman: ${galat.length ? galat.join(' | ') : 'tidak ada'}`);
  process.exitCode = adaGerak && adaKetik && !galat.length ? 0 : 1;
} catch (err) {
  console.error('Cek gagal:', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
