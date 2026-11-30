// Stable customization IDs mapped to original layered pixel-art atlases.

export const LAYER_ORDER = ['body', 'eyes', 'outfit', 'hairstyle', 'accessory'];

function pad2(n) { return String(n).padStart(2, '0'); }
function range(n, start = 1) { return Array.from({ length: n }, (_, i) => i + start); }

// --- Bodies / Eyes (adult) ---------------------------------------------
export const BODIES = range(9).map(n => ({
  id: `${n}`, label: `Body ${n}`
}));

export const EYES = range(7).map(n => ({
  id: `${n}`, label: `Eyes ${n}`
}));

// --- Bodies / Eyes (kids) ------------------------------------------------
export const BODIES_KIDS = range(4).map(n => ({
  id: `${n}`, label: `Body ${n}`
}));

export const EYES_KIDS = range(6).map(n => ({
  id: `${n}`, label: `Eyes ${n}`
}));

// --- Outfits (adult): 33 styles, variable color-variant counts ----------
const OUTFIT_STYLE_COLORS = [10, 4, 4, 3, 5, 4, 4, 3, 3, 5, 4, 3, 4, 5, 3, 3, 3, 4, 4, 3, 4, 4, 4, 4, 5, 3, 3, 4, 4, 3, 5, 5, 3];
export const OUTFITS = OUTFIT_STYLE_COLORS.flatMap((colors, i) => {
  const style = i + 1;
  return range(colors).map(color => ({
    id: `${pad2(style)}_${pad2(color)}`, style, color,
    label: `Outfit ${style}.${color}`
  }));
});

// --- Hairstyles (adult): 29 styles, 7 colors each except 27-29 (6) ------
const HAIRSTYLE_STYLE_COLORS = [...range(26).map(() => 7), 6, 6, 6];
export const HAIRSTYLES = HAIRSTYLE_STYLE_COLORS.flatMap((colors, i) => {
  const style = i + 1;
  return range(colors).map(color => ({
    id: `${pad2(style)}_${pad2(color)}`, style, color,
    label: `Hairstyle ${style}.${color}`
  }));
});

// --- Outfits / Hairstyles (kids) ----------------------------------------
export const OUTFITS_KIDS = [
  { id: '1', label: 'Outfit 1' },
  { id: '2', label: 'Outfit 2' },
  { id: '3', label: 'Outfit 3' },
  { id: '4', label: 'Outfit 4' },
  { id: '5', label: 'Outfit 5' },
  { id: '6', label: 'Pajama Frog' },
  { id: '7', label: 'Pajama Tiger' }
];

const HAIRSTYLE_KIDS_STYLE_COLORS = [5, 5, 5, 5, 5, 5];
export const HAIRSTYLES_KIDS = HAIRSTYLE_KIDS_STYLE_COLORS.flatMap((colors, i) => {
  const style = i + 1;
  return range(colors).map(color => ({
    id: `${style}_${color}`, style, color,
    label: `Hairstyle ${style}.${color}`
  }));
});

// --- Accessories (same choices, drawn at each character scale) ---------
const ACCESSORY_STYLES = [
  ['01', 'Ladybug', 4], ['02', 'Bee', 3], ['03', 'Backpack', 10], ['04', 'Snapback', 6],
  ['05', 'Dino_Snapback', 3], ['06', 'Policeman_Hat', 6], ['07', 'Bataclava', 3],
  ['08', 'Detective_Hat', 3], ['09', 'Zombie_Brain', 3], ['10', 'Bolt', 3],
  ['11', 'Beanie', 5], ['12', 'Mustache', 5], ['13', 'Beard', 5], ['14', 'Gloves', 4],
  ['15', 'Glasses', 6], ['16', 'Monocle', 3], ['17', 'Medical_Mask', 5], ['18', 'Chef', 3],
  ['19', 'Party_Cone', 4]
];
export const ACCESSORIES = ACCESSORY_STYLES.flatMap(([style, name, colors]) =>
  range(colors).map(color => ({
    id: `${style}_${pad2(color)}`, style, color,
    label: `${name.replace(/_/g, ' ')} ${color}`
  }))
);

// Atlas rows contain four idle poses followed by four seated poses.
function pages(category, population, variants) {
  return variants.map((entry, i) => ({
    ...entry, row: i % 24,
    path: 'game-assets/art/characters/layers/' + [population, category, Math.floor(i / 24)].join('-') + '.png'
  }));
}

function category(label, key, adult, kids) {
  return { label, adult: pages(key, 'adult', adult), kids: pages(key, 'kid', kids) };
}

export const CATEGORIES = {
  body: category('Body', 'body', BODIES, BODIES_KIDS),
  eyes: category('Eyes', 'eyes', EYES, EYES_KIDS),
  outfit: category('Outfit', 'outfit', OUTFITS, OUTFITS_KIDS),
  hairstyle: category('Hairstyle', 'hairstyle', HAIRSTYLES, HAIRSTYLES_KIDS),
  accessory: category('Accessory', 'accessory', ACCESSORIES, ACCESSORIES)
};

/** Find a manifest entry by id within a category (respecting the kid flag). */
export function findVariant(category, kid, id) {
  if (id == null) return null;
  const list = kid ? CATEGORIES[category].kids : CATEGORIES[category].adult;
  return list.find(v => v.id === id) || null;
}

/** Pick a random variant id (or null for accessory, which allows "none"). */
export function randomVariantId(category, kid, allowNone) {
  const list = kid ? CATEGORIES[category].kids : CATEGORIES[category].adult;
  if (allowNone && Math.random() < 0.35) return null;
  return list[Math.floor(Math.random() * list.length)].id;
}

/** A random full custom appearance, respecting the kid flag. */
export function randomAppearance(kid = false) {
  return {
    kid,
    body: randomVariantId('body', kid, false),
    eyes: randomVariantId('eyes', kid, false),
    outfit: randomVariantId('outfit', kid, false),
    hairstyle: randomVariantId('hairstyle', kid, false),
    accessory: randomVariantId('accessory', kid, true)
  };
}
