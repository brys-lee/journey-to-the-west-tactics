"""The Burning Temple: scorched paving, lava, ash and fire for the cave map.

A hex top is 64 x 40 on screen, but the game reads it as 64 x 32 and repeats
every fifth row. Tops are drawn here at the full 40 rows and then lose exactly
the rows the game puts back, so the result is as sharp as the format allows.
"""
import math

import numpy as np
from PIL import Image

from pixel import Sprite, ramp

W, H = 64, 96
CX, CY = 32, 64  # the anchor: the centre of the hex top
TALL = 40
ROCK_BELOW = 16

STONE = ramp("0d0e14 1b1d27 2c2f3b 424552 5c5f6b 7d7f88 a5a5a8")
CARVED = ramp("0b0d10 171b1e 262c2f 384042 4c5555 656e6a 838a82")
ASH = ramp("26262d 3b3a42 55535a 727076 939094 b8b4b2")
SOOT = ramp("08070a 121014 1d1a1f 2b262b 3b3439")
LACQUER = ramp("100a0c 211214 3a1a1a 5a2622 7c382c 9c5240")
GOLD = ramp("3a2414 6b451c 9c6b28 cb9638 edc65e fff0ac")
WOOD = ramp("120c0c 231615 38241e 53372a 72503a 94704f")
RED = ramp("1f0a10 45111a 74202a a5332f cc5540 e88a5e")
IRON = ramp("0d0c12 1f1f28 353641 53555f 7a7d86 a9acb0")
BRONZE = ramp("120b0e 21141a 38221f 543226 74492e 9a6a3c c79a58")
BONE = ramp("1c181b 3a3234 5e5250 887a70 b0a08c d4c6a8")
LEAF = ramp("0f2420 1c4038 2f6552 4f8f70 86c49a")
PETAL = ramp("2f5a58 5f9a8c 9ccdb4 d2f0da f6fff0")
FIRE = ramp("7a1f12 b83a16 e0691e f59b34 ffd067 fff3b8")

# Every pixel of the top, measured from its centre.
Y, X = np.mgrid[0:TALL, 0:W]
X, Y = X - 31.5, Y - 19.5
INSET = np.floor(np.abs(Y) * 0.8)
TOP = np.abs(X) < 32 - INSET
KEPT = [math.ceil(r / 0.8) for r in range(32)]


class Noise:
    """Smooth random values that stay the same for the same seed."""

    def __init__(self, seed):
        self.grid = np.random.default_rng(seed).random((64, 64))

    def __call__(self, x, y):
        x, y = np.asarray(x, float) + 640, np.asarray(y, float) + 640
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        u, v = x - i, y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        g = lambda a, b: self.grid[b % 64, a % 64]
        return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v

    def rough(self, x, y):
        return (self(x, y) + self(x * 2 + 9, y * 2) / 2 + self(x * 4, y * 4 + 9) / 4) / 1.75


def colours(r, level):
    """level 0 to 1 -> colours from dark to light."""
    r = np.array(r, float)
    return r[np.clip((level * len(r)).astype(int), 0, len(r) - 1)]


def cells(seed, size):
    """Irregular stones: how far each pixel is from a joint, and a random value per stone."""
    rng = np.random.default_rng(seed)
    pts = [((i + rng.uniform(-0.34, 0.34)) * size, (j + rng.uniform(-0.34, 0.34)) * size)
           for i in range(-5, 6) for j in range(-5, 6)]
    d = np.array([np.hypot(X - a, Y * 1.6 - b) for a, b in pts])
    order = np.sort(d, axis=0)
    return order[1] - order[0], rng.random(len(pts))[d.argmin(axis=0)]


def paving(seed, size=23, level=0.43):
    """Worn square slabs laid on the diagonal."""
    n, rng = Noise(seed), np.random.default_rng(seed)
    u, v = (X + Y * 1.6) / 1.42 / size + 8.5, (Y * 1.6 - X) / 1.42 / size + 8.5
    a, b = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv, w = u - a, v - b, 1.25 / size
    joint = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)) < w
    lit = (fu < 2.4 * w) | (fv > 1 - 2.4 * w)
    tone = level + 0.16 * (rng.random((20, 20))[a, b] - 0.5) + 0.32 * (n.rough(X / 13, Y / 8) - 0.5)
    tone = tone + 0.06 * (n(X / 2.3, Y / 1.7) - 0.5) + 0.07 * lit
    return np.where(joint, 0.13 + 0.2 * n(X / 6, Y / 4), tone)


