// Alat bantu menggambar pixel dan mewarnai ulang gambar (dipakai semua skrip pembuat aset).

import { createCanvas, loadImage } from '@napi-rs/canvas';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PA = path.join(AKAR, 'aset-unduhan', 'pixel-agents', 'webview-ui');
export const PA_ART = path.join(PA, 'src', 'characters', 'art');
export const PA_ASET = path.join(PA, 'public', 'assets');

export { createCanvas, loadImage };

export function kotak(ctx, x, y, w, h, warna) {
  ctx.fillStyle = warna;
  ctx.fillRect(x, y, w, h);
}
export function titik(ctx, x, y, warna) {
  kotak(ctx, x, y, 1, 1, warna);
}

export function hexKeRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
const dua = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export const rgbKeHex = (r, g, b) => `#${dua(r)}${dua(g)}${dua(b)}`;

// Acak yang selalu sama hasilnya (supaya peta tidak berubah tiap kali dibuat ulang).
export function acak(benih) {
  let s = benih >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Ambil piksel gambar sebagai ImageData.
export async function bacaPiksel(berkas) {
  const img = await loadImage(berkas);
  const c = createCanvas(img.width, img.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height);
}

export function imageDataKeKanvas(data) {
  const c = createCanvas(data.width, data.height);
  c.getContext('2d').putImageData(data, 0, 0);
  return c;
}

// Ganti warna persis (hex -> hex), seperti "swaps" di wardrobe Pixel Agents.
export function tukarWarna(data, peta) {
  if (!peta) return data;
  const kecil = Object.fromEntries(Object.entries(peta).map(([a, b]) => [a.toLowerCase(), hexKeRgb(b)]));
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const baru = kecil[rgbKeHex(d[i], d[i + 1], d[i + 2])];
    if (baru) [d[i], d[i + 1], d[i + 2]] = baru;
  }
  return data;
}

// Warnai ulang piksel abu-abu: nada tengah gambar jadi warna target, terang/gelapnya tetap.
export function warnaiAbu(data, hexTarget, { semua = false } = {}) {
  const [tr, tg, tb] = hexKeRgb(hexTarget).map((v) => v / 255);
  const d = data.data;
  let jumlah = 0;
  let total = 0;
  const abu = (i) => semua || Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 14;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0 || !abu(i)) continue;
    total += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    jumlah++;
  }
  if (!jumlah) return data;
  const tengah = Math.min(0.75, Math.max(0.25, total / jumlah));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0 || !abu(i)) continue;
    const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    let r;
    let g;
    let b;
    if (t <= tengah) {
      const k = t / tengah;
      [r, g, b] = [tr * k, tg * k, tb * k];
    } else {
      const k = ((t - tengah) / (1 - tengah)) * 0.8;
      [r, g, b] = [tr + (1 - tr) * k, tg + (1 - tg) * k, tb + (1 - tb) * k];
    }
    d[i] = r * 255;
    d[i + 1] = g * 255;
    d[i + 2] = b * 255;
  }
  return data;
}

// Ubah gambar berwarna jadi nada warna lain (dipakai untuk sofa merah -> beludru hijau/biru, dll.).
export function ganti_nada(data, hexTarget) {
  return warnaiAbu(data, hexTarget, { semua: true });
}
