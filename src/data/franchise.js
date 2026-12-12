// The franchise: the career's endgame, once you own all six restaurants.
//
// You can only work one floor a day. Every other restaurant you own can be
// run by a general manager you hire: each day they earn for you, more as
// they're trained, and the franchise ledger lists the takings. Prestige
// levels make your own shifts harder (more guests, less patience) and pay
// more, at your floor and across the franchise.
import { RESTAURANTS, restaurantById } from './restaurants.js';
import { weekOf } from './calendar.js';

export const GM_HIRE = 400;            // to hire a general manager
export const GM_WAGE = 60;             // their daily salary (taken from the day's takings)
export const GM_TRAIN = [300, 600];    // skill 1 → 2 → 3
export const PRESTIGE_MAX = 5;

/** What a managed restaurant brings in on an ordinary day, before skill and stars. */
const BASE_EARN = { bistro: 420, diner: 360, sushi: 520, rooftop: 600, truck: 380, buffet: 480 };

const GM_NAMES = ['Alma', 'Bruno', 'Celeste', 'Desmond', 'Esme', 'Farid', 'Greta', 'Hugo', 'Imani', 'Jonas', 'Kira', 'Lorenzo'];

/** All six restaurants owned. */
// Restaurants added after the franchise (`afterFranchise`) aren't needed to start it.
export const franchiseOpen = (c) => RESTAURANTS.filter(r => !r.afterFranchise).every(r => c?.unlocked?.includes(r.id));

export function ensureFranchise(c) {
  c.franchise ??= { managers: {}, ledger: [] };
  c.prestige ??= 0;
  return c.franchise;
}

/** Prestige's effect on your shifts. */
export function prestigeMods(level = 0) {
  return { partyMult: 1 + 0.08 * level, patienceMult: Math.pow(0.94, level), tipMult: 1 + 0.1 * level };
}

export function canHireGM(c, id) {
  return franchiseOpen(c) && c.unlocked.includes(id) && !ensureFranchise(c).managers[id] && c.money >= GM_HIRE;
}

export function hireGM(c, id) {
  if (!canHireGM(c, id)) return null;
  const f = ensureFranchise(c);
  const used = new Set(Object.values(f.managers).map(m => m.name));
  const name = GM_NAMES.find(n => !used.has(n)) || `GM ${Object.keys(f.managers).length + 1}`;
  c.money -= GM_HIRE;
  f.managers[id] = { name, skill: 1, hiredDay: c.day };
  return f.managers[id];
}

export const trainCostGM = (m) => (m.skill < 3 ? GM_TRAIN[m.skill - 1] : null);

export function trainGM(c, id) {
  const m = ensureFranchise(c).managers[id];
  const cost = m && trainCostGM(m);
  if (!cost || c.money < cost) return false;
  c.money -= cost;
  m.skill++;
  return true;
}

/**
 * The franchise's day, after your own shift: every managed restaurant you
 * aren't standing in earns its takings (less the manager's wage). Adds the
 * total to the bank and returns { total, lines } for the day card; the
 * newest 14 days stay in the ledger.
 */
export function runFranchiseDay(c, day, rand = Math.random) {
  const f = ensureFranchise(c);
  const lines = [];
  const pm = prestigeMods(c.prestige || 0);
  for (const [id, m] of Object.entries(f.managers)) {
    if (id === c.restaurant) { lines.push({ id, name: m.name, earned: 0, stars: null, note: 'you ran it today' }); continue; }
    const stars = Math.max(1, Math.min(5, Math.round((3 + 0.5 * m.skill + (rand() - 0.5)) * 2) / 2));
    let earned = Math.round((BASE_EARN[id] ?? 400) * (0.6 + 0.15 * m.skill) * (0.8 + 0.1 * (stars - 3)) *
      (1 + 0.02 * Math.min(weekOf(day), 20)) * pm.tipMult) - GM_WAGE;
    let note = null;
    const roll = rand();
    if (roll < 0.08) { earned -= 120; note = 'a pipe burst: repairs −$120'; }
    else if (roll < 0.16) { earned += 80; note = 'a glowing review: +$80'; }
    lines.push({ id, name: m.name, earned, stars, note });
  }
  const total = lines.reduce((n, l) => n + l.earned, 0);
  c.money += total;
  f.ledger = [{ day, total, lines }, ...(f.ledger || [])].slice(0, 14);
  return { total, lines };
}

export const restaurantName = (id) => restaurantById(id).name;
