// Denah lantai kantor dalam format Tiled JSON, dibuat dari config/ruangan.json.
// Susunan: Lantai Atas (ruang Asisten Pribadi) | lobi (resepsionis, bar kopi, lounge) | ruangan project 4 kolom.

import { T, KOLOM_TILESET } from './tileset.js';

export const RUANG_W = 16;
export const RUANG_H = 12;
const CELAH = 2;
const KOLOM_RUANG = 4;
const TILE = 16;

export function buatPeta({ ruangan, tileset, ukuranPerabot }) {
  const W = 2 + KOLOM_RUANG * RUANG_W + (KOLOM_RUANG - 1) * CELAH + 2; // 74
  const barisRuang = Math.max(1, Math.ceil(ruangan.length / KOLOM_RUANG));
  const Y_LANTAI = 15; // atap gedung utama
  const Y_RUANG = 29; // baris ruangan pertama
  const H = Y_RUANG + barisRuang * (RUANG_H + CELAH) + 1;

  const lantai = new Array(W * H).fill(0);
  const dinding = new Array(W * H).fill(0);
  const set = (data, x, y, id) => { if (x >= 0 && y >= 0 && x < W && y < H) data[y * W + x] = id + 1; };

  const perabot = [];
  const titik = [];
  const daerah = [];
  const lampu = [];
  const label = [];
  let idObjek = 1;

  const prop = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([name, value]) => ({
    name, value, type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? (Number.isInteger(value) ? 'int' : 'float') : 'string',
  }));

  // taruh perabot: tx,ty = kotak kiri-atas gambar; geserY = geser pixel; tapak = kotak yang menghalangi
  function taruh(gambar, tx, ty, { geserX = 0, geserY = 0, tapak, halang = true, biaya, balik = false, kedalaman, atas = false } = {}) {
    const [w, h] = ukuranPerabot[gambar];
    const x = tx * TILE + geserX;
    const y = ty * TILE + geserY;
    // tapak bawaan: baris paling bawah gambar
    const tp = tapak || [tx, ty + Math.max(1, Math.round(h / TILE)) - 1, Math.max(1, Math.round(w / TILE)), 1];
    perabot.push({
      id: idObjek++, name: gambar, type: 'perabot', x, y, width: w, height: h, rotation: 0, visible: true,
      properties: prop({ halang, biaya, balik, kedalaman, atas, tapakX: tp[0], tapakY: tp[1], tapakW: tp[2], tapakH: tp[3] }),
    });
  }
  function tandai(nama, tx, ty, p) {
    titik.push({
      id: idObjek++, name: nama, type: p.jenis, point: true, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2,
      width: 0, height: 0, rotation: 0, visible: true, properties: prop(p),
    });
  }
  function nyala(tx, ty, p) {
    lampu.push({ id: idObjek++, name: 'lampu', type: 'lampu', point: true, x: tx * TILE, y: ty * TILE, width: 0, height: 0, rotation: 0, visible: true, properties: prop(p) });
  }

  const pilihMarmer = (x, y) => ((x % 6 === 3 && y % 6 === 3) ? T.marmer3 : [T.marmer0, T.marmer1, T.marmer2][(x * 7 + y * 13) % 3]);
  const pilihKayu = (x, y) => [T.kayu0, T.kayu1, T.kayu2][(x + y * 3) % 3];

  // ====================== LANTAI ATAS: RUANG ASISTEN PRIBADI ======================
  const PW = 34;
  const PX = Math.floor((W - PW) / 2); // 20
  const PH = 14;
  for (let y = 0; y < PH; y++) {
    for (let x = PX; x < PX + PW; x++) {
      set(lantai, x, y, [T.gelap0, T.gelap1][(x + y) % 2]);
      const sisi = x === PX || x === PX + PW - 1;
      if (y === 0) set(dinding, x, y, T.luarAtas);
      else if (sisi && y < PH - 1) set(dinding, x, y, T.luarSisi);
      else if (y === 1 || y === 2) {
        const tiang = (x - PX) % 8 === 0;
        const v = Math.floor((x - PX) / 2) % 4;
        set(dinding, x, y, tiang ? (y === 1 ? T.tiangAtas : T.tiangBawah) : T[`jendela${y === 1 ? 'Atas' : 'Bawah'}Siang${v}`]);
      } else if (y === PH - 1) {
        // pintu lift Lantai Atas di tengah dinding bawah
        if (x === PX + 16) set(dinding, x, y, T.liftKiriBawah);
        else if (x === PX + 17) set(dinding, x, y, T.liftKananBawah);
        else set(dinding, x, y, sisi ? T.tiangKacaEmas : T.kacaHEmas);
      }
    }
  }
  tandai('lift-atas', PX + 16, PH - 2, { jenis: 'lift', hadap: 'bawah', ruang: 'asisten' });
  label.push({ teks: 'Lift', x: (PX + 17) * TILE, y: PH * TILE + 6, jenis: 'kecil' });
  // karpet merah-emas
  karpet9(lantai, set, PX + 11, 6, 12, 6, 'karpetMerah');
  taruh('meja-eksekutif', PX + 15, 6, { tapak: [PX + 15, 7, 3, 1] });
  taruh('kursi-eksekutif', PX + 16, 4, { geserY: 8, halang: false, kedalaman: -2 });
  tandai('asisten-kursi', PX + 16, 5, { jenis: 'asisten', hadap: 'bawah', ruang: 'asisten' });
  tandai('asisten-jendela', PX + 20, 3, { jenis: 'asisten-santai', hadap: 'atas', ruang: 'asisten' });
  tandai('asisten-akuarium', PX + 27, 5, { jenis: 'asisten-santai', hadap: 'atas', ruang: 'asisten' });
  taruh('akuarium', PX + 26, 3, { tapak: [PX + 26, 4, 3, 1] });
  // lounge kulit cokelat
  taruh('sofa-cokelat-depan', PX + 4, 4, { halang: false, biaya: 8 });
  taruh('meja-kopi', PX + 4, 5, { tapak: [PX + 4, 5, 2, 2] });
  taruh('kopi', PX + 5, 5, { geserY: 4, halang: false, atas: true });
  taruh('sofa-cokelat-belakang', PX + 4, 7, { halang: false, biaya: 8 });
  taruh('sofa-cokelat-samping', PX + 3, 5, { halang: false, biaya: 8 });
  taruh('sofa-cokelat-samping', PX + 6, 5, { halang: false, biaya: 8, balik: true });
  tandai('asisten-sofa', PX + 4, 4, { jenis: 'asisten-santai', hadap: 'bawah', ruang: 'asisten' });
  // T174: karakter Notulen Ruang Asisten berdiri di samping rak buku
  tandai('asisten-notulen', PX + 12, 4, { jenis: 'notulen', ruang: 'asisten', hadap: 'bawah' });
  taruh('rak-buku-ganda', PX + 9, 3, { tapak: [PX + 9, 4, 2, 1] });
  taruh('tanaman-besar', PX + 1, 2, { tapak: [PX + 1, 4, 2, 1] });
  taruh('tanaman-besar', PX + PW - 3, 9, { tapak: [PX + PW - 3, 11, 2, 1] });
  taruh('tanaman', PX + 1, 10, { tapak: [PX + 1, 11, 1, 1] });
  taruh('lukisan-besar', PX + 30, 3, { halang: false, atas: true, geserY: -6 });
  taruh('meja-rapat', PX + 24, 7, { tapak: [PX + 24, 8, 3, 3] });
  for (let i = 0; i < 3; i++) taruh('kursi-kantor', PX + 24 + i, 6, { halang: false, geserY: 10, kedalaman: -12 });
  taruh('tanaman-2', PX + 22, 11, { tapak: [PX + 22, 11, 1, 1] });
  nyala(PX + 16.5, 7, { warna: '#ffc978', radius: 110, kuat: 0.9 });
  nyala(PX + 5, 6, { warna: '#ffb45e', radius: 80, kuat: 0.7 });
  nyala(PX + 27.5, 4.5, { warna: '#6fd3ff', radius: 60, kuat: 0.7 });
  daerah.push(kotakDaerah('asisten', 'Ruang Asisten Pribadi', 'eksekutif', PX, 0, PW, PH));
  label.push({ teks: 'Ruang Asisten Pribadi · Lantai Atas', x: (PX + PW / 2) * TILE, y: -6, jenis: 'ruang', ruang: 'asisten' });

  // ====================== GEDUNG UTAMA ======================
  for (let y = Y_LANTAI; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tepi = x === 0 || x === W - 1 || y === H - 1;
      set(lantai, x, y, [T.teraso0, T.teraso1][(x * 3 + y) % 2]);
      if (y === Y_LANTAI) { set(dinding, x, y, T.luarAtas); continue; }
      if (y === Y_LANTAI + 1 || y === Y_LANTAI + 2) {
        if (x === 0 || x === W - 1) { set(dinding, x, y, T.luarSisi); continue; }
        const atas = y === Y_LANTAI + 1;
        if (x === 36 || x === 37) {
          set(dinding, x, y, T[`lift${x === 36 ? 'Kiri' : 'Kanan'}${atas ? 'Atas' : 'Bawah'}`]);
          continue;
        }
        const tiang = x % 7 === 0;
        const v = Math.floor(x / 2) % 4;
        set(dinding, x, y, tiang ? (atas ? T.tiangAtas : T.tiangBawah) : T[`jendela${atas ? 'Atas' : 'Bawah'}Siang${v}`]);
        continue;
      }
      if (tepi) set(dinding, x, y, y === H - 1 ? T.luarAtas : T.luarSisi);
    }
  }
  // lobi marmer
  const LOBI_Y0 = Y_LANTAI + 3; // 18
  const LOBI_Y1 = Y_RUANG - 2; // 27
  for (let y = LOBI_Y0; y <= LOBI_Y1; y++) for (let x = 1; x < W - 1; x++) set(lantai, x, y, pilihMarmer(x, y));
  daerah.push(kotakDaerah('lobi', 'Lobi', 'lobi', 1, LOBI_Y0, W - 2, LOBI_Y1 - LOBI_Y0 + 1));

  // resepsionis + lift, karpet biru-emas dan bangku tunggu di depannya
  karpet9(lantai, set, 31, 22, 13, 5, 'karpetBiru');
  taruh('meja-resepsionis', 35, 20, { tapak: [35, 20, 4, 2] });
  for (const x of [33, 34, 40, 41]) taruh('bangku-biru', x, 24, { halang: false, biaya: 8 });
  taruh('tanaman-besar', 36, 23, { tapak: [36, 25, 2, 1] });
  // dua air mancur marmer di lobi
  for (const x of [20, 48]) {
    taruh('air-mancur', x, 21, { tapak: [x, 22, 3, 2] });
    nyala(x + 1.5, 22.5, { warna: '#7fd6ff', radius: 70, kuat: 0.55 });
  }
  taruh('tanaman-besar', 32, 17, { tapak: [32, 19, 2, 1] });
  taruh('tanaman-besar', 40, 17, { tapak: [40, 19, 2, 1] });
  label.push({ teks: 'Lift ke Lantai Atas', x: 37 * TILE, y: (Y_LANTAI + 1) * TILE - 4, jenis: 'kecil' });
  tandai('lift-lobi', 36, LOBI_Y0, { jenis: 'lift', hadap: 'atas' });
  nyala(37, 21, { warna: '#ffe2a8', radius: 120, kuat: 0.6 });

  // bar kopi (kiri)
  for (let y = LOBI_Y0; y <= LOBI_Y0 + 5; y++) for (let x = 1; x <= 14; x++) set(lantai, x, y, T.bar);
  for (let x = 3; x <= 11; x++) taruh(x === 3 ? 'bar-kiri' : x === 11 ? 'bar-kanan' : 'bar-tengah', x, 19, { geserY: 8, tapak: [x, 20, 1, 1] });
  perabot.push(penghalang(idObjek++, 2, LOBI_Y0, 11, 2, prop));
  taruh('rak-buku-ganda', 4, LOBI_Y0 - 1, { geserY: 2, halang: false });
  taruh('rak-buku-ganda', 8, LOBI_Y0 - 1, { geserY: 2, halang: false });
  taruh('mesin-kopi', 5, 19, { geserY: 2, halang: false, atas: true });
  taruh('mesin-kopi', 9, 19, { geserY: 2, halang: false, atas: true });
  for (const [i, x] of [4, 6, 8, 10].entries()) {
    taruh('kursi-bar', x, 21, { halang: false, kedalaman: -4 });
    tandai(`bar-${i + 1}`, x, 21, { jenis: 'bar', hadap: 'atas' });
  }
  for (const x of [4, 7, 10]) { taruh('lampu-gantung', x, 18, { halang: false, atas: true, geserY: 4 }); nyala(x + 0.5, 20, { warna: '#ffb45e', radius: 64, kuat: 0.8 }); }
  label.push({ teks: 'Bar Kopi', x: 7.5 * TILE, y: 23 * TILE + 4, jenis: 'kecil' });
  taruh('tanaman-2', 13, 18, { tapak: [13, 19, 1, 1] });
  taruh('tanaman', 1, 23, { tapak: [1, 24, 1, 1] });

  // lounge (kanan): dua set sofa beludru hijau di atas karpet
  karpet9(lantai, set, 55, 19, 16, 8, 'karpetHijau');
  let nomorSantai = 1;
  for (const sx of [58, 65]) {
    taruh('sofa-hijau-depan', sx, 20, { halang: false, biaya: 8 });
    taruh('meja-kopi', sx, 21, { tapak: [sx, 21, 2, 2] });
    taruh('kopi', sx, 21, { geserX: 4, geserY: 6, halang: false, atas: true });
    taruh('sofa-hijau-belakang', sx, 23, { halang: false, biaya: 8 });
    taruh('sofa-hijau-samping', sx - 1, 21, { halang: false, biaya: 8 });
    taruh('sofa-hijau-samping', sx + 2, 21, { halang: false, biaya: 8, balik: true });
    tandai(`santai-${nomorSantai++}`, sx, 20, { jenis: 'santai', hadap: 'bawah' });
    tandai(`santai-${nomorSantai++}`, sx + 1, 20, { jenis: 'santai', hadap: 'bawah' });
    tandai(`santai-${nomorSantai++}`, sx + 1, 23, { jenis: 'santai', hadap: 'atas' });
    nyala(sx + 1, 22, { warna: '#ffd08a', radius: 90, kuat: 0.6 });
  }
  label.push({ teks: 'Lounge', x: 63 * TILE, y: 27 * TILE + 4, jenis: 'kecil' });
  taruh('tanaman-besar', 53, 17, { tapak: [53, 19, 2, 1] });
  taruh('tanaman-besar', 70, 17, { tapak: [70, 19, 2, 1] });
  taruh('tanaman', 55, 26, { tapak: [55, 26, 1, 1] });
  taruh('tanaman-besar', 61, 19, { tapak: [61, 21, 2, 1] });
  taruh('tanaman-2', 72, 25, { tapak: [72, 25, 1, 1] });
  // tanaman di sepanjang lobi
  for (const x of [17, 25, 46, 50]) taruh('tanaman-2', x, 18, { tapak: [x, 19, 1, 1] });
  for (const x of [20, 30, 44]) nyala(x, 23, { warna: '#fff0d0', radius: 110, kuat: 0.45 });

  // ====================== RUANGAN PROJECT ======================
  ruangan.forEach((r, i) => {
    const kol = i % KOLOM_RUANG;
    const bar = Math.floor(i / KOLOM_RUANG);
    const rx = 2 + kol * (RUANG_W + CELAH);
    const ry = Y_RUANG + bar * (RUANG_H + CELAH);
    buatRuang(r, rx, ry);
  });

  function buatRuang(r, rx, ry) {
    for (let y = ry; y < ry + RUANG_H; y++) for (let x = rx; x < rx + RUANG_W; x++) set(lantai, x, y, pilihKayu(x, y));
    const kanan = rx + RUANG_W - 1;
    const bawah = ry + RUANG_H - 1;
    const pintu = [rx + 7, rx + 8];
    for (let x = rx; x <= kanan; x++) {
      const sudut = x === rx || x === kanan;
      set(dinding, x, ry, sudut ? T.tiangKaca : T.kacaAtas);
      if (sudut) set(dinding, x, bawah, T.tiangKaca);
      else if (x === pintu[0]) set(dinding, x, bawah, T.pintuKiri);
      else if (x === pintu[1]) set(dinding, x, bawah, T.pintuKanan);
      else set(dinding, x, bawah, T.kacaH);
    }
    for (let y = ry + 1; y < bawah; y++) { set(dinding, rx, y, T.kacaV); set(dinding, kanan, y, T.kacaV); }

    // meja kerja: [peran, urutan, x, baris kursi]
    const meja = [
      ['engineer', 1, rx + 1, ry + 2], ['engineer', 2, rx + 4, ry + 2], ['engineer', 3, rx + 7, ry + 2], ['tester', 1, rx + 10, ry + 2],
      ['pm', 1, rx + 1, ry + 6], ['designer', 1, rx + 4, ry + 6], ['designer', 2, rx + 7, ry + 6],
    ];
    for (const [peran, urut, x0, yk] of meja) {
      const yd = yk + 1;
      taruh(peran === 'pm' ? 'meja-walnut' : 'meja-putih', x0, yd, { tapak: [x0, yd, 3, 2] });
      taruh('kursi-kantor', x0 + 1, yk, { halang: false, kedalaman: -12, geserY: 10 }); // sandaran di belakang badan
      const benda = { engineer: 'laptop', tester: 'laptop', designer: 'tablet-gambar', pm: 'papan-klip-meja' }[peran];
      taruh(benda, x0 + 1, yd, { geserY: -2, halang: false, atas: true });
      if (peran === 'pm') taruh('lampu-meja', x0 + 2, yd - 1, { geserY: 6, halang: false, atas: true });
      if (peran !== 'pm' && urut !== 2) taruh('kopi', x0 + 2, yd, { geserX: 2, geserY: 2, halang: false, atas: true });
      tandai(`${r.id}-${peran}-${urut}`, x0 + 1, yk, { jenis: 'kursi', ruang: r.id, peran, urut, hadap: 'bawah' });
    }
    taruh('papan-tulis', rx + 11, ry + 6, { tapak: [rx + 11, ry + 7, 2, 1] });
    tandai(`${r.id}-papan`, rx + 11, ry + 8, { jenis: 'papan', ruang: r.id, hadap: 'atas' });
    taruh('tanaman', rx + 14, ry + 1, { geserY: -14, tapak: [rx + 14, ry + 1, 1, 1] });
    taruh('tanaman-2', rx + 14, ry + 9, { geserY: -14, tapak: [rx + 14, ry + 9, 1, 1] });
    taruh('tempat-sampah', rx + 13, ry + 2, { halang: true, tapak: [rx + 13, ry + 2, 1, 1] });
    tandai(`${r.id}-pintu`, rx + 7, bawah + 1, { jenis: 'pintu', ruang: r.id, hadap: 'atas' });
    tandai(`${r.id}-pintu-dalam`, rx + 7, bawah - 1, { jenis: 'pintu-dalam', ruang: r.id, hadap: 'bawah' });
    // T174: karakter Notulen berdiri di sudut kanan bawah, di samping tanaman (gelembungnya muat di atas kepala di layar HP)
    tandai(`${r.id}-notulen`, rx + 13, ry + 9, { jenis: 'notulen', ruang: r.id, hadap: 'bawah' });
    nyala(rx + 5, ry + 4.5, { warna: '#fff1d6', radius: 90, kuat: 0.55, ruang: r.id });
    nyala(rx + 11, ry + 4.5, { warna: '#fff1d6', radius: 90, kuat: 0.55, ruang: r.id });
    daerah.push(kotakDaerah(r.id, r.nama, 'proyek', rx, ry, RUANG_W, RUANG_H));
    label.push({ teks: r.nama, x: (rx + RUANG_W / 2) * TILE, y: ry * TILE - 3, jenis: 'ruang', ruang: r.id });
  }

  const lapisanTile = (id, nama, data) => ({ id, name: nama, type: 'tilelayer', data, width: W, height: H, opacity: 1, visible: true, x: 0, y: 0 });
  const lapisanObjek = (id, nama, objects) => ({ id, name: nama, type: 'objectgroup', draworder: 'topdown', objects, opacity: 1, visible: true, x: 0, y: 0 });

  return {
    type: 'map', version: '1.10', tiledversion: '1.11.0', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, compressionlevel: -1, width: W, height: H, tilewidth: TILE, tileheight: TILE,
    nextlayerid: 7, nextobjectid: idObjek,
    properties: prop({
      nama: 'Kantor Digital',
      label: JSON.stringify(label),
      // pasangan gid jendela siang -> malam, ditukar oleh tampilan saat sore/malam
      tukarMalam: JSON.stringify([0, 1, 2, 3].flatMap((v) => [
        [T[`jendelaAtasSiang${v}`] + 1, T[`jendelaAtasMalam${v}`] + 1],
        [T[`jendelaBawahSiang${v}`] + 1, T[`jendelaBawahMalam${v}`] + 1],
      ])),
    }),
    layers: [
      lapisanTile(1, 'Lantai', lantai),
      lapisanTile(2, 'Dinding', dinding),
      lapisanObjek(3, 'Perabot', perabot),
      lapisanObjek(4, 'Titik', titik),
      lapisanObjek(5, 'Daerah', daerah),
      lapisanObjek(6, 'Lampu', lampu),
    ],
    tilesets: [{
      firstgid: 1, name: 'kantor-mewah', image: 'tileset-mewah.png',
      imagewidth: tileset.lebar, imageheight: tileset.tinggi, tilewidth: TILE, tileheight: TILE,
      columns: KOLOM_TILESET, tilecount: (tileset.lebar / TILE) * (tileset.tinggi / TILE), margin: 0, spacing: 0,
      tiles: tileset.halang.map((id) => ({ id, properties: [{ name: 'menghalangi', type: 'bool', value: true }] })),
    }],
  };

  function kotakDaerah(id, nama, jenis, tx, ty, tw, th) {
    return {
      id: idObjek++, name: id, type: 'daerah', x: tx * TILE, y: ty * TILE, width: tw * TILE, height: th * TILE,
      rotation: 0, visible: true, properties: prop({ nama, jenis }),
    };
  }
}

function karpet9(lantai, set, x0, y0, w, h, nama) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const kol = x === 0 ? 0 : x === w - 1 ? 2 : 1;
      const bar = y === 0 ? 0 : y === h - 1 ? 2 : 1;
      set(lantai, x0 + x, y0 + y, T[`${nama}${bar * 3 + kol}`]);
    }
  }
}

function penghalang(id, tx, ty, tw, th, prop) {
  return {
    id, name: 'penghalang', type: 'perabot', x: tx * 16, y: ty * 16, width: tw * 16, height: th * 16, rotation: 0, visible: false,
    properties: prop({ halang: true, tak_terlihat: true, tapakX: tx, tapakY: ty, tapakW: tw, tapakH: th }),
  };
}
