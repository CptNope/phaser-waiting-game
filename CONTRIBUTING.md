# Contributing

Thanks for helping with the Waiting Game. This page covers running the game,
how the code is organised, the art workflow and what a pull request needs.
Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the big picture
and [AGENTS.md](AGENTS.md) for detailed notes on every system.

## Run it

There's no build step. Serve the folder over HTTP (ES modules don't load from
`file://`):

```bash
python -m http.server 8080      # or: npx serve, php -S 127.0.0.1:8080
# open http://127.0.0.1:8080
```

The service worker caches aggressively once installed. While developing,
open DevTools → Application → Service Workers and tick **Update on reload**
(or **Bypass for network**), or use a private window.

Useful in the browser console: `window.__game` is the Phaser game, so
`__game.scene.getScene('Game')` reaches the running shift.

## Where things go

| You want to change… | Look in |
| --- | --- |
| A rule or a number (upgrades, stars, day size, wages, themes, goals) | `src/data/` (`career.js`, `staff.js`, `calendar.js`, `restaurants.js`, `weather.js`) |
| A scenario challenge (its restaurant, twist, goal and medal targets) | `src/data/scenarios.js` (`SCENARIOS`); add Spanish for its name and blurb |
| Who arrives and what they order | `src/core/GuestGen.js` |
| What happens during a shift | `src/scenes/Game.js` |
| Between-day screens | `src/scenes/Shop.js`, `src/scenes/Journal.js` |
| Buttons, panels, menus, focus | `src/ui/Widgets.js`, `src/scenes/Overlay.js` |
| The default restaurant, roster and staff | `src/data/defaults.js` |
| The default menu | `game-assets/default-menu.json` |
| Achievements and reviews | `src/data/achievements.js`, `src/data/reviews.js` |
| Sounds and music | `src/core/Sfx.js` |
| Which sprites exist | `tools/sprites.py` |

## Code conventions

- **Plain ES modules.** Import Phaser as
  `import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js'`.
  The ESM build has no default export.
- **Rules in `data/`, rendering in scenes.** Data modules don't import
  Phaser, so they stay easy to reason about.
- **Adding a source file?** Add it to `SHELL` in `sw.js` and bump `CACHE`
  (`waiting-game-v37` → `v38`). Bump `CACHE` for any change players should
  get offline.
- **Art-aware features.** Ask `art('sheet/name')` (or `isPainted`) and draw a
  stand-in until the sprite exists. Never block a feature on art.
- **Scene restarts.** Phaser reuses scene objects; reset every per-shift
  field at the top of `create()`.
- **Two cameras in Game.** World objects created after `create()` must be
  hidden from the UI camera (`worldOnly()`), HUD objects from the world
  camera (`uiOnly()`), or they draw twice.
- **Saves are forward-compatible.** When you add a field to the career or
  settings, give loaders a default (`c.newThing ??= …`) so old saves load.
- **Writing style.** Player-facing text is short, plain and friendly. British
  or American spelling is fine; be consistent within a screen.

## Art

All shipped art is original. **Don't commit third-party asset-pack art**
(paid or free) to this repository, even temporarily: once it's in git
history it's hard to remove.

1. Pick a sprite from [docs/SPRITES.md](docs/SPRITES.md) (path, size, what to
   draw) and follow [docs/ART_SPEC.md](docs/ART_SPEC.md) (palette, outline,
   3/4 view, chibi proportions). Art is drawn at 16 px per tile and exported
   at 3× with nearest-neighbour scaling.
2. Save it at the path the list gives under `art-src/`.
3. Check it: `python3 tools/sprites.py check` reports delivered, missing and
   wrong-sized files.
4. Pack it: `python tools/build_original_art.py` (needs Python with Pillow,
   and Node.js). This rewrites the sheets, the character atlas, the editor
   index and the offline file list.
5. Run the game and look at it in place.

To add a sprite to the list, edit `tools/sprites.py` and run
`python3 tools/sprites.py`, which regenerates `game-assets/art/sprites.json`,
`docs/SPRITES.md` and `src/data/artNames.js`. On the `service`, `menu`,
`emotes`, `venue` and `ui` sheets **only append**: frames are assigned in
list order, and saved designs refer to frame numbers.

## Translations

