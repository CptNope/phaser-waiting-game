// Drink recipes for mixing at the bar (src/game/mixing.js).
//
// A drink on this list can be mixed by hand instead of poured: pick its three
// ingredients and the right method. Menu items not listed here (water, soda,
// beer, wine) are always just poured.

export const INGREDIENTS = {
  mint: '🌿 Mint', lime: '🟢 Lime', lemon: '🍋 Lemon', rum: '🥃 Rum', gin: '🍸 Gin', syrup: '🍯 Syrup',
  redwine: '🍷 Red wine', orange: '🍊 Orange', apple: '🍎 Apple', icecream: '🍨 Ice cream', milk: '🥛 Milk',
  banana: '🍌 Banana', berries: '🫐 Berries', yogurt: '🥣 Yogurt', sugar: '🧂 Sugar', ice: '🧊 Ice',
  espresso: '☕ Espresso', cocoa: '🍫 Cocoa', cream: '🍦 Whipped cream', soda: '🫧 Soda water', tea: '🍵 Tea',
  pineapple: '🍍 Pineapple', coconut: '🥥 Coconut cream', tequila: '🌵 Tequila',
};

export const METHODS = { shake: '🫨 Shake it', stir: '🥄 Stir it', blend: '🌀 Blend it' };

export const RECIPES = {
  cocktail:     { parts: ['gin', 'lemon', 'syrup'], method: 'shake' },
  mojito:       { parts: ['mint', 'lime', 'rum'], method: 'stir' },
  sangria:      { parts: ['redwine', 'orange', 'apple'], method: 'stir' },
  milkshake:    { parts: ['icecream', 'milk', 'syrup'], method: 'blend' },
  smoothie:     { parts: ['banana', 'berries', 'yogurt'], method: 'blend' },
  lemonade:     { parts: ['lemon', 'sugar', 'ice'], method: 'stir' },
  icedtea:      { parts: ['tea', 'lemon', 'ice'], method: 'stir' },
  icedcoffee:   { parts: ['espresso', 'milk', 'ice'], method: 'shake' },
  hotchocolate: { parts: ['cocoa', 'milk', 'cream'], method: 'stir' },
  pinacolada:   { parts: ['pineapple', 'coconut', 'rum'], method: 'blend' },
  maitai:       { parts: ['rum', 'lime', 'orange'], method: 'shake' },
  margarita:    { parts: ['tequila', 'lime', 'orange'], method: 'shake' },
};

/**
 * Wine pairings at the steakhouse: the style that goes with each main, and
 * what a glass of each costs (the menu's own wine, else WINE_PRICE).
 */
export const PAIRINGS = {
  steak: 'red', ribeye: 'red', filet: 'red', burger: 'red', spaghetti: 'red', pizza: 'red', pepperoni: 'red',
  salmon: 'white', lobstertail: 'white', calamari: 'white', tacos: 'white', stirfry: 'white', soup: 'white',
  salad: 'rose', wedge: 'rose', caesar: 'rose', clubsandwich: 'rose',
  breadbasket: 'sparkling', wings: 'sparkling', fries: 'sparkling', onionrings: 'sparkling',
};
export const WINES = {
  red: { label: '🍷 Red', item: 'wine', price: 10 },
  white: { label: '🥂 White', item: 'whitewine', price: 10 },
  rose: { label: '🌸 Rosé', item: 'rosewine', price: 11 },
  sparkling: { label: '🍾 Sparkling', item: 'champagne', price: 14 },
};
export const PAIR_TIP = 1.15;     // the right wine
export const MISPAIR_TIP = 0.95;  // a wine, but not the right one

/** Times a recipe card shows on the bar before you're expected to know it. */
export const RECIPE_SHOWN = 2;

/** How a mix turned out: 'craft' (everything right), 'fine' (one slip) or 'off'. */
export function judgeMix(id, picked, method) {
  const r = RECIPES[id];
  if (!r) return 'fine';
  const right = r.parts.filter(p => picked.has(p)).length;
  const wrong = picked.size - right;
  const slips = (3 - right) + wrong + (method === r.method ? 0 : 1);
  return slips === 0 ? 'craft' : slips === 1 ? 'fine' : 'off';
}
