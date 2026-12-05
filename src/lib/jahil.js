// T205: menjahili karakter kantor (permintaan Lutfi 6 Des 2026).
// - Colek (ketuk/klik): 1x kaget + sapaan status nyata, 2x ngomel, 3-4x joget, 5-6x jatuh, 7x+ ngambek.
// - Tekan lama: digelitik.
// - Tarik: karakter diangkat (kaki menjuntai, bayangan di lantai). Lepas cepat = dilempar: melambung, memantul di lantai
//   dan dinding, menabrak teman (domino), lalu bangun dan berjalan sendiri kembali ke meja / tempatnya.
// - Saling bereaksi: teman di dekatnya tertawa, menenangkan, ikut joget; sesekali dua orang santai mengobrol.
// - Kabar nyata: konfeti kecil saat tugas selesai, tim "pop" saat masuk ruangan.
// Fisika sederhana buatan sendiri (kecepatan + gravitasi + gesekan) dan hanya dihitung untuk karakter yang melayang.
// prefers-reduced-motion / ?efek=0: tanpa melayang, joget, guling, getar, konfeti; reaksi tetap ada sebagai teks.
// Semua kalimat di sini buatan sendiri: tidak memakai data papan / isi pekerjaan apa pun.

import Phaser from 'phaser';
import { TILE, IKON } from '../ukuran.js';
import { Celetuk } from './celetuk.js';

const GRAVITASI = 900; // px dunia / detik²
const TINGGI_PEGANG = 14; // seberapa tinggi karakter diangkat saat dipegang
const JEDA_COLEK = 1800; // ms: colekan dalam jeda ini dihitung beruntun
const AMBANG_SERET = 7; // px layar sebelum ketukan berubah jadi tarikan
const TEKAN_LAMA = 520; // ms
const LAJU_MAKS = 950;
const KERAS_JATUH = 420; // benturan sekeras ini = jatuh pusing

const KATA = {
  kaget: ['!', 'Eh!', 'Astaga!', 'Kaget, bos!'],
  ngomel: ['Apaan sih bos?', 'Ih, colek-colek!', 'Lagi kerja nih!', 'Bos, fokus dong', 'Geli tau!'],
  'ngomel-notulen': ['Catatan saya jadi miring!', 'Ssst, lagi mencatat'],
  'ngomel-asisten': ['Bos, saya profesional lho', 'Ada yang bisa dibantu… selain colek?'],
  joget: ['♪ Joget dulu!', '♪ Asik asik!', '♪ Goyang bos!'],
  jatuh: ['Aduh!', 'Gubrak!', 'Waduh…', 'Kepalaku…'],
  'jatuh-notulen': ['Kertas catatanku!', 'Aduh, catatanku!'],
  ngambek: ['Hmph! Ngambek.', 'Udah ah, ngambek!', 'Nggak mau ngomong!'],
  diam: ['…', 'Hmph.', '(pura-pura nggak denger)'],
  baikan: ['Yaudah, dimaafin', 'Oke, baikan', 'Jangan diulang ya bos'],
  gelitik: ['Hihihi! Geli!', 'Ampun bos, geli!', 'Wkwk stop!'],
  pegang: ['Eh eh eh!', 'Turunin aku!', 'Mau dibawa ke mana?', 'Waa, tinggi!'],
  'pegang-asisten': ['Bos, jas saya kusut nanti', 'Saya bisa jalan sendiri lho'],
  lempar: ['Waaaa!', 'Huaaa!', 'Tolooong!'],
  pelan: ['Fiuh, aman', 'Hampir aja', 'Mendarat mulus!', 'Lagi dong! …eh jangan'],
  bangun: ['Oke, balik kerja', 'Balik ke meja dulu', 'Kerjaan nunggu nih'],
  tertawa: ['Wkwkwk', 'Hahaha!', 'Kasian…', 'Pfft'],
  tenang: ['Sabar bro', 'Udah, sabar', 'Bos lagi iseng tuh'],
  ikut: ['♪ Ikut!', '♪ Gas!', '♪ Hore!'],
  tertabrak: ['Aw!', 'Woy!', 'Eh eh!', 'Hati-hati dong!'],
  misi: ['Lagi antar tugas, bos!', 'Nanti dulu, lagi tugas', 'Jangan sekarang, bos'],
  rayakan: ['Yeay!', 'Mantap!', 'Beres!', 'Hore!'],
  benturan: ['Duk!', 'Bruk!'],
};

