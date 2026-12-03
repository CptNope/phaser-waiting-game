"""Render original Corner Bistro pixel art from a blank canvas (Pillow)."""
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageColor, ImageDraw
import json
import math
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sprites as sprite_list  # noqa: E402  (tools/sprites.py)

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'game-assets/art'
INK = '#2b2135'
DARK = '#363d63'
CREAM = '#fffaf0'
GOLD = '#f5cc4a'
WOOD = '#d99a5b'
WOOD_DARK = '#7e4a34'
STEEL = '#8d9aa8'
LIGHT = '#c3cdd3'
TEAL = '#4fb3a3'
GLASS = '#bfe8f0'
RED = '#d6494f'
GREEN = '#7fb04f'
PALETTE = ['#f5cc4a', '#f2827a', '#5e8fd0', '#7fb04f', '#9a6cc0',
           '#4fb3a3', '#d99a5b', '#c8a0e0', '#5c6578', '#f0e4cf']


def blank(w=16, h=16):
    return Image.new('RGBA', (w, h))


def save(image, name, scale=3):
    path = ART / name
    path.parent.mkdir(parents=True, exist_ok=True)
    image.resize((image.width * scale, image.height * scale), Image.Resampling.NEAREST).save(path, optimize=True)


def panel(draw, box, fill, shine, edge=INK):
    x0, y0, x1, y1 = box
    draw.rectangle(box, fill=fill, outline=edge)
    draw.line((x0 + 1, y0 + 1, x1 - 1, y0 + 1), fill=shine)


SHEETS = {
    'generic': ('dining/props.png', 16, 'Dining & lobby', {}),
    'kitchen': ('kitchen/props.png', 16, 'Kitchen & food', {}),
    'extras': ('bar/props.png', 16, 'Bar, drinks & linens', {}),
    # New sheets: filled only from delivered art in art-src/ (tools/sprites.py).
    'service': ('service/props.png', 16, 'Service props & decor', {}),
    'menu': ('menu/icons.png', 16, 'More menu items', {}),
    'emotes': ('ui/emotes.png', 16, 'Speech-bubble emotes', {}),
    'venue': ('venue/props.png', 16, 'Restaurant furniture & decor', {}),
    'ui': ('ui/ui.png', 16, 'Interface', {}),
    'room_floors': ('tiles/floors.png', 15, 'Floors', {}),
    'room_walls': ('tiles/walls.png', 32, 'Walls', {}),
}


def tile(key, frame, name, image=None):
    image = blank() if image is None else image
    SHEETS[key][3][frame] = (name, image)
    return ImageDraw.Draw(image)


