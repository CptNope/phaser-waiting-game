// Default floor plan + guest roster so the game is playable immediately.
import { TILE, EXTRAS, tableTiles } from './catalog.js';

// ---------------------------------------------------------------------------
// Default floor plan: "The Corner Bistro"
//
// Built like a real small restaurant rather than a grid of loose tiles:
//
//   ┌──────── kitchen ────────┐┌──────────── bar ─────────────┐
//   │ fridges · sink · grill  ││ high-tops      │counter│back │
//   │ fry · sauté · hoods     ││                │ +stools│ bar │
//   │   prep island           ││                │       │     │
//   │ (salad / pastry) · dish ││                └ drink pickup│
//   └──── PASS ──── door ─────┘│                              │
//   ┌──────────── dining room ─────────────┐┌──── lobby ─────┐
//   │ 2-, 4- and 6-tops, chairs on the     ├ host  · queue   │
//   │ long sides so every guest faces the  │  waiting chairs  │
//   │ table                                │                  │
//   └──────────────────────────────────────┘└──── door ──────┘
//
// Every guest faces their table: side seats use the side sit, seats above a
// table the front-facing sit, seats below it a back view behind the chair.
// The dining room mixes all three — 8-tops seated all round and 4-tops
// with chairs at both ends or both sides. Chairs are drawn by
// the game at every seat, turned toward the table
// (see Game.renderSeatChairs()).
//
// Walls: a wall the viewer looks *at* (one with floor below it) shows a
// wallpaper face; everything else is a dark wall top with a light edge drawn
// by the renderer (Game.drawWallEdges()).
// ---------------------------------------------------------------------------

const COLS = 36;
const ROWS = 22;

// Floors are 3×2 blocks of variants in Room_Builder_Floors (15 cols); the
// builder cycles through the block so large areas don't look stamped.
const FLOOR = {
  dining:  180,   // warm honey planks
  kitchen: 72,    // grey/white checker — easy-clean kitchen tile
  bar:     402,   // dark stained wood
  lobby:   428,   // slate tile — reads as the entrance, not more dining room
};
const FLOOR_SHEET_COLS = 15;

// Wallpaper faces in Room_Builder_Walls: [top row with cap, bottom row with
// baseboard], middle column of each style.
const WALL = {
  kitchen: [471, 503],   // white tile
  bar:     [87, 119],    // deep red
  dining:  [193, 225],   // cream
};

// Props from the original kitchen, dining and bar sheets.
const k = (f) => ({ s: 'kitchen', f });
const g = (f) => ({ s: 'generic', f });
const x = (f) => ({ s: 'extras', f });
const P = {
  // Tall fridges: top (on the wall face), body, base.
  fridge: [k(377), k(393), k(409)],
  fridge2: [k(378), k(394), k(410)],
  // Kitchen line is two rows deep, like a real one: worktop, then the
  // cabinet / oven-door front below it.
  // The fryer is drawn for this game (two vats with baskets, see
  // tools/build_original_art.py): [top, front] per column, left and right.
  grill: [k(184), k(200)], saute: [k(216), k(232)],
  fryerL: [x(EXTRAS.fryerTop[0]), x(EXTRAS.fryerFront[0])],
  fryerR: [x(EXTRAS.fryerTop[1]), x(EXTRAS.fryerFront[1])],
  topL: k(100), top: k(101), topR: k(102), base: k(103), baseR: k(104),
  sink: [k(136), k(137)],
  butcher: [k(122), k(123)],
  pastryCase: [k(628), k(629)],
  plates: k(354), dishSink: k(137),
  pass: [k(541), k(542), k(543)],
  rackTop: [k(519), k(520)], rack: [k(535), k(536)],
  // Bar: a 2-wide wooden counter block with beer taps and a glass rack on
  // it, liquor shelves (three bottle line-ups) for the back bar.
  barTop: [k(76), k(77)], barMid: [k(92), k(93)], barEnd: [k(108), k(109)],
  barTaps: [x(EXTRAS.barTaps[0]), x(EXTRAS.barTaps[1])],
  barGlasses: [x(EXTRAS.barGlasses[0]), x(EXTRAS.barGlasses[1])],
  liquor: EXTRAS.liquor.map(([t, b]) => [x(t), x(b)]),
  // Dining: light-wood tables that stack seamlessly (top, middle…, legs).
  tableTop: g(553), tableMid: g(569), tableLegs: g(585),
  table1: g(539), table1Legs: g(555),
  plantTop: g(478), plant: g(494),
  palmTop: g(429), palm: g(445),
  picture1: k(474), picture2: k(475),
  window: [g(710), g(711)],
  host: [g(1015), g(1031)],   // podium: top, drawer front
  sideTable: g(55),
  doormat: [g(187), g(188)],
};

