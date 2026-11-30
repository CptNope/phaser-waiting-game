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

All at 30 fps, one-shot. `FX` in `src/data/catalog.js` mirrors this table.
