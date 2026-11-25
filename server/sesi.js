// Daftar sesi Claude Code yang sedang terlihat di kantor, plus aturan menganggur dan hapus otomatis.

import { cariRuangan } from './ruangan.js';
import { mengandungTerlarang } from './saringan.js';

const STATUS_SIBUK = new Set(['thinking', 'typing', 'reading']);

export class DaftarSesi {
  constructor({ config, siarkan, log = console.log }) {
    this.config = config;
    this.siarkan = siarkan;
    this.log = log;
    this.sesi = new Map();
    this.diblokir = new Set(); // id sesi dari folder terlarang: semua kejadiannya dibuang
  }

  // data: { sessionId, cwd, status, alat, sumber: 'hook'|'transkrip', waktu }
  // Hasil: 'baru' | 'ubah' | 'hapus' | 'dibuang' | 'abaikan'
  terapkan(data) {
    const { sessionId, cwd, status, alat, sumber } = data;
    const waktu = Number.isFinite(data.waktu) ? data.waktu : Date.now();
    if (!sessionId) return 'abaikan';
    if (this.diblokir.has(sessionId)) return 'dibuang';
    if (mengandungTerlarang(cwd, sessionId)) {
      this.diblokir.add(sessionId);
      if (this.sesi.has(sessionId)) this.hapus(sessionId);
      return 'dibuang';
    }

    let s = this.sesi.get(sessionId);
    if (!s) {
      if (status === 'pergi') return 'abaikan';
      if (!cwd) return 'abaikan'; // tanpa folder kerja, ruangannya tidak diketahui
      if (Date.now() - waktu > this.config.hapusSetelahMenit * 60_000) return 'abaikan';
      const ruang = cariRuangan(this.config, cwd);
      s = {
        id: sessionId,
        ruangan: ruang.id,
        namaRuangan: ruang.nama,
        status: status && status !== 'pergi' ? status : 'idle',
        alat: null,
        sumber,
        mulai: waktu,
        diperbarui: waktu,
      };
      s.alat = this.alatUntuk(s.status, alat);
      this.sesi.set(sessionId, s);
      this.siarkan({ jenis: 'sesi', sesi: publik(s) });
      return 'baru';
    }

    // Kalau hook sudah pernah masuk untuk sesi ini, data transkrip diabaikan (hook lebih tepat).
    if (sumber === 'transkrip' && s.sumber === 'hook') return 'abaikan';
    if (sumber === 'hook') s.sumber = 'hook';
    if (status === 'pergi') {
      this.hapus(sessionId);
      return 'hapus';
    }
    if (cwd) {
      const ruang = cariRuangan(this.config, cwd);
      s.ruangan = ruang.id;
      s.namaRuangan = ruang.nama;
    }
    if (status) {
      s.status = status;
      s.alat = this.alatUntuk(status, alat);
    }
    s.diperbarui = Math.max(s.diperbarui, waktu);
    this.siarkan({ jenis: 'sesi', sesi: publik(s) });
    return 'ubah';
  }

  alatUntuk(status, alat) {
    return (status === 'typing' || status === 'reading' || status === 'waiting-permission') && alat ? alat : null;
  }

  hapus(id) {
    if (this.sesi.delete(id)) this.siarkan({ jenis: 'hapus', id });
  }

  // Dipanggil berkala: sesi sibuk yang lama diam jadi "idle", sesi yang sangat lama diam dihapus.
  sapu() {
    const sekarang = Date.now();
    for (const s of [...this.sesi.values()]) {
      const diam = sekarang - s.diperbarui;
      if (diam > this.config.hapusSetelahMenit * 60_000) {
        this.hapus(s.id);
      } else if (STATUS_SIBUK.has(s.status) && diam > this.config.menganggurSetelahMenit * 60_000) {
        s.status = 'idle';
        s.alat = null;
        this.siarkan({ jenis: 'sesi', sesi: publik(s) });
      }
    }
  }

  snapshot() {
    return [...this.sesi.values()].map(publik);
  }
}

// Data yang dikirim ke browser. Tanpa cwd dan tanpa isi pesan.
function publik(s) {
  return {
    id: s.id,
    ruangan: s.ruangan,
    namaRuangan: s.namaRuangan,
    status: s.status,
    alat: s.alat,
    sumber: s.sumber,
    mulai: s.mulai,
    diperbarui: s.diperbarui,
  };
}
