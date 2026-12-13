// Takeout at the food truck, mixed into GameScene (see the bottom of Game.js).
//
// At a restaurant with `takeout: true` (the food truck) some parties don't
// sit down: GuestGen marks them `takeout`. They line up at the serving
// window (the pass), the waiter takes the order at the window, the kitchen
// cooks it, and whoever brings it back to the window — the waiter or a
// runner — hands it over. They pay there and then and walk off.
//
// States: 'takeout_line' (queueing; patience drains), then 'ordered_food'
// (waiting at a pickup spot beside the window), then paid and gone.
import { TILE } from '../data/catalog.js';
import { Sfx } from '../core/Sfx.js';

const LINE_MAX = 7;   // spots in the line before it spills sideways

export const TakeoutMixin = {
  initTakeout() {
    this.takeoutLost = 0;
    this.takeoutLine = [];      // guests queueing, front first
    this.takeoutWaiting = [];   // ordered, waiting beside the window
    this.takeoutServed = 0;
    this._takeoutSpots = null;
    this.takeoutLabel?.destroy();
    this.takeoutLabel = null;
    if (!this.restaurant?.takeout || !this.plan.kitchen) return;
    const k = this.plan.kitchen;
    this.takeoutLabel = this.add.text((k.x + 0.5) * TILE, (k.y + 1) * TILE + 30, this.restaurant?.campers ? 'COUNTER' : 'ORDER WINDOW', {
      fontFamily: 'system-ui', fontSize: '10px', fontStyle: 'bold', color: '#1b1b22', backgroundColor: '#ffcf9e', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(58);
    this.worldOnly(this.takeoutLabel);
  },

  /** { line: [tiles], pickup: [tiles] }: the line runs south from the window, pickup spots flank it. */
  takeoutSpots() {
    if (this._takeoutSpots) return this._takeoutSpots;
    const k = this.plan.kitchen;
    const seatTiles = new Set(this.plan.tables.flatMap(t => this.seatsForTable(t)).map(s => `${s.x},${s.y}`));
    const open = (x, y) => x >= 0 && y >= 0 && x < this.cols && y < this.rows && !this.solids[this.idx(x, y)] && !seatTiles.has(`${x},${y}`);
    const line = [];
    for (let y = k.y + 1; line.length < LINE_MAX && y < this.rows; y++) {
      if (!open(k.x, y)) break;
      line.push({ x: k.x, y });
    }
    const inLine = new Set(line.map(p => `${p.x},${p.y}`));
    const pickup = [];
    for (const dy of [1, 2, 3]) for (const dx of [-1, 1, -2, 2]) {
      const x = k.x + dx, y = k.y + dy;
      if (open(x, y) && !inLine.has(`${x},${y}`)) pickup.push({ x, y });
    }
    this._takeoutSpots = { line, pickup };
    return this._takeoutSpots;
  },

  /** spawnParty(): a takeout party joins the line. Returns true if handled. */
  joinTakeout(group) {
    if (!group[0]?.def.takeout || !this.restaurant?.takeout) return false;
    // A full line turns people away: they walk on by (no penalty, but no sale).
    const room = this.takeoutSpots().line.length - this.takeoutLine.length;
    if (room < group.length) {
      const door = this.plan.door || { x: 1, y: 0 };
      for (const g of group) {
        g.state = 'leaving';
        this.clearGuestUI(g);
        this.walkGuestTo(g, door.x, door.y, () => this.removeGuestSprite(g));
      }
      this.takeoutLost = (this.takeoutLost || 0) + group.length;
      this.popText?.(group[0].sprite.x, group[0].sprite.y - 40, 'Line too long', '#ffb3b3');
      return true;
    }
    for (const g of group) {
      g.takeout = true;
      g.drink = null;                 // takeout is one dish, paid at the window
      g.state = 'takeout_line';
      this.takeoutLine.push(g);
    }
    this.reflowTakeout();
    return true;
  },

  reflowTakeout() {
    const { line, pickup } = this.takeoutSpots();
    this.takeoutLine.forEach((g, i) => {
      const spot = line[i] || line[line.length - 1] || this.plan.kitchen;
      if (g.waitSpot?.x === spot.x && g.waitSpot?.y === spot.y) return;
      g.waitSpot = spot;
      g.atFront = false;
      this.walkGuestTo(g, spot.x, spot.y, () => { if (this.takeoutLine[0] === g) g.atFront = true; this.faceActor?.(g, 0, -1); });
    });
    if (this.takeoutLine[0] && this.takeoutLine[0].waitSpot === line[0] && !this.takeoutLine[0].walk) this.takeoutLine[0].atFront = true;
    this.takeoutWaiting.forEach((g, i) => {
      const spot = pickup[i % Math.max(1, pickup.length)] || line[0];
      if (g.pickupSpot?.x === spot.x && g.pickupSpot?.y === spot.y) return;
      g.pickupSpot = spot;
      this.walkGuestTo(g, spot.x, spot.y);
    });
    this.updateTakeoutLabel();
  },

  updateTakeoutLabel() {
    if (!this.takeoutLabel) return;
    const n = this.takeoutLine.length, w = this.takeoutWaiting.length;
    this.takeoutLabel.setText((this.restaurant?.campers ? 'COUNTER' : 'ORDER WINDOW') + (n ? ` · ${n} IN LINE` : '') + (w ? ` · ${w} WAITING` : ''));
    this.takeoutLabel.setBackgroundColor(this.takeoutLine[0]?.atFront ? '#ffe36b' : '#ffcf9e');
  },

  /** Tray items that belong to takeout guests waiting at the window. */
  takeoutOnTray() {
    return this.carrying.filter(c => c.type === 'food' && c.guest?.takeout && this.takeoutWaiting.includes(c.guest));
  },

  /** The window as an interaction: take the next order and/or hand food over. */
  takeoutCandidate() {
    if (!this.restaurant?.takeout) return null;
    const { line, pickup } = this.takeoutSpots();
    if (!line.length) return null;
    const front = this.takeoutLine[0];
    const canOrder = !!(front && front.atFront);
    const hand = this.takeoutOnTray().length;
    const parts = [];
    if (hand) parts.push(`Hand over ${hand} order${hand > 1 ? 's' : ''}`);
    if (canOrder) parts.push(`Take ${front.def.name}'s order`);
    return {
      key: 'window', tiles: [line[0], ...pickup.slice(0, 4)],
      actionable: parts.length > 0, label: parts.join(' + ') || (this.restaurant?.campers ? 'Counter' : 'Order window'),
      run: () => this.takeoutInteract(),
    };
  },

  takeoutInteract() {
    let did = false;
    for (const c of this.takeoutOnTray()) {
      this.carrying.splice(this.carrying.indexOf(c), 1);
      this.handTakeout(c.guest);
      did = true;
    }
    const front = this.takeoutLine[0];
    if (front?.atFront) {
      this.takeoutLine.shift();
      front.state = 'ordered_food';
      front.patience = Math.min(front.maxPatience, front.patience + front.maxPatience * 0.3);
      this.takeoutWaiting.push(front);
      this.startCookPrep(front, front.food);
      // The line moves: everyone behind feels it.
      for (const g of this.takeoutLine) g.patience = Math.min(g.maxPatience, g.patience + g.maxPatience * 0.1);
      this.popText(front.sprite.x, front.sprite.y - 70, this.itemName(front.food), '#ffe9a8');
      Sfx.play('blip');
      did = true;
    }
    if (did) { this.bumpCombo(); this.reflowTakeout(); this.updateHUD(); }
    else Sfx.play('error');
  },

  /** Food reaches a takeout guest: they pay at the window and leave. */
  handTakeout(g) {
    if (!this.takeoutWaiting.includes(g)) return;
    this.takeoutWaiting = this.takeoutWaiting.filter(x => x !== g);
    this.takeoutServed++;
    this.payCheck(g);
    this.reflowTakeout();
  },

  /** A takeout guest gives up: out of the line or the pickup spots. */
  leaveTakeout(g) {
    if (!g.takeout) return;
    this.takeoutLine = this.takeoutLine.filter(x => x !== g);
    this.takeoutWaiting = this.takeoutWaiting.filter(x => x !== g);
    this.reflowTakeout();
  },

  /** Doors close: nobody new joins, but the line still gets served. */
  takeoutStillBusy() { return (this.takeoutLine?.length || 0) + (this.takeoutWaiting?.length || 0) > 0; },
};
