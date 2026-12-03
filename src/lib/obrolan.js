// Kalimat sapaan saat karakter diklik. Berdasarkan keadaan nyata saat ini:
// peran, jenis kegiatan, nama project, dan sudah berapa lama. Tidak pernah memakai isi pesan.
// Kalimat dipilih acak, tapi tidak mengulang kalimat yang baru saja dipakai.

import { lamaSantai } from './kata.js';
import { waktuWib } from '../web/waktu.js';

// "2026-12-03" untuk tanggal WIB (UTC+7) dari milidetik.
const tanggalWibIso = (ms) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);

const KOLAM = {
  'typing-engineer': [
    'Halo bos! Lagi ngetik kode di {ruang} nih',
    'Lagi nulis kode, {lama}. Dikit lagi beres',
    'Sst, lagi fokus ngoding buat {ruang}',
    'Kodenya lagi dirapihin, bos. Tenang aja',
    'Ngetik terus nih, {lama}. Jari udah panas',
  ],
  'typing-designer': [
    'Lagi ngerapihin tampilan {ruang}, biar makin cakep',
    'Lagi main warna sama huruf, bos',
    'Desainnya lagi dipoles, {lama}',
    'Biar enak dilihat orang tua juga, bos. Lagi dirapihin',
  ],
  testing: [
    'Lagi jalanin tes, bentar ya',
    'Lagi ngecek semuanya jalan normal, {lama}',
    'Tesnya lagi jalan bos, doain hijau semua',
    'Lagi nyari celah sebelum dipakai orang, bos',
  ],
  planning: [
    'Lagi nyusun rencana di papan tulis',
    'Bagi-bagi tugas dulu biar rapi, bos',
    'Rencananya lagi ditulis, {lama}',
    'Langkah-langkahnya lagi diurutin di papan, bos',
  ],
  'thinking-pm': [
    'Tugas baru masuk, lagi dipelajari dulu',
    'Lagi mikirin langkah berikutnya buat {ruang}',
    'Bentar bos, lagi nimbang siapa yang ngerjain',
  ],
  thinking: [
    'Lagi mikir dulu bentar, bos',
    'Hmm, lagi nimbang-nimbang caranya',
    'Lagi nyambungin potongan-potongannya, {lama}',
  ],
  reading: [
    'Lagi baca-baca berkas dulu biar paham',
    'Lagi nyari bagian yang mau diubah, {lama}',
    'Baca dulu, baru gas, bos',
    'Lagi pelajari isi project {ruang}',
  ],
  'waiting-permission': [
    'Nunggu izin Lutfi dulu',
    'Bos, butuh izinmu nih biar bisa lanjut',
    'Udah {lama} nunggu izin, bos. Cek layar Claude ya',
    'Belum berani lanjut sebelum bos bilang boleh',
  ],
  'done-pm': [
    'Beres, bos! Tugas di {ruang} udah selesai',
    'Udah kelar semua, tinggal bos cek',
    'Selesai! Siap nunggu tugas berikutnya',
  ],
  idle: [
    'Lagi nunggu tugas, bos',
    'Santai dulu, belum ada kerjaan',
    'Siap kapan aja kalau ada tugas',
    'Halo bos! Kalau ada tugas, kabarin aja ya',
  ],
  rehat: [
    'Lagi santai ngopi',
    'Ngopi dulu biar seger, bos',
    'Rehat bentar ya bos, kopinya enak',
    'Isi tenaga dulu, nanti balik ke meja',
  ],
  jalan: [
    'Lagi jalan, bentar ya bos',
    'Mau ke tempat kerja dulu, bos',
  ],
  'asisten-sapa': [
    'Selamat datang, bos. Ada yang bisa saya bantu?',
    'Halo bos, semua aman terkendali',
    'Siap melayani, bos',
  ],
  'asisten-kerja': [
    'Lagi ngurus pesan masuk, {lama}',
    'Sedang saya kerjakan, bos. Sebentar lagi beres',
    'Lagi saya rapikan dulu, bos',
  ],
  'asisten-tunggu': [
    'Ada yang perlu izin bos nih',
    'Saya tunggu keputusan bos dulu ya',
  ],
  'pm-terima': [
    'Siap, tugasnya saya terima!',
    'Oke, langsung kami kerjakan',
    'Diterima, makasih ya Asisten!',
  ],
  bar: [
    'Barista: kopi susu gula aren satu, bos?',
    'Mesin kopinya baru dibersihin, siap tempur',
    'Menu spesial hari ini: es kopi pandan',
  ],
  papan: [
    'Papan tulis {ruang}: rencana tim ditulis di sini',
    'Jangan dihapus ya, ini rencana penting',
    'Coretan di papan ini yang bikin tim kompak',
  ],
  // T174: karakter Notulen (petugas yang mencatat setiap perubahan nyata project di ruangan itu)
  'notulen-kosong': [
    'Saya notulen {ruang}. Belum ada perubahan yang tercatat dalam 30 hari terakhir.',
    'Buku catatan {ruang} masih kosong, bos. Belum ada perubahan 30 hari ini.',
  ],
  akuarium: [
    'Ikannya ada lima. Namanya rahasia',
    'Ikan-ikan ini paling rajin, nggak pernah minta cuti',
  ],
  'air-mancur': [
    'Katanya lempar koin di sini bikin kode bebas error',
    'Gemericik airnya bikin tenang, bos',
  ],
};

const terakhir = new Map(); // kolam -> indeks yang baru dipakai

