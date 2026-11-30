// Penyimpan status sesi di browser + sambungan WebSocket ke server kantor (port 4195).

const pendengar = new Set();

export const toko = {
  mode: 'lokal', // 'lokal' (server kantor di laptop, port 4195) | 'web' (website online, data dari papan online)
  sesi: new Map(), // id -> { id, ruangan, namaRuangan, status, alat, ... }
  sambungan: 'menyambung', // 'menyambung' | 'tersambung' | 'putus'
  kabarAsisten: null, // kabar terakhir dari program asisten { aksi, ruangan, namaRuangan, ringkas, waktu }
  papan: { ada: false, tugas: [], riset: [] }, // papan tugas Asisten: { tugas: [{ id, ruangan, judul, status, ... }], riset: [] }
  dengar(fn) {
    pendengar.add(fn);
    return () => pendengar.delete(fn);
  },
};

function kabari(perubahan) {
  for (const fn of pendengar) {
    try { fn(perubahan); } catch (err) { console.error('[toko] pendengar gagal', err); }
  }
}

// Mode web: papan datang dari website online (src/web/), bukan dari WebSocket server kantor.
export function pakaiModeWeb() {
  toko.mode = 'web';
}
export function setelPapanWeb(papan) {
  toko.papan = papan && typeof papan === 'object' ? papan : { ada: false, tugas: [], riset: [] };
  kabari({ jenis: 'papan' });
}
export function setelSambunganWeb(keadaan) {
  if (toko.sambungan === keadaan) return;
  toko.sambungan = keadaan;
  kabari({ jenis: 'sambungan' });
}

export function sambungkan() {
  const alamat = `ws://${location.hostname || 'localhost'}:4195/ws`;
  let ws;

  const buka = () => {
    try {
      ws = new WebSocket(alamat);
    } catch {
      setTimeout(buka, 2000);
      return;
    }
    ws.onopen = () => {
      toko.sambungan = 'tersambung';
      kabari({ jenis: 'sambungan' });
    };
    ws.onmessage = (e) => {
      let pesan;
      try { pesan = JSON.parse(e.data); } catch { return; }
      if (!pesan || typeof pesan !== 'object') return;
      if (pesan.jenis === 'asisten' && pesan.kabar && typeof pesan.kabar === 'object') {
        // kabar baru dari program asisten: kirim tugas / tugas selesai / tanya Lutfi (dianimasikan)
        toko.kabarAsisten = pesan.kabar;
        kabari({ jenis: 'asisten', kabar: pesan.kabar });
      } else if (pesan.jenis === 'papan' && pesan.papan && typeof pesan.papan === 'object') {
        toko.papan = pesan.papan;
        kabari({ jenis: 'papan' });
      } else if (pesan.jenis === 'snapshot' && Array.isArray(pesan.sesi)) {
        if (pesan.asisten && typeof pesan.asisten === 'object') toko.kabarAsisten = pesan.asisten; // tanpa animasi
        if (pesan.papan && typeof pesan.papan === 'object') toko.papan = pesan.papan;
        const lama = new Set(toko.sesi.keys());
        toko.sesi.clear();
        for (const s of pesan.sesi) if (s && s.id) toko.sesi.set(s.id, s);
        for (const id of lama) if (!toko.sesi.has(id)) kabari({ jenis: 'hapus', id });
        kabari({ jenis: 'snapshot' });
      } else if (pesan.jenis === 'sesi' && pesan.sesi && pesan.sesi.id) {
        toko.sesi.set(pesan.sesi.id, pesan.sesi);
        kabari({ jenis: 'sesi', sesi: pesan.sesi });
      } else if (pesan.jenis === 'hapus' && pesan.id) {
        toko.sesi.delete(pesan.id);
        kabari({ jenis: 'hapus', id: pesan.id });
      }
    };
    ws.onclose = () => {
      if (toko.sambungan !== 'putus') {
        toko.sambungan = 'putus';
        kabari({ jenis: 'sambungan' });
      }
      setTimeout(buka, 2000); // coba sambung lagi terus
    };
    ws.onerror = () => { /* onclose akan menangani */ };
  };

  buka();
}
