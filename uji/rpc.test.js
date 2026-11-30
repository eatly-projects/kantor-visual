// Uji jalur tanpa "Exposed schemas": fungsi public.kv_* (berkas SQL + pemanggilnya), skrip salin-env, sandi acak.
// Semua terhadap Supabase palsu dan berkas .env PALSU di folder sementara. Tidak pernah menyentuh Supabase asli.
// Jalankan: npm run uji

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  rpc, simpanPapan, detakPapan, bacaPapan, ambilAkun, daftarAkun, simpanAkun, aturSandi, aturAktif, hapusAkun,
  hitungGagal, catatPercobaan,
} from '../server/supabase-rest.js';
import { hashSandi, periksaSandi, sandiAcak } from '../server/sandi.js';
import { salinEnv, pilihNilai, refDariUrl, jenisKunci, gabungEnv, REF_KANTOR } from '../skrip/salin-env.js';
import { buatSupabasePalsu, KUNCI_PALSU } from './supabase-palsu.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SQL = fs.readFileSync(path.join(akar, 'supabase', 'kantor_visual_rpc.sql'), 'utf8');

// ---------- berkas SQL ----------
const fungsiSql = [...SQL.matchAll(/create or replace function public\.(kv_\w+)\(/g)].map((m) => m[1]);

test('SQL: tiap fungsi kv_* security definer, search_path kosong, hanya service_role yang boleh menjalankan', () => {
  assert.ok(fungsiSql.length >= 11, `fungsi terlalu sedikit: ${fungsiSql}`);
  const potong = SQL.split(/(?=create or replace function )/);
  for (const nama of fungsiSql) {
    const isi = potong.find((p) => p.startsWith(`create or replace function public.${nama}(`));
    const kepala = isi.slice(0, isi.indexOf('$$'));
    assert.match(kepala, /security definer/, `${nama} harus security definer`);
    assert.match(kepala, /set search_path = ''/, `${nama} harus mengunci search_path`);
    assert.match(SQL, new RegExp(`revoke all on function public\\.${nama}\\([^)]*\\) from public, anon, authenticated;`), `${nama}: revoke`);
    assert.match(SQL, new RegExp(`grant execute on function public\\.${nama}\\([^)]*\\) to service_role;`), `${nama}: grant`);
  }
  assert.doesNotMatch(SQL, /grant [^;]* to [^;]*(anon|authenticated|public)\s*;/i, 'tidak boleh ada grant ke anon/authenticated/public');
  assert.doesNotMatch(SQL, /\b(drop|truncate|alter) table\b/i, 'berkas ini tidak boleh mengubah tabel');
});

test('SQL, Supabase palsu, dan kode memakai nama fungsi yang sama', () => {
  const sb = buatSupabasePalsu();
  assert.deepEqual([...fungsiSql].sort(), Object.keys(sb.FUNGSI).sort());
  const kode = ['server/supabase-rest.js'].map((f) => fs.readFileSync(path.join(akar, f), 'utf8')).join('\n');
  const dipakai = [...new Set([...kode.matchAll(/'(kv_[a-z_]+)'/g)].map((m) => m[1]))];
  assert.deepEqual(dipakai.sort(), [...fungsiSql].sort());
  // tidak ada lagi REST langsung ke tabel schema kantor_visual
  for (const f of ['api/_alat.js', 'api/masuk.js', 'api/papan.js', 'server/kirim-supabase.js', 'skrip/akun.js', 'server/supabase-rest.js']) {
    const t = fs.readFileSync(path.join(akar, f), 'utf8');
    assert.doesNotMatch(t, /Content-Profile|Accept-Profile|\bminta\(|(akun|papan|percobaan_masuk)\?/, `${f} masih memakai REST tabel`);
  }
});

// ---------- pemanggil fungsi terhadap Supabase palsu ----------
let sb; let k;
before(async () => { sb = buatSupabasePalsu(); k = { url: await sb.mulai(), kunci: KUNCI_PALSU }; });
after(async () => { await sb.henti(); });

test('Supabase palsu menolak akses tabel langsung dan schema kantor_visual (seperti aslinya)', async () => {
  const r1 = await fetch(`${k.url}/rest/v1/akun?select=email`, { headers: { apikey: KUNCI_PALSU } });
  assert.equal(r1.status, 404);
  const r2 = await fetch(`${k.url}/rest/v1/rpc/kv_papan_baca`, { method: 'POST', headers: { apikey: KUNCI_PALSU, 'Content-Profile': 'kantor_visual' }, body: '{}' });
  assert.equal(r2.status, 406);
  await assert.rejects(rpc({ ...k, kunci: 'kunci-anon' }, 'kv_papan_baca'), (e) => e.status === 401);
  await assert.rejects(rpc(k, 'bukan-kv'), /tidak sah/);
});

test('papan: simpan, detak, baca', async () => {
  assert.equal(await bacaPapan(k), null);
  assert.equal(await detakPapan(k, new Date()), false); // belum ada baris
  const w = '2026-11-30T07:00:00.000Z';
  await simpanPapan(k, { isi: { tugas: [{ judul: 'satu' }] }, diperbarui: w, waktu_papan: w, detak: w });
  assert.equal(await detakPapan(k, '2026-11-30T07:01:00.000Z'), true);
  const p = await bacaPapan(k);
  assert.deepEqual(p, { isi: { tugas: [{ judul: 'satu' }] }, diperbarui: w, waktu_papan: w, detak: '2026-11-30T07:01:00.000Z' });
  await simpanPapan(k, { isi: { tugas: [] }, diperbarui: w, waktu_papan: null, detak: w });
  assert.equal(sb.tabel.papan.length, 1);
  assert.equal((await bacaPapan(k)).isi.tugas.length, 0);
});

test('akun: simpan, daftar tanpa hash, atur sandi, nonaktif, hapus', async () => {
  assert.equal(await simpanAkun(k, { email: ' Martin@Boomboo.id ', nama: 'Pak Martin', peran: 'bos' }), true);
  assert.equal(await simpanAkun(k, { email: 'martin@boomboo.id', nama: 'Pak Martin', peran: 'Bos' }), false);
  const sandi = `uji-${crypto.randomBytes(9).toString('base64url')}`;
  assert.equal(await aturSandi(k, 'martin@boomboo.id', await hashSandi(sandi)), true);
  assert.equal(await aturSandi(k, 'tidak@ada.id', await hashSandi(sandi)), false);
  await assert.rejects(aturSandi(k, 'martin@boomboo.id', 'bukan-hash'), (e) => e.status === 400);
  const daftar = await daftarAkun(k);
  assert.equal(daftar.length, 1);
  assert.equal(daftar[0].sandi_diatur, true);
  assert.equal(JSON.stringify(daftar).includes('scrypt'), false, 'daftar tidak boleh memuat hash');
  const a = await ambilAkun(k, 'MARTIN@boomboo.id');
  assert.equal(a.peran, 'bos');
  assert.match(a.hash_sandi, /^scrypt\$/);
  assert.equal(await aturAktif(k, 'martin@boomboo.id', false), true);
  assert.equal((await ambilAkun(k, 'martin@boomboo.id')).aktif, false);
  assert.equal(await hapusAkun(k, 'martin@boomboo.id'), true);
  assert.equal(await ambilAkun(k, 'martin@boomboo.id'), null);
  assert.equal(await hapusAkun(k, 'martin@boomboo.id'), false);
});

test('percobaan masuk: dihitung per email dan per sidik alamat, catatan lebih dari 1 hari dibuang', async () => {
  const sejak = new Date(Date.now() - 15 * 60_000);
  sb.tabel.percobaan_masuk.push({ id: 999, email: 'a@b.c', ip_hash: 'x', berhasil: false, waktu: new Date(Date.now() - 2 * 86_400_000).toISOString() });
  await catatPercobaan(k, { email: 'a@b.c', ipHash: 'ip1', berhasil: false });
  await catatPercobaan(k, { email: 'a@b.c', ipHash: 'ip2', berhasil: false });
  await catatPercobaan(k, { email: 'a@b.c', ipHash: 'ip1', berhasil: true });
  assert.deepEqual(await hitungGagal(k, { email: 'a@b.c', ipHash: 'ip1', sejak }), { email: 2, ip: 1 });
  assert.ok(!sb.tabel.percobaan_masuk.some((m) => m.id === 999), 'catatan lama harus dibuang');
});

// ---------- sandi acak ----------
test('sandi acak: kuat, mudah diketik, lolos aturan, selalu beda', () => {
  const s = sandiAcak();
  assert.match(s, /^[a-hjkmnp-z2-9]{4}(-[a-hjkmnp-z2-9]{4}){3}$/);
  assert.equal(periksaSandi(s, 'lutfi@boomboo.id'), '');
  assert.notEqual(sandiAcak(), sandiAcak());
});

// ---------- salin-env (berkas PALSU di folder sementara) ----------
const RAHASIA_PALSU = `rahasia-jwt-palsu-${crypto.randomBytes(8).toString('hex')}`;
const jwtPalsu = (muatan, rahasia = RAHASIA_PALSU) => {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const kepala = b({ alg: 'HS256', typ: 'JWT' });
  const isi = b(muatan);
  return `${kepala}.${isi}.${crypto.createHmac('sha256', rahasia).update(`${kepala}.${isi}`).digest('base64url')}`;
};
const SERVICE = jwtPalsu({ iss: 'supabase', ref: REF_KANTOR, role: 'service_role' });
const ANON = jwtPalsu({ iss: 'supabase', ref: REF_KANTOR, role: 'anon' });

function folderPalsu(berkas) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-salin-'));
  for (const [rel, isi] of Object.entries(berkas)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), isi);
  }
  return dir;
}

