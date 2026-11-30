// Mengatur akun yang boleh melihat website Kantor Visual (tabel kantor_visual.akun di Supabase kantor).
// Kata sandi DIKETIK LUTFI SENDIRI di terminal (tidak terlihat di layar), lalu yang disimpan hanya HASH-nya.
// Kunci service dibaca dari berkas .env di folder kantor-visual (KV_SUPABASE_URL, KV_SUPABASE_SERVICE_KEY).
//
//   npm run akun -- daftar
//   npm run akun -- tambah <email> "<nama>" <peran>     (juga dipakai untuk memperbarui nama/peran; lalu minta kata sandi)
//   npm run akun -- ganti-sandi <email>
//   npm run akun -- hapus <email>
//
// Harus dijalankan langsung di jendela PowerShell / Command Prompt (bukan lewat program lain), karena kata sandi
// hanya boleh diketik manusia.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';
import { bacaEnvBerkas, kunciSupabase, minta } from '../server/supabase-rest.js';
import { hashSandi, periksaSandi } from '../server/sandi.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [perintah, ...arg] = process.argv.slice(2);

const keluar = (pesan, kode = 1) => { console.log(pesan); process.exit(kode); };
const emailSah = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function tanyaTersembunyi(pertanyaan) {
  return new Promise((selesai) => {
    const stdin = process.stdin;
    process.stdout.write(pertanyaan);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let isi = '';
    const dengar = (potong) => {
      for (const c of potong) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', dengar);
          process.stdout.write('\n');
          selesai(isi);
          return;
        }
        if (c === '\u0003') { process.stdout.write('\nDibatalkan.\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') { isi = isi.slice(0, -1); continue; }
        if (c >= ' ') isi += c;
      }
    };
    stdin.on('data', dengar);
  });
}

function tanya(pertanyaan) {
  return new Promise((selesai) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(pertanyaan, (j) => { rl.close(); selesai(j.trim()); });
  });
}

async function mintaSandiBaru(email) {
  for (let coba = 0; coba < 3; coba++) {
    const s1 = await tanyaTersembunyi(`Ketik kata sandi baru untuk ${email} (tidak terlihat saat diketik): `);
    const salah = periksaSandi(s1, email);
    if (salah) { console.log(salah); continue; }
    const s2 = await tanyaTersembunyi('Ketik sekali lagi untuk memastikan: ');
    if (s1 !== s2) { console.log('Kedua kata sandi tidak sama. Ulangi.'); continue; }
    return s1;
  }
  return keluar('Tiga kali tidak berhasil. Jalankan perintahnya lagi.');
}

async function utama() {
  const PETUNJUK = 'Perintah: daftar | tambah <email> "<nama>" <peran> | ganti-sandi <email> | hapus <email>';
  if (!['daftar', 'tambah', 'ganti-sandi', 'hapus'].includes(perintah)) keluar(PETUNJUK);

  const k = kunciSupabase(bacaEnvBerkas(path.join(akar, '.env')));
  if (!k) keluar('KV_SUPABASE_URL dan KV_SUPABASE_SERVICE_KEY belum diisi di berkas .env (folder kantor-visual). Lihat docs/PASANG.md.');

  if (perintah === 'daftar') {
    const baris = await minta(k, 'akun?select=email,nama,peran,aktif,hash_sandi,dibuat&order=dibuat.asc');
    if (!baris || !baris.length) keluar('Belum ada akun.', 0);
    for (const a of baris) {
      console.log(`- ${a.email} | ${a.nama} | ${a.peran} | ${a.aktif ? 'aktif' : 'TIDAK aktif'} | kata sandi ${a.hash_sandi ? 'sudah diatur' : 'BELUM diatur (belum bisa masuk)'}`);
    }
    return;
  }

  const email = String(arg[0] || '').trim().toLowerCase();
  if (!emailSah(email)) keluar(`Email tidak valid: "${arg[0] || ''}".\n${PETUNJUK}`);
  const butuhKetik = perintah !== 'daftar';
  if (butuhKetik && !process.stdin.isTTY) {
    keluar('Perintah ini harus dijalankan langsung di jendela PowerShell atau Command Prompt, supaya kata sandi/konfirmasi diketik sendiri. (Git Bash tidak didukung.)');
  }
  const ada = await minta(k, `akun?select=email,nama,peran&email=eq.${encodeURIComponent(email)}&limit=1`);
  const lama = Array.isArray(ada) && ada[0] ? ada[0] : null;

  if (perintah === 'hapus') {
    if (!lama) keluar(`Akun ${email} tidak ada.`, 0);
    const j = await tanya(`Hapus akun ${email} (${lama.nama})? Orang ini tidak bisa membuka website lagi. Ketik HAPUS untuk yakin: `);
    if (j !== 'HAPUS') keluar('Tidak jadi dihapus.', 0);
    await minta(k, `akun?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    keluar(`Akun ${email} sudah dihapus. Sesi yang masih terbuka di HP/laptopnya berhenti dalam beberapa detik.`, 0);
  }

  if (perintah === 'ganti-sandi') {
    if (!lama) keluar(`Akun ${email} tidak ada. Tambahkan dulu: npm run akun -- tambah ${email} "Nama" peran`);
    const sandi = await mintaSandiBaru(email);
    await minta(k, `akun?email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { hash_sandi: await hashSandi(sandi), diubah: new Date().toISOString() } });
    keluar(`Kata sandi ${email} sudah diganti. Sesi lama akun ini otomatis keluar.`, 0);
  }

  // tambah (atau perbarui nama/peran) lalu atur kata sandi
  const nama = String(arg[1] || '').trim();
  const peran = String(arg[2] || '').trim().toLowerCase();
  if (!nama || !peran) keluar(`Nama dan peran wajib diisi.\nContoh: npm run akun -- tambah ${email} "Pak Martin" bos`);
  await minta(k, 'akun?on_conflict=email', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: { email, nama: nama.slice(0, 60), peran: peran.slice(0, 30), aktif: true, diubah: new Date().toISOString() },
  });
  console.log(lama ? `Akun ${email} diperbarui (nama: ${nama}, peran: ${peran}).` : `Akun ${email} ditambahkan (nama: ${nama}, peran: ${peran}).`);
  const sandi = await mintaSandiBaru(email);
  await minta(k, `akun?email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { hash_sandi: await hashSandi(sandi) } });
  keluar(`Kata sandi ${email} sudah diatur. Orangnya sekarang bisa masuk ke website.`, 0);
}

utama().catch((err) => keluar(`Gagal: ${err.message}`));
