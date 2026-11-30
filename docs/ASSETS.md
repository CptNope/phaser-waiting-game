# Editor sprite sheets

Run `python tools/build_original_art.py` to regenerate the sheets and their
frame labels. The Floor Plan, Components and Menu editors use the same
`game-assets/asset-index.json` manifest and display only populated frames.

| Sheet key | Coverage |
| --- | --- |
| `generic` | Dining tables, chairs, plants, doors and lobby props |
| `kitchen` | Appliances, counters, pass, food icons and kitchen decor |
| `extras` | Bar props, deep fryer, tablecloths and drink icons |
| `room_floors` | Honey oak, smoked oak, kitchen checker and slate |
| `room_walls` | Ivory wallpaper, ceramic and mulberry wall faces |

The default restaurant's existing frame IDs are preserved. Older custom
designs may refer to frames outside this catalog. Reassign those selections
in the appropriate editor. Embedded user uploads keep their existing data.

See [ART_SPEC.md](ART_SPEC.md) for dimensions, poses and style.
