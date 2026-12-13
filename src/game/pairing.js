// Wine pairing (restaurants with `pairing: true`: the steakhouse).
//
// When you take a table's food orders, you're asked which wine goes with
// each main they ordered (one card per dish; data/drinks.js PAIRINGS).
// The right style adds a glass to each of those guests' checks and tips
// ×PAIR_TIP; another wine still sells the glass but tips ×MISPAIR_TIP; "No
// wine" sells nothing. Mains with no pairing aren't asked about.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { Sfx } from '../core/Sfx.js';
import { PAIRINGS, WINES, PAIR_TIP, MISPAIR_TIP } from '../data/drinks.js';

export const PairingMixin = {
  /** After the table's other cards: one card per main that has a pairing. */
  offerPairing(guests) {
    const live = guests.filter(g => this.guests.includes(g) && g.food && PAIRINGS[g.food] && !g.paired);
    if (!live.length || !this.shiftActive) return;
    const dish = live[0].food;
    const these = live.filter(g => g.food === dish);
    const rest = live.filter(g => g.food !== dish);
    for (const g of these) g.paired = true;
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game', kind: 'pairing', dish,
      title: `Wine with the ${this.itemName(dish)}?`,
      body: (these.length > 1 ? `${these.length} guests ordered it.` : `${these[0].def.name} ordered it.`)
        // The rule of thumb, for the first few cards of a shift.
        + ((this.pairHints = (this.pairHints || 0) + 1) <= 3
          ? '\nRule of thumb: red with red meat and pasta, white with fish and seafood, rosé with salads, sparkling with anything fried.' : ''),
      buttons: [
        ...Object.entries(WINES).map(([id, w]) => ({ label: w.label, value: id })),
        { label: 'No wine, thanks', value: 'none' },
      ],
      escValue: 'none',
      onChoose: (v) => {
        this.pourPairing(these, dish, v);
        this.time.delayedCall(120, () => this.offerPairing(rest));
      },
    });
  },

  pourPairing(guests, dish, style) {
    this.pairStats ??= { right: 0, wrong: 0, none: 0 };
    if (style === 'none') { this.pairStats.none += guests.length; return; }
    const right = PAIRINGS[dish] === style;
    const w = WINES[style];
    for (const g of guests) {
      g.wineCharge = (this.menuById.get(w.item)?.price ?? w.price);
      g.pairTip = right ? PAIR_TIP : MISPAIR_TIP;
      this.pairStats[right ? 'right' : 'wrong']++;
    }
    const g = guests[0];
    if (right) {
      Sfx.play('thanks');
      this.popText(g.sprite.x, g.sprite.y - 80, 'Perfect pairing', '#ffe9a8');
    } else {
      Sfx.play('blip');
      this.popText(g.sprite.x, g.sprite.y - 80, `Hm, ${style === 'rose' ? 'rosé' : style}?`, '#e6e6f0');
    }
  },

  /** payCheck(): the glass on the bill, and how the pairing went. */
  pairingBill(g) { return g.wineCharge || 0; },
  pairingTip(g) { return g.pairTip || 1; },
};
