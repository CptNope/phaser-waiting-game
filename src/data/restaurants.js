// Restaurants a career can unlock and move to. Each is the Bistro's layout
// (kitchen, bar, dining room, lobby) with its own floors, walls, tables,
// menu, rush pattern and a few rules. Floors and walls that haven't been
// drawn yet fall back to the Bistro's; a restaurant whose menu isn't drawn
// yet stays "coming soon" (see docs/SPRITES.md).
import { buildFloorPlan } from './defaults.js';
import { isPainted, art } from './art.js';
import { ART_NAMES } from './artNames.js';
import { CHAIRS } from './catalog.js';
import { SEASONAL_ITEMS } from './calendar.js';

/** All the frames of a named venue sprite as rows of { s, f } (sheet rows are 16 wide). */
function cells(name) {
  const [s, f0, w = 1, h = 1] = ART_NAMES[name];
  return Array.from({ length: h }, (_, dy) => Array.from({ length: w }, (_, dx) => ({ s, f: f0 + dy * 16 + dx })));
}

/**
 * Chair styles made from venue art, registered once it's drawn:
 * 'diner' (red vinyl chairs), 'dinerstool' and 'zabuton' (floor cushion).
 */
function registerVenueChairs() {
  const f = (n) => ART_NAMES[n][1];
  if (['right', 'left', 'front', 'back'].every(d => art(`venue/diner-chair-${d}`))) {
    CHAIRS.diner = {
      right: { sheet: 'venue', back: f('venue/diner-chair-right'), seat: f('venue/diner-chair-right') + 16 },
      left: { sheet: 'venue', back: f('venue/diner-chair-left'), seat: f('venue/diner-chair-left') + 16 },
      down: { sheet: 'venue', back: f('venue/diner-chair-front'), seat: f('venue/diner-chair-front') + 16 },
      up: { sheet: 'venue', back: f('venue/diner-chair-back'), seat: f('venue/diner-chair-front') + 16 },
    };
  }
  // Picnic benches: a side bench for left / right seats, an end bench above and below.
  if (art('venue/picnic-bench-side') && art('venue/picnic-bench-end')) {
    const side = { sheet: 'venue', back: null, seat: f('venue/picnic-bench-side') };
    const end = { sheet: 'venue', back: null, seat: f('venue/picnic-bench-end') };
    CHAIRS.picnic = { right: side, left: side, down: end, up: end };
  }
  for (const [style, name] of [['dinerstool', 'venue/diner-stool'], ['zabuton', 'venue/zabuton']]) {
    if (!art(name)) continue;
    const seat = { sheet: 'venue', back: null, seat: f(name) };
    CHAIRS[style] = { right: seat, left: seat, down: seat, up: seat };
  }
}

/** The food truck's own dishes (each appears once its icon is drawn). */
const TRUCK_MENU = ['burrito', 'quesadilla', 'elote', 'churros', 'horchata', 'aguafresca'];

const SUSHI_MENU = ['nigiri', 'maki', 'sashimi', 'ramen', 'miso', 'tempura', 'gyoza', 'edamame', 'mochi', 'matcha', 'greentea', 'sake', 'ramune'];

/**
 * Menu items kept off the Bistro's default menu: one restaurant's own dishes,
 * and seasonal dishes (they join the menu on their themed days).
 */
export const EXCLUSIVE_ITEMS = new Set([...SUSHI_MENU, ...TRUCK_MENU, ...Object.keys(SEASONAL_ITEMS),
  'pancakes', 'scrambledeggs', 'bacon', 'fruitbowl', 'croissant']);
const EXCLUSIVE_ITEMS_ADD = (ids) => ids.forEach(id => EXCLUSIVE_ITEMS.add(id));

