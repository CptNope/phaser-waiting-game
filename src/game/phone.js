// The phone at the host stand (career, from day 6, where the restaurant takes
// bookings). It rings a few times in the first part of a shift; answer it
// within RING_S seconds and a party books a table for later in the shift,
// through the same reservation system as the day's bookings. Let it ring
// out and the call is missed: no penalty, but no booking.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { art } from '../data/art.js';
import { artImage } from '../ui/Widgets.js';
import { generateDay, SURNAMES } from '../core/GuestGen.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';

export const RING_S = 12;            // how long the phone rings before the caller hangs up
const LEAD_MIN_S = 50;               // the booking is at least this far ahead …
const LEAD_SPREAD_S = 40;            // … plus up to this much
const CLOSING_MARGIN_S = 25;         // no bookings this close to closing

const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const PhoneMixin = {
  /** Called from create(), after reservations are set up. */
  initPhone() {
    this.phoneRings = [];
    this.ringing = null;
    this.phoneBooked = 0;
    this.phoneMissed = 0;
    this.phoneIcon = null;
    const day = this.career?.day || 0;
    if (this.mode !== 'career' || day < 6 || this.restaurant?.cfg?.noReservations || !this.plan.host) return;
    const n = day < 12 ? 2 : 3;
    const span = this.shiftTime * 0.6;
    for (let i = 0; i < n; i++) this.phoneRings.push(20 + (span - 20) * (i + 0.2 + 0.6 * this.rand()) / n);
  },

  /** Once a second (from tickShift). */
  tickPhone() {
    if (this.ringing && this.elapsed - this.ringing.at > RING_S) {
      this.stopRinging();
      this.phoneMissed++;
      const hs = this.plan.host;
      this.popText((hs.x + 0.5) * TILE, hs.y * TILE - 10, 'Missed call', '#ffb3b3');
      return;
    }
    if (!this.ringing && this.phoneRings.length && this.phoneRings[0] <= this.elapsed) {
      this.phoneRings.shift();
      if (!this.doorsClosed && this.shiftTime > LEAD_MIN_S + CLOSING_MARGIN_S) this.startRinging();
    }
    if (this.ringing && Math.floor(this.elapsed) % 2 === 0) Sfx.play('phone');
  },

  startRinging() {
    const hs = this.plan.host;
    this.ringing = { at: this.elapsed };
    const x = (hs.x + 0.5) * TILE, y = hs.y * TILE - 6;
    let icon;
    if (art('service/phone')) icon = artImage(this, 'service/phone').setPosition(x, y).setScale(0.8);
    else icon = this.add.text(x, y, '☎', { fontFamily: 'system-ui', fontSize: '26px', color: '#ffe9a8', stroke: '#2a2018', strokeThickness: 4 }).setOrigin(0.5);
    icon.setDepth(60);
    this.worldOnly(icon);
    if (Settings.motion()) this.tweens.add({ targets: icon, angle: { from: -14, to: 14 }, duration: 70, yoyo: true, repeat: -1 });
    this.phoneIcon = icon;
    Sfx.play('phone');
    this.hint('The phone is ringing at the host stand! Answer it to take a booking.');
  },

  stopRinging() {
    this.ringing = null;
    if (this.phoneIcon) { this.tweens.killTweensOf(this.phoneIcon); this.phoneIcon.destroy(); this.phoneIcon = null; }
  },

  /** interactionCandidates(): while it rings, the host stand answers the phone. */
  phoneCandidate(hs) {
    if (!this.ringing) return null;
    const left = Math.max(0, Math.ceil(RING_S - (this.elapsed - this.ringing.at)));
    return { key: 'phone', tiles: [hs], actionable: true, label: `Answer the phone (${left}s)`, run: () => this.answerPhone() };
  },

  answerPhone() {
    if (!this.ringing) return;
    this.stopRinging();
    const party = this.makePhoneParty();
    const latest = this.elapsed + this.shiftTime - CLOSING_MARGIN_S;
    let booked = Math.round((this.elapsed + LEAD_MIN_S + this.rand() * LEAD_SPREAD_S) / 10) * 10;
    booked = Math.min(booked, Math.floor(latest / 10) * 10);
    if (!party || booked < this.elapsed + 30) {
      this.hint('Someone wanted a table tonight, but the book is full.');
      return;
    }
    const taken = new Set((this.reservations || []).map(r => r.name));
    const free = SURNAMES.filter(n => !taken.has(n));
    const name = free.length ? free[Math.floor(this.rand() * free.length)] : `${SURNAMES[0]} ${this.phoneBooked + 2}`;
    // People who just called nearly always come, and mostly on time.
    const roll = this.rand();
    const late = roll < 0.8 ? -6 + this.rand() * 12 : 15 + this.rand() * 15;
    const res = { name, booked, size: party.length, noShow: false, phone: true };
    party[0].reservation = res;
    this.schedule.push({ at: Math.max(this.elapsed + 5, booked + late), party });
    this.schedule.sort((a, b) => a.at - b.at);
    this.reservations.push({ ...res, status: 'booked', table: null, group: null, arrivedAt: null, warned: false });
    this.phoneBooked++;
    this.bumpCombo?.();
    Sfx.play('order');
    this.hint(`Booked: the ${name} party of ${party.length}, coming in ${fmt(booked - this.elapsed)}. They're in the book.`);
    this.updateBook?.();
  },

  /** One dine-in party of two to four from today's crowd. */
  makePhoneParty() {
    const cfg = {
      ...this.dayCfg, parties: 6, reservations: 0, critic: false, criticForce: false, regulars: [],
      takeoutShare: 0, barShare: 0, tutorial: false, forceSize: null,
    };
    const days = generateDay(cfg, this.menuItems, [], Math.floor(this.rand() * 1e9));
    const pick = days.slice(1).find(d => d.party.length >= 2 && d.party.length <= 4) || days.find(d => d.party.length >= 2);
    return pick ? pick.party : null;
  },
};
