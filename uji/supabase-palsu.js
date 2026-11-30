// Supabase PALSU untuk uji (di memori, hanya REST yang dipakai Kantor Visual). Tidak pernah dipakai di production.
// Mendukung: select=, filter eq./is./gte./lt., order=, limit=, POST (insert / upsert on_conflict), PATCH, DELETE.
// Memeriksa header apikey = kunci service palsu dan Content-Profile/Accept-Profile = kantor_visual.

import http from 'node:http';
import crypto from 'node:crypto';

export const KUNCI_PALSU = 'kunci-service-palsu-untuk-uji';

export function buatSupabasePalsu() {
  const tabel = { akun: [], papan: [], percobaan_masuk: [] };
  let idPercobaan = 1;
  const panggilan = [];

  const cocok = (baris, kolom, op, nilai) => {
    const v = baris[kolom];
    if (op === 'eq') return String(v) === nilai;
    if (op === 'is') return nilai === 'null' ? v == null : nilai === 'true' ? v === true : nilai === 'false' ? v === false : false;
    if (op === 'gte') return String(v) >= nilai;
    if (op === 'lt') return String(v) < nilai;
    return false;
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const jawab = (kode, isi) => { res.writeHead(kode, { 'Content-Type': 'application/json' }); res.end(isi === undefined ? '' : JSON.stringify(isi)); };
    if (req.headers.apikey !== KUNCI_PALSU) return jawab(401, { message: 'kunci salah' });
    const profil = req.method === 'GET' ? req.headers['accept-profile'] : req.headers['content-profile'];
    if (profil !== 'kantor_visual') return jawab(406, { message: 'schema salah' });
    const m = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
    if (!m || !tabel[m[1]]) return jawab(404, { message: 'tabel tidak ada' });
    const nama = m[1];
    const filter = [];
    let pilih = null; let urut = null; let batas = Infinity; let onConflict = null;
    for (const [k, v] of url.searchParams) {
      if (k === 'select') pilih = v.split(',');
      else if (k === 'order') urut = v.split('.');
      else if (k === 'limit') batas = Number(v);
      else if (k === 'on_conflict') onConflict = v;
      else { const i = v.indexOf('.'); filter.push([k, v.slice(0, i), v.slice(i + 1)]); }
    }
    const lolos = (b) => filter.every(([k, op, v]) => cocok(b, k, op, v));
    let body = '';
    for await (const c of req) body += c;
    const data = body ? JSON.parse(body) : null;
    panggilan.push({ method: req.method, tabel: nama, url: url.search });

    if (req.method === 'GET') {
      let hasil = tabel[nama].filter(lolos);
      if (urut) hasil = [...hasil].sort((a, b) => (String(a[urut[0]]) < String(b[urut[0]]) ? -1 : 1) * (urut[1] === 'desc' ? -1 : 1));
      hasil = hasil.slice(0, batas).map((b) => (pilih ? Object.fromEntries(pilih.map((c) => [c, b[c] ?? null])) : { ...b }));
      return jawab(200, hasil);
    }
    if (req.method === 'POST') {
      for (const baru of Array.isArray(data) ? data : [data]) {
        const lama = onConflict ? tabel[nama].find((b) => b[onConflict] === baru[onConflict]) : null;
        if (lama) Object.assign(lama, baru);
        else {
          const isi = { ...baru };
          if (nama === 'akun') Object.assign(isi, { id: isi.id || crypto.randomUUID(), aktif: isi.aktif ?? true, dibuat: new Date().toISOString() });
          if (nama === 'percobaan_masuk') Object.assign(isi, { id: idPercobaan++, waktu: new Date().toISOString() });
          tabel[nama].push(isi);
        }
      }
      return jawab(201);
    }
    if (req.method === 'PATCH') { for (const b of tabel[nama].filter(lolos)) Object.assign(b, data); return jawab(204); }
    if (req.method === 'DELETE') { tabel[nama] = tabel[nama].filter((b) => !lolos(b)); return jawab(204); }
    return jawab(405);
  });

  return {
    tabel, panggilan, server,
    mulai: () => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${server.address().port}`))),
    henti: () => new Promise((ok) => server.close(ok)),
  };
}
