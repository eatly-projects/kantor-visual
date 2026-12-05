// Papan kaca-emas di DALAM kanvas: tombol kamera + layar penuh, dan papan "Siapa sedang apa".
// Scene terpisah di atas kantor, jadi ukurannya tetap walau kamera kantor diperbesar, dan ikut layar penuh.
// Layar mendatar (desktop, tablet tidur, HP diputar): papan di kanan. Layar tegak (HP, tablet berdiri) atau sangat
// sempit: papan di bawah, bisa dilipat seperti laci. Papan terbuka sejak awal di semua layar (permintaan Lutfi 30 Nov:
// di HP tampil penuh seperti desktop, bukan laci tertutup kecil).

import Phaser from 'phaser';
import { toko } from '../lib/toko.js';
import { kalimatSesi, kalimatSubagen, jamMenit } from '../lib/kata.js';
import { kalimatKabar } from '../lib/obrolan.js';
import { labelTugas, labelChat, waktuJelas, lamaMenit, namaModel, urutkanTugas, JUDUL_LAIN } from '../lib/papan-tugas.js';

const EMAS = 0xc9a45c;
const KACA = 0x141a2b;
const DPR = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
const KUNCI_SIMPAN = 'kantor-papan-terbuka-2'; // kunci baru: pilihan lama (laci tertutup) tidak terbawa

