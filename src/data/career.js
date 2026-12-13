// Career mode: a run of days that get busier, a star rating, money from
// checks and tips, and upgrades bought between shifts. Pure data + rules —
// the Game scene reads `modsFor(career)` and `dayConfig(career)`, the Shop
// scene buys upgrades, Storage persists the whole object.
import { prestigeMods } from './franchise.js';
import { storyDay } from './story.js';
import { Storage } from '../core/Storage.js';
import { restaurantById } from './restaurants.js';
import { ensureStaff } from './staff.js';
import { THEMES, themeForDay, holidayFor, newWeek, weekOf, seasonFor } from './calendar.js';
import { WEATHER, weatherFor, careerWeather } from './weather.js';

/**
 * Upgrades. `costs[i]` buys level i+1. `effect(level)` describes the level
 * for the shop; modsFor() turns levels into numbers the game uses.
 */
export const UPGRADES = [
  {
    id: 'runners', name: 'Food runner position', icon: '🏃',
    blurb: 'One more runner on shift. Hire them under Staff.',
    costs: [90, 200],
    effect: (l) => l === 0 ? 'You run all the food yourself' : `${l} position${l > 1 ? 's' : ''}`,
  },
  {
    id: 'tray', name: 'Bigger tray', icon: '🍽️',
    blurb: 'Carry more drinks, plates and dirty dishes per trip.',
    costs: [60, 150],
    effect: (l) => `Carry ${4 + l}`,
  },
  {
    id: 'kitchen', name: 'Faster kitchen', icon: '🔥',
    blurb: 'A better line: dishes come up sooner.',
    costs: [50, 110, 200],
    effect: (l) => `Prep time ${Math.round(100 * Math.pow(0.8, l))}%`,
  },
  {
    id: 'comfort', name: 'Cosier dining room', icon: '🪴',
    blurb: 'Better chairs and lighting: guests wait longer before giving up.',
    costs: [40, 90, 170],
    effect: (l) => `Patience +${l * 10}%`,
  },
  {
    id: 'shoes', name: 'Running shoes', icon: '👟',
    blurb: 'Move faster between the floor, the pass and the bar.',
    costs: [40, 100],
    effect: (l) => `Speed +${l * 10}%`,
  },
  {
    id: 'section', name: 'Bigger section', icon: '🪑',
    blurb: 'You can juggle one more table at a time.',
    costs: [120, 260],
    effect: (l) => `${3 + l} tables at once`,
  },
  {
    id: 'bussers', name: 'Busser position', icon: '🧽',
    blurb: 'A busser clears tables and mops spills. Hire them under Staff.',
    costs: [60, 140],
    effect: (l) => l === 0 ? 'Runners and you clear tables' : `${l} position${l > 1 ? 's' : ''}`,
  },
  {
    id: 'manager', name: 'Floor manager', icon: '👔',
    blurb: 'Calms impatient tables, comps wrong dishes, greets critics. $40 a day.',
    costs: [220],
    effect: (l) => l === 0 ? 'No manager' : 'Manager on the floor',
  },
  {
    id: 'dessertcase', name: 'Dessert case', icon: '🍰',
    blurb: 'Desserts on display by the door: guests say yes to dessert more often.',
    costs: [60, 140],
    effect: (l) => l === 0 ? 'No display' : `Dessert yes +${l * 10}%`,
  },
  {
    id: 'training', name: 'Kitchen training', icon: '📋',
    blurb: 'The line reads tickets properly: fewer special requests come up wrong.',
    costs: [70, 150],
    effect: (l) => `${Math.round(22 * Math.pow(0.5, l))}% wrong`,
  },
  {
    id: 'music', name: 'Background music', icon: '🎶',
    blurb: 'An upbeat playlist: guests eat a little quicker and tables turn faster.',
    costs: [50, 120],
    effect: (l) => `Meal time ${Math.round(100 * Math.pow(0.88, l))}%`,
  },
];

