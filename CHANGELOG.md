# Changelog

All notable changes to the Waiting Game. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The version numbers below were assigned afterwards to group the work into
milestones; the Release workflow (`.github/workflows/release.yml`) turns
each section into a tagged GitHub release. Each entry links the pull
requests it came from.

## [Unreleased]

### Changed
- The git history was rewritten to remove the third-party (LimeZu Modern
  Interiors) art that early versions shipped with. Every commit hash
  changed; the compare links below and `tools/releases.json` point at the
  new ones. Old clones need a fresh clone (or `git fetch` and
  `git reset --hard origin/main`).

### Added
- **Four more restaurants** after the franchise, each with one twist:
  - **The Daily Grind** (coffee shop, day 7, $450): half the orders are
    taken at the counter, and laptop campers make one latte last all
    morning; ask them to wrap up once they've camped a while.
  - **Nonna's Pizzeria** (day 11, $850): pizzas bake in an oven beside the
    pass. Pull them while they're golden for a better tip; leave them and
    they burn and get remade.
  - **The Prime Cut** (steakhouse, day 15, $1,300): a card asks which wine
    goes with each main. The right one adds the glass and tips more.
  - **Driftwood Tiki Bar** (day 19, $1,700): half the guests at the bar,
    three blended or shaken cocktails to mix, and a sunset rush with better
    tips. Quiet in winter, and a storm closes it at half time.
  - 22 new dishes and drinks, three mixing ingredients, venue decor, four
    staff looks and four signs are on the sprite list.
- **Weather you can see.** Every career day has weather from the real
  season (the Daily Challenge from its date): rain, storms, snow and
  heatwaves change how many come, their patience and meal times, and add
  delivery orders. Rain or snow falls across the room, storms flash and
  thunder, and indoors wet floors appear at the door: mop them before the
  people waiting lose patience. Outdoor places feel it most. The Shop shows
  the forecast.
- **Scenario challenges.** Ten set shifts from the title screen, each with
  one goal and bronze, silver and gold medals: Opening Night, The Critic's
  Table, Short-Handed, Storm Night, On a Roll, Morning Queue, Pizza Night,
  The Wine Dinner, Sunset Session and Holiday Rush. The same guests every
  try; your best medal is kept. Two achievements: Gold standard and Medal
  cabinet.
- Spanish for all of the above. Six more smoke checks (30).

### Fixed
- Restarting a shift while its effects were still loading threw "Texture
  key already in use".
- A table could show "No null? I'll have the…" when no dish was 86'd.

## [0.11.0] - 2026-12-13