// Tata letak papan menurut ukuran layar (dipakai juga untuk uji).
export function tataLetak(W, H) {
  const bawah = H > W * 1.1 || W < 520; // tegak atau sangat sempit: papan di bawah
  const lebar = bawah ? Math.min(W - 24, 560) : Math.min(340, Math.max(240, Math.round(W * 0.3)));
  const ringkas = W < 520 || H < 500; // HP (tegak atau diputar): tombol kamera dibuat ringkas supaya satu baris
  return { bawah, lebar, ringkas };
}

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
    // bawaan: papan terbuka di semua layar (HP juga), kecuali orangnya sendiri pernah melipatnya
    this.terbuka = simpan === null ? true : simpan;
    this.lapis = this.add.container(0, 0);
    this.gambar();
    this.tampilkanTips();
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
      tips: () => Boolean(this.tips), // petunjuk jahil masih tampil?
      // kotak semua teks yang terlihat + kotak papan (skrip/cek-papan.js memeriksa teks terpotong / tumpang tindih)
      kotakTeks: () => {
        const hasil = [];
        const telusur = (o) => {
          if (o.list) o.list.forEach(telusur);
          else if (o.type === 'Text' && o.visible && o.text) { const b = o.getBounds(); hasil.push({ teks: o.text.slice(0, 60), x: b.x, y: b.y, w: b.width, h: b.height }); }
        };
        this.lapis.list.forEach(telusur);
        return hasil;
      },
      kotakPapan: () => this.kotakPapan || null,
      gulir: (langkah) => { this.barisAtas = Math.max(0, (this.barisAtas || 0) + langkah); this.gambar(); },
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
    // layar tegak (HP, tablet berdiri) atau sangat sempit: papan di bawah; selain itu (termasuk HP diputar) di kanan
    const { bawah: sempit, lebar: lebarPanel, ringkas } = tataLetak(W, H);
    const bawahAlat = this.gambarAlat(12, 12, sempit ? W - 24 : W - lebarPanel - 36, ringkas);
    this.gambarPapan({ sempit, lebar: lebarPanel, W, H, bawahAlat });
    // T205: pil petunjuk jahil di tengah ruang bebas, tepat di bawah tombol kamera
    this.letakTips = { x: sempit ? W / 2 : (W - lebarPanel - 24) / 2, y: bawahAlat + 10, lebar: (sempit ? W : W - lebarPanel - 24) - 32 };
    this.aturTips();
  }

  // ---------- petunjuk jahil (T205) ----------
  // Muncul sekali per browser selama 9 detik: "Colek, tekan lama, atau tarik & lempar karakternya". Ketuk = tutup.
  tampilkanTips() {
    let sudah = false;
    try { sudah = localStorage.getItem('kantor-tips-jahil') === '1'; } catch { /* tidak apa-apa */ }
    if (sudah || new URLSearchParams(location.search).has('tanpaTips')) return;
    try { localStorage.setItem('kantor-tips-jahil', '1'); } catch { /* tidak apa-apa */ }
    const t = this.teks(0, 0, 'Coba colek karakternya berkali-kali, tekan lama, atau tarik lalu lempar!', gaya(12.5, '#1a1405', { align: 'center' }));
    const g = this.add.graphics();
    const zona = this.add.zone(0, 0, 10, 10).setOrigin(0).setInteractive({ useHandCursor: true });
    this.tips = this.add.container(0, 0, [g, t, zona]).setAlpha(0);
    this.tips.isi = { t, g, zona };
    zona.on('pointerup', () => this.tutupTips());
    this.aturTips();
    this.tweens.add({ targets: this.tips, alpha: 1, duration: 400, delay: 1200 });
    this.time.delayedCall(10500, () => this.tutupTips());
    // begitu karakter pertama disentuh, petunjuk minggir supaya tidak menutupi sapaan karakternya
    this.game.events.once('jahil-mulai', () => this.tutupTips());
  }

  aturTips() {
    if (!this.tips || !this.letakTips) return;
    const { t, g, zona } = this.tips.isi;
    const { x, y, lebar } = this.letakTips;
    t.setWordWrapWidth(Math.max(160, Math.min(420, lebar - 24)), true);
    const w = Math.ceil(t.width) + 24;
    const h = Math.ceil(t.height) + 14;
    g.clear().fillStyle(0xe8c987, 0.96).fillRoundedRect(0, 0, w, h, Math.min(16, h / 2));
    t.setPosition(12, 7);
    zona.setSize(w, h);
    this.tips.setPosition(Math.round(x - w / 2), Math.round(y));
  }

  tutupTips() {
    if (!this.tips) return;
    const c = this.tips;
    this.tips = null;
    this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => c.destroy() });
  }

  // ---------- tombol ----------
  tombol(x, y, label, aksi, utama = false, ringkas = false) {
    const t = this.teks(0, 0, label, gaya(ringkas ? 12.5 : 13, '#f3e6c8'));
    const h = ringkas ? 32 : 34;
    const w = Math.max(h, Math.ceil(t.width) + (ringkas ? 20 : 26)); // tombol "+" / "−" minimal sebesar kotak
    const r = h / 2;
    const g = this.add.graphics();
    const lukis = (sorot) => {
      g.clear();
      g.fillStyle(utama ? 0x3a2f18 : KACA, sorot ? 0.98 : 0.86).fillRoundedRect(0, 0, w, h, r);
      g.lineStyle(1.5, EMAS, sorot ? 1 : 0.7).strokeRoundedRect(0, 0, w, h, r);
    };
    lukis(false);
    t.setPosition(Math.round((w - t.width) / 2), Math.round((h - t.height) / 2));
    const zona = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zona.on('pointerover', () => { lukis(true); t.setColor('#ffffff'); });
    zona.on('pointerout', () => { lukis(false); t.setColor('#f3e6c8'); });
    zona.on('pointerup', aksi);
    const c = this.add.container(x, y, [g, t, zona]);
    this.lapis.add(c);
    this.posisiTombol[label] = { x: x + w / 2, y: y + h / 2 };
    return { w, h };
  }

  gambarAlat(x0, y0, ruang, ringkas = false) {
    const k = () => window.__kantor;
    // HP: label lebih pendek (tetap kata utuh) dan tombol perbesar/perkecil berupa "+" / "−" supaya muat satu baris
    const daftar = [
      [ringkas ? 'Seluruh lantai' : 'Lihat seluruh lantai', () => k() && k().lihatSemua()],
      ['Ruang Asisten', () => k() && k().fokus('asisten')],
      [ringkas ? '−' : '− Perkecil', () => k() && k().zoom(1 / 1.3)],
      [ringkas ? '+' : '+ Perbesar', () => k() && k().zoom(1.3)],
    ];
    // website online: tombol "Layar penuh" ada di bilah atas halaman (seluruh halaman yang dibuat penuh)
    if (this.scale.fullscreen.available && toko.mode !== 'web') {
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
      const ukur = this.teks(0, 0, label, gaya(ringkas ? 12.5 : 13, '#000'));
      const w = Math.max(ringkas ? 32 : 34, Math.ceil(ukur.width) + (ringkas ? 20 : 26));
      ukur.destroy();
      if (x > x0 && x + w > x0 + ruang) { x = x0; y += ringkas ? 38 : 42; }
      const b = this.tombol(x, y, label, aksi, utama, ringkas);
      x += b.w + 8;
      bawah = y + b.h;
    }
    return bawah;
  }

  // ---------- papan "Siapa sedang apa" ----------
  gambarPapan({ sempit, lebar, W, H, bawahAlat }) {
    const x = sempit ? Math.round((W - lebar) / 2) : W - lebar - 12;
    // tablet tegak: papan boleh sampai 60% tinggi layar kalau ada daftar tugas / chat (supaya lebih dari satu baris terlihat);
    // HP tegak: paling tinggi separuh layar, supaya adegan kantor dan papan sama-sama terlihat
    const pp = toko.papan || {};
    const adaDaftar = (pp.tugas || []).length > 0 || (pp.riset || []).length > 0 || (pp.percakapan || []).length > 0 || Boolean(pp.jeda?.aktif);
    const maksTinggi = sempit ? Math.round(H * (W < 600 ? (adaDaftar ? 0.5 : 0.45) : (adaDaftar ? 0.6 : 0.5))) : H - 24;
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

    // kepala papan (klik untuk lipat/buka; di layar sempit juga bisa ditarik ke atas/bawah seperti laci)
    // Website online (mode web) tidak punya sesi Claude, jadi judul + ringkasannya diambil dari daftar tugas.
    const web = toko.mode === 'web';
    const judul = this.teks(pad, 12, web ? 'Papan tugas' : 'Siapa sedang apa', gaya(15, '#f3dfb0', { fontFamily: 'Georgia, "Times New Roman", serif' }));
    const panah = this.teks(lebar - pad - 10, 12, sempit ? (this.terbuka ? '▾' : '▴') : (this.terbuka ? '▾' : '▸'), gaya(15, '#e8c987'));
    let ringkas = ruang.length ? `${ruang.length} ruangan aktif` : 'kosong';
    if (jumlahMenunggu) ringkas = `${jumlahMenunggu} menunggu izin · ${ringkas}`;
    if (web) {
      const t = pp.tugas || [];
      const n = (f) => t.filter(f).length;
      const bagianRingkas = [
        [n((x) => x.status === 'gagal' || x.status === 'belum_pasti'), 'gagal'],
        [n((x) => x.status === 'menunggu_izin'), 'menunggu izin'],
        [n((x) => x.status === 'berjalan' || x.status === 'dikerjakan_lutfi'), 'dikerjakan'],
        [n((x) => x.status === 'antri'), 'menunggu'],
      ].filter(([j]) => j).slice(0, 2).map(([j, k]) => `${j} ${k}`);
      ringkas = bagianRingkas.join(' · ') || 'tidak ada yang terbuka';
    }
    const teksRingkas = this.teks(0, 15, ringkas, gaya(12, jumlahMenunggu || (web && /gagal|izin/.test(ringkas)) ? '#ffd166' : '#b9b6c6'));
    teksRingkas.setX(Math.max(judul.x + judul.width + 10, lebar - pad - 22 - teksRingkas.width));
    if (judul.x + judul.width + 10 > lebar - pad - 22 - teksRingkas.width) teksRingkas.setVisible(this.terbuka ? false : lebar > 300);
    isi.push(judul, panah, teksRingkas);
    let y = 42;
    const zonaKepala = this.add.zone(0, 0, lebar, 42).setOrigin(0).setInteractive({ useHandCursor: true });
    // ketuk = buka/tutup; di layar sempit (laci bawah) tarik ke atas = buka, tarik ke bawah = tutup
    zonaKepala.on('pointerdown', (p) => {
      const y0 = p.y;
      this.input.once('pointerup', (q) => {
        const dy = q.y - y0;
        const baru = Math.abs(dy) < 20 || !sempit ? !this.terbuka : dy < 0;
        if (baru !== this.terbuka) { this.terbuka = baru; this.barisAtas = 0; tulisSimpan(baru); this.gambar(); }
      });
    });
    isi.push(zonaKepala);
    if (sempit) isi.push(this.add.graphics().fillStyle(EMAS, 0.7).fillRoundedRect(lebar / 2 - 18, 4, 36, 4, 2)); // pegangan laci

    const latar = this.add.graphics();
    if (this.terbuka) {
      // sambungan ke server
      const sambung = toko.sambungan;
      const warnaTitik = sambung === 'tersambung' ? 0x4fd1a5 : sambung === 'putus' ? 0xff6b6b : 0xb9b6c6;
      const titik = this.add.graphics().fillStyle(warnaTitik, 1).fillCircle(pad + 4, y + 8, 4);
      const web = toko.mode === 'web';
      const kata = web
        ? (sambung === 'tersambung' ? 'Tersambung ke papan online' : sambung === 'putus' ? 'Kantor sedang mati atau sambungan terputus' : 'Menyambung ke papan online…')
        : sambung === 'tersambung' ? 'Tersambung ke server kantor' : sambung === 'putus' ? 'Server kantor belum jalan (npm run server)' : 'Menyambung ke server kantor…';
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
      const adaTugas = (papan.tugas || []).length > 0 || (papan.riset || []).length > 0 || (papan.percakapan || []).length > 0 || Boolean(papan.jeda?.aktif);
      // Kalau ada daftar tugas, bagian "Siapa sedang apa" dibatasi supaya daftar tugas tetap kelihatan.
      const batasSesi = adaTugas ? Math.round(maksTinggi * 0.45) : maksTinggi - 30;
      if (!ruang.length && !web) {
        const kataKosong = toko.mode === 'web'
          ? 'Ruangan yang menyala sedang dipakai project aktif. Daftar tugas ada di bawah.'
          : adaTugas ? 'Belum ada sesi Claude yang jalan.' : 'Semua ruangan sedang kosong. Untuk mencoba, ketik npm run simulasi di terminal.';
        const kosong = this.teks(pad, y, kataKosong, gaya(13, '#e8e6ef', { wordWrap: { width: lebar - pad * 2 } }));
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
      if (adaTugas || web) y = this.gambarTugas({ isi, papan, lebar, pad, y, maksTinggi });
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
    this.kotakPapan = { x, y: yPapan, w: lebar, h: tinggi };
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
  // Urutan (permintaan Lutfi 30 Nov 2026, menggantikan aturan 27 Nov):
  //   Sedang dikerjakan (menunggu izin, dicoba ulang, berjalan, dikerjakan Lutfi) → Chat WhatsApp yang sedang
  //   ditangani → Riset internet → tugas lainnya (gagal, menunggu, berhasil, ...) dari yang paling baru.
  gambarTugas({ isi, papan, lebar, pad, y, maksTinggi }) {
    const tugas = papan.tugas || [];
    const chat = papan.percakapan || [];
    const riset = papan.riset || [];
    // aturan urut bersama (src/lib/papan-tugas.js); yang sudah berakhir dibatasi 14 supaya papan tidak kepanjangan
    const per = urutkanTugas(tugas, { maksSelesai: 14 });
    const jumlahGagal = tugas.filter((t) => t.status === 'gagal' || t.status === 'belum_pasti').length;
    const jumlahAntri = tugas.filter((t) => t.status === 'antri').length;
    const izin = per.jalan.filter((t) => t.status === 'menunggu_izin').length;

    // kepala bagian
    isi.push(this.add.graphics().lineStyle(1, EMAS, 0.35).lineBetween(pad, y, lebar - pad, y));
    y += 10;
    const judul = this.teks(pad, y, 'Daftar tugas', gaya(15, '#f3dfb0', { fontFamily: 'Georgia, "Times New Roman", serif' }));
    const bagian = [];
    if (jumlahGagal) bagian.push(`${jumlahGagal} gagal`);
    if (izin) bagian.push(`${izin} menunggu izin`);
    if (per.jalan.length - izin) bagian.push(`${per.jalan.length - izin} dikerjakan`);
    if (jumlahAntri) bagian.push(`${jumlahAntri} menunggu`);
    if (chat.length) bagian.push(`${chat.length} chat`);
    const warnaRing = jumlahGagal ? '#ff9a9a' : izin ? '#ffd166' : '#b9b6c6';
    // angka dan katanya tidak boleh terpisah baris ("5" di ujung, "chat" di baris berikut): spasi tak terputus
    const ring = this.teks(0, y + 3, bagian.map((b) => b.replace(/ /g, ' ')).join(' · ') || 'tidak ada yang terbuka', gaya(11.5, warnaRing, { wordWrap: { width: lebar - pad * 2, useAdvancedWrap: true } }));
    ring.setX(Math.max(judul.x + judul.width + 10, lebar - pad - ring.width));
    if (ring.x + ring.width > lebar - pad + 1) { ring.setPosition(pad, y + judul.height + 2); y += ring.height + 2; }
    isi.push(judul, ring);
    y += judul.height + 8;

    // banner kecil kalau Kimpul sedang istirahat (jeda otomatis saat tenaga 5 jam hampir habis)
    if (papan.jeda?.aktif) {
      const pulih = papan.jeda.perkiraanPulih;
      // layar sempit (HP): kalimat pendek supaya daftar di bawahnya tetap kelihatan
      const kata = lebar < 420
        ? `Kimpul sedang istirahat. ${pulih ? `Lanjut sekitar ${waktuJelas(pulih)}.` : 'Lanjut sendiri setelah pulih.'}`
        : `Kimpul sedang istirahat sebentar (tenaga 5 jam hampir habis). ${pulih ? `Perkiraan lanjut ${waktuJelas(pulih)}.` : 'Lanjut sendiri setelah pulih.'} Pekerjaan yang dijeda dilanjutkan otomatis.`;
      const tb = this.teks(pad + 10, y + 7, kata, gaya(11.5, '#e3d6ff', { wordWrap: { width: lebar - pad * 2 - 20, useAdvancedWrap: true } }));
      const kotak = this.add.graphics().fillStyle(0xb48cff, 0.16).fillRoundedRect(pad, y, lebar - pad * 2, tb.height + 14, 8)
        .lineStyle(1, 0xb48cff, 0.8).strokeRoundedRect(pad, y, lebar - pad * 2, tb.height + 14, 8);
      isi.push(kotak, tb);
      y += tb.height + 22;
    }

    const baris = [];
    const bagianDaftar = (judulBagian, daftar, jenis, warna) => {
      if (!daftar.length) return;
      baris.push({ jenis: 'kepala', teks: `${judulBagian} (${daftar.length})`, warna });
      for (const x of daftar) baris.push(jenis === 'tugas' ? { jenis, t: x } : jenis === 'chat' ? { jenis, c: x } : { jenis, r: x });
    };
    bagianDaftar('Sedang dikerjakan', per.jalan, 'tugas');
    bagianDaftar('Chat WhatsApp yang sedang ditangani', chat, 'chat');
    bagianDaftar('Riset internet', riset, 'riset');
    bagianDaftar(JUDUL_LAIN, per.lain, 'tugas');
    if (!baris.length) baris.push({ jenis: 'kosong' });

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
    const tampakRuang = []; // baris yang terlihat + ruangan project-nya (klik baris = kamera ke ruangan itu)
    objek.forEach((o, i) => {
      const tampak = i >= this.barisAtas && yIsi + o.tinggi <= tinggiLihat + 1;
      for (const b of o.benda) {
        if (!tampak) { b.destroy(); continue; }
        b.setY(b.y + y + yIsi);
        isi.push(b);
      }
      if (tampak && o.ruang) tampakRuang.push({ atas: y + yIsi, bawah: y + yIsi + o.tinggi, ruang: o.ruang });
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
    zona.on('pointerdown', (p) => { this.tarikY = p.y; this.tarikDigeser = false; });
    zona.on('pointermove', (p) => {
      if (!p.isDown || this.tarikY == null) return;
      const d = this.tarikY - p.y;
      if (Math.abs(d) >= 28) { this.tarikY = p.y; this.tarikDigeser = true; geser(d > 0 ? 1 : -1); }
    });
    zona.on('pointerup', (p) => {
      // ketuk/klik (bukan geser) pada tugas project: kamera pindah ke ruangan project itu
      const ketuk = this.tarikY != null && !this.tarikDigeser;
      this.tarikY = null;
      if (!ketuk) return;
      const lokal = p.y - (zona.parentContainer ? zona.parentContainer.y : 0);
      const kena = tampakRuang.find((r) => lokal >= r.atas && lokal < r.bawah);
      if (kena && window.__kantor) window.__kantor.fokus(kena.ruang);
    });
    isi.unshift(zona); // di bawah baris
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

  // Label status berwarna (kapsul kecil). Hasil: { benda, w, h }
  pil(x, y, label) {
    const t = this.teks(x + 7, y + 2, label.teks, gaya(10.5, label.warnaTeks, { fontStyle: 'bold' }));
    const w = Math.ceil(t.width) + 14;
    const h = Math.ceil(t.height) + 4;
    const r = Math.min(9, h / 2);
    const g = this.add.graphics().fillStyle(label.warna, 0.2).fillRoundedRect(x, y, w, h, r).lineStyle(1, label.warna, 0.85).strokeRoundedRect(x, y, w, h, r);
    return { benda: [g, t], w, h };
  }

  // Baris pertama tiap tugas/chat: label status + keterangan waktu. Waktu pindah ke bawah label kalau tidak muat.
  kepalaBaris(x0, lebarTeks, label, waktu, benda) {
    const p = this.pil(x0, 0, label);
    benda.push(...p.benda);
    if (!waktu) return p.h + 4;
    const tw = this.teks(0, 0, waktu, gaya(11, '#a9a6b8', { wordWrap: { width: lebarTeks - 6, useAdvancedWrap: true } }));
    benda.push(tw);
    if (p.w + 8 + tw.width <= lebarTeks - 4) { tw.setPosition(x0 + p.w + 8, Math.round((p.h - tw.height) / 2)); return p.h + 4; }
    tw.setPosition(x0, p.h + 2);
    return p.h + 2 + tw.height + 3;
  }

  barisTugas(b, pad, lebarTeks) {
    const benda = [];
    const x0 = pad + 4;
    const bungkus = (ukuran, warna, ekstra = {}) => gaya(ukuran, warna, { wordWrap: { width: lebarTeks - 6, useAdvancedWrap: true }, ...ekstra });
    const garisBawah = (tinggi) => benda.push(this.add.graphics().lineStyle(1, EMAS, 0.12).lineBetween(x0, tinggi - 1, x0 + lebarTeks - 4, tinggi - 1));
    if (b.jenis === 'kosong') {
      const t = this.teks(x0, 2, 'Tidak ada pekerjaan yang sedang berjalan.', bungkus(12, '#b9b6c6'));
      benda.push(t);
      return { tinggi: t.height + 8, benda };
    }
    if (b.jenis === 'kepala') {
      const t = this.teks(pad + 2, 6, b.teks, bungkus(12.5, b.warna || '#f6e3b4', { fontStyle: 'bold' }));
      benda.push(t);
      return { tinggi: t.height + 10, benda };
    }
    if (b.jenis === 'riset') {
      const r = b.r;
      const label = r.dijeda ? { teks: 'Dijeda', warna: 0xb48cff, warnaTeks: '#d2bbff' }
        : r.status === 'antri' ? { teks: 'Menunggu', warna: 0x8f9bb3, warnaTeks: '#c3cad8' } : { teks: 'Sedang mencari', warna: 0x4fd1c5, warnaTeks: '#7fe6dc' };
      let y = this.kepalaBaris(x0, lebarTeks, label, r.sejak && r.status !== 'antri' ? `sejak ${waktuJelas(r.sejak)}` : '', benda);
      const t = this.teks(x0, y, `Untuk ${r.untuk}: ${r.permintaan}`, bungkus(12, '#ece9f4'));
      benda.push(t);
      y += t.height + 8;
      garisBawah(y);
      return { tinggi: y, benda };
    }
    if (b.jenis === 'chat') {
      const c = b.c;
      const label = labelChat(c);
      let y = this.kepalaBaris(x0, lebarTeks, label, c.sejak ? `pesan masuk ${waktuJelas(c.sejak)}` : '', benda);
      const siapa = `${c.siapa}${c.grup ? ` di grup ${c.grup}` : ''}${c.jumlahPesan > 1 ? ` · ${c.jumlahPesan} pesan` : ''}`;
      const ts = this.teks(x0, y, siapa, bungkus(12, '#ece9f4', { fontStyle: 'bold' }));
      benda.push(ts);
      y += ts.height + 1;
      if (c.potongan) {
        const tp = this.teks(x0, y, `“${c.potongan}”`, bungkus(11, '#b9b6c6', { fontStyle: 'italic' }));
        benda.push(tp);
        y += tp.height + 1;
      }
      let ket = '';
      if (c.keadaan === 'dipikirkan') ket = `${c.model ? `dipikirkan dengan model ${namaModel(c.model)}` : 'sedang dipikirkan'}${c.keadaanSejak ? ` · sudah ${lamaMenit(c.keadaanSejak)}` : ''}`;
      // jam ditulis sendiri dari angka waktunya (tanpa singkatan bulan), kalimat dari Asisten dipakai kalau tidak ada
      else if (c.keadaan === 'dijeda' && c.lanjutSekitar) ket = `dijeda karena Kimpul istirahat, dilanjutkan sekitar ${waktuJelas(c.lanjutSekitar)}`;
      else if (c.keadaan === 'dicoba_lagi' && c.cobaLagi) ket = `belum berhasil dipikirkan, dicoba lagi ${waktuJelas(c.cobaLagi)}`;
      else if (['dijeda', 'menunggu_jam_kerja', 'dicoba_lagi', 'mengetik', 'menulis_balasan'].includes(c.keadaan)) ket = c.keterangan;
      else if (c.keadaan === 'menunggu_lutfi' && c.keterangan) ket = c.keterangan;
      if (ket) {
        const tk = this.teks(x0, y, ket, bungkus(11, label.warnaTeks));
        benda.push(tk);
        y += tk.height + 1;
      }
      y += 7;
      garisBawah(y);
      return { tinggi: y, benda };
    }
    const t = b.t;
    const label = labelTugas(t);
    const akhir = ['selesai', 'gagal', 'belum_pasti', 'setengah', 'batal', 'berhenti'].includes(t.status);
    const waktu = akhir ? (t.selesai ? waktuJelas(t.selesai) : '')
      : t.status === 'berjalan' && t.sejak ? `sejak ${waktuJelas(t.sejak)} · ${lamaMenit(t.sejak)}`
        : t.sejak ? `masuk ${waktuJelas(t.sejak)}` : '';
    let y = this.kepalaBaris(x0, lebarTeks, label, waktu, benda);
    const judul = this.teks(x0, y, `${t.id ? `${t.id} · ` : ''}${t.judul}`, bungkus(12, '#ece9f4'));
    benda.push(judul);
    y += judul.height + 1;
    const ruang = t.ruangan && t.ruangan !== 'lain' ? t.ruangan : '';
    const siapa = [
      ruang && t.namaRuangan ? t.namaRuangan : '',
      t.pelaksana ? `dikerjakan ${t.pelaksana}` : '',
      t.peminta && t.jenis !== 'balasan' ? `diminta ${t.peminta}` : '',
    ].filter(Boolean).join(' · ');
    if (siapa) {
      const ti = this.teks(x0, y, siapa, bungkus(11, '#a9a6b8'));
      benda.push(ti);
      y += ti.height + 1;
    }
    let ket = t.keterangan || '';
    if (!ket && t.status === 'menunggu_izin' && t.kode) ket = `menunggu izin Lutfi (bales "izin ${t.kode}")`;
    if (ket) {
      const tk = this.teks(x0, y, ket, bungkus(11, label.warnaTeks));
      benda.push(tk);
      y += tk.height + 1;
    }
    y += 7;
    garisBawah(y);
    return { tinggi: y, benda, ruang };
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
