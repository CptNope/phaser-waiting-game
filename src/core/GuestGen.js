// Builds a day's worth of guests for career mode: who comes, when, in what
// party sizes, what they'll order and what they're allergic to. Pure data —
// the Game scene turns the schedule into sprites as the clock reaches each
// `at`.
import { GUEST_CHARACTERS } from '../data/catalog.js';

const FIRST_NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'June',
  'Kai', 'Lena', 'Milo', 'Nia', 'Omar', 'Pia', 'Quin', 'Rosa', 'Sol', 'Tess', 'Uma', 'Vic',
  'Wren', 'Xan', 'Yara', 'Zed', 'Ada', 'Bo', 'Cy', 'Dot'];

// Small seeded PRNG so a day can be replayed or tested deterministically.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// Special requests, by kitchen station. The kitchen gets them wrong now and then.
export const REQUESTS = {
  grill: ['no onions', 'well done', 'no cheese', 'medium rare'],
  fry: ['extra crispy', 'no salt', 'sauce on the side'],
  saute: ['extra spicy', 'no garlic', 'mild'],
  salad: ['dressing on the side', 'no croutons', 'no tomato'],
};

const KIDS = GUEST_CHARACTERS.filter(n => n.startsWith('Kid_'));
const ADULTS = GUEST_CHARACTERS.filter(n => !n.startsWith('Kid_'));

function weighted(r, table) {
  const total = table.reduce((n, [, w]) => n + w, 0);
  let x = r() * total;
  for (const [v, w] of table) { if ((x -= w) <= 0) return v; }
  return table[table.length - 1][0];
}

/**
 * Arrival times with a lunch-and-dinner shape: two bumps, the second
 * bigger, nobody in the last stretch so the room can empty out. The first
 * party always arrives right away so the shift never opens on dead air.
 */
function arrivalTimes(r, count, shiftLength, lunchShare = 0.4) {
  const last = Math.max(20, shiftLength - 40);
  const times = [2];
  for (let i = 1; i < count; i++) {
    const peak = r() < lunchShare ? 0.3 : 0.68;
    const t = peak * last + (r() + r() + r() - 1.5) * last * 0.25;
    times.push(Math.max(6, Math.min(last, t)));
  }
  return times.sort((a, b) => a - b);
}

/**
 * @param {object} cfg       dayConfig() result
 * @param {object[]} menu    menu items
 * @param {object[]} personas optional roster (Guests & Staff editor) to
 *                            borrow looks and names from
 * @param {number} seed
 * @returns {{ at: number, party: object[] }[]}
 */
export function generateDay(cfg, menu, personas = [], seed = Date.now()) {
  const r = rng(seed);
  const drinks = menu.filter(m => m.category === 'drink');
  const allFoods = menu.filter(m => m.category === 'food');
  // Desserts come after the main, if the waiter offers them in time.
  const desserts = allFoods.filter(m => m.station === 'dessert');
  const mains = allFoods.filter(m => m.station !== 'dessert');
  const foods = mains.length ? mains : allFoods;
  // Only allergens something on the menu actually contains can matter.
  const menuAllergens = [...new Set(menu.flatMap(m => m.allergens || []))];
  const sizes = cfg.bigParties
    ? [[1, 12], [2, 38], [3, 15], [4, 25], [6, 10]]
    : [[1, 15], [2, 45], [3, 15], [4, 25]];

  const times = arrivalTimes(r, cfg.parties, cfg.shiftLength, cfg.lunchShare ?? 0.4);
  // A food critic, some days: one solo diner somewhere in the middle.
  const criticAt = cfg.critic && times.length > 3 && (cfg.criticForce || r() < 0.6)
    ? 1 + Math.floor(r() * (times.length - 2)) : -1;
  // Regulars who come back today, each into its own party.
  const regularAt = new Map();
  for (const reg of cfg.regulars || []) {
    if (regularAt.size >= 2 || r() > 0.45) continue;
    for (let tries = 0; tries < 6; tries++) {
      const i = 1 + Math.floor(r() * Math.max(1, times.length - 1));
      if (i !== criticAt && i < times.length && !regularAt.has(i)) { regularAt.set(i, reg); break; }
    }
  }
  let n = 0;
  return times.map((at, i) => {
    // Day 1's first table is a simple two-top for the tutorial.
    const critic = i === criticAt;
    const regular = regularAt.get(i);
    const bar = !(cfg.tutorial && i === 0) && !critic && !regular && r() < cfg.barShare;
    const size = cfg.forceSize ? cfg.forceSize : critic ? 1
      : bar ? weighted(r, [[1, 60], [2, 40]])
      : (cfg.tutorial && i === 0) ? 2 : weighted(r, sizes);
    // Who the party is: changes how they want to be served.
    let kind = critic ? 'critic' : null;
    if (!kind && !bar && cfg.personalities) {
      if (size === 2 && r() < (cfg.dateChance ?? 0.3)) kind = 'date';
      else if (size >= 3 && r() < (cfg.familyChance ?? 0.45)) kind = 'family';
    }
    const party = [];
    for (let k = 0; k < size; k++) {
      const kid = kind === 'family' && k >= 2;
      const persona = !kid && personas.length && r() < 0.35 ? pick(r, personas) : null;
      const charName = kid ? pick(r, KIDS)
        : persona?.appearance?.charName || persona?.charName || pick(r, ADULTS);
      const allergic = !(cfg.tutorial && i === 0) && menuAllergens.length && r() < cfg.allergyChance;
      const allergies = allergic ? [pick(r, menuAllergens)] : [];
      // About half the allergic guests "want" something they can't have —
      // that's the order the waiter has to catch.
      let food = foods.length ? pick(r, foods) : null;
      if (allergic && foods.length && r() < 0.55) {
        const risky = foods.filter(f => (f.allergens || []).includes(allergies[0]));
        if (risky.length) food = pick(r, risky);
      }
      const def = {
        id: `d${cfg.day}_${n++}`,
        name: persona?.name || pick(r, FIRST_NAMES),
        charName,
        appearance: persona?.appearance?.mode === 'custom' ? persona.appearance : { mode: 'preset', charName },
        kind,
        kid,
        patience: Math.round((55 + r() * 35) * cfg.patienceMult * (kid ? 0.8 : 1)),
        drinkOrder: drinks.length ? pick(r, drinks).id : null,
        foodOrder: bar ? null : food?.id || null,
        dessertOrder: !bar && desserts.length ? pick(r, desserts).id : null,
        allergies,
        prefersBar: bar,
        groupSize: k === 0 ? size : undefined,
      };
      if (k === 0 && regular) {
        // A regular back for their usual.
        Object.assign(def, {
          name: regular.name, charName: regular.charName, appearance: regular.appearance,
          drinkOrder: regular.drink, foodOrder: regular.food,
          regular: { returning: true, visits: regular.visits || 1 },
        });
      } else if (k === 0 && !kid && !bar && !critic && cfg.personalities && size <= 2 && r() < 0.2) {
        // Someone who might become a regular, if they leave happy.
        def.regular = { returning: false };
      }
      const reqs = REQUESTS[food?.station];
      if (cfg.requests && !bar && reqs && r() < (cfg.requestChance ?? 0.25)) def.request = pick(r, reqs);
      party.push(def);
    }
    return { at, party };
  });
}
