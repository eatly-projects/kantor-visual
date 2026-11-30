// Alat kecil untuk bicara dengan Supabase lewat REST (PostgREST), tanpa paket tambahan.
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
export function kepalaSupabase(kunci, profil = 'kantor_visual') {
  const h = { apikey: kunci, 'Content-Type': 'application/json', 'Content-Profile': profil, 'Accept-Profile': profil };
  if (!String(kunci).startsWith('sb_')) h.Authorization = `Bearer ${kunci}`;
  return h;
}

// Satu permintaan REST. Hasil: data JSON (atau null kalau kosong). Galat membawa .status.
export async function minta(k, alamat, { method = 'GET', body, headers = {}, batasMs = 15_000 } = {}) {
  const res = await fetch(`${k.url}/rest/v1/${alamat}`, {
    method,
    headers: { ...kepalaSupabase(k.kunci), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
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
