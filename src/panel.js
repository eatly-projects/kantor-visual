// Panel HTML "Siapa sedang apa" di samping kanvas.

import { toko } from './lib/toko.js';
import { warnaVarian, varianUntuk } from './lib/varian.js';

const KATA_STATUS = {
  idle: 'Santai, menunggu tugas',
  thinking: 'Sedang berpikir',
  typing: 'Sedang mengetik',
  reading: 'Sedang membaca',
  'waiting-permission': 'Menunggu izin Lutfi',
  done: 'Tugas selesai, istirahat',
};

// Nama alat Claude diterjemahkan ke bahasa awam (tanpa istilah teknis di layar).
function kataAlat(alat) {
  if (!alat) return '';
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(alat)) return 'mengubah berkas';
  if (['Bash', 'PowerShell'].includes(alat)) return 'menjalankan perintah';
  if (alat === 'Read') return 'membaca berkas';
  if (['Grep', 'Glob', 'LS'].includes(alat)) return 'mencari di berkas';
  if (['WebFetch', 'WebSearch'].includes(alat)) return 'membaca dari internet';
  if (alat.startsWith('mcp__')) return 'memakai alat tambahan';
  return '';
}

const jam = (ms) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export function mulaiPanel() {
  const elSambungan = document.getElementById('sambungan');
  const elDaftar = document.getElementById('daftar-sesi');
  let sudahDapatData = false;

  const gambar = (perubahan) => {
    if (perubahan && perubahan.jenis === 'snapshot') sudahDapatData = true;

    if (toko.sambungan === 'tersambung') {
      elSambungan.className = 'sambungan tersambung';
      elSambungan.textContent = 'Tersambung ke server kantor';
    } else if (toko.sambungan === 'putus') {
      elSambungan.className = 'sambungan putus';
      elSambungan.textContent = 'Server kantor belum jalan. Buka terminal lalu ketik: npm run server';
    }

    if (!sudahDapatData) return; // kerangka abu-abu tetap tampil saat memuat

    const daftar = [...toko.sesi.values()].sort((a, b) => a.mulai - b.mulai);
    elDaftar.replaceChildren();
    if (daftar.length === 0) {
      const li = document.createElement('li');
      li.className = 'kosong';
      li.textContent = 'Belum ada sesi Claude yang aktif. Untuk mencoba, buka terminal lain lalu ketik: npm run simulasi';
      elDaftar.append(li);
      return;
    }
    const hitung = new Map();
    for (const s of daftar) {
      const ke = (hitung.get(s.namaRuangan) || 0) + 1;
      hitung.set(s.namaRuangan, ke);
      const kembar = daftar.filter((x) => x.namaRuangan === s.namaRuangan).length > 1;

      const li = document.createElement('li');
      if (s.status === 'waiting-permission') li.className = 'menunggu';
      const nama = document.createElement('div');
      nama.className = 'nama';
      const warna = document.createElement('span');
      warna.className = 'warna';
      warna.style.background = warnaVarian(varianUntuk(s.id));
      nama.append(warna, document.createTextNode(kembar ? `${s.namaRuangan} (${ke})` : s.namaRuangan));
      const status = document.createElement('div');
      status.className = 'status';
      const tambahan = kataAlat(s.alat);
      status.textContent = (KATA_STATUS[s.status] || 'Santai') + (tambahan ? `: ${tambahan}` : '');
      const waktu = document.createElement('div');
      waktu.className = 'waktu';
      waktu.textContent = `Mulai ${jam(s.mulai)}, kabar terakhir ${jam(s.diperbarui)}`;
      li.append(nama, status, waktu);
      elDaftar.append(li);
    }
  };

  toko.dengar(gambar);
  gambar();
}
