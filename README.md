# Phaser Waiting Game

A browser-based waiting-tables simulation built with [Phaser 3](https://phaser.io),
with original pixel art. It's a PWA — installable, works offline, no backend.

![A dinner rush: guests ordering, the health inspector visiting, a combo running](docs/media/dinner-rush.gif)

Seat guests, take orders, pick up food from the kitchen, deliver before patience
runs out. Design your own floor plans and guest rosters in the in-app editors.

## Run it

The project ships as plain HTML + ES modules — no build step. Serve the folder
over HTTP (ESM imports won't load from `file://`):

```bash
python -m http.server 8080
# then open http://127.0.0.1:8080
```

Or any static server will do (`npx serve`, `php -S`, etc.).

### Controls

- **WASD / Arrow keys** — move the waiter (diagonals work)
- **E / Space** — act on whatever's outlined: take orders, pick up, deliver,
  clear a table. Anything within about a tile and a half counts.
- **Esc / P** — pause (volume, restart, quit); **Enter** continues from result cards

On touch: drag on the left half to steer (analog), tap anywhere to act.

With a controller: left stick or d-pad to move, **A** (or X) to act, **Start**
to pause; on menus and cards A picks the highlighted button and B backs out.

Settings (pause menu or main menu) have music and effects volume, a
**vibration / rumble** switch (phones and controllers) and a
**colour-blind friendly** palette for the patience bars. The music speeds up
and adds layers as the room fills up.

## What's in the box

- **Career mode** — days that get busier, random guests with lunch and
  dinner rushes, a star rating, money from checks and tips, and an upgrade
  shop between days (hire runners, bigger tray, faster kitchen, cosier
  room, running shoes, a bigger section). Progress saves. **Free Shift**
  plays your own guest roster instead.
- **Real table service** — drinks, food, guests eat, then you bring the
  check; tips depend on how long they waited. When a guest finishes their
  main, a pink bubble with a ring appears: get there before the ring runs
  out to offer dessert or another round. Happier guests say yes more often,
  and every extra goes on the bill (and the tip).
- **Guests with personalities** (career, from day 2) — **families** bring
  kids, who get restless sooner and sometimes knock a drink over (mop it up
  on your next visit, or the whole table gets impatient faster); couples on a
  **date night** tip extra if you leave them alone while they eat; a guest
  who leaves happy may become a **regular**, and when they come back you're
  asked "The usual?" — remember their order for a much bigger tip. From day
  3 a **food critic** sometimes comes in disguise (watch for someone taking
  notes): their review counts heavily toward the day's stars.
- **Busier, messier shifts** — guests sometimes have a **special request**
  ("no onions"), shown on their order ticket. The kitchen gets about one in
  five wrong: you spot it at the pass and send it back, but a fast runner
  will happily deliver it (no tip). **Careful** runners check and send it
  back themselves, but walk slower; runners tire after many deliveries in a
  row. Chain useful actions within 5 seconds for a **combo** (+3% tips per
  step, up to +30%); a wasted visit breaks it. From day 3, **surprises**:
  the kitchen runs out of a dish, a cook drops a tray and the kitchen slows,
  a big party walks in unannounced, or the **health inspector** visits
  (spotless room: +$15; dirty tables and spills: a fine). Allergies matter: catch a
  risky order before it reaches the kitchen.
- **More to come back for** — a **Daily Challenge** (the same guests and
  surprises for everyone on a given date, a fixed mid-career setup, your
  best score for the day, and a "Copy my result" line to share);
  **achievements** (15, kept even if you start a new career); a
  **Journal** with your achievements, lifetime totals and **guest reviews**
  written by the guests of your career as they leave; and three more shop
  upgrades: a dessert case (more yeses to dessert), kitchen training
  (fewer wrong special requests) and background music (faster meals).
- **Four restaurants** — career mode starts at The Corner Bistro; from day
  5, 9 and 13 you can buy **Route 9 Diner** (big lunch rush, counter seats,
  quick eaters, smaller checks), **Hana Sushi Bar** (two-tops, more special
  requests and allergies, generous tips) and **Skyline Rooftop** (mostly a
  dinner crowd, lots of dates, the best tips), each with its own room and
  menu. Move between the ones you own from the Shop; upgrades and money come
  with you. The sushi bar opens once its dishes are drawn (see docs/SPRITES.md).
- **Weeks and themed days** — career days fall on weekdays. Fridays and
  Saturdays are weekend rushes; Wednesdays rotate between Date Night, Rainy
  Day, Banquet Night (a booked party for your biggest table), Inspection Day
  and Critic's Table; Sundays between Family Sunday and Sunday Brunch.
  Valentine's Day, Halloween and late December bring their own themes (the
  Daily Challenge too). Each week comes with three goals and a note from the
  owner; meet them for a bonus at the end of the week.
- **Your staff** — runner positions are bought in the Shop and filled by
  hiring from three candidates a day. Each runner has speed, care (do they
  catch a wrong special request?) and stamina, a daily wage and morale:
  good days lift it, rough or overworked days wear it down, and under 15
  they quit. Experience improves them; so does training, for a fee, and a
  staff meal lifts everyone's mood.
- **Clear table markers** — every occupied table has one marker in its
  middle showing the most urgent thing it needs (yellow ! to order, green $
  for the check, the dish when it's ready to bring, a dessert to offer,
  grey dots while the kitchen works), with a count and a ring for the
  table's patience. What each guest ordered sits on the table in front of
  them. "What the markers mean" in the pause menu explains it all.
- **Bussers and a manager** — bussers clear tables and mop spills, and
  walk the floor between jobs; the floor manager apologises to the least
  patient table (+30% patience), comps a wrong dish and greets the food
  critic. Career: buy busser positions and hire them like runners, and hire
  a manager in the Shop ($40 a day); Free Shift and the Daily Challenge
  have one of each.
- **Local co-op** — a second waiter can join any shift: press A on a second
  controller, or pick "Add a second waiter" in the pause menu to play on
  one keyboard (player 1: WASD + E / Space; player 2: arrows + Enter). You
  share tips, the combo and the camera, which zooms out to keep you both in
  view; each of you carries your own tray.
- **Sound and effects** — synthesised sound effects and music (no audio
  files), pixel-art sparkles, coin bursts and confetti, steam off the stoves.
- **First-shift tutorial**, pause menu with volume settings.
- **The Corner Bistro** — the default restaurant is laid out like a real one:
  a two-row kitchen line (grill, deep fryer, sauté range, sinks, fridges, a
  prep island) behind a pass window, a bar with beer taps, stools and
  liquor shelves, a dining room of 8-tops and 4-tops in wood and tablecloths
  with guests seated on every side, all facing their table, and a lobby
  with a host podium and waiting chairs.
- **A full drinks list** — coffee, tea, cola, lemonade, orange juice,
  milkshake, draft beer, red and white wine, martini, whiskey and sparkling
  water, each with its own icon.
- **Game scene** — BFS-pathfinding guests, patience timers, order bubbles,
  scoring. Free 8-way movement, an outlined target + prompt for every action,
  "!" over tables waiting to order, edge arrows to off-screen jobs, floating
  tips, and an end-of-shift card with a best score. Plays on the default floor plan with the default roster out of the box.
- **Floor Plan Editor** — paint tiles, place tables and a spawn point, resize the
  grid, toggle layers. New tables get a style (four wood finishes, four
  tablecloths) and a seating mode (sides, ends or all round), and the editor
  previews their chairs. **Default**
  (tap twice) goes back to the built-in restaurant. Browse all 32 indexed sprite sheets; non-preloaded sheets
  load on demand. On narrow/mobile screens the toolbar's tool and layer/size/
  station rows become horizontally scrollable strips instead of shrinking
  illegibly, and a Palette/Grid tab gives the tile grid the full screen width.
  The grid itself renders on its own camera, so it's zoomable and pannable on
  every screen size — mouse wheel or the +/−/Fit buttons to zoom, right-click-drag
  or two-finger touch drag to pan, pinch to zoom on touch — independent of the
  toolbar and palette around it. Its **Component** tool paints a saved
  Components-catalog sprite and its collision default in one click, instead
  of hand-picking a frame and re-toggling Solid every time.
- **Components** — define named, reusable tile/prop presets (a sprite plus
  attributes like collision) that the Floor Plan Editor's Component tool
  paints with. Sprites come from any original restaurant sheet, or upload your
  own image — custom art is stored as embedded image data, so it round-trips
  through Export/Import and survives a reload with no separate asset files.
- **Guests & Staff Editor** — a Guests tab and a Staff tab share one
  appearance picker: 29 named guest and staff presets, or a custom look on the
  **Custom** tab (body/eyes/outfit/hairstyle/accessory, layered from the
  original layered character sheets, plus a Kid toggle and a Randomize
  button). Guests also get patience, drink/food order, and allergies; Staff
  covers the host, bartender, five cooks, and two food runners — their
  appearance and name badge are editable, though the roster itself is fixed
  (each role is tied to a spot on the floor plan). Both tabs scroll and the
  whole editor reflows into a single stacked column on narrow/mobile screens.
- **Menu Editor** — create/edit menu items: name, drink or food, a sprite
  picked from any sprite sheet, an optional tint, a kitchen station (food),
  and allergens. The Guests & Staff Editor's order dropdowns pull from this
  list.
- **Import / Export** — share floor plans, guest rosters, staff rosters,
  menus, and component catalogs (including any uploaded custom sprites) as
  JSON, from Export/Import buttons inside each editor. No backend, no
  account, no localStorage dependency for sharing. The default menu itself
  ships as `game-assets/default-menu.json`.

## Assets

The shipped sprites, effects and app icons are original pixel art for this game.
To rebuild them and the editor index from source, use Python with Pillow and Node.js:

    python tools/build_original_art.py

See [the art spec](docs/ART_SPEC.md) for palette, poses, dimensions, and asset layout,
and [the sprite list](docs/SPRITES.md) for every sprite the game needs: where each
PNG goes, its size and what to draw. Finished art goes in `art-src/`; check it with
`python3 tools/sprites.py check`, then rebuild. The game is ready for sprites it
doesn't have yet (trays, carry poses, emotes, more dishes, each restaurant's
furniture and staff, the logo, buttons and icons) and uses each one as soon as
it exists; until then it draws a matching stand-in.

