# Waiting Game

**A cozy waiting-tables sim with original pixel art.** Seat guests, take
orders, run plates from the pass, drop the check before patience runs out,
and grow one little bistro into four restaurants with a staff of your own.

[**▶ Play in your browser**](https://cptnope.github.io/phaser-waiting-game/) ·
[Gameplay guide](docs/GAMEPLAY.md) ·
[Changelog](CHANGELOG.md) ·
[Roadmap](docs/ROADMAP.md)

![Phaser 3.90](https://img.shields.io/badge/Phaser-3.90-8a2be2)
![No build step](https://img.shields.io/badge/build-none-2ea44f)
![PWA, works offline](https://img.shields.io/badge/PWA-offline-0a7bbb)
![Original pixel art](https://img.shields.io/badge/art-original-e07a5f)
![MIT License](https://img.shields.io/badge/license-MIT-blue)

![A dinner rush: guests ordering, the health inspector visiting, a combo running](docs/media/dinner-rush.gif)

It's a PWA: install it from the browser and it plays offline. It runs on
desktop, phone and tablet, with keyboard, touch or a controller, and a
friend can join as a second waiter.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How to play](#how-to-play)
- [Modes](#modes)
- [Career at a glance](#career-at-a-glance)
- [Controls](#controls)
- [Workshop: the editors](#workshop-the-editors)
- [Run it locally](#run-it-locally)
- [Project layout](#project-layout)
- [Documentation](#documentation)
- [Tech](#tech)
- [Credits and license](#credits-and-license)

## Features

| | |
| --- | --- |
| 🍽️ **Real table service** | Drinks, then food, then dessert or another round, then the check. One visit handles the whole table. Tips depend on how long they waited. Mix cocktails, shakes and lemonade by hand at the bar for a bigger tip. |
| 🌙 **Late nights and delivery** | Friday and Saturday nights run late with a bar crowd, then you close up: stack chairs, mop, count the drawer. A delivery app pings at the Bistro, Diner and Sushi Bar: pack the bag with what the note asks for and beat the courier's clock. |
| 🧭 **Readable floor** | One marker per table shows the most urgent need, with a count and a patience ring. Orders sit on the table. Edge arrows point at jobs off screen. |
| 👪 **Guests with personalities** | Families with kids (and spills), date-night couples, regulars who want "the usual", and a food critic in disguise. Special requests and allergies. |
| 📖 **Reservations** | Booked parties at set times: the host holds a table, on-time seating tips better, some never show. Answer the phone at the host stand to take bookings mid-shift, and choose who's seated next. |
| 🎲 **Surprises** | The kitchen runs out of a dish, a cook drops a tray, a big party walks in, or the health inspector visits. |
| 📅 **Weeks, seasons and stories** | Weekend rushes, Date Night, Rainy Day, Banquet Night, Family Sunday, Brunch, summer Patio Days, Restaurant Week and real holidays (Lunar New Year, St Patrick's Day, Cinco de Mayo, the Fourth of July, Thanksgiving and Diwali among them), each with its specials, plus a menu for each season. Three goals a week with a bonus, an owner's story told week by week, and choices that shape the weeks after: Mina the food blogger, Priya's office and a wedding couple come back, remember how it went, and lead to new stories. |
| 👥 **Your staff** | Hire food runners and bussers with their own stats, quirks, wages and morale; train them, feed them, keep them happy. Add a floor manager. |
| 🏙️ **Eleven restaurants and a franchise** | The Corner Bistro, Route 9 Diner, Hana Sushi Bar, Skyline Rooftop, The Rolling Fork food truck (with a takeout window), The Grand Harbor Hotel's breakfast buffet and Riverside Ballpark (innings, a concession window and selling in the stands), each with its own room, menu, crowd and rules. Own the first six and hire general managers to run the rest, then raise the prestige. After that: The Daily Grind coffee shop (a counter queue and laptop campers), Nonna's Pizzeria (pull pizzas from the oven while they're golden), The Prime Cut steakhouse (pick the wine for every main) and Driftwood Tiki Bar (blended drinks, a sunset rush, quiet out of season). |
| 🌦️ **Weather you can see** | Rain, storms, snow and heatwaves by the season: fewer or more guests, patience and meal times nudged, more delivery orders, rain or snow falling across the room, lightning, and wet floors at the door to mop. Outdoor places feel it most; the Shop shows tomorrow's forecast. |
| 🛒 **Upgrades** | Eleven upgrades between days: bigger tray, faster kitchen, cosier room, running shoes, a bigger section, a dessert case and more. |
| 🏆 **Reasons to come back** | A Daily Challenge (the same day for everyone, with an optional shared leaderboard), ten Scenario challenges with bronze, silver and gold medals, 27 achievements and a Journal of guest reviews. |
| 🌐 **English or Spanish** | Settings → Language / Idioma. A Spanish-speaking browser starts in Spanish. |
| 🎮 **Play your way** | Keyboard or controller (both rebindable, with your controller's own button names) or touch; local co-op for two; larger text, reduced motion, vibration, a colour-blind palette, and music that speeds up as the room fills. |
| 🛠️ **Make it yours** | Editors for the floor plan, components, guests and staff, and the menu. Share designs as JSON. |
| 📴 **Offline, no account** | A static PWA: no sign-up, and nothing leaves your device unless you join the daily leaderboard. Export your progress to a file to back it up or move it to another device. |

## Screenshots

| | |
| --- | --- |
| ![Title screen with the restaurant behind the menu](docs/media/title.png) | ![A busy shift: table markers, a busser and the floor manager](docs/media/shift.png) |
| **Title screen.** Your career's restaurant drifts behind the menu. | **A shift.** One marker per table; a busser and the manager on the floor. |
| ![The Shop's staff section: hired staff and candidates](docs/media/shop-staff.png) | ![The pause menu's legend explaining the markers](docs/media/legend.png) |
| **The Shop.** Hire, train and pay your staff; buy restaurants. | **What the markers mean**, from the pause menu. |

## How to play

Every guest goes through the same steps. Stand next to a table and press
**E** (or tap, or **A**) to do everything it needs at once.

```mermaid
flowchart TD
    A([Party arrives]) --> B[Host seats them]
    B --> C[Take drink orders]
    C --> D[Bring drinks from the bar]
    D --> E[Take food orders]
    E --> F[Kitchen cooks]
    F --> G[You or a runner bring it]
    G --> H[They eat]
    H --> I{Dessert or<br/>another round?}
    I -- yes --> F
    I -- no --> J[Drop the check]
    J --> K([Bill + tip])
    K --> L[Bus the table]
```

- **Watch the markers.** A yellow **!** means they're ready to order, a
  green **$** means they want the check, a dish means it's ready to bring, a
  dessert means offer it before the ring runs out, grey dots mean the
  kitchen's on it. The ring shows patience.
- **Visiting a table refills its patience**, so checking in is service.
- **Carry more per trip.** Your tray holds 4 items (more with upgrades): pick
  up several orders at the bar or pass at once.
- **Chain actions** within 5 seconds for a combo: +3% tips per step, up to +30%.
- **Catch allergies.** If a guest orders something they can't have, offer
  a safe dish.

The [gameplay guide](docs/GAMEPLAY.md) has every rule and number.

## Modes

| Mode | What it is |
| --- | --- |
| **Career** | Days that get busier, a star rating, money, upgrades, staff, weeks with goals and story choices, six more restaurants to unlock, then a franchise. Saves automatically. |
| **Daily Challenge** | The same guests and surprises for everyone on a given date, with a fixed mid-career setup. Keep your best score, copy a result line to share, and (if you join) see today's board. |
| **Scenarios** | Ten set shifts, each at one restaurant with a twist (a critic booked in, no busser or runner, a storm, a morning queue, pizza night, a wine dinner, a sunset session…) and one goal. Bronze, silver or gold; your best medal is kept. |
| **Free Shift** | Your own guest roster from the editors, with a full staff and no stakes. |

## Career at a glance

```mermaid
flowchart LR
    D1[Day 1<br/>tutorial] --> D2[Day 2<br/>families, dates,<br/>regulars, requests]
    D2 --> D3[Day 3<br/>critic, surprises,<br/>big parties]
    D3 --> D4[Day 4<br/>reservations]
    D4 --> D5[Day 5<br/>two surprises a shift<br/>Diner opens]
    D5 --> D6[Day 6<br/>chef's specials]
    D6 --> D9[Day 9<br/>Sushi Bar opens]
    D6 --> P[Day 6<br/>the phone rings]
    D9 --> D13[Day 13<br/>Rooftop opens]
    D13 --> D17[Day 17<br/>food truck opens]
    D17 --> D21[Day 21<br/>hotel buffet opens]
    D21 --> F[First six owned<br/>franchise, prestige]
    D21 --> D25[Day 25<br/>ballpark opens]
    F --> W2[After the franchise:<br/>coffee shop day 7, pizzeria day 11,<br/>steakhouse day 15, tiki bar day 19]
```

| Restaurant | Opens | Crowd | Tips |
| --- | --- | --- | --- |
| 🍷 The Corner Bistro | Start | A bit of everything, lunch and dinner rushes | ×1 |
| 🍔 Route 9 Diner | Day 5, $300 | Big lunch rush, counter seats, quick eaters | ×0.9 |
| 🍣 Hana Sushi Bar | Day 9, $700 | Two-tops, more special requests and allergies | ×1.15 |
| 🌆 Skyline Rooftop | Day 13, $1,100 | Dinner crowd, lots of date nights, more bookings | ×1.3 |
| 🌮 The Rolling Fork | Day 17, $1,500 | Lunch crowds, nearly half takeout at the window | ×0.85 |
| 🏨 The Grand Harbor Hotel | Day 21, $2,000 | Breakfast buffet: guests help themselves, you keep the stations stocked | ×0.9 |
| ⚾ Riverside Ballpark | Day 25, $2,500 | Nine innings: a window rush at each break, fans in the stands buying from your hawker tray | ×0.85 |
| ☕ The Daily Grind | Day 7, $450, after the franchise | Morning queue at the counter (half the orders), laptop campers who stay all morning | ×0.85 |
| 🍕 Nonna's Pizzeria | Day 11, $850, after the franchise | Big families; pizzas come out of the oven and must be pulled while they're golden | ×1 |
| 🥩 The Prime Cut | Day 15, $1,300, after the franchise | Dinner and late nights, date nights; pick the wine for each main | ×1.35 |
| 🌺 Driftwood Tiki Bar | Day 19, $1,700, after the franchise | Half at the bar, blended drinks, a sunset rush; quiet in winter, shuts early in a storm | ×1.1 |

| Weekday | Theme |
| --- | --- |
| Monday, Tuesday, Thursday | Ordinary day (summer Thursdays: Patio Day) |
| Wednesday | Rotates: Date Night, Rainy Day, Banquet Night, Inspection Day, Critic's Table |
| Friday, Saturday | Weekend rush |
| Sunday | Alternates: Family Sunday, Sunday Brunch |
| 14 Feb, Lunar New Year, 17 Mar, 5 May, 4 Jul, 31 Oct, Diwali, Thanksgiving, 18–31 Dec | Valentine's Day, Lunar New Year, St Patrick's Day, Cinco de Mayo, Fourth of July, Halloween, Diwali, Thanksgiving, Holiday Party Season |
| Weeks 4, 10, 16… | Restaurant Week, Monday to Thursday |

Between days the **Shop** has upgrades, your staff and candidates to hire, the
week's goals (and some weeks a decision from the owner), your restaurants and,
once you own the first six, the franchise. Full tables are in the
[gameplay guide](docs/GAMEPLAY.md#upgrades).

## Controls

| Action | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Move | WASD or arrow keys | Left stick or d-pad | Drag on the left half |
| Act on what's outlined | E or Space | A / ✕ (or X / □) | Tap anywhere |
| Pause | Esc or P | Start / Options | ≡ button |
| Zoom | Mouse wheel, = and − | LB / RB | Pinch, or + / − |
| Marker legend | L | Y / △ | Pause menu |
| Menus and the Shop | Arrows, Enter, Esc | D-pad or stick, A, B (Start starts the day) | Tap, drag to scroll |

**Co-op:** press **A** on a second controller to join, or pause and pick
**Add a second waiter** to share one keyboard (player 1: WASD + E / Space,
player 2: arrows + Enter). You share money, the combo and the camera; each
waiter has their own tray.

Player one's keys and the controller's buttons can be changed in
**Settings → Controls**; on-screen prompts name your controller's buttons
(Xbox-style, PlayStation or Nintendo).

**Settings** on the title screen: music and effects volume, **Controls**,
**Accessibility** (larger text, reduced motion, colour-blind friendly
colours, vibration), the **Daily leaderboard** (opt in with a name, when
this copy has one), **Export / Import progress** (one backup file with your
career, achievements and editor work) and replaying the tutorial. The
pause menu has the volumes, vibration and colours.

## Workshop: the editors

The title screen's Workshop row opens four editors. They shape The Corner
Bistro and Free Shift; each has its own Export and Import, so designs can be
shared as JSON files.

| Editor | What you can do |
| --- | --- |
| **Floor Plan** | Paint floors and objects, place tables (four wood finishes, four tablecloths, seating on the sides, ends or all round), the bar, kitchen stations, host stand, waiting seats and more. Zoom and pan with mouse, trackpad or touch. **Default** (tap twice) restores the built-in restaurant. |
| **Components** | Save named sprite + collision presets, including images you upload, and paint them in one click. |
| **Guests & Staff** | Build the Free Shift roster: 29 preset looks or a custom one (body, eyes, outfit, hair, accessory), orders, patience and allergies. Restyle the host, bartender, cooks and runners. |
| **Menu Items** | Add dishes and drinks: name, sprite, tint, kitchen station, price and allergens. |

## Run it locally

No build step: serve the folder over HTTP (ES modules don't load from
`file://`).

```bash
python -m http.server 8080
# then open http://127.0.0.1:8080
```

Any static server works (`npx serve`, `php -S`, …). Pushing to `main` deploys
to GitHub Pages through `.github/workflows/deploy-pages.yml`. Every pull
request runs a browser smoke test (`tests/smoke.mjs`, `.github/workflows/test.yml`);
releases are cut from the changelog by `.github/workflows/release.yml`. The
optional daily leaderboard is one PHP file in `server/leaderboard/` (see its
README for deploying it on Cloudways); set its address in `src/config.js`. See
[CONTRIBUTING.md](CONTRIBUTING.md) for development tips, the art workflow and
how to test.

## Project layout

```
index.html              PWA shell (loads the font, starts src/main.js)
manifest.json           PWA manifest
sw.js                   Service worker: app shell + every art file, network-first
src/
  main.js               Phaser config and scene list
  scenes/               Boot, Menu, Game, Shop, Journal, Controls, Overlay and the four editors
  game/                 Game-scene systems mixed into the Game scene: staff, HUD, co-op, events,
                        cards, reservations, the phone, takeout, the buffet, late night and closing,
                        delivery, drink mixing, the ballpark, recurring story guests
  data/                 Rules and content: career, calendar, story, franchise, staff, restaurants,
                        drinks, achievements, reviews, catalog, defaults, menu, art names
  config.js             Site settings (the daily leaderboard's address)
  core/                 Services: GuestGen, Storage, Settings, Keys, Leaderboard, Sfx, Gamepad,
                        MobileControls, Tutorial, i18n (translations), appearance compositor
  i18n/                 Dictionaries for other languages (es.js: Spanish)
  ui/                   Widgets (buttons, panels, focus) and the title Backdrop
tools/
  sprites.py            The sprite list: writes docs/SPRITES.md, checks art-src/
  build_original_art.py Packs art into sheets, the atlas and the editor index
  release_notes.py      A version's changelog section, for releases and devlogs
tests/                  Browser smoke test and boot-time measurement (Playwright)
server/leaderboard/     The optional Daily Challenge leaderboard (PHP)
art-src/                Finished sprites waiting to be packed
game-assets/
  art/                  Sheets, character atlas, effects and app icons
  fonts/                Pixelify Sans (OFL)
  default-menu.json     The default menu (100 dishes and drinks across the restaurants, seasons and holidays)
  asset-index.json      Editor sheet list (frame names in asset-index/)
docs/                   Guides (below) and media
```

## Documentation

| Document | For |
| --- | --- |
| [Gameplay guide](docs/GAMEPLAY.md) | Every rule and number: tips, stars, guests, events, staff, upgrades, themes, goals, achievements |
| [Architecture](docs/ARCHITECTURE.md) | How the code fits together, with diagrams: scenes, modules, the frame loop, staff AI, saves, art pipeline, offline |
| [AGENTS.md](AGENTS.md) | Detailed notes on every system, for AI coding agents and humans |
| [Contributing](CONTRIBUTING.md) | Running, conventions, art workflow, testing, pull requests |
| [Changelog](CHANGELOG.md) | What changed, milestone by milestone |
| [Roadmap](docs/ROADMAP.md) | Art still to draw, what's next, ideas |
| [Art spec](docs/ART_SPEC.md) | Palette, proportions, poses and style for sprites |
| [Sprite list](docs/SPRITES.md) | Every sprite: file path, size and what to draw (generated) |
| [Editor sheets](docs/ASSETS.md) | What's on each sprite sheet in the editors |

## Tech

| | |
| --- | --- |
| Engine | Phaser 3.90.0 as an ES module from a CDN; no bundler, no build |
| Art | Original 16 px pixel art at 3×, packed by Python (Pillow) tools |
| Sound | Synthesised at runtime with WebAudio; no audio files |
| Storage | `localStorage` and JSON export / import; no backend |
| Offline | Service worker; installable as an app |
| Hosting | GitHub Pages via GitHub Actions |

## Credits and license

The code and the shipped original art are under the [MIT License](LICENSE).
Older commits keep their historical assets and terms.

The interface font is [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans)
under the SIL Open Font License 1.1 (`game-assets/fonts/OFL-PixelifySans.txt`).

Made by [Jeremy Anderson Tech](https://jeremyanderson.tech).