The game is written in English; `src/i18n/es.js` is the Spanish dictionary,
keyed by the English text exactly as shown (see the comments at the top of
`src/core/i18n.js` for lines, separators and patterns). To find gaps, run
`SMOKE_LANG=es node tests/smoke.mjs` and read `tests/i18n-missing-es.txt`,
or play in Spanish and type `__i18nMissing` in the console. Add plain text
to `exact`; text with numbers or names in it to `patterns` (most specific
first). A new language is a new file in `src/i18n/`, an entry in
`LANGUAGES` and `DICTS` in `i18n.js`, and both files in `sw.js`'s `SHELL`.
Write new game text in plain English sentences so it translates cleanly,
and don't compare displayed text in code (buttons keep `labelEn`).

## Testing

**Automated:** `tests/smoke.mjs` drives the game in headless Chromium with
[Playwright](https://playwright.dev) and runs on every pull request
(`.github/workflows/test.yml`). Run it locally:

```bash
cd tests && npm ci && npx playwright install chromium && cd ..
node tests/smoke.mjs                 # all checks, about 5 minutes
ONLY='truck|reservations' node tests/smoke.mjs
SHOTS=shots node tests/smoke.mjs     # a screenshot per check
SMOKE_LANG=es node tests/smoke.mjs   # every check in Spanish; lists untranslated text
node tests/boot-time.mjs             # first load on a throttled 10 Mbps link (3 runs)
```

It boots the title, serves guests in a Free Shift, plays career day 1 to
its card, starts the Daily Challenge, buys in the Shop, opens every
restaurant, seats a reservation, hands over takeout at the food truck,
rebinds a key and exports progress, answers a story choice, takes a phone
booking, restocks the hotel buffet, runs a franchise day, turns on the
accessibility settings, taps with touch, plays with a controller, runs a
late night into closing time, delivers an order, mixes a perfect drink,
sells in the ballpark's stands, follows a story branch, checks the holiday
dates, nudges a coffee-shop camper, pulls golden pizzas, pairs wine with
steaks, catches the tiki bar's sunset, mops a storm's wet floor, plays a
scenario to a medal, plays in Spanish and opens the editors and Journal
(30 checks),
failing on any page error.
When you add a mode, restaurant or system, add a check.

**By hand:** before opening a pull request, play through what you touched and check the
browser console for errors. A good minimum:

| Check | How |
| --- | --- |
| Free Shift | Menu → Free Shift; play to the results card |
| Career | New Career → day 1 to the Shop, buy something, start day 2 |
| Daily Challenge | Menu → Daily Challenge to its results card |
| Phone layout and touch | DevTools device toolbar at about 390 × 800 with touch on: tap title buttons, the pause menu and Shop buttons; drag the joystick |
| Keys and saves | Settings → Controls: rebind a key and use it in a shift; Export progress, then Import it |
| Controller | Any gamepad: title and Shop navigation (buy something), moving, A to act, LB / RB zoom, Start to pause |
| Editors | Open each, save, reload, export and import |
| Offline | Build the art if you changed it, reload once online, then go offline in DevTools and reload |

For your own headless checks, copy the smoke test's setup: block
service workers in the browser context, wait for
`window.__game.scene.isActive('Menu')`, then start a scene with
`__game.scene.start('Game', { mode: 'free' })` and drive it with
`scene.interactionCandidates()`.

## The leaderboard server

`server/leaderboard/index.php` is the optional Daily Challenge leaderboard.
To work on it, run it with PHP's built-in server and SQLite (its README
shows how) and point the game at it by setting `LEADERBOARD_URL` in
`src/config.js` locally (don't commit a URL you only use for testing). Keep
it to one dependency-free file, and keep `config.php` out of git.

## Releases

Versions are milestones in `CHANGELOG.md`. To release one, move the
**Unreleased** notes under a new `## [x.y.z] - date` heading, add it to
`tools/releases.json` with its last commit, then push a `vx.y.z` tag or run
**Actions → Release** by hand. The release notes are that changelog section
(`python3 tools/release_notes.py x.y.z`). For itch.io, write a short
player-facing devlog in `docs/devlogs/x.y.z.md`.

## Pull requests

- Branch from `main` and target `main`. Avoid stacking pull requests on
  each other's branches: when a base branch is merged and deleted, the PR on
  top of it can end up merged into nothing.
- Keep each PR to one feature or fix; describe what a player will notice.
- Update the docs your change touches: [README](README.md) for features,
  [docs/GAMEPLAY.md](docs/GAMEPLAY.md) for rules and numbers, [AGENTS.md](AGENTS.md)
  for how the code works, and add a line under **Unreleased** in the
  [changelog](CHANGELOG.md).
- Screenshots or a short GIF help a lot for anything visual.

`main` deploys to GitHub Pages automatically.
