// Central catalog of spritesheets, tile size, and menu items.
// Sheets are loaded once in Boot and referenced by key everywhere else.
export const TILE = 48;

// Fixed allergen vocabulary shared by menu items (Menu Editor) and guests
// (Guest Editor) — see src/data/menu.js for the actual menu item list.
export const ALLERGENS = ['Dairy', 'Egg', 'Fish', 'Gluten', 'Nuts', 'Shellfish', 'Soy', 'Other'];

// Kitchen station keys — shared by the Floor Plan Editor's Station tool
// (which places a station marker) and the Menu Editor (which assigns a food
// item to the station that preps it).
export const STATION_KEYS = [
  { key: 'grill',   label: 'Grill', code: 'GR' },
  { key: 'fry',     label: 'Fry',   code: 'FR' },
  { key: 'saute',   label: 'Saute', code: 'SA' },
  { key: 'salad',   label: 'Salad', code: 'SL' },
  { key: 'dessert', label: 'Dsrt',  code: 'DS' }
];

const ART = 'game-assets/art';
export const SHEETS = [
  ['generic', 'dining/props.png'],
  ['kitchen', 'kitchen/props.png'],
  ['room_floors', 'tiles/floors.png'],
  ['room_walls', 'tiles/walls.png'],
  ['extras', 'bar/props.png'],
  // Sheets for new sprites (docs/SPRITES.md); empty until art is delivered.
  ['service', 'service/props.png'],
  ['menu', 'menu/icons.png'],
  ['emotes', 'ui/emotes.png'],
  ['venue', 'venue/props.png'],
  ['ui', 'ui/ui.png']
].map(([key, file]) => ({ key, path: ART + '/' + file, frameW: TILE, frameH: TILE }));
// Interface art isn't something you place in a room: kept out of the editors' palettes.
export const PLACEABLE_SHEETS = SHEETS.filter(s => s.key !== 'ui');

// Built-in bar, appliance and linen frames.
export const EXTRAS = {
  fryerTop: [0, 1], fryerFront: [2, 3],
  liquor: [[4, 5], [6, 7], [8, 9]],          // [top, bottom] × 3 line-ups
  barTaps: [10, 11], barGlasses: [12, 13],   // drawn on bar-counter tiles
  // Tablecloths from 32 on (see cloth() below).
  drinks: {
    coffee: 16, tea: 17, soda: 18, lemonade: 19, orange_juice: 20, milkshake: 21,
    beer: 22, red_wine: 23, white_wine: 24, cocktail: 25, whiskey: 26, water: 27,
  },
};

// Original cast (see docs/SPRITES.md). The guests used to carry the names of
// a commercial asset pack's characters; saved rosters that still use those
// names resolve through LEGACY_CHARACTER_NAMES.
// idle/run sheets use a plain 48×96 grid (characters are 2 tiles tall).
export const CHAR_FRAME_W = 48;
export const CHAR_FRAME_H = 96;

export const GUEST_CHARACTERS = [
  'Theo', 'Priya', 'Rosa', 'Kenji', 'Marcus', 'Dmitri',
  'Mr_Okafor', 'Ms_Laurent', 'Diego', 'Walter',
  'Kid_Mia', 'Kid_Zoe', 'Kid_Leo', 'Hana', 'Grace',
  'Nana_Ruth', 'Omar', 'Felix', 'Sam', 'Andre'
];
export const STAFF_CHARACTERS = [
  'Host', 'Bartender', 'GrillCook', 'FryCook', 'SauteCook', 'SaladCook', 'PastryCook', 'RunnerA', 'RunnerB'
];
export const CHARACTERS = [...GUEST_CHARACTERS, ...STAFF_CHARACTERS];

