import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { TILE, IDLE_FRAMES, IDLE_FRAME_DOWN, SIT_FRAMES, RUN_FRAMES, tableSeats, SEAT_FACING, chairPieces, TABLE_EDGE, FX } from '../data/catalog.js';

import { loadAssetIndex, ensureSheetTexture } from '../data/assetIndex.js';
import { Storage } from '../core/Storage.js';
import { Pad } from '../core/Gamepad.js';
import { DEFAULT_FLOOR_PLAN, DEFAULT_GUESTS, DEFAULT_NPCS } from '../data/defaults.js';
import { loadMenuItems, loadDefaultMenuItems } from '../data/menu.js';
import { restaurantById, planFor, EXCLUSIVE_ITEMS, restaurantReady } from '../data/restaurants.js';
import { art } from '../data/art.js';
import { MobileControls, isTouchDevice } from '../core/MobileControls.js';
import { isCustomTexKey, customIdFromTexKey, registerCustomSprite } from '../core/ComponentSprites.js';
import { loadCareer, newCareer, saveCareer, modsFor, dayConfig, FREE_MODS, rating, starString, finishDay, addRegular,
  DAILY_MODS, dailyConfig, dailySeed, todayKey } from '../data/career.js';
import { recordShift } from '../data/achievements.js';
import { THEMES, SEASONAL_ITEMS, weekdayOf } from '../data/calendar.js';
import { WEATHER } from '../data/weather.js';
import { writeReview } from '../data/reviews.js';
import { generateDay, rng } from '../core/GuestGen.js';
import { Sfx } from '../core/Sfx.js';
import { Settings } from '../core/Settings.js';
import { Tutorial } from '../core/Tutorial.js';
import { keyBindings, keyLabel, padBindings } from '../core/Keys.js';
import { ReservationMixin, RES_WAIT_DRAIN, RES_ON_TIME_TIP, RES_LATE_TIP } from '../game/reservations.js';
import { TakeoutMixin } from '../game/takeout.js';
import { PhoneMixin } from '../game/phone.js';
import { BuffetMixin, PLATE_TIP } from '../game/buffet.js';
import { LateNightMixin } from '../game/latenight.js';
import { DeliveryMixin } from '../game/delivery.js';
import { MixingMixin } from '../game/mixing.js';
import { BallparkMixin } from '../game/ballpark.js';
import { StoryGuestMixin } from '../game/storyguests.js';
import { CamperMixin, CAMPER_STAY } from '../game/campers.js';
import { OvenMixin } from '../game/oven.js';
import { PairingMixin } from '../game/pairing.js';
import { WeatherMixin } from '../game/weather.js';
import { scenarioById, scenarioConfig, scenarioMods, scenarioSeed, tierText } from '../data/scenarios.js';
import { SunsetMixin } from '../game/sunset.js';
import { LATE_TIP } from '../core/GuestGen.js';
import { storyDay } from '../data/story.js';
import { StaffMixin } from '../game/staff.js';
import { HudMixin } from '../game/hud.js';
import { CoopMixin } from '../game/coop.js';
import { EventsMixin } from '../game/events.js';
import { CardsMixin } from '../game/cards.js';
import { resolveCharacterKeys, DIRS, CHAR_ORIGIN_Y, PREP_MS, EAT_MS, DRINK_MS, UPSELL_S, COMBO_MAX, COMBO_STEP, MISTAKE_CHANCE, WAITER_SPEED, WAITER_BOX, CORNER_ASSIST, REACH, charDepth, CARRY_SLOTS, DIRTY_ICON, SIT_DROP_TOP, SIT_DROP_BOTTOM, PATIENCE_STATES, INTERACTABLE_STATES } from '../game/shared.js';