export function newCareer() {
  return {
    version: 1,
    day: 1,
    money: 0,          // spendable
    earned: 0,         // lifetime
    ratings: [],       // stars per completed day, newest last
    upgrades: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    history: [],       // [{ day, served, angry, earned, stars, review? }]
    regulars: [],      // [{ name, charName, appearance, drink, food, visits }]
    reviews: [],       // newest first: [{ day, name, stars, text }]
    restaurant: 'bistro',
    unlocked: ['bistro'],
    week: newWeek(1),   // this week's goals (data/calendar.js)
    staff: [],          // hired runners (data/staff.js)
    candidates: null,
  };
}

export function loadCareer() {
  const c = Storage.loadCareer();
  if (!c || c.version !== 1) return null;
  for (const u of UPGRADES) c.upgrades[u.id] ??= 0;
  c.regulars ??= [];
  c.reviews ??= [];
  c.restaurant ??= 'bistro';
  c.unlocked ??= ['bistro'];
  c.week ??= newWeek(weekOf(c.day), c);
  ensureStaff(c);
  return c;
}

export function saveCareer(c) { Storage.saveCareer(c); }

/** Average of the last five days' stars (3 before any day is played). */
export function rating(c) {
  const r = (c?.ratings || []).slice(-5);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 3;
}

