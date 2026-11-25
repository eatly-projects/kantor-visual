// Satu karakter placeholder: berjalan mengikuti jalur, duduk di kursi, mengetik, membaca, atau santai.

import { TILE, ZOOM, IKON } from '../ukuran.js';

const KECEPATAN = 44; // pixel dunia per detik (kira-kira 3 kotak per detik)
const GESER_DUDUK = -4; // saat duduk, badan sedikit naik supaya terlihat di depan meja

const IKON_STATUS = {
  thinking: IKON.berpikir,
  reading: IKON.baca,
  'waiting-permission': IKON.menunggu,
  done: IKON.selesai,
  idle: IKON.santai,
};

const tengah = (t) => t * TILE + TILE / 2;

export class Karakter {
  constructor(scene, { id, varian, label, tx, ty }) {
    this.scene = scene;
    this.id = id;
    this.varian = varian;
    this.tx = tx;
    this.ty = ty;
    this.x = tengah(tx);
    this.y = tengah(ty);
    this.jalur = []; // kotak-kotak yang masih harus dilewati
    this.tujuan = null; // { jenis: 'kursi' | 'santai' | 'pintu', tx, ty }
    this.duduk = false;
    this.status = 'idle';
    this.kursi = null;
    this.pergi = false;
    this.selesai = false;

    this.sprite = scene.add.sprite(this.x, this.y, 'karakter', varian * 10).setDepth(10);
    this.ikon = scene.add.sprite(this.x, this.y, 'ikon', 0).setDepth(30).setVisible(false);
    this.label = scene.add
      .text(this.x, this.y, label, {
        fontFamily: 'system-ui, Segoe UI, sans-serif',
        fontSize: '20px',
        color: '#ffffff',
        backgroundColor: 'rgba(31, 27, 36, 0.78)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0)
      .setScale(1 / ZOOM)
      .setDepth(31);
    this.ikonDasarY = 0;
    this.waktu = 0;
  }

  setLabel(teks) {
    if (this.label.text !== teks) this.label.setText(teks);
  }

  setStatus(status) {
    this.status = status;
  }

  // jalur: daftar {x, y} dari easystar, termasuk kotak awal.
  jalanKe(jalur, tujuan) {
    this.tujuan = tujuan;
    this.duduk = false;
    this.jalur = (jalur || []).filter((p, i) => !(i === 0 && p.x === this.tx && p.y === this.ty));
    if (!this.jalur.length) {
      // sudah berdiri di tujuan
      this.duduk = tujuan.jenis === 'kursi';
      if (tujuan.jenis === 'pintu' && this.pergi) this.selesai = true;
    }
  }

  berjalan() {
    return this.jalur.length > 0;
  }

  update(dt) {
    this.waktu += dt;
    if (this.jalur.length) {
      const berikut = this.jalur[0];
      const tujuanX = tengah(berikut.x);
      const tujuanY = tengah(berikut.y);
      const dx = tujuanX - this.x;
      const dy = tujuanY - this.y;
      const jarak = Math.hypot(dx, dy);
      const langkah = (KECEPATAN * dt) / 1000;
      if (jarak <= langkah) {
        this.x = tujuanX;
        this.y = tujuanY;
        this.tx = berikut.x;
        this.ty = berikut.y;
        this.jalur.shift();
      } else {
        this.x += (dx / jarak) * langkah;
        this.y += (dy / jarak) * langkah;
      }
      if (Math.abs(dx) > 0.5) this.sprite.setFlipX(dx < 0);
      if (!this.jalur.length && this.tujuan) {
        this.duduk = this.tujuan.jenis === 'kursi';
        if (this.tujuan.jenis === 'pintu' && this.pergi) this.selesai = true;
      }
    }

    const anim = this.pilihAnim();
    const kunci = `${anim}-${this.varian}`;
    if (!this.sprite.anims.currentAnim || this.sprite.anims.currentAnim.key !== kunci) {
      this.sprite.play(kunci);
      if (this.duduk) this.sprite.setFlipX(false);
    }

    const geser = this.duduk ? GESER_DUDUK : 0;
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y + geser));
    this.label.setPosition(Math.round(this.x), Math.round(this.y + geser + 8)).setVisible(!this.pergi);

    const frameIkon = this.pilihIkon();
    if (frameIkon == null) {
      this.ikon.setVisible(false);
    } else {
      const lompat = this.status === 'waiting-permission' ? Math.round(Math.abs(Math.sin(this.waktu / 180)) * -2) : 0;
      this.ikon.setFrame(frameIkon).setVisible(true);
      this.ikon.setPosition(Math.round(this.x + 6), Math.round(this.y + geser - 15 + lompat));
    }
  }

  pilihAnim() {
    if (this.jalur.length) return 'jalan';
    if (this.duduk) {
      if (this.status === 'typing') return 'ketik';
      if (this.status === 'reading') return 'baca';
      return 'duduk';
    }
    return 'diam';
  }

  pilihIkon() {
    if (this.pergi) return null;
    if (this.status === 'waiting-permission') return IKON.menunggu; // selalu tampil, penting
    if (this.jalur.length) return null;
    return IKON_STATUS[this.status] ?? null;
  }

  hancurkan() {
    this.sprite.destroy();
    this.ikon.destroy();
    this.label.destroy();
  }
}
