// Kata dan warna untuk papan tugas Asisten (daftar tugas + chat yang sedang ditangani), dipakai panel HUD dan ruangan.
// Permintaan Lutfi 27 Nov 2026: "kalau gagal, pending, berhasil, dan lain sebagainya" terlihat jelas tanpa buka
// terminal atau WhatsApp. Semua label bahasa awam, tanpa singkatan.

// Status tugas yang membuat ruangan project MENYALA (masih ada pekerjaan untuk project itu).
// "Dicoba ulang" = status berjalan + dicobaUlang, jadi ikut menyala lewat "berjalan".
export const STATUS_TERBUKA = new Set(['berjalan', 'antri', 'menunggu_izin', 'dikerjakan_lutfi']);
export const tugasTerbuka = (t) => Boolean(t) && STATUS_TERBUKA.has(t.status);

// ---------- SATU aturan urut daftar tugas (permintaan Lutfi 30 Nov 2026) ----------
// Dipakai papan HUD (adegan lokal + web, termasuk laci HP) dan lembar "Lihat daftar". Jangan diduplikasi.
//   1. Yang SEDANG DIKERJAKAN paling atas: menunggu izin Lutfi → dicoba ulang → berjalan → dikerjakan Lutfi.
//   2. Sisanya (gagal, belum pasti, menunggu giliran, berhasil, dll.) dari yang PALING BARU ke yang lama.
// "Waktu terakhir" = waktu terakhir berubah (selesai) atau waktu dibuat/mulai (sejak), mana yang lebih baru.
export const STATUS_DIKERJAKAN = new Set(['menunggu_izin', 'berjalan', 'dikerjakan_lutfi']);
export const sedangDikerjakan = (t) => Boolean(t) && STATUS_DIKERJAKAN.has(t.status);
export const waktuTerakhir = (t) => Math.max(Number(t?.selesai) || 0, Number(t?.sejak) || 0);
const tingkatDikerjakan = (t) => (t.status === 'menunggu_izin' ? 0 : t.status === 'berjalan' && t.dicobaUlang ? 1 : t.status === 'berjalan' ? 2 : 3);
const STATUS_AKHIR = new Set(['selesai', 'gagal', 'belum_pasti', 'setengah', 'batal', 'berhenti']);

export function bandingTugas(a, b) {
  const ja = sedangDikerjakan(a); const jb = sedangDikerjakan(b);
  if (ja !== jb) return ja ? -1 : 1;
  if (ja) { const d = tingkatDikerjakan(a) - tingkatDikerjakan(b); if (d) return d; }
  return waktuTerakhir(b) - waktuTerakhir(a);
}

export const JUDUL_LAIN = 'Tugas lainnya, terbaru di atas';

// Hasil: { jalan: [...sedang dikerjakan], lain: [...sisanya, terbaru dulu] }.
// `maksSelesai` (opsional): batasi jumlah tugas yang sudah berakhir di `lain` (yang masih menunggu giliran tidak dibuang).
export function urutkanTugas(tugas = [], { maksSelesai = Infinity } = {}) {
  const semua = (Array.isArray(tugas) ? tugas : []).filter((t) => t && typeof t === 'object').sort(bandingTugas);
  const jalan = semua.filter(sedangDikerjakan);
  let akhir = 0;
  const lain = semua.filter((t) => !sedangDikerjakan(t) && (!STATUS_AKHIR.has(t.status) || ++akhir <= maksSelesai));
  return { jalan, lain };
}

// Warna label: [warna latar/garis (angka), warna teks (css)]
const WARNA = {
  hijau: [0x4fd17f, '#8be3a8'],
  merah: [0xff6b6b, '#ff9a9a'],
  toska: [0x4fd1c5, '#7fe6dc'],
  abu: [0x8f9bb3, '#c3cad8'],
  oranye: [0xf0a030, '#ffc069'],
  kuning: [0xffd166, '#ffe08f'],
  ungu: [0xb48cff, '#d2bbff'],
  emas: [0xe8c987, '#f0d9a8'],
  redup: [0x77748a, '#a9a6b8'],
  biru: [0x6fb7ff, '#a8d4ff'],
};

// Label status satu tugas: { teks, warna, warnaTeks }
export function labelTugas(t) {
  const w = (nama, teks) => ({ teks, nama, warna: WARNA[nama][0], warnaTeks: WARNA[nama][1] });
  if (t.status === 'berjalan' && t.dicobaUlang) return w('oranye', `Dicoba ulang ke-${t.dicobaUlang}`);
  if (t.status === 'antri' && t.dijeda) return w('ungu', 'Dijeda');
  return {
    berjalan: () => w('toska', 'Sedang dikerjakan'),
    antri: () => w('abu', t.urutan ? `Menunggu (urutan ke-${t.urutan})` : 'Menunggu'),
    menunggu_izin: () => w('kuning', 'Menunggu izin'),
    dikerjakan_lutfi: () => w('emas', 'Dikerjakan Lutfi'),
    selesai: () => w('hijau', 'Berhasil'),
    gagal: () => w('merah', 'Gagal'),
    belum_pasti: () => w('kuning', 'Belum pasti terkirim'),
    setengah: () => w('oranye', 'Setengah jadi'),
    batal: () => w('redup', 'Dibatalkan'),
    berhenti: () => w('redup', 'Berhenti'),
  }[t.status]?.() || w('abu', String(t.status || 'tidak diketahui'));
}

