// Ruang contoh: memuat peta Tiled JSON, membuat jalur (easystar), dan menggerakkan karakter sesuai status sesi.

import Phaser from 'phaser';
import EasyStar from 'easystarjs';
import { TILE, LEBAR_PETA, TINGGI_PETA, ZOOM, FRAME, FRAME_PER_VARIAN, JUMLAH_VARIAN } from '../ukuran.js';
import { Karakter } from '../lib/karakter.js';
import { toko } from '../lib/toko.js';
import { varianUntuk } from '../lib/varian.js';

const STATUS_DI_MEJA = new Set(['thinking', 'typing', 'reading', 'waiting-permission']);

export class KantorScene extends Phaser.Scene {
  constructor() {
    super('kantor');
  }

  preload() {
    this.load.tilemapTiledJSON('ruang', 'aset/ruang-contoh.json');
    this.load.image('tileset-kantor', 'aset/tileset-kantor.png');
    this.load.spritesheet('karakter', 'aset/karakter-placeholder.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('ikon', 'aset/ikon.png', { frameWidth: 16, frameHeight: 16 });
  }

  create() {
    const peta = this.make.tilemap({ key: 'ruang' });
    const tileset = peta.addTilesetImage('kantor', 'tileset-kantor');
    this.lapisan = ['Lantai', 'Dinding', 'Perabot'].map((nama) => peta.createLayer(nama, tileset, 0, 0));

    this.buatGrid();
    this.bacaTitik(peta);
    this.buatAnimasi();

    this.cameras.main.setZoom(ZOOM).centerOn((LEBAR_PETA * TILE) / 2, (TINGGI_PETA * TILE) / 2);

    this.karakter = new Map();
    toko.dengar((p) => this.saatBerubah(p));
    this.samakanDenganToko();

    // Pintu debug untuk tes otomatis (Playwright): siapa sedang apa dan di mana.
    window.__kantor = {
      siap: true,
      grid: this.grid,
      karakter: () => [...this.karakter.values()].map((k) => ({
        id: k.id,
        status: k.status,
        x: Math.round(k.x),
        y: Math.round(k.y),
        tx: k.tx,
        ty: k.ty,
        anim: k.sprite.anims.currentAnim ? k.sprite.anims.currentAnim.key : null,
        berjalan: k.berjalan(),
        duduk: k.duduk,
        tujuan: k.tujuan ? k.tujuan.jenis : null,
      })),
    };
  }

  buatGrid() {
    this.grid = [];
    for (let y = 0; y < TINGGI_PETA; y++) {
      const baris = [];
      for (let x = 0; x < LEBAR_PETA; x++) {
        let ada = false;
        let halang = false;
        for (const l of this.lapisan) {
          const t = l.getTileAt(x, y);
          if (!t) continue;
          ada = true;
          if (t.properties && t.properties.menghalangi) halang = true;
        }
        baris.push(!ada || halang ? 1 : 0);
      }
      this.grid.push(baris);
    }
    this.easystar = new EasyStar.js();
    this.easystar.setGrid(this.grid);
    this.easystar.setAcceptableTiles([0]);
    this.easystar.enableSync();
  }

  bacaTitik(peta) {
    const lapisanTitik = peta.getObjectLayer('Titik');
    const objek = lapisanTitik ? lapisanTitik.objects : [];
    const keTile = (o) => ({ nama: o.name, tx: Math.floor(o.x / TILE), ty: Math.floor(o.y / TILE) });
    this.pintu = keTile(objek.find((o) => o.name === 'pintu') || { name: 'pintu', x: 9 * TILE, y: 12 * TILE });
    this.kursi = objek.filter((o) => o.name.startsWith('kursi')).map((o) => ({ ...keTile(o), dipakai: null }));
    this.santai = objek.filter((o) => o.name.startsWith('santai')).map(keTile);
  }

  buatAnimasi() {
    for (let v = 0; v < JUMLAH_VARIAN; v++) {
      const f = (daftar) => this.anims.generateFrameNumbers('karakter', { frames: daftar.map((n) => v * FRAME_PER_VARIAN + n) });
      this.anims.create({ key: `diam-${v}`, frames: f(FRAME.diam), frameRate: 2, repeat: -1 });
      this.anims.create({ key: `jalan-${v}`, frames: f(FRAME.jalan), frameRate: 8, repeat: -1 });
      this.anims.create({ key: `ketik-${v}`, frames: f(FRAME.ketik), frameRate: 6, repeat: -1 });
      this.anims.create({ key: `duduk-${v}`, frames: f(FRAME.duduk), frameRate: 1, repeat: -1 });
      this.anims.create({ key: `baca-${v}`, frames: f(FRAME.baca), frameRate: 1, repeat: -1 });
    }
  }

  // ---------- menyamakan karakter dengan data server ----------
  saatBerubah(p) {
    if (!p) return;
    if (p.jenis === 'sesi') this.terapkanSesi(p.sesi);
    else if (p.jenis === 'hapus') this.suruhPergi(p.id);
    else if (p.jenis === 'snapshot') this.samakanDenganToko();
    this.perbaruiLabel();
  }

  samakanDenganToko() {
    for (const id of this.karakter.keys()) if (!toko.sesi.has(id)) this.suruhPergi(id);
    for (const s of toko.sesi.values()) this.terapkanSesi(s);
    this.perbaruiLabel();
  }

  terapkanSesi(s) {
    let k = this.karakter.get(s.id);
    if (!k) {
      k = new Karakter(this, { id: s.id, varian: varianUntuk(s.id), label: s.namaRuangan, tx: this.pintu.tx, ty: this.pintu.ty });
      k.kursi = this.ambilKursi(s.id);
      this.karakter.set(s.id, k);
    }
    if (k.pergi) k.pergi = false; // sesi kembali sebelum sempat keluar
    k.setStatus(s.status);
    this.arahkan(k);
  }

  perbaruiLabel() {
    const hitung = new Map();
    const total = new Map();
    for (const s of toko.sesi.values()) total.set(s.namaRuangan, (total.get(s.namaRuangan) || 0) + 1);
    const urut = [...toko.sesi.values()].sort((a, b) => a.mulai - b.mulai);
    for (const s of urut) {
      const k = this.karakter.get(s.id);
      if (!k) continue;
      const ke = (hitung.get(s.namaRuangan) || 0) + 1;
      hitung.set(s.namaRuangan, ke);
      k.setLabel(total.get(s.namaRuangan) > 1 ? `${s.namaRuangan} (${ke})` : s.namaRuangan);
    }
  }

  ambilKursi(id) {
    const kosong = this.kursi.find((k) => !k.dipakai);
    if (!kosong) return null;
    kosong.dipakai = id;
    return kosong;
  }

  pilihTempatSantai(k) {
    const terpakai = new Set();
    for (const lain of this.karakter.values()) {
      if (lain !== k && lain.tujuan && lain.tujuan.jenis === 'santai') terpakai.add(`${lain.tujuan.tx},${lain.tujuan.ty}`);
    }
    return this.santai.find((t) => !terpakai.has(`${t.tx},${t.ty}`)) || this.santai[0];
  }

  // Tentukan ke mana karakter harus berjalan sesuai statusnya.
  arahkan(k) {
    if (k.pergi) return;
    let ingin;
    if (STATUS_DI_MEJA.has(k.status)) ingin = 'kursi';
    else if (k.status === 'done') ingin = 'santai';
    else ingin = k.tujuan ? k.tujuan.jenis : 'kursi'; // idle: tetap di tempat, kecuali baru datang
    if (ingin === 'kursi' && !k.kursi) ingin = 'santai'; // semua kursi penuh
    if (k.tujuan && k.tujuan.jenis === ingin) return;

    const tempat = ingin === 'kursi' ? k.kursi : this.pilihTempatSantai(k);
    if (!tempat) return;
    this.berjalanKe(k, { jenis: ingin, tx: tempat.tx, ty: tempat.ty });
  }

  berjalanKe(k, tujuan) {
    let jalur = null;
    this.easystar.findPath(k.tx, k.ty, tujuan.tx, tujuan.ty, (hasil) => { jalur = hasil; });
    this.easystar.calculate();
    if (!jalur) jalur = [{ x: tujuan.tx, y: tujuan.ty }]; // tidak ada jalan: langsung pindah
    k.jalanKe(jalur, tujuan);
  }

  suruhPergi(id) {
    const k = this.karakter.get(id);
    if (!k || k.pergi) return;
    k.pergi = true;
    if (k.kursi) { k.kursi.dipakai = null; k.kursi = null; }
    this.berjalanKe(k, { jenis: 'pintu', tx: this.pintu.tx, ty: this.pintu.ty });
  }

  update(_waktu, dt) {
    for (const [id, k] of this.karakter) {
      k.update(Math.min(dt, 100));
      if (k.selesai) {
        k.hancurkan();
        this.karakter.delete(id);
      }
    }
  }
}
