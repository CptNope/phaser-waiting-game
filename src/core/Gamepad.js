// Controller support through the browser Gamepad API (no Phaser plugin
// needed). Standard mapping: left stick or d-pad moves, A (or X) serves,
// B backs out, Start pauses, LB / RB zoom. `Pad.poll()` once per frame; `pressed(name, i)`
// is true only on the frame a button goes down. Controllers are numbered in
// the order they're connected: 0 is player one, 1 is player two (co-op).
const BUTTONS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
const DEAD = 0.22;

let pads = [];               // connected gamepads, compacted
let now = [], prev = [];     // per pad: Set of buttons held
let sticks = [];
let lastPoll = -1;

export const Pad = {
  poll() {
    // Several scenes may poll in one frame; only the first one counts, or
    // the second would see every press as already held.
    const t = performance.now();
    if (t - lastPoll < 4) return;
    lastPoll = t;
    const raw = navigator.getGamepads ? navigator.getGamepads() : [];
    pads = [];
    for (const p of raw) if (p && p.connected) pads.push(p);
    prev = now;
    now = pads.map(p => {
      const held = new Set();
      for (const [name, i] of Object.entries(BUTTONS)) if (p.buttons[i]?.pressed) held.add(name);
      return held;
    });
    sticks = pads.map((p, k) => {
      let x = p.axes[0] || 0, y = p.axes[1] || 0;
      if (Math.hypot(x, y) < DEAD) { x = 0; y = 0; }
      const h = now[k];
      if (h.has('left')) x = -1; if (h.has('right')) x = 1;
      if (h.has('up')) y = -1; if (h.has('down')) y = 1;
      return { x, y };
    });
  },
  connected(i = 0) { return !!pads[i]; },
  count() { return pads.length; },
  /** Left stick / d-pad of controller i, each axis in [-1, 1]. */
  move(i = 0) { return sticks[i] || { x: 0, y: 0 }; },
  pressed(name, i = 0) { return !!now[i]?.has(name) && !prev[i]?.has(name); },
  /** True while controller i has any button held or its stick pushed. */
  active(i = 0) { const m = sticks[i]; return !!(now[i]?.size || (m && (m.x || m.y))); },
  /** A short rumble on controller i, if it has one. */
  rumble(ms, strength = 0.5, i = 0) {
    pads[i]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
  },
};
