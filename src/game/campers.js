// Laptop campers (the coffee shop: restaurants with `campers: true`).
//
// Some guests come in alone with a laptop, order a coffee and something to
// eat, and then make it last: they eat CAMPER_STAY times as long as anyone
// else, holding a table while the queue grows. After CAMPER_NUDGE_S you can
// ask them to wrap up: they want the check right away, tip a little less
// (CAMPER_NUDGE_TIP), and the table is free sooner. Or leave them be and
// they tip normally, eventually.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { Sfx } from '../core/Sfx.js';
import { artSprite } from './shared.js';

export const CAMPER_STAY = 4;          // × the usual eating time (set in serveFood())
export const CAMPER_NUDGE_S = 10;      // seconds of camping before you can ask
export const CAMPER_NUDGE_TIP = 0.85;

export const CamperMixin = {
  /** A laptop over a camper's plate while they camp. */
  tickCampers() {
    if (!this.restaurant?.campers) return;
    this.laptops ??= new Map();
    for (const [g, icon] of this.laptops) if (!this.guests.includes(g)) { icon.destroy(); this.laptops.delete(g); }
    for (const g of this.guests) {
      if (!g.def.camper) continue;
      const camping = g.state === 'eating' && !g.course;
      if (camping && !g.laptop) {
        const x = g.sprite.x, y = g.sprite.y - 70;
        g.laptop = (artSprite(this, 'service/laptop', x, y, TILE * 0.6) || this.add.text(x, y, '💻', { fontSize: '18px' }).setOrigin(0.5)).setDepth(60);
        this.worldOnly(g.laptop);
        this.laptops.set(g, g.laptop);
      } else if (!camping && g.laptop) { g.laptop.destroy(); this.laptops.delete(g); g.laptop = null; }
      if (g.laptop) g.laptop.setPosition(g.sprite.x, g.sprite.y - 70);
    }
  },

  /** interactionCandidates(): ask a camper who's been there a while to wrap up. */
  camperCandidates() {
    const out = [];
    if (!this.restaurant?.campers) return out;
    for (const g of this.guests) {
      if (!g.def.camper || g.state !== 'eating' || g.course || g.nudged || !g.table) continue;
      const ready = this.elapsed - (g.eatingSince ?? this.elapsed) >= CAMPER_NUDGE_S;
      const t = g.table;
      const tiles = [];
      for (let y = t.y; y < t.y + (t.h || 1); y++) for (let x = t.x; x < t.x + (t.w || 1); x++) tiles.push({ x, y });
      if (g.seat) tiles.push({ x: g.seat.x, y: g.seat.y });
      out.push({
        key: 'camper', tiles, actionable: ready,
        label: ready ? 'Ask the laptop to wrap up' : 'Working on a laptop',
        run: () => ready && this.nudgeCamper(g),
      });
    }
    return out;
  },

  nudgeCamper(g) {
    g.nudged = true;
    this.campersNudged = (this.campersNudged || 0) + 1;
    Sfx.play('blip');
    this.popText(g.sprite.x, g.sprite.y - 90, 'Oh! Sure, the check please.', '#e6e6f0');
    this.finishCourse(g);
  },

  /** payCheck(): a nudged camper tips a little less. */
  camperTip(g) {
    return g.def.camper && g.nudged ? CAMPER_NUDGE_TIP : 1;
  },
};