def finish(top, seed, edge=True):
    """Shade the rim so the grid reads, and put rock under the front."""
    top = top.copy()
    if edge:
        back = TOP & ~np.roll(TOP, 1, 0)
        front = TOP & ~np.roll(TOP, -1, 0)
        top[front] *= 0.62
        top[back] = np.minimum(top[back] * 1.25 + 6, 255)
    out = np.zeros((H, W, 4), np.uint8)
    y0 = CY - 16
    out[y0:y0 + 32, :, :3] = np.clip(top[KEPT], 0, 255)
    out[y0:y0 + 32, :, 3] = TOP[KEPT] * 255
    n = Noise(seed + 50)
    for x in range(W):
        rows = np.nonzero(out[:, x, 3])[0]
        side = 0.42 if x < 16 else 0.33 if x < 48 else 0.24
        for d in range(1, ROCK_BELOW + 1):
            out[rows.max() + d, x, :3] = colours(STONE, np.array(side + 0.3 * (n(x / 5, d / 9) - 0.5) - d * 0.012))
            out[rows.max() + d, x, 3] = 255
    return Image.fromarray(out)


# ---- ground --------------------------------------------------------------
def floor(seed):
    n = Noise(seed + 7)
    top = colours(STONE, paving(seed))
    dusty = n.rough(X / 17, Y / 10) + 0.05 * n(X / 3, Y / 2) > 0.71  # ash gathers in patches
    if (dusty & TOP).sum() < 150:  # a small patch looks like a mark, not like ash
        dusty[:] = False
    top[dusty] = colours(ASH, 0.12 + 0.55 * n.rough(X / 6, Y / 4))[dusty]
    return finish(top, seed)


def cracked(seed=21):
    """Paving broken open. Nothing glows, because this floor is safe to stand on."""
    n = Noise(seed)
    gap, stone = cells(seed, 15)
    top = colours(STONE, 0.35 + 0.18 * stone + 0.32 * (n.rough(X / 12, Y / 8) - 0.5))
    reach = np.hypot(X, Y * 1.6) + 16 * (n(X / 9, Y / 7) - 0.5)
    split = (gap < 1.7) & (reach < 27)
    lit = np.roll(split, 1, 0) & ~split
    top[lit] = np.minimum(top[lit] * 1.35, 255)
    top[split] = colours(SOOT, 0.1 + reach / 60)[split]
    return finish(top, seed)


def coals(seed=61):
    """The ground that burns: a bed of black coals, red underneath, ringed by paving."""
    n = Noise(seed)
    top = colours(STONE, paving(seed))
    gap, stone = cells(seed, 8)
    bed = np.hypot(X / 30, Y / 18.5) + 0.22 * (n(X / 7, Y / 5) - 0.5)
    top[bed < 1.04] *= 0.5
    heat = 0.5 - gap * 0.1 + 0.3 * (n.rough(X / 14, Y / 9) - 0.5) - 0.25 * bed
    m = bed < 0.95
    top[m] = colours(FIRE, np.clip(heat, 0.02, 0.5))[m]
    coal = m & (gap > 1.5)
    top[coal] = colours(SOOT, 0.2 + 0.75 * stone)[coal]
    top[coal & ~np.roll(coal, 1, 0)] = STONE[3]
    return finish(top, seed)