// Status tiap ruangan dari daftar project Mandor (papan.proyek, gelombang 2 30 Nov 2026).
// Lutfi: "kalau aktif ya berarti aktif semuanya".
//   aktif  -> lampu menyala + tim duduk standby
//   sibuk  -> ada tugas berjalan (sedang_bekerja / tugas_berjalan / tugas berstatus berjalan) -> tim bekerja
// Hasil: Map idRuangan -> { aktif, sibuk, keterangan: [judul tugas], proyek: [nama] }, atau null kalau Mandor versi lama
// belum menulis daftar project (tampilan memakai perilaku lama: menyala karena sesi Claude / tugas terbuka).
export function statusRuangan(papan) {
  if (!papan || !Array.isArray(papan.proyek)) return null;
  const per = new Map();
  for (const p of papan.proyek) {
    if (!p || !p.ruangan) continue;
    const x = per.get(p.ruangan) || { aktif: false, sibuk: false, keterangan: [], proyek: [] };
    x.aktif = x.aktif || p.aktif === true;
    x.sibuk = x.sibuk || p.sedangBekerja === true;
    if (p.tugasBerjalan) x.keterangan.push(p.tugasBerjalan);
    if (p.nama) x.proyek.push(p.nama);
    per.set(p.ruangan, x);
  }
  for (const t of papan.tugas || []) {
    if (t.status !== 'berjalan') continue;
    const x = per.get(t.ruangan);
    if (!x) continue;
    x.sibuk = true;
    if (t.judul && !x.keterangan.includes(t.judul)) x.keterangan.push(t.judul);
  }
  return per;
}

// Notulen per ruangan (T174): gabungan notulen project-project yang tinggal di ruangan itu (Kantor Digital = Kantor Visual +
// Jembatan WA). Map id ruangan -> { proyek: [{ nama, terakhir, judul, oleh, hariIni, tujuhHari, belumDisimpan, ringkasHari }]
// (terbaru dulu), terbaru, hariIni, belumDisimpan }. Ruangan tanpa notulen tidak ada di Map.
export function notulenRuangan(papan) {
  const per = new Map();
  for (const p of Array.isArray(papan?.proyek) ? papan.proyek : []) {
    if (!p || !p.ruangan || !p.notulen || typeof p.notulen !== 'object') continue;
    const x = per.get(p.ruangan) || { proyek: [] };
    x.proyek.push({ nama: p.nama || '', ...p.notulen });
    per.set(p.ruangan, x);
  }
  for (const x of per.values()) {
    x.proyek.sort((a, b) => (b.terakhir || 0) - (a.terakhir || 0));
    x.terbaru = x.proyek[0];
    x.hariIni = x.proyek.reduce((n, p) => n + (p.hariIni || 0), 0);
    x.belumDisimpan = x.proyek.reduce((n, p) => n + (p.belumDisimpan || 0), 0);
  }
  return per;
}

// Label keadaan satu chat yang sedang ditangani.
export function labelChat(c) {
  const w = (nama, teks) => ({ teks, warna: WARNA[nama][0], warnaTeks: WARNA[nama][1] });
  return {
    dipikirkan: () => w('toska', 'Sedang dipikirkan'),
    menulis_balasan: () => w('toska', 'Menulis balasan'),
    antre: () => w('abu', c.urutan ? `Antre ke-${c.urutan}` : 'Antre'),
    mengetik: () => w('biru', 'Dia masih mengetik'),
    dicoba_lagi: () => w('oranye', 'Dicoba lagi'),
    menunggu_lutfi: () => w('kuning', c.kode ? `Menunggu Lutfi (${c.kode})` : 'Menunggu Lutfi'),
    dijeda: () => w('ungu', 'Dijeda'),
    menunggu_jam_kerja: () => w('redup', 'Menunggu jam kerja'),
  }[c.keadaan]?.() || w('abu', String(c.keadaan || 'tidak diketahui'));
}

// Waktu tanpa singkatan: "hari ini 14.02", "kemarin 17.27", atau "Rabu 25 November 17.27".
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function waktuJelas(ms, kini = Date.now()) {
  if (!ms) return '';
  const d = new Date(ms);
  const jam = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  const awal = (x) => new Date(new Date(x).getFullYear(), new Date(x).getMonth(), new Date(x).getDate()).getTime();
  const selisih = Math.round((awal(kini) - awal(ms)) / 86400000);
  if (selisih === 0) return `hari ini ${jam}`;
  if (selisih === 1) return `kemarin ${jam}`;
  if (selisih === -1) return `besok ${jam}`;
  return `${HARI[d.getDay()]} ${d.getDate()} ${BULAN[d.getMonth()]} ${jam}`;
}

// "5 menit", "1 jam 20 menit"
export function lamaMenit(ms, kini = Date.now()) {
  const menit = Math.max(1, Math.round((kini - ms) / 60000));
  if (menit < 60) return `${menit} menit`;
  const jam = Math.floor(menit / 60);
  return `${jam} jam${menit % 60 ? ` ${menit % 60} menit` : ''}`;
}

// Nama model untuk layar: "sonnet" -> "Sonnet", "claude-opus-4" -> "Opus".
export const namaModel = (m) => {
  const s = String(m || '').toLowerCase();
  if (s.includes('opus')) return 'Opus';
  if (s.includes('sonnet')) return 'Sonnet';
  if (s.includes('haiku')) return 'Haiku';
  return m ? String(m) : '';
};