export const RESTAURANTS = [
  {
    id: 'bistro', delivery: true, lateNight: true, name: 'The Corner Bistro', icon: '🍷',
    blurb: 'Where it all started: a bit of everything, lunch and dinner rushes.',
    unlock: null,
  },
  {
    id: 'diner', delivery: true, lateNight: true, name: 'Route 9 Diner', icon: '🍔',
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
    chair: 'diner', barChair: 'dinerstool',
    decor: [
      { name: 'venue/neon-open', x: 5, y: 9, solid: false },
      { name: 'venue/jukebox', x: 1, y: 19 },
    ],
    staffLooks: { GrillCook: 'DinerCook', FryCook: 'DinerCook', SauteCook: 'DinerCook' },
    menu: ['coffee', 'soda', 'lemonade', 'milkshake', 'icedtea', 'oj', 'water', 'beer', 'hotchocolate', 'icedcoffee',
      'burger', 'fries', 'clubsandwich', 'wings', 'nachos', 'onionrings', 'soup', 'pizza', 'tacos',
      'applepie', 'sundae', 'brownie', 'cake'],
    cfg: { lunchShare: 0.6, barShare: 0.35, dateChance: 0.15 },
    mods: { eatMult: 0.8, tipMult: 0.9 },
  },
  {
    id: 'sushi', delivery: true, name: 'Hana Sushi Bar', icon: '🍣',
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
    chair: 'zabuton',
    decor: [
      { name: 'venue/paper-lantern', x: 6, y: 9, solid: false },
      { name: 'venue/paper-lantern', x: 14, y: 9, solid: false },
      { name: 'venue/wall-scroll', x: 12, y: 9, solid: false },
      { name: 'venue/bonsai', x: 1, y: 19 },
      { name: 'venue/bonsai', x: 24, y: 19 },
    ],
    staffLooks: { SaladCook: 'SushiChef', SauteCook: 'SushiChef', FryCook: 'SushiChef' },
    menu: [...SUSHI_MENU, 'water', 'icedtea', 'beer', 'whitewine'],
    cfg: { lunchShare: 0.45, barShare: 0.3, allergyBoost: 0.1, requestChance: 0.4, bigParties: false },
    mods: { tipMult: 1.15 },
  },
  {
    id: 'rooftop', outdoor: true, lateNight: true, name: 'Skyline Rooftop', icon: '🌆',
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
    decor: [
      { name: 'venue/string-lights', x: 4, y: 9, solid: false },
      { name: 'venue/string-lights', x: 11, y: 9, solid: false },
      { name: 'venue/string-lights', x: 14, y: 9, solid: false },
      { name: 'venue/patio-heater', x: 1, y: 19 },
      { name: 'venue/planter', x: 24, y: 19 },
    ],
    staffLooks: { Bartender: 'SkyBartender' },
    menu: ['cocktail', 'mojito', 'sangria', 'wine', 'whitewine', 'whiskey', 'beer', 'water', 'espresso', 'smoothie',
      'steak', 'salmon', 'calamari', 'spaghetti', 'stirfry', 'salad', 'breadbasket', 'pizza',
      'tiramisu', 'cheesecake', 'cremebrulee', 'cake'],
    cfg: { lunchShare: 0.15, dateChance: 0.6, partyMult: 0.8, reservationBonus: 1 },
    mods: { tipMult: 1.3, patienceMult: 0.95 },
  },
  {
    id: 'truck', outdoor: true, name: 'The Rolling Fork', icon: '🚚',
    blurb: 'A food truck in the park. Half the crowd orders at the window and walks off; the rest grab a picnic table. Busy, quick and cheap.',
    unlock: { day: 17, cost: 1500 },
    takeout: true,           // takeout guests line up at the serving window (src/game/takeout.js)
    theme: {
      // Park grass, a sidewalk, the truck's diamond-plate floor; the truck's
      // side panel faces the park, a brick facade behind the drinks stand.
      floors: { dining: [12, 180], lobby: [30, 428], bar: [30, 402], kitchen: [33, 72] },
      walls: { dining: [[10, 42], [193, 225]], bar: [[16, 48], [87, 119]], kitchen: [[19, 51], [471, 503]] },
      // Picnic tables, leaving the strip below the window clear for the line.
      tables: [
        [2, 12, 2, 2, 'checker', 'sides'], [11, 12, 2, 2, 'checker', 'sides'], [16, 12, 2, 2, 'checker', 'sides'],
        [21, 12, 2, 2, 'checker', 'sides'],
        [2, 17, 2, 2, 'checker', 'sides'], [11, 17, 2, 2, 'checker', 'sides'], [16, 17, 2, 2, 'checker', 'sides'],
        [21, 17, 2, 2, 'checker', 'sides'],
      ],
    },
    chair: 'picnic',
    decor: [
      { name: 'venue/truck-awning', x: 6, y: 8, solid: false },
      { name: 'venue/menu-board', x: 10, y: 10 },
      { name: 'venue/string-lights', x: 2, y: 9, solid: false },
      { name: 'venue/string-lights', x: 14, y: 9, solid: false },
      { name: 'venue/drinks-cooler', x: 33, y: 8 },
      { name: 'venue/trash-can', x: 24, y: 10 },
      { name: 'venue/park-tree', x: 7, y: 18 },
      { name: 'venue/bike-rack', x: 27, y: 19, solid: false },
    ],
    staffLooks: { GrillCook: 'TruckCook', FryCook: 'TruckCook', SauteCook: 'TruckCook', SaladCook: 'TruckCook', PastryCook: 'TruckCook' },
    menu: [...TRUCK_MENU, 'tacos', 'nachos', 'wings', 'fries', 'burger', 'onionrings', 'clubsandwich', 'brownie', 'sundae',
      'soda', 'lemonade', 'icedtea', 'water', 'beer', 'icedcoffee'],
    cfg: { lunchShare: 0.7, barShare: 0.1, takeoutShare: 0.45, partyMult: 1.3, dateChance: 0.1, bigParties: false, noReservations: true },
    mods: { tipMult: 0.85, eatMult: 0.75 },
  },
];