Seven restaurants, a franchise, late nights, delivery, a branching story,
Spanish, and every sprite drawn. ([#42], [#43], [#44])

### Added
- **Every sprite drawn.** All 569 sprites on the list are original art now,
  including the food truck, the hotel buffet, the ballpark, the holiday
  dishes and decor, the delivery, mixing and closing-time props, the
  Courier, TruckCook and Concierge, and every medal. ([#44])
- **Story choices.** Weeks 3, 5, 7, 9 and 11 (then every other week) open
  with a decision from the owner in the Shop: host a food blogger's
  tasting, take a catering lunch, rent a festival booth, give the team a
  raise, close early for a team dinner, hold a charity night, book a
  wedding party. Each choice costs or pays, moves morale, and shapes
  particular days (more guests, a lunch rush, big tables, tips, a payout
  after the shift, an extra half star).
- **The phone.** From day 6 it rings at the host stand a few times a
  shift. Answer within 12 seconds to book a party for later that shift.
- **Seasons.** Spring, summer, autumn and winter menus by the real date
  (two dishes each, once drawn, and the chef's special comes from them),
  **Lunar New Year** (three days), **Patio Day** on summer Thursdays, and
  **Restaurant Week** (prix fixe, Monday to Thursday) every sixth week.
- **Sixth restaurant: The Grand Harbor Hotel** (day 21, $2,000), a
  breakfast buffet. Guests fetch their own food from five stations; you
  carry fresh pans from the kitchen to keep them stocked, clear the plates
  they leave between trips, and bring drinks and checks. Everyone pays $16
  a head.
- **The franchise.** Own all six restaurants to hire general managers who
  run the others and earn every day (a ledger in the Shop and a line on the
  day card), and set a **prestige** level for harder days that pay more.
- **Daily leaderboard** (optional). A single PHP file for a Cloudways PHP
  app (`server/leaderboard/`). Once it's deployed and its address is in
  `src/config.js`, players can opt in with a name in Settings, and the
  Daily Challenge card shows today's top five and their place.
- **Controllers:** button names follow your controller (Xbox-style,
  PlayStation, Nintendo), and the serve, pause, legend and zoom buttons can
  be rebound in Settings → Controls. Y / △ opens the marker legend.
- **Accessibility** in Settings: larger text, and reduced motion (no
  shake, bursts, confetti, pulsing or bobbing; on by default when the
  device asks for less motion).
- Achievements: Fully stocked, On the line, Franchise and Prestige (24 in
  all). 38 more sprite specs.
- The smoke test covers story choices, the phone, the buffet, the
  franchise and accessibility (17 checks).
- **Late nights and closing time.** From day 8, Fridays, Saturdays and
  nights out run 30 s longer at the Bistro, Diner and Rooftop with a third,
  late rush: the room dims, and the late crowd sits at the bar more, waits
  less and tips ×1.15. From day 3 the day ends with closing duties (stack
  chairs, mop, count the drawer: $4 each, $20 more and staff morale +3 for
  all of them), or lock up at the door.
- **Delivery orders.** From day 10 at the Bistro, Diner and Sushi Bar: the
  kitchen cooks the order, you pack the bag at the tablet beside the pass
  with the extras the note asks for, and hand it to the courier before
  they give up. The app keeps 15% and rates each order; a good running
  rating brings more orders.
- **Mix drinks at the bar** (optional): nine drinks with recipes. Pick the
  three ingredients and shake, stir or blend: a perfect drink tips ×1.25,
  a bad one ×0.85. The recipe card shows the first two times.
- **Seventh restaurant: Riverside Ballpark** (day 25, $2,500). Nine
  innings: the concession window rushes at the breaks, and between them
  fans in the stands put a hand up; load the hawker tray at the vendor cart
  and sell. A scoreboard, home runs and the seventh-inning stretch. The
  franchise doesn't need it.
- **Branching story and recurring guests.** Mina the food blogger, Priya's
  office and Jules and Sam come in on their story's day, remember how
  their last visit went, and decide the follow-up: Mina's Best of the City
  list or a harsh review (and a second chance), a standing Thursday lunch
  order, an anniversary dinner.
- **More holidays:** St Patrick's Day, Cinco de Mayo, the Fourth of July,
  Thanksgiving and Diwali, each with its crowd, specials and decor.
- **Spanish.** Settings → Language / Idioma; a Spanish-speaking browser
  starts in Spanish. Everything but the editors is translated.
- Achievement: Get your peanuts! (25 in all). 37 more sprite specs (569).
- Seven more smoke checks (24): late night and closing, delivery, mixing,
  the ballpark, a story branch, holiday dates, a shift in Spanish.
  `SMOKE_LANG=es` runs them all in Spanish and lists untranslated text;
  `tests/boot-time.mjs` measures the first load.

### Changed
- **Faster first load:** Phaser's minified build and the four editors
  loaded on first use. On a 10 Mbps link the first load went from 1.8 MB
  (86 requests, 3.1 s) to 850 KB (82 requests, 1.8-2.0 s).
- Overlay cards with many buttons shrink them, then use two columns, so
  they fit a phone held sideways.
- Settings is split into cards: Controls, Accessibility and the Daily
  leaderboard each have their own, so the main card fits on phones.
- Game.js is down from ~4,500 to ~2,700 lines: staff, the HUD and markers,
  co-op, shift events and the result cards moved into `src/game/` beside
  the new phone and buffet systems.
- The service worker no longer caches other sites' answers.

### Fixed
- Closing-time markers would have crashed once their art was drawn
  (`artImage()` returns a texture reference; the new `artSprite()` makes the
  image).
- The host's escort could throw if its party was cleared mid-walk.
- The Shop found its Start button by its English label.

## [0.10.0] - 2026-12-11

Reservations, a food truck, seasons, rebindable keys and controller
support everywhere. ([#37], [#38], [#39], [#40])

### Added
- **Reservations and the host stand.** From day 4 some parties book ahead
  (more on Date Night, Banquet Night, Valentine's Day and at the Rooftop).
  The host holds a table 25 seconds before the booking (a RESERVED card on
  it), a BOOKINGS panel counts down, booked parties go to the front of the
  line, and seating them within 15 seconds of arriving tips ×1.15 (late
  ×0.85). One in ten never shows. With two or more parties waiting you can
  choose at the host stand who's seated next, which also calms the line.
- **Fifth restaurant: The Rolling Fork food truck** (day 17, $1,500). Picnic
  tables, a lunch crowd and a **takeout window**: nearly half the parties
  queue at the window, where you take their order and hand it over when
  it's ready; runners hand orders over too; when the line of seven is
  full, newcomers walk on by. 36 new sprite specs for the
  truck, its menu, seasonal dishes, a reserved sign and three medals; it
  plays on stand-ins until they're drawn.
- **Specials and seasonal dishes.** Themed days have specials (about a
  third of guests order them), and from day 6 ordinary days get a chef's
  special. Valentine's Day, Halloween and the holidays add seasonal dishes
  once drawn.
- **Staff quirks:** chatty, weekend warrior, night owl, steady, tidy and
  clumsy, shown on candidates' cards.
- **The owner's story** continues for eleven weeks, and four new weekly
  goals (reservations on time, specials sold, tips, few wrong dishes)
  bring the rotation to nine sets.
- Achievements: Right this way, Chef's pick and Street food (20 in all).
- **Rebindable keys:** Settings → Controls. New keys: L for the marker
  legend, = and − to zoom.
- **Export / Import progress** in Settings: one backup file with your
  career, achievements, daily bests, settings and editor work.
- **Automated smoke test** (`tests/smoke.mjs`) on every pull request, and a
  **Release workflow** that makes GitHub releases (and itch.io devlog text)
  from this changelog.
- **Controller support everywhere you play.**
  - The Shop is fully navigable: the d-pad or stick moves to the nearest
    button in that direction, A buys, hires, trains or moves restaurant, B
    goes to the menu and Start starts the day. The Shop scrolls to follow
    focus and keeps it in place after a purchase. Arrow keys and Enter work
    the same way.
  - LB / RB zoom in a shift.
  - The action prompt names the button you're using: "(A)" with a
    controller, "E" on a keyboard ("Enter" for a keyboard player two), and
    nothing on a touchscreen.
  - The title screen's d-pad navigation follows the layout (left / right
    across the Workshop row), and its footer lists the controller buttons
    once one is connected.
  - The Journal scrolls with any controller's stick or d-pad, or the arrow
    keys.

### Changed
- Staff cards in the Shop show the drawn runner or busser icon.
- The mop bucket now appears when a busser mops a spill, not only when you do.
- Restaurant signs on the Shop cards are drawn at 2 screen pixels per art
  pixel (they were shrunk to about a quarter and the lettering blurred).

### Fixed
- **Title screen taps lost on phones.** Mobile browsers resize the page as
  the address bar slides in or out, often during a tap. The title screen
  rebuilt itself on every resize (and replayed its fade-in), destroying the
  button under the finger. Menus now re-lay out only when the size really
  changes, wait until no finger or mouse button is down, and skip the
  entrance animation on a re-layout. The Shop, Journal and cards too.
- **Fixes could take minutes to reach players.** The service worker now
  revalidates our HTML, JavaScript and JSON with the server on every load
  (a cheap 304 when unchanged) instead of trusting the browser's HTTP
  cache.
- **Touchscreens: buttons didn't respond to taps.** On touch, Phaser sends
  pointerdown *before* pointerover, and the button's hover handler reset its
  pressed state, so every button in the new interface (title, pause menu,
  Shop, Journal, cards) ignored taps. Presses are now tracked apart from the
  hover look.
- Shop upgrade cards: the Floor manager card's text overlapped once bought,
  and the "Now: … → …" lines for Faster kitchen, Kitchen training and
  Background music ran past the card. Effects are shorter ("Prep time 80%")
  and maxed cards use the full width.
- The Corner Bistro and Route 9 Diner signs read in the wrong order
  ("BISTRO / THE CORNER"); their two lines are swapped.
- On phones the STAFF header ran under the Staff meal button; the button
  now has its own line.
- A spill from a guest above or below the table was hidden under their
  chair; it now lands on the floor beside it.

## [0.9.0] - 2026-12-03

Every sprite drawn, and proper docs. ([#32], [#33], [#34], [#35], [#36])

### Added
- **The whole sprite list is drawn: 458 of 458.**
  - The title logo, 3-slice buttons, the 9-slice panel, menu icons, the
    Daily badge and a sign for each restaurant ([#33]).
  - Six staff characters: the busser, the floor manager, the health
    inspector, the diner cook, the sushi chef and the rooftop bartender, with
    carry poses for the four who carry things ([#34]). Each restaurant's kitchen and bar now
    have their own staff.
  - The spill, mop bucket, critic and dessert emotes, the Date Night and
    Valentine's heart garland, the Halloween pumpkin, the holiday wreath and
    all 17 achievement medals ([#35]).
  - An icon for each of the 11 Shop upgrades ([#36]).
- Documentation ([#32]):
  - a [gameplay guide](docs/GAMEPLAY.md) with every rule and number
  - an [architecture guide](docs/ARCHITECTURE.md) with diagrams
  - a [roadmap](docs/ROADMAP.md)
  - [contributing notes](CONTRIBUTING.md)
  - this changelog
  - screenshots, tables and diagrams in the README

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

[Unreleased]: https://github.com/CptNope/phaser-waiting-game/compare/1d1cbd1...HEAD
[0.11.0]: https://github.com/CptNope/phaser-waiting-game/compare/eebfa07...1d1cbd1
[0.10.0]: https://github.com/CptNope/phaser-waiting-game/compare/4eb6d8a...eebfa07
[0.9.0]: https://github.com/CptNope/phaser-waiting-game/compare/d4eab55...4eb6d8a
[0.8.0]: https://github.com/CptNope/phaser-waiting-game/compare/27d947c...d4eab55
[0.7.0]: https://github.com/CptNope/phaser-waiting-game/compare/aaa7184...27d947c
[0.6.0]: https://github.com/CptNope/phaser-waiting-game/compare/032e9e9...aaa7184
[0.5.0]: https://github.com/CptNope/phaser-waiting-game/compare/90a6307...032e9e9
[0.4.0]: https://github.com/CptNope/phaser-waiting-game/compare/0698218...90a6307
[0.3.0]: https://github.com/CptNope/phaser-waiting-game/compare/076d8d0...0698218
[0.2.0]: https://github.com/CptNope/phaser-waiting-game/compare/54aeafb...076d8d0
[0.1.0]: https://github.com/CptNope/phaser-waiting-game/commits/54aeafb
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
[#32]: https://github.com/CptNope/phaser-waiting-game/pull/32
[#33]: https://github.com/CptNope/phaser-waiting-game/pull/33
[#34]: https://github.com/CptNope/phaser-waiting-game/pull/34
[#35]: https://github.com/CptNope/phaser-waiting-game/pull/35
[#36]: https://github.com/CptNope/phaser-waiting-game/pull/36
[#37]: https://github.com/CptNope/phaser-waiting-game/pull/37
[#38]: https://github.com/CptNope/phaser-waiting-game/pull/38
[#39]: https://github.com/CptNope/phaser-waiting-game/pull/39
[#40]: https://github.com/CptNope/phaser-waiting-game/pull/40
[#42]: https://github.com/CptNope/phaser-waiting-game/pull/42
[#43]: https://github.com/CptNope/phaser-waiting-game/pull/43
[#44]: https://github.com/CptNope/phaser-waiting-game/pull/44
