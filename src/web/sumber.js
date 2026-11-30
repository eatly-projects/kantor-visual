// Sumber data papan untuk website online.
//   Realtime (kalau /api/sesi memberi token): Supabase Realtime pada kantor_visual.papan, plus pengecekan lewat
//   /api/papan tiap 60 detik sebagai jaring pengaman. Kalau realtime gagal tersambung atau ternyata tidak mengirim
//   apa-apa, otomatis pindah ke cara kedua.
//   Ambil berkala (tanpa token): /api/papan tiap 3 detik selama halaman terlihat.
// Kunci service tidak pernah sampai ke browser; token realtime hanya bisa MEMBACA papan.

const JEDA_AMBIL_MS = 3000;
const JEDA_JAGA_MS = 60_000;
const SEGARKAN_TOKEN_MS = 45 * 60_000;

export async function mintaApi(alamat, { method = 'GET', body } = {}) {
  try {
    const res = await fetch(alamat, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    let data = {};
    try { data = await res.json(); } catch { /* bukan JSON */ }
    return { status: res.status, data };
  } catch {
    return { status: 0, data: {} }; // internet putus / server tidak terjangkau
  }
}

const cap = (b) => Math.max(Date.parse(b?.detak) || 0, Date.parse(b?.diperbarui) || 0);

// padaBaris(baris | null), padaSambungan('tersambung' | 'putus'), padaSesiHabis('belum_masuk' | 'tidak_aktif')
export function mulaiSumber({ realtime, padaBaris, padaSambungan, padaSesiHabis }) {
  let mode = realtime ? 'realtime' : 'ambil';
  let terbaru = null;
  let sudahAda = false;
  let berhenti = false;
  let timer = null;
  let klien = null;
  let saluran = null;
  let token = realtime?.token || '';
  let capRealtime = 0; // detak terakhir yang datang lewat realtime
  let tertinggal = 0; // berapa kali /api/papan lebih baru dari realtime

  const terima = (baris) => {
    if (!baris) { if (!sudahAda) { sudahAda = true; padaBaris(null); } return; }
    if (terbaru && cap(baris) < cap(terbaru)) return; // kabar lama yang datang terlambat
    terbaru = baris;
    sudahAda = true;
    padaBaris(baris);
  };

  async function ambil() {
    const r = await mintaApi('/api/papan');
    if (berhenti) return;
    if (r.status === 401 || r.status === 403) { hentikan(); padaSesiHabis(r.status === 401 ? 'belum_masuk' : 'tidak_aktif'); return; }
    if (r.status !== 200) { padaSambungan('putus'); return; }
    padaSambungan('tersambung');
    const baris = r.data.papan || null;
    if (mode === 'realtime' && baris && capRealtime && cap(baris) - capRealtime > 90_000) {
      tertinggal++;
      if (tertinggal >= 2) turunKeAmbil('realtime tidak mengirim pembaruan');
    }
    terima(baris);
  }

  function jadwal() {
    clearTimeout(timer);
    if (berhenti) return;
    timer = setTimeout(async () => {
      if (!document.hidden) await ambil();
      jadwal();
    }, mode === 'realtime' ? JEDA_JAGA_MS : JEDA_AMBIL_MS);
  }

  function turunKeAmbil(alasan) {
    if (mode !== 'realtime') return;
    console.info(`[papan] pindah ke pengambilan berkala: ${alasan}`);
    mode = 'ambil';
    try { if (saluran && klien) klien.removeChannel(saluran); } catch { /* abaikan */ }
    saluran = null;
    jadwal();
  }

  async function mulaiRealtime() {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      if (berhenti) return;
      klien = createClient(realtime.url, realtime.anon, { db: { schema: 'kantor_visual' }, accessToken: async () => token });
      let gagal = 0;
      saluran = klien.channel('papan-kantor')
        .on('postgres_changes', { event: '*', schema: 'kantor_visual', table: 'papan' }, (p) => {
          if (p.new && p.new.id === 'utama') { capRealtime = cap(p.new); tertinggal = 0; terima(p.new); padaSambungan('tersambung'); }
        })
        .subscribe((keadaan) => {
          if (keadaan === 'SUBSCRIBED') { gagal = 0; ambil(); }
          else if (keadaan === 'CHANNEL_ERROR' || keadaan === 'TIMED_OUT') {
            gagal++;
            if (gagal >= 3) turunKeAmbil(`realtime ${keadaan}`);
          }
        });
      // token realtime berlaku 1 jam: perbarui lewat /api/sesi
      const segarkan = async () => {
        if (berhenti || mode !== 'realtime') return;
        const r = await mintaApi('/api/sesi');
        if (r.status === 401 || r.status === 403) { hentikan(); padaSesiHabis(r.status === 401 ? 'belum_masuk' : 'tidak_aktif'); return; }
        if (r.status === 200 && r.data.realtime?.token) { token = r.data.realtime.token; try { klien.realtime.setAuth(token); } catch { /* abaikan */ } }
        setTimeout(segarkan, SEGARKAN_TOKEN_MS);
      };
      setTimeout(segarkan, SEGARKAN_TOKEN_MS);
    } catch (err) {
      turunKeAmbil(`realtime tidak bisa dimuat (${err && err.message})`);
    }
  }

  const saatTerlihat = () => { if (!document.hidden && !berhenti) ambil(); };
  document.addEventListener('visibilitychange', saatTerlihat);

  function hentikan() {
    berhenti = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', saatTerlihat);
    try { if (saluran && klien) klien.removeChannel(saluran); } catch { /* abaikan */ }
  }

  ambil();
  jadwal();
  if (mode === 'realtime') mulaiRealtime();
  return { hentikan, mode: () => mode };
}
