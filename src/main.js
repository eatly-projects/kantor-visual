import Phaser from 'phaser';
import './gaya.css';
import { KantorScene, faseWaktu } from './scenes/KantorScene.js';
import { sambungkan } from './lib/toko.js';
import { mulaiPanel } from './panel.js';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'kanvas',
  backgroundColor: '#121726',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: [KantorScene],
});

// tulisan suasana di kepala halaman
const url = new URLSearchParams(location.search);
const jam = url.has('jam') ? Number(url.get('jam')) : new Date().getHours();
const NAMA = { pagi: 'Suasana pagi', siang: 'Suasana siang', sore: 'Suasana sore', malam: 'Suasana malam' };
document.getElementById('suasana').textContent = NAMA[faseWaktu(jam).nama];

mulaiPanel();
sambungkan();
