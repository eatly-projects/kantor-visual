// Website online Kantor Visual (Vercel): masuk -> papan tugas realtime -> keluar.
// Akun disimpan di kantor_visual.akun (bukan Supabase Auth); kata sandi dicocokkan di server (/api/masuk).

import './web.css';
import { mintaApi, mulaiSumber } from './sumber.js';
import { keadaanKantor, htmlKeadaan, htmlRingkasan, hitungRingkasan, htmlProyek, htmlJeda, htmlPitaMenunggu, htmlMenunggu, esc } from './tampilan.js';
import { susunDaftarKerja, htmlTombolSaringan, htmlDaftarKerja } from './daftar-kerja.js';
import { tanggalPanjang } from './waktu.js';
import { pakaiModeWeb, setelPapanWeb, setelSambunganWeb } from '../lib/toko.js';

pakaiModeWeb();
const akar = document.getElementById('aplikasi');
let sumber = null;
let timerJam = null;
let kantor = null; // adegan Phaser (dimuat belakangan)
let pengendali = null; // AbortController: pendengar dokumen milik halaman papan dilepas saat halaman ganti

// warna bilah browser HP: putih di layar masuk, gelap (sewarna adegan kantor) di halaman papan
function warnaBilahBrowser(warna) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', warna);
}

