// Smoke test: plays the game in headless Chromium and fails on any page
// error or broken flow. Run from the repo root:
//
//   cd tests && npm ci && npx playwright install chromium && node smoke.mjs
//
// Env: CHROME_PATH (use this Chromium binary), PORT (default 8765),
// SHOTS=dir (save a screenshot per check), ONLY=regex (run matching checks).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8765);
const SHOTS = process.env.SHOTS || '';
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const PHASER_URL = 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
const PHASER_LOCAL = path.join(ROOT, 'tests/node_modules/phaser/dist/phaser.esm.min.js');

// ---- A tiny static server for the repo.
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise(r => server.listen(PORT, r));

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const results = [];
let failed = 0;

/** Open the game in a fresh context. `opts.pad` adds an emulated controller. */
// SMOKE_LANG=es runs every check in that language and writes what was shown
// untranslated to tests/i18n-missing-<lang>.txt, for translators.
const SMOKE_LANG = process.env.SMOKE_LANG || '';
const missingText = new Set();

async function openGame({ viewport = { width: 1280, height: 800 }, touch = false, pad = false, storage = {} } = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1, serviceWorkers: 'block' });
  if (pad) await ctx.addInitScript(() => {
    const mk = () => ({ id: 'Smoke pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] });
    window.__pads = [mk()];
    navigator.getGamepads = () => [window.__pads[0], null, null, null];
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  if (fs.existsSync(PHASER_LOCAL)) await page.route(PHASER_URL, r => r.fulfill({ path: PHASER_LOCAL, contentType: 'text/javascript' }));
  await page.goto(`http://localhost:${PORT}/index.html`);
  await page.evaluate(([storage, lang]) => {
    localStorage.clear();
    localStorage.setItem('waiting-game.settings', JSON.stringify({ music: 0, sfx: 0, tutorialDone: true, lang: lang || 'en' }));
    for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, JSON.stringify(v));
  }, [storage, SMOKE_LANG]);
  await page.reload();
  await page.waitForFunction(() => window.__game?.scene?.isActive('Menu'), null, { timeout: 45000 });
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}

const scenes = (page) => page.evaluate(() => window.__game.scene.getScenes(true).map(s => s.scene.key));
const start = (page, key, data) => page.evaluate(([key, data]) => {
  const g = window.__game; g.scene.getScenes(true).forEach(s => g.scene.stop(s.scene.key)); g.scene.start(key, data);
}, [key, data]);
const waitReady = (page) => page.waitForFunction(() => window.__game.scene.getScene('Game')?.ready, null, { timeout: 45000 });

/** A simple bot: answers cards with their main button and serves whatever is in reach. */
const bot = (page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('Game');
  window.__bot = setInterval(() => {
    const g = window.__game;
    if (g.scene.isActive('Overlay')) {
      const ov = g.scene.getScene('Overlay'); const d = ov.scene.settings.data;
      if (d?.kind === 'day' || d?.kind === 'results') return;   // leave end cards for the test
      const b = d?.buttons?.find(b => b.primary) || d?.buttons?.[0]; if (b) ov.choose(b.value); return;
    }
    if (!s.shiftActive) return;
    // Walk the waiter to the best job and act on it. Skip the host stand's
    // "choose who's next": it's always available with a line and would
    // keep the bot from serving anyone.
    const c = s.interactionCandidates().filter(c => c.actionable && c.key !== 'host')[0];
    if (c) { const t = c.tiles[0]; s.waiter.setPosition((t.x + 0.5) * 48, (t.y + 1.5) * 48); s.waiter.tileX = t.x; s.waiter.tileY = t.y + 1; c.run(); }
  }, 400);
});

async function check(name, fn) {
  if (ONLY && !ONLY.test(name)) return;
  const t0 = Date.now();
  let ctx;
  try {
    const out = await fn((c) => { ctx = c; });
    results.push(`PASS  ${name}${out ? '  ' + out : ''}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  } catch (e) {
    failed++;
    results.push(`FAIL  ${name}  ${String(e.message || e).split('\n')[0]}`);
  } finally {
    if (ctx?.page && SMOKE_LANG) for (const s of await ctx.page.evaluate(() => [...(window.__i18nMissing || [])]).catch(() => [])) missingText.add(s);
    if (ctx?.page && SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await ctx.page.screenshot({ path: path.join(SHOTS, name.replace(/\W+/g, '-') + '.png') }).catch(() => {}); }
    await ctx?.ctx?.close().catch(() => {});
  }
  console.log(results[results.length - 1]);
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const noErrors = (errors) => assert(!errors.length, 'page errors: ' + errors.slice(0, 3).join(' | '));

// ---------------------------------------------------------------- checks
await check('boots to the title screen', async (keep) => {
  const g = await openGame(); keep(g);
  assert((await scenes(g.page)).includes('Menu'), 'no Menu');
  noErrors(g.errors);
});

await check('free shift: guests get served', async (keep) => {
  const g = await openGame(); keep(g);
  await start(g.page, 'Game', { mode: 'free' }); await waitReady(g.page); await bot(g.page);
  await g.page.waitForTimeout(40000);
  const served = await g.page.evaluate(() => window.__game.scene.getScene('Game').served);
  noErrors(g.errors);
  assert(served > 0, 'nobody served in 40 s');
  return `${served} served`;
});

await check('career day 1 ends with a day card', async (keep) => {
  const g = await openGame(); keep(g);
  await g.page.evaluate(() => localStorage.removeItem('waiting-game.career'));
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page); await bot(g.page);
  await g.page.evaluate(() => { window.__game.scene.getScene('Game').shiftTime = 45; });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Overlay')?.scene.settings.data?.kind === 'day', null, { timeout: 150000 });
  const day = await g.page.evaluate(() => JSON.parse(localStorage.getItem('waiting-game.career')).day);
  noErrors(g.errors);
  assert(day === 2, `career day is ${day}, expected 2`);
  return 'day 2 saved';
});

await check('daily challenge starts', async (keep) => {
  const g = await openGame(); keep(g);
  await start(g.page, 'Game', { mode: 'daily' }); await waitReady(g.page);
  await g.page.waitForTimeout(3000);
  noErrors(g.errors);
});

const CAREER = (o = {}) => ({ version: 1, day: 20, money: 5000, earned: 9000, ratings: [4.5], upgrades: {}, regulars: [],
  history: [{ day: 19, served: 30, angry: 1, earned: 600, stars: 4.5 }], restaurant: 'bistro', unlocked: ['bistro'], ...o });

await check('shop: buy an upgrade', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER() } }); keep(g);
  await start(g.page, 'Shop'); await g.page.waitForTimeout(1000);
  const [m0, m1] = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Shop'); const m0 = s.career.money;
    const b = s.focusGroup.buttons.find(b => /^Buy \$/.test(b.labelEn)); b.activate(); return [m0, window.__game.scene.getScene('Shop').career.money]; });
  noErrors(g.errors);
  assert(m1 < m0, 'money did not change');
});

await check('every restaurant opens a shift', async (keep) => {
  const g = await openGame(); keep(g);
  const ids = await g.page.evaluate(async () => (await import('./src/data/restaurants.js')).RESTAURANTS.map(r => r.id));
  for (const id of ids) {
    await g.page.evaluate((c) => localStorage.setItem('waiting-game.career', JSON.stringify(c)), CAREER({ restaurant: id, unlocked: ids }));
    await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
    await g.page.waitForTimeout(1500);
    const opened = await g.page.evaluate(() => window.__game.scene.getScene('Game').restaurant.id);
    assert(opened === id || id !== opened && opened === 'bistro', `${id}: opened ${opened}`);
  }
  noErrors(g.errors);
  return ids.join(', ');
});

await check('reservations: a table is held and the party seated', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 15 }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  // Bring the first booking that will show up forward to 30 s from now.
  const name = await g.page.evaluate(() => {
    const s = window.__game.scene.getScene('Game');
    const r = s.reservations.find(r => !r.noShow); if (!r) return null;
    r.booked = s.elapsed + 30;
    const e = s.schedule.find(e => e.party[0]?.reservation?.name === r.name); e.at = s.elapsed + 30;
    s.schedule.sort((a, b) => a.at - b.at);
    return r.name;
  });
  assert(name, 'no reservations booked on day 15');
  await bot(g.page);
  await g.page.waitForFunction((n) => !!window.__game.scene.getScene('Game').resByName(n)?.table, name, { timeout: 30000 });
  await g.page.waitForFunction((n) => /seated|done/.test(window.__game.scene.getScene('Game').resByName(n)?.status || '')
    || window.__game.scene.getScene('Game').resStats.onTime + window.__game.scene.getScene('Game').resStats.late > 0, name, { timeout: 90000 });
  const st = await g.page.evaluate(() => window.__game.scene.getScene('Game').resStats);
  noErrors(g.errors);
  return `${name}: on time ${st.onTime}, late ${st.late}`;
});

await check('food truck: takeout orders handed over', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ restaurant: 'truck', unlocked: ['bistro', 'truck'] }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  assert(await g.page.evaluate(() => window.__game.scene.getScene('Game').restaurant.id) === 'truck', 'the truck did not open');
  await bot(g.page);
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').takeoutServed > 0, null, { timeout: 120000 });
  const n = await g.page.evaluate(() => window.__game.scene.getScene('Game').takeoutServed);
  noErrors(g.errors);
  return `${n} takeout`;
});

await check('settings: rebind a key and export progress', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER() } }); keep(g);
  await start(g.page, 'Controls'); await g.page.waitForTimeout(500);
  const b = await g.page.evaluate(() => { const r = window.__game.scene.getScene('Controls').focusGroup.buttons[4].getBounds(); return { x: r.centerX, y: r.centerY }; });
  await g.page.mouse.click(b.x, b.y); await g.page.waitForTimeout(150); await g.page.keyboard.press('KeyF'); await g.page.waitForTimeout(200);
  const keys = await g.page.evaluate(() => JSON.parse(localStorage.getItem('waiting-game.settings') || '{}').keys);
  assert(keys?.interact === 'F', `interact bound to ${keys?.interact}`);
  const exp = await g.page.evaluate(async () => (await import('./src/core/Storage.js')).Storage.exportProgress());
  assert(exp.data['waiting-game.career'], 'export is missing the career');
  noErrors(g.errors);
});

await check('story: the week opens with a choice that shapes a day', async (keep) => {
  const week = { n: 5, note: '', goals: [{ id: 'served', target: 100, progress: 0 }], story: 'catering' };
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 29, week }) } }); keep(g);
  await start(g.page, 'Shop');
  await g.page.waitForFunction(() => window.__game.scene.getScene('Overlay')?.scene.settings.data?.kind === 'story', null, { timeout: 10000 });
  await g.page.evaluate(() => window.__game.scene.getScene('Overlay').choose('take'));
  await g.page.waitForTimeout(400);
  const r = await g.page.evaluate(async () => {
    const career = await import('./src/data/career.js'); const story = await import('./src/data/story.js');
    const c = career.loadCareer(); const at = (d) => career.dayConfig({ ...c, day: d }).parties;
    return { choice: c.week.choice, thu: at(32), wed: at(31), pay: story.storyDay(c, 32).pay };
  });
  assert(r.choice === 'take' && r.pay === 200 && r.thu > r.wed, `choice ${r.choice}, Thursday ${r.thu} vs ${r.wed}, pay ${r.pay}`);
  noErrors(g.errors);
  return `Thursday ${r.thu} parties (Wednesday ${r.wed}), +$${r.pay}`;
});

await check('phone: answering books a party', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 15 }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.phoneRings = [s.elapsed + 1]; });
  await g.page.waitForFunction(() => !!window.__game.scene.getScene('Game').ringing, null, { timeout: 10000 });
  const r = await g.page.evaluate(() => {
    const s = window.__game.scene.getScene('Game'); const c = s.phoneCandidate(s.plan.host); c.run();
    return { booked: s.phoneBooked, res: s.reservations.filter(x => x.phone).length, queued: s.schedule.some(e => e.party[0]?.reservation?.phone) };
  });
  assert(r.booked === 1 && r.res === 1 && r.queued, JSON.stringify(r));
  noErrors(g.errors);
});

await check('hotel buffet: pans restocked and plates served', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ restaurant: 'buffet', unlocked: ['bistro', 'buffet'], upgrades: { section: 2 } }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  assert(await g.page.evaluate(() => window.__game.scene.getScene('Game').buffetStations.length) === 5, 'no buffet stations');
  // Run one station low so a pan comes out early.
  await g.page.evaluate(() => { window.__game.scene.getScene('Game').buffetStations[0].portions = 1; });
  await bot(g.page);
  await g.page.waitForFunction(() => { const s = window.__game.scene.getScene('Game'); return s.buffetServed > 0 && s.pansRestocked > 0; }, null, { timeout: 120000 });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return `${s.buffetServed} plates, ${s.pansRestocked} pans`; });
  noErrors(g.errors);
  return r;
});

await check('franchise: managed restaurants earn on the day card', async (keep) => {
  const all = ['bistro', 'diner', 'sushi', 'rooftop', 'truck', 'buffet'];
  const franchise = { managers: { diner: { name: 'Alma', skill: 2, hiredDay: 20 } }, ledger: [] };
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ unlocked: all, franchise, prestige: 2 }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.served = 12; s.showDayResults(); });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Overlay')?.scene.settings.data?.kind === 'day', null, { timeout: 10000 });
  const body = await g.page.evaluate(() => window.__game.scene.getScene('Overlay').scene.settings.data.body);
  assert(/Franchise: [+−]\$\d+/.test(body) && /Prestige ★2/.test(body), 'no franchise line on the day card');
  noErrors(g.errors);
  return body.split('\n').find(l => l.startsWith('Franchise')).slice(0, 60);
});

await check('accessibility: larger text and reduced motion', async (keep) => {
  const g = await openGame(); keep(g);
  await g.page.evaluate(() => window.__game.scene.getScene('Menu').openSettings()); await g.page.waitForTimeout(400);
  await g.page.evaluate(() => window.__game.scene.getScene('Overlay').choose('access'));
  await g.page.waitForFunction(() => window.__game.scene.getScene('Overlay')?.scene.settings.data?.title === 'Accessibility', null, { timeout: 5000 });
  await g.page.evaluate(() => window.__game.scene.getScene('Overlay').choose('largeText')); await g.page.waitForTimeout(400);
  await g.page.evaluate(() => window.__game.scene.getScene('Overlay').choose('reducedMotion')); await g.page.waitForTimeout(400);
  const st = await g.page.evaluate(() => JSON.parse(localStorage.getItem('waiting-game.settings')));
  assert(st.largeText === true && typeof st.reducedMotion === 'boolean', JSON.stringify(st));
  await start(g.page, 'Game', { mode: 'free' }); await waitReady(g.page);
  noErrors(g.errors);
});

await check('touch: tap a title button', async (keep) => {
  const g = await openGame({ viewport: { width: 390, height: 780 }, touch: true }); keep(g);
  const pos = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Menu'); const b = s.focusGroup.buttons.find(b => b.labelEn === 'Free Shift'); const r = b.getBounds(); return { x: r.centerX, y: r.centerY }; });
  const cdp = await g.ctx.newCDPSession(g.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pos.x, y: pos.y, id: 0 }] });
  await g.page.waitForTimeout(250);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await g.page.waitForTimeout(1500);
  noErrors(g.errors);
  assert((await scenes(g.page)).includes('Game'), 'tap did not start the game');
});

await check('controller: pick from the title and act', async (keep) => {
  const g = await openGame({ pad: true }); keep(g);
  const press = async (i) => { await g.page.evaluate((i) => { window.__pads[0].buttons[i] = { pressed: true, touched: true, value: 1 }; }, i); await g.page.waitForTimeout(90);
    await g.page.evaluate((i) => { window.__pads[0].buttons[i] = { pressed: false, touched: false, value: 0 }; }, i); await g.page.waitForTimeout(200); };
  for (let i = 0; i < 6; i++) {
    const f = await g.page.evaluate(() => { const fg = window.__game.scene.getScene('Menu').focusGroup; return fg.buttons[fg.index].labelEn; });
    if (f === 'Free Shift') break;
    await press(13);
  }
  await press(0); await g.page.waitForTimeout(1500);
  assert((await scenes(g.page)).includes('Game'), 'A did not start the game');
  await waitReady(g.page);
  await press(9); await g.page.waitForTimeout(400);
  assert((await scenes(g.page)).includes('Overlay'), 'Start did not pause');
  noErrors(g.errors);
});

await check('late night and closing: the shade, the rush, then closing jobs', async (keep) => {
  // Day 26 is a Friday: late night at the Bistro, and closing duties after.
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 26 }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  const late = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { on: s.dayCfg.lateNight, n: s.schedule.filter(e => e.party[0].late).length }; });
  assert(late.on && late.n > 0, 'no late night on a Friday: ' + JSON.stringify(late));
  // Skip to the end of the day with an empty room.
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.schedule = []; s.shiftTime = 1; });
  await g.page.waitForFunction(() => !!window.__game.scene.getScene('Game').closing, null, { timeout: 30000 });
  const jobs = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game');
    const n = s.closing.tasks.length;
    for (const c of s.closingCandidates().filter(c => c.key === 'close')) c.run();
    return n; });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Overlay')?.scene.settings.data?.kind === 'day', null, { timeout: 30000 });
  const line = await g.page.evaluate(() => window.__game.scene.getScene('Overlay').scene.settings.data.body.split('\n').find(l => l.startsWith('Closing')));
  noErrors(g.errors);
  assert(/spotless/.test(line || ''), 'no spotless close: ' + line);
  return `${late.n} late parties, ${jobs} closing jobs`;
});

await check('delivery: pack a bag and hand it to the courier', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 22 }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.deliveryPlan = []; s.newDelivery(); });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').deliveries[0].status === 'ready', null, { timeout: 40000 });
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const o = s.deliveries[0]; s.sealBag(o, new Set(o.want)); o.eta = s.elapsed; });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').deliveries[0].courier?.arrived, null, { timeout: 30000 });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.handOverBag(s.deliveries[0]); return { status: s.deliveries[0].status, stars: s.deliveryStars[0], paid: s.deliveryPaid }; });
  noErrors(g.errors);
  assert(r.status === 'done' && r.stars === 5 && r.paid > 0, 'delivery: ' + JSON.stringify(r));
  return `${r.stars}★, $${r.paid}`;
});

await check('bar mixing: a perfect drink tips more', async (keep) => {
  const g = await openGame(); keep(g);
  await start(g.page, 'Game', { mode: 'free' }); await waitReady(g.page);
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').guests.some(g => g.state === 'seated' && !g.table?.isBar), null, { timeout: 90000 });
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const g = s.guests.find(g => g.state === 'seated' && !g.table?.isBar);
    g.drink = 'lemonade'; g.state = 'ordered_drink'; s.readyDrinks.push({ guest: g, item: 'lemonade' }); window.__mixG = g;
    s.mixCandidates()[0].run(); });
  for (const v of ['lemon', 'sugar', 'ice', '__stir']) { await g.page.evaluate((v) => window.__game.scene.getScene('Overlay').choose(v), v); await g.page.waitForTimeout(120); }
  await g.page.waitForFunction(() => window.__mixG.mixQuality, null, { timeout: 10000 });
  const r = await g.page.evaluate(() => ({ q: window.__mixG.mixQuality, tip: window.__game.scene.getScene('Game').mixTip(window.__mixG) }));
  noErrors(g.errors);
  assert(r.q === 'craft' && r.tip > 1, 'mix: ' + JSON.stringify(r));
  return `${r.q}, tip ×${r.tip}`;
});

await check('ballpark: innings, fans in the stands and the hawker tray', async (keep) => {
  const g = await openGame({ storage: { 'waiting-game.career': CAREER({ day: 30, restaurant: 'ballpark', unlocked: ['bistro', 'ballpark'] }) } }); keep(g);
  await start(g.page, 'Game', { mode: 'career' }); await waitReady(g.page);
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.elapsed = s.inningLen + 12; s.fanWants(s.fans[0], s.hawkItems[0]); });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.loadHawkTray(); const f = s.fans[0];
    const c = s.ballparkCandidates().find(c => c.key === 'fan' && c.tiles[0].x === f.x && c.tiles[0].y === f.y); c.run();
    return { fans: s.fans.length, sold: s.hawkSold, takeout: s.schedule.filter(e => e.party[0].takeout).length }; });
  noErrors(g.errors);
  assert(r.fans > 10 && r.sold === 1 && r.takeout > 0, 'ballpark: ' + JSON.stringify(r));
  return `${r.fans} fans, ${r.takeout} at the window`;
});

await check('story branches: Mina remembers, and her visit picks the follow-up', async (keep) => {
  const g = await openGame(); keep(g);
  const r = await g.page.evaluate(async () => {
    const st = await import('/src/data/story.js'); const cal = await import('/src/data/calendar.js'); const career = await import('/src/data/career.js');
    const run = (happy) => { const c = { day: 15, week: cal.newWeek(3), staff: [], money: 500, restaurant: 'bistro', upgrades: {}, regulars: [], ratings: [4] };
      st.makeChoice(c, 'host'); const visit = career.dayConfig({ ...c, day: 17 }).storyGuest?.guest; st.rememberGuest(c, 'mina', happy, 17);
      return { visit, w6: cal.newWeek(6, c).story, line: st.guestLine(c, 'mina', 'arrive') }; };
    return [run(true), run(false)];
  });
  noErrors(g.errors);
  assert(r[0].visit === 'mina' && r[0].w6 === 'blogger_feature' && r[1].w6 === 'blogger_grudge' && /liked/.test(r[0].line), 'story: ' + JSON.stringify(r));
  return `${r[0].w6} / ${r[1].w6}`;
});

await check('holidays: real dates pick their themes', async (keep) => {
  const g = await openGame(); keep(g);
  const r = await g.page.evaluate(async () => { const cal = await import('/src/data/calendar.js'); const d = (y, m, dd) => cal.holidayFor(new Date(y, m - 1, dd));
    return [d(2027, 3, 17), d(2027, 5, 5), d(2027, 7, 4), d(2026, 11, 26), d(2027, 10, 29), d(2027, 2, 14), d(2027, 6, 1)]; });
  noErrors(g.errors);
  assert(r.join() === 'stpatricks,cincodemayo,fourth,thanksgiving,diwali,valentine,', 'holidays: ' + r.join());
  return r.filter(Boolean).length + ' holidays';
});

const scenario = async (g, id) => { await start(g.page, 'Game', { mode: 'scenario', scenario: id }); await waitReady(g.page); await g.page.waitForTimeout(1200); };

await check('coffee shop: a laptop camper is asked to wrap up', async (keep) => {
  const g = await openGame(); keep(g);
  await scenario(g, 'morning-queue');
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const i = s.schedule.findIndex(e => e.party[0].camper);
    const e = s.schedule.splice(i, 1)[0]; e.at = s.elapsed + 0.3; s.schedule.unshift(e); });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').guests.some(g => g.def.camper && g.state === 'seated'), null, { timeout: 60000 });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const c = s.guests.find(g => g.def.camper);
    c.state = 'ordered_food'; c.drink = c.def.drinkOrder; c.food = c.def.foodOrder; s.serveFood(c); c.eatingSince -= 30;
    const cand = s.camperCandidates()[0]; const act = cand?.actionable; cand?.run();
    return { rest: s.restaurant.id, act, state: c.state, tip: s.camperTip(c), counter: s.schedule.filter(e => e.party[0].takeout).length }; });
  noErrors(g.errors);
  assert(r.rest === 'coffee' && r.act && r.state === 'wants_check' && r.tip < 1 && r.counter > 0, 'coffee: ' + JSON.stringify(r));
  return `${r.counter} counter orders, camper tip ×${r.tip}`;
});

await check('pizzeria: pizzas pulled golden from the oven', async (keep) => {
  const g = await openGame(); keep(g);
  await scenario(g, 'pizza-night');
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.schedule = [];
    const mk = (i) => ({ def: { name: 'P' + i }, state: 'ordered_food', patience: 50, maxPatience: 60, sprite: s.waiter });
    window.__pz = [mk(1), mk(2)]; s.guests.push(...window.__pz); for (const p of window.__pz) s.startCookPrep(p, 'pizza'); });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').ovenReady().length >= 2, null, { timeout: 30000 });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.pullFromOven();
    return { rest: s.restaurant.id, tray: s.carrying.length, stats: s.ovenStats, goal: s.scenarioProgress() }; });
  noErrors(g.errors);
  assert(r.rest === 'pizzeria' && r.tray === 2 && r.stats.golden === 2, 'oven: ' + JSON.stringify(r));
  return r.goal;
});

await check('steakhouse: a wine pairing card per dish', async (keep) => {
  const g = await openGame(); keep(g);
  await scenario(g, 'wine-dinner');
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const i = s.schedule.findIndex(e => !e.party[0].prefersBar && e.party.length >= 2);
    const e = s.schedule.splice(i, 1)[0]; e.at = s.elapsed + 0.3; s.schedule.unshift(e); });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').guests.filter(g => g.state === 'seated' && !g.table?.isBar).length >= 2, null, { timeout: 60000 });
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); const t = s.guests.find(g => g.state === 'seated' && !g.table?.isBar).table;
    const at = s.guests.filter(g => g.table === t); at.forEach(g => { g.state = 'drink_served'; g.drink = 'water'; g.def.foodOrder = 'steak'; g.food = 'steak'; g.allergies = []; g.regular = null; });
    window.__t = at; s.handleTableInteraction(t, at[0]); });
  for (let i = 0; i < 6; i++) {
    const open = await g.page.waitForFunction(() => window.__game.scene.isActive('Overlay') && window.__game.scene.getScene('Overlay').scene.settings.data?.kind === 'pairing', null, { timeout: 3000 }).then(() => true, () => false);
    if (!open) break;
    // The right wine for whatever they ordered (an 86'd steak gets swapped for another dish).
    await g.page.evaluate(async () => { const { PAIRINGS } = await import('./src/data/drinks.js'); const ov = window.__game.scene.getScene('Overlay');
      ov.choose(PAIRINGS[ov.scene.settings.data.dish] || 'none'); }); await g.page.waitForTimeout(250);
  }
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); return { rest: s.restaurant.id, stats: s.pairStats, tips: window.__t.map(g => s.pairingTip(g)) }; });
  noErrors(g.errors);
  assert(r.rest === 'steakhouse' && r.stats.right >= 2 && !r.stats.wrong, 'pairing: ' + JSON.stringify(r));
  return `${r.stats.right} right`;
});

await check('tiki bar: sunset tips, and a storm closes early', async (keep) => {
  const g = await openGame(); keep(g);
  await scenario(g, 'sunset-session');
  const r = await g.page.evaluate(async () => { const s = window.__game.scene.getScene('Game'); s.elapsed = s.shiftTime * 0.6; s.tickSunset();
    const tip = s.sunsetTip();
    const { dayConfig } = await import('./src/data/career.js'); const { careerWeather } = await import('./src/data/weather.js');
    let d = 2; while (careerWeather(d, 'autumn') !== 'storm' && d < 400) d++;
    const calm = dayConfig({ day: d + 1, restaurant: 'tiki', ratings: [4], upgrades: {}, regulars: [], staff: [] });
    const storm = dayConfig({ day: d, restaurant: 'tiki', ratings: [4], upgrades: {}, regulars: [], staff: [] });
    return { rest: s.restaurant.id, sunset: s.sunset, tip, storm: storm.weather, shifts: [calm.shiftLength, storm.shiftLength] }; });
  noErrors(g.errors);
  assert(r.rest === 'tiki' && r.sunset === 'on' && r.tip > 1, 'sunset: ' + JSON.stringify(r));
  assert(r.storm !== 'storm' || r.shifts[1] < r.shifts[0] * 0.7, 'storm: ' + JSON.stringify(r));
  return `tip ×${r.tip}, storm shift ${r.shifts[1]} s`;
});

await check('weather: a storm tracks in a wet floor to mop', async (keep) => {
  const g = await openGame(); keep(g);
  await scenario(g, 'storm-night');
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.nextPuddle = s.elapsed; });
  await g.page.waitForFunction(() => window.__game.scene.getScene('Game').puddles.length > 0, null, { timeout: 10000 });
  const r = await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.puddleCandidates()[0].run();
    return { w: s.weatherId, fx: s.weatherFx.length, mopped: s.puddlesMopped, left: s.puddles.length }; });
  noErrors(g.errors);
  assert(r.w === 'storm' && r.mopped === 1 && r.left === 0, 'weather: ' + JSON.stringify(r));
  return `${r.fx} effects, mopped ${r.mopped}`;
});

await check('scenarios: the list, a seeded shift and a medal', async (keep) => {
  const g = await openGame(); keep(g);
  await start(g.page, 'Scenarios'); await g.page.waitForTimeout(800);
  const cards = await g.page.evaluate(() => window.__game.scene.getScene('Scenarios').focusGroup.buttons.filter(b => b.scenario).length);
  await g.page.evaluate(() => window.__game.scene.getScene('Scenarios').focusGroup.buttons.find(b => b.scenario === 'opening-night').activate());
  await waitReady(g.page);
  const first = await g.page.evaluate(() => window.__game.scene.getScene('Game').schedule.map(e => e.party[0].name).join());
  await g.page.evaluate(() => window.__game.scene.getScene('Game').scene.restart({ mode: 'scenario', scenario: 'opening-night' }));
  await g.page.waitForTimeout(300); await waitReady(g.page);
  const again = await g.page.evaluate(() => window.__game.scene.getScene('Game').schedule.map(e => e.party[0].name).join());
  await g.page.evaluate(() => { const s = window.__game.scene.getScene('Game'); s.served = 8; s.angry = 1; s.endShift(); });
  await g.page.waitForFunction(() => window.__game.scene.isActive('Overlay'), null, { timeout: 10000 });
  const saved = await g.page.evaluate(() => JSON.parse(localStorage.getItem('waiting-game.scenarios')));
  noErrors(g.errors);
  assert(cards >= 10 && first === again && saved['opening-night']?.medal === 'silver', 'scenarios: ' + JSON.stringify({ cards, same: first === again, saved }));
  return `${cards} scenarios, silver saved`;
});

await check('spanish: title, a shift and its prompts in Spanish', async (keep) => {
  const g = await openGame(); keep(g);
  await g.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('waiting-game.settings')); s.lang = 'es'; localStorage.setItem('waiting-game.settings', JSON.stringify(s)); });
  await g.page.reload(); await g.page.waitForFunction(() => window.__game?.scene?.isActive('Menu'), null, { timeout: 45000 });
  const menu = await g.page.evaluate(() => window.__game.scene.getScene('Menu').focusGroup.buttons.map(b => b.label.text));
  assert(menu.some(t => /Turno libre/.test(t)), 'title not in Spanish: ' + menu.join(', '));
  const samples = await g.page.evaluate(async () => {
    const { translate } = await import('/src/core/i18n.js');
    return ['E  Take 2 orders  (Date night)', 'Doors close 3:20', 'Served 2, took 2 drink orders.', 'Coffee → Burger', '2.  Settings'].map(translate);
  });
  assert(samples[0] === 'E  Tomar 2 pedidos  (Cita)' && samples[1] === 'Cierre en 3:20' && samples[2] === 'Serviste 2, tomaste 2 pedidos de bebida.'
    && samples[3] === 'Café → Hamburguesa' && samples[4] === '2.  Ajustes', 'translations: ' + samples.join(' | '));
  await start(g.page, 'Game', { mode: 'free' }); await waitReady(g.page);
  await g.page.waitForTimeout(1500);
  noErrors(g.errors);
  return samples[2];
});

await check('editors open', async (keep) => {
  const g = await openGame(); keep(g);
  for (const key of ['FloorPlanEditor', 'ComponentEditor', 'GuestEditor', 'MenuEditor', 'Journal']) {
    // Editors load on first use, through the title screen's buttons.
    if (key !== 'Journal') { await start(g.page, 'Menu'); await g.page.waitForTimeout(300); await g.page.evaluate((k) => window.__game.scene.getScene('Menu').go(k), key); }
    else await start(g.page, key);
    await g.page.waitForTimeout(1500);
    assert((await scenes(g.page)).includes(key), `${key} did not open`);
  }
  noErrors(g.errors);
});

if (SMOKE_LANG) {
  const file = path.join(path.dirname(new URL(import.meta.url).pathname), `i18n-missing-${SMOKE_LANG}.txt`);
  fs.writeFileSync(file, [...missingText].sort().join('\n') + '\n');
  console.log(`${missingText.size} strings shown untranslated: ${file}`);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
