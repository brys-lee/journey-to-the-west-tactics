"""Yellow Wind Ridge: bare yellow rock, sand, boulders and broken pillars for the second battle.

Made the same way as the Burning Temple in temple.py, and on the same grid.
"""
from contextlib import contextmanager

import numpy as np

import temple
from pixel import Sprite, ramp
from temple import H, W, X, Y, Noise, cells, colours, finish, standing

ROCK = ramp("2a1a10 4a311c 6f4d2a 94703c b8924f d0ad68 e6cb8c")
SAND = ramp("6a4a26 8f6b36 b48d4a cda961 dfc27c eed9a0")
OCHRE = ramp("1d1210 39231a 5d3b24 835a33 a87c46 c89d5f e2c084")
ROPE = ramp("2a1c12 5a4024 8c6a3c b8965a dcc08a")


@contextmanager
def yellow():
    """Draws the temple's pieces in the ridge's own stone."""
    old = temple.STONE, temple.CARVED
    temple.STONE, temple.CARVED = ROCK, ROCK
    yield
    temple.STONE, temple.CARVED = old


def bare(seed, sand=0.62, cracks=0.022):
    """Weathered rock: broad worn layers, a few cracks, and sand gathered in the hollows."""
    n = Noise(seed)
    worn = n.rough(X / 19, Y / 11)
    layers = 0.05 * np.sin((Y + 9 * n(X / 21, Y / 13)) * 0.55)
    top = colours(ROCK, 0.56 + 0.17 * (worn - 0.5) + 0.6 * layers + 0.07 * (n(X / 2.5, Y / 2) - 0.5))
    split = np.abs(n.rough(X / 23 + 5, Y / 15 + 3) - 0.5) < cracks
    lit = np.roll(split, 1, 0) & ~split
    top[lit] = np.minimum(top[lit] * 1.14, 255)
    top[split] = colours(ROCK, 0.34 + 0.15 * worn)[split]
    drift = n.rough(X / 15 + 9, Y / 8 + 2) + 0.06 * (n(X / 3, Y / 2) - 0.5)
    ripple = 0.08 * np.sin((X * 0.35 + Y * 1.3 + 7 * n(X / 12, Y / 9)))
    m = drift > sand
    top[m] = colours(SAND, 0.42 + ripple + 0.3 * (drift - sand))[m]
    return finish(top, seed)


def rubble():
    p = Sprite(W, H)
    for x, y, r in ((20, 60, 6), (43, 58, 7), (31, 67, 8), (49, 68, 5), (15, 69, 4), (33, 55, 4)):
        p.blob([(x - r, y + 1), (x - r * 0.6, y - r * 0.8), (x + r * 0.2, y - r), (x + r, y - r * 0.2), (x + r * 0.7, y + r * 0.6), (x - r * 0.4, y + r * 0.7)], OCHRE, r * 0.7, smooth=False)
    return temple.on_top(bare(37), p)


def quicksand():
    """Wet sand turning slowly round a sinking middle."""
    n = Noise(63)
    dx, dy = (X - 0.5) / 27, Y / 13.5
    d = np.hypot(dx, dy) + 0.10 * (n.rough(X / 13, Y / 7) - 0.5)
    turn = np.arctan2(dy, dx)
    swirl = np.sin(d * 17 - turn * 2 + 1.2 * n(X / 9, Y / 6))
    top = colours(SAND, 0.60 + 0.05 * swirl)
    pool = d < 0.86
    wet = colours(SAND, np.clip(0.10 + 0.40 * d + 0.12 * swirl, 0, 1)) * 0.86
    top[pool] = wet[pool]
    top[(d >= 0.86) & (d < 0.93)] = colours(SAND, 0.88 + 0 * X)[(d >= 0.86) & (d < 0.93)]
    top[d < 0.17] = colours(ROCK, 0.16 + 0 * X)[d < 0.17]
    return finish(top, 63)


CACTUS = ramp("10201a 1d3d2b 2f6040 4b8450 7aa962 b3cf84")
FLOWER = ramp("4a1230 8f2350 cc4a72 f08aa0")


def cactus():
    """Low prickly pears round the edge, so that whoever stands in the middle can still be seen."""
    p = Sprite(W, H)
    for x, y, r, k in ((17, 56, 5.5, 1), (45, 55, 6, 1), (31, 52, 5, 0), (12, 65, 4.5, 0), (51, 65, 5, 1), (23, 72, 4.5, 1), (41, 72, 4.5, 0)):
        p.ell(x, y, r * 0.85, r * 1.15, CACTUS)
        p.ell(x - r * 0.7, y - r * 1.0, r * 0.55, r * 0.75, CACTUS)
        p.ell(x + r * 0.75, y - r * 0.8, r * 0.5, r * 0.7, CACTUS)
        for a, b in ((-2, -2), (1, 0), (-1, 3), (2, -3)):
            p.px([(int(x + a), int(y + b))], temple.BONE, 4)
        if k:
            p.ell(x + r * 0.75, y - r * 1.6, 1.7, 1.4, FLOWER, bias=1)
    return temple.on_top(bare(44, sand=0.5), p)


