// The sunset (restaurants with `sunset: true`: the tiki bar).
//
// At SUNSET_FROM of the shift the sky turns orange, then purple by
// SUNSET_TO, and everyone wants a drink with a view: guests who pay while
// the sun is going down tip ×SUNSET_TIP. No sunset in a storm (or rain:
// it's behind the clouds). Out of season the day starts with a note that
// it's quiet.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { Settings } from '../core/Settings.js';
import { Sfx } from '../core/Sfx.js';

export const SUNSET_FROM = 0.55;
export const SUNSET_TO = 0.85;
export const SUNSET_TIP = 1.1;

export const SunsetMixin = {
  initSunset() {
    this.sunsetSky?.destroy();
    this.sunsetSky = null;
    this.sunset = null;
    this.sunsetTips = 0;
    this._dusk = false;
    if (!this.restaurant?.sunset || ['rain', 'storm'].includes(this.weatherId)) return;
    this.sunset = 'waiting';
    const sky = this.add.rectangle(0, 0, this.scale.width * 2, this.scale.height * 2, 0xff8a3d, 0).setOrigin(0).setDepth(941);
    this.uiOnly(sky);
    this.sunsetSky = sky;
    if (this.dayCfg?.offSeason) this.time.delayedCall(4500, () => this.announce('🌺 Off season: a quiet day on the beach.'));
  },

  /** Once a second (from tickShift). */
  tickSunset() {
    if (!this.sunset) return;
    const f = this.elapsed / this.shiftTime;
    if (this.sunset === 'waiting' && f >= SUNSET_FROM) {
      this.sunset = 'on';
      this.announce('🌅 Sunset! Everyone wants a drink with a view: tips are better until it\'s dark.');
      Sfx.play('fanfare');
      this.fadeSky(0xff8a3d, 0.16, 4000);
    } else if (this.sunset === 'on' && f >= (SUNSET_FROM + SUNSET_TO) / 2 && !this._dusk) {
      this._dusk = true;
      this.fadeSky(0x9b4dca, 0.2, 6000);
    } else if (this.sunset === 'on' && f >= SUNSET_TO) {
      this.sunset = 'done';
      this._dusk = false;
      this.fadeSky(0x1b2350, 0.22, 4000);
    }
  },

  fadeSky(color, alpha, ms) {
    const sky = this.sunsetSky;
    if (!sky) return;
    sky.setFillStyle(color, sky.fillAlpha);
    if (!Settings.motion()) { sky.fillAlpha = alpha; return; }
    this.tweens.add({ targets: sky, fillAlpha: alpha, duration: ms });
  },

  /** payCheck(): paying with the sun going down. */
  sunsetTip() {
    if (this.sunset !== 'on') return 1;
    this.sunsetTips++;
    return SUNSET_TIP;
  },
};
