# Art spec: regenerating the game's art

The game currently uses the LimeZu Modern Interiors pack, plus a few pieces
drawn for it (`tools/build_extras.py`). This file lists everything the game
draws, with an image-generator prompt for each, so the whole set can be
replaced with original art.

## How to generate

- Start **every** prompt with the style block below, so the set matches.
- Generate **one object, or one strip of poses, per prompt**. Image
  generators can't hold a whole sprite-sheet grid.
- Generate large (about 8×), then scale down with **nearest-neighbour** to
  the sizes below, cut the colours to about 32, and clean up in Aseprite or
  Pixelorama. Art is drawn on a 16 px grid and shown at ×3, so one art pixel
  is 3×3 screen pixels at 48 px per tile.
- **Characters**: make each character's front idle first, then give that
  image back as a reference for every other pose of the same character.
- The effects in `game-assets/fx/` are MIT-licensed (pixelfx) and can stay.

### Style block (paste first, every time)

```
Pixel art game asset, top-down 3/4 view (like Stardew Valley / Modern Interiors), cozy modern restaurant, clean 1px dark navy outlines, soft flat shading with one highlight and one shadow tone, limited palette of about 32 colours, warm lighting, light coming from the top-left, no anti-aliasing, no blur, no text, transparent background, crisp hard pixel edges, drawn on a 16×16 pixel grid per tile
```

## Characters

Frames are 48 px wide × 96 px tall (two tiles). The feet sit at the bottom
edge and the head takes up the top half. The same character appears on
every strip.

```
[Character], standing idle, 4 frames in a row: facing right, facing away (back view), facing left, facing the viewer. Each frame 48×96.
[Character], walking cycle facing right, 6 frames in a row, each 48×96.
[Character], walking cycle facing away from the viewer, 6 frames in a row, each 48×96.
[Character], walking cycle facing left, 6 frames in a row, each 48×96.
[Character], walking cycle facing the viewer, 6 frames in a row, each 48×96.
[Character], seated on an invisible chair, 3 frames in a row: side view facing right, side view facing left, front view facing the viewer; knees bent, forearms resting forward as if on a table. Each 48×96.
[Character], seated on an invisible chair, back view (facing away from the viewer), shoulders and back of head visible, 1 frame, 48×96.
```

The pack has no back-view sit. Today, guests seated below a table use the
standing back view hidden behind the chair back. A real back-view sit would
look better.

**Cast:**
- **Waiter:** white jacket, black apron, small tray.
- **Host:** smart blazer.
- **Bartender:** waistcoat, rolled sleeves.
- **5 cooks:** chef whites, each with a different apron colour.
- **2 food runners:** black polos.
- **About 20 guests:** a varied mix of ages, body types and skin tones. Include 3 children (about two-thirds the height), an older woman and two business people.

## Floors and walls (48×48, seamless)

```
Floor tile, honey-coloured wooden planks, seamless, plus 2 variations.
Floor tile, grey and white checkerboard kitchen tile, seamless, plus 2 variations.
Floor tile, dark stained wood planks for a bar, seamless, plus 2 variations.
Floor tile, dark slate stone for an entrance lobby, seamless, plus 2 variations.
Interior wall face, cream wallpaper, two tiles stacked: upper tile with a white top cap edge, lower tile with a wooden baseboard. Seamless left to right.
Same wall in white square kitchen tiles.
Same wall in deep red for a bar.
```

## Kitchen

```
Stainless steel kitchen worktop seen from above, 3 tiles: left end, middle (repeatable), right end.
Stainless steel cabinet front with drawers that goes under a worktop, 2 tiles: middle (repeatable), right end.
Commercial gas range, 2 tiles stacked: top tile is a 4-burner cooktop with a chrome grill grate, bottom tile is the oven door.
Commercial deep fryer, 2 tiles wide × 2 tall: top row is two vats of golden oil, each with a wire basket of fries and a basket handle hooked over the front edge, a control knob and red pilot light on the back panel; bottom row is the steel cabinet front with vents and a drain valve.
Induction sauté range, 2 tiles stacked: blue glass cooktop with 4 rings, oven door below.
Tall commercial fridge, 3 tiles stacked: top, body with handle, base. One white, one steel.
Double stainless steel sink built into a counter, 2 tiles wide.
Butcher-block prep counter with a knife and herbs, 2 tiles wide.
Glass pastry display case with cakes and donuts, 2 tiles wide.
Wire storage shelf with sacks, jars and boxes, 2×2 tiles.
Restaurant pass window: wooden counter with a glass sneeze guard and heat lamp, 3 tiles wide.
Stack of clean white plates, 1 tile.
```

