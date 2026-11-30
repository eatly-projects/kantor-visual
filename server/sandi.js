// Hash kata sandi akun Kantor Visual (scrypt bawaan Node, tanpa paket tambahan).
// Yang disimpan di Supabase hanya hash-nya: "scrypt$N$r$p$garam$hasil" (garam dan hasil dalam base64).
// Kata sandi aslinya tidak pernah disimpan di mana pun.

import crypto from 'node:crypto';

const N = 2 ** 15;
const R = 8;
const P = 1;
const PANJANG = 64;
const MAKS_MEMORI = 96 * 1024 * 1024;

const rapikan = (s) => String(s ?? '').normalize('NFKC');

const scrypt = (sandi, garam, n, r, p) => new Promise((selesai, gagal) => {
  crypto.scrypt(rapikan(sandi), garam, PANJANG, { N: n, r, p, maxmem: MAKS_MEMORI }, (err, hasil) => (err ? gagal(err) : selesai(hasil)));
});

export async function hashSandi(sandi) {
  const garam = crypto.randomBytes(16);
  const hasil = await scrypt(sandi, garam, N, R, P);
  return `scrypt$${N}$${R}$${P}$${garam.toString('base64')}$${hasil.toString('base64')}`;
}

// Hash palsu untuk email yang tidak terdaftar, supaya lama jawabannya sama (penyerang tidak bisa menebak email).
let hashPalsu = null;
async function ambilHashPalsu() {
  hashPalsu ??= await hashSandi(crypto.randomBytes(24).toString('hex'));
  return hashPalsu;
}

export async function cocokSandi(sandi, simpanan) {
  const bagian = String(simpanan || '').split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') {
    await cocokSandi(sandi, await ambilHashPalsu()); // tetap menghitung, lalu tolak
    return false;
  }
  const [, n, r, p, garam, hasil] = bagian;
  try {
    const harap = Buffer.from(hasil, 'base64');
    const dapat = await scrypt(sandi, Buffer.from(garam, 'base64'), Number(n), Number(r), Number(p));
    return harap.length === dapat.length && crypto.timingSafeEqual(harap, dapat);
  } catch {
    return false;
  }
}

// Sidik pendek dari hash: kalau kata sandi diganti, sesi lama otomatis tidak berlaku.
export const sidikHash = (simpanan) => crypto.createHash('sha256').update(String(simpanan || '')).digest('base64url').slice(0, 12);

// Aturan kata sandi: minimal 10 huruf, tidak sama dengan email.
export function periksaSandi(sandi, email = '') {
  const s = String(sandi || '');
  if (s.length < 10) return 'Kata sandi minimal 10 huruf/angka. Saran: gabungkan 3-4 kata acak dengan tanda hubung.';
  if (s.length > 200) return 'Kata sandi terlalu panjang (maksimal 200).';
  if (email && s.toLowerCase().includes(String(email).toLowerCase().split('@')[0]) && s.length < 16) return 'Kata sandi jangan memuat nama email.';
  if (/^(.)\1+$/.test(s)) return 'Kata sandi jangan satu huruf yang diulang-ulang.';
  return '';
}

// Kata sandi acak kuat untuk "npm run akun -- buat-semua" (kalau Lutfi menekan Enter kosong).
// 4 kelompok x 4 huruf kecil/angka tanpa huruf yang mirip (0/o, 1/l/i): mudah diketik di HP, ±79 bit acak.
const HURUF_ACAK = 'abcdefghjkmnpqrstuvwxyz23456789';
export function sandiAcak(kelompok = 4, panjang = 4) {
  const bagian = [];
  for (let i = 0; i < kelompok; i++) {
    let s = '';
    for (let j = 0; j < panjang; j++) s += HURUF_ACAK[crypto.randomInt(HURUF_ACAK.length)];
    bagian.push(s);
  }
  return bagian.join('-');
}
