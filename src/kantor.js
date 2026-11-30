// Membuat adegan kantor Phaser (lantai + papan HUD). Dipakai mode lokal (src/main.js) dan website online
// (src/web/main.js, dimuat belakangan supaya HP tidak perlu mengunduh Phaser kalau adegannya tidak dibuka).

import Phaser from 'phaser';
import { KantorScene } from './scenes/KantorScene.js';
import { HudScene } from './scenes/HudScene.js';

export function mulaiKantor(idWadah = 'kanvas') {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: idWadah,
    backgroundColor: '#121726',
    pixelArt: true,
    // fullscreenTarget: wadah kanvas yang dibuat layar penuh (Esc untuk keluar)
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%', fullscreenTarget: idWadah },
    scene: [KantorScene, HudScene], // papan HUD digambar di atas kantor
  });
}
