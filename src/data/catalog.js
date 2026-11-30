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

export const SHEETS = [
  { key: 'generic',     path: 'game-assets/tiles/1_Generic_48x48.png',           frameW: 48, frameH: 48 },
  { key: 'kitchen',     path: 'game-assets/tiles/12_Kitchen_48x48.png',          frameW: 48, frameH: 48 },
  // The all-in-one builder sheet (~490 KB, half the boot download) only
  // repeats the floors/walls/3d/borders sheets; nothing in the default
  // restaurant uses it. Loaded on demand (editors, ensurePlanSheets) instead.
  { key: 'room',        path: 'game-assets/tiles/Room_Builder_48x48.png',         frameW: 48, frameH: 48, preload: false },
  { key: 'room_floors', path: 'game-assets/tiles/Room_Builder_Floors_48x48.png',  frameW: 48, frameH: 48 },
  { key: 'room_walls',  path: 'game-assets/tiles/Room_Builder_Walls_48x48.png',   frameW: 48, frameH: 48 },
  { key: 'room_3d',     path: 'game-assets/tiles/Room_Builder_3d_walls_48x48.png',frameW: 48, frameH: 48 },
  { key: 'room_borders',path: 'game-assets/tiles/Room_Builder_borders_48x48.png', frameW: 48, frameH: 48, preload: false },
  { key: 'ui',          path: 'game-assets/ui/UI_48x48.png',                      frameW: 48, frameH: 48 }
];

// Named characters from Single_Characters_Legacy.
// idle/run sheets use a plain 48×96 grid (characters are 2 tiles tall).
export const CHAR_FRAME_W = 48;
export const CHAR_FRAME_H = 96;

export const CHARACTERS = [
  'Adam', 'Alex', 'Amelia', 'Ash', 'Bob', 'Bruce',
  'Conference_man', 'Conference_woman', 'Dan', 'Edward',
  'Kid_Abby', 'kid_Karen', 'kid_Oscar', 'Lucy', 'Molly',
  'Old_woman_Jenny', 'Pier', 'Rob', 'Roki', 'Samuel'
];

// Build sheet load list: idle sheets use the plain 48×96 grid.
export const CHARACTER_SHEETS = [];
for (const name of CHARACTERS) {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  CHARACTER_SHEETS.push({ key: `${key}_idle`, path: `game-assets/characters/single/${name}_idle.png`, frameW: CHAR_FRAME_W, frameH: CHAR_FRAME_H });
}

// Sit sheets are NOT on a 48px grid: 12 sprites of 48×96 in 96px-wide cells.
// Left-facing boxes start at x=18+96i, right-facing at x=606+96i (i=0..5).
// Verified consistent across all 20 characters. Loaded as plain images and
// sliced manually in Boot (see registerSitFrames).
export const SIT_SHEETS = CHARACTERS.map(name => ({
  key: `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}_sit`,
  path: `game-assets/characters/single/${name}_sit.png`
}));

export const SIT_GEOM = { w: 48, h: 96, stride: 96, leftX0: 18, rightX0: 606, perDir: 6 };

// Waiter uses Chef_Alex with idle + run sheets.
export const WAITER_SHEETS = [
  { key: 'waiter_idle', path: 'game-assets/characters/single/Chef_Alex_idle.png', frameW: CHAR_FRAME_W, frameH: CHAR_FRAME_H },
  { key: 'waiter_run',  path: 'game-assets/characters/single/Chef_Alex_run.png',  frameW: CHAR_FRAME_W, frameH: CHAR_FRAME_H }
];

// Idle sheet: 4 frames of 48×96. Col 0=RIGHT, 1=UP, 2=LEFT, 3=DOWN.
export const IDLE_FRAMES = { right: 0, up: 1, left: 2, down: 3 };
export const IDLE_FRAME_DOWN = 3;

// Sit frames registered by Boot: 0-5 = LEFT poses, 6-11 = RIGHT poses.
// Only side views exist, so up/down map to a side pose.
// NOTE the direction: the first six sit cells (x = 18 + 96i) face RIGHT and
// the second six face LEFT — checked pixel by pixel on both the legacy sheets
// and the character-generator bodies. This used to be the other way round,
// which sat every guest with their back to the table.
export const SIT_FRAMES = { right: 0, left: 6 };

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
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return { idle: `${key}_idle`, sit: `${key}_sit` };
}

// Menu items now live in game-assets/default-menu.json (+ any user save under
// Storage's menu key) — see src/data/menu.js and the Menu Editor scene.

// ---------------------------------------------------------------------------
// Seating (shared by Game.js and the Floor Plan Editor)
//
// A table's `seats` option picks which sides get chairs: 'sides' (left and
// right), 'left', 'right', or 'all' (the whole ring around it). 'all' is the
// default so plans saved before this option keep their capacity. Side
// seating is what lets every guest face their table: the character sheets
// only have side-view sit poses.
export const SEAT_MODES = ['sides', 'all'];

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
  if (mode === 'all') {
    for (let dx = 0; dx < w; dx++) { push(t.x + dx, t.y - 1, 'top'); push(t.x + dx, t.y + h, 'bottom'); }
  }
  for (let dy = 0; dy < h; dy++) {
    if (mode !== 'right') push(t.x - 1, t.y + dy, 'left');
    if (mode !== 'left') push(t.x + w, t.y + dy, 'right');
  }
  return out;
}

// Chairs drawn at side seats, from the pack: [back (upper tile), seat (lower
// tile)] per facing; a null back is a backless one-tile stool. The seat
// surface is in the upper tile, so chairs are drawn CHAIR_DROP px low to sit
// under a seated guest's hips, level with the tabletop.
export const CHAIRS = {
  chair: { sheet: 'kitchen', right: [182, 198], left: [213, 229] },
  stool: { sheet: 'generic', right: [null, 195], left: [null, 195] },
};
export const CHAIR_DROP = 26;
export const STOOL_DROP = 8;

// One-shot effect sprite sheets (see
// game-assets/fx/NOTICE.md). Loaded in the background by the Game scene
// (`Game.loadFx()`), so they cost nothing at boot. `pivot` is where the
// effect touches the ground, in frame pixels.
export const FX = {
  foodPickup: { path: 'game-assets/fx/food-pickup.png', w: 48, h: 48, frames: 16, pivot: [24, 47] },
  drinkPickup: { path: 'game-assets/fx/drink-pickup.png', w: 48, h: 48, frames: 16, pivot: [24, 47] },
  burst:      { path: 'game-assets/fx/burst.png',      w: 112, h: 108, frames: 42,  pivot: [56, 94] },
  burstGold:  { path: 'game-assets/fx/burst-gold.png', w: 112, h: 108, frames: 42,  pivot: [56, 94] },
  poof:       { path: 'game-assets/fx/poof.png',       w: 112, h: 92,  frames: 49,  pivot: [56, 80] },
  confetti:   { path: 'game-assets/fx/confetti.png',   w: 200, h: 140, frames: 103, pivot: [100, 126] },
};
