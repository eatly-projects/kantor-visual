import Phaser from 'phaser';
import './gaya.css';
import { KantorScene } from './scenes/KantorScene.js';
import { TILE, LEBAR_PETA, TINGGI_PETA, ZOOM } from './ukuran.js';
import { sambungkan } from './lib/toko.js';
import { mulaiPanel } from './panel.js';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'kanvas',
  backgroundColor: '#2b2533',
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_HORIZONTALLY,
    width: LEBAR_PETA * TILE * ZOOM,
    height: TINGGI_PETA * TILE * ZOOM,
  },
  scene: [KantorScene],
});

mulaiPanel();
sambungkan();
