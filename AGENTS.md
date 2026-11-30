# Waiting Game

A Phaser 3 PWA waiting-tables sim using the Modern Interiors asset pack by limezu.

## Running

Serve the folder over HTTP (ESM imports require it, not `file://`):

```
python -m http.server 8080
```

Then open `http://127.0.0.1:8080`.

## Tech Stack

- **Phaser 3.90.0** via ESM CDN import (`import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js'`)
  - The ESM build has NO default export — always use `import * as Phaser`.
- **No build step** — plain HTML + ES modules served statically.
- **PWA** — `manifest.json` + `sw.js` for offline caching.

## Project Structure

```
index.html              PWA shell
manifest.json           PWA manifest
sw.js                   Service worker (cache-first for assets)
src/
  main.js               Phaser game config + scene registration + SW registration
  scenes/
    Boot.js             Asset loading with progress bar, creates __pixel texture, warms default-menu cache
    Menu.js             Main menu: Continue/Start Career, New Career, Free Shift, Settings; the four editors below
    Shop.js             Between career days: yesterday's report, upgrade shop, Start Day N
    Overlay.js          Modal card over a paused scene: pause menu, settings (volumes), allergy check, day results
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
  data/
    catalog.js          Spritesheet definitions, tile size, ALLERGENS, STATION_KEYS
    defaults.js         Default floor plan + guest roster + staff roster + component catalog (playable without editing)
    assetIndex.js       Loads the generated asset index; on-demand sheet/detail fetch
    characterGenerator.js  Layered character-generator manifest + frame geometry (see below)
    menu.js             Loads game-assets/default-menu.json; Storage.loadMenu() takes priority
    career.js           Career rules: UPGRADES, dayConfig(), modsFor(), rating/stars, finishDay(), saves
  core/
    Storage.js          localStorage + JSON export/import helpers (plan/guests/npcs/menu/components), pickImage()
    Palette.js          Frame picker; `only` option renders just non-empty frames
    MobileControls.js   Touch D-pad + action + menu buttons; auto-shows on touch/narrow screens
    AppearanceCompositor.js  Bakes layered guest appearances into charKeys()-shaped textures
    ComponentSprites.js Registers a Components catalog's uploaded images as Phaser textures (addBase64);
                        shared by ComponentEditor.js, FloorPlanEditor.js, and Game.js
    GuestGen.js         Generates a career day's parties (arrival times, sizes, orders, allergies)
    Sfx.js              WebAudio-synthesised sound effects + generated music loop (no audio files)
    Settings.js         Player settings (music/sfx volume, tutorialDone) in localStorage
    Tutorial.js         First-shift tips + arrow, driven by the Game scene's 'tut' events
tools/
  index_assets.py       Generates the asset index + docs (run from repo root)
  build_extras.py       Draws game-assets/tiles/extras_48x48.png (fryer, bar props, drinks, cloths)
docs/
  ART_SPEC.md           Prompts + layout for regenerating all the art
  ASSETS.md             Generated overview of every sheet
  assets/<key>.md       Generated per-sheet frame/object listings
game-assets/
  tiles/                1_Generic, 12_Kitchen, Room_Builder + subfiles (48x48)
  tiles/extras_48x48.png  Drawn for this game (tools/build_extras.py): deep fryer,
                        liquor shelves, beer taps, drink icons, tablecloth pieces
  tiles/themes/         Other 24 themed sheets, fetched on demand
  asset-index.json      Generated summary (~12 KB, always loaded)
  asset-index/<key>.json  Generated per-sheet detail, fetched on demand
  asset-labels.json     Hand-written names (merged in; never overwritten)
  default-menu.json     Default menu: 12 drinks + 5 dishes (editable/importable, not hardcoded JS)
  characters/           20 premade character sheets (48x48)
  characters/generator/ Layered body/eyes/outfit/hairstyle/accessory sheets (+ _kids)
  ui/                   UI spritesheet + generated PWA icon
  fx/                   One-shot effect sprite sheets, including food and drink pickups + NOTICE.md
```

## Asset Index (read this before picking frame numbers)

The sprite sheets ship with **no metadata**, so `kitchen:44` is a magic number.
`tools/index_assets.py` derives that information so sheets can be used without
looking at the images. Regenerate after adding sheets:

