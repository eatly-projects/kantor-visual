// Kamera kantor: geser (seret mouse / jari), perbesar (roda mouse / cubit dua jari / tombol),
// ketuk ruangan untuk fokus, dan "lihat seluruh lantai".

const ZOOM_MAKS = 5;
const DURASI = 450;

export class Kamera {
  constructor(scene, { lebar, tinggi, saatKetuk }) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.lebar = lebar;
    this.tinggi = tinggi;
    this.saatKetuk = saatKetuk;
    this.modeSemua = true;
    this.tekan = null;
    this.cubit = null;
    scene.input.addPointer(1); // dua jari untuk cubit
    this.pasang();
    scene.scale.on('resize', () => { if (this.modeSemua) this.lihatSemua(false); });
  }

  zoomMin() {
    return Math.min(this.cam.width / (this.lebar + 32), this.cam.height / (this.tinggi + 48)) * 0.98;
  }

  batasi(z) {
    return Math.max(this.zoomMin(), Math.min(ZOOM_MAKS, z));
  }

  pasang() {
    const input = this.scene.input;
    input.on('pointerdown', (p) => {
      const aktif = [input.pointer1, input.pointer2].filter((x) => x && x.isDown);
      if (aktif.length >= 2) {
        const [a, b] = aktif;
        this.cubit = { jarak: jarakDuaJari(a, b), zoom: this.cam.zoom };
        this.tekan = null;
        return;
      }
      this.tekan = { x: p.x, y: p.y, sx: this.cam.scrollX, sy: this.cam.scrollY, waktu: p.downTime, seret: false };
    });
    input.on('pointermove', (p) => {
      if (this.cubit) {
        const a = input.pointer1;
        const b = input.pointer2;
        if (a.isDown && b.isDown) {
          const z = this.batasi(this.cubit.zoom * (jarakDuaJari(a, b) / Math.max(1, this.cubit.jarak)));
          this.zoomDi(z, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        return;
      }
      if (!this.tekan || !p.isDown) return;
      const dx = p.x - this.tekan.x;
      const dy = p.y - this.tekan.y;
      if (!this.tekan.seret && Math.hypot(dx, dy) > 6) this.tekan.seret = true;
      if (this.tekan.seret) {
        this.modeSemua = false;
        this.cam.setScroll(this.tekan.sx - dx / this.cam.zoom, this.tekan.sy - dy / this.cam.zoom);
        this.jagaDiLantai();
      }
    });
    input.on('pointerup', (p) => {
      if (this.cubit) {
        if (!input.pointer1.isDown && !input.pointer2.isDown) this.cubit = null;
        return;
      }
      if (this.tekan && !this.tekan.seret && p.upTime - this.tekan.waktu < 500) {
        const w = this.cam.getWorldPoint(p.x, p.y);
        this.saatKetuk(w.x, w.y);
      }
      this.tekan = null;
    });
    input.on('wheel', (p, _objek, _dx, dy) => {
      this.modeSemua = false;
      this.zoomDi(this.batasi(this.cam.zoom * Math.pow(1.0018, -dy)), p.x, p.y);
    });
  }

  // ubah zoom sambil menjaga titik di bawah jari/kursor tetap di tempat
  zoomDi(z, layarX, layarY) {
    const sebelum = this.cam.getWorldPoint(layarX, layarY);
    this.cam.setZoom(z);
    this.cam.preRender();
    const sesudah = this.cam.getWorldPoint(layarX, layarY);
    this.cam.setScroll(this.cam.scrollX + (sebelum.x - sesudah.x), this.cam.scrollY + (sebelum.y - sesudah.y));
  }

  // jangan sampai lantai hilang dari layar saat digeser
  jagaDiLantai() {
    const c = this.cam.midPoint;
    const x = Math.max(0, Math.min(this.lebar, c.x));
    const y = Math.max(0, Math.min(this.tinggi, c.y));
    if (x !== c.x || y !== c.y) this.cam.centerOn(x, y);
  }

  tombolZoom(faktor) {
    this.modeSemua = false;
    this.zoomDi(this.batasi(this.cam.zoom * faktor), this.cam.width / 2, this.cam.height / 2);
  }

  fokus(kotak, animasi = true) {
    const z = this.batasi(Math.min(this.cam.width / (kotak.width + 48), this.cam.height / (kotak.height + 64)));
    const cx = kotak.x + kotak.width / 2;
    const cy = kotak.y + kotak.height / 2;
    if (animasi) {
      this.cam.pan(cx, cy, DURASI, 'Sine.easeInOut', true);
      this.cam.zoomTo(z, DURASI, 'Sine.easeInOut', true);
    } else {
      this.cam.setZoom(z);
      this.cam.centerOn(cx, cy);
    }
  }

  lihatSemua(animasi = true) {
    this.modeSemua = true;
    this.fokus({ x: 0, y: -24, width: this.lebar, height: this.tinggi + 24 }, animasi);
  }
}

function jarakDuaJari(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