def lotus(seed=31):
    """The healing hex: a pale lotus still alive in the ash."""
    n = Noise(seed)
    top = colours(STONE, paving(seed))
    deep = 1.02 - np.hypot(X / 34, Y / 21) + 0.6 * (n.rough(X / 12, Y / 7) - 0.5)
    drift = 0.42 + 0.5 * (n.rough(X / 17 + Y / 11, Y / 4) - 0.5)
    m = deep > 0.24
    top[m] = colours(ASH, drift)[m]
    d = np.hypot(X, Y * 1.6)
    for r, k in ((25, 0.22), (19, 0.4), (13, 0.6)):  # its light on the ground
        top[(d < r) & TOP] += (np.array((70, 170, 140)) * k / 2.2)
    p = Sprite(W, H)
    for x, y, rx in ((18, 66, 6), (46, 67, 6), (32, 73, 8)):
        p.ell(x, y, rx, 2.8, LEAF, round=2)
    for x in (-8, 8, -4, 4, 0):
        p.blob([(32 + x, 69), (32 + x * 1.5 - 3, 62), (32 + x * 1.7, 55 + abs(x) * 0.7), (32 + x * 1.5 + 3, 62)], PETAL, 3, bias=1)
    p.px([(31, 66), (32, 66), (33, 66)], GOLD, 5)
    p.px([(17, 57), (45, 54), (50, 62), (23, 51), (37, 49)], PETAL, 4)
    return on_top(finish(top, seed), p)


def dais(seed=41):
    """The demon's platform: carved rings, inlaid with gold."""
    n = Noise(seed)
    top = colours(CARVED, 0.42 + 0.34 * (n.rough(X / 14, Y / 9) - 0.5))
    d, a = np.hypot(X, Y * 1.6), np.arctan2(Y * 1.6, X)
    line = (np.abs(d - 27) < 1) | (np.abs(d - 21) < 0.8)
    line |= (np.abs((a / math.pi * 12) % 1 - 0.5) < 0.12) & (d > 21) & (d < 27)
    line |= np.abs(d - (7 + 10 * np.abs(np.cos(a * 4)))) < 1
    under = np.roll(line, 1, 0) & ~line
    top[under] *= 0.55
    top[line] = colours(GOLD, 0.5 + 0.5 * (n(X / 7, Y / 5) - 0.4))[line]
    core = d < 5
    top[core] = colours(FIRE, 0.95 - d / 7)[core]
    return finish(top, seed)


def lava(seed):
    """Molten rock with a dark crust. It has no rim, so a stream joins up."""
    n = Noise(seed)
    gap, stone = cells(seed, 13)
    broad = n.rough(X / 24, Y / 14)
    crust = (gap > 4) & (broad > 0.36)
    top = colours(FIRE, np.clip(0.68 - gap * 0.045 + 0.4 * (broad - 0.5), 0.18, 0.93))
    top[crust] = colours(SOOT, 0.35 + 0.5 * stone)[crust]
    top[crust & ~np.roll(crust, -1, 0)] = FIRE[0]
    return finish(top, seed, edge=False)


def on_top(im, prop):
    """Lays outlined details on a tile."""
    im = im.copy()
    im.alpha_composite(prop.image())
    return im


def bridge(seed=71):
    """Scorched planks between two iron chains, for crossing from side to side."""
    n = Noise(seed)
    rng = np.random.default_rng(seed)
    plank = np.floor((X + 32) / 7).astype(int)
    across = (X + 32) % 7
    top = colours(WOOD, 0.68 + 0.26 * (rng.random(10)[plank] - 0.5) + 0.34 * (n(X / 1.6, Y / 9) - 0.5))
    burnt = n.rough(X / 13, Y / 10) > 0.66
    top[burnt] *= 0.5
    top[across < 1] = SOOT[0]
    top[(across >= 1) & (across < 2)] *= 1.3
    ends = np.abs(Y) > 19 - 2.5 * rng.random(10)[plank]  # planks of uneven length
    top[ends] = SOOT[0]
    out = finish(top, seed, edge=False)
    p = Sprite(W, H)
    for y, a, b in ((56, 12, 52), (75, 12, 52)):
        for x in range(a, b, 4):
            p.px([(x, y), (x + 1, y), (x + 2, y)], IRON, 4 if x % 8 else 3)
            p.px([(x + 1, y + 1), (x + 3, y)], IRON, 2)
        for x in (a - 1, b):
            p.limb([(x, y + 2, 2), (x, y - 5, 1.7)], IRON)
            p.ell(x, y - 5, 1.6, 1.6, GOLD)
    return on_top(out, p)


