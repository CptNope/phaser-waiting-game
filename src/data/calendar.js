// The career's calendar: days of the week, themed days, and weekly goals.
//
// Day 1 is a Monday. Fridays and Saturdays are busier, Sundays and
// Wednesdays have a theme that rotates by week, and a few real-world dates
// (Valentine's Day, Halloween, late December) override the theme, in the
// Daily Challenge too. Each week has three goals; meeting them pays a bonus
// at the end of the week.

import { storyForWeek } from './story.js';
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Themes. `cfg` merges into the day config (GuestGen and Game read it);
 * `mods` multiply / add onto the shift's modifiers; `force` lists shift
 * events that will happen; `decor` names a sprite shown around the room;
 * `special` lists the day's special in order of preference: the first one
 * on today's menu wins (seasonal dishes only exist once drawn, so an
 * everyday dish follows each as a stand-in).
 */
export const THEMES = {
  weekend: {
    name: 'Weekend rush', icon: '🎉', blurb: 'A busy night: more parties, and they tip a little better.',
    cfg: { partyMult: 1.25 }, mods: { tipMult: 1.1 }, special: ['burger', 'pizza', 'nachos'],
  },
  family: {
    name: 'Family Sunday', icon: '👪', blurb: 'Big tables of families with kids. Watch for spills; desserts sell well.',
    cfg: { familyChance: 0.8, bigParties: true }, mods: { upsellBonus: 0.15 }, special: ['sundae', 'cake'],
  },
  brunch: {
    name: 'Sunday Brunch', icon: '🥞', blurb: 'An early crowd that eats quickly and orders lots of coffee.',
    cfg: { lunchShare: 0.95 }, mods: { eatMult: 0.8 }, special: ['oj', 'coffee'],
  },
  date: {
    name: 'Date Night', icon: '💕', blurb: 'Couples everywhere. Give them space while they eat and they tip extra.',
    cfg: { dateChance: 0.75, lunchShare: 0.1, reservationBonus: 1 }, mods: { tipMult: 1.1 }, decor: 'service/heart-garland',
    special: ['spaghetti', 'wine'],
  },
  rainy: {
    name: 'Rainy Day', icon: '🌧️', blurb: 'Fewer guests, but they are in no hurry, and comfort food sells.',
    cfg: { partyMult: 0.75 }, mods: { patienceMult: 1.25, upsellBonus: 0.15 }, special: ['soup', 'hotchocolate'],
  },
  banquet: {
    name: 'Banquet Night', icon: '🥂', blurb: 'A private party has booked your biggest table for tonight.',
    cfg: { bigParties: true, reservationBonus: 1 }, force: ['walkIn'], mods: { tipMult: 1.05 },
  },
  inspection: {
    name: 'Inspection Day', icon: '📋', blurb: 'The health inspector is due today. Keep tables bussed and floors clean.',
    force: ['inspector'],
  },
  critic: {
    name: "Critic's Table", icon: '📝', blurb: 'A food critic has a booking today, though you won\'t know which guest.',
    cfg: { criticForce: true },
  },
  valentine: {
    name: "Valentine's Day", icon: '💘', blurb: 'The busiest date night of the year.',
    cfg: { dateChance: 0.9, lunchShare: 0.1, partyMult: 1.15, reservationBonus: 1 }, mods: { tipMult: 1.2 }, decor: 'service/heart-garland',
    special: ['heartcake', 'chocstrawberries', 'cake'],
  },
  halloween: {
    name: 'Halloween', icon: '🎃', blurb: 'Families out trick-or-treating stop in for dinner. Expect sugar-fuelled kids.',
    cfg: { familyChance: 0.85, partyMult: 1.1 }, mods: { upsellBonus: 0.2 }, decor: 'service/pumpkin',
    special: ['pumpkinpie', 'spicedcider', 'applepie'],
  },
  lunarnewyear: {
    name: 'Lunar New Year', icon: '🧧', blurb: 'Families gather for the new year. Big tables, generous tips, dumplings for luck.',
    cfg: { familyChance: 0.7, bigParties: true, partyMult: 1.15, reservationBonus: 1 }, mods: { tipMult: 1.1 }, decor: 'service/red-lanterns',
    special: ['dumplings', 'longevitynoodles', 'sesameballs', 'gyoza', 'ramen'],
  },
  patio: {
    name: 'Patio Day', icon: '⛱️', blurb: 'The patio is open. People linger over drinks in the sun: they stay longer and wait happily.',
    cfg: { partyMult: 1.15, lunchShare: 0.6 }, mods: { eatMult: 1.2, patienceMult: 1.15 }, decor: 'service/patio-planter',
    special: ['lemonade', 'icedtea', 'sangria'],
  },
  restaurantweek: {
    name: 'Restaurant Week', icon: '🍽️', blurb: 'Prix fixe all week: more guests, nearly everyone takes dessert, tips a bit lower.',
    cfg: { partyMult: 1.2, reservationBonus: 1 }, mods: { upsellBonus: 0.3, tipMult: 0.95 }, decor: 'service/restaurant-week-sign',
  },
  holidays: {
    name: 'Holiday Party Season', icon: '🎄', blurb: 'Office parties and big family dinners. Generous tips all round.',
    cfg: { bigParties: true, partyMult: 1.15, familyChance: 0.6 }, force: ['walkIn'], mods: { tipMult: 1.15 }, decor: 'service/holiday-wreath',
    special: ['gingerbread', 'eggnog', 'hotchocolate'],
  },
  stpatricks: {
    name: "St Patrick's Day", icon: '☘️', blurb: 'Everyone\'s wearing green and the bar is packed from lunch on.',
    cfg: { partyMult: 1.2, barShare: 0.45, dateChance: 0.2 }, mods: { tipMult: 1.1 }, decor: 'service/shamrock-garland',
    special: ['irishstew', 'sodabread', 'mintshake', 'beer'],
  },
  cincodemayo: {
    name: 'Cinco de Mayo', icon: '🪅', blurb: 'Music, tacos and a crowd that came to celebrate. A big evening.',
    cfg: { partyMult: 1.2, lunchShare: 0.25, bigParties: true }, mods: { tipMult: 1.05 }, decor: 'service/papel-picado',
    special: ['enchiladas', 'tresleches', 'tacos', 'churros', 'aguafresca'],
  },
  fourth: {
    name: 'Fourth of July', icon: '🎆', blurb: 'Cookout classics before the fireworks: families, big tables, an early dinner.',
    cfg: { familyChance: 0.65, bigParties: true, partyMult: 1.15, lunchShare: 0.5 }, mods: { eatMult: 0.9 }, decor: 'service/bunting',
    special: ['bbqribs', 'flagcake', 'burger', 'applepie'],
  },
  thanksgiving: {
    name: 'Thanksgiving', icon: '🦃', blurb: 'Fewer tables but bigger ones: families in for a long dinner with every trimming. Generous tips.',
    cfg: { familyChance: 0.8, bigParties: true, partyMult: 0.85, lunchShare: 0.45, reservationBonus: 2 }, mods: { eatMult: 1.25, tipMult: 1.2 }, decor: 'service/autumn-garland',
    special: ['roastturkey', 'pecanpie', 'pumpkinpie'],
  },
  diwali: {
    name: 'Diwali', icon: '🪔', blurb: 'The festival of lights: families out for a big dinner, and sweets for everyone after.',
    cfg: { familyChance: 0.7, bigParties: true, partyMult: 1.15, reservationBonus: 1 }, mods: { tipMult: 1.1, upsellBonus: 0.15 }, decor: 'service/diyas',
    special: ['samosas', 'gulabjamun', 'masalachai'],
  },
};

