#!/usr/bin/env python3
"""
The game's sprite list: every sprite it draws, the new ones it is ready for,
and where each finished PNG goes. This file is the source of truth; it writes

    game-assets/art/sprites.json   the list as data (for tools and other AIs)
    docs/SPRITES.md                the brief, a table per group with sizes
    src/data/artNames.js           runtime names of the sprites on new sheets

Drop finished art into art-src/ at the path the list gives it, then run
tools/build_original_art.py: any sprite with a file in art-src/ replaces the
generated placeholder at the same sheet and frame, so floor plans, menus and
saved games keep working. Sprites listed as "new" appear in game as soon as
they exist.

    python3 tools/sprites.py            # rewrite the three files above
    python3 tools/sprites.py check      # what's delivered, missing or wrong

Art can be delivered at 1× (16 px per tile, 16×32 per character frame) or
3× (48 px per tile, 48×96 per character frame); 3× is resampled to 1×
before packing, so it must be clean nearest-neighbour pixel art.
"""
from __future__ import annotations

import json
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art-src'
OUT_JSON = ROOT / 'game-assets/art/sprites.json'
OUT_DOC = ROOT / 'docs/SPRITES.md'
OUT_JS = ROOT / 'src/data/artNames.js'
TILE = 16          # art pixels per tile
SCALE = 3          # export scale (48 px tiles in game)
SHEET_COLS = 16

SPRITES: list[dict] = []

# --------------------------------------------------------------------------
# Declaring sprites

def obj(id, title, sheet, grid, describe, *, priority=1, notes=None):
    """An existing sprite: `grid` is rows of frame ids on `sheet` (None = no tile)."""
    SPRITES.append(dict(kind='tiles', id=id, title=title, sheet=sheet, grid=grid,
                        describe=describe, priority=priority, notes=notes, status='replace'))


def new(id, title, sheet, w, h, describe, *, priority=2, hook=None, menu=None, notes=None):
    """A sprite the game doesn't have yet: w×h tiles, packed onto `sheet`."""
    SPRITES.append(dict(kind='tiles', id=id, title=title, sheet=sheet, w=w, h=h,
                        describe=describe, priority=priority, hook=hook, menu=menu,
                        notes=notes, status='new'))


# New sheets: where they live and what they hold. Frames are assigned in
# declaration order, so only ever append to them.
NEW_SHEETS = {
    'service': ('game-assets/art/service/props.png', 'Service props & decor'),
    'menu': ('game-assets/art/menu/icons.png', 'More menu items'),
    'emotes': ('game-assets/art/ui/emotes.png', 'Speech-bubble emotes'),
    'venue': ('game-assets/art/venue/props.png', 'Restaurant furniture & decor (Diner, Sushi Bar, Rooftop)'),
    'ui': ('game-assets/art/ui/ui.png', 'Interface: logo, buttons, panels, icons, signs, badges'),
}

# --------------------------------------------------------------------------
# Floors and walls

for slug, title, frames, look in [
    ('floor-honey-oak', 'Dining floor, honey oak planks', (180, 181, 182, 195, 196, 197),
     'warm honey-coloured oak planks running left to right, staggered seams'),
    ('floor-kitchen-checker', 'Kitchen floor, grey and white checker', (72, 73, 74, 87, 88, 89),
     'grey-and-white checker tiles, slightly worn, with thin grout lines'),
    ('floor-smoked-oak', 'Bar floor, smoked oak', (402, 403, 404, 417, 418, 419),
     'dark smoked-oak planks, a touch of sheen'),
    ('floor-slate', 'Lobby floor, slate', (428, 429, 430, 443, 444, 445),
     'dark blue-grey slate flagstones'),
    # Unlockable restaurants (until drawn, they fall back to the floors above).
    ('floor-diner-checker', 'Route 9 Diner floor, black and white checker', (0, 1, 2, 15, 16, 17),
     'classic diner floor of black and white square tiles, glossy, a few scuffs'),
    ('floor-tatami', 'Hana Sushi Bar floor, tatami', (3, 4, 5, 18, 19, 20),
     'pale green-gold tatami mats with dark cloth borders, woven texture in rows'),
    ('floor-bamboo', 'Hana Sushi Bar floor, bamboo', (6, 7, 8, 21, 22, 23),
     'light honey bamboo planks with visible nodes, narrow boards'),
    ('floor-deck', 'Skyline Rooftop floor, teak decking', (9, 10, 11, 24, 25, 26),
     'weathered grey-brown teak deck boards with dark gaps between them'),
    # The Rolling Fork food truck.
    ('floor-grass', 'Food truck park, grass', (12, 13, 14, 27, 28, 29),
     'short park lawn, mid green with a few lighter blades and tiny clover, no flowers'),
    ('floor-sidewalk', 'Food truck park, sidewalk', (30, 31, 32, 45, 46, 47),
     'light grey concrete sidewalk slabs with thin expansion joints'),
    ('floor-truck', 'Food truck interior, diamond plate', (33, 34, 35, 48, 49, 50),
     'brushed aluminium diamond-plate floor, the raised diamond pattern in rows'),
    # The Grand Harbor Hotel breakfast room.
    ('floor-hotel-carpet', 'Hotel breakfast room, carpet', (36, 37, 38, 51, 52, 53),
     'deep navy hotel carpet with a small gold diamond-and-dot pattern repeating evenly'),
    ('floor-marble', 'Hotel lobby, marble', (39, 40, 41, 54, 55, 56),
     'polished cream marble tiles with faint grey veining and thin dark joints'),
    # Riverside Ballpark.
    ('floor-stands', 'Ballpark stands, painted concrete', (42, 43, 44, 57, 58, 59),
     'grey painted concrete of a ballpark stand, faint yellow aisle-number stencils and a few peanut shells'),
    # The second wave: coffee shop, pizzeria, steakhouse, tiki bar.
    ('floor-terrazzo', 'Coffee shop, warm terrazzo', (60, 61, 62, 75, 76, 77),
     'warm cream terrazzo speckled with terracotta, brown and black chips'),
    ('floor-terracotta', 'Pizzeria, terracotta tiles', (63, 64, 65, 78, 79, 80),
     'rustic square terracotta tiles with pale grout and a few worn, darker tiles'),
    ('floor-walnut', 'Steakhouse, dark walnut planks', (66, 67, 68, 81, 82, 83),
     'deep brown walnut planks with a satin sheen and staggered joints'),
    ('floor-boardwalk', 'Tiki bar, sandy boardwalk', (69, 70, 71, 84, 85, 86),
     'sun-bleached boardwalk planks with sand drifted into the gaps'),
]:
    obj(f'tiles/{slug}', title, 'room_floors', [list(frames[:3]), list(frames[3:])],
        f'A 3×2 block of seamless floor tiles: {look}. The six tiles are variants '
        'of the same floor that must tile with each other in any order; they differ '
        'by one or two small details (a knot, a scuff, a shifted seam), not colour. '
        'Low contrast: floors are the background.')

for slug, title, cap, base, look in [
    ('wall-ivory', 'Dining room wall, ivory wallpaper', 193, 225, 'ivory wallpaper with a faint vertical pattern'),
    ('wall-mulberry', 'Bar wall, mulberry panelling', 87, 119, 'deep mulberry-red wood panelling'),
    ('wall-ceramic', 'Kitchen wall, white ceramic tile', 471, 503, 'white square ceramic tiles with grey grout'),
    ('wall-diner-mint', 'Route 9 Diner wall, mint and chrome', 1, 33,
     'mint-green tiles with a chrome strip along the cap and a red stripe above the baseboard'),
    ('wall-shoji', 'Hana Sushi Bar wall, shoji screens', 4, 36,
     'paper shoji screens in a dark wooden lattice, warm light behind the paper'),
    ('wall-skyline', 'Skyline Rooftop wall, glass railing', 7, 39,
     'glass balustrade with a steel top rail and the city skyline at dusk seen through it'),
    ('wall-truck-side', 'Food truck, outside of the truck', 10, 42,
     'the painted side of a food truck: sunny yellow panel with a teal stripe, a row of rivets along the cap'),
    ('wall-brick', 'Food truck park, brick facade', 16, 48,
     'warm red brick wall of a city building, a little weathered, darker mortar'),
    ('wall-truck-inside', 'Food truck, inside wall', 19, 51,
     'stainless-steel inner wall of a truck kitchen with a vent strip near the top'),
    ('wall-damask', 'Hotel breakfast room, damask wallpaper', 22, 54,
     'pale gold damask wallpaper above dark walnut wainscoting'),
    ('wall-hotel-bar', 'Hotel coffee bar, walnut panelling', 25, 57,
     'warm walnut panelling with a thin brass rail along the cap'),
    ('wall-outfield', 'Ballpark, outfield wall', 28, 60,
     'dark green padded outfield wall with a yellow line along the cap and faded sponsor panels'),
    ('wall-coffee-brick', 'Coffee shop, exposed brick', 66, 98,
     'exposed red brick with a dark steel shelf rail along the cap'),
    ('wall-stucco', 'Pizzeria, white stucco and green trim', 69, 101,
     'rough white stucco with a dark green painted trim along the base'),
    ('wall-wainscot', 'Steakhouse, oxblood and dark wainscot', 72, 104,
     'deep oxblood wallpaper over dark wood wainscoting with a brass rail'),
    ('wall-bamboo', 'Tiki bar, bamboo and thatch', 75, 107,
     'lashed bamboo poles with a fringe of straw thatch along the cap'),
]:
    obj(f'tiles/{slug}', title, 'room_walls', [[cap], [base]],
        f'The face of an interior wall, two tiles tall: {look}. Upper tile has a '
        'moulding or cap along its top; lower tile ends in a darker baseboard. '
        'Seamless left to right.')

# --------------------------------------------------------------------------
# Kitchen

obj('kitchen/worktop', 'Steel worktop (left end, middle, right end)', 'kitchen', [[100, 101, 102]],
    'Stainless-steel worktop seen from above in 3/4 view: bright top surface with a '
    'highlight line, a short dark front edge. Three tiles: left end, middle '
    '(repeats), right end.')
obj('kitchen/cabinet-front', 'Cabinet front under a worktop', 'kitchen', [[103, 104]],
    'The steel cabinet front that sits under the worktop row: drawers and doors '
    'with handles. Two tiles: middle (repeats), right end.')
obj('kitchen/range-gas', 'Gas range', 'kitchen', [[184], [200]],
    'Commercial gas range: top tile is four round burners with cast-iron grates; '
    'bottom tile is the oven door with a window and knobs.')
obj('kitchen/range-dark', 'Gas range, dark (spare)', 'kitchen', [[185], [201]],
    'A second range in black enamel, same layout as the gas range.', priority=3)
obj('kitchen/range-induction', 'Induction range (sauté)', 'kitchen', [[216], [232]],
    'Induction range: blue-black glass top with four ring marks and a pan; '
    'oven door below.')
obj('kitchen/fridge', 'Commercial fridge', 'kitchen', [[377, 378], [393, 394], [409, 410]],
    'Two-door stainless commercial fridge, 2 tiles wide and 3 tall: top with a '
    'vent grille, body with two long handles, base with feet.')
obj('kitchen/sink', 'Double sink', 'kitchen', [[136, 137]],
    'Double stainless sink set into a worktop, with a gooseneck tap.')
obj('kitchen/butcher-block', 'Butcher-block prep counter', 'kitchen', [[122, 123]],
    'Wooden butcher-block counter with a chef\'s knife, chopped herbs and a tomato.')
obj('kitchen/pastry-display', 'Pastry display case', 'kitchen', [[628, 629]],
    'Glass display case with cakes, tarts and donuts on two shelves.')
obj('kitchen/dry-goods-rack', 'Dry-goods rack', 'kitchen', [[519, 520], [535, 536]],
    'Wire shelving, 2×2 tiles, with flour sacks, jars, cans and boxes.')
obj('kitchen/serving-pass', 'Serving pass (food pickup)', 'kitchen', [[541, 542, 543]],
    'The pass between kitchen and dining room, 3 tiles wide: a steel counter '
    'with a heat lamp and a glass sneeze guard. Plates wait here for pickup.')
obj('kitchen/pickup-plate', 'Plate at the pass', 'kitchen', [[0]],
    'A covered plate with a ticket clipped to it, marking where food is picked up.')
obj('kitchen/plate-stack', 'Stack of plates', 'kitchen', [[354]],
    'A stack of clean white plates. Also used, tinted grey, as the dirty-dish '
    'icon on the tray and on tables waiting to be bussed.')