def skull(p, x, y, k=1.0):
    p.blob([(x - 6 * k, y - 2 * k), (x - 4 * k, y - 7 * k), (x, y - 8 * k), (x + 5 * k, y - 6 * k), (x + 6 * k, y - k),
            (x + 3 * k, y + 2 * k), (x + 3 * k, y + 5 * k), (x - 3 * k, y + 5 * k), (x - 4 * k, y + 2 * k)], BONE, 5 * k)
    for e in (-2.5, 2.5):
        p.ell(x + e * k, y - 1, 1.5 * k, 1.6 * k, BONE, flat=0, line=False)


def bones():
    p = Sprite(W, H)
    for a, b in (((13, 66), (28, 71)), ((36, 58), (50, 62)), ((33, 73), (46, 69))):
        p.limb([(*a, 2.1), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.2), (*b, 2.1)], BONE)
    skull(p, 24, 63)
    skull(p, 41, 68, 0.85)
    return on_top(floor(33), p)


def rubble():
    p = Sprite(W, H)
    for x, y, r, top in ((17, 65, 6, STONE), (46, 61, 6, CARVED), (30, 57, 5, STONE), (28, 71, 7, CARVED), (43, 72, 5, STONE)):
        p.blob([(x - r, y + 2), (x - r * 0.7, y - r * 0.6), (x + r * 0.2, y - r), (x + r, y - r * 0.2), (x + r * 0.8, y + r * 0.5), (x - r * 0.3, y + r * 0.7)],
               top, 4, smooth=False)
    p.limb([(11, 73, 2.4), (24, 77, 2.2)], LACQUER)  # a piece of fallen beam
    p.px([(12, 72), (15, 73)], FIRE, 3)
    return on_top(floor(35), p)


def wind_vent(seed=45):
    """A split in the floor where the black wind comes out."""
    n = Noise(seed)
    top = colours(STONE, paving(seed, level=0.34))
    d = np.hypot(X / 1.5, Y * 1.6) + 9 * (n(X / 6, Y / 4) - 0.5)
    top[d < 15] = colours(STONE, 0.62 - d / 60)[d < 15]
    top[d < 12] = colours(ramp("060409 0f0a1c 1d1438 33225e"), d / 14)[d < 12]
    return finish(top, seed)


# ---- things that stand on a tile -------------------------------------------
def flames(p, x, y, w, h, seed):
    rng = np.random.default_rng(seed)
    for tone, size in ((1, 1), (2, 0.8), (3, 0.6), (5, 0.34)):
        pts = [(x - w * size, y)]
        for i in range(5):
            u = -1 + i / 2
            pts.append((x + w * size * (u - 0.12), y - h * size * (0.35 + 0.1 * rng.random())))
            pts.append((x + w * size * u + rng.uniform(-1, 2), y - h * size * (1.05 - 0.55 * abs(u) + 0.2 * rng.random())))
        p.blob(pts + [(x + w * size, y)], FIRE, 3, flat=tone, line=False)


def scorch(p, r, soot, hot, seed):
    """Soot over one material, and embers in its cracks."""
    n = Noise(seed)
    y, x = np.mgrid[0:H, 0:W]
    m = p.rid == p._rid(r)
    s = m & (n.rough(x / 12, y / 12) > soot)
    p.rid[s] = p._rid(SOOT)
    p.tone[s] = np.clip(p.tone[s] - 1, 0, 4)
    v = np.abs(n.rough(x / 26 + 5, y / 30) - 0.5)
    e = m & (v < hot)
    p.rid[e] = p._rid(FIRE)
    p.tone[e] = np.where(v[e] < hot * 0.45, 4, 2)


def standing(p, rx, glow=0.0):
    """A prop with its shadow, and firelight on the floor around it."""
    y, x = np.mgrid[0:H, 0:W]
    out = np.zeros((H, W, 4), np.uint8)
    if glow:
        d = np.hypot(x - 31.5, (y - 64) * 1.6)
        for r, a in ((29, 26), (23, 52), (17, 78)):
            out[d < r] = (222, 110, 44, int(a * glow))
    out[((x - 33) / rx) ** 2 + ((y - 67) / (rx * 0.45)) ** 2 <= 1] = (6, 5, 14, 120)
    im = Image.fromarray(out)
    im.alpha_composite(p.image())
    return im


