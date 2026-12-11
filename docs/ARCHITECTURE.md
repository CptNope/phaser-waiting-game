# Architecture

How the Waiting Game is put together. It's a static site: plain HTML and ES
modules, Phaser 3.90 from a CDN, no build step and no backend. For the rules
of play see [GAMEPLAY.md](GAMEPLAY.md); for detailed notes on every system
(written for AI coding agents and humans alike) see [AGENTS.md](../AGENTS.md).

- [At a glance](#at-a-glance)
- [Scenes](#scenes)
- [Modules](#modules)
- [A frame of the Game scene](#a-frame-of-the-game-scene)
- [An order, end to end](#an-order-end-to-end)
- [Staff AI](#staff-ai)
- [Career data flow](#career-data-flow)
- [Local co-op](#local-co-op)
- [Saved data](#saved-data)
- [Art pipeline](#art-pipeline)
- [Offline and deployment](#offline-and-deployment)
- [Conventions](#conventions)

## At a glance

| | |
| --- | --- |
| Engine | [Phaser 3.90.0](https://phaser.io), `import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js'` (the ESM build has no default export) |
| Language | Modern JavaScript, ES modules, no transpiler |
| Rendering | `pixelArt: true`, `Scale.RESIZE` (fills the window), two cameras in the Game scene (world and UI) |
| Size | ~13,900 lines in `src/` (Game.js alone is ~4,500; newer Game systems live in `src/game/`) |
| Art | Original 16 px pixel art exported at 3× (48 px tiles), packed by Python tools into sheets and a character atlas |
| Sound | Synthesised with WebAudio at runtime: no audio files |
| Storage | `localStorage` plus JSON export / import |
| Offline | Service worker caches the app shell and every art file |
| Hosting | GitHub Pages, deployed by a GitHub Actions workflow on every push to `main` |
| Tests | A Playwright smoke test (`tests/smoke.mjs`) runs on every pull request |

## Scenes

Scenes are registered in `src/main.js`. `Overlay` is registered last so that
when it's launched it draws over whatever paused it.

```mermaid
flowchart TD
    Boot[Boot<br/>load art, fonts, menu, asset index] --> Menu
    Menu[Menu<br/>title screen] -->|Continue / New Career| Game
    Menu -->|Continue, day 2+| Shop
    Menu -->|Daily Challenge, Free Shift| Game
    Menu --> Journal
    Menu -->|Settings → Controls| Controls[Controls<br/>rebind keys]
    Controls -->|back| Menu
    Menu --> FPE[FloorPlanEditor]
    Menu --> CE[ComponentEditor]
    Menu --> GE[GuestEditor<br/>Guests and Staff]
    Menu --> ME[MenuEditor]
    FPE & CE & GE & ME -->|back| Menu
    Game[Game<br/>the shift] -->|day card| Shop
    Game -->|quit| Menu
    Shop[Shop<br/>upgrades, staff, restaurants, week] -->|Start Day N| Game
    Shop --> Journal
    Shop --> Menu
    Journal[Journal<br/>achievements, reviews, totals] -->|back to where it was opened| Menu
    Game -.launch, paused underneath.-> Overlay[Overlay<br/>pause, settings, allergy prompt,<br/>the usual?, legend, result cards]
    Menu -.-> Overlay
    Shop -.-> Overlay
```

| Scene | File | Job |
| --- | --- | --- |
| Boot | `scenes/Boot.js` | Loads sheets, the character atlas, fonts, the asset index and the default menu, plus the layer files any custom appearance needs; starts Menu |
| Menu | `scenes/Menu.js` | Title screen over a live backdrop of the career's restaurant (`ui/Backdrop.js`); mode buttons, workshop (editors), settings |
| Game | `scenes/Game.js` | The shift: map, waiter(s), guests, staff, kitchen, money, markers, HUD, end-of-shift cards |
| Shop | `scenes/Shop.js` | Between career days: report, week goals, upgrades, staff hiring, restaurants |
| Journal | `scenes/Journal.js` | Achievements, lifetime totals, guest reviews |
| Controls | `scenes/Controls.js` | Rebind player one's keys (`core/Keys.js`) |
| Overlay | `scenes/Overlay.js` | Modal cards: pause menu, settings, choices; keyboard, pad and touch focus via `FocusGroup` |
| Floor Plan Editor | `scenes/FloorPlanEditor.js` | Paint tiles and place tables and markers on a zoomable grid |
| Components | `scenes/ComponentEditor.js` | Named sprite + collision presets, including uploaded images |
| Guests & Staff | `scenes/GuestEditor.js` | Free Shift roster and staff looks, layered appearance builder |
| Menu Items | `scenes/MenuEditor.js` | Dishes and drinks: sprite, station, price, allergens |

## Modules

```mermaid
flowchart TB
    S["<b>scenes/</b><br/>Menu · Game · Shop · Journal · Controls · Overlay · four editors"]
    G["<b>game/</b> — Game-scene mixins<br/>reservations · takeout"]
    U["<b>ui/</b><br/>Widgets (UIButton, panel, FocusGroup) · Backdrop"]
    D["<b>data/</b> — rules and content, no Phaser<br/>career · calendar · staff · restaurants · achievements · reviews<br/>catalog · defaults · menu · art / artNames"]
    C["<b>core/</b> — services with browser state<br/>GuestGen · Storage · Settings · Keys · Sfx · Gamepad<br/>MobileControls · Tutorial · AppearanceCompositor"]
    S --> U
    S --> G
    G --> D
    S --> D
    S --> C
    U --> D
    C --> D
    D -->|career saves through| C
```

| Module | Used by | Depends on |
| --- | --- | --- |
| `data/career.js` | Game, Shop, Menu, Journal | calendar, staff, restaurants, Storage |
| `data/calendar.js` | career, Game, Shop | — |
| `data/staff.js` | career, Game, Shop | — |
| `data/restaurants.js` | career, Game, Shop, Menu | defaults, art |
| `data/achievements.js`, `reviews.js` | Game, Journal, Menu | localStorage |
| `core/GuestGen.js` | Game | menu |
| `core/Gamepad.js` | Game, Overlay, Shop, Journal, Sfx (rumble), `FocusGroup` | — |
| `ui/Widgets.js` | Menu, Overlay, Shop, Journal, Controls, Game (`artImage`) | art |
| `core/Keys.js` | Game, Menu, Controls | Settings |
| `game/reservations.js`, `game/takeout.js` | Game (mixed in) | catalog, art, Widgets, Sfx |

**Mixins.** Game.js was past 4,000 lines, so newer systems of the Game
scene live in `src/game/` as plain objects of methods, mixed in at the
bottom of Game.js with `Object.assign(GameScene.prototype, ReservationMixin,
TakeoutMixin)`. They use `this` exactly like Game's own methods; Game calls
their hooks (`initReservations()`, `tickReservations()`, `joinTakeout()`,
`takeoutCandidate()`…) at the right points. Put the next big Game feature
there too.

`data/` modules are plain functions over plain objects (no Phaser), which keeps
the rules easy to read and test. `core/` holds services with browser state.
The scenes do the rendering and call into both.

## A frame of the Game scene

`create()` is async (it waits for the menu and any extra sheets), so
`update()` does nothing until `this.ready`. A one-second `tickShift()` timer
runs the clock, patience drain, music intensity, shift events and
`tickReservations()` (holding tables, no-shows).

```mermaid
flowchart TD
    A[updateActors: every NPC and guest walking a path] --> B[Pad.poll]
    B --> C{shift active?}
    C -- no --> Z[result card input only]
    C -- yes --> D[maybeJoinByPad: player 2 joins]
    D --> E[for each player: usePlayer, movement,<br/>tray position, updateTarget]
    E --> F[updateCoopCamera]
    F --> G[updateGuests: patience, eating, quirks]
    G --> H[updateCombo]
    H --> I[handleSpawning: parties arrive on schedule]
    I --> J[updateHost: hostOrder — player's pick, bookings, walk-ins<br/>updateBarWaiting / updateBartender]
    J --> K[updateFoodRunners / updateBussers / updateManager]
    K --> L[updateAttention: table markers]
    L --> M[tutorial, edge arrows, HUD]
```

## An order, end to end

```mermaid
sequenceDiagram
    actor W as Waiter
    participant T as Table
    participant B as Bar
    participant K as Kitchen (cook at a station)
    participant P as The pass (readyFood)
    participant R as Food runner
    W->>T: visit: take drink orders
    T->>B: readyDrinks.push (no prep time)
    W->>B: pick up (tray-capped)
    W->>T: deliver drinks, take food orders
    T->>K: startCookPrep(guest, dish)<br/>station from the menu item
    Note over K: PREP_MS × prepMult (× 1.6 during a backup)<br/>22% of special requests come out wrong
    K->>P: readyFood.push({ guest, item, wrong })
    alt the waiter gets there first
      W->>P: pickupFood: wrong dishes sent back, good ones on the tray
      W->>T: serveFood
    else a runner claims it
      R->>P: claim (careful runners send wrong ones back)
      R->>T: serveFood
    end
    Note over T: eating, then the dessert window, then wants the check
    W->>T: drop the check: payCheck() → bill + tip
```

Whoever shifts an item off a shared queue first owns it; JavaScript is
single-threaded, so there's no other locking. Every async step re-checks the
guest's state, so a guest who left angry mid-flight is dropped cleanly
(`dropOrdersFor()` scraps their items at the bar, the pass and on trays).

## Staff AI

Every walking NPC uses `walkActorTo(actor, x, y, onArrive, msPerTile, { approach })`:
a BFS path followed per frame by `updateActors()`. A new call replaces the old
walk. `approach: true` stops beside the target instead of on it.

```mermaid
stateDiagram-v2
    state "Host" as H {
        [*] --> idle
        idle --> fetching: party at the front of the queue, table free
        fetching --> escorting: reaches the party
        escorting --> returning: guests seated
        returning --> idle
    }
    state "Bartender (bar guests)" as BT {
        state "idle" as b_idle
        state "returning" as b_returning
        [*] --> b_idle
        b_idle --> serving: a bar guest needs a drink
        serving --> pouring: order taken
        pouring --> delivering: about 0.9 s
        delivering --> b_returning
        b_returning --> b_idle
    }
```

```mermaid
stateDiagram-v2
    state "Food runner" as R {
        state "returning to dish return" as returning_dish
        [*] --> idle
        idle --> fetching: a dish is ready
        fetching --> delivering: at the station
        delivering --> returning: serveFood
        idle --> bussing: dirty table and no busser on shift
        bussing --> returning_dish: plates picked up
        returning_dish --> returning: at the dish return
        returning --> idle
    }
    state "Busser" as BU {
        state "idle" as bu_idle
        state "bussing" as bu_bussing
        [*] --> bu_idle
        bu_idle --> bu_bussing: dirty table
        bu_idle --> mopping: spill (care 2+)
        bu_idle --> wandering: nothing to do
        wandering --> bu_idle
        bu_bussing --> bu_idle
        mopping --> bu_idle
    }
    state "Manager" as M {
        state "idle" as m_idle
        [*] --> m_idle
        m_idle --> walking: impatient table, wrong dish or critic
        walking --> visiting
        visiting --> m_idle: apologise / comp / greet
    }
```

Cooks don't walk: each stands at its station (`plan.stations.<key>`) and
steam rises while a dish cooks there.

## Career data flow

```mermaid
flowchart LR
    Save[(localStorage<br/>waiting-game.career)] -->|loadCareer| C[career object]
    C -->|dayConfig: day, rating,<br/>restaurant cfg, theme cfg| Cfg[day config]
    C -->|modsFor: upgrades,<br/>restaurant mods| Mods[mods]
    Cfg --> GG[GuestGen.generateDay] --> Sched[schedule of parties]
    Cfg --> Ev[planShiftEvents]
    Mods --> Shift[Game shift]
    Sched --> Shift
    Ev --> Shift
    Shift -->|served, angry, earned,<br/>satisfaction, review| FD[finishDay: stars, money, day + 1]
    FD --> WK[recordDayForWeek: goals, payout on day 7]
    FD --> EOD[endOfDay: wages, morale, quits, xp]
    FD --> ACH[recordShift: achievements]
    FD --> Save
```

Theme `mods` (from `calendar.js`) are applied on top of `modsFor()` in
Game's `create()`. The Daily Challenge uses `dailyConfig(date)` and
`DAILY_MODS` instead, seeds every random draw from the date, and never
touches the career save.

## Local co-op

The game was written for one waiter, with state on the scene (`this.waiter`,
`this.carrying`, `this.moving`…). Rather than rewrite every function, each
player keeps their own copy of the fields in `GameScene.PLAYER_FIELDS`:

```mermaid
flowchart LR
    P1[(player 1 fields)] -- usePlayer --> S[this.waiter, this.carrying, ...]
    P2[(player 2 fields)] -- usePlayer --> S
    S --> Fn[existing code:<br/>interact, handleMovement, updateTarget]
```

`update()` swaps each player in turn, runs movement and targeting, then
leaves player 1 active for shared work. Key handlers use
`withPlayer(p, fn)`. Code that must touch every tray (dropping orders for a
guest who left) uses `mapTrays(fn)`. `Gamepad.js` tracks pads by index, so
each player reads their own controller; menus accept any.

## Saved data

All keys live in `localStorage`. Nothing leaves the device.

| Key | Holds | Written by |
| --- | --- | --- |
| `waiting-game.career` | Day, money, upgrades, staff, candidates, week, regulars, reviews, restaurants | `career.js` (`saveCareer`) |
| `waiting-game.achievements` | Unlocked achievements (with dates) and lifetime counters | `achievements.js` |
| `waiting-game.settings` | Volumes, vibration, colour-blind palette, tutorial done, key bindings (`keys`) | `core/Settings.js`, `core/Keys.js` |
| `waiting-game.best-score` | Free Shift best | Game |
| `waiting-game.daily.<YYYY-MM-DD>` | Daily Challenge best for that date | Game |
| `waiting-game.floorplan` | Custom floor plan | Floor Plan Editor |
| `waiting-game.guests` | Free Shift guest roster | Guests & Staff Editor |
| `waiting-game.npcs` | Staff looks and badges | Guests & Staff Editor |
| `waiting-game.menu` | Custom menu | Menu Editor |
| `waiting-game.components` | Components catalog and uploaded images | Components editor |

Each editor also exports and imports its data as JSON, so designs can be
shared without an account. **Export progress** (Settings on the title
screen, `Storage.exportProgress()`) writes every `waiting-game.*` key into one
file (`{ game, kind: 'progress', version: 1, saved, data }`); **Import
progress** checks it (`checkProgress()`), asks, replaces those keys
(`importProgress()`) and reloads. Saves carry a `version`; loaders fill in fields
added since (`loadCareer()`, `ensureStaff()`).

## Art pipeline

```mermaid
flowchart LR
    List[tools/sprites.py<br/>the sprite list] -->|python3 tools/sprites.py| Gen[sprites.json<br/>docs/SPRITES.md<br/>src/data/artNames.js]
    Artist[Finished PNGs in art-src/<br/>16 px art at 3×] -->|python3 tools/sprites.py check| Report[delivered / missing / wrong size]
    Artist --> Build
    List --> Build[python tools/build_original_art.py]
    Build --> Sheets[game-assets/art/<br/>sheets and character atlas]
    Build --> Index[game-assets/asset-index*<br/>painted frames per sheet]
    Build --> Cache[game-assets/art/cache.json<br/>offline file list]
    Index --> Game[art name → is it painted?<br/>use it, or draw a stand-in]
```

- Sprites are named (`service/tray`, `venue/jukebox`, `ui/logo`) and the
  code asks for them with `art(name)`. A sprite that isn't drawn yet gets a
  drawn stand-in, so features ship before their art.
- The five newer sheets (`service`, `menu`, `emotes`, `venue`, `ui`) assign
  frames in list order. **Only append** to them, or saved designs point at
  the wrong frames.
- New cast members (`NEW_CAST`) join the character atlas once their idle
  strip is delivered; until then the game borrows a preset look and a name
  badge.
- 494 sprites are listed; 458 are delivered and 36 new specs (the food
  truck, seasonal dishes, a reserved sign, three medals) wait for art
  (`python3 tools/sprites.py check`, [ROADMAP.md](ROADMAP.md#sprite-art-status)).
  Everything they're for already works with stand-ins.
- Interface art: `ui/logo`, 3-slice `ui/button*`, 9-slice `ui/panel`,
  `ui/icon-*` (menu buttons), `ui/upgrade-*` (Shop cards and staff roles),
  `ui/sign-*` (restaurant cards), `ui/ach-*` (Journal medals).

## Offline and deployment

```mermaid
flowchart LR
    PR[pull request] --> Test[GitHub Actions:<br/>test.yml smoke test]
    Tag[tag vX.Y.Z or a manual run] --> Rel[release.yml:<br/>release notes from CHANGELOG]
    Push[push to main] --> GA[GitHub Actions:<br/>deploy-pages.yml] --> Pages[GitHub Pages]
    Pages --> Browser
    Browser -->|register| SW[sw.js]
    SW -->|install: app shell + cache.json list + Phaser| Cache[(Cache Storage<br/>waiting-game-vNN)]
    Browser -->|fetch| SW
    SW -->|network first, copy into cache| Net((network))
    SW -.offline: fall back to cache.-> Cache
```

- `sw.js` lists every `src/` file in `SHELL`. **Adding a module means adding
  it there and bumping `CACHE`** (`waiting-game-v40` at the time of writing),
  or installed copies won't pick it up offline.
- Requests go network-first, so an online player always gets the newest
  code; the cache is the offline fallback.
- The workflow uploads the repository as-is; there is nothing to build.
- `test.yml` runs `tests/smoke.mjs` (Playwright, headless Chromium) on every
  pull request and push to `main`: boot, a Free Shift, a career day to its
  card, the Daily Challenge, the Shop, every restaurant, reservations, the
  food truck's window, a touch tap, a controller, the editors and the
  Journal. Screenshots are uploaded as an artifact.
- `release.yml` makes GitHub releases from `CHANGELOG.md`
  (`tools/release_notes.py`): on a pushed `vX.Y.Z` tag, or by hand for one
  version or every version in `tools/releases.json`.

## Conventions

- Plain ES modules, no bundler. Serve over HTTP (`file://` blocks module imports).
- `import * as Phaser` from the pinned CDN URL in every file that needs it.
- Rules and numbers live in `src/data/`; scenes render and call into them.
- Features that need art check `art(name)` / `isPainted` and draw a stand-in until it exists.
- Default content (menu, floor plan, staff, components) is data, in exactly
  the shape the editors export.
- Phaser reuses scene objects, so `create()` resets every per-shift field.
