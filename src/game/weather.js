// Weather you can see (data/weather.js says what each one does to the day).
//
// Rain and snow fall over the screen: heavily at outdoor places, faintly
// indoors (through the windows, as it were); a storm adds lightning, a
// heatwave a warm haze. Reduced motion keeps only the tint. Indoors, rain,
// storms and snow track water in: up to PUDDLE_MAX wet patches by the door,
// a new one every PUDDLE_EVERY_S. While any are there, people waiting to be
// seated lose patience PUDDLE_DRAIN times as fast. Mop them for PUDDLE_PAY.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { WEATHER } from '../data/weather.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { artSprite } from './shared.js';

export const PUDDLE_MAX = 2;
export const PUDDLE_EVERY_S = 35;
export const PUDDLE_DRAIN = 1.2;
export const PUDDLE_PAY = 2;

const TINT = { rain: [0x203050, 0.08], storm: [0x101828, 0.16], snow: [0xa8c0dc, 0.07], heat: [0xffa040, 0.07] };

export const WeatherMixin = {
  initWeather() {
    this.weatherFx?.forEach(o => o.destroy());
    this.weatherFx = [];
    this.puddles = [];
    this.puddlesMopped = 0;
    this.nextPuddle = null;
    this.nextLightning = null;
    const id = this.weatherId || 'clear';
    const w = WEATHER[id];
    if (id === 'clear') return;
    const outdoor = !!this.dayCfg?.outdoor;
    const W = this.scale.width, H = this.scale.height;
    // A tint over the room (on the UI camera, under the HUD).
    const [col, a] = TINT[id] || [0, 0];
    if (a) {
      const tint = this.add.rectangle(0, 0, W * 2, H * 2, col, outdoor ? a * 1.4 : a).setOrigin(0).setDepth(940);
      this.uiOnly(tint);
      this.weatherFx.push(tint);
    }
    // Falling rain or snow.
    if (Settings.motion() && (id === 'rain' || id === 'storm' || id === 'snow')) {
      this.weatherTextures();
      const snow = id === 'snow';
      const em = this.add.particles(0, -20, snow ? 'wx_snow' : 'wx_rain', {
        x: { min: -W * 0.2, max: W * 1.2 },
        speedY: snow ? { min: 50, max: 110 } : { min: 650, max: 900 },
        speedX: snow ? { min: -25, max: 25 } : { min: -120, max: -80 },
        lifespan: snow ? 9000 : 1400,
        quantity: snow ? 1 : id === 'storm' ? 4 : 2,
        frequency: snow ? 120 : 30,
        scale: snow ? { min: 0.6, max: 1.3 } : 1,
        alpha: outdoor ? (snow ? 0.9 : 0.55) : (snow ? 0.4 : 0.2),
      }).setDepth(945);
      this.uiOnly(em);
      this.weatherFx.push(em);
    }
    if (w.lightning) this.nextLightning = 8 + Math.random() * 10;
    if (w.puddles && !outdoor && this.plan.door) this.nextPuddle = 6;
  },

  weatherTextures() {
    if (this.textures.exists('wx_rain')) return;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xbcd4ff, 1).fillRect(0, 0, 2, 12).generateTexture('wx_rain', 2, 12);
    g.clear().fillStyle(0xffffff, 1).fillCircle(3, 3, 3).generateTexture('wx_snow', 6, 6);
    g.destroy();
  },

  /** Once a second (from tickShift). */
  tickWeather() {
    if (this.nextLightning != null && this.elapsed >= this.nextLightning) {
      this.nextLightning = this.elapsed + 12 + Math.random() * 14;
      Sfx.play('thunder');
      if (Settings.motion()) {
        const flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0.45).setOrigin(0).setDepth(946);
        this.uiOnly(flash);
        this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
      }
    }
    if (this.nextPuddle != null && this.elapsed >= this.nextPuddle && !this.doorsClosed) {
      this.nextPuddle = this.elapsed + PUDDLE_EVERY_S;
      if (this.puddles.length < PUDDLE_MAX) this.makePuddle();
    }
  },

  /** A wet patch on a free floor tile just inside the door. */
  makePuddle() {
    const d = this.plan.door;
    const taken = new Set(this.puddles.map(p => `${p.x},${p.y}`));
    for (const [dx, dy] of [[0, -1], [-1, -1], [1, -1], [0, -2], [-1, -2], [1, -2]]) {
      const x = d.x + dx, y = d.y + dy;
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows || this.solids[this.idx(x, y)] || taken.has(`${x},${y}`)) continue;
      const px = (x + 0.5) * TILE, py = (y + 0.6) * TILE;
      const look = artSprite(this, 'service/spill', px, py, TILE * 0.8)
        || this.add.ellipse(px, py, TILE * 0.75, TILE * 0.35, this.weatherId === 'snow' ? 0xe8f2ff : 0x6d8fb8, 0.55);
      look.setDepth(1.6);
      this.worldOnly(look);
      this.puddles.push({ x, y, look });
      if (!this._puddleHinted) {
        this._puddleHinted = true;
        this.hint(this.weatherId === 'snow' ? 'Snow is being tracked in at the door: mop it before people waiting get fed up.'
          : 'Rain is being tracked in at the door: mop the wet floor before people waiting get fed up.');
      }
      return;
    }
  },

  /** interactionCandidates(): mop the wet floor by the door. */
  puddleCandidates() {
    return (this.puddles || []).map(p => ({
      key: 'puddle', tiles: [{ x: p.x, y: p.y }], actionable: true, label: 'Mop the wet floor',
      run: () => this.mopPuddle(p),
    }));
  },

  mopPuddle(p) {
    this.puddles = this.puddles.filter(q => q !== p);
    p.look.destroy();
    this.puddlesMopped++;
    this.addMoney(PUDDLE_PAY);
    Sfx.play('dishes');
    this.bumpCombo();
    this.showMopBucket?.({ x: (p.x + 0.5) * TILE, y: (p.y + 0.6) * TILE });
    this.popText((p.x + 0.5) * TILE, p.y * TILE, `+$${PUDDLE_PAY}  Mopped!`, '#bfe8ff');
  },

  /** The patience drain for someone waiting to be seated while the floor is wet. */
  puddleDrain(g) {
    return this.puddles?.length && g.state === 'waiting' ? PUDDLE_DRAIN : 1;
  },

  /** The day-start hint's weather sentence. */
  weatherHint() {
    const w = WEATHER[this.weatherId || 'clear'];
    if (!w || this.weatherId === 'clear') return '';
    // Its own line, so it translates apart from the sentence before it.
    return `\n${w.icon} ${(this.dayCfg?.exposed && w.exposedNote) || (this.dayCfg?.outdoor && w.outdoorNote) || w.note}`;
  },
};
