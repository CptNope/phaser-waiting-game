import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { UPGRADES, loadCareer, newCareer, canBuy, buy, rating, starString, dayConfig, canUnlock, unlockRestaurant, moveTo } from '../data/career.js';
import { RESTAURANTS, restaurantById, restaurantReady } from '../data/restaurants.js';
import { loadDefaultMenuItems } from '../data/menu.js';
import { THEMES, weekdayOf, goalText, goalProgress, goalMet, goalReward, perfectBonus } from '../data/calendar.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { UIButton, panel, artImage, FONT, C } from '../ui/Widgets.js';

/**
 * Between days in career mode: yesterday's report, the upgrade shop, and
 * the button into the next shift. Rebuilds on resize; scrolls (wheel or
 * drag) when the cards don't fit, which happens on a phone held sideways.
 */
export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }

  create() {
    this.career = loadCareer() || newCareer();
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.defaultMenu = [];
    this.build();
    // Whether a restaurant's own dishes are drawn yet decides if it can open.
    loadDefaultMenuItems().then(m => { this.defaultMenu = m; if (this.sys.isActive()) this.build(); });
    this._resize = () => this.build();
    this.scale.on('resize', this._resize);
    this.events.once('shutdown', () => this.scale.off('resize', this._resize));

    this.input.on('wheel', (_p, _o, _dx, dy) => this.scrollBy(dy * 0.6));
    this.input.on('pointerdown', (p) => { this._drag = { y: p.y, scroll: this.cameras.main.scrollY, moved: false }; Sfx.unlock(); });
    this.input.on('pointermove', (p) => {
      if (!this._drag || !p.isDown) return;
      if (Math.abs(p.y - this._drag.y) > 6) this._drag.moved = true;
      this.cameras.main.scrollY = Phaser.Math.Clamp(this._drag.scroll - (p.y - this._drag.y), 0, this.maxScroll);
    });
    this.input.on('pointerup', () => { setTimeout(() => { this._drag = null; }, 0); });
    this.input.keyboard.on('keydown-ENTER', () => this.startDay());
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('Menu'));
  }

  scrollBy(d) {
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + d, 0, this.maxScroll || 0);
  }

  build() {
    this.children.removeAll(true);
    const c = this.career;
    const w = this.scale.width, h = this.scale.height;
    const last = c.history[c.history.length - 1];
    const cfg = dayConfig(c);
    const txt = (x, y, s, size, color, opts = {}) => this.add.text(x, y, s, {
      // Headings in the pixel font, body text in the system font.
      fontFamily: opts.bold && size >= 12 ? FONT : 'system-ui', fontSize: `${size}px`, color, fontStyle: opts.bold ? 'bold' : 'normal',
      align: opts.align || 'left', wordWrap: opts.wrap ? { width: opts.wrap } : undefined
    }).setOrigin(opts.ox ?? 0, 0);

    let y = 16;
    txt(w / 2, y, `${weekdayOf(c.day)}, day ${c.day} — ${restaurantById(c.restaurant).name}`, w < 500 ? 20 : 26, '#ffe9a8', { bold: true, ox: 0.5, align: 'center', wrap: w - 24 }); y += 38;
    txt(w / 2, y, `Rating ${rating(c).toFixed(1)}  ${starString(rating(c))}     Bank $${c.money}`, 16, '#e6e6f0', { ox: 0.5 }); y += 26;
    if (last) {
      txt(w / 2, y, `Yesterday: ${starString(last.stars)}  ·  $${last.earned}  ·  served ${last.served}  ·  unhappy ${last.angry}`, 13, '#8fb6ff', { ox: 0.5, align: 'center', wrap: w - 24 });
      y += 24;
    }
    txt(w / 2, y, `Today: about ${cfg.parties} parties over ${Math.floor(cfg.shiftLength / 60)}:${String(cfg.shiftLength % 60).padStart(2, '0')}`, 13, '#9a9aae', { ox: 0.5 });
    y += 22;
    if (cfg.theme) {
      const th = THEMES[cfg.theme];
      txt(w / 2, y, `${th.icon}  ${th.name}: ${th.blurb}`, 13, '#ff9ad5', { ox: 0.5, align: 'center', wrap: w - 32 });
      y += 22;
    }
    y += 8;

    // This week's goals and the owner's note.
    const week = c.week;
    if (week) {
      const ww = Math.min(740, w - 24), wx = (w - ww) / 2;
      const dayOfWeek = ((c.day - 1) % 7) + 1;
      const noteH = week.note ? 34 : 0;
      const wh = 44 + noteH + week.goals.length * 22 + 8;
      panel(this, wx, y, ww, wh, { accent: C.wood, accentHi: C.woodHi, fill: 0x2b2b39 });
      txt(wx + 16, y + 12, `WEEK ${week.n}  ·  DAY ${dayOfWeek} OF 7`, 13, '#ffe9a8', { bold: true });
      txt(wx + ww - 16, y + 13, `$${goalReward(week.n)} a goal · +$${perfectBonus(week.n)} for all three`, 11, '#9a9aae').setOrigin(1, 0);
      let gy = y + 36;
      if (week.note) { txt(wx + 16, gy, `“${week.note}”`, 12, '#c9c9d6', { wrap: ww - 32 }); gy += noteH; }
      for (const g of week.goals) {
        const met = goalMet(g);
        txt(wx + 16, gy, `${met ? '✓' : '·'}  ${goalText(g)}`, 13, met ? '#9aff9a' : '#e6e6f0');
        txt(wx + ww - 16, gy, goalProgress(g), 13, '#8fb6ff').setOrigin(1, 0);
        gy += 22;
      }
      y += wh + 14;
    }

    // Upgrade cards: two columns when there's room.
    const cols = w >= 720 ? 2 : 1;
    const gap = 10;
    const cardW = Math.min(cols === 2 ? 360 : 460, (w - 24 - gap * (cols - 1)) / cols);
    const cardH = 92;
    const x0 = (w - (cardW * cols + gap * (cols - 1))) / 2;
    UPGRADES.forEach((up, i) => {
      const cx = x0 + (i % cols) * (cardW + gap);
      const cy = y + Math.floor(i / cols) * (cardH + gap);
      this.card(cx, cy, cardW, cardH, up);
    });
    y += Math.ceil(UPGRADES.length / cols) * (cardH + gap) + 8;

    // Restaurants: unlock new ones, or move between the ones you have.
    txt(x0, y, 'RESTAURANTS', 12, '#9a9aae', { bold: true }); y += 20;
    const restH = cardH + 22;   // room for a three-line blurb above the status
    RESTAURANTS.forEach((r, i) => {
      const cx = x0 + (i % cols) * (cardW + gap);
      const cy = y + Math.floor(i / cols) * (restH + gap);
      this.restaurantCard(cx, cy, cardW, restH, r);
    });
    y += Math.ceil(RESTAURANTS.length / cols) * (restH + gap) + 8;

    // Start / menu.
    const bw = Math.min(260, (w - 36) / 2);
    this.button(w / 2 - bw / 2 - 6, y + 24, bw, 46, `Start Day ${c.day}  ▶`, () => this.startDay(), true);
    this.button(w / 2 + bw / 2 + 6, y + 24, bw, 46, 'Menu', () => this.scene.start('Menu'));
    y += 60;
    this.button(w / 2, y + 16, Math.min(260, w - 36), 36, 'Journal: reviews & achievements', () => this.scene.start('Journal', { back: 'Shop' }));
    y += 44;

    const contentH = y + 12;
    this.maxScroll = Math.max(0, contentH - h);
    this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY, 0, this.maxScroll);
  }

  card(x, y, w, h, up) {
    const c = this.career;
    const lvl = c.upgrades[up.id] || 0;
    const maxed = lvl >= up.costs.length;
    const cost = maxed ? null : up.costs[lvl];
    const affordable = !maxed && canBuy(c, up.id);
    panel(this, x, y, w, h, { accent: affordable ? C.teal : C.plumHi, accentHi: affordable ? C.tealHi : C.plumHi, fill: 0x2b2b39 });
    this.add.text(x + 12, y + 10, `${up.icon}  ${up.name}`, { fontFamily: 'system-ui', fontSize: '15px', color: '#ffe9a8', fontStyle: 'bold' });
    // Level pips.
    for (let i = 0; i < up.costs.length; i++) {
      this.add.rectangle(x + w - 14 - (up.costs.length - 1 - i) * 14, y + 18, 10, 10, i < lvl ? 0x9aff9a : 0x44445a).setOrigin(0.5);
    }
    this.add.text(x + 12, y + 34, up.blurb, { fontFamily: 'system-ui', fontSize: '12px', color: '#c9c9d6', wordWrap: { width: w - 130 } });
    this.add.text(x + 12, y + h - 30, maxed ? `${up.effect(lvl)} · maxed` : `Now: ${up.effect(lvl)}  →  ${up.effect(lvl + 1)}`,
      { fontFamily: 'system-ui', fontSize: '11px', color: '#8fb6ff', wordWrap: { width: w - 130 } });
    if (!maxed) {
      this.button(x + w - 62, y + h - 30, 100, 34, `Buy $${cost}`, () => {
        if (buy(c, up.id)) { Sfx.play('cash'); this.build(); }
        else Sfx.play('error');
      }, affordable, !affordable);
    }
  }

  restaurantCard(x, y, w, h, r) {
    const c = this.career;
    const here = c.restaurant === r.id;
    const owned = c.unlocked.includes(r.id);
    const ready = restaurantReady(r, this.defaultMenu);
    panel(this, x, y, w, h, { accent: here ? C.teal : C.wood, accentHi: here ? C.tealHi : C.woodHi, fill: 0x2b2b39 });
    const sign = artImage(this, `ui/sign-${r.id}`);
    if (sign) {
      // The drawn sign stands in for the name.
      const im = this.add.image(x + 12, y + 8, sign.key).setOrigin(0);
      im.setScale(Math.min(26 / im.height, (w - 140) / im.width));
    } else {
      this.add.text(x + 12, y + 10, `${r.icon}  ${r.name}`, { fontFamily: FONT, fontSize: '16px', color: '#ffe9a8', fontStyle: 'bold' });
    }
    this.add.text(x + 12, y + 34, r.blurb, { fontFamily: 'system-ui', fontSize: '12px', color: '#c9c9d6', wordWrap: { width: w - 130 } });
    const status = here ? "You're here"
      : owned ? 'Yours: move here any day'
      : !ready ? 'Coming soon (its menu art is on the way)'
      : c.day < r.unlock.day ? `Opens from day ${r.unlock.day}`
      : `Unlock for $${r.unlock.cost}`;
    this.add.text(x + 12, y + h - 22, status, { fontFamily: 'system-ui', fontSize: '11px', color: here ? '#9aff9a' : '#8fb6ff' });
    if (here) return;
    if (owned) {
      this.button(x + w - 62, y + h - 30, 100, 34, 'Move here', () => { moveTo(c, r.id); Sfx.play('click'); this.build(); }, true);
    } else if (ready) {
      const ok = canUnlock(c, r);
      this.button(x + w - 62, y + h - 30, 100, 34, `Unlock $${r.unlock.cost}`, () => {
        if (unlockRestaurant(c, r)) { Sfx.play('fanfare'); this.build(); }
        else Sfx.play('error');
      }, ok, !ok);
    }
  }

  button(cx, cy, w, h, label, fn, primary = false, dim = false) {
    const b = new UIButton(this, { x: cx, y: cy, w, h, label, primary, size: Math.max(13, Math.min(17, Math.round(h * 0.38))),
      onClick: () => { if (!this._drag?.moved) fn(); } });
    if (dim) b.setAlpha(0.55);
    return b;
  }

  /** Controller: A starts the day, B goes back to the menu. */
  update() {
    Pad.poll();
    if (Pad.pressed('a') || Pad.pressed('start')) this.startDay();
    else if (Pad.pressed('b')) this.scene.start('Menu');
  }

  startDay() {
    Sfx.play('click');
    this.scene.start('Game', { mode: 'career' });
  }
}