// Old preset name -> current cast member, for rosters saved before the rename.
export const LEGACY_CHARACTER_NAMES = {
  Adam: 'Theo',
  Alex: 'Priya',
  Amelia: 'Rosa',
  Ash: 'Kenji',
  Bob: 'Marcus',
  Bruce: 'Dmitri',
  Conference_man: 'Mr_Okafor',
  Conference_woman: 'Ms_Laurent',
  Dan: 'Diego',
  Edward: 'Walter',
  Kid_Abby: 'Kid_Mia',
  kid_Karen: 'Kid_Zoe',
  kid_Oscar: 'Kid_Leo',
  Lucy: 'Hana',
  Molly: 'Grace',
  Old_woman_Jenny: 'Nana_Ruth',
  Pier: 'Omar',
  Rob: 'Felix',
  Roki: 'Sam',
  Samuel: 'Andre',
};

/** The current cast name for a (possibly old) preset name. */
export function canonicalCharacter(name) {
  return LEGACY_CHARACTER_NAMES[name] || name;
}

export const CAST_ATLAS = {
  key: 'cast_art',
  image: ART + '/characters/cast.png',
  data: ART + '/characters/cast.json',
};

// Idle sheet: 4 frames of 48×96. Col 0=RIGHT, 1=UP, 2=LEFT, 3=DOWN.
export const IDLE_FRAMES = { right: 0, up: 1, left: 2, down: 3 };
export const IDLE_FRAME_DOWN = 3;

// Sit sheet uses the same directional order as the idle sheet.
export const SIT_FRAMES = IDLE_FRAMES;

// Run sheet: 24 frames of 48×96. 4 directions × 6 frames.
// Cols 0-5=RIGHT, 6-11=UP, 12-17=LEFT, 18-23=DOWN.
export const RUN_FRAMES = {
  right: [0, 1, 2, 3, 4, 5],
  up:    [6, 7, 8, 9, 10, 11],
  left:  [12, 13, 14, 15, 16, 17],
  down:  [18, 19, 20, 21, 22, 23]
};

// Helper: get sheet keys for a character name.
export function charKeys(name) {
  const key = canonicalCharacter(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  // carry / carryIdle (walking and standing with a tray) and eat (seated,
  // 2 frames per direction) are optional strips: callers check exists().
  return { idle: `${key}_idle`, sit: `${key}_sit`, run: key + '_run',
    carry: key + '_carry', carryIdle: key + '_carryidle', eat: key + '_eat' };
}

// Menu items now live in game-assets/default-menu.json (+ any user save under
// Storage's menu key) — see src/data/menu.js and the Menu Editor scene.

// ---------------------------------------------------------------------------
// Seating (shared by Game.js and the Floor Plan Editor)
//
// A table's `seats` option picks which sides get chairs:
//   'sides' — left and right        'ends' — above and below
//   'all'   — the whole ring        'left' / 'right' — one side only (bar)
// 'all' is the default so plans saved before this option keep their
// capacity. Guests face the table from every side: side views for left and
// right, the front-facing sit above a table and a back view below it.
export const SEAT_MODES = ['sides', 'ends', 'all'];
export const SEAT_MODE_LABELS = { sides: 'Sides', ends: 'Ends', all: 'All round', left: 'Left', right: 'Right' };

/**
 * Seat tiles for table `t` as [{ x, y, side }], side being which side of the
 * table the seat is on ('left' | 'right' | 'top' | 'bottom').
 * `blocked(x, y)` says whether a tile can't hold a seat (solid, another table).
 */
export function tableSeats(t, cols, rows, blocked) {
  const w = t.w || 1, h = t.h || 1;
  const mode = t.seats || 'all';
  const out = [];
  const push = (x, y, side) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows || blocked(x, y)) return;
    out.push({ x, y, side });
  };
  if (mode === 'all' || mode === 'ends') {
    for (let dx = 0; dx < w; dx++) { push(t.x + dx, t.y - 1, 'top'); push(t.x + dx, t.y + h, 'bottom'); }
  }
  if (mode !== 'ends') {
    for (let dy = 0; dy < h; dy++) {
      if (mode !== 'right') push(t.x - 1, t.y + dy, 'left');
      if (mode !== 'left') push(t.x + w, t.y + dy, 'right');
    }
  }
  return out;
}

