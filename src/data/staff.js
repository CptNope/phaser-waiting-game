// Career staff: the food runners and bussers you hire. Each has three
// stats (1-3):
//   speed   — how fast they walk
//   care    — runners: whether they check special requests (3: always send
//             a wrong dish back, 2: half the time, 1: never); bussers:
//             whether they mop spills too (2+) or only clear tables
//   stamina — how quickly back-to-back jobs tire them
// plus a daily wage and morale (0-100). Good days lift morale, rough days
// and overwork wear it down; under 15 they quit. Deliveries earn
// experience, and every so often a stat goes up on its own. Training
// raises the weakest stat for a fee.

const NAMES = ['Maya', 'Leo', 'Ines', 'Tomas', 'Aiko', 'Ravi', 'Jules', 'Nadia', 'Cole', 'Bea',
  'Owen', 'Lucia', 'Dev', 'Freya', 'Kofi', 'Mina', 'Arlo', 'Sana', 'Pete', 'Wren'];
const LOOKS = { runner: ['RunnerA', 'RunnerB'], busser: ['Busser'] };
export const ROLES = { runner: 'Food runner', busser: 'Busser' };
const STATS = ['speed', 'care', 'stamina'];
export const STAT_LABEL = { speed: 'Speed', care: 'Care', stamina: 'Stamina' };

export const wageFor = (s) => (s.role === 'busser' ? 14 : 18) + (s.role === 'busser' ? 5 : 7) * (s.speed + s.care + s.stamina - 3);
/** The floor manager's daily salary (an upgrade in the Shop, not a hire). */
export const MANAGER_WAGE = 40;
export const hireFee = (s) => wageFor(s) * 2;
export const trainCost = (s) => 50 + 30 * (s.speed + s.care + s.stamina - 3);
export const STAFF_MEAL_COST = 30;

let counter = 0;
function rand(seed) { let x = seed >>> 0 || 1; return () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296); }

/** A job candidate; `seed` makes the day's list stable until it refreshes. */
export function makeCandidate(seed, role = 'runner') {
  const r = rand(seed);
  const stats = { speed: 1, care: 1, stamina: 1 };
  // 1-3 extra points spread over the stats (stronger candidates cost more).
  for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) {
    const k = STATS[Math.floor(r() * 3)];
    if (stats[k] < 3) stats[k]++;
  }
  return {
    id: `s${seed.toString(36)}${(counter++).toString(36)}`,
    name: NAMES[Math.floor(r() * NAMES.length)],
    role,
    look: LOOKS[role][Math.floor(r() * LOOKS[role].length)],
    ...stats, morale: 70, xp: 0, days: 0,
  };
}

/** Today's candidates: new each day, two runners and two bussers. */
export function refreshCandidates(c) {
  const base = (c.day * 7919 + (c.earned || 0)) >>> 0;
  c.candidates = [['runner', 0], ['runner', 1], ['busser', 2], ['busser', 3]].map(([role, i]) => makeCandidate(base + i * 104729, role));
  // No two people with the same name, candidates or staff.
  const taken = new Set((c.staff || []).map(s => s.name));
  for (const s of c.candidates) {
    let k = NAMES.indexOf(s.name);
    while (taken.has(s.name)) s.name = NAMES[++k % NAMES.length];
    taken.add(s.name);
  }
}

/** Give careers saved before hiring existed a runner for each paid position. */
export function ensureStaff(c) {
  c.staff ??= [];
  for (const s of c.staff) s.role ??= 'runner';
  const slots = c.upgrades?.runners || 0;
  let i = 0;
  while (c.staff.filter(s => s.role === 'runner').length < slots) {
    const s = makeCandidate(c.day * 31 + 977 * ++i);
    s.speed = 2; s.care = 2; s.stamina = 2;
    c.staff.push(s);
  }
  if (!c.candidates || !c.candidates.some(s => s.role === 'busser')) refreshCandidates(c);
}

/** Paid positions for a role (Shop upgrades). */
export const positions = (c, role = 'runner') => c.upgrades?.[role === 'busser' ? 'bussers' : 'runners'] || 0;
export const staffIn = (c, role) => (c.staff || []).filter(s => (s.role || 'runner') === role);
export const canHire = (c, s) => staffIn(c, s.role || 'runner').length < positions(c, s.role || 'runner') && c.money >= hireFee(s);

export function hire(c, s) {
  if (!canHire(c, s)) return false;
  c.money -= hireFee(s);
  c.staff.push({ ...s });
  c.candidates = c.candidates.filter(x => x.id !== s.id);
  return true;
}

export function letGo(c, id) { c.staff = c.staff.filter(s => s.id !== id); }

export function train(c, id) {
  const s = c.staff.find(x => x.id === id);
  if (!s) return null;
  const weakest = STATS.filter(k => s[k] < 3).sort((a, b) => s[a] - s[b])[0];
  const cost = trainCost(s);
  if (!weakest || c.money < cost) return null;
  c.money -= cost;
  s[weakest]++;
  s.morale = Math.min(100, s.morale + 5);
  return weakest;
}

export function staffMeal(c) {
  if (c.money < STAFF_MEAL_COST || !c.staff.length) return false;
  c.money -= STAFF_MEAL_COST;
  for (const s of c.staff) s.morale = Math.min(100, s.morale + 15);
  return true;
}

/** How a staff member plays in a shift. */
export function runnerTuning(s) {
  const tired = s.morale < 35 ? 1.15 : 1;
  return {
    walkMs: [125, 105, 85][s.speed - 1] * tired,
    sendBackChance: [0, 0.5, 1][s.care - 1],
    fatiguePerDelivery: [1.5, 1, 0.6][s.stamina - 1],
    mops: s.care >= 2,
  };
}

/**
 * End of a day: pay wages, adjust morale and experience. `work` maps staff
 * id → deliveries made. Returns { wages, news: [lines] }.
 */
export function endOfDay(c, stars, work) {
  ensureStaff(c);
  const news = [];
  let wages = 0;
  if (c.upgrades?.manager) wages += MANAGER_WAGE;
  for (const s of [...c.staff]) {
    wages += wageFor(s);
    const done = work[s.id] || 0;
    s.days = (s.days || 0) + 1;
    s.xp = (s.xp || 0) + done;
    let dm = stars >= 4.5 ? 8 : stars >= 3.5 ? 3 : stars <= 2.5 ? -8 : -2;
    if (done > 28) dm -= 6;              // run off their feet
    s.morale = Math.max(0, Math.min(100, s.morale + dm));
    if (s.xp >= 60) {
      s.xp -= 60;
      const k = STATS.filter(x => s[x] < 3).sort((a, b) => s[a] - s[b])[0];
      if (k) { s[k]++; news.push(`${s.name} is getting better: ${STAT_LABEL[k].toLowerCase()} up.`); }
    }
    if (s.morale < 15) {
      letGo(c, s.id);
      news.push(`${s.name} quit: morale was too low. Hire someone new in the Shop.`);
    } else if (s.morale < 35) {
      news.push(`${s.name} is unhappy (morale ${s.morale}). A staff meal would help.`);
    }
  }
  c.money -= wages;
  refreshCandidates(c);
  return { wages, news };
}
