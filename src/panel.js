// Panel HTML "Siapa sedang apa": dikelompokkan per ruangan, bahasa awam. Klik nama ruangan untuk melihatnya.

import { toko } from './lib/toko.js';

const NAMA_PERAN = { pm: 'Manajer Proyek', engineer: 'Engineer', tester: 'Tester', designer: 'Desainer' };
const KATA_STATUS = {
  idle: 'santai, menunggu tugas',
  thinking: 'sedang berpikir',
  planning: 'sedang menyusun rencana di papan tulis',
  typing: 'sedang mengetik',
  testing: 'sedang menguji',
  reading: 'sedang membaca',
  'waiting-permission': 'menunggu izin Lutfi',
  done: 'tugas selesai',
};

// Nama alat Claude diterjemahkan ke bahasa awam (tanpa istilah teknis di layar).
function kataAlat(alat) {
  if (!alat) return '';
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(alat)) return 'mengubah berkas';
  if (['Bash', 'PowerShell'].includes(alat)) return 'menjalankan perintah';
  if (alat === 'Read') return 'membaca berkas';
  if (['Grep', 'Glob', 'LS'].includes(alat)) return 'mencari di berkas';
  if (['WebFetch', 'WebSearch'].includes(alat)) return 'membaca dari internet';
  if (['TodoWrite', 'TaskCreate', 'TaskUpdate'].includes(alat)) return 'menulis daftar tugas';
  if (alat === 'AskUserQuestion') return 'ada pertanyaan untuk Lutfi';
  if (alat === 'ExitPlanMode') return 'rencana menunggu persetujuan';
  if (alat.startsWith('mcp__')) return 'memakai alat tambahan';
  return '';
}

const jam = (ms) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

function kalimat(s) {
  const peran = s.ruangan === 'asisten' ? 'Asisten' : NAMA_PERAN[s.peran] || 'Tim';
  const tambahan = kataAlat(s.alat);
  return `${peran} ${KATA_STATUS[s.status] || KATA_STATUS.idle}${tambahan ? `: ${tambahan}` : ''}`;
}

function kalimatSubagen(subagen) {
  if (!subagen.length) return null;
  const hitung = {};
  for (const a of subagen) hitung[a.peran] = (hitung[a.peran] || 0) + 1;
  const bagian = Object.entries(hitung).map(([p, n]) => `${n} ${(NAMA_PERAN[p] || 'anggota').toLowerCase()}`);
  return `${bagian.join(' dan ')} tambahan ikut bekerja`;
}

export function mulaiPanel() {
  const elSambungan = document.getElementById('sambungan');
  const elDaftar = document.getElementById('daftar-sesi');
  let sudahDapatData = false;

  const gambar = (perubahan) => {
    if (perubahan && perubahan.jenis === 'snapshot') sudahDapatData = true;

    if (toko.sambungan === 'tersambung') {
      elSambungan.className = 'pil sambungan tersambung';
      elSambungan.textContent = 'Tersambung ke server kantor';
    } else if (toko.sambungan === 'putus') {
      elSambungan.className = 'pil sambungan putus';
      elSambungan.textContent = 'Server kantor belum jalan. Buka terminal lalu ketik: npm run server';
    }
    if (!sudahDapatData) return; // kerangka abu-abu tetap tampil saat memuat

    const perRuang = new Map();
    for (const s of [...toko.sesi.values()].sort((a, b) => a.mulai - b.mulai)) {
      if (!perRuang.has(s.ruangan)) perRuang.set(s.ruangan, { nama: s.namaRuangan, sesi: [] });
      perRuang.get(s.ruangan).sesi.push(s);
    }
    elDaftar.replaceChildren();
    if (!perRuang.size) {
      const li = document.createElement('li');
      li.className = 'kosong';
      li.textContent = 'Semua ruangan sedang kosong. Untuk mencoba, buka terminal lain lalu ketik: npm run simulasi';
      elDaftar.append(li);
      return;
    }
    for (const [id, r] of perRuang) {
      const li = document.createElement('li');
      if (r.sesi.some((s) => s.status === 'waiting-permission')) li.className = 'menunggu';
      const judul = document.createElement('button');
      judul.type = 'button';
      judul.className = 'judul-ruang';
      judul.title = 'Lihat ruangan ini';
      const nama = document.createElement('span');
      nama.textContent = r.nama;
      const lencana = document.createElement('span');
      lencana.className = 'lencana';
      lencana.textContent = `${r.sesi.length} sesi aktif`;
      judul.append(nama, lencana);
      judul.addEventListener('click', () => window.__kantor && window.__kantor.fokus(id));
      const ul = document.createElement('ul');
      for (const s of r.sesi) {
        const baris = document.createElement('li');
        baris.textContent = kalimat(s);
        ul.append(baris);
        const sub = kalimatSubagen(s.subagen || []);
        if (sub) {
          const b2 = document.createElement('li');
          b2.textContent = sub;
          ul.append(b2);
        }
      }
      const waktu = document.createElement('div');
      waktu.className = 'waktu';
      waktu.textContent = `Kabar terakhir pukul ${jam(Math.max(...r.sesi.map((s) => s.diperbarui)))}`;
      li.append(judul, ul, waktu);
      elDaftar.append(li);
    }
  };

  toko.dengar(gambar);
  gambar();

  // tombol kamera
  document.querySelectorAll('.kontrol button').forEach((b) => b.addEventListener('click', () => {
    const k = window.__kantor;
    if (!k) return;
    const aksi = b.dataset.aksi;
    if (aksi === 'semua') k.lihatSemua();
    else if (aksi === 'asisten') k.fokus('asisten');
    else if (aksi === 'perbesar') k.zoom(1.3);
    else if (aksi === 'perkecil') k.zoom(1 / 1.3);
  }));
}
