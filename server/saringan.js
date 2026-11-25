// Saringan wajib: project "bekal dulu" TIDAK boleh masuk kantor dalam bentuk apa pun.
// Kata kunci ditulis di kode (bukan di config) supaya tidak muncul di config maupun di layar.

const KATA_TERLARANG = ['bekal'];

// true kalau salah satu nilai (teks atau objek) mengandung kata terlarang.
export function mengandungTerlarang(...nilai) {
  for (const v of nilai) {
    if (v == null) continue;
    let teks;
    if (typeof v === 'string') teks = v;
    else {
      try { teks = JSON.stringify(v); } catch { teks = ''; }
    }
    if (typeof teks !== 'string') continue;
    const kecil = teks.toLowerCase();
    if (KATA_TERLARANG.some((k) => kecil.includes(k))) return true;
  }
  return false;
}
