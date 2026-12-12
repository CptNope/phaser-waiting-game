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
        Next Story choices : the phone : seasons and Restaurant Week : hotel buffet : franchise and prestige : daily leaderboard : controller remap : accessibility : Game.js split
```

| Area | Status |
| --- | --- |
| Core service loop (seat, order, cook, deliver, check, bus) | ✅ Done |
| Career mode with upgrades, rating and saves | ✅ Done |
| Guest variety (families, dates, regulars, critic, requests, allergies) | ✅ Done |
| Shift events and themed days | ✅ Done, with specials, seasonal menus, Lunar New Year, Patio Day and Restaurant Week |
| Story choices | ✅ Done (weeks 3, 5, 7, 9, 11, then every other week) |
| Reservations, the host stand and the phone | ✅ Done |
| Six restaurants | ✅ Four with their own art; the food truck and the hotel buffet play on stand-ins until their art is drawn |
| Franchise and prestige (endgame) | ✅ Done |
| Staff management (runners, bussers, manager, quirks) | ✅ Done, with original Busser and Manager sprites |
| Daily Challenge, achievements, Journal, reviews | ✅ Done, with an optional shared daily leaderboard (needs its PHP endpoint deployed) |
| Controllers (with their own button names), rebindable keys and buttons | ✅ Done |
| Accessibility: larger text, reduced motion, vibration, colour-blind palette | ✅ Done |
| Progress backup (export / import) | ✅ Done |
| Automated smoke test and release workflow | ✅ Done |
| Local co-op (two waiters) | ✅ Done |
| Editors (floor plan, components, guests and staff, menu) | ✅ Done |
| Original art | 🎨 458 of 532 sprites delivered (74 new specs below) |
| Interface art (logo, buttons, panel, icons, signs, medals) | ✅ Original title, controls, signs, medals and Shop upgrade icons |

## Sprite art status

458 of 532 sprites are delivered. The 74 still to draw came with the food
truck, the hotel buffet, seasonal and holiday menus, reservations, the
phone and new achievements; everything they're for already works with
stand-ins. See [SPRITES.md](SPRITES.md) for paths and sizes and
[ART_SPEC.md](ART_SPEC.md) for the drawing guide. Check delivery with
`python3 tools/sprites.py check`.

| Priority | Sprites | What waits on them |
| --- | --- | --- |
| 1 | Truck floors (grass, sidewalk, truck), walls (truck side, brick, truck inside), TruckCook | The truck borrows the Bistro's floors and walls and a preset cook |
| 1 | Hotel carpet and marble floors, damask and walnut walls, the buffet counter, Concierge | The hotel borrows the Bistro's floors and walls; stations are drawn boxes |
| 2 | Pancakes, scrambled eggs, bacon, fruit bowl, croissant | The buffet serves cake, club sandwiches, fries, salad and bread |
| 2 | Burrito, quesadilla, elote, churros, horchata, agua fresca | The truck's own menu |
| 2 | Holiday dishes (heart cake, chocolate strawberries, pumpkin pie, spiced cider, gingerbread, eggnog, dumplings, longevity noodles, sesame balls) and the eight seasonal dishes | Seasonal menus and specials |
| 2 | `service/reserved-sign`, `service/phone`, truck awning, menu board, picnic benches, `ui/sign-truck`, `ui/sign-buffet` | Drawn stand-ins (tent card, ☎, plain chairs, text signs) |
| 3 | Truck and hotel decor, red lanterns, patio planter, prix fixe sign; seven medals | Decor is left out; the Journal shows emoji |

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
- **Draw the truck and the hotel.** The 74 sprites above, starting with
  priority 1.
- **Publish the releases.** Run **Actions → Release** once with "all" to
  tag v0.1.0 to v0.10.0 and create their GitHub releases. Devlog text for
  itch.io is in [devlogs/](devlogs/).
- **Deploy the leaderboard.** Put `server/leaderboard/` on the Cloudways
  server (its README has the steps) and set `LEADERBOARD_URL` in
  `src/config.js`.
- **Keep splitting `Game.js`.** At ~2,700 lines, the next seams are the
  guests' state machine (seating, eating, paying) and the camera and input
  setup.

## Ideas

Unscheduled. Grouped by what they'd add.

### Gameplay
- **Drink orders at the bar station:** an optional mode where you mix the
  drinks yourself.
- **Late-night shift:** a third rush after dinner at some restaurants.
- **Takeout elsewhere:** a small takeout window at the Diner.

### Content
- **A seventh restaurant**, for example a ballpark concession stand.
- **More holidays:** St Patrick's Day, Thanksgiving, Diwali.
- **Branching story:** choices that change later weeks, not just their own.

### Players
- **Online co-op** or **asynchronous challenges** would need a server;
  see "Not planned".
- A **controller button guide** on the pause screen.
- **Weekly leaderboard** and friends-only boards (needs the leaderboard server).
- **Translations:** the text is in a handful of files, so this is feasible.

### Technical
- **Leaner first load:** load each restaurant's sheets when it's first
  visited rather than at boot.

## Not planned

- **Accounts.** The game is a static site on purpose: it works offline,
  costs nothing to host and stores nothing about players. The one exception
  is the optional daily leaderboard, which only knows a name the player
  chose and their day's numbers, and only if they opt in.
- **Third-party asset packs.** All art is original; contributions need to be
  too (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
