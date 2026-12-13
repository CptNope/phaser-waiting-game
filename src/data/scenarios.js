// Scenario challenges: hand-made shifts with a goal and medals.
//
// Each scenario is one fixed, seeded shift (the same guests every time,
// like the Daily Challenge) at a set restaurant with a twist. The goal is
// one number counted during the shift (`goal.stat`, read by scenarioStat
// below); reach a tier's target for its medal. A tier can also cap how
// many guests may leave unhappy (`maxAngry`).
//
// Best results are kept in localStorage 'waiting-game.scenarios' as
// { [id]: { medal, best } }. src/scenes/Scenarios.js lists them; the
// results card is showScenarioResults() in src/game/cards.js.
import { DAILY_MODS } from './career.js';
import { WEATHER } from './weather.js';
import { THEMES } from './calendar.js';
import { restaurantById } from './restaurants.js';

export const MEDALS = ['bronze', 'silver', 'gold'];
export const MEDAL_ICON = { bronze: '🥉', silver: '🥈', gold: '🥇' };

/** What a goal counts: a short label for the card, and how to read it off the scene. */
export const STATS = {
  served:  { label: 'parties served', read: (s) => s.served },
  score:   { label: 'earned', money: true, read: (s) => s.score },
  combo:   { label: 'best combo', read: (s) => s.bestCombo },
  golden:  { label: 'golden pizzas', read: (s) => s.ovenStats?.golden || 0 },
  pairs:   { label: 'right wine pairings', read: (s) => s.pairStats?.right || 0 },
  sunset:  { label: 'checks paid at sunset', read: (s) => s.sunsetTips || 0 },
  mopped:  { label: 'wet floors mopped', read: (s) => s.puddlesMopped || 0 },
  takeout: { label: 'counter orders handed over', read: (s) => s.takeoutServed || 0 },
};

export const SCENARIOS = [
  {
    id: 'opening-night', icon: '🎬', name: 'Opening Night',
    blurb: 'The Corner Bistro\'s first night. Ten parties, a full crew: serve everyone.',
    restaurant: 'bistro', parties: 10, shiftLength: 180, patienceMult: 1.1,
    goal: { stat: 'served' },
    tiers: [{ medal: 'bronze', at: 6 }, { medal: 'silver', at: 8 }, { medal: 'gold', at: 10, maxAngry: 0 }],
  },
  {
    id: 'critics-table', icon: '📝', name: 'The Critic\'s Table',
    blurb: 'A food critic is booked in tonight, and the room is full. Keep everyone happy.',
    restaurant: 'bistro', parties: 13, shiftLength: 210, criticForce: true, critic: true, reservations: 2,
    goal: { stat: 'served' },
    tiers: [{ medal: 'bronze', at: 8 }, { medal: 'silver', at: 10, maxAngry: 3 }, { medal: 'gold', at: 12, maxAngry: 1 }],
  },
  {
    id: 'short-handed', icon: '🧹', name: 'Short-Handed',
    blurb: 'The busser and the runner both called in sick at the diner. You clear and run everything yourself.',
    restaurant: 'diner', parties: 12, shiftLength: 220,
    mods: { bussers: 0, runners: 0 },
    goal: { stat: 'served' },
    tiers: [{ medal: 'bronze', at: 6 }, { medal: 'silver', at: 9 }, { medal: 'gold', at: 11, maxAngry: 1 }],
  },
  {
    id: 'storm-night', icon: '⛈️', name: 'Storm Night',
    blurb: 'A storm all evening. Fewer guests, but they track water in: keep the floor dry and the money coming.',
    restaurant: 'bistro', parties: 14, shiftLength: 220, weather: 'storm',
    goal: { stat: 'score' },
    tiers: [{ medal: 'bronze', at: 250 }, { medal: 'silver', at: 400 }, { medal: 'gold', at: 550 }],
  },
  {
    id: 'combo-king', icon: '🔥', name: 'On a Roll',
    blurb: 'A steady weekend night at the diner. Chain quick, clean services into the longest combo you can.',
    restaurant: 'diner', parties: 16, shiftLength: 220, theme: 'weekend',
    goal: { stat: 'combo' },
    tiers: [{ medal: 'bronze', at: 4 }, { medal: 'silver', at: 6 }, { medal: 'gold', at: 9 }],
  },
  {
    id: 'morning-queue', icon: '☕', name: 'Morning Queue',
    blurb: 'Eight o\'clock at The Daily Grind: a queue out the door, and the laptop campers have taken the tables.',
    restaurant: 'coffee', parties: 18, shiftLength: 200, lunchShare: 1, takeoutShare: 0.6, camperShare: 0.4,
    goal: { stat: 'takeout' },
    tiers: [{ medal: 'bronze', at: 5 }, { medal: 'silver', at: 8 }, { medal: 'gold', at: 10 }],
  },
  {
    id: 'pizza-night', icon: '🍕', name: 'Pizza Night',
    blurb: 'Big families at Nonna\'s and the oven never stops. Pull them golden, not burnt.',
    restaurant: 'pizzeria', parties: 14, shiftLength: 220, familyChance: 0.8, bigParties: true,
    goal: { stat: 'golden' },
    tiers: [{ medal: 'bronze', at: 4 }, { medal: 'silver', at: 7 }, { medal: 'gold', at: 10 }],
  },
  {
    id: 'wine-dinner', icon: '🍷', name: 'The Wine Dinner',
    blurb: 'Date night at The Prime Cut. Every table wants a glass with dinner: pick the right one.',
    restaurant: 'steakhouse', parties: 12, shiftLength: 230, dateChance: 0.8,
    goal: { stat: 'pairs' },
    tiers: [{ medal: 'bronze', at: 4 }, { medal: 'silver', at: 7 }, { medal: 'gold', at: 10 }],
  },
  {
    id: 'sunset-session', icon: '🌅', name: 'Sunset Session',
    blurb: 'A perfect summer evening at the tiki bar. Get as many checks paid as you can while the sun goes down.',
    restaurant: 'tiki', parties: 18, shiftLength: 220, weather: 'clear', season: 'summer',
    goal: { stat: 'sunset' },
    tiers: [{ medal: 'bronze', at: 3 }, { medal: 'silver', at: 5 }, { medal: 'gold', at: 8 }],
  },
  {
    id: 'holiday-rush', icon: '🎄', name: 'Holiday Rush',
    blurb: 'The busiest night of December at the Bistro, snow outside. Twenty parties: how many can you serve?',
    restaurant: 'bistro', parties: 20, shiftLength: 240, theme: 'holidays', weather: 'snow', season: 'winter',
    goal: { stat: 'served' },
    tiers: [{ medal: 'bronze', at: 10 }, { medal: 'silver', at: 14 }, { medal: 'gold', at: 18, maxAngry: 2 }],
  },
];