```bash
python tools/index_assets.py     # needs Pillow + the pack under assets/; ~90s for 31 sheets
python tools/index_assets.py --labels-only   # just re-merge asset-labels.json; no pack needed
```

The full run re-copies themed sheets from `assets/moderninteriors-win/`
(not in the repo) — from a plain checkout it would drop them from the index.
After editing labels, use `--labels-only`.

It records, per sheet: grid size, which frames are non-empty (with fill ratio),
and connected-component **objects** with tile footprint, pixel bbox, dominant
colors and a `solidGuess`. Start from `docs/ASSETS.md`.

**Naming.** Put names in `game-assets/asset-labels.json`; the script merges them
and never clobbers them. Two key forms:

- `"<sheet>#<frame>"` — labels one frame, e.g. `"kitchen#44"`
- `"<sheet>/obj_NNN"` — labels a detected object

Prefer frame keys. Objects are found by connected components, so **props whose
pixels touch merge into one item** — every kitchen counter, dining table and sink
shares a single 16x3 object, so only per-frame names distinguish them. Footprints
of 1x1–3x3 are reliable; treat anything wider than ~4 tiles as possibly merged.
The script warns if a label points at an empty or out-of-range frame.

**Boot preload.** `SHEETS` entries with `preload: false` (the ~490 KB
all-in-one `room` builder sheet and `room_borders`, which nothing in the
default map uses) are skipped at boot — about half the startup art download
— and load on demand like the themed sheets.

**PNG size.** Every PNG was losslessly recompressed (oxipng, pixels verified
identical): 36.8 MB → 20.6 MB. Do the same for new art.

**Loading.** Only the 12 KB summary loads up front. Per-sheet detail and the
themed PNGs are fetched on demand (`src/data/assetIndex.js`), and the service
worker's runtime cache picks them up. `Game.ensurePlanSheets()` pulls in any
sheet a saved floor plan references but Boot did not preload.

## Spritesheet Frame Selection (the default restaurant)

`buildDefaultFloorPlan()` in `data/defaults.js` builds "The Corner Bistro";
its `FLOOR`, `WALL` and `P` tables name every frame it uses, and
`game-assets/asset-labels.json` names them for the editors. Look at a sheet
before trusting an old label — several used to be wrong (`kitchen#44`, called
"Dining table", is a piece of a counter-top block).

How the pack's pieces fit together (learned the hard way):
- **Floors** (`room_floors`, 15 cols) come in **3×2 variant blocks**; the
  builder cycles `base + x%3 + (y%2)*15`. Dining 180 (honey wood), kitchen 72
  (grey checker), bar 402 (dark wood), lobby 428 (slate).
- **Walls**: a wall the viewer looks *at* (floor below it) is a wallpaper
  face from `room_walls` — top row has the cap, bottom row the baseboard
  (`WALL` pairs: kitchen 471/503 white tile, bar 87/119 red, dining 193/225
  cream). Every other wall cell is a **wall top**: no ground tile at all
  (dark void) + solid. `Game.drawWallEdges()` draws the light outline where
  void meets floor — the pack's rooms are built that way, and the old map's
  "white strips with diamonds" came from using a wallpaper tile as a wall top.
- Wall faces go in the **ground** layer so tall props can lean on them from
  the objects layer (fridge tops, the dry-store rack, bottle shelves).
- **Kitchen line is two rows deep**: worktop (`kitchen` 100/101/102, steel)
  over a cabinet front (103/104); stoves are a top + oven door (184/200,
  216/232). A one-row line of worktops read as gaps. The **deep fryer** is
  not from the pack (its dark stove 185/201 is just another range): two vats
  with baskets, `extras` 0/1 over fryer fronts 2/3.
- **Bar props** (`extras`): liquor shelves (1×2: top over a cabinet; three
  bottle line-ups, `EXTRAS.liquor`), and bar-counter tiles with beer taps
  (10/11) or a glass rack (12/13) — those two are counter tiles 92/93 with
  the props drawn on. The pack's "bottle rack" (kitchen 220/236) is water
  bottles; it's no longer used.
- **Tables** come in styles (`TABLE_STYLES` + `tableTiles()` in
  `catalog.js`): four wood finishes (light, honey, cherry, walnut) from
  `generic`, each 1-wide (top / middle that repeats / legs in the tile
  *below*, non-solid), 1×1 and 2-wide; and four tablecloths (red check,
  white linen, burgundy, pink check). The pack only has cloths as 1×1 tables
  — the 2-wide-looking ones in `kitchen` (340/341 …) are 1⅓ tiles wide and
  don't tile — so `tools/build_extras.py` cuts wider and longer cloths from
  the 1×1s (the pattern repeats every 12 px): 9 frames per cloth from
  `extras` 32. A cloth's hem hangs into the tile below, like legs.
