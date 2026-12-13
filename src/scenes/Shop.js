import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { UPGRADES, loadCareer, newCareer, saveCareer, canBuy, buy, rating, starString, dayConfig, canUnlock, unlockRestaurant, moveTo } from '../data/career.js';
import { RESTAURANTS, restaurantById, restaurantReady } from '../data/restaurants.js';
import { loadDefaultMenuItems } from '../data/menu.js';
import { STORIES, needsChoice, makeChoice, chosenOption } from '../data/story.js';
import { franchiseOpen, ensureFranchise, prestigeMods, canHireGM, hireGM, trainGM, trainCostGM, GM_HIRE, GM_WAGE, PRESTIGE_MAX } from '../data/franchise.js';
import { STAT_LABEL, wageFor, hireFee, trainCost, positions, staffIn, ROLES, canHire, hire, letGo, train, staffMeal, STAFF_MEAL_COST, QUIRKS } from '../data/staff.js';
import { THEMES, weekdayOf, goalText, goalProgress, goalMet, goalReward, perfectBonus, isRestaurantWeek } from '../data/calendar.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { UIButton, FocusGroup, panel, artImage, onRelayout, FONT, C } from '../ui/Widgets.js';
import { WEATHER } from '../data/weather.js';

/**
 * Between days in career mode: yesterday's report, the upgrade shop, and
 * the button into the next shift. Rebuilds on resize; scrolls (wheel or
 * drag) when the cards don't fit, which happens on a phone held sideways.
 * Every button is in a spatial FocusGroup: arrows / d-pad move between
 * them, A or Enter presses, B or Esc goes to the menu, Start starts the day.
 */
