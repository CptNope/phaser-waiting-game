// The first-shift tutorial: a tip card under the HUD and a bouncing arrow
// over whatever the tip is about. It listens to the Game scene's 'tut'
// events (emitted at each service step) and never blocks play — a step is
// done the moment its event has happened, even if the player did it before
// the tip appeared, so someone who already knows the job just sees the tips
// tick past.
import { Settings } from './Settings.js';
import { Sfx } from './Sfx.js';

const TILE = 48;

export class Tutorial {
  constructor(scene) {
    this.scene = scene;
    this.fired = new Set();
    this.i = 0;
    this.active = false;
    this.start0 = { x: scene.waiter.x, y: scene.waiter.y };
    const touch = scene._touchUI;
    const G = scene;
    const centre = (p) => p && { x: p.x * TILE + TILE / 2, y: p.y * TILE };
    const tableOf = (pred) => {
      const g = G.guests.find(pred);
      if (!g?.table) return null;
      const c = G.tableCenter(g.table);
      return { x: c.x * TILE + TILE / 2, y: g.table.y * TILE - 6 };
    };
    this.steps = [
      { say: touch ? "You're the server. Drag on the left side of the screen to walk."
                   : "You're the server. Walk with WASD or the arrow keys.",
        done: () => Math.hypot(G.waiter.x - this.start0.x, G.waiter.y - this.start0.y) > 70 },
      { say: `The host seats guests for you. When a ! pops up over a table, walk up to it and ${touch ? 'tap' : 'press E'} to take their drink orders.`,
        event: 'order', target: () => tableOf(g => G.needsOrder(g)) },
      { say: 'Drinks are poured at the bar — pick them up at DRINK PICKUP.',
        event: 'drinksPicked', target: () => centre(G.plan.bar) },
      { say: 'Take the drinks back. The table you can serve gets outlined.',
        event: 'drinkServed', target: () => tableOf(g => G.carrying.some(c => c.guest === g)) },
      { say: `They're ready to order food — ${touch ? 'tap' : 'press E'} at the table again.`,
        event: 'foodOrder', target: () => tableOf(g => g.state === 'drink_served') },
      { say: 'The cooks are on it (watch for steam on the stove). Collect the dish at FOOD PICKUP — the pass window.',
        event: 'foodPicked', target: () => centre(G.plan.kitchen) },
      { say: 'Serve it while it\'s hot.',
        event: 'foodServed', target: () => tableOf(g => G.carrying.some(c => c.guest === g && c.type === 'food')) },
      { say: 'They eat, then a green $ appears on the table: bring the check. The more patience they have left, the bigger the tip.',
        event: 'check', target: () => tableOf(g => g.state === 'wants_check' || g.state === 'eating') },
      { say: 'When a party leaves, the table needs clearing (the plate icon). Pick up the dishes, then drop them at the dish return by the kitchen door.',
        event: 'dropped', target: () => {
          const t = [...G.dirtyTables][0];
          if (G.carrying.some(c => c.type === 'dirty_dish') || !t) return centre(G.plan.dish);
          return { x: G.tableCenter(t).x * TILE + TILE / 2, y: t.y * TILE - 6 };
        } },
      { say: "That's the job! Each table's marker shows what it needs; the ring around it is the table's patience, and visiting resets it. If a guest orders something they're allergic to, you'll be asked what to do. Earn tips, then spend them on upgrades between days.",
        wait: 9000 },
    ];
    this.onTut = (name) => { this.fired.add(name); };
    scene.events.on('tut', this.onTut);
    this.build();
  }

  build() {
    const s = this.scene;
    this.arrow = s.add.graphics().setDepth(90);
    this.arrow.fillStyle(0xffd24a, 1).lineStyle(2, 0x1b1b22, 1);
    this.arrow.fillTriangle(-11, -16, 11, -16, 0, 0).strokeTriangle(-11, -16, 11, -16, 0, 0);
    this.arrow.fillRect(-4, -30, 8, 15).strokeRect(-4, -30, 8, 15);
    s.worldOnly(this.arrow);

    this.card = s.add.rectangle(0, 0, 10, 10, 0x1f2a3a, 0.94).setOrigin(0.5, 0).setStrokeStyle(2, 0xffd24a).setDepth(1500);
    this.text = s.add.text(0, 0, '', {
      fontFamily: 'system-ui', fontSize: '14px', color: '#f2f4ff', lineSpacing: 3, wordWrap: { width: 400 }
    }).setOrigin(0, 0).setDepth(1501);
    this.counter = s.add.text(0, 0, '', { fontFamily: 'system-ui', fontSize: '11px', color: '#ffd24a', fontStyle: 'bold' }).setDepth(1501);
    this.skip = s.add.text(0, 0, 'Skip tips', {
      fontFamily: 'system-ui', fontSize: '12px', color: '#8fb6ff', backgroundColor: '#2b2b39', padding: { x: 6, y: 3 }
    }).setOrigin(1, 0).setDepth(1501).setInteractive({ useHandCursor: true });
    this.skip.on('pointerup', () => this.finish());
    s.uiOnly(this.card, this.text, this.counter, this.skip);
    this.setVisible(false);
  }

  setVisible(v) {
    for (const o of [this.arrow, this.card, this.text, this.counter, this.skip]) o.setVisible(v);
  }

  start() {
    this.active = true;
    this.i = 0;
    this.fired.clear();
    this.start0 = { x: this.scene.waiter.x, y: this.scene.waiter.y };
    this.show();
  }

  show() {
    const step = this.steps[this.i];
    if (!step) return this.finish();
    this.stepAt = this.scene.time.now;
    this.text.setText(step.say);
    this.counter.setText(`TIP ${this.i + 1} / ${this.steps.length}`);
    this.layout();
    this.setVisible(true);
    this.arrow.setVisible(false);
    if (this.i > 0) Sfx.play('blip');
  }

  layout() {
    const s = this.scene;
    const w = s.scale.width;
    // On touch layouts the ≡ pause button sits top-right; keep clear of it.
    const reserve = w < 900 ? 62 : 0;
    const cw = Math.min(520, w - 20 - reserve);
    const cx = (w - reserve) / 2;
    const top = s.hudBarHeight() * 2 + 8;
    this.text.setWordWrapWidth(cw - 24);
    this.text.setFontSize(w < 500 ? 13 : 14);
    const h = this.text.height + 40;
    this.card.setPosition(cx, top).setSize(cw, h);
    this.card.setDisplaySize(cw, h);
    this.counter.setPosition(cx - cw / 2 + 12, top + 8);
    this.skip.setPosition(cx + cw / 2 - 8, top + 6);
    this.text.setPosition(cx - cw / 2 + 12, top + 26);
  }

  update() {
    if (!this.active) return;
    const step = this.steps[this.i];
    if (!step) return;
    const now = this.scene.time.now;
    const done = (step.event && this.fired.has(step.event)) ||
      (step.done && step.done()) ||
      (step.wait && now - this.stepAt > step.wait);
    // Hold each tip at least a moment, so tips the player already "did"
    // flick past readably rather than all at once.
    if (done && now - this.stepAt > 1200) { this.i++; this.show(); return; }
    const t = step.target?.();
    if (t) {
      this.arrow.setVisible(true);
      this.arrow.setPosition(t.x, t.y - 8 - Math.abs(Math.sin(now / 220)) * 10);
    } else this.arrow.setVisible(false);
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    this.setVisible(false);
    Settings.set({ tutorialDone: true });
  }

  destroy() {
    this.scene.events.off('tut', this.onTut);
  }
}
