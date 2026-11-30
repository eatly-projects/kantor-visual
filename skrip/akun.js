// Mengatur akun yang boleh melihat website Kantor Visual (tabel kantor_visual.akun di Supabase kantor, lewat fungsi
// public.kv_akun_* di supabase/kantor_visual_rpc.sql).
// Kata sandi DIKETIK LUTFI SENDIRI di terminal (tidak terlihat di layar) atau dibuatkan acak lalu ditampilkan sekali;
// yang disimpan hanya HASH-nya. Kunci service dibaca dari berkas .env di folder kantor-visual.
//
//   npm run akun -- buat-semua                          (atur sandi keempat akun awal sekaligus)
//   npm run akun -- daftar
//   npm run akun -- tambah <email> "<nama>" <peran>     (juga dipakai untuk memperbarui nama/peran; lalu minta kata sandi)
//   npm run akun -- ganti-sandi <email>
//   npm run akun -- nonaktif <email>  |  aktifkan <email>
//   npm run akun -- hapus <email>
//
// Harus dijalankan langsung di jendela PowerShell / Command Prompt (bukan lewat program lain), karena kata sandi
// hanya boleh diketik dan dilihat manusia.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';
import {
  bacaEnvBerkas, kunciSupabase, ambilAkun, daftarAkun, simpanAkun, aturSandi, aturAktif, hapusAkun,
} from '../server/supabase-rest.js';
import { hashSandi, periksaSandi, sandiAcak } from '../server/sandi.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [perintah, ...arg] = process.argv.slice(2);

// Sama dengan isi awal di supabase/kantor_visual.sql.
const AKUN_AWAL = [
  { email: 'martin@boomboo.id', nama: 'Pak Martin', peran: 'bos' },
  { email: 'lutfi@boomboo.id', nama: 'Lutfi', peran: 'pemilik' },
  { email: 'keisha@cantik.banget', nama: 'Keisha', peran: 'penonton' },
  { email: 'sementara@boomboo.id', nama: 'Akun tes', peran: 'tes' },
];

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

// Minta sandi baru (diketik dua kali). bolehAcak: Enter kosong = dibuatkan acak.
async function mintaSandiBaru(email, { bolehAcak = false } = {}) {
  const ajakan = bolehAcak
    ? `Ketik kata sandi untuk ${email}, atau langsung Enter supaya dibuatkan acak (tidak terlihat saat diketik): `
    : `Ketik kata sandi baru untuk ${email} (tidak terlihat saat diketik): `;
  for (let coba = 0; coba < 3; coba++) {
    const s1 = await tanyaTersembunyi(ajakan);
    if (bolehAcak && s1 === '') return { sandi: sandiAcak(), acak: true };
    const salah = periksaSandi(s1, email);
    if (salah) { console.log(salah); continue; }
    const s2 = await tanyaTersembunyi('Ketik sekali lagi untuk memastikan: ');
    if (s1 !== s2) { console.log('Kedua kata sandi tidak sama. Ulangi.'); continue; }
    return { sandi: s1, acak: false };
  }
  return keluar('Tiga kali tidak berhasil. Jalankan perintahnya lagi.');
}

async function buatSemua(k) {
  const ada = new Map((await daftarAkun(k)).map((a) => [a.email, a]));
  let diatur = 0;
  for (const awal of AKUN_AWAL) {
    console.log(`\n--- ${awal.nama} (${awal.email}) ---`);
    const lama = ada.get(awal.email);
    if (!lama) {
      await simpanAkun(k, awal);
      console.log('Akun belum ada, sudah dibuat.');
    } else if (lama.sandi_diatur) {
      const j = await tanya('Kata sandinya sudah diatur. Ketik GANTI untuk menggantinya, atau Enter untuk melewati: ');
      if (j !== 'GANTI') { console.log('Dilewati, kata sandi lama tetap berlaku.'); continue; }
    }
    const { sandi, acak } = await mintaSandiBaru(awal.email, { bolehAcak: true });
    await aturSandi(k, awal.email, await hashSandi(sandi));
    if (acak) {
      // Satu-satunya saat kata sandi acak tampil. Tidak ditulis ke berkas atau log mana pun.
      console.log(`\n  Kata sandi ${awal.email}:   ${sandi}`);
      console.log('  Catat sekarang. Kata sandi ini TIDAK ditampilkan lagi dan tidak disimpan di mana pun.\n');
      await tanyaTersembunyi('  Tekan Enter kalau sudah dicatat. ');
    }
    console.log(`Kata sandi ${awal.email} sudah diatur.`);
    diatur++;
  }
  keluar(`\nSelesai: ${diatur} akun diatur. Cek dengan: npm run akun -- daftar`, 0);
}

