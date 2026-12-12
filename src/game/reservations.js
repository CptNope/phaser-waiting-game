// Reservations and the host stand, mixed into GameScene (see the bottom of
// Game.js). Kept in its own file to keep Game.js from growing further.
//
// A reservation is a party from the day's schedule with `reservation` on its
// leader (GuestGen.bookReservations): a name, a booked time on the shift
// clock and a party size. About 25 s before the booking the host holds a
// table for them (a RESERVED card; walk-ins can't take it). When they arrive
// they go to the front of the line; seated within RES_ON_TIME_S they're
// "on time" (tip bonus), otherwise they get restless. Some never show.
//
// The host stand: with two or more parties waiting, the waiter can choose
// who's seated next (and it calms the line a little).
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { TILE } from '../data/catalog.js';
import { art } from '../data/art.js';
import { artImage } from '../ui/Widgets.js';
import { Sfx } from '../core/Sfx.js';

export const RES_HOLD_LEAD_S = 25;     // hold a table this long before the booking
export const RES_ON_TIME_S = 15;       // seated within this of arriving = on time
export const RES_NO_SHOW_S = 40;       // past the booking with nobody here = no-show
export const RES_ON_TIME_TIP = 1.15;
export const RES_LATE_TIP = 0.85;
export const RES_WAIT_DRAIN = 1.5;     // patience drain while a booked party waits
const CALM_COOLDOWN_S = 20;

