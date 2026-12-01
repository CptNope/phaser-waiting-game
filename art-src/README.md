# art-src: finished sprites go here

Put each PNG at the path [docs/SPRITES.md](../docs/SPRITES.md) gives it
(for example `art-src/kitchen/fryer.png` or
`art-src/characters/theo/walk.png`), then run:

```
python3 tools/sprites.py check          # what's delivered, missing or the wrong size
python3 tools/build_original_art.py     # pack it into the game
```

Anything delivered here replaces the generated placeholder at the same sheet
and frame, so saved floor plans, menus and rosters keep working. New sprites
(trays, emotes, new dishes, carry poses…) show up in game as soon as they
exist. Style rules: [docs/ART_SPEC.md](../docs/ART_SPEC.md).

This folder is the source for the art; players never download it.