test('salin-env: pengenal URL dan jenis kunci', () => {
  assert.equal(refDariUrl(`https://${REF_KANTOR}.supabase.co`), REF_KANTOR);
  assert.equal(refDariUrl(`https://${REF_KANTOR}.supabase.co/`), REF_KANTOR);
  assert.equal(refDariUrl('https://contoh.com'), null);
  assert.deepEqual(jenisKunci(SERVICE), { jenis: 'service', ref: REF_KANTOR });
  assert.deepEqual(jenisKunci(ANON), { jenis: 'anon', ref: REF_KANTOR });
  assert.equal(jenisKunci('sb_secret_abc').jenis, 'service');
  assert.equal(jenisKunci('sb_publishable_abc').jenis, 'anon');
  assert.equal(jenisKunci('acak').jenis, null);
  assert.equal(gabungEnv('A=1\nKV_SUPABASE_URL=lama\n# catatan\n', { KV_SUPABASE_URL: 'baru', KV_SUPABASE_ANON_KEY: 'x' }), 'A=1\nKV_SUPABASE_URL=baru\n# catatan\nKV_SUPABASE_ANON_KEY=x\n');
});

test('salin-env: berhasil, nama variabel saja di layar, cadangan .env lama, baris lain dipertahankan, .env.vercel', () => {
  const sumber = folderPalsu({
    '.env': `VITE_SUPABASE_URL=https://${REF_KANTOR}.supabase.co\nVITE_SUPABASE_ANON_KEY=${ANON}\n`,
    'server/.env': `SUPABASE_URL="https://${REF_KANTOR}.supabase.co"\nSUPABASE_SERVICE_ROLE_KEY=${SERVICE}\nJWT_SECRET=rahasia-aplikasi-lain\nSUPABASE_JWT_SECRET=${RAHASIA_PALSU}\n`,
  });
  const tujuan = folderPalsu({ '.env': 'CATATAN_LAIN=tetap\nKV_SUPABASE_URL=https://lama.supabase.co\n' });
  const { ok, pesan } = salinEnv({ folderSumber: sumber, folderTujuan: tujuan, vercel: true, kini: new Date('2026-11-30T08:00:00Z') });
  const layar = pesan.join('\n');
  assert.equal(ok, true, layar);
  for (const rahasia of [SERVICE, ANON, RAHASIA_PALSU, 'rahasia-aplikasi-lain', REF_KANTOR + '.supabase']) assert.ok(!layar.includes(rahasia), 'layar tidak boleh memuat nilai');
  assert.match(layar, /ditemukan {6}KV_SUPABASE_SERVICE_KEY {2}<- SUPABASE_SERVICE_ROLE_KEY \(dari server.\.env\)/);
  assert.match(layar, /KV_SUPABASE_JWT_SECRET {2}<- SUPABASE_JWT_SECRET/);
  const env = fs.readFileSync(path.join(tujuan, '.env'), 'utf8');
  assert.equal(env, `CATATAN_LAIN=tetap\nKV_SUPABASE_URL=https://${REF_KANTOR}.supabase.co\nKV_SUPABASE_SERVICE_KEY=${SERVICE}\nKV_SUPABASE_ANON_KEY=${ANON}\nKV_SUPABASE_JWT_SECRET=${RAHASIA_PALSU}\n`);
  assert.equal(fs.readFileSync(path.join(tujuan, '.env.cadangan-20261130-080000'), 'utf8'), 'CATATAN_LAIN=tetap\nKV_SUPABASE_URL=https://lama.supabase.co\n');
  const vercel = fs.readFileSync(path.join(tujuan, '.env.vercel'), 'utf8');
  assert.equal(vercel, `KV_SUPABASE_URL=https://${REF_KANTOR}.supabase.co\nKV_SUPABASE_SERVICE_KEY=${SERVICE}\nKV_SUPABASE_ANON_KEY=${ANON}\nKV_SUPABASE_JWT_SECRET=${RAHASIA_PALSU}\n`);
});