export function pilih(kolam, isi = {}) {
  const daftar = KOLAM[kolam] || KOLAM.idle;
  const lama = terakhir.get(kolam) || [];
  const calon = daftar.map((_, i) => i).filter((i) => !lama.includes(i));
  const i = calon[Math.floor(Math.random() * calon.length)] ?? 0;
  terakhir.set(kolam, [...lama, i].slice(-Math.max(1, daftar.length - 1)));
  return daftar[i].replace(/\{(\w+)\}/g, (_, k) => isi[k] ?? '');
}

// Kabar terakhir dari program asisten, dalam kalimat awam.
export function kalimatKabar(kabar) {
  if (!kabar || !kabar.aksi) return '';
  const isi = kabar.ringkas ? `: ${kabar.ringkas}` : '';
  if (kabar.aksi === 'kirim_tugas') return `Tugas terakhir saya antar ke ${kabar.namaRuangan}${isi}`;
  if (kabar.aksi === 'tugas_selesai') return `Tugas di ${kabar.namaRuangan} sudah selesai${isi}`;
  if (kabar.aksi === 'tanya_lutfi') return `Saya sedang menunggu jawaban bos${isi}`;
  return '';
}

// Isi sapaan karakter Notulen (T174). info = notulenRuangan(papan).get(idRuang) (boleh kosong). Dibuat ringkas supaya
// gelembungnya muat di layar HP (judul gelembung sudah "Notulen · <ruangan>").
// Contoh: "Terakhir berubah hari ini, 10.29 WIB oleh agent Claude: "Lembur DCK dihitung sesuai aturan HR".
//          Hari ini 1 perubahan, 7 hari terakhir 14."
// Ringkasan harian hanya ditampilkan kalau ditulis AI (ringkasan kode hanya mengulang judul-judul perubahan).
export function kalimatNotulen(info, namaRuang, kini = Date.now()) {
  const isi = { ruang: namaRuang || 'ruangan ini' };
  if (!info || !info.terbaru) return pilih('notulen-kosong', isi);
  const baris = [];
  const daftar = info.proyek.slice(0, 2);
  for (const p of daftar) {
    const awal = info.proyek.length > 1 ? `${p.nama}: ` : '';
    if (p.terakhir) {
      const judul = p.judul && p.judul.length > 80 ? `${p.judul.slice(0, 79)}…` : p.judul;
      baris.push(`${awal}Terakhir berubah ${waktuWib(p.terakhir, kini)}${p.oleh ? ` oleh ${p.oleh}` : ''}${judul ? `: "${judul}"` : ''}.`);
      baris.push(`Hari ini ${p.hariIni || 0} perubahan, 7 hari terakhir ${p.tujuhHari || 0}.`);
      const r = p.ringkasHari;
      if (r && r.ai && r.teks) baris.push(`Ringkasan ${r.tanggal === tanggalWibIso(kini) ? 'hari ini' : 'hari itu'}: ${r.teks.length > 140 ? `${r.teks.slice(0, 139)}…` : r.teks}`);
    } else if (awal) baris.push(`${awal}belum ada perubahan tercatat.`);
    if (p.belumDisimpan) baris.push(`${awal ? `${p.nama}: ` : ''}${p.belumDisimpan} berkas sedang diubah, belum disimpan.`);
  }
  if (info.proyek.length > daftar.length) baris.push(`Ada ${info.proyek.length - daftar.length} project lain di ruangan ini.`);
  return baris.join('\n');
}

// k: karakter, namaRuang: nama project, antrean: ringkasan antrean Asisten (boleh null),
// kabar: kabar terakhir dari program asisten (boleh null)
export function kalimatKarakter(k, namaRuang, antrean, kabar) {
  const isi = { ruang: namaRuang || 'kantor', lama: lamaSantai(Date.now() - (k.sejak || Date.now())) };
  if (k.peran === 'asisten') {
    let kolam = 'asisten-sapa';
    if (k.status === 'waiting-permission') kolam = 'asisten-tunggu';
    else if (['typing', 'reading', 'thinking', 'testing', 'planning'].includes(k.status)) kolam = 'asisten-kerja';
    let teks = pilih(kolam, isi);
    const baris = kalimatKabar(kabar);
    if (baris) teks += `\n${baris}`;
    if (antrean && antrean.ada) {
      const bagian = [`${antrean.berjalan} tugas berjalan`, `${antrean.antri} antri`];
      if (antrean.menungguLutfi) bagian.push(`${antrean.menungguLutfi} pertanyaan menunggu jawaban bos`);
      teks += `\nAntrean Mandor: ${bagian.join(', ')}.`;
    }
    return teks;
  }
  if (k.pergi) return 'Pamit dulu, bos! Sesinya udah ditutup';
  if (k.status === 'waiting-permission') return pilih('waiting-permission', isi);
  if (k.istirahat) return pilih('rehat', isi);
  if (k.berjalan()) return pilih('jalan', isi);
  switch (k.status) {
    case 'typing': return pilih(k.peran === 'designer' ? 'typing-designer' : 'typing-engineer', isi);
    case 'testing': return pilih('testing', isi);
    case 'planning': return pilih('planning', isi);
    case 'thinking': return pilih(k.peran === 'pm' ? 'thinking-pm' : 'thinking', isi);
    case 'reading': return pilih('reading', isi);
    case 'done': return pilih(k.peran === 'pm' ? 'done-pm' : 'idle', isi);
    default: return pilih('idle', isi);
  }
}
