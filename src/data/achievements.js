// Achievements: unlocked at the end of a shift from what happened in it,
// plus a few lifetime counters. Kept in localStorage, separate from the
// career, so starting a new career doesn't wipe them.
const KEY = 'waiting-game.achievements';

/** `test(s, life)`: s = this shift's summary, life = lifetime counters (after this shift). */
export const ACHIEVEMENTS = [
  { id: 'first-shift', icon: '🎉', name: 'Opening night', desc: 'Finish your first shift.', test: () => true },
  { id: 'perfect', icon: '😊', name: 'Perfect shift', desc: 'Serve 10 or more guests with nobody leaving unhappy.', test: (s) => s.served >= 10 && s.angry === 0 },
  { id: 'big-night', icon: '💰', name: 'Big night', desc: 'Earn $500 in one shift.', test: (s) => s.score >= 500 },
  { id: 'combo-10', icon: '⚡', name: 'In the zone', desc: 'Reach a combo of 10.', test: (s) => s.bestCombo >= 10 },
  { id: 'upsell-10', icon: '🍰', name: 'Would you like dessert?', desc: 'Sell 10 desserts or extra rounds in one shift.', test: (s) => s.upsells >= 10 },
  { id: 'good-catch', icon: '⚠️', name: 'Good catch', desc: 'Catch a guest\'s allergy before the kitchen cooks it.', test: (s) => s.allergyCatches > 0 },
  { id: 'rave', icon: '📝', name: 'Rave review', desc: 'Get five stars from the food critic.', test: (s) => s.criticReview >= 5 },
  { id: 'spotless', icon: '🧽', name: 'Spotless', desc: 'Get an A from the health inspector.', test: (s) => s.inspection === 'A' },
  { id: 'familiar-face', icon: '🙋', name: 'Familiar face', desc: 'Gain your first regular.', test: (s) => s.newRegulars > 0 },
  { id: 'the-usual', icon: '☕', name: 'I know what you like', desc: 'Remember 5 regulars\' usual orders.', test: (_s, l) => l.usuals >= 5 },
  { id: 'served-100', icon: '🍽️', name: 'Busy bistro', desc: 'Serve 100 guests in total.', test: (_s, l) => l.served >= 100 },
  { id: 'served-500', icon: '🏆', name: 'Neighbourhood favourite', desc: 'Serve 500 guests in total.', test: (_s, l) => l.served >= 500 },
  { id: 'five-star', icon: '⭐', name: 'Five stars', desc: 'Get a five-star day in career mode.', test: (s) => s.stars >= 5 },
  { id: 'day-10', icon: '📅', name: 'Ten days in', desc: 'Finish day 10 of a career.', test: (s) => s.day >= 10 },
  { id: 'expansion', icon: '🏙️', name: 'Under new management', desc: 'Open a second restaurant.', test: (s) => s.restaurants >= 2 },
  { id: 'perfect-week', icon: '🏅', name: 'Perfect week', desc: 'Meet all three of a week\'s goals.', test: (s) => !!s.perfectWeek },
  { id: 'daily', icon: '🗓️', name: 'Challenger', desc: 'Finish a Daily Challenge.', test: (s) => s.mode === 'daily' },
  { id: 'gold-medal', icon: '🥇', name: 'Gold standard', desc: 'Win a gold medal in a scenario.', test: (s) => s.medal === 'gold' },
  { id: 'medal-cabinet', icon: '🏅', name: 'Medal cabinet', desc: 'Win a medal in every scenario.', test: (s) => !!s.allScenarios },
  { id: 'right-this-way', icon: '📖', name: 'Right this way', desc: 'Seat 10 reservations on time.', test: (_s, l) => l.reservations >= 10 },
  { id: 'street-food', icon: '🚚', name: 'Street food', desc: 'Hand over 40 takeout orders at the food truck.', test: (_s, l) => l.takeout >= 40 },
  { id: 'fully-stocked', icon: '🥞', name: 'Fully stocked', desc: 'Restock 40 buffet pans at the hotel.', test: (_s, l) => l.pans >= 40 },
  { id: 'franchise', icon: '🏢', name: 'Franchise', desc: 'Have general managers running three restaurants.', test: (s) => (s.managers || 0) >= 3 },
  { id: 'prestige', icon: '🌟', name: 'Prestige', desc: 'Earn 4½ stars or more on a day at prestige ★3 or higher.', test: (s) => (s.prestige || 0) >= 3 && (s.stars || 0) >= 4.5 },
  { id: 'on-the-line', icon: '☎️', name: 'On the line', desc: 'Book 10 parties over the phone.', test: (_s, l) => l.phone >= 10 },
  { id: 'peanuts', icon: '🥜', name: 'Get your peanuts!', desc: 'Sell 40 snacks in the stands at the ballpark.', test: (_s, l) => l.hawked >= 40 },
  { id: 'chefs-pick', icon: '🧑‍🍳', name: "Chef's recommendation", desc: 'Sell 10 of the day\'s special in one shift.', test: (s) => s.specials >= 10 },
];

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
}

/** { unlocked: { id: 'YYYY-MM-DD' }, life: { served, usuals } } */
export function loadAchievements() {
  const d = load();
  return { unlocked: d.unlocked || {}, life: { served: 0, usuals: 0, reservations: 0, takeout: 0, pans: 0, phone: 0, hawked: 0, ...(d.life || {}) } };
}

/**
 * Add this shift to the lifetime counters and unlock whatever it earned.
 * Returns the newly unlocked achievements.
 */
export function recordShift(s) {
  const d = loadAchievements();
  d.life.served += s.served || 0;
  d.life.usuals += s.usuals || 0;
  d.life.reservations += s.reservations || 0;
  d.life.takeout += s.takeout || 0;
  d.life.pans += s.pans || 0;
  d.life.phone += s.phone || 0;
  d.life.hawked += s.hawked || 0;
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (d.unlocked[a.id]) continue;
    let ok = false;
    try { ok = !!a.test(s, d.life); } catch { ok = false; }
    if (ok) { d.unlocked[a.id] = new Date().toISOString().slice(0, 10); fresh.push(a); }
  }
  save(d);
  return fresh;
}
