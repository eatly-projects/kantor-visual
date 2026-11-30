// Alat kecil untuk bicara dengan Supabase lewat REST (PostgREST, fungsi public.kv_*), tanpa paket tambahan.
// Dipakai pengirim papan (server/kirim-supabase.js), skrip akun (skrip/akun.js), dan fungsi Vercel (api/*.js).
// Kunci service TIDAK pernah dicetak ke log dan tidak pernah dikirim ke browser.

import fs from 'node:fs';

// Isi berkas .env -> objek. Mendukung KUNCI=nilai, tanda kutip, komentar #, dan "export ".
export function uraiEnv(teks) {
  const hasil = {};
  for (const baris of String(teks || '').split(/\r?\n/)) {
    const m = baris.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let nilai = m[2];
    if (/^(['"]).*\1$/.test(nilai)) nilai = nilai.slice(1, -1);
    else nilai = nilai.replace(/\s+#.*$/, '');
    hasil[m[1]] = nilai;
  }
  return hasil;
}

export function bacaEnvBerkas(berkas) {
  try { return uraiEnv(fs.readFileSync(berkas, 'utf8')); } catch { return {}; }
}

// { url, kunci } dari env (process.env menang atas isi berkas). null kalau belum lengkap.
// http:// hanya diizinkan untuk localhost (uji lokal).
export function kunciSupabase(dariBerkas = {}) {
  const ambil = (n) => String(process.env[n] || dariBerkas[n] || '').trim();
  const url = ambil('KV_SUPABASE_URL').replace(/\/+$/, '');
  const kunci = ambil('KV_SUPABASE_SERVICE_KEY');
  const urlSah = /^https:\/\/\S+$/.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);
  if (!urlSah || !kunci) return null;
  return { url, kunci };
}

// Kunci baru Supabase (sb_secret_… / sb_publishable_…) bukan JWT: cukup header apikey.
// Kunci lama (JWT): apikey + Authorization Bearer.
// Tanpa header pemilih schema (profile): fungsi kv_* ada di schema "public" (schema bawaan Data API), karena
// schema kantor_visual tidak bisa dibuka di "Exposed schemas" (lihat supabase/kantor_visual_rpc.sql).
export function kepalaSupabase(kunci) {
  const h = { apikey: kunci, 'Content-Type': 'application/json' };
  if (!String(kunci).startsWith('sb_')) h.Authorization = `Bearer ${kunci}`;
  return h;
}

// Panggil satu fungsi public.kv_* lewat /rest/v1/rpc/<nama>. Hasil: nilai JSON fungsi (null kalau kosong/void).
// Galat membawa .status.
export async function rpc(k, nama, args = {}, { batasMs = 15_000 } = {}) {
  if (!/^kv_[a-z_]+$/.test(nama)) throw new Error(`nama fungsi tidak sah: ${nama}`);
  const res = await fetch(`${k.url}/rest/v1/rpc/${nama}`, {
    method: 'POST',
    headers: kepalaSupabase(k.kunci),
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(batasMs),
  });
  const teks = await res.text().catch(() => '');
  if (!res.ok) {
    const err = new Error(`Supabase menjawab ${res.status} ${teks.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  if (!teks) return null;
  try { return JSON.parse(teks); } catch { return null; }
}

const rapiEmail = (e) => String(e || '').trim().toLowerCase();
const waktuIso = (w) => (w == null ? null : new Date(w).toISOString());

// ---------- papan ----------
export const simpanPapan = (k, { isi, diperbarui, waktu_papan, detak }) =>
  rpc(k, 'kv_papan_simpan', { p_isi: isi, p_diperbarui: waktuIso(diperbarui), p_waktu_papan: waktuIso(waktu_papan), p_detak: waktuIso(detak) });
export const detakPapan = (k, detak) => rpc(k, 'kv_papan_detak', { p_detak: waktuIso(detak) });
// { isi, diperbarui, detak, waktu_papan } | null
export const bacaPapan = async (k) => (await rpc(k, 'kv_papan_baca')) || null;

// ---------- akun ----------
// { id, email, nama, peran, hash_sandi, aktif } | null  (hash hanya untuk server)
export const ambilAkun = async (k, email) => (await rpc(k, 'kv_akun_ambil', { p_email: rapiEmail(email) })) || null;
// [{ email, nama, peran, aktif, sandi_diatur, dibuat }]  (tanpa hash)
export const daftarAkun = async (k) => (await rpc(k, 'kv_akun_daftar')) || [];
// true kalau akun baru
export const simpanAkun = (k, { email, nama, peran }) => rpc(k, 'kv_akun_simpan', { p_email: rapiEmail(email), p_nama: nama, p_peran: peran });
export const aturSandi = (k, email, hash) => rpc(k, 'kv_akun_atur_sandi', { p_email: rapiEmail(email), p_hash_sandi: hash });
export const aturAktif = (k, email, aktif) => rpc(k, 'kv_akun_atur_aktif', { p_email: rapiEmail(email), p_aktif: Boolean(aktif) });
export const hapusAkun = (k, email) => rpc(k, 'kv_akun_hapus', { p_email: rapiEmail(email) });

// ---------- percobaan masuk ----------
// { email: n, ip: n } jumlah percobaan gagal sejak `sejak`
export async function hitungGagal(k, { email, ipHash, sejak }) {
  const r = await rpc(k, 'kv_percobaan_hitung', { p_email: email, p_ip_hash: ipHash, p_sejak: waktuIso(sejak) });
  return { email: Number(r?.email) || 0, ip: Number(r?.ip) || 0 };
}
export const catatPercobaan = (k, { email, ipHash, berhasil }) =>
  rpc(k, 'kv_percobaan_catat', { p_email: email, p_ip_hash: ipHash, p_berhasil: Boolean(berhasil) });