/** The hotel's breakfast buffet: each station's dish, with everyday stand-ins until it's drawn. */
const BUFFET_STATIONS = [
  { x: 11, y: 10, item: 'pancakes', fallbacks: ['cake'] },
  { x: 13, y: 10, item: 'scrambledeggs', fallbacks: ['clubsandwich'] },
  { x: 15, y: 10, item: 'bacon', fallbacks: ['fries'] },
  { x: 17, y: 10, item: 'fruitbowl', fallbacks: ['salad'] },
  { x: 19, y: 10, item: 'croissant', fallbacks: ['breadbasket'] },
];
const BUFFET_MENU = BUFFET_STATIONS.map(s => s.item);
RESTAURANTS.push({
  id: 'buffet', name: 'The Grand Harbor Hotel', icon: '🏨',
  blurb: 'The hotel\'s breakfast buffet. Guests serve themselves; you keep five stations stocked, clear plates and pour coffee. Everyone pays one price.',
  unlock: { day: 21, cost: 2000 },
  buffet: true,            // guests help themselves at the stations (src/game/buffet.js)
  buffetPrice: 16,
  stations: BUFFET_STATIONS,
  theme: {
    // Hotel carpet in the dining room, marble in the lobby, damask walls.
    floors: { dining: [36, 180], lobby: [39, 428] },
    walls: { dining: [[22, 54], [193, 225]], bar: [[25, 57], [87, 119]] },
    // The top row seats at the sides only, leaving the row under the
    // buffet clear for the line.
    tables: [
      [3, 12, 2, 2, 'linen', 'sides'], [8, 12, 2, 2, 'linen', 'sides'], [13, 13, 2, 2, 'linen', 'sides'],
      [18, 13, 2, 2, 'linen', 'sides'], [23, 12, 1, 2, 'linen', 'sides'],
      [3, 17, 2, 2, 'linen', 'all'], [8, 17, 2, 2, 'linen', 'all'], [13, 17, 2, 2, 'linen', 'all'],
      [18, 17, 2, 2, 'linen', 'all'], [23, 17, 1, 2, 'linen', 'sides'],
    ],
  },
  decor: [
    { name: 'venue/hotel-sign', x: 5, y: 9, solid: false },
    { name: 'venue/luggage-cart', x: 28, y: 19 },
    { name: 'venue/potted-palm', x: 1, y: 19 },
    { name: 'venue/potted-palm', x: 24, y: 19 },
  ],
  staffLooks: { Host: 'Concierge' },
  menu: [...BUFFET_MENU, 'cake', 'clubsandwich', 'fries', 'salad', 'breadbasket',
    'coffee', 'espresso', 'tea', 'oj', 'water', 'hotchocolate', 'icedcoffee', 'smoothie', 'milkshake', 'soda'],
  cfg: { lunchShare: 0.95, barShare: 0.05, familyChance: 0.45, dateChance: 0.05, bigParties: true },
  // Guests fetch their own food, so you can keep more tables going at once.
  mods: { tipMult: 0.9, eatMult: 1.1, tableBonus: 2 },
});

