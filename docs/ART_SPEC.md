# Art spec: how to make the sprites look good

This is the art direction for every sprite in the game: tiles, props,
characters, food and drink icons. The list of sprites itself (every file,
its size and what to draw) is [SPRITES.md](SPRITES.md). This guide works whether the art is drawn by hand
in Aseprite, generated with an image model and cleaned up, or rendered by
`tools/build_original_art.py`.

The reference sprites in [`art-reference/`](art-reference/) are drawn to
these rules. `reference.png` is a 6× preview; `reference.json` has the same
sprites as rows of palette letters, ready to copy into a generator.

![Reference sprites](art-reference/reference.png)

## Why the current sprites look rough

These are the things to fix first, roughly in order of how much they help:

1. **Everything is built from rectangles.** Real pixel art has no
   rectangle-shaped objects: corners are cut by one pixel, heads are round,
   tables have a lip, mugs taper. Make the silhouette first, then fill it.
2. **Characters have adult proportions at a tiny size.** At 16×32 art pixels
   a realistic body reads as a stick. The game needs **chibi proportions**:
   a big head (about half the height), a short body and stubby legs. See
   "Characters".
3. **Flat colour with one outline colour.** Each material needs a
   **4-tone ramp** (highlight, base, shadow, deep shadow) lit from the top
   left. Use near-black only for the outer silhouette. Lines *inside* an
   object use that material's deep shadow, not black.
4. **Props are drawn straight-on instead of in 3/4 view.** The camera looks
   down at about 45°, so every counter, table and appliance shows its **top
   surface** (lighter, about 60% of the height) *and* its **front face**
   (darker, about 40%).
5. **A dark block on every face reads as a beard.** Mouths should be one
   pixel or absent. Facial hair only on characters that are meant to have it.
6. **Icons are too small and thin.** At the size they're shown on a table
   (26 px), 1-art-pixel details vanish. Fill 12–14 of the 16 pixels and keep
   every feature at least 2 pixels thick.
7. **Floors have the same contrast as everything else.** Floors are the
   background: keep them low contrast and mid value so characters and props
   stand out.

## Ground rules

- **Grid.** Draw at 16×16 art pixels per tile. Export at **3×** with
  nearest-neighbour scaling, so one art pixel is 3×3 screen pixels. Never
  draw at 48 px directly, and never export at a non-integer scale.
- **Sizes.** Tiles and props are 16×16 (48×48 exported), taller props are
  16×32 or 16×48. Characters are 16×32 (48×96), feet on the bottom row.
  Icons are 16×16.
- **Light** always comes from the **top left**. Highlights go on top and
  left edges; shadows on bottom and right edges.
- **Outlines.** A 1-pixel outline in ink `#2b2135` around the outer
  silhouette. Inside the shape, separate parts with the material's darkest
  tone instead. On large light surfaces (tabletops, counters) the top-left
  outline can be the deep-shadow tone instead of ink ("selective outline"),
  which softens the look.
- **No anti-aliasing, no blur, no gradients, no semi-transparent pixels**,
  except one alpha shadow colour (see below).
- **Clusters, not noise.** Every colour patch should be at least 2 pixels;
  remove single stray pixels unless they are a deliberate highlight (an eye
  glint, a glass shine).
- **No pillow shading** (dark around every edge, light in the middle).
  Shade by the light direction.
- **No banding**: never run two tones side by side with exactly the same
  stair-step edge.
- **Contact shadows.** Anything standing on the floor gets a 1–2 px shadow
  under it in `#00000040` (the only semi-transparent colour allowed).
- **Hue shift.** Shadows lean cooler (toward purple/blue); highlights lean
  warmer (toward yellow). That's what makes the palette feel cozy instead of
  muddy.

## Palette

Use these ramps. Each is highlight → base → shadow → deep shadow. Add a new
ramp only when a material really needs one; stay under about 64 colours in
total.

