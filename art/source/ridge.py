"""Yellow Wind Ridge: bare yellow rock, sand, boulders and broken pillars for the second battle.

Made the same way as the Burning Temple in temple.py, and on the same grid.
"""
from contextlib import contextmanager

import numpy as np

import house3d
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
    "ridge_temple": (house3d.house, "blocked"),
    "ridge_temple_inside": (house3d.house_inside, "blocked"),
    "ridge_temple_bars": (house3d.house_bars, "blocked"),
}
ANCHORS = {name: house3d.ANCHOR for name in PROPS if name.startswith("ridge_temple")}