/** Riverside Ballpark: what the vendors sell in the stands, with stand-ins until drawn. */
const BALLPARK_MENU = ['hotdog', 'pretzel', 'popcorn', 'peanuts', 'cottoncandy'];
RESTAURANTS.push({
  id: 'ballpark', outdoor: true, name: 'Riverside Ballpark', icon: '⚾',
  blurb: 'The minor-league park by the river. A rush at the concession window between innings, and selling up and down the stands while the game is on.',
  unlock: { day: 25, cost: 2500 },
  afterFranchise: true,    // opened after the franchise; not needed to start it
  takeout: true,           // the concession window (src/game/takeout.js)
  // Bleacher rows (src/game/ballpark.js), clear of the window's line.
  stands: [{ y: 16, x0: 11, x1: 24 }, { y: 19, x0: 11, x1: 24 }],
  hawkCart: { x: 10, y: 18 },   // the vendor cart at the end of the aisles
  hawkItems: [
    { item: 'hotdog', fallbacks: ['burger'] }, { item: 'peanuts', fallbacks: ['fries'] },
    { item: 'popcorn', fallbacks: ['nachos'] }, { item: 'soda' },
  ],
  theme: {
    // Concrete stands, a green outfield wall behind the seats.
    floors: { dining: [42, 180] },
    walls: { dining: [[28, 60], [193, 225]] },
    // Picnic tables on the concourse, the strip below the window kept clear.
    tables: [
      [2, 12, 2, 2, 'checker', 'sides'], [11, 12, 2, 2, 'checker', 'sides'], [16, 12, 2, 2, 'checker', 'sides'],
      [21, 12, 2, 2, 'checker', 'sides'],
    ],
  },
  chair: 'picnic',
  decor: [
    { name: 'venue/scoreboard', x: 14, y: 9, solid: false },
    { name: 'venue/pennants', x: 2, y: 9, solid: false },
    { name: 'venue/foam-finger', x: 26, y: 19 },
  ],
  menu: [...BALLPARK_MENU, 'burger', 'fries', 'nachos', 'wings', 'sundae', 'brownie',
    'soda', 'lemonade', 'beer', 'water', 'icedtea'],
  // Most people eat in their seats: few sit down on the concourse.
  cfg: { takeoutShare: 0.8, barShare: 0.1, partyMult: 1, dateChance: 0.1, familyChance: 0.4, bigParties: false,
    noReservations: true, innings: 9 },
  mods: { tipMult: 0.85, eatMult: 0.75 },
});
EXCLUSIVE_ITEMS_ADD(BALLPARK_MENU);

// ------------------------------------------------------------------------
// The second wave of restaurants: four more places, each with one twist of
// its own. None is needed to start the franchise (afterFranchise).

/** The Daily Grind: a coffee shop. Most people order at the counter (takeout). */
const COFFEE_MENU = ['latte', 'cappuccino', 'muffin', 'bagel', 'avocadotoast'];
RESTAURANTS.push({
  id: 'coffee', name: 'The Daily Grind', icon: '☕',
  blurb: 'A neighbourhood coffee shop. A morning queue at the counter, pastries, and laptop campers who make one latte last all morning.',
  unlock: { day: 7, cost: 450 },
  afterFranchise: true,
  takeout: true,           // the counter: order, wait beside it, go (src/game/takeout.js)
  // What people order at the counter (drinks are made by the barista, at the pastry station).
  takeoutItems: ['latte', 'cappuccino', 'coffee', 'espresso', 'icedcoffee', 'croissant', 'muffin', 'bagel'],
  campers: true,           // laptop campers (src/game/campers.js)
  theme: {
    // Warm terrazzo, exposed brick. Two-tops and a long shared table,
    // the strip below the counter kept clear for the queue.
    floors: { dining: [60, 180], lobby: [60, 428] },
    walls: { dining: [[66, 98], [193, 225]] },
    tables: [
      [2, 12, 1, 2, 'honey', 'sides'], [12, 12, 1, 2, 'honey', 'sides'], [16, 12, 1, 2, 'honey', 'sides'],
      [20, 12, 1, 2, 'honey', 'sides'], [23, 12, 1, 2, 'honey', 'sides'],
      [3, 17, 1, 2, 'honey', 'sides'], [7, 17, 1, 2, 'honey', 'sides'], [11, 17, 2, 2, 'dark', 'all'],
      [16, 17, 2, 2, 'dark', 'all'], [21, 17, 1, 2, 'honey', 'sides'],
    ],
  },
  decor: [
    { name: 'venue/chalkboard-menu', x: 12, y: 9, solid: false },
    { name: 'venue/coffee-sacks', x: 1, y: 19 },
    { name: 'venue/bookshelf', x: 24, y: 19 },
  ],
  staffLooks: { Bartender: 'Barista' },
  menu: [...COFFEE_MENU, 'coffee', 'espresso', 'icedcoffee', 'hotchocolate', 'tea', 'oj', 'smoothie', 'water',
    'croissant', 'cake', 'brownie', 'cheesecake', 'clubsandwich', 'soup', 'salad'],
  cfg: { lunchShare: 0.9, barShare: 0.12, takeoutShare: 0.5, dateChance: 0.15, familyChance: 0.2, bigParties: false,
    noReservations: true, camperShare: 0.3 },
  mods: { tipMult: 0.85, eatMult: 0.85 },
});
EXCLUSIVE_ITEMS_ADD(COFFEE_MENU);

