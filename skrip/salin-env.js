// Menyalin kunci Supabase kantor dari project boomboo-operations ke berkas .env Kantor Visual.
// Dijalankan LUTFI SENDIRI:   npm run salin-env              (tulis .env)
//                             npm run salin-env -- --vercel  (tulis .env + .env.vercel untuk ditempel ke Vercel)
// Pilihan lain: --dari <folder project sumber> (bawaan C:\projects\boomboo-operations).
//
// Layar HANYA menampilkan NAMA variabel yang ditemukan / tidak ditemukan, tidak pernah nilainya.
// Sebelum menulis, alamat Supabase dipastikan milik project kantor (ref opztuvtxhthngkivxmoo); kalau beda, ditolak.
// Kunci lama (JWT) juga dicek: jenisnya (service / publik) dan project-nya harus cocok. JWT secret hanya dipakai kalau
// terbukti menandatangani kunci project itu.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { uraiEnv } from '../server/supabase-rest.js';

export const REF_KANTOR = 'opztuvtxhthngkivxmoo';
export const FOLDER_SUMBER_BAWAAN = 'C:\\projects\\boomboo-operations';
const BERKAS_SUMBER = ['.env.local', '.env', path.join('server', '.env'), path.join('server', '.env.local')];

const NAMA_URL = ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'PUBLIC_SUPABASE_URL', 'REACT_APP_SUPABASE_URL'];
const NAMA_SERVICE = ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE', 'SUPABASE_SECRET_KEY', 'SERVICE_ROLE_KEY', 'SUPABASE_KEY'];
const NAMA_ANON = ['SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'PUBLIC_SUPABASE_ANON_KEY', 'REACT_APP_SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY', 'SUPABASE_KEY', 'VITE_SUPABASE_KEY'];
const NAMA_JWT = ['SUPABASE_JWT_SECRET', 'VITE_SUPABASE_JWT_SECRET', 'SUPABASE_JWT', 'JWT_SECRET'];

// Nama lain yang mengandung SUPABASE juga dicoba (jenisnya ditentukan dari isi kunci, bukan dari nama).
const urutkanNama = (utama, semua, pola) => [...utama, ...semua.filter((n) => !utama.includes(n) && pola.test(n)).sort()];

export function refDariUrl(url) {
  const m = String(url || '').trim().match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/i);
  return m ? m[1].toLowerCase() : null;
}

function isiJwt(nilai) {
  const b = String(nilai || '').split('.');
  if (b.length !== 3) return null;
  try { return JSON.parse(Buffer.from(b[1], 'base64url').toString('utf8')); } catch { return null; }
}

// 'service' | 'anon' | null, dan ref project kalau ada di dalam kunci (kunci lama berbentuk JWT).
export function jenisKunci(nilai) {
  const s = String(nilai || '').trim();
  if (s.startsWith('sb_secret_')) return { jenis: 'service', ref: null };
  if (s.startsWith('sb_publishable_')) return { jenis: 'anon', ref: null };
  const isi = isiJwt(s);
  if (isi && isi.role === 'service_role') return { jenis: 'service', ref: isi.ref || null };
  if (isi && isi.role === 'anon') return { jenis: 'anon', ref: isi.ref || null };
  return { jenis: null, ref: null };
}

const tandaSah = (jwt, rahasia) => {
  const [k, m, t] = String(jwt).split('.');
  const harap = crypto.createHmac('sha256', rahasia).update(`${k}.${m}`).digest('base64url');
  return Buffer.from(harap).length === Buffer.from(t || '').length && crypto.timingSafeEqual(Buffer.from(harap), Buffer.from(t || ''));
};

// Gabungan semua berkas sumber: [{ berkas, nama, nilai }] (berkas = jalur relatif, untuk ditampilkan).
export function bacaSumber(folder) {
  const hasil = [];
  for (const rel of BERKAS_SUMBER) {
    let teks;
    try { teks = fs.readFileSync(path.join(folder, rel), 'utf8'); } catch { continue; }
    for (const [nama, nilai] of Object.entries(uraiEnv(teks))) if (String(nilai).trim()) hasil.push({ berkas: rel, nama, nilai: String(nilai).trim() });
  }
  return hasil;
}