/** Which way a guest in this seat faces: toward the table. */
export const SEAT_FACING = { left: 'right', right: 'left', top: 'down', bottom: 'up' };

// Chairs drawn at seats, per facing: { sheet, back, seat }. `back` is the
// upper tile (null for a backless stool). Side chairs are two tiles tall
// with the seat in the upper tile, so they're drawn CHAIR_DROP px low to sit
// under a seated guest's hips, level with the tabletop. Facing 'down' is the
// front-view chair behind the guest; facing 'up' uses a separate chair
// back drawn in front of the guest.
export const CHAIRS = {
  chair: {
    right: { sheet: 'kitchen', back: 648, seat: 664 },
    left:  { sheet: 'kitchen', back: 212, seat: 228 },
    down:  { sheet: 'generic', back: 178, seat: 194 },
    up:    { sheet: 'generic', back: 179, seat: 194 },
  },
  // The original light-wood side chairs (kept for saved plans).
  light: {
    right: { sheet: 'kitchen', back: 182, seat: 198 },
    left:  { sheet: 'kitchen', back: 213, seat: 229 },
    down:  { sheet: 'generic', back: 178, seat: 194 },
    up:    { sheet: 'generic', back: 179, seat: 194 },
  },
  stool: {
    right: { sheet: 'generic', back: null, seat: 195 },
    left:  { sheet: 'generic', back: null, seat: 195 },
    down:  { sheet: 'generic', back: null, seat: 195 },
    up:    { sheet: 'generic', back: null, seat: 195 },
  },
};
export const CHAIR_DROP = 26;
export const STOOL_DROP = 8;
// Seated above a table, a guest is drawn only down to TABLE_EDGE px into the
// table tile (the tabletop hides the rest). Front-view chair seats sit
// FRONT_CHAIR_DROP px below that edge's seat tile; a chair back seen from
// behind is drawn with its bottom BACK_CHAIR_DROP px below the seat centre.
export const TABLE_EDGE = 6;
export const FRONT_CHAIR_DROP = 18;
export const BACK_CHAIR_DROP = 46;

/**
 * The sprites for one chair at seat tile (x, y) facing `facing`, as
 * [{ sheet, frame, x, y, front }] with (x, y) the sprite's bottom-centre in
 * world px. `front` pieces go in front of the seated guest (the back of a
 * chair seen from behind); the rest go behind them. Shared by the game and
 * the Floor Plan Editor so both draw the same room.
 */
export function chairPieces(x, y, facing, style = 'chair') {
  const set = (CHAIRS[style] || CHAIRS.chair)[facing];
  if (!set) return [];
  const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
  const p = (frame, py, front = false) => ({ sheet: set.sheet, frame, x: cx, y: py, front });
  if (set.back == null) return [p(set.seat, y * TILE + TILE + STOOL_DROP)];
  if (facing === 'down') {
    const by = cy + TILE / 2 + FRONT_CHAIR_DROP - TABLE_EDGE;
    return [p(set.back, by - TILE), p(set.seat, by)];
  }
  // Seen from behind, the seat hides behind the back panel; only its legs
  // show, lined up under the panel's posts.
  if (facing === 'up') return [p(set.seat, cy + BACK_CHAIR_DROP + 2), p(set.back, cy + BACK_CHAIR_DROP, true)];
  const by = y * TILE + TILE + CHAIR_DROP;
  return [p(set.back, by - TILE), p(set.seat, by)];
}

// Original linen pieces: 9 frames per cloth in the extras sheet.
function cloth(label, i) {
  const b = 32 + 9 * i;
  return { label, sheet: 'extras', cloth: true,
    w1: { top: b, mid: b + 1, legs: b + 2 }, small: { top: b, legs: b + 2 },
    w2: { top: [b + 3, b + 4], mid: [b + 5, b + 6], legs: [b + 7, b + 8] } };
}

