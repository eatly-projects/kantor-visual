// Celetukan: teks pendek yang muncul di atas kepala karakter lalu melayang naik dan memudar ("!", "Aduh!", "♪").
// Bisa beberapa sekaligus (beda dengan gelembung bicara yang hanya satu). Ukurannya tetap di layar walau kamera di-zoom.
// Tidak pernah memakai data papan: isinya hanya kalimat jahil buatan sendiri.

import Phaser from 'phaser';

const MAKS = 10; // paling banyak sekaligus; yang tertua dipakai ulang
const DPR = Math.max(2, Math.ceil(window.devicePixelRatio || 1));

export class Celetuk {
  constructor(scene) {
    this.scene = scene;
    this.daftar = [];
  }

  // titikFn: fungsi -> {x, y} dunia (ikut bergerak bersama karakter); warna: warna teks
  tampil(teks, titikFn, { warna = '#ffffff', durasi = 1300, besar = false } = {}) {
    let c = this.daftar.find((x) => !x.hidup);
    if (!c && this.daftar.length >= MAKS) c = this.daftar.reduce((a, b) => (a.mulai < b.mulai ? a : b));
    if (!c) {
      const t = this.scene.add.text(0, 0, '', {
        fontFamily: 'system-ui, Segoe UI, sans-serif', fontStyle: 'bold', fontSize: '12px', color: '#ffffff',
        stroke: '#161320', strokeThickness: 3, resolution: DPR, align: 'center',
      }).setOrigin(0.5, 1).setDepth(9850);
      t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      c = { t };
      this.daftar.push(c);
    }
    c.t.setText(teks).setColor(warna).setFontSize(besar ? 15 : 12).setVisible(true).setAlpha(1);
    c.titikFn = titikFn;
    c.mulai = this.scene.time.now;
    c.durasi = durasi;
    c.hidup = true;
    const p = titikFn();
    c.akhir = p || { x: 0, y: 0 };
  }

  update(zoom) {
    const kini = this.scene.time.now;
    // celetukan yang posisinya berdekatan disusun ke atas supaya tidak bertumpuk
    for (const c of this.daftar) {
      if (!c.hidup) continue;
      const u = (kini - c.mulai) / c.durasi;
      if (u >= 1) { c.hidup = false; c.t.setVisible(false); continue; }
      const p = (c.titikFn && c.titikFn()) || c.akhir;
      c.akhir = p;
      // muncul cepat (membesar sedikit), lalu naik pelan dan memudar di 35% terakhir
      const muncul = Math.min(1, u / 0.12);
      const skala = (0.7 + 0.3 * Phaser.Math.Easing.Back.Out(muncul)) / zoom;
      const naik = (4 + 14 * u) / zoom;
      c.t.setScale(skala).setPosition(Math.round(p.x), p.y - naik).setAlpha(u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1);
    }
  }
}