// Pilih nilai untuk keempat variabel Kantor Visual. Hasil berisi nilai (untuk ditulis) + catatan TANPA nilai.
export function pilihNilai(sumber, ref = REF_KANTOR) {
  const semuaNama = [...new Set(sumber.map((s) => s.nama))];
  const calon = (daftar) => daftar.flatMap((n) => sumber.filter((s) => s.nama === n));
  const asal = (s) => `${s.nama} (dari ${s.berkas})`;
  const catatan = [];
  const hasil = {};

  // 1. URL
  const calonUrl = calon(urutkanNama(NAMA_URL, semuaNama, /SUPABASE.*URL/));
  const urlCocok = calonUrl.find((s) => refDariUrl(s.nilai) === ref);
  for (const s of calonUrl) if (refDariUrl(s.nilai) !== ref) catatan.push(`${asal(s)} menunjuk ke project Supabase lain, tidak dipakai.`);
  if (urlCocok) hasil.KV_SUPABASE_URL = { nilai: `https://${ref}.supabase.co`, asal: asal(urlCocok) };
  const urlLain = calonUrl.length > 0 && !urlCocok;

  // 2. Kunci service & kunci publik (jenis dilihat dari isinya; kunci lama harus milik project kantor)
  const pilihKunci = (daftar, jenisHarap, label) => {
    for (const s of calon(urutkanNama(daftar, semuaNama, /SUPABASE.*(KEY|SECRET|ROLE)/))) {
      if (/JWT/.test(s.nama)) continue;
      const j = jenisKunci(s.nilai);
      if (j.jenis !== jenisHarap) {
        if (daftar.includes(s.nama) && j.jenis && s.nama !== 'SUPABASE_KEY' && s.nama !== 'VITE_SUPABASE_KEY') catatan.push(`${asal(s)} ternyata bukan ${label}, tidak dipakai.`);
        continue;
      }
      if (j.ref && j.ref !== ref) { catatan.push(`${asal(s)} milik project Supabase lain, tidak dipakai.`); continue; }
      return s;
    }
    return null;
  };
  const service = pilihKunci(NAMA_SERVICE, 'service', 'kunci service');
  const anon = pilihKunci(NAMA_ANON, 'anon', 'kunci publik');
  if (service) hasil.KV_SUPABASE_SERVICE_KEY = { nilai: service.nilai, asal: asal(service) };
  if (anon) hasil.KV_SUPABASE_ANON_KEY = { nilai: anon.nilai, asal: asal(anon) };

  // 3. JWT secret: harus terbukti menandatangani kunci lama (JWT) project kantor. Kalau tidak ada kunci JWT untuk
  //    pembuktian, hanya nama yang jelas milik Supabase yang dipakai.
  const kunciJwt = [service, anon].filter((s) => s && isiJwt(s.nilai)).map((s) => s.nilai);
  for (const s of calon(urutkanNama(NAMA_JWT, semuaNama, /SUPABASE.*JWT/))) {
    if (kunciJwt.length) {
      if (kunciJwt.some((j) => tandaSah(j, s.nilai))) { hasil.KV_SUPABASE_JWT_SECRET = { nilai: s.nilai, asal: asal(s) }; break; }
      catatan.push(`${asal(s)} bukan JWT secret project kantor, tidak dipakai.`);
    } else if (/SUPABASE/.test(s.nama)) {
      hasil.KV_SUPABASE_JWT_SECRET = { nilai: s.nilai, asal: asal(s) }; break;
    } else {
      catatan.push(`${asal(s)} tidak bisa dipastikan milik Supabase, tidak dipakai.`);
    }
  }
  return { hasil, catatan, urlLain };
}

// Ganti/tambah baris KUNCI=nilai di teks .env yang sudah ada; baris lain dibiarkan.
export function gabungEnv(teksLama, nilai) {
  const baris = String(teksLama || '').split(/\r?\n/);
  if (baris.length && baris[baris.length - 1] === '') baris.pop();
  const sudah = new Set();
  const baru = baris.map((b) => {
    const m = b.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (m && m[1] in nilai) { sudah.add(m[1]); return `${m[1]}=${nilai[m[1]]}`; }
    return b;
  });
  for (const [k, v] of Object.entries(nilai)) if (!sudah.has(k)) baru.push(`${k}=${v}`);
  return `${baru.join('\n')}\n`;
}

