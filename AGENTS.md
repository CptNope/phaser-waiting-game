# Waiting Game

A Phaser 3 PWA waiting-tables sim with original pixel art.

## Running

Serve the folder over HTTP (ESM imports require it, not `file://`):

```
python -m http.server 8080
```

Then open `http://127.0.0.1:8080`.

## Tech Stack

- **Phaser 3.90.0** via ESM CDN import (`import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js'`)
  - The ESM build has NO default export — always use `import * as Phaser`.
- **No build step** — plain HTML + ES modules served statically.
- **PWA** — `manifest.json` + `sw.js` for offline caching (network-first,
  cache fallback). Adding a `src/` file means adding it to `SHELL` in `sw.js`
  and bumping `CACHE`.

## Testing

`cd tests && npm ci && cd .. && node tests/smoke.mjs` (set `CHROME_PATH`
to use an installed Chromium, `ONLY=regex` for some checks, `SHOTS=dir` for
screenshots, `SMOKE_LANG=es` to run in Spanish and list untranslated text
in `tests/i18n-missing-es.txt`). It serves the repo itself and routes the
Phaser CDN to `tests/node_modules`. CI runs it on every PR. Add a check for
any new mode, restaurant or system. `tests/boot-time.mjs` measures the
first load on a throttled link.

## Text and translations

Write UI text in English; `src/core/i18n.js` translates every Phaser Text
as it's set (it wraps `Text.prototype.setText`), from `src/i18n/es.js`
(`exact`, `patterns`, `fallback`). New player-facing text needs a Spanish
entry (plain text in `exact`, text with numbers or names as a pattern).
Never compare displayed text in code: buttons keep `labelEn`. A Text that
shows something a player typed can set `noTranslate = true`.

## Docs to keep in sync

When a change alters what players see or the numbers behind it, update
`README.md` (features), `docs/GAMEPLAY.md` (rules, tables), this file (how
the code works), `docs/ARCHITECTURE.md` if a scene, module, save key or
state machine changes, and add a line under **Unreleased** in
`CHANGELOG.md`.

## Project Structure

```
index.html              PWA shell
manifest.json           PWA manifest
sw.js                   Service worker (network-first, cache fallback; own HTML/JS/JSON revalidated
                        with 'no-cache'; SHELL lists every src file)
src/
  main.js               Phaser game config + scene registration + SW registration
  scenes/
    Boot.js             Asset loading with progress bar, creates __pixel texture, warms default-menu cache
    Menu.js             Title screen over a live Backdrop: Continue/Start Career, Daily Challenge, Scenarios, Free Shift,
                        Journal, Settings (Language / Idioma first); Workshop row for the four editors below,
                        New Career
    editors.js          The four editors load on first use: ensureEditor(game, key) imports, adds the scene
                        and moves it below Overlay; Menu.go() waits for it
    Shop.js             Between career days: report, week goals, upgrades, staff hiring, restaurants, Start Day N
    Journal.js          Achievements, lifetime totals, guest reviews (back to Menu or Shop)
    Scenarios.js        Scenario challenges: a card per scenario (goal, best medal); starts Game in 'scenario' mode
    Controls.js         Settings → Controls: rebind player one's keys (core/Keys.js)
    Overlay.js          Modal card over a paused scene: pause menu, settings, allergy check, "the usual?",
                        marker legend, day / shift / daily results
    FloorPlanEditor.js  Tile-based floor plan editor: scrollable toolbar strips + Palette/Grid tabs on narrow
                        screens; the grid renders on its own zoomable/pannable camera (own Import/Export too);
                        Component tool paints a Components-catalog sprite + its collision default in one click
    ComponentEditor.js  Components catalog editor: named sprite+attribute presets (collision, tint, category)
                        for the Floor Plan Editor's Component tool; Sheets/Custom sprite picker sub-tabs, the
                        Custom tab uploads + reuses your own images, own Export/Import, responsive layout
    GuestEditor.js      Guests & Staff editor: Guests/Staff tabs, Presets/Custom appearance tabs, scrollable
                        lists, own Export/Import, responsive narrow-screen layout (resize-reactive)
    MenuEditor.js       Menu item editor: sprite picker (any sheet), category/station/tint/allergens,
                        scrollable list, responsive narrow-screen layout
    Game.js             Core gameplay: seat guests, take orders, deliver, checks, money (career or free mode)
  config.js             Site settings: LEADERBOARD_URL (empty = no leaderboard)
  game/                 Game-scene systems mixed into GameScene (bottom of Game.js)
    shared.js           Constants/helpers shared with Game.js (PREP_MS, EAT_MS, PATIENCE_STATES, charDepth…)
    staff.js            StaffMixin: host, bartender, cooks, runners, bussers, manager, staffKeys()
    hud.js              HudMixin: HUD, tray, pickup labels, table markers, attention, emotes, edge arrows, hint/popText
    coop.js             CoopMixin: per-player state (usePlayer), joining, co-op camera
    events.js           EventsMixin: shift events, inspector, combo, spills, specials, theme decor, announce
    cards.js            CardsMixin: pause, legend, day / daily / free result cards, franchise day, daily board
    reservations.js     ReservationMixin: bookings, held tables, BOOKINGS panel, host-stand chooser
    phone.js            PhoneMixin: the host-stand phone, phone bookings
    takeout.js          TakeoutMixin: the food truck's order window and takeout line
    buffet.js           BuffetMixin: buffet stations, pans, used plates
    latenight.js        LateNightMixin: the late rush and night shade, closing duties (shouldClose/startClosing)
    delivery.js         DeliveryMixin: app orders, packing at the tablet beside the pass, couriers, app rating
    mixing.js           MixingMixin: mixing drinks by hand at the shaker beside the bar (data/drinks.js)
    ballpark.js         BallparkMixin: innings, scoreboard, fans in the stands, the hawker tray and cart
    storyguests.js      StoryGuestMixin: recurring story guests (arrival lines, table tag, how the visit went)
    campers.js          CamperMixin: the coffee shop's laptop campers (💻, nudge to wrap up, camperTip)
    oven.js             OvenMixin: the pizzeria's oven (slots, golden window, burning, pulling, ovenTip)
    pairing.js          PairingMixin: the steakhouse's wine cards (offerPairing, pairingBill, pairingTip)
    weather.js          WeatherMixin: tint, rain/snow particles, lightning, wet floors at the door
    sunset.js           SunsetMixin: the tiki bar's sunset sky and sunsetTip
  data/
    catalog.js          Spritesheet definitions, tile size, ALLERGENS, STATION_KEYS, cast names
    art.js              Which frames are painted; art(name) for sprites on the new sheets
    artNames.js         Generated by tools/sprites.py: new sprite names -> sheet, frame
    defaults.js         Default floor plan + guest roster + staff roster + component catalog (playable without editing)
    assetIndex.js       Loads the generated asset index; on-demand sheet/detail fetch
    characterGenerator.js  Layered character-generator manifest + frame geometry (see below)
    menu.js             Loads game-assets/default-menu.json; Storage.loadMenu() takes priority
    career.js           Career rules: UPGRADES, dayConfig(), dailyConfig(), modsFor(), FREE_MODS/DAILY_MODS,
                        rating/stars, finishDay(), restaurants unlocks, regulars, saves
    calendar.js         Weekdays, THEMES (themed days, holidays), SEASONS, Restaurant Week, weekly goals and rewards
    story.js            STORIES and STORY_GUESTS: weekly decisions and follow-ups (storyForWeek(n, c),
                        makeChoice, storyDay, rememberGuest, guestLine)
    drinks.js           RECIPES, INGREDIENTS, METHODS for mixing; judgeMix(); PAIRINGS, WINES for wine pairing
    weather.js          WEATHER (clear, rain, storm, snow, heat), SEASON_WEATHER, weatherFor(), careerWeather()
    scenarios.js        SCENARIOS, STATS, scenarioConfig/Mods/Seed, medalFor(), tierText(), saved results
    franchise.js        General managers, the franchise day and ledger, prestige
    staff.js            Hired runners/bussers: candidates, wages, morale, training, runnerTuning(), endOfDay()
    restaurants.js      RESTAURANTS (Bistro, Diner, Sushi Bar, Rooftop, food truck, hotel buffet, ballpark, coffee
                        shop, pizzeria, steakhouse, tiki bar; sorted by unlock day): rooms, menus, cfg/mods, flags
                        (lateNight, delivery, takeout, buffet, stands, campers, oven, pairing, outdoor, exposed,
                        sunset, offSeason), planFor()
    achievements.js     ACHIEVEMENTS (27) and lifetime counters, recordShift()
    reviews.js          Guest review text, writeReview()
  core/
    Storage.js          localStorage + JSON export/import helpers (plan/guests/npcs/menu/components), pickImage(),
                        exportProgress() / checkProgress() / importProgress() (every waiting-game.* key)
    Palette.js          Frame picker; `only` option renders just non-empty frames
    MobileControls.js   Touch D-pad + action + menu buttons; auto-shows on touch/narrow screens
    AppearanceCompositor.js  Bakes layered guest appearances into charKeys()-shaped textures
    ComponentSprites.js Registers a Components catalog's uploaded images as Phaser textures (addBase64);
                        shared by ComponentEditor.js, FloorPlanEditor.js, and Game.js
    GuestGen.js         Generates a career day's parties (arrival times, sizes, orders, allergies)
    Sfx.js              WebAudio-synthesised sound effects + generated music loop (no audio files)
    Settings.js         Player settings (volumes, tutorialDone, keys, padKeys, largeText, reducedMotion, leaderboard)
                        in localStorage; textScale(), motion()
    Keys.js             Rebindable keys and controller buttons: keyBindings()/bindKey(), padBindings()/bindPad() (swaps)
    Leaderboard.js      Daily leaderboard client: available(), enabled(), top(), submit(), cleanName()
    Tutorial.js         First-shift tips + arrow, driven by the Game scene's 'tut' events
    i18n.js             Translations: translate()/t(), lang(), LANGUAGES; patches Phaser Text.setText
    Gamepad.js          Pad: per-controller polling, edge-triggered pressed(name, i), move(i), rumble(),
                        layout(i) (xbox / playstation / nintendo), glyph(name, i), anyPressed()
  i18n/
    es.js               The Spanish dictionary (keyed by the English text)
  ui/
    Widgets.js          UIButton, panel(), pixelText(), FocusGroup, artImage()
    Backdrop.js         The career's restaurant drawn behind the title screen
tools/
  build_original_art.py  Draws all shipped art (or packs delivered art from art-src/) and writes
                         the editor index and offline cache list
  sprites.py             The sprite list: writes game-assets/art/sprites.json, docs/SPRITES.md and
                         src/data/artNames.js; `check` reports what art-src/ has delivered
  release_notes.py       Prints a version's CHANGELOG section (release notes)
  releases.json          Milestone version -> last commit, for the Release workflow's backfill
server/leaderboard/      index.php (the Daily leaderboard API, PDO MySQL/SQLite), config.example.php,
                         .htaccess, README (Cloudways deploy); config.php is git-ignored
tests/
  smoke.mjs              Playwright smoke test (own static server; CHROME_PATH, SHOTS, ONLY, SMOKE_LANG env vars)
  boot-time.mjs          First-load size, requests and time on a throttled 10 Mbps link (3 runs)
  package.json           phaser + playwright for the test (npm ci in tests/)
.github/workflows/
  deploy-pages.yml       Push to main -> GitHub Pages
  test.yml               Smoke test on every PR and push to main (screenshots as an artifact)
  release.yml            Tag vX.Y.Z or run by hand -> GitHub release from CHANGELOG
art-src/                 Finished sprites, at the paths docs/SPRITES.md gives (not shipped)
docs/
  GAMEPLAY.md             Player-facing rules and numbers (keep in sync with src/data/)
  ARCHITECTURE.md         Scene/module/data-flow diagrams (mermaid)
  ROADMAP.md              Milestones, sprite art status, next jobs, ideas
  ART_SPEC.md             Art direction, pose dimensions and atlas layout
  SPRITES.md              Every sprite the game needs, with file paths and sizes (generated)
  ASSETS.md               Editor palette guide
game-assets/
  art/                    Original tiles, props, cast, layers, effects and app icons
  asset-index.json        Editor sheet manifest
  asset-index/<key>.json  Frame labels and occupancy
  default-menu.json       Default menu: 100 items; an item appears once its icon is painted, and
                          restaurant-exclusive dishes (sushi) stay off the Bistro menu
README.md, CHANGELOG.md, CONTRIBUTING.md  Player overview, milestone history, contributor guide
```

