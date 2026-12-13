// The weather. Each career day has one, drawn from the real season and the
// day number (so tomorrow's forecast in the Shop is what you get), and each
// Daily Challenge from its date. Free Shift is always clear.
//
// Weather changes who comes in (`cfg`, merged by dayConfig()) and how they
// feel (`mods`, applied in Game's create()); restaurants marked `outdoor`
// (the food truck, the ballpark, the tiki bar, the rooftop) feel it more
// (`outdoor`). Rain and snow track water in at the door (src/game/weather.js).

export const WEATHER = {
  clear: { name: 'Clear', icon: '☀️' },
  rain: {
    name: 'Rain', icon: '🌧️',
    note: 'Rain today: fewer people out, more delivery orders, and wet floors at the door.',
    cfg: { partyMult: 0.88 }, outdoor: { partyMult: 0.6 }, mods: { patienceMult: 1.05 },
    deliveryBonus: 1, puddles: true,
  },
  storm: {
    name: 'Storm', icon: '⛈️',
    note: 'A storm: a quiet day, lots of delivery orders, and wet floors at the door.',
    outdoorNote: 'A storm is coming in off the water: the place is half empty and you\'ll close early.',
    exposedNote: 'A storm on the beach: hardly anyone comes, and you close at half time.',
    cfg: { partyMult: 0.75 }, outdoor: { partyMult: 0.45, shiftMult: 0.7 }, mods: { patienceMult: 1.05 },
    deliveryBonus: 2, puddles: true, lightning: true,
  },
  snow: {
    name: 'Snow', icon: '❄️',
    note: 'Snow: fewer people out, but they\'re in no hurry. Snow gets tracked in at the door.',
    cfg: { partyMult: 0.8 }, outdoor: { partyMult: 0.55 }, mods: { patienceMult: 1.15, eatMult: 1.1 },
    deliveryBonus: 1, puddles: true,
  },
  heat: {
    name: 'Heatwave', icon: '🔥',
    note: 'A heatwave: people come in to cool off, and they\'re a little short-tempered.',
    outdoorNote: 'A heatwave: the beach and the park are packed, and everyone\'s a little short-tempered.',
    cfg: { partyMult: 1.08 }, outdoor: { partyMult: 1.2 }, mods: { patienceMult: 0.95 }, outdoorMods: { patienceMult: 0.9 },
  },
};

/** How likely each weather is, by season (weights). */
export const SEASON_WEATHER = {
  winter: [['clear', 45], ['snow', 30], ['rain', 15], ['storm', 10]],
  spring: [['clear', 50], ['rain', 35], ['storm', 15]],
  summer: [['clear', 55], ['heat', 25], ['rain', 10], ['storm', 10]],
  autumn: [['clear', 50], ['rain', 35], ['storm', 15]],
};

/** A small stable hash, so the same day always has the same weather. */
function hash(n) {
  let x = (n | 0) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

/** The weather for a seed (a career day, a daily date's seed) in a season. */
export function weatherFor(seed, season) {
  const table = SEASON_WEATHER[season] || SEASON_WEATHER.spring;
  const total = table.reduce((n, [, w]) => n + w, 0);
  let r = hash(seed) * total;
  for (const [id, w] of table) { if ((r -= w) < 0) return id; }
  return 'clear';
}

/** A career day's weather. Day 1 (the tutorial) is always clear. */
export const careerWeather = (day, season) => (day <= 1 ? 'clear' : weatherFor(day * 7919 + 13, season));
