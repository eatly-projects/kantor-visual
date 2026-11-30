// Waktu untuk website online: SELALU WIB (UTC+7, tanpa musim panas), apa pun zona waktu HP/laptop penonton.
// Tanpa singkatan: "hari ini, 14.02 WIB", "kemarin, 09.15 WIB", "Sabtu, 28 November 2026, 17.27 WIB".

const WIB = 7 * 3600_000;
const SEHARI = 86_400_000;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const dua = (n) => String(n).padStart(2, '0');

const wib = (ms) => new Date(ms + WIB);
const nomorHari = (ms) => Math.floor((ms + WIB) / SEHARI);

export const jamWib = (ms) => { const d = wib(ms); return `${dua(d.getUTCHours())}.${dua(d.getUTCMinutes())} WIB`; };

export function tanggalPanjang(ms) {
  const d = wib(ms);
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// "hari ini, 14.02 WIB" / "kemarin, 14.02 WIB" / "besok, 08.00 WIB" / "Sabtu, 28 November 2026, 14.02 WIB"
export function waktuWib(ms, kini = Date.now()) {
  if (!Number.isFinite(ms)) return '';
  const selisih = nomorHari(kini) - nomorHari(ms);
  if (selisih === 0) return `hari ini, ${jamWib(ms)}`;
  if (selisih === 1) return `kemarin, ${jamWib(ms)}`;
  if (selisih === -1) return `besok, ${jamWib(ms)}`;
  return `${tanggalPanjang(ms)}, ${jamWib(ms)}`;
}

// Selalu lengkap dengan tanggal: "Senin, 30 November 2026 pukul 14.02 WIB" (untuk tanda kantor mati).
export const waktuLengkap = (ms) => (Number.isFinite(ms) ? `${tanggalPanjang(ms)} pukul ${jamWib(ms)}` : '');

// "kurang dari 1 menit", "25 menit", "1 jam 20 menit", "2 hari 3 jam"
export function lamanya(dari, kini = Date.now()) {
  const menit = Math.floor(Math.max(0, kini - dari) / 60_000);
  if (menit < 1) return 'kurang dari 1 menit';
  if (menit < 60) return `${menit} menit`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam${menit % 60 ? ` ${menit % 60} menit` : ''}`;
  const hari = Math.floor(jam / 24);
  return `${hari} hari${jam % 24 ? ` ${jam % 24} jam` : ''}`;
}
