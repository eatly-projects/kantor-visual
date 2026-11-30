// Supabase PALSU untuk uji (di memori). Tidak pernah dipakai di production.
// Meniru keadaan Supabase kantor yang asli: schema kantor_visual TIDAK terbuka di Data API, jadi yang bisa dipanggil
// hanya fungsi public.kv_* lewat POST /rest/v1/rpc/<nama> (isi fungsi sama dengan supabase/kantor_visual_rpc.sql).
// Memeriksa: header apikey = kunci service palsu, tidak ada Content-Profile/Accept-Profile selain "public",
// dan permintaan ke tabel langsung (/rest/v1/akun, ...) ditolak seperti aslinya.

import http from 'node:http';
import crypto from 'node:crypto';

export const KUNCI_PALSU = 'kunci-service-palsu-untuk-uji';

export function buatSupabasePalsu() {
  const tabel = { akun: [], papan: [], percobaan_masuk: [] };
  let idPercobaan = 1;
  const panggilan = [];
  const rapi = (e) => String(e ?? '').trim().toLowerCase();
  const iso = (w) => (w == null ? null : new Date(w).toISOString());
  const cariAkun = (e) => tabel.akun.find((a) => a.email === rapi(e));

  const FUNGSI = {
    kv_papan_simpan: ({ p_isi, p_diperbarui, p_waktu_papan, p_detak }) => {
      const baris = { id: 'utama', isi: p_isi ?? {}, diperbarui: iso(p_diperbarui) || iso(Date.now()), waktu_papan: iso(p_waktu_papan), detak: iso(p_detak) || iso(Date.now()) };
      const lama = tabel.papan.find((b) => b.id === 'utama');
      if (lama) Object.assign(lama, baris); else tabel.papan.push(baris);
      return null;
    },
    kv_papan_detak: ({ p_detak }) => {
      const lama = tabel.papan.find((b) => b.id === 'utama');
      if (lama) lama.detak = iso(p_detak) || iso(Date.now());
      return Boolean(lama);
    },
    kv_papan_baca: () => {
      const b = tabel.papan.find((x) => x.id === 'utama');
      return b ? { isi: b.isi, diperbarui: b.diperbarui, detak: b.detak, waktu_papan: b.waktu_papan ?? null } : null;
    },
    kv_akun_ambil: ({ p_email }) => {
      const a = cariAkun(p_email);
      return a ? { id: a.id, email: a.email, nama: a.nama, peran: a.peran, hash_sandi: a.hash_sandi ?? null, aktif: a.aktif } : null;
    },
    kv_akun_daftar: () => [...tabel.akun]
      .sort((a, b) => String(a.dibuat || '').localeCompare(String(b.dibuat || '')) || a.email.localeCompare(b.email))
      .map((a) => ({ email: a.email, nama: a.nama, peran: a.peran, aktif: a.aktif, sandi_diatur: a.hash_sandi != null, dibuat: a.dibuat || null })),
    kv_akun_simpan: ({ p_email, p_nama, p_peran }) => {
      const lama = cariAkun(p_email);
      const isi = { nama: String(p_nama).trim().slice(0, 60), peran: rapi(p_peran).slice(0, 30), aktif: true, diubah: iso(Date.now()) };
      if (lama) { Object.assign(lama, isi); return false; }
      tabel.akun.push({ id: crypto.randomUUID(), email: rapi(p_email), hash_sandi: null, dibuat: iso(Date.now()), ...isi });
      return true;
    },
    kv_akun_atur_sandi: ({ p_email, p_hash_sandi }) => {
      if (!String(p_hash_sandi || '').startsWith('scrypt$')) throw Object.assign(new Error('hash sandi tidak sah'), { kode: 400 });
      const a = cariAkun(p_email);
      if (a) Object.assign(a, { hash_sandi: p_hash_sandi, diubah: iso(Date.now()) });
      return Boolean(a);
    },
    kv_akun_atur_aktif: ({ p_email, p_aktif }) => {
      const a = cariAkun(p_email);
      if (a) Object.assign(a, { aktif: Boolean(p_aktif), diubah: iso(Date.now()) });
      return Boolean(a);
    },
    kv_akun_hapus: ({ p_email }) => {
      const sebelum = tabel.akun.length;
      tabel.akun = tabel.akun.filter((a) => a.email !== rapi(p_email));
      return tabel.akun.length < sebelum;
    },
    kv_percobaan_hitung: ({ p_email, p_ip_hash, p_sejak }) => {
      const gagal = tabel.percobaan_masuk.filter((m) => !m.berhasil && m.waktu >= iso(p_sejak));
      return { email: gagal.filter((m) => m.email === p_email).length, ip: gagal.filter((m) => m.ip_hash === p_ip_hash).length };
    },
    kv_percobaan_catat: ({ p_email, p_ip_hash, p_berhasil }) => {
      const batas = iso(Date.now() - 86_400_000);
      tabel.percobaan_masuk = tabel.percobaan_masuk.filter((m) => m.waktu >= batas);
      tabel.percobaan_masuk.push({ id: idPercobaan++, email: p_email, ip_hash: p_ip_hash, berhasil: Boolean(p_berhasil), waktu: iso(Date.now()) });
      return null;
    },
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const jawab = (kode, isi) => { res.writeHead(kode, { 'Content-Type': 'application/json' }); res.end(isi === undefined ? '' : JSON.stringify(isi)); };
    if (req.headers.apikey !== KUNCI_PALSU) return jawab(401, { message: 'kunci salah' });
    for (const h of ['accept-profile', 'content-profile']) {
      if (req.headers[h] && req.headers[h] !== 'public') return jawab(406, { code: 'PGRST106', message: 'The schema must be one of the following: public, graphql_public' });
    }
    let body = '';
    for await (const c of req) body += c;
    const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
    panggilan.push({ method: req.method, alamat: url.pathname, fungsi: m ? m[1] : null });
    if (!m) return jawab(404, { code: 'PGRST205', message: 'Could not find the table in the schema cache' });
    if (req.method !== 'POST') return jawab(405, { message: 'gunakan POST' });
    const fungsi = FUNGSI[m[1]];
    if (!fungsi) return jawab(404, { code: 'PGRST202', message: `Could not find the function public.${m[1]}` });
    let args;
    try { args = body ? JSON.parse(body) : {}; } catch { return jawab(400, { message: 'JSON rusak' }); }
    try {
      return jawab(200, fungsi(args));
    } catch (err) {
      return jawab(err.kode || 500, { message: err.message });
    }
  });

  return {
    tabel, panggilan, server, FUNGSI,
    mulai: () => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${server.address().port}`))),
    henti: () => new Promise((ok) => server.close(ok)),
  };
}
