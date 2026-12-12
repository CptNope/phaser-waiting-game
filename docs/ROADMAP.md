# Roadmap

Where the Waiting Game has been and where it could go next. What's shipped is
listed in the [changelog](../CHANGELOG.md). Everything under "Ideas" is a
proposal, not a promise: open an issue to argue for (or against) any of it.

- [So far](#so-far)
- [Sprite art status](#sprite-art-status)
- [Next](#next)
- [Ideas](#ideas)
- [Not planned](#not-planned)

## So far

```mermaid
timeline
    title Waiting Game milestones
    section August 2026
        0.1 First playable : Floor Plan Editor : touch controls : host and waiting queue
        0.2 A real floor : bar and bartender : five-station kitchen : runners and bussing : whole-table orders
        0.3 Editors : appearance builder : Menu Editor : Guests and Staff : Components
    section November 2026
        0.4 From prototype to game : free movement : The Corner Bistro : career mode : sound and tutorial
    section December 2026
        0.5 Original art : art direction : sprite list : every sprite redrawn
        0.6 Big expansion : courses : personalities : events : Daily Challenge : achievements : four restaurants : controllers
        0.7 New face : title screen : pixel UI kit : 97 sprite specs
        0.8 Weeks and staff : themed days : weekly goals : hiring : bussers and manager : co-op : table markers
        0.9 Every sprite drawn : interface art : six staff characters : upgrade icons : medals : docs
        0.10 Reservations : food truck and takeout : specials and seasonal dishes : staff quirks : owner's story : rebindable keys : progress export : smoke test : release workflow
        Unreleased : story choices and the phone : hotel buffet : franchise and prestige : daily leaderboard : late nights and closing : delivery : drink mixing : the ballpark : branching story : more holidays : Spanish
        Next Story choices : the phone : seasons and Restaurant Week : hotel buffet : franchise and prestige : daily leaderboard : controller remap : accessibility : Game.js split
```

| Area | Status |
| --- | --- |
| Core service loop (seat, order, cook, deliver, check, bus) | ✅ Done |
| Career mode with upgrades, rating and saves | ✅ Done |
| Guest variety (families, dates, regulars, critic, requests, allergies) | ✅ Done |
| Shift events and themed days | ✅ Done, with specials, seasonal menus, Patio Day, Restaurant Week and nine real holidays |
| Late nights, closing time, delivery, mixing drinks | ✅ Done |
| Story choices | ✅ Done (weeks 3, 5, 7, 9, 11, then every other week), with follow-ups and recurring guests who remember |
| Reservations, the host stand and the phone | ✅ Done |
| Seven restaurants | ✅ Four with their own art; the food truck, the hotel buffet and the ballpark play on stand-ins until their art is drawn |
| Franchise and prestige (endgame) | ✅ Done |
| Staff management (runners, bussers, manager, quirks) | ✅ Done, with original Busser and Manager sprites |
| Daily Challenge, achievements, Journal, reviews | ✅ Done, with an optional shared daily leaderboard (needs its PHP endpoint deployed) |
| Controllers (with their own button names), rebindable keys and buttons | ✅ Done |
| Accessibility: larger text, reduced motion, vibration, colour-blind palette | ✅ Done |
| Progress backup (export / import) | ✅ Done |
| Automated smoke test and release workflow | ✅ Done |
| Local co-op (two waiters) | ✅ Done |
| Editors (floor plan, components, guests and staff, menu) | ✅ Done |
| Translations | ✅ Spanish (everything but the editors) |
| Original art | 🎨 458 of 569 sprites delivered (111 new specs below) |
| Interface art (logo, buttons, panel, icons, signs, medals) | ✅ Original title, controls, signs, medals and Shop upgrade icons |

## Sprite art status

458 of 569 sprites are delivered. The 111 still to draw came with the food
truck, the hotel buffet, the ballpark, seasonal and holiday menus,
reservations, the phone, delivery, the bar shaker, closing time and new
achievements; everything they're for already works with
stand-ins. See [SPRITES.md](SPRITES.md) for paths and sizes and
[ART_SPEC.md](ART_SPEC.md) for the drawing guide. Check delivery with
`python3 tools/sprites.py check`.

| Priority | Sprites | What waits on them |
| --- | --- | --- |
| 1 | Truck floors (grass, sidewalk, truck), walls (truck side, brick, truck inside), TruckCook | The truck borrows the Bistro's floors and walls and a preset cook |
| 1 | Hotel carpet and marble floors, damask and walnut walls, the buffet counter, Concierge | The hotel borrows the Bistro's floors and walls; stations are drawn boxes |
| 1 | Ballpark stands floor, outfield wall, bleacher seat | The ballpark borrows the Bistro's floor and walls; bleachers are drawn planks |
| 2 | Hot dog, soft pretzel, popcorn, peanuts, cotton candy; hawker box | Vendors sell a burger, fries, nachos and soda; the cart is 🌭 |
| 2 | Delivery bag and tablet, cocktail shaker, stacked chairs, floor scuff, cash drawer; the Courier | Emoji markers (🛵, 🍸, 🪑, 🧹, 💵); couriers wear a preset look |
| 2 | Pancakes, scrambled eggs, bacon, fruit bowl, croissant | The buffet serves cake, club sandwiches, fries, salad and bread |
| 2 | Burrito, quesadilla, elote, churros, horchata, agua fresca | The truck's own menu |
| 2 | Holiday dishes (heart cake, chocolate strawberries, pumpkin pie, spiced cider, gingerbread, eggnog, dumplings, longevity noodles, sesame balls, and twelve for St Patrick's, Cinco de Mayo, the Fourth, Thanksgiving and Diwali) and the eight seasonal dishes | Seasonal menus and specials |
| 2 | `service/reserved-sign`, `service/phone`, truck awning, menu board, picnic benches, `ui/sign-truck`, `ui/sign-buffet` | Drawn stand-ins (tent card, ☎, plain chairs, text signs) |
| 3 | Truck, hotel and ballpark decor (scoreboard, pennants, foam finger), red lanterns, patio planter, prix fixe sign, the five new holidays' decor; `ui/sign-ballpark`; eight medals | Decor is left out; the Journal shows emoji |

The game still draws a stand-in for any sprite that isn't delivered, so new
features can be specced and shipped before their art. Art ideas for later:

- A **mop** in the busser's hands while mopping (a carry-style pose).
- **Carry poses** for the manager and the health inspector, if they ever
  carry anything.
- **Restaurant-specific kitchen and lobby floors**, not just the dining room.
- Animated **string lights** for the Rooftop at night.

## Next

Small, concrete jobs that are ready to pick up.

- **Community links.** A Community button on the title screen and links in
  the README to the Discord server and the itch.io page, once their URLs are
  settled.
- **Draw the truck, the hotel and the ballpark.** The 111 sprites above,
  starting with priority 1 (the ComfyUI sprite pipeline can do a first pass).
- **Publish the releases.** Run **Actions → Release** once with "all" to
  tag v0.1.0 to v0.10.0 and create their GitHub releases. Devlog text for
  itch.io is in [devlogs/](devlogs/).
- **Deploy the leaderboard.** Put `server/leaderboard/` on the Cloudways
  server (its README has the steps) and set `LEADERBOARD_URL` in
  `src/config.js`.
- **Keep splitting `Game.js`.** At ~2,700 lines, the next seams are the
  guests' state machine (seating, eating, paying) and the camera and input
  setup.
- **Translate the editors** and have a native speaker review the Spanish
  (`SMOKE_LANG=es` lists what's left).

## Ideas

Unscheduled. Grouped by what they'd add.

### Gameplay
- **Takeout elsewhere:** a small takeout window at the Diner.
- **Delivery drivers on staff:** hire your own courier instead of the app.
- **Ballpark extras:** a rain delay, extra innings, a bobblehead night.

### Content
- **More recurring guests:** the festival organiser, the critic who comes
  back, a rival restaurant owner.
- **Holidays elsewhere:** Hanukkah, Eid, Día de Muertos.

### Players
- **Online co-op** or **asynchronous challenges** would need a server;
  see "Not planned".
- A **controller button guide** on the pause screen.
- **Weekly leaderboard** and friends-only boards (needs the leaderboard server).
- **More languages:** French or Portuguese next, with the same dictionary format as Spanish.

### Technical
- **Leaner first load, part two:** load each restaurant's sheets when it's
  first visited rather than at boot (the editors and the minified Phaser
  already cut the first load from 1.8 MB to 850 KB).

## Not planned

- **Accounts.** The game is a static site on purpose: it works offline,
  costs nothing to host and stores nothing about players. The one exception
  is the optional daily leaderboard, which only knows a name the player
  chose and their day's numbers, and only if they opt in.
- **Third-party asset packs.** All art is original; contributions need to be
  too (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