def split(key, frames, name, image):
    cols = image.width // 16
    for i, frame in enumerate(frames):
        x, y = (i % cols) * 16, (i // cols) * 16
        tile(key, frame, f'{name} ({i + 1}/{len(frames)})', image.crop((x, y, x + 16, y + 16)))


def architecture():
    for base, name, color, seam, grain in [
        (180, 'Honey oak', '#c39060', '#b68658', '#c79867'),
        (402, 'Smoked oak', '#74554c', '#694b47', '#7c5d53'),
        (72, 'Kitchen checker', '#a4aba9', '#949fa1', '#b4bab3'),
        (428, 'Slate', '#687883', '#5e6e79', '#71808a'),
    ]:
        for y in range(2):
            for x in range(3):
                d = tile('room_floors', base + x + y * 15, name)
                d.rectangle((0, 0, 15, 15), fill=color)
                if base in (180, 402):
                    for i in range(4):
                        yy = i * 4
                        d.line((0, yy, 15, yy), fill=seam)
                        joint = (x * 5 + i * 7 + y * 3) % 16
                        d.line((joint, yy + 1, joint, yy + 3), fill=seam)
                        if i == (x + 2 * y) % 4:
                            d.line(((joint + 5) % 12, yy + 2, (joint + 5) % 12 + 3, yy + 2), fill=grain)
                else:
                    for i in range(2):
                        for j in range(2):
                            xx, yy = i * 8, j * 8
                            d.rectangle((xx, yy, xx + 7, yy + 7), fill=color if (i + j) % 2 else grain)
                            d.line((xx, yy, xx + 7, yy), fill=seam)
                            d.line((xx, yy, xx, yy + 7), fill=seam)
    for top, name, color, shadow in [(193, 'Ivory wallpaper', '#f0e4cf', '#cfbfa8'),
                                      (87, 'Mulberry wall', '#a3303f', '#6e2034'),
                                      (471, 'Ceramic wall', '#eef3f4', '#c3cdd3')]:
        for row in range(2):
            d = tile('room_walls', top + row * 32, name + (' baseboard' if row else ' cap'))
            d.rectangle((0, 0, 15, 15), fill=color)
            for x in range(0, 16, 4 if top != 471 else 8):
                d.line((x, 0, x, 15), fill=shadow)
            if top == 471:
                d.line((0, 8, 15, 8), fill=shadow)
            d.rectangle((0, 13 if row else 0, 15, 15 if row else 2), fill=shadow)
            d.line((0, 13 if row else 1, 15, 13 if row else 1), fill=CREAM)


def table_row(width, row, color, shine, cloth=False, check=False):
    im = blank(width * 16)
    d = ImageDraw.Draw(im)
    right = im.width - 2
    if row == 'legs':
        if cloth:
            d.rectangle((1, 0, right, 4), fill=color)
            d.line((1, 0, 1, 4), fill=INK)
            d.line((right, 0, right, 4), fill=INK)
            for x in range(3, right - 1, 5):
                d.line((x, 0, x, 3), fill=shine)
            d.line((2, 4, right-1, 4), fill=shine)
            for x in range(2, right, 2):
                d.line((x, 5, x, 6), fill=shine)
        else:
            # The front edge shades the two legs and the floor immediately below.
            d.rectangle((1, 0, right, 1), fill=WOOD_DARK)
            for x in (2, right-2):
                d.ellipse((x-1, 9, x+3, 11), fill='#00000040')
                d.rectangle((x, 1, x+2, 9), fill=WOOD_DARK, outline=INK)
                d.line((x+1, 2, x+1, 7), fill=color)
        return im
    top = 0 if row == 'mid' else 2
    bottom = 14 if row == 'small' else 15
    x0, x1 = 1, right
    if top:
        d.polygon([(x0, top+2), (x0+2, top), (x1-2, top), (x1, top+2),
                   (x1, bottom), (x0, bottom)], fill=color)
        d.line((x0+2, top, x1-2, top), fill=WOOD_DARK if not cloth else INK)
        d.line((x0+2, top+1, x1-2, top+1), fill=shine)
    else:
        d.rectangle((x0, 0, x1, bottom), fill=color)
    d.line((x0, top + (2 if top else 0), x0, bottom), fill=WOOD_DARK if not cloth else INK)
    d.line((x1, top + (2 if top else 0), x1, bottom), fill=INK)
    if row == 'small':
        d.line((x0+1, bottom-1, x1-1, bottom-1), fill=WOOD_DARK, width=2)
    if not cloth:
        for x, y, length in ((4, 5, 4), (8, 10, 5), (19, 7, 5), (24, 12, 3)):
            if x+length < x1:
                d.line((x, y, x+length, y), fill=shine)
    elif check:
        # Four-pixel repeat makes middle pieces tile into one another.
        for y in range(0, bottom-1, 4):
            for x in range(2 + (y // 4 % 2) * 4, x1, 8):
                if y >= top+1:
                    d.rectangle((x, y, min(x+3, x1-1), y+3), fill=shine)
    else:
        d.line((x0+1, top+2, x0+1, bottom-1), fill=shine)
    return im


def furniture():
    styles = [
        ([553, 569, 585, 539, 555, 550, 551, 566, 567, 582, 583], 'Oak', '#ddb984', '#f6e0b2'),
        ([596, 612, 628, 542, 558, 593, 594, 609, 610, 625, 626], 'Honey', '#d99a5b', '#f2c27e'),
        ([601, 617, 633, 571, 587, 598, 599, 614, 615, 630, 631], 'Cherry', '#bf6246', '#e8906a'),
        ([548, 564, 580, 574, 590, 545, 546, 561, 562, 577, 578], 'Walnut', '#7d5240', '#a77656'),
    ]
    for frames, name, color, shine in styles:
        for i, row in enumerate(('top', 'mid', 'legs', 'small', 'legs')):
            tile('generic', frames[i], f'{name} table {row}', table_row(1, row, color, shine))
        for i, row in enumerate(('top', 'mid', 'legs')):
            split('generic', frames[5 + i * 2:7 + i * 2], f'{name} long table {row}', table_row(2, row, color, shine))
    for i, (name, color, shine) in enumerate([
        ('Burgundy', '#6e2034', '#a3303f'), ('Linen', '#f0e4cf', '#fffaf0'),
        ('Red check', '#a3303f', '#f2827a'), ('Pink check', '#f2827a', '#ffd9b4'),
    ]):
        base = 32 + i * 9
        for j, row in enumerate(('top', 'mid', 'legs')):
            tile('extras', base + j, f'{name} cloth {row}', table_row(1, row, color, shine, True, i >= 2))
            split('extras', [base + 3 + j * 2, base + 4 + j * 2], f'{name} long cloth {row}',
                  table_row(2, row, color, shine, True, i >= 2))

    for key, top, foot, facing, color in [
        ('kitchen', 648, 664, 'right', WOOD), ('kitchen', 212, 228, 'left', WOOD),
        ('kitchen', 182, 198, 'right', GOLD), ('kitchen', 213, 229, 'left', GOLD),
        ('generic', 178, 194, 'front', WOOD), ('generic', 179, 194, 'back', WOOD),
    ]:
        im = blank(16, 32)
        d = ImageDraw.Draw(im)
        if facing in ('right', 'left'):
            panel(d, (3, 8, 6, 22), color, GOLD)
            panel(d, (5, 19, 13, 23), color, GOLD)
            d.line((5, 23, 5, 28), fill=INK, width=2)
            d.line((12, 23, 12, 27), fill=INK, width=2)
            if facing == 'left':
                im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        else:
            panel(d, (2, 7, 13, 14), WOOD_DARK if facing == 'back' else color, GOLD)
            if facing == 'back':
                d.line((4, 11, 11, 11), fill=color)
            for x in (3, 12):
                d.line((x, 14, x, 29), fill=INK, width=2)
            panel(d, (3, 20, 12, 24), color, GOLD)
            if facing == 'back':
                tile(key, top, 'Back chair panel', im.crop((0, 0, 16, 16)))
                continue
        split(key, [top, foot], facing.capitalize() + ' chair', im)
    d = tile('generic', 195, 'Round stool')
    for x in (4, 11):
        d.line((x, 8, x, 14), fill=INK, width=2)
    d.ellipse((2, 4, 13, 11), fill=WOOD, outline=INK)
    d.arc((3, 5, 12, 10), 190, 325, fill=GOLD)

    for frames, name in [([478, 494], 'Potted ficus'), ([429, 445], 'Potted palm')]:
        im = blank(16, 32)
        d = ImageDraw.Draw(im)
        d.line((8, 7, 8, 26), fill=WOOD_DARK, width=2)
        for x, y, size in [(2, 11, 7), (8, 8, 7), (4, 4, 7), (8, 15, 6), (2, 17, 6)]:
            d.ellipse((x, y, x + size, y + (3 if name.endswith('palm') else 6)), fill=TEAL, outline=INK)
            d.line((x + 2, y + 2, x + size - 2, y + 2), fill=GREEN)
        d.polygon([(3, 23), (12, 23), (11, 30), (5, 30)], fill=RED, outline=INK)
        d.line((4, 24, 11, 24), fill=GOLD)
        split('generic', frames, name, im)

    d = tile('generic', 55, 'Round side table')
    d.rectangle((7, 7, 9, 14), fill=WOOD_DARK, outline=INK)
    d.ellipse((2, 3, 13, 10), fill=WOOD, outline=INK)
    d.arc((3, 4, 12, 9), 180, 335, fill=GOLD)
    d = tile('generic', 78, 'Waiting bench')
    panel(d, (1, 4, 14, 12), TEAL, GLASS)
    for x in (2, 12):
        d.rectangle((x, 12, x + 1, 14), fill=INK)
    d = tile('generic', 1015, 'Host podium top')
    panel(d, (1, 1, 14, 15), WOOD_DARK, GOLD)
    d.rectangle((3, 6, 9, 11), fill=CREAM, outline=INK)
    d.line((6, 7, 6, 10), fill=WOOD)
    d.rectangle((11, 4, 12, 8), fill=GOLD)
    d = tile('generic', 1031, 'Host podium front')
    panel(d, (1, 0, 14, 13), WOOD_DARK, WOOD)
    d.line((5, 5, 10, 5), fill=GOLD)
    for f, name, theme in [(474, 'Still life', RED), (475, 'Landscape', TEAL)]:
        d = tile('kitchen', f, name)
        panel(d, (2, 2, 13, 12), WOOD, GOLD)
        d.rectangle((4, 4, 11, 10), fill=CREAM)
        d.polygon([(4, 10), (7, 6), (10, 10), (11, 8), (11, 10)], fill=theme)
    for f, name, color in [(187, 'Mat left', TEAL), (188, 'Mat right', TEAL), (710, 'Window left', GLASS), (711, 'Window right', GLASS)]:
        d = tile('generic', f, name)
        panel(d, (0, 4, 15, 12), color, LIGHT)
        d.line((1, 8, 14, 8), fill=WOOD_DARK if f < 200 else CREAM)
    for open_door, f in enumerate((1040, 1042)):
        im = blank(16, 32)
        d = ImageDraw.Draw(im)
        panel(d, (2, 2, 13, 31), DARK if open_door else TEAL, GOLD)
        panel(d, (4, 5, 8 if open_door else 11, 22), GLASS, CREAM)
        d.line((5, 16, 7, 11), fill=LIGHT)
        split('generic', [f, f + 1], 'Open glass door' if open_door else 'Glass door', im)


def kitchen():
    def piece(frame, name, color=STEEL, highlight=LIGHT):
        d = tile('kitchen', frame, name)
        front = '#5c6578' if color == STEEL else '#5a3833' if color == WOOD else color
        d.polygon([(0, 2), (2, 0), (13, 0), (15, 2), (15, 14), (14, 15),
                   (1, 15), (0, 14)], fill=color, outline=INK)
        d.line((2, 1, 13, 1), fill=highlight)
        d.rectangle((1, 9, 14, 14), fill=front)
        d.line((1, 9, 14, 9), fill=highlight)
        d.line((13, 2, 13, 8), fill=front)
        return d

    for f, name in [(100, 'Left worktop'), (101, 'Steel worktop'), (102, 'Right worktop')]:
        d = piece(f, name)
        d.line((1, 13, 14, 13), fill=LIGHT)
    for f in (103, 104):
        d = piece(f, 'Cabinet front')
        for y in (2, 8):
            panel(d, (2, y, 13, y + 5), STEEL, LIGHT, DARK)
            d.line((6, y + 3, 9, y + 3), fill=INK)
    for f, name, color in [(184, 'Gas range', DARK), (185, 'Gas range (alternate)', DARK), (216, 'Induction range', '#3e60a0')]:
        d = piece(f, name)
        d.rectangle((1, 2, 14, 12), fill=color, outline=INK)
        for x in (3, 9):
            for y in (3, 8):
                d.ellipse((x, y, x+3, y+3), outline=GLASS if f == 216 else STEEL)
                d.arc((x, y, x+3, y+3), 175, 260, fill=CREAM)
        d.line((3, 14, 12, 14), fill=INK)
        d.point((13, 14), fill=RED)
    for f in (200, 201, 232):
        d = piece(f, 'Oven front')
        panel(d, (2, 4, 13, 12), DARK, LIGHT)
        d.rectangle((4, 7, 11, 10), outline=STEEL)
    for f in (136, 137):
        d = piece(f, 'Inset sink')
        panel(d, (2, 4, 13, 12), DARK, GLASS)
        d.line((7, 5, 7, 2, 9, 2, 9, 4), fill=CREAM)
        d.point((8, 9), fill=LIGHT)
    for f in (122, 123):
        d = piece(f, 'Butcher-block prep', WOOD, GOLD)
        for y in (4, 9, 13):
            d.line((1, y, 14, y), fill=WOOD_DARK)
        if f == 122:
            d.polygon([(4, 10), (11, 3), (13, 5), (7, 11)], fill=LIGHT, outline=INK)
        else:
            d.ellipse((4, 4, 11, 11), fill=GREEN, outline=INK)
            d.point((8, 6), fill=CREAM)
    for i, f in enumerate((628, 629)):
        d = piece(f, 'Pastry display', TEAL, GLASS)
        d.rectangle((1, 3, 14, 12), fill=DARK, outline=LIGHT)
        for x in (4, 10):
            d.ellipse((x - 2, 6, x + 2, 10), fill=GOLD if i else '#f2827a')
            d.point((x, 8), fill=WOOD_DARK)
    for base, color in [(377, CREAM), (378, STEEL)]:
        for i, name in enumerate(('top', 'body', 'base')):
            d = piece(base + i * 16, f'Fridge {name}', color)
            if i == 1:
                d.line((3, 5, 3, 10), fill=DARK, width=2)
            if i == 2:
                d.line((3, 11, 12, 11), fill=DARK)
    for f in (541, 542, 543):
        d = piece(f, 'Serving pass', WOOD_DARK, GOLD)
        d.rectangle((0, 3, 15, 9), fill=GLASS)
        d.line((0, 10, 15, 10), fill=CREAM, width=2)
        if f != 542:
            x = 1 if f == 541 else 14
            d.line((x, 0, x, 15), fill=INK, width=2)
        else:
            d.rectangle((5, 1, 10, 3), fill=GOLD, outline=INK)
    for f in (519, 520, 535, 536):
        d = piece(f, 'Dry-goods rack', DARK, STEEL)
        for x in (3, 9):
            panel(d, (x, 5, x + 3, 12), GOLD if f % 2 else TEAL, CREAM)
        d.line((1, 13, 14, 13), fill=LIGHT)
    for i, frames in enumerate(([76, 77], [92, 93], [108, 109])):
        im = table_row(2, ('top', 'mid', 'small')[i], '#b06f42', '#d99a5b')
        split('kitchen', frames, 'Walnut bar counter', im)
    for f, name in [(236, 'Bottle set'), (400, 'Glass bottle'), (569, 'Iced glass')]:
        d = tile('kitchen', f, name)
        panel(d, (4, 6, 11, 13), TEAL if f != 569 else GLASS, LIGHT)
        if f != 569:
            d.rectangle((6, 2, 9, 6), fill=TEAL, outline=INK)
            d.line((6, 10, 9, 10), fill=CREAM, width=2)

    food_icons()


MENU_PALETTE = {
    'o': INK, 'w': '#fffaf0', 'c': '#f0e4cf', 'n': '#cfbfa8', 's': '#9d8c7e',
    'y': '#fff2a0', 'g': '#f5cc4a', 'b': '#d0902e', 'd': '#965a2a',
    'l': '#b5d67a', 'L': '#7fb04f', 'v': '#4f8044',
    'p': '#f2827a', 'r': '#d6494f', 'R': '#a3303f',
    'h': '#e8fbff', 'a': '#bfe8f0', 'A': '#8cc5d6', 'D': '#5f8fa8',
}


def menu_stamp(pattern, colors=None):
    rows = pattern.split()
    assert all(len(row) == len(rows[0]) for row in rows), rows
    image = pixels(rows, {**MENU_PALETTE, **(colors or {})})
    out = blank()
    out.alpha_composite(image, ((16-image.width)//2, (16-image.height)//2))
    return out


PLATE = """
...oooooooo...
.ooowwwwwwoo..
.oowwccccccno.
owwwccccccnnso
owccccccnnnsso
.onnnnnnnssso.
..oosssssooo..
....oooooo....
"""

FOOD = {
    778: ('Burger', """
....oooooo....
..ooyyyyygoo..
.oyygyygyggbo.
oygggggggggbdo
ogggggggbbbddo
ovvLLvLLvvvvoo
oddddddddddddo
oyyyyyygggggbo
oggggggggbbdoo
.oooooooooooo.
"""),
    385: ('Garden salad', """
...oo..oo...
..olLoolvo..
.ollLvllvvo.
oLLrrlLLvvvo
oLrrplvrvvvo
.oLLLvrpvvo.
..oovvvooo..
"""),
    368: ('Stir fry', """
....oooo....
..oobbddoo..
.ooggbdbbdo.
oygLLgbrrddo
oggrrbgyybdo
ogbrrgggdddo
.ooddbdddoo.
...oooooo...
"""),
    780: ('Fries', """
...oo..oo...
..oyyooogo..
..oygoyggo..
.ooggyyggo..
.oyggygbboo.
orrrrrrrrrro
opcrpcrpcrRo
opcrpcrpcrRo
.oprpcrprRo.
.orrRrRrRRo.
..oooooooo..
"""),
    744: ('Strawberry cake', """
.......oo...
.....oorro..
...oowwppoo.
..owwwwwwpRo
.owwwpppppRo
owwwpppRppRo
occcccpRppRo
oppppppRppRo
owccccnppRo.
.ooooooooo..
"""),
}


def food_icons():
    plate = menu_stamp(PLATE)
    for frame, (name, grid) in FOOD.items():
        # Place the food on the upper part of the plate so both silhouettes read.
        im = blank()
        im.alpha_composite(plate, (0, 3))
        icon = menu_stamp(grid)
        im.alpha_composite(icon, (0, -1))
        tile('kitchen', frame, name, im)
    tile('kitchen', 0, 'Takeout plate', plate)
    stack = blank()
    for y in (3, 1, -1):
        stack.alpha_composite(plate, (0, y))
    tile('kitchen', 354, 'Plate stack', stack)


def bar():
    for row in range(4):
        d = tile('extras', row, 'Fryer vat' if row < 2 else 'Fryer cabinet')
        panel(d, (0, 0, 15, 15), STEEL, LIGHT)
        if row < 2:
            panel(d, (2, 2, 13, 11), '#d0902e', GOLD)
            for x in (4, 6, 8, 10):
                d.line((x, 5, x + 1, 9), fill=GOLD)
            d.line((8, 10, 8, 14), fill=INK, width=2)
            d.point((13, 13), fill=RED)
        else:
            for y in (4, 7, 10):
                d.line((4, y, 11, y), fill=DARK)
    for i in range(3):
        for row in range(2):
            d = tile('extras', 4 + i * 2 + row, 'Liquor shelf ' + ('top' if not row else 'base'))
            panel(d, (0, 0, 15, 15), WOOD_DARK, WOOD)
            for j, x in enumerate((2, 6, 10)):
                color = PALETTE[(i * 2 + j * 3 + row) % len(PALETTE)]
                d.rectangle((x + 1, 3 - j % 2, x + 2, 7), fill=color, outline=INK)
                panel(d, (x, 6, x + 3, 11), color, CREAM)
            d.line((1, 12, 14, 12), fill=GOLD)
    for f in range(10, 14):
        side = f % 2
        base = SHEETS['kitchen'][3][92 + side][1].copy()
        d = tile('extras', f, 'Beer taps' if f < 12 else 'Glass rack', base)
        panel(d, (2, 10, 13, 13), STEEL, LIGHT)
        for i, x in enumerate((4, 8, 11)):
            if f < 12:
                d.line((x, 4, x, 10), fill=LIGHT, width=2)
                d.point((x, 3), fill=(RED, GREEN, GOLD)[i])
            else:
                d.polygon([(x - 1, 5), (x + 1, 5), (x + 1, 8), (x, 9), (x - 1, 8)], fill=GLASS, outline=INK)
    drink_icons()


MUG = """
...c..c.......
..cw.cw.......
...c.c........
.oooooooo.....
owwwwwwwcoooo.
owwwgggccooco.
owcgggggcooco.
owcgggggcooco.
owcggggscooso.
owcccssscoooo.
.occnssooo....
..oooooo......
"""

TUMBLER = """
.oooooooooo.
ohhhhhhaAAAo
ohaggggaaAAo
ohgggggggAAo
ohgggggggAAo
.oagggggAAo.
.oagggggAAo.
.oAggggADAo.
.oAAAAADDAo.
..oooooooo..
"""

STEM = """
..oooooooo..
.ohhaaaaaAo.
.ohagggggAo.
.ohggggggAo.
..ogggAgAo..
...ooAAoo...
.....ho.....
.....ho.....
.....Ao.....
....oAAo....
..oohAAoo...
..oooooooo..
"""


def drink_icons():
    drinks = [
        ('Coffee', MUG, '#965a2a'), ('Hot tea', MUG, '#d0902e'),
        ('Cola', TUMBLER, '#7e4a34'), ('Lemonade', TUMBLER, '#fff2a0'),
        ('Orange juice', TUMBLER, '#f5cc4a'), ('Milkshake', TUMBLER, '#f2827a'),
        ('Draft beer', MUG, '#d0902e'), ('Red wine', STEM, '#a3303f'),
        ('White wine', STEM, '#f5cc4a'), ('Martini', STEM, '#4fb3a3'),
        ('Whiskey', TUMBLER, '#965a2a'), ('Sparkling water', TUMBLER, '#bfe8f0'),
    ]
    for i, (name, grid, liquid) in enumerate(drinks):
        im = menu_stamp(grid, {'g': liquid})
        d = ImageDraw.Draw(im)
        if i == 1:
            d.line((3, 14, 12, 14), fill=INK)
            d.line((4, 13, 11, 13), fill=LIGHT)
        if i in (2, 3, 5):
            d.line((10, 7, 12, 2), fill=INK, width=2)
            d.line((10, 6, 12, 2), fill=RED)
        if i == 3:
            d.ellipse((2, 1, 6, 5), fill='#fff2a0', outline='#d0902e')
            d.line((3, 3, 5, 3), fill=CREAM)
        if i == 5:
            d.ellipse((3, 1, 10, 5), fill=CREAM, outline=INK)
            d.rectangle((7, 1, 8, 2), fill=RED)
        if i == 6:
            d.rounded_rectangle((2, 3, 9, 6), radius=1, fill=CREAM, outline=INK)
            d.line((4, 8, 8, 8), fill=GOLD, width=3)
        if i in (2, 10, 11):
            d.rectangle((6, 6, 7, 7), fill='#e8fbff')
        if i == 9:
            d.line((11, 2, 7, 7), fill=INK)
            d.ellipse((7, 4, 10, 7), fill=GREEN, outline='#2f5538')
        tile('extras', 16+i, name, im)

DIRS = ('right', 'up', 'left', 'down')
POSES = [(d, False) for d in DIRS] + [(d, True) for d in DIRS]
# The reference poses are artwork maintained in this repository. Palette keys
# separate materials so the same geometry works for a preset or a custom layer.
REFERENCE = json.loads((ROOT / 'docs/art-reference/reference.json').read_text(encoding='utf-8'))
SKINS = [
    ('#ffe6cc', '#ffd9b4', '#f0b98f', '#cf8f6e'),
    ('#ffd9b4', '#f0b98f', '#cf8f6e', '#9e6152'),
    ('#e9b07e', '#c98c5f', '#a26a48', '#74483a'),
    ('#a8705a', '#865240', '#663a33', '#45262a'),
]
HAIRS = [
    ('#b07a50', '#83543a', '#5e382c', '#3d2328'),
    ('#5c5470', '#3f374d', '#2e2739', '#211a2a'),
    ('#ffe9a6', '#f2c463', '#c98f3f', '#8f5d32'),
    ('#f09060', '#cc5a3c', '#943b35', '#5e2630'),
    ('#c8a0e0', '#9a6cc0', '#6c4890', '#452c5e'),
    ('#f1edf0', '#c8c1cb', '#968fa2', '#635c72'),
    ('#a77656', '#7d5240', '#5a3833', '#3c2529'),
]
CLOTH = [
    ('#8fe0cf', '#4fb3a3', '#2f7f7c', '#1f4f55'),
    ('#f2827a', '#d6494f', '#a3303f', '#6e2034'),
    ('#9fc7f0', '#5e8fd0', '#3e60a0', '#2a3c6a'),
    ('#b5d67a', '#7fb04f', '#4f8044', '#2f5538'),
    ('#c8a0e0', '#9a6cc0', '#6c4890', '#452c5e'),
    ('#f6e0b2', '#ddb984', '#b48c62', '#7f6048'),
    ('#fffaf0', '#f0e4cf', '#cfbfa8', '#9d8c7e'),
    ('#6c7aa8', '#4d5a86', '#363d63', '#262a45'),
]
REF_HAIR = 'hHjJ'
REF_SKIN = 'sSkK'
REF_SHIRT = 'aAbB'
REF_TROUSERS = 'pPq'
SHOES = {'z': '#5a3833', 'Z': '#3c2529'}


def pixels(rows, palette):
    im = blank(len(rows[0]), len(rows))
    for y, row in enumerate(rows):
        assert len(row) == im.width
        for x, color in enumerate(row):
            if color != '.':
                im.putpixel((x, y), rgba(palette[color]))
    return im


def rgba(color):
    return ImageColor.getcolor(color, 'RGBA')


@lru_cache(maxsize=None)
def pose_rows(direction, seated, kid, step):
    facing = {'left': 'right', 'right': 'right', 'up': 'back', 'down': 'front'}[direction]
    rows = REFERENCE['characters'][('sit_' if seated else '') + facing]
    grid = [['.'] * 16 for _ in range(32)]
    body_start = (22 if facing == 'right' else 23) if seated else (20 if facing == 'right' else 21)
    walking = step is not None
    if seated:
        # Lower the head without clipping the shoes. Shorten the torso and
        # shins below it, keeping the hand, knee, and sole rows intact.
        drop, shorten = (4, (0, 1, 5, 6)) if kid else (2, (1, 5))
    elif kid:
        drop = 5 if not walking or step in (1, 4) else 4
        shorten = (0, 2, 5, 7)
    else:
        drop = 1 if not walking or step in (1, 4) else 0
        shorten = ()
    for y, row in enumerate(rows):
        if y - body_start in shorten:
            continue
        py = y + drop - sum(body_start + i < y for i in shorten)
        if not 0 <= py < 32:
            continue
        for x, c in enumerate(row):
            if c == '.':
                continue
            dx = 0
            if walking and not seated:
                if y > body_start + 5:
                    stride = (2, 1, 0, -2, -1, 0)[step]
                    # Shoe positions describe the contact/down/passing cycle.
                    if facing == 'right':
                        dx = stride
                    else:
                        dx = (-1 if x < 8 else 1) * (abs(stride) // 2)
                elif body_start < y < body_start + 4 and c in REF_SKIN:
                    dx = (0, -1, 0, 0, 1, 0)[step]
            if 0 <= x + dx < 16:
                grid[py][x + dx] = c
    head_end = body_start + drop
    return grid, head_end


def character_layer(category, direction, seated, kid, style, variant=1, step=None, uniform=None):
    grid, neck = pose_rows(direction, seated, kid, step)
    side = direction in ('right', 'left')
    back = direction == 'up'
    skin = dict(zip(REF_SKIN, SKINS[(style - 1) % len(SKINS)]))
    hair = dict(zip(REF_HAIR, HAIRS[(variant - 1) % len(HAIRS)]))
    # Outfit colours follow the catalog's colour order (teal, red, blue,
    # green, purple, sand), which matches the first six CLOTH ramps.
    cloth_index = (variant - 1) % 6
    if uniform in ('waiter', 'chef'):
        cloth_index = 6
    elif uniform in ('host', 'runner', 'bar'):
        cloth_index = 7
    cloth = dict(zip(REF_SHIRT, CLOTH[cloth_index]))
    trousers = dict(zip(REF_TROUSERS, CLOTH[7][1:]))
    art = [['.'] * 16 for _ in range(32)]
    palette = {**REFERENCE['palette'], **SHOES, 'O': INK, 'w': '#fffaf0'}
    if category == 'body':
        palette.update(skin)
        for y, row in enumerate(grid):
            for x, c in enumerate(row):
                if c == 'O' or c in REF_SKIN:
                    art[y][x] = c
                elif c in REF_HAIR or c in 'ewc':
                    art[y][x] = 'S' if x < 10 else 'k'
    elif category == 'eyes':
        for y, row in enumerate(grid):
            for x, c in enumerate(row):
                if c in 'ew':
                    art[y][x] = c
                elif c == 'c' and style in (2, 4, 6):
                    art[y][x] = c
    elif category == 'outfit':
        palette.update({**cloth, **trousers})
        accent = CLOTH[(variant + style) % 6]
        palette.update({'l': accent[0], 'L': accent[1], 'd': CLOTH[7][3], 'i': '#f5cc4a'})
        for y, row in enumerate(grid):
            for x, c in enumerate(row):
                if c not in REF_SHIRT + REF_TROUSERS + 'zZ':
                    continue
                art[y][x] = c
                if c in REF_SHIRT:
                    distance = y - neck
                    if uniform in ('waiter', 'bar', 'chef') and not back:
                        if 6 <= x <= 9 and distance >= 1:
                            art[y][x] = 'd' if uniform != 'chef' else 'L'
                        elif uniform == 'bar' and (x + y) % 3 == 0:
                            art[y][x] = 'a'
                    elif uniform == 'host' and not back and x in (6, 9) and distance == 1:
                        art[y][x] = 'i'
                    elif style % 5 == 2 and x in (7, 8) and not back:
                        art[y][x] = 'l' if distance < 2 else 'L'
                    elif style % 5 == 4 and distance in (1, 2):
                        art[y][x] = 'L'
                elif uniform == 'waiter' and not back and 6 <= x <= 9 and y < 30:
                    art[y][x] = 'd'
    elif category == 'hairstyle':
        palette.update(hair)
        top = next(y for y, row in enumerate(grid) if any(c != '.' for c in row))
        hair_shape = (style - 1) % 9
        for y, row in enumerate(grid):
            for x, c in enumerate(row):
                if c not in REF_HAIR:
                    continue
                if not back and hair_shape in (3, 6) and y > top + 4 and (x < 4 or x > 11):
                    continue
                art[y][x] = c
        im = pixels(art, palette)
        d = ImageDraw.Draw(im)
        hi, base, shade, deep = HAIRS[(variant - 1) % len(HAIRS)]
        if hair_shape in (0, 1):
            # A rounded bob and a longer shoulder-length cut.
            d.polygon([(1, top+6), (3, top+6), (4, neck-2), (2, neck-1)], fill=shade, outline=INK)
            if not side:
                d.polygon([(11, top+7), (14, top+6), (13, neck-1), (11, neck-2)], fill=shade, outline=INK)
            if hair_shape == 1:
                d.line((2, neck-4, 2, neck+1), fill=deep, width=2)
        elif hair_shape in (2, 7):
            # Bun and ponytail use separate profiles even facing away.
            if hair_shape == 2:
                d.ellipse((4, max(0, top-3), 10, top+2), fill=base, outline=INK)
                d.line((6, top-1, 8, top-1), fill=hi)
            else:
                d.ellipse((0, top+5, 4, neck), fill=base, outline=INK)
                d.line((2, top+7, 2, neck-2), fill=hi)
        elif hair_shape == 4:
            d.polygon([(2, top+4), (4, top), (6, top+1), (9, top-2),
                       (10, top+1), (13, top+2), (12, top+4)], fill=base, outline=INK)
            d.line((5, top+2, 8, top+1), fill=hi)
        elif hair_shape == 5:
            for x, y in [(2, top+1), (5, top-1), (9, top-1), (12, top+2)]:
                d.ellipse((x-1, y, x+2, y+4), fill=base, outline=INK)
                d.point((x, y+1), fill=hi)
        elif hair_shape == 8:
            for x in (1, 12):
                d.rounded_rectangle((x, top+7, x+2, neck), 1, fill=base, outline=INK)
                d.line((x, top+8, x+2, top+8), fill='#f2827a')
        return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if direction == 'left' else im
    elif category == 'accessory':
        im = blank(16, 32)
        d = ImageDraw.Draw(im)
        top = next(y for y, row in enumerate(grid) if any(c != '.' for c in row))
        eye_y = next((y for y, row in enumerate(grid) if 'e' in row), neck - 5)
        accent = CLOTH[(style + variant) % 7]
        if uniform == 'chef' or style == 18:
            d.polygon([(2, top+2), (2, top-2), (4, top-4), (6, top-3),
                       (8, top-5), (11, top-4), (13, top-2), (13, top+2)],
                      fill='#f0e4cf', outline=INK)
            d.line((4, top-2, 9, top-2), fill='#fffaf0', width=2)
            d.line((3, top+1, 12, top+1), fill='#9d8c7e')
        elif style in (4, 5, 6, 8, 11) or uniform == 'runner':
            hi, base, shade, deep = CLOTH[7] if uniform == 'runner' else accent
            d.polygon([(1, top+4), (2, top+1), (5, top-1), (10, top-1),
                       (13, top+1), (14, top+4)], fill=base, outline=INK)
            d.line((4, top+1, 8, top+1), fill=hi, width=2)
            d.line((2, top+4, 15 if side and style != 11 else 13, top+4), fill=shade)
        elif style in (15, 16):
            if not back:
                xs = (10,) if side else (9,) if style == 16 else (4, 9)
                for x in xs:
                    d.rectangle((x, eye_y-1, x+3, eye_y+2), outline=INK)
                if len(xs) == 2:
                    d.point((8, eye_y), fill=INK)
        elif style in (12, 13, 17):
            if not back:
                color = '#bfe8f0' if style == 17 else HAIRS[(variant - 1) % len(HAIRS)][2]
                x = 10 if side else 6
                d.line((x, eye_y+3, min(13, x+3), eye_y+3), fill=color,
                       width=1 if style == 12 else 2)
        elif style == 3:
            panel(d, (4, neck+1, 10, min(29, neck+6)), accent[1], accent[0], accent[3])
        elif style == 14:
            xs = (12,) if side else (2, 13)
            for x in xs:
                d.line((x, neck+2, x, neck+3), fill=accent[1])
        elif style == 19:
            d.polygon([(5, top+1), (8, top-5), (11, top+1)], fill=accent[1], outline=INK)
            d.line((7, top-1, 9, top-1), fill=accent[0])
        else:
            d.ellipse((3, top-1, 7, top+3), fill=accent[1], outline=INK)
            d.line((4, top, 6, top), fill=accent[0])
        return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if direction == 'left' else im
    im = pixels(art, palette)
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if direction == 'left' else im


def js_catalog():
    import subprocess
    command = '''
      import { CHARACTERS } from './src/data/catalog.js';
      import { CATEGORIES } from './src/data/characterGenerator.js';
      console.log(JSON.stringify({ CHARACTERS, CATEGORIES }));
    '''
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', command], cwd=ROOT))


# Atlas columns per strip: idle 0-3, sit 4-7, walk (run) 8-31, then the
# optional strips.
STRIP_COLUMNS = {'idle': 0, 'sit': 4, 'walk': 8, 'carry': 32, 'carry-idle': 56, 'eat': 60}


def layer_palette(category, variant):
    """Colour swaps from the reference ramps to this variant's ramp."""
    pal = REFERENCE['palette']
    if category == 'body':
        return dict(zip((pal[c] for c in REF_SKIN), SKINS[(variant - 1) % len(SKINS)]))
    if category == 'hairstyle':
        return dict(zip((pal[c] for c in REF_HAIR), HAIRS[(variant - 1) % len(HAIRS)]))
    if category in ('outfit', 'accessory'):
        return dict(zip((pal[c] for c in REF_SHIRT), CLOTH[(variant - 1) % len(CLOTH)]))
    return {}


def characters():
    catalog = js_catalog()
    # New cast members join the atlas only once their idle strip is delivered.
    extra = [n for n in sorted(sprite_list.NEW_CAST)
             if (''.join(c for c in n.lower() if c.isalnum()), 'idle') in OVERRIDES['strips']]
    names = catalog['CHARACTERS'] + ['Waiter'] + extra
    roles = {'Waiter': 'waiter', 'Host': 'host', 'Bartender': 'bar',
             'GrillCook': 'chef', 'FryCook': 'chef', 'SauteCook': 'chef',
             'SaladCook': 'chef', 'PastryCook': 'chef', 'RunnerA': 'runner', 'RunnerB': 'runner'}
    atlas = blank(68 * 16, len(names) * 32)
    frames = {}
    for i, name in enumerate(names):
        key = ''.join(c for c in name.lower() if c.isalnum())
        kid = name.lower().startswith('kid')
        uniform = roles.get(name)
        skin = 1 + (i * 5 + i // 3) % len(SKINS)
        hairstyle = {'Kid_Mia': 9, 'Kid_Zoe': 8, 'Kid_Leo': 5, 'Nana_Ruth': 3,
                     'Walter': 7, 'Ms_Laurent': 2}.get(name, 1 + (i * 5) % 9)
        color = 6 if name in ('Nana_Ruth', 'Walter') else 1 + (i * 4) % len(HAIRS)
        options = [
            ('body', skin, 1), ('eyes', i % 7 + 1, 1),
            ('outfit', i + 1, i % 4 + 1), ('hairstyle', hairstyle, color),
        ]
        if uniform in ('chef', 'runner'):
            options.append(('accessory', 18 if uniform == 'chef' else 4, 1))
        elif name == 'Kid_Leo':
            options.append(('accessory', 4, 2))
        elif name in ('Nana_Ruth', 'Mr_Okafor', 'Felix'):
            options.append(('accessory', 15, 1))
        frame_specs = [(d, False, None) for d in DIRS] + [(d, True, None) for d in DIRS]
        frame_specs += [(d, False, n) for d in DIRS for n in range(6)]
        for col, (d, sit, step) in enumerate(frame_specs):
            pos = (col * 16, i * 32)
            for category, style, v in options:
                atlas.alpha_composite(character_layer(category, d, sit, kid, style, v, step, uniform), pos)
        # Delivered strips (art-src/characters/<name>/) replace the drawn ones;
        # carry, carry-idle and eat only exist once delivered.
        for strip, offset in STRIP_COLUMNS.items():
            im = OVERRIDES['strips'].get((key, strip))
            if im is not None:
                atlas.paste(blank(im.width, 32), (offset * 16, i * 32))
                atlas.alpha_composite(im, (offset * 16, i * 32))
        for suffix, offset, count in [('idle', 0, 4), ('sit', 4, 4), ('run', 8, 24)]:
            frames[f'{key}_{suffix}'] = {
                'frame': {'x': offset * 48, 'y': i * 96, 'w': count * 48, 'h': 96},
                'rotated': False, 'trimmed': False,
            }
        for strip, suffix, count in [('carry', 'carry', 24), ('carry-idle', 'carryidle', 4), ('eat', 'eat', 8)]:
            if (key, strip) in OVERRIDES['strips']:
                frames[f'{key}_{suffix}'] = {
                    'frame': {'x': STRIP_COLUMNS[strip] * 48, 'y': i * 96, 'w': count * 48, 'h': 96},
                    'rotated': False, 'trimmed': False,
                }
    save(atlas, 'characters/cast.png')
    write_json(ART / 'characters/cast.json', {'frames': frames})

    for category, populations in catalog['CATEGORIES'].items():
        for kid, population in enumerate(('adult', 'kids')):
            pages = {}
            for entry in populations[population]:
                path = entry['path'].removeprefix('game-assets/art/')
                page = pages.setdefault(path, blank(8 * 16, 24 * 32))
                style = int(entry['style'] if 'style' in entry else entry['id'])
                variant = entry.get('color', 1)
                # Delivered layers: one drawing per style (accessories by their
                # catalog number), recoloured for this variant.
                look = (1 if category == 'body' else
                        int(entry['id'].split('_')[0]) if category == 'accessory' else style)
                drawn = OVERRIDES['layers'].get(('kid' if kid else 'adult', category, look))
                if drawn is not None:
                    tone = int(entry['id']) if category == 'body' else variant
                    page.alpha_composite(sprite_list.recolor(drawn, layer_palette(category, tone)),
                                         (0, entry['row'] * 32))
                    continue
                for col, (d, seated) in enumerate(POSES):
                    image = character_layer(category, d, seated, kid, style, variant)
                    page.alpha_composite(image, (col * 16, entry['row'] * 32))
            for path, page in pages.items():
                save(page, path)


def effects():
    rng = random.Random(21)
    for name, width, height, count in [
        ('burst', 32, 28, 25), ('burst-gold', 32, 28, 25),
        ('poof', 32, 28, 24), ('confetti', 48, 36, 37),
        ('food-pickup', 16, 16, 16), ('drink-pickup', 16, 16, 16),
    ]:
        cols = min(12, count)
        atlas = blank(cols * width, math.ceil(count / cols) * height)
        cx, cy = width // 2, height - 3
        particles = [(rng.uniform(-1, 1), rng.uniform(0.45, 1.0), rng.randrange(10))
                     for _ in range(24 if name == 'confetti' else 9)]
        for i in range(count):
            frame = blank(width, height)
            d = ImageDraw.Draw(frame)
            t = i / (count - 1)
            if name.endswith('pickup'):
                icon = (SHEETS['kitchen'][3][778][1] if name.startswith('food') else SHEETS['extras'][3][27][1])
                icon = icon.crop(icon.getbbox())
                lift = min(15 - icon.height, 5, (i + 1) // 3)
                if i > 10:
                    # Break into two-pixel clusters on the art grid without alpha blending.
                    mask = ImageDraw.Draw(icon)
                    for y in range(0, icon.height, 2):
                        for x in range(0, icon.width, 2):
                            if (x * 17 + y * 7) % 5 < i - 10:
                                mask.rectangle((x, y, x+1, y+1), fill=(0, 0, 0, 0))
                frame.alpha_composite(icon, ((16 - icon.width) // 2, 15 - icon.height - lift))
                if 2 < i < 12:
                    d.point([(1, 10 - lift), (14, 8 - lift)], fill=GOLD if name.startswith('food') else GLASS)
            else:
                for j, (vx, vy, color) in enumerate(particles):
                    x = round(cx + vx * (1 + width * 0.47 * t))
                    y = round(cy - vy * height * (t * 2.8 - t * t * 2.2))
                    if t > (0.55 + j % 5 * 0.10):
                        continue
                    if name == 'poof':
                        radius = 1 + int(t * 4)
                        d.ellipse((x - radius, y - radius, x + radius, y + radius), fill=LIGHT if j % 2 else STEEL)
                    elif name == 'confetti':
                        d.line((x, y, x + (i + j) % 2, y + 1), fill=PALETTE[color], width=2)
                    else:
                        color = GOLD if name.endswith('gold') else GLASS
                        d.point((x, y), fill=CREAM)
                        if t < 0.55:
                            d.line((x - 1, y, x + 1, y), fill=color)
                            d.point((x, y - 1), fill=CREAM)
            atlas.alpha_composite(frame, ((i % cols) * width, (i // cols) * height))
        save(atlas, f'fx/{name}.png')
        if name in OVERRIDES['fx']:
            # Delivered effects are final size already.
            Image.open(OVERRIDES['fx'][name]).save(ART / f'fx/{name}.png', optimize=True)


def ui():
    im = blank(64, 64)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((1, 1, 62, 62), 12, fill=INK)
    d.rounded_rectangle((5, 5, 58, 58), 9, fill=TEAL, outline=GLASS, width=2)
    d.ellipse((14, 40, 50, 50), fill=CREAM, outline=INK, width=2)
    d.pieslice((18, 22, 46, 51), 180, 360, fill=GOLD, outline=INK, width=2)
    d.rectangle((29, 18, 35, 23), fill=LIGHT, outline=INK)
    d.arc((22, 26, 42, 41), 198, 287, fill=CREAM, width=2)
    d.point([(14, 17), (15, 16), (15, 18), (16, 17), (49, 21), (50, 20), (50, 22), (51, 21)], fill=CREAM)
    save(im, 'ui/icon.png')
    save(im, 'ui/icon-512.png', scale=8)
    for size, name in ((192, 'icon.png'), (512, 'icon-512.png')):
        if size in OVERRIDES['icons']:
            Image.open(OVERRIDES['icons'][size]).convert('RGBA').save(ART / 'ui' / name, optimize=True)


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n',
                    encoding='utf-8', newline='\n')


# Art delivered to art-src/ (see docs/SPRITES.md), loaded once.
OVERRIDES = sprite_list.overrides()


def apply_tile_overrides():
    """Delivered tiles replace the drawn placeholders at the same frame IDs."""
    for (key, frame), im in OVERRIDES['tiles'].items():
        frames = SHEETS[key][3]
        name = frames[frame][0] if frame in frames else OVERRIDES['new_names'].get((key, frame), key)
        frames[frame] = (name, im)


def extrude_edges(atlas, frames, cols):
    """Copy each opaque tile's edge pixels into the empty frames around it.

    At a fractional camera zoom the GPU can sample a pixel past a frame's
    edge; next to an empty frame that pixel is transparent and shows up as a
    thin dark line between rows of floor. The empty frames are never drawn
    (the editors only list painted ones), so filling their borders is free.
    """
    px = atlas.load()
    rows = atlas.height // 16
    for frame in frames:
        fx, fy = frame % cols, frame // cols
        for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            nx, ny = fx + dx, fy + dy
            if not (0 <= nx < cols and 0 <= ny < rows) or (ny * cols + nx) in frames:
                continue
            for i in range(16):
                for d in range(2):   # two art pixels deep
                    if dy:
                        sx, sy = fx * 16 + i, fy * 16 + (0 if dy < 0 else 15)
                        tx, ty = sx, (fy * 16 - 1 - d) if dy < 0 else (fy * 16 + 16 + d)
                    else:
                        sx, sy = fx * 16 + (0 if dx < 0 else 15), fy * 16 + i
                        tx, ty = (fx * 16 - 1 - d) if dx < 0 else (fx * 16 + 16 + d), sy
                    px[tx, ty] = px[sx, sy]


def write_sheets():
    apply_tile_overrides()
    summary = []
    for key, (path, cols, theme, frames) in SHEETS.items():
        rows = max(frames) // cols + 1 if frames else 1
        atlas = blank(cols * 16, rows * 16)
        details = {}
        for frame, (name, im) in sorted(frames.items()):
            x, y = frame % cols, frame // cols
            atlas.alpha_composite(im, (x * 16, y * 16))
            # Give the editor semantic names while preserving existing frame IDs.
            fill = sum(1 for a in im.getchannel('A').getdata() if a) / 256
            details[frame] = {'name': name, 'fill': round(fill, 3)}
        if key in ('room_floors', 'room_walls'):
            extrude_edges(atlas, frames, cols)
        save(atlas, path)
        detail = f'game-assets/asset-index/{key}.json'
        kind = 'tileset' if key.startswith('room_') else 'objects'
        write_json(ROOT / detail, dict(key=key, cols=cols, rows=rows, tile=48, frames=details, objects=[]))
        summary.append(dict(key=key, path='game-assets/art/' + path, kind=kind, tile=48, width=cols * 48,
                            height=rows * 48, cols=cols, rows=rows, frameCount=cols * rows,
                            nonEmptyCount=len(frames), namedFrames=list(details), theme=theme, detail=detail))
    write_json(ROOT / 'game-assets/asset-index.json', dict(generatedBy='tools/build_original_art.py', tile=48, sheets=summary))


def write_cache_manifest():
    # sprites.json is the art brief (tools/sprites.py), not something the game loads.
    paths = [p for p in ART.rglob('*') if p.is_file() and p.name not in ('cache.json', 'sprites.json')]
    paths.extend((ROOT / 'game-assets/asset-index').glob('*.json'))
    write_json(ART / 'cache.json', ['./' + path.relative_to(ROOT).as_posix() for path in sorted(paths)])


if __name__ == '__main__':
    architecture()
    furniture()
    kitchen()
    bar()
    write_sheets()
    characters()
    effects()
    ui()
    write_cache_manifest()
