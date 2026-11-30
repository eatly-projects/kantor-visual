// Alat bersama untuk fungsi server Vercel (api/masuk, api/sesi, api/keluar, api/papan).
// Berkas berawalan "_" tidak dijadikan alamat oleh Vercel.
//
// Env di Vercel (Settings -> Environment Variables), TIDAK pernah sampai ke browser:
//   KV_SUPABASE_URL           alamat project Supabase kantor
//   KV_SUPABASE_SERVICE_KEY   kunci service (membaca akun + papan, mencatat percobaan masuk)
//   KV_SUPABASE_ANON_KEY      kunci publik (anon / publishable), hanya untuk sambungan realtime
//   KV_SUPABASE_JWT_SECRET    JWT secret project (Settings -> API -> JWT Settings). Kalau kosong: tanpa realtime,
//                             website mengambil papan lewat /api/papan tiap 3 detik.

import crypto from 'node:crypto';
import { kunciSupabase, minta } from '../server/supabase-rest.js';
import { sidikHash } from '../server/sandi.js';

export const NAMA_COOKIE = 'kv_sesi';
export const LAMA_SESI_DETIK = 7 * 24 * 3600;
export const LAMA_TOKEN_DETIK = 3600;
export const ROLE_PENONTON = 'kantor_visual_penonton';

export function envServer() {
  const k = kunciSupabase();
  if (!k) return null;
  return { ...k, anon: String(process.env.KV_SUPABASE_ANON_KEY || '').trim(), jwtSecret: String(process.env.KV_SUPABASE_JWT_SECRET || '').trim() };
}

// Kunci tanda tangan cookie diturunkan dari kunci service (tidak perlu env tambahan).
// Kunci service diganti = semua sesi lama otomatis tidak berlaku.
const kunciCookie = (env) => crypto.createHmac('sha256', env.kunci).update('kantor-visual/sesi/v1').digest();

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const tandai = (kunci, teks) => crypto.createHmac('sha256', kunci).update(teks).digest('base64url');
const samaAman = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export function buatCookieSesi(env, akun, kini = Date.now()) {
  const isi = b64(JSON.stringify({ e: akun.email, h: sidikHash(akun.hash_sandi), x: Math.floor(kini / 1000) + LAMA_SESI_DETIK }));
  const nilai = `v1.${isi}.${tandai(kunciCookie(env), `v1.${isi}`)}`;
  return `${NAMA_COOKIE}=${nilai}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${LAMA_SESI_DETIK}`;
}
export const hapusCookieSesi = () => `${NAMA_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

// Isi cookie yang sah dan belum kedaluwarsa: { e: email, h: sidik hash } atau null.
export function bacaCookieSesi(env, req, kini = Date.now()) {
  const semua = String(req.headers?.cookie || '');
  const m = semua.split(/;\s*/).find((c) => c.startsWith(`${NAMA_COOKIE}=`));
  if (!m) return null;
  const [versi, isi, tanda] = m.slice(NAMA_COOKIE.length + 1).split('.');
  if (versi !== 'v1' || !isi || !tanda) return null;
  if (!samaAman(tanda, tandai(kunciCookie(env), `v1.${isi}`))) return null;
  try {
    const d = JSON.parse(Buffer.from(isi, 'base64url').toString('utf8'));
    if (!d || typeof d.e !== 'string' || !Number.isFinite(d.x) || d.x * 1000 < kini) return null;
    return d;
  } catch {
    return null;
  }
}

// JWT untuk Supabase Realtime + RLS, ditandatangani JWT secret project (HS256).
// role = kantor_visual_penonton: role Postgres khusus yang HANYA boleh membaca kantor_visual.papan, jadi token ini
// tidak membuka tabel aplikasi kantor lain yang memakai role "authenticated".
export function buatTokenRealtime(env, akun, kini = Date.now()) {
  if (!env.jwtSecret || !env.anon) return null;
  const iat = Math.floor(kini / 1000);
  const exp = iat + LAMA_TOKEN_DETIK;
  const kepala = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const muatan = b64(JSON.stringify({ aud: 'authenticated', role: ROLE_PENONTON, sub: akun.id, email: akun.email, iss: 'kantor-visual', iat, exp }));
  const token = `${kepala}.${muatan}.${tandai(env.jwtSecret, `${kepala}.${muatan}`)}`;
  return { url: env.url, anon: env.anon, token, kedaluwarsa: exp * 1000 };
}

export async function ambilAkun(env, email) {
  const e = encodeURIComponent(String(email || '').trim().toLowerCase());
  const baris = await minta(env, `akun?select=id,email,nama,peran,hash_sandi,aktif&email=eq.${e}&limit=1`);
  return Array.isArray(baris) && baris[0] ? baris[0] : null;
}

// Akun dari cookie sesi, dicek ulang ke database (akun dinonaktifkan / sandi diganti = sesi berhenti).
// Hasil: { akun } | { alasan: 'belum_masuk' | 'tidak_aktif' }
export async function akunDariSesi(env, req) {
  const s = bacaCookieSesi(env, req);
  if (!s) return { alasan: 'belum_masuk' };
  const akun = await ambilAkun(env, s.e);
  if (!akun || !akun.hash_sandi) return { alasan: 'tidak_aktif' };
  if (sidikHash(akun.hash_sandi) !== s.h) return { alasan: 'belum_masuk' }; // kata sandi sudah diganti
  if (!akun.aktif) return { alasan: 'tidak_aktif' };
  return { akun };
}

export const dataPengguna = (akun) => ({ email: akun.email, nama: akun.nama, peran: akun.peran });

export function kirimJson(res, kode, isi, kepala = {}) {
  res.statusCode = kode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(kepala)) res.setHeader(k, v);
  res.end(JSON.stringify(isi));
}

export const PESAN_BELUM_DISETEL = 'Website belum selesai disetel. Kabari Lutfi.';
export const PESAN_GANGGUAN = 'Server sedang bermasalah. Coba lagi sebentar lagi.';

// Body JSON: Vercel sudah mengurainya ke req.body; uji lokal membaca aliran sendiri. Maksimal 4 KB.
export async function bacaBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const potongan = [];
  let ukuran = 0;
  for await (const c of req) {
    ukuran += c.length;
    if (ukuran > 4096) return {};
    potongan.push(c);
  }
  try { return JSON.parse(Buffer.concat(potongan).toString('utf8') || '{}'); } catch { return {}; }
}

export function sidikIp(env, req) {
  const ip = String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  return crypto.createHmac('sha256', kunciCookie(env)).update(`ip:${ip}`).digest('base64url').slice(0, 24);
}