// The Corner Bistro's dining room: [x, y, w, h, style, seats].
const BISTRO_TABLES = [
  [3, 12, 2, 2, 'checker', 'all'], [8, 12, 2, 2, 'light', 'ends'], [13, 12, 2, 2, 'linen', 'all'],
  [18, 12, 2, 2, 'honey', 'sides'], [23, 12, 1, 2, 'red', 'sides'],
  [3, 17, 2, 2, 'dark', 'ends'], [8, 17, 2, 2, 'wine', 'all'], [13, 17, 2, 2, 'rose', 'sides'],
  [18, 17, 2, 2, 'checker', 'all'], [23, 17, 1, 2, 'honey', 'sides'],
];

/**
 * Builds a restaurant on the Bistro's layout (kitchen, bar, dining room,
 * lobby). A theme swaps the floors, the wall faces, the dining-room tables
 * and the name; see data/restaurants.js.
 * @param {object} theme { name, floors: {dining,kitchen,bar,lobby}, walls: {kitchen,bar,dining}, tables }
 */
export function buildFloorPlan(theme = {}) {
  const FL = { ...FLOOR, ...(theme.floors || {}) };
  const WL = { ...WALL, ...(theme.walls || {}) };
  const floorAt = (kind, x, y) => ({ s: 'room_floors', f: FL[kind] + (x % 3) + (y % 2) * FLOOR_SHEET_COLS });
  const ground = new Array(COLS * ROWS).fill(null);
  const objects = new Array(COLS * ROWS).fill(null);
  const solids = new Array(COLS * ROWS).fill(false);
  const tables = [];
  const benches = [];
  const idx = (x, y) => y * COLS + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const put = (x, y, tile, solid = true) => { objects[idx(x, y)] = tile; if (solid) solids[idx(x, y)] = true; };
  const floor = (x0, y0, x1, y1, kind) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ground[idx(x, y)] = floorAt(kind, x, y);
  };
  // Wall top: dark void (no ground) + solid. Faces are painted afterwards.
  const wall = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      ground[idx(x, y)] = null; objects[idx(x, y)] = null; solids[idx(x, y)] = true;
    }
  };
  const face = (x0, x1, y, style, row = 0) => {
    for (let x = x0; x <= x1; x++) { ground[idx(x, y)] = { s: 'room_walls', f: WL[style][row] }; solids[idx(x, y)] = true; }
  };

  // --- Rooms (floors) ---
  floor(1, 2, 16, 8, 'kitchen');
  floor(18, 2, 34, 9, 'bar');
  floor(1, 10, 24, 20, 'dining');
  floor(18, 10, 24, 10, 'dining');
  floor(26, 11, 34, 20, 'lobby');

  // --- Outer walls ---
  wall(0, 0, COLS - 1, 1);            // north (faces painted below)
  wall(0, 0, 0, ROWS - 1);            // west
  wall(COLS - 1, 0, COLS - 1, ROWS - 1); // east
  wall(0, ROWS - 1, COLS - 1, ROWS - 1); // south
  // North wall is two tiles tall where the viewer sees it.
  face(1, 16, 0, 'kitchen', 0); face(1, 16, 1, 'kitchen', 1);
  face(18, 34, 0, 'bar', 0);    face(18, 34, 1, 'bar', 1);

  // --- Kitchen walls: east (to the bar) and south (to the dining room) ---
  wall(17, 0, 17, 9);
  wall(0, 9, 17, 9);
  face(1, 16, 9, 'dining', 0);        // the dining room sees this side
  // Pass window (food pickup) and the kitchen door.
  const passX = 7;
  for (let i = 0; i < 3; i++) { ground[idx(passX - 1 + i, 9)] = floorAt('kitchen', passX - 1 + i, 9); put(passX - 1 + i, 9, P.pass[i]); }
  const kitchenDoorX = 13;
  ground[idx(kitchenDoorX, 9)] = floorAt('kitchen', kitchenDoorX, 9);
  solids[idx(kitchenDoorX, 9)] = false;

  // --- Lobby walls: north (to the bar) and west (to the dining room) ---
  wall(25, 10, 34, 10);
  face(26, 34, 10, 'dining', 0);
  wall(25, 10, 25, 20);
  const lobbyPassY = 15;
  ground[idx(25, lobbyPassY)] = floorAt('lobby', 25, lobbyPassY);
  solids[idx(25, lobbyPassY)] = false;
  // Front door in the south wall, with a mat inside it.
  const door = { x: 30, y: ROWS - 1 };
  ground[idx(door.x, door.y)] = floorAt('lobby', door.x, door.y);
  solids[idx(door.x, door.y)] = false;
  put(door.x, door.y - 1, g(1042), false);
  put(door.x, door.y, g(1043), false);
  put(29, 20, P.doormat[0], false); put(30, 20, P.doormat[1], false);

  // --- Kitchen line along the back wall: worktops at y=2, fronts at y=3 ---
  // Tall fridges lean on the wall: their top sits on the wall face.
  const fridge = (x, f) => { put(x, 1, f[0]); put(x, 2, f[1]); put(x, 3, f[2]); };
  fridge(1, P.fridge); fridge(2, P.fridge2);
  const line = (x, top, front) => { put(x, 2, top); put(x, 3, front); };
  line(3, P.sink[0], P.base); line(4, P.sink[1], P.base);
  line(5, P.top, P.base);
  line(6, P.grill[0], P.grill[1]); line(7, P.grill[0], P.grill[1]);
  line(8, P.top, P.base);
  line(9, P.fryerL[0], P.fryerL[1]); line(10, P.fryerR[0], P.fryerR[1]);
  line(11, P.top, P.base);
  line(12, P.saute[0], P.saute[1]); line(13, P.saute[0], P.saute[1]);
  line(14, P.topR, P.baseR);
  // Dry-store rack in the corner.
  put(15, 1, P.rackTop[0]); put(16, 1, P.rackTop[1]); put(15, 2, P.rack[0]); put(16, 2, P.rack[1]);
  // Prep island (y=6-7): salad on the butcher block, pastry at the case.
  const island = (x, top, front) => { put(x, 6, top); put(x, 7, front); };
  island(5, P.topL, P.base);
  island(6, P.butcher[0], P.base); island(7, P.butcher[1], P.base);
  island(8, P.top, P.base);
  island(9, P.pastryCase[0], P.base); island(10, P.pastryCase[1], P.base);
  island(11, P.topR, P.baseR);
  // Dish pit by the kitchen door: servers drop bus tubs here on the way in.
  put(15, 6, P.topL); put(15, 7, P.base);
  put(16, 6, P.plates); put(16, 7, P.baseR);

  // Cooks stand in front of their stations: line cooks face the back wall,
  // salad and pastry stand behind the island facing the room.
  const stations = {
    grill:   { x: 6,  y: 4 },
    fry:     { x: 9,  y: 4 },
    saute:   { x: 12, y: 4 },
    salad:   { x: 7,  y: 5 },    // offset a column so they don't stack
    dessert: { x: 10, y: 5 },    // on the line cooks behind them
  };
  const kitchen = { x: passX, y: 9 };        // the pass: food pickup point
  const dish = { x: 16, y: 6 };              // dish return (the plate stack)
  const runnerPosts = [{ x: 4, y: 8 }, { x: 11, y: 8 }];

  // --- Bar ---
  // A 2-wide counter running north–south; guests sit on its west side
  // (facing east, toward the bartender), the bartender works the east side.
  const barX = 29, barY0 = 3, barY1 = 7;
  for (let y = barY0; y <= barY1; y++) {
    let row = y === barY0 ? P.barTop : y === barY1 ? P.barEnd : P.barMid;
    if (y === 4) row = P.barGlasses;
    if (y === 6) row = P.barTaps;       // taps by the bartender's pickup end
    put(barX, y, row[0]); put(barX + 1, y, row[1]);
  }
  tables.push({ x: barX, y: barY0, w: 2, h: barY1 - barY0 + 1, isBar: true, seats: 'left', chair: theme.barChair || 'stool' });
  // Back bar: liquor shelves along the east wall.
  for (const [i, y] of [[0, 3], [1, 5]]) {
    put(34, y, P.liquor[i][0]); put(34, y + 1, P.liquor[i][1]);
  }
  put(34, 7, P.sideTable);
  // Drink pickup / bartender's post at the counter's service end.
  const bar = { x: 31, y: 8 };
  // High-tops in the bar room (bar seating pool), on stools.
  for (const [tx, ty, seats] of [[20, 4, 'sides'], [24, 4, 'sides'], [20, 7, 'sides'], [24, 7, 'sides']]) {
    put(tx, ty, P.table1); put(tx, ty + 1, P.table1Legs, false);
    tables.push({ x: tx, y: ty, w: 1, h: 1, isBar: true, seats, chair: theme.barChair || 'stool' });
  }
  // Liquor shelves on the back wall behind the bartender's lane.
  put(32, 1, P.liquor[2][0]); put(33, 1, P.liquor[0][0]);
  put(32, 2, P.liquor[2][1]); put(33, 2, P.liquor[0][1]);
  put(18, 2, P.palm); put(18, 1, P.palmTop);
  put(27, 2, P.palm); put(27, 1, P.palmTop);

  // --- Dining room ---
  // Two rows of square tables with an aisle above, between and below them
  // (y = 10, 15, 20) and a column aisle every fifth tile, so the server can
  // reach every seat. Tables are two tiles deep so guests on the far side
  // (facing you) and the near side (backs to you) don't sit on top of each
  // other. Seating mixes all round (8-tops), both ends and both sides
  // (4-tops); finishes mix wood and tablecloths so it reads like a real room.
  const table = (tx, ty, w, h, style, seats) => {
    for (const p of tableTiles(style, w, h)) put(tx + p.dx, ty + p.dy, { s: p.sheet, f: p.frame }, p.solid);
    tables.push({ x: tx, y: ty, w, h, seats, ...(theme.chair ? { chair: theme.chair } : {}) });
  };
  for (const t of theme.tables || BISTRO_TABLES) table(...t);
  // Pictures on the kitchen wall, plants in the corners.
  put(3, 9, P.picture1); put(10, 9, P.picture2); put(16, 9, P.picture1);
  put(1, 19, P.plantTop); put(1, 20, P.plant);
  put(24, 19, P.plantTop); put(24, 20, P.plant);
  // A restaurant's own decor: { x, y, frames: [[...rows of {s, f}]], solid }.
  for (const d of theme.decor || []) {
    d.frames.forEach((row, dy) => row.forEach((cell, dx) => put(d.x + dx, d.y + dy, cell, d.solid ?? true)));
  }

  // --- Lobby ---
  // Host podium beside the way into the dining room; waiting chairs along
  // the east wall face into the room (the "bench" is the side table behind).
  const host = { x: 26, y: 14 };
  put(host.x, host.y - 1, P.host[0]); put(host.x, host.y, P.host[1]);
  for (const y of [16, 17, 18, 19]) {
    put(34, y, P.sideTable, true);
    benches.push({ x: 34, y });
  }
  put(34, 11, P.palmTop); put(34, 12, P.palm);
  put(26, 19, P.plantTop); put(26, 20, P.plant);

  return {
    name: theme.name || 'The Corner Bistro',
    cols: COLS,
    rows: ROWS,
    tile: TILE,
    ground,
    objects,
    solids,
    tables,
    benches,
    spawn: { x: 9, y: 10 },
    kitchen,
    stations,
    dish,
    runnerPosts,
    host,
    bar,
    door
  };
}

