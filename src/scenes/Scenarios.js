import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { SCENARIOS, MEDAL_ICON, loadScenarioResults, medalCounts, tierText, STATS } from '../data/scenarios.js';
import { restaurantById } from '../data/restaurants.js';
import { Sfx } from '../core/Sfx.js';
import { UIButton, FocusGroup, pixelText, artImage, onRelayout, C } from '../ui/Widgets.js';

/**
 * Scenario challenges (data/scenarios.js): a card per scenario with its
 * restaurant, goal and the best medal won. Pick one to play it
 * (Game, { mode: 'scenario', scenario: id }). Scrolls like the Shop.
 */
export class ScenariosScene extends Phaser.Scene {
  constructor() { super('Scenarios'); }

  create() {
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.build();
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

  update() { this.focusGroup?.update(); }

  scrollBy(d) {
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + d, 0, this.maxScroll || 0);
  }

  /** Scroll just enough to bring a focused card into view. */
  scrollToShow(b) {
    const cam = this.cameras.main, r = b.getBounds(), h = this.scale.height, m = 40;
    let to = cam.scrollY;
    if (r.top < cam.scrollY + m) to = r.top - m;
    else if (r.bottom > cam.scrollY + h - m) to = r.bottom - h + m;
    cam.scrollY = Phaser.Math.Clamp(to, 0, this.maxScroll || 0);
  }

  leave() {
    Sfx.play('click');
    this.scene.start('Menu');
  }

  play(id) {
    if (this._drag?.moved) return;
    Sfx.play('click');
    this.scene.start('Game', { mode: 'scenario', scenario: id });
  }

  build() {
    const was = this.focusGroup?.index ?? 0;
    this.focusGroup?.destroy();
    this.children.removeAll(true);
    const w = this.scale.width, h = this.scale.height;
    const results = loadScenarioResults();
    const counts = medalCounts(results);
    const cw = Math.min(w - 24, 900);
    const cols = cw >= 640 ? 2 : 1;
    const gap = 10;
    const bw = (cw - gap * (cols - 1)) / cols;
    const bh = 62;
    const x0 = (w - cw) / 2;
    const buttons = [];

    buttons.push(new UIButton(this, { x: x0 + 50, y: 30, w: 92, h: 36, label: 'Back', icon: 'back', size: 15, onClick: () => this.leave() }));
    pixelText(this, w / 2, 30, 'SCENARIOS', Phaser.Math.Clamp(Math.round(w * 0.04), 20, 30), C.cream);
    const tally = `${MEDAL_ICON.gold} ${counts.gold}   ${MEDAL_ICON.silver} ${counts.silver}   ${MEDAL_ICON.bronze} ${counts.bronze}   of ${SCENARIOS.length}`;
    pixelText(this, w / 2, 62, tally, 14, C.blue, { bold: false });

    let y = 88;
    SCENARIOS.forEach((sc, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = x0 + bw / 2 + col * (bw + gap);
      const cy = y + row * (bh + gap) + bh / 2;
      const r = results[sc.id];
      const gold = sc.tiers[sc.tiers.length - 1];
      const place = restaurantById(sc.restaurant);
      const best = r?.best ? `  ·  best ${STATS[sc.goal.stat].money ? '$' : ''}${r.best}` : '';
      const b = new UIButton(this, { x: cx, y: cy, w: bw, h: bh, label: `${sc.icon}  ${sc.name}`,
        sub: `${place.name}  ·  gold: ${tierText(sc, gold)}${best}`, align: 'left', size: 17,
        onClick: () => this.play(sc.id) });
      // The best medal so far, drawn once its art exists, else the emoji.
      const ref = artImage(this, `ui/medal-${r?.medal || 'none'}`);
      if (ref) b.add(this.add.image(bw / 2 - 26, 0, ref.key, ref.frame).setDisplaySize(36, 36));
      else if (r?.medal) b.add(pixelText(this, bw / 2 - 26, 0, MEDAL_ICON[r.medal], 26, C.cream));
      b.scenario = sc.id;
      buttons.push(b);
    });
    const rows = Math.ceil(SCENARIOS.length / cols);
    const bottom = y + rows * (bh + gap) + 20;
    this.maxScroll = Math.max(0, bottom - h);
    this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY, 0, this.maxScroll);
    this.focusGroup = new FocusGroup(this, buttons, {
      spatial: true, onBack: () => this.leave(),
      onFocus: (btn, fromPointer) => { if (!fromPointer) this.scrollToShow(btn); },
    });
    this.focusGroup.index = -1;
    this.focusGroup.focus(Math.min(Math.max(1, was), buttons.length - 1), false);
  }
}
