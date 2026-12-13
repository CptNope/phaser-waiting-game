import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
// Translations hook into Phaser's Text before any scene makes one.
import { lang } from './core/i18n.js';
import { BootScene } from './scenes/Boot.js';
import { MenuScene } from './scenes/Menu.js';
import { GameScene } from './scenes/Game.js';
import { ShopScene } from './scenes/Shop.js';
import { OverlayScene } from './scenes/Overlay.js';
import { JournalScene } from './scenes/Journal.js';
import { ScenariosScene } from './scenes/Scenarios.js';
import { ControlsScene } from './scenes/Controls.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#1b1b22',
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%'
  },
  // Overlay last: launched scenes draw in this order, so it sits on top.
  // The four editors are added when first opened (scenes/editors.js).
  scene: [BootScene, MenuScene, GameScene, ShopScene, JournalScene, ScenariosScene, ControlsScene, OverlayScene],
  dom: { createContainer: true },
  input: { activePointers: 3 }
};

document.documentElement.lang = lang();
const game = new Phaser.Game(config);

// Register service worker for PWA offline support.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Expose for debugging.
window.__game = game;
