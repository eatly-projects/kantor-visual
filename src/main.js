import './gaya.css';
import { faseWaktu } from './scenes/KantorScene.js';
import { mulaiKantor } from './kantor.js';
import { sambungkan } from './lib/toko.js';
import { mulaiStatus } from './panel.js';

mulaiKantor('kanvas');

// tulisan suasana di kepala halaman
const url = new URLSearchParams(location.search);
const jam = url.has('jam') ? Number(url.get('jam')) : new Date().getHours();
const NAMA = { pagi: 'Suasana pagi', siang: 'Suasana siang', sore: 'Suasana sore', malam: 'Suasana malam' };
document.getElementById('suasana').textContent = NAMA[faseWaktu(jam).nama];

mulaiStatus();
sambungkan();
