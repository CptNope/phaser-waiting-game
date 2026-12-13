// Builds a day's worth of guests for career mode: who comes, when, in what
// party sizes, what they'll order and what they're allergic to. Pure data —
// the Game scene turns the schedule into sprites as the clock reaches each
// `at`.
import { GUEST_CHARACTERS } from '../data/catalog.js';
import { STORY_GUESTS } from '../data/story.js';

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
function arrivalTimes(r, count, shiftLength, lunchShare = 0.4, lateShare = 0, innings = 0) {
  const last = Math.max(20, shiftLength - 40);
  const times = [2];
  // A ballgame: most people come to the window at the breaks between innings.
  if (innings) {
    const len = shiftLength / innings;
    for (let i = 1; i < count; i++) {
      const t = r() < 0.8 ? Math.floor(r() * innings) * len + r() * 12 : r() * last;
      times.push(Math.max(4, Math.min(last, t)));
    }
    return times.sort((a, b) => a - b);
  }
  for (let i = 1; i < count; i++) {
    // A late-night rush (some nights) after the lunch and dinner peaks.
    const late = lateShare > 0 && r() < lateShare;
    const peak = late ? 0.95 : r() < lunchShare ? 0.3 : 0.68;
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
  // What people order at a counter (the coffee shop), if the restaurant says.
  const counter = cfg.takeoutItems ? menu.filter(m => cfg.takeoutItems.includes(m.id)) : [];
  // Only allergens something on the menu actually contains can matter.
  const menuAllergens = [...new Set(menu.flatMap(m => m.allergens || []))];
  const sizes = cfg.bigParties
    ? [[1, 12], [2, 38], [3, 15], [4, 25], [6, 10]]
    : [[1, 15], [2, 45], [3, 15], [4, 25]];

  const times = arrivalTimes(r, cfg.parties, cfg.shiftLength, cfg.lunchShare ?? 0.4, cfg.lateShare || 0, cfg.innings || 0);
  // Parties arriving in the late rush are the late-night crowd.
  const lateFrom = cfg.lateShare ? Math.max(20, cfg.shiftLength - 40) * LATE_FROM : Infinity;
  // Today's special (Game picks it): about a third of guests go for it.
  const special = cfg.special ? menu.find(m => m.id === cfg.special) : null;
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
  const days = times.map((at, i) => {
    // Day 1's first table is a simple two-top for the tutorial.
    const critic = i === criticAt;
    const regular = regularAt.get(i);
    // Food truck: some parties order at the window and take it away.
    const takeout = !!cfg.takeoutShare && !cfg.forceSize && !critic && !regular && r() < cfg.takeoutShare;
    // The late-night crowd: grown-ups, half of them at the bar, more dates.
    const late = at >= lateFrom && !critic && !regular && !takeout;
    const bar = !takeout && !(cfg.tutorial && i === 0) && !critic && !regular && r() < (late ? Math.max(cfg.barShare, 0.45) : cfg.barShare);
    // Coffee shop: someone with a laptop, here for the morning.
    const camper = !!cfg.camperShare && !takeout && !bar && !critic && !regular && !cfg.forceSize && r() < cfg.camperShare;
    const size = cfg.forceSize ? cfg.forceSize : critic || camper ? 1
      : takeout ? weighted(r, [[1, 70], [2, 30]])
      : bar ? weighted(r, [[1, 60], [2, 40]])
      : (cfg.tutorial && i === 0) ? 2 : weighted(r, sizes);
    // Who the party is: changes how they want to be served.
    let kind = critic ? 'critic' : null;
    if (!kind && !bar && !takeout && cfg.personalities) {
      if (size === 2 && r() < (late ? 0.5 : (cfg.dateChance ?? 0.3))) kind = 'date';
      else if (!late && size >= 3 && r() < (cfg.familyChance ?? 0.45)) kind = 'family';
    }
    const party = [];
    for (let k = 0; k < size; k++) {
      const kid = kind === 'family' && k >= 2;
      const persona = !kid && personas.length && r() < 0.35 ? pick(r, personas) : null;
      const charName = kid ? pick(r, KIDS)
        : persona?.appearance?.charName || persona?.charName || pick(r, ADULTS);
      const allergic = !takeout && !(cfg.tutorial && i === 0) && menuAllergens.length && r() < cfg.allergyChance;
      const allergies = allergic ? [pick(r, menuAllergens)] : [];
      // About half the allergic guests "want" something they can't have —
      // that's the order the waiter has to catch.
      let food = takeout && counter.length ? pick(r, counter) : foods.length ? pick(r, camper ? allFoods : foods) : null;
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
        patience: Math.round((55 + r() * 35) * cfg.patienceMult * (kid ? 0.8 : 1) * (takeout ? 0.85 : 1) * (late ? LATE_PATIENCE : 1)),
        late: late || undefined,
        drinkOrder: !takeout && drinks.length ? pick(r, drinks).id : null,
        foodOrder: bar ? null : food?.id || null,
        dessertOrder: !bar && !takeout && desserts.length ? pick(r, desserts).id : null,
        takeout: takeout || undefined,
        camper: camper || undefined,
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
      } else if (k === 0 && !kid && !bar && !takeout && !critic && cfg.personalities && size <= 2 && r() < 0.2) {
        // Someone who might become a regular, if they leave happy.
        def.regular = { returning: false };
      }
      if (special && !kid && !(takeout && special.category === 'drink') && r() < (cfg.specialShare ?? 0.35)) {
        if (special.category === 'drink') def.drinkOrder = special.id;
        else if (special.station === 'dessert') { if (!bar) def.dessertOrder = special.id; }
        else if (!bar && !def.regular?.returning && !(special.allergens || []).some(a => allergies.includes(a))) { def.foodOrder = special.id; food = special; }
      }
      const reqs = REQUESTS[food?.station];
      if (cfg.requests && !bar && !takeout && reqs && r() < (cfg.requestChance ?? 0.25)) def.request = pick(r, reqs);
      party.push(def);
    }
    return { at, party };
  });
  bookReservations(r, days, cfg);
  if (cfg.storyGuest) days.push(storyParty(r, cfg, drinks, foods, desserts));
  return days.sort((a, b) => a.at - b.at);
}