def lantern():
    p = Sprite(W, H)
    c, d = 32, 1  # d moves it down to the centre of the hex
    q = lambda *pts: [(c + x, y + d) for x, y in pts]
    p.blob(q((-12, 64), (12, 64), (14, 70), (0, 75), (-14, 70)), CARVED, 3, smooth=False)
    p.blob(q((-5, 42), (5, 42), (6, 65), (-6, 65)), CARVED, 6, smooth=False)
    p.blob(q((-13, 38), (13, 38), (9, 45), (0, 48), (-9, 45)), CARVED, 4, smooth=False)
    p.blob(q((-9, 22), (9, 22), (9, 39), (0, 42), (-9, 39)), CARVED, 7, smooth=False)
    p.blob(q((-6, 25), (6, 25), (6, 36), (0, 38), (-6, 36)), FIRE, 3, flat=1, smooth=False)
    p.blob(q((-4, 37), (-3, 30), (0, 25), (3, 30), (4, 37)), FIRE, 2, flat=3, line=False)
    p.blob(q((-2, 37), (0, 30), (2, 37)), FIRE, 2, flat=5, line=False)
    p.blob(q((0, 6), (4, 14), (18, 22), (14, 26), (0, 30), (-14, 26), (-18, 22), (-4, 14)), CARVED, 5, smooth=False, bias=1)
    p.ell(c, 7 + d, 3, 3, CARVED)
    return standing(p, 15, 1)


def burning_pillar(seed=8):
    p = Sprite(W, H)
    c, w = 32, 11
    p.blob([(c - w - 5, 66), (c + w + 5, 66), (c + w + 6, 72), (c, 77), (c - w - 6, 72)], LACQUER, 4, smooth=False)
    p.blob([(c - w, 68), (c - w, 30), (c - 6, 33), (c - 1, 27), (c + 5, 32), (c + w, 28), (c + w, 68), (c, 72)], LACQUER, w, smooth=False)
    for y in (43, 57):
        p.stroke([(c - w, y), (c, y + 4), (c + w, y)], LACQUER, 0, clip=True)
        p.stroke([(c - w, y + 1), (c, y + 5), (c + w, y + 1)], GOLD, 3, clip=True)
    scorch(p, LACQUER, 0.52, 0.022, seed)
    flames(p, c, 35, w - 1, 29, seed)
    return standing(p, 18, 1)


def chest():
    p = Sprite(W, H)
    # an open-topped view: lid, front, and the darker right end
    p.blob([(15, 57), (41, 62), (41, 77), (15, 71)], RED, 5, smooth=False)
    p.blob([(41, 62), (51, 56), (51, 70), (41, 77)], RED, 5, bias=-2, smooth=False)
    p.blob([(14, 56), (15, 48), (22, 43), (45, 47), (52, 52), (52, 57), (42, 63)], RED, 9, bias=1, smooth=False)
    p.stroke([(41, 62), (44, 53), (51, 52)], RED, 1)
    for a, b in ((19, 23), (34, 38)):  # gold bands
        p.blob([(a, 58), (b, 59), (b, 75), (a, 74)], GOLD, 3, smooth=False)
        p.blob([(a, 57), (a + 2, 47), (a + 6, 45), (b + 5, 46), (b + 1, 49), (b, 59)], GOLD, 3, smooth=False)
    p.stroke([(14, 57), (41, 63), (52, 57)], GOLD, 4, width=2)
    p.stroke([(15, 71), (41, 77), (51, 70)], GOLD, 2)
    p.ell(28.5, 62, 4.5, 4.5, GOLD, bias=1)
    p.px([(28, 62), (28, 63), (28, 64)], GOLD, 0)
    p.px([(17, 46), (46, 44), (31, 40)], GOLD, 5)
    return standing(p, 23, 0.5)


def pouch():
    p = Sprite(W, H)
    p.blob([(24, 58), (20, 66), (23, 74), (32, 77), (41, 74), (44, 66), (40, 58)], RED, 11,
           folds=[([(29, 58), (26, 68)], 2, 1.5), ([(36, 58), (38, 68)], 2, 1.5)])
    p.blob([(27, 57), (22, 49), (28, 51), (32, 47), (36, 51), (42, 49), (37, 57)], RED, 4, bias=1)
    p.limb([(26, 57, 1.5), (32, 58.5, 1.7), (38, 57, 1.5)], GOLD, bias=1)
    p.limb([(37, 58, 1), (43, 61, 1), (44, 66, 1.4)], GOLD, bias=1)
    p.ell(32, 67, 4, 4, GOLD)
    p.px([(32, 66), (31, 67), (32, 67), (33, 67), (32, 68)], RED, 1)
    p.px([(20, 53), (46, 55), (33, 43)], GOLD, 5)
    return standing(p, 15, 0.4)


