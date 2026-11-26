// Daftar sesi Claude Code yang sedang terlihat di kantor: status, peran yang sedang bekerja,
// subagent yang aktif, plus aturan menganggur dan hapus otomatis.

import { cariRuangan, cariRuanganKlaude } from './ruangan.js';
import { mengandungTerlarang } from './saringan.js';
import { peranSubagent } from './kejadian.js';

const STATUS_SIBUK = new Set(['thinking', 'planning', 'typing', 'testing', 'reading']);
const SUBAGEN_MAKS = 6;
const SUBAGEN_KEDALUWARSA_MENIT = 15;

export class DaftarSesi {
  constructor({ config, siarkan, log = console.log }) {
    this.config = config;
    this.siarkan = siarkan;
    this.log = log;
    this.sesi = new Map();
    this.diblokir = new Set(); // id sesi dari folder terlarang: semua kejadiannya dibuang
  }

  // data: { sessionId, cwd, status, peran, alat, agentId, agentType, subagen, pergi, sumber, waktu }
  // Hasil: 'baru' | 'ubah' | 'hapus' | 'dibuang' | 'abaikan'
  terapkan(data) {
    const { sessionId, cwd, sumber } = data;
    const waktu = Number.isFinite(data.waktu) ? data.waktu : Date.now();
    if (!sessionId) return 'abaikan';
    if (this.diblokir.has(sessionId)) return 'dibuang';
    if (mengandungTerlarang(cwd, sessionId, data.folderKlaude)) {
      this.diblokir.add(sessionId);
      if (this.sesi.has(sessionId)) this.hapus(sessionId);
      return 'dibuang';
    }

    let s = this.sesi.get(sessionId);
    let hasil = 'ubah';
    if (!s) {
      if (data.pergi) return 'abaikan';
      // ruangan dari folder kerja; cadangan: dari nama folder transkrip Claude (C--projects-...)
      const ruang = cwd ? cariRuangan(this.config, cwd) : cariRuanganKlaude(this.config, data.folderKlaude);
      if (!ruang) return 'abaikan'; // ruangannya tidak diketahui
      if (Date.now() - waktu > this.config.hapusSetelahMenit * 60_000) return 'abaikan';
      s = {
        id: sessionId, ruangan: ruang.id, namaRuangan: ruang.nama,
        status: 'idle', peran: 'pm', alat: null, subagen: new Map(),
        sumber, mulai: waktu, diperbarui: waktu,
      };
      this.sesi.set(sessionId, s);
      hasil = 'baru';
    } else {
      // Kalau hook sudah pernah masuk untuk sesi ini, data transkrip diabaikan (hook lebih tepat).
      if (sumber === 'transkrip' && s.sumber === 'hook') return 'abaikan';
      if (sumber === 'hook') s.sumber = 'hook';
    }

    if (data.pergi) {
      this.hapus(sessionId);
      return 'hapus';
    }
    if (cwd) {
      const ruang = cariRuangan(this.config, cwd);
      s.ruangan = ruang.id;
      s.namaRuangan = ruang.nama;
    }

    if (data.subagen === 'mulai' && data.agentId) {
      if (s.subagen.size < SUBAGEN_MAKS) {
        s.subagen.set(data.agentId, { id: data.agentId, peran: peranSubagent(data.agentType), status: 'thinking', diperbarui: waktu });
      }
      s.status = 'thinking';
      s.peran = 'pm'; // PM membagi tugas
    } else if (data.subagen === 'selesai' && data.agentId) {
      s.subagen.delete(data.agentId);
    } else if (data.agentId) {
      // kejadian di dalam subagent: yang bergerak anggota tim tambahan, bukan sesi utama
      let a = s.subagen.get(data.agentId);
      if (!a && s.subagen.size < SUBAGEN_MAKS) {
        a = { id: data.agentId, peran: peranSubagent(data.agentType), status: 'thinking', diperbarui: waktu };
        s.subagen.set(data.agentId, a);
      }
      if (a) {
        if (data.status) a.status = data.status;
        if (data.peran) a.peran = data.peran;
        a.diperbarui = waktu;
      }
    } else {
      if (data.status) {
        s.status = data.status;
        s.alat = this.alatUntuk(data.status, data.alat);
      }
      if (data.peran) s.peran = data.peran;
    }
    s.diperbarui = Math.max(s.diperbarui, waktu);
    this.siarkan({ jenis: 'sesi', sesi: publik(s) });
    return hasil;
  }

  alatUntuk(status, alat) {
    return ['typing', 'testing', 'reading', 'waiting-permission', 'planning'].includes(status) && alat ? alat : null;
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
        continue;
      }
      let berubah = false;
      for (const [id, a] of s.subagen) {
        if (sekarang - a.diperbarui > SUBAGEN_KEDALUWARSA_MENIT * 60_000) { s.subagen.delete(id); berubah = true; }
      }
      if (STATUS_SIBUK.has(s.status) && diam > this.config.menganggurSetelahMenit * 60_000) {
        s.status = 'idle';
        s.alat = null;
        berubah = true;
      }
      if (berubah) this.siarkan({ jenis: 'sesi', sesi: publik(s) });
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
    peran: s.peran,
    alat: s.alat,
    subagen: [...s.subagen.values()].map((a) => ({ id: a.id, peran: a.peran, status: a.status })),
    sumber: s.sumber,
    mulai: s.mulai,
    diperbarui: s.diperbarui,
  };
}
