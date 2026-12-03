# Editor sprite sheets

Run `python tools/build_original_art.py` to regenerate the sheets and their
frame labels. The Floor Plan, Components and Menu editors use the same
`game-assets/asset-index.json` manifest and display only populated frames.
The `service`, `menu`, `emotes`, `venue` and `ui` sheets fill frame by frame
in the order `tools/sprites.py` lists them, so only append to those.

| Sheet key | Coverage |
| --- | --- |
| `generic` | Dining tables, chairs, plants, doors and lobby props |
| `kitchen` | Appliances, counters, pass, food icons and kitchen decor |
| `extras` | Bar props, deep fryer, tablecloths and drink icons |
| `room_floors` | Honey oak, smoked oak, kitchen checker and slate |
| `room_walls` | Ivory wallpaper, ceramic and mulberry wall faces |
| `service` | Trays, bus tub, things on tables, service props and decor (filled as art is delivered) |
| `menu` | More dishes and drinks (filled as art is delivered) |
| `emotes` | Speech-bubble emotes (filled as art is delivered) |
| `venue` | Each restaurant's own chairs, stools and decor (Diner, Sushi Bar, Rooftop) |
| `ui` | Logo, buttons, panel, icons, restaurant signs and achievement medals. Not shown in the editors' palettes |

The default restaurant's existing frame IDs are preserved. Older custom
designs may refer to frames outside this catalog. Reassign those selections
in the appropriate editor. Embedded user uploads keep their existing data.

See [ART_SPEC.md](ART_SPEC.md) for dimensions, poses and style, and
[SPRITES.md](SPRITES.md) for every sprite and where its file goes.