test('salin-env: project lain ditolak, kunci tertukar/milik project lain tidak dipakai, kunci wajib hilang ditolak', () => {
  const tujuan = folderPalsu({});
  const lain = folderPalsu({ '.env': `SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co\nSUPABASE_SERVICE_ROLE_KEY=${SERVICE}\n` });
  const r1 = salinEnv({ folderSumber: lain, folderTujuan: tujuan });
  assert.equal(r1.ok, false);
  assert.match(r1.pesan.join('\n'), /DITOLAK: alamat Supabase .* BUKAN project kantor/);
  assert.equal(fs.existsSync(path.join(tujuan, '.env')), false);

  // service key diisi kunci publik + kunci milik project lain -> tidak dipakai -> ditolak
  const serviceLain = jwtPalsu({ ref: 'zzzzzzzzzzzzzzzzzzzz', role: 'service_role' });
  const tertukar = folderPalsu({ '.env': `SUPABASE_URL=https://${REF_KANTOR}.supabase.co\nSUPABASE_SERVICE_ROLE_KEY=${ANON}\nSUPABASE_SERVICE_KEY=${serviceLain}\n` });
  const r2 = salinEnv({ folderSumber: tertukar, folderTujuan: tujuan });
  const layar = r2.pesan.join('\n');
  assert.equal(r2.ok, false);
  assert.match(layar, /SUPABASE_SERVICE_ROLE_KEY \(dari \.env\) ternyata bukan kunci service/);
  assert.match(layar, /SUPABASE_SERVICE_KEY \(dari \.env\) milik project Supabase lain/);
  assert.match(layar, /DITOLAK: KV_SUPABASE_SERVICE_KEY tidak ditemukan/);
  assert.equal(fs.existsSync(path.join(tujuan, '.env')), false);

  // kunci baru (sb_…): tidak bisa dicek project-nya; JWT_SECRET polos tidak dipakai
  const baru = pilihNilai([
    { berkas: '.env', nama: 'SUPABASE_URL', nilai: `https://${REF_KANTOR}.supabase.co` },
    { berkas: '.env', nama: 'SUPABASE_KEY', nilai: 'sb_secret_palsu' },
    { berkas: '.env', nama: 'VITE_SUPABASE_PUBLISHABLE_KEY', nilai: 'sb_publishable_palsu' },
    { berkas: '.env', nama: 'JWT_SECRET', nilai: 'apa-saja' },
  ]);
  assert.deepEqual(Object.keys(baru.hasil).sort(), ['KV_SUPABASE_ANON_KEY', 'KV_SUPABASE_SERVICE_KEY', 'KV_SUPABASE_URL']);
  assert.equal(salinEnv({ folderSumber: path.join(tujuan, 'tidak-ada'), folderTujuan: tujuan }).ok, false);

  // JWT_SECRET polos dipakai hanya kalau terbukti menandatangani kunci lama project kantor
  const dasar = [
    { berkas: '.env', nama: 'SUPABASE_URL', nilai: `https://${REF_KANTOR}.supabase.co` },
    { berkas: '.env', nama: 'SUPABASE_SERVICE_ROLE_KEY', nilai: SERVICE },
  ];
  const salah = pilihNilai([...dasar, { berkas: '.env', nama: 'JWT_SECRET', nilai: 'rahasia-aplikasi-lain' }]);
  assert.equal(salah.hasil.KV_SUPABASE_JWT_SECRET, undefined);
  assert.match(salah.catatan.join('\n'), /JWT_SECRET \(dari \.env\) bukan JWT secret project kantor/);
  const benar = pilihNilai([...dasar, { berkas: '.env', nama: 'JWT_SECRET', nilai: RAHASIA_PALSU }]);
  assert.equal(benar.hasil.KV_SUPABASE_JWT_SECRET.nilai, RAHASIA_PALSU);
});