// Table looks for the floor plan builder and the editor. Wood tables come
// in four finishes and stack: `top` row, any number of `mid` rows, then a
// `legs` row in the tile below (not solid). 2-wide pieces are [left, right].
// Tablecloth tables have no legs row: the cloth's hem hangs into it.
export const TABLE_STYLES = {
  light: { label: 'Light wood', sheet: 'generic',
    w1: { top: 553, mid: 569, legs: 585 }, small: { top: 539, legs: 555 },
    w2: { top: [550, 551], mid: [566, 567], legs: [582, 583] } },
  honey: { label: 'Honey wood', sheet: 'generic',
    w1: { top: 596, mid: 612, legs: 628 }, small: { top: 542, legs: 558 },
    w2: { top: [593, 594], mid: [609, 610], legs: [625, 626] } },
  red: { label: 'Cherry wood', sheet: 'generic',
    w1: { top: 601, mid: 617, legs: 633 }, small: { top: 571, legs: 587 },
    w2: { top: [598, 599], mid: [614, 615], legs: [630, 631] } },
  dark: { label: 'Walnut', sheet: 'generic',
    w1: { top: 548, mid: 564, legs: 580 }, small: { top: 574, legs: 590 },
    w2: { top: [545, 546], mid: [561, 562], legs: [577, 578] } },
  checker: cloth('Red check cloth', 2),
  linen: cloth('White linen', 1),
  wine: cloth('Burgundy cloth', 0),
  rose: cloth('Pink check cloth', 3),
};

/**
 * Tiles for a w×h table in `style`: [{ dx, dy, sheet, frame, solid }],
 * dy = h being the legs / fringe row below it. Returns null when the style
 * has no pieces for that width (cloths are 1×1 or 2 wide; wood is 1 or 2).
 */
export function tableTiles(styleKey, w, h) {
  const st = TABLE_STYLES[styleKey] || TABLE_STYLES.light;
  const out = [];
  const add = (dx, dy, frame, solid = true) => out.push({ dx, dy, sheet: st.sheet, frame, solid });
  if (w === 1 && h === 1 && st.small) {
    add(0, 0, st.small.top); add(0, 1, st.small.legs, false);
  } else if (w === 1 && st.w1) {
    for (let dy = 0; dy < h; dy++) add(0, dy, dy === 0 ? st.w1.top : st.w1.mid);
    add(0, h, st.w1.legs, false);
  } else if (w === 2 && st.w2) {
    for (let dy = 0; dy < h; dy++) {
      const row = dy === 0 ? st.w2.top : st.w2.mid;
      add(0, dy, row[0]); add(1, dy, row[1]);
    }
    add(0, h, st.w2.legs[0], false); add(1, h, st.w2.legs[1], false);
  } else return null;
  return out;
}

// Original one-shot effect sprite sheets. Loaded in the background by the Game scene
// (`Game.loadFx()`), so they cost nothing at boot. `pivot` is where the
// effect touches the ground, in frame pixels.
export const FX = {
  foodPickup: { path: 'game-assets/art/fx/food-pickup.png', w: 48, h: 48, frames: 16, pivot: [24, 47] },
  drinkPickup: { path: 'game-assets/art/fx/drink-pickup.png', w: 48, h: 48, frames: 16, pivot: [24, 47] },
  burst:      { path: 'game-assets/art/fx/burst.png', w: 96, h: 84, frames: 25, pivot: [48, 75] },
  burstGold:  { path: 'game-assets/art/fx/burst-gold.png', w: 96, h: 84, frames: 25, pivot: [48, 75] },
  poof:       { path: 'game-assets/art/fx/poof.png', w: 96, h: 84, frames: 24, pivot: [48, 75] },
  confetti:   { path: 'game-assets/art/fx/confetti.png', w: 144, h: 108, frames: 37, pivot: [72, 99] },
};
