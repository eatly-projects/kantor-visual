// Satu orang di kantor: berjalan mengikuti jalur (4 arah), duduk di kursi/sofa/bar,
// mengetik, membaca, berdiri di papan tulis, dengan gelembung status di atas kepala.

import Phaser from 'phaser';
import { TILE, FRAME_PER_ORANG, IKON } from '../ukuran.js';

const KECEPATAN = 52; // pixel dunia per detik

const IKON_STATUS = {
  thinking: IKON.berpikir,
  planning: IKON.rencana,
  reading: IKON.baca,
  testing: IKON.uji,
  'waiting-permission': IKON.menunggu,
  done: IKON.selesai,
};

const tengahX = (tx) => tx * TILE + TILE / 2;
const kakiY = (ty) => ty * TILE + TILE - 1;

export class Karakter {
  // opsi: { lembar, nama, peran, tx, ty, kedalamanLabel }
  constructor(scene, opsi) {
    this.scene = scene;
    this.lembar = opsi.lembar;
    this.nama = opsi.nama;
    this.peran = opsi.peran;
    this.tx = opsi.tx;
    this.ty = opsi.ty;
    this.x = tengahX(this.tx);
    this.y = kakiY(this.ty);
    this.jalur = [];
    this.tujuan = null; // { jenis, tx, ty, hadap, posisi: 'kursi'|'sofa'|'belakang'|'berdiri' }
    this.status = 'idle';
    this.arah = 'bawah';
    this.balik = false;
    this.pergi = false;
    this.selesai = false;
    this.waktu = Math.random() * 1000;
    this.ikonTambahan = null; // misalnya ikon kopi saat rehat

    this.sprite = scene.add.sprite(this.x, this.y, 'karakter', this.lembar * FRAME_PER_ORANG + 1).setOrigin(0.5, 1);
    this.ikon = scene.add.sprite(this.x, this.y, 'ikon', 0).setOrigin(0.5, 1).setVisible(false).setDepth(9000);
    this.label = scene.add.text(this.x, this.y, opsi.nama, {
      fontFamily: 'system-ui, Segoe UI, sans-serif', fontSize: '12px', color: '#ffffff',
      backgroundColor: 'rgba(24, 22, 32, 0.82)', padding: { x: 5, y: 2 }, resolution: 2,
    }).setOrigin(0.5, 0).setDepth(9001).setVisible(false);

    // bisa diklik: kursor berubah, disorot saat disentuh mouse
    this.sejak = Date.now(); // kapan kegiatan sekarang dimulai (untuk "udah 5 menit")
    this.disorot = false;
    this.bawah = this.y;
    this.cincin = scene.add.ellipse(this.x, this.y, 15, 6, 0xe8c987, 0.28).setStrokeStyle(1.5, 0xe8c987, 1).setVisible(false);
    // T205 (jahil): efek visual di atas posisi asli (lompat, goyang, guling, gepeng), dikendalikan src/lib/jahil.js.
    // ditahan = sedang dipegang / melayang / terjatuh: tidak berjalan mengikuti jalur.
    this.efek = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    this.ditahan = false;
    this.animPaksa = null; // { kunci, balik } menimpa animasi biasa (joget, kaki menjuntai, membelakangi)
    this.bayangan = scene.add.ellipse(this.x, this.y, 12, 4, 0x000000, 0.28).setVisible(false);
    // daerah sentuh sedikit lebih besar dari gambar 16x32 supaya mudah dicolek di HP
    this.sprite.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-3, 2, 22, 32), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    this.sprite.on('pointerover', () => this.sorot(true));
    this.sprite.on('pointerout', () => this.sorot(false));
  }

  setStatus(status) {
    if (status !== this.status) this.sejak = Date.now();
    this.status = status;
  }

  sorot(nyala) {
    this.disorot = nyala;
    if (nyala) this.sprite.setTint(0x40382a).setTintMode(Phaser.TintModes.ADD);
    else this.sprite.clearTint();
    this.cincin.setVisible(nyala && this.sprite.visible);
  }

  // titik di atas kepala, untuk ekor gelembung bicara
  kepala() {
    return { x: Math.round(this.x + this.efek.dx), y: Math.round(this.bawah + this.efek.dy - 29) };
  }

  jalanKe(jalur, tujuan) {
    this.tujuan = tujuan;
    this.jalur = (jalur || []).filter((p, i) => !(i === 0 && p.x === this.tx && p.y === this.ty));
    if (!this.jalur.length) this.sampai();
  }

  sampai() {
    if (this.tujuan && this.tujuan.jenis === 'pintu' && this.pergi) this.selesai = true;
  }

  berjalan() {
    return this.jalur.length > 0;
  }

  diTujuan(jenis) {
    return !this.jalur.length && this.tujuan && this.tujuan.jenis === jenis;
  }

  update(dt, zoom) {
    this.waktu += dt;
    if (this.jalur.length && !this.ditahan) {
      const b = this.jalur[0];
      const tx = tengahX(b.x);
      const ty = kakiY(b.y);
      const dx = tx - this.x;
      const dy = ty - this.y;
      const jarak = Math.hypot(dx, dy);
      const langkah = (KECEPATAN * dt) / 1000;
      if (Math.abs(dx) > Math.abs(dy)) { this.arah = 'kanan'; this.balik = dx < 0; } else if (Math.abs(dy) > 0.01) { this.arah = dy < 0 ? 'atas' : 'bawah'; this.balik = false; }
      if (jarak <= langkah) {
        this.x = tx;
        this.y = ty;
        this.tx = b.x;
        this.ty = b.y;
        this.jalur.shift();
        if (!this.jalur.length) this.sampai();
      } else {
        this.x += (dx / jarak) * langkah;
        this.y += (dy / jarak) * langkah;
      }
    }

    // posisi gambar + urutan tumpuk sesuai tempat
    const p = this.ditahan ? 'berdiri' : !this.jalur.length && this.tujuan ? this.tujuan.posisi : 'berdiri';
    let bawah = this.y;
    let kedalaman = this.y;
    if (p === 'kursi') { bawah = this.ty * TILE + TILE + 6; kedalaman = this.ty * TILE + 15; }
    else if (p === 'sofa') { bawah = this.ty * TILE + TILE - 1; kedalaman = this.ty * TILE + TILE + 1; }
    else if (p === 'belakang') { bawah = this.ty * TILE + TILE - 2; kedalaman = this.ty * TILE + 14; }
    const e = this.efek;
    // melayang tinggi (dipegang / dilempar): digambar di depan perabot supaya tidak "tenggelam" di balik meja
    if (e.dy < -6) kedalaman += 40;
    this.sprite.setPosition(Math.round(this.x + e.dx), Math.round(bawah + e.dy)).setDepth(kedalaman)
      .setRotation(e.rot).setScale(e.sx, e.sy);
    this.bawah = bawah;
    if (this.disorot) this.cincin.setPosition(Math.round(this.x), Math.round(bawah - 2)).setDepth(kedalaman - 0.5);
    // bayangan di lantai saat terangkat: makin tinggi makin kecil dan samar
    if (e.dy < -1.5 && this.sprite.visible) {
      const t = Math.min(1, -e.dy / 40);
      this.bayangan.setVisible(true).setPosition(Math.round(this.x), Math.round(bawah - 1)).setDepth(this.y - 1)
        .setScale(1 - 0.4 * t).setAlpha(0.32 - 0.16 * t);
    } else if (this.bayangan.visible) this.bayangan.setVisible(false);

    const anim = this.animPaksa || this.pilihAnim(p);
    if (!this.sprite.anims.currentAnim || this.sprite.anims.currentAnim.key !== anim.kunci) this.sprite.play(anim.kunci);
    this.sprite.setFlipX(anim.balik);
    bawah += e.dy; // ikon & label ikut terangkat

    // gelembung
    const frame = this.sprite.visible ? this.pilihIkon() : null;
    if (frame == null) {
      this.ikon.setVisible(false);
    } else {
      const lompat = this.status === 'waiting-permission' ? Math.round(Math.abs(Math.sin(this.waktu / 170)) * -3) : 0;
      this.ikon.setFrame(frame).setVisible(true).setPosition(Math.round(this.x + e.dx + 7), Math.round(bawah - 27 + lompat));
    }

    // label nama: ukuran tetap di layar, saat diperbesar atau saat disentuh mouse
    const tampil = (zoom >= 2.2 || this.disorot) && !this.pergi && this.sprite.visible;
    this.label.setVisible(tampil);
    if (tampil) this.label.setScale(1 / zoom).setPosition(Math.round(this.x), Math.round(bawah + 1));
  }

  pilihAnim(posisi) {
    const s = this.lembar;
    if (this.jalur.length) return { kunci: `jalan-${this.arah}-${s}`, balik: this.balik };
    const hadap = this.tujuan ? this.tujuan.hadap : 'bawah';
    if (posisi === 'kursi' || posisi === 'sofa') {
      if (posisi === 'kursi' && (this.status === 'typing' || this.status === 'testing')) return { kunci: `ketik-${s}`, balik: false };
      if (posisi === 'kursi' && this.status === 'reading') return { kunci: `baca-${s}`, balik: false };
      return { kunci: `duduk-${s}`, balik: false };
    }
    if (posisi === 'belakang') return { kunci: `duduk-atas-${s}`, balik: false };
    if (hadap === 'kiri') return { kunci: `diam-kanan-${s}`, balik: true };
    return { kunci: `diam-${hadap || 'bawah'}-${s}`, balik: false };
  }

  pilihIkon() {
    if (this.pergi) return null;
    if (this.membawa) return IKON.kertas; // sedang mengantar tugas, tampil juga saat berjalan
    if (this.tanyaSampai && Date.now() < this.tanyaSampai) return IKON.tanya; // Asisten bertanya ke Lutfi
    if (this.status === 'waiting-permission') return IKON.menunggu; // selalu tampil, penting
    if (this.jalur.length || this.ditahan) return null;
    if (this.ikonTambahan != null) return this.ikonTambahan;
    if (this.status === 'typing' && this.peran === 'designer') return IKON.desain;
    return IKON_STATUS[this.status] ?? null;
  }

  hancurkan() {
    this.sprite.destroy();
    this.ikon.destroy();
    this.label.destroy();
    this.cincin.destroy();
    this.bayangan.destroy();
  }
}
