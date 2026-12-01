// Stable customization IDs mapped to original layered pixel-art atlases.

export const LAYER_ORDER = ['body', 'eyes', 'outfit', 'hairstyle', 'accessory'];

function pad2(n) { return String(n).padStart(2, '0'); }
function range(n, start = 1) { return Array.from({ length: n }, (_, i) => i + start); }

// The catalog is this game's own (see docs/SPRITES.md, "Customization
// layers"). It replaced a copy of a commercial character generator's
// catalog; appearances saved with those ids still load through
// legacyVariant() below.

const SKIN_TONES = ['Fair', 'Light', 'Tan', 'Deep'];
const EYE_STYLES = ['Bright', 'Bright, blush', 'Calm', 'Calm, blush'];
// Seven hair colours, matching the hair ramps in docs/ART_SPEC.md.
const HAIR_COLORS = ['Brown', 'Black', 'Blonde', 'Red', 'Plum', 'Grey', 'Chestnut'];
const CLOTH_COLORS = ['Teal', 'Red', 'Blue', 'Green', 'Purple', 'Sand'];

// --- Bodies / Eyes -------------------------------------------------------
export const BODIES = SKIN_TONES.map((label, i) => ({ id: `${i + 1}`, label }));
export const EYES = EYE_STYLES.map((label, i) => ({ id: `${i + 1}`, label }));
export const BODIES_KIDS = BODIES;
export const EYES_KIDS = EYES;

function styled(styles, colors, idOf) {
  return styles.flatMap((name, i) => colors.map((color, j) => ({
    id: idOf(i + 1, j + 1), style: i + 1, color: j + 1, label: `${name}, ${color.toLowerCase()}`
  })));
}
const pairId = (style, color) => `${pad2(style)}_${pad2(color)}`;

// --- Outfits ---------------------------------------------------------------
export const OUTFIT_STYLES = ['T-shirt', 'Polo', 'Button-up', 'Blouse', 'Sweater', 'Hoodie',
  'Sundress', 'Suit', 'Cardigan', 'Striped tee', 'Overalls', 'Waistcoat'];
export const OUTFITS = styled(OUTFIT_STYLES, CLOTH_COLORS, pairId);
const KID_OUTFIT_STYLES = ['T-shirt', 'Striped tee', 'Dungarees', 'Hoodie', 'Dress', 'Pyjamas'];
export const OUTFITS_KIDS = KID_OUTFIT_STYLES.map((label, i) => ({ id: `${i + 1}`, style: i + 1, label }));

// --- Hairstyles --------------------------------------------------------------
export const HAIR_STYLES = ['Bob', 'Shoulder length', 'Bun', 'Short crop', 'Spiky',
  'Curly', 'Buzz cut', 'Ponytail', 'Pigtails'];
export const HAIRSTYLES = styled(HAIR_STYLES, HAIR_COLORS, pairId);
export const HAIRSTYLES_KIDS = styled(HAIR_STYLES.slice(0, 6).concat('Ponytail'), HAIR_COLORS,
  (style, color) => `${style}_${color}`);

// --- Accessories ---------------------------------------------------------------
// [id, name, colours, look]. `look` picks which drawing tools/build_original_art.py
// uses until real art exists for it; replacement art just follows the name.
const ACCESSORY_STYLES = [
  ['01', 'Cap', 6, 4], ['02', 'Beanie', 5, 11], ['03', 'Fedora', 3, 8],
  ['04', 'Glasses', 4, 15], ['05', 'Mustache', 4, 12], ['06', 'Beard', 4, 13],
  ['07', 'Party hat', 4, 19], ['08', 'Chef hat', 1, 18], ['09', 'Tote bag', 4, 3],
  ['10', 'Hair clip', 4, 1]
];
export const ACCESSORIES = ACCESSORY_STYLES.flatMap(([id, name, colors, look]) =>
  range(colors).map(color => ({
    id: `${id}_${pad2(color)}`, style: look, color,
    label: colors > 1 ? `${name} ${color}` : name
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

// Accessories of the old catalog, by its style number, to the closest one now.
const LEGACY_ACCESSORY = { 4: '01', 5: '01', 6: '01', 11: '02', 8: '03', 15: '04', 16: '04',
  12: '05', 13: '06', 19: '07', 18: '08', 3: '09', 1: '10', 2: '10' };

/**
 * An id saved under the old catalog, mapped onto this one: numbered styles
 * and colours wrap around, accessories map to their nearest match (or none).
 */
function legacyVariant(category, list, id) {
  const parts = String(id).split('_').map(n => parseInt(n, 10));
  if (parts.some(Number.isNaN)) return null;
  if (category === 'accessory') {
    const mapped = LEGACY_ACCESSORY[parts[0]];
    return mapped ? list.find(v => v.id.startsWith(mapped + '_')) || null : null;
  }
  if (parts.length === 1) return list[(parts[0] - 1) % list.length] || null;
  const styles = [...new Set(list.map(v => v.style))];
  const style = styles[(parts[0] - 1) % styles.length];
  const ofStyle = list.filter(v => v.style === style);
  return ofStyle[(parts[1] - 1) % ofStyle.length] || null;
}

/** Find a manifest entry by id within a category (respecting the kid flag). */
export function findVariant(category, kid, id) {
  if (id == null) return null;
  const list = kid ? CATEGORIES[category].kids : CATEGORIES[category].adult;
  return list.find(v => v.id === id) || legacyVariant(category, list, id);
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
