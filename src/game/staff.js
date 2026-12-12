// Staff on the floor: host, bartender, cooks, food runners, bussers, the manager.
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE, charKeys, IDLE_FRAMES, IDLE_FRAME_DOWN, STATION_KEYS } from '../data/catalog.js';
import { DEFAULT_NPCS } from '../data/defaults.js';
import { runnerTuning, staffIn } from '../data/staff.js';
import { weekdayOf } from '../data/calendar.js';
import { Sfx } from '../core/Sfx.js';
import { resolveCharacterKeys, CHAR_ORIGIN_Y, charDepth, PATIENCE_STATES, INTERACTABLE_STATES } from './shared.js';

export const StaffMixin = {
  /** Looks up an NPC def in the current roster, falling back to the shipped default for that role. */
  findNpc(pred) {
    return this.npcDefs.find(pred) || DEFAULT_NPCS.find(pred);
  },

  /**
   * The host is an NPC who works the front of house on their own: they collect
   * the party at the head of the queue, walk them to a table and seat them.
   * They idle on the walkable tile beside the host stand.
   */
  spawnHost() {
    const stand = this.plan.host;
    if (!stand) { this.host = null; return; }
    // Stand beside the podium, but not on a tile the queue wants to use —
    // otherwise the host and the first guest in line overlap.
    const queue = this.waitingSpots();
    const near = this.tilesNear(stand, 6);
    const postTile = near.find(t => !queue.some(q => q.x === t.x && q.y === t.y))
      || near[0] || stand;
    const hostDef = this.findNpc(n => n.kind === 'host');
    const keys = this.staffKeys(hostDef);
    this.host = {
      post: postTile,
      state: 'idle',        // idle | fetching | escorting | returning
      party: null,
      table: null,
      idleKey: keys.idle,
      runKey: keys.run,
      sprite: this.add.image(
        postTile.x * TILE + TILE / 2, postTile.y * TILE + TILE / 2,
        keys.idle, IDLE_FRAME_DOWN
      ).setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(10)
    };
    this.worldOnly(this.host.sprite);

    // A small badge so the host reads as staff rather than another guest.
    this.host.badge = this.add.text(this.host.sprite.x, this.host.sprite.y - 78, hostDef.badge, {
      fontFamily: 'system-ui', fontSize: '10px', fontStyle: 'bold',
      color: '#1b1b22', backgroundColor: '#ffe9a8', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(this.host.badge);
  },

  /**
   * The bartender works the bar on foot (see updateBartender) and doubles as
   * the drink "kitchen" for dine-in orders: taking a dine-in drink order
   * queues it on `readyDrinks` for pickup at `this.plan.bar`, which stays a
   * fixed location whether or not the bartender is standing there.
   */
  spawnBartender() {
    const post = this.plan.bar;
    if (!post) { this.bartender = null; return; }
    const bartenderDef = this.findNpc(n => n.kind === 'bartender');
    const keys = this.staffKeys(bartenderDef);
    const sprite = this.add.image(
      post.x * TILE + TILE / 2, post.y * TILE + TILE / 2,
      keys.idle, IDLE_FRAME_DOWN
    ).setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(10);
    this.worldOnly(sprite);

    const badge = this.add.text(sprite.x, sprite.y - 78, bartenderDef.badge, {
      fontFamily: 'system-ui', fontSize: '10px', fontStyle: 'bold',
      color: '#1b1b22', backgroundColor: '#a8e6ff', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(badge);

    // Stand-in label until a dedicated pickup-counter sprite is chosen.
    // Deliberately NOT stored on the bartender object: `badge` follows the
    // sprite around (it names the NPC), but this one marks the pickup spot
    // and must stay at the bar when the bartender walks off to serve.
    const pickupLabel = this.add.text(sprite.x, sprite.y + 16, 'DRINK PICKUP', {
      fontFamily: 'system-ui', fontSize: '8px', fontStyle: 'bold',
      color: '#1b1b22', backgroundColor: '#a8e6ff', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(pickupLabel);
    this.drinkPickupLabel = pickupLabel;

    this.bartender = { sprite, badge, idleKey: keys.idle, runKey: keys.run, post, state: 'idle' };
    this.addCarrying(this.bartender, keys);
  },

  /**
   * One static NPC per station, same decorative/no-AI model as the
   * bartender: taking a food order starts a prep timer (startCookPrep)
   * rather than the cook actually "doing" anything visible.
   */
  spawnCooks() {
    this.cooks = {};
    for (const { key: stationKey } of STATION_KEYS) {
      const post = this.plan.stations?.[stationKey] || this.plan.kitchen;
      if (!post) continue;
      const cookDef = this.findNpc(n => n.kind === 'cook' && n.stationKey === stationKey);
      const keys = this.staffKeys(cookDef);
      const sprite = this.add.image(
        post.x * TILE + TILE / 2, post.y * TILE + TILE / 2,
        keys.idle, IDLE_FRAMES[this.facingToward(post)]
      ).setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(10);
      this.worldOnly(sprite);

      const badge = this.add.text(sprite.x, sprite.y - 78, cookDef.badge, {
        fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold',
        color: '#1b1b22', backgroundColor: '#ffcf9e', padding: { x: 3, y: 1 }
      }).setOrigin(0.5).setDepth(52);
      this.worldOnly(badge);

      this.cooks[stationKey] = { post, sprite, badge };
    }
  },

  /**
   * Food runners are the only kitchen NPCs that actually walk — they reuse
   * walkActorTo exactly like the host does. Idle at their post until
   * updateFoodRunners() dispatches them to fetch a ready dish.
   */
  spawnFoodRunners() {
    // Career: the runners you've hired (data/staff.js), one per paid
    // position. Free Shift and the Daily Challenge get generic ones.
    this.staffWork = {};
    const hired = this.career ? staffIn(this.career, 'runner').slice(0, this.mods.runners) : null;
    const count = hired ? hired.length : this.mods.runners;
    this.foodRunners = [0, 1].slice(0, count).map((i) => {
      const post = this.plan.runnerPosts?.[i] || this.plan.kitchen || { x: 0, y: 0 };
      const member = hired?.[i];
      const npc = this.findNpc(n => n.kind === 'runner' && n.slot === i);
      const runnerDef = member
        ? { ...npc, charName: member.look, appearance: { mode: 'preset', charName: member.look }, badge: member.name.toUpperCase() }
        : npc;
      const keys = this.staffKeys(runnerDef);
      const sprite = this.add.image(
        post.x * TILE + TILE / 2, post.y * TILE + TILE / 2,
        keys.idle, IDLE_FRAME_DOWN
      ).setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(10);
      this.worldOnly(sprite);

      const badge = this.add.text(sprite.x, sprite.y - 78, runnerDef.badge, {
        fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold',
        color: '#1b1b22', backgroundColor: '#c9f2a0', padding: { x: 3, y: 1 }
      }).setOrigin(0.5).setDepth(52);
      this.worldOnly(badge);

      const runner = { sprite, badge, idleKey: keys.idle, runKey: keys.run, post, state: 'idle', fatigue: 0 };
      if (member) {
        const t = runnerTuning(member, { weekday: this.career ? weekdayOf(this.career.day) : '' });
        Object.assign(runner, { staffId: member.id, walkMs: t.walkMs, sendBackChance: t.sendBackChance, fatigueStep: t.fatiguePerDelivery, quirk: t.quirk });
        badge.setText(`${member.name.toUpperCase()}${member.morale < 35 ? ' · low' : ''}`);
      } else if (this.dayCfg?.staffTraits) {
        // Each shift a runner is either fast (but delivers whatever the
        // kitchen hands them) or careful (slower, and sends wrong dishes back).
        runner.trait = Math.random() < 0.5 ? 'fast' : 'careful';
        runner.walkMs = runner.trait === 'fast' ? 85 : 125;
        runner.sendBackChance = runner.trait === 'careful' ? 1 : 0;
        badge.setText(`${runnerDef.badge} · ${runner.trait}`);
      }
      this.addCarrying(runner, keys);
      return runner;
    });
  },

  /**
   * Host state machine, ticked every frame. Only starts a new escort when
   * idle, so a party is never handed off mid-walk.
   */
  updateHost() {
    const h = this.host;
    if (!h || h.state !== 'idle') return;
    if (this.waitingGroups.length === 0) return;

    // The player's pick first, then bookings, then first come first served;
    // a big party that doesn't fit yet no longer holds up a smaller one.
    let party = null, table = null;
    for (const p of this.hostOrder()) {
      table = this.tableForParty(p);
      if (table) { party = p; break; }
    }
    if (!party) return;   // full house — try again next tick
    if (party === this.hostPriority) this.hostPriority = null;

    this.waitingGroups.splice(this.waitingGroups.indexOf(party), 1);
    h.state = 'fetching';
    h.party = party;
    h.table = table;
    for (const g of party) g.state = 'being_escorted';

    // Walk to the head of the party, then lead them to their table.
    const lead = party[0];
    const meet = lead.waitSpot || h.post;
    this.walkActorTo(h, meet.x, meet.y, () => this.hostEscortToTable());
  },

  /** Host leads the party to the table, guests trailing one tile behind. */
  hostEscortToTable() {
    const h = this.host;
    if (!h.party) { h.state = 'idle'; return; }
    h.state = 'escorting';

    const seats = this.findFreeSeatsForTable(h.table, h.party.length);
    const dest = seats[0] || this.tilesNear(this.tableCenter(h.table), 1)[0];
    if (!dest) { this.releaseParty(); return; }

    let arrived = 0;
    const everyone = h.party.length + 1;   // the party and the host (h.party may be cleared meanwhile)
    const done = () => {
      if (++arrived < everyone) return;
      this.hostReturnToPost();
    };

    // Claim the seats first, so the host's own stopping spot (beside the
    // first seat, not on it) never lands on a chair a guest is heading for.
    h.party.forEach((g, i) => {
      if (!seats[i]) return;
      g.seat = seats[i];
      g.table = h.table;
      g.state = 'walking_to_seat';
      if (g.patienceBar) {
        g.patienceBar.destroy(); g.patienceFill.destroy();
        g.patienceBar = null; g.patienceFill = null;
      }
    });
    this.walkActorTo(h, dest.x, dest.y, done, 110, { approach: true });
    // Guests peel off to their own seats as the host leads the way.
    h.party.forEach((g, i) => {
      const seat = seats[i];
      if (!seat) { done(); return; }
      // Stagger departures slightly so the party reads as a group in motion.
      this.time.delayedCall(120 * i, () => {
        this.walkGuestTo(g, seat.x, seat.y, () => { this.onGuestSeated(g); done(); });
      });
    });
    this.hint(`Host is seating a party of ${h.party.length}.`);
  },

  hostReturnToPost() {
    const h = this.host;
    h.party = null;
    h.table = null;
    h.state = 'returning';
    this.walkActorTo(h, h.post.x, h.post.y, () => { h.state = 'idle'; });
  },

  /** Puts a party back at the front of the queue if an escort falls through. */
  releaseParty() {
    const h = this.host;
    if (h.party) {
      for (const g of h.party) g.state = 'waiting';
      this.waitingGroups.unshift(h.party);
      this.reflowWaitingQueue();
    }
    h.party = null;
    h.table = null;
    h.state = 'idle';
  },

  /**
   * Dispatches every idle runner each tick: food delivery first (guest-
   * facing, time-sensitive), bussing a dirty table if there's no food
   * waiting. Same shape as updateBarWaiting()/updateHost() — a per-tick
   * check over small shared queues — and, since the player can claim from
   * the same queues via interact(), whoever calls shift()/clearTableDirty()
   * first simply claims the entry; there's no separate conflict handling
   * needed. State is re-checked at every async boundary so a guest who left
   * angry mid-flight is dropped cleanly instead of crashing.
   */
  updateFoodRunners() {
    for (const runner of this.foodRunners) {
      if (runner.state !== 'idle') continue;
      // A breather at their post wears off the fatigue (one step per 6 s).
      if (runner.fatigue > 0 && this.elapsed - (runner.restAt ?? 0) > 6) {
        runner.fatigue--;
        runner.restAt = this.elapsed;
      }
      runner.badge.setBackgroundColor(runner.fatigue >= 5 ? '#ffcf9e' : '#c9f2a0');
      if (this.readyPans?.length && this.dispatchRunnerToPan(runner)) continue;
      if (this.readyFood.length > 0) this.dispatchRunnerToFood(runner);
      else if (this.dirtyTables.size > 0 && !this.bussers?.length) this.dispatchRunnerToBus(runner);   // bussers handle it when on shift
    }
  },

  dispatchRunnerToFood(runner) {
    const order = this.readyFood.shift();
    const g = order.guest;
    if (g.state !== 'ordered_food' || !this.guests.includes(g)) return; // drop stale order, runner stays idle

    runner.state = 'fetching';
    this.walkActorTo(runner, order.stationPost.x, order.stationPost.y, () => {
      if (g.state !== 'ordered_food' || !this.guests.includes(g) || (!g.seat && !g.takeout)) {
        this.returnRunner(runner);
        return;
      }
      if (order.wrong && Math.random() < (runner.sendBackChance ?? 0)) {
        this.popText(runner.sprite.x, runner.sprite.y - 60, 'Sent back', '#ffcf9e');
        this.remakeDish(order);
        this.returnRunner(runner);
        return;
      }
      if (runner.quirk === 'clumsy' && Math.random() < 0.06) {
        // Clumsy: the plate hits the floor and the kitchen makes it again.
        this.popText(runner.sprite.x, runner.sprite.y - 60, 'Oops! Dropped it', '#ffcf9e');
        Sfx.play('error');
        this.remakeDish({ ...order, wrong: false });
        this.returnRunner(runner);
        return;
      }
      runner.state = 'delivering';
      runner.fatigue = (runner.fatigue || 0) + (runner.fatigueStep ?? 1);
      if (runner.staffId) this.staffWork[runner.staffId] = (this.staffWork[runner.staffId] || 0) + 1;
      this.setCarry(runner.carryC, [order.item], runner);
      if (g.takeout) {
        // Takeout: hand it over at the window, where they pay.
        const spot = g.pickupSpot || this.plan.kitchen;
        this.walkActorTo(runner, spot.x, spot.y, () => {
          if (g.state === 'ordered_food' && this.guests.includes(g)) {
            if (order.wrong) g.wrongDish = true;
            this.handTakeout(g);
          }
          this.setCarry(runner.carryC, [], runner);
          this.returnRunner(runner);
        }, null, { approach: true });
        return;
      }
      this.walkStaffToGuest(runner, g, () => {
        if (g.state === 'ordered_food' && this.guests.includes(g)) {
          if (order.wrong) g.wrongDish = true;
          this.serveFood(g);
          if (runner.quirk === 'chatty') {
            // Chatty: a little conversation buys the whole table some patience.
            for (const o of this.guests) if (o.table === g.table && o.maxPatience) o.patience = Math.min(o.maxPatience, o.patience + o.maxPatience * 0.1);
          }
        }
        this.setCarry(runner.carryC, [], runner);
        this.returnRunner(runner);
      });
    });
  },

  /** An NPC staff member with a name badge, walking like the runners do. */
  makeStaffActor(look, fallback, badgeText, badgeColor, at) {
    const name = this.textures.exists(charKeys(look).idle) ? look : fallback;
    const keys = charKeys(name);
    const sprite = this.add.image(at.x * TILE + TILE / 2, at.y * TILE + TILE / 2, keys.idle, IDLE_FRAME_DOWN)
      .setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(charDepth(at.y * TILE + TILE / 2));
    const badge = this.add.text(sprite.x, sprite.y - 78, badgeText, {
      fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#1b1b22', backgroundColor: badgeColor, padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(sprite, badge);
    const a = { sprite, badge, idleKey: keys.idle, runKey: keys.run, state: 'idle', fatigue: 0, home: at };
    this.addCarrying(a, keys);
    return a;
  },

  /** Walkable floor tiles in the dining room, for staff to wander between. */
  diningTiles() {
    if (this._diningTiles) return this._diningTiles;
    const tables = this.plan.tables.filter(t => !t.isBar);
    const xs = tables.flatMap(t => [t.x, t.x + (t.w || 1)]), ys = tables.flatMap(t => [t.y, t.y + (t.h || 1)]);
    const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
    const out = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
      if (!this.solids[this.idx(x, y)] && !this.tableAt(x, y) && !this.plan.tables.some(t => this.seatsForTable(t).some(s => s.x === x && s.y === y))) out.push({ x, y });
    }
    return (this._diningTiles = out.length ? out : [this.plan.spawn || { x: 1, y: 1 }]);
  },

  /**
   * Bussers: clear dirty tables to the dish return, mop spills (if careful
   * enough), and otherwise walk the dining room. Career: the bussers you've
   * hired (data/staff.js); Free Shift and the Daily Challenge get one.
   */
  spawnBussers() {
    this._diningTiles = null;
    const hired = this.career ? staffIn(this.career, 'busser').slice(0, this.mods.bussers || 0) : null;
    const count = hired ? hired.length : (this.mods.bussers || 0);
    const home = this.plan.dish || this.plan.kitchen || this.plan.spawn || { x: 1, y: 1 };
    this.bussers = Array.from({ length: count }, (_, i) => {
      const member = hired?.[i];
      const at = this.nearestWalkable(home.x + i, home.y + 1);
      const b = this.makeStaffActor(member?.look || 'Busser', 'Sam', member ? member.name.toUpperCase() : 'BUSSER', '#a8e6ff', at);
      if (member) {
        const t = runnerTuning(member, { weekday: this.career ? weekdayOf(this.career.day) : '' });
        Object.assign(b, { staffId: member.id, walkMs: t.walkMs, fatigueStep: t.fatiguePerDelivery, mops: t.mops, quirk: t.quirk });
        b.badge.setText(`${member.name.toUpperCase()} · BUSSER`);
      } else {
        Object.assign(b, { walkMs: 105, mops: true });
      }
      b.nextWander = 0;
      return b;
    });
  },

  updateBussers() {
    for (const b of this.bussers || []) {
      if (b.state !== 'idle' && b.state !== 'wandering') continue;
      if (b.fatigue > 0 && this.elapsed - (b.restAt ?? 0) > 6) { b.fatigue--; b.restAt = this.elapsed; }
      const table = [...this.dirtyTables][0];
      if (table) { this.busserClear(b, table); continue; }
      const spill = b.mops && [...this.spills.keys()][0];
      if (spill) { this.busserMop(b, spill); continue; }
      if (b.state === 'idle' && this.elapsed >= b.nextWander) {
        // Walk the floor between jobs.
        const tiles = this.diningTiles();
        const to = tiles[Math.floor(Math.random() * tiles.length)];
        b.state = 'wandering';
        this.walkActorTo(b, to.x, to.y, () => {
          if (b.state === 'wandering') { b.state = 'idle'; b.nextWander = this.elapsed + 1.5 + Math.random() * 2.5; }
        });
      }
    }
  },

  busserClear(b, table) {
    const approach = this.seatsForTable(table)[0];
    if (!approach) return;
    this.clearTableDirty(table);   // claim it
    b.state = 'bussing';
    this.walkActorTo(b, approach.x, approach.y, () => {
      const dish = this.plan.dish;
      this.setCarry(b.carryC, ['dirty'], b);
      if (!dish) { this.busserDone(b); return; }
      this.walkActorTo(b, dish.x, dish.y, () => {
        this.addMoney(2);
        this.popText(b.sprite.x, b.sprite.y - 60, '+$2', '#a8e6ff');
        this.busserDone(b);
      }, null, { approach: true });
    });
  },

  busserMop(b, table) {
    const spill = this.spills.get(table);
    if (!spill) return;
    b.state = 'mopping';
    this.walkActorTo(b, Math.round((spill.x - TILE / 2) / TILE), Math.round((spill.y - TILE / 2) / TILE), () => {
      if (this.spills.get(table) === spill) {
        this.showMopBucket(spill);
        spill.destroy();
        this.spills.delete(table);
        this.popText(b.sprite.x, b.sprite.y - 60, 'Mopped!', '#a8e6ff');
      }
      this.busserDone(b);
    }, null, { approach: true });
  },

  busserDone(b) {
    this.setCarry(b.carryC, [], b);
    b.fatigue = (b.fatigue || 0) + (b.fatigueStep ?? 1);
    if (b.staffId) this.staffWork[b.staffId] = (this.staffWork[b.staffId] || 0) + 1;
    b.state = 'idle';
    b.restAt = this.elapsed;
    b.nextWander = this.elapsed + 0.5;
  },

  /**
   * The floor manager (career: the Shop upgrade; Free Shift and the Daily
   * Challenge: always). Goes to the least patient table to apologise
   * (+30% patience, once per table every 30 s), comps a guest who got the
   * wrong dish (half their tip back) and greets the food critic (+½ star on
   * the review). Otherwise stands by the host stand, keeping an eye out.
   */
  spawnManager() {
    this.manager = null;
    if (!this.mods.manager) return;
    const stand = this.plan.host || this.plan.spawn || { x: 1, y: 1 };
    const at = this.nearestWalkable(stand.x - 1, stand.y);
    this.manager = this.makeStaffActor('Manager', 'Ms_Laurent', 'MANAGER', '#ffd9a0', at);
    this.manager.walkMs = 115;
    this.manager.nextLook = 0;
    this.manager.visited = new Map();   // table → elapsed of last apology
  },

  updateManager() {
    const m = this.manager;
    if (!m || m.state !== 'idle' || !this.shiftActive || this.elapsed < m.nextLook) return;
    m.nextLook = this.elapsed + 1.5;
    const seated = this.guests.filter(g => g.seat && g.table && !g.table.isBar && INTERACTABLE_STATES.has(g.state));
    // 1. A wrong dish that hasn't been comped.
    const wronged = seated.find(g => g.wrongDish && !g.comped);
    if (wronged) { this.managerVisit(wronged, () => this.managerComp(wronged)); return; }
    // 2. The critic, once.
    const critic = seated.find(g => g.kind === 'critic' && !g.greeted);
    if (critic) { this.managerVisit(critic, () => { critic.greeted = true; this.popText(critic.sprite.x, critic.sprite.y - 96, 'Welcome! Anything you need…', '#ffd9a0'); }); return; }
    // 3. The least patient table not visited lately.
    let worst = null, worstF = 0.4;
    for (const g of seated) {
      if (!PATIENCE_STATES.has(g.state)) continue;
      const f = g.patience / g.maxPatience;
      if (f < worstF && this.elapsed - (m.visited.get(g.table) ?? -99) > 30) { worst = g; worstF = f; }
    }
    if (worst) {
      this.managerVisit(worst, () => {
        m.visited.set(worst.table, this.elapsed);
        for (const g of this.guests) {
          if (g.table === worst.table && PATIENCE_STATES.has(g.state)) g.patience = Math.min(g.maxPatience, g.patience + g.maxPatience * 0.3);
        }
        this.popText(worst.sprite.x, worst.sprite.y - 96, 'So sorry for the wait!', '#ffd9a0');
        this.popEmote(worst.sprite, 'happy');
      });
      return;
    }
    // Nothing to fix: drift back to the host stand.
    const home = m.home;
    const t = this.tileOf(m.sprite);
    if (Math.abs(t.x - home.x) + Math.abs(t.y - home.y) > 1) {
      m.state = 'walking';
      this.walkActorTo(m, home.x, home.y, () => { m.state = 'idle'; });
    }
  },

  managerVisit(g, onArrive) {
    const m = this.manager;
    m.state = 'visiting';
    this.walkStaffToGuest(m, g, () => {
      if (this.guests.includes(g)) onArrive();
      this.time.delayedCall(700, () => { m.state = 'idle'; });
    });
  },

  managerComp(g) {
    g.comped = true;
    this.addMoney(-4);
    this.popText(g.sprite.x, g.sprite.y - 96, "So sorry — dessert's on us!", '#ffd9a0');
    this.popEmote(g.sprite, 'thanks');
    this.hint(`The manager comped ${g.def.name}'s wrong dish: they'll still leave half a tip.`);
  },

  /** Runners bus tables too when there's no food to deliver — same job the player can do. */
  dispatchRunnerToBus(runner) {
    const table = this.dirtyTables.values().next().value;
    if (!table) return;
    const approach = this.seatsForTable(table)[0];
    if (!approach) return;
    this.clearTableDirty(table); // claim immediately so the player can't also grab it

    runner.state = 'bussing';
    this.walkActorTo(runner, approach.x, approach.y, () => {
      const dish = this.plan.dish;
      if (!dish) { this.returnRunner(runner); return; }
      runner.state = 'returning-dish';
      this.setCarry(runner.carryC, ['dirty'], runner);
      this.walkActorTo(runner, dish.x, dish.y, () => {
        this.setCarry(runner.carryC, [], runner);
        this.addMoney(2);
        this.popText(runner.sprite.x, runner.sprite.y - 60, '+$2', '#c9f2a0');
        this.returnRunner(runner);
      }, null, { approach: true });
    });
  },

  returnRunner(runner) {
    this.setCarry(runner.carryC, [], runner);
    runner.state = 'returning';
    this.walkActorTo(runner, runner.post.x, runner.post.y, () => { runner.state = 'idle'; runner.restAt = this.elapsed; });
  },

  /**
   * The bartender serves bar-seated guests on foot, one at a time: walks out
   * to the guest to take their order, back behind the bar to pour it, out
   * again to deliver, then back to their post. Same dispatch shape as
   * updateFoodRunners() — a per-tick check while idle, with the guest's
   * state re-checked at every leg so someone who left angry mid-service is
   * dropped cleanly rather than double-handled.
   *
   * Deliberately also picks up guests already in `ordered_drink`: if a
   * service chain bails out partway (guest gone, path failed), the next tick
   * retries them instead of leaving that guest stranded with an order taken
   * and nobody coming back.
   */
  updateBartender() {
    const b = this.bartender;
    if (!b || b.state !== 'idle') return;
    const g = this.guests.find(x => x.table?.isBar && x.seat &&
      (x.state === 'seated' || x.state === 'ordered_drink'));
    if (!g) return;
    b.state = 'serving';
    this.walkStaffToGuest(b, g, () => this.bartenderTakeOrder(g));
  },

  bartenderTakeOrder(g) {
    const b = this.bartender;
    if (!this.guests.includes(g) || !g.table?.isBar) { this.returnBartender(); return; }
    if (g.state === 'seated') {
      g.state = 'ordered_drink';
      this.showOrderBubble(g, g.drink);
    } else if (g.state !== 'ordered_drink') {
      this.returnBartender();
      return;
    }
    // Back behind the bar to pour it.
    b.state = 'pouring';
    this.walkActorTo(b, b.post.x, b.post.y, () => {
      this.time.delayedCall(900, () => this.bartenderDeliver(g));
    });
  },

  bartenderDeliver(g) {
    const b = this.bartender;
    if (!this.guests.includes(g) || g.state !== 'ordered_drink' || !g.seat) {
      this.returnBartender();
      return;
    }
    b.state = 'delivering';
    this.setCarry(b.carryC, [g.drink], b);
    this.walkStaffToGuest(b, g, () => {
      if (this.guests.includes(g) && g.state === 'ordered_drink') this.serveBarDrink(g);
      this.returnBartender();
    });
  },

  returnBartender() {
    const b = this.bartender;
    if (!b) return;
    this.setCarry(b.carryC, [], b);
    b.state = 'returning';
    this.walkActorTo(b, b.post.x, b.post.y, () => { b.state = 'idle'; });
  },

  /**
   * Staff look for this restaurant: a preset staff member may be swapped for
   * the restaurant's own (restaurants.js `staffLooks`) once that one is drawn.
   */
  staffKeys(def) {
    const alt = this.restaurant?.staffLooks?.[def?.appearance?.charName || def?.charName];
    if (alt && def.appearance?.mode !== 'custom' && this.textures.exists(charKeys(alt).idle)) return charKeys(alt);
    return resolveCharacterKeys(this, def);
  },
};
