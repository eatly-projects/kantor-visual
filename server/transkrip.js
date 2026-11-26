// Jalur cadangan: membaca berkas transkrip ~/.claude/projects/*/*.jsonl.
// Yang diambil HANYA metadata: id sesi, folder kerja, jenis baris, nama alat, dan waktu.
// Isi pesan dibaca sekilas untuk di-parse lalu langsung dibuang, tidak disimpan dan tidak dikirim.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import chokidar from 'chokidar';
import { mengandungTerlarang } from './saringan.js';
import { klasifikasiAlat } from './kejadian.js';

const BACA_AWAL_BYTE = 256 * 1024; // saat server mulai: baca ekor berkas yang baru aktif
const BACA_MAKS_BYTE = 8 * 1024 * 1024; // sekali baca paling banyak 8 MB
const BARIS_MAKS = 8 * 1024 * 1024; // baris raksasa dilewati
const AKTIF_BARU_MENIT = 15;

function teks(v, maks = 200) {
  return typeof v === 'string' && v.length > 0 && v.length <= maks ? v : null;
}

export function ringkasBaris(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const sessionId = teks(o.sessionId);
  const cwd = teks(o.cwd, 1000);
  if (!sessionId || o.isSidechain) return null;
  let status = null;
  let peran = null;
  let alat = null;
  if (o.type === 'assistant') {
    const isi = o.message && o.message.content;
    const pakai = Array.isArray(isi) ? isi.find((b) => b && b.type === 'tool_use' && typeof b.name === 'string') : null;
    if (pakai) {
      if (mengandungTerlarang(pakai.input)) return null; // menyentuh path terlarang: baris dibuang
      alat = teks(pakai.name, 120);
      ({ status, peran } = klasifikasiAlat(alat, pakai.input)); // input hanya dilihat, tidak disimpan
    } else if (o.message && o.message.stop_reason === 'end_turn') {
      status = 'done';
      peran = 'pm';
    } else {
      status = 'thinking';
    }
  } else if (o.type === 'user') {
    if (o.isMeta) return null;
    status = 'thinking';
  } else if (o.type === 'system' && o.subtype === 'turn_duration') {
    status = 'done';
    peran = 'pm';
  } else {
    return null;
  }
  const waktu = Date.parse(o.timestamp);
  return { sessionId, cwd, status, peran, alat, waktu: Number.isFinite(waktu) ? waktu : Date.now() };
}

export function pantauTranskrip({ padaData, log = console.log, folder = path.join(os.homedir(), '.claude', 'projects') }) {
  if (!fs.existsSync(folder)) {
    log(`[transkrip] folder ${folder} tidak ada, jalur cadangan dilewati.`);
    return { tutup: async () => {} };
  }

  const posisi = new Map(); // berkas -> byte terakhir yang sudah dibaca
  const sisa = new Map(); // berkas -> potongan baris yang belum lengkap
  const antrean = new Map(); // berkas -> promise, supaya satu berkas dibaca berurutan

  const dilarang = (p) => mengandungTerlarang(p);

  function prosesTeks(berkas, potongan, lewatiBarisPertama) {
    let gabung = (sisa.get(berkas) || '') + potongan;
    const baris = gabung.split('\n');
    sisa.set(berkas, baris.pop() || '');
    if (lewatiBarisPertama) baris.shift();
    for (const b of baris) {
      if (!b || b.length > BARIS_MAKS) continue;
      let o;
      try { o = JSON.parse(b); } catch { continue; }
      const r = ringkasBaris(o);
      o = null;
      if (!r) continue;
      r.folderKlaude = path.basename(path.dirname(berkas)); // cadangan pencocokan ruangan
      if (mengandungTerlarang(r.cwd, r.folderKlaude)) continue;
      try { padaData(r); } catch (err) { log(`[transkrip] gagal memproses: ${err.message}`); }
    }
    gabung = null;
  }

  async function bacaDari(berkas, mulai, lewatiBarisPertama) {
    let fh;
    try {
      const { size } = await fs.promises.stat(berkas);
      if (size < mulai) { mulai = 0; sisa.delete(berkas); } // berkas terpotong / diganti
      if (size === mulai) return;
      if (size - mulai > BACA_MAKS_BYTE) {
        mulai = size - BACA_MAKS_BYTE;
        sisa.delete(berkas);
        lewatiBarisPertama = true;
      }
      fh = await fs.promises.open(berkas, 'r');
      const buf = Buffer.alloc(size - mulai);
      await fh.read(buf, 0, buf.length, mulai);
      posisi.set(berkas, size);
      prosesTeks(berkas, buf.toString('utf8'), lewatiBarisPertama);
    } catch (err) {
      if (err.code !== 'ENOENT') log(`[transkrip] gagal membaca berkas: ${err.message}`);
    } finally {
      if (fh) await fh.close().catch(() => {});
    }
  }

  function jadwalkan(berkas, kerja) {
    const sebelum = antrean.get(berkas) || Promise.resolve();
    const berikut = sebelum.then(kerja).catch(() => {});
    antrean.set(berkas, berikut);
  }

  // Awal: catat ukuran semua berkas. Berkas yang aktif 15 menit terakhir dibaca ekornya.
  let jumlahAwal = 0;
  try {
    for (const nama of fs.readdirSync(folder)) {
      const sub = path.join(folder, nama);
      if (dilarang(sub)) continue;
      let isi;
      try { isi = fs.readdirSync(sub); } catch { continue; }
      for (const f of isi) {
        if (!f.endsWith('.jsonl')) continue;
        const berkas = path.join(sub, f);
        let st;
        try { st = fs.statSync(berkas); } catch { continue; }
        if (!st.isFile()) continue;
        if (Date.now() - st.mtimeMs < AKTIF_BARU_MENIT * 60_000) {
          jumlahAwal++;
          const mulai = Math.max(0, st.size - BACA_AWAL_BYTE);
          jadwalkan(berkas, () => bacaDari(berkas, mulai, mulai > 0));
        } else {
          posisi.set(berkas, st.size);
        }
      }
    }
  } catch (err) {
    log(`[transkrip] gagal memindai folder: ${err.message}`);
  }
  log(`[transkrip] memantau ${folder} (${jumlahAwal} sesi baru aktif dibaca).`);

  const pengawas = chokidar.watch(folder, {
    depth: 1,
    ignoreInitial: true,
    ignored: (p, stats) => dilarang(p) || Boolean(stats && stats.isFile() && !p.endsWith('.jsonl')),
  });
  const saatBerubah = (berkas) => {
    if (!berkas.endsWith('.jsonl') || dilarang(berkas)) return;
    if (path.dirname(path.dirname(berkas)) !== folder) return; // hanya projects/<folder>/<sesi>.jsonl
    const mulai = posisi.has(berkas) ? posisi.get(berkas) : 0;
    jadwalkan(berkas, () => bacaDari(berkas, posisi.has(berkas) ? posisi.get(berkas) : mulai, false));
  };
  pengawas.on('add', saatBerubah);
  pengawas.on('change', saatBerubah);
  pengawas.on('unlink', (berkas) => { posisi.delete(berkas); sisa.delete(berkas); });
  pengawas.on('error', (err) => log(`[transkrip] pemantau error: ${err && err.message}`));

  return { tutup: () => pengawas.close() };
}