function buildDefaultGuests() {
  // Each guest uses a named preset from the original cast.
  // charName maps to <name>_idle (walking) and <name>_sit (seated) sheets.
  // groupSize on the first guest of a party decides how many queued guests
  // arrive together; the whole party shares one table.
  //
  // Dine-in guests order a drink first (drinkOrder), then food (foodOrder)
  // once the drink is delivered. prefersBar guests skip the host queue,
  // seat themselves at the bar, order only a drink, and leave — foodOrder
  // is unused for them.
  return [
    { id: 'g1',  name: 'Theo',   charName: 'Theo',      patience: 75, drinkOrder: 'beer',      foodOrder: null,      prefersBar: true, groupSize: 2 },
    { id: 'g2',  name: 'Hana',   charName: 'Hana',      patience: 60, drinkOrder: 'wine',      foodOrder: null,      prefersBar: true, groupSize: 2 },
    { id: 'g3',  name: 'Grace',  charName: 'Grace',     patience: 90, drinkOrder: 'coffee',    foodOrder: null,      prefersBar: true, groupSize: 1 },
    { id: 'g4',  name: 'Felix',  charName: 'Felix',     patience: 65, drinkOrder: 'beer',      foodOrder: 'cake',    groupSize: 4 },
    { id: 'g5',  name: 'Rosa',   charName: 'Rosa',      patience: 80, drinkOrder: 'wine',      foodOrder: 'burger',  groupSize: 4 },
    { id: 'g6',  name: 'Diego',  charName: 'Diego',     patience: 70, drinkOrder: 'coffee',    foodOrder: 'stirfry', groupSize: 4 },
    { id: 'g7',  name: 'Marcus', charName: 'Marcus',    patience: 85, drinkOrder: 'beer',      foodOrder: 'burger',  groupSize: 4 },
    { id: 'g8',  name: 'Kenji',  charName: 'Kenji',     patience: 75, drinkOrder: 'wine',      foodOrder: 'cake',    groupSize: 6 },
    { id: 'g9',  name: 'Dmitri', charName: 'Dmitri',    patience: 80, drinkOrder: 'coffee',    foodOrder: 'burger',  groupSize: 6 },
    { id: 'g10', name: 'Walter', charName: 'Walter',    patience: 70, drinkOrder: 'beer',      foodOrder: 'fries',   groupSize: 6 },
    { id: 'g11', name: 'Ruth',   charName: 'Nana_Ruth', patience: 95, drinkOrder: 'wine',      foodOrder: 'cake',    groupSize: 6 },
    { id: 'g12', name: 'Omar',   charName: 'Omar',      patience: 65, drinkOrder: 'coffee',    foodOrder: 'salad',   groupSize: 6 },
    { id: 'g13', name: 'Sam',    charName: 'Sam',       patience: 75, drinkOrder: 'beer',      foodOrder: 'stirfry', groupSize: 6 },
    { id: 'g14', name: 'Andre',  charName: 'Andre',     patience: 80, drinkOrder: 'wine',      foodOrder: 'cake',    groupSize: 3 },
    { id: 'g15', name: 'Mia',    charName: 'Kid_Mia',   patience: 55, drinkOrder: 'lemonade',  foodOrder: 'cake',    groupSize: 3 },
    { id: 'g16', name: 'Leo',    charName: 'Kid_Leo',   patience: 55, drinkOrder: 'soda',      foodOrder: 'fries',   groupSize: 3 },
  ];
}

