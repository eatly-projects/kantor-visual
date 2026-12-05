// Lantai kantor: lobi + bar kopi + lounge, satu ruangan per project (7 meja), dan Lantai Atas untuk Asisten Pribadi.
// Tim tiap ruangan bergerak sesuai status sesi Claude Code (lihat aturan peran di server/kejadian.js).

import Phaser from 'phaser';
import EasyStar from 'easystarjs';
import { TILE, FRAME_PER_ORANG, ARAH, FRAME, IKON, TIM } from '../ukuran.js';
import { Karakter } from '../lib/karakter.js';
import { Kamera } from '../lib/kamera.js';
import { toko } from '../lib/toko.js';
import { GelembungBicara } from '../lib/gelembungBicara.js';
import { Jahil } from '../lib/jahil.js';
import { kalimatKarakter, kalimatNotulen, pilih } from '../lib/obrolan.js';
import { tugasTerbuka, statusRuangan, notulenRuangan } from '../lib/papan-tugas.js';

// benda yang bisa diklik untuk kalimat lucu: nama gambar -> kolam kalimat
const BENDA_BICARA = {
  'bar-kiri': 'bar', 'bar-tengah': 'bar', 'bar-kanan': 'bar', 'mesin-kopi': 'bar',
  'papan-tulis': 'papan', akuarium: 'akuarium', 'air-mancur': 'air-mancur',
};

const PRIORITAS = { 'waiting-permission': 7, typing: 6, testing: 6, planning: 5, reading: 4, thinking: 3, done: 2, idle: 1 };
// Status tugas di papan Asisten yang membuat ruangan menyala: lihat tugasTerbuka di src/lib/papan-tugas.js
// (berjalan termasuk "dicoba ulang", antri termasuk "dijeda", menunggu izin, dikerjakan Lutfi).
const PENGEMBARA_MAKS = 3;

function propti(o, nama, bawaan) {
  const p = (o.properties || []).find((x) => x.name === nama);
  return p ? p.value : bawaan;
}

// Suasana menurut jam: warna pengali seluruh lantai, kekuatan lampu, jendela malam.
export function faseWaktu(jam) {
  if (jam >= 6 && jam < 10) return { nama: 'pagi', warna: 0xfff3e2, lampu: 0.45, malam: false };
  if (jam >= 10 && jam < 15) return { nama: 'siang', warna: null, lampu: 0.35, malam: false };
  if (jam >= 15 && jam < 18) return { nama: 'sore', warna: 0xffdcb4, lampu: 0.7, malam: false };
  return { nama: 'malam', warna: 0x8890c4, lampu: 1, malam: true };
}

export class KantorScene extends Phaser.Scene {
  constructor() {
    super('kantor');
  }

  preload() {
    this.load.tilemapTiledJSON('lantai', 'aset/lantai-kantor.json');
    this.load.image('tileset-mewah', 'aset/tileset-mewah.png');
    this.load.spritesheet('karakter', 'aset/karakter.png', { frameWidth: 16, frameHeight: 32 });
    this.load.spritesheet('ikon', 'aset/ikon.png', { frameWidth: 16, frameHeight: 16 });
    this.load.atlas('perabot', 'aset/perabot.png', 'aset/perabot.json');
    this.load.json('indeks-karakter', 'aset/karakter.json');
  }

