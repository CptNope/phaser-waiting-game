// Remappable keyboard controls for player one. Bindings are Phaser key
// names (Phaser.Input.Keyboard.KeyCodes) saved in Settings.keys. Arrow keys
// always move too (they belong to player two in keyboard co-op), Space
// always serves, Esc always pauses and Enter is player two's serve key, so
// those can't be rebound.
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { Settings } from './Settings.js';

export const ACTIONS = [
  ['up', 'Move up'], ['left', 'Move left'], ['down', 'Move down'], ['right', 'Move right'],
  ['interact', 'Serve / act'], ['pause', 'Pause'], ['legend', 'Marker legend'],
  ['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out'],
];

export const DEFAULT_KEYS = {
  up: 'W', left: 'A', down: 'S', right: 'D', interact: 'E', pause: 'P', legend: 'L', zoomIn: 'PLUS', zoomOut: 'MINUS',
};

/** Keys that keep a fixed job and can't be bound. */
export const RESERVED = new Set(['ESC', 'ENTER', 'SPACE', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'TAB']);

const KC = Phaser.Input.Keyboard.KeyCodes;
const BY_CODE = new Map();
for (const [name, code] of Object.entries(KC)) if (!BY_CODE.has(code)) BY_CODE.set(code, name);

/** Player one's bindings: saved ones over the defaults. */
export function keyBindings() {
  const saved = Settings.get().keys || {};
  const out = { ...DEFAULT_KEYS };
  for (const [k, v] of Object.entries(saved)) if (k in DEFAULT_KEYS && KC[v] != null) out[k] = v;
  return out;
}

const NICE = { PLUS: '=', MINUS: '-', PERIOD: '.', COMMA: ',', FORWARD_SLASH: '/', BACK_SLASH: '\\', SEMICOLON: ';',
  QUOTES: "'", OPEN_BRACKET: '[', CLOSED_BRACKET: ']', BACKTICK: '`', SHIFT: 'Shift', CTRL: 'Ctrl', ALT: 'Alt', BACKSPACE: 'Backspace' };
/** How a key name reads on screen ("E", "=", "Shift"). */
export const keyLabel = (name) => NICE[name] || (name?.startsWith('NUMPAD_') ? `Num ${name.slice(7)}` : name || '?');

/** The Phaser key name for a DOM keyboard event, or null. */
export const keyNameFromEvent = (e) => BY_CODE.get(e.keyCode) || null;

/**
 * Bind `action` to key `name`. If another action had that key, it swaps to
 * this action's old key, so nothing is ever left unbound. Returns a message.
 */
export function bindKey(action, name) {
  if (!name || RESERVED.has(name)) return `${keyLabel(name)} is kept for its usual job; pick another key.`;
  const keys = keyBindings();
  const old = keys[action];
  const other = Object.keys(keys).find(a => a !== action && keys[a] === name);
  keys[action] = name;
  if (other) keys[other] = old;
  Settings.set({ keys });
  const label = Object.fromEntries(ACTIONS)[action];
  return other ? `${label}: ${keyLabel(name)} (swapped with ${Object.fromEntries(ACTIONS)[other]}, now ${keyLabel(old)})` : `${label}: ${keyLabel(name)}`;
}

export function resetKeys() { Settings.set({ keys: { ...DEFAULT_KEYS }, padKeys: { ...DEFAULT_PAD } }); }

// ---------------------------------------------------------- controllers

export const PAD_ACTIONS = [
  ['interact', 'Serve / act'], ['pause', 'Pause'], ['legend', 'Marker legend'], ['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out'],
];
export const DEFAULT_PAD = { interact: 'a', pause: 'start', legend: 'y', zoomIn: 'rb', zoomOut: 'lb' };
/** The d-pad moves the waiter and the menus' focus, so it can't be bound. */
export const PAD_RESERVED = new Set(['up', 'down', 'left', 'right']);

export function padBindings() {
  const saved = Settings.get().padKeys || {};
  const out = { ...DEFAULT_PAD };
  for (const [k, v] of Object.entries(saved)) if (k in DEFAULT_PAD && typeof v === 'string') out[k] = v;
  return out;
}

/** Bind a controller button; a button another action had swaps over, as with keys. */
export function bindPad(action, button, glyph = (b) => b.toUpperCase()) {
  if (!button || PAD_RESERVED.has(button)) return 'The d-pad moves; pick another button.';
  const pads = padBindings();
  const old = pads[action];
  const other = Object.keys(pads).find(a => a !== action && pads[a] === button);
  pads[action] = button;
  if (other) pads[other] = old;
  Settings.set({ padKeys: pads });
  const label = Object.fromEntries(PAD_ACTIONS);
  return other ? `${label[action]}: ${glyph(button)} (swapped with ${label[other]}, now ${glyph(old)})` : `${label[action]}: ${glyph(button)}`;
}
