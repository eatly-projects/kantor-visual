// Membuat ikon PNG website online (layar utama HP / manifest) dari public/ikon/ikon.svg.
// Jalankan sekali setelah ikon.svg diubah: node skrip/buat-ikon.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'ikon');
const svg = fs.readFileSync(path.join(folder, 'ikon.svg'));
for (const ukuran of [180, 192, 512]) {
  await sharp(svg, { density: 300 }).resize(ukuran, ukuran).png().toFile(path.join(folder, `ikon-${ukuran}.png`));
}
// versi "maskable" (Android memotong ikon jadi bulat/kotak): gedung diperkecil di tengah, latar penuh tanpa sudut bulat
const dalam = await sharp(svg, { density: 300 }).resize(380, 380).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#121726' } })
  .composite([{ input: dalam, gravity: 'centre' }]).png().toFile(path.join(folder, 'ikon-maskable-512.png'));
console.log('Ikon dibuat di', folder);