| Material | Highlight | Base | Shadow | Deep |
|---|---|---|---|---|
| Ink (outline) | | | | `#2b2135` |
| Skin, light | `#ffe6cc` | `#ffd9b4` | `#f0b98f` | `#cf8f6e` |
| Skin, medium | `#ffd9b4` | `#f0b98f` | `#cf8f6e` | `#9e6152` |
| Skin, tan | `#e9b07e` | `#c98c5f` | `#a26a48` | `#74483a` |
| Skin, deep | `#a8705a` | `#865240` | `#663a33` | `#45262a` |
| Hair, brown | `#b07a50` | `#83543a` | `#5e382c` | `#3d2328` |
| Hair, black | `#5c5470` | `#3f374d` | `#2e2739` | `#211a2a` |
| Hair, blonde | `#ffe9a6` | `#f2c463` | `#c98f3f` | `#8f5d32` |
| Hair, red | `#f09060` | `#cc5a3c` | `#943b35` | `#5e2630` |
| Hair, grey | `#f1edf0` | `#c8c1cb` | `#968fa2` | `#635c72` |
| Wood, honey | `#f2c27e` | `#d99a5b` | `#b06f42` | `#7e4a34` |
| Wood, light oak | `#f6e0b2` | `#ddb984` | `#b48c62` | `#7f6048` |
| Wood, cherry | `#e8906a` | `#bf6246` | `#8f4136` | `#5f2a2c` |
| Wood, walnut | `#a77656` | `#7d5240` | `#5a3833` | `#3c2529` |
| Steel | `#eef3f4` | `#c3cdd3` | `#8d9aa8` | `#5c6578` |
| Linen / white | `#fffaf0` | `#f0e4cf` | `#cfbfa8` | `#9d8c7e` |
| Red | `#f2827a` | `#d6494f` | `#a3303f` | `#6e2034` |
| Green | `#b5d67a` | `#7fb04f` | `#4f8044` | `#2f5538` |
| Blue | `#9fc7f0` | `#5e8fd0` | `#3e60a0` | `#2a3c6a` |
| Teal | `#8fe0cf` | `#4fb3a3` | `#2f7f7c` | `#1f4f55` |
| Gold | `#fff2a0` | `#f5cc4a` | `#d0902e` | `#965a2a` |
| Purple | `#c8a0e0` | `#9a6cc0` | `#6c4890` | `#452c5e` |
| Navy (trousers) | `#6c7aa8` | `#4d5a86` | `#363d63` | `#262a45` |
| Glass | `#e8fbff` | `#bfe8f0` | `#8cc5d6` | `#5f8fa8` |

Floors get their own **low-contrast** ramps (base, seam, and one detail
tone close to the base), for example honey planks `#c99a66` / `#b98a5a` /
`#a87a4e` with a rare `#d8ab76` highlight.

## Characters

### Proportions (16 × 32 art pixels, feet on row 31)

| Part | Adult | Child |
|---|---|---|
| Total height | 23 px (rows 8–30, outline row 31) | 18 px (rows 13–30) |
| Head incl. hair | 12–14 wide × 12 tall | 12–13 wide × 11 tall |
| Torso | 9–10 wide × 4–5 tall | 8 wide × 3 tall |
| Legs + shoes | 5–6 tall | 3–4 tall |

The head is roughly **half the character's height** at every age. Children
are shorter because their *bodies* are shorter, not because their heads are
smaller. A kid with an adult-sized body is the single most common mistake.

### Faces

- Eyes: 1 px wide × 2 px tall in ink, with a 1-pixel white glint in the top
  corner facing the light. Two pixels of skin between the eyes and the edge
  of the face.
- Mouth: none, or a single deep-skin pixel. **No dark block under the
  nose.**
- Cheeks: one blush pixel (`#ef8f8f`) under each eye, optional.
- Facial hair only on characters described with it, drawn in the hair ramp,
  2 px tall at most.
- Glasses: a 1-px frame line across both eyes in ink or gold.

### Hair is the silhouette

At this size the hairstyle is what makes characters recognisable. Hair is a
rounded mass that sits *above and around* the face, with a fringe (bangs)
breaking the forehead line, 3 tones, and a highlight band on the top left.
Make each style distinct as a **black silhouette**: bob, bun, ponytail,
spiky, afro, buzz cut, long straight, curly, bald with sides, and a hat or
cap.

### Bodies and clothes

- Arms are 2 px wide strips on each side of the torso, ending in a 1–2 px
  skin hand at about the waist.