const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const ReservationMixin = {
  /** Called from create(), after the schedule exists. */
  initReservations() {
    this.reservations = [];
    this.heldTables = new Map();     // table → reservation
    this.reservedCards = new Map();  // table → card container
    this.hostPriority = null;        // the party the player picked at the host stand
    this.resStats = { onTime: 0, late: 0, noShow: 0 };
    this._calmAt = -Infinity;
    if (!this.schedule) return;
    for (const e of this.schedule) {
      const r = e.party[0]?.reservation;
      if (!r) continue;
      this.reservations.push({ ...r, status: 'booked', table: null, group: null, arrivedAt: null, warned: false });
    }
    // No-shows simply never walk in.
    this.schedule = this.schedule.filter(e => !e.party[0]?.reservation?.noShow);
  },

  resByName(name) { return this.reservations?.find(r => r.name === name) || null; },

  /** Once a second (from tickShift): hold tables, spot no-shows, refresh the book. */
  tickReservations() {
    if (!this.reservations?.length) return;
    const now = this.elapsed;
    for (const r of this.reservations) {
      if (r.status === 'booked' && r.booked - now <= RES_HOLD_LEAD_S) this.holdTableFor(r);
      if (r.noShow && (r.status === 'booked' || r.status === 'held') && now > r.booked + RES_NO_SHOW_S) {
        this.releaseHold(r);
        r.status = 'noshow';
        this.resStats.noShow++;
        this.hint(`The ${r.name} party didn't show. Their table is free again.`);
      }
    }
    this.updateBook();
  },

  /** Hold the snuggest empty table for a booking (clean if possible). */
  holdTableFor(r) {
    const pool = this.plan.tables.filter(t => !t.isBar && !this.heldTables.has(t));
    let best = null, score = Infinity;
    for (const t of pool) {
      if (!this.tableIsEmpty(t)) continue;
      const free = this.freeSeatsForTable(t).length;
      if (free < r.size) continue;
      const s = (free - r.size) + (this.dirtyTables.has(t) ? 50 : 0);
      if (s < score) { score = s; best = t; }
    }
    if (!best) {
      if (!r.warned) { r.warned = true; this.hint(`The ${r.name} party (${r.size}) is booked for ${this.resClock(r)} and no table is free — clear one!`); }
      return false;
    }
    r.table = best;
    r.status = r.status === 'arrived' ? 'arrived' : 'held';
    this.heldTables.set(best, r);
    this.showReservedCard(best, r);
    Sfx.play('blip');
    this.hint(`Reservation: the ${r.name} party of ${r.size} at ${this.resClock(r)}. Their table is held${this.dirtyTables.has(best) ? ' — bus it before they arrive!' : '.'}`);
    return true;
  },

  releaseHold(r) {
    if (!r.table) return;
    if (this.heldTables.get(r.table) === r) this.heldTables.delete(r.table);
    this.reservedCards.get(r.table)?.destroy();
    this.reservedCards.delete(r.table);
    r.table = null;
  },

  /** The booked time as the shift clock will show it ("Doors close 1:30"). */
  resClock(r) {
    const total = this.dayCfg?.shiftLength ?? 180;
    return fmt(total - r.booked);
  },

  /** A small tent card on a held table. */
  showReservedCard(t, r) {
    this.reservedCards.get(t)?.destroy();
    const cx = (t.x + (t.w || 1) / 2) * TILE, cy = (t.y + (t.h || 1) / 2) * TILE;
    const c = this.add.container(cx, cy).setDepth(61);
    const ref = art('service/reserved-sign') && artImage(this, 'service/reserved-sign');
    if (ref) {
      c.add(this.add.image(0, -4, ref.key, ref.frame).setScale(0.9));
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.3).fillRect(-24, -9, 50, 22);
      g.fillStyle(0xfff6e0, 1).fillRect(-26, -12, 52, 22);
      g.lineStyle(2, 0xb5485f, 1).strokeRect(-26, -12, 52, 22);
      c.add(g);
      c.add(this.add.text(0, -6, 'RESERVED', { fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#b5485f' }).setOrigin(0.5));
    }
    c.add(this.add.text(0, 6, r.name, { fontFamily: 'system-ui', fontSize: '9px', color: '#3a2a20', fontStyle: 'bold' }).setOrigin(0.5));
    this.worldOnly(c, ...c.list);
    this.reservedCards.set(t, c);
  },

  /** spawnParty(): a booked party walks in. Returns true if it was handled. */
  reservationArrives(group) {
    const r = this.resByName(group[0].def.reservation?.name);
    if (!r) return false;
    r.group = group;
    r.arrivedAt = this.elapsed;
    if (r.status === 'booked') this.holdTableFor(r);   // early: hold now if we can
    r.status = 'arrived';
    for (const g of group) g.reservation = r;
    Sfx.play('bell');
    this.hint(`The ${r.name} party is here for their reservation — the host will seat them first.`);
    return true;
  },

  /** onGuestSeated(): settle a booking once its party sits down. */
  reservationSeated(g) {
    const r = g.reservation;
    if (!r || r.status === 'seated') return;
    r.status = 'seated';
    r.onTime = this.elapsed - (r.arrivedAt ?? this.elapsed) <= RES_ON_TIME_S;
    if (r.onTime) { this.resStats.onTime++; this.popText(g.sprite.x, g.sprite.y - 70, 'Right on time!', '#9aff9a'); }
    else { this.resStats.late++; this.popText(g.sprite.x, g.sprite.y - 70, 'We had a reservation…', '#ffb36b'); }
    this.releaseHold(r);
  },

  /** Doors closing: bookings that haven't arrived are off. */
  cancelReservations() {
    for (const r of this.reservations || []) {
      if (r.status === 'booked' || r.status === 'held') { this.releaseHold(r); r.status = 'cancelled'; }
    }
    this.updateBook();
  },

  /** The host's seating order: the player's pick, then bookings, then first come. */
  hostOrder() {
    const q = this.waitingGroups;
    const out = [];
    if (this.hostPriority && q.includes(this.hostPriority)) out.push(this.hostPriority);
    for (const p of q) if (p[0]?.reservation && !out.includes(p)) out.push(p);
    for (const p of q) if (!out.includes(p)) out.push(p);
    return out;
  },

  /** Table rules for a party: a booked party takes its held table (cap or not). */
  tableForParty(party) {
    const r = party[0]?.reservation;
    if (r?.table && this.heldTables.get(r.table) === r) {
      const t = r.table;
      if (!this.dirtyTables.has(t) && this.freeSeatsForTable(t).length >= party.length) return t;
      return null;   // held but not ready (dirty): they wait for it
    }
    return this.findFreeTableForGroup(party.length, party);
  },

  // ------------------------------------------------------------ host stand

  /** The host stand as an interaction: choose who's next when there's a line. */
  hostStandCandidate(hs) {
    const n = this.waitingGroups.length;
    if (n >= 2) {
      return { key: 'host', tiles: [hs], actionable: true, label: `Choose who's next (${n} parties waiting)`, run: () => this.chooseNextParty() };
    }
    return { key: 'host', tiles: [hs], actionable: false, label: 'Host stand', run: () => this.seatNextGroup() };
  },

  chooseNextParty() {
    const groups = this.waitingGroups.slice(0, 6);
    if (groups.length < 2 || this.scene.isPaused()) return;
    // Stopping by the stand calms the line a little (not too often).
    if (this.elapsed - this._calmAt >= CALM_COOLDOWN_S) {
      this._calmAt = this.elapsed;
      for (const g of this.waitingGroups.flat()) g.patience = Math.min(g.maxPatience, g.patience + g.maxPatience * 0.2);
    }
    const label = (p) => {
      const r = p[0].reservation;
      const waited = this.elapsed - (p.queuedAt ?? this.elapsed);
      const pat = Math.round(100 * Math.min(...p.map(g => g.patience / g.maxPatience)));
      const fits = this.tableForParty(p) ? 'table free' : 'no table yet';
      return `${r ? `★ ${r.name} (booked) · ` : ''}Party of ${p.length} · waited ${fmt(waited)} · ${pat}% patience · ${fits}`;
    };
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game',
      title: 'Who should the host seat next?',
      body: 'Booked parties go first unless you choose someone else. Talking to the line calms everyone a little.',
      buttons: [
        ...groups.map((p, i) => ({ label: label(p), value: i, primary: i === 0 })),
        { label: 'Leave it to the host', value: 'cancel' },
      ],
      escValue: 'cancel',
      onChoose: (v) => {
        if (v === 'cancel') return;
        const p = groups[v];
        if (!p || !this.waitingGroups.includes(p)) return;
        this.hostPriority = p;
        this.hint(`The host will seat the party of ${p.length} next${this.tableForParty(p) ? '.' : ' as soon as a table fits.'}`);
      },
    });
  },

  // ------------------------------------------------------------ the book (HUD)

  setupBook() {
    this.bookText?.destroy();
    this.bookText = this.add.text(0, 0, '', {
      fontFamily: 'system-ui', fontSize: '12px', color: '#ffe9a8', lineSpacing: 2,
      backgroundColor: 'rgba(20,20,28,0.72)', padding: { x: 8, y: 5 },
    }).setOrigin(1, 0).setDepth(1001).setVisible(false);
    this.uiOnly(this.bookText);
    this.layoutBook();
  },

  layoutBook() {
    if (!this.bookText) return;
    const barH = this.hudBarHeight();
    // Below the ≡ button when the on-screen controls show it.
    const mb = this.mobileControls?.menuBg;
    const y = Math.max(barH * 2 + 8, mb?.visible !== false && mb ? mb.y + (mb.displayHeight || mb.height || 44) / 2 + 8 : 0);
    this.bookText.setPosition(this.scale.width - 8, y);
    this.bookText.setFontSize(this.scale.width < 560 ? '11px' : '12px');
  },

  updateBook() {
    if (!this.bookText) return;
    const now = this.elapsed;
    const open = (this.reservations || []).filter(r => ['booked', 'held', 'arrived'].includes(r.status) && !(r.noShow && now > r.booked + RES_NO_SHOW_S));
    if (!open.length || !this.shiftActive) { this.bookText.setVisible(false); return; }
    const lines = ['BOOKINGS'];
    for (const r of open.sort((a, b) => a.booked - b.booked).slice(0, 3)) {
      let st;
      if (r.status === 'arrived') {
        st = r.table && this.dirtyTables.has(r.table) ? 'here — bus their table!' : `here · waiting ${fmt(now - r.arrivedAt)}`;
      } else {
        const due = r.booked - now;
        st = due > 0 ? `in ${fmt(due)}` : 'due now';
        if (r.status === 'held') st += this.dirtyTables.has(r.table) ? ' · table dirty!' : ' · table held';
      }
      lines.push(`${r.name} ×${r.size}  ${st}`);
    }
    this.bookText.setText(lines.join('\n')).setVisible(true);
  },
};