SHELL = ramp("120b14 2a1626 4b2436 7a3a3c a95c44 d08a58")


def scorpions():
    """A dark hole in the sand with scorpions around it."""
    p = Sprite(W, H)
    p.ell(32, 62, 11, 5.5, SAND, bias=1)
    p.ell(32, 62.5, 7.5, 3.4, temple.SOOT, bias=-1)
    for x, y, s in ((17, 58, 1), (47, 57, -1), (22, 71, 1), (45, 70, -1)):
        for k in (-2, 0, 2):  # legs
            p.stroke([(x + k, y - 3), (x + k * 1.3, y + 3)], SHELL, 2)
        p.ell(x, y, 4.2, 2.3, SHELL, bias=1)
        for d in (-2, 2):  # claws
            p.ell(x + 6 * s, y + d * 1.1, 1.6, 1.1, SHELL, bias=1)
        p.limb([(x - 4 * s, y, 1.4), (x - 7 * s, y - 3, 1.2), (x - 6 * s, y - 7, 1.1), (x - 3 * s, y - 7, 0.9)], SHELL, bias=1)
        p.px([(int(x - 2 * s), int(y - 7))], temple.BONE, 4)
    return temple.on_top(bare(57, sand=0.40, cracks=0), p)


def boulder(shape, seed):
    """Rounded, wind-cut rocks, big enough to hide behind. shape: x, foot, half the width, height, lean."""
    p = Sprite(W, H)
    rng = np.random.default_rng(seed)
    for x, y, r, h, lean in sorted(shape, key=lambda s: s[1]):
        p.blob([(x - r, y - 1), (x - r * 1.02 + lean * 0.3, y - h * 0.5), (x - r * 0.55 + lean, y - h * 0.92), (x + r * 0.2 + lean, y - h),
                (x + r * 0.8 + lean * 0.5, y - h * 0.7), (x + r, y - h * 0.25), (x + r * 0.8, y + 3), (x, y + r * 0.36), (x - r * 0.7, y + 3)], OCHRE, r * 0.8, smooth=False)
        for k in range(2, int(h / 7) + 1):  # the layers the wind has cut
            lift = y - k * 6.5 + rng.uniform(-1, 1)
            p.shift([(x - r, lift), (x, lift + 3), (x + r, lift - 1)], -1)
            p.shift([(x - r, lift + 1), (x, lift + 4), (x + r, lift)], 1)
    return standing(p, 24)


def pillar():
    p = Sprite(W, H)
    c, w = 32, 10
    p.blob([(c - w - 5, 65), (c + w + 5, 65), (c + w + 6, 72), (c, 77), (c - w - 6, 72)], ROCK, 4, smooth=False)
    p.blob([(c - w, 68), (c - w, 34), (c - 5, 29), (c, 33), (c + 4, 24), (c + w, 30), (c + w, 68), (c, 72)], ROCK, w, smooth=False)
    for x in (-5, 1, 6):
        p.shift([(c + x, 36), (c + x, 68)], -1)
    for y in (45, 60):
        p.stroke([(c - w, y), (c, y + 4), (c + w, y)], ROCK, 1, clip=True)
    p.blob([(48, 66), (55, 63), (59, 67), (55, 72), (48, 71)], ROCK, 4, smooth=False)
    return standing(p, 22)


def post():
    p = Sprite(W, H)
    p.limb([(32, 69, 3.4), (32, 45, 3.2), (33, 14, 3)], temple.WOOD)
    p.limb([(23, 23, 2), (43, 21, 2)], temple.WOOD)
    for y in (17, 27):
        p.stroke([(29, y), (33, y + 2), (37, y - 1)], ROPE, 3, 2)
    for x, y, r in ((24, 69, 5), (40, 70, 5), (32, 73, 5)):
        p.ell(x, y, r, r * 0.7, OCHRE)
    return standing(p, 14)


# Lingji's temple, seen from the front. It covers several hexes, so it has a canvas of its own. HOUSE: its size, and the
# middle of the hex it stands on.
HOUSE = (200, 180), (100, 166)
PLASTER = ramp("2a1d14 5a4128 86663e ab8a58 c9ab78 dec79a")
TILE = ramp("0d1f1f 17363a 23524f 34726a 519485 7fb6a0")


