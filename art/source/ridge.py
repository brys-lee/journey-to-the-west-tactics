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
    "ridge_paving": (in_yellow(lambda: temple.floor(12)), "floor"),
}

PROPS = {
    "ridge_boulder_1": (lambda: boulder([(27, 64, 17, 36, 3), (47, 69, 10, 17, -1)], 3), "blocked"),
    "ridge_boulder_2": (lambda: boulder([(36, 63, 18, 29, -4), (17, 68, 9, 19, 2)], 5), "blocked"),
    "ridge_boulder_3": (lambda: boulder([(32, 66, 15, 45, 5), (47, 70, 7, 11, 0), (16, 70, 6, 9, 0)], 8), "blocked"),
    "ridge_pillar": (pillar, "blocked"),
    "ridge_post": (post, "blocked"),
}
