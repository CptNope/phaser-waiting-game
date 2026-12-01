// Which sprites have actually been drawn. The sheets have room for sprites
// that don't exist yet (see docs/SPRITES.md); the game shows those only once
// their frame is painted, which the asset index records per sheet.
import { loadAssetIndex } from './assetIndex.js';
import { ART_NAMES } from './artNames.js';

const painted = new Map();   // sheet key -> Set of painted frame numbers
let loaded = null;

/** Load the painted-frame lists once (Boot awaits this). */
export function loadPaintedFrames() {
  if (!loaded) {
    loaded = loadAssetIndex().then(idx => {
      for (const s of idx?.sheets || []) painted.set(s.key, new Set((s.namedFrames || []).map(Number)));
    });
  }
  return loaded;
}

/** True if `frame` on `sheet` has art. Sheets the index doesn't know count as painted. */
export function isPainted(sheet, frame) {
  const set = painted.get(sheet);
  return !set || set.has(Number(frame));
}

/** { sheet, frame } for a named sprite on the new sheets, or null until it's drawn. */
export function art(name) {
  const ref = ART_NAMES[name];
  if (!ref) return null;
  const set = painted.get(ref[0]);
  return set && set.has(ref[1]) ? { sheet: ref[0], frame: ref[1] } : null;
}
