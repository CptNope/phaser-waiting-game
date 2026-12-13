// What the player reads: the HUD, table markers, attention bubbles, emotes and off-screen arrows.
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { scenarioStat } from '../data/scenarios.js';
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { TILE } from '../data/catalog.js';
import { art } from '../data/art.js';
import { rating, starString } from '../data/career.js';
import { Settings } from '../core/Settings.js';
import { UPSELL_S, COMBO_MAX, COMBO_STEP, EMOTE_SCALE, PATIENCE_STATES, INTERACTABLE_STATES } from './shared.js';

export const HudMixin = {
  /** Continuous responsive HUD font size (px) based on viewport width. */
  hudFontSize() {
    const w = this.scale.width;
    // Smooth linear interpolation: 11px at 320px → 16px at 1200px
    return Math.round(Phaser.Math.Clamp(11 + (w - 320) * (5 / 880), 11, 16) * Settings.textScale());
  },

  /** Responsive HUD bar height. */
  hudBarHeight() {
    const w = this.scale.width;
    if (w < 500) return 28;
    if (w < 900) return 32;
    return 36;
  },

  /**
   * Reposition HUD elements after a viewport resize. Two full-width rows:
   * status (Served/Score/Tables/…) + time on row 1, the carry tray on its
   * own row 2 directly below. Row 2 existing as a dedicated line (not a
   * right-aligned label sharing row 1 with an unbounded, ever-growing status
   * string) is what fixes it disappearing on narrow/mobile viewports — a
   * long row-1 string used to visually run straight over it.
   */
  repositionHUD() {
    const w = this.scale.width, h = this.scale.height;
    const barH = this.hudBarHeight();
    const mainFont = `${this.hudFontSize()}px`;
    const hintFont = `${Math.max(10, this.hudFontSize() - 2)}px`;
    const pad = Math.max(6, Math.round(barH * 0.2));
    this.hudBg?.setSize(w, barH);
    this.scoreText?.setPosition(pad, Math.round((barH - this.hudFontSize()) / 2));
    this.scoreText?.setFontSize(mainFont);
    this.timeText?.setPosition(w - pad, Math.round((barH - this.hudFontSize()) / 2));
    this.timeText?.setFontSize(mainFont);
    this.carryBg?.setPosition(0, barH);
    this.carryBg?.setSize(w, barH);
    this.carryText?.setPosition(pad, barH + Math.round((barH - this.hudFontSize()) / 2));
    this.carryText?.setFontSize(mainFont);
    this.comboText?.setPosition(w - pad, barH + Math.round((barH - this.hudFontSize()) / 2));
    this.comboText?.setFontSize(mainFont);
    // Hint text: above mobile controls area on small screens
    const hintY = w < 900 ? h - 180 : h - 24;
    this.hintText?.setPosition(w / 2, hintY);
    this.hintText?.setFontSize(hintFont);
    this.hintText?.setWordWrapWidth(Math.min(560, w - 32));
    if (this.tutorial?.active) this.tutorial.layout();
    this.layoutBook?.();
    this._traySig = null;
  },

  setupHUD() {
    const barH = this.hudBarHeight();
    const mainFont = `${this.hudFontSize()}px`;
    const hintFont = `${Math.max(10, this.hudFontSize() - 2)}px`;
    const pad = Math.max(6, Math.round(barH * 0.2));
    this.hudBg = this.add.rectangle(0, 0, this.scale.width, barH, 0x000000, 0.55).setOrigin(0).setDepth(1000);
    this.scoreText = this.add.text(pad, Math.round((barH - this.hudFontSize()) / 2), '', { fontFamily: 'system-ui', fontSize: mainFont, color: '#ffe9a8' }).setDepth(1001);
    this.timeText = this.add.text(this.scale.width - pad, Math.round((barH - this.hudFontSize()) / 2), '', { fontFamily: 'system-ui', fontSize: mainFont, color: '#e6e6f0' }).setOrigin(1, 0).setDepth(1001);
    // Row 2: the carry tray, always its own full-width line.
    this.carryBg = this.add.rectangle(0, barH, this.scale.width, barH, 0x000000, 0.55).setOrigin(0).setDepth(1000);
    this.carryText = this.add.text(pad, barH + Math.round((barH - this.hudFontSize()) / 2), '', { fontFamily: 'system-ui', fontSize: mainFont, color: '#9aff9a' }).setDepth(1001);
    // The combo sits at the right end of the tray row.
    this.comboText = this.add.text(this.scale.width - pad, barH + Math.round((barH - this.hudFontSize()) / 2), '', { fontFamily: 'system-ui', fontSize: mainFont, fontStyle: 'bold', color: '#ff9ad5' }).setOrigin(1, 0).setDepth(1001);
    // The tray as pictures of what's on it (drinks, dishes, dirty plates),
    // with a little backing chip each so dark sprites read on the HUD.
    this.trayIcons = [];
    for (let i = 0; i < 8; i++) {
      const chip = this.add.rectangle(0, 0, 28, 28, 0xffffff, 0.14).setDepth(1001).setVisible(false);
      const img = this.add.image(0, 0, 'kitchen', 0).setDepth(1002).setVisible(false);
      img.chip = chip;
      this.trayIcons.push(img);
      this.uiOnly(chip, img);
    }
    const hintY = this.scale.width < 900 ? this.scale.height - 180 : this.scale.height - 24;
    // Dark pill behind the hint: pale text straight on the beige floor was
    // close to unreadable.
    this.hintText = this.add.text(this.scale.width / 2, hintY, '', {
      fontFamily: 'system-ui', fontSize: hintFont, color: '#e6ecff',
      backgroundColor: 'rgba(20,20,28,0.78)', padding: { x: 10, y: 5 },
      align: 'center', wordWrap: { width: Math.min(560, this.scale.width - 32) }
    }).setOrigin(0.5).setDepth(1001).setVisible(false);
    // HUD renders only on the fixed UI camera — no zoom/follow distortion.
    this.uiOnly([this.hudBg, this.carryBg, this.scoreText, this.timeText, this.carryText, this.comboText, this.hintText]);
    this.updateHUD();
  },

  updateHUD() {
    const waiting = this.waitingGroups.reduce((n, g) => n + g.length, 0);
    const barWaiting = this.barWaitingGroups.reduce((n, g) => n + g.length, 0);
    const activeTables = this.activeTableCount(this.plan.tables.filter(t => !t.isBar));
    // The status row must never run into the time display: essentials
    // first, then optional counters only while they fit (nothing here is
    // otherwise unavailable: the pickup labels and the tray show the rest).
    const narrow = this.scale.width < 560;
    const parts = [`$${this.score}`, `Served ${this.served}`, `Tables ${activeTables}/${this.maxActiveTables}`];
    if (this.mode === 'career') parts.unshift(narrow ? `D${this.career.day}` : `Day ${this.career.day} ${starString(rating(this.career))}`);
    if (this.mode === 'daily') parts.unshift('Daily');
    if (this.mode === 'scenario') parts.unshift(`${this.scenario.icon} ${scenarioStat(this.scenario, this)}/${this.scenario.tiers[this.scenario.tiers.length - 1].at}`);
    const optional = [];
    if (!narrow) {
      parts.splice(parts.indexOf(`Served ${this.served}`) + 1, 0, `Unhappy ${this.angry}`);
      if (waiting > 0) optional.push(`Waiting ${waiting}`);
      if (barWaiting > 0) optional.push(`Bar wait ${barWaiting}`);
      if (this.readyFood.length > 0) optional.push(`Food ready ${this.readyFood.length}`);
      if (this.readyDrinks.length > 0) optional.push(`Drinks ready ${this.readyDrinks.length}`);
      if (this.dirtyTables.size > 0) optional.push(`Dirty ${this.dirtyTables.size}`);
      if (this.host?.party) optional.push(`Seating ${this.host.party.length}`);
    }
    this.timeText.setText(!this.shiftActive ? 'Shift over'
      : this.doorsClosed ? 'Last call'
      : this.mode !== 'free' ? `Doors close ${this.formatTime(this.shiftTime)}`
      : `Time ${this.formatTime(this.shiftTime)}`);
    const room = this.timeText.x - this.timeText.width - 16 - this.scoreText.x;
    let shown = optional.length;
    this.scoreText.setText([...parts, ...optional].join('  •  '));
    while (shown > 0 && this.scoreText.width > room) {
      shown--;
      this.scoreText.setText([...parts, ...optional.slice(0, shown)].join('  •  '));
    }
    const comboLabel = this.combo < 2 ? '' : narrow ? `Combo ${this.combo}`
      : `Combo ${this.combo}  +${Math.round(Math.min(this.combo, COMBO_MAX) * COMBO_STEP * 100)}% tips`;
    if (this.comboText.text !== comboLabel) this.comboText.setText(comboLabel);

    // Pickup labels double as counters, and light up when something's waiting.
    const wrongAtPass = this.readyFood.filter(o => o.wrong).length;
    this.setPickupLabel(this.foodPickupLabel, wrongAtPass ? `FOOD PICKUP · ${wrongAtPass} WRONG` : 'FOOD PICKUP', this.readyFood.length, '#ffe9a8');
    this.setPickupLabel(this.drinkPickupLabel, 'DRINK PICKUP', this.readyDrinks.length, '#a8e6ff');
    this.updateTakeoutLabel?.();

    this.updateTray();
  },

  /** Row 2 of the HUD: "Tray 2/4" and an icon per item, rebuilt only on change. */
  updateTray() {
    this.setCarry(this.waiterCarry, this.carrying);
    const sig = this.carrying.map(c => c.item).join(',') + '|' + this.carryCap + '|' + this.scale.width + '|' + (this.players?.[1]?.carrying.length ?? '');
    if (sig === this._traySig) return;
    this._traySig = sig;
    const p2 = this.players?.[1];
    const p2tray = p2 ? `   P2 ${p2.carrying.length}/${this.carryCap}` : '';
    this.carryText.setText((p2 ? 'P1 ' : '') + (this.carrying.length ? `Tray ${this.carrying.length}/${this.carryCap}` : `Tray empty (holds ${this.carryCap})`) + p2tray);
    const barH = this.hudBarHeight();
    const size = Math.min(26, barH - 6);
    const y = barH + barH / 2;
    let x = this.carryText.x + this.carryText.width + 12 + size / 2;
    this.trayIcons.forEach((img, i) => {
      const c = this.carrying[i];
      if (!c) { img.setVisible(false); img.chip.setVisible(false); return; }
      const item = c.type === 'dirty_dish' ? { sheet: 'kitchen', frame: 354, tint: 0x9a9a9a } : this.menuById.get(c.item);
      if (!item || !this.textures.exists(item.sheet)) { img.setVisible(false); img.chip.setVisible(false); return; }
      img.setTexture(item.sheet, item.frame).setDisplaySize(size, size).setPosition(x, y).setVisible(true);
      if (item.tint != null) img.setTint(item.tint); else img.clearTint();
      img.chip.setPosition(x, y).setSize(size + 4, size + 4).setDisplaySize(size + 4, size + 4).setVisible(true);
      x += size + 8;
    });
  },

  setPickupLabel(label, name, n, color) {
    if (!label) return;
    const key = `${name}${n}`;
    if (label._key === key) return;
    label._key = key;
    label.setText(n ? `${name} · ${n} READY` : name);
    label.setBackgroundColor(n ? '#9aff9a' : color);
    label.setFontSize(n ? 11 : 9);
  },

  /**
   * One timer for the hint line. Each hint used to schedule its own 3 s
   * clear, so an older hint's timer would wipe a newer message early.
   */
  hint(msg) {
    this.hintText.setText(msg).setVisible(!!msg);
    this._hintTimer?.remove(false);
    this._hintTimer = this.time.delayedCall(3000, () => { if (this.hintText?.active) this.hintText.setText('').setVisible(false); });
  },

  /** Floating "+12" style text that drifts up and fades (world space). */
  popText(x, y, str, color = '#ffe9a8') {
    const t = this.add.text(x, y, str, {
      fontFamily: 'system-ui', fontSize: '14px', fontStyle: 'bold', color,
      stroke: '#1b1b22', strokeThickness: 3
    }).setOrigin(0.5).setDepth(80);
    this.worldOnly(t);
    this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  },

  /** Does this dine-in guest need the waiter to come take an order? */
  needsOrder(g) {
    return !g.table?.isBar && (g.state === 'seated' || g.state === 'drink_served');
  },

  /** 'order' | 'check' | null — what the "!"/"$" marker over a guest shows. */
  needsAttention(g) {
    if (this.needsOrder(g)) return 'order';
    if (!g.table?.isBar && g.state === 'wants_check') return 'check';
    if (g.state === 'finished') return 'dessert';
    // Only shown once their bubbles are drawn: nearly out of patience, and
    // waiting on food or drinks.
    if (!g.table?.isBar && PATIENCE_STATES.has(g.state) && g.seat &&
        g.patience / g.maxPatience < 0.25 && art('emotes/impatient')) return 'impatient';
    if (!g.table?.isBar && (g.state === 'ordered_food' || g.state === 'ordered_drink') &&
        art('emotes/waiting')) return 'waiting';
    return null;
  },

  /**
   * "!" over every dine-in guest waiting for the waiter to take an order.
   * Before this, a seated guest looked exactly the same whether they'd been
   * served or not — you had to remember which tables you'd visited.
   */
  updateAttention() {
    this.updateTableMarkers();
    for (const g of this.guests) {
      // Guests at a dine-in table share one marker (updateTableMarkers).
      const atTable = g.seat && g.table && !g.table.isBar;
      const need = atTable ? null : this.needsAttention(g);
      if (g.attn && g.attnKind !== need) { g.attn.destroy(); g.attn = null; }
      if (need && !g.attn) {
        const c = this.add.container(g.sprite.x, g.sprite.y - 92).setDepth(61);
        const emote = art(`emotes/${need}`);
        if (emote) {
          // The drawn speech bubble, once it exists.
          const img = this.add.image(0, 6, emote.sheet, emote.frame).setScale(EMOTE_SCALE);
          c.add(img);
          this.worldOnly(c, img);
        } else if (need === 'dessert') {
          // Until emotes/dessert is drawn: the dessert they'd go for, in a bubble.
          const item = this.menuById.get(g.dessert) || this.menuById.get(g.drink);
          const dot = this.add.circle(0, 0, 13, 0xffffff).setStrokeStyle(2, 0xff9ad5);
          const icon = this.add.image(0, 0, item?.sheet || 'kitchen', item?.frame ?? 0).setDisplaySize(20, 20);
          if (item?.tint != null) icon.setTint(item.tint);
          c.add([dot, icon]);
          this.worldOnly(c, dot, icon);
        } else {
          const check = need === 'check';
          const dot = this.add.circle(0, 0, 9, check ? 0x7ee08a : 0xffd24a).setStrokeStyle(2, 0x1b1b22);
          const mark = this.add.text(0, 0, check ? '$' : '!', { fontFamily: 'system-ui', fontSize: '13px', fontStyle: 'bold', color: '#1b1b22' }).setOrigin(0.5);
          c.add([dot, mark]);
          this.worldOnly(c, dot, mark);
        }
        if (need === 'dessert') {
          // A ring that empties as the offer window closes.
          const ring = this.add.graphics();
          c.add(ring);
          this.worldOnly(c, ring);
          g.upsellRing = ring;
        }
        if (need === 'order' || need === 'check' || need === 'impatient' || need === 'dessert') {
          if (Settings.motion()) this.tweens.add({ targets: c, scale: 1.18, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
        g.attn = c;
        g.attnKind = need;
      }
      this.updateTableProp(g);
    }
  },

  /**
   * What a dine-in guest needs from the waiter, most urgent first:
   * check > dessert offer > order > deliver (their order is ready at the
   * pass or on a tray) > waiting on the kitchen / bar > nothing.
   */
  guestNeed(g) {
    if (g.state === 'wants_check') return 'check';
    if (g.state === 'finished') return 'dessert';
    if (this.needsOrder(g)) return 'order';
    if (g.state === 'ordered_drink' || g.state === 'ordered_food') {
      const type = g.state === 'ordered_drink' ? 'drink' : 'food';
      const queue = type === 'drink' ? this.readyDrinks : this.readyFood;
      const onTray = (this.players || [{ carrying: this.carrying }]).some(p => (p === this.activePlayer ? this.carrying : p.carrying).some(c => c.guest === g && c.type === type));
      return onTray || queue.some(o => o.guest === g && !o.wrong) ? 'deliver' : 'waiting';
    }
    return null;
  },

  /**
   * One marker per occupied table, in the middle of it, showing the most
   * urgent thing the table needs (with a count when several guests need it)
   * and a ring for the table's patience: the least patient guest there. It
   * replaces per-guest bubbles, which stacked up and drifted over the walls.
   */
  updateTableMarkers() {
    this.tableMarkers ??= new Map();
    const RANK = { check: 5, dessert: 4, order: 3, deliver: 2, waiting: 1 };
    const byTable = new Map();
    for (const g of this.guests) {
      if (!g.seat || !g.table || g.table.isBar || !INTERACTABLE_STATES.has(g.state)) continue;
      if (!byTable.has(g.table)) byTable.set(g.table, []);
      byTable.get(g.table).push(g);
    }
    for (const [t, m] of this.tableMarkers) {
      if (!byTable.has(t)) { m.c.destroy(); this.tableMarkers.delete(t); }
    }
    for (const [t, gs] of byTable) {
      let need = null, count = 0;
      for (const g of gs) {
        const n = this.guestNeed(g);
        if (!n) continue;
        if (!need || RANK[n] > RANK[need]) { need = n; count = 1; } else if (n === need) count++;
      }
      let m = this.tableMarkers.get(t);
      const key = need ? `${need}${count}` : '';
      if (m && m.key !== key) { m.c.destroy(); this.tableMarkers.delete(t); m = null; }
      if (!need) continue;
      if (!m) {
        m = this.makeTableMarker(t, need, count, gs);
        m.key = key;
        this.tableMarkers.set(t, m);
      }
      // Ring: the dessert window while offering, otherwise patience.
      const ring = m.ring;
      ring.clear();
      let f, color;
      if (need === 'dessert') {
        f = Math.min(...gs.filter(g => g.state === 'finished').map(g => (g.upsellLeft ?? 0) / UPSELL_S));
        color = f > 0.35 ? 0xff9ad5 : 0xff6c6c;
      } else {
        const waiting = gs.filter(g => PATIENCE_STATES.has(g.state));
        if (!waiting.length) continue;
        f = Math.min(...waiting.map(g => Math.max(0, g.patience / g.maxPatience)));
        const pal = this.patiencePalette(false);
        color = f > 0.5 ? pal[0] : f > 0.25 ? pal[1] : pal[2];
      }
      const r = m.radius + 5;
      ring.lineStyle(4, 0x1b1b22, 0.55).strokeCircle(0, 0, r);
      ring.lineStyle(3, color, 1).beginPath().arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.max(0, f) * Math.PI * 2, false).strokePath();
      // Nearly out of patience: the marker shakes.
      m.c.x = m.x + (f < 0.25 && need !== 'dessert' ? Math.sin(this.time.now / 45) * 2 : 0);
    }
  },

  makeTableMarker(t, need, count, gs) {
    const c0 = this.tableCenter(t);
    const x = c0.x * TILE + TILE / 2, y = c0.y * TILE + TILE / 2;
    const c = this.add.container(x, y).setDepth(62);
    const look = {
      check:   { fill: 0xffffff, stroke: 0x2f9e5a, text: '$', color: '#1f7a42' },
      dessert: { fill: 0xffffff, stroke: 0xff9ad5 },
      order:   { fill: 0xffd24a, stroke: 0x1b1b22, text: '!', color: '#1b1b22' },
      deliver: { fill: 0xffffff, stroke: 0x4f8fe0 },
      waiting: { fill: 0xd9d9e3, stroke: 0x6b6b7a, text: '···', color: '#4a4a5a' },
    }[need];
    const radius = need === 'waiting' ? 11 : 15;
    const emote = art(`emotes/${need === 'deliver' ? 'waiting' : need}`);
    // With the drawn bubble inside, a white disc keeps it readable.
    const fill = emote && need === 'order' ? 0xffffff : look.fill;
    const stroke = emote && need === 'order' ? 0xf0b400 : look.stroke;
    const parts = [this.add.circle(0, 0, radius, fill, need === 'waiting' ? 0.85 : 1).setStrokeStyle(3, stroke)];
    if (emote && need !== 'deliver') {
      parts.push(this.add.image(0, 2, emote.sheet, emote.frame).setScale(EMOTE_SCALE * 0.85));
    } else if (need === 'dessert' || need === 'deliver') {
      // The dish itself: what they'd like for dessert, or what to bring.
      const g = gs.find(g => this.guestNeed(g) === need);
      const id = need === 'dessert' ? (g?.dessert || g?.drink) : (g?.state === 'ordered_drink' ? g.drink : g?.food);
      const item = this.menuById.get(id);
      const icon = this.add.image(0, 0, item?.sheet || 'kitchen', item?.frame ?? 0).setDisplaySize(radius * 1.45, radius * 1.45);
      if (item?.tint != null) icon.setTint(item.tint);
      parts.push(icon);
    } else {
      parts.push(this.add.text(0, need === 'waiting' ? -1 : 0, look.text, {
        fontFamily: 'system-ui', fontSize: need === 'waiting' ? '12px' : '18px', fontStyle: 'bold', color: look.color,
      }).setOrigin(0.5));
    }
    if (count > 1) {
      parts.push(this.add.circle(radius * 0.8, -radius * 0.8, 8, 0x1b1b22).setStrokeStyle(1, 0xffffff));
      parts.push(this.add.text(radius * 0.8, -radius * 0.8, String(count), { fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5));
    }
    const ring = this.add.graphics();
    c.add([ring, ...parts]);
    this.worldOnly(c, ring, ...parts);
    // Things the waiter should act on pulse; waiting doesn't.
    if (need !== 'waiting' && Settings.motion()) this.tweens.add({ targets: c, scale: 1.12, duration: 460, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (!this._markerHinted?.has(need)) {
      (this._markerHinted ??= new Set()).add(need);
      const say = {
        order: 'A yellow ! on a table: they\'re ready to order. Walk up and serve.',
        check: 'A green $ on a table: bring the check.',
        dessert: 'A dessert on a table: offer dessert before its ring runs out.',
        deliver: 'A dish on a table: their order is ready — pick it up and bring it over.',
        waiting: 'Grey dots: the kitchen or bar is working on it. The ring is the table\'s patience.',
      }[need];
      if (say && this.mode !== 'career' || say && this.career?.day > 1) this.hint(say);
    }
    return { c, ring, radius, x, y };
  },

  /**
   * Things on the table in front of a dine-in guest, once they're drawn: a
   * menu card while they decide, the check folder when they want to pay.
   */
  updateTableProp(g) {
    const want = !g.seat || g.table?.isBar ? null
      : g.state === 'seated' || g.state === 'finished' ? 'service/menu-card'
      : g.state === 'wants_check' ? 'service/check-folder' : null;
    const ref = want && art(want);
    const key = ref ? want : null;
    if (g.tableProp && g.tablePropKey !== key) { g.tableProp.destroy(); g.tableProp = null; }
    if (!ref || g.tableProp) return;
    const p = this.tableSpot(g);
    g.tableProp = this.add.image(p.x, p.y, ref.sheet, ref.frame).setDisplaySize(26, 26).setDepth(9);
    g.tablePropKey = key;
    this.worldOnly(g.tableProp);
  },

  /**
   * Patience bar colours, full → low. The colour-blind setting swaps
   * green/red for blue/orange/purple (Okabe-Ito), which stay distinct for
   * red-green colour blindness; the bar's length always carries it too.
   */
  patiencePalette(waiting) {
    if (Settings.get().colorblind) return waiting ? [0x56b4e9, 0xf0e442, 0xcc79a7] : [0x0072b2, 0xe69f00, 0xcc79a7];
    return waiting ? [0x8fb6ff, 0xffe9a8, 0xff6c6c] : [0x6cff6c, 0xffe9a8, 0xff6c6c];
  },

  /** Pop a drawn emote over someone for a moment (no-op until it's drawn). */
  popEmote(sprite, name) {
    const ref = art(`emotes/${name}`);
    if (!ref) return;
    const img = this.add.image(sprite.x, sprite.y - 86, ref.sheet, ref.frame).setScale(EMOTE_SCALE).setDepth(61);
    this.worldOnly(img);
    this.tweens.add({ targets: img, y: img.y - 18, alpha: 0, delay: 600, duration: 700, onComplete: () => img.destroy() });
  },

  /** Pool of edge-of-screen arrows pointing at off-screen jobs. */
  setupOffscreenArrows() {
    this.arrowGfx = this.add.graphics().setDepth(1500);
    this.arrowTexts = [];
    for (let i = 0; i < 10; i++) {
      this.arrowTexts.push(this.add.text(0, 0, '', {
        fontFamily: 'system-ui', fontSize: '12px', fontStyle: 'bold', color: '#1b1b22'
      }).setOrigin(0.5).setDepth(1501).setVisible(false));
    }
    this.uiOnly(this.arrowGfx, this.arrowTexts);
  },

  /**
   * Jobs the camera can't see — a table that wants to order, food or drinks
   * waiting at the pass — get an arrow on the screen edge pointing at them.
   */
  updateOffscreenArrows() {
    const g = this.arrowGfx;
    g.clear();
    const jobs = [];
    const tablesSeen = new Set();
    for (const guest of this.guests) {
      const need = this.needsAttention(guest);
      // Only jobs for the waiter get an arrow (not "waiting" or "impatient").
      if ((need !== 'order' && need !== 'check' && need !== 'dessert') || tablesSeen.has(guest.table)) continue;
      tablesSeen.add(guest.table);
      const c = this.tableCenter(guest.table);
      const look = { check: [0x7ee08a, '$'], order: [0xffd24a, '!'], dessert: [0xff9ad5, '+'] }[need];
      jobs.push({ x: c.x * TILE + TILE / 2, y: c.y * TILE + TILE / 2, color: look[0], label: look[1] });
    }
    jobs.push(...(this.buffetJobs?.() || []));
    const hs = this.plan.host;
    if (hs && this.ringing) jobs.unshift({ x: hs.x * TILE + TILE / 2, y: hs.y * TILE + TILE / 2, color: 0xffe9a8, label: '☎' });
    const k = this.plan.kitchen, b = this.plan.bar;
    if (k && this.readyFood.length) jobs.push({ x: k.x * TILE + TILE / 2, y: k.y * TILE + TILE / 2, color: 0xffcf9e, label: String(this.readyFood.length) });
    if (b && this.readyDrinks.length) jobs.push({ x: b.x * TILE + TILE / 2, y: b.y * TILE + TILE / 2, color: 0xa8e6ff, label: String(this.readyDrinks.length) });

    const cam = this.cameras.main, view = cam.worldView;
    const sw = this.scale.width, sh = this.scale.height;
    const top = this.hudBarHeight() * 2 + 18, m = 18;
    const scx = sw / 2, scy = (top + sh) / 2;
    let used = 0;
    for (const j of jobs) {
      if (used >= this.arrowTexts.length) break;
      const sx = (j.x - view.x) * cam.zoom, sy = (j.y - view.y) * cam.zoom;
      if (sx > m && sx < sw - m && sy > top && sy < sh - m) continue;   // on screen
      // Walk from screen centre toward the job; stop at the inset edge.
      const dx = sx - scx, dy = sy - scy;
      const tx = dx ? ((dx > 0 ? sw - m : m) - scx) / dx : Infinity;
      const ty = dy ? ((dy > 0 ? sh - m : top) - scy) / dy : Infinity;
      const t = Math.min(tx, ty);
      const ex = scx + dx * t, ey = scy + dy * t;
      const ang = Math.atan2(dy, dx);
      g.fillStyle(j.color, 0.95).lineStyle(2, 0x1b1b22, 1);
      g.fillCircle(ex, ey, 11).strokeCircle(ex, ey, 11);
      const tip = { x: ex + Math.cos(ang) * 19, y: ey + Math.sin(ang) * 19 };
      const l = { x: ex + Math.cos(ang + 2.5) * 11, y: ey + Math.sin(ang + 2.5) * 11 };
      const r = { x: ex + Math.cos(ang - 2.5) * 11, y: ey + Math.sin(ang - 2.5) * 11 };
      g.fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
      this.arrowTexts[used].setPosition(ex, ey).setText(j.label).setVisible(true);
      used++;
    }
    for (let i = used; i < this.arrowTexts.length; i++) this.arrowTexts[i].setVisible(false);
  },
};
