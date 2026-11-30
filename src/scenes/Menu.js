import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#1b1b22');

    const titleSize = Phaser.Math.Clamp(Math.round(height * 0.095), 32, 56);
    const subtitleSize = Phaser.Math.Clamp(Math.round(height * 0.032), 14, 20);
    // Stack title → subtitle → buttons from the top, each placed below the
    // previous one's real size, so nothing collides on short screens.
    const titleY = Math.max(12 + titleSize / 2, Math.round(height * 0.10));
    const subY = titleY + titleSize * 0.55 + subtitleSize * 0.8;
    this.add.text(width / 2, titleY, 'WAITING GAME', {
      fontFamily: 'system-ui', fontSize: `${titleSize}px`, fontStyle: 'bold', color: '#ffe9a8'
    }).setOrigin(0.5);
    this.add.text(width / 2, subY, 'a cozy waiting-tables sim', {
      fontFamily: 'system-ui', fontSize: `${subtitleSize}px`, color: '#8fb6ff'
    }).setOrigin(0.5);

    const buttons = [
      { label: 'Play Shift',        action: () => this.scene.start('Game') },
      { label: 'Floor Plan Editor', action: () => this.scene.start('FloorPlanEditor') },
      { label: 'Components',        action: () => this.scene.start('ComponentEditor') },
      { label: 'Guests & Staff',    action: () => this.scene.start('GuestEditor') },
      { label: 'Menu Editor',       action: () => this.scene.start('MenuEditor') }
    ];

    const narrow = width < 900;
    // Scale button height and vertical spacing so all buttons fit on short screens.
    const btnH = Phaser.Math.Clamp(Math.round(height * 0.10), 36, 56);
    // The gap is centre-to-centre, so it must exceed the button height or
    // the buttons overlap (they did on most screens at the old 7.5%).
    const startY = Math.round(subY + subtitleSize + 10 + btnH / 2);
    const room = height - 34 - btnH / 2 - startY;   // above the controls hint
    const gap = Phaser.Math.Clamp(Math.round(height * 0.12), btnH + 6, Math.max(btnH + 6, Math.min(btnH + 20, room / (buttons.length - 1))));
    const btnW = narrow ? Math.min(320, width - 48) : Math.min(360, width * 0.45);
    buttons.forEach((b, i) => this.makeButton(width / 2, startY + i * gap, btnW, btnH, b.label, b.action));

    // Keep the hint short and within the bottom safe margin.
    const controlsHint = narrow
      ? 'Drag left side to move • tap to serve • \u2261 menu'
      : 'WASD/Arrows move • E or Space to serve • Esc menu';
    this.add.text(width / 2, height - 20, controlsHint, {
      fontFamily: 'system-ui', fontSize: narrow ? '13px' : '14px', color: '#6b6b7a'
    }).setOrigin(0.5);
  }

  makeButton(x, y, w, h, label, onClick) {
    const fontSize = Phaser.Math.Clamp(Math.round(h * 0.45), 14, 20);
    const bg = this.add.rectangle(x, y, w, h, 0x2b2b39, 1).setStrokeStyle(2, 0x4a4a5e)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'system-ui', fontSize: `${fontSize}px`, color: '#e6e6f0'
    }).setOrigin(0.5);
    bg.on('pointerover', () => { bg.setFillStyle(0x3a3a4d); txt.setColor('#ffe9a8'); });
    bg.on('pointerout', () => { bg.setFillStyle(0x2b2b39); txt.setColor('#e6e6f0'); });
    bg.on('pointerdown', onClick);
    return { bg, txt };
  }
}