async function utama() {
  const PERINTAH = ['buat-semua', 'daftar', 'tambah', 'ganti-sandi', 'nonaktif', 'aktifkan', 'hapus'];
  const PETUNJUK = 'Perintah: buat-semua | daftar | tambah <email> "<nama>" <peran> | ganti-sandi <email> | nonaktif <email> | aktifkan <email> | hapus <email>';
  if (!PERINTAH.includes(perintah)) keluar(PETUNJUK);

  // Selain "daftar", semua perintah butuh manusia di depan layar: kata sandi diketik/ditampilkan, konfirmasi diketik.
  // Program lain (termasuk agent) tidak punya terminal interaktif, jadi ditolak di sini.
  if (perintah !== 'daftar' && !(process.stdin.isTTY && process.stdout.isTTY)) {
    keluar('Perintah ini harus dijalankan langsung di jendela PowerShell atau Command Prompt, supaya kata sandi/konfirmasi diketik sendiri. (Git Bash tidak didukung.)');
  }

  const k = kunciSupabase(bacaEnvBerkas(path.join(akar, '.env')));
  if (!k) keluar('KV_SUPABASE_URL dan KV_SUPABASE_SERVICE_KEY belum ada di berkas .env (folder kantor-visual). Jalankan dulu: npm run salin-env -- --vercel');

  if (perintah === 'buat-semua') return buatSemua(k);

  if (perintah === 'daftar') {
    const baris = await daftarAkun(k);
    if (!baris.length) keluar('Belum ada akun.', 0);
    for (const a of baris) {
      console.log(`- ${a.email} | ${a.nama} | ${a.peran} | ${a.aktif ? 'aktif' : 'TIDAK aktif'} | kata sandi ${a.sandi_diatur ? 'sudah diatur' : 'BELUM diatur (belum bisa masuk)'}`);
    }
    return;
  }

  const email = String(arg[0] || '').trim().toLowerCase();
  if (!emailSah(email)) keluar(`Email tidak valid: "${arg[0] || ''}".\n${PETUNJUK}`);
  const lama = await ambilAkun(k, email);

  if (perintah === 'hapus') {
    if (!lama) keluar(`Akun ${email} tidak ada.`, 0);
    const j = await tanya(`Hapus akun ${email} (${lama.nama})? Orang ini tidak bisa membuka website lagi. Ketik HAPUS untuk yakin: `);
    if (j !== 'HAPUS') keluar('Tidak jadi dihapus.', 0);
    await hapusAkun(k, email);
    keluar(`Akun ${email} sudah dihapus. Sesi yang masih terbuka di HP/laptopnya berhenti dalam beberapa detik.`, 0);
  }

  if (perintah === 'nonaktif' || perintah === 'aktifkan') {
    if (!lama) keluar(`Akun ${email} tidak ada.`);
    const aktif = perintah === 'aktifkan';
    await aturAktif(k, email, aktif);
    if (!aktif) keluar(`Akun ${email} dinonaktifkan. Sesi yang masih terbuka berhenti dalam beberapa detik. Aktifkan lagi: npm run akun -- aktifkan ${email}`, 0);
    keluar(`Akun ${email} aktif lagi.${lama.hash_sandi ? '' : ` Kata sandinya belum diatur: npm run akun -- ganti-sandi ${email}`}`, 0);
  }

  if (perintah === 'ganti-sandi') {
    if (!lama) keluar(`Akun ${email} tidak ada. Tambahkan dulu: npm run akun -- tambah ${email} "Nama" peran`);
    const { sandi } = await mintaSandiBaru(email);
    await aturSandi(k, email, await hashSandi(sandi));
    keluar(`Kata sandi ${email} sudah diganti. Sesi lama akun ini otomatis keluar.`, 0);
  }

  // tambah (atau perbarui nama/peran) lalu atur kata sandi
  const nama = String(arg[1] || '').trim();
  const peran = String(arg[2] || '').trim().toLowerCase();
  if (!nama || !peran) keluar(`Nama dan peran wajib diisi.\nContoh: npm run akun -- tambah ${email} "Pak Martin" bos`);
  await simpanAkun(k, { email, nama: nama.slice(0, 60), peran: peran.slice(0, 30) });
  console.log(lama ? `Akun ${email} diperbarui (nama: ${nama}, peran: ${peran}).` : `Akun ${email} ditambahkan (nama: ${nama}, peran: ${peran}).`);
  const { sandi } = await mintaSandiBaru(email);
  await aturSandi(k, email, await hashSandi(sandi));
  keluar(`Kata sandi ${email} sudah diatur. Orangnya sekarang bisa masuk ke website.`, 0);
}

utama().catch((err) => keluar(`Gagal: ${err.message}`));