The interface font is [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans),
under the SIL Open Font License 1.1 (`game-assets/fonts/OFL-PixelifySans.txt`).

Saved plans and menus retain the frame IDs used by the built-in restaurant.
If a design used other frames from the older themed palettes, replace those
selections in the editors or reset to the current defaults. Embedded custom
uploads stay with the save.

## Project layout

```
index.html              PWA shell
manifest.json           PWA manifest
sw.js                   Offline cache
src/                    Game, editor scenes, and data
tools/
  build_original_art.py Original art, texture atlas and editor index generator
  sprites.py            The sprite list (writes docs/SPRITES.md) and art-src/ checker
art-src/                Finished sprites waiting to be packed (see docs/SPRITES.md)
docs/
  ART_SPEC.md           Art direction and runtime asset layout
  SPRITES.md            Every sprite: file path, size and description
  ASSETS.md             Editor palette guide
game-assets/
  art/                  Original cast, layers, props, floors, walls, effects and icons
  default-menu.json     Default menu items
  asset-index.json      Editor sheet list
  asset-index/          Editor frame names and occupancy
```

## Tech

- **Phaser 3.90.0** via ESM CDN import — no build step, no bundler.
- **PWA** — `manifest.json` + `sw.js`, cache-first for assets, installable.
- **No backend** — all state is in localStorage or exported JSON.

## License

The code and shipped original art are provided under the [MIT License](LICENSE).
Older commits retain their historical assets and terms.
