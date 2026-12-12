// Two waiters: per-player state swapping, joining, and the shared camera.
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { TILE, charKeys, IDLE_FRAME_DOWN, RUN_FRAMES } from '../data/catalog.js';
import { Pad } from '../core/Gamepad.js';
import { isTouchDevice } from '../core/MobileControls.js';
import { Sfx } from '../core/Sfx.js';
import { CHAR_ORIGIN_Y, charDepth } from './shared.js';

export const CoopMixin = {
  initPlayers() {
    this.look = { idle: 'waiter_idle', carryIdle: 'waiter_carryidle', walk: 'waiter_', carry: 'waiter_carry_' };
    // `input` is what this waiter last used ('keys', 'pad' or 'touch'); the
    // prompt over their head names that button.
    const p1 = { id: 1, padIndex: 0, input: isTouchDevice() ? 'touch' : 'keys' };
    for (const f of this.constructor.PLAYER_FIELDS) p1[f] = this[f];
    this.players = [p1];
    this.activePlayer = p1;
    this._padJoinHinted = false;
  },

  usePlayer(p) {
    if (!p || this.activePlayer === p) return;
    const cur = this.activePlayer;
    if (cur) for (const f of this.constructor.PLAYER_FIELDS) cur[f] = this[f];
    for (const f of this.constructor.PLAYER_FIELDS) this[f] = p[f];
    this.activePlayer = p;
  },

  withPlayer(p, fn) {
    if (!p) { fn(); return; }
    const prev = this.activePlayer;
    this.usePlayer(p);
    try { fn(); } finally { this.usePlayer(prev); }
  },

  /** Every waiter's tray: `fn(list)` returns the new list. */
  mapTrays(fn) {
    const cur = this.activePlayer;
    if (cur) for (const f of this.constructor.PLAYER_FIELDS) cur[f] = this[f];
    for (const p of this.players || []) p.carrying = fn(p.carrying);
    if (cur) this.carrying = cur.carrying;
  },

  /** A second controller pressing A or Start joins as player two. */
  maybeJoinByPad() {
    if (this.players.length > 1 || this.mode === 'career' && this.tutorial?.active) return;
    if (Pad.count() < 2) return;
    if (!this._padJoinHinted) {
      this._padJoinHinted = true;
      this.hint('Second controller found: press A on it to join as a second waiter.');
    }
    if (Pad.pressed(this.padKeys?.interact || 'a', 1) || Pad.pressed(this.padKeys?.pause || 'start', 1)) this.joinPlayerTwo({ padIndex: 1 });
  },

  /**
   * Player two: another waiter sharing the floor, the score and the combo,
   * with their own tray. Controller 2, or the arrow keys + Enter.
   */
  joinPlayerTwo({ padIndex = null, keyboard = false } = {}) {
    if (this.players.length > 1 || !this.shiftActive) return;
    const p1 = this.players[0];
    this.usePlayer(p1);
    const keys = charKeys('RunnerB');
    const look = { idle: keys.idle, carryIdle: keys.carryIdle, walk: 'p2_', carry: 'p2_carry_' };
    for (const [dir, frames] of Object.entries(RUN_FRAMES)) {
      if (!this.anims.exists(`p2_${dir}`)) this.anims.create({ key: `p2_${dir}`, frames: frames.map(f => ({ key: keys.run, frame: f })), frameRate: 10, repeat: -1 });
      if (this.textures.exists(keys.carry) && !this.anims.exists(`p2_carry_${dir}`)) {
        this.anims.create({ key: `p2_carry_${dir}`, frames: frames.map(f => ({ key: keys.carry, frame: f })), frameRate: 10, repeat: -1 });
      }
    }
    const at = this.nearestWalkable(p1.waiter.tileX + 1, p1.waiter.tileY);
    const sprite = this.add.sprite(at.x * TILE + TILE / 2, at.y * TILE + TILE / 2, look.idle, IDLE_FRAME_DOWN).setOrigin(0.5, CHAR_ORIGIN_Y);
    sprite.facing = 'down'; sprite.tileX = at.x; sprite.tileY = at.y;
    sprite.setDepth(charDepth(sprite.y));
    this.worldOnly(sprite);
    const tag = (text, color) => {
      const t = this.add.text(0, 0, text, { fontFamily: 'system-ui', fontSize: '10px', fontStyle: 'bold', color: '#1b1b22', backgroundColor: color, padding: { x: 3, y: 1 } }).setOrigin(0.5, 1);
      this.worldOnly(t);
      return t;
    };
    p1.tag = tag('P1', '#ffe9a8');
    const gfx = this.add.graphics().setDepth(48);
    const label = this.add.text(0, 0, '', {
      fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#1b1b22', backgroundColor: '#c9f2ff', padding: { x: 5, y: 2 }
    }).setOrigin(0.5, 1).setDepth(70).setVisible(false);
    this.worldOnly(gfx, label);
    const p2 = {
      id: 2, padIndex, keyboard, tag: tag('P2', '#9adfff'),
      waiter: sprite, waiterCarry: this.makeCarry(), carrying: [], moving: false,
      targetGfx: gfx, targetLabel: label, _targetKey: null, currentTarget: null, look,
    };
    this.players.push(p2);
    // One camera for both: it follows the midpoint and zooms out to fit.
    this.camMid = this.add.zone(p1.waiter.x, p1.waiter.y, 1, 1);
    this.cameras.main.startFollow(this.camMid, true, 0.12, 0.12);
    Sfx.play('fanfare');
    this.announce(keyboard
      ? 'Player 2 joined! Arrow keys move, Enter serves. Player 1 keeps WASD and E / Space.'
      : 'Player 2 joined on the second controller! Same tips, same combo, your own tray.');
  },

  updateCoopCamera() {
    if (this.players.length < 2 || !this.camMid) return;
    const [a, b] = this.players.map(p => p.waiter);
    this.camMid.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2);
    const cam = this.cameras.main;
    const fit = Math.min(cam.width * 0.8 / Math.max(1, Math.abs(a.x - b.x) + TILE * 4),
      cam.height * 0.75 / Math.max(1, Math.abs(a.y - b.y) + TILE * 4));
    const want = Phaser.Math.Clamp(Math.min(this._userZoom, fit), this._zoomMin, this._userZoom);
    cam.setZoom(Phaser.Math.Linear(cam.zoom, want, 0.08));
  },
};
