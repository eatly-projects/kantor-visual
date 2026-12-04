// Mengubah papan tugas Asisten (data/papan.json) menjadi isi yang BOLEH dikirim ke papan online (Supabase).
// Aturan privasi (keputusan Lutfi 30 Nov 2026):
//   - yang dikirim hanya isi papan: tugas, status, nama pelaksana/peminta, keterangan singkat, jeda, riset, dan
//     ANGKA izin/pertanyaan yang menunggu Lutfi, janji belum ditepati, pengingat aktif (hanya hitungan, keputusan 1 Des);
//   - isi chat / daftar percakapan TIDAK dikirim sama sekali;
//   - folder dan nama model AI tidak dikirim (istilah teknis);
//   - 4 Des 2026 ("Daftar kerja", permintaan Lutfi: bisa dicari menurut kode): kode tugas (T…), kode izin (L…), riset (R…),
//     janji (J…) dan pengingat (PG…) DIKIRIM, beserta isi singkat janji / pengingat (untuk siapa, isi, jatuh tempo).
//     Urusan pribadi Lutfi + kontak pribadinya sudah dibuang Asisten SEBELUM papan.json ditulis (asisten/lib/papan.js);
//     di sini tetap lewat kata terlarang + penyaring privasi. Nama field kodeTugas / kodeIzin (bukan id / kode) supaya
//     papan HUD adegan tidak berubah;
//   - semua teks lewat penyaring kredensial + nomor HP + email (server/privasi.js);
//   - project terlarang sudah dibuang oleh ringkasPapan (server/saringan.js);
//   - notulen per project (T174): hanya judul perubahan terakhir, siapa (peran, bukan akun), jam, angka, ringkasan harian.

import { ringkasPapan } from './papan.js';
import { saringPrivasi } from './privasi.js';
import { mengandungTerlarang } from './saringan.js';

const MAKS_TUGAS = 150;
const MAKS_RISET = 30;