// ---------- layar penuh ----------
// Fullscreen API (dengan awalan webkit untuk Safari lama). Yang dibuat penuh = seluruh halaman, jadi bilah atas,
// "Lihat daftar", dan "Keluar" tetap bisa dipakai. iPhone tidak mendukungnya: diganti petunjuk "Tambah ke Layar Utama".
const akarDok = document.documentElement;
function bisaLayarPenuh() {
  return Boolean((akarDok.requestFullscreen || akarDok.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
}
function sedangLayarPenuh() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}
function terbukaDariLayarUtama() {
  try {
    return window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
  } catch { return false; }
}
function perangkatApple() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
async function aturLayarPenuh() {
  try {
    if (sedangLayarPenuh()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (akarDok.requestFullscreen || akarDok.webkitRequestFullscreen).call(akarDok, { navigationUI: 'hide' });
  } catch { /* browser menolak: tidak apa-apa, tetap tampilan biasa */ }
}


function bersihkan() {
  if (pengendali) pengendali.abort();
  pengendali = null;
  if (sumber) sumber.hentikan();
  sumber = null;
  clearInterval(timerJam);
  if (kantor) { try { kantor.destroy(true); } catch { /* abaikan */ } kantor = null; }
}

// ---------- layar sederhana ----------
function layarPesan(judul, isi, { tombol, aksi } = {}) {
  bersihkan();
  warnaBilahBrowser('#ffffff');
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
  warnaBilahBrowser('#ffffff');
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
// Tampilan UTAMA = adegan kantor Phaser lengkap dengan papan HUD-nya, sama seperti tampilan lokal (localhost:5195).
// Daftar kartu (ringkasan, status per project, daftar tugas) ada di lembar sekunder "Lihat daftar".
function kerangkaMemuat() {
  const kotak = (n, kelas) => Array.from({ length: n }, () => `<div class="kerangka ${kelas}"></div>`).join('');
  return { ringkasan: kotak(5, 'kerangka-angka'), menunggu: `<div class="grid-angka grid-menunggu">${kotak(4, 'kerangka-angka')}</div>`,
    proyek: kotak(4, 'kerangka-baris'), tugas: `<div class="grid-kartu">${kotak(4, 'kerangka-kartu')}</div>`,
    saringan: Array.from({ length: 6 }, () => '<span class="kerangka kerangka-saring"></span>').join('') };
}

function bukaPapan(sesi) {
  bersihkan();
  pengendali = new AbortController();
  const { signal } = pengendali;
  warnaBilahBrowser('#121726');
  const p = sesi.pengguna || {};
  const k = kerangkaMemuat();
  // HP: bilah atas ringkas satu baris (judul + status + "Menu"); tombol lain ada di dalam menu.
  // Tablet dan desktop: tombol tampil berderet seperti biasa.
  akar.innerHTML = `<div class="web-penuh">
    <header class="bilah" id="bilah">
      <div class="bilah-kiri">
        <h1>Kantor Digital</h1>
        <span class="pil-status pil-abu" id="status-kantor">Menyambung…</span>
        ${sesi.pratinjau ? '<span class="pil-status pil-ungu pil-pratinjau">Pratinjau lokal</span>' : ''}
      </div>
      <button type="button" class="tombol tombol-menu" id="tombol-menu" aria-controls="menu-bilah" aria-expanded="false">Menu</button>
      <div class="bilah-kanan" id="menu-bilah">
        <span class="nama-pengguna">Masuk sebagai <strong>${esc(p.nama || p.email || '')}</strong></span>
        <button type="button" class="tombol tombol-emas" id="tombol-layar-penuh" hidden>Layar penuh</button>
        <button type="button" class="tombol" id="tombol-daftar" aria-controls="lembar" aria-expanded="false">Lihat daftar</button>
        <button type="button" class="tombol" id="tombol-keluar">Keluar</button>
      </div>
    </header>
    <div id="pita-menunggu"><div class="kerangka kerangka-chip"></div></div>
    <div id="pita"></div>
    <main class="panggung" aria-label="Adegan kantor">
      <div class="kerangka-adegan" id="memuat-adegan"></div>
      <div id="kanvas" class="kanvas-web"></div>
    </main>
    <div class="lembar" id="lembar" hidden>
      <div class="lembar-latar" id="lembar-latar"></div>
      <section class="lembar-isi" role="dialog" aria-modal="true" aria-labelledby="judul-lembar">
        <div class="lembar-kepala">
          <div><h2 id="judul-lembar">Daftar tugas</h2><p class="redup" id="tanggal-hari-ini"></p></div>
          <button type="button" class="tombol" id="tutup-lembar">Tutup</button>
        </div>
        <div id="keadaan"><div class="kerangka kerangka-banner"></div></div>
        <div id="jeda"></div>
        <div class="grid-angka" id="ringkasan">${k.ringkasan}</div>
        <h3 class="sub-judul">Yang sedang menunggu</h3>
        <div id="menunggu">${k.menunggu}</div>
        <section class="daftar-kerja" aria-labelledby="judul-kerja">
          <h3 class="sub-judul" id="judul-kerja">Daftar kerja</h3>
          <p class="redup penjelasan-kerja">Pekerjaan, janji ke orang, dan pengingat. Pilih status, atau cari dengan kode (misalnya T178, J38, PG9) atau sebagian judul.</p>
          <label class="label-cari" for="cari-kerja">Cari kode atau judul</label>
          <div class="isian-cari">
            <input id="cari-kerja" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Contoh: T178, J38, PG9, laporan" />
            <button type="button" class="tombol-hapus-cari" id="hapus-cari" hidden>Hapus</button>
          </div>
          <div class="saringan-kerja" id="saringan-kerja" role="group" aria-label="Saring menurut status">${k.saringan}</div>
          <p class="info-kerja redup" id="info-kerja" aria-live="polite"></p>
          <div id="tugas">${k.tugas}</div>
        </section>
        <h3 class="sub-judul">Status per project</h3>
        <div id="proyek">${k.proyek}</div>
        <p class="kaki redup">Semua jam memakai Waktu Indonesia Barat (WIB).</p>
      </section>
    </div>
    <div class="lembar petunjuk-layar" id="petunjuk-layar" hidden>
      <div class="lembar-latar" id="petunjuk-latar"></div>
      <section class="kotak-petunjuk" role="dialog" aria-modal="true" aria-labelledby="judul-petunjuk">
        <h2 id="judul-petunjuk">Tampil penuh di iPhone</h2>
        <p class="redup">Browser iPhone belum bisa langsung layar penuh. Caranya lewat ikon di layar utama:</p>
        <ol>
          <li>Ketuk tombol <strong>Bagikan</strong> di Safari (kotak dengan panah ke atas).</li>
          <li>Pilih <strong>Tambah ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.</li>
          <li>Buka <strong>Kantor Digital</strong> dari ikon baru itu. Tampilannya penuh tanpa bilah browser.</li>
        </ol>
        <button type="button" class="tombol utama lebar" id="tutup-petunjuk">Mengerti</button>
      </section>
    </div>
  </div>`;

  // menu bilah atas (HP)
  const bilah = document.getElementById('bilah');
  const tombolMenu = document.getElementById('tombol-menu');
  const aturMenu = (buka) => {
    bilah.classList.toggle('menu-terbuka', buka);
    tombolMenu.setAttribute('aria-expanded', String(buka));
  };
  tombolMenu.addEventListener('click', () => aturMenu(!bilah.classList.contains('menu-terbuka')));
  document.getElementById('menu-bilah').addEventListener('click', (e) => { if (e.target.closest('button')) aturMenu(false); });
  document.addEventListener('pointerdown', (e) => { if (!bilah.contains(e.target)) aturMenu(false); }, { signal });

  // tombol layar penuh / petunjuk iPhone
  const tombolPenuh = document.getElementById('tombol-layar-penuh');
  const petunjuk = document.getElementById('petunjuk-layar');
  const aturPetunjuk = (buka) => {
    petunjuk.hidden = !buka;
    if (buka) document.getElementById('tutup-petunjuk').focus();
  };
  const segarkanTombolPenuh = () => {
    if (bisaLayarPenuh()) {
      tombolPenuh.hidden = false;
      tombolPenuh.textContent = sedangLayarPenuh() ? 'Keluar layar penuh' : 'Layar penuh';
    } else {
      // iPhone: tombol membuka petunjuk "Tambah ke Layar Utama" (kecuali sudah dibuka dari ikon layar utama);
      // browser lain yang tidak bisa layar penuh: tombol disembunyikan
      tombolPenuh.hidden = !perangkatApple() || terbukaDariLayarUtama();
      tombolPenuh.textContent = 'Tampil penuh';
    }
  };
  segarkanTombolPenuh();
  tombolPenuh.addEventListener('click', () => (bisaLayarPenuh() ? aturLayarPenuh() : aturPetunjuk(true)));
  document.getElementById('tutup-petunjuk').addEventListener('click', () => aturPetunjuk(false));
  document.getElementById('petunjuk-latar').addEventListener('click', () => aturPetunjuk(false));
  const saatUkuranBerubah = () => {
    segarkanTombolPenuh();
    // adegan Phaser menyesuaikan ukuran layar baru (layar penuh, diputar)
    setTimeout(() => { try { kantor?.scale.refresh(); } catch { /* abaikan */ } }, 120);
  };
  document.addEventListener('fullscreenchange', saatUkuranBerubah, { signal });
  document.addEventListener('webkitfullscreenchange', saatUkuranBerubah, { signal });
  window.addEventListener('orientationchange', saatUkuranBerubah, { signal });

  document.getElementById('tombol-keluar').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = 'Sedang keluar…';
    await mintaApi('/api/keluar', { method: 'POST' });
    layarMasuk();
  });
  const lembar = document.getElementById('lembar');
  const tombolDaftar = document.getElementById('tombol-daftar');
  const aturLembar = (buka) => {
    lembar.hidden = !buka;
    tombolDaftar.setAttribute('aria-expanded', String(buka));
    if (buka) document.getElementById('tutup-lembar').focus();
    else tombolDaftar.focus();
  };
  tombolDaftar.addEventListener('click', () => aturLembar(true));
  document.getElementById('tutup-lembar').addEventListener('click', () => aturLembar(false));
  document.getElementById('lembar-latar').addEventListener('click', () => aturLembar(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!lembar.hidden) aturLembar(false);
    if (!petunjuk.hidden) aturPetunjuk(false);
    if (bilah.classList.contains('menu-terbuka')) aturMenu(false);
  }, { signal });
  tampilkanAdegan();

  let baris;
  let sudah = false;

  // "Daftar kerja": saringan + pencarian. Kotak cari TIDAK pernah digambar ulang (ketikan & fokus tidak hilang saat papan
  // berubah); tombol saringan hanya diganti kalau isinya berubah.
  const kerja = { saring: 'semua', cari: '' };
  let isiTerakhir = null;
  let htmlSaringanTerakhir = '';
  const kotakCari = document.getElementById('cari-kerja');
  const hapusCari = document.getElementById('hapus-cari');
  const gambarKerja = (kini = Date.now()) => {
    if (!isiTerakhir) return;
    const daftar = susunDaftarKerja(isiTerakhir);
    const htmlSaring = htmlTombolSaringan(daftar, kerja.saring, isiTerakhir);
    if (htmlSaring !== htmlSaringanTerakhir) { document.getElementById('saringan-kerja').innerHTML = htmlSaring; htmlSaringanTerakhir = htmlSaring; }
    const h = htmlDaftarKerja(daftar, kerja, isiTerakhir, kini);
    document.getElementById('info-kerja').textContent = h.info;
    document.getElementById('tugas').innerHTML = h.isi;
  };
  document.getElementById('saringan-kerja').addEventListener('click', (e) => {
    const t = e.target.closest('[data-saring]');
    if (!t) return;
    kerja.saring = t.dataset.saring;
    gambarKerja();
    document.querySelector(`#saringan-kerja [data-saring="${kerja.saring}"]`)?.focus();
  });
  kotakCari.addEventListener('input', () => {
    kerja.cari = kotakCari.value;
    hapusCari.hidden = !kotakCari.value;
    gambarKerja();
  });
  hapusCari.addEventListener('click', () => {
    kotakCari.value = '';
    kerja.cari = '';
    hapusCari.hidden = true;
    gambarKerja();
    kotakCari.focus();
  });

  const gambar = () => {
    const kini = Date.now();
    document.getElementById('tanggal-hari-ini').textContent = `Hari ini ${tanggalPanjang(kini)}`;
    if (!sudah) return;
    const kd = keadaanKantor(baris, kini);
    const isi = baris?.isi && typeof baris.isi === 'object' ? baris.isi : { tugas: [], riset: [] };
    const status = document.getElementById('status-kantor');
    const [kelas, kata] = kd.jenis === 'menyala' ? ['pil-hijau', 'Kantor menyala'] : kd.jenis === 'mati' ? ['pil-merah', 'Kantor mati'] : ['pil-abu', 'Belum ada kabar'];
    status.className = `pil-status ${kelas}`;
    status.textContent = kata;
    // pita di bawah bilah atas hanya kalau ada yang perlu diperhatikan (kantor mati / belum ada kabar / Kimpul istirahat)
    document.getElementById('pita').innerHTML = (kd.jenis === 'menyala' ? '' : htmlKeadaan(kd, kini)) + (kd.jenis === 'menyala' ? htmlJeda(isi.jeda, kini) : '');
    document.getElementById('keadaan').innerHTML = htmlKeadaan(kd, kini);
    document.getElementById('jeda').innerHTML = kd.jenis === 'menyala' ? htmlJeda(isi.jeda, kini) : '';
    document.getElementById('ringkasan').innerHTML = htmlRingkasan(hitungRingkasan(isi.tugas || []));
    // izin / pertanyaan yang menunggu Lutfi, janji belum ditepati, pengingat aktif (angka dari Mandor)
    document.getElementById('pita-menunggu').innerHTML = htmlPitaMenunggu(isi.angka);
    document.getElementById('menunggu').innerHTML = htmlMenunggu(isi.angka);
    isiTerakhir = isi;
    gambarKerja(kini);
    document.getElementById('proyek').innerHTML = htmlProyek(isi, kini);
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
  if (kantor) return;
  try {
    const { mulaiKantor } = await import('../kantor.js');
    if (!document.getElementById('kanvas')) return;
    kantor = mulaiKantor('kanvas');
    kantor.events.once('ready', () => setTimeout(() => document.getElementById('memuat-adegan')?.remove(), 600));
    setTimeout(() => document.getElementById('memuat-adegan')?.remove(), 5000);
  } catch {
    const p = document.querySelector('.panggung');
    if (p) p.innerHTML = '<p class="kosong gagal-adegan">Adegan kantor belum bisa dimuat. Muat ulang halaman, atau buka "Lihat daftar".</p>';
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