- Body types: vary torso width by 1–2 px (narrow, average, wide) and give
  older characters a 1-px forward lean in side views.
- Clothes carry the character: give each a clear 2-colour outfit (shirt +
  trousers/skirt) with a detail (collar, tie, apron, lapels, buttons, a
  stripe). Staff uniforms must be readable at a glance:
  - **Waiter:** white shirt, black waistcoat, black apron to the knees.
  - **Host:** dark blazer with a gold name pin.
  - **Bartender:** striped shirt, waistcoat, rolled sleeves.
  - **Cooks:** white double-breasted jacket and tall white hat. Each cook's
    apron or neckerchief is a different colour.
  - **Runners:** black polo shirt and a cap.

### Directions and poses

Each strip goes **right, up (back view), left, down (front view)**. Left is
the mirror of right, except for anything asymmetric (a side parting, a name
pin, a bag). Re-draw those details rather than mirroring blindly.

- **Front (down):** both eyes, symmetric.
- **Side (right):** one eye on the leading edge of the face, the nose a
  1-px bump past the face line, hair mass behind. The body is 2 px narrower
  than the front view.
- **Back (up):** hair covers the whole head (no skin except the neck and
  ears); the collar and back of the outfit show.

**Walk cycle, 6 frames per direction:**

1. Contact: legs apart.
2. Down: body 1 px lower.
3. Passing: legs together.
4. Contact on the other leg.
5. Down.
6. Passing.

Arms swing 1 px opposite to the legs. The head bobs with the body; never
move the head separately.

**Seated, four poses (right, up, left, down):** the body is 4 px lower than
standing, so the head drops as well.

- **Side sit:** thighs horizontal, 4–5 px forward; shins straight down; hands
  forward on the table.
- **Front sit (facing the viewer):** legs foreshortened to 2–3 px with the
  knees forward; hands at the sides or on the lap. The game hides
  everything below the tabletop, so the head and shoulders matter most.
- **Back sit:** same as the back view, lowered, with the legs hidden (a
  chair back covers them in game).

The reference sheet shows front, side and back standing, then front, side
and back seated.

### Cast to draw

About 20 guests across all four skin ramps, every hair colour and at least
eight distinct hairstyles. Include:

- three children (one in a cap, one with pigtails, one with a striped
  shirt);
- an older woman with a grey bun and cardigan, and an older man with grey
  sides and a waistcoat;
- two business people in suits, one with a tie;
- a couple in matching colours;
- a guest with glasses and a beanie.

Then the staff listed above.

## Props and furniture (3/4 view)

- **Counters and worktops:** top surface rows 0–8 (highlight line on row 1,
  a darker band at the far right), a 1-px edge line, then a front face on
  rows 10–15 with drawers or doors drawn in the shadow tone and a
  highlight-tone handle.
- **Appliances** (range, fryer, fridge, sink) keep the same split: the
  details you'd look down on (burners, oil vats, basin) go in the top part;
  doors, knobs and vents go on the front. Burners are rings with a
  highlight on the top left, not squares. Fryer oil is gold with 2–3
  highlight bubbles and a wire basket drawn as a grid in steel highlight.
- **Tables:** tabletop surface with a 1-px highlight along the far edge, a
  2-px darker front edge (the thickness of the top), and the legs in the
  tile below with a contact shadow. Wood grain: 2–3 broken lines of the
  shadow tone, never full-width stripes.
- **Tablecloths** hang 4–5 px past the table edge into the tile below, with
  2–3 vertical fold lines and a hem or fringe. The pattern (check, stripes)
  should tile every 4 or 8 art px, so longer cloths line up.
- **Chairs:** the side view shows the back as a 2-px post rising into the
  tile above, the seat at the top of the lower tile and two legs. The front
  view shows a back panel behind the seat. The back view is the back panel
  with the legs peeking out below. Same wood ramp as the tables they go
  with.
- **Bottles and glassware:** glass is the glass ramp with a 1-px white
  diagonal glint; liquids use their own ramp (amber, red wine, green bottle
  glass). Labels are 2 px tall, gold or cream.
- **Plants:** leaves in clusters of 3–5 px, two greens plus a highlight, in
  a pot with a rim highlight.

## Floors and walls

