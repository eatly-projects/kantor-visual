// Papan kaca-emas di DALAM kanvas: tombol kamera + layar penuh, dan papan "Siapa sedang apa".
// Scene terpisah di atas kantor, jadi ukurannya tetap walau kamera kantor diperbesar, dan ikut layar penuh.
// Lebar >= 760 px: papan di kanan atas. Lebih sempit (HP/tablet tegak): papan di bawah, bisa dilipat.

import Phaser from 'phaser';
import { toko } from '../lib/toko.js';
import { kalimatSesi, kalimatSubagen, jamMenit } from '../lib/kata.js';
import { kalimatKabar } from '../lib/obrolan.js';

const EMAS = 0xc9a45c;
const KACA = 0x141a2b;
const DPR = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
const KUNCI_SIMPAN = 'kantor-papan-terbuka';

const gaya = (ukuran, warna, ekstra = {}) => ({
  fontFamily: 'system-ui, Segoe UI, sans-serif', fontSize: `${ukuran}px`, color: warna, resolution: DPR, ...ekstra,
});

function bacaSimpan() {
  try {
    const v = localStorage.getItem(KUNCI_SIMPAN);
    return v === null ? null : v === '1';
  } catch { return null; }
}
function tulisSimpan(nilai) {
  try { localStorage.setItem(KUNCI_SIMPAN, nilai ? '1' : '0'); } catch { /* tidak apa-apa */ }
}

export class HudScene extends Phaser.Scene {
  constructor() {
    super({ key: 'hud', active: true });
  }

  create() {
    const simpan = bacaSimpan();
    this.terbuka = simpan === null ? this.scale.width >= 760 : simpan;
    this.lapis = this.add.container(0, 0);
    this.gambar();
    toko.dengar(() => this.jadwalkan());
    this.scale.on('resize', () => this.gambar());
    this.scale.on('enterfullscreen', () => this.gambar());
    this.scale.on('leavefullscreen', () => this.gambar());
    this.time.addEvent({ delay: 20000, loop: true, callback: () => this.gambar() });
    // untuk tes otomatis
    window.__hud = {
      buka: (v) => { this.terbuka = v; this.gambar(); },
      tombol: (label) => this.posisiTombol[label] || null,
      terbuka: () => this.terbuka,
    };
  }

  jadwalkan() {
    if (this.tertunda) return;
    this.tertunda = this.time.delayedCall(250, () => { this.tertunda = null; this.gambar(); });
  }