/** Nonna's Pizzeria: pizzas bake in a wood-fired oven you pull them from (src/game/oven.js). */
const PIZZA_MENU = ['pepperoni', 'calzone', 'garlicknots', 'caesar', 'cannoli', 'gelato'];
RESTAURANTS.push({
  id: 'pizzeria', name: "Nonna's Pizzeria", icon: '🍕',
  blurb: 'A family pizzeria with a wood-fired oven. Pull each pizza out while it\'s golden, before it burns. Big family tables and slices to go.',
  unlock: { day: 11, cost: 850 },
  afterFranchise: true,
  oven: true,
  ovenItems: ['pizza', 'pepperoni', 'calzone', 'garlicknots'],
  takeout: true,           // slices to go at the window
  takeoutItems: ['pizza', 'pepperoni', 'calzone', 'garlicknots'],
  theme: {
    floors: { dining: [63, 180] },
    walls: { dining: [[69, 101], [193, 225]] },
    tables: [
      [2, 12, 1, 2, 'checker', 'sides'], [11, 12, 2, 2, 'checker', 'all'], [16, 12, 2, 2, 'red', 'all'],
      [21, 12, 2, 2, 'checker', 'all'],
      [3, 17, 2, 2, 'red', 'all'], [8, 17, 2, 2, 'checker', 'all'], [13, 17, 2, 2, 'red', 'all'],
      [18, 17, 2, 2, 'checker', 'all'], [23, 17, 1, 2, 'red', 'sides'],
    ],
  },
  decor: [
    { name: 'venue/chianti-shelf', x: 12, y: 9, solid: false },
    { name: 'venue/flour-sacks', x: 1, y: 19 },
  ],
  staffLooks: { GrillCook: 'PizzaChef', FryCook: 'PizzaChef', SauteCook: 'PizzaChef' },
  menu: [...PIZZA_MENU, 'pizza', 'spaghetti', 'salad', 'breadbasket', 'soup', 'calamari', 'tiramisu', 'cake',
    'wine', 'whitewine', 'beer', 'soda', 'lemonade', 'water', 'espresso'],
  cfg: { lunchShare: 0.4, familyChance: 0.6, bigParties: true, takeoutShare: 0.2, dateChance: 0.2, partyMult: 1.05 },
  mods: { eatMult: 0.95 },
});
EXCLUSIVE_ITEMS_ADD(PIZZA_MENU);

/** The Prime Cut: a steakhouse. Pair a wine with every main (src/game/pairing.js). */
const STEAK_MENU = ['ribeye', 'filet', 'lobstertail', 'wedge', 'rosewine', 'champagne'];
RESTAURANTS.push({
  id: 'steakhouse', name: 'The Prime Cut', icon: '🥩',
  blurb: 'An old-school steakhouse. Steaks cooked to order, a wine for every main, slow dinners and the biggest checks in town.',
  unlock: { day: 15, cost: 1300 },
  afterFranchise: true,
  lateNight: true,
  pairing: true,
  theme: {
    floors: { dining: [66, 402], lobby: [66, 428] },
    walls: { dining: [[72, 104], [193, 225]], bar: [[72, 104], [87, 119]] },
    tables: [
      [3, 12, 2, 2, 'linen', 'all'], [8, 12, 2, 2, 'wine', 'all'], [13, 12, 2, 2, 'linen', 'all'],
      [18, 12, 2, 2, 'wine', 'all'], [23, 12, 1, 2, 'linen', 'sides'],
      [3, 17, 1, 2, 'wine', 'sides'], [7, 17, 2, 2, 'linen', 'all'], [12, 17, 2, 2, 'wine', 'all'],
      [17, 17, 2, 2, 'linen', 'all'], [22, 17, 1, 2, 'wine', 'sides'],
    ],
  },
  decor: [
    { name: 'venue/fireplace', x: 12, y: 9, solid: false },
    { name: 'venue/oil-painting', x: 5, y: 9, solid: false },
    { name: 'venue/wine-rack', x: 1, y: 19 },
    { name: 'venue/wine-rack', x: 24, y: 19 },
  ],
  staffLooks: { Bartender: 'Sommelier' },
  menu: [...STEAK_MENU, 'steak', 'salmon', 'calamari', 'salad', 'soup', 'breadbasket', 'spaghetti',
    'cremebrulee', 'cheesecake', 'tiramisu', 'cake', 'wine', 'whitewine', 'whiskey', 'cocktail', 'water', 'espresso'],
  cfg: { lunchShare: 0.15, dateChance: 0.5, partyMult: 0.75, reservationBonus: 2, requestChance: 0.5 },
  mods: { tipMult: 1.35, eatMult: 1.3, patienceMult: 1.05 },
});
EXCLUSIVE_ITEMS_ADD(STEAK_MENU);