// Front-of-house and kitchen staff. Each role is a fixed slot tied to the
// floor plan (a station key, a runner slot, or a singleton like host/
// bartender) — the Guest & Staff Editor can restyle/relabel these, but can't
// add or remove roles, since a stray cook has nowhere on the floor plan to
// stand. `appearance` uses the same {mode:'preset'|'custom'} shape as guests
// so every appearance-resolution helper (Game.js, GuestEditor.js) works
// unchanged for staff too.
function buildDefaultNPCs() {
  return [
    { id: 'host', kind: 'host', badge: 'HOST',
      appearance: { mode: 'preset', charName: 'Host' } },
    { id: 'bartender', kind: 'bartender', badge: 'BARTENDER',
      appearance: { mode: 'preset', charName: 'Bartender' } },
    { id: 'cook_grill', kind: 'cook', stationKey: 'grill', badge: 'GRILL COOK',
      appearance: { mode: 'preset', charName: 'GrillCook' } },
    { id: 'cook_fry', kind: 'cook', stationKey: 'fry', badge: 'FRY COOK',
      appearance: { mode: 'preset', charName: 'FryCook' } },
    { id: 'cook_saute', kind: 'cook', stationKey: 'saute', badge: 'SAUTE COOK',
      appearance: { mode: 'preset', charName: 'SauteCook' } },
    { id: 'cook_salad', kind: 'cook', stationKey: 'salad', badge: 'SALAD CHEF',
      appearance: { mode: 'preset', charName: 'SaladCook' } },
    { id: 'cook_dessert', kind: 'cook', stationKey: 'dessert', badge: 'PASTRY CHEF',
      appearance: { mode: 'preset', charName: 'PastryCook' } },
    { id: 'runner_0', kind: 'runner', slot: 0, badge: 'FOOD RUNNER',
      appearance: { mode: 'preset', charName: 'RunnerA' } },
    { id: 'runner_1', kind: 'runner', slot: 1, badge: 'FOOD RUNNER',
      appearance: { mode: 'preset', charName: 'RunnerB' } },
  ];
}

