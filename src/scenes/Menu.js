import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { loadCareer, newCareer, saveCareer, rating, starString, todayKey } from '../data/career.js';
import { Settings } from '../core/Settings.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#1b1b22');

    // Height-led, but never wider than the screen (12 characters of bold caps).
    const titleSize = Phaser.Math.Clamp(Math.round(Math.min(height * 0.095, width / 8.2)), 28, 56);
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

    const career = loadCareer();
    const narrow = width < 900;
    const buttons = [];
    if (career) {
      buttons.push({ label: `Continue — Day ${career.day}  ${starString(rating(career))}  $${career.money}`, action: () => this.go(career.day === 1 || !career.history.length ? 'Game' : 'Shop', { mode: 'career' }), primary: true });
      buttons.push({ label: 'New Career', action: () => this.confirmNewCareer() });
    } else {
      buttons.push({ label: 'Start Career', action: () => { saveCareer(newCareer()); this.go('Game', { mode: 'career' }); }, primary: true });
    }
    let dailyBest = 0;
    try { dailyBest = Number(localStorage.getItem(`waiting-game.daily.${todayKey()}`)) || 0; } catch { /* ignore */ }
    buttons.push({ label: `Daily Challenge${dailyBest ? ` — best today $${dailyBest}` : ' — same day for everyone'}`, action: () => this.go('Game', { mode: 'daily' }) });
    buttons.push({ label: 'Free Shift (your guest roster)', action: () => this.go('Game', { mode: 'free' }) });
    buttons.push({ label: 'Journal (achievements, reviews)', action: () => this.go('Journal') });
    buttons.push({ label: 'Settings', action: () => this.openSettings() });

    // Scale button height and vertical spacing so everything fits on short screens.
    const btnH = Phaser.Math.Clamp(Math.round(height * 0.085), 36, 52);
    const startY = Math.round(subY + subtitleSize + 10 + btnH / 2);
    const editorsH = btnH * 0.8 * 2 + 30;
    const room = height - 34 - editorsH - startY;
    const gap = Phaser.Math.Clamp(Math.round(height * 0.1), btnH + 6, Math.max(btnH + 6, Math.min(btnH + 16, room / buttons.length)));
    const btnW = narrow ? Math.min(340, width - 48) : Math.min(400, width * 0.45);
    buttons.forEach((b, i) => this.makeButton(width / 2, startY + i * gap, btnW, btnH, b.label, b.action, b.primary));

    // Editors, smaller, two by two.
    const ey = startY + buttons.length * gap + 4;
    this.add.text(width / 2, ey - 6, 'EDITORS', { fontFamily: 'system-ui', fontSize: '11px', color: '#6b6b7a' }).setOrigin(0.5);
    const eh = Math.round(btnH * 0.8), ew = (btnW - 8) / 2;
    [['Floor Plan', 'FloorPlanEditor'], ['Components', 'ComponentEditor'], ['Guests & Staff', 'GuestEditor'], ['Menu Items', 'MenuEditor']]
      .forEach(([label, key], i) => this.makeButton(width / 2 + (i % 2 ? 1 : -1) * (ew / 2 + 4), ey + 12 + eh / 2 + Math.floor(i / 2) * (eh + 6), ew, eh, label, () => this.go(key)));

    // Keep the hint short and within the bottom safe margin.
    const controlsHint = narrow
      ? 'Drag left side to move • tap to serve • \u2261 pause'
      : 'WASD/Arrows move • E or Space to serve • Esc pause • controllers work too (stick, A, Start)';
    this.add.text(width / 2, height - 20, controlsHint, {
      fontFamily: 'system-ui', fontSize: narrow ? '13px' : '14px', color: '#6b6b7a'
    }).setOrigin(0.5);

    this.input.on('pointerdown', () => Sfx.unlock());
    this.input.keyboard.on('keydown', () => Sfx.unlock());
    this.input.keyboard.on('keydown-ENTER', () => buttons[0].action());
    this._padStart = () => buttons[0].action();
  }

  /** Controller: A starts (or continues) the career. */
  update() {
    Pad.poll();
    if (!this.scene.isPaused() && (Pad.pressed('a') || Pad.pressed('start'))) this._padStart?.();
  }

  go(key, data) {
    Sfx.play('click');
    this.scene.start(key, data);
  }

  confirmNewCareer() {
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Menu',
      title: 'Start a new career?',
      body: 'Your current restaurant — its day, rating, bank and upgrades — will be wiped.',
      buttons: [{ label: 'Keep my restaurant', value: 'no', primary: true }, { label: 'Start over at Day 1', value: 'yes' }],
      escValue: 'no',
      onChoose: (v) => {
        if (v !== 'yes') return;
        saveCareer(newCareer());
        this.go('Game', { mode: 'career' });
      }
    });
  }

  openSettings() {
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Menu',
      title: 'Settings',
      settings: true,
      buttons: [
        { label: 'Done', value: 'done', primary: true },
        { label: Settings.get().tutorialDone ? 'Show the tutorial again on the next shift' : 'Tutorial is on for your next shift', value: 'tutorial' },
      ],
      escValue: 'done',
      onChoose: (v) => {
        if (v === 'tutorial') Settings.set({ tutorialDone: false });
        this.scene.restart();
      }
    });
  }

  makeButton(x, y, w, h, label, onClick, primary = false) {
    const fontSize = Phaser.Math.Clamp(Math.round(h * 0.4), 13, 19);
    const bg = this.add.rectangle(x, y, w, h, primary ? 0x33452f : 0x2b2b39, 1).setStrokeStyle(2, primary ? 0x9aff9a : 0x4a4a5e)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'system-ui', fontSize: `${fontSize}px`, color: '#e6e6f0'
    }).setOrigin(0.5);
    bg.on('pointerover', () => { bg.setFillStyle(0x3a3a4d); txt.setColor('#ffe9a8'); });
    bg.on('pointerout', () => { bg.setFillStyle(primary ? 0x33452f : 0x2b2b39); txt.setColor('#e6e6f0'); });
    bg.on('pointerdown', onClick);
    return { bg, txt };
  }
}