/** Driftwood Tiki Bar: a beach bar. Blended drinks, a sunset rush (src/game/sunset.js). */
const TIKI_MENU = ['pinacolada', 'maitai', 'margarita', 'coconutshrimp', 'pokebowl'];
RESTAURANTS.push({
  id: 'tiki', name: 'Driftwood Tiki Bar', icon: '🌺',
  blurb: 'A bar on the beach. Blended drinks, sunburnt tourists and a rush at sunset. Quiet out of season, and it shuts early in a storm.',
  unlock: { day: 19, cost: 1700 },
  afterFranchise: true,
  outdoor: true,
  exposed: true,            // storms close it early (career.js dayConfig)
  sunset: true,             // the sunset rush (src/game/sunset.js)
  offSeason: { winter: 0.6, autumn: 0.85 },
  theme: {
    floors: { dining: [69, 9], lobby: [69, 9] },
    walls: { dining: [[75, 107], [7, 39]], bar: [[75, 107], [7, 39]] },
    tables: [
      [2, 12, 1, 2, 'honey', 'sides'], [7, 12, 1, 2, 'honey', 'sides'], [12, 12, 2, 2, 'honey', 'all'],
      [17, 12, 2, 2, 'honey', 'all'], [22, 12, 1, 2, 'honey', 'sides'],
      [3, 17, 2, 2, 'honey', 'all'], [8, 17, 1, 2, 'honey', 'sides'], [12, 17, 2, 2, 'honey', 'all'],
      [17, 17, 1, 2, 'honey', 'sides'], [21, 17, 2, 2, 'honey', 'all'],
    ],
  },
  chair: 'picnic',
  decor: [
    { name: 'venue/tiki-mask', x: 5, y: 9, solid: false },
    { name: 'venue/palm-tree', x: 12, y: 9, solid: false },
    { name: 'venue/tiki-torch', x: 1, y: 19 },
    { name: 'venue/tiki-torch', x: 24, y: 19 },
    { name: 'venue/surfboard', x: 26, y: 19 },
  ],
  staffLooks: { Bartender: 'TikiBartender' },
  menu: [...TIKI_MENU, 'mojito', 'lemonade', 'smoothie', 'beer', 'icedtea', 'water', 'soda',
    'tacos', 'nachos', 'wings', 'burger', 'salad', 'fries', 'sundae', 'cake'],
  cfg: { lunchShare: 0.15, barShare: 0.5, dateChance: 0.35, familyChance: 0.3, bigParties: false, noReservations: true },
  mods: { tipMult: 1.1, patienceMult: 0.9, eatMult: 0.85 },
});
EXCLUSIVE_ITEMS_ADD(TIKI_MENU);

// Shop order: by the day each opens.
RESTAURANTS.sort((a, b) => (a.unlock?.day ?? 0) - (b.unlock?.day ?? 0));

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
  registerVenueChairs();
  const chairOk = (style) => style && CHAIRS[style] ? style : undefined;
  const decor = (r.decor || []).filter(d => art(d.name)).map(d => ({ x: d.x, y: d.y, solid: d.solid, frames: cells(d.name) }));
  return buildFloorPlan({ name: r.name, floors, walls, tables: r.theme.tables,
    chair: chairOk(r.chair), barChair: chairOk(r.barChair), decor });
}
