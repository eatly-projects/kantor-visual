// Ukuran dasar kantor. Dipakai bersama oleh game (browser) dan skrip pembuat aset (Node).

export const TILE = 16; // 1 kotak = 16 x 16 pixel
export const LEBAR_PETA = 20; // jumlah kotak ke samping
export const TINGGI_PETA = 13; // jumlah kotak ke bawah
export const ZOOM = 4; // gambar dibesarkan 4x supaya tajam di layar

// Lembar sprite karakter: 10 frame per baris, 4 baris = 4 warna baju.
export const FRAME_PER_VARIAN = 10;
export const JUMLAH_VARIAN = 4;
export const FRAME = {
  diam: [0, 1],
  jalan: [2, 3, 4, 5],
  ketik: [6, 7],
  duduk: [8],
  baca: [9],
};

// Lembar ikon gelembung di atas kepala.
export const IKON = {
  berpikir: 0,
  baca: 1,
  menunggu: 2,
  selesai: 3,
  santai: 4,
};