const URUTAN = ['KV_SUPABASE_URL', 'KV_SUPABASE_SERVICE_KEY', 'KV_SUPABASE_ANON_KEY', 'KV_SUPABASE_JWT_SECRET'];
const WAJIB = ['KV_SUPABASE_URL', 'KV_SUPABASE_SERVICE_KEY'];

// Hasil: { ok, pesan[] } — pesan tidak pernah memuat nilai kunci.
export function salinEnv({ folderSumber = FOLDER_SUMBER_BAWAAN, folderTujuan, vercel = false, kini = new Date() } = {}) {
  const pesan = [];
  if (!fs.existsSync(folderSumber)) return { ok: false, pesan: [`Folder ${folderSumber} tidak ditemukan.`] };
  const sumber = bacaSumber(folderSumber);
  if (!sumber.length) return { ok: false, pesan: [`Tidak ada berkas .env yang bisa dibaca di ${folderSumber} (dicari: ${BERKAS_SUMBER.join(', ')}).`] };

  const { hasil, catatan, urlLain } = pilihNilai(sumber);
  pesan.push(`Dibaca dari ${folderSumber}: ${[...new Set(sumber.map((s) => s.berkas))].join(', ')}`);
  for (const k of URUTAN) pesan.push(hasil[k] ? `  ditemukan      ${k}  <- ${hasil[k].asal}` : `  TIDAK ditemukan ${k}`);
  for (const c of catatan) pesan.push(`  catatan: ${c}`);

  if (urlLain) {
    pesan.push(`DITOLAK: alamat Supabase di boomboo-operations BUKAN project kantor (${REF_KANTOR}). Tidak ada berkas yang ditulis.`);
    return { ok: false, pesan };
  }
  const kurang = WAJIB.filter((k) => !hasil[k]);
  if (kurang.length) {
    pesan.push(`DITOLAK: ${kurang.join(' dan ')} tidak ditemukan. Tidak ada berkas yang ditulis.`);
    return { ok: false, pesan };
  }
  if (!hasil.KV_SUPABASE_ANON_KEY) pesan.push('  catatan: tanpa kunci publik, website tetap jalan tetapi papan diperbarui tiap 3 detik (bukan seketika).');
  else if (!hasil.KV_SUPABASE_JWT_SECRET) pesan.push('  catatan: tanpa JWT secret, website tetap jalan tetapi papan diperbarui tiap 3 detik (bukan seketika).');

  const nilai = Object.fromEntries(URUTAN.filter((k) => hasil[k]).map((k) => [k, hasil[k].nilai]));
  const berkasEnv = path.join(folderTujuan, '.env');
  let lama = '';
  if (fs.existsSync(berkasEnv)) {
    const cap = kini.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const cadangan = `${berkasEnv}.cadangan-${cap}`;
    fs.copyFileSync(berkasEnv, cadangan);
    lama = fs.readFileSync(berkasEnv, 'utf8');
    pesan.push(`Cadangan .env lama: ${path.basename(cadangan)}`);
  }
  fs.writeFileSync(berkasEnv, gabungEnv(lama, nilai));
  pesan.push(`Ditulis: ${berkasEnv} (${Object.keys(nilai).length} variabel KV_SUPABASE_*)`);

  if (vercel) {
    const berkasVercel = path.join(folderTujuan, '.env.vercel');
    fs.writeFileSync(berkasVercel, `${Object.entries(nilai).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);
    pesan.push(`Ditulis: ${berkasVercel}`);
    pesan.push('  Buka berkas itu dengan Notepad, salin semua isinya, tempel ke Vercel (Environment Variables). Setelah deploy berhasil, hapus berkas .env.vercel.');
  }
  return { ok: true, pesan };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = process.argv.slice(2);
  const iDari = arg.indexOf('--dari');
  const folderSumber = iDari >= 0 && arg[iDari + 1] ? path.resolve(arg[iDari + 1]) : FOLDER_SUMBER_BAWAAN;
  const folderTujuan = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const { ok, pesan } = salinEnv({ folderSumber, folderTujuan, vercel: arg.includes('--vercel') });
    console.log(pesan.join('\n'));
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.log(`Gagal: ${err.code || 'galat'} saat membaca/menulis berkas.`); // tanpa isi berkas
    process.exit(1);
  }
}