- **Chairs** are not painted into the grid (a chair is two tiles tall, so a
  chair's back would collide with the chair behind it) — see "Tables and
  seats".
- **Menu icons**: food from `kitchen` — f:778 (burger), f:385 (salad), f:368
  (stir fry), f:744 (cake), f:780 (fries), f:354 (stack of plates — the dish
  return and the dirty-table icon). Drinks are drawn: `extras` 16-27
  (`EXTRAS.drinks`: coffee mug, tea, cola, lemonade, orange juice,
  milkshake, beer, red wine, white wine, martini, whiskey, water). The pack's
  kitchen f:400 is a glass of lemonade with a straw, not a beer bottle, and
  f:1/2/6/7 are flat **colour swatches**, not food. These are just the *default* menu's choices —
  see "Menu Editor & Allergies" below for the data-driven system.

## Character Sprites

Uses **Single_Characters_Legacy** from the asset pack — labeled by name and pose
(e.g. `Adam_idle_48x48.png`, `Adam_sit_48x48.png`). Much better than guessing
frame indices from the big premade sheets.

- **20 named characters** with both `_idle` (standing/walking) and `_sit` (seated) poses:
  Adam, Alex, Amelia, Ash, Bob, Bruce, Conference_man, Conference_woman, Dan, Edward,
  Kid_Abby, kid_Karen, kid_Oscar, Lucy, Molly, Old_woman_Jenny, Pier, Rob, Roki, Samuel
- **Waiter**: Chef_Alex with `_idle` (standing) and `_run` (walking) sheets
- Copied to `game-assets/characters/single/` as `<Name>_idle.png` / `<Name>_sit.png`

### Sheet layouts (48×96 sprites — characters are 2 tiles tall)
Frames are 48 wide × 96 tall. **idle** and **run** sit on a plain 48px grid
(ink is inset ~3px), so `load.spritesheet` works for them.

- **idle**: 4 frames. Col 0=RIGHT, 1=UP, 2=LEFT, 3=DOWN. `IDLE_FRAME_DOWN = 3`
- **run**: 24 frames. Cols 0-5=RIGHT, 6-11=UP, 12-17=LEFT, 18-23=DOWN. `RUN_FRAMES` in catalog.js
- **Sprite origin**: `(0.5, 0.75)` — anchor is the tile center, so the 96px frame's
  bottom lands on the tile bottom and the head extends into the tile above
- **Depth**: floor at 0, objects at 1, characters **y-sorted** in the 10–11
  band via `charDepth(y)` (whoever stands lower on screen draws in front);
  badges/bars/bubbles 50+
- **No flipX**: Run sheet has dedicated directional animations, so flipX is not used

#### sit sheets are NOT on a 48px grid (gotcha)
Each sit PNG is 1152×96 and holds only **12 sprites**, one 48×96 sprite centered in
a **96px-wide cell**. Slicing every 48px cuts each character in half (you get hair/back
and lose the face). Real boxes, verified identical across all 20 characters:

- x = `18 + 96*i` for i=0..5 — these face **RIGHT**
- x = `606 + 96*i` for i=0..5 — these face **LEFT**

(`SIT_GEOM` still calls them `leftX0`/`rightX0` — that's position on the
sheet, not facing.) Sit sheets are loaded with `load.image` and sliced in
`BootScene.registerSitFrames()`, producing frames 0-5 and 6-11, so
`SIT_FRAMES = { right: 0, left: 6 }`. This was once the other way round,
which sat every guest with their back to the table; checked pixel by pixel
on the legacy sheets and the generator bodies (whose sit row has the same
order — the generator profile's `sitCols.left/right` are positions too).
Side views only. `<Name>_sit3.png` (576×96, plain 48×96 grid, 12 frames)
is a **front-facing** sit, loaded as `<key>_sitf` (`SIT_FRONT_SHEETS`,
`charKeys().sitFront`) for guests seated *above* a table. There is **no
back-view sit**: guests *below* a table use the idle "up" frame, with the
chair's back drawn in front of them (see "Tables and seats"). Generated
(custom) looks have no front sit either; they fall back to the idle front
frame, which works because the tabletop hides their legs.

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
- Effects (`FX` in `catalog.js`, sheets and credits in `game-assets/fx/`)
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
`npcDefs` (default: an `Alex` sprite, "BARTENDER" badge — see "Staff as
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

Neither the bar nor the kitchen has a dedicated pickup-counter sprite yet, so
`spawnBartender()`/`spawnPickupLabels()` add plain text badges ("DRINK
PICKUP" below the bartender, "FOOD PICKUP" floating over `plan.kitchen`) as
placeholders — same visual language as the HOST/BARTENDER/cook name badges,
just marking a spot rather than an NPC. Swap these out once real
pickup-counter frames are chosen from the kitchen sheet.

### Host NPC

`spawnHost()` places a staff character on a walkable tile beside the host
stand, using the host-role entry in `npcDefs` for appearance + badge
(default: `Conference_woman`, "HOST" — see "Staff as data" below).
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
(only the waiter has a real run cycle in the pack), re-y-sorts, and carries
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

## Guest & Staff Custom Appearances (Character Generator)

The Guests & Staff Editor's **Custom** tab (next to **Presets**) — shared by
both the Guests and Staff tabs — builds an entity's look from layered sprites
in
`assets/moderninteriors-win/2_Characters/Character_Generator/` (copied into
`game-assets/characters/generator/<Category>/`), instead of picking one of
the 20 premade characters: Body → Eyes → Outfit → Hairstyle → Accessory (the
pack's own stacking order), plus a Kid toggle that swaps in the `_kids`
sheets (much smaller grid, only one sit pose — see below).

- `src/data/characterGenerator.js` — manifest of every layer variant (built
  from real folder listings, cross-checked against actual filenames on disk)
  plus two frame-geometry profiles, both real frames 48×96 (2-tile-tall, same
  as legacy sheets):
  - **Adult**: idle row 1 (4 direction blocks of 6 cols each; block order
    right/up/left/down follows the legacy sheets' convention — not
    independently re-verified per direction against the pack), sit row 4
    (12 cols: left 0-5, right 6-11 — this exactly matches `SIT_GEOM`'s
    legacy 12-frame split, which is strong corroboration the row/col math
    here is right).
  - **Kid**: much smaller sheet (1152×384 vs 2688×1968), same
    row-1-idle/row-3-sit layout, but only one sit pose exists in the pack —
    the "right" sit frame is produced by horizontally mirroring "left" at
    bake time (`sitMirrorRight` on the profile).
  - If a pack update ever shifts the grid, these are the constants to fix.
    Verify by comparing a composited idle-down pose against a legacy
    character side by side in the Guests & Staff Editor preview.
- `src/core/AppearanceCompositor.js` — bakes a chosen combination into two
  synthetic textures (`<key>_idle` 4-frame, `<key>_sit` frames 0/6) shaped
  exactly like `charKeys()`'s output, using
  `Phaser.GameObjects.RenderTexture` to stamp each layer. Because the output
  shape matches `charKeys()`, `Game.js`'s guest/staff rendering needed
  **zero** changes — `resolveCharacterKeys()` (renamed from
  `resolveGuestKeys()` when staff started using it too) just picks
  `bakeAppearanceTextures()` over `charKeys()` when
  `def.appearance.mode === 'custom'`.
- Loading is lazy and two-tier: `Boot.js` only preloads the generator layer
  files the *current* guest and staff rosters' custom entries actually
  reference (mirrors the existing `CHARACTER_SHEETS` philosophy — not the
  whole 30MB pack); the Guests & Staff Editor additionally loads a whole
  category's sheets (~1-14MB depending on category) on first open of that
  slot's picker modal.
- Guest shape gained `appearance: { mode: 'preset'|'custom', charName?,
  custom?: { kid, body, eyes, outfit, hairstyle, accessory } }`. Guests
  without it (old saves, imported files) are treated as `mode: 'preset'`
  using their existing `charName` — fully backward compatible. Staff
  (`npcDefs`) uses the exact same `appearance` shape — see "Staff as data"
  below.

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

## Asset Pack

Modern Interiors by limezu (https://limezu.itch.io/moderninteriors).
Assets live in `assets/moderninteriors-win/`. Only the 48x48 variants are copied to `game-assets/`.
