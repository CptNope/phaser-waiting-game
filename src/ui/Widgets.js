// Shared interface pieces: the pixel font, buttons, panels and keyboard /
// controller focus. They use the drawn interface art (ui/* in
// docs/SPRITES.md) once it exists and draw a matching pixel style until then.
import { Settings } from '../core/Settings.js';
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { ART_NAMES } from '../data/artNames.js';
import { art } from '../data/art.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';

export const FONT = '"Pixelify Sans", system-ui, sans-serif';
export const BODY_FONT = 'system-ui, sans-serif';
export const C = {
  ink: 0x1b1b22, plum: 0x2b2b39, plumHi: 0x3a3a4d, plumLo: 0x202029,
  teal: 0x2f6f73, tealHi: 0x3f8a8e, tealLo: 0x1f4c4f,
  wood: 0x8a5a3b, woodHi: 0xb07a52, card: 0x24242f, grey: 0x3b3b46,
  cream: '#ffe9a8', text: '#e6e6f0', dim: '#8f8fa8', blue: '#8fb6ff', berry: '#a83f5c',
};

/**
 * A drawn interface sprite as { key, frame }, compositing multi-tile ones
 * into a single texture; null until the art exists.
 */
export function artImage(scene, name) {
  const ref = ART_NAMES[name];
  if (!ref || !art(name)) return null;
  const [sheet, f0, w = 1, h = 1] = ref;
  if (w === 1 && h === 1) return { key: sheet, frame: f0 };
  const key = `art:${name}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.get(sheet);
    const first = tex.get(f0);
    const T = first.width;
    const canvas = scene.textures.createCanvas(key, w * T, h * T);
    const ctx = canvas.getContext();
    ctx.imageSmoothingEnabled = false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const fr = tex.get(f0 + dy * 16 + dx);
        if (fr) ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, dx * T, dy * T, T, T);
      }
    }
    canvas.refresh();
  }
  return { key, frame: undefined };
}

/** Text in the interface font, with a hard pixel shadow. */
export function pixelText(scene, x, y, str, size, color = C.text, opts = {}) {
  size = Math.round(size * (opts.noScale ? 1 : Settings.textScale()));
  const t = scene.add.text(x, y, str, {
    fontFamily: opts.body ? BODY_FONT : FONT, fontSize: `${size}px`, fontStyle: opts.bold === false ? 'normal' : 'bold',
    color, align: opts.align || 'center', wordWrap: opts.wrap ? { width: opts.wrap } : undefined,
  }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5);
  if (opts.shadow !== false) t.setShadow(0, Math.max(1, Math.round(size / 12)), '#1b1b22', 0, false, true);
  return t;
}

/** The stepped-corner pixel shape used by buttons and panels, as plain rectangles. */
function steppedRect(g, x, y, w, h, p, color) {
  g.fillStyle(color, 1);
  g.fillRect(x + p, y, w - 2 * p, h);
  g.fillRect(x, y + p, w, h - 2 * p);
}

/**
 * A 9-slice panel (ui/panel), or a drawn wood-edged card until it exists.
 * Returns the game object; size it with setSize-like `resize(w, h)`.
 */
export function panel(scene, x, y, w, h, opts = {}) {
  const ref = artImage(scene, 'ui/panel');
  if (ref) {
    const T = scene.textures.get(ref.key).getSourceImage().width / 3;
    // Drawn at 2 screen px per art px (the game's 3× art scaled by 2/3), so
    // the frame stays thin enough for card text and still crisp.
    const s = opts.pixel || 2 / 3;
    const p = scene.add.nineslice(x, y, ref.key, undefined, w / s, h / s, T, T, T, T).setOrigin(0).setScale(s);
    return p;
  }
  const g = scene.add.graphics({ x, y });
  const p = 3;
  steppedRect(g, 0, 0, w, h, p, C.ink);
  steppedRect(g, p, p, w - 2 * p, h - 2 * p, p, opts.accent ?? C.wood);
  g.fillStyle(opts.accentHi ?? C.woodHi, 1).fillRect(2 * p, p, w - 4 * p, p);
  steppedRect(g, 2 * p, 2 * p, w - 4 * p, h - 4 * p, p, opts.fill ?? C.card);
  return g;
}

const BUTTON_ART = {
  normal: 'ui/button', hover: 'ui/button-hover', down: 'ui/button-down',
  primary: 'ui/button-primary', primaryHover: 'ui/button-primary-hover', disabled: 'ui/button-disabled',
};

/**
 * A pixel button: label (and optional second line and icon), hover, focus,
 * press and a disabled state. `onClick` runs on release.
 */
export class UIButton extends Phaser.GameObjects.Container {
  constructor(scene, { x, y, w, h, label, sub = null, icon = null, primary = false, disabled = false, onClick, size = null, align = 'center' }) {
    super(scene, x, y);
    scene.add.existing(this);
    this.w = w; this.h = h; this.primary = primary; this.disabled = disabled; this.onClick = onClick;
    this.state_ = 'normal'; this.focused = false;
    this.bg = scene.add.container(0, 0);
    this.add(this.bg);
    const fs = size || Phaser.Math.Clamp(Math.round(h * (sub ? 0.34 : 0.42)), 13, 24);
    const iconRef = icon ? artImage(scene, `ui/icon-${icon}`) : null;
    const padL = iconRef ? h * 0.9 : 0;
    const tx = align === 'left' ? -w / 2 + 16 + padL : padL / 2;
    this.label = pixelText(scene, tx, sub ? -h * 0.15 : 0, label, fs, primary ? C.cream : C.text, { ox: align === 'left' ? 0 : 0.5 });
    this.labelEn = label;   // the English label (what's shown may be translated)
    this.add(this.label);
    if (sub) {
      this.sub = pixelText(scene, tx, h * 0.17, sub, Math.max(11, Math.round(fs * 0.62)), C.blue, { ox: align === 'left' ? 0 : 0.5, bold: false });
      this.add(this.sub);
    }
    if (iconRef) {
      this.icon = scene.add.image(-w / 2 + 14 + h * 0.35, 0, iconRef.key, iconRef.frame).setDisplaySize(h * 0.6, h * 0.6);
      this.add(this.icon);
    }
    // Keep long labels inside the button.
    const room = w - 28 - padL;
    if (this.label.width > room) this.label.setScale(room / this.label.width);
    if (this.sub && this.sub.width > room) this.sub.setScale(room / this.sub.width);
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: !disabled });
    // A press is tracked apart from the look. On a touchscreen Phaser sends
    // pointerdown *before* pointerover, so keying the press off the visual
    // state let the hover undo it and taps never fired.
    this.pressed = false;
    this.on('pointerover', () => {
      if (this.disabled) return;
      if (!this.pressed) this.setVisual('hover');
      this.emit('focusme');
    });
    this.on('pointerout', () => { this.pressed = false; this.setVisual(this.focused ? 'hover' : 'normal'); });
    this.on('pointerdown', () => { if (!this.disabled) { this.pressed = true; this.setVisual('down'); } });
    this.on('pointerup', () => {
      if (this.disabled || !this.pressed) return;
      this.pressed = false;
      this.setVisual('hover');
      this.activate();
    });
    this.draw();
  }

  activate() {
    if (this.disabled) { Sfx.play('error'); return; }
    Sfx.play('click');
    this.scene.tweens.add({ targets: this, scale: { from: 0.96, to: 1 }, duration: 140, ease: 'Back.out' });
    this.onClick?.();
  }

  setFocus(on) {
    this.focused = on;
    if (this.state_ !== 'down') this.setVisual(on ? 'hover' : 'normal');
  }

  setDisabled(d) { this.disabled = d; this.draw(); }

  setVisual(state) {
    if (this.state_ === state) return;
    this.state_ = state;
    this.draw();
    if (state === 'hover') this.scene.tweens.add({ targets: this, scale: 1.03, duration: 110, ease: 'Quad.out' });
    else if (state === 'normal') this.scene.tweens.add({ targets: this, scale: 1, duration: 110, ease: 'Quad.out' });
  }

  draw() {
    this.bg.removeAll(true);
    const { w, h } = this;
    const st = this.disabled ? 'disabled' : this.state_;
    const down = st === 'down';
    const lift = down ? 2 : 0;
    const lipRoom = (down ? 0 : 1) * Math.max(2, Math.round(h / 16));
    this.label.y = (this.sub ? -h * 0.15 : 0) + lift - lipRoom / 2;
    if (this.sub) this.sub.y = h * 0.17 + lift - lipRoom / 2;
    if (this.icon) this.icon.y = lift;
    this.label.setAlpha(this.disabled ? 0.5 : 1);
    const artName = this.disabled ? BUTTON_ART.disabled
      : this.primary ? (st === 'normal' ? BUTTON_ART.primary : BUTTON_ART.primaryHover)
      : BUTTON_ART[st === 'down' ? 'down' : st === 'hover' ? 'hover' : 'normal'];
    const ref = artImage(this.scene, artName);
    if (ref) {
      const src = this.scene.textures.get(ref.key).getSourceImage();
      const T = src.width / 3, s = h / src.height;
      this.bg.add(this.scene.add.nineslice(0, lift, ref.key, undefined, w / s, src.height, T, T, 0, 0).setScale(s));
      return;
    }
    const g = this.scene.add.graphics();
    const p = Math.max(2, Math.round(h / 16));
    const x = -w / 2, y = -h / 2;
    const face = this.disabled ? C.grey
      : this.primary ? (st === 'normal' ? C.teal : C.tealHi)
      : (st === 'normal' ? C.plum : C.plumHi);
    const lo = this.disabled ? C.grey : this.primary ? C.tealLo : C.plumLo;
    steppedRect(g, x, y + lift, w, h - lift, p, C.ink);
    steppedRect(g, x + p, y + p + lift, w - 2 * p, h - 2 * p - lift, p, lo);
    steppedRect(g, x + p, y + p + lift, w - 2 * p, h - 2 * p - lift - (down ? 0 : p * 1.5), p, face);
    if (!this.disabled) {
      g.fillStyle(0xffffff, st === 'normal' ? 0.10 : 0.18).fillRect(x + 2 * p, y + p + lift, w - 4 * p, p);
      if (st !== 'normal' || this.focused) {
        // Focus / hover: a cream frame just inside the outline.
        g.lineStyle(Math.max(2, p - 1), 0xffe9a8, 0.95).strokeRect(x + p / 2, y + p / 2 + lift, w - p, h - p - lift);
      }
    }
    this.bg.add(g);
  }
}

/**
 * Keyboard and controller focus over a list of buttons: arrows / d-pad /
 * stick move, Enter / Space / A press, Esc / B runs `onBack`. Call
 * `update()` from the scene's update().
 */
/**
 * Re-lay out a menu-style scene when the window really changes size, without
 * pulling buttons out from under a finger. Mobile browsers resize the page
 * as their address bar slides in and out, often *during* a tap; rebuilding
 * then destroyed the button between pointerdown and pointerup, so the tap
 * was lost. So: debounce, ignore resizes that don't change the size, and
 * wait while any pointer is down (or the scene is paused under a card).
 */
export function onRelayout(scene, fn, delay = 150) {
  let w = scene.scale.width, h = scene.scale.height, timer = null;
  const attempt = () => {
    timer = null;
    if (!scene.sys || !scene.sys.settings.active && !scene.sys.isPaused()) return;
    const busy = scene.input?.manager?.pointers?.some(p => p.isDown) || scene.sys.isPaused();
    if (busy) { timer = setTimeout(attempt, 250); return; }
    const nw = scene.scale.width, nh = scene.scale.height;
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    fn();
  };
  const onResize = () => { clearTimeout(timer); timer = setTimeout(attempt, delay); };
  scene.scale.on('resize', onResize);
  scene.events.once('shutdown', () => { scene.scale.off('resize', onResize); clearTimeout(timer); });
}

export class FocusGroup {
  /**
   * `spatial: true` moves focus to the nearest button in the pressed
   * direction (for free layouts like the Shop) instead of list order.
   * `onFocus(button)` runs whenever focus changes (e.g. scroll it into view).
   * `startActivates: false` leaves the Start button to the scene.
   */
  constructor(scene, buttons = [], { columns = 1, onBack = null, start = 0, spatial = false, onFocus = null, startActivates = true } = {}) {
    this.scene = scene; this.columns = columns; this.onBack = onBack;
    this.spatial = spatial; this.onFocus = onFocus; this.startActivates = startActivates;
    this.buttons = []; this.index = -1;
    this.repeatAt = 0;
    buttons.forEach(b => this.add(b));
    this._onKey = (e) => this.onKey(e);
    scene.input.keyboard.on('keydown', this._onKey);
    scene.events.once('shutdown', () => this.destroy());
    if (this.buttons.length) this.focus(start, false);
  }

  add(b) {
    this.buttons.push(b);
    b.on('focusme', () => this.focus(this.buttons.indexOf(b), false, true));
    return b;
  }

  focus(i, sound = true, fromPointer = false) {
    if (!this.buttons.length) return;
    i = (i + this.buttons.length) % this.buttons.length;
    if (i === this.index) return;
    this.buttons[this.index]?.setFocus(false);
    this.index = i;
    this.buttons[i].setFocus(true);
    this.onFocus?.(this.buttons[i], fromPointer);
    if (sound) Sfx.play('blip');
  }

  /** Centre of a button in world space. */
  static centre(b) { const r = b.getBounds(); return { x: r.centerX, y: r.centerY }; }

  /** Focus the button nearest a world point (keeps focus across rebuilds). */
  focusNearest(pt) {
    if (!pt || !this.buttons.length) return;
    let best = 0, bd = Infinity;
    this.buttons.forEach((b, i) => { const c = FocusGroup.centre(b); const d = Math.hypot(c.x - pt.x, c.y - pt.y); if (d < bd) { bd = d; best = i; } });
    this.index = -1;
    this.focus(best, false);
  }

  move(dx, dy) {
    if (this.spatial) {
      const cur = this.buttons[this.index];
      if (!cur) { this.focus(0); return; }
      const c = FocusGroup.centre(cur);
      let best = -1, score = Infinity;
      this.buttons.forEach((b, i) => {
        if (i === this.index || b.disabled && !b.visible) return;
        const p = FocusGroup.centre(b);
        const along = dx ? (p.x - c.x) * dx : (p.y - c.y) * dy;   // distance in the pressed direction
        const across = dx ? Math.abs(p.y - c.y) : Math.abs(p.x - c.x);
        if (along <= 4) return;
        const sc = along + across * 2.5;   // prefer staying in the same row / column
        if (sc < score) { score = sc; best = i; }
      });
      if (best >= 0) this.focus(best);
      return;
    }
    if (this.columns > 1 && dx) this.focus(this.index + dx);
    else if (dy) this.focus(this.index + dy * (this.columns > 1 ? this.columns : 1));
    else if (dx) this.focus(this.index + dx);
  }

  onKey(e) {
    if (!this.scene.sys.isActive() || this.paused) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 's' || k === 'S') this.move(0, 1);
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') this.move(0, -1);
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.move(1, 0);
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.move(-1, 0);
    else if (k === 'Enter' || k === ' ') this.buttons[this.index]?.activate();
    else if (k === 'Escape' && this.onBack) this.onBack();
  }

  update() {
    Pad.poll();
    if (this.paused) return;
    // Any connected controller can work the menus (co-op player two too).
    const n = Math.max(1, Pad.count());
    const any = (b) => { for (let i = 0; i < n; i++) if (Pad.pressed(b, i)) return true; return false; };
    if (any('a') || (this.startActivates && any('start'))) { this.buttons[this.index]?.activate(); return; }
    if (any('b') && this.onBack) { this.onBack(); return; }
    let m = { x: 0, y: 0 };
    for (let i = 0; i < n; i++) { const v = Pad.move(i); if (v.x || v.y) { m = v; break; } }
    const now = this.scene.time.now;
    const dir = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0, dirx = Math.abs(m.x) > 0.5 ? Math.sign(m.x) : 0;
    if (!dir && !dirx) { this.repeatAt = 0; return; }
    if (now < this.repeatAt) return;
    this.repeatAt = now + (this.repeatAt ? 160 : 320);
    this.move(dirx, dir);
  }

  destroy() { this.scene.input?.keyboard?.off('keydown', this._onKey); }
}
