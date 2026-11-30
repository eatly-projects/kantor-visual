// GET /api/sesi  ->  { pengguna, realtime } kalau cookie sesi sah dan akun masih aktif.
// 401 belum masuk, 403 akun sudah tidak punya akses. Dipanggil saat halaman dibuka dan tiap ±45 menit
// (memperbarui token realtime yang berlaku 1 jam).

import { envServer, akunDariSesi, buatTokenRealtime, dataPengguna, kirimJson, hapusCookieSesi, PESAN_BELUM_DISETEL, PESAN_GANGGUAN } from './_alat.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return kirimJson(res, 405, { pesan: 'Tidak didukung.' }, { Allow: 'GET' });
  const env = envServer();
  if (!env) return kirimJson(res, 503, { pesan: PESAN_BELUM_DISETEL });
  try {
    const hasil = await akunDariSesi(env, req);
    if (hasil.alasan === 'belum_masuk') return kirimJson(res, 401, { alasan: 'belum_masuk' }, { 'Set-Cookie': hapusCookieSesi() });
    if (hasil.alasan) return kirimJson(res, 403, { alasan: hasil.alasan }, { 'Set-Cookie': hapusCookieSesi() });
    return kirimJson(res, 200, { pengguna: dataPengguna(hasil.akun), realtime: buatTokenRealtime(env, hasil.akun) });
  } catch (err) {
    console.error('[sesi] gagal:', err.status || '', String(err.message).slice(0, 120));
    return kirimJson(res, 502, { pesan: PESAN_GANGGUAN });
  }
}