/**
 * A recurring guest from the story (data/story.js STORY_GUESTS) and their
 * party: dine-in, patient, at lunch for the office, at dinner otherwise.
 */
function storyParty(r, cfg, drinks, foods, desserts) {
  const v = cfg.storyGuest;
  const sg = STORY_GUESTS[v.guest];
  const last = Math.max(20, cfg.shiftLength - 40);
  const at = Math.round(last * (v.guest === 'priya' ? 0.3 : 0.62));
  const party = [];
  for (let k = 0; k < sg.size; k++) {
    const charName = k === 0 ? sg.charName : k === 1 && sg.partner ? sg.partner : pick(r, ADULTS);
    party.push({
      id: `d${cfg.day}_story_${k}`,
      name: k === 0 ? sg.name : k === 1 && sg.partner && sg.size === 2 ? sg.partner.replace(/_/g, ' ') : pick(r, FIRST_NAMES),
      charName, appearance: { mode: 'preset', charName },
      kind: sg.kind || null, kid: false,
      patience: Math.round(90 * cfg.patienceMult),
      drinkOrder: drinks.length ? pick(r, drinks).id : null,
      foodOrder: foods.length ? pick(r, foods).id : null,
      dessertOrder: desserts.length ? pick(r, desserts).id : null,
      allergies: [], prefersBar: false,
      groupSize: k === 0 ? sg.size : undefined,
      storyGuest: k === 0 ? v.guest : undefined,
      vip: k === 0 && v.vip ? true : undefined,
    });
  }
  return { at, party };
}

/** The late rush starts this far into the arrivals; its guests wait less but tip more. */
export const LATE_FROM = 0.84;
export const LATE_PATIENCE = 0.9;
export const LATE_TIP = 1.15;

/** Family names for the reservation book. */
export const SURNAMES = ['Patel', 'Kim', 'Okafor', 'Rossi', 'Nguyen', 'Silva', 'Novak', 'Haddad', 'Larsen', 'Mendes',
  'Ito', 'Brennan', 'Costa', 'Dubois', 'Fischer', 'Garcia', 'Huang', 'Ivanova', 'Jensen', 'Kowalski', 'Moreau', 'Osei'];

/**
 * Turns some dine-in parties of two or more into reservations: a name, a
 * booked time (rounded to 10 s of shift clock) and a real arrival time near
 * it. Most arrive within a few seconds of their booking; some are late and
 * about one in ten never shows. Mutates `days` in place.
 */
function bookReservations(r, days, cfg) {
  const want = cfg.reservations || 0;
  if (!want) return;
  const ok = days.map((d, i) => i).filter(i => {
    const lead = days[i].party[0];
    return i > 0 && !lead.prefersBar && !lead.takeout && lead.kind !== 'critic' && !lead.regular?.returning && days[i].party.length >= 2;
  });
  // Spread them over the shift: pick evenly from the eligible parties.
  const picks = [];
  for (let k = 0; k < Math.min(want, ok.length); k++) picks.push(ok[Math.floor((k + 0.5) * ok.length / Math.min(want, ok.length))]);
  const used = new Set();
  for (const i of picks) {
    const d = days[i];
    let name = pick(r, SURNAMES);
    for (let t = 0; t < 5 && used.has(name); t++) name = pick(r, SURNAMES);
    used.add(name);
    const booked = Math.max(30, Math.round(d.at / 10) * 10);
    const roll = r();
    const late = roll < 0.7 ? -8 + r() * 16 : roll < 0.9 ? 15 + r() * 20 : 0;
    d.at = Math.max(5, booked + late);
    d.party[0].reservation = { name, booked, size: d.party.length, noShow: roll >= 0.9 };
  }
}
