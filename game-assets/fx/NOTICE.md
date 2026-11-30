# Effects

Sprite sheets rendered from [pixelfx](https://github.com/patch-gg/pixelfx)
(MIT, © 2026 Patch, © 2026 Hugo Duprez) with its own exporter:

    node tools/render.mjs pickups/collect-burst spawn/poof ui/confetti --sheet

| file | effect | frame | frames | pivot |
|---|---|---|---|---|
| burst.png | pickups/collect-burst | 112×108 | 42 | 56, 94 |
| burst-gold.png | pickups/collect-burst, `palette` = PAL.gold | 112×108 | 42 | 56, 94 |
| poof.png | spawn/poof | 112×92 | 49 | 56, 80 |
| confetti.png | ui/confetti | 200×140 | 103 | 100, 126 |

## Pickup effects

The restaurant pickup effects animate Modern Interiors kitchen tiles by limezu.

| file | source | frame | frames | pivot |
|---|---|---|---|---|
| food-pickup.png | Kitchen frame 778, burger | 48×48 | 16 | 24, 47 |
| drink-pickup.png | Kitchen frame 569, glass | 48×48 | 16 | 24, 47 |

All effects play once at 30 fps. See `FX` in `src/data/catalog.js`.
