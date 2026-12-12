import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { ACTIONS, keyBindings, keyLabel, keyNameFromEvent, bindKey, resetKeys, RESERVED,
  PAD_ACTIONS, padBindings, bindPad, PAD_RESERVED } from '../core/Keys.js';
import { UIButton, FocusGroup, pixelText, onRelayout, C } from '../ui/Widgets.js';

/**
 * Settings → Controls: rebind player one's keyboard keys and the
 * controller's buttons. Pick an action, then press the new key or button
 * (Esc cancels; B cancels waiting for a key). Taking one another action
 * uses swaps the two, so every action keeps one. Scrolls on short screens.
 */
export class ControlsScene extends Phaser.Scene {
  constructor() { super('Controls'); }

  create(data) {
    this.back = data?.back || 'Menu';
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.waiting = null;      // keyboard action waiting for a key
    this.waitingPad = null;   // controller action waiting for a button
    this.note = '';
    this.build();
    onRelayout(this, () => this.build());
    // Capture runs before the focus group sees the key.
    this.input.keyboard.on('keydown', (e) => this.onKey(e));
    this.input.on('wheel', (_p, _o, _dx, dy) => this.scrollBy(dy * 0.6));
    this.input.on('pointerdown', (p) => { this._drag = { y: p.y, scroll: this.cameras.main.scrollY, moved: false }; });
    this.input.on('pointermove', (p) => {
      if (!this._drag || !p.isDown) return;
      if (Math.abs(p.y - this._drag.y) > 6) this._drag.moved = true;
      this.cameras.main.scrollY = Phaser.Math.Clamp(this._drag.scroll - (p.y - this._drag.y), 0, this.maxScroll);
    });
    this.input.on('pointerup', () => { setTimeout(() => { this._drag = null; }, 0); });
  }