  create() {
    const url = new URLSearchParams(location.search);
    const jamUji = Number(url.get('jam'));
    this.fase = faseWaktu(Number.isFinite(jamUji) && url.has('jam') ? jamUji : new Date().getHours());
    this.efek = url.get('efek') !== '0';
    this.indeks = this.cache.json.get('indeks-karakter');

    const peta = this.make.tilemap({ key: 'lantai' });
    this.peta = peta;
    const tileset = peta.addTilesetImage('kantor-mewah', 'tileset-mewah');
    this.lapisLantai = peta.createLayer('Lantai', tileset, 0, 0).setDepth(-100);
    this.lapisDinding = peta.createLayer('Dinding', tileset, 0, 0).setDepth(-50);
    this.lebar = peta.widthInPixels;
    this.tinggi = peta.heightInPixels;
    if (this.fase.malam) this.tukarJendelaMalam();

    this.bicara = new GelembungBicara(this);
    this.taruhPerabot();
    this.buatGrid();
    this.bacaTitik();
    this.buatAnimasi();
    this.buatLabel();
    this.buatSuasana();

    // T205: colek, tarik & lempar karakter (didaftarkan sebelum kamera supaya sentuhan di karakter tidak menggeser kamera)
    this.jahil = new Jahil(this);
    this.kamera = new Kamera(this, { lebar: this.lebar, tinggi: this.tinggi, saatKetuk: (x, y) => this.ketuk(x, y), sibuk: (p) => this.jahil.sibuk(p) });
    this.kamera.lihatSemua(false);

    // Asisten Pribadi selalu ada di Lantai Atas
    const kursiAsisten = this.titikAsisten.kursi;
    this.asisten = new Karakter(this, { lembar: this.indeks.asisten[0], nama: 'Asisten Pribadi', peran: 'asisten', tx: kursiAsisten.tx, ty: kursiAsisten.ty });
    this.asisten.jalanKe([], { jenis: 'kursi', ...kursiAsisten, posisi: 'kursi' });
    this.pasangKlik(this.asisten);
    // T174: satu karakter Notulen di tiap ruangan (juga Ruang Asisten), selalu ada; diklik = notulen terbaru project itu.
    this.buatNotulen();

    this.tim = new Map(); // id ruang -> { anggota: Map, penugasan: Map, aktif }
    this.tamu = new Set(); // karakter sementara (misalnya Manajer Proyek yang keluar menerima tugas)
    this.misiAntre = [];
    toko.dengar((p) => {
      if (p && p.jenis === 'asisten') this.terimaKabar(p.kabar);
      else this.samakan();
    });
    this.samakan();
    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.aturJalanJalan() });

    window.__kantor = {
      siap: true,
      fase: this.fase.nama,
      karakter: () => this.semuaKarakter().map((k) => ({
        nama: k.nama, ruang: k.ruang || 'asisten', peran: k.peran, status: k.status, x: Math.round(k.x), y: Math.round(k.y),
        anim: k.sprite.anims.currentAnim ? k.sprite.anims.currentAnim.key : null, berjalan: k.berjalan(), tujuan: k.tujuan ? k.tujuan.jenis : null,
        ikon: k.ikon.visible ? Number(k.ikon.frame.name) : null, misi: Boolean(k.misi),
        jahil: k.jahil || null, tx: k.tx, ty: k.ty, kursi: k.tujuan ? `${k.tujuan.tx},${k.tujuan.ty}` : null,
      })),
      // T205: keadaan jahil (jumlah colek / lempar, yang melayang) + colek lewat kode untuk tes otomatis
      jahil: () => this.jahil.keadaan(),
      colek: (ruang, peran) => {
        const k = this.semuaKarakter().find((x) => (ruang === 'asisten' ? x === this.asisten : x.ruang === ruang) && (!peran || x.peran === peran) && x.sprite.visible);
        if (!k) return null;
        this.jahil.colek(k);
        return { nama: k.nama, jahil: k.jahil || null, n: k.colek ? k.colek.n : 0 };
      },
      celetuk: () => this.jahil.celetuk.daftar.filter((c) => c.hidup).map((c) => c.t.text),
      kamera: () => { const c = this.cameras.main; return { x: Math.round(c.scrollX), y: Math.round(c.scrollY), zoom: c.zoom }; },
      // posisi layar (kepala) satu karakter tertentu, juga saat berjalan
      layar: (ruang, nama) => {
        const k = this.semuaKarakter().find((x) => (ruang === 'asisten' ? x === this.asisten : x.ruang === ruang) && x.nama === nama);
        if (!k) return null;
        const cam = this.cameras.main;
        const p = k.kepala();
        return { x: (p.x - cam.worldView.x) * cam.zoom + cam.x, y: (p.y + 12 - cam.worldView.y) * cam.zoom + cam.y, jahil: k.jahil || null, berjalan: k.berjalan(), tx: k.tx, ty: k.ty, tujuan: k.tujuan ? `${k.tujuan.jenis}:${k.tujuan.tx},${k.tujuan.ty}` : null };
      },
      fokus: (id) => this.fokusRuang(id),
      lihatSemua: () => this.kamera.lihatSemua(),
      // dipanggil papan HUD saat ukurannya berubah: kalau sedang melihat seluruh lantai, atur ulang
      tataUlang: () => { if (this.kamera.modeSemua) this.kamera.lihatSemua(false); },
      zoom: (f) => this.kamera.tombolZoom(f),
      ruang: () => [...this.daerah.values()].map((d) => ({ id: d.id, nama: d.nama, jenis: d.jenis })),
      // untuk tes otomatis: posisi orang di layar (untuk gerakan mouse sungguhan) dan isi gelembung bicara
      posisiLayar: (ruang, peran) => {
        const k = this.semuaKarakter().find((x) => (ruang === 'asisten' ? x === this.asisten : x.ruang === ruang) && (!peran || x.peran === peran) && x.sprite.visible && !x.berjalan());
        if (!k) return null;
        const cam = this.cameras.main;
        const p = k.kepala();
        return { nama: k.nama, x: (p.x - cam.worldView.x) * cam.zoom + cam.x, y: (p.y + 14 - cam.worldView.y) * cam.zoom + cam.y };
      },
      gelembung: () => (this.bicara.wadah.visible ? this.bicara.t.text : null),
      // untuk tes otomatis: sapa orang pertama di sebuah ruangan, kembalikan kalimatnya
      sapa: (ruang, peran) => {
        const k = this.semuaKarakter().find((x) => (ruang === 'asisten' ? x === this.asisten : x.ruang === ruang) && (!peran || x.peran === peran) && x.sprite.visible);
        if (!k) return null;
        this.sapa(k);
        return k.nama;
      },
    };
  }

  // ---------- pembangunan lantai ----------
  tukarJendelaMalam() {
    const pasangan = JSON.parse(propti(this.peta, 'tukarMalam', '[]'));
    for (const [siang, malam] of pasangan) this.lapisDinding.replaceByIndex(siang, malam);
  }

  taruhPerabot() {
    this.halangPerabot = [];
    this.biayaPerabot = [];
    const lapis = this.peta.getObjectLayer('Perabot');
    for (const o of lapis ? lapis.objects : []) {
      const tapak = [propti(o, 'tapakX'), propti(o, 'tapakY'), propti(o, 'tapakW', 1), propti(o, 'tapakH', 1)];
      if (propti(o, 'halang', false)) this.halangPerabot.push(tapak);
      if (propti(o, 'biaya')) this.biayaPerabot.push(tapak);
      if (o.visible === false || propti(o, 'tak_terlihat', false)) continue;
      const img = this.add.image(o.x, o.y + o.height, 'perabot', o.name).setOrigin(0, 1);
      if (propti(o, 'balik', false)) img.setFlipX(true);
      const dasar = o.y + o.height;
      img.setDepth(propti(o, 'atas', false) ? dasar + 19 : dasar + propti(o, 'kedalaman', 0));
      const kolam = BENDA_BICARA[o.name];
      if (kolam) {
        img.setInteractive({ useHandCursor: true });
        img.on('pointerup', () => {
          if (this.kamera.sedangSeret()) return;
          const ruang = [...this.daerah.values()].find((d) => d.jenis === 'proyek' && o.x >= d.x && o.x < d.x + d.width && o.y >= d.y && o.y < d.y + d.height);
          this.bicara.tampil(pilih(kolam, { ruang: ruang ? ruang.nama : 'kantor' }), () => ({ x: o.x + o.width / 2, y: o.y + 2 }), null, 4200);
        });
      }
    }
  }

  // ---------- sapaan saat orang diklik ----------
  // T205: ketuk = colek (colekan pertama = sapaan seperti dulu), tekan lama = gelitik, tarik = angkat & lempar
  pasangKlik(k) {
    this.jahil.pasang(k);
  }

  // selesai dijahili (dilempar / jatuh): kembali ke tempat yang benar menurut status kerja nyata
  pulangkan(k) {
    k.jalur = [];
    k.tujuan = null;
    if (k.pergi) {
      const titik = this.ruangTitik.get(k.ruang);
      if (titik && titik.pintu) this.berjalanKe(k, { jenis: 'pintu', ...titik.pintu, posisi: 'berdiri' });
      return;
    }
    if (k.peran === 'notulen') {
      const t = this.titikNotulen.get(k.ruang);
      if (t) this.berjalanKe(k, { jenis: 'notulen', ...t, posisi: 'berdiri' });
      return;
    }
    if (k.istirahat) {
      k.istirahat = null;
      if (k.ikonTambahan === IKON.kopi) k.ikonTambahan = null;
    }
    this.samakan();
  }

  async sapa(k) {
    const namaRuang = k.ruang && this.daerah.get(k.ruang) ? this.daerah.get(k.ruang).nama : 'Lantai Atas';
    if (k.peran === 'notulen') {
      const teks = kalimatNotulen(notulenRuangan(toko.papan).get(k.ruang), namaRuang);
      this.bicara.tampil(teks, () => (k.sprite.active && k.sprite.visible ? k.kepala() : null), `Notulen · ${namaRuang}`, 11000);
      return;
    }
    const antrean = k === this.asisten ? await this.ambilAntrean() : null;
    const judul = k === this.asisten ? 'Asisten Pribadi' : `${k.nama} · ${namaRuang}`;
    const kabar = k === this.asisten ? toko.kabarAsisten : null;
    this.bicara.tampil(kalimatKarakter(k, namaRuang, antrean, kabar), () => (k.sprite.active && k.sprite.visible ? k.kepala() : null), judul);
  }

  // Ringkasan antrean Asisten (hanya angka) dari server kantor; diam-diam null kalau tidak ada.
  async ambilAntrean() {
    if (toko.mode === 'web') return null; // website online: tidak ada server kantor di laptop penonton
    if (this.cacheAntrean && Date.now() - this.cacheAntrean.waktu < 10000) return this.cacheAntrean.data;
    try {
      const henti = new AbortController();
      const jeda = setTimeout(() => henti.abort(), 1500);
      const r = await fetch(`http://${location.hostname || 'localhost'}:4195/asisten`, { signal: henti.signal });
      clearTimeout(jeda);
      if (!r.ok) return null;
      const data = await r.json();
      this.cacheAntrean = { waktu: Date.now(), data };
      return data;
    } catch {
      return null;
    }
  }

  buatGrid() {
    const W = this.peta.width;
    const H = this.peta.height;
    this.grid = [];
    for (let y = 0; y < H; y++) {
      const baris = [];
      for (let x = 0; x < W; x++) {
        const lantai = this.lapisLantai.getTileAt(x, y);
        const dinding = this.lapisDinding.getTileAt(x, y);
        const halang = !lantai || (dinding && dinding.properties && dinding.properties.menghalangi);
        baris.push(halang ? 1 : 0);
      }
      this.grid.push(baris);
    }
    // T205: dinding saja (tanpa perabot), untuk karakter yang dilempar: memantul di dinding, melayang di atas meja
    this.gridDinding = this.grid.map((b) => b.slice());
    const tandai = (daftar, nilai) => {
      for (const [x0, y0, w, h] of daftar) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (this.grid[y] && this.grid[y][x] !== undefined && this.grid[y][x] !== 1) this.grid[y][x] = nilai;
    };
    tandai(this.biayaPerabot, 2);
    tandai(this.halangPerabot, 1);
    this.easystar = new EasyStar.js();
    this.easystar.setGrid(this.grid);
    this.easystar.setAcceptableTiles([0, 2]);
    this.easystar.setTileCost(2, 8);
    this.easystar.enableSync();
  }

  bacaTitik() {
    this.ruangTitik = new Map(); // id -> { kursi: {kunci: titik}, papan, pintu }
    this.titikNotulen = new Map(); // id ruang (termasuk 'asisten') -> titik berdiri karakter Notulen
    this.tempatRehat = [];
    this.titikAsisten = { kursi: null, santai: [] };
    this.titikLift = { atas: null, lobi: null };
    const keTitik = (o) => ({ nama: o.name, tx: Math.floor(o.x / TILE), ty: Math.floor(o.y / TILE), hadap: propti(o, 'hadap', 'bawah') });
    const ambil = (id) => {
      if (!this.ruangTitik.has(id)) this.ruangTitik.set(id, { kursi: {}, papan: null, pintu: null });
      return this.ruangTitik.get(id);
    };
    for (const o of this.peta.getObjectLayer('Titik').objects) {
      const t = keTitik(o);
      const jenis = o.type;
      const ruang = propti(o, 'ruang');
      if (jenis === 'kursi') ambil(ruang).kursi[`${propti(o, 'peran')}-${propti(o, 'urut')}`] = t;
      else if (jenis === 'papan') ambil(ruang).papan = t;
      else if (jenis === 'pintu') ambil(ruang).pintu = t;
      else if (jenis === 'pintu-dalam') ambil(ruang).pintuDalam = t;
      else if (jenis === 'notulen') this.titikNotulen.set(ruang, t); // T174: tempat berdiri karakter Notulen
      else if (jenis === 'lift') this.titikLift[o.name === 'lift-atas' ? 'atas' : 'lobi'] = t;
      else if (jenis === 'bar' || jenis === 'santai') this.tempatRehat.push({ ...t, jenis, posisi: jenis === 'bar' || t.hadap === 'atas' ? 'belakang' : 'sofa' });
      else if (jenis === 'asisten') this.titikAsisten.kursi = t;
      else if (jenis === 'asisten-santai') this.titikAsisten.santai.push({ ...t, posisi: o.name === 'asisten-sofa' ? 'sofa' : 'berdiri' });
    }
    this.daerah = new Map();
    for (const o of this.peta.getObjectLayer('Daerah').objects) {
      this.daerah.set(o.name, { id: o.name, nama: propti(o, 'nama'), jenis: propti(o, 'jenis'), x: o.x, y: o.y, width: o.width, height: o.height });
    }
  }

  buatAnimasi() {
    const total = this.textures.get('karakter').frameTotal - 1;
    const jumlahOrang = Math.floor(total / FRAME_PER_ORANG);
    for (let s = 0; s < jumlahOrang; s++) {
      const b = s * FRAME_PER_ORANG;
      const f = (baris, daftar) => daftar.map((n) => ({ key: 'karakter', frame: b + ARAH[baris] * 8 + n }));
      for (const arah of ['bawah', 'atas', 'kanan']) {
        this.anims.create({ key: `jalan-${arah}-${s}`, frames: f(arah, FRAME.jalan), frameRate: 7, repeat: -1 });
        this.anims.create({ key: `diam-${arah}-${s}`, frames: f(arah, [FRAME.diam]), frameRate: 1, repeat: -1 });
      }
      this.anims.create({ key: `ketik-${s}`, frames: f('bawah', FRAME.ketik), frameRate: 6, repeat: -1 });
      this.anims.create({ key: `baca-${s}`, frames: f('bawah', FRAME.baca), frameRate: 1.5, repeat: -1 });
      this.anims.create({ key: `duduk-${s}`, frames: f('bawah', [FRAME.duduk]), frameRate: 1, repeat: -1 });
      this.anims.create({ key: `duduk-atas-${s}`, frames: f('atas', [FRAME.duduk]), frameRate: 1, repeat: -1 });
    }
  }

  buatLabel() {
    this.label = [];
    const daftar = JSON.parse(propti(this.peta, 'label', '[]'));
    for (const l of daftar) {
      const ruang = l.jenis === 'ruang';
      const t = this.add.text(l.x, l.y, l.teks, {
        fontFamily: ruang ? 'Georgia, "Times New Roman", serif' : 'system-ui, Segoe UI, sans-serif',
        fontSize: ruang ? '15px' : '11px',
        color: ruang ? '#c9c6d3' : '#5b5466',
        backgroundColor: ruang ? 'rgba(18, 20, 30, 0.88)' : 'rgba(255, 255, 255, 0.85)',
        padding: ruang ? { x: 9, y: 4 } : { x: 6, y: 2 },
        resolution: 2,
      }).setOrigin(0.5, ruang ? 1 : 0.5).setDepth(ruang ? 9500 : 9400);
      this.label.push({ t, ruang: l.ruang, jenis: l.jenis, lebarAsli: t.width });
    }
    // semua nama ruangan project memakai ukuran yang sama (diatur oleh nama terpanjang)
    this.lebarLabelMaks = Math.max(1, ...this.label.filter((l) => l.jenis === 'ruang' && l.ruang !== 'asisten').map((l) => l.lebarAsli));
  }

  buatSuasana() {
    // warna suasana (pagi/sore/malam) mengalikan seluruh lantai
    if (this.fase.warna != null) {
      this.add.rectangle(-200, -200, this.lebar + 400, this.tinggi + 400, this.fase.warna).setOrigin(0).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(8500);
    }
    // ruangan yang kosong diredupkan (lebih gelap saat malam karena lampunya mati)
    this.redup = new Map();
    this.alphaRedup = { pagi: 0.25, siang: 0.25, sore: 0.35, malam: 0.5 }[this.fase.nama];
    for (const d of this.daerah.values()) {
      if (d.jenis !== 'proyek') continue;
      const r = this.add.rectangle(d.x + 4, d.y + 4, d.width - 8, d.height - 8, 0x0a0d18, this.alphaRedup).setOrigin(0).setDepth(8400);
      this.redup.set(d.id, r);
    }
    // lampu: cahaya lembut (titik cahaya)
    this.lampuRuang = new Map();
    for (const o of this.peta.getObjectLayer('Lampu').objects) {
      const warna = Phaser.Display.Color.HexStringToColor(propti(o, 'warna', '#fff1d6')).color;
      const kuat = propti(o, 'kuat', 0.5) * this.fase.lampu;
      const cahaya = this.add.pointlight(o.x, o.y, warna, propti(o, 'radius', 90), kuat * 0.18, 0.06).setDepth(8600);
      const ruang = propti(o, 'ruang');
      if (ruang) {
        if (!this.lampuRuang.has(ruang)) this.lampuRuang.set(ruang, []);
        this.lampuRuang.get(ruang).push(cahaya);
        cahaya.setVisible(false);
      }
    }
    // cahaya berpendar (bloom) hanya sore/malam, saat lampu menyala; siang hari marmer putih jadi silau
    if (this.efek && (this.fase.nama === 'sore' || this.fase.nama === 'malam')) {
      try {
        Phaser.Actions.AddEffectBloom(this.cameras.main, { threshold: 0.86, blurRadius: 2, blurSteps: 3, blendAmount: 0.35 });
      } catch (err) {
        console.warn('Efek cahaya (bloom) dilewati:', err.message);
      }
    }
  }

  // ---------- jalan ----------
  berjalanKe(k, tujuan) {
    let jalur = null;
    this.easystar.findPath(k.tx, k.ty, tujuan.tx, tujuan.ty, (hasil) => { jalur = hasil; });
    this.easystar.calculate();
    if (!jalur) jalur = [{ x: tujuan.tx, y: tujuan.ty }];
    k.jalanKe(jalur, tujuan);
  }

  // ---------- karakter Notulen (T174) ----------
  // Petugas terpisah dari tim: berdiri di sudut tiap ruangan memegang papan klip. Membawa ikon kertas kalau project di
  // ruangan itu berubah hari ini; diklik = perubahan terakhir (kapan, oleh siapa, apa) + ringkasan hari itu.
  buatNotulen() {
    this.notulen = new Map();
    const daftar = this.indeks.notulen || this.indeks.pm;
    let n = 0;
    for (const [id, t] of this.titikNotulen) {
      if (id !== 'asisten' && !this.daerah.has(id)) continue;
      const k = new Karakter(this, { lembar: daftar[n % daftar.length], nama: 'Notulen', peran: 'notulen', tx: t.tx, ty: t.ty });
      n += 1;
      k.ruang = id;
      k.jalanKe([], { jenis: 'notulen', ...t, posisi: 'berdiri' });
      this.pasangKlik(k);
      this.notulen.set(id, k);
    }
  }

  aturNotulen() {
    const per = notulenRuangan(toko.papan);
    for (const [id, k] of this.notulen || []) {
      const info = per.get(id);
      k.ikonTambahan = info && info.hariIni > 0 ? IKON.kertas : null;
    }
  }

  // ---------- tim per ruangan ----------
  lembarUntuk(indeksRuang, peran, urut) {
    const daftar = this.indeks[peran] || this.indeks.engineer;
    const geser = { pm: 1, engineer: 3, tester: 1, designer: 2 }[peran] || 1;
    return daftar[(indeksRuang * geser + urut - 1) % daftar.length];
  }

  samakan() {
    const sesi = [...toko.sesi.values()];
    // Asisten
    const sesiAsisten = sesi.filter((s) => s.ruangan === 'asisten');
    this.aturStatus(this.asisten, gabungStatus(sesiAsisten.map((s) => s.status)), () => this.titikAsisten.kursi, 'kursi');

    // Daftar project dari Mandor (gelombang 2): project aktif = tim hadir standby, ada tugas berjalan = tim bekerja.
    // null (Mandor versi lama) = perilaku lama: tim hadir hanya kalau ada sesi Claude.
    const perProyek = statusRuangan(toko.papan);
    const urutRuang = [...this.daerah.values()].filter((d) => d.jenis === 'proyek').map((d) => d.id);
    for (const [i, id] of urutRuang.entries()) {
      const diRuang = sesi.filter((s) => s.ruangan === id);
      const p = perProyek ? perProyek.get(id) : null;
      const hadir = diRuang.length > 0 || Boolean(p && (p.aktif || p.sibuk));
      let t = this.tim.get(id);
      if (hadir && (!t || !t.aktif)) t = this.timMasuk(id, i);
      if (!hadir && t && t.aktif) { this.timKeluar(id); continue; }
      if (!t || !t.aktif) continue;
      // tanpa sesi Claude tapi ada tugas berjalan: tim tetap terlihat bekerja (Manajer Proyek + Programmer)
      const kerja = diRuang.length ? diRuang
        : p && p.sibuk ? [{ id: `papan-${id}`, peran: 'pm', status: 'thinking', subagen: [{ id: 'kerja', peran: 'engineer', status: 'typing' }] }] : [];
      this.tugaskan(t, kerja);
    }
    this.aturRuangTugas();
    this.aturNotulen();
  }

  // ---------- papan tugas Asisten: ruangan yang punya tugas terbuka ikut MENYALA + lencana "N tugas" ----------
  tugasPerRuang() {
    const per = new Map();
    for (const t of toko.papan?.tugas || []) {
      if (!tugasTerbuka(t)) continue;
      const x = per.get(t.ruangan) || { jumlah: 0, izin: false };
      x.jumlah += 1;
      if (t.status === 'menunggu_izin') x.izin = true;
      per.set(t.ruangan, x);
    }
    return per;
  }

  aturRuangTugas() {
    const per = this.tugasPerRuang();
    const perProyek = statusRuangan(toko.papan);
    this.lencana ??= new Map();
    for (const d of this.daerah.values()) {
      if (d.jenis !== 'proyek') continue;
      const tim = this.tim.get(d.id);
      const info = per.get(d.id);
      const p = perProyek ? perProyek.get(d.id) : null;
      // dengan daftar project: menyala = tim hadir (project aktif / tugas berjalan / sesi Claude); project tidak aktif gelap
      const nyala = Boolean(tim && tim.aktif) || (!perProyek && Boolean(info));
      if (this.nyalaRuang?.get(d.id) !== nyala) this.nyalakanRuang(d.id, nyala);
      let b = this.lencana.get(d.id);
      const adaKet = Boolean(p && p.sibuk && p.keterangan.length);
      if (!info && !adaKet) { if (b) b.setVisible(false); continue; }
      if (!b) {
        b = this.add.text(0, 0, '', {
          fontFamily: 'system-ui, Segoe UI, sans-serif', fontSize: '12px', color: '#1a1405', backgroundColor: '#e8c987',
          padding: { x: 7, y: 3 }, resolution: 2,
        }).setOrigin(0.5, 1).setDepth(9501);
        this.lencana.set(d.id, b);
      }
      const sedang = p && p.keterangan.length ? ` · sedang: ${p.keterangan[0].length > 28 ? `${p.keterangan[0].slice(0, 27)}…` : p.keterangan[0]}` : '';
      const izin = Boolean(info && info.izin);
      const isi = info ? `${izin ? '! nunggu izin · ' : ''}${info.jumlah} tugas${sedang}` : sedang.replace(/^ · s/, 'S');
      b.setText(isi).setBackgroundColor(izin ? '#ffd166' : '#e8c987').setVisible(true);
    }
  }

  timMasuk(id, indeksRuang) {
    const titik = this.ruangTitik.get(id);
    const lama = this.tim.get(id);
    if (lama) for (const k of lama.anggota.values()) k.hancurkan();
    const t = { id, aktif: true, anggota: new Map(), penugasan: new Map() };
    TIM.forEach((a, n) => {
      const k = new Karakter(this, {
        lembar: this.lembarUntuk(indeksRuang, a.peran, a.urut), nama: a.nama, peran: a.peran,
        tx: titik.pintu.tx, ty: titik.pintu.ty,
      });
      k.ruang = id;
      k.kunci = a.kunci;
      k.siap = false; // masuk bergiliran lewat pintu
      k.sprite.setVisible(false);
      this.time.delayedCall(n * 450, () => {
        if (k.pergi) return;
        k.siap = true;
        k.sprite.setVisible(true);
        this.jahil.muncul(k);
        this.samakan();
      });
      this.pasangKlik(k);
      t.anggota.set(a.kunci, k);
    });
    this.tim.set(id, t);
    this.nyalakanRuang(id, true);
    return t;
  }

  timKeluar(id) {
    const t = this.tim.get(id);
    const titik = this.ruangTitik.get(id);
    t.aktif = false;
    t.penugasan.clear();
    for (const k of t.anggota.values()) {
      this.jahil.batal(k); // sedang dijahili: lepaskan dulu, lalu pulang
      k.setStatus('idle');
      k.istirahat = null;
      k.ikonTambahan = null;
      k.pergi = true;
      this.berjalanKe(k, { jenis: 'pintu', ...titik.pintu, posisi: 'berdiri' });
    }
    // Tim pulang. Tanpa daftar project (Mandor lama): ruangan tetap menyala kalau masih ada tugas terbuka.
    this.nyalakanRuang(id, !statusRuangan(toko.papan) && this.tugasPerRuang().has(id));
  }

  nyalakanRuang(id, nyala) {
    this.nyalaRuang ??= new Map();
    this.nyalaRuang.set(id, nyala);
    const r = this.redup.get(id);
    if (r) this.tweens.add({ targets: r, fillAlpha: nyala ? 0 : this.alphaRedup, duration: 600 });
    for (const l of this.lampuRuang.get(id) || []) l.setVisible(nyala);
    const label = this.label.find((l) => l.ruang === id);
    if (label) label.t.setColor(nyala ? '#f6e3b4' : '#c9c6d3');
  }

  // Bagikan pekerjaan (sesi utama + subagent) ke anggota tim sesuai peran.
  tugaskan(t, diRuang) {
    const kerja = [];
    for (const s of diRuang) {
      kerja.push({ kunci: s.id, peran: s.peran || 'pm', status: s.status, alat: s.alat });
      for (const a of s.subagen || []) kerja.push({ kunci: `${s.id}/${a.id}`, peran: a.peran || 'engineer', status: a.status });
    }
    const ada = new Set(kerja.map((k) => k.kunci));
    for (const kunci of [...t.penugasan.keys()]) if (!ada.has(kunci)) t.penugasan.delete(kunci);

    const peranDari = (kunciAnggota) => kunciAnggota.split('-')[0];
    for (const k of kerja) {
      const lama = t.penugasan.get(k.kunci);
      if (lama && peranDari(lama) === k.peran) continue;
      const terpakai = new Set([...t.penugasan.entries()].filter(([kk]) => kk !== k.kunci).map(([, v]) => v));
      const calon = TIM.filter((a) => a.peran === k.peran).map((a) => a.kunci);
      const pilihan = calon.find((c) => !terpakai.has(c)) || calon[0];
      t.penugasan.set(k.kunci, pilihan);
    }

    const statusAnggota = new Map();
    for (const k of kerja) {
      const a = t.penugasan.get(k.kunci);
      const s = statusAnggota.get(a);
      if (!s || PRIORITAS[k.status] > PRIORITAS[s]) statusAnggota.set(a, k.status);
    }
    const titik = this.ruangTitik.get(t.id);
    for (const [kunci, k] of t.anggota) {
      const status = statusAnggota.get(kunci) || 'idle';
      this.aturStatus(k, status, () => (status === 'planning' && titik.papan ? titik.papan : titik.kursi[kunci]), status === 'planning' ? 'papan' : 'kursi');
    }
  }

  // Ubah status karakter dan arahkan ke tempat yang sesuai.
  aturStatus(k, status, tempatFn, jenis) {
    if (!k || k.pergi) return;
    k.setStatus(status);
    if (k.siap === false || k.misi) return; // sedang mengantar / menerima tugas: jangan diganggu
    if (k.jahil) return; // sedang dijahili (dipegang, melayang, jatuh, joget): kembali sendiri setelahnya
    if (status !== 'idle' && k.istirahat) { k.istirahat = null; k.ikonTambahan = null; }
    if (k.istirahat) return; // sedang rehat kopi, kembali nanti
    const tempat = tempatFn();
    if (!tempat) return;
    if (k.tujuan && k.tujuan.jenis === jenis && k.tujuan.tx === tempat.tx && k.tujuan.ty === tempat.ty) return;
    const posisi = jenis === 'kursi' ? 'kursi' : 'berdiri';
    this.berjalanKe(k, { jenis, ...tempat, posisi });
  }

  // Sesekali anggota yang santai jalan ke bar kopi atau lounge, lalu kembali. Tidak berlebihan.
  aturJalanJalan() {
    const semua = this.semuaKarakter();
    const sekarang = this.time.now;
    for (const k of semua) {
      if (!k.istirahat || k.jahil) continue;
      if (k.diTujuan(k.istirahat.tempat.jenis)) k.ikonTambahan = IKON.kopi;
      if (sekarang > k.istirahat.sampai) {
        k.istirahat = null;
        k.ikonTambahan = null;
        this.kembaliKeKursi(k);
      }
    }
    const sedang = semua.filter((k) => k.istirahat).length;
    if (sedang >= PENGEMBARA_MAKS || Math.random() > 0.25) return;
    const calon = semua.filter((k) => !k.pergi && !k.misi && !k.jahil && !this.tamu.has(k) && !k.istirahat && k.status === 'idle' && !k.berjalan() && k.tujuan && k.tujuan.jenis === 'kursi');
    if (!calon.length) return;
    const k = calon[Math.floor(Math.random() * calon.length)];
    const dipakai = new Set(semua.filter((x) => x.istirahat).map((x) => `${x.istirahat.tempat.tx},${x.istirahat.tempat.ty}`));
    const pilihan = (k === this.asisten ? this.titikAsisten.santai : this.tempatRehat).filter((t) => !dipakai.has(`${t.tx},${t.ty}`));
    if (!pilihan.length) return;
    const tempat = pilihan[Math.floor(Math.random() * pilihan.length)];
    k.istirahat = { tempat: { ...tempat, jenis: 'rehat' }, sampai: sekarang + 15000 + Math.random() * 12000 };
    this.berjalanKe(k, { jenis: 'rehat', tx: tempat.tx, ty: tempat.ty, hadap: tempat.hadap, posisi: tempat.posisi });
  }

  kembaliKeKursi(k) {
    if (k === this.asisten) {
      this.berjalanKe(k, { jenis: 'kursi', ...this.titikAsisten.kursi, posisi: 'kursi' });
      return;
    }
    const titik = this.ruangTitik.get(k.ruang);
    if (titik) this.berjalanKe(k, { jenis: 'kursi', ...titik.kursi[k.kunci], posisi: 'kursi' });
  }

  semuaKarakter() {
    const daftar = [this.asisten];
    for (const t of this.tim.values()) daftar.push(...t.anggota.values());
    if (this.tamu) daftar.push(...this.tamu);
    if (this.notulen) daftar.push(...this.notulen.values()); // T174: paling belakang (sapa / posisi uji lama tetap memilih tim dulu)
    return daftar.filter(Boolean);
  }

  // ---------- kabar dari program asisten ----------
  terimaKabar(kabar) {
    if (!kabar || typeof kabar !== 'object') return;
    if (kabar.aksi === 'kirim_tugas') {
      this.misiAntre.push(kabar);
      if (!this.misiJalan) this.jalankanMisi();
    } else if (kabar.aksi === 'tugas_selesai') {
      this.tugasSelesai(kabar);
    } else if (kabar.aksi === 'tanya_lutfi') {
      this.asisten.tanyaSampai = Date.now() + 60000; // ikon telepon "?" selama 1 menit
    }
  }

  tunggu(ms) {
    return new Promise((r) => this.time.delayedCall(ms, r));
  }

  // jalan ke tujuan, selesai saat sampai (paling lama 45 detik, supaya tidak pernah macet)
  jalanSampai(k, tujuan) {
    this.berjalanKe(k, tujuan);
    return new Promise((r) => {
      const mulai = this.time.now;
      const cek = this.time.addEvent({
        delay: 120,
        loop: true,
        callback: () => {
          if (!k.sprite.active || k.pergi || (!k.berjalan() && k.tujuan === tujuan) || this.time.now - mulai > 45000) {
            cek.remove();
            r();
          }
        },
      });
    });
  }

  // naik lift: menghilang pelan, pindah lantai, muncul lagi
  async naikLift(k, dari, ke) {
    await this.jalanSampai(k, { jenis: 'misi', ...dari, posisi: 'berdiri' });
    await new Promise((r) => this.tweens.add({ targets: k.sprite, alpha: 0, duration: 300, onComplete: r }));
    k.tx = ke.tx;
    k.ty = ke.ty;
    k.x = ke.tx * TILE + TILE / 2;
    k.y = ke.ty * TILE + TILE - 1;
    k.jalanKe([], { jenis: 'misi', ...ke, posisi: 'berdiri' });
    await this.tunggu(500);
    await new Promise((r) => this.tweens.add({ targets: k.sprite, alpha: 1, duration: 300, onComplete: r }));
  }

  async jalankanMisi() {
    this.misiJalan = true;
    while (this.misiAntre.length) {
      const kabar = this.misiAntre.shift();
      try { await this.antarTugas(kabar); } catch (err) { console.warn('Animasi antar tugas gagal:', err); }
    }
    this.misiJalan = false;
  }

  // Asisten turun lewat lift, jalan ke pintu ruangan project, menyerahkan kertas tugas ke Manajer Proyek, lalu kembali.
  async antarTugas(kabar) {
    const a = this.asisten;
    const titik = this.ruangTitik.get(kabar.ruangan);
    const nama = kabar.namaRuangan || 'project';
    if (!titik || !titik.pintu || !this.titikLift.atas || !this.titikLift.lobi) {
      this.bicara.tampil(`Tugas baru untuk ${nama}: ${kabar.ringkas || '-'}`, () => a.kepala(), 'Asisten Pribadi');
      return;
    }
    this.jahil.batal(a); // sedang dijahili: tugas lebih penting
    a.misi = true;
    a.istirahat = null;
    a.ikonTambahan = null;
    a.membawa = true;
    await this.naikLift(a, this.titikLift.atas, this.titikLift.lobi);
    await this.jalanSampai(a, { jenis: 'misi', ...titik.pintu, hadap: 'atas', posisi: 'berdiri' });

    // Manajer Proyek keluar ke pintu (kalau timnya belum ada, ia muncul sebentar dari dalam)
    const t = this.tim.get(kabar.ruangan);
    let pm = t && t.aktif ? t.anggota.get('pm-1') : null;
    let sementara = false;
    const dalam = titik.pintuDalam || titik.pintu;
    if (pm && pm.siap !== false && !pm.pergi) {
      this.jahil.batal(pm);
      pm.misi = true;
      pm.istirahat = null;
      pm.ikonTambahan = null;
      await this.jalanSampai(pm, { jenis: 'misi', ...dalam, hadap: 'bawah', posisi: 'berdiri' });
    } else {
      const urut = [...this.daerah.values()].filter((d) => d.jenis === 'proyek').findIndex((d) => d.id === kabar.ruangan);
      pm = new Karakter(this, { lembar: this.lembarUntuk(Math.max(0, urut), 'pm', 1), nama: 'Manajer Proyek', peran: 'pm', tx: dalam.tx, ty: dalam.ty });
      pm.ruang = kabar.ruangan;
      pm.misi = true;
      pm.jalanKe([], { jenis: 'misi', ...dalam, hadap: 'bawah', posisi: 'berdiri' });
      pm.sprite.setAlpha(0);
      this.pasangKlik(pm);
      this.tamu.add(pm);
      sementara = true;
      await new Promise((r) => this.tweens.add({ targets: pm.sprite, alpha: 1, duration: 300, onComplete: r }));
    }

    this.bicara.tampil(`Tugas baru: ${kabar.ringkas || 'ada tugas untuk tim ini'}`, () => a.kepala(), 'Asisten Pribadi', 3400);
    await this.tunggu(3400);
    a.membawa = false;
    pm.ikonTambahan = IKON.kertas;
    this.bicara.tampil(pilih('pm-terima'), () => (pm.sprite.active ? pm.kepala() : null), `Manajer Proyek · ${nama}`, 2800);
    await this.tunggu(2800);
    pm.ikonTambahan = null;
    if (sementara) {
      await new Promise((r) => this.tweens.add({ targets: pm.sprite, alpha: 0, duration: 300, onComplete: r }));
      this.tamu.delete(pm);
      pm.hancurkan();
    } else {
      pm.misi = false;
      pm.tujuan = null;
      this.samakan(); // kembali ke meja / papan tulis sesuai statusnya
    }

    // Asisten kembali ke Lantai Atas
    await this.naikLift(a, this.titikLift.lobi, this.titikLift.atas);
    await this.jalanSampai(a, { jenis: 'kursi', ...this.titikAsisten.kursi, posisi: 'kursi' });
    a.misi = false;
    this.samakan();
  }

  tugasSelesai(kabar) {
    const t = this.tim.get(kabar.ruangan);
    const pm = t && t.aktif ? t.anggota.get('pm-1') : null;
    const teks = `Tugas selesai${kabar.ringkas ? `: ${kabar.ringkas}` : ''}`;
    const nama = kabar.namaRuangan || 'project';
    if (pm && pm.sprite.visible) {
      pm.ikonTambahan = IKON.selesai;
      this.bicara.tampil(teks, () => (pm.sprite.active ? pm.kepala() : null), `Manajer Proyek · ${nama}`, 4500);
      this.jahil.rayakan(pm, [...t.anggota.values()]); // konfeti kecil + tim bersorak
      this.time.delayedCall(7000, () => { if (pm.ikonTambahan === IKON.selesai) pm.ikonTambahan = null; });
      return;
    }
    // tim belum ada di ruangan: gelembung muncul di pintu ruangan
    const titik = this.ruangTitik.get(kabar.ruangan);
    const d = this.daerah.get(kabar.ruangan);
    if (titik && titik.pintu) {
      this.bicara.tampil(teks, () => ({ x: titik.pintu.tx * TILE + TILE, y: titik.pintu.ty * TILE - 10 }), nama, 4500);
    } else if (d) {
      this.bicara.tampil(teks, () => ({ x: d.x + d.width / 2, y: d.y }), nama, 4500);
    }
  }

  // ---------- kamera ----------
  ketuk(x, y) {
    this.bicara.sembunyi();
    this.jahil.riak(x, y);
    for (const d of this.daerah.values()) {
      if (d.jenis === 'lobi') continue;
      if (x >= d.x && x <= d.x + d.width && y >= d.y && y <= d.y + d.height) {
        this.kamera.modeSemua = false;
        this.kamera.fokus(d);
        return;
      }
    }
  }

  fokusRuang(id) {
    const d = this.daerah.get(id);
    if (!d) return;
    this.kamera.modeSemua = false;
    this.kamera.fokus(d);
  }

  update(_waktu, dt) {
    const zoom = this.cameras.main.zoom;
    this.jahil.update(dt, zoom); // fisika lemparan dulu, lalu karakter digambar di posisi barunya
    for (const k of this.semuaKarakter()) k.update(Math.min(dt, 100), zoom);
    this.bicara.update(zoom);
    for (const t of this.tim.values()) {
      for (const [kunci, k] of t.anggota) {
        if (k.selesai) { k.hancurkan(); t.anggota.delete(kunci); }
      }
    }
    // label ruangan: ukuran tetap di layar, tidak melebihi lebar ruangan
    for (const l of this.label) {
      let batas;
      if (l.jenis !== 'ruang') batas = (10 * TILE) / l.lebarAsli;
      else if (l.ruang === 'asisten') batas = (34 * TILE * 0.94) / l.lebarAsli;
      else batas = (16 * TILE * 0.94) / this.lebarLabelMaks;
      l.t.setScale(Math.min(1 / zoom, batas));
    }
    // lencana "N tugas" menempel di atas papan nama ruangan, ukurannya mengikuti papan nama
    for (const [id, b] of this.lencana || []) {
      if (!b.visible) continue;
      const l = this.label.find((x) => x.ruang === id && x.jenis === 'ruang');
      if (!l) continue;
      b.setScale(l.t.scaleX);
      b.setPosition(l.t.x, l.t.y - l.t.displayHeight - 3 * l.t.scaleY);
    }
  }
}

function gabungStatus(daftar) {
  let terbaik = 'idle';
  for (const s of daftar) if ((PRIORITAS[s] || 0) > PRIORITAS[terbaik]) terbaik = s;
  return terbaik;
}