obj('kitchen/fryer', 'Deep fryer', 'extras', [[0, 1], [2, 3]],
    'Commercial deep fryer, 2×2 tiles: top row is two vats of golden oil, each '
    'with a wire basket of fries hooked over the edge; bottom row is the steel '
    'cabinet front with knobs and vents.')
obj('kitchen/pictures', 'Framed pictures (still life, landscape)', 'kitchen', [[474, 475]],
    'Two small framed pictures for a wall: a still life of fruit and a landscape.',
    priority=1)
obj('kitchen/bottle-set', 'Bottle set (spare)', 'kitchen', [[236]],
    'A few sauce and oil bottles on a counter.', priority=3)

# --------------------------------------------------------------------------
# Bar

obj('bar/counter', 'Bar counter (top, middle, bottom rows)', 'kitchen', [[76, 77], [92, 93], [108, 109]],
    'Walnut bar counter seen from above, 2 tiles wide: top-end row, middle row '
    '(repeats), bottom-end row.')
obj('bar/counter-taps', 'Bar counter with beer taps', 'extras', [[10, 11]],
    'The middle bar-counter row with a chrome tower of three beer taps (red, '
    'green, gold handles) and a drip tray.')
obj('bar/counter-glasses', 'Bar counter with a glass rack', 'extras', [[12, 13]],
    'The middle bar-counter row with a rack of clean glasses upside down.')
for i, mix in enumerate(['amber whiskey, green wine, clear vodka, red liqueur',
                         'blue gin, amber rum, green wine, amber whiskey',
                         'red liqueur, clear vodka, amber rum, green wine']):
    obj(f'bar/liquor-shelf-{"abc"[i]}', f'Liquor shelf {"ABC"[i]}', 'extras', [[4 + 2 * i], [5 + 2 * i]],
        f'Wall shelf, 1 tile wide and 2 tall: dark wood back, two shelves of bottles '
        f'({mix}) with gold labels, a small two-door cabinet below.')
obj('bar/stool', 'Round bar stool', 'generic', [[195]],
    'Round wooden bar stool with a chrome footrest, seen from above at 3/4.')

# --------------------------------------------------------------------------
# Dining room and lobby

for finish, small, one, two in [
    ('oak', (539, 555), (553, 569, 585), ((550, 551), (566, 567), (582, 583))),
    ('honey', (542, 558), (596, 612, 628), ((593, 594), (609, 610), (625, 626))),
    ('cherry', (571, 587), (601, 617, 633), ((598, 599), (614, 615), (630, 631))),
    ('walnut', (574, 590), (548, 564, 580), ((545, 546), (561, 562), (577, 578))),
]:
    obj(f'dining/table-{finish}-small', f'Small table, {finish}', 'generic', [[small[0]], [small[1]]],
        f'Small square {finish} table for two, seen from above in 3/4: tabletop '
        'tile with a 2-px front edge, then its legs and shadow in the tile below.')
    obj(f'dining/table-{finish}-1w', f'Table 1 wide, {finish}', 'generic', [[one[0]], [one[1]], [one[2]]],
        f'A {finish} table one tile wide, built in rows: top-edge row, middle row '
        '(repeats for longer tables), legs row in the tile below.')
    obj(f'dining/table-{finish}-2w', f'Table 2 wide, {finish}', 'generic', [list(r) for r in two],
        f'A {finish} table two tiles wide: top-edge row, middle row (repeats), legs row.')

for cloth, base in [('burgundy', 32), ('linen', 41), ('red-check', 50), ('pink-check', 59)]:
    obj(f'dining/cloth-{cloth}-1w', f'Tablecloth 1 wide, {cloth.replace("-", " ")}', 'extras',
        [[base], [base + 1], [base + 2]],
        f'A table under a {cloth.replace("-", " ")} tablecloth, one tile wide: top row, '
        'middle row (repeats), and the hem hanging into the tile below with fold lines.')
    obj(f'dining/cloth-{cloth}-2w', f'Tablecloth 2 wide, {cloth.replace("-", " ")}', 'extras',
        [[base + 3, base + 4], [base + 5, base + 6], [base + 7, base + 8]],
        f'The same {cloth.replace("-", " ")} tablecloth two tiles wide: top, middle (repeats), hem.')

obj('dining/chair-side-right', 'Dining chair, side view, facing right', 'kitchen', [[648], [664]],
    'Honey-wood dining chair seen from the side, facing right: the back is a post '
    'on the left rising into the upper tile; the seat is at the top of the lower '
    'tile with two legs.')
obj('dining/chair-side-left', 'Dining chair, side view, facing left', 'kitchen', [[212], [228]],
    'The same chair facing left (back on the right).')
obj('dining/chair-front', 'Dining chair, front view', 'generic', [[178], [194]],
    'The same chair facing the viewer: back panel in the upper tile, seat and '
    'front legs in the lower tile. Guests sitting above a table use it.')
obj('dining/chair-back-panel', 'Dining chair back, seen from behind', 'generic', [[179]],
    'The back of the same chair seen from behind: the back panel, drawn in front '
    'of a guest who sits below a table with their back to the viewer.')
obj('dining/chair-light-right', 'Pale chair facing right (old plans)', 'kitchen', [[182], [198]],
    'Light-oak version of the side chair facing right.', priority=3)
obj('dining/chair-light-left', 'Pale chair facing left (old plans)', 'kitchen', [[213], [229]],
    'Light-oak version of the side chair facing left.', priority=3)
obj('dining/round-side-table', 'Round side table', 'generic', [[55]],
    'Small round side table with a little plant or lamp.')
obj('dining/waiting-bench', 'Waiting bench', 'generic', [[78]],
    'Padded wooden bench seat for the lobby.')
obj('dining/doormat', 'Doormat', 'generic', [[187, 188]], 'Coir doormat, 2 tiles wide.')
obj('dining/potted-palm', 'Potted palm', 'generic', [[429], [445]], 'Potted palm, 1 tile wide and 2 tall.')
obj('dining/potted-ficus', 'Potted ficus', 'generic', [[478], [494]], 'Potted ficus, 1 tile wide and 2 tall.')
obj('dining/window', 'Window', 'generic', [[710, 711]], 'Wall window, 2 tiles wide, with sill and curtains.')
obj('dining/host-podium', 'Host podium', 'generic', [[1015], [1031]],
    'Host podium with a reservation book and a small brass lamp, 1×2 tiles.')
obj('dining/glass-door', 'Glass front door, closed', 'generic', [[1040], [1041]],
    'Glass front door, 1 tile wide and 2 tall, closed.')
obj('dining/glass-door-open', 'Glass front door, open', 'generic', [[1042], [1043]],
    'The same door swung open.')

# --------------------------------------------------------------------------
# Food and drink icons (menu)