export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }

  create() {
    this.career = loadCareer() || newCareer();
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.defaultMenu = [];
    this.build();
    // A new week can open with a decision from the owner (data/story.js).
    if (needsChoice(this.career)) this.time.delayedCall(250, () => this.askStory());
    // Whether a restaurant's own dishes are drawn yet decides if it can open.
    loadDefaultMenuItems().then(m => { this.defaultMenu = m; if (this.sys.isActive()) this.build(); });
    onRelayout(this, () => this.build());

    this.input.on('wheel', (_p, _o, _dx, dy) => this.scrollBy(dy * 0.6));
    this.input.on('pointerdown', (p) => { this._drag = { y: p.y, scroll: this.cameras.main.scrollY, moved: false }; Sfx.unlock(); });
    this.input.on('pointermove', (p) => {
      if (!this._drag || !p.isDown) return;
      if (Math.abs(p.y - this._drag.y) > 6) this._drag.moved = true;
      this.cameras.main.scrollY = Phaser.Math.Clamp(this._drag.scroll - (p.y - this._drag.y), 0, this.maxScroll);
    });
    this.input.on('pointerup', () => { setTimeout(() => { this._drag = null; }, 0); });
  }

  scrollBy(d) {
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + d, 0, this.maxScroll || 0);
  }

  build() {
    // Remember where focus was, so a purchase (which rebuilds everything)
    // leaves the controller on the same spot.
    const was = this.focusGroup?.buttons[this.focusGroup.index];
    this._focusPt = was ? FocusGroup.centre(was) : null;
    this.focusGroup?.destroy();
    this.focusGroup = null;
    this._uiButtons = [];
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
    // The forecast (data/weather.js): what today's weather does here.
    if (cfg.weather && cfg.weather !== 'clear') {
      const wx = WEATHER[cfg.weather];
      txt(w / 2, y, `Forecast: ${wx.icon}  ${(cfg.exposed && wx.exposedNote) || (cfg.outdoor && wx.outdoorNote) || wx.note}`, 13, '#9fd3ff', { ox: 0.5, align: 'center', wrap: w - 32 });
      y += w < 560 ? 34 : 22;
    }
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
      const picked = chosenOption(c);
      const rw = isRestaurantWeek(week.n);
      const storyH = (picked ? 22 : 0) + (rw ? 22 : 0);
      const wh = 44 + noteH + storyH + week.goals.length * 22 + 8;
      panel(this, wx, y, ww, wh, { accent: C.wood, accentHi: C.woodHi, fill: 0x2b2b39 });
      txt(wx + 16, y + 12, `WEEK ${week.n}  ·  DAY ${dayOfWeek} OF 7`, 13, '#ffe9a8', { bold: true });
      txt(wx + ww - 16, y + 13, `$${goalReward(week.n)} a goal · +$${perfectBonus(week.n)} for all three`, 11, '#9a9aae').setOrigin(1, 0);
      let gy = y + 36;
      if (week.note) { txt(wx + 16, gy, `“${week.note}”`, 12, '#c9c9d6', { wrap: ww - 32 }); gy += noteH; }
      if (rw) { txt(wx + 16, gy, '🍽️ Restaurant Week: prix fixe Monday to Thursday (more guests, dessert with nearly every meal)', 11, '#ffe9a8', { wrap: ww - 32 }); gy += 22; }
      if (picked) { txt(wx + 16, gy, `📣 ${STORIES[week.story].title}: ${picked.label}`, 11, '#ffe9a8', { wrap: ww - 32 }); gy += 22; }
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

    // Staff: the runners you employ, and today's job candidates.
    const open = positions(c, 'runner') + positions(c, 'busser');
    // One column (phones): the header wraps and the staff meal button gets
    // its own line, so the two never overlap.
    const rowW = cardW * cols + gap * (cols - 1);
    const head = txt(x0, y, `STAFF  ·  runners ${staffIn(c, 'runner').length}/${positions(c, 'runner')}  ·  bussers ${staffIn(c, 'busser').length}/${positions(c, 'busser')}` +
      (c.upgrades.manager ? '  ·  manager on the floor' : ''), 12, '#9a9aae', { bold: true, wrap: cols === 1 ? rowW : rowW - 200 });
    if (c.staff.length) {
      const below = cols === 1;
      this.button(below ? x0 + 95 : x0 + rowW - 95, below ? y + head.height + 22 : y + 6, 190, 28, `Staff meal $${STAFF_MEAL_COST} (+morale)`, () => {
        if (staffMeal(c)) { saveCareer(c); Sfx.play('cash'); this.build(); } else Sfx.play('error');
      }, false, c.money < STAFF_MEAL_COST);
      if (below) y += 38;
    }
    y += Math.max(30, head.height + 14);
    if (!open) {
      txt(x0, y, 'Buy a food runner or busser position above to start hiring.', 13, '#77778a'); y += 24;
    }
    const staffH = 114;   // room for a quirk line under the stats
    // Candidates show even when every position is filled, so you can see
    // who's available before letting someone go.
    const people = [...c.staff.map(s => ({ s, hired: true })),
      ...(c.candidates || []).filter(s => positions(c, s.role || 'runner') > 0).map(s => ({ s, hired: false }))];
    people.forEach(({ s, hired }, i) => {
      const cx = x0 + (i % cols) * (cardW + gap);
      const cy = y + Math.floor(i / cols) * (staffH + gap);
      this.staffCard(cx, cy, cardW, staffH, s, hired);
    });
    y += Math.ceil(people.length / cols) * (staffH + gap) + 8;

    // Restaurants: unlock new ones, or move between the ones you have.
    txt(x0, y, 'RESTAURANTS', 12, '#9a9aae', { bold: true }); y += 20;
    // Room for a three-line blurb above the status, plus the drawn sign
    // (64 px tall on screen) above the blurb once the signs exist.
    const signs = RESTAURANTS.some(r => artImage(this, `ui/sign-${r.id}`));
    const restH = cardH + 22 + (signs ? 46 : 0);
    RESTAURANTS.forEach((r, i) => {
      const cx = x0 + (i % cols) * (cardW + gap);
      const cy = y + Math.floor(i / cols) * (restH + gap);
      this.restaurantCard(cx, cy, cardW, restH, r);
    });
    y += Math.ceil(RESTAURANTS.length / cols) * (restH + gap) + 8;

    y = this.franchiseSection(x0, y, w - 2 * x0, cols, cardW, gap);

    // Start / menu.
    const bw = Math.min(260, (w - 36) / 2);
    this.button(w / 2 - bw / 2 - 6, y + 24, bw, 46, `Start Day ${c.day}  ▶`, () => this.startDay(), true).startDay = true;
    this.button(w / 2 + bw / 2 + 6, y + 24, bw, 46, 'Menu', () => this.scene.start('Menu'));
    y += 60;
    this.button(w / 2, y + 16, Math.min(260, w - 36), 36, 'Journal: reviews & achievements', () => this.scene.start('Journal', { back: 'Shop' }));
    y += 44;

    const contentH = y + 12;
    this.maxScroll = Math.max(0, contentH - h);
    this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY, 0, this.maxScroll);
    this.setupFocus();
  }

  card(x, y, w, h, up) {
    const c = this.career;
    const lvl = c.upgrades[up.id] || 0;
    const maxed = lvl >= up.costs.length;
    const cost = maxed ? null : up.costs[lvl];
    const affordable = !maxed && canBuy(c, up.id);
    panel(this, x, y, w, h, { accent: affordable ? C.teal : C.plumHi, accentHi: affordable ? C.tealHi : C.plumHi, fill: 0x2b2b39 });
    const icon = artImage(this, `ui/upgrade-${up.id}`);
    if (icon) this.add.image(x + 22, y + 19, icon.key, icon.frame).setDisplaySize(22, 22);
    this.add.text(x + (icon ? 38 : 12), y + 10, icon ? up.name : `${up.icon}  ${up.name}`, { fontFamily: 'system-ui', fontSize: '15px', color: '#ffe9a8', fontStyle: 'bold' });
    // Level pips.
    for (let i = 0; i < up.costs.length; i++) {
      this.add.rectangle(x + w - 14 - (up.costs.length - 1 - i) * 14, y + 18, 10, 10, i < lvl ? 0x9aff9a : 0x44445a).setOrigin(0.5);
    }
    // With no Buy button the text can use the card's full width.
    const textW = maxed ? w - 24 : w - 130;
    this.add.text(x + 12, y + 34, up.blurb, { fontFamily: 'system-ui', fontSize: '12px', color: '#c9c9d6', wordWrap: { width: textW } });
    this.add.text(x + 12, y + h - 26, maxed ? `${up.effect(lvl)} · maxed` : `Now: ${up.effect(lvl)}  →  ${up.effect(lvl + 1)}`,
      { fontFamily: 'system-ui', fontSize: '11px', color: '#8fb6ff', wordWrap: { width: textW } });
    if (!maxed) {
      this.button(x + w - 62, y + h - 30, 100, 34, `Buy $${cost}`, () => {
        if (buy(c, up.id)) { Sfx.play('cash'); this.build(); }
        else Sfx.play('error');
      }, affordable, !affordable);
    }
  }

  /** A hired runner (train / let go) or a candidate (hire). */
  staffCard(x, y, w, h, s, hired) {
    const c = this.career;
    panel(this, x, y, w, h, { accent: hired ? C.teal : C.plumHi, accentHi: hired ? C.tealHi : C.plumHi, fill: 0x2b2b39 });
    const t = (tx, ty, str, size, color, bold = false) => this.add.text(tx, ty, str, {
      fontFamily: bold ? FONT : 'system-ui', fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' });
    const role = s.role || 'runner';
    // The drawn role icon (same as the position upgrade's), else an emoji.
    const roleIcon = artImage(this, `ui/upgrade-${role === 'busser' ? 'bussers' : 'runners'}`);
    if (roleIcon) this.add.image(x + 22, y + 19, roleIcon.key, roleIcon.frame).setDisplaySize(22, 22);
    t(x + (roleIcon ? 38 : 12), y + 10, roleIcon ? s.name : `${role === 'busser' ? '🧽' : '🏃'}  ${s.name}`, 16, '#ffe9a8', true);
    t(x + 12, y + 32, `${ROLES[role]}  ·  $${wageFor(s)}/day  ·  ` + (hired ? `${s.days || 0} day${s.days === 1 ? '' : 's'} with you` : 'candidate'), 12, '#9a9aae');
    // Stats as pips.
    ['speed', 'care', 'stamina'].forEach((k, i) => {
      const sx = x + 12 + i * Math.min(110, (w - 140) / 3);
      t(sx, y + 52, k === 'care' && role === 'busser' ? 'Care (mops)' : STAT_LABEL[k], 11, '#c9c9d6');
      for (let p = 0; p < 3; p++) {
        this.add.rectangle(sx + p * 12, y + 72, 9, 9, p < s[k] ? 0x8fb6ff : 0x44445a).setOrigin(0, 0.5);
      }
    });
    if (s.quirk && QUIRKS[s.quirk]) {
      t(x + 12, y + 86, `✦ ${QUIRKS[s.quirk].name}: ${QUIRKS[s.quirk].desc}`, 11, '#ffcf9e').setWordWrapWidth(w - 24);
    }
    if (hired) {
      // Morale bar.
      const mx = x + w - 120, mw = 100;
      t(mx, y + 52, `Morale ${s.morale}`, 11, s.morale < 35 ? '#ff9a9a' : '#c9c9d6');
      this.add.rectangle(mx, y + 72, mw, 8, 0x44445a).setOrigin(0, 0.5);
      this.add.rectangle(mx, y + 72, mw * s.morale / 100, 8, s.morale < 35 ? 0xff6c6c : s.morale < 60 ? 0xffe9a8 : 0x9aff9a).setOrigin(0, 0.5);
      const maxed = s.speed + s.care + s.stamina >= 9;
      this.button(x + w - 128, y + 22, 96, 28, maxed ? 'Fully trained' : `Train $${trainCost(s)}`, () => {
        const k = train(c, s.id);
        if (k) { saveCareer(c); Sfx.play('fanfare'); this.build(); } else Sfx.play('error');
      }, false, maxed || c.money < trainCost(s));
      this.button(x + w - 40, y + 22, 64, 28, 'Let go', () => this.confirmLetGo(s), false);
    } else {
      const ok = canHire(c, s);
      const full = staffIn(c, role).length >= positions(c, role);
      this.button(x + w - 70, y + 30, 112, 34, full ? 'No open position' : `Hire $${hireFee(s)}`, () => {
        if (hire(c, s)) { saveCareer(c); Sfx.play('cash'); this.build(); } else Sfx.play('error');
      }, ok, !ok);
    }
  }

  /** The week's story: a card with the owner's question and two or three choices. */
  askStory() {
    const c = this.career;
    const st = STORIES[c.week.story];
    if (!st || !this.sys.isActive()) return;
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Shop', kind: 'story', title: `Week ${c.week.n}: ${st.title}`,
      body: st.text + '\n\n' + st.options.map(o => `${o.label}: ${o.desc}`).join('\n'),
      buttons: st.options.map((o, i) => ({ label: o.label, value: o.id, primary: i === 0 })),
      onChoose: (v) => {
        if (!v) { this.time.delayedCall(50, () => this.askStory()); return; }   // it needs an answer
        makeChoice(c, v);
        saveCareer(c);
        Sfx.play('cash');
        this.build();
      },
    });
  }

  confirmLetGo(s) {
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Shop', title: `Let ${s.name} go?`,
      body: 'They leave today. You can hire someone else for the position.',
      buttons: [{ label: `Keep ${s.name}`, value: 'no', primary: true }, { label: 'Let them go', value: 'yes' }],
      escValue: 'no',
      onChoose: (v) => { if (v === 'yes') { letGo(this.career, s.id); saveCareer(this.career); } this.build(); },
    });
  }

  restaurantCard(x, y, w, h, r) {
    const c = this.career;
    const here = c.restaurant === r.id;
    const owned = c.unlocked.includes(r.id);
    const ready = restaurantReady(r, this.defaultMenu);
    panel(this, x, y, w, h, { accent: here ? C.teal : C.wood, accentHi: here ? C.tealHi : C.woodHi, fill: 0x2b2b39 });
    const sign = artImage(this, `ui/sign-${r.id}`);
    let blurbY = y + 34;
    if (sign) {
      // The drawn sign stands in for the name, at exactly 2 screen px per
      // art px (the sheet stores art at 3×) so the lettering stays crisp.
      const im = this.add.image(x + 12, y + 10, sign.key, sign.frame).setOrigin(0);
      im.setScale((2 / 3) * (64 / (im.width / 3)));
      blurbY = y + 12 + im.displayHeight + 6;
    } else {
      this.add.text(x + 12, y + 10, `${r.icon}  ${r.name}`, { fontFamily: FONT, fontSize: '16px', color: '#ffe9a8', fontStyle: 'bold' });
    }
    this.add.text(x + 12, blurbY, r.blurb, { fontFamily: 'system-ui', fontSize: '12px', color: '#c9c9d6', wordWrap: { width: w - 130 } });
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

  /**
   * The franchise (data/franchise.js): once all six restaurants are yours,
   * hire general managers for the ones you're not working, and pick a
   * prestige level. Returns the y below it.
   */
  franchiseSection(x0, y, fullW, cols, cardW, gap) {
    const c = this.career;
    const txt = (x, yy, s, size, color, extra = {}) => this.add.text(x, yy, s, { fontFamily: 'system-ui', fontSize: `${size}px`, color,
      fontStyle: extra.bold ? 'bold' : 'normal', wordWrap: extra.wrap ? { width: extra.wrap } : undefined });
    this.add.text(x0, y, 'FRANCHISE', { fontFamily: 'system-ui', fontSize: '12px', color: '#9a9aae', fontStyle: 'bold' }); y += 20;
    if (!franchiseOpen(c)) {
      const need = RESTAURANTS.filter(r => !r.afterFranchise);
      const have = need.filter(r => c.unlocked.includes(r.id)).length;
      txt(x0, y, `Own all ${need.length} restaurants to start a franchise (${have}/${need.length}): hire general managers to run the others and earn every day.`,
        12, '#8fb6ff', { wrap: fullW });
      return y + 44;
    }
    const f = ensureFranchise(c);
    // Prestige.
    panel(this, x0, y, fullW, 64, { accent: C.wood, accentHi: C.woodHi, fill: 0x2b2b39 });
    const pm = prestigeMods(c.prestige);
    txt(x0 + 12, y + 10, `Prestige ★${c.prestige}`, 15, '#ffe9a8', { bold: true });
    txt(x0 + 12, y + 32, c.prestige
      ? `Guests +${Math.round((pm.partyMult - 1) * 100)}%, patience −${Math.round((1 - pm.patienceMult) * 100)}%, tips and franchise takings +${Math.round((pm.tipMult - 1) * 100)}%.`
      : 'Raise it for harder days that pay more: +8% guests, −6% patience, +10% tips and takings a level.', 12, '#c9c9d6', { wrap: fullW - 250 });
    this.button(x0 + fullW - 170, y + 32, 70, 34, '−', () => { c.prestige = Math.max(0, c.prestige - 1); saveCareer(c); Sfx.play('click'); this.build(); }, false, c.prestige === 0);
    this.button(x0 + fullW - 90, y + 32, 70, 34, '+', () => { c.prestige = Math.min(PRESTIGE_MAX, c.prestige + 1); saveCareer(c); Sfx.play('click'); this.build(); }, true, c.prestige >= PRESTIGE_MAX);
    y += 64 + gap;
    // A card per restaurant: its manager, or hiring one.
    const cardH = 86;
    const ids = RESTAURANTS.map(r => r.id);
    ids.forEach((id, i) => {
      const r = restaurantById(id);
      const cx = x0 + (i % cols) * (cardW + gap), cy = y + Math.floor(i / cols) * (cardH + gap);
      const m = f.managers[id];
      const last = f.ledger?.[0]?.lines.find(l => l.id === id);
      panel(this, cx, cy, cardW, cardH, { accent: m ? C.teal : C.plumHi, accentHi: m ? C.tealHi : C.plumHi, fill: 0x2b2b39 });
      txt(cx + 12, cy + 10, `${r.icon}  ${r.name}`, 14, '#ffe9a8', { bold: true });
      const here = c.restaurant === id;
      let line = m ? `GM ${m.name} · skill ${'★'.repeat(m.skill)}${'☆'.repeat(3 - m.skill)}` : here ? "You're running it" : 'No manager: it stays closed';
      if (m && last) line += last.stars == null ? ' · day off (you were here)' : ` · last day $${last.earned}, ${last.stars}★`;
      txt(cx + 12, cy + 32, line, 12, '#c9c9d6', { wrap: cardW - 130 });
      txt(cx + 12, cy + cardH - 22, m ? `Wage $${GM_WAGE}/day from the takings` : `Hire for $${GM_HIRE}, then $${GM_WAGE}/day`, 11, '#8fb6ff');
      if (!m) {
        const ok = canHireGM(c, id);
        this.button(cx + cardW - 62, cy + cardH - 30, 100, 34, `Hire $${GM_HIRE}`, () => {
          const gm = hireGM(c, id);
          if (gm) { saveCareer(c); Sfx.play('cash'); this.build(); } else Sfx.play('error');
        }, ok, !ok);
      } else if (trainCostGM(m)) {
        const cost = trainCostGM(m), ok = c.money >= cost;
        this.button(cx + cardW - 62, cy + cardH - 30, 100, 34, `Train $${cost}`, () => {
          if (trainGM(c, id)) { saveCareer(c); Sfx.play('cash'); this.build(); } else Sfx.play('error');
        }, ok, !ok);
      }
    });
    y += Math.ceil(ids.length / cols) * (cardH + gap);
    // The ledger: the last few days.
    const led = (f.ledger || []).slice(0, 5);
    if (led.length) {
      txt(x0, y + 4, 'Ledger: ' + led.map(d => `day ${d.day} ${d.total >= 0 ? '+' : '−'}$${Math.abs(d.total)}`).join('  ·  '), 12, '#9a9aae', { wrap: fullW });
      y += 30;
    }
    return y + 8;
  }

  button(cx, cy, w, h, label, fn, primary = false, dim = false) {
    const b = new UIButton(this, { x: cx, y: cy, w, h, label, primary, size: Math.max(13, Math.min(17, Math.round(h * 0.38))),
      onClick: () => { if (!this._drag?.moved) fn(); } });
    if (dim) b.setAlpha(0.55);
    this._uiButtons?.push(b);
    return b;
  }

  /** After build(): one focus group over every button, in a spatial layout. */
  setupFocus() {
    this._quietFocus = true;   // opening the Shop shouldn't jump the scroll
    this.focusGroup = new FocusGroup(this, this._uiButtons, {
      spatial: true, startActivates: false,
      onBack: () => this.scene.start('Menu'),
      onFocus: (b, fromPointer) => { if (!fromPointer && !this._quietFocus) this.scrollToShow(b); },
    });
    if (this._focusPt) this.focusGroup.focusNearest(this._focusPt);
    else {
      // First visit: Start Day, so A / Enter still starts the day straight away.
      const i = this._uiButtons.findIndex(b => b.startDay);
      if (i >= 0) { this.focusGroup.index = -1; this.focusGroup.focus(i, false); }
    }
    this._quietFocus = false;
  }

  /** Scroll just enough to bring a focused button into view. */
  scrollToShow(b) {
    const cam = this.cameras.main, r = b.getBounds(), h = this.scale.height, m = 60;
    let to = cam.scrollY;
    if (r.top < cam.scrollY + m) to = r.top - m;
    else if (r.bottom > cam.scrollY + h - m) to = r.bottom - h + m;
    to = Phaser.Math.Clamp(to, 0, this.maxScroll || 0);
    if (to === cam.scrollY) return;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollY: to, duration: 160, ease: 'Quad.out' });
  }

  /** Controller: Start starts the day; the focus group does the rest. */
  update() {
    Pad.poll();
    // Start (any controller) starts the day; everything else is the focus group.
    for (let i = 0; i < Math.max(1, Pad.count()); i++) if (Pad.pressed('start', i)) { this.startDay(); return; }
    this.focusGroup?.update();
  }

  startDay() {
    Sfx.play('click');
    this.scene.start('Game', { mode: 'career' });
  }
}
