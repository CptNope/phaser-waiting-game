// Delivery orders (career, from day 10, at restaurants with `delivery: true`).
//
// A delivery app pings a few times a shift. Each order is one to three
// dishes plus the extras its note asks for, and a courier due at the door.
//   1. The kitchen cooks the dishes; they wait at the pass for the order.
//   2. At the pass, pack the bag: tick the extras the note asks for, seal it
//      (it goes on your tray).
//   3. Hand the bag to the courier at the door before they give up.
// The app pays the dishes less its cut and rates the order: on time with
// the right extras is five stars, wrong extras and lateness cost stars, a
// courier who leaves empty-handed is one. The career keeps a running app
// rating, which brings more orders.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { Sfx } from '../core/Sfx.js';
import { PREP_MS, besideTile, charDepth, artSprite } from './shared.js';
import { WEATHER } from '../data/weather.js';

export const APP_CUT = 0.85;          // the app keeps 15%
export const COURIER_WAIT_S = 25;     // how long a courier waits at the door
export const EXTRAS = {
  napkins: '🧻 Napkins', cutlery: '🍴 Cutlery', ketchup: '🍅 Ketchup', soy: '🍶 Soy sauce',
  chopsticks: '🥢 Chopsticks', hotsauce: '🌶️ Hot sauce', dressing: '🥗 Extra dressing',
};
const EXTRA_FOR_STATION = { fry: 'ketchup', grill: 'hotsauce', salad: 'dressing', saute: 'cutlery', dessert: 'napkins' };