## Bar

```
Wooden bar counter seen from above, 2 tiles wide: top row, middle row (repeatable), bottom row.
The same middle bar-counter row with a chrome beer tap tower on it: three tap handles (red, green, yellow) and a drip tray, 2 tiles wide.
The same middle bar-counter row with a rack of clean upside-down glasses, 2 tiles wide.
Liquor shelf against a wall, 1 tile wide × 2 tall: dark wood back panel, two shelves of bottles (amber whiskey, green wine, clear vodka, red liqueur, blue gin) with gold labels, a small two-door cabinet at the bottom. Make 3 versions with different bottle line-ups.
Round wooden bar stool, seen from above at 3/4 angle, 1 tile.
```

## Dining room

Tables are built from rows: a top row, a middle row that repeats for longer
tables, and a legs row in the tile *below* the table. Make 1-wide and
2-wide pieces of each finish.

```
Wooden dining table seen from above, [light oak / honey / cherry / walnut] finish: 1 tile wide: top-edge row, middle row (repeatable), legs strip for the tile below. Then the same table 2 tiles wide, left and right pieces of each row.
Small square wooden table for two, 1 tile, plus its legs strip, in the same 4 finishes.
Dining table covered by a tablecloth, seen from above, [red-and-white check / white linen / burgundy / pink check]: 1 tile wide and 2 tiles wide, top row, middle row (repeatable) and a hem row where the cloth hangs down with a fringe into the tile below.
Wooden dining chair, honey wood, side view, 1 tile wide × 2 tall (the back rises into the upper tile): facing right, and facing left.
The same chair seen from the front (facing the viewer): back rest in the upper tile, seat and front legs in the lower tile.
The same chair seen from behind: back rest panel with the legs showing below it, 1 tile wide × 2 tall.
Potted leafy plant, 1×2 tiles. Potted palm, 1×2 tiles.
Two small framed pictures for a wall (still life, landscape), 1 tile each.
Host podium with a reservation book and small lamp, 1×2 tiles.
Small round side table, 1 tile. Doormat, 2×1 tiles.
Glass front door, 1×2 tiles, plus an open version.
```

## Food and drink icons (48×48, centred, readable at 26 px)

```
Food icon on a plate: burger with fries / green salad / stir fry / slice of strawberry cake / fries in a red-and-white striped box / stack of dirty plates.
Drink icon: white mug of black coffee with steam / cup of tea on a saucer / cola in a glass with ice and a red straw / lemonade with a lemon slice and straw / glass of orange juice / pink milkshake with whipped cream, a cherry and a straw / mug of draft beer with foam / glass of red wine / glass of white wine / blue martini with an olive / whiskey on the rocks in a tumbler / glass of sparkling water.
```

## Speech-bubble emotes (32×32, optional)

```
Small white speech bubble with: a yellow exclamation mark / a green dollar sign / a red heart / an angry red scribble / three dots.
```

## Where the files go

```
game-assets/art/characters/<name>/idle.png, walk_right.png, walk_up.png, walk_left.png, walk_down.png, sit.png, sit_back.png
game-assets/art/tiles/      floors and walls
game-assets/art/kitchen/    e.g. range_top.png, fryer_top_l.png
game-assets/art/bar/        e.g. bar_taps_l.png, liquor_top_a.png
game-assets/art/dining/     e.g. table_walnut_w2_top_l.png, chair_front_back.png
game-assets/art/food/       one icon per menu item, named by its id (coffee.png, burger.png …)
```

Use plain names and send partial sets. Once the art is in place, the code
moves to a small manifest that loads art by name instead of frame numbers,
and the pack files come out of the repo.
