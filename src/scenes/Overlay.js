import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { Pad } from '../core/Gamepad.js';
import { Settings } from '../core/Settings.js';
import { Sfx } from '../core/Sfx.js';

/**
 * A modal card drawn over a paused scene: the pause menu, the allergy
 * check, anything that needs an answer before play goes on.
 *
 *   scene.scene.launch('Overlay', {
 *     resume: 'Game',               // scene to resume when closed (paused by the caller)
 *     title, body,                  // text
 *     settings: true,               // show music / sound volume rows
 *     buttons: [{ label, value, primary? }],
 *     escValue,                     // what Esc chooses (omit = Esc does nothing)
 *     onChoose: (value) => {},
 *   });
 *
 * Number keys 1-9 pick buttons in order; Enter picks the primary one.
 */
export class OverlayScene extends Phaser.Scene {
  constructor() { super('Overlay'); }

  create(data) {
    this.data_ = data;
    this.done = false;
    this.build();
    this._resize = () => this.build();
    this.scale.on('resize', this._resize);
    this.events.once('shutdown', () => this.scale.off('resize', this._resize));

    const kb = this.input.keyboard;
    kb.on('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= (data.buttons?.length || 0)) this.choose(data.buttons[n - 1].value);
      else if (e.key === 'Escape' && data.escValue !== undefined) this.choose(data.escValue);
      else if (e.key === 'Enter') {
        const p = data.buttons?.find(b => b.primary);
        if (p) this.choose(p.value);
      }
    });
  }

  build() {
    this.children.removeAll(true);
    const d = this.data_;
    const w = this.scale.width, h = this.scale.height;
    const pw = Math.min(420, w - 24);
    const pad = 18;
    this.add.rectangle(0, 0, w, h, 0x0b0b10, 0.62).setOrigin(0).setInteractive();

    // Lay out top-down, then size the panel to fit.
    const items = [];
    let y = pad;
    const text = (str, size, color, bold) => {
      const t = this.add.text(0, 0, str, {
        fontFamily: 'system-ui', fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal',
        align: 'center', wordWrap: { width: pw - pad * 2 }, lineSpacing: 3
      }).setOrigin(0.5, 0).setDepth(2);   // created before the panel — keep them above it
      items.push({ obj: t, y }); y += t.height + 10;
      return t;
    };
    if (d.title) text(d.title, 21, '#ffe9a8', true);
    if (d.body) text(d.body, 14, '#e6e6f0');

    if (d.settings) {
      y += 4;
      for (const [key, label] of [['music', 'Music'], ['sfx', 'Sound effects']]) {
        items.push({ settingsRow: { key, label }, y });
        y += 40;
      }
      for (const [key, label] of [['vibrate', 'Vibration / rumble'], ['colorblind', 'Colour-blind friendly colours']]) {
        items.push({ toggleRow: { key, label }, y });
        y += 40;
      }
    }

    const btnH = 42, gap = 8;
    const buttons = d.buttons || [];
    y += 6;
    const btnY0 = y;
    y += buttons.length * (btnH + gap) + pad - gap;

    const ph = y;
    const px = (w - pw) / 2, py = Math.max(10, (h - ph) / 2);
    this.add.rectangle(px, py, pw, ph, 0x2b2b39, 1).setOrigin(0).setStrokeStyle(2, 0xffe9a8);
    for (const it of items) {
      if (it.obj) it.obj.setPosition(w / 2, py + it.y);
      else if (it.toggleRow) this.toggleRow(px + pad, py + it.y, pw - pad * 2, it.toggleRow);
      else this.settingsRow(px + pad, py + it.y, pw - pad * 2, it.settingsRow);
    }
    buttons.forEach((b, i) => {
      const by = py + btnY0 + i * (btnH + gap);
      const bg = this.add.rectangle(w / 2, by + btnH / 2, pw - pad * 2, btnH, b.primary ? 0x3f5a3a : 0x3a3a4d, 1)
        .setStrokeStyle(2, b.primary ? 0x9aff9a : 0x8fb6ff).setInteractive({ useHandCursor: true });
      const label = buttons.length > 1 ? `${i + 1}.  ${b.label}` : b.label;
      this.add.text(w / 2, by + btnH / 2, label, {
        fontFamily: 'system-ui', fontSize: '15px', color: '#e6e6f0', fontStyle: 'bold',
        wordWrap: { width: pw - pad * 2 - 16 }, align: 'center'
      }).setOrigin(0.5);
      bg.on('pointerover', () => bg.setFillStyle(b.primary ? 0x4c6e46 : 0x4a4a5e));
      bg.on('pointerout', () => bg.setFillStyle(b.primary ? 0x3f5a3a : 0x3a3a4d));
      bg.on('pointerup', () => this.choose(b.value));
    });
  }

  /** "Vibration            [ On ]" */
  toggleRow(x, y, width, { key, label }) {
    this.add.text(x, y + 10, label, { fontFamily: 'system-ui', fontSize: '14px', color: '#c9c9d6' });
    const bx = x + width - 40;
    const r = this.add.rectangle(bx, y + 18, 70, 30, 0x3a3a4d).setStrokeStyle(1, 0x8fb6ff).setInteractive({ useHandCursor: true });
    const t = this.add.text(bx, y + 18, '', { fontFamily: 'system-ui', fontSize: '14px', fontStyle: 'bold', color: '#e6e6f0' }).setOrigin(0.5);
    const paint = () => {
      const on = !!Settings.get()[key];
      t.setText(on ? 'On' : 'Off');
      r.setFillStyle(on ? 0x3f5a3a : 0x3a3a4d).setStrokeStyle(1, on ? 0x9aff9a : 0x8fb6ff);
    };
    r.on('pointerup', () => { Settings.set({ [key]: !Settings.get()[key] }); Sfx.play('click'); paint(); });
    paint();
  }

  /** "Music   [-]  ■■■■□□□□□□  [+]" */
  settingsRow(x, y, width, { key, label }) {
    this.add.text(x, y + 10, label, { fontFamily: 'system-ui', fontSize: '14px', color: '#c9c9d6' });
    const barX = x + width - 190, barW = 120;
    const bars = [];
    for (let i = 0; i < 10; i++) {
      bars.push(this.add.rectangle(barX + 22 + i * 12, y + 18, 9, 14, 0x8fb6ff).setOrigin(0, 0.5));
    }
    const paint = () => {
      const v = Math.round(Settings.get()[key] * 10);
      bars.forEach((b, i) => b.setFillStyle(i < v ? 0x8fb6ff : 0x44445a));
    };
    const step = (delta) => {
      const v = Phaser.Math.Clamp(Math.round(Settings.get()[key] * 10) + delta, 0, 10) / 10;
      Settings.set({ [key]: v });
      paint();
      Sfx.play('click');
    };
    const btn = (bx, txt, fn) => {
      const r = this.add.rectangle(bx, y + 18, 30, 30, 0x3a3a4d).setStrokeStyle(1, 0x8fb6ff).setInteractive({ useHandCursor: true });
      this.add.text(bx, y + 18, txt, { fontFamily: 'system-ui', fontSize: '18px', color: '#e6e6f0' }).setOrigin(0.5);
      r.on('pointerup', fn);
    };
    btn(barX, '−', () => step(-1));
    btn(barX + barW + 44, '+', () => step(1));
    paint();
  }

  /** Controller: A picks the highlighted (primary) button, B backs out. */
  update() {
    Pad.poll();
    const d = this.data_;
    if (Pad.pressed('a') || Pad.pressed('start')) {
      const p = d.buttons?.find(b => b.primary) || d.buttons?.[0];
      if (p) this.choose(p.value);
    } else if (Pad.pressed('b') && d.escValue !== undefined) {
      this.choose(d.escValue);
    }
  }

  choose(value) {
    if (this.done) return;
    this.done = true;
    Sfx.play('click');
    const d = this.data_;
    this.scene.stop();
    if (d.resume) this.scene.resume(d.resume);
    d.onChoose?.(value);
  }
}