const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const DeliveryMixin = {
  initDelivery() {
    this.deliveries = [];
    this.deliveryPlan = [];
    this.deliveryStars = [];
    this.deliveryPaid = 0;
    this.couriers = [];
    this.deliveryText?.destroy();
    this.deliveryText = null;
    const c = this.career;
    if (this.mode !== 'career' || !c || c.day < 10 || !this.restaurant?.delivery || !this.plan.door || !this.plan.kitchen) return;
    const rating = c.deliveryRating ?? 4;
    // Bad weather keeps people in: more orders.
    const n = 2 + (c.day >= 16 ? 1 : 0) + (rating >= 4.5 ? 1 : 0) - (rating < 3 ? 1 : 0) + (WEATHER[this.weatherId]?.deliveryBonus || 0);
    const span = this.shiftTime;
    for (let i = 0; i < n; i++) this.deliveryPlan.push(span * (0.12 + 0.6 * (i + this.rand()) / n));
    this.deliveryPlan.sort((a, b) => a - b);
    this.deliveryText = this.add.text(0, 0, '', {
      fontFamily: 'system-ui', fontSize: '12px', color: '#c9f2ff', lineSpacing: 2,
      backgroundColor: 'rgba(20,20,28,0.72)', padding: { x: 8, y: 5 },
    }).setOrigin(1, 0).setDepth(1001).setVisible(false);
    this.uiOnly(this.deliveryText);
    // The app's tablet sits on the counter beside the pass: pack bags there.
    this.deliveryTile = besideTile(this, this.plan.kitchen, [1, -1]) || this.plan.kitchen;
    const t = this.deliveryTile, x = (t.x + 0.5) * TILE, y = (t.y + 0.5) * TILE;
    this.deliveryTablet = artSprite(this, 'service/delivery-tablet', x, y, TILE * 0.8)
      || this.add.text(x, y, '🛵', { fontSize: '22px' }).setOrigin(0.5);
    this.deliveryTablet.setDepth(charDepth(y) + 0.01).setAlpha(0.5);
    this.worldOnly(this.deliveryTablet);
  },

  /** Once a second (from tickShift). */
  tickDelivery() {
    if (!this.deliveryPlan) return;
    while (this.deliveryPlan.length && this.deliveryPlan[0] <= this.elapsed && !this.doorsClosed) {
      this.deliveryPlan.shift();
      this.newDelivery();
    }
    for (const o of this.deliveries) {
      if (o.status === 'done' || o.status === 'failed') continue;
      if (!o.courier && this.elapsed >= o.eta) this.sendCourier(o);
      if (o.courier?.arrived && this.elapsed - o.courier.arrived > COURIER_WAIT_S) this.courierGivesUp(o);
    }
    this.updateDeliveryPanel();
  },

  newDelivery() {
    const mains = this.menuItems.filter(m => m.category === 'food');
    if (!mains.length) return;
    const n = 1 + Math.floor(this.rand() * 3);
    const items = Array.from({ length: n }, () => mains[Math.floor(this.rand() * mains.length)].id);
    // What the note asks for: napkins always, plus what goes with the dishes.
    const want = new Set(['napkins']);
    for (const id of items) {
      const st = this.menuById.get(id)?.station;
      if (this.restaurant?.id === 'sushi') { want.add('soy'); want.add('chopsticks'); }
      else if (EXTRA_FOR_STATION[st] && this.rand() < 0.7) want.add(EXTRA_FOR_STATION[st]);
    }
    const no = 100 + this.deliveries.length + 1;
    const o = { no, items, want: [...want], ready: 0, status: 'cooking', packed: null, eta: this.elapsed + 60 + 12 * n, courier: null };
    this.deliveries.push(o);
    for (let k = 0; k < items.length; k++) {
      const ms = PREP_MS * (this.mods.prepMult ?? 1) * (this.prepSlow || 1) * (0.9 + 0.3 * this.rand());
      this.time.delayedCall(ms, () => {
        if (o.status !== 'cooking') return;
        o.ready++;
        if (o.ready >= o.items.length) { o.status = 'ready'; this.updateDeliveryPanel(); }
      });
    }
    Sfx.play('order');
    if (!this._deliveryHinted) {
      this._deliveryHinted = true;
      this.hint(`🛵 A delivery order! The kitchen cooks it; pack the bag at the pass with the extras the note asks for, then hand it to the courier at the door.`);
    } else this.hint(`🛵 Delivery #${no}: ${items.map(i => this.itemName(i)).join(', ')}. Courier in ${fmt(o.eta - this.elapsed)}.`);
  },

  updateDeliveryPanel() {
    const t = this.deliveryText;
    if (!t) return;
    const open = this.deliveries.filter(o => o.status !== 'done' && o.status !== 'failed');
    this.deliveryTablet?.setAlpha(open.some(o => o.status === 'ready') ? 1 : 0.5);
    t.setVisible(open.length > 0 && this.shiftActive);
    if (!open.length) return;
    const lines = ['DELIVERY'];
    for (const o of open) {
      const what = { cooking: `cooking ${o.ready}/${o.items.length}`, ready: 'ready to pack', packed: 'packed, on your tray' }[o.status] || o.status;
      const who = o.courier?.arrived ? `courier waiting ${fmt(COURIER_WAIT_S - (this.elapsed - o.courier.arrived))}` : `courier in ${fmt(o.eta - this.elapsed)}`;
      lines.push(`#${o.no} ${o.items.length} dish${o.items.length > 1 ? 'es' : ''} · ${what} · ${who}`);
    }
    t.setText(lines.join('\n'));
    // Under the BOOKINGS panel when it shows, else where it would be.
    const b = this.bookText;
    const y = b?.visible ? b.y + b.height + 6 : (b?.y ?? this.hudBarHeight() * 2 + 8);
    t.setPosition(this.scale.width - 8, y);
  },

  /** interactionCandidates(): packing at the pass, handing over at the door. */
  deliveryCandidates() {
    const out = [];
    if (!this.deliveries?.length) return out;
    const k = this.deliveryTile;
    const ready = this.deliveries.find(o => o.status === 'ready');
    if (k && ready) {
      const room = this.carryCap - this.carrying.length;
      out.push({ key: 'pack', tiles: [k], actionable: room > 0, label: room > 0 ? `Pack delivery #${ready.no}` : 'Tray full', run: () => this.openPacking(ready) });
    }
    for (const o of this.deliveries) {
      if (!o.courier?.arrived || o.status === 'done' || o.status === 'failed') continue;
      const spot = o.courier.spot;
      const bag = this.carrying.find(c => c.type === 'bag' && c.order === o);
      out.push({
        key: 'courier', tiles: [spot], actionable: !!bag,
        label: bag ? `Hand over #${o.no}` : `Courier for #${o.no} (${o.status === 'packed' ? 'bag on another tray' : 'not packed yet'})`,
        run: () => this.handOverBag(o),
      });
    }
    return out;
  },

  /** The packing card: tick the extras, then seal the bag. */
  openPacking(o, picked = new Set()) {
    if (o.status !== 'ready') return;
    this.scene.pause();
    const note = o.want.map(w => EXTRAS[w].split(' ').slice(1).join(' ').toLowerCase()).join(', ');
    this.scene.launch('Overlay', {
      resume: 'Game', kind: 'packing', title: `Pack delivery #${o.no}`,
      body: `${o.items.map(i => this.itemName(i)).join(', ')}\n\nThe note says: “please add ${note}.”`,
      buttons: [
        { label: `Seal the bag (${picked.size} extra${picked.size === 1 ? '' : 's'})`, value: '__seal', primary: true },
        ...Object.entries(EXTRAS).map(([id, label]) => ({ label: `${picked.has(id) ? '☑' : '☐'}  ${label}`, value: id })),
      ],
      escValue: '__cancel',
      onChoose: (v) => {
        if (v === '__cancel') return;
        if (v === '__seal') { this.sealBag(o, picked); return; }
        if (picked.has(v)) picked.delete(v); else picked.add(v);
        this.openPacking(o, picked);
      },
    });
  },

  sealBag(o, picked) {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    const missing = o.want.filter(w => !picked.has(w)).length;
    const extra = [...picked].filter(w => !o.want.includes(w)).length;
    o.packed = { missing, extra };
    o.status = 'packed';
    this.carrying.push({ type: 'bag', item: o.items[0], guest: null, order: o });
    Sfx.play('pickup');
    this.bumpCombo();
    this.hint(missing || extra ? `Bag #${o.no} sealed. (Did you check the note?) Take it to the courier at the door.` : `Bag #${o.no} sealed with everything it needs. Take it to the courier at the door.`);
    this.updateDeliveryPanel();
  },

  sendCourier(o) {
    const door = this.plan.door;
    const spot = this.courierSpot();
    const actor = this.makeStaffActor('Courier', 'Diego', `🛵 #${o.no}`, '#c9f2ff', door);
    o.courier = { actor, spot, arrived: null };
    this.couriers.push(actor);
    this.walkActorTo(actor, spot.x, spot.y, () => {
      if (o.status === 'done' || o.status === 'failed') return;
      o.courier.arrived = this.elapsed;
      this.popText((spot.x + 0.5) * TILE, spot.y * TILE - 30, `Courier for #${o.no}`, '#c9f2ff');
      Sfx.play('bell');
    });
  },

  /** A free floor tile just inside the door, out of the host's line. */
  courierSpot() {
    const d = this.plan.door;
    const free = (x, y) => x >= 0 && y >= 0 && x < this.cols && y < this.rows && !this.solids[this.idx(x, y)] && !this.tableAt(x, y);
    const taken = new Set((this.deliveries || []).filter(o => o.courier && o.status !== 'done' && o.status !== 'failed').map(o => `${o.courier.spot.x},${o.courier.spot.y}`));
    for (const [dx, dy] of [[-1, -1], [1, -1], [-2, -1], [2, -1], [-1, -2], [1, -2], [0, -2]]) {
      const x = d.x + dx, y = d.y + dy;
      if (free(x, y) && !taken.has(`${x},${y}`)) return { x, y };
    }
    return { x: d.x, y: d.y - 1 };
  },

  handOverBag(o) {
    const i = this.carrying.findIndex(c => c.type === 'bag' && c.order === o);
    if (i < 0) { Sfx.play('blip'); this.hint(o.status === 'ready' ? `Pack #${o.no} at the pass first.` : `#${o.no} is still cooking.`); return; }
    this.carrying.splice(i, 1);
    const waited = this.elapsed - (o.courier.arrived ?? this.elapsed);
    let stars = 5 - (o.packed.missing ? 1 + o.packed.missing * 0.5 : 0) - (o.packed.extra ? 0.5 : 0) - (waited > 12 ? 1 : waited > 5 ? 0.5 : 0);
    stars = Math.max(1, Math.round(stars * 2) / 2);
    const pay = Math.round(o.items.reduce((n, id) => n + this.itemPrice(id), 0) * APP_CUT);
    this.addMoney(pay);
    this.deliveryPaid += pay;
    this.deliveryStars.push(stars);
    o.status = 'done';
    Sfx.play('cash');
    this.bumpCombo();
    this.popText(o.courier.actor.sprite.x, o.courier.actor.sprite.y - 70, `+$${pay}  ${'★'.repeat(Math.floor(stars))}${stars % 1 ? '½' : ''}`, '#ffe9a8');
    this.courierLeaves(o);
    this.updateDeliveryPanel();
  },

  courierGivesUp(o) {
    o.status = 'failed';
    this.deliveryStars.push(1);
    const i = this.carrying.findIndex(c => c.type === 'bag' && c.order === o);
    if (i >= 0) this.carrying.splice(i, 1);
    Sfx.play('error');
    this.popText(o.courier.actor.sprite.x, o.courier.actor.sprite.y - 70, `#${o.no} cancelled ★`, '#ffb3b3');
    this.courierLeaves(o);
    this.updateDeliveryPanel();
  },

  courierLeaves(o) {
    const a = o.courier?.actor;
    if (!a) return;
    const d = this.plan.door;
    this.walkActorTo(a, d.x, d.y, () => {
      this.couriers = this.couriers.filter(x => x !== a);
      a.sprite.destroy(); a.badge.destroy(); a.carryC?.destroy?.();
    });
  },

  /** Last call: the app stops taking orders; ones not yet handed over are dropped (no rating). */
  closeDelivery() {
    for (const o of this.deliveries || []) {
      if (o.status === 'done' || o.status === 'failed') continue;
      if (o.courier?.arrived && o.status === 'packed') continue;   // the bag's ready and they're here: let them have it
      o.status = 'failed';
      o.cancelled = true;
      const i = this.carrying.findIndex(c => c.type === 'bag' && c.order === o);
      if (i >= 0) this.carrying.splice(i, 1);
      if (o.courier) this.courierLeaves(o);
    }
    this.deliveryPlan = [];
    this.updateDeliveryPanel();
  },

  /** At the end of a career day: the app rating moves toward today's stars. */
  deliveryDay() {
    if (!this.deliveryStars?.length) return null;
    const avg = this.deliveryStars.reduce((a, b) => a + b, 0) / this.deliveryStars.length;
    const c = this.career;
    c.deliveryRating = Math.round(((c.deliveryRating ?? 4) * 0.7 + avg * 0.3) * 10) / 10;
    return { done: this.deliveries.filter(o => o.status === 'done').length, total: this.deliveries.filter(o => !o.cancelled).length, avg, paid: this.deliveryPaid, rating: c.deliveryRating };
  },
};

