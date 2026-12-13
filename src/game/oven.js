// The wood-fired oven (restaurants with `oven: true`: the pizzeria).
//
// Dishes on the restaurant's `ovenItems` list don't go straight to the pass
// when the kitchen has made them: they go into the oven beside it (up to
// OVEN_SLOTS at once; the rest wait their turn). After BAKE_S a pizza is
// ready, and stays good for READY_S more:
//   - pulled in the first half of that window it's golden (that guest tips
//     ×GOLDEN_TIP);
//   - pulled later it's fine;
//   - not pulled in time it burns: the kitchen makes it again, and the guest
//     waits longer. A remade pizza the chef pulls himself at the end of its
//     window (a little dark, tips ×DARK_TIP), so nothing burns twice.
// Pulling puts the pizzas on your tray, as many as fit. Runners don't work
// the oven: it's your job.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { besideTile, charDepth, artSprite } from './shared.js';

export const OVEN_SLOTS = 4;
export const BAKE_S = 6;
export const READY_S = 8;
export const GOLDEN_TIP = 1.1;
export const DARK_TIP = 0.9;

export const OvenMixin = {
  initOven() {
    this.oven = null;
    this.ovenStats = { golden: 0, pulled: 0, burnt: 0 };
    const r = this.restaurant;
    if (!r?.oven || !this.plan.kitchen) return;
    // Three tiles along from the pass, clear of the takeout window's pickup spots.
    const k = this.plan.kitchen;
    const t = r.ovenAt || (!this.solids[this.idx(k.x + 3, k.y + 1)] ? { x: k.x + 3, y: k.y } : besideTile(this, k, [1, -1])) || k;
    const x = (t.x + 0.5) * TILE, y = (t.y + 0.5) * TILE;
    let sprite = artSprite(this, 'venue/pizza-oven', x, y, TILE);
    if (!sprite) {
      // A brick dome with a glowing mouth until the oven is drawn.
      sprite = this.add.container(x, y, [
        this.add.ellipse(0, 4, 42, 34, 0x9a4b32).setStrokeStyle(2, 0x3a1d14),
        this.add.ellipse(0, 10, 20, 12, 0xffa13d),
      ]);
    }
    sprite.setDepth(charDepth(y) + 0.01);
    const label = this.add.text(x, y - 34, 'OVEN', {
      fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#ffe0b0',
      backgroundColor: 'rgba(40,18,10,0.8)', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(60);
    this.worldOnly(sprite, label);
    this.oven = { tile: t, sprite, label, slots: [], queue: [], items: new Set(r.ovenItems || []) };
  },

  /** startCookPrep(): an oven dish goes into the oven instead of to the pass. */
  ovenTakes(order) {
    const o = this.oven;
    if (!o || !o.items.has(order.item)) return false;
    if (o.slots.length < OVEN_SLOTS) this.ovenIn(order);
    else o.queue.push(order);
    this.updateOvenLabel();
    return true;
  },

  ovenIn(order) {
    this.oven.slots.push({ order, at: this.elapsed, remade: !!order.guest.pizzaRemade });
    Sfx.play('blip');
  },

  /** Once a second (from tickShift). */
  tickOven() {
    const o = this.oven;
    if (!o) return;
    for (const s of [...o.slots]) {
      const g = s.order.guest;
      if (!this.guests.includes(g)) { this.ovenOut(s); continue; }   // they left
      const age = this.elapsed - s.at;
      if (age < BAKE_S + READY_S) continue;
      this.ovenOut(s);
      if (s.remade) {
        // The chef pulls a remade one himself, a little dark.
        g.pizzaTip = DARK_TIP;
        this.readyFood.push(s.order);
      } else {
        this.ovenStats.burnt++;
        Sfx.play('error');
        this.popText(o.sprite.x, o.sprite.y - 50, 'Burnt! Making another', '#ffb3b3');
        g.patience = Math.max(0, g.patience - g.maxPatience * 0.15);
        g.pizzaRemade = true;   // so the remake can't burn too
        this.startCookPrep(g, s.order.item);
      }
    }
    this.updateOvenLabel();
  },

  ovenOut(slot) {
    const o = this.oven;
    o.slots = o.slots.filter(s => s !== slot);
    while (o.queue.length && o.slots.length < OVEN_SLOTS) this.ovenIn(o.queue.shift());
  },

  ovenReady() {
    return (this.oven?.slots || []).filter(s => this.elapsed - s.at >= BAKE_S);
  },

  updateOvenLabel() {
    const o = this.oven;
    if (!o) return;
    const ready = this.ovenReady().length, baking = o.slots.length - ready;
    o.label.setText(ready ? `OVEN · ${ready} READY` : baking ? `OVEN · ${baking} BAKING` : 'OVEN');
    o.label.setColor(ready ? '#9dff9d' : '#ffe0b0');
    // Ready pizzas: the oven glows brighter.
    const glow = ready ? 1 : baking ? 0.85 : 0.7;
    if (Settings.motion() && ready) o.sprite.setScale?.(1 + 0.04 * Math.sin(this.elapsed * 6));
    else o.sprite.setScale?.(1);
    o.sprite.setAlpha?.(glow);
  },

  /** interactionCandidates(): the oven. */
  ovenCandidates() {
    const o = this.oven;
    if (!o) return [];
    const ready = this.ovenReady();
    const room = this.carryCap - this.carrying.length;
    return [{
      key: 'oven', tiles: [o.tile], actionable: ready.length > 0 && room > 0,
      label: ready.length ? (room > 0 ? `Pull ${ready.length} from the oven` : 'Tray full')
        : o.slots.length ? `Oven: ${o.slots.length} baking` : 'Oven',
      run: () => this.pullFromOven(),
    }];
  },

  pullFromOven() {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    const ready = this.ovenReady().sort((a, b) => a.at - b.at).slice(0, room);
    if (!ready.length) { Sfx.play('blip'); this.hint('Nothing is ready in the oven yet.'); return; }
    let golden = 0;
    for (const s of ready) {
      this.ovenOut(s);
      const g = s.order.guest;
      const into = this.elapsed - s.at - BAKE_S;
      if (into <= READY_S / 2) { g.pizzaTip = GOLDEN_TIP; golden++; this.ovenStats.golden++; }
      this.ovenStats.pulled++;
      this.carrying.push({ type: 'food', item: s.order.item, guest: g });
    }
    Sfx.play('pickup');
    this.bumpCombo();
    this.events.emit('tut', 'foodPicked');
    this.popText(this.oven.sprite.x, this.oven.sprite.y - 50, golden === ready.length ? 'Golden!' : golden ? `${golden} golden` : 'Out of the oven', golden ? '#ffe9a8' : '#e6e6f0');
    this.updateOvenLabel();
  },

  /** payCheck(): a golden pizza tips more, a dark one less. */
  ovenTip(g) {
    return g.pizzaTip || 1;
  },
};
