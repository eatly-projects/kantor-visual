// Ukuran dan konstanta dasar kantor (dipakai tampilan di browser).

export const TILE = 16; // 1 kotak lantai = 16 x 16 pixel

// Lembar karakter (dari lemari baju Pixel Agents): tiap orang 3 baris arah x 8 frame, 16 x 32 pixel.
export const FRAME_W = 16;
export const FRAME_H = 32;
export const FRAME_PER_ORANG = 24;
export const ARAH = { bawah: 0, atas: 1, kanan: 2 }; // kiri = kanan dibalik
export const FRAME = { jalan: [0, 1, 2, 1], diam: 1, ketik: [3, 4], baca: [5, 6], duduk: 7 };

// Lembar ikon gelembung di atas kepala.
export const IKON = {
  berpikir: 0, baca: 1, menunggu: 2, selesai: 3, santai: 4, uji: 5, rencana: 6, desain: 7, kopi: 8, kertas: 9, tanya: 10,
};

// Anggota tim tiap ruangan project.
export const TIM = [
  { kunci: 'pm-1', peran: 'pm', urut: 1, nama: 'Manajer Proyek' },
  { kunci: 'engineer-1', peran: 'engineer', urut: 1, nama: 'Engineer 1' },
  { kunci: 'engineer-2', peran: 'engineer', urut: 2, nama: 'Engineer 2' },
  { kunci: 'engineer-3', peran: 'engineer', urut: 3, nama: 'Engineer 3' },
  { kunci: 'tester-1', peran: 'tester', urut: 1, nama: 'Tester' },
  { kunci: 'designer-1', peran: 'designer', urut: 1, nama: 'Desainer 1' },
  { kunci: 'designer-2', peran: 'designer', urut: 2, nama: 'Desainer 2' },
];
