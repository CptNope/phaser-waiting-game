// Late night and closing time.
//
// Late night (dayConfig().lateNight: some nights at restaurants that stay
// open late): when the third rush is due the room dims and a banner says
// the bar crowd is coming. Those guests (def.late) wait less and tip more.
//
// Closing (career, from day 3): when the last guest has gone, instead of
// ending at once the shift gives CLOSE_S seconds to close up: stack the
// chairs at some tables, mop a few marked spots, count the drawer at the
// host stand. Each task pays CLOSE_TASK_PAY; all of them adds
// CLOSE_ALL_BONUS and lifts staff morale. Or lock up at the door and go.
//
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { TILE } from '../data/catalog.js';
import { art } from '../data/art.js';
import { artImage } from '../ui/Widgets.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { LATE_FROM } from '../core/GuestGen.js';

export const CLOSE_S = 45;
export const CLOSE_TASK_PAY = 4;
export const CLOSE_ALL_BONUS = 20;
export const CLOSE_MORALE = 3;
const CLOSE_TABLES = 6;
const CLOSE_MOPS = 3;

export const LateNightMixin = {
  initLateNight() {
    this.lateStarted = false;
    this.lateServed = 0;
    this.closing = null;
    this.closingResult = null;
    this.nightShade?.destroy();
    this.nightShade = null;
  },

  /** Once a second (from tickShift): the late rush begins. */
  tickLateNight() {
    if (!this.dayCfg?.lateNight || this.lateStarted) return;
    const last = Math.max(20, this.dayCfg.shiftLength - 40);
    if (this.elapsed < last * LATE_FROM - 12) return;
    this.lateStarted = true;
    this.announce('🌙  Late night: the bar crowd is coming in. They tip well, but they won\'t wait long.');
    const w = this.cols * TILE, h = (this.rows + 2) * TILE;
    this.nightShade = this.add.rectangle(-TILE, -2 * TILE, w + 2 * TILE, h + 2 * TILE, 0x0b1236, 0).setOrigin(0).setDepth(9.5);
    this.worldOnly(this.nightShade);
    // Under the characters (depth 10+) and markers, over the floor: the room
    // dims, the people don't.
    if (Settings.motion()) this.tweens.add({ targets: this.nightShade, fillAlpha: 0.4, duration: 4000 });
    else this.nightShade.fillAlpha = 0.4;
  },

  // ---------------------------------------------------------------- closing

  /** checkShiftEnd(): close up first? */
  shouldClose() {
    return this.mode === 'career' && (this.career?.day || 0) >= 3 && !this.closingResult;
  },

  startClosing() {
    if (this.closing) return;
    const tables = this.plan.tables.filter(t => !t.isBar && t.chair !== 'none');
    const pick = (list, n) => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(p => p[1]);
    const tasks = [];
    for (const t of pick(tables, CLOSE_TABLES)) tasks.push({ kind: 'chairs', table: t, tiles: this.tableCells(t), label: 'Stack the chairs' });
    for (const s of pick(this.diningTiles(), CLOSE_MOPS)) tasks.push({ kind: 'mop', x: s.x, y: s.y, tiles: [s], label: 'Mop the floor' });
    const hs = this.plan.host || this.plan.kitchen;
    if (hs) tasks.push({ kind: 'cash', tiles: [hs], label: 'Count the drawer' });
    for (const t of tasks) this.drawCloseMarker(t);
    this.closing = { tasks, left: CLOSE_S, done: 0 };
    Sfx.play('bell');
    this.hint(this.career.day === 3 || !this.career.closedBefore
      ? 'Closing time! Stack the chairs (🪑), mop the marked spots (🧹) and count the drawer at the host stand. Each job pays; all of them earns a bonus. Or lock up at the door.'
      : `Closing time: ${tasks.length} jobs, ${CLOSE_S} seconds. Or lock up at the door.`);
    this.closingText = this.add.text(this.scale.width / 2, this.hudBarHeight() + 40, '', {
      fontFamily: 'system-ui', fontSize: `${Math.round(14 * Settings.textScale())}px`, fontStyle: 'bold', color: '#ffe9a8',
      backgroundColor: 'rgba(20,20,32,0.85)', padding: { x: 10, y: 5 },
    }).setOrigin(0.5, 0).setDepth(200);
    this.uiOnly(this.closingText);
    this.updateClosingText();
  },

  drawCloseMarker(task) {
    const cells = task.tiles;
    const cx = cells.reduce((a, c) => a + c.x, 0) / cells.length, cy = cells.reduce((a, c) => a + c.y, 0) / cells.length;
    const x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    let m;
    if (task.kind === 'mop' && art('service/floor-scuff')) m = artImage(this, 'service/floor-scuff').setPosition(x, y);
    else m = this.add.text(x, y - (task.kind === 'cash' ? TILE * 0.8 : 0), { chairs: '🪑', mop: '🧹', cash: '💵' }[task.kind], {
      fontFamily: 'system-ui', fontSize: '22px', backgroundColor: 'rgba(255,233,168,0.85)', padding: { x: 4, y: 2 },
    }).setOrigin(0.5);
    m.setDepth(task.kind === 'mop' ? 1.5 : 56);
    this.worldOnly(m);
    task.marker = m;
  },

  /** Closing jobs as interaction candidates, plus locking up at the door. */
  closingCandidates() {
    if (!this.closing) return [];
    const out = this.closing.tasks.filter(t => !t.done).map(t => ({
      key: 'close', tiles: t.tiles, actionable: true, label: t.label, run: () => this.doCloseTask(t),
    }));
    const door = this.plan.door;
    if (door) out.push({ key: 'lockup', tiles: [door], actionable: true, label: 'Lock up and go home', run: () => this.finishClosing() });
    return out;
  },

  doCloseTask(t) {
    if (t.done || !this.closing) return;
    t.done = true;
    this.closing.done++;
    t.marker?.destroy();
    if (t.kind === 'chairs') {
      for (const im of this.tableChairs?.get(t.table) || []) im.setAlpha(0.25);
      const cells = t.tiles;
      const x = (cells[0].x + 0.5) * TILE, y = (cells[0].y + 0.4) * TILE;
      const stack = art('service/chairs-stacked')
        ? artImage(this, 'service/chairs-stacked').setPosition(x + TILE / 2, y)
        : this.add.text(x + TILE / 2, y, '🪑🪑', { fontFamily: 'system-ui', fontSize: '18px' }).setOrigin(0.5);
      stack.setDepth(9);
      this.worldOnly(stack);
      Sfx.play('dishes');
    } else if (t.kind === 'mop') {
      this.showMopBucket?.({ x: t.x, y: t.y });
      Sfx.play('serve');
    } else {
      Sfx.play('cash');
      this.popText(this.waiter.x, this.waiter.y - 50, `Drawer: $${this.score}`, '#9aff9a');
    }
    this.addMoney(CLOSE_TASK_PAY);
    this.popText(this.waiter.x, this.waiter.y - 30, `+$${CLOSE_TASK_PAY}`, '#ffe9a8');
    this.bumpCombo();
    this.updateClosingText();
    if (this.closing.done === this.closing.tasks.length) this.finishClosing();
  },

  /** Once a second (from tickShift) while closing. */
  tickClosing() {
    if (!this.closing) return;
    this.closing.left--;
    this.updateClosingText();
    if (this.closing.left <= 0) this.finishClosing();
  },

  updateClosingText() {
    if (!this.closing || !this.closingText) return;
    const c = this.closing;
    this.closingText.setText(`Closing up  ${this.formatTime(c.left)}   ·   ${c.done}/${c.tasks.length} done   ·   lock up at the door to go`);
    this.closingText.setX(this.scale.width / 2);
  },

  finishClosing() {
    const c = this.closing;
    if (!c) return;
    this.closing = null;
    const all = c.done === c.tasks.length;
    if (all) this.addMoney(CLOSE_ALL_BONUS);
    this.closingResult = { done: c.done, total: c.tasks.length, pay: c.done * CLOSE_TASK_PAY + (all ? CLOSE_ALL_BONUS : 0), all };
    for (const t of c.tasks) t.marker?.destroy();
    this.closingText?.destroy();
    this.closingText = null;
    if (this.career) this.career.closedBefore = true;
    if (all) Sfx.play('cash');
    this.endShift();
  },
};
