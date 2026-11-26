// Penanda sambungan di kepala halaman. Papan "Siapa sedang apa" sekarang ada di dalam kanvas (src/scenes/HudScene.js).

import { toko } from './lib/toko.js';

export function mulaiStatus() {
  const el = document.getElementById('sambungan');
  const gambar = () => {
    if (toko.sambungan === 'tersambung') {
      el.className = 'pil sambungan tersambung';
      el.textContent = 'Tersambung ke server kantor';
    } else if (toko.sambungan === 'putus') {
      el.className = 'pil sambungan putus';
      el.textContent = 'Server kantor belum jalan. Buka terminal lalu ketik: npm run server';
    }
  };
  toko.dengar(gambar);
  gambar();
}
