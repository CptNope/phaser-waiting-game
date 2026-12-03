import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js';
import { ACHIEVEMENTS, loadAchievements } from '../data/achievements.js';
import { loadCareer, starString, todayKey } from '../data/career.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { UIButton, panel, artImage, FONT, C } from '../ui/Widgets.js';

/**
 * The Journal: achievements (locked ones greyed out), lifetime totals, the
 * daily challenge best, and guest reviews from the current career.
 * Scrolls with the wheel or a drag, like the Shop.
 */
export class JournalScene extends Phaser.Scene {
  constructor() { super('Journal'); }

  create(data) {
    this.back = data?.back || 'Menu';
    this.cameras.main.setBackgroundColor('#1b1b22');
    this.build();
    this._resize = () => this.build();
    this.scale.on('resize', this._resize);
    this.events.once('shutdown', () => this.scale.off('resize', this._resize));
    this.input.on('wheel', (_p, _o, _dx, dy) => this.scrollBy(dy * 0.6));
    this.input.on('pointerdown', (p) => { this._drag = { y: p.y, scroll: this.cameras.main.scrollY, moved: false }; });
    this.input.on('pointermove', (p) => {
      if (!this._drag || !p.isDown) return;
      if (Math.abs(p.y - this._drag.y) > 6) this._drag.moved = true;
      this.cameras.main.scrollY = Phaser.Math.Clamp(this._drag.scroll - (p.y - this._drag.y), 0, this.maxScroll);
    });
    this.input.on('pointerup', () => { setTimeout(() => { this._drag = null; }, 0); });
    this.input.keyboard.on('keydown-ESC', () => this.leave());
    this.input.keyboard.on('keydown-ENTER', () => this.leave());
    for (const [k, d] of [['UP', -1], ['W', -1], ['DOWN', 1], ['S', 1], ['PAGE_UP', -6], ['PAGE_DOWN', 6]]) {
      this.input.keyboard.on(`keydown-${k}`, () => this.scrollBy(d * 60));
    }
  }

  /** Controller (any): B or A goes back; the stick or d-pad scrolls. */
  update() {
    Pad.poll();
    for (let i = 0; i < Math.max(1, Pad.count()); i++) {
      if (Pad.pressed('b', i) || Pad.pressed('a', i)) { this.leave(); return; }
      const m = Pad.move(i);
      if (m.y) { this.scrollBy(m.y * 14); break; }
    }
  }

  scrollBy(d) {
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + d, 0, this.maxScroll || 0);
  }

  leave() {
    Sfx.play('click');
    this.scene.start(this.back);
  }

  build() {
    this.children.removeAll(true);
    const w = this.scale.width, h = this.scale.height;
    const txt = (x, y, s, size, color, opts = {}) => this.add.text(x, y, s, {
      // Headings in the pixel font, body text in the system font.
      fontFamily: opts.bold && size >= 12 ? FONT : 'system-ui', fontSize: `${size}px`, color, fontStyle: opts.bold ? 'bold' : 'normal',
      align: opts.align || 'left', wordWrap: opts.wrap ? { width: opts.wrap } : undefined
    }).setOrigin(opts.ox ?? 0, 0);
    const { unlocked, life } = loadAchievements();
    const got = ACHIEVEMENTS.filter(a => unlocked[a.id]).length;

    let y = 16;
    txt(w / 2, y, 'Journal', w < 500 ? 22 : 28, '#ffe9a8', { bold: true, ox: 0.5 }); y += 40;
    let dailyBest = 0;
    try { dailyBest = Number(localStorage.getItem(`waiting-game.daily.${todayKey()}`)) || 0; } catch { /* ignore */ }
    txt(w / 2, y, `${life.served} guests served in total  ·  ${life.usuals} usual orders remembered` +
      (dailyBest ? `  ·  today's daily best $${dailyBest}` : ''), 13, '#8fb6ff', { ox: 0.5, align: 'center', wrap: w - 24 });
    y += 30;

    // Achievements: two or three columns of cards.
    txt(16, y, `ACHIEVEMENTS  ${got}/${ACHIEVEMENTS.length}`, 12, '#9a9aae', { bold: true }); y += 22;
    const cols = w >= 960 ? 3 : w >= 620 ? 2 : 1;
    const gap = 8, cardH = 58;
    const cardW = (Math.min(w, 1100) - 32 - gap * (cols - 1)) / cols;
    const x0 = (w - (cardW * cols + gap * (cols - 1))) / 2;
    ACHIEVEMENTS.forEach((a, i) => {
      const cx = x0 + (i % cols) * (cardW + gap), cy = y + Math.floor(i / cols) * (cardH + gap);
      const on = !!unlocked[a.id];
      panel(this, cx, cy, cardW, cardH, { accent: on ? C.wood : C.grey, accentHi: on ? C.woodHi : C.grey, fill: on ? 0x2b2b39 : 0x22222b });
      // A drawn medal (ui/ach-*) once it exists, the emoji until then.
      const medal = on ? artImage(this, `ui/ach-${a.id}`) : artImage(this, 'ui/icon-lock');
      if (medal) this.add.image(cx + 20, cy + 17, medal.key, medal.frame).setDisplaySize(26, 26);
      txt(cx + (medal ? 38 : 10), cy + 8, medal ? a.name : `${on ? a.icon : '🔒'}  ${a.name}`, 14, on ? '#ffe9a8' : '#77778a', { bold: true });
      txt(cx + 10, cy + 30, a.desc + (on ? `  (${unlocked[a.id]})` : ''), 11, on ? '#c9c9d6' : '#66667a', { wrap: cardW - 20 });
    });
    y += Math.ceil(ACHIEVEMENTS.length / cols) * (cardH + gap) + 16;

    // Reviews from the current career, newest first.
    const career = loadCareer();
    const reviews = career?.reviews || [];
    txt(16, y, 'GUEST REVIEWS', 12, '#9a9aae', { bold: true }); y += 22;
    if (!reviews.length) {
      txt(w / 2, y, career ? 'No reviews yet: guests leave them as they go, in career mode.' : 'Start a career to collect guest reviews.',
        13, '#77778a', { ox: 0.5 });
      y += 30;
    }
    const rw = Math.min(720, w - 32), rx = (w - rw) / 2;
    for (const r of reviews) {
      const body = txt(rx + 12, y + 28, `"${r.text}"`, 13, '#e6e6f0', { wrap: rw - 24 });
      const rh = 40 + body.height;
      panel(this, rx, y, rw, rh, { accent: C.plumHi, accentHi: C.plumHi, fill: 0x2b2b39 }).setDepth(-1);
      txt(rx + 12, y + 8, `${starString(r.stars)}  ${r.name}`, 13, r.stars >= 4 ? '#ffe9a8' : r.stars >= 3 ? '#c9c9d6' : '#ff9a9a', { bold: true });
      txt(rx + rw - 12, y + 8, `Day ${r.day}`, 11, '#77778a', { ox: 1 });
      y += rh + 8;
    }

    const bw = Math.min(240, w - 48);
    new UIButton(this, { x: w / 2, y: y + 30, w: bw, h: 44, label: 'Back', icon: 'back', size: 16,
      onClick: () => { if (!this._drag?.moved) this.leave(); } });
    y += 64;
    this.maxScroll = Math.max(0, y + 12 - h);
    this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY, 0, this.maxScroll);
  }
}
