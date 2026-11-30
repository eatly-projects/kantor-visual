// GET /api/papan  ->  { papan: { isi, diperbarui, detak, waktu_papan } | null }
// Dipakai website kalau realtime tidak tersedia (JWT secret tidak diisi), diambil tiap ±3 detik.
// Juga dipakai sekali saat halaman dibuka.

import { minta } from '../server/supabase-rest.js';
import { envServer, akunDariSesi, kirimJson, hapusCookieSesi, PESAN_BELUM_DISETEL, PESAN_GANGGUAN } from './_alat.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return kirimJson(res, 405, { pesan: 'Tidak didukung.' }, { Allow: 'GET' });
  const env = envServer();
  if (!env) return kirimJson(res, 503, { pesan: PESAN_BELUM_DISETEL });
  try {
    const hasil = await akunDariSesi(env, req);
    if (hasil.alasan === 'belum_masuk') return kirimJson(res, 401, { alasan: 'belum_masuk' }, { 'Set-Cookie': hapusCookieSesi() });
    if (hasil.alasan) return kirimJson(res, 403, { alasan: hasil.alasan }, { 'Set-Cookie': hapusCookieSesi() });
    const baris = await minta(env, 'papan?select=isi,diperbarui,detak,waktu_papan&id=eq.utama&limit=1');
    return kirimJson(res, 200, { papan: Array.isArray(baris) && baris[0] ? baris[0] : null });
  } catch (err) {
    console.error('[papan] gagal:', err.status || '', String(err.message).slice(0, 120));
    return kirimJson(res, 502, { pesan: PESAN_GANGGUAN });
  }
}
