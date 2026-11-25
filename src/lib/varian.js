// Tiap sesi dapat warna baju tetap (dihitung dari id sesi), supaya warnanya sama di kanvas dan panel.

import { JUMLAH_VARIAN } from '../ukuran.js';

const WARNA_BAJU = ['#2a9d8f', '#f4a261', '#8e7dbe', '#e76f51'];

export function varianUntuk(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % JUMLAH_VARIAN;
}

export function warnaVarian(varian) {
  return WARNA_BAJU[varian] || WARNA_BAJU[0];
}