- **Floors are seamless** and tile in a 3×2 block of variants. Variants
  differ by 1–3 details only (a knot, a scuff, a shifted plank seam), never
  by colour.
- Keep floors **low contrast**: the seam tone is one step darker than the
  base, with no ink. Plank seams are staggered.
- **Avoid seams between tiles in game:** a frame next to an empty frame can
  show a 1-px dark line at fractional zoom. Either leave no empty frames
  next to floor tiles in the sheet (repeat the block around itself), or pad
  each tile with a copy of its edge pixels (1–2 px of spacing) and load the
  sheet with Phaser's `margin`/`spacing` options.
- **Wall faces** are two tiles tall: a cap or moulding on the top tile (a
  highlight line with a shadow line under it) and a baseboard on the
  bottom tile, 3–4 px tall in a darker trim colour. The wallpaper pattern
  should be subtle (2 tones close together).

## Food and drink icons

Icons are shown at about 26 px on tables and in order bubbles, roughly half
their drawn size, so:

- Fill 12–14 of the 16 pixels in at least one direction.
- Keep every feature **2 art px or thicker**. A wine glass stem is 2 px, the
  bowl is 8 px wide.
- Lead with the silhouette: a tall glass, a stemmed glass, a mug with a
  handle, a burger stack and a plate should all be recognisable as black
  shapes.
- Give food a plate (an off-white ellipse with a shadow-tone rim) so
  dishes read as dishes.
- Use the strongest colours in the game for food and drinks. They're what
  the player is looking for.

## Checklist before shipping a sprite

- [ ] Looks right at 1× (16 px) **and** in game at about 1.4× zoom.
- [ ] Silhouette test: filled solid black, is it still recognisable?
- [ ] Light from the top left on every surface.
- [ ] Only palette colours; no stray single pixels.
- [ ] Characters: head about half the height, feet on the bottom row, no
      dark mouth block, kids clearly shorter.
- [ ] Mirrored frames re-checked for asymmetric details.
- [ ] Props: top surface and front face both visible.
- [ ] Tiles: seamless with themselves and with neighbouring variants.
- [ ] Checked on the dining floor, kitchen tiles and bar floor, so it
      doesn't disappear on any of them.

## Making the art

### By hand (best results)

Draw in Aseprite or Pixelorama at 16 px per tile using the palette above.
Load `art-reference/reference.png` (scaled back to 1×) as a reference layer.
Export each sheet at 3× and let `tools/build_original_art.py` pack them, or
replace its drawing code with loading your PNGs.

### With the art script

`tools/build_original_art.py` renders the reference character grids with
role-specific palettes and layers. Food and drink icons also use authored
grids. Use these patterns when extending the set:

- Author sprites as **character grids** (rows of palette letters), as in
  `art-reference/reference.json`, and render them with a small helper, instead
  of composing them from `rectangle()` calls. Each character pose is one
  16×32 grid; variants change the palette (skin, hair, outfit ramps), not
  the drawing.
- Build hairstyles and outfits as grids too, layered in this order: body,
  outfit, hair, accessory.
- Keep the 4-tone ramps in one table and look tones up by name (`skin.base`,
  `hair.deep`) so shading stays consistent.
- After rendering, run the checklist automatically where possible: count
  colours, flag single isolated pixels, check feet are on row 31.

### With an image generator

Generate **one object or one pose strip per prompt**, generate large, then
scale down to 16 px per tile with nearest-neighbour, snap colours to the
palette and clean up by hand. Paste this style block first, every time:

```
Pixel art game sprite, top-down 3/4 view (camera looking down at 45 degrees, showing the top and front of objects), cozy modern bistro, 16x16 pixel grid per tile, chibi characters with big round heads about half their height, 1-pixel dark purple-navy outline around the outer silhouette only, 4-tone shading per material lit from the top left, warm highlights and cool purple shadows, limited palette, no anti-aliasing, no gradients, no blur, no text, transparent background, crisp hard pixel edges
```

Add a short **negative prompt** where the tool supports one: `realistic
proportions, thin limbs, photorealistic, 3D render, smooth shading,
gradient, blurry, anti-aliased, text, watermark, isometric diamond grid`.

Then one prompt per item. Prompts for characters (16×32 per frame):

