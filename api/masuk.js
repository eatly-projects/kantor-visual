// POST /api/masuk  { email, sandi }  ->  cookie sesi httpOnly + { pengguna, realtime }
// Kata sandi dicocokkan dengan hash di kantor_visual.akun (kunci service, hanya di server).
// Batas percobaan: 5 kali salah dalam 15 menit per email ATAU per alamat internet -> ditolak sementara.

import { minta } from '../server/supabase-rest.js';
import { cocokSandi } from '../server/sandi.js';
import {
  envServer, ambilAkun, buatCookieSesi, buatTokenRealtime, dataPengguna, kirimJson, bacaBody, sidikIp,
  PESAN_BELUM_DISETEL, PESAN_GANGGUAN,
} from './_alat.js';

const BATAS_GAGAL = 5;
const JENDELA_MENIT = 15;

async function jumlahGagal(env, kolom, nilai, sejak) {
  const baris = await minta(env, `percobaan_masuk?select=id&berhasil=is.false&${kolom}=eq.${encodeURIComponent(nilai)}&waktu=gte.${encodeURIComponent(sejak)}&limit=${BATAS_GAGAL}`);
  return Array.isArray(baris) ? baris.length : 0;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return kirimJson(res, 405, { pesan: 'Gunakan tombol Masuk.' }, { Allow: 'POST' });
  const env = envServer();
  if (!env) return kirimJson(res, 503, { pesan: PESAN_BELUM_DISETEL });
  const body = await bacaBody(req);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
  const sandi = typeof body.sandi === 'string' ? body.sandi.slice(0, 200) : '';
  if (!email || !sandi) return kirimJson(res, 400, { pesan: 'Isi email dan kata sandi dulu.' });

  try {
    const ip = sidikIp(env, req);
    const sejak = new Date(Date.now() - JENDELA_MENIT * 60_000).toISOString();
    const [gagalEmail, gagalIp] = await Promise.all([jumlahGagal(env, 'email', email, sejak), jumlahGagal(env, 'ip_hash', ip, sejak)]);
    if (gagalEmail >= BATAS_GAGAL || gagalIp >= BATAS_GAGAL) {
      return kirimJson(res, 429, { pesan: `Terlalu banyak percobaan yang salah. Tunggu ${JENDELA_MENIT} menit, lalu coba lagi.` });
    }
    const akun = await ambilAkun(env, email);
    const cocok = await cocokSandi(sandi, akun && akun.hash_sandi); // email tidak terdaftar tetap dihitung (lama jawaban sama)
    const berhasil = Boolean(akun && akun.aktif && cocok);
    // catat percobaan + buang catatan lebih dari 1 hari (gagal mencatat tidak menghalangi masuk)
    await Promise.allSettled([
      minta(env, 'percobaan_masuk', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { email, ip_hash: ip, berhasil } }),
      minta(env, `percobaan_masuk?waktu=lt.${encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString())}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }),
    ]);
    if (!berhasil) {
      // akun nonaktif dijawab sama dengan sandi salah, supaya orang luar tidak bisa menebak siapa saja yang terdaftar
      return kirimJson(res, 401, { pesan: 'Email atau kata sandi salah.' });
    }
    return kirimJson(res, 200, { pengguna: dataPengguna(akun), realtime: buatTokenRealtime(env, akun) }, { 'Set-Cookie': buatCookieSesi(env, akun) });
  } catch (err) {
    console.error('[masuk] gagal:', err.status || '', String(err.message).slice(0, 120));
    return kirimJson(res, 502, { pesan: PESAN_GANGGUAN });
  }
}