## Art and frame IDs

See [docs/ART_SPEC.md](docs/ART_SPEC.md) (style), [docs/SPRITES.md](docs/SPRITES.md)
(every sprite, where its file goes) and [docs/ASSETS.md](docs/ASSETS.md).
Run `python tools/build_original_art.py` with Python/Pillow and Node.js after
editing artwork. Built-in floor plans, menus and components retain their
existing sheet keys and frame IDs. Only populated frames appear in the picker.
The cached art list regenerates alongside the PNGs.

**The sprite list** (`tools/sprites.py`) is the source of truth for art. Each
sprite has a name and a file under `art-src/` (`art-src/kitchen/fryer.png`,
`art-src/characters/theo/walk.png`…). Existing sprites map to their sheet and
frame IDs; a delivered file replaces the generated placeholder there when
`build_original_art.py` runs, so nothing that refers to frame numbers breaks.
Floor and wall tiles get their edge pixels copied into the empty frames
around them (`extrude_edges()`): at a fractional zoom the GPU can sample just
past a frame, and a transparent neighbour showed as a thin dark line across
the floor. Characters deliver strips per cast member; customization layers deliver one
drawing per style in the reference ramps, recoloured for every variant.
Edit the list, then run `python3 tools/sprites.py` to regenerate
`game-assets/art/sprites.json`, `docs/SPRITES.md`, `src/data/artNames.js` and
any new default-menu entries.

**New sprites** live on five sheets that start empty: `service` (trays, bus
tub, things on tables, decor), `menu` (more dishes and drinks), `emotes`
(speech bubbles), `venue` (each restaurant's own chairs and decor) and `ui`
(logo, buttons, panel, icons, restaurant signs, achievement medals). Their
frames are assigned by the list in declaration order, so only append.
`ART_NAMES` gives `[sheet, frame, w, h]` (w, h in tiles, left out for 1×1).
The game asks `art(name)` (`src/data/art.js`, which reads the painted-frame
lists in the asset index) and uses a sprite only once it's drawn; for a
multi-tile one, `artImage(scene, name)` (`src/ui/Widgets.js`) composites its
tiles into one texture. New cast members (`NEW_CAST` in `tools/sprites.py`:
Inspector, DinerCook, SushiChef, SkyBartender, Busser, Manager delivered;
TruckCook, Concierge and Courier delivered too) join the character atlas only
once their idle strip is delivered; the game checks the texture exists.
The `ui` sheet is kept out of the editors' palettes (`PLACEABLE_SHEETS`).

**Interface** (`src/ui/`). `Widgets.js`: `UIButton` (label, optional second
line and icon, hover / focus / press / disabled; 3-slice `ui/button*` art,
else a drawn stepped-pixel button), `panel()` (9-slice `ui/panel` at 2 screen
px per art px, else a drawn wood-edged card), `pixelText()` and
`FocusGroup` (arrows / WASD / d-pad / stick move, Enter / Space / A press,
Esc / B back; call `update()` each frame; `spatial: true` moves to the
nearest button in the pressed direction, `onFocus(b, fromPointer)` lets a
scrolling scene follow focus, `focusNearest(pt)` restores focus after a
rebuild, `startActivates: false` leaves Start to the scene). `UIButton`
tracks a press in `pressed`, apart from its look: on touch Phaser sends
pointerdown *before* pointerover, so keying the press off the hover state
made every tap a no-op. The Shop puts every button in one spatial group
(`setupFocus()`, `scrollToShow()`); Menu's group is spatial too.
`onRelayout(scene, fn)` is how menu scenes (Menu, Shop, Journal, Overlay)
react to resizes: debounced, only on a real size change, and never while a
pointer is down or the scene is paused — a rebuild between pointerdown and
pointerup loses the tap (mobile address bars resize the page mid-tap). The interface font is Pixelify
Sans (OFL, `game-assets/fonts/`), loaded in `index.html` and awaited in Boot;
body text stays system-ui. `Backdrop.js` draws the career's restaurant behind
the title screen (floor, objects, chairs, a few seated guests, the waiter
walking a loop). Menu, Overlay, Shop and Journal all use these. Restaurants
can name `chair`, `barChair` (venue chair styles registered by
`registerVenueChairs()` once drawn), `decor` (venue sprites placed by
`planFor()` once drawn) and `staffLooks` (Game's `staffKeys()` swaps a
preset staff member for the restaurant's own once that cast member is
drawn).

- **Trays** (`makeCarry()`/`setCarry()`/`positionCarry()`): the waiter's tray
  shows what's on it, food runners carry the dish (or the bus tub when
  bussing), the bartender carries the drink. Until `service/tray` exists the
  game draws a plain steel tray.
- **Carry poses**: cast strips `carry` and `carry-idle` become textures
  `<key>_carry` / `<key>_carryidle`; the waiter (anims `waiter_carry_<dir>`)
  and NPCs switch to them while carrying.
- **Eating**: a guest's `eat` strip (2 frames per direction) plays while
  eating (`animateEating()`).
- **Emotes** (drawn at `EMOTE_SCALE`, about head size): `emotes/order` and `emotes/check` replace the drawn "!" and "$";
  `waiting` and `impatient` appear only once drawn; `happy`, `angry` and
  `thanks` pop (`popEmote()`).
- **Table props**: `service/menu-card` before ordering, `service/check-folder`
  when they want to pay, `service/tip-coins` after paying (`updateTableProp()`).
- **Menu**: new dishes and drinks are in `default-menu.json` already;
  `loadDefaultMenuItems()` leaves out any whose icon isn't painted yet.

## Character Sprites

The cast (`GUEST_CHARACTERS`, `STAFF_CHARACTERS` in `catalog.js`) is this
game's own: Theo, Priya, Rosa, Kenji, Marcus… Rosters saved with the old
names (which came from a commercial asset pack) still work:
`canonicalCharacter()` maps them through `LEGACY_CHARACTER_NAMES`, and
`charKeys()` always resolves through it. Random guests only use guest cast
members, never staff.

Preset textures are derived from the cast atlas at boot. Each 48×96 frame uses
a common foot baseline and the game uses origin (0.5, 0.75).
The idle and seated strips each use right, up, left, down. The walk strip
has six frames for each direction in that order. Seats above tables use
the front sit clipped by the table edge, and seats below use the rear sit
behind a separate chair-back sprite.

### Game behavior
- Guests arrive in **parties** (`groupSize` on the first guest decides how many
  queued guests arrive together). A party always shares one table.
- Parties spawn at the door and queue in the **waiting area** — unless the
  party leader has `prefersBar: true`, in which case the whole party skips
  the queue and self-seats at the bar (see "Bartender NPC" below).
- The **host NPC** seats dine-in parties; the player never has to. Interacting
  with the host stand just reports status. The host will not seat a party at
  a still-empty table once `maxActiveTables` (3) non-bar tables are already
  occupied — see "Table cap" below. Adding to an already-active table (a
  party joining one that already has guests) is never blocked by the cap.
- Waiting guests show blue patience bars; seated guests show green→red.
  Visiting a table refills its guests' patience — see "Whole-table ordering"
- HUD is two rows: status (Served/Score/Tables/…) + time on row 1, the carry
  tray on its own row 2 below — always its own line so a long status string
  can never run over it (see "HUD" under Controls)
- On serve/angry-leave, swap back to `_idle` and walk to door
- Waiter plays `waiter_<dir>` walk animation while moving, returns to idle pose when stopped
- Dine-in guests waiting for the waiter to take an order (`seated` or
  `drink_served`) show a pulsing yellow **"!"** (`updateAttention()`, keyed
  off `needsOrder()`); bar guests never do, the bartender has them.
- The FOOD/DRINK PICKUP labels double as counters ("FOOD PICKUP · 2 READY",
  green) via `setPickupLabel()`.
- Jobs the camera can't see — a table wanting to order, food or drinks
  waiting — get an **edge arrow** (`updateOffscreenArrows()`, UI camera).
- Tips, bussing points and angry walk-outs pop up as floating text over the
  person (`popText()`), not as hints, so NPC activity never stomps on the
  hint the player just got. `hint()` keeps a single timer for the same reason.
- When a Free Shift ends a **results card** (`showResults()`) shows money,
  served/angry and a best score (`localStorage` `waiting-game.best-score`)
  with Play again (`scene.restart()`) / Menu; Enter or Space restarts. A
  career day ends with `showDayResults()` instead (see "Career mode").
- Dine-in guests who've eaten and want to pay show a green **"$"**
  (`needsAttention()` → `'check'`); edge arrows show "$" jobs too.
- The HUD tray row shows an **icon per item** (`updateTray()`).

### Career mode vs Free Shift

`scene.start('Game', { mode })` — `'career'` (default) or `'free'`.

- **Free Shift** plays the Guests & Staff roster exactly as written
  (`this.queue`, a party every 8 s), 180 s, full staff (`FREE_MODS`: two
  runners, tray 4, 3 tables).
