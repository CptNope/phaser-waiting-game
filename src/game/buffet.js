// The hotel breakfast buffet (restaurants with `buffet: true`).
//
// Guests are seated and order drinks as usual. Once their drink arrives they
// get up, walk to a buffet station, take a plate of whatever it holds and
// eat at their table. About a third go back for seconds, leaving the used
// plate on the table. The waiter's jobs here:
//
//   - keep the stations stocked: a station running low makes the kitchen
//     cook a fresh pan, which waits at the pass; carry it to its station
//     (runners do too) and the tray is full again. A guest at an empty
//     station waits there, getting impatient.
//   - clear the used plates (tables with plates tip less).
//   - drinks and checks, as anywhere. Everyone pays the buffet price.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { TILE } from '../data/catalog.js';
import { art } from '../data/art.js';
import { artImage } from '../ui/Widgets.js';
import { Sfx } from '../core/Sfx.js';
import { EAT_MS, PREP_MS } from './shared.js';

export const STATION_MAX = 8;          // portions in a full pan
export const STATION_LOW = 3;          // the kitchen starts a fresh pan at this
export const SECONDS_CHANCE = 0.35;    // go back for more
export const PLATE_TIP = 0.85;         // tip × this while used plates sit on the table

export const BuffetMixin = {
  /** Called from create() before anything paths: the stations are solid counters. */
  initBuffet() {
    this.buffetStations = [];
    this.buffetPlates = new Map();     // table → [plate images]
    this.readyPans = [];               // { station, item } waiting at the pass
    this.buffetServed = 0;
    this.pansRestocked = 0;
    const r = this.restaurant;
    if (!r?.buffet || !r.stations) return;
    for (const st of r.stations) {
      const item = [st.item, ...(st.fallbacks || [])].find(id => this.menuById.has(id));
      if (!item) continue;
      const station = { x: st.x, y: st.y, item, portions: STATION_MAX, pending: false, stand: { x: st.x, y: st.y + 1 } };
      this.solids[this.idx(st.x, st.y)] = true;
      this.buffetStations.push(station);
    }
  },

  /** After the cameras exist (create()): draw the stations. */
  drawBuffet() {
    for (const s of this.buffetStations || []) this.drawStation(s);
  },

  drawStation(s) {
    const x = s.x * TILE, y = s.y * TILE;
    s.parts?.forEach(p => p.destroy());
    const parts = [];
    if (art('venue/buffet-counter')) {
      const ref = artImage(this, 'venue/buffet-counter');
      parts.push(this.add.image(x, y, ref.key, ref.frame).setOrigin(0).setDepth(1.1));
    } else {
      // A steel chafing dish on a white-clothed counter.
      parts.push(this.add.rectangle(x + 2, y + 6, TILE - 4, TILE - 8, 0xf4efe6).setOrigin(0).setStrokeStyle(2, 0x8a7b68).setDepth(1.1));
      parts.push(this.add.rectangle(x + 7, y + 10, TILE - 14, TILE - 22, 0xc9ced6).setOrigin(0).setStrokeStyle(2, 0x6d7480).setDepth(1.12));
    }
    const item = this.menuById.get(s.item);
    if (item && this.textures.exists(item.sheet)) {
      const ic = this.add.image(x + TILE / 2, y + TILE / 2 - 2, item.sheet, item.frame).setDisplaySize(28, 28).setDepth(1.15);
      if (item.tint != null) ic.setTint(item.tint);
      parts.push(ic);
    }
    s.barBg = this.add.rectangle(x + 6, y + TILE - 6, TILE - 12, 5, 0x000000, 0.55).setOrigin(0, 0.5).setDepth(1.2);
    s.bar = this.add.rectangle(x + 6, y + TILE - 6, TILE - 12, 5, 0x9aff9a).setOrigin(0, 0.5).setDepth(1.21);
    s.flag = this.add.text(x + TILE / 2, y - 4, '', { fontFamily: 'system-ui', fontSize: '12px', fontStyle: 'bold', color: '#1b1b22',
      backgroundColor: '#ffcf9e', padding: { x: 4, y: 1 } }).setOrigin(0.5, 1).setDepth(55).setVisible(false);
    parts.push(s.barBg, s.bar, s.flag);
    this.worldOnly(...parts);
    s.parts = parts;
    this.updateStation(s);
  },

  updateStation(s) {
    const f = s.portions / STATION_MAX;
    s.bar.width = Math.max(0, (TILE - 12) * f);
    s.bar.fillColor = s.portions === 0 ? 0xff6c6c : s.portions <= STATION_LOW ? 0xffcf6c : 0x9aff9a;
    const waiting = this.guests.filter(g => g.buffetStation === s && g.state === 'at_buffet').length;
    s.flag.setVisible(s.portions <= STATION_LOW);
    s.flag.setText(s.portions === 0 ? (waiting ? `EMPTY · ${waiting} waiting` : 'EMPTY') : 'LOW');
  },

  /** Once a second: low stations order a fresh pan from the kitchen. */
  tickBuffet() {
    for (const s of this.buffetStations || []) {
      if (s.portions > STATION_LOW || s.pending) continue;
      s.pending = true;
      const ms = PREP_MS * 1.6 * (this.mods.prepMult ?? 1);
      this.time.delayedCall(ms, () => {
        if (!this.shiftActive && !this.doorsClosed) return;
        this.readyPans.push({ station: s, item: s.item });
        this.setPickupLabel?.();
      });
    }
  },

  /** deliverDrinkStage(): at the buffet, a guest with their drink goes for food. */
  goToBuffet(g) {
    g.state = 'buffet_trip';
    g.buffet = true;
    const s = this.pickStation(g);
    if (!s) { g.state = 'drink_served'; return; }
    g.buffetStation = s;
    // Seconds leave the used plate on the table.
    if (g.plateIcon && g.food) {
      const list = this.buffetPlates.get(g.table) || [];
      g.plateIcon.setTint(0xb8b0a4);
      list.push(g.plateIcon);
      this.buffetPlates.set(g.table, list);
      g.plateIcon = null;
    }
    this.time.delayedCall(400 + Math.random() * 900, () => {
      if (!this.guests.includes(g) || g.state !== 'buffet_trip') return;
      this.unposeSeated(g);
      this.walkGuestTo(g, s.stand.x, s.stand.y, () => this.atStation(g));
    });
  },

  /** A station with something they can eat, preferring a stocked one. */
  pickStation(g) {
    const allergies = g.def.allergies || [];
    const safe = this.buffetStations.filter(s => !(this.menuById.get(s.item)?.allergens || []).some(a => allergies.includes(a)));
    const pool = safe.length ? safe : this.buffetStations;
    if (!pool.length) return null;
    const stocked = pool.filter(s => s.portions > 0 && s !== g.buffetStation);
    const from = stocked.length ? stocked : pool;
    return from[Math.floor(Math.random() * from.length)];
  },

  atStation(g) {
    if (!this.guests.includes(g) || (g.state !== 'buffet_trip' && g.state !== 'at_buffet')) return;
    const s = g.buffetStation;
    g.sprite.setTexture(g.idleKey, 1);   // facing up, at the counter
    if (s.portions <= 0) {
      if (g.state !== 'at_buffet') {
        g.state = 'at_buffet';
        g.buffetWaitFrom = this.elapsed;
        if (!this._emptyHinted) { this._emptyHinted = true; this.hint('A buffet station is empty! Pick up the fresh pan at the pass and bring it over.'); }
        this.updateStation(s);
      }
      return;
    }
    s.portions--;
    this.updateStation(s);
    g.food = s.item;
    g.state = 'buffet_trip';
    this.time.delayedCall(700, () => {
      if (!this.guests.includes(g) || g.state !== 'buffet_trip') return;
      this.walkGuestTo(g, g.seat.x, g.seat.y, () => this.backFromBuffet(g));
    });
  },

  backFromBuffet(g) {
    if (!this.guests.includes(g) || g.state !== 'buffet_trip') return;
    this.poseSeated(g);
    g.state = 'eating';
    g.patience = g.maxPatience;
    this.showPlate(g, g.food);
    this.buffetServed++;
    const ms = EAT_MS * (this.mods.eatMult ?? 1) * (g.trips ? 0.7 : 1) * Phaser.Math.FloatBetween(0.75, 1.25);
    g.trips = (g.trips || 0) + 1;
    this.time.delayedCall(ms, () => {
      if (!this.guests.includes(g) || g.state !== 'eating') return;
      if (g.trips < 2 && Math.random() < SECONDS_CHANCE && !this.doorsClosed) this.goToBuffet(g);
      else this.askForCheck(g);
    });
  },

  /** A restocked station serves whoever was waiting at it. */
  restockStation(s) {
    s.portions = STATION_MAX;
    s.pending = false;
    this.pansRestocked++;
    this.updateStation(s);
    for (const g of this.guests.filter(o => o.buffetStation === s && o.state === 'at_buffet')) {
      g.patience = Math.min(g.maxPatience, g.patience + g.maxPatience * 0.2);
      this.atStation(g);
      if (s.portions <= 0) break;
    }
  },

  /** interactionCandidates(): at a buffet the pass hands out pans. */
  panCandidate(k) {
    const room = this.carryCap - this.carrying.length;
    const n = Math.min(room, this.readyPans.length);
    return {
      key: 'kitchen', tiles: [k], actionable: n > 0,
      label: n > 0 ? `Pick up ${n} fresh pan${n > 1 ? 's' : ''}` : (this.readyPans.length ? 'Tray full' : 'No pans ready'),
      run: () => this.pickupPans(),
    };
  },

  pickupPans() {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    const take = this.readyPans.splice(0, room);
    if (!take.length) { Sfx.play('blip'); this.hint('No fresh pans at the pass yet.'); return; }
    for (const p of take) this.carrying.push({ type: 'pan', item: p.item, guest: null, station: p.station });
    Sfx.play('pickup');
    this.bumpCombo();
    this.hint(`Picked up ${take.map(p => this.itemName(p.item)).join(', ')}: take ${take.length > 1 ? 'them' : 'it'} to the buffet.`);
  },

  /** The stations, as interaction candidates (restock when carrying their pan). */
  stationCandidates() {
    return (this.buffetStations || []).map(s => {
      const pan = this.carrying.find(c => c.type === 'pan' && c.station === s);
      const name = this.itemName(s.item);
      return {
        key: 'station', tiles: [s, s.stand], actionable: !!pan,
        label: pan ? `Restock ${name}` : `${name}: ${s.portions}/${STATION_MAX}${s.pending ? ' (pan cooking)' : ''}`,
        run: () => {
          const i = this.carrying.findIndex(c => c.type === 'pan' && c.station === s);
          if (i < 0) { Sfx.play('blip'); this.hint(s.portions <= STATION_LOW ? `${name} is running low: the fresh pan comes out at the pass.` : `${name} is well stocked.`); return; }
          this.carrying.splice(i, 1);
          this.restockStation(s);
          Sfx.play('serve');
          this.bumpCombo();
          this.playFx('burst', (s.x + 0.5) * TILE, (s.y + 0.5) * TILE, 0.6);
          this.hint(`Restocked the ${name}.`);
        },
      };
    });
  },

  /** Takes used plates off a table onto the tray (as dirty dishes). Returns how many. */
  clearTablePlates(t, discard = false) {
    const list = this.buffetPlates?.get(t);
    if (!list?.length) return 0;
    const room = discard ? list.length : this.carryCap - this.carrying.length;
    const n = Math.min(room, list.length);
    for (const im of list.splice(0, n)) {
      im.destroy();
      if (!discard) this.carrying.push({ type: 'dirty_dish', item: 'dirty_dish', guest: null });
    }
    if (!list.length) this.buffetPlates.delete(t);
    if (n && !discard) Sfx.play('dishes');
    return n;
  },

  /** Tables whose guests are all away (at the buffet) but have plates to clear. */
  plateCandidates(byTable) {
    const out = [];
    const room = this.carryCap - this.carrying.length;
    for (const [t, list] of this.buffetPlates || []) {
      if (byTable.has(t) || !list.length) continue;
      out.push({
        key: 'plates', table: t, tiles: this.tableCells(t), actionable: room > 0,
        label: room > 0 ? `Clear ${list.length} plate${list.length > 1 ? 's' : ''}` : 'Tray full',
        run: () => {
          const n = this.clearTablePlates(t);
          if (n) { this.bumpCombo(); this.hint(`Cleared ${n} plate${n > 1 ? 's' : ''}: drop them at the dish return.`); }
        },
      });
    }
    return out;
  },

  /** Runners carry pans too (before food, which a buffet hardly has). */
  dispatchRunnerToPan(runner) {
    const pan = this.readyPans.shift();
    if (!pan) return false;
    const k = this.plan.kitchen;
    runner.state = 'fetching';
    this.walkActorTo(runner, k.x, k.y, () => {
      runner.state = 'delivering';
      runner.fatigue = (runner.fatigue || 0) + (runner.fatigueStep ?? 1);
      if (runner.staffId) this.staffWork[runner.staffId] = (this.staffWork[runner.staffId] || 0) + 1;
      this.setCarry(runner.carryC, [pan.item], runner);
      this.walkActorTo(runner, pan.station.stand.x, pan.station.stand.y, () => {
        this.restockStation(pan.station);
        this.setCarry(runner.carryC, [], runner);
        this.returnRunner(runner);
      }, null, { approach: true });
    }, null, { approach: true });
    return true;
  },

  /** Edge-arrow jobs: empty or low stations, and pans waiting at the pass. */
  buffetJobs() {
    const jobs = [];
    for (const s of this.buffetStations || []) {
      if (s.portions > STATION_LOW) continue;
      jobs.push({ x: (s.x + 0.5) * TILE, y: (s.y + 0.5) * TILE, color: s.portions ? 0xffcf6c : 0xff6c6c, label: '!' });
    }
    const k = this.plan.kitchen;
    if (k && this.readyPans?.length) jobs.push({ x: (k.x + 0.5) * TILE, y: (k.y + 0.5) * TILE, color: 0xffcf9e, label: String(this.readyPans.length) });
    return jobs;
  },
};