def house():
    p = Sprite(*HOUSE[0])
    flat = dict(smooth=False)
    # Stone steps and the platform.
    p.blob([(20, 151), (180, 151), (184, 168), (16, 168)], ROCK, 4, **flat)
    p.stroke([(18, 159), (182, 159)], ROCK, 1)
    for x in range(26, 180, 22):
        p.stroke([(x, 160), (x, 167)], ROCK, 1)
        p.stroke([(x + 11, 152), (x + 11, 158)], ROCK, 1)
    for k in range(3):
        p.blob([(74 - 3 * k, 154 + 6 * k), (126 + 3 * k, 154 + 6 * k), (128 + 3 * k, 162 + 6 * k), (72 - 3 * k, 162 + 6 * k)], ROCK, 2, bias=1, **flat)
    # Walls, and the dark inside.
    p.blob([(34, 90), (166, 90), (166, 151), (34, 151)], PLASTER, 5, **flat)
    p.fur(4, 60, length=3, lean=(0.9, 0.2))
    p.blob([(34, 140), (166, 140), (166, 151), (34, 151)], ROCK, 3, bias=-1, **flat)
    p.blob([(74, 96), (126, 96), (126, 152), (74, 152)], temple.SOOT, 3, flat=1, **flat)
    p.blob([(80, 146), (120, 146), (126, 152), (74, 152)], temple.WOOD, 2, flat=1, line=False, **flat)
    for x in (44, 138):  # lattice windows
        p.blob([(x, 104), (x + 20, 104), (x + 20, 132), (x, 132)], temple.SOOT, 2, flat=1, **flat)
        for d in (5, 10, 15):
            p.stroke([(x + d, 104), (x + d, 132)], temple.LACQUER, 4)
        for d in (7, 14, 21):
            p.stroke([(x, 104 + d), (x + 20, 104 + d)], temple.LACQUER, 3)
        for a, b in (((x, 104), (x + 20, 104)), ((x, 132), (x + 20, 132)), ((x, 104), (x, 132)), ((x + 20, 104), (x + 20, 132))):
            p.stroke([a, b], temple.LACQUER, 4, 2)
    p.stroke([(52, 134), (50, 141), (54, 148)], PLASTER, 1)
    p.stroke([(146, 96), (149, 101)], PLASTER, 1)
    for x in (36, 71, 129, 164):  # pillars
        p.limb([(x, 92, 4), (x, 150, 4)], temple.RED)
        p.blob([(x - 6, 147), (x + 6, 147), (x + 7, 153), (x - 7, 153)], ROCK, 2, bias=1, **flat)
    p.blob([(28, 86), (172, 86), (172, 95), (28, 95)], temple.RED, 3, bias=-1, **flat)
    for x in range(36, 170, 9):
        p.px([(x, 90), (x + 1, 90), (x, 91), (x + 1, 91)], temple.GOLD, 3)
    # The roof: a shadow under the eaves, the tiles, and the ridge with its turned-up ends.
    eave = [(5, 76), (16, 84), (40, 89), (70, 91), (100, 92), (130, 91), (160, 89), (184, 84), (195, 76)]
    p.blob([*eave, (170, 90), (100, 97), (30, 90)], temple.SOOT, 2, flat=2, **flat)
    left = [(5 + 43 * t, 76 - 38 * t ** 1.7) for t in np.linspace(0, 1, 8)]
    right = [(200 - x, y) for x, y in left]
    p.blob([*left, (100, 40), *right[::-1], *eave[::-1]], TILE, 12, **flat)
    roof = p.last.copy()
    for k in range(-15, 16):  # rows of tiles run down from the ridge and spread out
        foot, head = 100 + k * 6.3, 100 + k * 3.4
        y = np.interp(foot, [q[0] for q in eave], [q[1] for q in eave])
        line = [(head, 40), (head + (foot - head) * 0.42, 40 + (y - 40) * 0.5), (foot, y)]
        p.shift(line, -1, 1, roof)
        p.shift([(a + 1, b) for a, b in line], 1, 1, roof)
        p.ell(foot, y, 2, 2, TILE, bias=1)
    p.shift([(30, 66), (100, 72), (170, 66)], -1, 1, roof)
    p.shift([(38, 54), (100, 57), (162, 54)], -1, 1, roof)
    for a, b in ((132, 62), (138, 66), (60, 70)):  # tiles the wind has taken
        p.blob([(a - 4, b - 3), (a + 4, b - 2), (a + 3, b + 4), (a - 3, b + 3)], temple.SOOT, 1, flat=2, **flat)
    for q in (left, right):
        p.limb([(x, y - 1, 2.4) for x, y in q], TILE, bias=1)
    p.limb([(40, 30, 1.6), (46, 37, 3), (70, 39, 3), (100, 39.5, 3), (130, 39, 3), (154, 37, 3), (160, 30, 1.6)], TILE, bias=1)
    p.stroke([(48, 41), (100, 43), (152, 41)], temple.GOLD, 2)
    p.ell(100, 32, 5, 5, temple.GOLD)
    p.limb([(100, 27, 1.8), (100, 21, 0.8)], temple.GOLD)
    for x in (5, 195):  # wind bells
        p.stroke([(x + (4 if x < 9 else -4), 80), (x + (4 if x < 9 else -4), 86)], temple.IRON, 1)
        p.ell(x + (4 if x < 9 else -4), 88, 2, 2.6, temple.GOLD)
    # The name board over the door.
    p.blob([(82, 84), (118, 84), (117, 97), (83, 97)], temple.LACQUER, 2, **flat)
    for x in (90, 100, 110):
        p.stroke([(x - 2, 88), (x + 2, 88)], temple.GOLD, 4)
        p.stroke([(x, 87), (x, 93)], temple.GOLD, 4)
        p.stroke([(x - 2, 92), (x + 2, 92)], temple.GOLD, 3)
    # Sand blown up against the walls.
    p.blob([(14, 169), (22, 160), (40, 157), (58, 163), (66, 170)], SAND, 5)
    p.blob([(140, 170), (156, 163), (176, 158), (187, 169)], SAND, 5)
    return p.image()