  scrollBy(d) { this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY + d, 0, this.maxScroll || 0); }

  update() {
    this.focusGroup?.update();   // polls the controllers first
    if (this.waiting && Pad.pressed('b')) { this.waiting = null; this.note = 'Cancelled.'; this.build(); return; }
    if (this.waitingPad && this.armed) {
      const hit = Pad.anyPressed();
      if (!hit) return;
      const action = this.waitingPad;
      this.waitingPad = null;
      this.note = bindPad(action, hit.name, (n) => Pad.glyph(n, hit.index));
      Sfx.play(PAD_RESERVED.has(hit.name) ? 'error' : 'coin');
      // Let this press finish before the focus group listens again.
      this.time.delayedCall(120, () => this.build());
    }
  }

  onKey(e) {
    if (this.waitingPad && e.key === 'Escape') { this.waitingPad = null; this.note = 'Cancelled.'; this.time.delayedCall(0, () => this.build()); return; }
    // The Enter / Space press that picked the action must not become its key.
    if (!this.waiting || !this.armed) return;
    const action = this.waiting;
    this.waiting = null;
    if (e.key === 'Escape') this.note = 'Cancelled.';
    else {
      const name = keyNameFromEvent(e);
      this.note = name ? bindKey(action, name) : 'That key can\'t be used; pick another.';
      Sfx.play(name && !RESERVED.has(name) ? 'coin' : 'error');
    }
    this.time.delayedCall(0, () => this.build());
  }

  leave() {
    Sfx.play('click');
    this.scene.start(this.back);
  }

  /** Waiting for a key or button: the next press counts, not the one that picked it. */
  arm(kind, id) {
    this.waiting = kind === 'key' ? id : null;
    this.waitingPad = kind === 'pad' ? id : null;
    this.note = '';
    this.armed = false;
    Sfx.play('click');
    this.build();
    // A key press is over by the next tick; a controller button may still be held.
    setTimeout(() => { this.armed = true; }, kind === 'pad' ? 150 : 0);
  }

  build() {
    const keep = this.focusGroup?.buttons?.[this.focusGroup.index];
    const keepAt = keep ? FocusGroup.centre(keep) : null;
    this.children.removeAll(true);
    this.focusGroup?.destroy();
    const w = this.scale.width, h = this.scale.height;
    const keys = keyBindings(), pads = padBindings();
    const small = w < 560;
    const pi = Math.max(0, [0, 1, 2, 3].find(i => Pad.connected(i)) ?? 0);
    const glyph = (n) => Pad.glyph(n, pi);
    pixelText(this, w / 2, 26, 'Controls', small ? 22 : 28, C.cream, { ox: 0.5 });
    const prompt = this.waiting ? `Press a key for ${Object.fromEntries(ACTIONS)[this.waiting]}  (Esc cancels)`
      : this.waitingPad ? `Press a controller button for ${Object.fromEntries(PAD_ACTIONS)[this.waitingPad]}  (Esc cancels)`
      : 'Pick an action, then press its new key or button.';
    pixelText(this, w / 2, 58, prompt, 13, (this.waiting || this.waitingPad) ? '#ffd36b' : C.blue, { ox: 0.5, bold: false, wrap: w - 32 });

    const cols = w >= 700 ? 2 : 1, bw = Math.min(320, (w - 40 - (cols - 1) * 12) / cols), bh = small ? 40 : 44, gap = 8;
    const x0 = w / 2 - ((bw * cols + 12 * (cols - 1)) / 2) + bw / 2;
    const grid = (list, y0, make) => {
      const rows = Math.ceil(list.length / cols);
      const made = list.map((entry, i) => {
        const c = cols > 1 ? Math.floor(i / rows) : 0, r = cols > 1 ? i % rows : i;
        return make(entry, x0 + c * (bw + 12), y0 + r * (bh + gap) + bh / 2);
      });
      return { made, bottom: y0 + rows * (bh + gap) };
    };

    let y = 84;
    pixelText(this, w / 2, y, 'KEYBOARD', 12, '#9a9aae', { ox: 0.5 }); y += 16;
    const kb = grid(ACTIONS, y, ([id, label], x, cy) => new UIButton(this, {
      x, y: cy, w: bw, h: bh, align: 'left', size: 14,
      label: `${label}:  ${this.waiting === id ? '…' : keyLabel(keys[id])}`, primary: this.waiting === id,
      onClick: () => { if (!this._drag?.moved) this.arm('key', id); },
    }));
    y = kb.bottom + 4;
    pixelText(this, w / 2, y, 'Always: arrow keys move too · Space serves · Esc pauses · Enter is player two\'s serve key',
      12, '#9a9aae', { ox: 0.5, bold: false, wrap: w - 32 });
    y += small ? 36 : 26;

    pixelText(this, w / 2, y, Pad.connected(pi) ? `CONTROLLER (${{ xbox: 'Xbox-style', playstation: 'PlayStation', nintendo: 'Nintendo' }[Pad.layout(pi)]})` : 'CONTROLLER', 12, '#9a9aae', { ox: 0.5 }); y += 16;
    const pd = grid(PAD_ACTIONS, y, ([id, label], x, cy) => new UIButton(this, {
      x, y: cy, w: bw, h: bh, align: 'left', size: 14,
      label: `${label}:  ${this.waitingPad === id ? '…' : glyph(pads[id])}`, primary: this.waitingPad === id,
      onClick: () => { if (!this._drag?.moved) this.arm('pad', id); },
    }));
    y = pd.bottom + 4;
    pixelText(this, w / 2, y, `Always: stick and d-pad move · ${glyph('b')} goes back in menus`, 12, '#9a9aae', { ox: 0.5, bold: false, wrap: w - 32 });
    y += 26;
    if (this.note) { pixelText(this, w / 2, y, this.note, 13, C.cream, { ox: 0.5, bold: false, wrap: w - 32 }); }
    y += 30;
    const reset = new UIButton(this, { x: w / 2 - 92, y: y + 20, w: 170, h: 40, label: 'Defaults', size: 15,
      onClick: () => { resetKeys(); this.note = 'Keys and buttons back to the defaults.'; Sfx.play('click'); this.build(); } });
    const done = new UIButton(this, { x: w / 2 + 92, y: y + 20, w: 170, h: 40, label: 'Done', primary: true, size: 15, onClick: () => this.leave() });
    y += 52;
    this.maxScroll = Math.max(0, y - h);
    this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY, 0, this.maxScroll);
    this.focusGroup = new FocusGroup(this, [...kb.made, ...pd.made, reset, done], {
      spatial: true, onBack: () => this.leave(),
      onFocus: (b, fromPointer) => {
        if (fromPointer) return;
        const cam = this.cameras.main, top = b.y - b.height / 2 - 20, bottom = b.y + b.height / 2 + 20;
        if (top < cam.scrollY) cam.scrollY = Math.max(0, top);
        else if (bottom > cam.scrollY + h) cam.scrollY = Math.min(this.maxScroll, bottom - h);
      },
    });
    this.focusGroup.paused = !!(this.waiting || this.waitingPad);
    if (keepAt) this.focusGroup.focusNearest(keepAt);
  }
}
