// Cek otomatis dengan Playwright (satu browser, ditutup di akhir):
// - desktop 1440, tablet 820, HP 390: lantai, papan "Siapa sedang apa" di dalam kanvas, gulir samping
// - gerakan mouse sungguhan: sorot orang (kursor tangan), klik -> gelembung sapaan, klik lagi -> kalimat lain
// - sapaan Asisten, layar penuh lalu Esc (desktop)
// Syarat: npm run server dan npm run dev sedang jalan (lebih seru kalau npm run simulasi juga jalan).
// Jalankan: npm run cek      Hasil gambar masuk folder bukti/ (tidak ikut di-commit).

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ALAMAT = 'http://localhost:5195';
const FOLDER = path.resolve('bukti');
fs.mkdirSync(FOLDER, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const galat = [];
const hasil = [];
const catat = (ok, teks) => { hasil.push(ok); console.log(`${ok ? 'OK   ' : 'GAGAL'} ${teks}`); };

async function buka(viewport) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => galat.push(`halaman: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') galat.push(`console: ${m.text()}`); });
  await page.goto(ALAMAT);
  await page.waitForFunction(() => window.__kantor && window.__kantor.siap && window.__hud, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  return page;
}
const foto = async (page, nama) => { await page.screenshot({ path: path.join(FOLDER, nama) }); console.log(`      foto: bukti/${nama}`); };

// koordinat di kanvas -> koordinat halaman (kanvas ada di bawah kepala halaman)
async function keHalaman(page, p) {
  if (!p) return null;
  const r = await page.evaluate(() => { const b = document.querySelector('#kanvas canvas').getBoundingClientRect(); return { x: b.left, y: b.top }; });
  return { ...p, x: p.x + r.x, y: p.y + r.y };
}

// tunggu sampai ada orang yang sedang diam (tidak berjalan) di ruangan itu
async function cariOrang(page, ruang, peran) {
  for (let i = 0; i < 16; i++) {
    const p = await page.evaluate(([r, pr]) => window.__kantor.posisiLayar(r, pr) || window.__kantor.posisiLayar(r), [ruang, peran]);
    if (p) return keHalaman(page, p);
    await page.waitForTimeout(500);
  }
  return null;
}

// cari ruangan yang sedang ada timnya
async function ruangAktif(page) {
  return page.evaluate(() => {
    const k = window.__kantor.karakter().find((x) => x.ruang !== 'asisten');
    return k ? k.ruang : null;
  });
}

async function cekSapa(page, nama, ruang) {
  await page.evaluate((r) => window.__kantor.fokus(r), ruang);
  await page.waitForTimeout(1800);
  const pos = await cariOrang(page, ruang, 'engineer');
  if (!pos) { catat(false, `${nama}: tidak ada orang yang diam untuk disapa`); return; }
  await page.mouse.move(pos.x, pos.y);
  await page.waitForTimeout(300);
  const kursor = await page.evaluate(() => document.querySelector('#kanvas canvas').style.cursor);
  catat(kursor === 'pointer', `${nama}: kursor berubah jadi tangan saat menyentuh ${pos.nama} (${kursor || 'biasa'})`);
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(500);
  const a = await page.evaluate(() => window.__kantor.gelembung());
  catat(Boolean(a), `${nama}: klik ${pos.nama} -> "${(a || '').replace(/\n/g, ' | ')}"`);
  await foto(page, `${nama}-sapa.png`);
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(500);
  const b = await page.evaluate(() => window.__kantor.gelembung());
  catat(Boolean(b) && b !== a, `${nama}: klik lagi -> kalimat lain "${(b || '').replace(/\n/g, ' | ')}"`);
}

try {
  for (const [nama, viewport] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 820, height: 1180 }], ['hp', { width: 390, height: 844 }]]) {
    console.log(`\n== ${nama} (${viewport.width} px) ==`);
    const page = await buka(viewport);
    await foto(page, `${nama}-lantai.png`);
    const lebar = await page.evaluate(() => document.documentElement.scrollWidth);
    catat(lebar <= viewport.width, `${nama}: tanpa gulir samping (lebar halaman ${lebar}px)`);

    // papan "Siapa sedang apa" di dalam kanvas: dibuka
    if (!(await page.evaluate(() => window.__hud.terbuka()))) {
      await page.evaluate(() => window.__hud.buka(true));
      await page.waitForTimeout(600);
      await foto(page, `${nama}-papan-terbuka.png`);
    }
    catat(await page.evaluate(() => window.__hud.terbuka()), `${nama}: papan "Siapa sedang apa" bisa dibuka`);

    const ruang = await ruangAktif(page);
    if (ruang) await cekSapa(page, nama, ruang);
    else catat(false, `${nama}: tidak ada ruangan aktif untuk dicoba`);

    if (nama === 'desktop') {
      // Asisten
      await page.evaluate(() => window.__kantor.fokus('asisten'));
      await page.waitForTimeout(1800);
      const pa = await cariOrang(page, 'asisten');
      if (pa) {
        await page.mouse.click(pa.x, pa.y);
        await page.waitForTimeout(1800);
        const t = await page.evaluate(() => window.__kantor.gelembung());
        catat(Boolean(t), `Asisten menyapa: "${(t || '').replace(/\n/g, ' | ')}"`);
        await foto(page, 'desktop-asisten-sapa.png');
      }

      // layar penuh
      const t = await keHalaman(page, await page.evaluate(() => window.__hud.tombol('Layar penuh')));
      if (t) {
        await page.mouse.click(t.x, t.y);
        await page.waitForTimeout(1500);
        const fs1 = await page.evaluate(() => ({ el: document.fullscreenElement && document.fullscreenElement.id, w: document.querySelector('#kanvas canvas').width, h: document.querySelector('#kanvas canvas').height, sw: innerWidth, sh: innerHeight }));
        catat(fs1.el === 'kanvas', `layar penuh: elemen ${fs1.el || '-'}, kanvas ${fs1.w}x${fs1.h}, layar ${fs1.sw}x${fs1.sh}`);
        await page.evaluate(() => window.__kantor.lihatSemua());
        await page.waitForTimeout(800);
        await foto(page, 'desktop-layar-penuh.png');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(800);
        let keluar = await page.evaluate(() => !document.fullscreenElement);
        if (!keluar) {
          await page.evaluate(() => document.exitFullscreen());
          await page.waitForTimeout(500);
          keluar = await page.evaluate(() => !document.fullscreenElement);
          console.log('      (Esc di browser tanpa layar tidak diteruskan; keluar lewat exitFullscreen)');
        }
        catat(keluar, 'keluar dari layar penuh');
      } else {
        catat(false, 'tombol Layar penuh tidak ada (layar penuh tidak tersedia di browser ini)');
      }
    }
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
