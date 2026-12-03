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
| A rule or a number (upgrades, stars, day size, wages, themes, goals) | `src/data/` (`career.js`, `staff.js`, `calendar.js`, `restaurants.js`) |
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
  `import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.js'`.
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

## Testing

There's no automated test suite yet (it's on the [roadmap](docs/ROADMAP.md#next)).
Before opening a pull request, play through what you touched and check the
browser console for errors. A good minimum:

| Check | How |
| --- | --- |
| Free Shift | Menu → Free Shift; play to the results card |
| Career | New Career → day 1 to the Shop, buy something, start day 2 |
| Daily Challenge | Menu → Daily Challenge to its results card |
| Phone layout and touch | DevTools device toolbar at about 390 × 800 with touch on: tap title buttons, the pause menu and Shop buttons; drag the joystick |
| Controller | Any gamepad: title and Shop navigation (buy something), moving, A to act, LB / RB zoom, Start to pause |
| Editors | Open each, save, reload, export and import |
| Offline | Build the art if you changed it, reload once online, then go offline in DevTools and reload |

Headless checks with [Playwright](https://playwright.dev) work well: block
service workers in the browser context, wait for
`window.__game.scene.isActive('Menu')`, then start a scene with
`__game.scene.start('Game', { mode: 'free' })` and drive it with
`scene.interactionCandidates()`.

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
