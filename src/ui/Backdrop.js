// The title screen's backdrop: the player's restaurant, drawn from its floor
// plan like the game draws it, with a few guests at the tables and the
// waiter doing laps, under a slow camera drift.
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { TILE, chairPieces, tableSeats, SEAT_FACING, SIT_FRAMES, IDLE_FRAME_DOWN, charKeys, GUEST_CHARACTERS } from '../data/catalog.js';

const ORIGIN_Y = 0.75;
const depthAt = (y) => 10 + y / 10000;

export function drawRestaurant(scene, plan) {
  const world = scene.add.container(0, 0);
  const idx = (x, y) => y * plan.cols + x;
  const img = (x, y, cell) => {
    if (!cell || !scene.textures.exists(cell.s) || !scene.textures.get(cell.s).has(cell.f)) return;
    world.add(scene.add.image(x * TILE, y * TILE, cell.s, cell.f).setOrigin(0));
  };
  for (let y = 0; y < plan.rows; y++) for (let x = 0; x < plan.cols; x++) img(x, y, plan.ground[idx(x, y)]);
  for (let y = 0; y < plan.rows; y++) for (let x = 0; x < plan.cols; x++) img(x, y, plan.objects[idx(x, y)]);
  const sprites = [];
  const blocked = (x, y) => plan.solids[idx(x, y)];
  const seats = [];
  for (const t of plan.tables) {
    if (t.chair === 'none') continue;
    for (const s of tableSeats(t, plan.cols, plan.rows, blocked)) {
      const facing = SEAT_FACING[s.side];
      for (const p of chairPieces(s.x, s.y, facing, t.chair || 'chair')) {
        if (!scene.textures.exists(p.sheet)) continue;
        const cy = s.y * TILE + TILE / 2;
        sprites.push(scene.add.image(p.x, p.y, p.sheet, p.frame).setOrigin(0.5, 1).setDepth(depthAt(cy) + (p.front ? 0.0005 : -0.0005)));
      }
      if (!t.isBar) seats.push({ ...s, facing });
    }
  }
  // A few guests at side seats (the simplest pose to draw outside the game).
  const sides = Phaser.Utils.Array.Shuffle(seats.filter(s => s.facing === 'left' || s.facing === 'right')).slice(0, 7);
  for (const s of sides) {
    const name = GUEST_CHARACTERS[Math.floor(Math.random() * GUEST_CHARACTERS.length)];
    const k = charKeys(name);
    if (!scene.textures.exists(k.sit)) continue;
    const cy = s.y * TILE + TILE / 2;
    sprites.push(scene.add.image(s.x * TILE + TILE / 2, cy, k.sit, SIT_FRAMES[s.facing]).setOrigin(0.5, ORIGIN_Y).setDepth(depthAt(cy)));
  }
  // Chairs and people y-sorted together in one layer above the floor.
  const actors = scene.add.container(0, 0);
  sprites.sort((a, b) => a.depth - b.depth);
  actors.add(sprites);
  world.add(actors);
  return { world, actors, width: plan.cols * TILE, height: plan.rows * TILE };
}

/** The waiter walking a loop of aisle points (tile coordinates). */
export function walkLoop(scene, actors, points, speed = 110) {
  if (!scene.textures.exists('waiter_run')) return null;
  const w = scene.add.sprite(points[0].x * TILE + TILE / 2, points[0].y * TILE + TILE / 2, 'waiter_idle', IDLE_FRAME_DOWN).setOrigin(0.5, ORIGIN_Y);
  actors.add(w);
  let i = 0;
  const next = () => {
    if (!w.active) return;
    const a = points[i % points.length], b = points[(i + 1) % points.length];
    i++;
    const dx = b.x - a.x, dy = b.y - a.y;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (scene.anims.exists(`waiter_${dir}`)) w.play(`waiter_${dir}`, true);
    scene.tweens.add({
      targets: w, x: b.x * TILE + TILE / 2, y: b.y * TILE + TILE / 2,
      duration: Math.hypot(dx, dy) * speed * 3, ease: 'Linear',
      onUpdate: () => { w.setDepth(depthAt(w.y)); actors.sort('depth'); },
      onComplete: () => {
        if (i % 3 === 0) { w.stop(); w.setTexture('waiter_idle', IDLE_FRAME_DOWN); scene.time.delayedCall(900, next); }
        else next();
      },
    });
  };
  next();
  return w;
}
