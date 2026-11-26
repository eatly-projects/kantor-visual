// Gelembung bicara putih bertepi emas di atas kepala karakter (atau benda) yang diklik.
// Ukurannya tetap di layar walau kamera diperbesar/diperkecil. Hilang sendiri setelah beberapa detik.

import Phaser from 'phaser';

const LEBAR_MAKS = 230;

export class GelembungBicara {
  constructor(scene) {
    this.scene = scene;
    this.wadah = scene.add.container(0, 0).setDepth(9900).setVisible(false);
    this.g = scene.add.graphics();
    this.t = scene.add.text(0, 0, '', {
      fontFamily: 'system-ui, Segoe UI, sans-serif',
      fontSize: '13px',
      color: '#1d1a24',
      lineSpacing: 2,
      wordWrap: { width: LEBAR_MAKS, useAdvancedWrap: true },
      resolution: Math.max(2, window.devicePixelRatio || 1),
    });
    this.t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR); // huruf halus
    this.wadah.add([this.g, this.t]);
    this.titikFn = null;
    this.sampai = 0;
  }

  // titikFn: fungsi yang mengembalikan {x, y} dunia untuk ujung ekor gelembung (ikut bergerak)
  tampil(teks, titikFn, nama, durasi = 5200) {
    this.titikFn = titikFn;
    this.t.setText(nama ? `${nama}\n${teks}` : teks);
    const pad = 9;
    const w = Math.ceil(this.t.width) + pad * 2;
    const h = Math.ceil(this.t.height) + pad * 2;
    const ekor = 8;
    this.g.clear();
    this.g.fillStyle(0x000000, 0.18).fillRoundedRect(-w / 2 + 2, -h - ekor + 3, w, h, 9);
    this.g.fillStyle(0xfffdf8, 0.98).fillRoundedRect(-w / 2, -h - ekor, w, h, 9);
    this.g.lineStyle(1.5, 0xc9a45c, 1).strokeRoundedRect(-w / 2, -h - ekor, w, h, 9);
    this.g.fillStyle(0xfffdf8, 1).fillTriangle(-7, -ekor - 1, 7, -ekor - 1, 0, 0);
    this.g.lineStyle(1.5, 0xc9a45c, 1).lineBetween(-7, -ekor, 0, 0).lineBetween(7, -ekor, 0, 0);
    this.t.setPosition(-w / 2 + pad, -h - ekor + pad);
    this.lebar = w;
    // baris pertama (nama) dibuat tebal lewat warna emas gelap
    this.t.setColor('#1d1a24');
    this.sampai = this.scene.time.now + durasi;
    this.wadah.setVisible(true).setAlpha(0);
    this.scene.tweens.killTweensOf(this.wadah);
    this.scene.tweens.add({ targets: this.wadah, alpha: 1, duration: 160 });
  }

  sembunyi() {
    if (!this.wadah.visible) return;
    this.scene.tweens.killTweensOf(this.wadah);
    this.scene.tweens.add({ targets: this.wadah, alpha: 0, duration: 200, onComplete: () => this.wadah.setVisible(false) });
    this.titikFn = null;
  }

  update(zoom) {
    if (!this.wadah.visible || !this.titikFn) return;
    if (this.scene.time.now > this.sampai) { this.sembunyi(); return; }
    const p = this.titikFn();
    if (!p) { this.sembunyi(); return; }
    // jaga supaya gelembung tidak terpotong di tepi layar (penting di HP)
    const cam = this.scene.cameras.main;
    const sx = (p.x - cam.worldView.x) * zoom;
    const setengah = (this.lebar || 0) / 2 + 6;
    let geser = 0;
    if (sx < setengah) geser = setengah - sx;
    else if (sx > cam.width - setengah) geser = cam.width - setengah - sx;
    this.wadah.setPosition(p.x + geser / zoom, p.y).setScale(1 / zoom);
  }
}
