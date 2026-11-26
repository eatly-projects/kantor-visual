import Phaser from 'phaser';
import './gaya.css';
import { KantorScene, faseWaktu } from './scenes/KantorScene.js';
import { HudScene } from './scenes/HudScene.js';
import { sambungkan } from './lib/toko.js';
import { mulaiStatus } from './panel.js';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'kanvas',
  backgroundColor: '#121726',
  pixelArt: true,
  // fullscreenTarget: wadah kanvas yang dibuat layar penuh (Esc untuk keluar)
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%', fullscreenTarget: 'kanvas' },
  scene: [KantorScene, HudScene], // papan HUD digambar di atas kantor
});

// tulisan suasana di kepala halaman
const url = new URLSearchParams(location.search);
const jam = url.has('jam') ? Number(url.get('jam')) : new Date().getHours();
const NAMA = { pagi: 'Suasana pagi', siang: 'Suasana siang', sore: 'Suasana sore', malam: 'Suasana malam' };
document.getElementById('suasana').textContent = NAMA[faseWaktu(jam).nama];

mulaiStatus();
sambungkan();
