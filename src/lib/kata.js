// Kata-kata bahasa awam untuk panel dan gelembung bicara (tanpa istilah teknis di layar).

export const NAMA_PERAN = { pm: 'Manajer Proyek', engineer: 'Engineer', tester: 'Tester', designer: 'Desainer', asisten: 'Asisten' };

export const KATA_STATUS = {
  idle: 'santai, menunggu tugas',
  thinking: 'sedang berpikir',
  planning: 'sedang menyusun rencana di papan tulis',
  typing: 'sedang mengetik',
  testing: 'sedang menguji',
  reading: 'sedang membaca',
  'waiting-permission': 'menunggu izin Lutfi',
  done: 'tugas selesai',
};

export function kataAlat(alat) {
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

// Satu kalimat untuk satu sesi, misalnya "Engineer sedang mengetik: mengubah berkas".
export function kalimatSesi(s) {
  const peran = s.ruangan === 'asisten' ? 'Asisten' : NAMA_PERAN[s.peran] || 'Tim';
  const tambahan = kataAlat(s.alat);
  return `${peran} ${KATA_STATUS[s.status] || KATA_STATUS.idle}${tambahan ? `: ${tambahan}` : ''}`;
}

export function kalimatSubagen(subagen) {
  if (!subagen || !subagen.length) return null;
  const hitung = {};
  for (const a of subagen) hitung[a.peran] = (hitung[a.peran] || 0) + 1;
  const bagian = Object.entries(hitung).map(([p, n]) => `${n} ${(NAMA_PERAN[p] || 'anggota').toLowerCase()}`);
  return `${bagian.join(' dan ')} tambahan ikut bekerja`;
}

// "baru aja mulai", "udah 5 menit", "udah 2 jam lebih"
export function lamaSantai(ms) {
  const detik = Math.max(0, Math.round(ms / 1000));
  if (detik < 45) return 'baru aja mulai';
  if (detik < 90) return 'udah semenitan';
  const menit = Math.round(detik / 60);
  if (menit < 60) return `udah ${menit} menit`;
  return `udah ${Math.floor(menit / 60)} jam lebih`;
}

export const jamMenit = (ms) => new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
