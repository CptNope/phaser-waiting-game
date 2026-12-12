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
};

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
