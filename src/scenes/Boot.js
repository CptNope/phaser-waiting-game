import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { SHEETS, CAST_ATLAS, CHAR_FRAME_W, CHAR_FRAME_H, RUN_FRAMES } from '../data/catalog.js';
import { Storage } from '../core/Storage.js';
import { DEFAULT_GUESTS, DEFAULT_NPCS } from '../data/defaults.js';
import { collectLayerFiles } from '../core/AppearanceCompositor.js';
import { loadDefaultMenuItems } from '../data/menu.js';

// Only load customization pages used by the saved roster at boot.
function currentRosterAppearances() {
  const guests = Storage.loadGuests() || DEFAULT_GUESTS;
  const npcs = Storage.loadNPCs() || DEFAULT_NPCS;
  return [...guests, ...npcs]
    .map(e => e.appearance)
    .filter(a => a?.mode === 'custom' && a.custom)
    .map(a => a.custom);
}

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const { width, height } = this.scale;
    const barW = Math.min(400, width * 0.7);
    const barX = (width - barW) / 2;
    const barY = height / 2;
    this.add.rectangle(width / 2, barY, barW + 8, 18, 0x000000, 0.4).setStrokeStyle(2, 0x8fb6ff);
    const bar = this.add.rectangle(barX, barY, 0, 14, 0x8fb6ff).setOrigin(0, 0.5);
    const txt = this.add.text(width / 2, barY - 30, 'Loading…', {
      fontFamily: 'system-ui', fontSize: '18px', color: '#c9c9d6'
    }).setOrigin(0.5);

    this.load.on('progress', (p) => {
      bar.width = barW * p;
      txt.setText(`Loading… ${Math.floor(p * 100)}%`);
    });
    this.load.on('complete', () => txt.setText('Starting…'));

    // `preload: false` sheets are fetched on demand (ensureSheetTexture).
    for (const s of SHEETS) {
      if (s.preload === false) continue;
      this.load.spritesheet(s.key, s.path, { frameWidth: s.frameW, frameHeight: s.frameH });
    }
    this.load.atlas(CAST_ATLAS.key, CAST_ATLAS.image, CAST_ATLAS.data);

    // Generator layer files for any custom-appearance guests already in the roster.
    for (const f of collectLayerFiles(currentRosterAppearances())) this.load.image(f.key, f.path);
  }

  async create() {
    const cast = this.textures.get(CAST_ATLAS.key);
    for (const key of cast.getFrameNames()) {
      const frame = cast.get(key);
      const strip = document.createElement('canvas');
      strip.width = frame.cutWidth;
      strip.height = frame.cutHeight;
      // Copy only the strip so Phaser doesn't allocate the entire atlas for each key.
      strip.getContext('2d').drawImage(frame.source.image, frame.cutX, frame.cutY,
        strip.width, strip.height, 0, 0, strip.width, strip.height);
      this.textures.addSpriteSheet(key, strip, {
        frameWidth: CHAR_FRAME_W, frameHeight: CHAR_FRAME_H
      });
    }
    this.textures.remove(CAST_ATLAS.key);

    // 1x1 white pixel used as a placeholder texture for editor cells.
    if (!this.textures.exists('__pixel')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1).fillRect(0, 0, 1, 1);
      g.generateTexture('__pixel', 1, 1);
      g.destroy();
    }

    // Waiter walk animations (4 directions × 6 frames).
    if (!this.anims.exists('waiter_down')) {
      for (const [dir, frames] of Object.entries(RUN_FRAMES)) {
        this.anims.create({
          key: `waiter_${dir}`,
          frames: frames.map(f => ({ key: 'waiter_run', frame: f })),
          frameRate: 10, repeat: -1
        });
      }
    }

    // Walking with a tray, once the waiter's carry strip is drawn.
    if (this.textures.exists('waiter_carry') && !this.anims.exists('waiter_carry_down')) {
      for (const [dir, frames] of Object.entries(RUN_FRAMES)) {
        this.anims.create({
          key: `waiter_carry_${dir}`,
          frames: frames.map(f => ({ key: 'waiter_carry', frame: f })),
          frameRate: 10, repeat: -1
        });
      }
    }

    // Warm the default-menu cache now so every later loadMenuItems() call
    // (Guest Editor, Menu Editor, Game) resolves instantly from cache.
    await loadDefaultMenuItems();
    // The interface font: wait for it so titles and buttons don't measure
    // themselves in the fallback font first.
    try {
      await Promise.race([
        Promise.all([document.fonts.load('700 20px "Pixelify Sans"'), document.fonts.load('400 20px "Pixelify Sans"')]),
        new Promise(r => setTimeout(r, 2500)),
      ]);
    } catch { /* fall back to system-ui */ }

    document.getElementById('boot-fallback')?.classList.add('hidden');
    this.scene.start('Menu');
  }
}
