// What makes a shift different: surprises, the inspector, combos, kids' spills, specials and themed decor.
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE, charKeys, IDLE_FRAME_DOWN } from '../data/catalog.js';
import { art } from '../data/art.js';
import { artImage } from '../ui/Widgets.js';
import { SEASONAL_ITEMS } from '../data/calendar.js';
import { generateDay } from '../core/GuestGen.js';
import { Sfx } from '../core/Sfx.js';
import { resolveCharacterKeys, CHAR_ORIGIN_Y, COMBO_WINDOW_S, COMBO_MAX, charDepth, INTERACTABLE_STATES } from './shared.js';

export const EventsMixin = {
  /**
   * Personality touches, ticked per guest: kids spill, dates make eyes at
   * each other, and the critic scribbles in a notebook.
   */
  updateQuirks(g, dt) {
    if (!g.seat || g.table?.isBar || !INTERACTABLE_STATES.has(g.state)) return;
    if (g.kid && !g.spilled && !this.spills.has(g.table) && Math.random() < dt / 40) {
      g.spilled = true;
      this.makeSpill(g);
      for (const o of g.group || []) o.sawSpill = true;
    }
    if (g.kind !== 'date' && g.kind !== 'critic') return;
    g.quirkT -= dt;
    if (g.quirkT > 0) return;
    g.quirkT = 7 + Math.random() * 6;
    if (g.kind === 'date' && g.state === 'eating') this.popEmote(g.sprite, 'happy');
    if (g.kind === 'critic') {
      if (art('emotes/critic')) this.popEmote(g.sprite, 'critic');
      else this.popText(g.sprite.x + 14, g.sprite.y - 70, '✎', '#e6e6f0');
    }
  },

  /** A kid knocks a drink over: a puddle by their seat until someone mops it. */
  /** The mop bucket shows up for a moment while someone cleans a spill. */
  showMopBucket(spill) {
    const bucket = artImage(this, 'service/mop-bucket');
    if (!bucket) return;
    const b = this.add.image(spill.x + 20, spill.y + 8, bucket.key).setOrigin(0.5, 1).setDepth(charDepth(spill.y) + 0.001);
    this.worldOnly(b);
    this.tweens.add({ targets: b, alpha: 0, delay: 700, duration: 300, onComplete: () => b.destroy() });
  },

  makeSpill(g) {
    // Guests above or below the table sit on a chair that would hide a puddle
    // under it, so theirs lands on the floor beside the chair, on the outside.
    let off = { left: [-0.75, 0.3], right: [0.75, 0.3] }[g.seat.side];
    if (!off) {
      const t = g.table;
      const outerLeft = t ? g.seat.x - t.x < (t.w || 1) / 2 : true;
      off = [outerLeft ? -0.6 : 0.6, g.seat.side === 'top' ? 0.25 : 0.35];
    }
    const x = (g.seat.x + 0.5 + off[0]) * TILE, y = (g.seat.y + 0.5 + off[1]) * TILE;
    const ref = art('service/spill');
    let spr;
    if (ref) {
      spr = this.add.image(x, y, ref.sheet, ref.frame).setDisplaySize(TILE, TILE);
    } else {
      spr = this.add.container(x, y, [
        this.add.ellipse(0, 0, 34, 18, 0x7fc8ff, 0.75).setStrokeStyle(2, 0x3f7fb8),
        this.add.ellipse(-6, -3, 10, 4, 0xffffff, 0.7),
      ]);
    }
    spr.setDepth(2.5);
    this.worldOnly(spr);
    this.spills.set(g.table, spr);
    Sfx.play('alert');
    this.popText(g.sprite.x, g.sprite.y - 70, 'Oops!', '#a8e6ff');
    this.hint(`${g.def.name} spilled a drink: mop it up before the table gets restless.`);
  },

  specialHint() {
    if (!this.special) return '';
    const seasonal = SEASONAL_ITEMS[this.special];
    return ` Today's special: ${this.itemName(this.special)}${seasonal ? ' (seasonal)' : ''}. About a third of guests will order it.`;
  },

  /**
   * Today's special: the first of the theme's picks that's on the menu
   * (seasonal dishes first, everyday stand-ins after), or from day 6 of a
   * career a "chef's special" main that changes each day.
   */
  pickSpecial() {
    const want = this.theme?.special || [];
    const hit = want.find(id => this.menuById.has(id));
    if (hit) return hit;
    const day = this.mode === 'career' ? this.career?.day : this.mode === 'daily' || this.mode === 'scenario' ? 6 : 0;
    if (!day || day < 6) return null;
    // In season, the chef cooks the season's dishes.
    const inSeason = this.menuItems.filter(m => m.category === 'food' && SEASONAL_ITEMS[m.id] && SEASONAL_ITEMS[m.id] === this.dayCfg?.season);
    const mains = inSeason.length ? inSeason : this.menuItems.filter(m => m.category === 'food' && m.station !== 'dessert');
    if (!mains.length) return null;
    const key = this.mode === 'daily' ? this.dailyKey : this.mode === 'scenario' ? this.scenario.id : null;
    const seed = key ? [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) : day * 2654435761;
    return mains[Math.abs(seed) % mains.length].id;
  },

  /** Another productive action: the combo grows if it came soon enough. */
  bumpCombo() {
    this.combo = this.comboT > 0 ? this.combo + 1 : 1;
    this.comboT = COMBO_WINDOW_S;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo === 5 || this.combo === COMBO_MAX) {
      Sfx.play('fanfare');
      this.popText(this.waiter.x, this.waiter.y - 90, `Combo ${this.combo}!`, '#ff9ad5');
    }
  },

  breakCombo() {
    if (this.combo >= 3) this.popText(this.waiter.x, this.waiter.y - 90, 'Combo broken', '#8f8fa8');
    this.combo = 0;
    this.comboT = 0;
  },

  updateCombo(dt) {
    if (this.comboT <= 0) return;
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
  },

  /** Career, from day 3: a surprise or two in the middle of the shift. */
  planShiftEvents() {
    const bigTable = Math.max(0, ...this.plan.tables.filter(t => !t.isBar).map(t => this.seatsForTable(t).length));
    // A themed day's own events (a booked banquet, the inspector) always happen.
    const forced = (this.theme?.force || []).filter(t => t !== 'walkIn' || bigTable >= 6);
    const n = Math.max(this.dayCfg?.events || 0, forced.length);
    if (!n) return;
    const pool = ['eightySix', 'inspector', 'backup'];
    if (bigTable >= 6) pool.push('walkIn');
    const rand = this.rand || Math.random;
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const types = [...forced, ...pool.filter(t => !forced.includes(t))];
    const len = this.dayCfg.shiftLength;
    this.shiftEvents = types.slice(0, n)
      .map((type, i) => ({ type, at: len * (0.25 + 0.45 * ((i + rand()) / n)) }))
      .sort((a, b) => a.at - b.at);
  },

  runShiftEvent(type) {
    Sfx.play('alert');
    if (type === 'eightySix') {
      const mains = this.menuItems.filter(m => m.category === 'food' && m.station !== 'dessert');
      const popular = this.guests.map(g => g.food).filter(id => mains.some(m => m.id === id));
      const pick = popular[0] || mains[Math.floor(Math.random() * mains.length)]?.id;
      if (!pick) return;
      this.outOf = pick;
      this.eventsSeen.push(`out of ${this.itemName(pick)}`);
      this.announce(`The kitchen is out of ${this.itemName(pick)}! Guests who want it will pick something else.`);
    } else if (type === 'backup') {
      this.prepSlow = 1.6;
      this.eventsSeen.push('kitchen backup');
      this.announce('A cook dropped a tray: the kitchen is slow for 30 seconds.');
      this.time.delayedCall(30000, () => { this.prepSlow = 1; if (this.shiftActive) this.hint('The kitchen has caught up.'); });
    } else if (type === 'walkIn') {
      const big = Math.max(...this.plan.tables.filter(t => !t.isBar).map(t => this.seatsForTable(t).length));
      const size = Math.min(8, big);
      const [p] = generateDay({ ...this.dayCfg, parties: 1, forceSize: size, barShare: 0, critic: false,
        regulars: [], personalities: false, tutorial: false }, this.menuItems, [], Date.now());
      p.party.forEach((d, i) => { d.id = `walkin_${i}`; });
      this.schedule.unshift({ at: this.elapsed, party: p.party });
      this.eventsSeen.push(`walk-in party of ${size}`);
      this.announce(this.theme?.force?.includes('walkIn')
        ? `${this.theme.icon}  Your booked party of ${size} has arrived!`
        : `A party of ${size} just walked in without a reservation!`);
    } else if (type === 'inspector') {
      this.startInspection();
    }
  },

  /** A guest whose dish is off the menu today picks another (a bit put out). */
  reorderOutOf(g) {
    const safe = this.menuItems.filter(m => m.category === 'food' && m.station !== 'dessert' && m.id !== this.outOf &&
      !(m.allergens || []).some(a => g.allergies.includes(a)));
    if (!safe.length) return;
    const was = this.itemName(g.food);
    g.food = safe[Math.floor(Math.random() * safe.length)].id;
    g.request = null;
    g.patience = Math.max(1, g.patience - g.maxPatience * 0.15);
    this.popText(g.sprite.x, g.sprite.y - 100, `No ${was}? I'll have the ${this.itemName(g.food)}.`, '#ffcf9e');
  },

  /**
   * The health inspector walks the dining room for a while. Dirty tables and
   * spills when they leave cost a fine; a spotless room earns a bonus.
   */
  startInspection() {
    const tables = this.plan.tables.filter(t => !t.isBar);
    if (!tables.length) return;
    const cx = tables.reduce((n, t) => n + this.tableCenter(t).x, 0) / tables.length;
    const cy = tables.reduce((n, t) => n + this.tableCenter(t).y, 0) / tables.length;
    const spot = this.nearestWalkable(Math.round(cx), Math.round(cy));
    const door = this.plan.door || { x: 1, y: 0 };
    // The inspector's own look once drawn; a guest in a suit until then.
    const keys = this.textures.exists(charKeys('Inspector').idle) ? charKeys('Inspector') : resolveCharacterKeys(this, { charName: 'Mr_Okafor' });
    const sprite = this.add.image(door.x * TILE + TILE / 2, door.y * TILE + TILE / 2, keys.idle, IDLE_FRAME_DOWN)
      .setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(10);
    const badge = this.add.text(sprite.x, sprite.y - 78, 'INSPECTOR', {
      fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#1b1b22', backgroundColor: '#ffcf9e', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(sprite, badge);
    this.inspector = { sprite, badge, idleKey: keys.idle, runKey: keys.run, state: 'inspecting', walkMs: 150 };
    this.announce('The health inspector is here! Keep tables bussed and floors clean until they leave.');
    this.walkActorTo(this.inspector, spot.x, spot.y, () => {
      this.time.delayedCall(18000, () => {
        if (!this.inspector) return;
        const mess = this.dirtyTables.size + this.spills.size;
        const grade = mess === 0 ? 'A' : mess <= 2 ? 'B' : 'C';
        const money = { A: 15, B: 0, C: -20 }[grade];
        this.inspection = grade;
        this.addMoney(money);
        this.eventsSeen.push(`inspection grade ${grade}`);
        this.popText(sprite.x, sprite.y - 100, `Grade ${grade}${money ? `  ${money > 0 ? '+' : '-'}$${Math.abs(money)}` : ''}`,
          grade === 'A' ? '#9aff9a' : grade === 'B' ? '#ffe9a8' : '#ff8a8a');
        Sfx.play(grade === 'C' ? 'angry' : 'cash');
        this.hint(grade === 'A' ? 'Spotless! The inspector gave you an A.'
          : `Inspection grade ${grade}: ${mess} dirty table${mess === 1 ? '' : 's'} or spill${mess === 1 ? '' : 's'}.`);
        this.walkActorTo(this.inspector, door.x, door.y, () => {
          sprite.destroy(); badge.destroy();
          this.inspector = null;
        });
      });
    });
  },

  /**
   * A themed day's decorations (heart garland, pumpkins, a wreath), once
   * drawn: placed on the dining room's wall and corners, purely for show.
   */
  placeThemeDecor() {
    const name = this.theme?.decor;
    const ref = name && artImage(this, name);
    if (!ref) return;
    const spots = {
      'service/heart-garland': [[8, 9], [1, 9]],
      'service/holiday-wreath': [[8, 9], [2, 9], [13, 9]],
      'service/pumpkin': [[1, 10], [24, 10], [12, 20]],
      'service/red-lanterns': [[2, 9], [8, 9], [13, 9]],
      'service/patio-planter': [[1, 10], [24, 10], [12, 20]],
      'service/restaurant-week-sign': [[1, 10]],
      'service/shamrock-garland': [[8, 9], [2, 9], [13, 9]],
      'service/papel-picado': [[2, 9], [8, 9], [13, 9]],
      'service/bunting': [[2, 9], [8, 9], [13, 9]],
      'service/autumn-garland': [[8, 9], [2, 9], [13, 9]],
      'service/diyas': [[1, 10], [24, 10], [12, 20]],
    }[name] || [];
    for (const [x, y] of spots) {
      if (x >= this.cols || y >= this.rows) continue;
      const im = this.add.image(x * TILE, y * TILE, ref.key, ref.frame).setOrigin(0).setDepth(y === 9 ? 1.2 : charDepth((y + 1) * TILE) - 0.01);
      this.worldOnly(im);
    }
  },

  /** A big banner across the top of the screen for a few seconds. */
  announce(msg) {
    this._banner?.destroy();
    const y = this.hudBarHeight() * 2 + 40;
    const t = this.add.text(this.scale.width / 2, y, msg, {
      fontFamily: 'system-ui', fontSize: '17px', fontStyle: 'bold', color: '#1b1b22',
      backgroundColor: '#ffd24a', padding: { x: 14, y: 8 }, align: 'center',
      wordWrap: { width: Math.min(620, this.scale.width - 40) }
    }).setOrigin(0.5).setDepth(1600);
    this.uiOnly(t);
    this._banner = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 4200, duration: 600, onComplete: () => t.destroy() });
  },
};
