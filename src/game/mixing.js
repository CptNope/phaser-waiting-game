// Mixing drinks at the bar (optional; career from day 2, Free Shift and Daily).
//
// A dine-in drink that has a recipe (data/drinks.js) can be mixed by hand at
// the shaker beside the bar instead of just picked up: pick its three
// ingredients and the method. It takes MIX_MS to finish, then waits at the
// bar like any other drink. Everything right is a craft drink (that guest
// tips ×1.25); one slip is fine; more is off (×0.85). The recipe card shows
// the first RECIPE_SHOWN times you make a drink; after that you can peek,
// but a peeked drink can't be a craft drink.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { INGREDIENTS, METHODS, RECIPES, RECIPE_SHOWN, judgeMix } from '../data/drinks.js';
import { besideTile, charDepth, artSprite } from './shared.js';

export const MIX_MS = 3000;
export const CRAFT_TIP = 1.25;
export const OFF_TIP = 0.85;
const SEEN_KEY = 'waiting-game.recipes';

function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } }
function saveSeen(s) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* private mode */ } }

export const MixingMixin = {
  initMixing() {
    this.mixStats = { mixed: 0, craft: 0, off: 0 };
    this.mixing = null;
    this.mixTile = null;
    this.shaker?.destroy();
    this.shaker = null;
    const ok = this.plan.bar && this.mode !== 'tutorial' && !(this.mode === 'career' && (this.career?.day ?? 1) < 2)
      && this.menuItems.some(m => RECIPES[m.id]);
    if (!ok) return;
    this.mixTile = besideTile(this, this.plan.bar, [-1, 1]);
    if (!this.mixTile) return;
    const t = this.mixTile, x = (t.x + 0.5) * TILE, y = (t.y + 0.5) * TILE;
    this.shaker = artSprite(this, 'service/cocktail-shaker', x, y, TILE * 0.7)
      || this.add.text(x, y, '🍸', { fontSize: '22px' }).setOrigin(0.5);
    this.shaker.setDepth(charDepth(y) + 0.01).setAlpha(0.45);
    this.worldOnly(this.shaker);
  },

  /** The next drink waiting at the bar that could be mixed by hand. */
  nextMixable() {
    return this.readyDrinks?.find(o => RECIPES[o.item] && !o.mixed && !o.guest?.table?.isBar) || null;
  },

  /** interactionCandidates(): the shaker, while a mixable drink waits. */
  mixCandidates() {
    if (!this.mixTile) return [];
    const o = this.nextMixable();
    this.shaker?.setAlpha(o ? 1 : 0.45);
    if (!o && !this.mixing) return [];
    return [{
      key: 'mix', tiles: [this.mixTile], actionable: !!o && !this.mixing,
      label: this.mixing ? `Mixing ${this.itemName(this.mixing.item)}…` : `Mix a ${this.itemName(o.item)} (craft tip)`,
      run: () => o && !this.mixing && this.openMix(o),
    }];
  },

  openMix(o, picked = new Set(), peeked = false) {
    const r = RECIPES[o.item];
    if (!r || !this.readyDrinks.includes(o)) return;
    const seen = loadSeen();
    const showRecipe = peeked || (seen[o.item] || 0) < RECIPE_SHOWN;
    // The three right ingredients and three others, in a fixed shuffle per drink.
    if (!o.mixOptions) {
      const others = Object.keys(INGREDIENTS).filter(k => !r.parts.includes(k));
      const pick = [...r.parts];
      while (pick.length < 6) pick.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
      o.mixOptions = pick.sort(() => Math.random() - 0.5);
    }
    const recipe = showRecipe
      ? `Recipe card: ${r.parts.map(p => INGREDIENTS[p].split(' ').slice(1).join(' ').toLowerCase()).join(', ')}; ${r.method} it.`
      : 'You know this one by now. (Peeking means no craft tip.)';
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game', kind: 'mix', title: `Mix a ${this.itemName(o.item)}`,
      body: `${recipe}\nPick three, then finish it.`,
      buttons: [
        ...o.mixOptions.map(id => ({ label: `${picked.has(id) ? '☑' : '☐'}  ${INGREDIENTS[id]}`, value: id })),
        ...Object.entries(METHODS).map(([m, label]) => ({ label: `${label} (${picked.size}/3)`, value: `__${m}` })),
        ...(showRecipe ? [] : [{ label: '📖 Peek at the recipe', value: '__peek' }]),
      ],
      escValue: '__cancel',
      onChoose: (v) => {
        if (v === '__cancel') return;
        if (v === '__peek') { this.openMix(o, picked, true); return; }
        if (v.startsWith('__')) { this.finishMix(o, picked, v.slice(2), peeked); return; }
        if (picked.has(v)) picked.delete(v);
        else if (picked.size < 3) picked.add(v);
        this.openMix(o, picked, peeked);
      },
    });
  },

  finishMix(o, picked, method, peeked) {
    const i = this.readyDrinks.indexOf(o);
    if (i < 0) return;
    let q = judgeMix(o.item, picked, method);
    if (q === 'craft' && peeked) q = 'fine';
    const seen = loadSeen();
    seen[o.item] = (seen[o.item] || 0) + 1;
    saveSeen(seen);
    this.readyDrinks.splice(i, 1);
    o.mixed = q;
    this.mixing = o;
    this.mixStats.mixed++;
    if (q === 'craft') this.mixStats.craft++;
    if (q === 'off') this.mixStats.off++;
    Sfx.play('pickup');
    const s = this.shaker;
    if (s && Settings.motion()) this.tweens.add({ targets: s, angle: { from: -14, to: 14 }, duration: 90, yoyo: true, repeat: Math.floor(MIX_MS / 180) - 1, onComplete: () => s.setAngle(0) });
    this.time.delayedCall(MIX_MS, () => {
      this.mixing = null;
      if (!this.guests.includes(o.guest) || o.guest.state !== 'ordered_drink') return;   // they left meanwhile
      o.guest.mixQuality = q;
      this.readyDrinks.push(o);
      const t = this.mixTile;
      const word = { craft: 'Perfect!', fine: 'Not bad', off: 'Hmm, that’s off' }[q];
      this.popText((t.x + 0.5) * TILE, t.y * TILE - 10, `${word} ${this.itemName(o.item)}`, q === 'craft' ? '#ffe9a8' : q === 'off' ? '#ffb3b3' : '#e6e6f0');
      Sfx.play(q === 'off' ? 'blip' : 'serve');
      if (q === 'craft') this.bumpCombo();
    });
  },

  /** payCheck(): the guest's drink was mixed by hand. */
  mixTip(g) {
    return g.mixQuality === 'craft' ? CRAFT_TIP : g.mixQuality === 'off' ? OFF_TIP : 1;
  },
};
