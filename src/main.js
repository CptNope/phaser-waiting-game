import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { BootScene } from './scenes/Boot.js';
import { MenuScene } from './scenes/Menu.js';
import { FloorPlanEditorScene } from './scenes/FloorPlanEditor.js';
import { ComponentEditorScene } from './scenes/ComponentEditor.js';
import { GuestEditorScene } from './scenes/GuestEditor.js';
import { MenuEditorScene } from './scenes/MenuEditor.js';
import { GameScene } from './scenes/Game.js';
import { ShopScene } from './scenes/Shop.js';
import { OverlayScene } from './scenes/Overlay.js';
import { JournalScene } from './scenes/Journal.js';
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
  scene: [BootScene, MenuScene, FloorPlanEditorScene, ComponentEditorScene, GuestEditorScene, MenuEditorScene, GameScene, ShopScene, JournalScene, ControlsScene, OverlayScene],
  dom: { createContainer: true },
  input: { activePointers: 3 }
};

const game = new Phaser.Game(config);

// Register service worker for PWA offline support.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Expose for debugging.
window.__game = game;