```
[Character description], chibi pixel art character, standing idle, 4 frames in a row: facing right, facing away from the viewer, facing left, facing the viewer. Big round head about half the body height, short body, stubby legs, feet on the bottom edge.
[Character description], chibi pixel art character, 6-frame walk cycle facing [right / away / left / the viewer], body bobs down 1 pixel on frames 2 and 5, arms swing opposite to the legs.
[Character description], chibi pixel art character sitting on an invisible chair, 4 frames in a row: side view facing right with thighs forward, back view, side view facing left, front view facing the viewer with knees forward; forearms resting forward as if on a table.
```

Prompts for everything else (use the style block first):

```
Floor tile, [honey wood planks / grey-and-white kitchen checker / dark smoked oak / slate stone], seamless, low contrast, plus 2 variations that differ by one small detail.
Interior wall, two tiles tall, [cream wallpaper / white kitchen tiles / deep red bar panelling], moulding cap on the upper tile, darker baseboard on the lower tile, seamless left to right.
Stainless steel kitchen worktop in 3/4 view: bright top surface with a highlight line, darker front face with drawers; left end, middle, right end.
Commercial gas range in 3/4 view, 2 tiles stacked: round burner rings with grates on the top, oven door with a window and knobs on the front.
Commercial deep fryer in 3/4 view, 2 tiles wide and 2 tall: two vats of golden bubbling oil with wire baskets of fries on top, steel front with knobs and vents.
Tall commercial fridge in 3/4 view, 1 tile wide and 3 tall, steel with a long handle and a highlight edge.
Wooden bar counter in 3/4 view, 2 tiles wide: top row, repeatable middle row, bottom row; plus a middle row with three chrome beer taps and a drip tray, and one with a rack of upside-down glasses.
Liquor shelf against a wall, 1 tile wide and 2 tall: dark wood back, two shelves of bottles (amber whiskey, green wine, clear vodka, red liqueur, blue gin) with gold labels and glass glints, small cabinet below. 3 variations.
Dining table in 3/4 view, [light oak / honey / cherry / walnut]: top surface with grain, 2-pixel front edge, legs in the tile below with a soft shadow; 1 and 2 tiles wide, top row, repeatable middle row, legs row.
Table with a [red check / white linen / burgundy / pink check] tablecloth in 3/4 view, cloth hanging past the edge with fold lines and a hem; 1 and 2 tiles wide, top row, repeatable middle row, hem row.
Wooden dining chair, honey wood, 1 tile wide and 2 tall: side view facing right, side view facing left, front view, back view.
Round bar stool, 1 tile. Potted plant, 1x2 tiles. Potted palm, 1x2 tiles. Host podium with a reservation book and lamp, 1x2 tiles. Glass front door, 1x2 tiles, closed and open.
Food icon, 16x16, on an off-white plate: burger / green salad / stir fry / slice of strawberry cake / fries in a striped box / stack of dirty plates.
Drink icon, 16x16, bold silhouette, details at least 2 pixels thick: coffee mug with steam / tea cup on a saucer / cola with ice and a straw / lemonade with a lemon slice / orange juice / milkshake with cream and a cherry / beer mug with foam / red wine glass / white wine glass / martini with an olive / whiskey on the rocks / sparkling water.
```

## Runtime files

- `game-assets/art/characters/cast.png` and `cast.json`: named preset
  strips. Per character: `_idle` (4 frames: right, up, left, down), `_sit`
  (4 frames, same order) and `_run` (24 frames: 6 per direction, same
  order), each frame 48×96.
- `game-assets/art/characters/layers/`: customization layers, up to 24
  variants per page, one per row. The eight 48×96 columns are the four idle
  directions, then the four seated poses, in the same order.
- `game-assets/art/tiles/`, `kitchen/`, `bar/` and `dining/`: the editor
  sheets (16 tiles per row; 15 for floors, 32 for walls).
- `game-assets/art/fx/` and `ui/`: effects and app icons.
- `game-assets/asset-index.json` maps each sheet to its PNG and frame names.

Keep the existing **sheet keys and frame IDs** when redrawing (the built-in
restaurant, menus and saved floor plans refer to them). Draw the new art into
the same frames.
