// Constants and helpers shared by scenes/Game.js and the mixins in src/game/.
import { TILE, charKeys } from '../data/catalog.js';
import { bakeAppearanceTextures } from '../core/AppearanceCompositor.js';
import { artImage } from '../ui/Widgets.js';

// All character sprites are 48×96 on a 48px grid. Origin Y=0.75 puts feet at tile bottom.
export const CHAR_ORIGIN_Y = 0.75;

// Custom (generator-built) guests/staff resolve to the same {idle, sit} shape
// as charKeys() so every setTexture() call site below stays untouched. Boot.js
// preloads the generator layer files for every custom guest/NPC in the
// current roster, so bakeAppearanceTextures should never hit its "not
// loaded" path in normal play; the catch is a defensive fallback, not the
// common case.
export function resolveCharacterKeys(scene, def) {
  if (def.appearance?.mode === 'custom' && def.appearance.custom) {
    try {
      return bakeAppearanceTextures(scene, def.appearance.custom);
    } catch (e) {
      console.warn('Custom appearance not loaded, using fallback:', e.message);
    }
  }
  return charKeys(def.appearance?.charName || def.charName || 'Theo');
}

export const DIRS = {
  up:    { x: 0, y: -1, anim: 'up' },
  down:  { x: 0, y: 1,  anim: 'down' },
  left:  { x: -1, y: 0, anim: 'left' },
  right: { x: 1, y: 0,  anim: 'right' }
};

// Staff (host, bartender, cooks, food runners) are data now — see
// DEFAULT_NPCS in data/defaults.js — so they can be restyled/relabeled from
// the Guest & Staff Editor. findNpc() falls back to the shipped default for
// a role if it's missing from a saved/imported set, since these NPCs drive
// core gameplay (a missing role shouldn't silently break spawning).

// The tray size is `this.carryCap` (4, +1 per Bigger Tray upgrade): drinks,
// dishes, dirty plates — any mix.

// Base kitchen prep time per dish (ms), before the Faster Kitchen upgrade.
export const PREP_MS = 3500;
// How long a guest takes to eat (ms, randomised ±25%) and a bar guest to
// finish a drink before they want the check / pay their tab.
export const EAT_MS = 8000;
export const DRINK_MS = 6000;
// After the main course a guest has this long (seconds) to be offered
// dessert or another round before they just ask for the check.
export const UPSELL_S = 10;
// Productive actions within this many seconds of each other build a combo,
// worth +3% on tips per step (up to +30%). A wasted visit breaks it.
export const COMBO_WINDOW_S = 5;
export const COMBO_MAX = 10;
export const COMBO_STEP = 0.03;
// Chance the kitchen gets a special request wrong.
export const MISTAKE_CHANCE = 0.22;

// Waiter movement is free (pixel-based, any direction), not tile hops.
// Speed is roughly the old one-tile-per-140ms pace. The collision box is the
// waiter's feet relative to the sprite anchor (the tile centre), so they can
// tuck in close to counters and tables without their body clipping into them.
export const WAITER_SPEED = 300;               // px/s at full stick / key
export const WAITER_BOX = { hw: 13, top: -8, bottom: 16 };
// How far a blocked waiter gets nudged sideways to slide round a corner
// into a doorway or between tables (px). Less than half a tile.
export const CORNER_ASSIST = 18;
// Interaction reach from the waiter's anchor to a target tile's centre.
// 1.6 tiles covers diagonal neighbours, so "face the exact tile" is gone.
export const REACH = TILE * 1.6;
// Characters are y-sorted inside this depth band (floor 0, objects 1,
// badges/bars/bubbles 50+), so whoever stands lower on screen draws in front.
export const charDepth = (y) => 10 + y / 1000;
export const BEST_KEY = 'waiting-game.best-score';
// Seated above a table (facing the viewer) or below it (back to the viewer),
// a guest sits this many px lower than a standing one, and is drawn only
// down to TABLE_EDGE px into the table tile — the tabletop hides the rest.
// Carried trays: how many items show on one, and the grey dirty-dish icon.
export const CARRY_SLOTS = 6;
export const DIRTY_ICON = { sheet: 'kitchen', frame: 354, tint: 0x9a9a9a };
// Emote bubbles fill their 48 px frame; at full size a busy table is a wall
// of bubbles, so they're drawn smaller, about the size of a guest's head.
export const EMOTE_SCALE = 0.62;
export const SIT_DROP_TOP = 14;
export const SIT_DROP_BOTTOM = 4;


// Guest states that keep a patience bar ticking: everything from being
// seated through the final food delivery, across both order stages.
export const PATIENCE_STATES = new Set(['waiting', 'takeout_line', 'at_buffet', 'seated', 'ordered_drink', 'drink_served', 'ordered_food', 'wants_check']);
// Guest states the waiter can face-interact with at their seat.
// 'eating' counts so you can still check in on a table mid-meal.
export const INTERACTABLE_STATES = new Set(['seated', 'ordered_drink', 'drink_served', 'ordered_food', 'eating', 'finished', 'wants_check']);

/**
 * A tile beside a station (the pass, the bar) for a second job there, such as
 * packing delivery bags or mixing a cocktail, so both can be reached without
 * one prompt hiding the other. Prefers the same row, left then right, and
 * skips the other stations and the door. Null if there's no room.
 */
export function besideTile(scene, t, prefer = [-1, 1]) {
  if (!t) return null;
  const p = scene.plan;
  const taken = [p.kitchen, p.bar, p.dish, p.host, p.door, p.takeout].filter(Boolean);
  for (const [dx, dy] of [...prefer.map(d => [d, 0]), [-prefer[0] * 2, 0], [0, -1]]) {
    const x = t.x + dx, y = t.y + dy;
    if (x < 0 || y < 0 || x >= scene.cols || y >= scene.rows) continue;
    if (taken.some(s => s.x === x && s.y === y)) continue;
    return { x, y };
  }
  return null;
}

/** A world image of a drawn art sprite (data/art.js), or null while it isn't drawn yet. */
export function artSprite(scene, name, x, y, size = null) {
  const ref = artImage(scene, name);
  if (!ref) return null;
  const img = scene.add.image(x, y, ref.key, ref.frame);
  if (size) img.setDisplaySize(size, size * img.height / img.width);
  return img;
}