const OBROLAN = [
  ['Udah makan siang?', 'Belum, nanti bareng'],
  ['Kopi?', 'Gas!'],
  ['Bos lagi liatin kita tuh', 'Pura-pura sibuk!'],
  ['Wifi kenceng hari ini', 'Alhamdulillah'],
  ['Weekend ke mana?', 'Rebahan aja'],
  ['Udah di-commit?', 'Udah dong'],
  ['Meja kamu rapi amat', 'Baru diberesin'],
  ['Semangat ya!', 'Kamu juga!'],
];
const OBROLAN_MALAM = [['Lembur lagi nih', 'Semangat!'], ['Udah malem aja', 'Bentar lagi pulang']];

const WARNA = { kaget: '#ffe27a', ngomel: '#ff9d8a', joget: '#9fe3ff', lucu: '#ffffff', emas: '#f3d48b' };
const WARNA_KONFETI = [0xf3d48b, 0xff8fa3, 0x8fd3ff, 0xa8f0a0, 0xffffff, 0xc9a7ff];

const acak = (daftar) => daftar[Math.floor(Math.random() * daftar.length)];

export class Jahil {
  constructor(scene) {
    this.s = scene;
    this.celetuk = new Celetuk(scene);
    this.calon = null; // { k, id, x, y, waktu, lama, timer }: jari baru menyentuh karakter
    this.pegang = null; // { k, id, sampel: [{x, y, t}] }: karakter sedang dipegang
    this.terbang = new Set(); // karakter yang sedang melayang
    this.bintang = new Map(); // karakter pusing -> { gambar, sampai }
    this.gesturKarakter = -1; // downTime sentuhan yang dimulai di atas karakter (kamera tidak memakai ketukan itu)
    this.jumlah = { colek: 0, lempar: 0 }; // untuk tes otomatis

    // gerak dikurangi: pilihan sistem (prefers-reduced-motion) atau ?efek=0
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.lembut = Boolean(mq && mq.matches) || scene.efek === false;
    if (mq && mq.addEventListener) mq.addEventListener('change', (e) => { this.lembut = e.matches || scene.efek === false; });

    this.buatTekstur();
    this.konfeti = scene.add.particles(0, 0, 'jahil-konfeti', {
      emitting: false, lifespan: { min: 700, max: 1200 }, speed: { min: 70, max: 150 }, angle: { min: 215, max: 325 },
      gravityY: 260, rotate: { min: 0, max: 360 }, scale: { start: 1, end: 0.7 }, alpha: { start: 1, end: 0 }, tint: WARNA_KONFETI,
    }).setDepth(9800);
    this.debu = scene.add.particles(0, 0, 'jahil-titik', {
      emitting: false, lifespan: 380, speed: { min: 15, max: 45 }, angle: { min: 180, max: 360 },
      scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.55, end: 0 }, tint: 0xd8cfbf,
    }).setDepth(8300);

    const input = scene.input;
    input.on('pointerdown', () => this.cekDuaJari());
    input.on('pointermove', (p) => this.gerak(p));
    input.on('pointerup', (p) => this.lepas(p));
    input.on('pointerupoutside', (p) => this.lepas(p));
    scene.game.events.on('blur', () => { if (this.pegang) this.lempar(this.pegang.k, 0, 0); this.batalCalon(); });

