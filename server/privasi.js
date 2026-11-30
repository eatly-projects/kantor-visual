// Penyaring teks sebelum apa pun dikirim ke papan online (Supabase).
// Logikanya disalin dari asisten/lib/teks.js (samarkanKredensial + saringPrivasi), supaya Kantor Visual tidak
// bergantung pada kode Asisten. Kalau pola di sana diperbarui, salin juga ke sini.

// ---------- Menyamarkan kredensial ----------
// Kata kunci: password dan salah ketiknya ("pasword", "paswd", "passwrd", "pswd"), pass, pw, sandi, pin, otp, kode verifikasi.
const KUNCI_SANDI = /\b(p[a@]?s{1,2}w[o0]?r?d|pass|pw|kata\s*sandi|sandi|pin|otp|kode\s*otp|kode\s*verifikasi)(nya)?\b/i;
const PENGISI_SANDI = /^(awal|default|defaultnya|baru|lama|sementara|nya|akun|untuk|utk|buat|semua|semuanya|sama|yang|yg|adalah|yaitu|yakni|jadi|itu|ini|pakai|pake|ke|dari|user|login|absen|absensi|aplikasi|nya:|[-=:：→>]+)$/i;
// Token yang "mirip sandi": campuran huruf+angka, angka 4-8 digit (PIN/OTP), atau bersimbol.
const miripSandi = (t) => (/\d/.test(t) && /[A-Za-z]/.test(t)) || /^\d{4,8}$/.test(t.replace(/[.,;:!?)]+$/, '')) || (/[@#$!%^&*]/.test(t) && t.length >= 4);
// "BOOMBOO@2024", "Panorama#123!", "KATA@2026!" (tanda di belakangnya ikut).
const POLA_NAMA_ANGKA = /\b[A-Za-z][A-Za-z0-9._-]*[@#$!][0-9]{2,}[A-Za-z0-9]*[!?#*]*/g;

function samarkanBaris(baris) {
  let sisa = String(baris).replace(POLA_NAMA_ANGKA, '[disamarkan]');
  let hasil = '';
  for (let putaran = 0; putaran < 10; putaran++) {
    const m = KUNCI_SANDI.exec(sisa);
    if (!m) break;
    hasil += sisa.slice(0, m.index + m[0].length);
    sisa = sisa.slice(m.index + m[0].length);
    const akhir = sisa.search(/[.!?](\s|$)|\n/);
    let kalimat = akhir >= 0 ? sisa.slice(0, akhir) : sisa;
    const belakang = akhir >= 0 ? sisa.slice(akhir) : '';
    let pertama = true;
    kalimat = kalimat.replace(/(\s*[:=：]?\s*)([^\s,;]+)/g, (semua, jeda, kata) => {
      if (KUNCI_SANDI.test(kata)) return semua;
      if (pertama && PENGISI_SANDI.test(kata.replace(/[:：]+$/, '')) && !miripSandi(kata)) return semua;
      if (pertama || miripSandi(kata)) { pertama = false; return `${jeda}[disamarkan]`; }
      return semua;
    });
    hasil += kalimat;
    sisa = belakang;
  }
  return (hasil + sisa).replace(POLA_NAMA_ANGKA, '[disamarkan]');
}

export function samarkanKredensial(teks) {
  try { return String(teks ?? '').split('\n').map(samarkanBaris).join('\n'); } catch { return '[isi disamarkan]'; }
}

// ---------- Penyaring privasi (nomor HP/rekening, NIK, email, kredensial, token, angka resep) ----------
const POLA_RAHASIA = /(token|api[ _-]?key|secret|kunci api)\s*[:=]?\s*\S+/gi;
const POLA_RESEP = /(resep|cogs|hpp|gramasi|takaran|komposisi|formula)/i;

export function samarkanNomor(s) {
  const angka = String(s).replace(/\D/g, '');
  return angka.length >= 7 ? `nomor tak dikenal (…${angka.slice(-3)})` : String(s);
}

export function saringPrivasi(teks) {
  if (!teks) return '';
  let t = String(teks);
  // Nomor HP / rekening (minimal 9 angka, jadi tanggal seperti 2026-11-25 tidak ikut disamarkan).
  t = t.replace(/(\+?\d[\d\s\-().]{8,}\d)/g, (m) => (m.replace(/\D/g, '').length >= 9 ? samarkanNomor(m) : m));
  t = t.replace(/\b\d{16}\b/g, '[nomor disamarkan]');
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email disamarkan]');
  t = samarkanKredensial(t);
  t = t.replace(POLA_RAHASIA, (m, kunci) => `${kunci} [disamarkan]`);
  t = t.split('\n').map((b) => (POLA_RESEP.test(b) ? b.replace(/\d[\d.,]*\s*(gr|gram|g|kg|ml|l|%|rp)?/gi, '…') : b)).join('\n');
  return t;
}