- **Career** (`data/career.js`, saved under `waiting-game.career`):
  `dayConfig(career)` sets the day — shift length (150 s + 15 s/day, max
  240), number of parties (more each day, ± the restaurant's rating), a
  patience multiplier that tightens, bar share, allergy chance; day 1 is the
  gentle tutorial day. `GuestGen.generateDay()` turns that into
  `this.schedule` — `[{ at, party }]` with a lunch-and-dinner arrival curve,
  random names/looks (some borrowed from the roster), menu picks and
  allergies (about half the allergic guests pick something they can't
  have). `handleSpawning()` spawns each party when `this.elapsed` reaches
  its `at`.
- When the clock runs out, `closeDoors()`: no more arrivals, parties still
  waiting for a table go home (no penalty), and the day ends when the last
  table has paid (`checkShiftEnd()`). The HUD shows "Doors close m:ss" then
  "Last call".
- `showDayResults()` → `finishDay()` records stars (`shiftStars()`: mostly
  share of happy guests, partly average patience left), banks the money,
  advances the day; the card leads to the **Shop** scene.
- **Upgrades** (`UPGRADES`, bought in Shop, applied by `modsFor()` into
  `this.mods`): runners (0→2), tray (+1/level), kitchen prep speed (×0.8/
  level), comfort (patience +10%/level), shoes (speed +10%/level), section
  (max active tables +1/level).
- `rating()` is the average of the last five days' stars (3 before day 1).

### Sound, effects, tutorial

- `core/Sfx.js` synthesises every sound with WebAudio (no files) and a quiet
  generated music loop; `Sfx.unlock()` runs on the first press (browsers
  block audio before a gesture). Volumes live in `core/Settings.js`.
- Effects (`FX` in `catalog.js`, original sheets in `game-assets/art/fx/`)
  are loaded in the background by `loadFx()` and
  played with `playFx(key, x, y)`. Steam rises off a station while a dish
  is cooking on it (`setCooking()`, a Phaser particle emitter per station).
- `core/Tutorial.js`: ten tips with a bouncing arrow, shown in career until
  `Settings.tutorialDone`. Each tip completes on a `'tut'` event the Game
  scene emits at that service step (`order`, `drinksPicked`, `drinkServed`,
  `foodOrder`, `foodPicked`, `foodServed`, `check`, `dropped`…) — even if it
  happened before the tip showed — so it never blocks or nags. Replay from
  pause or Settings.
- The camera's bounds extend a HUD's height above the map, so the top row
  (the kitchen's back line) can be seen below the HUD.

### Table cap: the server juggles at most 3 tables

`this.maxActiveTables = 3` (Game.js `create()`). `findFreeTableForGroup()`
(the host's regular, non-bar seating pool) refuses to hand out a still-**empty**
table once `activeTableCount()` — non-bar tables with at least one seated
guest *or still dirty*, via `tableIsEmpty()`/`dirtyTables` — already meets the
cap; the party stays in `waitingGroups` and `updateHost()` retries it each
tick, exactly like waiting for any other table to free up. Dirty tables
count even with zero guests, so bussing promptly is what actually keeps
capacity available — see "Bussing" under the Kitchen section below. This
only throttles the *dine-in* pipeline — bar seating (`findFreeBarTableForGroup`)
is uncapped, since the bartender handles those guests entirely on its own.

### Whole-table ordering and the carry tray

Facing any guest at an occupied (non-bar) table handles the **whole table**
in one interaction (`handleTableInteraction()`), not just the faced guest:

1. Deliver anything already on the tray that matches someone at the table.
2. Take drink orders for anyone `seated` without one yet.
3. Take food orders for anyone `drink_served` without one yet — including a
   guest whose drink step 1 *just* delivered, so a table can go from "just
   sat down" to "food on the way" in one visit if the tray has what it needs.

Per-guest state machine:
`seated` → `ordered_drink` → `drink_served` → `ordered_food` → `eating` →
`wants_check` → `served` (walking out). A visit also does step 0: drop the
check for anyone in `wants_check` (`payCheck()`). Food arriving
(`serveFood()`, from the waiter or a runner) puts the dish on the table
(`showPlate()`) and starts an `EAT_MS` timer; then a green **"$"** marker
appears and patience restarts at 80% — the check is the player's job, runners
never bring it. `payCheck()` = bill (menu `price`s) + tip of 8-30% by
patience left (+$3 for a caught allergy) → `addMoney()`, gold burst, then
`finalizeGuestVisit()` (served count, walk out). If every guest at a table
has paid and they were happy on average, confetti.

**Courses and upselling.** After the main, `finishCourse()` puts a dine-in
guest in `finished` for `UPSELL_S` seconds (patience frozen, pink bubble with
a draining ring, dessert menu card on the table, an edge arrow). A table
visit in that window runs `sellExtra()` with a chance of `0.3 + 0.55 ×
patience ratio`: usually dessert (`g.food` becomes `g.dessert`, back through
`ordered_food` and the kitchen, allergy check included, eaten in 60% of
`EAT_MS`), otherwise another of their drink (`g.course = 'round'`, through
`ordered_drink`, then sipped). The earlier course moves to `g.extras`, which
`payCheck()` adds to the bill, so the tip grows with it. A "no" or a missed
window → `askForCheck()`. No offers during the tutorial or at the bar.
Desserts are dishes with `station: 'dessert'`; `GuestGen` keeps them out of
mains and gives each guest a `dessertOrder`.

**Personalities** (career only; `dayConfig()` turns them on from day 2,
the critic from day 3). `GuestGen` sets `kind` on each def (`'family'`,
`'date'`, `'critic'` or null), `kid` for the third and later members of a
family (kid cast, 80% patience) and `regular` (`{ returning }`). In Game:
- Kids: `updateQuirks()` may call `makeSpill()` once per kid; `this.spills`
  maps table → puddle (art `service/spill`, else a drawn ellipse). While a
  table has one its guests lose patience 1.6× as fast. The next table visit
  mops it ("Mop spill" in the prompt); bussing the table clears it too.
- Dates: a visit while the whole party is `eating` and nothing else needs
  doing counts as an interruption (tip × max(0.3, 1 − 0.35 × n)); never
  interrupted, tip × 1.25. Hearts (`emotes/happy`) pop while they eat.
- Critic: one solo diner on some days from day 3, announced vaguely in the
  day-start hint; scribbles (`emotes/critic`, else "✎"). On paying,
  `personalityOnPay()` sets `criticReview` from patience left (−1 if there
  was an allergic reaction today; 1 if they had one, or left angry, +$15
  penalty). `finishDay()` blends it in: 60% shift stars, 40% review.
- Regulars: `career.regulars` (newest 6, `addRegular()`). A happy guest
  flagged `regular: { returning: false }` is saved with their drink and
  main (`g.mainFood`, set by `startCookPrep()`). Returning regulars (≤2 a
  day) come with their usual; taking their order opens "The usual?"
  (`promptUsual()`, after any allergy prompts): the right combo gives
  tip × 1.6. The table prompt shows "(Date night)", "(Family)" or
  "(Regular: name)"; the critic is never labelled.

**Special requests, combo, staff traits, shift events** (career).
- `GuestGen` gives 25% of mains a `request` from `REQUESTS[station]` (day ≥
  2); it shows as a ticket under the order bubble. `startCookPrep()` marks
  the dish `wrong` with `MISTAKE_CHANCE` (never on a remake). The player's
  `pickupFood()` sends every wrong dish back (`remakeDish()`) and takes the
  good ones; the pickup prompt and pass label show the wrong count. A
  runner with `trait: 'careful'` (walk 125 ms/tile) sends it back; a
  `'fast'` one (85 ms) delivers it: `g.wrongDish` → no tip, half
  satisfaction. A correct request earns +$2. Runner `fatigue` +1 per
  delivery (−1 per 6 s idle at the post) slows them 6% per step (cap 8);
  badge turns orange at 5. `walkActorTo()` uses `actor.walkMs` when no
  duration is passed.
- Combo: `bumpCombo()` on a productive table visit, pickup or bussing;
  `COMBO_WINDOW_S` (5 s) between them or it lapses; an empty check-in
  calls `breakCombo()`. Tips × (1 + 0.03 × min(combo, 10)) on dine-in checks.
- `planShiftEvents()`: `dayConfig().events` (day 3-4: 1, day 5+: 2) drawn
  from `eightySix` (`this.outOf`; `reorderOutOf()` swaps the dish at order
  time, −15% patience), `backup` (`prepSlow` 1.6 for 30 s), `walkIn` (a
  `forceSize` party for the biggest table, only if one seats 6+) and
  `inspector` (`startInspection()`: an actor walks to the middle of the
  dining room, 18 s later grades `dirtyTables + spills`: A +$15, B, C −$20).
  `announce()` shows the banner; `eventsSeen` goes on the day card.

**Progression** (`data/achievements.js`, `data/reviews.js`, `scenes/Journal.js`).
- Modes: `career`, `free`, `daily`, `scenario` (below). Daily: `DAILY_MODS`, `dailyConfig(todayKey())`;
  `generateDay()` and `planShiftEvents()` are seeded from `dailySeed(date)`
  (`this.rand`), so guests and surprises match for everyone that day (runtime
  rolls such as upsell yeses still vary). Best score per date in
  `localStorage['waiting-game.daily.<date>']`; `showDailyResults()` copies a
  share line to the clipboard. Free Shift and career are unaffected.
- Achievements: `recordShift(summary)` at the end of every shift adds the
  lifetime counters (served, usuals) and unlocks; stored apart from the
  career in `waiting-game.achievements`. `shiftAchievements()` builds the
  summary (counters: `allergyCatches`, `usuals`, `inspection`, `bestCombo`…).
- Reviews: career only. `maybeReview()` writes one for every memorable guest
  (critic, date, remembered usual, wrong dish, spill) and ~30% of the rest
  (50% of walk-outs); `career.reviews` keeps the newest 30.
- Restaurants (`data/restaurants.js`): each is `buildFloorPlan(theme)` (the
  Bistro's skeleton in `defaults.js` with other floors, wall faces, tables
  and name), a `menu` of ids from the default menu, `cfg` merged into
  `dayConfig()` (`lunchShare` → `arrivalTimes()`, `barShare`, `dateChance`,
  `requestChance`, `allergyBoost`, `partyMult`, `bigParties`) and `mods`
  merged into `modsFor()` (`tipMult`, `eatMult`, `patienceMult`). Floors and
  walls not drawn yet fall back (`planFor()` checks `isPainted`); a
  restaurant with `needsMenu` stays "coming soon" until that many of its
  exclusive dishes are drawn (`restaurantReady()`), and Game falls back to
  the Bistro (rules too) if it can't open. `EXCLUSIVE_ITEMS` stay off the
  Bistro's default menu. Career: `restaurant`, `unlocked`, `unlockRestaurant()`,
  `moveTo()`; the Shop lists them. The Floor Plan and Menu editors only
  shape the Bistro and Free Shift.
- Input and accessibility: `core/Gamepad.js` (`Pad.poll()` each frame in
  Game, Overlay, Menu, Shop, Journal; `pressed()` is edge-triggered;
  `active(i)` is any button or stick; `move()` feeds `moveInput()`;
  `rumble()`). LB / RB zoom in Game. Each player has `input` ('keys' |
  'pad' | 'touch', last used); `promptButton()` names that button in the
  action prompt. `Sfx.play()` also vibrates
  (`HAPTICS` patterns) when `Settings.vibrate`. `Settings.colorblind` swaps
  the patience bar palette (`patiencePalette()`, Okabe-Ito). `tickShift()`
  sets `Sfx.setIntensity(waiting guests / 16)`: tempo 96 → 120 BPM, plus an
  arpeggio and kick above 0.45.
- Calendar (`data/calendar.js`): day 1 is a Monday; `themeForDay()` picks
  a theme (`THEMES`: `cfg` merged by `dayConfig()`/`dailyConfig()` —
  `partyMult`, `dateChance`, `familyChance`, `lunchShare`, `bigParties`,
  `criticForce`; `mods` applied in Game's create; `force` events added by
  `planShiftEvents()`; `decor` placed by `placeThemeDecor()` once drawn).
  Real dates (`holidayFor()`) override. Weekly goals: `c.week` from
  `newWeek(n)`; `recordDayForWeek()` (called in `showDayResults()` after
  `finishDay()`) adds the day and, every 7th day, pays out and starts the
  next week. Shop shows the week panel; pause and day cards show progress.
- Staff (`data/staff.js`): `c.staff` (hired runners and bussers) and
  `c.candidates` (two runners and two bussers a day, `refreshCandidates()`); the `runners` upgrade is the number
  of positions. `ensureStaff()` (in `loadCareer()`) fills positions bought
  before hiring existed. In career, `spawnFoodRunners()` uses hired staff:
  `runnerTuning()` → `walkMs`, `sendBackChance`, `fatigueStep`; deliveries
  count in `this.staffWork`. `endOfDay()` pays wages, moves morale (quits
  under 15) and experience. Free Shift / Daily keep generic runners.
- Co-op: per-waiter state lives in `GameScene.PLAYER_FIELDS` (`waiter`,
  `waiterCarry`, `carrying`, `moving`, target outline and label, `look`).
  `usePlayer(p)` swaps a player's fields onto `this`, so existing code acts
  for whoever is active; `update()` runs movement / interaction / target
  per player, then leaves player 1 active for everything shared.
  `withPlayer(p, fn)` for key handlers; `mapTrays(fn)` for code that must
  touch every tray. Player 2 joins with A on controller 2
  (`maybeJoinByPad()`) or from the pause menu (keyboard: arrows + Enter);
  `updateCoopCamera()` follows the midpoint and zooms to fit. `Pad` tracks
  controllers by index; menus accept any controller.
- Table markers: `updateTableMarkers()` (from `updateAttention()`) keeps
  one marker per occupied dine-in table: `guestNeed(g)` ranks check >
  dessert > order > deliver (ready at the pass or on any tray) > waiting;
  the marker shows the top need, a count, and a ring for the lowest
  patience (or the dessert window). Per-guest `attn` bubbles and patience
  bars are only for bar guests now; order tickets sit at `tableSpot(g)`.
  `showLegend()` is the pause menu's key.
- Reservations (`src/game/reservations.js`): `GuestGen.bookReservations()`
  marks some scheduled parties with `reservation` ({ name, booked, size,
  noShow, late }); `dayConfig().reservations` (0 before day 4, 1/2/3 by
  day, + restaurant and theme `reservationBonus`, 0 with `noReservations`).
  `initReservations()` copies them to `this.reservations` and drops no-show
  parties from the schedule. `tickReservations()` holds the snuggest empty
  table `RES_HOLD_LEAD_S` (25) before the booking (`heldTables`, a RESERVED
  card), and frees it `RES_NO_SHOW_S` (40) after for a no-show.
  `findFreeTableFrom()` skips held tables unless the party owns the hold;
  `tableForParty()` gives a booked party its table even past the cap.
  `assignWaitingSpots()` puts arrived bookings ahead of walk-ins; they
  drain patience `RES_WAIT_DRAIN` (1.5×). Seated within `RES_ON_TIME_S`
  (15) of arriving: tip × 1.15, else × 0.85. `hostOrder()` = the party the
  player picked at the host stand (`chooseNextParty()`, an Overlay; +20%
  patience to the line, 20 s cooldown) > bookings > first come. BOOKINGS
  panel: `setupBook()` / `layoutBook()` / `updateBook()` under the ≡ button.
- Specials and seasons: themes carry `special` lists; `SEASONAL_ITEMS`
  (calendar.js) join the menu on their theme day if painted.
  `pickSpecial()` takes the theme's first available item, else from day 6
  a seeded chef's pick among the mains; `GuestGen` steers `specialShare`
  (35%) of orders to it. Counters `specialsSold`, `tipsEarned`,
  `wrongServed` feed the week goals `specials`, `tips`, `noWrong` (atMost)
  and `reservations`. `NOTES` holds the owner's story by week, then
  `LATER_NOTES` rotate.
- Staff quirks (`QUIRKS`, staff.js; 60% of candidates): `runnerTuning()`
  applies weekend / tidy speed, steady fatigue, tidy mops; Game applies
  night owl in `walkActorTo()`, clumsy drops (6%, `remakeDish()`), chatty
  (+10% table patience on delivery). Clumsy is $4 a day cheaper.
- Takeout (`src/game/takeout.js`, restaurants with `takeout: true`, the
  truck): `GuestGen` makes `takeoutShare` of parties takeout (1-2 guests,
  one dish, no drink / dessert / allergies / requests / personalities).
  `joinTakeout()` puts them in `takeoutLine` (state `takeout_line`, spots
  south of `plan.kitchen`, `LINE_MAX` 7; the rest wait in `takeoutWaiting`).
  The `window` candidate takes the front order (`ordered_food`,
  `startCookPrep()`, a pickup spot beside the window) and hands over tray
  items (`handTakeout()` → `payCheck()`); runners walk to `g.pickupSpot`.
- Keys: `setupInput()` reads `keyBindings()` into `this.keys` and binds
  interact / pause / legend / zoom from it; `this.wasd` maps W/A/S/D/E
  to the bound keys, so `moveInput()` is unchanged. `promptButton()` names
  the bound key.
- Story (`data/story.js`): `newWeek(n)` sets `story: storyForWeek(n)`
  (weeks 3, 5, 7, 9, 11, then odd weeks from `LATER`). The Shop asks
  (`askStory()`, an Overlay with `kind: 'story'`, no Esc) when
  `needsChoice(c)`; `makeChoice()` applies money / morale / `raise` (added
  to `wageFor()`) and records `c.week.choice`. `storyDay(c, day)` merges the
  option's `week` and `days[weekday]`: `cfg` into `dayConfig()`
  (partyMult/shiftMult multiply, others replace), `mods` into `modsFor()`,
  `pay` and `stars` in `showDayResults()` (`finishDay(…, { bonusStars })`),
  `note` as a start-of-shift banner.
- Phone (`src/game/phone.js`): `initPhone()` plans 2-3 `phoneRings` (career,
  day ≥ 6, not `noReservations`, a host stand); `tickPhone()` rings
  (`ringing`, ☎ or `service/phone`, `Sfx 'phone'`) for `RING_S` (12 s). While
  ringing, `phoneCandidate()` replaces the host-stand candidate;
  `answerPhone()` builds a party with `makePhoneParty()` (a small
  `generateDay()`), books it 50-90 s ahead, pushes it into `schedule` and
  `reservations`. Counts `phoneBooked` / `phoneMissed`.
- Seasons: `seasonFor(date)` → `dayCfg.season`; `SEASONAL_ITEMS` maps dishes to
  a theme id or a season id; Game adds painted ones matching either.
  `pickSpecial()` prefers in-season mains. `holidayFor()` covers Lunar New
  Year (`LUNAR_NEW_YEAR` table, first three days). `themeForDay()`:
  `isRestaurantWeek(week)` (weeks 4, 10, 16…) takes Mon-Thu, summer
  Thursdays are `patio`.
- Buffet (`src/game/buffet.js`, restaurants with `buffet: true` and
  `stations`): `initBuffet()` (right after `this.solids` is built) makes
  stations solid and resolves each station's dish (`item`, else a
  `fallbacks` entry on the menu); `drawBuffet()` draws them.
  `deliverDrinkStage()` sends a dine-in guest to `goToBuffet()` (states
  `buffet_trip` → `at_buffet` if the station is empty, in
  `PATIENCE_STATES` → `eating`); `backFromBuffet()` eats, then seconds
  (`SECONDS_CHANCE`, leaves the plate in `buffetPlates`) or `askForCheck()`.
  `tickBuffet()` cooks a pan for any station at `STATION_LOW`
  (`readyPans`); the kitchen candidate becomes `panCandidate()`;
  `stationCandidates()` restock (`restockStation()`); runners use
  `dispatchRunnerToPan()`. Plates: `clearTablePlates()` from
  `handleTableInteraction()` and `plateCandidates()`; `PLATE_TIP` in
  `payCheck()`; `g.buffet` bills `restaurant.buffetPrice`. Restaurant
  `mods.tableBonus` adds to `maxActiveTables`.
- Franchise (`data/franchise.js`): `franchiseOpen(c)` when every restaurant
  without `afterFranchise` (the ballpark) is unlocked; `c.franchise = { managers: { id: { name, skill } }, ledger }`.
  `hireGM()`, `trainGM()`; `runFranchiseDay(c, day)` in
  `showDayResults()` (after `finishDay()`) pays each managed restaurant
  you weren't in. `c.prestige` 0-5 → `prestigeMods()` in `dayConfig()`
  (parties, patience) and `modsFor()` (tips).
- Late night (`src/game/latenight.js`): `dayConfig()` sets `lateNight` (day ≥
  8, restaurants with `lateNight: true`, Fri/Sat or date / valentine /
  holidays themes; +`LATE_EXTRA_S` 30 s) and `lateShare` (`LATE_SHARE`
  0.22). `arrivalTimes()` adds a third peak; parties from `LATE_FROM`
  (0.84 of the arrivals) get `def.late` (bar ≥ 45%, dates 50%, no families,
  patience × `LATE_PATIENCE`, tips × `LATE_TIP` in `payCheck()`).
  `tickLateNight()` announces it and fades in `nightShade`. Closing:
  `checkShiftEnd()` calls `startClosing()` when `shouldClose()` (career, day
  ≥ 3): `closing.tasks` (chairs on six tables via `tableChairs`, three mop
  spots, the drawer at the host stand) as `closingCandidates()` plus
  `lockup` at the door; `CLOSE_TASK_PAY` 4, `CLOSE_ALL_BONUS` 20,
  `CLOSE_S` 45, `CLOSE_MORALE` 3 (applied in `showDayResults()`).
- Delivery (`src/game/delivery.js`, restaurants with `delivery: true`, career
  day ≥ 10): `initDelivery()` plans 2-4 `deliveryPlan` times (by day and
  `career.deliveryRating`); `newDelivery()` makes `{ no, items, want, ready,
  status, eta }` and cooks each dish after `PREP_MS`. Packing happens at
  `deliveryTile` (`besideTile()` of the pass, so it never shares the food
  pickup's tile): `openPacking()` (Overlay `kind: 'packing'`) →
  `sealBag()` puts `{ type: 'bag', order }` on the tray. `sendCourier()`
  walks a courier (`makeStaffActor`, kept in `this.couriers`, which
  `updateActors()` steps) to `courierSpot()`; `handOverBag()` pays
  `APP_CUT` 0.85 of the dishes and rates; `COURIER_WAIT_S` 25 then
  `courierGivesUp()`. `deliveryDay()` moves the rating before the save.
- Mixing (`src/game/mixing.js`, `data/drinks.js`): `mixTile` =
  `besideTile(plan.bar)`; `mixCandidates()` offers the first
  `readyDrinks` entry with a recipe; `openMix()` (Overlay `kind: 'mix'`:
  six ingredients, three methods, peek) → `finishMix()` takes it out of
  `readyDrinks` for `MIX_MS` (3 s), then puts it back with
  `guest.mixQuality`; `mixTip(g)` in `payCheck()`. Times made per drink in
  `localStorage['waiting-game.recipes']` (`RECIPE_SHOWN` 2).
- Ballpark (`src/game/ballpark.js`, restaurants with `stands`): `cfg.innings`
  makes `arrivalTimes()` cluster at the breaks; `initBallpark()` resolves
  `hawkItems` (with fallbacks), draws bleachers and fans (`drawStands()`,
  static sit sprites), the hawker cart at `hawkCart` and the scoreboard.
  `tickBallpark()`: inning changes (`BREAK_S` 10, the 7th's `stretch()`),
  random runs, `fanWants()` every 3-6 s while play is on, `WANT_S` 18.
  `ballparkCandidates()`: `hawk` (`loadHawkTray()`, `{ type: 'hawk' }`
  entries) and one `fan` per raised hand (`sellToFan()`: price ×
  (1 + `HAWK_TIP` × time left)). `closeBallpark()` at last call.
- Story follow-ups (`data/story.js`, `src/game/storyguests.js`): options can
  have `visit` ({ guest, day, vip }), `next` ({ weeks, story, if, else }),
  `flag`, `standing` ({ day, weeks, pay, cfg, visit, note }). `storyDay()`
  returns `visit` (also from `c.standing`); `dayConfig()` passes it as
  `storyGuest`; `GuestGen` adds `storyParty()`. In Game:
  `storyGuestArrives()` (announce), `storyGuestTag()` (table prompt),
  `storyGuestLeaves()` in `payCheck()` / `guestLeavesAngry()` →
  `rememberGuest()` (`c.guestMemory`), `VIP_TIP` 2. `makeChoice()` queues
  `next` in `c.storyQueue` (never two in one week); `newWeek(n, c)` →
  `storyForWeek(n, c)` resolves `if` with `storyCondition()`.
- Coffee shop (`src/game/campers.js`, restaurants with `campers`): the
  counter is the takeout window (`takeoutItems` in `dayConfig()`, labels
  read COUNTER). `GuestGen` makes `camperShare` of table parties solo
  campers (`def.camper`); `serveFood()` stretches their meal ×`CAMPER_STAY`
  and sets `g.eatingSince`; `camperCandidates()` (key `camper`) is
  actionable after `CAMPER_NUDGE_S` and calls `finishCourse()` with
  `g.nudged` (no upsell); `camperTip()` 0.85. Drinks with no station cook at
  `dessert` (`startCookPrep()`).
- Pizza oven (`src/game/oven.js`, restaurants with `oven` and `ovenItems`):
  `startCookPrep()` asks `ovenTakes(order)` first; the oven tile is
  `k.x + 3` (a separate tile from the pass and the takeout spots, because
  `computeTarget()` takes the first candidate on a shared tile).
  `OVEN_SLOTS` 4, `BAKE_S` 6, `READY_S` 8; pulled in the first half
  `GOLDEN_TIP` 1.1; unpulled → burnt (−15% patience, `pizzaRemade`, cooked
  again, the chef pulls it at the end of its window, `DARK_TIP` 0.9).
  `ovenStats` → the day card.
- Wine pairing (`src/game/pairing.js`, restaurants with `pairing`):
  `handleTableInteraction()` collects `pairList`; the card chain is
  allergies → `promptUsual(…, then)` → `offerPairing()`, one Overlay
  (`kind: 'pairing'`, `dish`) per main with a `PAIRINGS` entry.
  `pourPairing()` sets `g.wineCharge` (added in `payCheck()` via
  `pairingBill()`) and `g.pairTip` (`PAIR_TIP` 1.15 / `MISPAIR_TIP` 0.95).
- Weather (`data/weather.js`, `src/game/weather.js`): `dayConfig()` picks
  `careerWeather(day, season)` (day 1 clear) and `dailyConfig()`
  `weatherFor(date)`; `cfg` (or `outdoor` for `outdoor` restaurants)
  scales parties and shift length; `exposed` restaurants (the tiki bar) get
  their own storm numbers, `offSeason[season]` scales parties. Game applies
  `mods` / `outdoorMods` after the theme's. `initWeather()` /
  `tickWeather()`: UI-camera tint, particles (`wx_rain` / `wx_snow`, only
  with `Settings.motion()`), lightning + `Sfx 'thunder'`; indoors with
  `puddles`, a wet patch every `PUDDLE_EVERY_S` (max `PUDDLE_MAX`),
  waiting guests drain ×`puddleDrain()`; `puddleCandidates()` mop it for
  `PUDDLE_PAY`. `deliveryBonus` adds orders; the Shop shows the forecast.
- Sunset (`src/game/sunset.js`, restaurants with `sunset`): from
  `SUNSET_FROM` to `SUNSET_TO` of the shift (not in rain or storm) checks
  tip ×`SUNSET_TIP` (`sunsetTip()` in `payCheck()`), `sunsetTips` → the
  day card.
- Scenarios (`data/scenarios.js`, `scenes/Scenarios.js`): mode
  `'scenario'` with `data.scenario`. Game uses `scenarioConfig(sc)` as
  `dayCfg` (restaurant `cfg` fills what the scenario leaves out),
  `scenarioMods(sc)` (`DAILY_MODS` + `sc.mods`), seeds `generateDay()` and
  `planShiftEvents()` from `scenarioSeed(sc)`. `scenarioStat()` reads the
  goal off the scene (`STATS`); `showScenarioResults()` → `medalFor()`,
  `saveScenarioResult()` (`waiting-game.scenarios`), achievements `medal`
  and `allScenarios`. The HUD shows the goal against gold.
- Effects: `loadFx()` skips textures already loading (`FX_PENDING`), so a
  quick restart can't add one twice; `playFx()` makes a missing anim.
- Holidays: `holidayFor()` also returns `stpatricks`, `cincodemayo`,
  `fourth`, `thanksgiving` (`thanksgivingDay(year)`) and `diwali` (`DIWALI`
  table, main day + 1). Themes can set `barShare`.
- Overlay: a card with more buttons than fit shrinks them, then uses two
  columns (spatial focus).
- Daily leaderboard: `Leaderboard.enabled()` needs `LEADERBOARD_URL` and
  `Settings.leaderOptIn` with a `leaderName`. `startDailyBoard()` posts (or
  only reads) when the daily card first shows, then redraws the card with
  `dailyBoardLines()`. Settings → Daily leaderboard (`openLeaderboardSettings()`
  in Menu) uses `window.prompt` for the name.
- Accessibility: `Settings.textScale()` (Larger text: `pixelText()`, Overlay
  text, `hudFontSize()`), `Settings.motion()` (Reduced motion: `playFx()`
  keeps only `*Pickup` effects, no camera shake, no pulsing markers or
  shaking phone, no logo bob / backdrop pan, fade-in title). Menu sub-cards
  (`openAccessibility()`, `openLeaderboardSettings()`) are reopened through
  `scene.restart({ open })`, since a restart drops the scene's timers.
- Controller buttons: `padBindings()` (`interact`, `pause`, `legend`,
  `zoomIn`, `zoomOut`; defaults a, start, y, rb, lb) read into
  `this.padKeys`; `promptButton()` and the title footer use
  `Pad.glyph()`. Controls rebinds them (`arm('pad', id)`, `Pad.anyPressed()`).
- Bussers and manager: `spawnBussers()` / `updateBussers()` (clear dirty
  tables, mop spills if `mops`, wander `diningTiles()`); runners only bus
  when no busser is on shift. `spawnManager()` / `updateManager()`: comps a
  `wrongDish` (tip × 0.5 instead of 0), greets the critic (`greeted`: +½ on
  the review), apologises at the least patient table (< 40%, once per 30 s,
  +30% patience). Staff have a `role` (`runner` | `busser`); positions per
  role come from the `runners` / `bussers` upgrades; `manager` is a
  one-level upgrade with a daily wage in `endOfDay()`. New cast `Busser`
  and `Manager` (fallback looks Sam and Ms_Laurent, with name badges).
- Shop icons: upgrade cards use `ui/upgrade-<id>` (and staff cards the
  `runners` / `bussers` one for their role), else the upgrade's emoji.
  `showMopBucket(spill)` flashes `service/mop-bucket` whenever a spill is
  mopped (waiter or busser). Spills from top / bottom seats land on the
  floor beside the chair (outer side), not under it.
- Upgrades `dessertcase`, `training`, `music` → `mods.upsellBonus`,
  `mistakeMult`, `eatMult` (also in `FREE_MODS`/`DAILY_MODS`).

**Patience resets on every table visit.** `handleTableInteraction()` sets
`g.patience = g.maxPatience` for every guest at the table before doing
anything else, whether or not there was an order to take or an item to hand
over — checking in *is* the service, so simply walking over buys the table
more time. Only that one table is affected. Note this makes attentiveness,
not raw speed, the thing the patience system actually rewards: a table you
keep visiting will never time out.

`guestAdjacent()` only matches guests at non-bar tables — guests seated at
the bar are excluded entirely and served by the bartender instead, never by
the player (see "Bartender NPC"), so the player cannot reset a bar guest's
patience either.

**The tray** (`this.carrying`): an array of `{ type: 'drink'|'food'|'dirty_dish',
item, guest }`, capped at `CARRY_CAP` (4) total items of any mix. Ordering
just enqueues — `readyDrinks`/`readyFood` — it never touches the tray
directly. Picking up at the bar/kitchen marker drains up to the tray's
remaining room from the matching queue (`Array.splice(0, room)`), so the
player can grab several guests' items in one trip instead of one at a time.
Delivery matches tray entries to guests by `type` + `guest` reference
(`Array.findIndex`), so several items can be handed out to one table in one
visit too. Food runners and the bartender drain the *same* shared queues in
the background (see below) — whichever caller (player or NPC) calls
`shift()`/`splice()` first simply claims the entry; there is no separate
conflict handling needed since JS is single-threaded.

### Bartender NPC

The bartender's appearance and badge come from the bartender-role entry in
`npcDefs` (default: the `Bartender` cast member, "BARTENDER" badge — see "Staff as
data" below), posted at `plan.bar`, with two independent jobs:

1. **Dine-in drink pickup** — the "kitchen for drinks". Taking a dine-in
   guest's drink order pushes `{ guest, item }` onto `this.readyDrinks`
   immediately (no prep delay); the player picks up at `plan.bar`, same
   tray/`CARRY_CAP` rules as the kitchen. `plan.bar` is a fixed *location*,
   so this works whether or not the bartender happens to be standing there
   (see job 2). The "DRINK PICKUP" stand-in label is deliberately not
   attached to the bartender for that reason — it marks the spot, while the
   `badge` follows the NPC.
2. **Table service for bar-seated guests** — `updateBartender()` dispatches
   the bartender **on foot**, one guest at a time, whenever it's `idle`:

   `idle` → `serving` (walk out to the guest's seat, take the order) →
   `pouring` (walk back behind the bar, ~0.9s to pour) → `delivering` (walk
   back out, `finalizeGuestVisit()`) → `returning` (walk to post) → `idle`.

   Same dispatch shape as `updateFoodRunners()`, and it reuses
   `walkActorTo()` like every other walking NPC. The guest's state is
   re-checked at every leg, so someone who left angry mid-service is
   dropped cleanly and the bartender returns to its post rather than
   getting stuck. It never touches `readyDrinks`/`carrying` — bar guests
   are served entirely off-queue.

   `updateBartender()` deliberately also picks up guests already in
   `ordered_drink`, not just `seated`: if a service chain bails partway
   (guest gone, path failed), the next tick retries them instead of
   leaving that guest stranded with an order taken and nobody coming back.

`finalizeGuestVisit()` is the shared leave finale (`served` count, walk to
the door), reached only through `payCheck()` — the waiter's check at a table,
or the bartender settling a bar tab after `serveBarDrink()` + `DRINK_MS` of
sipping. It deliberately does **not** touch `this.carrying`/the queues, so
finishing one guest can never clobber items in flight for someone else.
When a guest leaves *angry*, `dropOrdersFor()` scraps their drinks/dishes
at the bar, the pass and on the tray, so nothing for a ghost clogs the tray.

The bar counter and any bar-area dining tables are regular `tables` entries
flagged `isBar: true`, which auto-derive seats the same way every other table
does. `findFreeTableForGroup()` (host's regular seating pool) excludes
`isBar` tables; `findFreeBarTableForGroup()` is the mirror image, used only by
`prefersBar` parties. Bar parties that arrive when the bar is full queue in
`barWaitingGroups` (mirroring `waitingGroups`/`reflowWaitingQueue`, but
simpler — no bench/queue-line logic, just a handful of holding tiles near
`plan.bar` from `barWaitingSpots()`) and are retried each tick by
`updateBarWaiting()`.

### Kitchen: 5 stations, cooks, food runners, bussing

In the default restaurant the grill, fryer and sauté are two-burner stoves
on the back line (cooks stand in front, facing them); salad works at the
butcher block and pastry at the display case on the prep island. Food leaves
through **the pass** — a counter with a sneeze guard set in the kitchen's
south wall — which is `plan.kitchen`, the food pickup point the waiter uses
from the dining side. Runners use the kitchen door beside it; the dish
return (`plan.dish`, a plate stack) is just inside that door.
Each `npcDefs` entry with `kind: 'cook'` carries a `stationKey` mapping it to
a `plan.stations.<key>` position (row 2, under the station's first appliance
tile) plus a character + badge — see "Staff as data" below for where
`npcDefs` comes from. `spawnCooks()` places one static sprite+badge per
station, no AI, same model as the bartender for dine-in drinks.

**Order flow**: taking a food order (step 3 of whole-table handling, above)
calls `startCookPrep(g, food)`, which looks up the item's station via
`this.menuById.get(food)?.station` (falls back to `'grill'`) and, after a
prep delay, pushes `{ guest, item, stationPost }` onto `this.readyFood`.
From there, **either** the player
(facing `plan.kitchen`, tray-capped multi-pickup) **or** a food runner can
claim and deliver it — see "Food runners" below. State is re-checked at
every async boundary (prep complete, delivery) so a guest who left angry
mid-flight is dropped cleanly instead of crashing.

**Food runners** (two `npcDefs` entries with `kind: 'runner'` and `slot` 0/1,
posts at `plan.runnerPosts`; only `mods.runners` of them are spawned — none
at the start of a career, both in Free Shift) are
the only kitchen NPCs that walk — they reuse `walkActorTo()` exactly like
the host does — and have two jobs, checked in priority order each tick for
every idle runner (`updateFoodRunners()`):
1. **Deliver ready food** (`dispatchRunnerToFood`) — walk to the station,
   then the guest's seat, then `serveFood()`. Guest-state guarded at
   both legs, same pattern as `updateBartender()`.
2. **Bus a dirty table** (`dispatchRunnerToBus`), only when there's no food
   waiting — walk to any tile in the table's seat ring, then to `plan.dish`,
   +2 score. Claims the table via `clearTableDirty()` immediately on pickup,
   same call the player's own bussing uses, so there's no double-claim.

**Bussing**: `removeGuestSprite()` — the shared cleanup both `finalizeGuestVisit()`
and `guestLeavesAngry()` funnel into once a guest's sprite reaches the door —
marks a table dirty (`markTableDirty()`, a small stack-of-plates icon,
kitchen frame 354) once `tableIsEmpty()` is true for it, i.e. the whole
party is gone. Dirty tables are excluded from `findFreeTableFrom()`
regardless of guest occupancy (so neither the host nor `prefersBar` seating
will use one) and count as "active" in `activeTableCount()` even with zero
guests, keeping the 3-table cap meaningful until bussed. The player picks up
a dirty dish (tray-capped) by facing any tile of the table's footprint
(`tableAt()`) and drops it off at `plan.dish` for +2 score per dish — but a
food runner may beat them to it (above). Applies to bar tables too — the
bartender handles drinks, not cleaning.

### Pickup labels

`spawnBartender()`/`spawnPickupLabels()` add text badges ("DRINK PICKUP"
below the bartender, "FOOD PICKUP" over `plan.kitchen`) that double as
counters. The pass itself is a sprite (`kitchen/serving-pass`) with a plate
marker (`kitchen/pickup-plate`) at the pickup tile.

### Host NPC

`spawnHost()` places a staff character on a walkable tile beside the host
stand, using the host-role entry in `npcDefs` for appearance + badge
(default: the `Host` cast member, "HOST" — see "Staff as data" below).
`updateHost()` runs a four-state machine each frame:

`idle` → `fetching` (walk to the head of the queue) → `escorting` (lead the
party to the table, guests peeling off to their seats 120 ms apart) →
`returning` (walk back to the post) → `idle`.

A new escort only starts from `idle`, so a party is never handed off mid-walk.
`releaseParty()` puts a party back at the front of the queue if an escort
cannot complete. Without a `host` marker the game falls back to legacy direct
seating.

### Waiting queue

`waitingSpots()` builds an ordered list of places to wait, cached for the shift:

1. **Queue line** — the longest open run out from the host stand. Runs through
   a chokepoint are rejected (`isChokepoint()` tests whether blocking a tile
   would cut the floor in two), so the line never forms across a doorway.
2. **Bench seats** — the walkable tile in front of each `benches` entry. Guests
   there use the `_sit` pose.

`reflowWaitingQueue()` re-walks everyone to their current position whenever a
party arrives or leaves, so the line closes up.

### Tables and seats

Tables are `{ x, y, w, h, seats?, chair?, isBar? }` (w/h default to 1).
Every footprint tile is solid. `seats` picks where seats are
(`tableSeats()` in `catalog.js`, shared by the game and the editor):

- `'sides'` — left and right. 1×1 = 2 seats, 1×2 = 4.
- `'ends'` — above and below. 2×1 or 2×2 = 4 seats.
- `'all'` (default when absent) — the whole ring. 2×2 = 8 seats.
- `'left'` / `'right'` — one side only (the bar counter: guests on the west
  side, the bartender's lane on the east).

Every guest faces their table (`SEAT_FACING`, `Game.poseSeated()`):

- **left / right** seats: the side sit (`SIT_FRAMES`).
- **top** seats (above the table, facing the viewer): the front sit
  (`_sitf`), dropped `SIT_DROP_TOP` px and **cropped** (`setCrop`) at the
  tabletop's far edge + `TABLE_EDGE`, because table tiles are on depth 1,
  under every character — the crop is what puts the guest *behind* the
  table. `unposeSeated()` clears the crop when they stand up.
- **bottom** seats (on the table's legs row, back to the viewer): the idle
  "up" frame, dropped `SIT_DROP_BOTTOM` px, with the chair back drawn just
  *in front of* them (depth + 0.0005) over their legs.

Tables with seats above *and* below should be **two tiles deep**: on a
one-deep table the near guest's head and "!" land on the far guest's face.

Chairs are sprites, not grid tiles: `chairPieces()` in `catalog.js` (shared
by `Game.renderSeatChairs()` and the editor's `renderChairs()`) returns the
pieces for a seat and facing from `CHAIRS` (`chair` = honey wood: side
chairs `kitchen` 648/664 and 212/228, front view `generic` 178 back over 194
seat; `light` = the old pale side chairs; `stool` = one-tile round stool;
`chair: 'none'` skips them). Side chairs are drawn `CHAIR_DROP` px low
because their seat surface is in the upper tile; the front-view chair's
seat sits under a top guest's hips; seen from behind, the same back panel
(178) is drawn over the guest with the seat's legs lined up under it.
Waiting-bench spots get a chair facing away from the bench. Plates and
drinks go on the table in front of each guest (`showPlate()`), further onto
the table for top seats so the guest's chest doesn't hide them.

`findFreeTableForGroup()` prefers a still-empty table whose capacity fits the
party most snugly, so a couple does not take the six-top while a large party
waits.

**Serving a seated guest** (`walkStaffToGuest()`): staff stand *across* the
table or counter when that tile is free floor — that's how the bartender
serves from behind the bar — otherwise beside the guest (`approachTile()`).
Cooks face their station (`facingToward()`: the solid tile next to them).

### NPC movement: per-frame path following

`walkActorTo(actor, x, y, onArrive, msPerTile, { approach })` BFS-paths and
stores `actor.walk = { nodes, i, speed, onArrive }`; `updateActors(dt)`
advances every walker each frame at constant speed (the old tween-per-tile
chain hitched a frame at every tile), turns the idle-sheet pose to the
dominant axis (`faceActor()`), adds a 3px step-hop via the sprite's originY
(preset characters also play directional walk cycles), re-y-sorts, and carries
the badge / patience bar / order bubble / "!" along (`syncAttachments()`).
That last part fixes guests' patience bars being left behind when the
waiting queue re-flowed.

Re-targeting mid-walk is normal (the queue re-flows, the host grabs a party):
a new call simply **replaces** `actor.walk`, dropping the old `onArrive`.
`onArrive` runs after `actor.walk` is cleared, so it can start the next leg.
Unreachable goals keep the old teleport-and-arrive fallback.

`{ approach: true }` (host leading a party, runners delivering/bussing,
bartender serving) swaps the goal for `approachTile()` — the walkable,
non-seat tile beside the target with the shortest walk — so staff stop next
to a guest instead of standing on them. The host claims the party's seats
*before* picking that spot, so it never lands on a chair someone's heading for.

### Waiter movement: free, not tile hops

The waiter moves by velocity (`WAITER_SPEED` 300 px/s), keys combined into
diagonals or the analog stick (`MobileControls.moveVector`). The old code
tweened one tile per keypress-tick and stopped the run animation at the end
of each tile, so it stalled ~50 ms every tile and only ever showed run frames
0-1. Now `moveWaiterBy()` moves per axis against a feet box (`WAITER_BOX`,
`waiterBlockedAt()`), so walls slide; a mostly-straight push blocked by a
corner is nudged up to `CORNER_ASSIST` px sideways, which is what makes the
one-tile doorways easy. `waiter.tileX/tileY` are derived from position each
frame. Facing follows the dominant axis with hysteresis so diagonals don't
flicker.

### Interaction: reach, not "face the exact tile"

`interactionCandidates()` lists everything actionable as `{ key, tiles,
label, actionable, run }` (kitchen/bar pickup, dish return, host stand, dirty
tables, and dine-in tables — a table's tiles include its guests' seats).
`computeTarget()` picks the best one within `REACH` (1.6 tiles, so diagonal
neighbours count), weighting distance, facing, and whether it would actually
do something. `updateTarget()` outlines it and shows the label above the
waiter ("E  Take 3 orders"); `interact()` runs the same candidate, so the
prompt can't promise something E won't do. `previewTable()` mirrors
`handleTableInteraction()`'s counts without mutating anything.

### Restarting the scene

Phaser reuses the scene object, so `create()` first resets `ready`,
`shiftActive` and the per-map caches (`_waitingSpots`, `_barWaitingSpots`,
`_chokepoints`). The shutdown handler is registered with `once`, and must not
destroy `this.input.keyboard` — doing that is what crashed the second shift.

## Guest & Staff Custom Appearances

The catalog (skin tones, eyes, 12 outfits × 6 colours, 9 hairstyles × 7
colours, 10 accessories) is this game's own. It replaced a copy of a
commercial character generator's catalog; appearances saved with those ids
still load: `findVariant()` falls back to `legacyVariant()`, which wraps
numbered styles and colours onto the new ones and maps old accessories to
the nearest match. Saved variant IDs resolve through `characterGenerator.js`. Each original
layer atlas has up to 24 variants, one per row. The eight 48×96 columns are
right, up, left and down idle, then the four seated poses in the same order.
Body, eyes, outfit, hairstyle and accessory are baked in that order.
Boot loads pages referenced by the current roster. The picker loads additional
pages on demand and shares textures across variants on a page.

## Staff as data (Host / Bartender / Cooks / Food Runners)

The host, bartender, five cooks, and two food runners used to be hardcoded
consts in `Game.js` (`HOST_CHARACTER`, `BARTENDER_CHARACTER`,
`COOK_STATIONS`, `FOOD_RUNNER_CHARACTERS`) with no editor UI. They're now
data, following the same "default data as data, not code" philosophy as the
default menu:

- `DEFAULT_NPCS` (`data/defaults.js`) is an array of
  `{ id, kind: 'host'|'bartender'|'cook'|'runner', stationKey?, slot?,
  badge, appearance }`. `stationKey` (cooks only) is one of `STATION_KEYS`;
  `slot` (runners only) is `0`/`1`. `appearance` is the exact same
  `{mode, charName|custom}` shape guests use.
- `Storage.loadNPCs()`/`saveNPCs()` mirror `loadGuests`/`saveGuests` — a
  fourth `loadX`/`saveX` pair under `waiting-game.npcs`.
- `Game.create()` sets `this.npcDefs = Storage.loadNPCs() || DEFAULT_NPCS`.
  `findNpc(pred)` looks up a role in `npcDefs`, falling back to the matching
  entry in `DEFAULT_NPCS` if a saved/imported set is missing it — staff
  drive core gameplay actors, so a missing role shouldn't silently break
  spawning the way a missing *guest* harmlessly would. `spawnHost`/
  `spawnBartender` look up by `kind`; `spawnCooks` iterates `STATION_KEYS`
  and looks up by `stationKey`; `spawnFoodRunners` iterates `[0, 1]` and
  looks up by `slot` — all more robust than positional array indexing if a
  user imports a reordered NPC file.
- The **Staff** tab in `GuestEditor.js` (the Guests & Staff Editor) edits
  this roster: badge text (a plain input) and appearance (the same
  Presets/Custom picker guests use). Unlike guests, there's no Add/Delete —
  the roster is a fixed set of floor-plan-bound slots, not a free list.
- `Boot.js`'s `currentRosterAppearances()` scans both
  `Storage.loadGuests() || DEFAULT_GUESTS` and
  `Storage.loadNPCs() || DEFAULT_NPCS` for `mode: 'custom'` appearances, so
  a custom-appearance staff member's generator-layer files get preloaded
  exactly like a custom guest's do.

## Menu Editor & Allergies

Menu items are no longer hardcoded in `catalog.js` — `game-assets/default-menu.json`
is the shipped default list, in the exact same shape Export Menu produces and
Import Menu accepts, so "the defaults" and "a user's custom menu" are the same
kind of file. Loaded via `src/data/menu.js`:
`loadMenuItems()` = `Storage.loadMenu()` (the user's saved/edited menu) or,
falling back, `loadDefaultMenuItems()` (fetches + caches the JSON file, same
pattern as `loadAssetIndex()`). `Boot.js` warms this cache once at boot so
every scene's `loadMenuItems()` call resolves instantly afterward.
`Storage.loadMenu`/`saveMenu` is the third `loadX`/`saveX` pair, alongside
guests and the floor plan.

Item shape: `{ id, name, category: 'drink'|'food', sheet, frame,
tint: number|null, station: string|null, allergens: string[] }`. `sheet`/
`frame` can point at **any** indexed sheet, not just `kitchen` — the Menu
Editor's sprite picker reuses `Palette`/`assetIndex.js` exactly like the
Floor Plan Editor's palette (sheet ◀▶ + non-empty-frame grid), just without
the painting tools. `station` (food items only) is one of the shared
`STATION_KEYS` (now in `catalog.js`; the Floor Plan Editor's Station tool
imports the same constant instead of keeping its own copy).

`Game.js` resolves everything through `this.menuById` (a `Map` built from
`loadMenuItems()` in `create()`, which is `async` now for this reason):
`showOrderBubble()` reads `item.sheet`/`item.frame`/`item.tint` instead of
hardcoded `'kitchen'` + the old `MENU_FRAMES`/`MENU_TINTS` dicts,
`startCookPrep()` reads `item.station` instead of `STATION_FOR_FOOD`, and the
carry-tray label text reads `item.name` instead of `MENU_LABELS` (with a
`'Dirty Dish'` special case, since that tray entry is synthetic, never a real
menu item). `Game.ensureMenuSheets()` loads any sheet a menu item references
that Boot didn't preload — same on-demand pattern as `ensurePlanSheets()`.

`ALLERGENS` (`catalog.js`) is a fixed 8-item vocabulary — Dairy, Egg, Fish,
Gluten, Nuts, Shellfish, Soy, Other — shared by menu items (Menu Editor) and
guests (the Guests & Staff Editor's Allergies checklist, `guest.allergies: string[]`).
Guest allergies **matter now**. When the waiter takes a food order whose
dish contains something that guest is allergic to (`allergyClash()`), that
dish is held back and `promptAllergies()` pauses the game with a choice:
suggest a safe dish (swapped in, guest says thanks, +$3 tip) or send it as
ordered (they eat it, react, and leave unhappy: −$15, counts as unhappy and
as an incident on the day report). Career guests get allergies from
`GuestGen` (only allergens something on the menu contains); Free Shift uses
the roster's own `allergies`.

Items also have a **`price`** (dollars; Menu Editor field, defaults by
category when missing) — the bill part of a check.

## Key Design Decisions

- **48x48 tile size** throughout (assets have 16/32/48 variants; 48 chosen for visibility).
- **Visual palette** approach: users pick tiles/frames directly from spritesheets in the editors,
  no hand-mapped frame indices needed.
- **Export/Import JSON** for sharing floor plans, guest rosters, and menus (no backend, no localStorage dependency for sharing).
- **Default data as data, not code**: the default menu ships as
  `game-assets/default-menu.json` rather than a hardcoded JS array, so it's
  hand-editable and exactly what Export/Import already round-trip. Staff
  (`DEFAULT_NPCS`) followed the same move — see "Staff as data" above.
- **A `setTexture()`-then-`setDisplaySize()` gotcha**: an `Image` created
  against a placeholder texture (e.g. the 1x1 `__pixel`) and immediately
  `setDisplaySize()`'d, then later switched to a real texture via
  `setTexture()`, keeps its *old* scale — `setTexture()` resets the frame's
  base width/height but not `scaleX`/`scaleY`, so the display size balloons
  to the old scale times the new frame's real size. Hit this in both editor
  preview images (`GuestEditor.setPreviewTexture()`,
  `MenuEditor.setPreviewTexture()`) — it was invisible before because other
  panels visually covered the oversized image; a layout change that
  isolates the form panel (the narrow single-column mode) exposed it. Any
  new preview-style image needs the same "re-call `setDisplaySize()` after
  every `setTexture()`" treatment.
- **BFS pathfinding** for guest AI (walk from door to waiting area, then to seat).
- **Seat auto-derivation**: seats are the walkable tiles around a table's footprint; no manual seat placement needed.
- **Host stand flow**: parties queue in the waiting area and an autonomous host NPC walks them to a table.
- **Default map** ("The Corner Bistro") is 36×22, laid out like a real
  small restaurant: kitchen top-left (back line, prep island, dish pit),
  closed off from the dining room by a wall with the pass and a door; bar
  top-right (a north–south counter with stools on its west side, beer taps
  and a glass rack on it, liquor shelves behind the bartender's lane, four
  high-tops), open to the dining room; dining room bottom-left (ten tables
  two tiles deep — 8-tops seated all round, 4-tops seated at the ends or the
  sides — in four wood finishes and four tablecloths); lobby bottom-right (front door in the south wall, host podium
  beside the one opening into the dining room, waiting chairs). See the
  diagram at the top of `defaults.js`.
- **Kitchen station/dish/runner-post positions** (`plan.stations`,
  `plan.dish`, `plan.runnerPosts`) have Floor Plan Editor marker tools
  (Station/Dish/Runner — see below), same as every other marker. A saved
  plan predating this feature simply has empty/missing fields, which
  `spawnCooks()`/`spawnFoodRunners()` fall back to `plan.kitchen`'s position
  for, so nothing crashes — it just visually clusters until placed.

## Components (named sprite + attribute presets, with custom image uploads)

Every tile-type used to be a raw `{sheet, frame}` reference the Floor Plan
Editor's Ground/Object tools painted directly, with collision toggled
separately via the Solid tool — no reusable "this is a Stove, it's solid"
concept. `ComponentEditor.js` (menu label **Components**) fixes that, and
adds something new: sprites don't have to come from the packaged sheets at
all — you can upload your own image.

- **Component** shape: `{ id, label, category, solid, tint, custom,
  sheet?, frame?, customId? }`. Pack-sourced sprites use `sheet`/`frame`
  (`custom: false`) — identical shape to a menu item's sprite reference.
  Custom-image sprites use `customId` (`custom: true`) instead, pointing
  into a separate small library rather than embedding the image inline on
  every component that uses it.
- **CustomSprite** shape: `{ id, name, dataURL }` — the uploaded image as a
  base64 data URI. Small enough (single 48×48-ish tile PNGs) that storing
  it inline in localStorage/export JSON is fine; this is the same
  "self-contained, no separate asset files" tradeoff Export/Import already
  makes everywhere else. There's no delete-custom-sprite UI yet — the
  library is append-only, so a component can never end up pointing at a
  `customId` that's been removed out from under it.
- `DEFAULT_COMPONENTS` (`data/defaults.js`) is seeded from the pieces the
  default restaurant is built from (floors, wall faces, worktop, cabinet,
  stove, oven door, fridge, pass, table pieces, bar counter, bottles,
  podium, plants…) — independent of the builder's `P`/`FLOOR` tables, so
  editing/importing components can never change what the *default* floor
  plan renders. A user's saved catalog still wins over these.
- `Storage.loadComponents()`/`saveComponents()` store one object —
  `{ customSprites, components }` — under `waiting-game.components`, a
  fifth `loadX`/`saveX` pair alongside plan/guests/npcs/menu.
  `Storage.pickImage()` is `pickJSON()`'s sibling: same hidden-`<input
  type=file>` trick, `accept="image/*"`, resolves via
  `FileReader.readAsDataURL` instead of `readAsText`+`JSON.parse`.
- `core/ComponentSprites.js` bridges a CustomSprite's `dataURL` into an
  actual Phaser texture, shared by `ComponentEditor.js`, `FloorPlanEditor.js`,
  and `Game.js` so none of them duplicate the `addBase64` dance:
  - `registerCustomSprite(scene, customSprite)` — `scene.textures.addBase64(key,
    dataURL)` **returns before the browser finishes decoding the image** —
    confirmed empirically (no prior usage in this repo to go on): the
    texture manager's `'addtexture'` event fires once it's actually
    ready, so this wraps the call in a Promise that resolves on that event
    rather than the next line after `addBase64()`. A module-level `pending`
    map dedupes concurrent registration attempts for the same key across
    scenes — Phaser's `TextureManager` is shared game-wide, so a texture
    registered from one scene already `exists()` in every other.
  - `componentTextureRef(component)` resolves either sprite source to
    `{key, frame}`. Custom sprites get `frame: undefined` deliberately —
    an `addBase64` texture has one unnamed default frame, and passing an
    explicit numeric index that might not exist would throw where omitting
    it (`this.add.image(x,y,key)` with no frame arg, same convention used
    everywhere else in this codebase) just works. `JSON.stringify` drops
    `undefined` properties entirely, so a custom tile round-trips through
    save/export as `{s: "custom_<id>"}` with no `f` key at all — loading it
    back and calling `setTexture(s, f)` with `f === undefined` behaves
    identically.
  - `customTexKey`/`isCustomTexKey`/`customIdFromTexKey` — the `custom_<id>`
    texture-key convention both `FloorPlanEditor.js` and `Game.js` scan for.
- **Floor Plan Editor wiring**: `create()` loads `this.componentData =
  Storage.loadComponents()`, falling back to `DEFAULT_COMPONENTS` with an
  empty custom-sprite library, and fires `registerCustomSprites()` (not
  awaited — textures
  load progressively in the background, same tolerance the editor already
  has for slow sheets; a picker swatch or painted tile for a not-yet-loaded
  custom sprite just falls back to no icon / stays undrawn until it
  resolves). `applyTool()`'s `'component'` case writes
  `plan.objects[i] = {s: ref.key, f: ref.frame}` and
  `plan.solids[i] = comp.solid` — no changes needed to `renderCell()`
  itself, since it already just checks `textures.exists(cell.s)` before
  drawing.
- **Gameplay wiring**: `Game.js`'s `ensureCustomComponentSprites()` (called
  alongside `ensurePlanSheets()`/`ensureMenuSheets()` in `create()`) scans
  `plan.ground`/`plan.objects` for `custom_<id>` keys not yet loaded, looks
  each one up in `Storage.loadComponents()?.customSprites`, and registers
  it — same shape and same tolerance as `ensurePlanSheets()`: a key with no
  matching saved custom sprite is skipped, not fatal, and
  `renderFloor()`'s existing `textures.exists()` guard just leaves that
  tile undrawn. This is the piece that specifically needs testing with a
  genuinely fresh page load (not just a scene switch) — Phaser's
  `TextureManager` is shared game-wide, so an already-registered texture
  from a previous scene visit will mask a bug in this path if you don't
  clear it first.

## Floor Plan Editor

Wide screens: toolbar row 1 is sheet selector + paint tools + Menu/Import/
Export/Default/Save (**Default** — tap twice — forgets the saved plan so the
built-in restaurant is used again; a saved plan otherwise always wins, so
there was no way back to the default, or to see an updated one); row 2 is layer toggles + grid size + table footprint + station
picker; the palette sits left of the grid. Narrow screens (< 700px) get more
toolbar rows instead of shrinking anything (sheet+actions, then tools, then
row 2, then a status line), and a **Palette**/**Grid** tab below the toolbar
gives whichever one is active the full screen width — see "Responsive
rebuild-on-resize" below.

- **Sheet ◀ ▶** — browses all 32 indexed sheets. Non-preloaded sheets load on
  demand; the label shows `n/32 key` and the palette footer shows theme + counts.
- **Palette** — renders only non-empty frames when the index is available. This
  matters: `room` is 8588 frames and Palette creates 2 objects per frame.
- **Status text** — describes the selected frame using the index, e.g.
  `frame 44 · Dining table (tan)`, falling back to `large furniture (16x4)`.
- **Layers** (Ground/Objects/Markers) — display-only visibility; plan data is
  never modified.
- **Size -/+ then Apply** — resizes the grid. Overlapping cells keep their
  content, growing pads with empties, shrinking crops. Markers are clamped into
  bounds and out-of-range tables are dropped. Apply turns amber when pending.
- **Zoom/pan (its own camera)** — the grid renders through `this.gridCam`, a
  dedicated `Camera` bound to the grid's viewport rectangle (`gridX, gridY,
  gridViewW, gridViewH` from `computeLayout()`), separate from `cameras.main`
  which renders the toolbar/palette/help text. `gridContainer` sits at world
  origin `(0,0)` — zoom/pan is entirely the camera's job now, not the
  container's (`setScale()`/manual offset, the old approach, is gone).
  - `computeFitZoom()` — the min zoom (whole plan visible); `_zoomMax = 4`.
  - `applyGridZoom(zoom, screenX, screenY)` — anchors so whatever's under
    that screen point stays put: reads the point's world coords via
    `cam.getWorldPoint()` before and after `setZoom()`, then shifts scroll by
    the difference. Note Phaser always zooms around the viewport's own
    *center* internally — the center's world point never moves on its own,
    so a center-anchored zoom (the +/− buttons) is a `setZoom()` with no
    scroll adjustment needed; `getWorldPoint()` is what makes off-center
    anchors (wheel at the cursor, pinch at the midpoint) work the same way.
  - `clampGridScroll()` — clamps the *visible left/top edge* into
    `[0, world-view]` per axis, or centers that axis if the world is smaller
    than the view. Phaser zooms about the viewport centre, so that edge is
    `scrollX + (width - width/zoom)/2`, not `scrollX`; clamping scrollX
    directly is what used to park the fitted grid half a viewport to the
    right. `centerGridView()` uses `cam.centerOn()` for the same reason.
    Called after every zoom/pan.
  - Inputs: mouse wheel (anchored at the cursor), pinch-to-zoom + two-finger
    pan combined like a map app (anchored at the pinch midpoint, panned by
    the midpoint's own movement — same distance-between-pointers math as
    the Game scene's pinch-zoom, see "Camera" under Controls below, just
    also repositioning scroll instead of only rezooming), and right-click-drag
    pan on desktop (left-drag already means "paint"). Cell handlers skip
    painting when the right button is down or a second pointer is active
    (`isMultiTouch()`), so a pinch/pan gesture never also paints a tile.
  - `+`/`−`/**⤢ (Fit)** buttons, pinned to the toolbar's default camera at
    the grid viewport's top-right corner, plus a live zoom-% label.
  - Any object created *outside* the normal `build()` sequence — the
    sheet-switch palette rebuild in `selectSheet()`, the save/import flash
    message — must call `syncCameraOwnership()` (or be individually
    `.ignore()`'d) or it renders on *both* cameras: once correctly on
    `cameras.main`, and again warped through the grid's zoom/pan transform.
    Hit this exact bug once already; if a new top-level object mysteriously
    shows up twice or in the wrong place, this is why.

### Tools

- **Ground / Object** — paint the selected palette tile on the ground or object layer.
- **Erase** — clear ground, object, solid, and table marker on a cell.
- **Solid** — toggle collision (red tint overlay).
- **Pick** (eyedropper) — click a cell to copy its tile into the palette selection.
  Switches to the source sheet automatically. Picks object layer first, then ground.
- **Copy** — drag to select a rectangular region. Copies ground + objects + solids
  to an internal clipboard. Release mouse to finalize.
- **Paste** — click to stamp the clipboard region with its top-left at the clicked
  cell. Clips at grid boundaries.
- **Spawn / Kitchen / Bar / Door / Host / Bench / Table / Station / Dish / Runner**
  (markers) — place the marker AND auto-paint the selected object tile on
  that cell (sets solid=true). Removes marker on re-click. Each marker
  button has a small preview icon (bottom-right corner); right-click the
  preview to assign the current palette selection as that marker's
  dedicated tile. Per-marker tiles are stored in `plan.markerTiles` and
  saved with the plan.
  - **Host** = the podium the host NPC works from. Do not place it on a
    one-tile passage; it is solid and would wall the room off.
  - **Bar** = the bartender's station / drink pickup point — works exactly
    like Kitchen, but for drinks (`plan.bar`).
  - **Bench** = a waiting-area seat. Guests sit on the tile in front of it.
  - **Table** uses the **1x1 / 2x1 / 1x2 / 2x2** footprint picker on row 2,
    plus a **Bar Tbl** toggle that flags newly placed tables `isBar: true`
    (drawn from the bar's own seating pool instead of the host's) and a
    **Seats** button that cycles the `seats` mode new tables get (Sides →
    Ends → All round), and a **style** button that cycles `TABLE_STYLES`
    (wood finishes, tablecloths): the table is painted in that style,
    including its legs / hem in the tile below when that tile is free; sizes
    a style has no pieces for fall back to the plain marker tile. The editor
    previews the chairs the game will draw. The status line reports the seat count. Clicking any tile of an existing table
    removes the whole thing; overlapping footprints are rejected.
  - **Station** places a cook's post at `plan.stations.<key>`; the **Station**
    picker row (Grill/Fry/Saute/Salad/Dsrt) chooses which key a click writes
    to. Re-placing a key just moves it — there's no separate remove.
  - **Dish** = the bussing drop-off point (`plan.dish`), single marker like
    Kitchen/Bar.
  - **Runner** = a food-runner idle post (`plan.runnerPosts`, an array like
    Bench — click again on the same tile to remove it).
  - **Component** — paints a Components-catalog entry's sprite AND applies
    its `solid` default in one click, instead of Ground/Object + a separate
    Solid toggle. Row 2's **Cmpnt: `<label>`** button opens a modal grid to
    choose which (row 2's buttons are too short — 22-26px — to show a
    sprite icon, so this is a full-screen picker like the appearance-slot
    modal in GuestEditor, not an inline swatch row like Table/Station use).
    See "Components" below for where the catalog itself comes from.

The 18-button tool row and the Layers/Size/Table/Station/Component row are each a
horizontally-scrollable strip (`buildHScroll()`) — fixed, comfortably
tappable button sizes rather than shrinking illegibly to fit; overflow
scrolls via wheel (vertical wheel motion scrolls the strip horizontally too,
since plain mice have no horizontal wheel) or touch drag. Both strips sit
inside the toolbar's own depth-100 background rectangle, so they're built at
depth 101 — a strip left at a lower depth than the toolbar background
renders invisibly *behind* it, which is exactly what happened the first time
this was built; if a new strip mysteriously doesn't render, check this first.

If the index fails to load, the editor falls back to the sheets Boot preloaded.

### Responsive rebuild-on-resize (Floor Plan Editor, Components, Guests & Staff Editor, Menu Editor)

All four editor scenes listen for `this.scale.on('resize', ...)`, debounce
~120-150ms (`this.time.delayedCall`, cancelling any pending one), and then
call a scene-specific `build()` that: tears down every display object
(`this.children.removeAll(true)`) and manually-tracked input listener/mask
(Phaser's `wheel`/`pointerdown`/`pointermove`/`pointerup` listeners and
`this.make.graphics()` mask shapes are **not** part of the display list, so
`removeAll()` won't catch them — each scene's `teardown()` explicitly
`input.off()`s and `.destroy()`s them, guarded so a rebuild never leaks or
double-registers). Cameras are a third thing `removeAll()` doesn't touch —
the Floor Plan Editor's `gridCam` (see "Zoom/pan (its own camera)" above) is
explicitly `this.cameras.remove()`'d in `teardown()` and recreated in
`buildGrid()` on every rebuild, same reasoning. Then it all rebuilds from a
freshly computed layout. Below a
width breakpoint each editor drops from its normal side-by-side panels to a
single full-width column with its own small tab switcher (Character/List/
Form in the Guests & Staff Editor; Sprite/List/Form in Menu Editor and
Components; Palette/Grid in the Floor Plan Editor) — only one panel visible
at a time, toggled without a full rebuild since that's a frequent,
latency-sensitive interaction.

Frequent in-panel interactions (typing in a form field, picking an
appearance layer, clicking a list row) deliberately do **not** go through
this rebuild path — they mutate data and call cheap, targeted refresh
methods (`refreshList()`, `loadEditing()`, etc.) instead, the same as before
resize-reactivity existed. Rebuilding the whole scene on every keystroke
would drop focus from the DOM `<input>` being typed into.

## Controls

- **WASD / Arrow keys** — move waiter
- **E** or **Space** — interact with whatever is outlined (see "Interaction:
  reach" above): at a table, handles the whole table at once (resets its
  patience, delivers anything matching on the tray, takes drink/food orders
  — see "Whole-table ordering and the carry tray"); at the bar/kitchen, picks
  up as many ready drinks/dishes as the tray (cap 4) has room for; at a dirty
  table, picks up the dish; at the dish area, drops off everything bussed; at
  the host stand, reports front-of-house status (the host seats parties itself)
- **Scroll wheel** — zoom in/out (desktop)
- **Pinch** — zoom in/out (mobile)
- **ESC** or **P** — pause (Resume, Restart, tutorial tips, Quit to menu,
  music/sound volume); on the results card Esc goes to the menu
- **L** — marker legend; **=** / **−** — zoom
- Player one's WASD, E, P, L, = and − are defaults: Settings → Controls
  rebinds them (`core/Keys.js`, saved in `Settings.keys`). Arrows, Space,
  Esc and Enter are fixed.
- Controller: stick / d-pad move, A serve (X too while unbound), Start
  pause, Y legend, LB / RB zoom; all but moving rebindable
  (`Settings.padKeys`). Prompts name the controller's own buttons.

### On-Screen Controls (always visible in Game)

On-screen controls are always visible in the Game scene — they're the primary
input method on mobile and complement keyboard on desktop. They render on a
**separate fixed UI camera** (`this.uiCam`) that doesn't zoom or follow, so
they stay pinned to the screen regardless of the main camera's position or zoom.

- **Dynamic Virtual Joystick** (Left half of screen) — touch anywhere on the left
  half of the screen to spawn the joystick, then drag to move. It's **analog**
  (`moveVector`, any direction, speed scales with drag distance); a second
  touch no longer steals it. The base/thumb only show while a finger is down
  (`setVisible()` used to park a stray circle in the top-left corner).
- **Action / Interact** — a quick tap anywhere (on release, < 250 ms, < 15 px,
  not part of a two-finger gesture) interacts, as does the "E" button. Taps
  used to fire on *press* on the right half, so starting a pinch served tables.
- **Zoom +/−** (right side, above action button) — tap to zoom in/out by 0.25x.
- **Menu button** (top-right, ≡) — tap to pause.
- **Clearish UI** — all visual buttons render at 40% opacity to minimize interference
  with gameplay visibility.
- **Safe-area insets** — controls read CSS `env(safe-area-inset-*)` and offset
  from edges accordingly, so they don't hide behind notches or gesture bars.

### Camera (two-camera system, player-focused zoom)

The Game scene uses two cameras. The camera is always focused on the player —
there is no fit-to-world mode. The user controls zoom level.

- **Main camera** (`this.cameras.main`) — follows the waiter at a user-controlled
  zoom level. Default zoom fits ~22 tiles across on desktop and ~9 on a phone
  held upright, clamped to 0.85–1.5x. Zoom range is 0.75x–3.0x, controllable via scroll wheel (0.15x steps),
  pinch-to-zoom, or UI +/− buttons (0.25x steps). `this._userZoom` stores the
  current level and is preserved across resizes. Renders all world objects
  (floor tiles, waiter, guests, patience bars, order bubbles).
- **UI camera** (`this.uiCam`) — fixed at zoom 1, scroll (0,0). Renders HUD and
  on-screen controls. Resizes to match the viewport on `fitCamera()`.

Objects are assigned to cameras via `cameraFilter` (set by `camera.ignore()`):
- `uiOnly(...objs)` — hides objects from the main camera (HUD, controls).
- `worldOnly(...objs)` — hides objects from the UI camera (floor, waiter, guests).
Call `worldOnly()` for every dynamically created world object (guest sprites,
patience bars, order bubble containers and their children).

`fitCamera()` recalculates on resize/orientation change but preserves the user's
zoom. The UI camera is removed in the scene's shutdown handler.

`src/core/MobileControls.js` exports the `MobileControls` class and
`shouldShowMobileControls()` (touch device or screen < 900px, used by Menu
for button sizing). Controls use responsive base sizes (larger on narrow
screens) and scale with `setScale()` on every resize. Safe-area insets are
read via a temporary DOM element and applied as extra margin.