/**
 * The seasons, by real date. Each brings two dishes (once drawn) that are on
 * the menu every day of the season, and the chef's special on ordinary days
 * comes from them when it can.
 */
export const SEASONS = {
  spring: { name: 'Spring', icon: '🌷', dishes: ['shortcake', 'risotto'] },
  summer: { name: 'Summer', icon: '☀️', dishes: ['peachcobbler', 'gazpacho'] },
  autumn: { name: 'Autumn', icon: '🍂', dishes: ['squashsoup', 'ciderdonuts'] },
  winter: { name: 'Winter', icon: '❄️', dishes: ['beefstew', 'mulledwine'] },
};

/** The season for a real date (northern hemisphere, by the equinoxes and solstices). */
export function seasonFor(date = new Date()) {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  if (md >= 320 && md < 621) return 'spring';
  if (md >= 621 && md < 923) return 'summer';
  if (md >= 923 && md < 1221) return 'autumn';
  return 'winter';
}

/**
 * Dishes and drinks that only appear on their theme's days (or, for a
 * season id, every day of that season).
 */
export const SEASONAL_ITEMS = { heartcake: 'valentine', chocstrawberries: 'valentine', pumpkinpie: 'halloween',
  spicedcider: 'halloween', gingerbread: 'holidays', eggnog: 'holidays',
  dumplings: 'lunarnewyear', longevitynoodles: 'lunarnewyear', sesameballs: 'lunarnewyear',
  irishstew: 'stpatricks', sodabread: 'stpatricks', mintshake: 'stpatricks', enchiladas: 'cincodemayo', tresleches: 'cincodemayo',
  bbqribs: 'fourth', flagcake: 'fourth', roastturkey: 'thanksgiving', pecanpie: 'thanksgiving',
  samosas: 'diwali', gulabjamun: 'diwali', masalachai: 'diwali',
  ...Object.fromEntries(Object.entries(SEASONS).flatMap(([id, s]) => s.dishes.map(d => [d, id]))) };

