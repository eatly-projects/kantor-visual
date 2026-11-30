// POST /api/keluar  ->  hapus cookie sesi.

import { kirimJson, hapusCookieSesi } from './_alat.js';

export default function handler(req, res) {
  if (req.method !== 'POST') return kirimJson(res, 405, { pesan: 'Tidak didukung.' }, { Allow: 'POST' });
  return kirimJson(res, 200, { keluar: true }, { 'Set-Cookie': hapusCookieSesi() });
}
