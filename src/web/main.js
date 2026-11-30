// Website online Kantor Visual (Vercel): masuk -> papan tugas realtime -> keluar.
// Akun disimpan di kantor_visual.akun (bukan Supabase Auth); kata sandi dicocokkan di server (/api/masuk).

import './web.css';
import { mintaApi, mulaiSumber } from './sumber.js';
import { keadaanKantor, htmlKeadaan, htmlRingkasan, hitungRingkasan, htmlDaftarTugas, htmlProyek, htmlJeda, esc } from './tampilan.js';
import { tanggalPanjang } from './waktu.js';
import { pakaiModeWeb, setelPapanWeb, setelSambunganWeb } from '../lib/toko.js';

pakaiModeWeb();
const akar = document.getElementById('aplikasi');
let sumber = null;
let timerJam = null;
let kantor = null; // adegan Phaser (dimuat belakangan)

const LAYAR_BESAR = '(min-width: 1024px)';

function bersihkan() {
  if (sumber) sumber.hentikan();
  sumber = null;
  clearInterval(timerJam);
  if (kantor) { try { kantor.destroy(true); } catch { /* abaikan */ } kantor = null; }
}

// ---------- layar sederhana ----------
function layarPesan(judul, isi, { tombol, aksi } = {}) {
  bersihkan();
  akar.innerHTML = `<div class="layar-tengah"><div class="kartu-masuk">
    <p class="merek">Kantor Digital</p>
    <h1>${esc(judul)}</h1><p class="redup">${esc(isi)}</p>
    ${tombol ? `<button type="button" class="tombol utama" id="tombol-pesan">${esc(tombol)}</button>` : ''}
  </div></div>`;
  if (tombol) document.getElementById('tombol-pesan').addEventListener('click', aksi);
}

function layarTanpaAkses() {
  layarPesan('Akun ini belum punya akses', 'Akun ini tidak bisa membuka papan kantor. Kalau seharusnya bisa, kabari Lutfi.', { tombol: 'Masuk dengan akun lain', aksi: layarMasuk });
}

function layarMasuk(pesanAwal = '') {
  bersihkan();
  akar.innerHTML = `<div class="layar-tengah"><form class="kartu-masuk" id="form-masuk" novalidate>
    <p class="merek">Kantor Digital</p>
    <h1>Masuk</h1>
    <p class="redup">Untuk melihat papan tugas tim yang berubah sendiri setiap ada kabar baru.</p>
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="username" inputmode="email" required />
    <label for="sandi">Kata sandi</label>
    <div class="isian-sandi">
      <input id="sandi" name="sandi" type="password" autocomplete="current-password" required />
      <button type="button" class="tombol-lihat" id="lihat-sandi" aria-pressed="false">Lihat</button>
    </div>
    <p class="galat" id="galat" role="alert">${esc(pesanAwal)}</p>
    <button type="submit" class="tombol utama lebar" id="tombol-masuk">Masuk</button>
    <p class="catatan">Akun dibuat oleh Lutfi. Lupa kata sandi? Kabari Lutfi.</p>
  </form></div>`;
  const form = document.getElementById('form-masuk');
  const sandi = document.getElementById('sandi');
  const lihat = document.getElementById('lihat-sandi');
  const galat = document.getElementById('galat');
  const tombol = document.getElementById('tombol-masuk');
  lihat.addEventListener('click', () => {
    const tampak = sandi.type === 'password';
    sandi.type = tampak ? 'text' : 'password';
    lihat.textContent = tampak ? 'Sembunyikan' : 'Lihat';
    lihat.setAttribute('aria-pressed', String(tampak));
  });
  document.getElementById('email').focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!email || !sandi.value) { galat.textContent = 'Isi email dan kata sandi dulu.'; return; }
    tombol.disabled = true;
    tombol.textContent = 'Sedang masuk…';
    galat.textContent = '';
    const r = await mintaApi('/api/masuk', { method: 'POST', body: { email, sandi: sandi.value } });
    if (r.status === 200) { bukaPapan(r.data); return; }
    tombol.disabled = false;
    tombol.textContent = 'Masuk';
    galat.textContent = r.status === 0 ? 'Tidak tersambung ke internet. Periksa sambungan, lalu coba lagi.' : (r.data.pesan || 'Belum bisa masuk. Coba lagi sebentar lagi.');
    if (r.status === 401) { sandi.value = ''; sandi.focus(); }
  });
}

// ---------- papan ----------
function kerangkaMemuat() {
  const kotak = (n, kelas) => Array.from({ length: n }, () => `<div class="kerangka ${kelas}"></div>`).join('');
  return { ringkasan: kotak(5, 'kerangka-angka'), proyek: kotak(4, 'kerangka-baris'), tugas: `<div class="grid-kartu">${kotak(4, 'kerangka-kartu')}</div>` };
}