/** Lunar New Year's day, by year (it moves with the moon): the festival here runs three days. */
const LUNAR_NEW_YEAR = { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23',
  2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08' };

/** Diwali's main day (Lakshmi Puja), by year: it follows the lunar calendar. The game keeps it and the day after. */
const DIWALI = { 2026: '11-08', 2027: '10-29', 2028: '10-17', 2029: '11-05', 2030: '10-26' };

/** Thanksgiving (US): the fourth Thursday of November. */
export function thanksgivingDay(year) {
  const first = new Date(year, 10, 1).getDay();   // 0 = Sunday
  return 1 + ((4 - first + 7) % 7) + 21;
}

/** Every sixth week from week 4 is Restaurant Week (prix fixe on weekdays). */
export const isRestaurantWeek = (week) => week >= 4 && week % 6 === 4;

const MIDWEEK = ['date', 'rainy', 'banquet', 'inspection', 'critic'];
const SUNDAY = ['family', 'brunch'];

export const weekOf = (day) => Math.floor((day - 1) / 7) + 1;
export const weekdayOf = (day) => WEEKDAYS[(day - 1) % 7];

/** A holiday for a real date, if any (month is 1-12). */
export function holidayFor(date = new Date()) {
  const m = date.getMonth() + 1, d = date.getDate();
  if (m === 2 && d === 14) return 'valentine';
  if (m === 3 && d === 17) return 'stpatricks';
  if (m === 5 && d === 5) return 'cincodemayo';
  if (m === 7 && d === 4) return 'fourth';
  if (m === 10 && d === 31) return 'halloween';
  if (m === 11 && d === thanksgivingDay(date.getFullYear())) return 'thanksgiving';
  const dw = DIWALI[date.getFullYear()];
  if (dw) {
    const [dm, dd] = dw.split('-').map(Number);
    const days = Math.round((new Date(date.getFullYear(), m - 1, d) - new Date(date.getFullYear(), dm - 1, dd)) / 86400000);
    if (days === 0 || days === 1) return 'diwali';
  }
  if (m === 12 && d >= 18) return 'holidays';
  const lny = LUNAR_NEW_YEAR[date.getFullYear()];
  if (lny) {
    const [lm, ld] = lny.split('-').map(Number);
    const start = new Date(date.getFullYear(), lm - 1, ld);
    const days = Math.round((new Date(date.getFullYear(), m - 1, d) - start) / 86400000);
    if (days >= 0 && days < 3) return 'lunarnewyear';
  }
  return null;
}

/** The theme id for career day `day` (null for an ordinary day). */
export function themeForDay(day, date = new Date()) {
  if (day <= 1) return null;                 // the tutorial day stays plain
  const holiday = holidayFor(date);
  if (holiday) return holiday;
  const wd = (day - 1) % 7, week = weekOf(day);
  // Restaurant Week takes over the weekdays (the weekend stays a weekend).
  if (isRestaurantWeek(week) && wd <= 3) return 'restaurantweek';
  // In summer, Thursdays open the patio.
  if (wd === 3 && seasonFor(date) === 'summer') return 'patio';
  if (wd === 2) return MIDWEEK[(week - 1) % MIDWEEK.length];
  if (wd === 4 || wd === 5) return 'weekend';
  if (wd === 6) return SUNDAY[(week - 1) % SUNDAY.length];
  return null;
}

// ------------------------------------------------------------ weekly goals

/** Each goal: what it counts from a day's stats, and its target for week n. */
const GOALS = {
  served: { text: (t) => `Serve ${t} guests`, count: (s) => s.served, target: (n) => 60 + 45 * n },
  earned: { text: (t) => `Earn $${t}`, count: (s) => s.earned, target: (n) => 500 + 450 * n },
  upsells: { text: (t) => `Sell ${t} desserts or extra rounds`, count: (s) => s.upsells, target: (n) => 10 + 6 * n },
  goodDays: { text: (t) => `Get ${t} days of 4½ stars or more`, count: (s) => (s.stars >= 4.5 ? 1 : 0), target: (n) => Math.min(5, 2 + Math.floor(n / 2)) },
  regulars: { text: (t) => `Gain ${t} new regular${t > 1 ? 's' : ''}`, count: (s) => s.newRegulars, target: (n) => Math.min(4, 1 + Math.floor(n / 2)) },
  combo: { text: (t) => `Reach a combo of ${t}`, count: (s) => s.bestCombo, target: (n) => 10 + 5 * n, best: true },
  calm: { text: (t) => `No more than ${t} guests leave unhappy`, count: (s) => s.angry, target: (n) => Math.max(3, 10 - n), atMost: true },
  reservations: { text: (t) => `Seat ${t} reservation${t > 1 ? 's' : ''} on time`, count: (s) => s.reservations, target: (n) => Math.min(12, 2 + 2 * n) },
  specials: { text: (t) => `Sell ${t} of the day's specials`, count: (s) => s.specials, target: (n) => 6 + 4 * n },
  tips: { text: (t) => `Earn $${t} in tips`, count: (s) => s.tips, target: (n) => 80 + 70 * n },
  noWrong: { text: (t) => t ? `Serve no more than ${t} wrong dish${t > 1 ? 'es' : ''}` : 'Serve no wrong dishes all week', count: (s) => s.wrongDishes, target: (n) => Math.max(0, 4 - Math.floor(n / 2)), atMost: true },
};
const ROTATION = [
  ['served', 'upsells', 'calm'],
  ['earned', 'regulars', 'goodDays'],
  ['served', 'combo', 'calm'],
  ['earned', 'upsells', 'goodDays'],
  ['served', 'regulars', 'combo'],
  ['reservations', 'specials', 'calm'],
  ['earned', 'tips', 'noWrong'],
  ['served', 'reservations', 'combo'],
  ['upsells', 'specials', 'goodDays'],
];

/** A short note from the owner at the start of each week: the career's story. */
const NOTES = [
  'Welcome to The Corner Bistro! Learn the floor this week: drinks first, then food, then the check.',
  'Word is getting around the neighbourhood. Make people feel at home and some of them will keep coming back.',
  'The local paper has noticed us. A critic or two may drop by: every table counts now.',
  'We are doing well enough to think bigger. Save up: there is a diner down Route 9 looking for a new owner.',
  'This is a real restaurant now. Keep the standards high and the staff happy, and the city will follow.',
  'People are calling ahead now! Keep a table ready for every name in the book: a booked party should never wait.',
  'Ask the kitchen about a special each day. Point guests to it and they will order it.',
  'Your staff talk about you to their friends. Good people want to work here: hire well, train them, feed them.',
  'Summer is coming. A food truck at the park would put us in front of a whole new crowd, and fast.',
  'The Golden Fork awards are this month. The judges eat anonymously, like the critics. Every table matters.',
  'We won the Golden Fork! Thank you. Now the hard part: staying the best in town, week after week.',
];
/** After the story: one of these, in turn. */
const LATER_NOTES = [
  'Another week, another full book. Keep the regulars happy and the new faces coming back.',
  'A cookbook publisher called about our specials. Keep them interesting.',
  'The neighbourhood has changed around us, and we helped. Look after the people who got us here.',
  'Rest, train and feed the team. A tired crew is a slow crew.',
];

export function newWeek(n, c = null) {
  const ids = ROTATION[(n - 1) % ROTATION.length];
  return {
    n,
    note: n <= NOTES.length ? NOTES[n - 1] : LATER_NOTES[(n - NOTES.length - 1) % LATER_NOTES.length],
    goals: ids.map(id => ({ id, target: GOALS[id].target(n), progress: 0 })),
    story: storyForWeek(n, c),
  };
}

export function goalText(g) { return GOALS[g.id].text(g.target); }

export function goalMet(g) {
  const def = GOALS[g.id];
  return def.atMost ? g.progress <= g.target : g.progress >= g.target;
}

/** "42 / 105", or for an at-most goal "2 so far (max 9)". */
export function goalProgress(g) {
  const def = GOALS[g.id];
  return def.atMost ? `${g.progress} so far (max ${g.target})` : `${Math.min(g.progress, g.target)} / ${g.target}`;
}

/** Reward for each goal met, and for all three. */
export const goalReward = (n) => 40 + 30 * n;
export const perfectBonus = (n) => 75 + 50 * n;

/**
 * Add a finished day to this week's goals. On the week's last day (every
 * 7th) it pays the rewards, starts the next week and returns a report
 * { n, met, total, reward, perfect }; otherwise null.
 */
export function recordDayForWeek(c, day, stats) {
  c.week ??= newWeek(weekOf(day), c);
  for (const g of c.week.goals) {
    const def = GOALS[g.id];
    const v = def.count(stats) || 0;
    g.progress = def.best ? Math.max(g.progress, v) : g.progress + v;
  }
  if (day % 7 !== 0) return null;
  const n = c.week.n;
  const met = c.week.goals.filter(goalMet);
  const perfect = met.length === c.week.goals.length;
  const reward = met.length * goalReward(n) + (perfect ? perfectBonus(n) : 0);
  c.money += reward;
  const report = { n, goals: c.week.goals.map(g => ({ text: goalText(g), met: goalMet(g) })), met: met.length, total: c.week.goals.length, reward, perfect };
  c.week = newWeek(n + 1, c);
  c.perfectWeeks = (c.perfectWeeks || 0) + (perfect ? 1 : 0);
  return report;
}