/** Effect textures being loaded (game-wide, like the texture manager). */
const FX_PENDING = new Set();

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  async create(data) {
    // Career (default): a generated day with upgrades and a rating. Free
    // Shift: the Guests & Staff roster exactly as written, full staff.
    this.mode = ['free', 'daily', 'scenario'].includes(data?.mode) ? data.mode : 'career';
    // A scenario challenge (data/scenarios.js): a fixed shift with a goal and medals.
    this.scenario = this.mode === 'scenario' ? scenarioById(data?.scenario) : null;
    if (this.mode === 'scenario' && !this.scenario) this.mode = 'daily';
    // Phaser reuses this scene object across restarts, so anything set on
    // `this` last shift is still here. Clear the flags update() keys off and
    // the per-map caches (the plan may have been edited in between).
    this.ready = false;
    this.shiftActive = false;
    this._waitingSpots = null;
    this._barWaitingSpots = null;
    this._chokepoints = null;
    this._targetKey = null;
    this._hintTimer = null;
    // Objects from last shift were destroyed on shutdown; drop the
    // references so nothing (a resize, a layout pass) touches them before
    // they're rebuilt — that crashed the second career start.
    this.tutorial = null;
    this.trayIcons = null;
    this._traySig = null;
    this.steam = {};
    this.cooking = {};
    this.plan = Storage.loadPlan() || DEFAULT_FLOOR_PLAN;
    this.guestDefs = Storage.loadGuests() || DEFAULT_GUESTS;
    this.npcDefs = Storage.loadNPCs() || DEFAULT_NPCS;
    this.menuItems = await loadMenuItems();
    // Career at another restaurant: its own room and menu (the Floor Plan and
    // Menu editors shape the Bistro and Free Shift).
    this.restaurant = restaurantById(this.mode === 'career' ? loadCareer()?.restaurant : this.scenario?.restaurant || 'bistro');
    if (this.restaurant.theme) {
      const own = (await loadDefaultMenuItems()).filter(m => this.restaurant.menu.includes(m.id));
      if (own.some(m => m.category === 'food') && restaurantReady(this.restaurant, own)) {
        this.plan = planFor(this.restaurant);
        this.menuItems = own;
      } else {
        this.restaurant = restaurantById('bistro');
      }
    }
    if (!this.restaurant.theme && !Storage.loadMenu()) {
      // Dishes that belong to another restaurant stay off the Bistro's default menu.
      this.menuItems = this.menuItems.filter(m => !EXCLUSIVE_ITEMS.has(m.id));
    }
    this.menuById = new Map(this.menuItems.map(m => [m.id, m]));
    if (this.mode === 'career') {
      this.career = loadCareer() || newCareer();
      saveCareer(this.career);
      // If the career's restaurant couldn't open (its art isn't drawn yet), play the Bistro's rules too.
      const here = { ...this.career, restaurant: this.restaurant.id };
      this.mods = modsFor(here);
      this.dayCfg = dayConfig(here);
    } else if (this.mode === 'scenario') {
      this.career = null;
      this.mods = scenarioMods(this.scenario);
      this.dayCfg = { ...scenarioConfig(this.scenario), restaurant: this.restaurant.id };
    } else if (this.mode === 'daily') {
      // Same guests and surprises for everyone today; nothing is saved but the best score.
      this.career = null;
      this.mods = DAILY_MODS;
      this.dailyKey = todayKey();
      this.dayCfg = dailyConfig(this.dailyKey);
    } else {
      this.career = null;
      this.mods = FREE_MODS;
      this.dayCfg = null;
    }
    // A themed day (data/calendar.js) nudges tips, patience, meals and upsells.
    this.theme = this.dayCfg?.theme ? THEMES[this.dayCfg.theme] : null;
    if (this.theme?.mods) {
      const m = this.theme.mods;
      this.mods = { ...this.mods,
        tipMult: (this.mods.tipMult ?? 1) * (m.tipMult ?? 1),
        eatMult: (this.mods.eatMult ?? 1) * (m.eatMult ?? 1),
        patienceMult: (this.mods.patienceMult ?? 1) * (m.patienceMult ?? 1),
        upsellBonus: (this.mods.upsellBonus ?? 0) + (m.upsellBonus ?? 0) };
    }
    // The weather (data/weather.js) nudges patience and meals too.
    this.weatherId = this.dayCfg?.weather || 'clear';
    const wx = WEATHER[this.weatherId];
    const wm = { ...(wx.mods || {}), ...((this.dayCfg?.outdoor && wx.outdoorMods) || {}) };
    if (wm.patienceMult || wm.eatMult) {
      this.mods = { ...this.mods,
        patienceMult: (this.mods.patienceMult ?? 1) * (wm.patienceMult ?? 1),
        eatMult: (this.mods.eatMult ?? 1) * (wm.eatMult ?? 1) };
    }
    // Seasonal dishes join the menu on their day (once drawn), and the day
    // gets a special: the theme's, or from day 6 a chef's special.
    if (this.dayCfg && !Storage.loadMenu()) {
      const seasonal = (await loadDefaultMenuItems()).filter(m => SEASONAL_ITEMS[m.id] && (SEASONAL_ITEMS[m.id] === this.dayCfg.theme || SEASONAL_ITEMS[m.id] === this.dayCfg.season) && !this.menuById.has(m.id));
      if (seasonal.length) { this.menuItems = [...this.menuItems, ...seasonal]; this.menuById = new Map(this.menuItems.map(m => [m.id, m])); }
    }
    this.special = this.dayCfg ? this.pickSpecial() : null;
    if (this.dayCfg) this.dayCfg.special = this.special;
    this.cols = this.plan.cols;
    this.rows = this.plan.rows;
    this.idx = (x, y) => y * this.cols + x;
    this.solids = this.plan.solids.slice();
    this.initBuffet();   // buffet stations are solid counters (src/game/buffet.js)
    // Tables may span several tiles (w/h default to 1). Every tile of the
    // footprint blocks movement; seats are derived from the ring around it.
    for (const t of this.plan.tables) {
      for (const c of this.tableCells(t)) this.solids[this.idx(c.x, c.y)] = true;
    }
    for (const b of (this.plan.benches || [])) this.solids[this.idx(b.x, b.y)] = true;

    this.worldW = this.cols * TILE;
    this.worldH = this.rows * TILE;
    this.cameras.main.setBackgroundColor('#1b1b22');

    // UI camera: fixed (no zoom/follow) for HUD + controls. Created before
    // any world objects so we can assign cameraFilter as they're created.
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCam.setScroll(0, 0).setZoom(1).setRoundPixels(true);
    this.uiCam.setBackgroundColor('rgba(0,0,0,0)');

    // The editor can paint with any indexed sheet, but Boot only preloads the
    // core ones. Pull in whatever this plan actually references, then redraw.
    this.ensurePlanSheets();
    // Same idea for menu items: the Menu Editor can point an item at any
    // sheet, not just 'kitchen'. Default items are all preloaded already,
    // so this only does real work for custom items on other sheets.
    this.ensureMenuSheets();
    // A tile painted with the Components editor's Component tool can point
    // at a user-uploaded image instead of a built-in sheet. Those need their
    // own registration step since they don't exist in the asset index at all.
    this.ensureCustomComponentSprites();

    // Game state — initialized BEFORE setupHUD() since updateHUD() reads these.
    this.guests = [];
    this.waitingGroups = [];   // groups waiting at host area, ready to be seated
    this.barWaitingGroups = []; // prefersBar groups waiting for a bar seat
    this.maxActiveTables = this.mods.maxActiveTables;  // the server only juggles this many dine-in tables at once
    this.carryCap = this.mods.carryCap;
    this.score = 0;            // money earned this shift (checks + tips + bussing)
    this.served = 0;
    this.angry = 0;
    this.incidents = 0;        // allergic reactions
    this.upsells = 0;          // desserts and extra rounds sold
    this.specialsSold = 0;     // the day's special, on paid checks
    this.tipsEarned = 0;
    this.wrongServed = 0;      // wrong dishes that reached a guest
    this.criticReview = null;  // 1-5 stars, once the critic has been
    this.newRegulars = [];     // names of guests who'll be back
    this.combo = 0;            // productive actions in a row (see COMBO_WINDOW_S)
    this.comboT = 0;
    this.bestCombo = 0;
    this.outOf = null;         // a dish the kitchen ran out of today
    this.prepSlow = 1;         // > 1 while the kitchen is backed up
    this.inspector = null;
    this.eventsSeen = [];      // what happened today, for the day card
    this.shiftEvents = [];     // [{ at, type }] scheduled surprises
    this.allergyCatches = 0;   // allergies caught (dish swapped)
    this.players = null;       // co-op: set up by initPlayers()
    this.tableMarkers = new Map();   // table → its need marker (updateTableMarkers)
    this.camMid = null;
    this.usuals = 0;           // regulars' usual orders remembered
    this.inspection = null;    // the health inspector's grade today
    this.reviews = [];         // guest reviews written this shift (career)
    this.storyVisit = null;    // a recurring story guest's visit today (src/game/storyguests.js)
    this.satisfaction = [];    // patience ratio of each guest who paid
    this.elapsed = 0;
    this.doorsClosed = false;
    if (this.dayCfg) {
      // Arrivals come from a generated schedule; in career the Guests & Staff
      // roster lends some of its names and looks. The daily challenge is
      // seeded by the date, so everyone gets the same day.
      const seed = this.mode === 'daily' ? dailySeed(this.dailyKey) : this.mode === 'scenario' ? scenarioSeed(this.scenario) : Date.now();
      this.rand = this.mode === 'daily' || this.mode === 'scenario' ? rng(seed ^ 0x5eed) : Math.random;
      this.schedule = generateDay(this.dayCfg, this.menuItems, this.mode === 'career' ? this.guestDefs : [], seed);
      this.planShiftEvents();
      this.queue = [];
      this.shiftTime = this.dayCfg.shiftLength;
    } else {
      this.schedule = null;
      this.queue = [...this.guestDefs];
      this.shiftTime = 180;   // visits are longer now (eat, then pay)
    }
    this.initReservations();
    this.initPhone();
    this.initLateNight();
    this.initDelivery();
    this.initMixing();
    this.initBallpark();
    this.laptops = new Map();
    this.initOven();
    this.pairStats = { right: 0, wrong: 0, none: 0 };
    this.initWeather();
    this.initSunset();
    this.campersNudged = 0;
    this.shiftActive = true;
    this.carrying = [];        // tray: { type: 'drink'|'food'|'dirty_dish', item, guest }
    this.readyDrinks = [];     // { guest, item } dine-in drinks ready to fetch from the bar
    this.readyFood = [];       // { guest, item, stationPost } dishes ready to fetch from the kitchen
    this.dirtyTables = new Set();
    this.spills = new Map();   // table → puddle sprite (kids spill drinks)
    this._dirtyIcons = new Map();
    this.spawnTimer = 0;
    this.spawnEvery = 8;       // seconds between guest group arrivals

    this.renderFloor();
    this.spawnWaiter();
    this.spawnHost();
    this.spawnBartender();
    this.spawnCooks();
    this.spawnFoodRunners();
    this.spawnBussers();
    this.spawnManager();
    this.spawnPickupLabels();
    this.initTakeout();
    this.drawBuffet();
    // Static staff are y-sorted once; walkers re-sort as they move.
    for (const a of [...this.staffActors(), ...Object.values(this.cooks)]) a.sprite.setDepth(charDepth(a.sprite.y));
    this.setupInput();
    this.setupHUD();
    this.setupCamera();
    this.setupMobileControls();
    this.setupBook();   // after the controls: it sits below the ≡ button
    this.setupZoomControls();
    this.setupTargetUI();
    this.initPlayers();
    this.setupOffscreenArrows();
    this.loadFx();
    this.cooking = {};         // stationKey -> dishes on the stove right now (drives the steam)
    this.steam = {};           // stationKey -> particle emitter
    // First-shift tips: career mode until they've been seen (or skipped).
    this.tutorial = new Tutorial(this);
    if (this.mode === 'career' && !Settings.get().tutorialDone) this.tutorial.start();
    this._onTutRestart = () => { Settings.set({ tutorialDone: false }); this.tutorial.start(); };
    this.events.on('tutorial-restart', this._onTutRestart);

    this.time.addEvent({ delay: 1000, loop: true, callback: this.tickShift, callbackScope: this });
    // Audio can only start after a gesture; any press in the game will do.
    this.input.on('pointerdown', () => Sfx.unlock());
    this.input.keyboard.on('keydown', () => Sfx.unlock());
    Sfx.music(true);
    if (this.theme) {
      this.time.delayedCall(900, () => this.announce(`${this.theme.icon}  ${this.theme.name}: ${this.theme.blurb}`));
      this.placeThemeDecor();
    }
    if (this.mode === 'scenario') {
      const sc = this.scenario;
      // One line each, so each translates on its own.
      this.hint([`${sc.icon} ${sc.name}`, sc.blurb, `Gold: ${tierText(sc, sc.tiers[sc.tiers.length - 1])}.`,
        `Doors close in ${this.formatTime(this.shiftTime)}.`, this.weatherHint().trim()].filter(Boolean).join('\n'));
    } else if (this.mode === 'daily') {
      this.hint(`Daily Challenge ${this.dailyKey}: ${this.dayCfg.parties} parties, the same for everyone today. Doors close in ${this.formatTime(this.shiftTime)}.` + this.specialHint() + this.weatherHint());
    } else if (this.mode === 'career') {
      const criticDue = this.schedule?.some(p => p.party.some(d => d.kind === 'critic'));
      this.hint(`${this.restaurant.name}, ${weekdayOf(this.career.day)} (day ${this.career.day}) — ${this.dayCfg.parties} parties expected. Doors close in ${this.formatTime(this.shiftTime)}.` +
        (criticDue ? ' Word is a food critic is coming in: watch for someone taking notes.' : '') + this.specialHint() + this.weatherHint());
      const story = storyDay(this.career, this.career.day);
      if (story.note) this.time.delayedCall(this.theme ? 4200 : 900, () => this.announce(`📣  ${story.note}`));
    }
    // `once`, not `on`: scene event listeners outlive a restart, so `on`
    // would stack one more handler per shift played. And the keyboard plugin
    // must NOT be destroyed here — the scene reuses it on the next start;
    // destroying it is what used to crash the second shift.
    this.events.once('shutdown', () => {
      Sfx.music(false);
      this.tutorial?.destroy();
      this.events.off('tutorial-restart', this._onTutRestart);
      this.mobileControls?.destroy();
      this.scale.off('resize', this._resizeCb);
      this.cameras.remove(this.uiCam);
    });
    this.ready = true;
  }

  /**
   * Loads any spritesheet referenced by the floor plan that Boot did not
   * preload, then re-renders. Missing sheets are skipped rather than fatal, so
   * a plan referencing a deleted sheet still loads.
   */
  async ensurePlanSheets() {
    const needed = new Set();
    for (const list of [this.plan.ground, this.plan.objects]) {
      for (const cell of list) {
        if (cell?.s && !this.textures.exists(cell.s)) needed.add(cell.s);
      }
    }
    if (!needed.size) return;

    const index = await loadAssetIndex();
    if (!index?.sheets) return;
    const loads = [];
    for (const key of needed) {
      const sheet = index.sheets.find(s => s.key === key);
      if (sheet) loads.push(ensureSheetTexture(this, sheet).catch(() => null));
    }
    if (!loads.length) return;
    await Promise.all(loads);
    if (this.scene.isActive()) this.renderFloor();
  }

  /**
   * Loads any user-uploaded component sprite the floor plan references
   * (custom_<id> texture keys, painted via the Components editor's
   * Component tool) that isn't already registered. Same tolerance as
   * ensurePlanSheets(): a key with no matching saved custom sprite (deleted,
   * or the components catalog was never saved) is skipped, not fatal —
   * renderFloor()'s existing textures.exists() guard just leaves that tile
   * undrawn.
   */
  async ensureCustomComponentSprites() {
    const needed = new Set();
    for (const list of [this.plan.ground, this.plan.objects]) {
      for (const cell of list) {
        if (cell?.s && isCustomTexKey(cell.s) && !this.textures.exists(cell.s)) needed.add(cell.s);
      }
    }
    if (!needed.size) return;

    const saved = Storage.loadComponents();
    const customSprites = saved?.customSprites || [];
    const loads = [];
    for (const key of needed) {
      const cs = customSprites.find(c => c.id === customIdFromTexKey(key));
      if (cs) loads.push(registerCustomSprite(this, cs).catch(() => null));
    }
    if (!loads.length) return;
    await Promise.all(loads);
    if (this.scene.isActive()) this.renderFloor();
  }

  /** Loads any spritesheet a menu item references that Boot did not preload. */
  async ensureMenuSheets() {
    const needed = new Set();
    for (const m of this.menuItems) {
      if (m.sheet && !this.textures.exists(m.sheet)) needed.add(m.sheet);
    }
    if (!needed.size) return;

    const index = await loadAssetIndex();
    if (!index?.sheets) return;
    const loads = [];
    for (const key of needed) {
      const sheet = index.sheets.find(s => s.key === key);
      if (sheet) loads.push(ensureSheetTexture(this, sheet).catch(() => null));
    }
    if (loads.length) await Promise.all(loads);
  }

  // Safe to call repeatedly: previously drawn tiles are discarded first so that
  // re-rendering after a late sheet load does not stack duplicate sprites.
  renderFloor() {
    this.floorTiles?.forEach(t => t.destroy());
    this.floorTiles = [];
    const draw = (x, y, cell, depth) => {
      if (!cell || !this.textures.exists(cell.s) || !this.textures.get(cell.s).has(cell.f)) return;
      this.floorTiles.push(
        this.add.image(x * TILE, y * TILE, cell.s, cell.f).setOrigin(0, 0).setDepth(depth)
      );
    };

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) draw(x, y, this.plan.ground[this.idx(x, y)], 0);
    }
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) draw(x, y, this.plan.objects[this.idx(x, y)], 1);
    }
    const k = this.plan.kitchen;
    if (k) {
      this.floorTiles.push(
        this.add.image(k.x * TILE + TILE / 2, k.y * TILE + TILE / 2, 'kitchen', 0)
          .setOrigin(0.5).setAlpha(0.85).setDepth(1)
      );
    }
    this.drawWallEdges();
    this.renderSeatChairs();
    // World objects render only on the main (zoomed/following) camera.
    this.worldOnly(this.floorTiles);
  }

  /**
   * Wall tops are dark void outlined in light grey. Any solid cell with
   * no ground tile counts as wall top; draw the
   * outline wherever it meets a floor. Wall faces (room_walls) have their
   * own cap, so they're skipped.
   */
  drawWallEdges() {
    const gfx = this.add.graphics().setDepth(1.5);
    gfx.lineStyle(3, 0xd2d3dc, 1);
    const isTop = (x, y) => x < 0 || y < 0 || x >= this.cols || y >= this.rows ||
      (!this.plan.ground[this.idx(x, y)] && this.plan.solids[this.idx(x, y)]);
    const isFloor = (x, y) => {
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return false;
      const cell = this.plan.ground[this.idx(x, y)];
      return !!cell && cell.s !== 'room_walls';
    };
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!isTop(x, y)) continue;
        const px = x * TILE, py = y * TILE;
        if (isFloor(x, y + 1)) gfx.lineBetween(px, py + TILE - 1.5, px + TILE, py + TILE - 1.5);
        if (isFloor(x, y - 1)) gfx.lineBetween(px, py + 1.5, px + TILE, py + 1.5);
        if (isFloor(x - 1, y)) gfx.lineBetween(px + 1.5, py, px + 1.5, py + TILE);
        if (isFloor(x + 1, y)) gfx.lineBetween(px + TILE - 1.5, py, px + TILE - 1.5, py + TILE);
      }
    }
    this.floorTiles.push(gfx);
  }

  /**
   * A chair at every side seat, turned toward its table, and at every
   * waiting-bench spot, turned away from the bench. They're two tiles tall
   * (the back rises into the tile above), so they're drawn as sprites with
   * y-sorting rather than painted into the one-object-per-cell grid, where a
   * chair's back would collide with the chair behind it.
   */
  renderSeatChairs() {
    // Each table's chair images, so closing time can stack them (src/game/latenight.js).
    this.tableChairs = new Map();
    const add = (x, y, facing, style, table) => {
      const cy = y * TILE + TILE / 2;
      for (const p of chairPieces(x, y, facing, style)) {
        if (!this.textures.exists(p.sheet)) continue;
        // Just behind whoever sits here — or just in front, for a chair
        // back seen from behind.
        const depth = charDepth(cy) + (p.front ? 0.0005 : -0.0005);
        const im = this.add.image(p.x, p.y, p.sheet, p.frame).setOrigin(0.5, 1).setDepth(depth);
        this.floorTiles.push(im);
        if (table) { if (!this.tableChairs.has(table)) this.tableChairs.set(table, []); this.tableChairs.get(table).push(im); }
      }
    };
    for (const t of this.plan.tables) {
      if (t.chair === 'none') continue;
      for (const seat of this.seatsForTable(t)) {
        add(seat.x, seat.y, SEAT_FACING[seat.side], t.chair || 'chair', t);
      }
    }
    for (const spot of this.waitingSpots()) {
      if (!spot.bench || spot.bench.y !== spot.y) continue;
      add(spot.x, spot.y, spot.bench.x < spot.x ? 'right' : 'left', 'chair');
    }
  }

  spawnWaiter() {
    const s = this.plan.spawn || { x: 1, y: 1 };
    this.waiter = this.add.sprite(s.x * TILE + TILE / 2, s.y * TILE + TILE / 2, 'waiter_idle', IDLE_FRAME_DOWN).setOrigin(0.5, CHAR_ORIGIN_Y);
    this.waiter.setDepth(charDepth(this.waiter.y));
    this.waiter.tileX = s.x;
    this.waiter.tileY = s.y;
    this.waiter.facing = 'down';
    this.moving = false;
    this.worldOnly(this.waiter);
    this.waiterCarry = this.makeCarry();
  }

  /** The tile an actor's anchor is in. */
  tileOf(sprite) {
    return {
      x: Phaser.Math.Clamp(Math.floor(sprite.x / TILE), 0, this.cols - 1),
      y: Phaser.Math.Clamp(Math.floor(sprite.y / TILE), 0, this.rows - 1)
    };
  }

  /**
   * Which way someone standing at `post` should face to work: toward the
   * solid tile next to them (their stove, counter, podium), preferring the
   * one above — that's where the line usually is.
   */
  facingToward(post) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < this.cols && y < this.rows && this.solids[this.idx(x, y)];
    if (solid(post.x, post.y - 1)) return 'up';
    if (solid(post.x - 1, post.y)) return 'left';
    if (solid(post.x + 1, post.y)) return 'right';
    return 'down';
  }

  /** Stand-in text label at the food pickup point until a sprite is chosen. */
  spawnPickupLabels() {
    const k = this.plan.kitchen;
    if (!k) return;
    const label = this.add.text(k.x * TILE + TILE / 2, k.y * TILE + TILE / 2 - 30, 'FOOD PICKUP', {
      fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold',
      color: '#1b1b22', backgroundColor: '#ffe9a8', padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(52);
    this.worldOnly(label);
    this.foodPickupLabel = label;
  }

  /**
   * Tween any actor with a `sprite` along a BFS path. Shared by the host and
   * guests; the waiter uses its own input-driven movement instead.
   *
   * Re-targeting an actor mid-walk is normal here (the queue re-flows, the host
   * grabs a party), so each call takes a ticket. The previous chain sees a
   * stale ticket on its next hop and stops instead of dragging the sprite back
   * along its old path.
   */
  walkActorTo(actor, tx, ty, onArrive, duration = null, opts = {}) {
    // Staff walk at their own pace (runner traits, fatigue); 110 ms a tile otherwise.
    duration = duration ?? (actor.walkMs ? actor.walkMs * (1 + 0.06 * Math.min(actor.fatigue || 0, 8))
      * (actor.quirk === 'nightowl' && this.shiftTime < (this.dayCfg?.shiftLength ?? 180) / 2 ? 0.85 : 1) : 110);
    // A newer walk simply replaces `actor.walk`; the old chain's onArrive is
    // dropped with it. That is the whole "walk ticket" mechanism now.
    actor._walkTicket = (actor._walkTicket || 0) + 1;
    this.tweens.killTweensOf(actor.sprite);

    const from = this.tileOf(actor.sprite);
    let goal = { x: tx, y: ty };
    // Staff serving someone stop BESIDE the guest's seat, not on top of them.
    if (opts.approach) goal = this.approachTile(goal, from) || goal;
    const path = this.findPath(from, goal);
    const centre = (n) => ({ x: n.x * TILE + TILE / 2, y: n.y * TILE + TILE / 2 });
    if (!path) {
      // Unreachable (a badly edited plan): keep the old teleport fallback so
      // nothing waits forever on a callback that never comes.
      actor.walk = null;
      const c = centre(goal);
      actor.sprite.setPosition(c.x, c.y).setDepth(charDepth(c.y));
      this.syncAttachments(actor);
      onArrive?.();
      return;
    }
    // An empty path means "already in that tile" — glide to its centre
    // rather than snapping there.
    const nodes = path.length ? path.map(centre) : [centre(goal)];
    actor.walk = { nodes, i: 0, speed: TILE / (duration / 1000), onArrive, phase: 0 };
  }

  /**
   * The best walkable tile beside `target` to stand on, reached from `from`:
   * not solid, not someone's seat, orthogonal neighbours preferred over
   * diagonal ones, then the shortest walk. Null if nothing qualifies.
   */
  approachTile(target, from) {
    let best = null, bestCost = Infinity;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = target.x + dx, y = target.y + dy;
      if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
      if (this.solids[this.idx(x, y)] || this.seatTaken(x, y)) continue;
      const path = this.findPath(from, { x, y });
      if (!path) continue;
      const cost = path.length + (dx && dy ? 0.5 : 0);
      if (cost < bestCost) { best = { x, y }; bestCost = cost; }
    }
    return best;
  }

  /**
   * Walk a staff member to serve a seated guest. Across the table if that
   * spot is free floor (that's how a bartender serves from behind the bar,
   * or a server reaches a booth), otherwise the nearest free tile beside the
   * guest — never onto the guest's own chair.
   */
  walkStaffToGuest(actor, g, onArrive) {
    const t = g.table, seat = g.seat;
    if (t && seat && (seat.side === 'left' || seat.side === 'right')) {
      const ax = seat.side === 'left' ? t.x + (t.w || 1) : t.x - 1;
      const ok = ax >= 0 && ax < this.cols && !this.solids[this.idx(ax, seat.y)] &&
        !this.seatsForTable(t).some(s => s.x === ax && s.y === seat.y);
      if (ok && this.findPath(this.tileOf(actor.sprite), { x: ax, y: seat.y })) {
        this.walkActorTo(actor, ax, seat.y, onArrive);
        return;
      }
    }
    this.walkActorTo(actor, seat.x, seat.y, onArrive, null, { approach: true });
  }

  /** Every NPC that can walk: guests plus the walking staff. */
  staffActors() {
    return [this.host, this.bartender, ...(this.foodRunners || []), ...(this.bussers || []), this.manager, this.inspector].filter(Boolean);
  }

  /**
   * Per-frame path following for every walking NPC. Constant speed across
   * tile boundaries (the old tween-per-tile chain paused a frame at every
   * tile), directional footfalls, and badges, bars and bubbles carried along.
   */
  updateActors(dt) {
    for (const a of [...this.guests, ...this.staffActors(), ...(this.couriers || [])]) {
      const w = a.walk;
      if (!w) continue;
      const s = a.sprite;
      let budget = w.speed * dt;
      while (budget > 0 && w.i < w.nodes.length) {
        const n = w.nodes[w.i];
        const dx = n.x - s.x, dy = n.y - s.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.5) this.faceActor(a, dx, dy);
        if (d <= budget) { s.x = n.x; s.y = n.y; budget -= d; w.i++; }
        else { s.x += (dx / d) * budget; s.y += (dy / d) * budget; budget = 0; }
      }
      w.phase += dt * (w.speed / TILE) * Math.PI;   // one hop per tile
      const done = w.i >= w.nodes.length;
      const hop = done ? 0 : Math.abs(Math.sin(w.phase)) * 3;
      const frames = RUN_FRAMES[w.direction];
      if (a.runKey && frames) {
        if (done) s.setTexture(a.idleKey, IDLE_FRAMES[w.direction]);
        else s.setTexture(a.runKey, frames[Math.floor(w.phase * 3 / Math.PI) % frames.length]);
      }
      s.setOrigin(0.5, CHAR_ORIGIN_Y + hop / s.height);
      s.setDepth(charDepth(s.y));
      this.syncAttachments(a);
      if (done) {
        a.walk = null;
        w.onArrive?.();
      }
    }
  }

  /** Point an idle-sheet actor the way it's walking (dominant axis). */
  faceActor(a, dx, dy) {
    if (!a.idleKey) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    a.facingDir = dir;
    if (a.walk && a.runKey) { a.walk.direction = dir; return; }
    const frame = IDLE_FRAMES[dir];
    if (a.sprite.texture.key !== a.idleKey || a.sprite.frame.name !== frame) a.sprite.setTexture(a.idleKey, frame);
    a.sprite.flipX = false;
  }

  /** Keep an actor's badge / patience bar / bubbles above its head. */
  syncAttachments(a) {
    const { x, y } = a.sprite;
    a.badge?.setPosition(x, y - 78);
    a.patienceBar?.setPosition(x, y - 80);
    a.patienceFill?.setPosition(x - 18, y - 80);
    if (!(a.seat && a.table && !a.table.isBar)) a.orderBubble?.setPosition(x, y - 84);
    a.attn?.setPosition(x, y - 92);
    if (a.carryC) this.positionCarry(a.carryC, a.sprite, a.walk?.direction || a.facingDir || 'down');
  }

  // ------------------------------------------------------------ carrying

  /**
   * A tray that follows a server, holding small copies of what they carry.
   * Uses the drawn tray (`service/tray`) once it exists; until then, a plain
   * steel tray drawn here. Dirty dishes go in the bus tub when it's drawn.
   */
  makeCarry() {
    const c = this.add.container(0, 0).setVisible(false);
    const tray = art('service/tray');
    if (tray) {
      c.tray = this.add.image(0, 2, tray.sheet, tray.frame).setScale(0.75);
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x2b2135, 1).fillEllipse(0, 3, 38, 15);
      g.fillStyle(0x8d9aa8, 1).fillEllipse(0, 2, 35, 12);
      g.fillStyle(0xc3cdd3, 1).fillEllipse(0, 1, 31, 9);
      g.fillStyle(0xeef3f4, 1).fillEllipse(-6, -1, 11, 3);
      c.tray = g;
    }
    const tub = art('service/bus-tub');
    c.tub = tub ? this.add.image(0, -4, tub.sheet, tub.frame).setScale(0.75).setVisible(false) : null;
    c.icons = Array.from({ length: CARRY_SLOTS }, () => this.add.image(0, 0, 'kitchen', 0).setVisible(false));
    c.add([c.tray, ...(c.tub ? [c.tub] : []), ...c.icons]);
    this.worldOnly(c);
    c._sig = '';
    return c;
  }

  /** Give a walking NPC a tray, and remember its carry poses if they're drawn. */
  addCarrying(actor, keys) {
    actor.carryC = this.makeCarry();
    actor.baseIdleKey = actor.idleKey;
    actor.baseRunKey = actor.runKey;
    actor.carryKeys = this.textures.exists(keys.carry) && this.textures.exists(keys.carryIdle)
      ? { run: keys.carry, idle: keys.carryIdle } : null;
  }

  /** What a menu item or tray entry looks like: { sheet, frame, tint } or 'dirty'. */
  carryIcon(entry) {
    if (entry === 'dirty' || entry?.type === 'dirty_dish') return 'dirty';
    const id = typeof entry === 'string' ? entry : entry?.item;
    return this.menuById.get(id) || null;
  }

  /**
   * Put things on a tray (menu item ids, tray entries or 'dirty'); an empty
   * list hides it. An NPC with drawn carry poses switches to them.
   */
  setCarry(c, entries, actor = null) {
    if (!c) return;
    const items = entries.map(e => this.carryIcon(e)).filter(Boolean);
    const sig = items.map(i => i === 'dirty' ? 'd' : `${i.sheet}:${i.frame}`).join(',');
    if (actor?.carryKeys) {
      actor.runKey = items.length ? actor.carryKeys.run : actor.baseRunKey;
      actor.idleKey = items.length ? actor.carryKeys.idle : actor.baseIdleKey;
    }
    if (sig === c._sig) return;
    c._sig = sig;
    const tubOnly = items.length > 0 && items.every(i => i === 'dirty') && c.tub;
    c.tray.setVisible(!tubOnly);
    c.tub?.setVisible(!!tubOnly);
    const shown = tubOnly ? [] : items.slice(0, CARRY_SLOTS).map(i => (i === 'dirty' ? DIRTY_ICON : i));
    const n = shown.length;
    const back = n > 3 ? Math.ceil(n / 2) : 0;   // back row first, so the front row overlaps it
    c.icons.forEach((img, k) => {
      const it = shown[k];
      if (!it || !this.textures.exists(it.sheet)) { img.setVisible(false); return; }
      const inBack = k < back;
      const rowN = inBack ? back : n - back;
      const col = inBack ? k : k - back;
      img.setTexture(it.sheet, it.frame).setScale(0.46)
        .setPosition((col - (rowN - 1) / 2) * 11, inBack ? -10 : -5).setVisible(true);
      if (it.tint != null) img.setTint(it.tint); else img.clearTint();
    });
    c.setVisible(items.length > 0);
  }

  /** Hold the tray up beside the shoulder, behind the body when walking away. */
  positionCarry(c, sprite, facing) {
    if (!c?.visible) return;
    const side = facing === 'left' ? -1 : 1;
    c.setPosition(sprite.x + side * 18, sprite.y - 12);
    c.setDepth(sprite.depth + (facing === 'up' ? -0.0004 : 0.0004));
  }

  setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    // Player one's keys can be rebound in Settings (core/Keys.js).
    const keys = this.keys = keyBindings();
    this.padKeys = padBindings();
    this.wasd = this.input.keyboard.addKeys({ W: keys.up, A: keys.left, S: keys.down, D: keys.right, E: keys.interact });
    // Whichever input a waiter used last decides the button named in their prompt.
    this.input.keyboard.on('keydown', (e) => {
      const p2 = this.players?.[1];
      const p = p2?.keyboard && /^(Arrow|Enter)/.test(e.key) ? p2 : this.players?.[0];
      if (p) p.input = 'keys';
    });
    this.input.on('pointerdown', (ptr) => { if (ptr.wasTouch && this.players?.[0]) this.players[0].input = 'touch'; });
    this.input.keyboard.on(`keydown-${keys.interact}`, () => this.withPlayer(this.players?.[0], () => this.interact()));
    this.input.keyboard.on(`keydown-${keys.legend}`, () => this.shiftActive && this.showLegend());
    this.input.keyboard.on(`keydown-${keys.zoomIn}`, () => this.shiftActive && this.applyZoomDelta(0.25));
    this.input.keyboard.on(`keydown-${keys.zoomOut}`, () => this.shiftActive && this.applyZoomDelta(-0.25));
    this.input.keyboard.on('keydown-SPACE', () => this.shiftActive ? this.withPlayer(this.players?.[0], () => this.interact()) : this.scene.restart());
    // Enter: player two's serve key in keyboard co-op (arrows + Enter).
    this.input.keyboard.on('keydown-ENTER', () => {
      const kb = this.players?.find(p => p.keyboard);
      if (this.shiftActive && kb) this.withPlayer(kb, () => this.interact());
      else if (!this.shiftActive && this.ready) this.scene.restart();
    });
    this.input.keyboard.on('keydown-ESC', () => this.shiftActive ? this.openPause() : this.scene.start('Menu'));
    this.input.keyboard.on(`keydown-${keys.pause}`, () => this.shiftActive && this.openPause());
  }

  /**
   * Mark objects as UI-only: hidden from the main (zoomed/following) camera,
   * visible only on the fixed UI camera.
   */
  uiOnly(...objs) {
    const flat = objs.flat().filter(o => o);
    if (flat.length) this.cameras.main.ignore(flat);
  }

  /**
   * Mark objects as world-only: hidden from the UI camera, visible only on
   * the main camera. Call this for every world object (floor tiles, waiter,
   * guest sprites, patience bars, order bubbles).
   */
  worldOnly(...objs) {
    const flat = objs.flat().filter(o => o);
    if (flat.length) this.uiCam.ignore(flat);
  }

  /**
   * Camera follows the waiter at a comfortable zoom. No fit-to-world:
   * the player sees their immediate surroundings and scrolls by walking.
   * User can zoom in/out with scroll wheel, pinch, or UI buttons.
   */
  setupCamera() {
    const cam = this.cameras.main;
    // Let the camera go a HUD's height above the map: the two HUD rows sit
    // over the top of the screen, and without this the kitchen's back line
    // could never be seen from under them.
    const hudPad = this.hudBarHeight() * 2;
    cam.setBounds(0, -hudPad, this.worldW, this.worldH + hudPad);
    // Default zoom: enough of the floor to see the tables you're working
    // (~22 tiles across on desktop, ~9 on a phone held upright), never so
    // far out the pixel art turns to mush or so close you're flying blind.
    const w = this.scale.width;
    const tilesAcross = w < 600 ? 9 : 22;
    this._userZoom = Phaser.Math.Clamp(w / (tilesAcross * TILE), 0.85, 1.5);
    this._zoomMin = 0.75;
    this._zoomMax = 3.0;
    this._resizeCb = () => this.fitCamera();
    this.scale.on('resize', this._resizeCb);
    this.fitCamera();
  }

  fitCamera() {
    const cam = this.cameras.main;
    const vw = this.scale.width, vh = this.scale.height;
    // Resize UI camera to match viewport so UI objects fill the screen.
    this.uiCam.setSize(vw, vh);
    this.repositionHUD();
    // Apply the user's zoom level (preserved across resizes).
    cam.setZoom(this._userZoom);
    cam.setRoundPixels(true);
    cam.startFollow(this.camMid && this.players?.length > 1 ? this.camMid : (this.players?.[0]?.waiter || this.waiter), true, 0.2, 0.2);
    cam.setDeadzone(TILE * 0.75, TILE * 0.5);
  }

  /** The button name in front of the action prompt, for the active waiter. */
  promptButton() {
    const p = this.activePlayer;
    if (p?.input === 'pad') return `(${Pad.glyph(this.padKeys?.interact || 'a', p.padIndex ?? 0)})  `;
    if (p?.input === 'touch') return '';
    return p?.keyboard ? 'Enter  ' : `${keyLabel(this.keys?.interact || 'E')}  `;
  }

  /** Change zoom by a delta, clamped to allowed range. */
  applyZoomDelta(delta) {
    this._userZoom = Phaser.Math.Clamp(this._userZoom + delta, this._zoomMin, this._zoomMax);
    this.cameras.main.setZoom(this._userZoom);
  }

  setupZoomControls() {
    // --- Scroll-wheel zoom (desktop) ---
    this.input.on('wheel', (_pointer, _gos, _dx, deltaY) => {
      const step = deltaY > 0 ? -0.15 : 0.15;
      this.applyZoomDelta(step);
    });

    // --- Pinch-to-zoom (mobile) ---
    this._pinchDist = null;
    this.input.on('pointerdown', () => {
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this._pinchDist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
      }
    });
    this.input.on('pointermove', () => {
      if (this._pinchDist && this.input.pointer1.isDown && this.input.pointer2.isDown) {
        const dist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
        const diff = dist - this._pinchDist;
        if (Math.abs(diff) > 4) {
          this.applyZoomDelta(diff * 0.004);
          this._pinchDist = dist;
        }
      }
    });
    const clearPinch = () => {
      if (!(this.input.pointer1.isDown && this.input.pointer2.isDown)) {
        this._pinchDist = null;
      }
    };
    this.input.on('pointerup', clearPinch);
    this.input.on('pointercancel', clearPinch);
  }

  setupMobileControls() {
    this.mobileControls = new MobileControls(this, {
      onInteract: () => this.interact(),
      onMenu: () => this.shiftActive ? this.openPause() : this.scene.start('Menu'),
      onZoomIn: () => this.applyZoomDelta(0.25),
      onZoomOut: () => this.applyZoomDelta(-0.25)
    });
    // Controls render only on the fixed UI camera.
    this.uiOnly(this.mobileControls.objects);
  }

  update() {
    if (!this.ready) return;   // create() is async (menu load)
    const dt = Phaser.Math.Clamp(this.game.loop.delta / 1000, 0, 0.1);
    // NPCs finish their walks even after the whistle, so nobody freezes mid-step.
    this.updateActors(dt);
    Pad.poll();
    if (!this.shiftActive) {
      // Free Shift's own result card: A plays again, B goes to the menu.
      if (this.mode === 'free' && Pad.pressed('a')) this.scene.restart();
      else if (this.mode === 'free' && Pad.pressed('b')) this.scene.start('Menu');
      return;
    }
    this.maybeJoinByPad();
    // Each waiter in turn (co-op: two), in their own context.
    for (const p of this.players) {
      this.usePlayer(p);
      if (p.padIndex != null && Pad.active(p.padIndex)) p.input = 'pad';
      const pk = this.padKeys;
      if (p.padIndex != null && (Pad.pressed(pk.interact, p.padIndex) || (pk.interact === 'a' && !Object.values(pk).includes('x') && Pad.pressed('x', p.padIndex)))) this.interact();
      if (p.padIndex != null && Pad.pressed(pk.legend, p.padIndex) && this.shiftActive) { this.usePlayer(this.players[0]); this.showLegend(); return; }
      // LB / RB zoom (shared camera, so either player can).
      if (p.padIndex != null && Pad.pressed(pk.zoomIn, p.padIndex)) this.applyZoomDelta(0.25);
      if (p.padIndex != null && Pad.pressed(pk.zoomOut, p.padIndex)) this.applyZoomDelta(-0.25);
      if (p.padIndex != null && Pad.pressed(pk.pause, p.padIndex)) { this.usePlayer(this.players[0]); this.openPause(); return; }
      this.handleMovement(dt);
      this.positionCarry(this.waiterCarry, this.waiter, this.waiter.facing);
      if (p !== this.players[0]) this.setCarry(this.waiterCarry, this.carrying);
      p.tag?.setPosition(this.waiter.x, this.waiter.y - 70).setDepth(69);   // above guests, under the prompt
      this.updateTarget();
    }
    this.usePlayer(this.players[0]);
    this.updateCoopCamera();
    this.updateGuests(dt);
    this.updateCombo(dt);
    this.handleSpawning(dt);
    this.updateHost();
    this.updateBarWaiting();
    this.updateBartender();
    this.updateFoodRunners();
    this.updateBussers();
    this.updateManager();
    this.updateAttention();
    this.tutorial?.update();
    this.updateOffscreenArrows();
    this.updateHUD();
  }

  /** Raw move intent in [-1,1]² from the stick, else keys (diagonals allowed). */
  moveInput() {
    const p = this.activePlayer;
    const k = (...keys) => (keys.some(key => key?.isDown) ? 1 : 0);
    if (p && p !== this.players[0]) {
      // Player two: their controller, or the arrow keys.
      const pad = p.padIndex != null ? Pad.move(p.padIndex) : { x: 0, y: 0 };
      if (pad.x || pad.y) return pad;
      if (!p.keyboard) return { x: 0, y: 0 };
      return { x: k(this.cursors.right) - k(this.cursors.left), y: k(this.cursors.down) - k(this.cursors.up) };
    }
    const stick = this.mobileControls?.moveVector;
    if (stick && (stick.x || stick.y)) return stick;
    const pad = Pad.move(p?.padIndex ?? 0);
    if (pad.x || pad.y) return pad;
    // Arrows belong to player two once they join on the keyboard.
    const arrows = !this.players?.some(q => q.keyboard);
    return {
      x: k(this.wasd.D, arrows && this.cursors.right) - k(this.wasd.A, arrows && this.cursors.left),
      y: k(this.wasd.S, arrows && this.cursors.down) - k(this.wasd.W, arrows && this.cursors.up)
    };
  }

  // ------------------------------------------------------------- co-op

  /**
   * Each waiter's own state. The game's code reads these off `this` (as it
   * did with one waiter); usePlayer() swaps them in for whoever is acting.
   */
  static PLAYER_FIELDS = ['waiter', 'waiterCarry', 'carrying', 'moving', 'targetGfx', 'targetLabel', '_targetKey', 'currentTarget', 'look'];

  /**
   * Free, continuous movement. The old version tweened one tile at a time and
   * stopped the run cycle at every tile, so the waiter hitched every 140 ms
   * and only ever showed frames 0-1 of a 6-frame cycle. Now: move by
   * velocity, collide the feet box against solid tiles per axis, slide round
   * corners, and keep the run animation playing.
   */
  handleMovement(dt) {
    const w = this.waiter;
    let { x: vx, y: vy } = this.moveInput();
    const len = Math.hypot(vx, vy);
    if (len < 0.08) {
      if (w.anims.isPlaying) {
        w.anims.stop();
        w.setTexture(this.waiterIdleKey(), IDLE_FRAMES[w.facing] ?? IDLE_FRAME_DOWN);
      }
      this.moving = false;
      return;
    }
    if (len > 1) { vx /= len; vy /= len; }

    // Facing follows the dominant axis, with a little hysteresis so a
    // diagonal doesn't flicker between two poses.
    const ax = Math.abs(vx), ay = Math.abs(vy);
    const horiz = w.facing === 'left' || w.facing === 'right';
    const preferH = horiz ? ax >= ay * 0.8 : ax > ay * 1.25;
    w.facing = preferH ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down');

    const step = WAITER_SPEED * this.mods.speedMult * dt;   // Running Shoes upgrade
    const moved = this.moveWaiterBy(vx * step, vy * step);
    this.moving = moved;
    if (moved) {
      // Walking with something on the tray uses the carry cycle when it's drawn.
      const carryAnim = this.carrying.length && this.anims.exists(this.look.carry + w.facing);
      w.anims.play(carryAnim ? this.look.carry + w.facing : this.look.walk + w.facing, true);
      w.anims.timeScale = Phaser.Math.Clamp(Math.min(1, len) * 1.25, 0.6, 1.25);
    } else if (w.anims.isPlaying) {
      // Pushing into a wall: turn to face it, but don't run on the spot.
      w.anims.stop();
      w.setTexture(this.waiterIdleKey(), IDLE_FRAMES[w.facing] ?? IDLE_FRAME_DOWN);
    } else {
      w.setTexture(this.waiterIdleKey(), IDLE_FRAMES[w.facing] ?? IDLE_FRAME_DOWN);
    }
    w.setDepth(charDepth(w.y));
    const t = this.tileOf(w);
    w.tileX = t.x; w.tileY = t.y;
  }

  /** Standing pose: tray raised when carrying and that pose is drawn. */
  waiterIdleKey() {
    return this.carrying.length && this.textures.exists(this.look.carryIdle) ? this.look.carryIdle : this.look.idle;
  }

  /** True if the waiter's feet box at (x, y) overlaps a solid or off-map tile. */
  waiterBlockedAt(x, y) {
    const x0 = Math.floor((x - WAITER_BOX.hw) / TILE), x1 = Math.floor((x + WAITER_BOX.hw - 0.01) / TILE);
    const y0 = Math.floor((y + WAITER_BOX.top) / TILE), y1 = Math.floor((y + WAITER_BOX.bottom - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return true;
        if (this.solids[this.idx(tx, ty)]) return true;
      }
    }
    return false;
  }

  /**
   * Move per axis so a wall on one axis doesn't stop the other (sliding).
   * When a straight push is blocked only by a corner, nudge sideways toward
   * the open lane — this is what makes one-tile doorways easy to hit.
   */
  moveWaiterBy(dx, dy) {
    const w = this.waiter;
    const sx = w.x, sy = w.y;
    const tryAxis = (axis, d) => {
      if (!d) return;
      const nx = axis === 'x' ? w.x + d : w.x, ny = axis === 'y' ? w.y + d : w.y;
      if (!this.waiterBlockedAt(nx, ny)) { w.x = nx; w.y = ny; return; }
      // Only assist a mostly-straight push (a diagonal already slides).
      const other = axis === 'x' ? dy : dx;
      if (Math.abs(other) > Math.abs(d) * 0.3) return;
      for (let k = 2; k <= CORNER_ASSIST; k += 2) {
        for (const sgn of [-1, 1]) {
          const ox = axis === 'y' ? sgn * k : 0, oy = axis === 'x' ? sgn * k : 0;
          if (!this.waiterBlockedAt(nx + ox, ny + oy) && !this.waiterBlockedAt(w.x + ox, w.y + oy)) {
            const nudge = Math.min(k, Math.abs(d));
            if (axis === 'x') w.y += sgn * nudge; else w.x += sgn * nudge;
            return;
          }
        }
      }
    };
    tryAxis('x', dx);
    tryAxis('y', dy);
    return Math.abs(w.x - sx) + Math.abs(w.y - sy) > 0.01;
  }

  handleSpawning(dt) {
    this.elapsed += dt;
    if (this.doorsClosed) return;
    while (this.shiftEvents.length && this.shiftEvents[0].at <= this.elapsed) this.runShiftEvent(this.shiftEvents.shift().type);
    if (this.schedule) {
      // Career: parties arrive when the clock reaches their slot.
      while (this.schedule.length && this.schedule[0].at <= this.elapsed) {
        this.spawnParty(this.schedule.shift().party);
      }
      return;
    }
    if (this.queue.length === 0) return;
    this.spawnTimer += dt;
    if (this.spawnTimer >= this.spawnEvery) {
      this.spawnTimer = 0;
      this.spawnGuestGroup(this.queue.shift());
    }
  }

  /**
   * Spawn a group of guests at the door. They walk to the waiting area
   * (near the host stand) and wait there until the waiter seats them.
   * If no host stand exists, fall back to direct seating (legacy behavior).
   */
  spawnGuestGroup(leaderDef) {
    // Free Shift: collect groupSize guests from the roster queue (leader +
    // followers). If the queue runs out, the group is smaller.
    const defs = [leaderDef];
    for (let i = 1; i < (leaderDef.groupSize || 1) && this.queue.length > 0; i++) {
      defs.push(this.queue.shift());
    }
    this.spawnParty(defs);
  }

  /** Brings a party in through the front door. */
  spawnParty(defs) {
    const door = this.plan.door || { x: 1, y: 0 };
    const leaderDef = defs[0];
    const group = [];
    Sfx.play('door');
    if (leaderDef.storyGuest) this.storyGuestArrives(leaderDef);

    for (const def of defs) {
      const keys = resolveCharacterKeys(this, def);
      const g = {
        def,
        state: 'incoming',
        seat: null,
        table: null,
        sprite: this.add.image(door.x * TILE + TILE / 2, door.y * TILE + TILE / 2, keys.idle, IDLE_FRAME_DOWN).setOrigin(0.5, CHAR_ORIGIN_Y).setDepth(charDepth(door.y * TILE + TILE / 2)),
        idleKey: keys.idle,
        sitKey: keys.sit,
        eatKey: keys.eat,
        runKey: keys.run || null,
        patience: def.patience * this.mods.patienceMult,
        maxPatience: def.patience * this.mods.patienceMult,
        // What they'll have. Kept on the guest (not read from def) because
        // an allergy swap can change the dish.
        drink: def.drinkOrder || this.firstOf('drink'),
        food: def.foodOrder || this.firstOf('food'),
        // What they might go for after the main, if offered in time.
        dessert: def.dessertOrder || this.pickDessert(),
        extras: [],        // earlier courses, still on the bill
        course: null,      // null (main) | 'dessert' | 'round'
        // Personality: 'family' | 'date' | 'critic' | null, plus kids and regulars.
        kind: def.kind || null,
        kid: !!def.kid,
        regular: def.regular || null,
        interruptions: 0,  // dates: visits while they were eating
        request: def.request || null,   // "no onions": a special request on the main
        quirkT: 4 + Math.random() * 6,   // timer for hearts / scribbles
        allergies: def.allergies || [],
        patienceBar: null,
        patienceFill: null,
        orderBubble: null,
        group: null,       // set below
        waitSpot: null,    // tile in waiting area
      };
      this.guests.push(g);
      this.worldOnly(g.sprite);
      group.push(g);
    }
    for (const g of group) g.group = group;

    // Takeout (the food truck): they line up at the window instead.
    if (this.joinTakeout(group)) return;
    // prefersBar parties skip the host queue entirely and self-seat at the bar.
    if (leaderDef.prefersBar) {
      this.seatBarGroupDirectly(group);
      return;
    }

    // If no host stand, fall back to direct seating (legacy).
    if (!this.plan.host) {
      this.seatGroupDirectly(group);
      return;
    }

    // A booked party: they go to the front of the line.
    if (leaderDef.reservation) this.reservationArrives(group);
    // Walk to waiting area near the host stand.
    this.assignWaitingSpots(group);
  }

  /** Legacy path: no host stand — seat guests directly at free seats. */
  seatGroupDirectly(group) {
    for (const g of group) {
      const seat = this.findFreeSeat();
      if (!seat) { this.queue.push(g.def); this.guests = this.guests.filter(x => x !== g); g.sprite.destroy(); continue; }
      g.seat = seat;
      g.table = seat.table;
      this.walkGuestTo(g, seat.x, seat.y, () => this.onGuestSeated(g));
    }
  }

  /**
   * prefersBar parties have no escort NPC: if a bar seat is free they walk
   * straight to it from the door; otherwise they wait near the bar entrance
   * (patience ticking) until one opens up, retried each tick by
   * updateBarWaiting().
   */
  seatBarGroupDirectly(group) {
    const table = this.findFreeBarTableForGroup(group.length);
    if (!table) {
      this.barWaitingGroups.push(group);
      for (const g of group) { g.state = 'walking_to_wait'; g.queueKind = 'bar'; }
      this.reflowBarWaitingQueue();
      return;
    }
    const seats = this.findFreeSeatsForTable(table, group.length);
    group.forEach((g, i) => {
      const seat = seats[i];
      if (!seat) return;
      g.seat = seat;
      g.table = table;
      g.state = 'walking_to_seat';
      this.walkGuestTo(g, seat.x, seat.y, () => this.onGuestSeated(g));
    });
  }

  /** Tries to seat the front of the bar-overflow queue once a seat frees up. */
  updateBarWaiting() {
    if (this.barWaitingGroups.length === 0) return;
    const group = this.barWaitingGroups[0];
    const table = this.findFreeBarTableForGroup(group.length);
    if (!table) return;
    this.barWaitingGroups.shift();
    const seats = this.findFreeSeatsForTable(table, group.length);
    group.forEach((g, i) => {
      const seat = seats[i];
      if (!seat) return;
      g.seat = seat;
      g.table = table;
      g.state = 'walking_to_seat';
      if (g.patienceBar) {
        g.patienceBar.destroy(); g.patienceFill.destroy();
        g.patienceBar = null; g.patienceFill = null;
      }
      this.walkGuestTo(g, seat.x, seat.y, () => this.onGuestSeated(g));
    });
  }

  /** Walks every bar-overflow guest to their current holding spot near the bar. */
  reflowBarWaitingQueue() {
    const spots = this.barWaitingSpots();
    let i = 0;
    for (const group of this.barWaitingGroups) {
      for (const g of group) {
        const spot = spots[i++] || spots[spots.length - 1] || this.plan.bar;
        if (!spot) continue;
        if (g.waitSpot && g.waitSpot.x === spot.x && g.waitSpot.y === spot.y &&
            g.state === 'waiting') continue;
        g.waitSpot = spot;
        this.walkGuestTo(g, spot.x, spot.y, () => this.onGuestWaiting(g, spot));
      }
    }
  }

  /** A handful of tiles near the bar entrance for overflow parties to hold at. */
  barWaitingSpots() {
    if (this._barWaitingSpots) return this._barWaitingSpots;
    const entrance = this.plan.bar || { x: 0, y: 0 };
    return (this._barWaitingSpots = this.tilesNear(entrance, 6));
  }

  // ------------------------------------------------------------ kitchen/food

  /**
   * Starts the station's cook on a food order. After a prep delay the dish
   * is pushed onto readyFood, ready for either a food runner or the player
   * to fetch from the kitchen pickup point. Unlike a bar-seated guest (whom
   * the bartender walks out to and serves end to end), nobody is committed
   * to this dish yet — it just sits in the queue until someone claims it.
   */
  startCookPrep(g, food) {
    if (!g.course) g.mainFood = food;
    const it = this.menuById.get(food);
    // A drink ordered at a counter is made at the pastry station (the barista).
    const stationKey = it?.station || (it?.category === 'drink' ? 'dessert' : 'grill');
    const stationPost = this.plan.stations?.[stationKey] || this.plan.kitchen;
    const ms = PREP_MS * this.mods.prepMult * this.prepSlow * Phaser.Math.FloatBetween(0.85, 1.2);
    // A special request the kitchen might get wrong (spotted at the pass).
    const wrong = !!g.request && !g.course && !g.requestRemade && Math.random() < MISTAKE_CHANCE * (this.mods.mistakeMult ?? 1);
    this.setCooking(stationKey, +1);
    this.time.delayedCall(ms, () => {
      this.setCooking(stationKey, -1);
      if (g.state !== 'ordered_food' || !this.guests.includes(g)) return; // left angry meanwhile
      const order = { guest: g, item: food, stationPost, wrong };
      if (this.ovenTakes(order)) return;   // pizzas bake in the oven first (src/game/oven.js)
      this.readyFood.push(order);
      Sfx.play('blip');
    });
  }

  /** A dish the kitchen got wrong goes back for a (correct) remake. */
  remakeDish(order) {
    order.guest.requestRemade = true;
    this.startCookPrep(order.guest, order.item);
  }

  // ------------------------------------------------------ bussers & manager

  /** Which table (if any) has a footprint tile at (x,y). */
  tableAt(x, y) {
    return this.plan.tables.find(t => this.tableCells(t).some(c => c.x === x && c.y === y));
  }

  /** Marks a table dirty: excluded from seating pools until bussed. */
  markTableDirty(t) {
    this.dirtyTables.add(t);
    const c = this.tableCenter(t);
    const icon = this.add.image(c.x * TILE + TILE / 2, c.y * TILE + TILE / 2 - 10, 'kitchen', 354)
      .setDisplaySize(18, 18).setTint(0x9a9a9a).setDepth(15);
    this.worldOnly(icon);
    this._dirtyIcons.set(t, icon);
  }

  clearTableDirty(t) {
    this.dirtyTables.delete(t);
    this.clearTablePlates(t, true);
    // Bussing the table mops up after the kids too.
    this.spills.get(t)?.destroy();
    this.spills.delete(t);
    this._dirtyIcons.get(t)?.destroy();
    this._dirtyIcons.delete(t);
  }

  // ------------------------------------------------------------ waiting area

  /**
   * Send a newly arrived party to the waiting area, then re-flow the whole
   * queue so parties stack up in arrival order behind the host stand.
   */
  assignWaitingSpots(group) {
    group.queuedAt = this.elapsed;
    if (group[0]?.reservation) {
      // Booked parties line up ahead of walk-ins (behind other bookings).
      const at = this.waitingGroups.findIndex(p => !p[0]?.reservation);
      this.waitingGroups.splice(at < 0 ? this.waitingGroups.length : at, 0, group);
    } else this.waitingGroups.push(group);
    for (const g of group) { g.state = 'walking_to_wait'; g.queueKind = 'host'; }
    this.reflowWaitingQueue();
  }

  /**
   * Walk every waiting guest to their current queue position. Called when a
   * party arrives or leaves so the line closes up behind them. Guests near the
   * front stand in line; the overflow sits on benches.
   */
  reflowWaitingQueue() {
    const spots = this.waitingSpots();
    let i = 0;
    for (const group of this.waitingGroups) {
      for (const g of group) {
        const spot = spots[i++] || spots[spots.length - 1] || this.plan.host;
        if (!spot) continue;
        // Already standing where we want them — nothing to do.
        if (g.waitSpot && g.waitSpot.x === spot.x && g.waitSpot.y === spot.y &&
            g.state === 'waiting') continue;
        g.waitSpot = spot;
        this.walkGuestTo(g, spot.x, spot.y, () => this.onGuestWaiting(g, spot));
      }
    }
  }

  onGuestWaiting(g, spot) {
    if (!this.shiftActive) return;
    // A party may have been seated while its members were still walking.
    if (g.state !== 'walking_to_wait' && g.state !== 'waiting') return;
    g.state = 'waiting';
    if (spot.bench) {
      // Sitting on a bench: use the sit pose facing the bench.
      // The bench/side table is behind them, so they face away from it.
      g.sprite.setTexture(g.sitKey, SIT_FRAMES[spot.bench.x < spot.x ? 'right' : 'left']);
      g.sprite.setOrigin(0.5, CHAR_ORIGIN_Y);
    } else {
      g.sprite.setTexture(g.idleKey, IDLE_FRAME_DOWN);
      g.sprite.setOrigin(0.5, CHAR_ORIGIN_Y);
    }
    if (!g.patienceBar) {
      g.patienceBar = this.add.rectangle(g.sprite.x, g.sprite.y - 80, 36, 5, 0x000000, 0.5).setDepth(50);
      g.patienceFill = this.add.rectangle(g.sprite.x - 18, g.sprite.y - 80, 36, 5, 0x8fb6ff).setOrigin(0, 0.5).setDepth(51);
      this.worldOnly(g.patienceBar, g.patienceFill);
    } else {
      g.patienceBar.setPosition(g.sprite.x, g.sprite.y - 80);
      g.patienceFill.setPosition(g.sprite.x - 18, g.sprite.y - 80);
    }
  }

  /**
   * Ordered list of places to wait: first the queue line snaking away from the
   * host stand, then the tiles in front of each bench. Cached because the map
   * does not change during a shift.
   */
  waitingSpots() {
    if (this._waitingSpots) return this._waitingSpots;
    const host = this.plan.host;
    const spots = [];
    if (!host) return (this._waitingSpots = spots);

    // Queue line: walk outward from the host stand along the longest open run.
    // Runs that pass through a chokepoint are rejected, otherwise the line
    // would form across the doorway the host has to lead parties through.
    const runs = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => {
      const run = [];
      let x = host.x + dx, y = host.y + dy;
      while (x >= 0 && y >= 0 && x < this.cols && y < this.rows &&
             !this.solids[this.idx(x, y)] && !this.isChokepoint(x, y)) {
        run.push({ x, y });
        x += dx; y += dy;
      }
      return run;
    });
    runs.sort((a, b) => b.length - a.length);
    for (const s of runs[0] || []) spots.push(s);

    // Bench seats: the walkable tile in front of each bench.
    for (const b of (this.plan.benches || [])) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = b.x + dx, y = b.y + dy;
        if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
        if (this.solids[this.idx(x, y)]) continue;
        if (spots.some(s => s.x === x && s.y === y)) continue;
        spots.push({ x, y, bench: b });
        break;
      }
    }

    // Last resort: any walkable tile near the host stand.
    if (spots.length === 0) spots.push(...this.tilesNear(host, 8));
    return (this._waitingSpots = spots);
  }

  /**
   * True when blocking this tile would cut the floor in two — a doorway or
   * corridor. Used to keep the waiting queue out of the restaurant's passages.
   * Results are memoised; the map does not change during a shift.
   */
  isChokepoint(x, y) {
    this._chokepoints = this._chokepoints || new Map();
    const key = this.idx(x, y);
    if (this._chokepoints.has(key)) return this._chokepoints.get(key);

    // Reachable floor from a neighbour, with (x,y) treated as a wall. If any
    // other neighbour cannot be reached that way, this tile is a chokepoint.
    const open = [];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
      if (!this.solids[this.idx(nx, ny)]) open.push({ x: nx, y: ny });
    }
    let result = false;
    if (open.length > 1) {
      const seen = new Set([key, this.idx(open[0].x, open[0].y)]);
      const stack = [open[0]];
      while (stack.length) {
        const cur = stack.pop();
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
          const k = this.idx(nx, ny);
          if (seen.has(k) || this.solids[k]) continue;
          seen.add(k);
          stack.push({ x: nx, y: ny });
        }
      }
      result = open.some(o => !seen.has(this.idx(o.x, o.y)));
    }
    this._chokepoints.set(key, result);
    return result;
  }

  /** BFS out from a tile, returning up to `count` walkable tiles. */
  tilesNear(origin, count) {
    const out = [];
    const seen = new Set([this.idx(origin.x, origin.y)]);
    const queue = [origin];
    while (out.length < count && queue.length) {
      const cur = queue.shift();
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = cur.x + dx, y = cur.y + dy;
        if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
        const k = this.idx(x, y);
        if (seen.has(k)) continue;
        seen.add(k);
        if (this.solids[k]) continue;
        out.push({ x, y });
        queue.push({ x, y });
      }
    }
    return out;
  }

  /**
   * The host seats parties on their own, so interacting with the stand just
   * reports the state of the front of house.
   */
  seatNextGroup() {
    if (!this.host) { this.hint('No host on duty.'); return; }
    if (this.host.state !== 'idle') {
      this.hint(`Host is seating a party of ${this.host.party?.length ?? 0}.`);
      return;
    }
    const waiting = this.waitingGroups.reduce((n, g) => n + g.length, 0);
    if (waiting === 0) { this.hint('Nobody waiting to be seated.'); return; }
    const next = this.waitingGroups[0];
    if (!this.findFreeTableForGroup(next.length)) {
      const pool = this.plan.tables.filter(t => !t.isBar);
      const wouldFitIfRoomed = this.findFreeTableFrom(pool, next.length);
      this.hint(wouldFitIfRoomed
        ? `Server's hands are full — ${this.maxActiveTables} tables already active.`
        : `No table free for the next party of ${next.length}.`);
      return;
    }
    this.hint(`${waiting} guest(s) waiting — host is on it.`);
  }

  /** Called when a guest arrives at their seat. */
  onGuestSeated(g) {
    if (!this.shiftActive) return;
    g.state = 'seated';
    this.reservationSeated(g);
    this.poseSeated(g);
    // Reset patience to full when seated (waiting patience was separate)
    g.patience = g.def.patience;
    g.maxPatience = g.def.patience;
    // At a dine-in table the table's marker shows patience (its ring), so
    // only bar guests get a bar of their own over their heads.
    if (g.table?.isBar) {
      g.patienceBar = this.add.rectangle(g.sprite.x, g.sprite.y - 80, 36, 5, 0x000000, 0.5).setDepth(50);
      g.patienceFill = this.add.rectangle(g.sprite.x - 18, g.sprite.y - 80, 36, 5, 0x6cff6c).setOrigin(0, 0.5).setDepth(51);
      this.worldOnly(g.patienceBar, g.patienceFill);
    }
    // Bar guests are served entirely by the bartender — updateBartender()
    // picks them up from here on its next idle tick. The player never takes
    // their order or delivers to them (interactionCandidates skips bar tables).
  }

  /**
   * Sit a guest down facing their table. Beside a table they use the side
   * sit; above it, the front-facing sit (or, for a generated look that has
   * none, the idle front frame), drawn only down to the tabletop's far edge
   * so the table hides their legs; below it, the back view, with the chair
   * back drawn over their legs by renderSeatChairs().
   */
  poseSeated(g) {
    const s = g.sprite;
    const facing = this.seatFacing(g.seat, g.table);
    s.flipX = false;
    s.setOrigin(0.5, CHAR_ORIGIN_Y);
    s.setCrop();
    const cy = g.seat.y * TILE + TILE / 2;
    if (facing === 'down') {
      s.setTexture(g.sitKey, SIT_FRAMES.down);
      s.y = cy + SIT_DROP_TOP;
      const edge = (g.seat.y + 1) * TILE + TABLE_EDGE;           // tabletop's far edge
      const top = s.y - s.height * CHAR_ORIGIN_Y;                // frame row 0 on screen
      s.setCrop(0, 0, s.width, Phaser.Math.Clamp(edge - top, 0, s.height));
    } else if (facing === 'up') {
      s.setTexture(g.sitKey, SIT_FRAMES.up);
      s.y = cy + SIT_DROP_BOTTOM;
    } else {
      s.setTexture(g.sitKey, SIT_FRAMES[facing]);
      s.y = cy;
    }
    s.setDepth(charDepth(cy));
    this.syncAttachments(g);
  }

  /** Back on their feet (leaving): full sprite, idle frame. */
  unposeSeated(g) {
    g.sprite.setCrop();
    g.sprite.setTexture(g.idleKey, IDLE_FRAME_DOWN);
    g.sprite.setOrigin(0.5, CHAR_ORIGIN_Y);
  }

  /** Which way a seated guest faces: toward the table. */
  seatFacing(seat, table) {
    if (SEAT_FACING[seat.side]) return SEAT_FACING[seat.side];
    const c = this.tableCenter(table);
    return c.x < seat.x ? 'left' : 'right';
  }

  // --------------------------------------------------------- tables & seating

  /** Every tile covered by a table's footprint. w/h default to 1. */
  tableCells(t) {
    const cells = [];
    const w = t.w || 1, h = t.h || 1;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) cells.push({ x: t.x + dx, y: t.y + dy });
    }
    return cells;
  }

  /** Center of a table footprint, in tile coordinates (may be fractional). */
  tableCenter(t) {
    return { x: t.x + ((t.w || 1) - 1) / 2, y: t.y + ((t.h || 1) - 1) / 2 };
  }

  /**
   * Seats are the walkable tiles orthogonally adjacent to the footprint —
   * the ring around the table minus its corners. A 1×1 table gives 4 seats,
   * 2×1 gives 6, 2×2 gives 8.
   */
  /** Seat tiles for a table (see tableSeats() in catalog.js for the modes). */
  seatsForTable(t) {
    return tableSeats(t, this.cols, this.rows, (x, y) => this.solids[this.idx(x, y)])
      .map(s => ({ ...s, table: t }));
  }

  seatTaken(x, y) {
    return this.guests.some(g => g.seat && g.seat.x === x && g.seat.y === y);
  }

  freeSeatsForTable(t) {
    return this.seatsForTable(t).filter(s => !this.seatTaken(s.x, s.y));
  }

  /** True when no guest is seated at (or heading to) any seat of this table. */
  tableIsEmpty(t) {
    return this.freeSeatsForTable(t).length === this.seatsForTable(t).length;
  }

  findFreeSeat() {
    for (const t of this.plan.tables) {
      if (this.dirtyTables.has(t)) continue;
      const free = this.freeSeatsForTable(t);
      if (free.length) return free[0];
    }
    return null;
  }

  /**
   * Pick a table for a party of `count` from `pool`. Dirty tables (bussing
   * not yet done) are never offered, regardless of guest occupancy. Prefers
   * a still-empty table whose capacity fits the party most snugly, so a
   * couple does not occupy the eight-top while a large party waits. Falls
   * back to any table with enough free seats, then to the table with the
   * most free seats.
   */
  findFreeTableFrom(pool, count, party = null) {
    // Tables held for a booking are off limits to everyone else.
    const mine = party?.[0]?.reservation;
    const candidates = pool.filter(t => !this.dirtyTables.has(t) && (!this.heldTables?.has(t) || this.heldTables.get(t) === mine));
    let best = null, bestWaste = Infinity;
    for (const t of candidates) {
      const free = this.freeSeatsForTable(t).length;
      if (free < count) continue;
      // Prefer empty tables so parties are not split across strangers.
      const waste = free - count + (this.tableIsEmpty(t) ? 0 : 100);
      if (waste < bestWaste) { best = t; bestWaste = waste; }
    }
    if (best) return best;

    let most = null, mostFree = 0;
    for (const t of candidates) {
      const free = this.freeSeatsForTable(t).length;
      if (free > mostFree) { most = t; mostFree = free; }
    }
    return mostFree > 0 ? most : null;
  }

  /**
   * Tables occupied by a guest OR still dirty — either way, work the server
   * hasn't finished. Dirty tables count even with zero guests so the 3-table
   * cap keeps pressure on bussing promptly.
   */
  activeTableCount(pool) {
    return pool.filter(t => !this.tableIsEmpty(t) || this.dirtyTables.has(t)).length;
  }

  /**
   * Regular (non-bar) tables the host queue draws from. Adding to an already
   * -occupied table is always allowed (it doesn't grow the server's workload),
   * but seating a party at a still-empty table is refused once maxActiveTables
   * are already occupied — the server is only ever juggling that many tables
   * at once.
   */
  findFreeTableForGroup(count, party = null) {
    const pool = this.plan.tables.filter(t => !t.isBar);
    const table = this.findFreeTableFrom(pool, count, party);
    if (!table) return null;
    if (this.tableIsEmpty(table) && this.activeTableCount(pool) >= this.maxActiveTables) return null;
    return table;
  }

  /** Bar counter + bar tables that prefersBar parties draw from. */
  findFreeBarTableForGroup(count) {
    return this.findFreeTableFrom(this.plan.tables.filter(t => t.isBar), count);
  }

  /** Get up to `count` free seats around a table. */
  findFreeSeatsForTable(t, count) {
    return this.freeSeatsForTable(t).slice(0, count);
  }

  walkGuestTo(g, tx, ty, onArrive) {
    this.walkActorTo(g, tx, ty, onArrive, 120);
  }

  findPath(start, goal) {
    if (start.x === goal.x && start.y === goal.y) return [];
    const key = (x, y) => y * this.cols + x;
    const visited = new Set([key(start.x, start.y)]);
    const queue = [{ x: start.x, y: start.y, prev: null }];
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    let goalNode = null;
    while (queue.length) {
      const cur = queue.shift();
      if (cur.x === goal.x && cur.y === goal.y) { goalNode = cur; break; }
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        const k = key(nx, ny);
        if (visited.has(k)) continue;
        if (this.solids[k] && !(nx === goal.x && ny === goal.y)) continue;
        visited.add(k);
        queue.push({ x: nx, y: ny, prev: cur });
      }
    }
    if (!goalNode) return null;
    const path = [];
    let n = goalNode;
    while (n.prev) { path.unshift({ x: n.x, y: n.y }); n = n.prev; }
    return path;
  }

  updateGuests(dt) {
    for (const g of this.guests) {
      this.animateEating(g);
      if (g.state === 'finished') {
        g.upsellLeft -= dt;
        if (g.upsellLeft <= 0) { this.askForCheck(g); continue; }
        const ring = g.upsellRing;
        if (ring?.active) {
          const f = g.upsellLeft / UPSELL_S;
          ring.clear().lineStyle(3, f > 0.35 ? 0xff9ad5 : 0xff6c6c, 1)
            .beginPath().arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false).strokePath();
        }
        continue;
      }
      this.updateQuirks(g, dt);
      if (PATIENCE_STATES.has(g.state)) {
        // A spill nobody's mopped up makes the whole table restless.
        g.patience -= dt * (this.spills.has(g.table) ? 1.6 : 1) * (g.reservation && g.state === 'waiting' ? RES_WAIT_DRAIN : 1) * this.puddleDrain(g);
        if (g.patience <= 0) {
          this.guestLeavesAngry(g);
        } else if (g.patienceBar) {
          const ratio = Phaser.Math.Clamp(g.patience / g.maxPatience, 0, 1);
          g.patienceFill.width = 36 * ratio;
          // Waiting guests show blue→yellow; seated show green→red
          const pal = this.patiencePalette(g.state === 'waiting');
          g.patienceFill.fillColor = ratio > 0.5 ? pal[0] : (ratio > 0.25 ? pal[1] : pal[2]);
        }
      }
    }
  }

  /**
   * Seated guests with a drawn eating strip (2 frames per direction) lift
   * their fork while they eat, then settle back into the seated pose.
   */
  animateEating(g) {
    const eating = g.state === 'eating' && g.seat && g.eatKey && this.textures.exists(g.eatKey);
    if (eating) {
      const dir = { right: 0, up: 1, left: 2, down: 3 }[this.seatFacing(g.seat, g.table)] ?? 3;
      const frame = dir * 2 + (Math.floor(this.time.now / 450) % 2);
      if (g.sprite.texture.key !== g.eatKey || g.sprite.frame.name !== frame) g.sprite.setTexture(g.eatKey, frame);
      g._eating = true;
    } else if (g._eating) {
      g._eating = false;
      if (g.seat && g.state === 'wants_check') this.poseSeated(g);
    }
  }

  // ------------------------------------------------------------ interaction

  /**
   * Everything the waiter could act on right now, each as
   * { key, tiles, label, actionable, run }. Kept separate from interact()
   * so the same list drives the on-screen prompt and the action itself —
   * the prompt can never promise something E won't do.
   */
  interactionCandidates() {
    const out = [];
    const room = this.carryCap - this.carrying.length;
    const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

    const k = this.plan.kitchen;
    if (k && this.buffetStations?.length) out.push(this.panCandidate(k));
    else if (k) {
      const wrong = this.readyFood.filter(o => o.wrong).length;
      const n = Math.min(room, this.readyFood.length - wrong);
      const back = wrong ? `Send back ${wrong} wrong` : '';
      out.push({
        key: 'kitchen', tiles: [k], actionable: n > 0 || wrong > 0,
        label: n > 0 ? `Pick up ${plural(n, 'dish', 'dishes')}${back ? ' · ' + back : ''}`
          : back || (this.readyFood.length ? 'Tray full' : 'No food ready'),
        run: () => this.pickupFood()
      });
    }
    const bar = this.plan.bar;
    if (bar) {
      const n = Math.min(room, this.readyDrinks.length);
      out.push({
        key: 'bar', tiles: [bar], actionable: n > 0,
        label: n > 0 ? `Pick up ${plural(n, 'drink')}` : (this.readyDrinks.length ? 'Tray full' : 'No drinks ready'),
        run: () => this.pickupDrinks()
      });
    }
    const dish = this.plan.dish;
    if (dish) {
      const n = this.carrying.filter(c => c.type === 'dirty_dish').length;
      out.push({
        key: 'dish', tiles: [dish], actionable: n > 0,
        label: n > 0 ? `Drop ${plural(n, 'dirty dish', 'dirty dishes')}` : 'Dish return',
        run: () => this.dropDishes()
      });
    }
    const hs = this.plan.host;
    if (hs) out.push(this.phoneCandidate(hs) || this.hostStandCandidate(hs));
    const win = this.takeoutCandidate();
    if (win) out.push(win);
    out.push(...this.stationCandidates());

    for (const t of this.dirtyTables) {
      out.push({
        key: 'dirty', table: t, tiles: this.tableCells(t), actionable: room > 0,
        label: room > 0 ? 'Clear table' : 'Tray full', run: () => this.bussTable(t)
      });
    }

    // Dine-in tables with someone the waiter can serve. The guests' own
    // seats count as part of the table, so walking up to anyone works.
    const byTable = new Map();
    for (const g of this.guests) {
      if (!INTERACTABLE_STATES.has(g.state) || !g.table || g.table.isBar || !g.seat) continue;
      if (!byTable.has(g.table)) byTable.set(g.table, []);
      byTable.get(g.table).push(g);
    }
    for (const [t, gs] of byTable) {
      const p = this.previewTable(gs);
      const parts = [];
      if (p.deliver) parts.push(`Serve ${p.deliver}`);
      if (p.checks) parts.push(`Bring ${plural(p.checks, 'check')}`);
      if (p.orders) parts.push(`Take ${plural(p.orders, 'order')}`);
      if (p.offers) parts.push('Offer dessert');
      if (this.spills.has(t)) parts.push('Mop spill');
      const plates = this.buffetPlates?.get(t)?.length;
      if (plates && room > 0) parts.push(`Clear ${plural(plates, 'plate')}`);
      const reg = gs.find(g => g.regular?.returning);
      const tag = this.storyGuestTag(gs) || (gs.some(g => g.kind === 'date') ? 'Date night'
        : gs.some(g => g.kind === 'family') ? 'Family'
        : reg ? `Regular: ${reg.def.name}` : null);
      out.push({
        key: 'table', table: t, tiles: [...this.tableCells(t), ...gs.map(g => g.seat)],
        actionable: parts.length > 0,
      label: (parts.length ? parts.join(' · ') : (gs.every(g => g.state === 'eating') ? 'Eating' : 'Check in')) +
        (tag ? `  (${tag})` : ''),
        run: () => this.handleTableInteraction(t, gs[0])
      });
    }
    out.push(...this.plateCandidates(byTable));
    out.push(...this.closingCandidates());
    out.push(...this.deliveryCandidates());
    out.push(...this.mixCandidates());
    out.push(...this.ballparkCandidates());
    out.push(...this.camperCandidates());
    out.push(...this.ovenCandidates());
    out.push(...this.puddleCandidates());
    return out;
  }

  /** What handleTableInteraction() would do at this table, without doing it. */
  previewTable(gs) {
    let deliver = 0, orders = 0, checks = 0, offers = 0;
    for (const g of gs) {
      const has = (type) => this.carrying.some(c => c.type === type && c.guest === g);
      if (g.state === 'ordered_drink' && has('drink')) { deliver++; if (!g.course) orders++; }   // drink in, food order next
      else if (g.state === 'ordered_food' && has('food')) deliver++;
      else if (g.state === 'seated' || g.state === 'drink_served') orders++;
      else if (g.state === 'wants_check') checks++;
      else if (g.state === 'finished') offers++;
    }
    return { deliver, orders, checks, offers };
  }

  /**
   * The candidate the waiter means: within reach, nearest first, with a
   * strong preference for what they're facing and for things that will
   * actually do something. Reach covers diagonal neighbours, so standing
   * near a table and pressing E just works.
   */
  computeTarget() {
    const wx = this.waiter.x, wy = this.waiter.y;
    const f = DIRS[this.waiter.facing] || DIRS.down;
    let best = null;
    for (const c of this.interactionCandidates()) {
      let score = Infinity, at = null;
      for (const t of c.tiles) {
        const dx = t.x * TILE + TILE / 2 - wx, dy = t.y * TILE + TILE / 2 - wy;
        const d = Math.hypot(dx, dy);
        if (d > REACH) continue;
        const facing = d > 1 ? (dx * f.x + dy * f.y) / d : 1;   // -1..1
        const s = d - facing * TILE * 0.6;
        if (s < score) { score = s; at = t; }
      }
      if (!at) continue;
      score += c.actionable ? 0 : TILE;
      if (!best || score < best.score) best = { ...c, score, at };
    }
    return best;
  }

  interact() {
    if (!this.shiftActive) return;
    const t = this.computeTarget();
    if (!t) { Sfx.play('blip'); this.hint('Nothing in reach — walk up to a table, the pass or the bar.'); return; }
    t.run();
    // A little squash so every press visibly registers.
    this.tweens.add({ targets: this.waiter, scaleY: 0.92, scaleX: 1.06, duration: 60, yoyo: true });
    this._targetKey = null;   // force the prompt to refresh with the new state
  }

  pickupFood() {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    if (this.readyFood.length === 0) { Sfx.play('blip'); this.hint('No dishes ready at the pass yet.'); return; }
    // You check the tickets as you load the tray: wrong dishes go back.
    const wrong = this.readyFood.filter(o => o.wrong);
    this.readyFood = this.readyFood.filter(o => !o.wrong);
    for (const o of wrong) this.remakeDish(o);
    const take = this.readyFood.splice(0, room);
    for (const o of take) this.carrying.push({ type: 'food', item: o.item, guest: o.guest });
    if (take.length) {
      Sfx.play('pickup');
      if (this.plan.kitchen) this.playFx('foodPickup', this.plan.kitchen.x * TILE + TILE / 2, this.plan.kitchen.y * TILE + TILE / 2);
      this.events.emit('tut', 'foodPicked');
      this.bumpCombo();
    }
    const parts = [];
    if (take.length) parts.push(`Picked up ${take.length} dish${take.length > 1 ? 'es' : ''}`);
    if (wrong.length) parts.push(`sent back ${wrong.map(o => `the ${this.itemName(o.item)} (${o.guest.request})`).join(', ')}`);
    this.hint(parts.join('; ').replace(/^./, c => c.toUpperCase()) + '.');
  }

  pickupDrinks() {
    const room = this.carryCap - this.carrying.length;
    if (room <= 0) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    if (this.readyDrinks.length === 0) { Sfx.play('blip'); this.hint('No drinks ready at the bar yet.'); return; }
    const take = this.readyDrinks.splice(0, room);
    for (const o of take) this.carrying.push({ type: 'drink', item: o.item, guest: o.guest });
    Sfx.play('pickup');
    this.bumpCombo();
    if (this.plan.bar) this.playFx('drinkPickup', this.plan.bar.x * TILE + TILE / 2, this.plan.bar.y * TILE + TILE / 2);
    this.events.emit('tut', 'drinksPicked');
    this.hint(`Picked up ${take.length} drink${take.length > 1 ? 's' : ''}.`);
  }

  bussTable(t) {
    if (!this.dirtyTables.has(t)) return;
    if (this.carrying.length >= this.carryCap) { Sfx.play('error'); this.hint('Tray is full.'); return; }
    this.carrying.push({ type: 'dirty_dish', item: 'dirty_dish', guest: null });
    this.clearTableDirty(t);
    this.bumpCombo();
    Sfx.play('dishes');
    this.events.emit('tut', 'bussed');
    this.hint('Picked up a dirty dish — drop it at the dish return.');
  }

  dropDishes() {
    const dirty = this.carrying.filter(c => c.type === 'dirty_dish');
    if (dirty.length > 0) {
      this.carrying = this.carrying.filter(c => c.type !== 'dirty_dish');
      this.addMoney(2 * dirty.length);
      const d = this.plan.dish;
      this.popText(d.x * TILE + TILE / 2, d.y * TILE, `+$${2 * dirty.length}`, '#c9f2a0');
      Sfx.play('dishes');
      this.events.emit('tut', 'dropped');
      this.hint(`Bussed ${dirty.length} table${dirty.length > 1 ? 's' : ''}. +$${2 * dirty.length}`);
    } else if (this.carrying.length > 0) {
      this.hint("That doesn't go here.");
    } else {
      this.hint('Nothing to drop off.');
    }
  }

  /** Outline + label over whatever E would act on right now. */
  setupTargetUI() {
    this.targetGfx = this.add.graphics().setDepth(48);
    this.targetLabel = this.add.text(0, 0, '', {
      fontFamily: 'system-ui', fontSize: '11px', fontStyle: 'bold', color: '#1b1b22',
      backgroundColor: '#ffe9a8', padding: { x: 5, y: 2 }
    }).setOrigin(0.5, 1).setDepth(70).setVisible(false);
    this.worldOnly(this.targetGfx, this.targetLabel);
    this._touchUI = isTouchDevice();
  }

  updateTarget() {
    const t = this.computeTarget();
    this.currentTarget = t;
    const key = t ? `${t.key}|${t.at.x},${t.at.y}|${t.label}|${t.actionable}|${this.activePlayer?.input}` : '';
    const g = this.targetGfx;
    if (key !== this._targetKey) {
      this._targetKey = key;
      g.clear();
      if (!t) { this.targetLabel.setVisible(false); return; }
      // Outline the whole object (a table's footprint) or the single tile.
      const cells = t.table ? this.tableCells(t.table) : [t.at];
      const xs = cells.map(c => c.x), ys = cells.map(c => c.y);
      const x0 = Math.min(...xs) * TILE, y0 = Math.min(...ys) * TILE;
      const w = (Math.max(...xs) + 1) * TILE - x0, h = (Math.max(...ys) + 1) * TILE - y0;
      const col = t.actionable ? 0xffe9a8 : 0x8fb6ff;
      g.lineStyle(2, col, 0.95).strokeRoundedRect(x0 + 1, y0 + 1, w - 2, h - 2, 6);
      g.fillStyle(col, 0.12).fillRoundedRect(x0 + 1, y0 + 1, w - 2, h - 2, 6);
      this.targetLabel.setText(this.promptButton() + t.label)
        .setBackgroundColor(t.actionable ? '#ffe9a8' : '#c9d6f0')
        .setVisible(true);
    }
    if (t) {
      // The prompt rides above the waiter's head: that's where the player is
      // already looking, and it never covers the guests' order bubbles.
      this.targetLabel.setPosition(this.waiter.x, this.waiter.y - 84);
      g.setAlpha(0.75 + 0.25 * Math.sin(this.time.now / 180));
    }
  }

  /**
   * Facing any guest at an occupied (non-bar) table handles the WHOLE table
   * in one interaction: deliver anything already on the tray that matches
   * someone here, take drink orders for anyone not yet asked, then food
   * orders for anyone whose drink is already served — including a guest
   * whose drink this same interaction just delivered, so a table can go
   * from "just sat down" to "food on the way" in one visit once the tray
   * has what it needs.
   *
   * Any visit also resets the whole table's patience, whether or not there
   * was anything to hand over — checking in *is* the service, so simply
   * walking over buys the table more time.
   */
  handleTableInteraction(table, facedGuest) {
    const tableGuests = this.guests.filter(g => g.table === table && INTERACTABLE_STATES.has(g.state));
    let delivered = 0, drinksTaken = 0, foodTaken = 0, checks = 0, sold = 0, declined = 0, mopped = 0;
    const allergyChecks = [], usualChecks = [], pairList = [];
    // A date mid-meal doesn't want the waiter hovering.
    const interrupting = tableGuests.length && tableGuests.every(g => g.kind === 'date' && g.state === 'eating');

    if (this.spills.has(table)) {
      const spill = this.spills.get(table);
      this.showMopBucket(spill);
      spill.destroy();
      this.spills.delete(table);
      mopped = 1;
      this.playFx('burst', this.waiter.x, this.waiter.y, 0.6);
    }
    const cleared = this.clearTablePlates(table);

    for (const g of tableGuests) if (g.state !== 'eating') g.patience = g.maxPatience;

    // 1. Hand over whatever on the tray is for this table.
    for (const g of tableGuests) {
      if (g.state === 'ordered_drink') {
        const i = this.carrying.findIndex(c => c.type === 'drink' && c.guest === g);
        if (i >= 0) { this.carrying.splice(i, 1); this.deliverDrinkStage(g); delivered++; }
      } else if (g.state === 'ordered_food') {
        const i = this.carrying.findIndex(c => c.type === 'food' && c.guest === g);
        if (i >= 0) { this.carrying.splice(i, 1); this.serveFood(g); delivered++; }
      }
    }

    // 2. Anyone just done with their main gets offered dessert or another
    //    round. Happier guests say yes more often; a "no" asks for the check.
    for (const g of tableGuests) {
      if (g.state !== 'finished') continue;
      const ratio = Phaser.Math.Clamp(g.patience / g.maxPatience, 0, 1);
      if (Math.random() < 0.3 + 0.55 * ratio + (this.mods.upsellBonus || 0)) {
        this.sellExtra(g, allergyChecks);
        sold++;
      } else {
        g.state = 'wants_check';
        declined++;
      }
    }

    // 3. Drop the check for anyone who's finished.
    for (const g of tableGuests) {
      if (g.state === 'wants_check') { this.payCheck(g); checks++; }
    }

    // 4. Drink orders.
    for (const g of tableGuests) {
      if (g.state === 'seated') {
        g.state = 'ordered_drink';
        if (g.regular?.returning && !g.usualAsked) usualChecks.push(g);
        this.showOrderBubble(g, g.drink);
        this.readyDrinks.push({ guest: g, item: g.drink });
        drinksTaken++;
      }
    }

    // 5. Food orders — but a dish that contains something this guest is
    //    allergic to is held back for the waiter to decide (below).
    for (const g of tableGuests) {
      if (g.state === 'drink_served') {
        g.state = 'ordered_food';
        if (this.outOf && g.food === this.outOf) this.reorderOutOf(g);
        this.showOrderBubble(g, g.food);
        foodTaken++;
        if (this.restaurant?.pairing) pairList.push(g);
        const clash = this.allergyClash(g);
        if (clash.length && !g.allergyChecked) allergyChecks.push(g);
        else this.startCookPrep(g, g.food);
      }
    }

    if (delivered) Sfx.play('serve');
    else if (drinksTaken || foodTaken) Sfx.play('order');
    if (drinksTaken) this.events.emit('tut', 'order');
    if (foodTaken) this.events.emit('tut', 'foodOrder');

    if (sold) { Sfx.play('thanks'); this.upsells += sold; }
    if (delivered || drinksTaken || foodTaken || checks || sold || mopped || cleared) this.bumpCombo();
    else if (!declined) this.breakCombo();

    if (delivered || drinksTaken || foodTaken || checks || sold || declined || mopped || cleared) {
      const parts = [];
      if (mopped) parts.push('mopped the spill');
      if (cleared) parts.push(`cleared ${cleared} plate${cleared > 1 ? 's' : ''}`);
      if (delivered) parts.push(`served ${delivered}`);
      if (sold) parts.push(`sold ${sold} extra${sold > 1 ? 's' : ''}`);
      if (declined && !sold) parts.push(`no dessert for ${declined}`);
      if (checks) parts.push(`${checks} check${checks > 1 ? 's' : ''} paid`);
      if (drinksTaken) parts.push(`took ${drinksTaken} drink order${drinksTaken > 1 ? 's' : ''}`);
      if (foodTaken) parts.push(`took ${foodTaken} food order${foodTaken > 1 ? 's' : ''}`);
      this.hint(parts.join(', ').replace(/^./, c => c.toUpperCase()) + '.');
    } else if (facedGuest.state === 'ordered_drink') {
      this.hint(`Checked in — still waiting on ${this.itemName(facedGuest.drink)}. Patience reset.`);
    } else if (facedGuest.state === 'ordered_food') {
      this.hint(`Checked in — still waiting on ${this.itemName(facedGuest.food)}. Patience reset.`);
    } else if (interrupting) {
      for (const g of tableGuests) g.interruptions++;
      Sfx.play('blip');
      this.hint("They're on a date: give them some space while they eat.");
    } else if (facedGuest.state === 'eating') {
      this.hint(facedGuest.course
        ? "They're enjoying it — come back for the check."
        : "They're enjoying their meal — come back as they finish to offer dessert.");
    } else {
      this.hint('Checked in. Patience reset.');
    }

    if (allergyChecks.length || usualChecks.length || pairList.length) {
      this.time.delayedCall(150, () => this.promptAllergies(allergyChecks,
        () => this.promptUsual(usualChecks, () => this.offerPairing(pairList))));
    }
  }

  /**
   * A regular is back. "The usual?": pick their order from three. Getting it
   * right earns a much better tip; they get their usual either way.
   */
  promptUsual(list, then = null) {
    const g = list.shift();
    if (!g) { then?.(); return; }
    if (!this.guests.includes(g) || !this.shiftActive) { this.promptUsual(list, then); return; }
    g.usualAsked = true;
    const combo = (d, f) => `${this.itemName(d)} and ${this.itemName(f)}`;
    const right = combo(g.drink, g.food);
    const drinks = this.menuItems.filter(m => m.category === 'drink');
    const mains = this.menuItems.filter(m => m.category === 'food' && m.station !== 'dessert');
    const options = new Set([right]);
    for (let tries = 0; options.size < 3 && tries < 30; tries++) {
      const d = drinks[Math.floor(Math.random() * drinks.length)];
      const f = mains[Math.floor(Math.random() * mains.length)];
      if (d && f) options.add(combo(d.id, f.id));
    }
    const buttons = Phaser.Utils.Array.Shuffle([...options]).map(label => ({ label, value: label }));
    Sfx.play('alert');
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game',
      title: `${g.def.name} is back!`,
      body: `A regular (visit ${(g.regular.visits || 1) + 1}). "The usual, please." What do they have?`,
      buttons,
      onChoose: (v) => {
        if (v === right) {
          g.knewUsual = true;
          this.usuals++;
          this.popText(g.sprite.x, g.sprite.y - 70, 'You remembered!', '#9aff9a');
          this.popEmote(g.sprite, 'thanks');
          Sfx.play('thanks');
        } else {
          this.hint(`"Actually, it's the ${right.toLowerCase()}." Better luck next time.`);
        }
        this.time.delayedCall(120, () => this.promptUsual(list, then));
      }
    });
  }

  itemName(id) { return this.menuById.get(id)?.name || id; }
  itemPrice(id) {
    const it = this.menuById.get(id);
    return it?.price ?? (it?.category === 'drink' ? 5 : 10);
  }
  firstOf(category) { return this.menuItems.find(m => m.category === category)?.id || null; }

  /** Allergens in this guest's chosen dish that they're allergic to. */
  allergyClash(g) {
    const allergens = this.menuById.get(g.food)?.allergens || [];
    return (g.allergies || []).filter(a => allergens.includes(a));
  }

  /**
   * The allergy check: a guest ordered something they're allergic to. The
   * game pauses and the waiter decides — suggest a safe dish (they're
   * grateful), or send it as ordered (they react, and leave unhappy).
   * Several at one table are asked one after another.
   */
  promptAllergies(list, then = null) {
    const g = list.shift();
    if (!g) { then?.(); return; }
    if (!this.guests.includes(g) || g.state !== 'ordered_food' || !this.shiftActive) {
      this.promptAllergies(list, then);
      return;
    }
    const clash = this.allergyClash(g);
    const safeAll = this.menuItems.filter(m => m.category === 'food' &&
      !(m.allergens || []).some(a => g.allergies.includes(a)));
    // Suggest something from the same course: a dessert for a dessert.
    const sameCourse = safeAll.filter(m => (m.station === 'dessert') === (g.course === 'dessert'));
    const safe = sameCourse.length ? sameCourse : safeAll;
    const swap = safe.length ? safe[Math.floor(Math.random() * safe.length)] : null;
    const dish = this.itemName(g.food);
    Sfx.play('alert');
    this.events.emit('tut', 'allergy');
    const buttons = [];
    if (swap) buttons.push({ label: `Suggest the ${swap.name} instead`, value: 'swap', primary: true });
    buttons.push({ label: `Send the ${dish} as ordered`, value: 'send' });
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game',
      title: `Allergy check: ${g.def.name}`,
      body: `${g.def.name} is allergic to ${clash.join(' and ').toLowerCase()}, and the ${dish} contains ${clash.length > 1 ? 'them' : 'it'}.`,
      buttons,
      onChoose: (v) => {
        g.allergyChecked = true;
        if (v === 'swap' && swap) {
          this.allergyCatches++;
          g.food = swap.id;
          g.thanked = true;
          this.showOrderBubble(g, g.food);
          this.popText(g.sprite.x, g.sprite.y - 70, 'Thank you!', '#9aff9a');
          this.popEmote(g.sprite, 'thanks');
          Sfx.play('thanks');
        } else {
          g.allergyRisk = true;
        }
        this.startCookPrep(g, g.food);
        this.time.delayedCall(120, () => this.promptAllergies(list, then));
      }
    });
  }

  /** Dish arrives (from the waiter or a runner): the guest eats, then wants the check. */
  serveFood(g) {
    if (g.wrongDish) {
      Sfx.play('error');
      this.popText(g.sprite.x, g.sprite.y - 90, "That's not what I asked for!", '#ff8a8a');
      this.hint(`The runner brought ${g.def.name} the wrong ${this.itemName(g.food)} (${g.request}). No tip from them.`);
    }
    g.state = 'eating';
    if (g.orderBubble) { g.orderBubble.destroy(); g.orderBubble = null; }
    this.showPlate(g, g.food);
    Sfx.play('serve');
    this.playFx('burst', g.sprite.x, g.sprite.y - 10, 0.7);
    this.events.emit('tut', 'foodServed');
    if (g.allergyRisk) {
      // They eat it anyway — and it goes about how you'd expect.
      this.time.delayedCall(1600, () => {
        if (!this.guests.includes(g) || g.state !== 'eating') return;
        this.incidents++;
        Sfx.play('alert');
        this.popText(g.sprite.x, g.sprite.y - 90, 'Allergic reaction!', '#ff8a8a');
        this.guestLeavesAngry(g, 15);
      });
      return;
    }
    const ms = EAT_MS * (this.mods.eatMult ?? 1) * (g.course ? 0.6 : 1) * Phaser.Math.FloatBetween(0.75, 1.25)
      * (g.def.camper && !g.course ? CAMPER_STAY : 1);   // a laptop camper makes it last
    g.eatingSince = this.elapsed;
    this.time.delayedCall(ms, () => this.finishCourse(g));
  }

  /**
   * Done eating or drinking. After the main course there's a short window
   * to offer dessert or another round (see UPSELL_S); otherwise, or once
   * it passes, they want the check.
   */
  finishCourse(g) {
    if (!this.guests.includes(g) || g.state !== 'eating') return;
    if (!g.course && !g.nudged && !g.table?.isBar && !this.tutorial?.active && (g.dessert || g.drink)) {
      g.state = 'finished';
      g.upsellLeft = UPSELL_S;
      if (!this._upsellHinted) {
        this._upsellHinted = true;
        this.hint('A guest finished their meal: get there quickly to offer dessert or another round.');
      }
      return;
    }
    this.askForCheck(g);
  }

  askForCheck(g) {
    g.state = 'wants_check';
    // A fresh-ish clock for paying: nobody likes waiting for the check.
    g.patience = g.maxPatience * 0.8;
    this.events.emit('tut', 'wantsCheck');
  }

  /** A random dessert from the menu (desserts are dishes from the dessert station). */
  pickDessert() {
    const d = this.menuItems.filter(m => m.category === 'food' && m.station === 'dessert');
    return d.length ? d[Math.floor(Math.random() * d.length)].id : null;
  }

  /**
   * They said yes: mostly dessert (it goes through the kitchen like any
   * dish, allergy check included), otherwise another of their drink.
   */
  sellExtra(g, allergyChecks) {
    g.patience = g.maxPatience;
    if (g.dessert && (Math.random() < 0.7 || !g.drink)) {
      g.extras.push(g.food);
      g.food = g.dessert;
      g.course = 'dessert';
      g.state = 'ordered_food';
      g.allergyChecked = false;
      this.showOrderBubble(g, g.food);
      if (this.allergyClash(g).length) allergyChecks.push(g);
      else this.startCookPrep(g, g.food);
    } else {
      g.extras.push(g.drink);
      g.course = 'round';
      g.state = 'ordered_drink';
      this.showOrderBubble(g, g.drink);
      this.readyDrinks.push({ guest: g, item: g.drink });
    }
    g.plateIcon?.destroy(); g.plateIcon = null;   // the empty plate goes back
  }

  /** A bar guest's drink lands: they sip, then the bartender settles their tab. */
  serveBarDrink(g) {
    g.state = 'eating';
    if (g.orderBubble) { g.orderBubble.destroy(); g.orderBubble = null; }
    this.showPlate(g, g.drink);
    this.time.delayedCall(DRINK_MS * Phaser.Math.FloatBetween(0.8, 1.2), () => {
      if (this.guests.includes(g) && g.state === 'eating') this.payCheck(g);
    });
  }

  /** Their drink or dish on the table in front of them. */
  /** The spot on the table in front of a seated guest (plates, menu cards). */
  tableSpot(g) {
    const off = { left: [0.62, 0], right: [-0.62, 0], top: [0, 0.85], bottom: [0.22, -1.05] }[g.seat.side] || [0, 0];
    return { x: (g.seat.x + off[0]) * TILE + TILE / 2, y: (g.seat.y + off[1]) * TILE + TILE / 2 - 4 };
  }

  showPlate(g, itemId) {
    g.plateIcon?.destroy();
    const item = this.menuById.get(itemId);
    if (!item || !g.seat || !this.textures.exists(item.sheet)) return;
    // On the table in front of them: past the edge for side seats, well onto
    // the top for a guest above it (whose chest hides the near edge), and
    // beside the head of a guest seen from behind.
    const { x, y } = this.tableSpot(g);
    g.plateIcon = this.add.image(x, y, item.sheet, item.frame).setDisplaySize(26, 26).setDepth(9);
    if (item.tint != null) g.plateIcon.setTint(item.tint);
    this.worldOnly(g.plateIcon);
  }

  /**
   * The check: bill (menu prices) plus a tip that grows with how much
   * patience they had left, and a little extra for catching an allergy.
   */
  payCheck(g) {
    const ratio = Phaser.Math.Clamp(g.patience / g.maxPatience, 0, 1);
    const bill = (g.drink ? this.itemPrice(g.drink) : 0) + (g.table?.isBar ? 0 : g.buffet ? (this.restaurant?.buffetPrice || 16) : this.itemPrice(g.food)) +
      (g.extras || []).reduce((n, id) => n + this.itemPrice(id), 0) + this.pairingBill(g);
    let tipMult = 1;
    if (g.kind === 'date') tipMult = g.interruptions ? Math.max(0.3, 1 - 0.35 * g.interruptions) : 1.25;
    if (g.knewUsual) tipMult *= 1.6;
    if (g.reservation?.status === 'seated') tipMult *= g.reservation.onTime ? RES_ON_TIME_TIP : RES_LATE_TIP;
    tipMult *= this.mods.tipMult ?? 1;
    if (g.table && this.buffetPlates?.get(g.table)?.length) tipMult *= PLATE_TIP;   // used plates still on the table
    if (g.def.late) { tipMult *= LATE_TIP; this.lateServed++; }   // the late-night crowd
    tipMult *= this.mixTip(g);   // a drink mixed by hand
    tipMult *= this.camperTip(g);   // a laptop camper asked to wrap up
    tipMult *= this.ovenTip(g);   // a golden (or dark) pizza
    tipMult *= this.pairingTip(g);   // the wine pairing
    tipMult *= this.sunsetTip();   // paying as the sun goes down
    tipMult *= this.storyGuestLeaves(g, ratio);   // a recurring guest from the story
    if (!g.table?.isBar) tipMult *= 1 + COMBO_STEP * Math.min(this.combo, COMBO_MAX);
    if (g.wrongDish) tipMult = g.comped ? 0.5 : 0;   // the manager's comp wins some of it back
    const requestBonus = g.request && !g.wrongDish ? 2 : 0;
    const tip = Math.round(bill * (0.08 + 0.22 * ratio) * tipMult) + (g.thanked ? 3 : 0) + requestBonus;
    this.tipsEarned += tip;
    if (g.wrongDish) this.wrongServed++;
    if (this.special) this.specialsSold += [g.drink, g.food, ...(g.extras || [])].filter(id => id === this.special).length;
    this.personalityOnPay(g, ratio);
    this.maybeReview(g, ratio, false);
    this.satisfaction.push(g.wrongDish ? ratio * 0.5 : ratio);
    this.addMoney(bill + tip);
    this.popText(g.sprite.x, g.sprite.y - 70, `+$${bill + tip}`, '#ffe9a8');
    if (!g.table?.isBar) {
      Sfx.play('cash');
      this.playFx('burstGold', g.sprite.x, g.sprite.y - 10, 0.8);
      this.events.emit('tut', 'check');
    }
    const table = g.table;
    if (ratio >= 0.6) this.popEmote(g.sprite, 'happy');
    const tipArt = !table?.isBar && g.seat && art('service/tip-coins');
    if (tipArt) {
      // The tip stays on the table for a moment after they get up.
      const p = this.tableSpot(g);
      const coins = this.add.image(p.x, p.y, tipArt.sheet, tipArt.frame).setDisplaySize(26, 26).setDepth(9);
      this.worldOnly(coins);
      this.tweens.add({ targets: coins, alpha: 0, delay: 2200, duration: 500, onComplete: () => coins.destroy() });
    }
    this.finalizeGuestVisit(g);
    // A whole table paid and they were happy: confetti for turning it well.
    if (table && !table.isBar && !this.guests.some(o => o.table === table && o.state !== 'served')) {
      const party = g.group || [g];
      const avg = party.reduce((n, p) => n + Phaser.Math.Clamp(p.patience / p.maxPatience, 0, 1), 0) / party.length;
      if (avg >= 0.6 && party.length >= 2) {
        const c = this.tableCenter(table);
        this.playFx('confetti', c.x * TILE + TILE / 2, (c.y + (table.h || 1) / 2) * TILE + TILE / 2);
        Sfx.play('fanfare');
      }
    }
  }

  /** The critic's verdict, and new or returning regulars, as they pay. */
  personalityOnPay(g, ratio) {
    if (g.kind === 'critic') {
      let review = Math.round((1 + 4 * ratio) * 2) / 2;
      if (this.incidents) review -= 1;
      if (g.allergyRisk) review = 1;
      if (g.greeted) review += 0.5;   // the manager stopped by their table
      this.criticReview = Math.max(1, Math.min(5, review));
      this.time.delayedCall(700, () => {
        this.popText(g.sprite.x, g.sprite.y - 100, `Critic's review ${starString(this.criticReview)}`, '#ffe9a8');
        this.hint(`That was the food critic! Their review: ${starString(this.criticReview)}`);
      });
    }
    if (!this.career || !g.regular) return;
    if (g.regular.returning) {
      const reg = this.career.regulars?.find(x => x.name === g.def.name && x.charName === g.def.charName);
      if (reg) reg.visits = (reg.visits || 1) + 1;
    } else if (ratio >= 0.5 && g.mainFood) {
      const added = addRegular(this.career, {
        name: g.def.name, charName: g.def.charName, appearance: g.def.appearance,
        drink: g.def.drinkOrder || g.drink, food: g.mainFood,
      });
      if (added) {
        this.newRegulars.push(`${g.def.name} (${this.itemName(g.def.drinkOrder || g.drink)} and ${this.itemName(g.mainFood)})`);
        this.time.delayedCall(900, () => this.hint(
          `${g.def.name} loved it and will be back! Their usual: ${this.itemName(g.def.drinkOrder || g.drink)} and ${this.itemName(g.mainFood)}. Remember it.`));
      }
    }
  }

  addMoney(n) { this.score = Math.max(0, this.score + n); }

  /** Career only: some guests leave a short review (always the memorable ones). */
  maybeReview(g, ratio, angry) {
    if (this.mode !== 'career' || g.table?.isBar) return;
    const memorable = g.kind === 'critic' || g.kind === 'date' || g.knewUsual || g.wrongDish || g.sawSpill || (g.reservation && g === g.group?.[0]);
    if (!memorable && Math.random() > (angry ? 0.5 : 0.3)) return;
    let stars = angry ? 1 : Math.round((1 + 4 * ratio) * 2) / 2;
    if (g.wrongDish) stars = Math.min(stars, 2);
    if (g.reservation?.status === 'seated' && !g.reservation.onTime) stars = Math.max(1, stars - 1);
    if (g.kind === 'date' && g.interruptions) stars = Math.max(1, stars - 1);
    if (g.knewUsual) stars = Math.max(stars, 4.5);
    if (g.kind === 'critic' && this.criticReview != null) stars = this.criticReview;
    const main = g.mainFood || (g.course === 'dessert' ? g.extras.find(id => this.menuById.get(id)?.category === 'food') : g.food);
    const text = writeReview({
      stars, angry, critic: g.kind === 'critic', dish: main && this.itemName(main),
      dessert: g.course === 'dessert' ? this.itemName(g.food) : null, request: g.request, wrongDish: g.wrongDish,
      date: g.kind === 'date', interrupted: g.interruptions > 0, knewUsual: g.knewUsual,
      regular: !!g.regular, spill: g.sawSpill,
      reservation: g.reservation?.status === 'seated' ? (g.reservation.onTime ? 'onTime' : 'late') : null,
      takeout: !!g.takeout,
    });
    this.reviews.push({ name: g.kind === 'critic' ? 'Food critic' : g.def.name, stars, text });
  }

  /** Unlock achievements for this shift; returns lines for the result card. */
  shiftAchievements(extra = {}) {
    const fresh = recordShift({
      mode: this.mode, served: this.served, angry: this.angry, score: this.score, upsells: this.upsells,
      bestCombo: this.bestCombo, criticReview: this.criticReview, inspection: this.inspection,
      newRegulars: this.newRegulars.length, usuals: this.usuals, allergyCatches: this.allergyCatches,
      reservations: this.resStats?.onTime || 0, specials: this.specialsSold, takeout: this.takeoutServed || 0,
      pans: this.pansRestocked || 0, phone: this.phoneBooked || 0, hawked: this.hawkSold || 0, ...extra,
    });
    if (fresh.length) Sfx.play('fanfare');
    return fresh.length ? [`🏆 New achievement${fresh.length > 1 ? 's' : ''}: ${fresh.map(a => `${a.icon} ${a.name}`).join('  ·  ')}`] : [];
  }

  // ---------------------------------------------------------------- combo

  // ---------------------------------------------------------- shift events

  /** Walkable tile nearest (x, y). */
  nearestWalkable(x, y) {
    for (let r = 0; r < 6; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        if (!this.solids[this.idx(nx, ny)] && !this.tableAt(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x, y };
  }

  /** Background-load the effect sheets; effects simply don't play until they're in. */
  loadFx() {
    let queued = 0;
    for (const [key, f] of Object.entries(FX)) {
      const tex = `fx_${key}`;
      // Still loading from a shift restarted a moment ago: queuing it again
      // would add the texture twice ("Texture key already in use").
      if (this.textures.exists(tex) || FX_PENDING.has(tex)) continue;
      FX_PENDING.add(tex);
      this.textures.once(`addtexture-${tex}`, () => FX_PENDING.delete(tex));
      this.load.spritesheet(tex, f.path, { frameWidth: f.w, frameHeight: f.h });
      queued++;
    }
    const makeAnims = () => {
      for (const [key, f] of Object.entries(FX)) {
        const tex = `fx_${key}`;
        if (!this.textures.exists(tex) || this.anims.exists(tex)) continue;
        this.anims.create({ key: tex, frames: this.anims.generateFrameNumbers(tex, { start: 0, end: f.frames - 1 }), frameRate: 30 });
      }
    };
    if (!queued) { makeAnims(); return; }
    this.load.once('complete', () => { FX_PENDING.clear(); makeAnims(); });   // failed files can be tried next shift
    this.load.start();
  }

  /** Play a one-shot effect with its ground point at (x, y), world space. */
  playFx(key, x, y, scale = 1) {
    const tex = `fx_${key}`, f = FX[key];
    if (f && !this.anims.exists(tex) && this.textures.exists(tex)) {
      this.anims.create({ key: tex, frames: this.anims.generateFrameNumbers(tex, { start: 0, end: f.frames - 1 }), frameRate: 30 });
    }
    if (!f || !this.anims.exists(tex)) return;
    // Reduced motion: keep the small pickup cues, skip bursts, poofs and confetti.
    if (!Settings.motion() && !/Pickup$/.test(key)) return;
    const spr = this.add.sprite(x, y, tex, 0)
      .setOrigin(f.pivot[0] / f.w, f.pivot[1] / f.h).setScale(scale).setDepth(70);
    this.worldOnly(spr);
    spr.play(tex);
    spr.once('animationcomplete', () => spr.destroy());
  }

  /**
   * Steam over a station while something's cooking on it — so you can see
   * the kitchen working, and which dishes are close.
   */
  setCooking(stationKey, delta) {
    this.cooking[stationKey] = Math.max(0, (this.cooking[stationKey] || 0) + delta);
    let em = this.steam[stationKey];
    if (!em) {
      const post = this.plan.stations?.[stationKey] || this.plan.kitchen;
      if (!post) return;
      if (!this.textures.exists('steam_puff')) {
        // A soft puff with a grey rim, so it still reads against the
        // white-tiled kitchen wall it rises in front of.
        const gfx = this.make.graphics({ x: 0, y: 0 }, false);
        gfx.fillStyle(0x8a90a0, 0.35).fillCircle(10, 10, 10);
        for (let r = 9; r > 0; r--) gfx.fillStyle(0xf4f6fb, 0.1 + (9 - r) * 0.07).fillCircle(10, 10, r);
        gfx.generateTexture('steam_puff', 20, 20);
        gfx.destroy();
      }
      // The appliance is the solid tile the cook faces; steam rises off its top.
      const dir = this.facingToward(post);
      const ax = post.x + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
      const ay = post.y + (dir === 'up' ? -2 : dir === 'down' ? 1 : -1);
      em = this.add.particles(ax * TILE + TILE / 2, ay * TILE + TILE * 0.7, 'steam_puff', {
        x: { min: -16, max: 16 }, speedY: { min: -42, max: -26 }, speedX: { min: -8, max: 8 },
        scale: { start: 0.7, end: 2 }, alpha: { start: 0.85, end: 0 },
        lifespan: 1500, frequency: 120, quantity: 1, emitting: false
      }).setDepth(40);
      this.worldOnly(em);
      this.steam[stationKey] = em;
    }
    if (this.cooking[stationKey] > 0) { if (!em.emitting) em.start(); }
    else em.stop();
  }

  /**
   * Someone left: bin their drinks/dishes waiting at the bar or the pass and
   * anything of theirs on the tray, so nothing for a ghost clogs the tray.
   */
  dropOrdersFor(g) {
    this.readyDrinks = this.readyDrinks.filter(o => o.guest !== g);
    this.readyFood = this.readyFood.filter(o => o.guest !== g);
    let scrapped = false;
    this.mapTrays(list => {
      const kept = list.filter(c => c.guest !== g);
      if (kept.length < list.length) scrapped = true;
      return kept;
    });
    if (scrapped) this.hint(`${g.def.name} left — scrapped their order from your tray.`);
  }

  showOrderBubble(g, itemId) {
    if (g.orderBubble) g.orderBubble.destroy();
    const item = this.menuById.get(itemId);
    // What this guest is waiting for: a small ticket on the table in front
    // of them (where the plate will land), or over a bar guest's head.
    const onTable = g.seat && g.table && !g.table.isBar;
    const spot = onTable ? this.tableSpot(g) : null;
    const bx = spot ? spot.x : g.sprite.x, by = spot ? spot.y - 14 : g.sprite.y - 84;   // just behind any drink already there
    g.orderBubble = this.add.container(bx, by).setDepth(onTable ? 9.5 : 60).setScale(onTable ? 0.85 : 1);
    const bg = this.add.rectangle(0, 0, 30, 24, 0xffffff, 0.92).setStrokeStyle(1, 0x333333);
    const icon = this.add.image(0, 0, item?.sheet || 'kitchen', item?.frame ?? 0).setDisplaySize(20, 20);
    if (item?.tint != null) icon.setTint(item.tint);
    g.orderBubble.add([bg, icon]);
    this.worldOnly(g.orderBubble, bg, icon);
    if (g.request && itemId === g.food && !g.course) {
      // The special request, on a ticket under the bubble.
      const tag = this.add.text(0, 20, g.request, {
        fontFamily: 'system-ui', fontSize: '9px', fontStyle: 'bold', color: '#1b1b22',
        backgroundColor: '#ffe9a8', padding: { x: 3, y: 1 }
      }).setOrigin(0.5);
      g.orderBubble.add(tag);
      this.worldOnly(tag);
    }
  }

  /**
   * Mid-visit drink delivery for dine-in guests: they stay seated and move
   * on to food. Caller (handleTableInteraction) has already removed the
   * matching item from the tray — this only touches the guest.
   */
  deliverDrinkStage(g) {
    if (g.orderBubble) { g.orderBubble.destroy(); g.orderBubble = null; }
    this.showPlate(g, g.drink);
    if (g.course === 'round') {
      // The extra round: they sip it, then want the check.
      g.state = 'eating';
      this.time.delayedCall(DRINK_MS * Phaser.Math.FloatBetween(0.8, 1.2), () => this.finishCourse(g));
      return;
    }
    // At a buffet, drink in hand, they go and help themselves.
    if (this.buffetStations?.length && !g.table?.isBar) {
      this.events.emit('tut', 'drinkServed');
      this.goToBuffet(g);
      return;
    }
    g.state = 'drink_served';
    this.events.emit('tut', 'drinkServed');
  }

  /**
   * Ends a happy visit (after payCheck): served count, walk to the door.
   * Deliberately does not touch `this.carrying`/queues, so finishing one
   * guest can never clobber items still on the tray or in flight for
   * someone else. Money is handled by payCheck — a pop-up over the guest,
   * not a hint, so NPC activity never stomps on what the player was told.
   */
  finalizeGuestVisit(g) {
    g.state = 'served';
    this.served += 1;
    this.clearGuestUI(g);
    // Stand up and walk out.
    this.unposeSeated(g);
    const door = this.plan.door || { x: 1, y: 0 };
    this.walkGuestTo(g, door.x, door.y, () => this.removeGuestSprite(g));
  }

  /**
   * Common cleanup once a guest's sprite reaches the door, whether served or
   * angry: destroy the sprite, drop it from `guests`, and — if it was the
   * last party member at its table — mark the table dirty. Applies to bar
   * tables too: the bartender handles drinks, not cleaning, so bar seats
   * need bussing same as dine-in ones.
   */
  removeGuestSprite(g) {
    g.sprite.destroy();
    this.guests = this.guests.filter(x => x !== g);
    if (g.table && this.tableIsEmpty(g.table)) this.markTableDirty(g.table);
    this.checkShiftEnd();
  }

  guestLeavesAngry(g, penalty = 5) {
    if (g.kind === 'critic') {
      penalty += 15;
      this.criticReview = 1;
      this.time.delayedCall(600, () => this.hint(`That was the food critic! Their review: ${starString(1)}`));
    }
    this.angry += 1;
    this.storyGuestLeaves(g, 0, true);
    this.maybeReview(g, 0, true);
    this.addMoney(-penalty);
    Sfx.play('angry');
    // Note the old state before overwriting it — a guest who gives up while
    // still queueing has to be pulled out of the waiting line.
    const wasWaiting = g.state === 'waiting' || g.state === 'walking_to_wait';
    if (wasWaiting && g.reservation && g.reservation.status === 'arrived') { this.releaseHold(g.reservation); g.reservation.status = 'left'; }
    g.state = 'angry';
    this.clearGuestUI(g);
    this.dropOrdersFor(g);
    this.leaveTakeout(g);
    this.popText(g.sprite.x, g.sprite.y - 70, `-$${penalty}  left angry`, '#ff8a8a');
    this.popEmote(g.sprite, 'angry');
    this.playFx('poof', g.sprite.x, g.sprite.y + 10, 0.8);
    if (Settings.motion()) this.cameras.main.shake(120, 0.002);
    if (wasWaiting && g.group) {
      const i = g.group.indexOf(g);
      if (i >= 0) g.group.splice(i, 1);
      if (g.group.length === 0) {
        this.waitingGroups = this.waitingGroups.filter(grp => grp !== g.group);
        this.barWaitingGroups = this.barWaitingGroups.filter(grp => grp !== g.group);
      }
      if (g.queueKind === 'bar') this.reflowBarWaitingQueue();
      else this.reflowWaitingQueue();
    }
    this.unposeSeated(g);
    const door = this.plan.door || { x: 1, y: 0 };
    this.walkGuestTo(g, door.x, door.y, () => this.removeGuestSprite(g));
  }

  checkShiftEnd() {
    const noneComing = this.schedule ? this.schedule.length === 0 : this.queue.length === 0;
    if (noneComing && this.guests.length === 0 &&
        this.waitingGroups.length === 0 && this.barWaitingGroups.length === 0 &&
        !this.host?.party) {
      // Career nights end with closing duties first (src/game/latenight.js).
      if (this.shouldClose()) { this.startClosing(); return; }
      this.endShift();
    }
  }

  tickShift() {
    if (!this.shiftActive) return;
    if (this.closing) { this.tickClosing(); return; }
    // The music picks up with the room: guests waiting on something.
    const busy = this.guests.filter(g => PATIENCE_STATES.has(g.state)).length;
    Sfx.setIntensity(busy / 16);
    this.tickReservations();
    this.tickPhone();
    this.tickBuffet();
    this.tickLateNight();
    this.tickDelivery();
    this.tickBallpark();
    this.tickCampers();
    this.tickOven();
    this.tickWeather();
    this.tickSunset();
    this.shiftTime -= 1;
    if (this.shiftTime > 0) return;
    if (this.mode === 'free') { this.endShift(); return; }
    if (!this.doorsClosed) this.closeDoors();
  }

  /**
   * Career: when the clock runs out the doors close. Nobody new comes in,
   * anyone still waiting for a table goes home (no penalty — that's on the
   * kitchen, not you), and the shift ends when the last table has paid.
   */
  closeDoors() {
    this.doorsClosed = true;
    this.stopRinging();
    this.closeDelivery();
    this.closeBallpark();
    this.schedule = [];
    this.cancelReservations();
    Sfx.play('bell');
    this.hint('Last call! The doors are closed — finish your tables.');
    const leaving = [...this.waitingGroups.flat(), ...this.barWaitingGroups.flat()];
    this.waitingGroups = [];
    this.barWaitingGroups = [];
    const door = this.plan.door || { x: 1, y: 0 };
    for (const g of leaving) {
      g.state = 'leaving';
      this.clearGuestUI(g);
      g.sprite.setTexture(g.idleKey, IDLE_FRAME_DOWN);
      this.walkGuestTo(g, door.x, door.y, () => this.removeGuestSprite(g));
    }
    this.checkShiftEnd();
  }

  formatTime(sec) {
    const t = Math.max(0, Math.ceil(sec));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  /** Destroys a guest's bar/bubble/attention marker (all optional). */
  clearGuestUI(g) {
    if (g.orderBubble) { g.orderBubble.destroy(); g.orderBubble = null; }
    if (g.patienceBar) { g.patienceBar.destroy(); g.patienceFill.destroy(); g.patienceBar = null; g.patienceFill = null; }
    if (g.attn) { g.attn.destroy(); g.attn = null; }
    if (g.plateIcon) { g.plateIcon.destroy(); g.plateIcon = null; }
    if (g.tableProp) { g.tableProp.destroy(); g.tableProp = null; }
  }

}

// Systems kept in their own files, mixed into the scene.
Object.assign(GameScene.prototype, StaffMixin, HudMixin, CoopMixin, EventsMixin, CardsMixin, ReservationMixin, TakeoutMixin, PhoneMixin, BuffetMixin, LateNightMixin, DeliveryMixin, MixingMixin, BallparkMixin, StoryGuestMixin, CamperMixin, OvenMixin, PairingMixin, WeatherMixin, SunsetMixin);
