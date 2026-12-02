// Restaurants a career can unlock and move to. Each is the Bistro's layout
// (kitchen, bar, dining room, lobby) with its own floors, walls, tables,
// menu, rush pattern and a few rules. Floors and walls that haven't been
// drawn yet fall back to the Bistro's; a restaurant whose menu isn't drawn
// yet stays "coming soon" (see docs/SPRITES.md).
import { buildFloorPlan } from './defaults.js';
import { isPainted } from './art.js';

const SUSHI_MENU = ['nigiri', 'maki', 'sashimi', 'ramen', 'miso', 'tempura', 'gyoza', 'edamame', 'mochi', 'matcha', 'greentea', 'sake', 'ramune'];

/** Menu items only served at one restaurant (kept off the Bistro's default menu). */
export const EXCLUSIVE_ITEMS = new Set(SUSHI_MENU);

export const RESTAURANTS = [
  {
    id: 'bistro', name: 'The Corner Bistro', icon: '🍷',
    blurb: 'Where it all started: a bit of everything, lunch and dinner rushes.',
    unlock: null,
  },
  {
    id: 'diner', name: 'Route 9 Diner', icon: '🍔',
    blurb: 'Burgers, shakes and pie. A big lunch rush, lots of counter seats, quick eaters, smaller checks.',
    unlock: { day: 5, cost: 300 },
    theme: {
      floors: { dining: [0, 180], lobby: [0, 428] },
      walls: { dining: [[1, 33], [193, 225]], bar: [[1, 33], [87, 119]] },
      tables: [
        [3, 12, 2, 2, 'red', 'all'], [8, 12, 2, 2, 'checker', 'sides'], [13, 12, 2, 2, 'red', 'all'],
        [18, 12, 2, 2, 'checker', 'sides'], [23, 12, 1, 2, 'red', 'sides'],
        [3, 17, 2, 2, 'checker', 'sides'], [8, 17, 2, 2, 'red', 'all'], [13, 17, 2, 2, 'checker', 'sides'],
        [18, 17, 2, 2, 'red', 'all'], [23, 17, 1, 2, 'checker', 'sides'],
      ],
    },
    menu: ['coffee', 'soda', 'lemonade', 'milkshake', 'icedtea', 'oj', 'water', 'beer', 'hotchocolate', 'icedcoffee',
      'burger', 'fries', 'clubsandwich', 'wings', 'nachos', 'onionrings', 'soup', 'pizza', 'tacos',
      'applepie', 'sundae', 'brownie', 'cake'],
    cfg: { lunchShare: 0.6, barShare: 0.35, dateChance: 0.15 },
    mods: { eatMult: 0.8, tipMult: 0.9 },
  },
  {
    id: 'sushi', name: 'Hana Sushi Bar', icon: '🍣',
    blurb: 'Two-tops, a long counter and a careful kitchen: more special requests and allergies, generous tips.',
    unlock: { day: 9, cost: 700 },
    needsMenu: 6,   // at least this many of its dishes drawn
    theme: {
      floors: { dining: [3, 180], lobby: [6, 428], bar: [6, 402] },
      walls: { dining: [[4, 36], [193, 225]], bar: [[4, 36], [87, 119]] },
      tables: [
        [3, 12, 1, 2, 'dark', 'sides'], [7, 12, 1, 2, 'linen', 'sides'], [11, 12, 1, 2, 'dark', 'sides'],
        [15, 12, 1, 2, 'linen', 'sides'], [19, 12, 1, 2, 'dark', 'sides'], [23, 12, 1, 2, 'linen', 'sides'],
        [3, 17, 1, 2, 'linen', 'sides'], [7, 17, 1, 2, 'dark', 'sides'], [11, 17, 1, 2, 'linen', 'sides'],
        [15, 17, 1, 2, 'dark', 'sides'], [19, 17, 1, 2, 'linen', 'sides'], [23, 17, 1, 2, 'dark', 'sides'],
      ],
    },
    menu: [...SUSHI_MENU, 'water', 'icedtea', 'beer', 'whitewine'],
    cfg: { lunchShare: 0.45, barShare: 0.3, allergyBoost: 0.1, requestChance: 0.4, bigParties: false },
    mods: { tipMult: 1.15 },
  },
  {
    id: 'rooftop', name: 'Skyline Rooftop', icon: '🌆',
    blurb: 'Cocktails and steak above the city. Mostly a dinner crowd, lots of date nights, the best tips in town.',
    unlock: { day: 13, cost: 1100 },
    theme: {
      floors: { dining: [9, 402], lobby: [9, 428], bar: [9, 402] },
      walls: { dining: [[7, 39], [193, 225]], bar: [[7, 39], [87, 119]] },
      tables: [
        [3, 12, 2, 2, 'dark', 'all'], [8, 12, 2, 2, 'wine', 'all'], [13, 12, 2, 2, 'dark', 'all'],
        [18, 12, 2, 2, 'wine', 'all'], [23, 12, 1, 2, 'dark', 'sides'],
        [3, 17, 2, 2, 'wine', 'all'], [8, 17, 2, 2, 'dark', 'all'], [13, 17, 2, 2, 'wine', 'all'],
        [18, 17, 2, 2, 'dark', 'all'], [23, 17, 1, 2, 'wine', 'sides'],
      ],
    },
    menu: ['cocktail', 'mojito', 'sangria', 'wine', 'whitewine', 'whiskey', 'beer', 'water', 'espresso', 'smoothie',
      'steak', 'salmon', 'calamari', 'spaghetti', 'stirfry', 'salad', 'breadbasket', 'pizza',
      'tiramisu', 'cheesecake', 'cremebrulee', 'cake'],
    cfg: { lunchShare: 0.15, dateChance: 0.6, partyMult: 0.8 },
    mods: { tipMult: 1.3, patienceMult: 0.95 },
  },
];

export const restaurantById = (id) => RESTAURANTS.find(r => r.id === id) || RESTAURANTS[0];

/** True once enough of a restaurant's own menu is drawn to open it. */
export function restaurantReady(r, menuItems) {
  if (!r.needsMenu) return true;
  const have = new Set(menuItems.map(m => m.id));
  return r.menu.filter(id => have.has(id) && EXCLUSIVE_ITEMS.has(id)).length >= r.needsMenu;
}

/** The floor plan for a restaurant: drawn floors/walls, or the Bistro's until they are. */
export function planFor(r) {
  if (!r.theme) return null;
  const pickFloor = ([want, fallback]) => isPainted('room_floors', want) ? want : fallback;
  const pickWall = ([want, fallback]) => isPainted('room_walls', want[0]) ? want : fallback;
  const floors = Object.fromEntries(Object.entries(r.theme.floors || {}).map(([k, v]) => [k, pickFloor(v)]));
  const walls = Object.fromEntries(Object.entries(r.theme.walls || {}).map(([k, v]) => [k, pickWall(v)]));
  return buildFloorPlan({ name: r.name, floors, walls, tables: r.theme.tables });
}