def furnace(seed=9):
    """The Black Wind Demon's furnace: a bronze beast with fire in its mouth."""
    p = Sprite(W, H)
    for side in (-1, 1):
        q = lambda x: 32 + side * x
        p.limb([(q(17), 66, 4), (q(19), 75, 3.4)], BRONZE)
        p.limb([(q(15), 32, 4), (q(23), 24, 3), (q(24), 14, 1)], IRON, round=4)
        p.ell(q(19), 36, 5.5, 5.5, BRONZE)
    p.blob([(32, 22), (18, 26), (11, 40), (9, 58), (14, 72), (32, 77), (50, 72), (55, 58), (53, 40), (46, 26)], BRONZE, 15, bias=-1)
    scorch(p, BRONZE, 0.55, 0, seed)
    for side in (-1, 1):
        q = lambda x: 32 + side * x
        p.blob([(q(3), 38), (q(9), 32), (q(18), 33), (q(17), 37), (q(9), 38)], BRONZE, 3, bias=1)
        p.blob([(q(5), 42), (q(10), 39), (q(17), 39), (q(12), 43)], FIRE, 3, flat=4)
    p.blob([(32, 38), (26, 45), (28, 49), (36, 49), (38, 45)], BRONZE, 5, bias=1)
    p.px([(29, 47), (30, 47), (34, 47), (35, 47)], BRONZE, 0)
    p.blob([(32, 50), (19, 53), (16, 62), (20, 72), (32, 75), (44, 72), (48, 62), (45, 53)], BRONZE, 4, bias=1)
    p.blob([(32, 53), (22, 55), (19, 63), (23, 71), (32, 73), (41, 71), (45, 63), (42, 55)], FIRE, 3, flat=0)
    for tone, k in ((1, 1), (2, 0.8), (3, 0.6), (5, 0.32)):
        p.blob([(32 - 11 * k, 71), (32 - 9 * k, 71 - 10 * k), (32 - 4 * k, 71 - 8 * k), (32, 71 - 17 * k), (32 + 5 * k, 71 - 9 * k), (32 + 9 * k, 71 - 12 * k), (32 + 11 * k, 71)],
               FIRE, 3, flat=tone, line=False)
    for x in (23, 28, 36, 41):
        p.blob([(x - 2, 54), (x + 2, 54), (x, 61)], BONE, 2, smooth=False)
    p.blob([(24, 24), (27, 17), (37, 17), (40, 24), (32, 27)], BRONZE, 5, bias=1)
    flames(p, 32, 20, 5, 15, seed)
    return standing(p, 24, 1)


def low_flames():
    """Small flames over the coals. The game fades them in and out."""
    p = Sprite(W, H)
    for i, (x, y, w, h) in enumerate(((21, 60, 4, 12), (43, 61, 4, 14), (31, 69, 5, 17), (48, 70, 3, 8), (15, 69, 3, 8))):
        flames(p, x, y, w, h, 70 + i)
    p.px([(26, 46), (38, 42), (17, 43), (47, 41), (33, 36)], FIRE, 3)
    return p.image(outline=None)


def spikes(shape, seed):
    """Stalagmites, with heat showing low down. shape: x, y, radius, height, lean."""
    p = Sprite(W, H)
    for x, y, r, h, lean in sorted(shape, key=lambda s: s[1]):
        p.blob([(x - r, y), (x - r * 0.55, y - h * 0.45), (x + lean, y - h), (x + r * 0.5, y - h * 0.4), (x + r, y), (x, y + r * 0.45)],
               STONE, r, smooth=False)
    y, x = np.mgrid[0:H, 0:W]
    n = Noise(seed)
    m = (p.rid >= 0) & (y > 48) & (np.abs(n.rough(x / 14, y / 18) - 0.5) < 0.014)
    p.rid[m] = p._rid(FIRE)
    p.tone[m] = 2
    return standing(p, 22)