const bersih = (v, n) => {
  const t = saringPrivasi(typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
// Kode izin untuk Lutfi ("bales \"izin L44\"") tidak berguna bagi penonton website dan termasuk ID mentah.
const tanpaKodeIzin = (t) => String(t || '').replace(/\s*\(\s*bal\w*\s+"?izin\s+L\d+"?\s*\)/gi, '').replace(/\s*\(\s*L\d+\s*\)/g, '');
const angkaAtauNull = (v) => (Number.isFinite(v) ? v : null);
// Notulen (T174): kode tugas (T…) di judul / ringkasan adalah ID mentah, dibuang untuk penonton website.
const tanpaKodeTugas = (t) => String(t || '').replace(/\s*\(\s*T\d{1,4}\s*\)/g, '').replace(/\bT\d{1,4}\b\s*:?\s*/g, '').replace(/\s{2,}/g, ' ').trim();
function notulenWeb(n) {
  if (!n) return null;
  return {
    terakhir: angkaAtauNull(n.terakhir), judul: bersih(tanpaKodeTugas(n.judul), 120), oleh: bersih(tanpaKodeTugas(n.oleh), 60),
    hariIni: angkaAtauNull(n.hariIni) ?? 0, tujuhHari: angkaAtauNull(n.tujuhHari) ?? 0, belumDisimpan: angkaAtauNull(n.belumDisimpan) ?? 0,
    ringkasHari: n.ringkasHari ? { tanggal: bersih(n.ringkasHari.tanggal, 10), teks: bersih(tanpaKodeTugas(n.ringkasHari.teks), 300), jumlah: angkaAtauNull(n.ringkasHari.jumlah) ?? 0, ai: n.ringkasHari.ai === true } : null,
  };
}

export function papanUntukWeb(config, papanMentah) {
  const r = ringkasPapan(config, papanMentah);
  const tugas = r.tugas.slice(0, MAKS_TUGAS).map((t) => ({
    kodeTugas: /^T\d{1,5}$/.test(t.id || '') ? t.id : '',
    kodeIzin: t.status === 'menunggu_izin' && /^L\d{1,5}$/.test(t.kode || '') ? t.kode : '',
    proyek: bersih(t.proyek, 60),
    ruangan: bersih(t.ruangan, 40),
    namaRuangan: bersih(t.namaRuangan, 60),
    judul: bersih(t.judul, 100),
    peminta: bersih(t.peminta, 60),
    pelaksana: bersih(t.pelaksana, 60),
    jenis: bersih(t.jenis, 20),
    keterangan: bersih(tanpaKodeIzin(t.keterangan), 140),
    status: t.status,
    sejak: angkaAtauNull(t.sejak),
    selesai: angkaAtauNull(t.selesai),
    urutan: angkaAtauNull(t.urutan),
    dicobaUlang: angkaAtauNull(t.dicobaUlang),
    dijeda: t.dijeda === true,
  }));
  const riset = r.riset.slice(0, MAKS_RISET).map((x) => ({
    kode: /^R\d{1,5}$/.test(x.id || '') ? x.id : '',
    untuk: bersih(x.untuk, 60),
    permintaan: bersih(x.permintaan, 80),
    status: x.status,
    sejak: angkaAtauNull(x.sejak),
    dijeda: x.dijeda === true,
  }));
  const ruangan = [...config.ruangan, config.ruanganLain]
    .filter((x) => x && !mengandungTerlarang(x.nama, x.id))
    .map((x) => ({ id: bersih(x.id, 40), nama: bersih(x.nama, 60) }));
  // status per project (null = Mandor versi lama, tampilan memakai perilaku lama)
  const proyek = Array.isArray(r.proyek) ? r.proyek.slice(0, 60).map((p) => ({
    nama: bersih(p.nama, 60), ruangan: bersih(p.ruangan, 40), namaRuangan: bersih(p.namaRuangan, 60),
    aktif: p.aktif === true, sedangBekerja: p.sedangBekerja === true,
    tugasBerjalan: bersih(p.tugasBerjalan, 100), jumlahBerjalan: angkaAtauNull(p.jumlahBerjalan) ?? 0,
    ...(p.notulen ? { notulen: notulenWeb(p.notulen) } : {}),
  })) : null;
  return {
    versi: 1,
    proyek,
    ada: r.ada,
    waktu: angkaAtauNull(r.waktu),
    tugas,
    riset,
    jeda: {
      aktif: r.jeda?.aktif === true,
      sejak: angkaAtauNull(r.jeda?.sejak),
      perkiraanPulih: angkaAtauNull(r.jeda?.perkiraanPulih),
    },
    ruangan,
    // daftar janji belum ditepati + pengingat aktif (null = Mandor versi lama belum mengirimnya)
    janji: Array.isArray(r.janji) ? r.janji.map((j) => ({
      kode: j.id, untuk: bersih(j.untuk, 60), apa: bersih(j.apa, 160), dibuat: angkaAtauNull(j.dibuat), lewatTempo: j.lewatTempo === true,
      tugas: j.tugas, kodeIzin: j.kodeIzin,
    })) : null,
    pengingat: Array.isArray(r.pengingat) ? r.pengingat.map((p) => ({
      kode: p.id, untuk: bersih(p.untuk, 60), peminta: bersih(p.peminta, 60), isi: bersih(p.isi, 160), ulang: p.ulang,
      berikut: angkaAtauNull(p.berikut), dibuat: angkaAtauNull(p.dibuat),
    })) : null,
    // hitungan (null = Mandor versi lama belum mengirimnya)
    angka: r.angka ? {
      izinMenunggu: angkaAtauNull(r.angka.izinMenunggu), pertanyaanMenunggu: angkaAtauNull(r.angka.pertanyaanMenunggu),
      janjiTerbuka: angkaAtauNull(r.angka.janjiTerbuka), pengingatAktif: angkaAtauNull(r.angka.pengingatAktif),
    } : null,
  };
}
