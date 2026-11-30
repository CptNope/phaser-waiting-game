#!/usr/bin/env python3
"""
Builds game-assets/tiles/extras_48x48.png: props and drink icons the
Modern Interiors pack doesn't have (a real deep fryer, a liquor back-bar,
beer taps, a full drinks menu).

Everything is drawn here as 16×16 pixel art and scaled ×3, which is how the
pack's 48px tiles are made, so it sits next to them without looking out of
place. Two tiles (beer taps, glass rack) are drawn on top of a bar-counter
tile from 12_Kitchen_48x48.png; the rest are original and need nothing from
the pack.

Frame numbers are fixed by FRAMES below (16 per row) and referenced from
src/data/catalog.js (EXTRAS) and game-assets/default-menu.json — append new
sprites at the end instead of reordering.

    python3 tools/build_extras.py            # writes the sheet
    python3 tools/build_extras.py --preview  # also writes /tmp/extras_preview.png
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'game-assets', 'tiles', 'extras_48x48.png')
KITCHEN = os.path.join(ROOT, 'game-assets', 'tiles', '12_Kitchen_48x48.png')
SCALE = 3
COLS = 16

# Shared palette, sampled from the pack (outline / steel / wood) plus a few
# drink colours. One character per colour; '.' is transparent.
PAL = {
    'O': '#3a3a50', 'D': '#46465e', 'd': '#565972', 'x': '#6c6e85',
    's': '#8b8bab', 'S': '#9da3b7', 'L': '#b1bac8', 'H': '#d8d0e0',
    'W': '#ebe4f2', 'w': '#f8f8f8',
    # wood
    'b': '#ca8854', 'B': '#b35e3f', 'r': '#ab4a36', 'R': '#a13a30',
    'k': '#6b383b', 'K': '#4a2a33',
    # fryer oil
    'y': '#8a5a1e', 'o': '#c98a2b', 'Y': '#e8b04a', 'h': '#f6dc8a',
    # glass
    'g': '#b8dbe7', 'G': '#d6eef2', 'q': '#90c7de',
    # bottles
    'e': '#3f7a3a', 'E': '#79b954', 'a': '#9c541c', 'A': '#df9a3c',
    'm': '#8e2638', 'M': '#d0485a', 'u': '#35609e', 'U': '#6fa0e0',
    'c': '#c8e0e8', 'l': '#f0d070', 'n': '#845156',
    # drinks
    'z': '#d98d1f', 'Z': '#f2c14e', 'f': '#fff6e0',
    'C': '#4f2c1c', 'T': '#a8532a', 'j': '#f39a1e', 'J': '#ffc04d',
    'p': '#f2a0b8', 'P': '#ffd3df', 'v': '#7a1530', 'V': '#b8324c',
    'i': '#f3eaa0', 'I': '#e6d76a', 't': '#3d2416', 'N': '#5c3a28',
    '1': '#e23b3b', '2': '#6aa84f', '3': '#ffe36e',
}


def hex2rgba(h):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def art(rows):
    assert len(rows) == 16, f'need 16 rows, got {len(rows)}'
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        assert len(row) == 16, f'row {y} is {len(row)} wide: {row!r}'
        for x, ch in enumerate(row):
            if ch != '.':
                im.putpixel((x, y), hex2rgba(PAL[ch]))
    return im.resize((48, 48), Image.NEAREST)


def mirror(rows):
    return [r[::-1] for r in rows]


# ---------------------------------------------------------------- kitchen

# Deep fryer, two tiles wide (one vat each) — drawn like the pack's ranges:
# back panel with a knob and pilot light, the vat of oil with a wire basket,
# basket handle hooked over the front lip. Goes above FRYER_FRONT.
FRYER_TOP = [
    "................",
    "................",
    "OOOOOOOOOOOOOOOO",
    "OHHHHHHHHHHHHHHH",
    "OSDDS1SSSSSSSSSS",
    "OSDDSSSSSSSSSSSS",
    "OssssssssssssssO",
    "OsOOOOOOOOOOOOsO",
    "OsOyyyyyyyyyyOsO",
    "OsOohooYoooohOsO",
    "OsOoLLLLLLLLoOsO",
    "OsOoLZjZZjZLoOsO",
    "OsOoLLLLLLLLYOsO",
    "OsOOOOODDOOOOOsO",
    "OHHHHHHDDHHHHHHO",
    "OddddddDDddddddO",
]
# Cabinet front under the fryer: steel doors with a drain valve and vents.
FRYER_FRONT = [
    "OsssssssssssssdO",
    "OLLLLLLLLLLLLLdO",
    "OsOOOOOOOOOOOsdO",
    "OsOddddddddDOsdO",
    "OsOdOdOdOdOdOsdO",
    "OsOddddddddDOsdO",
    "OsOOOOOOOOOOOsdO",
    "OssssssssssssSdO",
    "OsssLssssssssSdO",
    "OsssLssDDssssSdO",
    "OsssLsDLLDsssSdO",
    "OsssssDLLDsssSdO",
    "OssssssDDssssSdO",
    "OddddddddddddddO",
    "OOOOOOOOOOOOOOOO",
    ".D............D.",
]

# ---------------------------------------------------------------- bar

# Liquor shelf, one tile wide and two tall: dark wood back panel, two
# shelves of bottles over a small cabinet. Three bottle line-ups so a row
# of shelves doesn't look stamped.
def shelf_top(b):
    # b: four bottle colour pairs (dark, light) left→right, each 3px wide
    rows = [
        "OOOOOOOOOOOOOOOO",
        "ObbbbbbbbbbbbbbO",
        "ObKKKKKKKKKKKKbO",
    ]
    rows += [
        "ObKK{0}KK{1}KK{2}K{3}KbO".format(b[0][0], b[1][0], b[2][0], b[3][0]),
        "ObKK{0}KK{1}KK{2}K{3}KbO".format(b[0][0], b[1][0], b[2][0], b[3][0]),
        "ObK{0}{1}{0}{2}{3}{2}{4}{5}{4}{6}{7}bO".format(b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]),
        "ObK{0}{1}{0}{2}{3}{2}{4}{5}{4}{6}{7}bO".format(b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]),
        "ObK{0}l{0}{2}l{2}{4}l{4}{6}lbO".format(b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], b[3][0], b[3][1]),
        "ObK{0}{0}{0}{1}{1}{1}{2}{2}{2}{3}{3}bO".format(b[0][0], b[1][0], b[2][0], b[3][0]),
        "OBBBBBBBBBBBBBBO",
        "ORRRRRRRRRRRRRRO",
        "ObKKKKKKKKKKKKbO",
        "ObKgKKgKKgKKgKbO",
        "ObKGKKGKKGKKGKbO",
        "ObKOKKOKKOKKOKbO",
        "OBBBBBBBBBBBBBBO",
    ]
    return rows


def shelf_bottom(b):
    return [
        "ORRRRRRRRRRRRRRO",
        "ObKKK{0}KKKK{1}KKKbO".format(b[0][0], b[1][0]),
        "ObKK{0}{1}{0}KK{2}{3}{2}KKbO".format(b[0][0], b[0][1], b[1][0], b[1][1]),
        "ObKK{0}l{0}KK{1}l{1}KKbO".format(b[0][0], b[1][0]),
        "ObKK{0}{0}{0}KK{1}{1}{1}KKbO".format(b[0][0], b[1][0]),
        "OBBBBBBBBBBBBBBO",
        "ORRRRRRRRRRRRRRO",
        "ObbbbbbbObbbbbbO",
        "ObBBBBBbObBBBBbO",
        "ObBBBBBbObBBBBbO",
        "ObBBBDBbObDBBBbO",
        "ObBBBBBbObBBBBbO",
        "ObBBBBBbObBBBBbO",
        "ObbbbbbbObbbbbbO",
        "OOOOOOOOOOOOOOOO",
        ".R............R.",
    ]


SHELF_SETS = [
    [('a', 'A'), ('e', 'E'), ('c', 'w'), ('m', 'M')],
    [('u', 'U'), ('a', 'A'), ('e', 'E'), ('a', 'A')],
    [('m', 'M'), ('c', 'w'), ('a', 'A'), ('e', 'E')],
]
SHELF_LOW = [
    [('e', 'E'), ('a', 'A')],
    [('c', 'w'), ('m', 'M')],
    [('a', 'A'), ('u', 'U')],
]

# Beer taps: chrome tower with three handles and a drip tray, drawn onto a
# bar-counter tile (transparent elsewhere).
TAPS = [
    "................",
    "..11....22...33.",
    "..11....22...33.",
    "..11....22...33.",
    "..OO....OO...OO.",
    "OOOOOOOOOOOOOOOO",
    "OHHHHHHHHHHHHHHO",
    "OLLLLLLLLLLLLLLO",
    "OOOOOOOOOOOOOOOO",
    "..OO....OO...OO.",
    "..LO....LO...LO.",
    "................",
    "OOOOOOOOOOOOOOOO",
    "OdddddddddddddddO"[:16],
    "OOOOOOOOOOOOOOOO",
    "................",
]
# A few clean glasses upside down on the counter, two rows deep.
GLASS_RACK = [
    "................",
    "................",
    "...OOOO..OOOO...",
    "...OGgO..OGgO...",
    "...OGgO..OGgO...",
    "OOOOgOOOOOgOOOO.",
    "OGgOOOOGgOOOOgO.",
    "OGgO.OGgO.OGgO..",
    "OGgO.OGgO.OGgO..",
    "OgqO.OgqO.OgqO..",
    "OOOO.OOOO.OOOO..",
    "................",
    "................",
    "................",
    "................",
    "................",
]

# ---------------------------------------------------------------- drinks
# Menu icons: one drink per 48×48 frame, centred, ~11 art px tall so they
# read at the 26px the table shows them at.

COFFEE = [
    "................",
    "................",
    ".....W..W.......",
    "......W..W......",
    ".....W..W.......",
    "...OOOOOOOO.....",
    "...OCCCCCCO.....",
    "...OtCCCCtOOO...",
    "...OwwwwwwO.O...",
    "...OwHwwwwO.O...",
    "...OwHwwwwOOO...",
    "...OwHwwwwO.....",
    "...OHHHHHHO.....",
    "....OOOOOO......",
    "................",
    "................",
]
TEA = [
    "................",
    "................",
    "......W..W......",
    ".......W..W.....",
    "......W..W......",
    "................",
    "...OOOOOOOOOO...",
    "...OTTTTTTTTOOO.",
    "...OwwwwwwwwO.O.",
    "....OwHwwwwOOOO.",
    ".....OwwwwO.....",
    ".OOOOOOOOOOOOOO.",
    ".OwwwwwwwwwwwwO.",
    "..OOOOOOOOOOOO..",
    "................",
    "................",
]
SODA = [
    "................",
    ".......OO.......",
    "........OO......",
    "....OOOOO1OO....",
    "....OGgg1ggO....",
    "....OtttO1tO....",
    "....OtGG1ttO....",
    "....OtGGtttO....",
    "....OtttttNO....",
    "....OtGGtttO....",
    "....OtGGttNO....",
    "....OttttNNO....",
    "....OGGGGGgO....",
    ".....OOOOOO.....",
    "................",
    "................",
]
LEMONADE = [
    "................",
    "..........O.....",
    ".........O......",
    "....OOO.O.OO....",
    "...OIiIOOggO....",
    "...OiOiOiiiO....",
    "....OIiOiiiO....",
    "....OiGGiiiO....",
    "....OiGGiiIO....",
    "....OiiiiiIO....",
    "....OiGGiiIO....",
    "....OiiiiIIO....",
    "....OGGGGGgO....",
    ".....OOOOOO.....",
    "................",
    "................",
]
ORANGE_JUICE = [
    "................",
    "................",
    "................",
    "....OOOOOOOO....",
    "....OGgggggO....",
    "....OJJJJJJO....",
    "....OJwjjjjO....",
    "....OJwjjjjO....",
    "....OjwjjjjO....",
    "....OjjjjjjO....",
    "....OjjjjjjO....",
    "....OjjjjjzO....",
    "....OGGGGGgO....",
    ".....OOOOOO.....",
    "................",
    "................",
]
MILKSHAKE = [
    ".........O......",
    "........O.......",
    "......OO1O......",
    ".....O1w1O......",
    "....OwwOwwO.....",
    "...OwwwOwwwO....",
    "...OOOOOOOOO....",
    "...OpPPPpppO....",
    "....OpwppppO....",
    "....OpwppppO....",
    ".....OpwppO.....",
    ".....OppppO.....",
    "......OOOO......",
    "......OGgO......",
    ".....OOOOOO.....",
    "................",
]
BEER = [
    "................",
    "................",
    "....OOOOOOO.....",
    "...OffffffO.....",
    "...OfwffffO.....",
    "...OZZZZZZOOOO..",
    "...OZwZZZzO..O..",
    "...OZwZZZzO..O..",
    "...OZwZZzzO..O..",
    "...OZZZZzzOOOO..",
    "...OZZZzzzO.....",
    "...OzzzzzzO.....",
    "...OGGGGGgO.....",
    "....OOOOOO......",
    "................",
    "................",
]
RED_WINE = [
    "................",
    "................",
    "....OOOOOOOO....",
    "....OGggggGO....",
    "....OGggggGO....",
    "....OVVVVVVO....",
    "....OVwvvvvO....",
    ".....OVvvvO.....",
    "......OOOO......",
    ".......OO.......",
    ".......OO.......",
    ".......OO.......",
    ".....OOOOOO.....",
    ".....OGGGGO.....",
    "......OOOO......",
    "................",
]
WHITE_WINE = [
    "................",
    "................",
    "....OOOOOOOO....",
    "....OGggggGO....",
    "....OGggggGO....",
    "....OZZZZZZO....",
    "....OZwiiiiO....",
    ".....OZiiiO.....",
    "......OOOO......",
    ".......OO.......",
    ".......OO.......",
    ".......OO.......",
    ".....OOOOOO.....",
    ".....OGGGGO.....",
    "......OOOO......",
    "................",
]
COCKTAIL = [
    "................",
    "...........O....",
    "..........O.....",
    "..OOOOOOOOOOOO..",
    "..OGggggOg2ggO..",
    "...OUUUUOU2UO...",
    "....OUwUUOUO....",
    ".....OUUUUO.....",
    "......OUUO......",
    ".......OO.......",
    ".......OO.......",
    ".......OO.......",
    ".....OOOOOO.....",
    ".....OGGGGO.....",
    "......OOOO......",
    "................",
]
WHISKEY = [
    "................",
    "................",
    "................",
    "................",
    "...OOOOOOOOOO...",
    "...OGgggggggO...",
    "...OGgggggggO...",
    "...OAAOOOOAAO...",
    "...OAwOGGOAAO...",
    "...OAwOGgOaAO...",
    "...OAAOOOOaaO...",
    "...OAAAAAaaaO...",
    "...OGGGGGGGgO...",
    "....OOOOOOOO....",
    "................",
    "................",
]
WATER = [
    "................",
    "................",
    "................",
    "....OOOOOOOO....",
    "....OGgggggO....",
    "....OqqqqqqO....",
    "....OqGGqqqO....",
    "....OqGGqqqO....",
    "....OgwqqqqO....",
    "....OgwqqqqO....",
    "....OgqqqqqO....",
    "....OgqqqqqO....",
    "....OGGGGGgO....",
    ".....OOOOOO.....",
    "................",
    "................",
]


# Tablecloths. The pack only has them as 1×1 tables (cloth top + a fringe
# hanging into the tile below), so the bigger ones are cut from those: the
# interior of the cloth repeats every 12 px, so a tile can be widened or
# lengthened by copying interior columns/rows without breaking the pattern.
# Per cloth: 1-wide top, mid, hem; 2-wide top, mid, hem as [left, right].
CLOTHS = [  # (name, top frame, hem frame) in 12_Kitchen
    ('wine', 708, 724), ('linen', 710, 726), ('checker', 712, 728), ('rose', 714, 730),
]
PERIOD = 12


def widen(tile, side):
    """Left or right half of a 2-wide cloth from a 1-wide tile."""
    out = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    src = tile.load()
    dst = out.load()
    for y in range(48):
        for x in range(48):
            if side == 'l':
                sx = x if x < 24 else x - PERIOD
            else:
                sx = x + PERIOD if x < 24 else x
            dst[x, y] = src[sx, y]
    return out


def lengthen(tile):
    """A middle row: the top tile without its top edge."""
    out = tile.copy()
    src = tile.load()
    dst = out.load()
    for y in range(PERIOD):
        for x in range(48):
            dst[x, y] = src[x, y + PERIOD]
    return out


def build():
    kitchen = Image.open(KITCHEN).convert('RGBA')

    def pack_tile(f):
        c, r = f % 16, f // 16
        return kitchen.crop((c * 48, r * 48, c * 48 + 48, r * 48 + 48))

    def on(base_frame, rows):
        im = pack_tile(base_frame).copy()
        im.alpha_composite(art(rows))
        return im

    # Order is the frame numbering. Append only.
    frames = [
        ('fryer_top_l', art(FRYER_TOP)),            # 0
        ('fryer_top_r', art(mirror(FRYER_TOP))),    # 1
        ('fryer_front_l', art(FRYER_FRONT)),        # 2
        ('fryer_front_r', art(mirror(FRYER_FRONT))),  # 3
    ]
    for i in range(3):                              # 4..9
        frames.append((f'liquor_top_{i}', art(shelf_top(SHELF_SETS[i]))))
        frames.append((f'liquor_bottom_{i}', art(shelf_bottom(SHELF_LOW[i]))))
    frames += [
        ('bar_taps_l', on(92, TAPS)),               # 10
        ('bar_taps_r', on(93, mirror(TAPS))),       # 11
        ('bar_glasses_l', on(92, GLASS_RACK)),      # 12
        ('bar_glasses_r', on(93, mirror(GLASS_RACK))),  # 13
        (None, None), (None, None),                 # 14, 15 spare
        # drinks — row 1
        ('coffee', art(COFFEE)),                    # 16
        ('tea', art(TEA)),                          # 17
        ('soda', art(SODA)),                        # 18
        ('lemonade', art(LEMONADE)),                # 19
        ('orange_juice', art(ORANGE_JUICE)),        # 20
        ('milkshake', art(MILKSHAKE)),              # 21
        ('beer', art(BEER)),                        # 22
        ('red_wine', art(RED_WINE)),                # 23
        ('white_wine', art(WHITE_WINE)),            # 24
        ('cocktail', art(COCKTAIL)),                # 25
        ('whiskey', art(WHISKEY)),                  # 26
        ('water', art(WATER)),                      # 27
        (None, None), (None, None), (None, None), (None, None),  # 28-31 spare
    ]
    # Tablecloths, row 2 on: 9 frames per cloth starting at 32.
    for name, top_f, hem_f in CLOTHS:
        top, hem = pack_tile(top_f), pack_tile(hem_f)
        mid = lengthen(top)
        frames += [
            (f'cloth_{name}_top', top), (f'cloth_{name}_mid', mid), (f'cloth_{name}_hem', hem),
            (f'cloth_{name}_top_l', widen(top, 'l')), (f'cloth_{name}_top_r', widen(top, 'r')),
            (f'cloth_{name}_mid_l', widen(mid, 'l')), (f'cloth_{name}_mid_r', widen(mid, 'r')),
            (f'cloth_{name}_hem_l', widen(hem, 'l')), (f'cloth_{name}_hem_r', widen(hem, 'r')),
        ]
    rows = (len(frames) + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * 48, rows * 48), (0, 0, 0, 0))
    for i, (name, im) in enumerate(frames):
        if im is None:
            continue
        sheet.alpha_composite(im, ((i % COLS) * 48, (i // COLS) * 48))
    sheet.save(OUT, optimize=True)
    print(f'wrote {OUT} ({len(frames)} frames, {sheet.size[0]}x{sheet.size[1]})')
    for i, (name, _) in enumerate(frames):
        if name:
            print(f'  {i:3d}  {name}')
    return sheet


if __name__ == '__main__':
    sheet = build()
    if '--preview' in sys.argv:
        bg = Image.new('RGBA', sheet.size, (120, 140, 120, 255))
        bg.alpha_composite(sheet)
        bg.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save('/tmp/extras_preview.png')