def house_bars():
    """What keeps Lingji in: bars across the door, a chain with a lock, and the demon's paper seals."""
    p = Sprite(*HOUSE[0])
    for x in (79, 93, 107, 121):
        p.limb([(x, 98, 1.5), (x, 152, 1.5)], temple.IRON)
    for y in (104, 146):
        p.limb([(74, y, 1.9), (126, y, 1.9)], temple.WOOD, bias=1)
    for i in range(14):
        t = i / 13
        p.ell(75 + 50 * t, 127 + 7 * (1 - (2 * t - 1) ** 2), 2, 1.4, temple.IRON, bias=1)
    p.blob([(95, 134), (105, 134), (105, 143), (95, 143)], temple.GOLD, 3, smooth=False)
    p.px([(99, 137), (100, 137), (99, 138), (100, 138), (100, 139)], temple.SOOT, 0)
    for x, lean in ((71, -2), (129, 2)):  # pasted on the pillars beside the door
        p.blob([(x - 5, 101), (x + 5, 101), (x + 5 + lean, 121), (x - 5 + lean, 121)], temple.BONE, 3, bias=1, smooth=False)
        for a, b in (((x - 2, 105), (x + 3, 105)), ((x, 104), (x + lean // 2, 117)), ((x - 3 + lean // 2, 110), (x + 3 + lean // 2, 110)), ((x - 2 + lean, 115), (x + 2 + lean, 115))):
            p.stroke([a, b], temple.RED, 3)
    return p.image()


def in_yellow(draw):
    def drawn():
        with yellow():
            return draw()
    return drawn


TILES = {
    **{f"ridge_floor_{i}": (in_yellow(lambda s=80 + i: bare(s)), "floor") for i in range(1, 6)},
    "ridge_sand": (in_yellow(lambda: bare(91, sand=0.42, cracks=0)), "floor"),
    "ridge_rubble": (in_yellow(rubble), "rough"),
    "ridge_spring": (in_yellow(temple.lotus), "floor"),
    "ridge_bridge": (in_yellow(temple.bridge), "floor"),
    "ridge_quicksand": (in_yellow(quicksand), "hazard"),
    "ridge_cactus": (in_yellow(cactus), "hazard"),
    "ridge_scorpions": (in_yellow(scorpions), "hazard"),
    "ridge_paving": (in_yellow(lambda: temple.floor(12)), "floor"),
}

PROPS = {
    "ridge_boulder_1": (lambda: boulder([(27, 64, 17, 36, 3), (47, 69, 10, 17, -1)], 3), "blocked"),
    "ridge_boulder_2": (lambda: boulder([(36, 63, 18, 29, -4), (17, 68, 9, 19, 2)], 5), "blocked"),
    "ridge_boulder_3": (lambda: boulder([(32, 66, 15, 45, 5), (47, 70, 7, 11, 0), (16, 70, 6, 9, 0)], 8), "blocked"),
    "ridge_pillar": (pillar, "blocked"),
    "ridge_post": (post, "blocked"),
    "ridge_temple": (house, "blocked"),
    "ridge_temple_bars": (house_bars, "blocked"),
}
ANCHORS = {"ridge_temple": HOUSE[1], "ridge_temple_bars": HOUSE[1]}
