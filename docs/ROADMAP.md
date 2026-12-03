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
```

| Area | Status |
| --- | --- |
| Core service loop (seat, order, cook, deliver, check, bus) | ✅ Done |
| Career mode with upgrades, rating and saves | ✅ Done |
| Guest variety (families, dates, regulars, critic, requests, allergies) | ✅ Done |
| Shift events and themed days | ✅ Done |
| Four restaurants | ✅ Playable with venue-specific staff art |
| Staff management (runners, bussers, manager) | ✅ Done, with original Busser and Manager sprites |
| Daily Challenge, achievements, Journal, reviews | ✅ Done |
| Controllers, vibration, colour-blind palette | ✅ Done |
| Local co-op (two waiters) | ✅ Done |
| Editors (floor plan, components, guests and staff, menu) | ✅ Done |
| Original art | ✅ 458 of 458 sprites delivered |
| Interface art (logo, buttons, panel, icons, signs, medals) | ✅ Original title, controls, signs, medals and Shop upgrade icons |

## Sprite art status

The current sprite manifest is complete. See [SPRITES.md](SPRITES.md) for
asset paths and [ART_SPEC.md](ART_SPEC.md) for the drawing guide.
Check delivery with `python3 tools/sprites.py check`.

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
- **Release tags.** Tag the milestones in the changelog (`v0.8.0` and so
  on) and publish GitHub releases, so itch.io devlogs can link to them.
- **Automated smoke test.** A headless browser script in the repository that
  plays a Free Shift, a career day and a Daily Challenge and fails on any
  page error, run by GitHub Actions on each pull request. (These checks are
  run by hand today.)
- **Split `Game.js`.** At ~4,300 lines it's the hardest file to change.
  Natural seams: staff AI, table markers and HUD, co-op, shift events.

## Ideas

Unscheduled. Grouped by what they'd add.

### Gameplay
- **Reservations:** booked parties that arrive at a set time and expect
  their table to be ready.
- **Host stand mini-game:** choose which waiting party to seat when tables
  are scarce, instead of the host always choosing.
- **Drink orders at the bar station:** an optional mode where you mix the
  drinks yourself.
- **Late-night shift:** a third rush after dinner at some restaurants.
- **Staff personalities:** quirks for hired staff, like the busser who
  chats with regulars or the runner who's great on weekends.

### Content
- **A fifth restaurant**, for example a food truck with a tiny counter and a
  queue on the street.
- **Seasonal menus** that swap a few dishes on themed days.
- **More weekly goal types** (no wrong dishes, every critic five stars).
- **Story beats** from the owner beyond week 5.

### Players
- **Online co-op** or **asynchronous challenges** would need a server;
  see "Not planned".
- **Remappable keys** and a controller button guide.
- **Translations:** the text is in a handful of files, so this is feasible.
- **Career save export / import**, like the editors already have.

### Technical
- **Leaner first load:** load each restaurant's sheets when it's first
  visited rather than at boot.

## Not planned

- **A backend or accounts.** The game is a static site on purpose: it works
  offline, costs nothing to host and stores nothing about players. Online
  leaderboards would change that, so they'd need a strong case.
- **Third-party asset packs.** All art is original; contributions need to be
  too (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