    // sesekali dua orang yang berdekatan mengobrol sendiri (hanya yang terlihat di layar)
    scene.time.addEvent({ delay: 9000, loop: true, callback: () => this.obrolanIseng() });
  }

  buatTekstur() {
    const tx = this.s.textures;
    const g = this.s.add.graphics();
    if (!tx.exists('jahil-konfeti')) { g.clear().fillStyle(0xffffff, 1).fillRect(0, 0, 4, 3); g.generateTexture('jahil-konfeti', 4, 3); }
    if (!tx.exists('jahil-titik')) { g.clear().fillStyle(0xffffff, 1).fillCircle(3, 3, 3); g.generateTexture('jahil-titik', 6, 6); }
    if (!tx.exists('jahil-bintang')) {
      const titik = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 1.9 : 4.4;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        titik.push({ x: 4.5 + Math.cos(a) * r, y: 4.5 + Math.sin(a) * r });
      }
      g.clear().fillStyle(0xffe066, 1).fillPoints(titik, true);
      g.generateTexture('jahil-bintang', 9, 9);
    }
    g.destroy();
  }

  // ---------- kalimat ----------
  kata(jenis, k) {
    const khusus = k && KATA[`${jenis}-${k.peran}`];
    return acak(khusus && Math.random() < 0.6 ? khusus : KATA[jenis]);
  }

  ucap(k, teks, warna = WARNA.lucu, besar = false) {
    this.celetuk.tampil(teks, () => (k.sprite.active && k.sprite.visible ? k.kepala() : null), { warna, besar, durasi: besar ? 1000 : 1500 });
  }

  // ---------- pasang ke karakter ----------
  pasang(k) {
    k.sprite.on('pointerdown', (p) => this.tekan(k, p));
  }

  // true: kamera jangan menggeser / memfokuskan ruangan untuk sentuhan ini
  sibuk(p) {
    return Boolean(this.calon || this.pegang) || (p && p.downTime === this.gesturKarakter);
  }

  tekan(k, p) {
    if (this.calon || this.pegang || this.duaJari()) return;
    this.gesturKarakter = p.downTime;
    this.s.game.events.emit('jahil-mulai'); // petunjuk "coba colek…" di HUD ditutup
    this.calon = { k, id: p.id, x: p.x, y: p.y, lama: false };
    this.calon.timer = this.s.time.delayedCall(TEKAN_LAMA, () => {
      if (!this.calon || this.calon.k !== k) return;
      this.calon.lama = true;
      this.gelitik(k);
    });
  }

  batalCalon() {
    if (this.calon && this.calon.timer) this.calon.timer.remove();
    this.calon = null;
  }

  duaJari() {
    const i = this.s.input;
    return Boolean(i.pointer1 && i.pointer2 && i.pointer1.isDown && i.pointer2.isDown);
  }

  // jari kedua menyentuh layar (cubit untuk zoom): lepaskan karakter
  cekDuaJari() {
    if (!this.duaJari()) return;
    if (this.pegang) this.lempar(this.pegang.k, 0, 0);
    this.batalCalon();
  }

  gerak(p) {
    if (this.calon && p.id === this.calon.id && p.isDown) {
      if (Math.hypot(p.x - this.calon.x, p.y - this.calon.y) > AMBANG_SERET) {
        const { k } = this.calon;
        this.batalCalon();
        if (this.bisaDiangkat(k)) this.mulaiPegang(k, p);
        else if (k.misi) this.ucap(k, this.kata('misi', k), WARNA.emas);
      }
    }
    if (this.pegang && p.id === this.pegang.id) this.ikuti(p);
  }

  lepas(p) {
    if (this.pegang && p.id === this.pegang.id) {
      const v = this.lajuLepas();
      this.lempar(this.pegang.k, v.x, v.y);
      return;
    }
    if (this.calon && p.id === this.calon.id) {
      const { k, lama } = this.calon;
      this.batalCalon();
      if (!lama) this.colek(k);
    }
  }

  bisaDiangkat(k) {
    return Boolean(k.sprite.active && k.sprite.visible && !k.pergi && !k.misi && k.siap !== false && !this.terbang.has(k));
  }

  // ---------- dipegang ----------
  mulaiPegang(k, p) {
    this.hentikan(k);
    this.s.tweens.killTweensOf(k); // misalnya sedang bergeser dari atas meja
    k.ditahan = true;
    k.jahil = 'pegang';
    k.jalur = [];
    if (k.istirahat) { k.istirahat = null; if (k.ikonTambahan === IKON.kopi) k.ikonTambahan = null; }
    k.sorot(false);
    k.animPaksa = { kunci: `jalan-bawah-${k.lembar}`, balik: false }; // kaki menendang-nendang
    k.efek.dy = -TINGGI_PEGANG;
    this.pegang = { k, id: p.id, sampel: [] };
    this.ikuti(p);
    this.ucap(k, this.kata('pegang', k), WARNA.kaget);
  }

  ikuti(p) {
    const { k, sampel } = this.pegang;
    const cam = this.s.cameras.main;
    const w = cam.getWorldPoint(p.x, p.y);
    const kini = this.s.time.now;
    const xLama = k.x;
    // kepala berada tepat di bawah jari / kursor
    k.x = Phaser.Math.Clamp(w.x, 4, this.s.lebar - 4);
    k.y = Phaser.Math.Clamp(w.y + 30 + TINGGI_PEGANG, 8, this.s.tinggi - 2);
    sampel.push({ x: w.x, y: w.y, t: kini });
    while (sampel.length > 2 && kini - sampel[0].t > 110) sampel.shift();
    // berayun seperti bandul mengikuti arah tarikan
    const target = Phaser.Math.Clamp((k.x - xLama) * -0.06, -0.55, 0.55);
    k.efek.rot += (target - k.efek.rot) * 0.35;
  }

  lajuLepas() {
    const { sampel } = this.pegang;
    const kini = this.s.time.now;
    if (sampel.length < 2 || kini - sampel[sampel.length - 1].t > 90) return { x: 0, y: 0 }; // sudah diam sebelum dilepas
    const a = sampel[0];
    const b = sampel[sampel.length - 1];
    const dt = Math.max(16, b.t - a.t) / 1000;
    let vx = (b.x - a.x) / dt;
    let vy = (b.y - a.y) / dt;
    const laju = Math.hypot(vx, vy);
    if (laju > LAJU_MAKS) { vx *= LAJU_MAKS / laju; vy *= LAJU_MAKS / laju; }
    return { x: vx, y: vy };
  }

  // ---------- dilempar ----------
  lempar(k, vx, vy) {
    if (this.pegang && this.pegang.k === k) this.pegang = null;
    this.jumlah.lempar += 1;
    const laju = Math.hypot(vx, vy);
    if (this.lembut) {
      // gerak dikurangi: diturunkan di tempat, tanpa melayang
      k.efek.dy = 0;
      k.efek.rot = 0;
      this.mendarat(k, 0);
      return;
    }
    k.jahil = 'terbang';
    k.fisika = { vx, vy, z: TINGGI_PEGANG, vz: laju > 60 ? 70 + laju * 0.22 : 0, keras: 0, tabrak: new Set(), putar: Phaser.Math.Clamp(vx / 260, -9, 9) };
    this.terbang.add(k);
    if (laju > 260) this.ucap(k, this.kata('lempar', k), WARNA.kaget);
  }

  dinding(x, y) {
    const g = this.s.gridDinding;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (!g || ty < 0 || ty >= g.length || tx < 0 || tx >= g[0].length) return true;
    return g[ty][tx] === 1;
  }

  langkahFisika(k, d) {
    const f = k.fisika;
    f.vz -= GRAVITASI * d;
    f.z += f.vz * d;
    const bebas = this.dinding(k.x, k.y); // terlanjur di atas dinding saat dilepas: biarkan keluar dulu
    const nx = k.x + f.vx * d;
    if (!bebas && this.dinding(nx, k.y)) { this.bentur(k, Math.abs(f.vx)); f.vx = -f.vx * 0.45; } else k.x = nx;
    const ny = k.y + f.vy * d;
    if (!bebas && this.dinding(k.x, ny)) { this.bentur(k, Math.abs(f.vy)); f.vy = -f.vy * 0.45; } else k.y = ny;
    k.x = Phaser.Math.Clamp(k.x, 2, this.s.lebar - 2);
    k.y = Phaser.Math.Clamp(k.y, 4, this.s.tinggi - 1);

    if (f.z <= 0) {
      f.z = 0;
      const keras = -f.vz;
      if (keras > 130) {
        // memantul di lantai
        f.keras = Math.max(f.keras, keras + Math.hypot(f.vx, f.vy) * 0.35);
        f.vz = keras * 0.36;
        f.vx *= 0.75;
        f.vy *= 0.75;
        this.debu.explode(5, k.x, k.y);
        this.gepeng(k);
      } else {
        f.vz = 0;
        const gesek = Math.exp(-8 * d);
        f.vx *= gesek;
        f.vy *= gesek;
      }
    }
    // berputar di udara, makin cepat makin berputar; di lantai berhenti berputar
    if (f.z > 0) k.efek.rot += f.putar * d;
    else k.efek.rot *= Math.exp(-10 * d);
    k.efek.dy = -f.z;

    // menabrak teman yang berdiri / duduk di dekat lintasan rendah (domino)
    const laju = Math.hypot(f.vx, f.vy);
    if (f.z < 16 && laju > 150) {
      for (const o of this.s.semuaKarakter()) {
        if (o === k || f.tabrak.has(o) || !o.sprite.visible || o.pergi || this.terbang.has(o) || o === this.pegang?.k) continue;
        if (Math.abs(o.x - k.x) < 9 && Math.abs(o.y - k.y) < 8) {
          f.tabrak.add(o);
          f.vx *= 0.55;
          f.vy *= 0.55;
          this.tertabrak(o);
        }
      }
    }
    if (f.z === 0 && f.vz === 0 && laju < 16) this.mendarat(k, f.keras);
  }

  bentur(k, laju) {
    if (laju < 220) return;
    if (k.fisika) k.fisika.keras = Math.max(k.fisika.keras, laju);
    this.ucap(k, acak(KATA.benturan), WARNA.ngomel);
    if (!this.lembut && laju > 420) this.s.cameras.main.shake(110, 0.0025);
  }

  gepeng(k) {
    if (this.lembut) return;
    this.s.tweens.add({ targets: k.efek, sy: 0.78, sx: 1.18, duration: 60, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { k.efek.sx = 1; k.efek.sy = 1; } });
  }

  mendarat(k, keras) {
    this.terbang.delete(k);
    k.fisika = null;
    k.efek.dy = 0;
    const t = this.petakTerbuka(k.x, k.y);
    k.tx = t.tx;
    k.ty = t.ty;
    const cx = t.tx * TILE + TILE / 2;
    const cy = t.ty * TILE + TILE - 1;
    if (Math.abs(cx - k.x) > TILE || Math.abs(cy - k.y) > TILE) {
      // jatuh di atas meja / perabot: bergeser ke lantai terdekat
      this.s.tweens.add({ targets: k, x: cx, y: cy, duration: 220, ease: 'Quad.easeOut' });
    }
    if (keras >= KERAS_JATUH) {
      this.jatuh(k, 1700);
      return;
    }
    k.animPaksa = null;
    if (!this.lembut) this.s.tweens.add({ targets: k.efek, rot: 0, duration: 200 });
    else k.efek.rot = 0;
    this.ucap(k, this.kata('pelan', k));
    this.reaksiTetangga(k, Math.random() < 0.5 ? 'tertawa' : 'tenang', 1);
    k.jahil = 'mendarat';
    this.s.time.delayedCall(650, () => { if (k.jahil === 'mendarat') this.pulang(k); });
  }

  // petak lantai yang bisa diinjak paling dekat (bukan dinding / meja)
  petakTerbuka(x, y) {
    const grid = this.s.grid;
    const H = grid.length;
    const W = grid[0].length;
    const sx = Phaser.Math.Clamp(Math.floor(x / TILE), 0, W - 1);
    const sy = Phaser.Math.Clamp(Math.floor(y / TILE), 0, H - 1);
    for (let r = 0; r <= 12; r++) {
      let terbaik = null;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const tx = sx + dx;
          const ty = sy + dy;
          if (ty < 0 || ty >= H || tx < 0 || tx >= W || grid[ty][tx] === 1) continue;
          const jarak = Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y);
          if (!terbaik || jarak < terbaik.jarak) terbaik = { tx, ty, jarak };
        }
      }
      if (terbaik) return terbaik;
    }
    return { tx: sx, ty: sy };
  }

  // selesai dijahili: kembali ke tempat yang benar menurut status kerja nyata
  pulang(k) {
    if (!k.sprite.active) return;
    k.ditahan = false;
    k.animPaksa = null;
    k.jahil = null;
    this.s.tweens.killTweensOf(k.efek);
    Object.assign(k.efek, { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 });
    this.s.pulangkan(k);
  }

  // hentikan semua efek jahil pada karakter (tanpa memindahkannya)
  hentikan(k) {
    this.s.tweens.killTweensOf(k.efek);
    const b = this.bintang.get(k);
    if (b) { b.gambar.forEach((g) => g.destroy()); this.bintang.delete(k); }
    if (k.timerJoget) { k.timerJoget.remove(); k.timerJoget = null; }
  }

  // dipakai adegan saat karakter harus segera bertugas / pulang / dihapus: lepaskan dari semua jahilan
  batal(k) {
    if (!k || !k.jahil) return;
    this.hentikan(k);
    if (this.pegang && this.pegang.k === k) this.pegang = null;
    if (this.calon && this.calon.k === k) this.batalCalon();
    this.terbang.delete(k);
    k.fisika = null;
    k.ditahan = false;
    k.animPaksa = null;
    k.jahil = null;
    Object.assign(k.efek, { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 });
    const t = this.petakTerbuka(k.x, k.y);
    k.tx = t.tx;
    k.ty = t.ty;
  }

  // ---------- colek ----------
  colek(k) {
    if (!k.sprite.active || k.jahil === 'terbang' || k.jahil === 'pegang') return;
    this.jumlah.colek += 1;
    const kini = this.s.time.now;
    const c = k.colek || (k.colek = { n: 0, t: 0 });
    if (kini - c.t > JEDA_COLEK) c.n = 0;
    c.n += 1;
    c.t = kini;
    if (c.n === 1) this.s.sapa(k); // sapaan status nyata tetap muncul di colekan pertama
    if (k.ngambekSampai && kini < k.ngambekSampai) { this.ucap(k, acak(KATA.diam)); return; }
    if (k.misi || k.pergi) { this.kaget(k, true); if (c.n > 1) this.ucap(k, this.kata('misi', k), WARNA.emas); return; }
    if (k.jahil === 'jatuh') { this.ucap(k, acak(['Zzz…', 'Bintangnya banyak…', 'Aduh…'])); return; }
    if (c.n === 1) this.kaget(k);
    else if (c.n === 2) this.ngomel(k);
    else if (c.n <= 4) this.joget(k);
    else if (c.n <= 6) this.jatuh(k, 1500);
    else { c.n = 0; this.ngambek(k); }
  }

  kaget(k, kecil = false) {
    this.ucap(k, kecil ? '!' : this.kata('kaget', k), WARNA.kaget, true);
    if (this.lembut || k.jahil) return;
    this.s.tweens.killTweensOf(k.efek);
    this.urut(k.efek, [
      { sy: 0.8, sx: 1.15, duration: 70, ease: 'Quad.easeOut' },
      { sy: 1.1, sx: 0.92, dy: kecil ? -4 : -8, duration: 130, ease: 'Quad.easeOut' },
      { sy: 1, sx: 1, dy: 0, duration: 260, ease: 'Bounce.easeOut' },
    ]);
  }

  ngomel(k) {
    this.ucap(k, this.kata('ngomel', k), WARNA.ngomel);
    this.reaksiTetangga(k, 'tenang', 1, 0.6);
    if (this.lembut || k.jahil) return;
    this.s.tweens.killTweensOf(k.efek);
    this.s.tweens.add({ targets: k.efek, dx: { from: -2, to: 2 }, duration: 55, yoyo: true, repeat: 3, onComplete: () => { k.efek.dx = 0; } });
  }

  joget(k, ikut = false) {
    if (k.jahil && k.jahil !== 'joget') return;
    this.ucap(k, ikut ? acak(KATA.ikut) : this.kata('joget', k), WARNA.joget);
    if (!ikut) this.reaksiTetangga(k, 'ikut', 2, 0.65);
    if (this.lembut) return;
    const baru = k.jahil !== 'joget';
    k.jahil = 'joget';
    k.animPaksa = { kunci: `jalan-bawah-${k.lembar}`, balik: false };
    this.s.tweens.killTweensOf(k.efek);
    k.efek.dx = 0;
    k.efek.dy = 0;
    this.s.tweens.add({ targets: k.efek, dx: { from: -2.5, to: 2.5 }, duration: 170, yoyo: true, repeat: 5, ease: 'Sine.easeInOut' });
    this.s.tweens.add({ targets: k.efek, dy: -3, duration: 85, yoyo: true, repeat: 11, ease: 'Quad.easeOut' });
    if (baru) {
      let n = 0;
      k.timerJoget = this.s.time.addEvent({
        delay: 340, repeat: 5, callback: () => {
          n += 1;
          if (k.animPaksa) k.animPaksa = { kunci: k.animPaksa.kunci, balik: n % 2 === 1 };
          if (n % 2 === 0) this.celetuk.tampil(acak(['♪', '♫']), () => (k.sprite.active ? { x: k.kepala().x + (n % 4 ? 8 : -8), y: k.kepala().y } : null), { warna: WARNA.joget, durasi: 900 });
        },
      });
    }
    this.s.time.delayedCall(2100, () => {
      if (k.jahil !== 'joget') return;
      if (k.timerJoget) { k.timerJoget.remove(); k.timerJoget = null; }
      k.jahil = null;
      k.animPaksa = null;
      this.s.tweens.killTweensOf(k.efek);
      Object.assign(k.efek, { dx: 0, dy: 0 });
      this.s.samakan(); // status kerja yang berubah selama joget langsung diikuti
    });
  }

  jatuh(k, durasi) {
    this.hentikan(k);
    k.jahil = 'jatuh';
    k.ditahan = true;
    k.jalur = [];
    k.animPaksa = { kunci: `diam-bawah-${k.lembar}`, balik: false };
    this.ucap(k, this.kata('jatuh', k), WARNA.ngomel);
    this.reaksiTetangga(k, 'tertawa', 2);
    if (!this.lembut) {
      const arah = k.efek.rot < 0 || (k.efek.rot === 0 && Math.random() < 0.5) ? -1 : 1;
      this.s.tweens.add({ targets: k.efek, rot: arah * Math.PI / 2, dx: arah * 3, dy: 0, sx: 1, sy: 1, duration: 260, ease: 'Quad.easeIn' });
      this.pusing(k, durasi);
    }
    this.s.time.delayedCall(durasi, () => {
      if (k.jahil !== 'jatuh') return;
      k.jahil = 'bangun';
      const selesai = () => { if (k.jahil === 'bangun') { this.ucap(k, this.kata('bangun', k)); this.pulang(k); } };
      if (this.lembut) { selesai(); return; }
      this.urut(k.efek, [
        { rot: 0, dx: 0, duration: 320, ease: 'Back.easeOut' },
        { dx: { from: -1.5, to: 1.5 }, duration: 60, yoyo: true, repeat: 2 },
      ], selesai);
    });
  }

  pusing(k, durasi) {
    const lama = this.bintang.get(k);
    if (lama) lama.gambar.forEach((g) => g.destroy());
    const gambar = [0, 1, 2].map(() => this.s.add.image(0, 0, 'jahil-bintang').setDepth(9840));
    this.bintang.set(k, { gambar, sampai: this.s.time.now + durasi });
  }

  ngambek(k) {
    k.ngambekSampai = this.s.time.now + 4500;
    this.ucap(k, this.kata('ngambek', k), WARNA.ngomel);
    this.reaksiTetangga(k, 'tenang', 1);
    if (!k.jahil) {
      k.jahil = 'ngambek';
      k.animPaksa = { kunci: `diam-atas-${k.lembar}`, balik: false }; // membelakangi bos
    }
    this.s.time.delayedCall(4500, () => {
      if (k.jahil === 'ngambek') { k.jahil = null; k.animPaksa = null; this.s.samakan(); }
      if (k.sprite.active) this.ucap(k, acak(KATA.baikan));
    });
  }

  gelitik(k) {
    if (k.jahil === 'terbang' || k.jahil === 'pegang') return;
    this.ucap(k, this.kata('gelitik', k), WARNA.kaget);
    if (k.colek) k.colek.n = 0;
    if (this.lembut || k.jahil) return;
    this.s.tweens.killTweensOf(k.efek);
    this.s.tweens.add({ targets: k.efek, dx: { from: -1.2, to: 1.2 }, sy: 0.93, duration: 40, yoyo: true, repeat: 7, onComplete: () => { k.efek.dx = 0; k.efek.sy = 1; } });
  }

  tertabrak(o) {
    if (o.misi || o.pergi || o.siap === false) { this.ucap(o, '!', WARNA.kaget, true); return; }
    if (o.jahil === 'jatuh') return;
    if (this.pegang && this.pegang.k === o) return;
    this.ucap(o, acak(KATA.tertabrak), WARNA.ngomel);
    this.jatuh(o, 1300);
  }

  // ---------- saling bereaksi ----------
  tetangga(k, radius = 64) {
    return this.s.semuaKarakter()
      .filter((o) => o !== k && o.sprite.visible && !o.pergi && !o.ditahan && !this.terbang.has(o) && Math.hypot(o.x - k.x, o.y - k.y) < radius)
      .sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
  }

  reaksiTetangga(k, jenis, maks, peluang = 0.85) {
    const daftar = this.tetangga(k).slice(0, 3).filter(() => Math.random() < peluang).slice(0, maks);
    daftar.forEach((o, i) => {
      this.s.time.delayedCall(260 + i * 320 + Math.random() * 200, () => {
        if (!o.sprite.active || o.ditahan || o.pergi) return;
        if (jenis === 'ikut') { if (!o.misi && !o.jahil) this.joget(o, true); return; }
        this.ucap(o, acak(KATA[jenis]));
        if (!this.lembut && !o.jahil) this.urut(o.efek, [{ dy: -3, duration: 90, ease: 'Quad.easeOut' }, { dy: 0, duration: 140, ease: 'Bounce.easeOut' }]);
      });
    });
  }

  obrolanIseng() {
    if (Math.random() > 0.4 || this.pegang) return;
    const cam = this.s.cameras.main;
    const terlihat = this.s.semuaKarakter().filter((k) => k.sprite.visible && !k.pergi && !k.misi && !k.jahil && !k.berjalan()
      && k.status === 'idle' && cam.worldView.contains(k.x, k.y - 16));
    if (!terlihat.length) return;
    const a = acak(terlihat);
    const b = this.tetangga(a, 48).find((o) => !o.jahil && !o.misi && o.status === 'idle');
    if (!b) return;
    const [satu, dua] = acak(this.s.fase && this.s.fase.malam && Math.random() < 0.5 ? OBROLAN_MALAM : OBROLAN);
    this.ucap(a, satu);
    this.s.time.delayedCall(1300, () => { if (b.sprite.active && b.sprite.visible) this.ucap(b, dua); });
  }

  // ---------- kabar nyata ----------
  // tugas selesai: konfeti kecil di atas Manajer Proyek, tim di ruangan itu bersorak
  rayakan(pm, anggota = []) {
    const p = pm.kepala();
    if (!this.lembut) this.konfeti.explode(26, p.x, p.y - 4);
    anggota.filter((o) => o !== pm && o.sprite.visible && !o.pergi).slice(0, 4).forEach((o, i) => {
      this.s.time.delayedCall(150 + i * 180, () => {
        if (!o.sprite.active) return;
        this.ucap(o, acak(KATA.rayakan), WARNA.emas);
        if (!this.lembut && !o.jahil) this.urut(o.efek, [{ dy: -6, duration: 140, ease: 'Quad.easeOut' }, { dy: 0, duration: 260, ease: 'Bounce.easeOut' }]);
      });
    });
  }

  // anggota tim muncul di pintu dengan "pop" halus
  muncul(k) {
    if (this.lembut) return;
    k.efek.sx = 0.6;
    k.efek.sy = 0.6;
    this.s.tweens.add({ targets: k.efek, sx: 1, sy: 1, duration: 280, ease: 'Back.easeOut' });
  }

  // riak emas kecil di titik ketukan lantai
  riak(x, y) {
    if (this.lembut) return;
    const z = this.s.cameras.main.zoom;
    const c = this.s.add.circle(x, y, 14 / z).setStrokeStyle(2 / z, 0xe8c987, 0.9).setDepth(9700).setScale(0.2);
    this.s.tweens.add({ targets: c, scale: 1, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
  }

  // tween berurutan (tanpa bergantung pada versi API rantai tween)
  urut(target, langkah, selesai) {
    const jalan = (i) => {
      if (i >= langkah.length) { if (selesai) selesai(); return; }
      this.s.tweens.add({ targets: target, ...langkah[i], onComplete: () => jalan(i + 1) });
    };
    jalan(0);
  }

  // ---------- tiap frame ----------
  update(dt, zoom) {
    const d = Math.min(dt, 100) / 1000;
    if (this.terbang.size) {
      const langkah = Math.max(1, Math.ceil(d / (1 / 120)));
      for (const k of [...this.terbang]) {
        if (!k.sprite.active) { this.terbang.delete(k); continue; }
        for (let i = 0; i < langkah && k.fisika; i++) this.langkahFisika(k, d / langkah);
      }
    }
    // bintang berputar di atas kepala yang pusing
    const kini = this.s.time.now;
    for (const [k, b] of this.bintang) {
      if (!k.sprite.active || kini > b.sampai) { b.gambar.forEach((g) => g.destroy()); this.bintang.delete(k); continue; }
      // kepala karakter yang terguling ada di samping kakinya
      const miring = Math.sin(k.efek.rot);
      const hx = k.x + k.efek.dx + miring * 24;
      const hy = k.bawah + k.efek.dy - Math.cos(k.efek.rot) * 24 - 6;
      b.gambar.forEach((g, i) => {
        const a = kini / 260 + (i * Math.PI * 2) / 3;
        g.setPosition(hx + Math.cos(a) * 8, hy + Math.sin(a) * 3).setDepth(k.sprite.depth + (Math.sin(a) > 0 ? 1 : -1));
      });
    }
    this.celetuk.update(zoom);
  }

  // untuk tes otomatis
  keadaan() {
    return { ...this.jumlah, terbang: this.terbang.size, pegang: Boolean(this.pegang), lembut: this.lembut };
  }
}