// Named, reusable tile/prop building blocks for the Floor Plan Editor's
// Component tool: a sprite + a collision default instead of hand-picking a
// sheet/frame and re-toggling Solid every time. Seeded from the exact
// sheet/frame choices `T` above already uses (independent of it — this list
// doesn't feed buildDefaultFloorPlan(), so editing/importing components can
// never change what the default floor plan itself renders). `solid` mirrors
// how each tile is actually used above: floors never set `solids[]`,
// everything else (walls, appliances, tables, decor, seating) does.
function buildDefaultComponents() {
  // Seeded from the pieces the default restaurant is built from, so the
  // Component tool can paint the same look. Independent of `P`/`FLOOR`
  // above: editing or importing components never changes the default plan.
  const c = (id, label, category, solid, sheet, frame) => ({ id, label, category, solid, custom: false, sheet, frame, tint: null });
  return [
    c('floor_wood',     'Wood Floor (dining)',   'floor',     false, 'room_floors', 180),
    c('floor_checker',  'Checker Floor (kitchen)','floor',    false, 'room_floors', 72),
    c('floor_darkwood', 'Dark Wood Floor (bar)', 'floor',     false, 'room_floors', 402),
    c('floor_slate',    'Slate Floor (lobby)',   'floor',     false, 'room_floors', 428),
    c('wall_cream',     'Wall: Cream',           'wall',      true,  'room_walls',  193),
    c('wall_cream_low', 'Wall: Cream (lower)',   'wall',      true,  'room_walls',  225),
    c('wall_tile',      'Wall: White Tile',      'wall',      true,  'room_walls',  471),
    c('wall_tile_low',  'Wall: White Tile (lower)', 'wall',   true,  'room_walls',  503),
    c('wall_red',       'Wall: Deep Red',        'wall',      true,  'room_walls',  87),
    c('worktop',        'Steel Worktop',         'kitchen',   true,  'kitchen',     101),
    c('cabinet',        'Steel Cabinet Front',   'kitchen',   true,  'kitchen',     103),
    c('stove',          'Stove Top',             'kitchen',   true,  'kitchen',     184),
    c('oven_door',      'Oven Door',             'kitchen',   true,  'kitchen',     200),
    c('fryer',          'Stove Top (dark)',      'kitchen',   true,  'kitchen',     185),
    c('deep_fryer_l',   'Deep Fryer (left)',     'kitchen',   true,  'extras',      0),
    c('deep_fryer_r',   'Deep Fryer (right)',    'kitchen',   true,  'extras',      1),
    c('fryer_front_l',  'Fryer Front (left)',    'kitchen',   true,  'extras',      2),
    c('fryer_front_r',  'Fryer Front (right)',   'kitchen',   true,  'extras',      3),
    c('sink',           'Steel Sink',            'kitchen',   true,  'kitchen',     137),
    c('fridge_top',     'Fridge (top)',          'kitchen',   true,  'kitchen',     377),
    c('fridge',         'Fridge (body)',         'kitchen',   true,  'kitchen',     393),
    c('pass',           'Pass (middle)',         'kitchen',   true,  'kitchen',     542),
    c('plates',         'Plate Stack',           'kitchen',   true,  'kitchen',     354),
    c('table_top',      'Table (top row)',       'furniture', true,  'generic',     553),
    c('table_mid',      'Table (middle row)',    'furniture', true,  'generic',     569),
    c('table_legs',     'Table Legs (below)',    'furniture', false, 'generic',     585),
    c('table_small',    'Small Table',           'furniture', true,  'generic',     539),
    c('table_honey',    'Small Table (honey)',   'furniture', true,  'generic',     542),
    c('table_cherry',   'Small Table (cherry)',  'furniture', true,  'generic',     571),
    c('table_walnut',   'Small Table (walnut)',  'furniture', true,  'generic',     574),
    c('cloth_check',    'Tablecloth (red check)','furniture', true,  'extras',      50),
    c('cloth_check_mid','Tablecloth (middle)',   'furniture', true,  'extras',      51),
    c('cloth_check_hem','Tablecloth hem (below)','furniture', false, 'extras',      52),
    c('cloth_linen',    'Tablecloth (linen)',    'furniture', true,  'extras',      41),
    c('cloth_linen_hem','Linen hem (below)',     'furniture', false, 'extras',      43),
    c('bar_counter',    'Bar Counter',           'bar',       true,  'kitchen',     92),
    c('bottles',        'Bottle Rack',           'bar',       true,  'kitchen',     236),
    c('liquor_top',     'Liquor Shelf (top)',    'bar',       true,  'extras',      4),
    c('liquor_bottom',  'Liquor Shelf (bottom)', 'bar',       true,  'extras',      5),
    c('bar_taps',       'Bar w/ Beer Taps',      'bar',       true,  'extras',      10),
    c('bar_glasses',    'Bar w/ Glasses',        'bar',       true,  'extras',      12),
    c('podium',         'Host Podium',           'furniture', true,  'generic',     1031),
    c('side_table',     'Side Table',            'furniture', true,  'generic',     55),
    c('plant',          'Potted Plant',          'decor',     true,  'generic',     494),
    c('plant_top',      'Potted Plant (top)',    'decor',     true,  'generic',     478),
    c('doormat',        'Door Mat',              'decor',     false, 'generic',     187),
  ];
}

export const DEFAULT_FLOOR_PLAN = buildFloorPlan();
export const DEFAULT_GUESTS = buildDefaultGuests();
export const DEFAULT_NPCS = buildDefaultNPCs();
export const DEFAULT_COMPONENTS = buildDefaultComponents();
