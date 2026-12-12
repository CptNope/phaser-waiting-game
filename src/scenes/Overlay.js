import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { Pad } from '../core/Gamepad.js';
import { Settings } from '../core/Settings.js';
import { Sfx } from '../core/Sfx.js';
import { UIButton, FocusGroup, panel, onRelayout, FONT } from '../ui/Widgets.js';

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
    onRelayout(this, () => this.build());

    const kb = this.input.keyboard;
    kb.on('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= (data.buttons?.length || 0)) this.choose(data.buttons[n - 1].value);
    });
  }

  build() {
    this.focusGroup?.destroy();
    this.children.removeAll(true);
    const d = this.data_;
    const w = this.scale.width, h = this.scale.height;
    const pw = Math.min(420, w - 24);
    const pad = 18;
    this.add.rectangle(0, 0, w, h, 0x0b0b10, 0.62).setOrigin(0).setInteractive();

    // Lay out top-down, then size the panel to fit.
    const items = [];
    let y = pad;
    const text = (str, size, color, bold, left = false) => {
      const t = this.add.text(0, 0, str, {
        fontFamily: bold ? FONT : 'system-ui', fontSize: `${Math.round(size * Settings.textScale())}px`, color, fontStyle: bold ? 'bold' : 'normal',
        align: left ? 'left' : 'center', wordWrap: { width: pw - pad * 2 }, lineSpacing: 3
      }).setOrigin(left ? 0 : 0.5, 0).setDepth(2);   // created before the panel — keep them above it
      items.push({ obj: t, y, left }); y += t.height + 10;
      return t;
    };
    if (d.title) text(d.title, 24, '#ffe9a8', true).setShadow(0, 2, '#1b1b22', 0, false, true);
    if (d.body) text(d.body, 14, '#e6e6f0', false, d.bodyAlign === 'left');

    if (d.settings) {
      y += 4;
      for (const [key, label] of [['music', 'Music'], ['sfx', 'Sound effects']]) {
        items.push({ settingsRow: { key, label }, y });
        y += 40;
      }
      // A card can list its own on/off rows (`toggles: [[key, label]…]`, or [] for none).
      for (const [key, label] of (d.toggles ?? [['vibrate', 'Vibration / rumble'], ['colorblind', 'Colour-blind friendly colours']])) {
        items.push({ toggleRow: { key, label }, y });
        y += 40;
      }
    }

    const buttons = d.buttons || [];
    y += 6;
    const btnY0 = y;
    // Long lists (packing a bag, mixing a drink) on a short screen: smaller
    // buttons first, then two columns, so the card always fits.
    const gap = 8, room = h - 20 - y - pad;
    let cols = 1, btnH = 44;
    if (buttons.length * (btnH + gap) - gap > room) {
      btnH = Math.max(32, Math.floor((room + gap) / buttons.length) - gap);
      if (buttons.length * (btnH + gap) - gap > room && pw >= 300) {
        cols = 2;
        btnH = Math.max(30, Math.min(44, Math.floor((room + gap) / Math.ceil(buttons.length / 2)) - gap));
      }
    }
    const rows = Math.ceil(buttons.length / cols);
    y += rows * (btnH + gap) + pad - gap;

    const ph = y;
    const px = (w - pw) / 2, py = Math.max(10, (h - ph) / 2);
    panel(this, px, py, pw, ph).setDepth(0);
    for (const it of items) {
      if (it.obj) it.obj.setPosition(it.left ? px + pad : w / 2, py + it.y);
      else if (it.toggleRow) this.toggleRow(px + pad, py + it.y, pw - pad * 2, it.toggleRow);
      else this.settingsRow(px + pad, py + it.y, pw - pad * 2, it.settingsRow);
    }
    const bw = (pw - pad * 2 - (cols - 1) * gap) / cols;
    const made = buttons.map((b, i) => {
      const col = cols > 1 ? i % cols : 0, row = cols > 1 ? Math.floor(i / cols) : i;
      const by = py + btnY0 + row * (btnH + gap);
      const bx = px + pad + col * (bw + gap) + bw / 2;
      const label = buttons.length > 1 && cols === 1 ? `${i + 1}.  ${b.label}` : b.label;
      return new UIButton(this, { x: bx, y: by + btnH / 2, w: bw, h: btnH, label, primary: !!b.primary,
        size: btnH < 40 || cols > 1 ? 13 : 16, onClick: () => this.choose(b.value) }).setDepth(2);
    });
    // Arrows / Enter / controller; focus starts on the primary button.
    const start = Math.max(0, buttons.findIndex(b => b.primary));
    this.focusGroup = new FocusGroup(this, made, {
      start, spatial: cols > 1, onBack: d.escValue !== undefined ? () => this.choose(d.escValue) : null,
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
    this.focusGroup?.update();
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
