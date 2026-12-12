import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { ACTIONS, keyBindings, keyLabel, keyNameFromEvent, bindKey, resetKeys, RESERVED } from '../core/Keys.js';
import { UIButton, FocusGroup, pixelText, onRelayout, C } from '../ui/Widgets.js';

/**
 * Settings → Controls: rebind player one's keyboard keys. Pick an action,
 * then press the new key (Esc cancels). Taking a key another action uses
 * swaps the two, so every action keeps a key.
 */
export class ControlsScene extends Phaser.Scene {
  constructor() { super('Controls'); }

  create(data) {
    this.back = data?.back || 'Menu';
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.waiting = null;
    this.note = '';
    this.build();
    onRelayout(this, () => this.build());
    // Capture runs before the focus group sees the key.
    this.input.keyboard.on('keydown', (e) => this.onKey(e));
  }

  update() {
    this.focusGroup?.update();
    // A controller can't type a key: B backs out of waiting for one.
    if (this.waiting && Pad.pressed('b')) { this.waiting = null; this.note = 'Cancelled.'; this.build(); }
  }

  onKey(e) {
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
    // Let this key press finish before the focus group listens again.
    this.time.delayedCall(0, () => this.build());
  }

  leave() {
    Sfx.play('click');
    this.scene.start(this.back);
  }

  build() {
    const keep = this.focusGroup?.buttons?.[this.focusGroup.index];
    const keepAt = keep ? FocusGroup.centre(keep) : null;
    this.children.removeAll(true);
    this.focusGroup?.destroy();
    const w = this.scale.width, h = this.scale.height;
    const keys = keyBindings();
    const small = w < 560;
    pixelText(this, w / 2, 26, 'Controls', small ? 22 : 28, C.cream, { ox: 0.5 });
    pixelText(this, w / 2, 58, this.waiting
      ? `Press a key for ${Object.fromEntries(ACTIONS)[this.waiting]}  (Esc cancels)`
      : 'Pick an action, then press its new key.', 13, this.waiting ? C.gold || '#ffd36b' : C.blue, { ox: 0.5, bold: false });

    const cols = w >= 700 ? 2 : 1, bw = Math.min(320, (w - 40 - (cols - 1) * 12) / cols), bh = small ? 40 : 44, gap = 8;
    const rows = Math.ceil(ACTIONS.length / cols);
    const x0 = w / 2 - ((bw * cols + 12 * (cols - 1)) / 2) + bw / 2;
    const y0 = 92 + bh / 2;
    const buttons = ACTIONS.map(([id, label], i) => {
      const c = cols > 1 ? Math.floor(i / rows) : 0, r = cols > 1 ? i % rows : i;
      return new UIButton(this, {
        x: x0 + c * (bw + 12), y: y0 + r * (bh + gap), w: bw, h: bh, align: 'left', size: 14,
        label: `${label}:  ${this.waiting === id ? '…' : keyLabel(keys[id])}`,
        primary: this.waiting === id,
        onClick: () => {
          this.waiting = id; this.note = ''; this.armed = false; Sfx.play('click'); this.build();
          setTimeout(() => { this.armed = true; }, 0);
        },
      });
    });
    let y = y0 + rows * (bh + gap) + 6;
    pixelText(this, w / 2, y, 'Always: arrow keys move too · Space serves · Esc pauses · Enter is player two\'s serve key',
      12, '#9a9aae', { ox: 0.5, bold: false, wrap: w - 32 });
    y += small ? 40 : 30;
    if (this.note) { pixelText(this, w / 2, y, this.note, 13, C.cream, { ox: 0.5, bold: false, wrap: w - 32 }); }
    y += 32;
    const reset = new UIButton(this, { x: w / 2 - 92, y: y + 20, w: 170, h: 40, label: 'Defaults', size: 15,
      onClick: () => { resetKeys(); this.note = 'Keys back to the defaults.'; Sfx.play('click'); this.build(); } });
    const done = new UIButton(this, { x: w / 2 + 92, y: y + 20, w: 170, h: 40, label: 'Done', primary: true, size: 15, onClick: () => this.leave() });
    this.focusGroup = new FocusGroup(this, [...buttons, reset, done], { spatial: true, onBack: () => this.leave() });
    this.focusGroup.paused = !!this.waiting;
    if (keepAt) this.focusGroup.focusNearest(keepAt);
    this.cameras.main.setScroll(0, 0);
    if (y + 60 > h) this.cameras.main.setZoom(1);
  }
}
