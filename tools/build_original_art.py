"""Render original Corner Bistro pixel art from a blank canvas (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw
import json
import math
import random

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'game-assets/art'
INK = '#252139'
DARK = '#3d3045'
CREAM = '#fff0cb'
GOLD = '#edb268'
WOOD = '#bc784c'
WOOD_DARK = '#805044'
STEEL = '#82969f'
LIGHT = '#c7dad7'
TEAL = '#4d8e82'
GLASS = '#a4d9d4'
RED = '#bc4f52'
GREEN = '#678c55'
PALETTE = ['#ebac62', '#cb6768', '#577a99', '#73895f', '#96628d',
           '#5a998d', '#c48361', '#a58fbd', '#67717e', '#ede0c3']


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
        (180, 'Honey oak', '#bd8e5d', '#a77350', '#c99d68'),
        (402, 'Smoked oak', '#69504c', '#594047', '#785953'),
        (72, 'Kitchen checker', '#a6acaa', '#666d72', '#c1c4b9'),
        (428, 'Slate', '#657580', '#4b5866', '#73848e'),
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
                        d.line(((joint + 5) % 12, yy + 2, (joint + 5) % 12 + 3, yy + 2), fill=grain)
                else:
                    for i in range(2):
                        for j in range(2):
                            xx, yy = i * 8, j * 8
                            d.rectangle((xx, yy, xx + 7, yy + 7), fill=color if (i + j) % 2 else grain)
                            d.line((xx, yy, xx + 7, yy), fill=seam)
                            d.line((xx, yy, xx, yy + 7), fill=seam)
    for top, name, color, shadow in [(193, 'Ivory wallpaper', '#e6c4a1', '#c7a183'),
                                      (87, 'Mulberry wall', '#96565b', '#6f424f'),
                                      (471, 'Ceramic wall', '#d2d8cc', '#abb8af')]:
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
            d.rectangle((1, 0, right, 8), fill=color, outline=INK)
            for x in range(2, right, 2):
                d.line((x, 6, x, 9 + x % 3), fill=shine)
        else:
            d.rectangle((1, 0, right, 4), fill=WOOD_DARK, outline=INK)
            for x in (2, right - 2):
                d.rectangle((x, 4, x + 1, 11), fill=INK)
                d.point((x, 5), fill=shine)
        return im
    top = 0 if row == 'mid' else 2
    bottom = 14 if row == 'small' else 15
    d.rectangle((1, top, right, bottom), fill=color)
    for x in (1, right):
        d.line((x, top, x, bottom), fill=INK)
    if top:
        d.line((2, top, right - 1, top), fill=INK)
        d.line((2, top + 1, right - 1, top + 1), fill=shine)
    if row == 'small':
        d.line((2, bottom, right - 1, bottom), fill=WOOD_DARK)
    for y in range(4, bottom, 4):
        if check:
            for x in range(2 + ((y // 4) % 2) * 4, right, 8):
                d.rectangle((x, y, min(x + 3, right - 1), min(y + 2, bottom)), fill=shine)
        elif not cloth:
            d.line((3 + y % 3, y, right - 2, y), fill=shine)
    return im


def furniture():
    styles = [
        ([553, 569, 585, 539, 555, 550, 551, 566, 567, 582, 583], 'Oak', '#bb8352', '#ce9962'),
        ([596, 612, 628, 542, 558, 593, 594, 609, 610, 625, 626], 'Honey', '#ad7046', '#c48a54'),
        ([601, 617, 633, 571, 587, 598, 599, 614, 615, 630, 631], 'Cherry', '#9e5951', '#b8725d'),
        ([548, 564, 580, 574, 590, 545, 546, 561, 562, 577, 578], 'Walnut', '#725049', '#896058'),
    ]
    for frames, name, color, shine in styles:
        for i, row in enumerate(('top', 'mid', 'legs', 'small', 'legs')):
            tile('generic', frames[i], f'{name} table {row}', table_row(1, row, color, shine))
        for i, row in enumerate(('top', 'mid', 'legs')):
            split('generic', frames[5 + i * 2:7 + i * 2], f'{name} long table {row}', table_row(2, row, color, shine))
    for i, (name, color, shine) in enumerate([
        ('Burgundy', '#833f53', '#ad5d6c'), ('Linen', '#e0caae', '#fcf0d3'),
        ('Red check', '#a94f58', '#e5aba0'), ('Pink check', '#ce8c93', '#f1c2b0'),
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
        panel(d, (0, 0, 15, 15), color, highlight)
        return d

    for f, name in [(100, 'Left worktop'), (101, 'Steel worktop'), (102, 'Right worktop')]:
        d = piece(f, name)
        d.line((1, 13, 14, 13), fill=LIGHT)
    for f in (103, 104):
        d = piece(f, 'Cabinet front')
        for y in (2, 8):
            panel(d, (2, y, 13, y + 5), STEEL, LIGHT, DARK)
            d.line((6, y + 3, 9, y + 3), fill=INK)
    for f, name, color in [(184, 'Gas range', DARK), (185, 'Gas range (alternate)', DARK), (216, 'Induction range', '#455d70')]:
        d = piece(f, name)
        d.rectangle((1, 2, 14, 12), fill=color, outline=INK)
        for x in (3, 9):
            for y in (3, 8):
                d.ellipse((x, y, x + 3, y + 3), outline=GLASS if f == 216 else LIGHT)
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
            d.ellipse((x - 2, 6, x + 2, 10), fill=GOLD if i else '#e49e9b')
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
        color = '#ac7051'
        im = table_row(2, ('top', 'mid', 'small')[i], color, GOLD)
        split('kitchen', frames, 'Walnut bar counter', im)
    for f, name in [(236, 'Bottle set'), (400, 'Glass bottle'), (569, 'Iced glass')]:
        d = tile('kitchen', f, name)
        panel(d, (4, 6, 11, 13), TEAL if f != 569 else GLASS, LIGHT)
        if f != 569:
            d.rectangle((6, 2, 9, 6), fill=TEAL, outline=INK)
            d.line((6, 10, 9, 10), fill=CREAM, width=2)

    for f, name in [(0, 'Takeout plate'), (354, 'Plate stack'), (778, 'Burger'),
                    (385, 'Garden salad'), (368, 'Stir fry'), (780, 'Fries'), (744, 'Strawberry cake')]:
        d = tile('kitchen', f, name)
        d.ellipse((1, 8, 14, 14), fill=LIGHT, outline=INK)
        d.arc((2, 8, 13, 13), 180, 355, fill=CREAM)
        if f == 354:
            d.ellipse((2, 5, 13, 11), fill='#f0e8d7', outline=INK)
            d.arc((4, 7, 11, 10), 180, 355, fill=STEEL)
        elif f == 778:
            d.rounded_rectangle((3, 5, 12, 11), 2, fill=GOLD, outline=INK)
            d.line((4, 8, 11, 8), fill=GREEN)
            d.line((4, 9, 11, 9), fill=WOOD_DARK)
            d.point([(6, 6), (9, 6)], fill=CREAM)
        elif f in (385, 368):
            d.ellipse((3, 5, 12, 11), fill=GREEN if f == 385 else WOOD, outline=INK)
            d.point([(5, 7), (8, 8), (10, 7), (7, 9)], fill=GOLD if f == 368 else RED)
            d.point([(5, 8), (8, 6), (9, 9)], fill=CREAM)
        elif f == 780:
            for x, y in [(5, 4), (7, 2), (9, 4), (10, 3)]:
                d.line((x, y, x, 9), fill=GOLD)
            d.polygon([(4, 7), (11, 7), (10, 12), (5, 12)], fill=RED, outline=INK)
            d.point((7, 9), fill=CREAM)
        elif f == 744:
            d.polygon([(4, 7), (8, 3), (12, 7), (12, 11), (4, 11)], fill=CREAM, outline=INK)
            d.line((5, 9, 11, 9), fill='#e98a8e')
            d.point((8, 4), fill=RED)


def bar():
    for row in range(4):
        d = tile('extras', row, 'Fryer vat' if row < 2 else 'Fryer cabinet')
        panel(d, (0, 0, 15, 15), STEEL, LIGHT)
        if row < 2:
            panel(d, (2, 2, 13, 11), '#ab7741', GOLD)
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
    drinks = [
        ('Coffee', '#75473c'), ('Hot tea', '#be8252'), ('Cola', '#623840'),
        ('Lemonade', '#e5cd65'), ('Orange juice', '#eda256'), ('Milkshake', '#e09cad'),
        ('Draft beer', GOLD), ('Red wine', '#943c55'), ('White wine', '#dfc47a'),
        ('Martini', '#65b3bc'), ('Whiskey', '#c4824c'), ('Sparkling water', GLASS),
    ]
    for i, (name, color) in enumerate(drinks):
        d = tile('extras', 16 + i, name)
        if i in (0, 1, 6):
            if i == 1:
                d.ellipse((2, 11, 13, 14), fill=LIGHT, outline=INK)
            d.rounded_rectangle((9, 6, 13, 10), 1, fill=CREAM, outline=INK)
            panel(d, (3, 5, 10, 12), GOLD if i == 6 else CREAM, LIGHT)
            d.line((4, 6, 9, 6), fill=CREAM if i == 6 else color)
            if i == 0:
                d.point([(6, 2), (7, 3)], fill=STEEL)
        elif i in (7, 8, 9):
            rim = [(3, 4), (12, 4), (9, 8), (6, 8)] if i == 9 else [(4, 3), (11, 3), (11, 8), (8, 10), (4, 8)]
            d.polygon(rim, outline=INK, fill=color)
            d.line((5, 5, 10, 5), fill=CREAM)
            d.line((8, 9, 8, 13), fill=INK)
            d.line((5, 13, 10, 13), fill=STEEL)
            if i == 9:
                d.point((8, 5), fill=GREEN)
        else:
            bottom = 12 if i == 10 else 14
            d.polygon([(3, 4), (12, 4), (11, bottom), (5, bottom)], fill=color, outline=INK)
            d.line((5, 6, 5, bottom - 2), fill=CREAM)
            if i in (2, 3, 5):
                d.line((9, 7, 10, 2), fill=RED)
            if i == 5:
                d.ellipse((4, 3, 10, 6), fill=CREAM)
                d.point((7, 2), fill=RED)
            if i in (2, 10, 11):
                d.point([(8, 8), (9, 10), (7, 11)], fill=LIGHT)



DIRS = ('right', 'up', 'left', 'down')
POSES = [(d, False) for d in DIRS] + [(d, True) for d in DIRS]
SKIN = ['#f1c098', '#d79471', '#b67558', '#925c4e', '#75483f',
        '#f3d5ad', '#c08362', '#a0614f', '#dfaa7e']
HAIR = ['#413041', '#684342', '#96634e', '#d0a567', '#6d3d51', '#aca5a1', '#302b3e']


def character_layer(category, direction, seated, kid, style, variant=1, step=0, uniform=None):
    im = blank(16, 32)
    d = ImageDraw.Draw(im)
    # Draw profiles facing right once, then mirror the whole layer.
    side = direction in ('right', 'left')
    back = direction == 'up'
    stride = (0, 1, 2, 0, -1, -2)[step]
    bob = 1 if step in (1, 4) else 0
    y = (10 if kid else 6) + (2 if kid and seated else 3 if seated else 0) + bob
    head_left, head_right = (5, 12) if side else (4, 11)
    shoulders = y + 9
    waist = min(26, y + (14 if kid else 17))
    hip = 28 if seated else 27
    tone = SKIN[(style - 1) % len(SKIN)]
    hue = PALETTE[(style * 3 + variant - 4) % len(PALETTE)]
    hair = HAIR[(variant - 1) % len(HAIR)]
    if category == 'body':
        d.rounded_rectangle((head_left, y, head_right, y + 9), 2, fill=tone, outline=INK)
        if side and not back:
            d.point((head_right + 1, y + 5), fill=tone)
        d.rectangle((7, y + 8, 9, shoulders + 2), fill=tone, outline=INK)
        d.rounded_rectangle((4, shoulders + 1, 11, waist), 2, fill=tone, outline=INK)
        reach = 2 if seated and side else 0
        d.line((5, shoulders + 4, 4 + reach, waist + 1), fill=tone, width=2)
        d.line((10, shoulders + 3, 11 + reach, waist), fill=tone, width=2)
    elif category == 'eyes' and not back:
        eye = ('#3c3242', '#354c54', '#505d3f', '#693e46', '#5b4e6d', '#695249', '#284c53')[(style - 1) % 7]
        d.point([(10, y + 5)] if side else [(5, y + 5), (10, y + 5)], fill=eye)
        if style in (2, 5, 7):
            d.point((9 if side else 6, y + 5), fill=CREAM)
    elif category == 'outfit':
        if uniform:
            hue = CREAM if uniform in ('chef', 'waiter') else (TEAL if uniform == 'host' else DARK)
        if seated and side:
            d.line((8, waist, 12, hip), fill=INK, width=4)
            d.line((12, hip, 12, 30), fill=DARK, width=2)
        elif not seated:
            swing = stride if side else abs(stride) // 2
            for x, dx in [(6, swing), (9, -swing)]:
                d.line((x, waist - 1, x + dx, 30), fill=INK, width=3)
                d.line((x + dx - 1, 30, x + dx + 1, 30), fill=DARK)
        elif not back:
            for x in (6, 9):
                d.line((x, waist, x, 30), fill=INK, width=2)
        d.rounded_rectangle((3, shoulders + 1, 12, waist), 2, fill=hue, outline=INK)
        d.line((5, shoulders + 2, 10, shoulders + 2), fill=LIGHT if uniform else PALETTE[(style + variant) % 10])
        if uniform in ('waiter', 'chef', 'bar') and not back:
            apron = DARK if uniform == 'waiter' else (TEAL if uniform == 'bar' else PALETTE[variant % 10])
            d.rectangle((6, shoulders + 4, 9, waist - 1), fill=apron)
            d.point((9, shoulders + 3), fill=GOLD)
        elif style % 4 == 0:
            d.line((5, waist - 2, 10, waist - 2), fill=CREAM)
        elif style % 4 == 1 and not back:
            d.line((8, shoulders + 3, 8, waist - 1), fill=DARK)
        elif style % 4 == 2:
            d.rectangle((5, shoulders + 4, 6, min(waist - 1, shoulders + 5)), fill=GOLD)
        if seated and side:
            d.line((10, shoulders + 4, 13, shoulders + 6), fill=hue, width=2)
        if uniform == 'waiter' and side:
            d.line((10, shoulders + 5, 15, shoulders + 5), fill=LIGHT)
    elif category == 'hairstyle':
        silhouette = style % 7
        d.rounded_rectangle((head_left - (silhouette == 2), y - 1, head_right, y + (7 if back else 3)), 2, fill=hair, outline=INK)
        d.line((head_left + 1, y, head_right - 2, y), fill=HAIR[variant % 7] if variant == 6 else hair)
        if back:
            d.rectangle((head_left + 1, y + 5, head_right - 1, y + 8), fill=hair)
        if silhouette in (1, 3, 6):
            d.line((head_left, y + 2, head_left, y + 7 + (silhouette == 3)), fill=hair, width=2)
        if silhouette == 3 and not side:
            d.line((head_right, y + 2, head_right, y + 8), fill=hair, width=2)
        if silhouette == 4:
            d.ellipse((7, y - 3, 10, y + 1), fill=hair, outline=INK)
        if silhouette == 5 and not back:
            d.point((head_right - 1, y + 4), fill=hair)
    elif category == 'accessory':
        if uniform == 'chef' or style == 18:
            d.rounded_rectangle((4, y - 4, 11, y + 1), 2, outline=INK, fill=CREAM)
            d.line((6, y - 2, 9, y - 2), fill=LIGHT)
        elif style in (4, 5, 6, 8, 11):
            d.rounded_rectangle((4, y - 3, 11, y + 1), 2, outline=INK, fill=hue)
            if style != 11 and not back:
                d.line((4, y + 1, 13 if side else 11, y + 1), fill=hue)
        elif style in (15, 16):
            if not back:
                for x in ([9] if side else [4, 9] if style == 15 else [9]):
                    d.rectangle((x, y + 4, x + 2, y + 6), outline=INK)
        elif style in (12, 13, 17):
            if not back:
                d.line((8 if side else 5, y + 7, 11 if side else 10, y + 7), fill=GLASS if style == 17 else hair, width=2)
        elif style == 3:
            if back:
                panel(d, (5, shoulders + 3, 10, waist), hue, CREAM)
            else:
                d.line((5, shoulders + 3, 5, waist - 1), fill=hue)
        elif style == 14:
            d.point([(4, waist - 1), (11, waist - 1)], fill=hue)
        elif style == 19:
            d.polygon([(6, y), (8, y - 4), (11, y)], fill=hue, outline=INK)
        else:
            d.ellipse((5, y - 2, 8, y + 1), fill=hue, outline=INK)
            d.point((6, y - 1), fill=GOLD)
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if direction == 'left' else im


def js_catalog():
    import subprocess
    command = '''
      import { CHARACTERS } from './src/data/catalog.js';
      import { CATEGORIES } from './src/data/characterGenerator.js';
      console.log(JSON.stringify({ CHARACTERS, CATEGORIES }));
    '''
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', command], cwd=ROOT))


def characters():
    catalog = js_catalog()
    names = catalog['CHARACTERS'] + ['Waiter']
    roles = {'Waiter': 'waiter', 'Host': 'host', 'Bartender': 'bar',
             'GrillCook': 'chef', 'FryCook': 'chef', 'SauteCook': 'chef',
             'SaladCook': 'chef', 'PastryCook': 'chef', 'RunnerA': 'runner', 'RunnerB': 'runner'}
    atlas = blank(32 * 16, len(names) * 32)
    frames = {}
    for i, name in enumerate(names):
        key = ''.join(c for c in name.lower() if c.isalnum())
        kid = name.lower().startswith('kid')
        uniform = roles.get(name)
        skin = 1 + (i * 5 + i // 3) % len(SKIN)
        hairstyle = 1 + (i * 3) % 14
        color = 6 if name == 'Old_woman_Jenny' else 1 + (i * 4) % len(HAIR)
        options = [
            ('body', skin, 1), ('eyes', i % 7 + 1, 1),
            ('outfit', i + 1, i % 4 + 1), ('hairstyle', hairstyle, color),
        ]
        if uniform == 'chef':
            options.append(('accessory', 18, 1))
        elif name in ('Old_woman_Jenny', 'Conference_man', 'Rob'):
            options.append(('accessory', 15, 1))
        frame_specs = [(d, False, 0) for d in DIRS] + [(d, True, 0) for d in DIRS]
        frame_specs += [(d, False, n) for d in DIRS for n in range(6)]
        for col, (d, sit, step) in enumerate(frame_specs):
            pos = (col * 16, i * 32)
            for category, style, v in options:
                atlas.alpha_composite(character_layer(category, d, sit, kid, style, v, step, uniform), pos)
        for suffix, offset, count in [('idle', 0, 4), ('sit', 4, 4), ('run', 8, 24)]:
            frames[f'{key}_{suffix}'] = {
                'frame': {'x': offset * 48, 'y': i * 96, 'w': count * 48, 'h': 96},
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
                style = int(entry.get('style', entry['id']))
                variant = entry.get('color', 1)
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
                    icon.putalpha(icon.getchannel('A').point(lambda a: int(a * (1 - t) * 3)))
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


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n',
                    encoding='utf-8', newline='\n')


def write_sheets():
    summary = []
    for key, (path, cols, theme, frames) in SHEETS.items():
        rows = max(frames) // cols + 1
        atlas = blank(cols * 16, rows * 16)
        details = {}
        for frame, (name, im) in sorted(frames.items()):
            x, y = frame % cols, frame // cols
            atlas.alpha_composite(im, (x * 16, y * 16))
            # Give the editor semantic names while preserving existing frame IDs.
            fill = sum(1 for a in im.getchannel('A').getdata() if a) / 256
            details[frame] = {'name': name, 'fill': round(fill, 3)}
        save(atlas, path)
        detail = f'game-assets/asset-index/{key}.json'
        kind = 'tileset' if key.startswith('room_') else 'objects'
        write_json(ROOT / detail, dict(key=key, cols=cols, rows=rows, tile=48, frames=details, objects=[]))
        summary.append(dict(key=key, path='game-assets/art/' + path, kind=kind, tile=48, width=cols * 48,
                            height=rows * 48, cols=cols, rows=rows, frameCount=cols * rows,
                            nonEmptyCount=len(frames), namedFrames=list(details), theme=theme, detail=detail))
    write_json(ROOT / 'game-assets/asset-index.json', dict(generatedBy='tools/build_original_art.py', tile=48, sheets=summary))


def write_cache_manifest():
    paths = [p for p in ART.rglob('*') if p.is_file() and p.name != 'cache.json']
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