function bukaPapan(sesi) {
  bersihkan();
  const p = sesi.pengguna || {};
  const k = kerangkaMemuat();
  akar.innerHTML = `<div class="halaman-web">
    <header class="atas">
      <div class="judul-atas">
        <h1>Kantor Digital</h1>
        <p class="redup" id="tanggal-hari-ini"></p>
      </div>
      <div class="pengguna">
        <span class="nama-pengguna">Masuk sebagai <strong>${esc(p.nama || p.email || '')}</strong></span>
        <button type="button" class="tombol" id="tombol-keluar">Keluar</button>
      </div>
    </header>
    <div id="keadaan"><div class="kerangka kerangka-banner"></div></div>
    <div id="jeda"></div>
    <section class="bagian" aria-labelledby="judul-ringkasan">
      <h2 id="judul-ringkasan" class="tersembunyi">Ringkasan</h2>
      <div class="grid-angka" id="ringkasan">${k.ringkasan}</div>
    </section>
    <div class="dua-kolom">
      <section class="bagian kolom-tugas" aria-labelledby="judul-tugas">
        <h2 id="judul-tugas">Daftar tugas</h2>
        <div id="tugas">${k.tugas}</div>
      </section>
      <section class="bagian kolom-proyek" aria-labelledby="judul-proyek">
        <h2 id="judul-proyek">Status per project</h2>
        <div id="proyek">${k.proyek}</div>
      </section>
    </div>
    <section class="bagian" aria-labelledby="judul-adegan">
      <div class="kepala-bagian">
        <h2 id="judul-adegan">Adegan kantor</h2>
        <p class="redup">Gambaran kantor: ruangan menyala kalau project-nya aktif, orang-orangnya bekerja kalau ada tugas yang berjalan.
        Seret untuk menggeser, cubit atau putar roda mouse untuk memperbesar.</p>
      </div>
      <div class="wadah-adegan" id="wadah-adegan">
        <button type="button" class="tombol utama" id="tombol-adegan">Tampilkan adegan kantor</button>
      </div>
    </section>
    <p class="kaki redup">Semua jam memakai Waktu Indonesia Barat (WIB).</p>
  </div>`;

  document.getElementById('tombol-keluar').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = 'Sedang keluar…';
    await mintaApi('/api/keluar', { method: 'POST' });
    layarMasuk();
  });
  document.getElementById('tombol-adegan').addEventListener('click', tampilkanAdegan);
  if (window.matchMedia(LAYAR_BESAR).matches) tampilkanAdegan();

  let baris;
  let sudah = false;
  const gambar = () => {
    const kini = Date.now();
    document.getElementById('tanggal-hari-ini').textContent = `Hari ini ${tanggalPanjang(kini)}`;
    if (!sudah) return;
    const kd = keadaanKantor(baris, kini);
    const isi = baris?.isi && typeof baris.isi === 'object' ? baris.isi : { tugas: [], riset: [] };
    document.getElementById('keadaan').innerHTML = htmlKeadaan(kd, kini);
    document.getElementById('jeda').innerHTML = kd.jenis === 'menyala' ? htmlJeda(isi.jeda, kini) : '';
    document.getElementById('ringkasan').innerHTML = htmlRingkasan(hitungRingkasan(isi.tugas || []));
    document.getElementById('tugas').innerHTML = htmlDaftarTugas(isi, kini);
    document.getElementById('proyek').innerHTML = htmlProyek(isi);
    setelSambunganWeb(kd.jenis === 'menyala' ? 'tersambung' : 'putus');
  };
  gambar();
  timerJam = setInterval(gambar, 15_000); // jam relatif + tanda "kantor mati" tetap benar walau tidak ada kabar baru

  sumber = mulaiSumber({
    realtime: sesi.realtime,
    padaBaris: (b) => {
      baris = b;
      sudah = true;
      setelPapanWeb(b?.isi && typeof b.isi === 'object' ? { ada: true, ...b.isi } : null);
      gambar();
    },
    padaSambungan: (s) => { if (s === 'putus') setelSambunganWeb('putus'); },
    padaSesiHabis: (alasan) => (alasan === 'tidak_aktif' ? layarTanpaAkses() : layarMasuk('Sesi sudah berakhir. Silakan masuk lagi.')),
  });
}

async function tampilkanAdegan() {
  const wadah = document.getElementById('wadah-adegan');
  if (!wadah || kantor) return;
  wadah.innerHTML = '<div class="kerangka kerangka-adegan" id="memuat-adegan"></div><div id="kanvas" class="kanvas-web"></div>';
  try {
    const { mulaiKantor } = await import('../kantor.js');
    if (!document.getElementById('kanvas')) return;
    kantor = mulaiKantor('kanvas');
    kantor.events.once('ready', () => document.getElementById('memuat-adegan')?.remove());
    setTimeout(() => document.getElementById('memuat-adegan')?.remove(), 4000);
  } catch {
    wadah.innerHTML = '<p class="kosong">Adegan kantor belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.</p>';
  }
}

// ---------- mulai ----------
async function mulai() {
  const r = await mintaApi('/api/sesi');
  if (r.status === 200) bukaPapan(r.data);
  else if (r.status === 401) layarMasuk();
  else if (r.status === 403) layarTanpaAkses();
  else if (r.status === 503) layarPesan('Website belum siap', r.data.pesan || 'Website belum selesai disetel. Kabari Lutfi.');
  else layarPesan('Belum bisa tersambung', 'Periksa sambungan internet, lalu coba lagi.', { tombol: 'Coba lagi', aksi: () => { akar.innerHTML = '<div class="layar-tengah"><div class="kerangka kerangka-kartu"></div></div>'; mulai(); } });
}
mulai();
