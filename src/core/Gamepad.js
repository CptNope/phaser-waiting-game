// Controller support through the browser Gamepad API (no Phaser plugin
// needed). Standard mapping: left stick or d-pad moves, A (or X) serves,
// B backs out, Start pauses. `Pad.poll()` once per frame; `pressed(name)`
// is true only on the frame a button goes down.
const BUTTONS = { a: 0, b: 1, x: 2, y: 3, start: 9, up: 12, down: 13, left: 14, right: 15 };
const DEAD = 0.22;

let prev = new Set();
let now = new Set();
let stick = { x: 0, y: 0 };
let pad = null;

export const Pad = {
  poll() {
    pad = null;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    prev = now;
    now = new Set();
    stick = { x: 0, y: 0 };
    if (!pad) return;
    for (const [name, i] of Object.entries(BUTTONS)) if (pad.buttons[i]?.pressed) now.add(name);
    let x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    if (Math.hypot(x, y) < DEAD) { x = 0; y = 0; }
    if (now.has('left')) x = -1; if (now.has('right')) x = 1;
    if (now.has('up')) y = -1; if (now.has('down')) y = 1;
    stick = { x, y };
  },
  connected() { return !!pad; },
  /** Left stick / d-pad, each axis in [-1, 1]. */
  move() { return stick; },
  pressed(name) { return now.has(name) && !prev.has(name); },
  /** A short rumble, if the controller has one. */
  rumble(ms, strength = 0.5) {
    pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
  },
};