export const scenarioById = (id) => SCENARIOS.find(s => s.id === id) || null;

/** A stable seed per scenario, so its guests are the same every try. */
export function scenarioSeed(sc) {
  return [...sc.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);
}

/** The day config (same shape as career.js dayConfig) for a scenario. */
export function scenarioConfig(sc) {
  const theme = (sc.theme && THEMES[sc.theme]?.cfg) || {};
  const weather = sc.weather || 'clear';
  const place = restaurantById(sc.restaurant);
  const rest = place.cfg || {};
  return {
    theme: sc.theme || null,
    season: sc.season || 'summer',
    weather,
    outdoor: !!place.outdoor,
    restaurant: sc.restaurant,
    scenario: sc.id,
    day: 'scenario', tutorial: false,
    lunchShare: sc.lunchShare ?? theme.lunchShare ?? rest.lunchShare,
    dateChance: sc.dateChance ?? theme.dateChance ?? rest.dateChance,
    familyChance: sc.familyChance ?? theme.familyChance ?? rest.familyChance,
    requestChance: rest.requestChance,
    takeoutItems: place.takeoutItems,
    innings: rest.innings,
    criticForce: !!sc.criticForce,
    takeoutShare: sc.takeoutShare ?? rest.takeoutShare,
    camperShare: sc.camperShare ?? rest.camperShare,
    shiftLength: sc.shiftLength || 200,
    parties: sc.parties,
    patienceMult: sc.patienceMult ?? 1,
    barShare: sc.barShare ?? theme.barShare ?? rest.barShare ?? 0.2,
    allergyChance: 0.3, bigParties: sc.bigParties ?? true,
    personalities: true, critic: sc.critic ?? false, regulars: [],
    requests: true, events: sc.events ?? 1, staffTraits: true,
    reservations: sc.reservations ?? 0,
    // Not scaled by the weather: the scenario's numbers are what you get.
    weatherNote: WEATHER[weather]?.note,
  };
}

export const scenarioMods = (sc) => ({ ...DAILY_MODS, ...(sc.mods || {}) });

/** The number a scenario's goal counts, read off the Game scene. */
export const scenarioStat = (sc, scene) => STATS[sc.goal.stat].read(scene);

/** The best tier reached: 'gold' | 'silver' | 'bronze' | null. */
export function medalFor(sc, value, angry) {
  let got = null;
  for (const t of sc.tiers) if (value >= t.at && (t.maxAngry == null || angry <= t.maxAngry)) got = t.medal;
  return got;
}

/** A tier's target as words: "10 parties served, nobody unhappy". */
export function tierText(sc, t) {
  const st = STATS[sc.goal.stat];
  const n = st.money ? `$${t.at} ${st.label}` : `${t.at} ${st.label}`;
  return t.maxAngry == null ? n : t.maxAngry === 0 ? `${n}, nobody unhappy` : `${n}, at most ${t.maxAngry} unhappy`;
}

const KEY = 'waiting-game.scenarios';

export function loadScenarioResults() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

/** Keep the best medal and best value; returns the previous record. */
export function saveScenarioResult(id, medal, value) {
  const all = loadScenarioResults();
  const prev = all[id] || { medal: null, best: 0 };
  const rank = (m) => (m ? MEDALS.indexOf(m) : -1);
  all[id] = { medal: rank(medal) > rank(prev.medal) ? medal : prev.medal, best: Math.max(prev.best || 0, value) };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
  return prev;
}

/** Medals won so far: { bronze, silver, gold } counts by best medal. */
export function medalCounts(results = loadScenarioResults()) {
  const c = { bronze: 0, silver: 0, gold: 0 };
  for (const r of Object.values(results)) if (r.medal) c[r.medal]++;
  return c;
}
