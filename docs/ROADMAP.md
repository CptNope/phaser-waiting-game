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
        Next Reservations : food truck and takeout : specials and seasonal dishes : staff quirks : owner's story : rebindable keys : progress export : smoke test : release workflow
```

| Area | Status |
| --- | --- |
| Core service loop (seat, order, cook, deliver, check, bus) | ✅ Done |
| Career mode with upgrades, rating and saves | ✅ Done |
| Guest variety (families, dates, regulars, critic, requests, allergies) | ✅ Done |
| Shift events and themed days | ✅ Done, with specials and seasonal dishes |
| Reservations and the host stand | ✅ Done |
| Five restaurants | ✅ Four with their own art; the food truck plays on stand-ins until its art is drawn |
| Staff management (runners, bussers, manager, quirks) | ✅ Done, with original Busser and Manager sprites |
| Daily Challenge, achievements, Journal, reviews | ✅ Done |
| Controllers, rebindable keys, vibration, colour-blind palette | ✅ Done |
| Progress backup (export / import) | ✅ Done |
| Automated smoke test and release workflow | ✅ Done |
| Local co-op (two waiters) | ✅ Done |
| Editors (floor plan, components, guests and staff, menu) | ✅ Done |
| Original art | 🎨 458 of 494 sprites delivered (36 new specs below) |
| Interface art (logo, buttons, panel, icons, signs, medals) | ✅ Original title, controls, signs, medals and Shop upgrade icons |

## Sprite art status

458 of 494 sprites are delivered. The 36 still to draw came with the food
truck, seasonal menus, reservations and three new achievements; everything
they're for already works with stand-ins. See [SPRITES.md](SPRITES.md) for
paths and sizes and [ART_SPEC.md](ART_SPEC.md) for the drawing guide.
Check delivery with `python3 tools/sprites.py check`.

| Priority | Sprites | What waits on them |
| --- | --- | --- |
| 1 | Truck floors (grass, sidewalk, truck), walls (truck side, brick, truck inside), TruckCook idle / walk / sit | The truck borrows the Bistro's floors and walls and a preset cook |
| 2 | Heart cake, chocolate strawberries, pumpkin pie, spiced cider, gingerbread, eggnog | Holiday seasonal dishes join the menu |
| 2 | Burrito, quesadilla, elote, churros, horchata, agua fresca | The truck's own menu |
| 2 | TruckCook carry poses, `service/reserved-sign`, truck awning, menu board, picnic benches (side, end), `ui/sign-truck` | Drawn stand-ins (tent card, plain chairs, text sign) |
| 3 | Drinks cooler, trash can, park tree, bike rack; medals Right this way, Chef's pick, Street food | Decor is left out; the Journal shows emoji |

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
- **Draw the food truck.** The 36 sprites above, starting with priority 1.
- **Publish the releases.** Run **Actions → Release** once with "all" to
  tag v0.1.0 to v0.9.0 and create their GitHub releases, then cut v0.10.0
  from this round's Unreleased notes.
- **Keep splitting `Game.js`.** Reservations and takeout now live in
  `src/game/`. Next seams: staff AI, table markers and HUD, co-op, shift
  events.

## Ideas

Unscheduled. Grouped by what they'd add.

### Gameplay
- **Phone reservations:** a ringing phone at the host stand; answer it to
  book a party (or let it ring out).
- **Drink orders at the bar station:** an optional mode where you mix the
  drinks yourself.
- **Late-night shift:** a third rush after dinner at some restaurants.
- **Takeout elsewhere:** a small takeout window at the Diner.

### Content
- **A sixth restaurant**, for example a hotel breakfast buffet or a
  ballpark concession stand.
- **More seasons:** spring and summer menus, and a Lunar New Year day.
- **Story choices:** let the owner's notes ask you to pick (a catering job
  or a quiet week).

### Players
- **Online co-op** or **asynchronous challenges** would need a server;
  see "Not planned".
- A **controller button guide** and remappable controller buttons.
- **Translations:** the text is in a handful of files, so this is feasible.

### Technical
- **Leaner first load:** load each restaurant's sheets when it's first
  visited rather than at boot.

## Not planned

- **A backend or accounts.** The game is a static site on purpose: it works
  offline, costs nothing to host and stores nothing about players. Online
  leaderboards would change that, so they'd need a strong case.
- **Third-party asset packs.** All art is original; contributions need to be
  too (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