/** "★★★★☆" for a 0-5 value, rounded to whole stars. */
export function starString(v) {
  const n = Math.max(0, Math.min(5, Math.round(v)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/** Gameplay numbers implied by the bought upgrades. */
export function modsFor(c) {
  const u = c?.upgrades || {};
  const r = restaurantById(c?.restaurant).mods || {};
  const st = c?.week ? storyDay(c).mods : {};
  const pres = prestigeMods(c?.prestige || 0);
  return {
    tipMult: (r.tipMult ?? 1) * (st.tipMult ?? 1) * pres.tipMult,
    runners: u.runners || 0,
    carryCap: 4 + (u.tray || 0),
    prepMult: Math.pow(0.8, u.kitchen || 0),
    patienceMult: (1 + 0.1 * (u.comfort || 0)) * (r.patienceMult ?? 1) * (st.patienceMult ?? 1),
    speedMult: 1 + 0.1 * (u.shoes || 0),
    maxActiveTables: 3 + (u.section || 0) + (r.tableBonus || 0),
    bussers: u.bussers || 0,
    manager: u.manager ? 1 : 0,
    upsellBonus: 0.1 * (u.dessertcase || 0),
    mistakeMult: Math.pow(0.5, u.training || 0),
    eatMult: Math.pow(0.88, u.music || 0) * (r.eatMult ?? 1) * (st.eatMult ?? 1),
  };
}

/** Free Shift: the original fixed roster with the full staff. */
export const FREE_MODS = { tipMult: 1, bussers: 1, manager: 1, runners: 2, carryCap: 4, prepMult: 1, patienceMult: 1, speedMult: 1, maxActiveTables: 3,
  upsellBonus: 0, mistakeMult: 1, eatMult: 1 };

/**
 * Daily Challenge: the same restaurant, guests and surprises for everyone
 * on a given date, with a fixed mid-career setup. Not saved to the career.
 */
export const DAILY_MODS = { tipMult: 1, bussers: 1, manager: 1, runners: 1, carryCap: 5, prepMult: 0.8, patienceMult: 1.1, speedMult: 1.1, maxActiveTables: 4,
  upsellBonus: 0.1, mistakeMult: 1, eatMult: 1 };

/** Today's date as YYYY-MM-DD (local time), the daily challenge's id. */
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A stable number from a date key, used to seed the day. */
export function dailySeed(key) {
  let h = 2166136261;
  for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function dailyConfig(key) {
  // On a holiday the daily challenge takes its theme too.
  const [y, m, d] = key.split('-').map(Number);
  const themeId = holidayFor(new Date(y, m - 1, d));
  const theme = (themeId && THEMES[themeId].cfg) || {};
  const season = seasonFor(new Date(y, m - 1, d));
  const weather = weatherFor(y * 10000 + m * 100 + d, season);
  return {
    theme: themeId,
    season,
    weather,
    familyChance: theme.familyChance, dateChance: theme.dateChance, lunchShare: theme.lunchShare,
    day: 'daily', daily: key, tutorial: false,
    shiftLength: 200, parties: Math.round(15 * (theme.partyMult ?? 1) * (WEATHER[weather].cfg?.partyMult ?? 1)), patienceMult: 0.95,
    barShare: theme.barShare ?? 0.2, allergyChance: 0.3, bigParties: true,
    personalities: true, critic: true, regulars: [],
    requests: true, events: 2, staffTraits: true,
    reservations: 2 + (theme.reservationBonus || 0),
  };
}

/**
 * How day N plays. Busier each day, a little busier still for a well-rated
 * restaurant (word gets round), and patience slowly tightens.
 */
/** Late-night nights: the share of parties in the third rush, and how much longer the shift runs. */
export const LATE_SHARE = 0.22;
export const LATE_EXTRA_S = 30;

export function dayConfig(c) {
  const day = c.day;
  const r = rating(c);
  const tutorial = day === 1;
  const rest = restaurantById(c.restaurant).cfg || {};
  const themeId = themeForDay(day);
  const theme = (themeId && THEMES[themeId].cfg) || {};
  const story = storyDay(c, day).cfg;
  const pres = prestigeMods(c.prestige || 0);
  // Late night: a third rush after dinner, at restaurants that stay open late,
  // on Fridays, Saturdays and nights out, from day 8.
  const wd = (day - 1) % 7;
  const lateNight = day >= 8 && !!restaurantById(c.restaurant).lateNight &&
    (wd === 4 || wd === 5 || ['date', 'valentine', 'holidays'].includes(themeId));
  // The weather (data/weather.js): outdoor places feel it more.
  const season = seasonFor();
  const weather = careerWeather(day, season);
  const place = restaurantById(c.restaurant);
  const outdoor = !!place.outdoor;
  const wx = { ...((outdoor && WEATHER[weather].outdoor) || WEATHER[weather].cfg || {}) };
  // A beach bar in a storm shuts early; out of season it's quiet.
  if (place.exposed && weather === 'storm') { wx.partyMult = 0.3; wx.shiftMult = 0.5; }
  wx.partyMult = (wx.partyMult ?? 1) * (place.offSeason?.[season] ?? 1);
  return {
    theme: themeId,
    season,
    weather,
    outdoor,
    exposed: !!place.exposed,
    offSeason: (place.offSeason?.[season] ?? 1) < 1,
    lateNight,
    lateShare: lateNight ? LATE_SHARE : 0,
    restaurant: c.restaurant || 'bistro',
    lunchShare: story.lunchShare ?? theme.lunchShare ?? rest.lunchShare,
    dateChance: story.dateChance ?? theme.dateChance ?? rest.dateChance,
    familyChance: story.familyChance ?? theme.familyChance ?? rest.familyChance,
    criticForce: !!(story.criticForce || theme.criticForce),
    requestChance: rest.requestChance,
    takeoutShare: rest.takeoutShare,
    takeoutItems: restaurantById(c.restaurant).takeoutItems,
    camperShare: rest.camperShare,
    innings: rest.innings,
    // A recurring guest from the story comes in today (data/story.js STORY_GUESTS).
    storyGuest: storyDay(c, day).visit,
    day,
    tutorial,
    shiftLength: Math.round((Math.min(240, 150 + 15 * (day - 1)) + (lateNight ? LATE_EXTRA_S : 0)) * (story.shiftMult ?? 1) * (wx.shiftMult ?? 1)),
    parties: tutorial ? 5 : Math.round((5 + day * 1.4 + (r - 3) * 1.5) * (rest.partyMult ?? 1) * (theme.partyMult ?? 1) * (story.partyMult ?? 1) * pres.partyMult * (wx.partyMult ?? 1)),
    patienceMult: Math.max(0.75, 1.15 - 0.05 * (day - 1)) * pres.patienceMult,
    barShare: tutorial ? 0.15 : (theme.barShare ?? rest.barShare ?? 0.25),
    allergyChance: tutorial ? 0.25 : 0.3 + (rest.allergyBoost || 0),
    bigParties: (day >= 3 && rest.bigParties !== false) || !!theme.bigParties || !!story.bigParties,
    personalities: day >= 2,       // families, dates, regulars-to-be
    critic: day >= 3 || !!theme.criticForce,   // some days, a food critic comes in
    regulars: day >= 2 ? (c.regulars || []) : [],
    requests: day >= 2,            // "no onions": the kitchen sometimes gets it wrong
    events: day < 3 ? 0 : day < 5 ? 1 : 2,   // surprises during the shift
    staffTraits: true,
    // Booked parties: from day 4, more as the restaurant gets known.
    reservations: day < 4 || rest.noReservations ? 0 : (day < 8 ? 1 : day < 14 ? 2 : 3) + (rest.reservationBonus || 0) + (theme.reservationBonus || 0),
  };
}

export function canBuy(c, id) {
  const up = UPGRADES.find(u => u.id === id);
  const lvl = c.upgrades[id] || 0;
  return !!up && lvl < up.costs.length && c.money >= up.costs[lvl];
}

export function buy(c, id) {
  if (!canBuy(c, id)) return false;
  const up = UPGRADES.find(u => u.id === id);
  c.money -= up.costs[c.upgrades[id] || 0];
  c.upgrades[id] = (c.upgrades[id] || 0) + 1;
  saveCareer(c);
  return true;
}

/**
 * Stars for one shift, 1-5 in halves: mostly how many guests left happy,
 * partly how happy (average patience left when they paid).
 */
export function shiftStars({ served, angry, satisfaction }) {
  const total = served + angry;
  if (total === 0) return 3;
  const happy = served / total;
  const score = 0.65 * happy + 0.35 * (satisfaction ?? happy);
  return Math.max(1, Math.min(5, Math.round((1 + 4 * score) * 2) / 2));
}

/** Can this career unlock restaurant `r` now? */
export function canUnlock(c, r) {
  return !!r.unlock && !c.unlocked.includes(r.id) && c.day >= r.unlock.day && c.money >= r.unlock.cost;
}

export function unlockRestaurant(c, r) {
  if (!canUnlock(c, r)) return false;
  c.money -= r.unlock.cost;
  c.unlocked.push(r.id);
  c.restaurant = r.id;
  saveCareer(c);
  return true;
}

export function moveTo(c, id) {
  if (!c.unlocked.includes(id)) return false;
  c.restaurant = id;
  saveCareer(c);
  return true;
}

/** Remember a guest who left happy as a regular (newest six kept). */
export function addRegular(c, reg) {
  c.regulars ??= [];
  if (c.regulars.some(x => x.name === reg.name && x.charName === reg.charName)) return false;
  c.regulars.push({ ...reg, visits: 1 });
  if (c.regulars.length > 6) c.regulars.shift();
  return true;
}

/** Records a finished day and advances the career. Returns the stars. */
export function finishDay(c, result) {
  let stars = shiftStars(result);
  // A story choice can lift one day's rating (a charity night).
  if (result.bonusStars) stars = Math.min(5, stars + result.bonusStars);
  // A critic's review counts for a lot.
  if (result.review != null) stars = Math.max(1, Math.min(5, Math.round((0.6 * stars + 0.4 * result.review) * 2) / 2));
  c.ratings.push(stars);
  c.history.push({ day: c.day, served: result.served, angry: result.angry, earned: result.earned, stars,
    ...(result.review != null ? { review: result.review } : {}) });
  c.money += result.earned;
  c.earned += result.earned;
  c.day += 1;
  saveCareer(c);
  return stars;
}
