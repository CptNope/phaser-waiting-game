// Riverside Ballpark (restaurants with `stands: true`).
//
// The ballpark runs on innings. Between innings the concession window gets
// its rush (takeout, see takeout.js; GuestGen clusters arrivals at the
// breaks). While the game is on, fans in the stands put a hand up for a hot
// dog, peanuts, popcorn or a soda: load the hawker tray at the vendor cart
// by the stands, walk the aisles and sell. A fan who waits too long
// gives up. The seventh-inning stretch stands everyone up for a song.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE, GUEST_CHARACTERS, charKeys } from '../data/catalog.js';
import { art } from '../data/art.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { besideTile, charDepth, artSprite, CHAR_ORIGIN_Y } from './shared.js';

export const INNINGS = 9;
export const BREAK_S = 10;          // the break between innings
export const WANT_S = 18;           // how long a fan holds a hand up
export const HAWK_TIP = 0.3;        // up to 30% on top, by how quickly you got there
const SIT_DOWN = 3;                 // the seated strip's facing-the-viewer frame
const IDLE_DOWN = 3;

export const BallparkMixin = {
  initBallpark() {
    this.fans = [];
    this.hawkSold = 0;
    this.hawkMissed = 0;
    this.inning = 0;
    this.inningBreak = true;
    this.parkScore = { home: 0, away: 0 };
    this.scoreboardText?.destroy();
    this.scoreboardText = null;
    const r = this.restaurant;
    if (!r?.stands || !this.plan.kitchen) return;
    // What the vendors sell: each item, or its stand-in until its icon is drawn.
    this.hawkItems = (r.hawkItems || [])
      .map(h => [h.item, ...(h.fallbacks || [])].find(id => this.menuById.has(id)))
      .filter(Boolean);
    if (!this.hawkItems.length) return;
    this.inningLen = this.shiftTime / INNINGS;
    this.nextWant = 4;
    this.drawStands(r.stands);
    // The vendor cart at the end of the aisles: load the hawker tray there.
    const t = this.hawkTile = r.hawkCart || besideTile(this, this.plan.kitchen, [1, -1]) || this.plan.kitchen;
    const x = (t.x + 0.5) * TILE, y = (t.y + 0.5) * TILE;
    this.hawkBox = artSprite(this, 'venue/hawker-box', x, y, TILE * 0.8)
      || this.add.text(x, y, '🌭', { fontSize: '22px' }).setOrigin(0.5);
    this.hawkBox.setDepth(charDepth(y) + 0.01);
    this.worldOnly(this.hawkBox);
    this.scoreboardText = this.add.text(this.scale.width / 2, this.hudBarHeight() * 2 + 6, '', {
      fontFamily: 'monospace', fontSize: '13px', color: '#ffd36b', backgroundColor: 'rgba(16,40,24,0.85)', padding: { x: 8, y: 4 },
    }).setOrigin(0.5, 0).setDepth(1001);
    this.uiOnly(this.scoreboardText);
    this.updateScoreboard();
  },

  /** Bleacher rows with a fan on every seat. */
  drawStands(rows) {
    const g = this.add.graphics().setDepth(1.5);
    this.worldOnly(g);
    const plank = art('venue/bleacher');
    let n = 0;
    for (const row of rows) {
      for (let x = row.x0; x <= row.x1; x++) {
        if (this.solids[this.idx(x, row.y)]) continue;
        const px = x * TILE, py = row.y * TILE;
        if (plank) { const im = artSprite(this, 'venue/bleacher', px + TILE / 2, py + TILE / 2, TILE); im.setDepth(1.5); this.worldOnly(im); }
        else {
          g.fillStyle(0x8a8f98, 1).fillRect(px, py + TILE * 0.45, TILE, TILE * 0.35);
          g.fillStyle(0x5c6068, 1).fillRect(px, py + TILE * 0.8, TILE, 4);
        }
        // Fans fill most seats; the odd gap reads as a real crowd.
        if (((x * 7 + row.y * 3) % 5) === 0) continue;
        const name = GUEST_CHARACTERS[(n++ * 5 + x + row.y) % GUEST_CHARACTERS.length];
        const keys = charKeys(name);
        const sit = this.textures.exists(keys.sit);
        const cx = px + TILE / 2, cy = py + TILE / 2 + 6;
        const sprite = this.add.image(cx, cy, sit ? keys.sit : keys.idle, sit ? SIT_DOWN : IDLE_DOWN)
          .setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(charDepth(cy));
        this.worldOnly(sprite);
        this.fans.push({ x, y: row.y, sprite, keys, sit, want: null, until: 0, bubble: null });
      }
    }
  },

  /** Once a second (from tickShift). */
  tickBallpark() {
    if (!this.fans?.length || !this.inningLen) return;
    const into = this.elapsed / this.inningLen;
    const inning = Math.min(INNINGS, Math.floor(into) + 1);
    const breakNow = this.elapsed - (inning - 1) * this.inningLen < BREAK_S && !this.doorsClosed;
    if (inning !== this.inning) {
      this.inning = inning;
      if (inning === 7) this.stretch();
      else if (inning > 1) this.announce(`⚾ Middle of the ${ordinal(inning - 1)}: the concession line fills up`);
      else this.announce('⚾ Play ball! Fans in the stands want hot dogs and drinks: load the hawker tray at the vendor cart by the stands.');
    }
    // A little game going on: now and then somebody scores.
    if (!breakNow && Math.random() < 0.03) {
      const side = Math.random() < 0.55 ? 'home' : 'away';
      this.parkScore[side]++;
      if (side === 'home') { this.cheer(); Sfx.play('fanfare'); }
    }
    this.inningBreak = breakNow;
    // Fans put their hands up while the game's on.
    if (!breakNow && !this.doorsClosed && this.elapsed >= this.nextWant) {
      // The seventh is the hungriest inning.
      this.nextWant = this.elapsed + (this.inning === 7 ? 1.5 + Math.random() * 1.5 : 3 + Math.random() * 3);
      const idle = this.fans.filter(f => !f.want);
      const f = idle[Math.floor(Math.random() * idle.length)];
      if (f) this.fanWants(f, this.hawkItems[Math.floor(Math.random() * this.hawkItems.length)]);
    }
    for (const f of this.fans) {
      if (f.want && this.elapsed >= f.until) {
        this.hawkMissed++;
        this.popText(f.sprite.x, f.sprite.y - 60, 'Never mind…', '#c8c8d0');
        this.clearWant(f);
      }
    }
    this.updateScoreboard();
  },

  updateScoreboard() {
    const t = this.scoreboardText;
    if (!t) return;
    const half = !this.inningBreak || this.inning <= 1 ? `${ordinal(this.inning || 1)} inning`
      : this.inning === 7 ? '7th-inning stretch' : `Mid ${ordinal(this.inning - 1)}`;
    t.setText(`⚾ ${half}   HOME ${this.parkScore.home} - ${this.parkScore.away} AWAY   Sold ${this.hawkSold}`);
    t.setPosition(this.scale.width / 2, this.hudBarHeight() * 2 + 6);
    t.setFontSize(this.scale.width < 560 ? '11px' : '13px');
  },

  fanWants(f, item) {
    f.want = item;
    f.until = this.elapsed + WANT_S;
    f.since = this.elapsed;
    const it = this.menuById.get(item);
    const c = this.add.container(f.sprite.x, f.sprite.y - 74).setDepth(60);
    const bg = this.add.circle(0, 0, 15, 0xffffff, 0.95).setStrokeStyle(2, 0x1b1b22);
    c.add(bg);
    if (it && this.textures.exists(it.sheet)) {
      const icon = this.add.image(0, 0, it.sheet, it.frame).setDisplaySize(24, 24);
      if (it.tint != null) icon.setTint(it.tint);
      c.add(icon);
    }
    this.worldOnly(c);
    f.bubble = c;
    // Hand up: stand from the seat for a moment.
    if (f.sit) f.sprite.setTexture(f.keys.idle, IDLE_DOWN);
    if (Settings.motion()) this.tweens.add({ targets: c, y: c.y - 4, duration: 400, yoyo: true, repeat: -1 });
  },

  clearWant(f) {
    f.want = null;
    f.bubble?.destroy();
    f.bubble = null;
    if (f.sit) f.sprite.setTexture(f.keys.sit, SIT_DOWN);
  },

  /** interactionCandidates(): the commissary and every fan with a hand up. */
  ballparkCandidates() {
    const out = [];
    if (!this.fans?.length) return out;
    const room = this.carryCap - this.carrying.length;
    out.push({
      key: 'hawk', tiles: [this.hawkTile], actionable: room > 0,
      label: room > 0 ? `Load the hawker tray (${room})` : 'Tray full', run: () => this.loadHawkTray(),
    });
    for (const f of this.fans) {
      if (!f.want) continue;
      const has = this.carrying.some(c => c.type === 'hawk' && c.item === f.want);
      out.push({
        key: 'fan', tiles: [{ x: f.x, y: f.y }], actionable: has,
        label: has ? `Sell ${this.itemName(f.want)}` : `Wants ${this.itemName(f.want)}`, run: () => this.sellToFan(f),
      });
    }
    return out;
  },

  /** Fill the tray, a mix weighted toward what the stands are asking for. */
  loadHawkTray() {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    // What fans are asking for that isn't on the tray yet, then one of each.
    const want = this.fans.filter(f => f.want).map(f => f.want);
    for (const c of this.carrying) {
      const k = c.type === 'hawk' ? want.indexOf(c.item) : -1;
      if (k >= 0) want.splice(k, 1);
    }
    for (let i = 0; i < room; i++) {
      const item = want.shift() || this.hawkItems[i % this.hawkItems.length];
      this.carrying.push({ type: 'hawk', item, guest: null });
    }
    Sfx.play('pickup');
    this.bumpCombo();
    this.hint('Tray loaded. Walk the aisles and sell to fans with a hand up.');
  },

  sellToFan(f) {
    const i = this.carrying.findIndex(c => c.type === 'hawk' && c.item === f.want);
    if (i < 0) { Sfx.play('blip'); this.hint(`Load a ${this.itemName(f.want)} at the vendor cart.`); return; }
    this.carrying.splice(i, 1);
    const left = Math.max(0, (f.until - this.elapsed) / WANT_S);
    const price = this.itemPrice(f.want);
    const pay = Math.round(price * (1 + HAWK_TIP * left) * (this.mods.tipMult ?? 1));
    this.addMoney(pay);
    this.hawkSold++;
    Sfx.play('cash');
    this.bumpCombo();
    this.popText(f.sprite.x, f.sprite.y - 70, `+$${pay}`, '#ffe9a8');
    this.clearWant(f);
  },

  /** A home run: the stands jump. */
  cheer() {
    if (!Settings.motion()) return;
    for (const f of this.fans) this.tweens.add({ targets: f.sprite, y: f.sprite.y - 8, duration: 120, yoyo: true, delay: Math.random() * 200 });
  },

  /** The seventh-inning stretch: everyone up for a song, and a little extra appetite. */
  stretch() {
    this.announce('⚾ Seventh-inning stretch! Everyone\'s on their feet, and hungry.');
    Sfx.play('fanfare');
    for (const f of this.fans) if (f.sit && !f.want) f.sprite.setTexture(f.keys.idle, IDLE_DOWN);
    this.time.delayedCall(BREAK_S * 1000, () => { for (const f of this.fans || []) if (f.sit && !f.want) f.sprite.setTexture(f.keys.sit, SIT_DOWN); });
    this.nextWant = this.elapsed + BREAK_S;
  },

  /** Last call: hands come down. */
  closeBallpark() {
    for (const f of this.fans || []) if (f.want) this.clearWant(f);
    if (this.scoreboardText) this.scoreboardText.setText(`⚾ Final   HOME ${this.parkScore.home} - ${this.parkScore.away} AWAY   Sold ${this.hawkSold}`);
  },
};

function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
}