for slug, title, frame, look in [
    ('burger', 'Burger', ('kitchen', 778), 'burger with lettuce and tomato on a plate'),
    ('fries', 'Fries', ('kitchen', 780), 'fries in a red-and-white striped box'),
    ('salad', 'Garden salad', ('kitchen', 385), 'green salad in a bowl'),
    ('stirfry', 'Stir fry', ('kitchen', 368), 'stir-fried noodles and vegetables on a plate'),
    ('cake', 'Strawberry cake', ('kitchen', 744), 'slice of strawberry layer cake on a plate'),
    ('coffee', 'Coffee', ('extras', 16), 'white mug of black coffee with steam'),
    ('tea', 'Hot tea', ('extras', 17), 'tea cup on a saucer'),
    ('soda', 'Cola', ('extras', 18), 'glass of cola with ice and a red straw'),
    ('lemonade', 'Lemonade', ('extras', 19), 'glass of lemonade with a lemon slice and straw'),
    ('oj', 'Orange juice', ('extras', 20), 'glass of orange juice'),
    ('milkshake', 'Milkshake', ('extras', 21), 'pink milkshake with whipped cream, a cherry and a straw'),
    ('beer', 'Draft beer', ('extras', 22), 'mug of draft beer with a foam head'),
    ('wine', 'Red wine', ('extras', 23), 'glass of red wine'),
    ('whitewine', 'White wine', ('extras', 24), 'glass of white wine'),
    ('cocktail', 'Martini', ('extras', 25), 'martini glass with an olive on a pick'),
    ('whiskey', 'Whiskey', ('extras', 26), 'whiskey on the rocks in a tumbler'),
    ('water', 'Sparkling water', ('extras', 27), 'glass of sparkling water with a lime wedge'),
]:
    obj(f'menu/{slug}', title, frame[0], [[frame[1]]],
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick (it is shown at about half size on tables).')

# New menu items. `menu` is the entry added to the default menu; it appears in
# game once its icon exists.
MENU_NEW = [
    # id, name, category, price, station, allergens, look
    ('tiramisu', 'Tiramisu', 'food', 8, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'square of tiramisu dusted with cocoa'),
    ('cheesecake', 'Cheesecake', 'food', 8, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'slice of cheesecake with berry sauce'),
    ('sundae', 'Ice Cream Sundae', 'food', 7, 'dessert', ['Dairy', 'Nuts'], 'ice cream sundae in a glass with sauce, nuts and a cherry'),
    ('applepie', 'Apple Pie', 'food', 7, 'dessert', ['Gluten', 'Dairy'], 'slice of lattice apple pie with a scoop of vanilla'),
    ('brownie', 'Brownie', 'food', 6, 'dessert', ['Gluten', 'Egg', 'Dairy'], 'chocolate brownie with a drizzle'),
    ('cremebrulee', 'Crème Brûlée', 'food', 8, 'dessert', ['Dairy', 'Egg'], 'crème brûlée in a ramekin with a cracked caramel top'),
    ('spaghetti', 'Spaghetti Bolognese', 'food', 14, 'saute', ['Gluten'], 'plate of spaghetti with meat sauce and basil'),
    ('pizza', 'Margherita Pizza', 'food', 13, 'grill', ['Gluten', 'Dairy'], 'small whole margherita pizza on a board'),
    ('steak', 'Steak Frites', 'food', 22, 'grill', [], 'grilled steak with fries on a plate'),
    ('salmon', 'Grilled Salmon', 'food', 19, 'grill', ['Fish'], 'grilled salmon fillet with lemon and greens'),
    ('tacos', 'Fish Tacos', 'food', 13, 'fry', ['Fish', 'Gluten'], 'two fish tacos with slaw'),
    ('clubsandwich', 'Club Sandwich', 'food', 12, 'salad', ['Gluten', 'Egg'], 'club sandwich cut in triangles with a pick'),
    ('soup', 'Tomato Soup', 'food', 7, 'saute', ['Dairy'], 'bowl of tomato soup with a swirl of cream'),
    ('wings', 'Chicken Wings', 'food', 11, 'fry', [], 'chicken wings with a dip'),
    ('breadbasket', 'Bread Basket', 'food', 4, 'salad', ['Gluten'], 'basket of bread rolls with butter'),
    ('nachos', 'Nachos', 'food', 9, 'fry', ['Dairy'], 'nachos with melted cheese and jalapeños'),
    ('onionrings', 'Onion Rings', 'food', 6, 'fry', ['Gluten'], 'stack of onion rings'),
    ('calamari', 'Fried Calamari', 'food', 11, 'fry', ['Shellfish', 'Gluten'], 'fried calamari rings with a lemon wedge'),
    ('espresso', 'Espresso', 'drink', 3, None, [], 'espresso in a small cup on a saucer'),
    ('hotchocolate', 'Hot Chocolate', 'drink', 4, None, ['Dairy'], 'mug of hot chocolate with marshmallows'),
    ('icedcoffee', 'Iced Coffee', 'drink', 4, None, ['Dairy'], 'tall glass of iced coffee with milk swirling in'),
    ('icedtea', 'Iced Tea', 'drink', 3, None, [], 'glass of iced tea with lemon'),
    ('smoothie', 'Berry Smoothie', 'drink', 6, None, ['Dairy'], 'purple berry smoothie with a straw'),
    ('mojito', 'Mojito', 'drink', 10, None, [], 'mojito with mint leaves, lime and ice'),
    ('sangria', 'Sangria', 'drink', 9, None, [], 'glass of sangria with orange slices'),
]
# Hana Sushi Bar's menu (the restaurant unlocks once these are drawn).
MENU_NEW += [
    ('nigiri', 'Salmon Nigiri', 'food', 12, 'salad', ['Fish'], 'two salmon nigiri on a small wooden board'),
    ('maki', 'California Roll', 'food', 11, 'salad', ['Shellfish', 'Egg'], 'six maki roll slices with a dab of wasabi'),
    ('sashimi', 'Tuna Sashimi', 'food', 16, 'salad', ['Fish'], 'slices of red tuna sashimi on shredded radish'),
    ('ramen', 'Tonkotsu Ramen', 'food', 14, 'saute', ['Gluten', 'Egg', 'Soy'], 'bowl of ramen with egg, nori and pork'),
    ('miso', 'Miso Soup', 'food', 5, 'saute', ['Soy'], 'small lacquer bowl of miso soup with tofu and scallion'),
    ('tempura', 'Shrimp Tempura', 'food', 13, 'fry', ['Shellfish', 'Gluten'], 'golden shrimp tempura on paper with a dipping sauce'),
    ('gyoza', 'Gyoza', 'food', 9, 'fry', ['Gluten', 'Soy'], 'five pan-fried gyoza in a row'),
    ('edamame', 'Edamame', 'food', 5, 'salad', ['Soy'], 'bowl of green edamame pods with sea salt'),
    ('mochi', 'Mochi', 'food', 6, 'dessert', [], 'three pastel mochi balls (pink, white, green)'),
    ('matcha', 'Matcha Ice Cream', 'food', 6, 'dessert', ['Dairy'], 'scoop of green matcha ice cream in a small bowl'),
    ('greentea', 'Green Tea', 'drink', 3, None, [], 'handleless cup of green tea'),
    ('sake', 'Sake', 'drink', 9, None, [], 'small sake flask with a tiny cup'),
    ('ramune', 'Ramune', 'drink', 4, None, [], 'blue ramune soda bottle with a marble in the neck'),
]
# Seasonal dishes (on their holiday only) and The Rolling Fork's own menu.
# Appended: frames on the menu sheet are assigned in this order.
MENU_NEW += [
    ('heartcake', 'Heart Cake', 'food', 9, 'dessert', ['Dairy', 'Egg', 'Gluten'], "heart-shaped red velvet cake slice with pink frosting (Valentine's Day)"),
    ('chocstrawberries', 'Chocolate Strawberries', 'food', 8, 'dessert', ['Dairy'], "three strawberries half-dipped in dark chocolate on a small plate (Valentine's Day)"),
    ('pumpkinpie', 'Pumpkin Pie', 'food', 7, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'slice of pumpkin pie with a dollop of whipped cream (Halloween)'),
    ('spicedcider', 'Spiced Cider', 'drink', 5, None, [], 'mug of warm apple cider with a cinnamon stick (Halloween)'),
    ('gingerbread', 'Gingerbread', 'food', 5, 'dessert', ['Gluten', 'Egg'], 'gingerbread person with white icing buttons (holidays)'),
    ('eggnog', 'Eggnog', 'drink', 6, None, ['Dairy', 'Egg'], 'glass of creamy eggnog dusted with nutmeg (holidays)'),
    ('burrito', 'Burrito', 'food', 11, 'grill', ['Gluten', 'Dairy'], 'foil-wrapped burrito, cut open to show rice, beans and salsa'),
    ('quesadilla', 'Quesadilla', 'food', 9, 'grill', ['Gluten', 'Dairy'], 'quesadilla cut in wedges with melted cheese pulling apart'),
    ('elote', 'Elote', 'food', 6, 'grill', ['Dairy'], 'grilled corn on the cob with cotija, chili powder and a lime wedge'),
    ('churros', 'Churros', 'food', 6, 'fry', ['Gluten', 'Egg'], 'three cinnamon-sugar churros in a paper sleeve with chocolate dip'),
    ('horchata', 'Horchata', 'drink', 4, None, ['Dairy', 'Nuts'], 'tall cup of milky horchata with ice and a cinnamon dusting'),
    ('aguafresca', 'Agua Fresca', 'drink', 4, None, [], 'clear plastic cup of pink watermelon agua fresca with a straw'),
]
for mid, name, cat, price, station, allergens, look in MENU_NEW:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists.',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))

# --------------------------------------------------------------------------
# Service: what staff carry, what lands on tables, and new decor

new('service/tray', 'Serving tray (empty)', 'service', 1, 1,
    'Round serving tray seen from above at 3/4: brushed-steel rim, cork surface, '
    'filling the lower two thirds of the tile. Drawn on its own; the game lays '
    'the carried dishes and drinks on top at half size.',
    hook='Carried by the waiter and runners above the hand, with the items on it '
         '(until it exists, the game draws a plain tray).')
new('service/bus-tub', 'Bus tub with dirty dishes', 'service', 1, 1,
    'Grey plastic bus tub with dirty plates, a cup and cutlery sticking out.',
    hook='Carried by runners when they bus a table, and by the waiter when the tray holds dirty dishes.')
new('service/check-folder', 'Check folder', 'service', 1, 1,
    'Black leather bill folder lying on a table, a white receipt peeking out.',
    hook='On the table in front of a guest who wants the check.')
new('service/tip-coins', 'Tip on the table', 'service', 1, 1,
    'A few gold coins and a folded green note.',
    hook='Left on the table for a moment after a guest pays.')
new('service/menu-card', 'Menu card', 'service', 1, 1,
    'Small folded menu standing on a table, cream card with a dark cover.',
    hook='In front of seated guests who are waiting to order.')
new('service/table-setting', 'Table setting', 'service', 1, 1,
    'Folded napkin with a fork and knife, seen from above.', priority=3)
new('service/vase', 'Bud vase', 'service', 1, 1, 'Small glass vase with one red flower.', priority=3)
new('service/candle', 'Table candle', 'service', 1, 1, 'Short candle in a glass holder, lit.', priority=3)
new('service/espresso-machine', 'Espresso machine', 'service', 1, 1,
    'Chrome two-group espresso machine on a counter, cups on top.', priority=3)
new('service/soda-fountain', 'Soda fountain', 'service', 1, 1,
    'Soda fountain with four nozzles and colourful labels, on a counter.', priority=3)
new('service/cash-register', 'Cash register', 'service', 1, 1,
    'Vintage cash register on a counter.', priority=3)
new('service/pos-terminal', 'Order terminal', 'service', 1, 1,
    'Touch-screen order terminal on a stand.', priority=3)
new('service/dish-rack', 'Dish rack', 'service', 2, 1,
    'Drying rack full of clean plates and glasses, 2 tiles wide.', priority=3)
new('service/trash-bin', 'Kitchen bin', 'service', 1, 1, 'Steel pedal bin.', priority=3)
new('service/wet-floor-sign', 'Wet floor sign', 'service', 1, 1, 'Yellow folding wet-floor sign.', priority=3)
new('service/chalkboard', 'Specials chalkboard', 'service', 1, 2,
    'Wall chalkboard listing specials in chalk scribbles (no real text), wooden frame.', priority=3)
new('service/wall-clock', 'Wall clock', 'service', 1, 1, 'Round wall clock.', priority=3)
new('service/high-chair', 'High chair', 'service', 1, 2, 'Wooden child\'s high chair.', priority=3)
new('service/coat-rack', 'Coat rack', 'service', 1, 2, 'Standing coat rack with a coat and an umbrella.', priority=3)
new('service/rug', 'Dining rug', 'service', 3, 2, 'Patterned rug in warm reds and creams, 3×2 tiles.', priority=3)
new('service/pizza-oven', 'Pizza oven', 'service', 2, 2,
    'Brick pizza oven with a glowing arched mouth, 2×2 tiles.', priority=3)
new('service/wine-bucket', 'Wine bucket', 'service', 1, 1, 'Steel ice bucket with a wine bottle.', priority=3)
new('service/spill', 'Spilled drink', 'service', 1, 1,
    'A puddle of spilled drink on the floor: light blue-white, irregular oval about 12×7 art px, '
    'a highlight, a tipped-over cup at one edge. Seen from above.', priority=2,
    hook='Appears by a kid\'s seat when they knock a drink over; the waiter mops it up on the next table visit.')
new('service/mop-bucket', 'Mop and bucket', 'service', 1, 2,
    'Yellow mop bucket on wheels with a wringer, a grey string mop standing in it. Seen from the front-top.',
    priority=2, hook='Appears beside a spill for a moment while the waiter mops it up.')
new('service/heart-garland', 'Heart garland', 'service', 2, 1,
    'A garland of small red and pink paper hearts strung across the wall, sagging slightly between two pins.',
    priority=3, hook='On the dining-room wall on Date Night and Valentine\'s Day.')
new('service/pumpkin', 'Jack-o\'-lantern', 'service', 1, 1,
    'A small carved orange pumpkin with a friendly face and a warm candle glow inside.',
    priority=3, hook='In the dining room\'s corners on Halloween.')
new('service/holiday-wreath', 'Holiday wreath', 'service', 1, 1,
    'Round green wreath with red berries and a red bow, hung on the wall.',
    priority=3, hook='On the dining-room wall in late December.')

# Emotes: speech bubbles over guests. 48×48 frames, bubble about 30 px.
for slug, title, look, hook in [
    ('order', 'Ready to order', 'yellow exclamation mark', 'Replaces the "!" over guests ready to order.'),
    ('check', 'Wants the check', 'green dollar sign', 'Replaces the "$" over guests ready to pay.'),
    ('happy', 'Happy', 'red heart', 'Pops over a guest who pays happy.'),
    ('angry', 'Angry', 'red angry scribble', 'Pops over a guest who walks out.'),
    ('waiting', 'Waiting', 'three dots', 'Over guests waiting for their food.'),
    ('impatient', 'Impatient', 'small clock', 'Over guests whose patience is nearly gone.'),
    ('allergy', 'Allergy', 'orange warning triangle', 'Over a guest during the allergy check.'),
    ('thanks', 'Thanks', 'yellow sparkle', 'Pops when a guest is thanked for a caught allergy.'),
    ('critic', 'Critic scribbling', 'tiny notepad with a pencil',
     'Pops now and then over the food critic (who is otherwise in disguise).'),
    ('dessert', 'Dessert?', 'small pink slice of cake',
     'Over a guest who just finished their main: offer dessert or another round before the ring runs out.'),
]:
    new(f'emotes/{slug}', f'Emote: {title}', 'emotes', 1, 1,
        f'Small white speech bubble with a dark outline and a tail at the bottom '
        f'middle, containing a {look}. Bubble about 10×10 art px, in the top two '
        'thirds of the tile.', hook=hook)

# --------------------------------------------------------------------------
# Restaurant furniture & decor (Route 9 Diner, Hana Sushi Bar, Skyline Rooftop).
# Each restaurant uses these only once they're drawn; until then it borrows
# the Bistro's chairs and decor (see src/data/restaurants.js).

CHAIR_NOTE = ('Match the Bistro\'s chairs exactly in size and placement: same 16 px '
              'tile grid, same seat height, so seated guests line up.')
new('venue/diner-chair-right', 'Diner chair, side view facing right', 'venue', 1, 2,
    'Chrome-legged diner chair with a red vinyl seat and padded red back, seen from the side: '
    'back on the left, seat facing right. Back in the upper tile, seat and legs in the lower.',
    priority=1, notes=CHAIR_NOTE, hook='Chairs on the left side of Route 9 Diner tables.')
new('venue/diner-chair-left', 'Diner chair, side view facing left', 'venue', 1, 2,
    'The same diner chair mirrored: back on the right, seat facing left.',
    priority=1, notes=CHAIR_NOTE, hook='Chairs on the right side of Route 9 Diner tables.')
new('venue/diner-chair-front', 'Diner chair, front view', 'venue', 1, 2,
    'The same diner chair seen from the front: red padded back in the upper tile, '
    'seat and chrome legs in the lower.',
    priority=1, notes=CHAIR_NOTE, hook='Chairs on the far side of Route 9 Diner tables (guest faces you).')
new('venue/diner-chair-back', 'Diner chair, back view', 'venue', 1, 1,
    'The red padded back of the diner chair seen from behind, with the top of the chrome frame. '
    'Drawn in front of the seated guest, so keep it to the lower two thirds of the tile.',
    priority=1, notes=CHAIR_NOTE, hook='Chairs on the near side of Route 9 Diner tables (guest faces away).')
new('venue/diner-stool', 'Diner counter stool', 'venue', 1, 1,
    'Round chrome counter stool with a red vinyl top, seen from the front-top.',
    priority=2, hook='The Diner\'s bar seats.')
new('venue/neon-open', 'Neon OPEN sign', 'venue', 2, 1,
    'Wall-mounted neon sign reading OPEN in pink and blue tubes with a soft glow, on a dark backing board.',
    priority=2, hook='On the Diner\'s dining-room wall.')
new('venue/jukebox', 'Jukebox', 'venue', 1, 2,
    'Classic rounded jukebox, wood and chrome, glowing orange and pink arch, speaker grille below.',
    priority=2, hook='In a corner of the Diner.')
new('venue/zabuton', 'Zabuton cushion', 'venue', 1, 1,
    'Square floor cushion in deep indigo with a small white tie at each corner, seen from the front-top, '
    'sitting low in the tile.', priority=1, notes=CHAIR_NOTE,
    hook='The Sushi Bar\'s seats at its low tables (all four sides use the same cushion).')
new('venue/paper-lantern', 'Paper lantern', 'venue', 1, 1,
    'Red-and-white round paper lantern with black top and bottom bands, warm light inside, hanging from a short cord.',
    priority=2, hook='On the Sushi Bar\'s walls.')
new('venue/wall-scroll', 'Hanging scroll', 'venue', 1, 1,
    'Small hanging scroll on a wooden rod against the wall: ink painting of a mountain and a crane, no lettering.',
    priority=2, hook='On the Sushi Bar\'s walls.')
new('venue/bonsai', 'Bonsai', 'venue', 1, 2,
    'Bonsai pine in a shallow rectangular glazed pot on a small dark stand.',
    priority=2, hook='In the Sushi Bar\'s corners, in place of the Bistro\'s plants.')
new('venue/string-lights', 'String lights', 'venue', 2, 1,
    'A sagging string of warm round bulbs between two hooks, glowing against the wall.',
    priority=2, hook='Along the Skyline Rooftop\'s railing.')
new('venue/patio-heater', 'Patio heater', 'venue', 1, 2,
    'Tall steel patio heater, mushroom-shaped top glowing orange-red, round base.',
    priority=2, hook='In the Rooftop\'s corners.')
new('venue/planter', 'Tall planter', 'venue', 1, 2,
    'Dark rectangular planter box with tall ornamental grasses and a few white flowers.',
    priority=2, hook='In the Rooftop\'s corners, in place of the Bistro\'s plants.')

# --------------------------------------------------------------------------
# Interface (menus, buttons, cards). Drawn at the same 3× pixel scale as the
# game. Until a piece is drawn the game draws a simple version itself.

UI_NOTE = ('Interface art: crisp 1 px dark outline (#1b1b22), flat colours with one highlight '
           'and one shadow tone, no gradients or anti-aliasing. Warm palette: cream #ffe9a8, '
           'teal #2f6f73, berry #a83f5c, wood #8a5a3b.')
new('ui/logo', 'Game logo', 'ui', 8, 3,
    'WAITING GAME in chunky two-line pixel lettering (WAITING above GAME, GAME larger), cream '
    'letters with a berry drop shadow, and a silver serving cloche with a little steam curl '
    'replacing the dot area to the left of GAME. Transparent background, fill the 128×48 art px.',
    priority=1, notes=UI_NOTE, hook='Title screen.')
for slug, title, look in [
    ('button', 'Button', 'dark plum (#2b2b39) face, lighter top edge, 1 px darker bottom lip'),
    ('button-hover', 'Button, hovered or focused', 'the same button one step lighter, with a cream 1 px inner highlight'),
    ('button-down', 'Button, pressed', 'the same button pushed down 1 px: no bottom lip, darker face'),
    ('button-primary', 'Primary button', 'teal (#2f6f73) face, light teal top edge, dark teal bottom lip'),
    ('button-primary-hover', 'Primary button, hovered or focused', 'the teal button one step lighter, cream inner highlight'),
    ('button-disabled', 'Button, unavailable', 'flat grey face, no lip, low contrast'),
]:
    new(f'ui/{slug}', title, 'ui', 3, 1,
        f'A pixel-art button cut in three 16×16 pieces: rounded left cap, a middle piece that the '
        f'game stretches sideways (so it must be the same in every column), rounded right cap. '
        f'Look: {look}. Leave the face empty: the game writes the label.',
        priority=1, notes=UI_NOTE, hook='Every button on menus, cards and the shop.')
new('ui/panel', 'Panel frame', 'ui', 3, 3,
    'A 9-slice card frame: 4 rounded corners, 4 edges and a plain centre (#24242f) that the game '
    'stretches; 1 px dark outline, a 2 px warm wood (#8a5a3b) border with a lighter top-left '
    'highlight. Edges and centre must tile seamlessly.',
    priority=1, notes=UI_NOTE, hook='Behind result cards, settings, shop cards and the Journal.')
new('ui/badge-daily', 'Daily Challenge badge', 'ui', 2, 2,
    'Round calendar-page badge with a gold ribbon: a tear-off calendar sheet with a star on it.',
    priority=2, notes=UI_NOTE, hook='Next to the Daily Challenge button and on its result card.')
for slug, title, look in [
    ('career', 'Career', 'a small restaurant awning over a door'),
    ('daily', 'Daily Challenge', 'a calendar page with a star'),
    ('free', 'Free Shift', 'a stopwatch'),
    ('journal', 'Journal', 'a closed notebook with a ribbon bookmark'),
    ('settings', 'Settings', 'a cog'),
    ('floorplan', 'Floor plan editor', 'a blueprint with a table drawn on it'),
    ('components', 'Component editor', 'a stacked chair and table'),
    ('guests', 'Guests & Staff editor', 'two heads side by side'),
    ('menu', 'Menu editor', 'a folded menu card'),
    ('back', 'Back', 'a left-pointing arrow'),
    ('coin', 'Money', 'a gold coin'),
    ('star', 'Rating', 'a gold star'),
    ('lock', 'Locked', 'a padlock'),
]:
    new(f'ui/icon-{slug}', f'Icon: {title}', 'ui', 1, 1,
        f'A 12×12 art px icon centred in the tile: {look}. Cream and gold on transparent, dark outline.',
        priority=2, notes=UI_NOTE, hook='On buttons and labels.')
for slug, name, look in [
    ('bistro', 'The Corner Bistro', 'a wine-red awning sign with a wine glass, cream serif-like pixel lettering'),
    ('diner', 'Route 9 Diner', 'a chrome-edged diner sign in red and mint with a highway shield showing 9'),
    ('sushi', 'Hana Sushi Bar', 'a pale wood sign with an indigo cloth banner and a pink cherry blossom'),
    ('rooftop', 'Skyline Rooftop', 'a dark navy sign with gold lettering and a tiny city skyline at dusk'),
]:
    new(f'ui/sign-{slug}', f'Restaurant sign: {name}', 'ui', 4, 2,
        f'Hanging shop sign reading {name.upper()}: {look}. Lettering must be readable at 64×32 art px; '
        'shorten to the main word if needed (BISTRO, DINER, HANA, SKYLINE).',
        priority=2, notes=UI_NOTE, hook='Restaurant cards in the Shop and the title screen.')
for slug, name, look in [
    ('first-shift', 'Opening night', 'party popper'), ('perfect', 'Perfect shift', 'smiling plate'),
    ('big-night', 'Big night', 'stack of coins'), ('combo-10', 'In the zone', 'lightning bolt'),
    ('upsell-10', 'Would you like dessert?', 'slice of cake'), ('good-catch', 'Good catch', 'shield with a peanut'),
    ('rave', 'Rave review', 'notepad with five stars'), ('spotless', 'Spotless', 'sparkling plate'),
    ('familiar-face', 'Familiar face', 'waving hand'), ('the-usual', 'I know what you like', 'coffee cup with a heart'),
    ('served-100', 'Busy bistro', 'cloche with 100'), ('served-500', 'Neighbourhood favourite', 'gold trophy'),
    ('five-star', 'Five stars', 'big gold star'), ('day-10', 'Ten days in', 'calendar showing 10'),
    ('expansion', 'Under new management', 'two shop fronts'), ('daily', 'Challenger', 'calendar with a ribbon'),
    ('perfect-week', 'Perfect week', 'seven-pointed gold medal with a ribbon'),
]:
    new(f'ui/ach-{slug}', f'Achievement: {name}', 'ui', 1, 1,
        f'Achievement medal: a round gold-rimmed badge with a {look} on a teal centre, 14×14 art px.',
        priority=3, notes=UI_NOTE, hook='The Journal\'s achievement cards (emoji until drawn).')

# --------------------------------------------------------------------------
# Characters

CAST = [
    # name, kind, description
    ('Theo', 'guest', 'young man, light skin, short brown crop, teal T-shirt, jeans'),
    ('Priya', 'guest', 'woman, tan skin, long black hair in a side braid, mustard blouse, dark trousers'),
    ('Rosa', 'guest', 'woman, medium skin, curly red-brown bob, green sundress'),
    ('Kenji', 'guest', 'young man, light skin, spiky black hair, navy hoodie'),
    ('Marcus', 'guest', 'broad-shouldered man, deep skin, buzz cut, red polo shirt'),
    ('Dmitri', 'guest', 'tall man, fair skin, blond side part, grey sweater, round glasses'),
    ('Mr_Okafor', 'guest', 'businessman, deep skin, short black hair, charcoal suit, blue tie'),
    ('Ms_Laurent', 'guest', 'businesswoman, fair skin, blonde bun, navy blazer and skirt'),
    ('Diego', 'guest', 'man, tan skin, black curly hair, mustache, striped T-shirt'),
    ('Walter', 'guest', 'older man, light skin, grey hair at the sides, brown waistcoat over a white shirt'),
    ('Kid_Mia', 'kid', 'girl about 8, medium skin, pigtails, pink dress'),
    ('Kid_Zoe', 'kid', 'girl about 10, deep skin, high ponytail, striped tee and dungarees'),
    ('Kid_Leo', 'kid', 'boy about 7, light skin, red cap, green T-shirt'),
    ('Hana', 'guest', 'woman, light skin, black bob with bangs, lavender cardigan'),
    ('Grace', 'guest', 'woman, deep skin, afro puff, teal sweater, gold earrings'),
    ('Nana_Ruth', 'guest', 'older woman, fair skin, grey bun, cardigan, glasses'),
    ('Omar', 'guest', 'man, tan skin, short beard, olive button-up shirt'),
    ('Felix', 'guest', 'young man, fair skin, ginger hair under a beanie, plaid shirt'),
    ('Sam', 'guest', 'young adult, medium skin, short purple hair, oversized hoodie'),
    ('Andre', 'guest', 'man, medium skin, locs tied back, white tee under a denim jacket'),
    ('Host', 'staff', 'host: neat bun, dark blazer with a gold name pin'),
    ('Bartender', 'staff', 'bartender: short beard, striped shirt, black waistcoat, rolled sleeves'),
    ('GrillCook', 'staff', 'cook in chef whites and a tall white hat, red apron'),
    ('FryCook', 'staff', 'cook in chef whites and a tall white hat, orange apron'),
    ('SauteCook', 'staff', 'cook in chef whites and a tall white hat, blue apron'),
    ('SaladCook', 'staff', 'cook in chef whites and a tall white hat, green apron'),
    ('PastryCook', 'staff', 'cook in chef whites and a tall white hat, pink apron'),
    ('RunnerA', 'staff', 'food runner: black polo shirt, teal cap'),
    ('RunnerB', 'staff', 'food runner: black polo shirt, red cap'),
    ('Waiter', 'player', 'the player, a waiter: tidy brown hair, white shirt, black waistcoat, black apron to the knees'),
    # Used once drawn (until then the game borrows an existing look).
    ('Inspector', 'npc', 'health inspector: grey suit, short grey hair, glasses, holding a clipboard against the chest'),
    ('DinerCook', 'staff', 'diner short-order cook: white T-shirt, paper cap, red-and-white checked apron'),
    ('SushiChef', 'staff', 'sushi chef: white chef coat with a high collar, indigo headband'),
    ('SkyBartender', 'staff', 'rooftop bartender: black shirt, gold bow tie, slicked-back hair'),
    ('Busser', 'staff', 'busser: grey T-shirt, long dark-green apron, rolled sleeves, a cloth over one shoulder'),
    ('Manager', 'npc', 'floor manager: charcoal suit jacket over a white shirt, gold name tag, neat short hair, holding a tablet'),
    ('TruckCook', 'staff', 'food truck cook: bright teal T-shirt, red bandana on the head, black apron, short beard'),
    ('Concierge', 'staff', 'hotel concierge: navy tailcoat with gold buttons, crossed-keys pin, neat grey hair, white gloves'),
]
DIRS = 'right, back (up), left, front (down)'
STRIPS = {
    # strip: (frames, needed by, description)
    'idle': (4, ('guest', 'kid', 'staff', 'player', 'npc'), f'Standing, one frame per direction: {DIRS}.'),
    'walk': (24, ('guest', 'kid', 'staff', 'player', 'npc'),
             f'Walk cycle, 6 frames per direction in the order {DIRS}: contact, down, '
             'passing, contact (other leg), down, passing.'),
    'sit': (4, ('guest', 'kid', 'staff', 'player'),
            'Seated on an invisible chair, one frame per direction: side view facing right, '
            'back view, side view facing left, front view. Forearms rest forward as if on a table.'),
    'carry': (24, ('staff', 'player'),
              f'Walk cycle holding a tray up at shoulder height with the right hand, 6 frames '
              f'per direction ({DIRS}). The tray itself is drawn by the game; leave the hand empty.'),
    'carry-idle': (4, ('staff', 'player'), f'Standing with the hand raised for a tray, one frame per direction ({DIRS}).'),
    'eat': (8, ('guest', 'kid'),
            'Seated and eating, 2 frames per direction in the same order as "sit": fork '
            'down, fork up to the mouth.'),
}


def char_slug(name):
    return name.lower().replace('_', '-')


def char_key(name):
    return ''.join(c for c in name.lower() if c.isalnum())


# Cast members the game doesn't draw yet: used once their strips exist.
NEW_CAST = {'Inspector', 'DinerCook', 'SushiChef', 'SkyBartender', 'Busser', 'Manager', 'TruckCook', 'Concierge'}

for name, kind, look in CAST:
    for strip, (frames, kinds, how) in STRIPS.items():
        if kind not in kinds:
            continue
        SPRITES.append(dict(
            kind='strip', id=f'characters/{char_slug(name)}/{strip}', title=f'{name.replace("_", " ")}: {strip}',
            character=name, key=char_key(name), strip=strip, frames=frames, look=look,
            describe=f'{look}. {how}', priority=1 if strip in ('idle', 'walk', 'sit') else 2,
            status='replace' if strip in ('idle', 'walk', 'sit') and name not in NEW_CAST else 'new',
            hook='New cast member: appears once its idle and walk strips exist.' if name in NEW_CAST and strip in ('idle', 'walk', 'sit')
            else None if strip in ('idle', 'walk', 'sit') else (
                'Used while carrying a tray.' if strip.startswith('carry') else 'Used while eating.')))

# --------------------------------------------------------------------------
# Customization layers (the Guests & Staff editor's Custom tab)

LAYER_RAMPS = {
    # category: (which reference ramp the drawing uses, what it is recoloured to)
    'body': ('skin, medium', 'each skin tone'),
    'eyes': (None, None),
    'outfit': ('shirt, teal', 'each outfit colour'),
    'hairstyle': ('hair, brown', 'each hair colour'),
    'accessory': ('shirt, teal', 'each accessory colour'),
}


@lru_cache(maxsize=None)
def layer_catalog():
    command = '''
      import { CATEGORIES } from './src/data/characterGenerator.js';
      console.log(JSON.stringify(CATEGORIES));
    '''
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', command], cwd=ROOT))


def layer_styles():
    """One drawing per style; colours are palette swaps of the reference ramp."""
    out = []
    for category, cat in layer_catalog().items():
        for population, key in (('adult', 'adult'), ('kid', 'kids')):
            seen = {}
            for v in cat[key]:
                style = (1 if category == 'body' else int(v['id'].split('_')[0])
                         if category == 'accessory' else v.get('style', int(v['id'])))
                label = v['label'].split(',')[0] if category in ('outfit', 'hairstyle') else v['label']
                if category == 'accessory':
                    label = label.rstrip(' 0123456789')
                seen.setdefault(style, label)
            for style, label in seen.items():
                out.append((population, category, style, label))
    return out


def declare_layers():
    for population, category, style, label in layer_styles():
        ramp, recolor = LAYER_RAMPS[category]
        if category == 'body':
            what = 'Bare body (skin, outline, no hair or clothes)'
        else:
            what = f'{category.title()}: {label}'
        SPRITES.append(dict(
            kind='layer', id=f'layers/{population}-{category}/{style:02d}',
            title=f'{population.title()}. {what}', population=population, category=category, style=style,
            describe=(f'{what}, drawn alone on a transparent background in 8 poses '
                      '(standing right, back, left, front; then seated right, back, left, front), '
                      'lined up with the reference body so layers stack.'
                      + (f' Use the reference {ramp} ramp; the game recolours it to {recolor}.' if ramp else '')),
            priority=3, status='replace'))

# --------------------------------------------------------------------------
# Effects and app icons

FX_LIST = [
    ('food-pickup', 'Food pickup', 48, 48, 16, 'a plate lifting off the pass with a small sparkle'),
    ('drink-pickup', 'Drink pickup', 48, 48, 16, 'a glass lifting off the bar with a splash'),
    ('burst', 'Burst', 96, 84, 25, 'white star burst when something is served'),
    ('burst-gold', 'Gold burst', 96, 84, 25, 'gold coins and sparkles when a guest pays'),
    ('poof', 'Poof', 96, 84, 24, 'grey cloud puff when an angry guest leaves'),
    ('confetti', 'Confetti', 144, 108, 37, 'confetti shower when a whole table pays happy'),
]
for slug, title, w, h, n, look in FX_LIST:
    SPRITES.append(dict(kind='fx', id=f'fx/{slug}', title=title, w=w, h=h, frames=n,
                        describe=f'One-shot effect: {look}. {n} frames of {w}×{h} px, 12 per row, '
                                 'left to right then top to bottom. Delivered at final size (not 1×).',
                        priority=2, status='replace'))
for size in (192, 512):
    SPRITES.append(dict(kind='icon', id=f'ui/app-icon-{size}', title=f'App icon {size}', size=size,
                        describe=f'App icon, {size}×{size} px, delivered at final size: the waiter with a '
                                 'tray on a warm background, readable at small sizes.',
                        priority=2, status='replace'))


# --------------------------------------------------------------------------
# Upgrade cards. Append new entries so previously assigned frames stay stable.
for slug, title, motif in [
    ('runners', 'Food runner', 'a covered dish with motion lines'),
    ('tray', 'Bigger tray', 'a wide serving tray with handles'),
    ('kitchen', 'Faster kitchen', 'an orange flame'),
    ('comfort', 'Cosier dining room', 'a leafy potted plant'),
    ('shoes', 'Running shoes', 'a blue running shoe'),
    ('section', 'Bigger section', 'a dining table with two chairs'),
    ('bussers', 'Busser', 'a sponge with bubbles'),
    ('manager', 'Floor manager', 'a navy tie and white collar'),
    ('dessertcase', 'Dessert case', 'a pink slice of layer cake'),
    ('training', 'Kitchen training', 'a clipboard with two checks'),
    ('music', 'Background music', 'a pair of gold musical notes'),
]:
    new(f'ui/upgrade-{slug}', f'Upgrade icon: {title}', 'ui', 1, 1,
        f'A small pixel icon of {motif}, centered in the tile.',
        priority=3, notes=UI_NOTE, hook='On the matching Shop upgrade card.')


# --------------------------------------------------------------------------
# Reservations, specials and The Rolling Fork food truck. Appended: frames
# on the new sheets are assigned in declaration order.

new('service/reserved-sign', 'Reserved sign', 'service', 1, 1,
    'A small white tent card standing on a table, a burgundy RESERVED in pixel capitals across the front '
    '(or a little burgundy bookmark-ribbon motif if the word does not fit), soft shadow on the left.',
    priority=2, hook='Stands on a table held for a booking (the game writes the name under it).')
TRUCK_NOTE = 'The Rolling Fork: a sunny yellow and teal food truck parked by a city park.'
new('venue/truck-awning', 'Food truck awning', 'venue', 3, 1,
    'A striped yellow-and-white awning seen from the front at 3/4, scalloped edge hanging down, '
    'with a small hand-lettered ROLLING FORK board under it. Sits above the serving window.',
    priority=2, notes=TRUCK_NOTE, hook='Above the truck\'s serving window.')
new('venue/menu-board', 'Sidewalk menu board', 'venue', 1, 2,
    'A-frame chalkboard on the grass with doodled tacos and a few unreadable chalk lines.',
    priority=2, notes=TRUCK_NOTE, hook='Beside the order line at the truck.')
new('venue/drinks-cooler', 'Drinks cooler', 'venue', 1, 1,
    'Red-and-white camping cooler with the lid open, cans and bottles on ice.',
    priority=3, notes=TRUCK_NOTE, hook='The drinks stand at the truck.')
new('venue/trash-can', 'Park trash can', 'venue', 1, 1,
    'Green metal park bin with a domed lid.', priority=3, notes=TRUCK_NOTE, hook='Decor in the park.')
new('venue/park-tree', 'Park tree', 'venue', 2, 2,
    'Round leafy tree seen from 3/4 above, a short trunk at the bottom centre, dappled greens.',
    priority=3, notes=TRUCK_NOTE, hook='Decor in the park.')
new('venue/bike-rack', 'Bike rack', 'venue', 2, 1,
    'Steel hoop bike rack with one teal bicycle locked to it.', priority=3, notes=TRUCK_NOTE, hook='Decor on the sidewalk.')
new('venue/picnic-bench-side', 'Picnic bench, side', 'venue', 1, 1,
    'The end-on view of a wooden picnic bench seat seen from the side: a plank seat on two splayed legs, '
    'the same height and placement as the Bistro\'s side chairs\' seat.',
    priority=2, notes=TRUCK_NOTE, hook='Seats on the left and right of picnic tables (both directions).')
new('venue/picnic-bench-end', 'Picnic bench, front', 'venue', 1, 1,
    'A wooden picnic bench seat seen from the front: a plank across the tile on two legs.',
    priority=2, notes=TRUCK_NOTE, hook='Seats above and below picnic tables.')
new('ui/sign-truck', 'Restaurant sign: The Rolling Fork', 'ui', 4, 2,
    'Hanging shop sign reading ROLLING FORK: sunny yellow board, teal lettering, a fork crossed with a wheel. '
    'Lettering must be readable at 64×32 art px.',
    priority=2, notes=UI_NOTE, hook='The food truck\'s card in the Shop.')
for slug, name, look in [
    ('right-this-way', 'Right this way', 'open reservation book'),
    ('chefs-pick', "Chef's recommendation", 'chef\'s hat'),
    ('street-food', 'Street food', 'small food truck'),
]:
    new(f'ui/ach-{slug}', f'Achievement: {name}', 'ui', 1, 1,
        f'Achievement medal: a round gold-rimmed badge with a {look} on a teal centre, 14×14 art px.',
        priority=3, notes=UI_NOTE, hook='The Journal\'s achievement cards (emoji until drawn).')


# --------------------------------------------------------------------------
# Seasons, Lunar New Year, Restaurant Week and the phone. Appended.

SEASON_MENU = [
    ('shortcake', 'Strawberry Shortcake', 'food', 8, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'strawberry shortcake: split biscuit, whipped cream, sliced strawberries (spring)'),
    ('risotto', 'Asparagus Risotto', 'food', 15, 'saute', ['Dairy'], 'creamy risotto in a shallow bowl with asparagus tips and a lemon twist (spring)'),
    ('peachcobbler', 'Peach Cobbler', 'food', 8, 'dessert', ['Dairy', 'Gluten'], 'peach cobbler in a small skillet with a scoop of vanilla ice cream (summer)'),
    ('gazpacho', 'Gazpacho', 'food', 9, 'salad', [], 'chilled red gazpacho in a glass bowl with diced cucumber on top (summer)'),
    ('squashsoup', 'Butternut Squash Soup', 'food', 9, 'saute', ['Dairy'], 'orange squash soup with a swirl of cream and toasted seeds (autumn)'),
    ('ciderdonuts', 'Cider Donuts', 'food', 6, 'fry', ['Gluten', 'Egg', 'Dairy'], 'three cinnamon-sugar apple cider donuts on a paper napkin (autumn)'),
    ('beefstew', 'Beef Stew', 'food', 16, 'saute', ['Gluten'], 'hearty beef stew with carrots and potatoes in a crock, a slice of bread beside it (winter)'),
    ('mulledwine', 'Mulled Wine', 'drink', 9, None, [], 'glass mug of dark red mulled wine with an orange slice and star anise (winter)'),
    ('dumplings', 'Dumplings', 'food', 10, 'saute', ['Gluten', 'Soy'], 'six pleated dumplings in a bamboo steamer with a dish of soy sauce (Lunar New Year)'),
    ('longevitynoodles', 'Longevity Noodles', 'food', 13, 'saute', ['Gluten', 'Soy', 'Egg'], 'long stir-fried noodles with scallions in a red-rimmed bowl (Lunar New Year)'),
    ('sesameballs', 'Sesame Balls', 'food', 6, 'dessert', ['Gluten', 'Other'], 'three golden fried sesame balls on a small plate (Lunar New Year)'),
]
MENU_NEW += SEASON_MENU
for mid, name, cat, price, station, allergens, look in SEASON_MENU:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists (on the menu in its season or holiday only).',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))
new('service/red-lanterns', 'Red lanterns', 'service', 1, 1,
    'Two round red paper lanterns with gold tassels hanging from a short string, for a wall.',
    priority=3, hook='On the walls for Lunar New Year.')
new('service/patio-planter', 'Patio planter', 'service', 1, 1,
    'A terracotta planter with a small lemon tree and a string of warm lights wound through it.',
    priority=3, hook='Around the room on Patio Day.')
new('service/restaurant-week-sign', 'Restaurant Week sign', 'service', 1, 1,
    'A small A-frame chalkboard with a fork and knife and "PRIX FIXE" in chalk capitals.',
    priority=3, hook='By the door during Restaurant Week.')
new('service/phone', 'Host stand phone', 'service', 1, 1,
    'An old-fashioned cream desk telephone with a curly cord, the handset slightly lifted as if ringing, '
    'with two small motion lines.', priority=2, hook='Shakes above the host stand while the phone rings.')


# --------------------------------------------------------------------------
# The Grand Harbor Hotel breakfast buffet. Appended.

HOTEL_NOTE = 'The Grand Harbor Hotel: an old harbourside hotel, navy and gold, polished brass and white linen.'
BUFFET_MENU = [
    ('pancakes', 'Pancakes', 'food', 9, 'grill', ['Gluten', 'Egg', 'Dairy'], 'stack of three pancakes with a pat of butter and syrup running down'),
    ('scrambledeggs', 'Scrambled Eggs', 'food', 8, 'saute', ['Egg', 'Dairy'], 'fluffy yellow scrambled eggs with chives on a white plate'),
    ('bacon', 'Bacon', 'food', 7, 'grill', [], 'four crispy rashers of bacon side by side'),
    ('fruitbowl', 'Fruit Bowl', 'food', 7, 'salad', [], 'glass bowl of melon, berries, kiwi and orange segments'),
    ('croissant', 'Croissant', 'food', 5, 'dessert', ['Gluten', 'Dairy'], 'golden flaky croissant'),
]
MENU_NEW += BUFFET_MENU
for mid, name, cat, price, station, allergens, look in BUFFET_MENU:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists (the hotel buffet only).',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))
new('venue/buffet-counter', 'Buffet station', 'venue', 1, 1,
    'A white-clothed counter seen from 3/4 above with a steel chafing dish on it, its lid open and empty; '
    'the game draws the dish icon on top, so leave the pan\'s middle plain.',
    priority=1, notes=HOTEL_NOTE, hook='Each of the five buffet stations.')
new('venue/hotel-sign', 'Hotel breakfast sign', 'venue', 2, 1,
    'A small brass plaque on the wall reading BREAKFAST in navy serif capitals with a sunrise motif.',
    priority=3, notes=HOTEL_NOTE, hook='On the wall above the buffet.')
new('venue/luggage-cart', 'Luggage cart', 'venue', 1, 2,
    'A brass hotel luggage cart with two suitcases and a hatbox on it.', priority=3, notes=HOTEL_NOTE, hook='In the lobby.')
new('venue/potted-palm', 'Potted palm', 'venue', 1, 2,
    'A tall potted palm in a white ceramic pot.', priority=3, notes=HOTEL_NOTE, hook='Corners of the breakfast room.')
new('ui/sign-buffet', 'Restaurant sign: The Grand Harbor Hotel', 'ui', 4, 2,
    'Hanging sign reading GRAND HARBOR: navy board, gold serif lettering, a little anchor. '
    'Lettering must be readable at 64×32 art px.',
    priority=2, notes=UI_NOTE, hook='The hotel\'s card in the Shop.')
for slug, name, look in [
    ('fully-stocked', 'Fully stocked', 'stack of pancakes'),
    ('on-the-line', 'On the line', 'old desk telephone'),
    ('franchise', 'Franchise', 'row of three little shopfronts'),
    ('prestige', 'Prestige', 'gold star with a laurel'),
]:
    new(f'ui/ach-{slug}', f'Achievement: {name}', 'ui', 1, 1,
        f'Achievement medal: a round gold-rimmed badge with a {look} on a teal centre, 14×14 art px.',
        priority=3, notes=UI_NOTE, hook='The Journal\'s achievement cards (emoji until drawn).')


# --------------------------------------------------------------------------
# Late night and closing time. Appended.

new('service/chairs-stacked', 'Stacked chairs', 'service', 1, 1,
    'Two wooden chairs stacked upside down on a tabletop edge, legs up, seen from 3/4 above.',
    priority=3, hook='On a table once you stack its chairs at closing time.')
new('service/floor-scuff', 'Scuffed floor', 'service', 1, 1,
    'A grey-brown scuff and a few crumbs on the floor, semi-transparent at the edges.',
    priority=3, hook='Spots to mop at closing time.')
new('service/cash-drawer', 'Cash drawer', 'service', 1, 1,
    'An open register cash drawer with bills and coins in its slots.',
    priority=3, hook='Over the host stand at closing time (count the drawer).')


# --------------------------------------------------------------------------
# Delivery orders. Appended.

new('service/delivery-bag', 'Delivery bag', 'service', 1, 1,
    'A brown paper takeout bag, folded and stapled at the top, with a small order slip.',
    priority=3, hook='Delivery bags on trays.')
new('service/delivery-tablet', 'Delivery tablet', 'service', 1, 1,
    'A tablet on a stand showing a bright order card with a scooter icon.',
    priority=3, hook='On the pass at restaurants that take delivery orders.')
CAST.append(('Courier', 'guest', 'delivery courier: bright green jacket and cap, insulated backpack, cycling gloves'))
NEW_CAST.add('Courier')


# --------------------------------------------------------------------------
# Mixing drinks at the bar. Appended.

new('service/cocktail-shaker', 'Cocktail shaker', 'service', 1, 1,
    'A steel cocktail shaker on a small bar mat, with a jigger and a sprig of mint beside it.',
    priority=3, hook='Beside the bar where drinks are mixed by hand.')


# --------------------------------------------------------------------------
# Riverside Ballpark. Appended.

PARK_NOTE = 'Riverside Ballpark: a small-town minor-league park, green and cream, red-white-and-blue bunting.'
BALLPARK_MENU = [
    ('hotdog', 'Hot Dog', 'food', 6, 'grill', ['Gluten'], 'hot dog in a bun with a squiggle of mustard, in a paper tray'),
    ('pretzel', 'Soft Pretzel', 'food', 5, 'dessert', ['Gluten'], 'big golden soft pretzel with coarse salt'),
    ('popcorn', 'Popcorn', 'food', 5, 'fry', ['Dairy'], 'red-and-white striped box overflowing with buttered popcorn'),
    ('peanuts', 'Peanuts', 'food', 4, 'salad', ['Nuts'], 'paper bag of roasted peanuts in the shell, a few spilling out'),
    ('cottoncandy', 'Cotton Candy', 'food', 5, 'dessert', [], 'pink cotton candy cloud on a paper cone'),
]
MENU_NEW += BALLPARK_MENU
for mid, name, cat, price, station, allergens, look in BALLPARK_MENU:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists (the ballpark only).',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))
new('venue/bleacher', 'Bleacher seat', 'venue', 1, 1,
    'One tile of an aluminium bleacher bench seen from 3/4 above: a long silver plank on a grey riser, '
    'seamless left to right.', priority=1, notes=PARK_NOTE, hook='Rows of the stands, under the fans.')
new('venue/hawker-box', 'Hawker box', 'venue', 1, 1,
    'A vendor\'s open carrying box with a shoulder strap, hot dogs in foil and bags of peanuts in it.',
    priority=2, notes=PARK_NOTE, hook='The vendor cart at the end of the aisles, where the hawker tray is loaded.')
new('venue/scoreboard', 'Scoreboard', 'venue', 4, 2,
    'An old-fashioned green scoreboard with HOME and AWAY rows, nine inning boxes and a clock on top.',
    priority=3, notes=PARK_NOTE, hook='On the outfield wall above the stands.')
new('venue/pennants', 'Pennants', 'venue', 2, 1,
    'A string of red, white and blue triangular pennants hanging in a gentle curve.',
    priority=3, notes=PARK_NOTE, hook='Along the wall above the concourse.')
new('venue/foam-finger', 'Foam finger', 'venue', 1, 1,
    'A big green foam finger pointing up, leaning on a crate.', priority=3, notes=PARK_NOTE, hook='By the gate.')
new('ui/sign-ballpark', 'Restaurant sign: Riverside Ballpark', 'ui', 4, 2,
    'A sign reading RIVERSIDE in cream baseball script on a green board, a baseball for the dot of the i. '
    'Lettering must be readable at 64×32 art px.',
    priority=2, notes=UI_NOTE, hook='The ballpark\'s card in the Shop.')
new('ui/ach-peanuts', 'Achievement: Get your peanuts!', 'ui', 1, 1,
    'Achievement medal: a round gold-rimmed badge with a peanut in its shell on a teal centre, 14×14 art px.',
    priority=3, notes=UI_NOTE, hook='The Journal\'s achievement cards (emoji until drawn).')


# --------------------------------------------------------------------------
# More holidays. Appended.

HOLIDAY_MENU = [
    ('irishstew', 'Irish Stew', 'food', 15, 'saute', ['Gluten'], 'lamb and potato stew in a crock with a sprig of parsley (St Patrick\'s Day)'),
    ('sodabread', 'Soda Bread', 'food', 5, 'dessert', ['Gluten', 'Dairy'], 'round loaf of Irish soda bread with a cross cut on top and a pat of butter (St Patrick\'s Day)'),
    ('mintshake', 'Mint Shake', 'drink', 6, None, ['Dairy'], 'pale green mint milkshake with whipped cream and a cherry (St Patrick\'s Day)'),
    ('enchiladas', 'Enchiladas', 'food', 14, 'saute', ['Dairy', 'Gluten'], 'two enchiladas in red sauce with melted cheese and cilantro (Cinco de Mayo)'),
    ('tresleches', 'Tres Leches Cake', 'food', 7, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'square of soaked tres leches cake with whipped cream and a strawberry (Cinco de Mayo)'),
    ('bbqribs', 'BBQ Ribs', 'food', 18, 'grill', [], 'rack of glazed barbecue ribs with a corn cob on the side (Fourth of July)'),
    ('flagcake', 'Flag Cake', 'food', 7, 'dessert', ['Dairy', 'Egg', 'Gluten'], 'slice of white sheet cake topped with blueberries and strawberries in stripes (Fourth of July)'),
    ('roastturkey', 'Roast Turkey Plate', 'food', 19, 'grill', ['Gluten'], 'sliced roast turkey with stuffing, cranberry sauce and gravy on a plate (Thanksgiving)'),
    ('pecanpie', 'Pecan Pie', 'food', 8, 'dessert', ['Nuts', 'Egg', 'Gluten'], 'slice of glossy pecan pie with a dollop of cream (Thanksgiving)'),
    ('samosas', 'Samosas', 'food', 8, 'fry', ['Gluten'], 'three golden triangular samosas with green chutney (Diwali)'),
    ('gulabjamun', 'Gulab Jamun', 'food', 6, 'dessert', ['Dairy', 'Gluten'], 'three syrupy brown gulab jamun in a small bowl (Diwali)'),
    ('masalachai', 'Masala Chai', 'drink', 4, None, ['Dairy'], 'milky spiced chai in a small clay cup (Diwali)'),
]
MENU_NEW += HOLIDAY_MENU
for mid, name, cat, price, station, allergens, look in HOLIDAY_MENU:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists (on the menu on its holiday only).',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))
for slug, title, look, hook in [
    ('shamrock-garland', 'Shamrock garland', 'a string of green paper shamrocks and small gold coins, for a wall', 'On the walls for St Patrick\'s Day.'),
    ('papel-picado', 'Papel picado', 'a string of bright cut-paper flags (pink, orange, teal, yellow) with lace-like patterns', 'On the walls for Cinco de Mayo.'),
    ('bunting', 'Stars and stripes bunting', 'a swag of red, white and blue pleated bunting with a few white stars', 'On the walls for the Fourth of July.'),
    ('autumn-garland', 'Autumn garland', 'a garland of orange and red leaves, small gourds and wheat stalks', 'On the walls for Thanksgiving.'),
    ('diyas', 'Diyas', 'three small clay oil lamps with flames, on a rangoli pattern of coloured powder', 'Around the room for Diwali.'),
]:
    new(f'service/{slug}', title, 'service', 1, 1, f'{look[0].upper()}{look[1:]}.', priority=3, hook=hook)


# --------------------------------------------------------------------------
# The second wave of restaurants: The Daily Grind (coffee shop), Nonna's
# Pizzeria, The Prime Cut (steakhouse) and the Driftwood Tiki Bar. Appended.

WAVE2_MENU = [
    ('latte', 'Latte', 'drink', 5, 'dessert', ['Dairy'], 'tall glass mug of latte with a leaf of latte art on the foam'),
    ('cappuccino', 'Cappuccino', 'drink', 5, 'dessert', ['Dairy'], 'cappuccino in a white cup and saucer, cocoa dusted on thick foam'),
    ('muffin', 'Blueberry Muffin', 'food', 4, 'dessert', ['Gluten', 'Egg', 'Dairy'], 'blueberry muffin with a domed sugary top in a paper case'),
    ('bagel', 'Bagel and Cream Cheese', 'food', 5, 'salad', ['Gluten', 'Dairy'], 'sesame bagel cut open with a thick smear of cream cheese'),
    ('avocadotoast', 'Avocado Toast', 'food', 9, 'salad', ['Gluten'], 'thick toast topped with smashed avocado, chilli flakes and a soft egg half'),
    ('pepperoni', 'Pepperoni Pizza', 'food', 15, 'grill', ['Gluten', 'Dairy'], 'whole round pepperoni pizza with blistered crust on a wooden board'),
    ('calzone', 'Calzone', 'food', 14, 'grill', ['Gluten', 'Dairy'], 'golden half-moon calzone with a crimped edge and a pot of red sauce'),
    ('garlicknots', 'Garlic Knots', 'food', 6, 'fry', ['Gluten', 'Dairy'], 'basket of glossy garlic knots sprinkled with parsley and parmesan'),
    ('caesar', 'Caesar Salad', 'food', 10, 'salad', ['Gluten', 'Dairy', 'Egg', 'Fish'], 'caesar salad with croutons and shaved parmesan in a wide bowl'),
    ('cannoli', 'Cannoli', 'food', 6, 'dessert', ['Gluten', 'Dairy'], 'two crisp cannoli filled with ricotta, ends dipped in chocolate chips'),
    ('gelato', 'Gelato', 'food', 6, 'dessert', ['Dairy'], 'three scoops of gelato (pistachio, strawberry, chocolate) in a glass cup'),
    ('ribeye', 'Ribeye', 'food', 34, 'grill', [], 'thick charred ribeye on a dark plate with a sprig of rosemary'),
    ('filet', 'Filet Mignon', 'food', 38, 'grill', ['Dairy'], 'round filet mignon with a pat of herb butter and green beans'),
    ('lobstertail', 'Lobster Tail', 'food', 36, 'saute', ['Shellfish', 'Dairy'], 'split red lobster tail with drawn butter and a lemon wedge'),
    ('wedge', 'Wedge Salad', 'food', 12, 'salad', ['Dairy'], 'wedge of iceberg with blue cheese dressing, bacon and tomato'),
    ('rosewine', 'Rosé', 'drink', 11, None, [], 'pale pink rosé in a stemmed wine glass'),
    ('champagne', 'Champagne', 'drink', 14, None, [], 'champagne flute with rising bubbles'),
    ('pinacolada', 'Piña Colada', 'drink', 11, None, [], 'creamy piña colada in a curvy glass with a pineapple wedge and a paper umbrella'),
    ('maitai', 'Mai Tai', 'drink', 12, None, [], 'mai tai in a tiki mug with a mint sprig and a lime wheel'),
    ('margarita', 'Margarita', 'drink', 11, None, [], 'lime margarita in a wide salt-rimmed glass with a lime wheel'),
    ('coconutshrimp', 'Coconut Shrimp', 'food', 14, 'fry', ['Shellfish', 'Gluten'], 'golden coconut-crusted shrimp with a sweet chilli dip'),
    ('pokebowl', 'Poke Bowl', 'food', 15, 'salad', ['Fish', 'Soy'], 'poke bowl of tuna cubes, rice, avocado, edamame and seaweed'),
]
MENU_NEW += WAVE2_MENU
for mid, name, cat, price, station, allergens, look in WAVE2_MENU:
    new(f'menu/{mid}', name, 'menu', 1, 1,
        f'Menu icon: {look}. Fills most of the tile, bold silhouette, details at '
        'least 2 art pixels thick.',
        hook='Added to the default menu once the icon exists (its restaurant only).',
        menu=dict(id=mid, name=name, category=cat, price=price, station=station,
                  allergens=allergens, tint=None))

for slug, title, w, h, look, hook, note in [
    ('chalkboard-menu', 'Chalkboard menu', 2, 1, 'a wide chalkboard with hand-lettered coffee prices and a doodled cup', 'On the coffee shop wall.', 'coffee'),
    ('coffee-sacks', 'Coffee sacks', 1, 1, 'two burlap coffee sacks stamped with beans, slumped against each other', 'In a coffee shop corner.', 'coffee'),
    ('bookshelf', 'Bookshelf', 1, 1, 'a short bookshelf of mismatched paperbacks and a potted fern', 'In a coffee shop corner.', 'coffee'),
    ('pizza-oven', 'Wood-fired oven', 1, 1, 'a domed brick pizza oven with an arched mouth glowing orange and a peel leaning on it', 'Beside the pass at the pizzeria: pizzas bake and are pulled here.', 'pizza'),
    ('flour-sacks', 'Flour sacks', 1, 1, 'stacked white flour sacks marked 00, dusted with flour', 'In a pizzeria corner.', 'pizza'),
    ('chianti-shelf', 'Chianti shelf', 2, 1, 'a wall shelf of straw-wrapped chianti bottles and a string of garlic', 'On the pizzeria wall.', 'pizza'),
    ('wine-rack', 'Wine rack', 1, 1, 'a dark wood wine rack, a diamond lattice of red and white bottles', 'In the steakhouse.', 'steak'),
    ('fireplace', 'Fireplace', 2, 1, 'a stone fireplace with a low fire and brass tools', 'On the steakhouse wall.', 'steak'),
    ('oil-painting', 'Oil painting', 1, 1, 'a gilt-framed oil painting of a moody landscape', 'On the steakhouse wall.', 'steak'),
    ('tiki-torch', 'Tiki torch', 1, 1, 'a bamboo tiki torch with a flickering flame', 'Around the tiki bar.', 'tiki'),
    ('surfboard', 'Surfboard', 1, 1, 'a turquoise surfboard with a hibiscus decal, standing on its tail', 'At the tiki bar.', 'tiki'),
    ('palm-tree', 'Potted palm', 1, 1, 'a small palm in a coconut-fibre pot', 'At the tiki bar.', 'tiki'),
    ('tiki-mask', 'Tiki mask', 1, 1, 'a carved wooden tiki mask with big eyes and a grin', 'On the tiki bar wall.', 'tiki'),
]:
    new(f'venue/{slug}', title, 'venue', w, h, f'{look[0].upper()}{look[1:]}.', priority=3, hook=hook,
        notes={'coffee': 'The Daily Grind: a cosy neighbourhood coffee shop, brick and warm wood.',
               'pizza': "Nonna's Pizzeria: rustic Italian, terracotta and green.",
               'steak': 'The Prime Cut: an old-school steakhouse, dark wood, oxblood and brass.',
               'tiki': 'Driftwood Tiki Bar: a beach shack bar, bamboo, thatch and sunset colours.'}[note])

new('service/laptop', 'Laptop', 'service', 1, 1,
    'An open laptop seen from 3/4 above, screen glowing, a sticker on the lid.',
    priority=3, hook='On a laptop camper\'s table at the coffee shop.')
new('service/pizza-burnt', 'Burnt pizza', 'service', 1, 1,
    'A charred black pizza with wisps of smoke.',
    priority=3, hook='Pops up when a pizza is left in the oven too long.')
new('service/wine-bottle', 'Wine bottle', 'service', 1, 1,
    'A dark wine bottle and a full glass beside it.',
    priority=3, hook='On a steakhouse table after a wine pairing.')

for name, look in [
    ('Barista', 'barista: dark green apron over a striped shirt, rolled sleeves, a pencil behind the ear'),
    ('PizzaChef', 'pizza chef: white chef jacket, red neckerchief, flour on the forearms'),
    ('Sommelier', 'sommelier: black waistcoat, white shirt, a silver tastevin on a chain'),
    ('TikiBartender', 'tiki bartender: bright hibiscus shirt, a flower lei, sunglasses pushed up'),
]:
    CAST.append((name, 'staff', look))
    NEW_CAST.add(name)

for rid, title, look in [
    ('coffee', 'The Daily Grind', 'THE DAILY GRIND in cream letters on a dark green board, a coffee cup for the O'),
    ('pizzeria', "Nonna's Pizzeria", "NONNA'S in red script over PIZZERIA, a green, white and red stripe under it"),
    ('steakhouse', 'The Prime Cut', 'THE PRIME CUT in brass serif capitals on a black board'),
    ('tiki', 'Driftwood Tiki Bar', 'DRIFTWOOD in carved wooden letters on a plank, a little tiki face at the end'),
]:
    new(f'ui/sign-{rid}', f'Restaurant sign: {title}', 'ui', 4, 2,
        f'A sign reading {look}. Lettering must be readable at 64×32 art px.',
        priority=2, notes=UI_NOTE, hook="The restaurant's card in the Shop.")

# Scenario challenges (src/data/scenarios.js, src/scenes/Scenarios.js).
new('ui/icon-scenarios', 'Icon: Scenarios', 'ui', 1, 1,
    'A 12×12 art px icon centred in the tile: a clipboard with a gold medal clipped to it. '
    'Cream and gold on transparent, dark outline.',
    priority=2, notes=UI_NOTE, hook='The Scenarios button on the title screen.')
for slug, look in [('bronze', 'warm bronze'), ('silver', 'cool silver'), ('gold', 'bright gold'), ('none', 'a dim grey outline with no fill')]:
    new(f'ui/medal-{slug}', f'Medal: {slug}', 'ui', 1, 1,
        f'A round medal on a short red-and-white ribbon, {look}, about 12×14 art px, a star stamped in the middle.',
        priority=2, notes=UI_NOTE, hook='Scenario list and results card.')


# --------------------------------------------------------------------------
# Packing new sprites and building outputs

def pack():
    """Assign frames on the new sheets (declaration order, first fit)."""
    used = {k: set() for k in NEW_SHEETS}
    for s in SPRITES:
        if s.get('status') != 'new' or s['kind'] != 'tiles':
            continue
        taken = used[s['sheet']]
        w, h = s['w'], s['h']
        i = 0
        while True:
            col, row = i % SHEET_COLS, i // SHEET_COLS
            if col + w <= SHEET_COLS and all((row + dy) * SHEET_COLS + col + dx not in taken
                                             for dy in range(h) for dx in range(w)):
                break
            i += 1
        grid = [[(row + dy) * SHEET_COLS + col + dx for dx in range(w)] for dy in range(h)]
        s['grid'] = grid
        taken.update(f for r in grid for f in r)


def src_path(s):
    ext = '.png'
    return SRC / (s['id'] + ext)


def expected_size(s):
    """Size of the delivered file at 1×, plus whether 3× is allowed."""
    if s['kind'] == 'tiles':
        g = s['grid']
        return (len(g[0]) * TILE, len(g) * TILE), True
    if s['kind'] == 'strip':
        return (s['frames'] * 16, 32), True
    if s['kind'] == 'layer':
        return (8 * 16, 32), True
    if s['kind'] == 'fx':
        cols = 12
        rows = (s['frames'] + cols - 1) // cols
        return (min(s['frames'], cols) * s['w'], rows * s['h']), False
    if s['kind'] == 'icon':
        return (s['size'], s['size']), False
    raise ValueError(s)


def load_src(s):
    """The delivered image at 1× (RGBA), or None. Raises ValueError if the size is wrong."""
    p = src_path(s)
    if not p.exists():
        return None
    im = Image.open(p).convert('RGBA')
    (w, h), scalable = expected_size(s)
    if im.size == (w, h):
        return im
    if scalable and im.size == (w * SCALE, h * SCALE):
        return im.resize((w, h), Image.Resampling.NEAREST)
    allowed = f'{w}×{h}' + (f' or {w * SCALE}×{h * SCALE}' if scalable else '')
    raise ValueError(f'{p.relative_to(ROOT)} is {im.size[0]}×{im.size[1]}, expected {allowed}')


def size_text(s):
    (w, h), scalable = expected_size(s)
    return f'{w * SCALE}×{h * SCALE}' if scalable else f'{w}×{h}'


def manifest():
    pack()
    entries = []
    for s in SPRITES:
        e = {k: v for k, v in s.items() if v is not None and k not in ('look',)}
        e['file'] = src_path(s).relative_to(ROOT).as_posix()
        e['size'] = size_text(s)
        entries.append(e)
    return entries


def runtime_names():
    names = {}
    for s in SPRITES:
        if s['kind'] == 'tiles' and s.get('status') == 'new':
            g = s['grid']
            names[s['id']] = [s['sheet'], g[0][0]] + ([len(g[0]), len(g)] if len(g) > 1 or len(g[0]) > 1 else [])
    return names


# --------------------------------------------------------------------------
# The brief

GROUPS = [
    ('tiles', 'Floors and walls'), ('kitchen', 'Kitchen'), ('bar', 'Bar'),
    ('dining', 'Dining room and lobby'), ('menu', 'Menu icons'), ('service', 'Service and decor'),
    ('emotes', 'Emotes'), ('characters', 'Characters'), ('layers', 'Customization layers'),
    ('fx', 'Effects'), ('ui', 'App icons'),
]
PRIORITY = {1: '1: replaces art on screen now', 2: '2: new, used by the game as soon as it exists',
            3: '3: nice to have (editor, decor, custom looks)'}


def write_doc(entries):
    total = len(entries)
    by_p = {p: sum(1 for e in entries if e['priority'] == p) for p in (1, 2, 3)}
    lines = [
        '# Sprite list',
        '',
        '<!-- Generated by tools/sprites.py from its sprite list. Edit that file, then run it. -->',
        '',
        'Every sprite the Waiting Game draws, and the new ones it is ready for. '
        'Each row says **where the PNG goes**, its **size**, and what to draw. '
        'Follow [ART_SPEC.md](ART_SPEC.md) for the style (16 px per tile, 3/4 '
        'view, chibi characters, 4-tone ramps, light from the top left).',
        '',
        f'{total} sprites: {by_p[1]} replace art that is on screen now, {by_p[2]} are new '
        f'and used by the game as soon as they exist, {by_p[3]} are extras.',
        '',
        '## How to deliver',
        '',
        '1. Save each PNG at the path in the **File** column, under `art-src/`. '
        'Transparent background, no padding, nothing else in the image.',
        '2. Tiles and characters can be drawn at **1×** (16 px per tile, 16×32 per '
        'character frame) or exported at **3×** (48 px per tile, 48×96 per frame) '
        'with nearest-neighbour scaling. The **Size** column gives 3×. Effects and '
        'app icons are delivered at the size given.',
        '3. Multi-tile sprites are **one image**: a 2×3-tile table is one 96×144 PNG; '
        'the build cuts it into tiles.',
        '4. Character strips are one row of frames, left to right, in the order the '
        'row describes. Feet on the bottom row of every frame.',
        '5. Run `python3 tools/sprites.py check` to see what is delivered, missing '
        'or the wrong size, then `python3 tools/build_original_art.py` to pack it '
        'into the game. Anything not delivered keeps its generated placeholder.',
        '',
        '**Priority** ' + ' · '.join(PRIORITY.values()) + '.',
        '',
        '**Recolouring.** Customization layers are drawn once per style using the '
        'reference ramps in `docs/art-reference/reference.json` (skin = the medium '
        'skin ramp, hair = the brown ramp, clothes and accessories = the teal '
        'shirt ramp); the build swaps those exact colours for every skin tone, hair '
        'colour and outfit colour. Keep to those hex values in recoloured areas.',
        '',
    ]
    for group, title in GROUPS:
        rows = [e for e in entries if e['id'].split('/')[0] == group]
        if not rows:
            continue
        lines += [f'## {title}', '']
        if group == 'characters':
            lines += [
                'Each character has its own folder. Frames are 48×96 (two tiles tall). '
                'Strips per kind: guests and kids need `idle`, `walk`, `sit` and `eat`; '
                'staff and the waiter need `idle`, `walk`, `sit`, `carry` and `carry-idle`.',
                '',
                '| Character | Look |',
                '|---|---|',
            ]
            for name, kind, look in CAST:
                lines.append(f'| `{char_slug(name)}` ({kind}) | {look} |')
            lines += ['', '| Strip | Frames | Size | Priority | What |', '|---|---|---|---|---|']
            for strip, (frames, kinds, how) in STRIPS.items():
                pr = 1 if strip in ('idle', 'walk', 'sit') else 2
                lines.append(f'| `{strip}.png` | {frames} | {frames * 48}×96 | {pr} | '
                             f'{how} For: {", ".join(kinds)}. |')
            lines.append('')
            continue
        lines += ['| File | Size | Priority | What to draw | In game |', '|---|---|---|---|---|']
        for e in rows:
            where = e.get('hook') or (f'`{e["sheet"]}` ' + ', '.join(str(f) for r in e['grid'] for f in r)
                                      if e['kind'] == 'tiles' else '')
            lines.append(f'| `{e["file"].removeprefix("art-src/")}` | {e["size"]} | {e["priority"]} | '
                         f'**{e["title"]}.** {e["describe"]} | {where} |')
        lines.append('')
    OUT_DOC.write_text('\n'.join(lines), encoding='utf-8', newline='\n')


def write_js(names):
    body = ',\n'.join(f"  '{k}': ['{v[0]}', " + ', '.join(str(n) for n in v[1:]) + ']' for k, v in names.items())
    OUT_JS.write_text(
        '// Generated by tools/sprites.py. Sheet and frame of each sprite on the\n'
        '// new sheets, by name: [sheet, first frame, w, h] (w and h in tiles,\n'
        '// left out for 1×1). The game shows one only once it has been drawn\n'
        '// (see art.js).\n'
        f'export const ART_NAMES = {{\n{body}\n}};\n\n'
        'export const NEW_SHEETS = ' + json.dumps({k: v[0] for k, v in NEW_SHEETS.items()}, indent=2)
        + ';\n', encoding='utf-8', newline='\n')


MENU_FILE = ROOT / 'game-assets/default-menu.json'


def sync_menu():
    """Add any new menu item that isn't in the default menu yet (it stays
    hidden in game until its icon is drawn)."""
    items = json.loads(MENU_FILE.read_text(encoding='utf-8'))
    have = {i['id'] for i in items}
    order = ['id', 'name', 'category', 'price', 'sheet', 'frame', 'tint', 'station', 'allergens']
    added = 0
    for s in SPRITES:
        m = s.get('menu')
        if m and m['id'] not in have:
            e = dict(m, sheet=s['sheet'], frame=s['grid'][0][0])
            items.append({k: e[k] for k in order})
            added += 1
    if added:
        MENU_FILE.write_text('[\n' + ',\n'.join('  ' + json.dumps(i, ensure_ascii=False) for i in items)
                             + '\n]\n', encoding='utf-8', newline='\n')
    return added


def build():
    declare_layers()
    entries = manifest()
    sync_menu()
    OUT_JSON.write_text(json.dumps({
        'generatedBy': 'tools/sprites.py',
        'about': 'Every sprite the game uses or is ready for. Put each finished PNG at `file`; '
                 'see docs/SPRITES.md.',
        'newSheets': {k: {'path': v[0], 'theme': v[1]} for k, v in NEW_SHEETS.items()},
        'sprites': entries,
    }, indent=1, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
    write_doc(entries)
    write_js(runtime_names())
    print(f'wrote {len(entries)} sprites to {OUT_JSON.relative_to(ROOT)}, '
          f'{OUT_DOC.relative_to(ROOT)} and {OUT_JS.relative_to(ROOT)}')


def check():
    declare_layers()
    pack()
    done, missing, bad = [], [], []
    for s in SPRITES:
        try:
            im = load_src(s)
        except ValueError as e:
            bad.append(str(e))
            continue
        if im is None:
            missing.append(s)
            continue
        data = list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata())
        colours = len({p for p in data if p[3]})
        alpha = {p[3] for p in data}
        note = ''
        if colours > 64 and s['kind'] not in ('fx', 'icon'):
            note = f' ({colours} colours: more than the palette allows)'
        if s['kind'] not in ('icon',) and len(alpha - {0, 255}) > 1:
            note += ' (semi-transparent pixels: expected hard edges)'
        done.append(f'{s["id"]}{note}')
    print(f'delivered {len(done)}, missing {len(missing)}, wrong size {len(bad)} (of {len(SPRITES)})')
    for line in bad:
        print('  WRONG  ', line)
    for line in done:
        if '(' in line:
            print('  CHECK  ', line)
    for p in (1, 2, 3):
        left = [s['id'] for s in missing if s['priority'] == p]
        if left:
            print(f'  missing, priority {p}: {len(left)}')
            for i in left[:200]:
                print('    ', i)
    known = {s['id'] for s in SPRITES}
    unknown = sorted(p for p in SRC.rglob('*.png')
                     if p.relative_to(SRC).with_suffix('').as_posix() not in known)
    for p in unknown:
        print('  UNKNOWN', p.relative_to(ROOT), '(not on the list; check the name)')


# --------------------------------------------------------------------------
# Used by tools/build_original_art.py

def overrides():
    """Delivered art: {'tiles': {(sheet, frame): img16}, 'strips': {(key, strip): img},
    'layers': {(population, category, style): img}, 'fx': {slug: path}, 'icons': {size: path},
    'new_names': {(sheet, frame): title}}. Wrong-size files are reported and skipped."""
    declare_layers()
    pack()
    out = dict(tiles={}, strips={}, layers={}, fx={}, icons={}, new_names={})
    for s in SPRITES:
        try:
            im = load_src(s)
        except ValueError as e:
            print('art-src:', e)
            continue
        if im is None:
            continue
        if s['kind'] == 'tiles':
            for r, row in enumerate(s['grid']):
                for c, frame in enumerate(row):
                    if frame is None:
                        continue
                    out['tiles'][(s['sheet'], frame)] = im.crop((c * TILE, r * TILE, (c + 1) * TILE, (r + 1) * TILE))
                    if s['status'] == 'new':
                        n = sum(len(x) for x in s['grid'])
                        part = f' ({r * len(row) + c + 1}/{n})' if n > 1 else ''
                        out['new_names'][(s['sheet'], frame)] = s['title'] + part
        elif s['kind'] == 'strip':
            out['strips'][(s['key'], s['strip'])] = im
        elif s['kind'] == 'layer':
            out['layers'][(s['population'], s['category'], s['style'])] = im
        elif s['kind'] == 'fx':
            out['fx'][s['id'].split('/')[1]] = src_path(s)
        elif s['kind'] == 'icon':
            out['icons'][s['size']] = src_path(s)
    return out


def recolor(im, mapping):
    """Swap exact colours: mapping is {'#rrggbb': '#rrggbb'}."""
    def rgb(h):
        return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
    table = {rgb(a): rgb(b) for a, b in mapping.items()}
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table:
                px[x, y] = table[(r, g, b)] + (a,)
    return out


if __name__ == '__main__':
    if sys.argv[1:] == ['check']:
        try:
            check()
        except BrokenPipeError:   # piped into head
            pass
    elif not sys.argv[1:]:
        build()
    else:
        print(__doc__)
        sys.exit(2)