  teks(x, y, isi, g) {
    const t = this.add.text(x, y, isi, g);
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR); // huruf halus walau game memakai mode pixel art
    return t;
  }

  gambar() {
    this.lapis.removeAll(true);
    this.posisiTombol = {};
    const W = this.scale.width;
    const H = this.scale.height;
    // layar sempit atau tegak (HP, tablet berdiri): papan di bawah; selain itu di kanan
    const sempit = W < 760 || H > W * 1.1;
    const lebarPanel = sempit ? Math.min(W - 24, 560) : Math.min(340, Math.round(W * 0.3));
    const bawahAlat = this.gambarAlat(12, 12, sempit ? W - 24 : W - lebarPanel - 36);
    this.gambarPapan({ sempit, lebar: lebarPanel, W, H, bawahAlat });
  }

  // ---------- tombol ----------
  tombol(x, y, label, aksi, utama = false) {
    const t = this.teks(0, 0, label, gaya(13, '#f3e6c8'));
    const w = Math.ceil(t.width) + 26;
    const h = 34;
    const g = this.add.graphics();
    const lukis = (sorot) => {
      g.clear();
      g.fillStyle(utama ? 0x3a2f18 : KACA, sorot ? 0.98 : 0.86).fillRoundedRect(0, 0, w, h, 17);
      g.lineStyle(1.5, EMAS, sorot ? 1 : 0.7).strokeRoundedRect(0, 0, w, h, 17);
    };
    lukis(false);
    t.setPosition(13, Math.round((h - t.height) / 2));
    const zona = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zona.on('pointerover', () => { lukis(true); t.setColor('#ffffff'); });
    zona.on('pointerout', () => { lukis(false); t.setColor('#f3e6c8'); });
    zona.on('pointerup', aksi);
    const c = this.add.container(x, y, [g, t, zona]);
    this.lapis.add(c);
    this.posisiTombol[label] = { x: x + w / 2, y: y + h / 2 };
    return { w, h };
  }

  gambarAlat(x0, y0, ruang) {
    const k = () => window.__kantor;
    const daftar = [
      ['Lihat seluruh lantai', () => k() && k().lihatSemua()],
      ['Ruang Asisten', () => k() && k().fokus('asisten')],
      ['− Perkecil', () => k() && k().zoom(1 / 1.3)],
      ['+ Perbesar', () => k() && k().zoom(1.3)],
    ];
    if (this.scale.fullscreen.available) {
      daftar.push([this.scale.isFullscreen ? 'Keluar layar penuh' : 'Layar penuh', () => {
        if (this.scale.isFullscreen) this.scale.stopFullscreen();
        else this.scale.startFullscreen();
      }, true]);
    }
    let x = x0;
    let y = y0;
    let bawah = y0;
    for (const [label, aksi, utama] of daftar) {
      // ukur dulu supaya bisa pindah baris
      const ukur = this.teks(0, 0, label, gaya(13, '#000'));
      const w = Math.ceil(ukur.width) + 26;
      ukur.destroy();
      if (x > x0 && x + w > x0 + ruang) { x = x0; y += 42; }
      const b = this.tombol(x, y, label, aksi, utama);
      x += b.w + 8;
      bawah = y + b.h;
    }
    return bawah;
  }

  // ---------- papan "Siapa sedang apa" ----------
  gambarPapan({ sempit, lebar, W, H, bawahAlat }) {
    const x = sempit ? Math.round((W - lebar) / 2) : W - lebar - 12;
    const maksTinggi = sempit ? Math.round(H * 0.5) : H - 24;
    const c = this.add.container(x, 0);
    const isi = [];
    const pad = 14;

    // kelompokkan sesi per ruangan
    const perRuang = new Map();
    for (const s of toko.sesi.values()) {
      if (!perRuang.has(s.ruangan)) perRuang.set(s.ruangan, { id: s.ruangan, nama: s.namaRuangan, sesi: [] });
      perRuang.get(s.ruangan).sesi.push(s);
    }
    const ruang = [...perRuang.values()].map((r) => ({
      ...r,
      menunggu: r.sesi.some((s) => s.status === 'waiting-permission' || (s.subagen || []).some((a) => a.status === 'waiting-permission')),
      terakhir: Math.max(...r.sesi.map((s) => s.diperbarui)),
    })).sort((a, b) => (b.menunggu - a.menunggu) || (b.terakhir - a.terakhir));
    const jumlahMenunggu = ruang.filter((r) => r.menunggu).length;

    // kepala papan (klik untuk lipat/buka)
    const judul = this.teks(pad, 12, 'Siapa sedang apa', gaya(15, '#f3dfb0', { fontFamily: 'Georgia, "Times New Roman", serif' }));
    const panah = this.teks(lebar - pad - 10, 12, this.terbuka ? '▾' : '▸', gaya(15, '#e8c987'));
    let ringkas = ruang.length ? `${ruang.length} ruangan aktif` : 'kosong';
    if (jumlahMenunggu) ringkas = `${jumlahMenunggu} menunggu izin · ${ringkas}`;
    const teksRingkas = this.teks(0, 15, ringkas, gaya(12, jumlahMenunggu ? '#ffd166' : '#b9b6c6'));
    teksRingkas.setX(Math.max(judul.x + judul.width + 10, lebar - pad - 22 - teksRingkas.width));
    if (judul.x + judul.width + 10 > lebar - pad - 22 - teksRingkas.width) teksRingkas.setVisible(this.terbuka ? false : lebar > 300);
    isi.push(judul, panah, teksRingkas);
    let y = 42;
    const zonaKepala = this.add.zone(0, 0, lebar, 42).setOrigin(0).setInteractive({ useHandCursor: true });
    zonaKepala.on('pointerup', () => { this.terbuka = !this.terbuka; tulisSimpan(this.terbuka); this.gambar(); });
    isi.push(zonaKepala);

    const latar = this.add.graphics();
    if (this.terbuka) {
      // sambungan ke server
      const sambung = toko.sambungan;
      const warnaTitik = sambung === 'tersambung' ? 0x4fd1a5 : sambung === 'putus' ? 0xff6b6b : 0xb9b6c6;
      const titik = this.add.graphics().fillStyle(warnaTitik, 1).fillCircle(pad + 4, y + 8, 4);
      const kata = sambung === 'tersambung' ? 'Tersambung ke server kantor' : sambung === 'putus' ? 'Server kantor belum jalan (npm run server)' : 'Menyambung ke server kantor…';
      const tSambung = this.teks(pad + 14, y, kata, gaya(12, '#b9b6c6', { wordWrap: { width: lebar - pad * 2 - 14 } }));
      isi.push(titik, tSambung);
      y += Math.max(20, tSambung.height) + 8;

      // kabar terakhir dari Asisten Pribadi (kirim tugas / selesai / tanya Lutfi), 30 menit terakhir
      const kabar = toko.kabarAsisten;
      if (kabar && Date.now() - (kabar.waktu || 0) < 30 * 60000) {
        const tk = this.teks(pad, y, `Asisten: ${kalimatKabar(kabar)}`, gaya(12, '#e8c987', { wordWrap: { width: lebar - pad * 2 } }));
        const zk = this.add.zone(0, y - 2, lebar, tk.height + 4).setOrigin(0).setInteractive({ useHandCursor: true });
        zk.on('pointerup', () => window.__kantor && window.__kantor.fokus('asisten'));
        isi.push(tk, zk);
        y += tk.height + 10;
      }

      const papan = toko.papan || {};
      const adaTugas = (papan.tugas || []).length > 0 || (papan.riset || []).length > 0;
      // Kalau ada daftar tugas, bagian "Siapa sedang apa" dibatasi supaya daftar tugas tetap kelihatan.
      const batasSesi = adaTugas ? Math.round(maksTinggi * 0.45) : maksTinggi - 30;
      if (!ruang.length) {
        const kosong = this.teks(pad, y, adaTugas ? 'Belum ada sesi Claude yang jalan.' : 'Semua ruangan sedang kosong. Untuk mencoba, ketik npm run simulasi di terminal.', gaya(13, '#e8e6ef', { wordWrap: { width: lebar - pad * 2 } }));
        isi.push(kosong);
        y += kosong.height + 12;
      }
      let sisa = 0;
      for (const r of ruang) {
        const blok = this.blokRuang(r, lebar, pad, y);
        if (y + blok.tinggi > batasSesi) { blok.benda.forEach((b) => b.destroy()); sisa++; continue; }
        isi.push(...blok.benda);
        y += blok.tinggi;
      }
      if (sisa) {
        const t = this.teks(pad, y + 2, `dan ${sisa} ruangan lain. Klik "Lihat seluruh lantai".`, gaya(12, '#b9b6c6'));
        isi.push(t);
        y += t.height + 10;
      }
      if (adaTugas) y = this.gambarTugas({ isi, papan, lebar, pad, y, maksTinggi });
      y += 4;
    }

    const tinggi = this.terbuka ? y : 42;
    latar.fillStyle(KACA, 0.9).fillRoundedRect(0, 0, lebar, tinggi, 14);
    latar.fillStyle(0xffffff, 0.05).fillRoundedRect(1, 1, lebar - 2, 20, { tl: 13, tr: 13, bl: 0, br: 0 });
    latar.lineStyle(1.5, EMAS, 0.85).strokeRoundedRect(0, 0, lebar, tinggi, 14);
    if (this.terbuka) latar.lineStyle(1, EMAS, 0.35).lineBetween(pad, 40, lebar - pad, 40);
    c.add(latar);
    c.add(isi);
    const yPapan = sempit ? Math.max(bawahAlat + 10, H - 12 - tinggi) : 12;
    c.setY(yPapan);
    this.lapis.add(c);

    // beri tahu kamera kantor bagian layar yang tertutup papan, supaya lantai tidak tersembunyi
    const sisi = sempit
      ? { atas: bawahAlat + 6, bawah: tinggi + 18, kiri: 0, kanan: 0 }
      : { atas: bawahAlat + 6, bawah: 0, kiri: 0, kanan: this.terbuka ? lebar + 18 : 0 };
    const lama = window.__hudSisi;
    window.__hudSisi = sisi;
    if (!lama || lama.atas !== sisi.atas || lama.bawah !== sisi.bawah || lama.kanan !== sisi.kanan) {
      const k = window.__kantor;
      if (k && k.tataUlang) k.tataUlang();
    }
  }

  // ---------- daftar tugas Asisten (realtime dari papan tugas Mandor), bisa di-scroll ----------
  gambarTugas({ isi, papan, lebar, pad, y, maksTinggi }) {
    const tugas = papan.tugas || [];
    const terbuka = tugas.filter((t) => ['berjalan', 'antri', 'menunggu_izin', 'dikerjakan_lutfi'].includes(t.status));
    const selesai = tugas.filter((t) => !terbuka.includes(t)).sort((a, b) => (b.selesai || 0) - (a.selesai || 0)).slice(0, 8);
    const hitung = (s) => terbuka.filter((t) => t.status === s).length;

    // kepala bagian
    isi.push(this.add.graphics().lineStyle(1, EMAS, 0.35).lineBetween(pad, y, lebar - pad, y));
    y += 10;
    const judul = this.teks(pad, y, 'Daftar tugas', gaya(15, '#f3dfb0', { fontFamily: 'Georgia, "Times New Roman", serif' }));
    const bagian = [];
    if (hitung('menunggu_izin')) bagian.push(`${hitung('menunggu_izin')} nunggu izin`);
    if (hitung('berjalan')) bagian.push(`${hitung('berjalan')} dikerjakan`);
    if (hitung('antri')) bagian.push(`${hitung('antri')} antri`);
    if (hitung('dikerjakan_lutfi')) bagian.push(`${hitung('dikerjakan_lutfi')} dikerjakan Lutfi`);
    const ring = this.teks(0, y + 3, bagian.join(' · ') || 'tidak ada yang terbuka', gaya(11.5, hitung('menunggu_izin') ? '#ffd166' : '#b9b6c6'));
    ring.setX(Math.max(judul.x + judul.width + 10, lebar - pad - ring.width));
    if (ring.x + ring.width > lebar - pad + 1) { ring.setPosition(pad, y + judul.height + 2); y += ring.height + 2; }
    isi.push(judul, ring);
    y += judul.height + 8;

    // baris-baris (dikelompokkan per ruangan; yang nunggu izin paling atas)
    const URUT = { menunggu_izin: 0, berjalan: 1, antri: 2, dikerjakan_lutfi: 3 };
    const kelompok = new Map();
    for (const t of terbuka.sort((a, b) => (URUT[a.status] - URUT[b.status]) || ((a.urutan || 0) - (b.urutan || 0)))) {
      if (!kelompok.has(t.ruangan)) kelompok.set(t.ruangan, { id: t.ruangan, nama: t.namaRuangan || t.proyek, tugas: [] });
      kelompok.get(t.ruangan).tugas.push(t);
    }
    const baris = [];
    for (const g of kelompok.values()) {
      baris.push({ jenis: 'kepala', teks: g.nama, ruang: g.id });
      for (const t of g.tugas) baris.push({ jenis: 'tugas', t });
    }
    if ((papan.riset || []).length) {
      baris.push({ jenis: 'kepala', teks: 'Riset internet' });
      for (const r of papan.riset) baris.push({ jenis: 'riset', r });
    }
    if (selesai.length) {
      baris.push({ jenis: 'kepala', teks: 'Selesai 24 jam terakhir', redup: true });
      for (const t of selesai) baris.push({ jenis: 'tugas', t });
    }

    // ukur semua baris, lalu tampilkan mulai dari baris ke-`barisAtas` sebanyak yang muat (digulir PER BARIS, tanpa celah)
    const lebarTeks = lebar - pad * 2 - 10;
    const objek = baris.map((b) => this.barisTugas(b, pad, lebarTeks));
    const tinggiIsi = objek.reduce((n, o) => n + o.tinggi, 0);
    const tinggiLihat = Math.max(120, Math.min(tinggiIsi, maksTinggi - y - 14));
    // baris atas paling jauh: dari situ sampai akhir masih muat di jendela
    let maksAtas = objek.length;
    for (let n = 0; maksAtas > 0 && n + objek[maksAtas - 1].tinggi <= tinggiLihat; maksAtas--) n += objek[maksAtas - 1].tinggi;
    this.barisAtas = Math.min(Math.max(0, this.barisAtas || 0), maksAtas);
    let yIsi = 0;
    objek.forEach((o, i) => {
      const tampak = i >= this.barisAtas && yIsi + o.tinggi <= tinggiLihat + 1;
      for (const b of o.benda) {
        if (!tampak) { b.destroy(); continue; }
        b.setY(b.y + y + yIsi);
        isi.push(b);
      }
      if (tampak) yIsi += o.tinggi;
    });
    // gulir: roda mouse (desktop) atau geser jari (HP/tablet), satu baris per langkah
    const zona = this.add.zone(0, y, lebar, tinggiLihat).setOrigin(0).setInteractive();
    const geser = (langkah) => {
      const baru = Math.min(Math.max(0, this.barisAtas + langkah), maksAtas);
      if (baru !== this.barisAtas) { this.barisAtas = baru; this.gambar(); }
    };
    zona.on('wheel', (_p, _dx, dy) => {
      this.sisaRoda = (this.sisaRoda || 0) + dy;
      if (Math.abs(this.sisaRoda) >= 40) { geser(Math.trunc(this.sisaRoda / 40)); this.sisaRoda = 0; }
    });
    zona.on('pointerdown', (p) => { this.tarikY = p.y; });
    zona.on('pointermove', (p) => {
      if (!p.isDown || this.tarikY == null) return;
      const d = this.tarikY - p.y;
      if (Math.abs(d) >= 28) { this.tarikY = p.y; geser(d > 0 ? 1 : -1); }
    });
    zona.on('pointerup', () => { this.tarikY = null; });
    isi.unshift(zona); // di bawah baris supaya baris kepala tetap bisa diklik
    if (maksAtas > 0) {
      // batang gulir tipis di kanan + petunjuk
      const tinggiBatang = Math.max(24, (tinggiLihat * tinggiLihat) / tinggiIsi);
      const yBatang = y + (this.barisAtas / maksAtas) * (tinggiLihat - tinggiBatang);
      isi.push(this.add.graphics().fillStyle(EMAS, 0.25).fillRoundedRect(lebar - 7, y, 3, tinggiLihat, 2).fillStyle(EMAS, 0.8).fillRoundedRect(lebar - 7, yBatang, 3, tinggiBatang, 2));
      const sisaBawah = this.barisAtas < maksAtas;
      const petunjuk = this.teks(pad, y + tinggiLihat + 2, sisaBawah ? '▼ gulir untuk lihat tugas lainnya' : '▲ sudah paling bawah, gulir ke atas', gaya(11, '#9a97a8'));
      isi.push(petunjuk);
      return y + tinggiLihat + petunjuk.height + 6;
    }
    return y + tinggiLihat + 4;
  }

  barisTugas(b, pad, lebarTeks) {
    const benda = [];
    if (b.jenis === 'kepala') {
      const t = this.teks(pad + 2, 2, b.teks, gaya(12.5, b.redup ? '#9a97a8' : '#f6e3b4', { fontStyle: 'bold' }));
      benda.push(t);
      if (b.ruang) {
        const z = this.add.zone(0, 0, lebarTeks + pad * 2, t.height + 6).setOrigin(0).setInteractive({ useHandCursor: true });
        z.on('pointerup', () => window.__kantor && window.__kantor.fokus(b.ruang));
        benda.push(z);
      }
      return { tinggi: t.height + 6, benda };
    }
    if (b.jenis === 'riset') {
      const r = b.r;
      const t = this.teks(pad + 8, 0, `• Untuk ${r.untuk}: ${r.permintaan}`, gaya(12, '#e8e6ef', { wordWrap: { width: lebarTeks - 4 } }));
      const s = this.teks(pad + 18, t.height + 1, r.status === 'antri' ? 'antri' : `mencari sejak ${r.sejak ? jamMenit(r.sejak) : '-'}`, gaya(11, '#8fd3ff'));
      benda.push(t, s);
      return { tinggi: t.height + s.height + 7, benda };
    }
    const t = b.t;
    const kata = {
      menunggu_izin: [`nunggu izin Lutfi${t.kode ? ` (bales "izin ${t.kode}")` : ''}`, '#ffd166'],
      berjalan: [`dikerjakan${t.sejak ? ` · ${Math.max(1, Math.round((Date.now() - t.sejak) / 60000))} menit` : ''}`, '#4fd1a5'],
      antri: [`antri${t.urutan ? ` ke-${t.urutan}` : ''}`, '#b9b6c6'],
      dikerjakan_lutfi: ['dikerjakan Lutfi sendiri', '#e8c987'],
      selesai: [`selesai ${t.selesai ? jamMenit(t.selesai) : ''}`, '#7fd17f'],
      setengah: [`setengah ${t.selesai ? jamMenit(t.selesai) : ''}`, '#f0b45a'],
      gagal: [`gagal ${t.selesai ? jamMenit(t.selesai) : ''}`, '#ff8a8a'],
      batal: ['dibatalkan', '#9a97a8'],
      berhenti: ['berhenti', '#9a97a8'],
    }[t.status] || [t.status, '#b9b6c6'];
    const judul = this.teks(pad + 8, 0, `• ${t.id}  ${t.judul}`, gaya(12, '#e8e6ef', { wordWrap: { width: lebarTeks - 4 } }));
    const info = this.teks(pad + 18, judul.height + 1, `${kata[0]}${t.peminta ? ` · diminta ${t.peminta}` : ''}`, gaya(11, kata[1], { wordWrap: { width: lebarTeks - 14 } }));
    benda.push(judul, info);
    return { tinggi: judul.height + info.height + 7, benda };
  }

  blokRuang(r, lebar, pad, y0) {
    const benda = [];
    const nama = this.teks(pad + 6, y0 + 6, r.nama, gaya(14, '#f6e3b4', { fontStyle: 'bold' }));
    const lencana = this.teks(0, y0 + 8, `${r.sesi.length} sesi`, gaya(11, '#c9a45c'));
    lencana.setX(lebar - pad - lencana.width);
    benda.push(nama, lencana);
    let y = y0 + 6 + nama.height + 3;
    const baris = [];
    for (const s of r.sesi.sort((a, b) => a.mulai - b.mulai)) {
      baris.push({ teks: kalimatSesi(s), menunggu: s.status === 'waiting-permission' });
      const sub = kalimatSubagen(s.subagen);
      if (sub) baris.push({ teks: sub });
    }
    for (const b of baris.slice(0, 4)) {
      const t = this.teks(pad + 6, y, `• ${b.teks}`, gaya(12.5, b.menunggu ? '#ffd166' : '#e8e6ef', { wordWrap: { width: lebar - pad * 2 - 10 } }));
      benda.push(t);
      y += t.height + 2;
    }
    const waktu = this.teks(pad + 6, y + 1, `Kabar terakhir ${jamMenit(r.terakhir)} · klik untuk melihat`, gaya(11, '#9a97a8', { wordWrap: { width: lebar - pad * 2 - 10 } }));
    benda.push(waktu);
    y += waktu.height + 10;
    const tinggi = y - y0;

    const sorot = this.add.graphics();
    const lukis = (aktif) => {
      sorot.clear();
      if (aktif) sorot.fillStyle(0xffffff, 0.06).fillRoundedRect(6, y0 + 2, lebar - 12, tinggi - 4, 8);
      if (r.menunggu) sorot.fillStyle(0xffd166, 1).fillRect(pad - 4, y0 + 8, 3, tinggi - 16);
    };
    lukis(false);
    const garis = this.add.graphics().lineStyle(1, EMAS, 0.2).lineBetween(pad, y0 + tinggi - 1, lebar - pad, y0 + tinggi - 1);
    const zona = this.add.zone(0, y0, lebar, tinggi).setOrigin(0).setInteractive({ useHandCursor: true });
    zona.on('pointerover', () => lukis(true));
    zona.on('pointerout', () => lukis(false));
    zona.on('pointerup', () => window.__kantor && window.__kantor.fokus(r.id));
    return { tinggi, benda: [sorot, garis, ...benda, zona] };
  }
}
