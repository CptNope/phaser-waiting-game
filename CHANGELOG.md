# Changelog

All notable changes to the Waiting Game. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The project hasn't tagged releases yet, so the version numbers below were
assigned afterwards to group the work into milestones. Each entry links the
pull requests it came from.

## [Unreleased]

### Added
- Documentation: a [gameplay guide](docs/GAMEPLAY.md) with every rule and
  number, an [architecture guide](docs/ARCHITECTURE.md) with diagrams, a
  [roadmap](docs/ROADMAP.md), [contributing notes](CONTRIBUTING.md) and this
  changelog. The README now has screenshots, tables and diagrams.

### Fixed
- Docs: the service worker is network-first with a cache fallback, not
  cache-first; there are 17 achievements, not 15; the Shop offers two runner
  and two busser candidates a day.

## [0.8.0] - 2026-12-03

Weeks, staff and a second waiter. ([#29], [#30], [#31])

### Added
- **Weeks and themed days.** Career days fall on weekdays. Fridays and
  Saturdays are weekend rushes; Wednesdays rotate between Date Night, Rainy
  Day, Banquet Night, Inspection Day and Critic's Table; Sundays between
  Family Sunday and Sunday Brunch. Valentine's Day, Halloween and late
  December bring their own themes, in the Daily Challenge too.
- **Weekly goals.** Three goals a week and a note from the owner; each goal
  met pays a reward on day 7, and all three pay a bonus. New achievement:
  Perfect week.
- **Staff hiring.** Runner positions are filled by hiring named candidates
  with speed, care and stamina, a daily wage, morale and experience.
  Training, a staff meal, letting people go; under 15 morale they quit.
- **Bussers** clear tables, mop spills and walk the floor. Busser positions
  are a new upgrade; runners only bus when no busser is on shift.
- **A floor manager** apologises to the least patient table, comps a wrong
  dish and greets the food critic. A one-time upgrade with a daily wage.
- **Local co-op.** A second waiter joins with A on a second controller, or
  from the pause menu on one keyboard (arrows + Enter). Shared money, combo
  and camera; separate trays.
- **Clear table markers.** One marker per table, in its middle, showing the
  most urgent need, a count and a patience ring. Order tickets sit on the
  table. "What the markers mean" in the pause menu.
- Venue art for Route 9 Diner, Hana Sushi Bar and Skyline Rooftop (chairs,
  stools, decor); the sushi menu is drawn, so the Sushi Bar opens.
- Sprite specs for holiday decor, the Perfect week medal, and Busser and
  Manager cast members.

### Changed
- Per-guest order bubbles, "!" and "$" over heads replaced by the table
  marker (bar guests keep theirs).
- The controller module tracks each pad separately.

## [0.7.0] - 2026-12-03

A new face. ([#28])

### Added
- Title screen with the career's restaurant drifting behind the menu, a
  pixel logo, big two-line buttons and a Workshop row for the editors.
- Shared interface kit (`src/ui/Widgets.js`): `UIButton`, 9-slice panels,
  `FocusGroup` for keyboard, mouse, touch and controller focus.
- The Pixelify Sans interface font (SIL Open Font License).
- 97 sprite specs for the next art pass: a `venue` sheet, a `ui` sheet
  (logo, buttons, panel, icons, restaurant signs, achievement medals), a mop
  bucket and four cast members (health inspector, diner cook, sushi chef,
  rooftop bartender). The game uses each one once it's drawn.

### Changed
- Overlay, Shop and Journal rebuilt on the new interface kit.

## [0.6.0] - 2026-12-01

The big gameplay expansion. ([#21], [#22], [#23], [#24], [#25], [#26], [#27])

### Added
- **Courses and upselling.** After the main a guest may take dessert or
  another round if you get there in time; extras go on the bill and the tip.
- **Guest personalities.** Families with kids (and spills), date-night
  couples, regulars with "the usual" and a food critic in disguise.
- **Shift events.** An 86'd dish, a kitchen backup, a walk-in party and the
  health inspector.
- **Special requests** that the kitchen sometimes gets wrong, a **combo**
  bonus for chained actions and **runner traits** (fast or careful).
- **Daily Challenge**, the same day for everyone, with a shareable result.
- **Achievements**, a **Journal** and **guest reviews**.
- Three upgrades: dessert case, kitchen training and background music.
- **Unlockable restaurants:** Route 9 Diner (day 5), Hana Sushi Bar (day 9),
  Skyline Rooftop (day 13), each with its own room, menu and rules.
- **Controller support**, vibration, a **colour-blind friendly** palette and
  music that speeds up as the room fills.
- An itch.io-style GIF of a dinner rush in the README.

### Fixed
- The HUD no longer overlaps the timer; the combo sits on the tray row.
- Five stacked pull requests had merged into branches that were later
  deleted; [#27] landed them on `main`.

## [0.5.0] - 2026-12-01

Original art. ([#11], [#12], [#13], [#14], [#15], [#16], [#17], [#18], [#19], [#20])

### Added
- An art direction guide ([docs/ART_SPEC.md](docs/ART_SPEC.md)) with
  reference sprites.
- The sprite list (`tools/sprites.py`), which writes
  [docs/SPRITES.md](docs/SPRITES.md) and checks delivered art in `art-src/`.
- Hooks for art that doesn't exist yet: carried trays, carry poses, eating
  animations, emotes and table props, each used once drawn.
- Every shipped sprite redrawn as original Corner Bistro pixel art: the
  environment, the cast, menu icons, effects, app icons and the layered
  customization sheets.

### Changed
- Floor tiles are seamless at any zoom; emotes are head-sized.

### Removed
- All third-party asset-pack art. Older commits keep their historical
  assets and terms.

## [0.4.0] - 2026-11-30

From prototype to game. ([#6], [#7], [#8], [#9], [#10])

### Added
- Free eight-way movement with wall sliding and corner assist; act on the
  best target within reach, outlined with a prompt.
- "!" over tables waiting to order, pickup counters, edge arrows to
  off-screen jobs, floating tips and an end-of-shift card with a best score.
- **The Corner Bistro**, a default restaurant laid out like a real one:
  kitchen line and pass, bar, dining room and lobby. Guests face their table
  from every side.
- **Career mode:** generated days, doors closing at time-up, a star rating,
  money from checks and tips, an upgrade shop and saved progress.
- Guests eat and then want the check; allergy conflicts pause for a choice;
  menu items have prices.
- Synthesised sound effects and music, pickup effects, steam off the stoves.
- A first-shift tutorial and a tray of item icons in the HUD.
- A deep fryer, bar props, twelve drinks, table styles and seats on all sides.

### Changed
- Every PNG losslessly recompressed (36.8 MB to 20.6 MB).

### Fixed
- The second shift crashed after a restart; the Running Shoes upgrade did
  nothing; a stray joystick circle; a pinch starting a tap.

## [0.3.0] - 2026-08-13

Editors.

### Added
- A layered guest appearance builder and a data-driven **Menu Editor**.
- The Guest Editor became the **Guests & Staff** editor; all editors scroll
  and reflow on narrow screens.
- Floor plan import / export inside its editor; a zoomable, pannable,
  touch-friendly grid.
- A **Components** catalog: named sprite + collision presets, including
  uploaded images.

## [0.2.0] - 2026-08-07

A real restaurant floor. ([#1], [#2], [#3], [#4], [#5])

### Added
- A bar area and bartender, and drink-then-food ordering.
- A cap of three active tables; the bartender serves bar guests on foot.
- A five-station kitchen with cooks, food runners and table bussing.
- Whole-table ordering and a multi-item carry tray.

### Changed
- Visiting a table refills its patience.

## [0.1.0] - 2026-08-07

First playable.

### Added
- A Phaser 3 PWA waiting-tables sim with a Floor Plan Editor.
- Touch controls, a virtual joystick and player-controlled zoom.
- A host who seats parties from a waiting queue; multi-tile tables.
- Responsive rendering, a separate UI camera and GitHub Pages deployment.

[Unreleased]: https://github.com/CptNope/phaser-waiting-game/compare/b2f3b8b...HEAD
[0.8.0]: https://github.com/CptNope/phaser-waiting-game/compare/31875a6...b2f3b8b
[0.7.0]: https://github.com/CptNope/phaser-waiting-game/compare/0ba4d3e...31875a6
[0.6.0]: https://github.com/CptNope/phaser-waiting-game/compare/f3d4a77...0ba4d3e
[0.5.0]: https://github.com/CptNope/phaser-waiting-game/compare/e38b2d2...f3d4a77
[0.4.0]: https://github.com/CptNope/phaser-waiting-game/compare/be4e95a...e38b2d2
[0.3.0]: https://github.com/CptNope/phaser-waiting-game/compare/fe6807e...be4e95a
[0.2.0]: https://github.com/CptNope/phaser-waiting-game/compare/63feb62...fe6807e
[0.1.0]: https://github.com/CptNope/phaser-waiting-game/commits/63feb62
[#1]: https://github.com/CptNope/phaser-waiting-game/pull/1
[#2]: https://github.com/CptNope/phaser-waiting-game/pull/2
[#3]: https://github.com/CptNope/phaser-waiting-game/pull/3
[#4]: https://github.com/CptNope/phaser-waiting-game/pull/4
[#5]: https://github.com/CptNope/phaser-waiting-game/pull/5
[#6]: https://github.com/CptNope/phaser-waiting-game/pull/6
[#7]: https://github.com/CptNope/phaser-waiting-game/pull/7
[#8]: https://github.com/CptNope/phaser-waiting-game/pull/8
[#9]: https://github.com/CptNope/phaser-waiting-game/pull/9
[#10]: https://github.com/CptNope/phaser-waiting-game/pull/10
[#11]: https://github.com/CptNope/phaser-waiting-game/pull/11
[#12]: https://github.com/CptNope/phaser-waiting-game/pull/12
[#13]: https://github.com/CptNope/phaser-waiting-game/pull/13
[#14]: https://github.com/CptNope/phaser-waiting-game/pull/14
[#15]: https://github.com/CptNope/phaser-waiting-game/pull/15
[#16]: https://github.com/CptNope/phaser-waiting-game/pull/16
[#17]: https://github.com/CptNope/phaser-waiting-game/pull/17
[#18]: https://github.com/CptNope/phaser-waiting-game/pull/18
[#19]: https://github.com/CptNope/phaser-waiting-game/pull/19
[#20]: https://github.com/CptNope/phaser-waiting-game/pull/20
[#21]: https://github.com/CptNope/phaser-waiting-game/pull/21
[#22]: https://github.com/CptNope/phaser-waiting-game/pull/22
[#23]: https://github.com/CptNope/phaser-waiting-game/pull/23
[#24]: https://github.com/CptNope/phaser-waiting-game/pull/24
[#25]: https://github.com/CptNope/phaser-waiting-game/pull/25
[#26]: https://github.com/CptNope/phaser-waiting-game/pull/26
[#27]: https://github.com/CptNope/phaser-waiting-game/pull/27
[#28]: https://github.com/CptNope/phaser-waiting-game/pull/28
[#29]: https://github.com/CptNope/phaser-waiting-game/pull/29
[#30]: https://github.com/CptNope/phaser-waiting-game/pull/30
[#31]: https://github.com/CptNope/phaser-waiting-game/pull/31
