"""A picture for every item in game/src/rules/gear.js, and for the finds in data.js.

Each is 48 x 48, drawn with the same colours and light as the characters, so a
hero's own weapon matches the one in their hand. Names are the ids in the code.
"""
import math
from contextlib import contextmanager

import numpy as np

from cast import (AR, ASH, BEAR, BLU, BO, BROWN, CK, CL, CRM, CY, EM, FUR, GO, GR, GREY, HUM, INK, LE, PALE, PINK, PLUM,
                  RD, SAF, SNK, TEAL, TI, VI)
from pixel import Sprite, ramp

SIZE = 48
JADE = ramp("0c2420 164438 2a6c54 4e9a76 86c49c c4ecc8")
COPPER = ramp("241010 4c241a 7c4028 b0683e d89a66 f0c89c")
STRAW = ramp("2a1c10 543c1e 846430 b4924c d8bc74 f0dca0")
WOOD = ramp("1c100c 3a2218 5e3a26 865838 ae7e54 cca47a")
SKY = ramp("101828 20365a 3a5e8e 6490bc a0c4dc e0f0f4")
PEACH = ramp("3c141c 7c2c34 b85450 dc8468 f0b48c fce0b8")
BLOOD = ramp("1c060c 480c18 801822 b83030 e06450 f8b098")
LEAF = ramp("101c10 20381c 3a5c2a 60863c 90b058 c4d88c")
SOOT = ramp("08060c 120e18 1c1624 2a2034 3c3048 5a4a68")
NIGHT = ramp("0c0a1c 1a1840 2c2c68 4c509a 8488cc c8ccf4")
GOLD_GLOW = ramp("8a5a18 f0c040 fff4c0")


class Item(Sprite):
    def __init__(self):
        super().__init__(SIZE, SIZE)
        self.at = (0, 0, 0, 1)  # turn in degrees about the middle, then move, then size

    @contextmanager
    def placed(self, turn=0, dx=0, dy=0, k=1):
        old, self.at = self.at, (turn, dx, dy, k)
        yield
        self.at = old

    def _move(self, x, y):
        turn, dx, dy, k = self.at
        a, x, y = math.radians(turn), (x - 24) * k, (y - 24) * k
        return 24 + dx + x * math.cos(a) - y * math.sin(a), 24 + dy + x * math.sin(a) + y * math.cos(a)

    def _poly(self, pts, smooth=True):
        return super()._poly([self._move(x, y) for x, y in pts], smooth)

    def _limb(self, pts):
        return super()._limb([(*self._move(x, y), r * self.at[3]) for x, y, r in pts])

    def stroke(self, pts, r, tone, width=1, **k):
        return super().stroke([self._move(x, y) for x, y in pts], r, tone, width, **k)

    def px(self, dots, r, tone, glow=False):
        super().px([tuple(int(v) for v in self._move(x, y)) for x, y in dots], r, tone, glow)

    def bar(self, x0, y0, x1, y1, w, r, **k):
        """A straight rod."""
        return self.limb([(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12, w) for i in range(13)], r, **k)

    def box(self, x0, y0, x1, y1, r, round=3, **k):
        return self.blob([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r, round, smooth=False, **k)

    def hoop(self, cx, cy, rx, ry, w, r, start=0, end=360, **k):
        t = np.radians(np.linspace(start, end, 40))
        return self.limb([(cx + rx * math.cos(a), cy + ry * math.sin(a), w) for a in t], r, **k)

    def beads(self, cx, cy, rx, ry, n, size, r, start=0, end=360, every=None, other=None):
        """Beads on a loop. One in `every` is drawn with the ramp `other`."""
        for i in range(n):
            a = math.radians(start + (end - start) * i / n)
            self.ell(cx + rx * math.cos(a), cy + ry * math.sin(a), size, size,
                     other if every and i % every == 0 else r, bias=1)

    def gem(self, x, y, rx, ry, r, light=2):
        """A glowing stone from a three-colour ramp."""
        self.ell(x, y, rx, ry, r, flat=1)
        self.stroke([(x - rx * .7, y + ry * .75), (x + rx * .7, y + ry * .75)], r, 0, clip=True, glow=True)
        self.px([(x - rx * .4, y - ry * .5), (x - rx * .4 + 1, y - ry * .5), (x - rx * .4, y - ry * .5 + 1)], r, light, glow=True)

    def tassel(self, x, y, r=RD, length=9):
        self.ell(x, y, 1.6, 1.6, GO, bias=1)
        self.blob([(x - 1.2, y + 1), (x + 1.2, y + 1), (x + 2.6, y + length), (x - 2.6, y + length)], r, 2, smooth=False)
        self.stroke([(x, y + 3), (x, y + length)], r, 1, clip=True)


def even(*right):
    """An outline that is the same on both sides, from the points of its right side, top to bottom."""
    return [*right, *[(48 - x, y) for x, y in reversed(right)]]


def lines(s, paths, r, tone, width=1):
    clip = s.last
    for p in paths:
        s.stroke(p, r, tone, width, clip=clip)


ITEMS = {}


def item(draw):
    ITEMS[draw.__name__] = draw
    return draw


# ---- weapons, matching the ones in cast.py ---------------------------------------------------------
@item
def golden_staff(s):
    with s.placed(45, k=.96):
        s.bar(24, -3, 24, 51, 2.5, AR)
        for a, b in ((-3, 12), (36, 51)):
            s.bar(24, a, 24, b, 3.4, GO)
        for y in (0, 11, 37, 48):
            s.stroke([(21, y), (27, y)], GO, 0)
        for y in (4, 7, 41, 44):
            s.px([(24, y)], GO, 0)


@item
def nine_ring_staff(s):
    with s.placed(38, -2, 2, .83):
        s.bar(24, 20, 24, 52, 1.8, SAF)
        s.limb([(24, 21, 1.9), (15, 13, 1.9), (16, 3, 1.9), (24, -3, 2.1), (32, 3, 1.9), (33, 13, 1.9), (24, 21, 1.9)], GO)
        s.bar(24, -4, 24, -8, 1.6, GO, bias=1)
        s.ell(24, 21, 3, 2.6, GO)
        for x, y in ((14, 14), (34, 14), (13, 5), (35, 5)):
            s.hoop(x, y + 3, 2.6, 3.2, .8, GO, bias=1)
        s.gem(24, 9, 2.4, 3, EM)


@item
def nine_tooth_rake(s):
    with s.placed(40, -3, 4, .8):
        s.bar(24, 6, 24, 53, 2.1, LE, bias=1)
        for i in range(9):
            x = 9.6 + i * 3.6
            s.limb([(x, 4, 1.2), (x, 11, .9), (x - .6, 14, .4)], AR, bias=1)
        s.bar(8, 2, 40, 2, 3, AR)
        s.bar(24, -2, 24, 9, 3, GO)
        s.stroke([(21, 6), (27, 6)], GO, 0)


@item
def dragon_pearl(s):
    s.limb([(9, 32, 1.2), (12, 40, 2.6), (24, 43, 3.2), (36, 40, 2.6), (40, 30, 1)], GO)
    s.ell(24, 22, 15, 15, SKY, round=15)
    s.limb([(14, 27, .8), (20, 31, 1.6), (29, 28, 2), (30, 21, 1.8), (24, 18, 1.5), (20, 21, .8)], CY, flat=1, line=False)
    s.px([(16, 14), (17, 13), (18, 12), (16, 15), (19, 12), (15, 16)], CY, 2, glow=True)
    for x0, x1, y in ((10, 14, 37), (24, 24, 35), (38, 34, 37)):  # claws holding it
        s.limb([(x0, 42, 2.2), (x1, y, 1.6), (x1 + (24 - x1) * .1, y - 6, .6)], GO, bias=1)


@item
def crescent_spade(s):
    with s.placed(42, -1, 1.5, .75):
        s.bar(24, 7, 24, 42, 2, LE, bias=1)
        s.limb([(12, -8, .5), (13.5, 0, 2.4), (24, 6, 3.6), (34.5, 0, 2.4), (36, -8, .5)], AR, bias=1)
        s.blob([(21, 41), (27, 41), (32, 52), (24, 56), (16, 52)], AR, 3, smooth=False, bias=1)
        s.bar(24, 9, 24, 14, 2.8, GO)
        s.bar(24, 38, 24, 41, 2.8, GO)


# ---- second weapons --------------------------------------------------------------------------------
def fan(s, leaf, ribs, handle, folds=8):
    pts = [(24 + 21 * math.cos(math.radians(a)), 38 + 30 * math.sin(math.radians(a))) for a in np.linspace(200, 340, 20)]
    s.blob([(22, 38), *pts, (26, 38)], leaf, 5, smooth=False)
    leaf_mask = s.last
    for a in np.linspace(207, 333, folds):
        s.stroke([(24, 38), (24 + 22 * math.cos(math.radians(a)), 38 + 31 * math.sin(math.radians(a)))], ribs, 1, clip=leaf_mask)
    s.bar(24, 36, 24, 41, 2, handle)
    return leaf_mask


@item
def scholars_fan(s):
    m = fan(s, PALE, PALE, INK)
    s.stroke([(12, 24), (17, 19), (21, 22), (26, 14), (31, 21), (36, 19)], INK, 1, 2, clip=m)  # painted hills
    s.px([(33, 14), (34, 14), (33, 15), (34, 15)], RD, 4)
    s.hoop(24, 38, 20, 28.5, .9, TEAL, 201, 339)
    s.tassel(24, 40, TEAL, 6)


@item
def tiger_dagger(s):
    with s.placed(45):
        s.blob([(20.5, 31), (27.5, 31), (28.5, 14), (24, -4), (20, 12)], BO, 4, smooth=False, bias=1)
        s.stroke([(24, 1), (24, 30)], BO, 1)
        s.limb([(16, 30, 1.6), (24, 32.5, 2.4), (32, 30, 1.6)], TI)
        s.bar(24, 35, 24, 47, 2.4, TI)
        for y in (36, 39, 42, 45):
            s.stroke([(21, y), (25, y + 1)], LE, 0)
        s.ell(24, 49, 3, 2.6, BO)


@item
def prayer_bell(s):
    s.limb([(24, 3, 1.6), (20, 7, 1.6), (24, 13, 1.8), (28, 7, 1.6), (24, 3, 1.6)], GO)
    s.ell(24, 41, 3, 3.4, AR, bias=1)
    s.blob(even((25, 11), (31, 14), (34, 24), (36, 34), (39, 38)), GO, 8)
    lines(s, [[(12, 34), (36, 34)], [(14, 21), (34, 21)]], GO, 1)
    lines(s, [[(9, 36), (39, 36)], [(14, 22), (34, 22)]], GO, 4)
    for x in (18, 24, 30):
        s.ell(x, 27.5, 1.6, 2.4, GO, bias=1)


@item
def iron_buckler(s):
    s.ell(24, 24, 19, 19, LE, round=6)
    s.ell(24, 24, 17, 17, AR, round=13)
    s.hoop(24, 24, 18, 18, 1.8, AR, bias=1)
    s.hoop(24, 24, 11, 11, .8, AR, bias=-1, line=False)
    s.ell(24, 24, 5.5, 5.5, GO)
    for a in range(0, 360, 45):
        x, y = 24 + 14.5 * math.cos(math.radians(a)), 24 + 14.5 * math.sin(math.radians(a))
        s.px([(x, y)], AR, 5)
        s.px([(x + 1, y + 1)], AR, 0)


@item
def river_shield(s):
    s.blob(even((24, 3), (35, 7), (41, 17), (39, 31), (32, 41), (24, 45)), LEAF, 7)
    s.blob(even((24, 7), (33, 10), (37, 18), (35, 30), (30, 37), (24, 41)), SNK, 12, bias=1)
    m = s.last
    hexagon = [(24, 14), (31, 18), (31, 28), (24, 32), (17, 28), (17, 18), (24, 14)]
    for a, b in zip(hexagon, hexagon[1:]):
        s.stroke([a, b], SNK, 0, clip=m)
        out = [24 + (a[0] - 24) * 2.3, 23 + (a[1] - 23) * 2.3]
        s.stroke([a, out], SNK, 0, clip=m)
    s.ell(24, 23, 4, 4.4, JADE, bias=1)


@item
def thunder_drum(s):
    s.blob([(8, 15), (40, 15), (42, 26), (40, 38), (8, 38), (6, 26)], RD, 10, bias=1)
    lines(s, [[(12 + i * 6, 15), (15 + i * 6, 38)] for i in range(5)], GO, 3)
    lines(s, [[(18 + i * 6, 15), (15 + i * 6, 38)] for i in range(-1, 5)], GO, 2)
    s.ell(24, 38, 17, 4, GO, bias=-1)
    s.ell(24, 13, 18, 7, GO)
    s.ell(24, 12, 15, 5, CRM, bias=1, round=9)
    s.stroke([(26, 8), (22, 12), (26, 12), (21, 16)], EM, 1, 2, glow=True)


@item
def banana_fan(s):
    with s.placed(32, 0, 1, .82):
        s.limb([(24, 30, 1.8), (24, 42, 2), (23, 52, 1.8)], WOOD)
        s.blob([(24, -6), (33, 2), (37, 14), (34, 27), (24, 34), (14, 27), (11, 14), (15, 2)], LEAF, 10, bias=1)
        lines(s, [[(24, 32), (24 + d, 32 - 26 + abs(d) * .8 - 5)] for d in (-15, -9, 9, 15)], LEAF, 1)
        lines(s, [[(24, 34), (24, -5)]], GO, 4)
        s.ell(24, 34, 3.4, 2.6, GO)
    s.tassel(11, 36, RD, 7)


@item
def twin_staff(s):
    with s.placed(45, 2, -2, .8):
        s.bar(24, 2, 24, 46, 2.6, RD, bias=1)
        for a, b in ((0, 9), (39, 48)):
            s.bar(24, a, 24, b, 3.6, GO)
        for y in (3, 8, 40, 45):
            s.stroke([(20, y), (28, y)], GO, 0)
        s.limb([(24, 24, 3.4), (24, 26, 3.4)], GO)
    for x, y in ((10, 14), (38, 33)):  # it is still growing
        s.px([(x, y - 2), (x, y - 1), (x, y), (x, y + 1), (x, y + 2), (x - 1, y), (x + 1, y)], GOLD_GLOW, 1, glow=True)
        s.px([(x, y)], GOLD_GLOW, 2, glow=True)


# ---- helmets ---------------------------------------------------------------------------------------
@item
def golden_fillet(s):
    s.hoop(24, 23, 18, 8, 1.8, GO, 180, 360, bias=-1)
    s.hoop(24, 25, 18, 9, 2.8, GO, 0, 180)
    for d in (-1, 1):  # the two curls that meet at the brow
        s.limb([(24 + 5 * d, 33, 2.2), (24 + 2.6 * d, 28, 1.8), (24 + 6 * d, 25, 1.4), (24 + 8 * d, 28, .8)], GO, bias=1)
    s.gem(24, 35, 2.6, 2.6, EM)


@item
def bronze_cap(s):
    s.bar(24, 5, 24, 11, 1.8, COPPER)
    s.blob(even((25, 8), (34, 12), (39, 22), (40, 32)), COPPER, 14, folds=[([(28, 18), (32, 21)], -2.5, 2)])
    lines(s, [[(24, 9), (24, 32)]], COPPER, 1)
    s.blob([(7, 30), (24, 33), (41, 30), (42, 37), (24, 41), (6, 37)], COPPER, 4)
    for x in (11, 18, 24, 30, 37):
        s.px([(x, 36)], COPPER, 5)
        s.px([(x + 1, 37)], COPPER, 0)


@item
def scholar_hat(s):
    for d in (-1, 1):
        s.limb([(24 + 9 * d, 26, 1.2), (24 + 16 * d, 23, 1.6), (24 + 21 * d, 25, 2.4)], INK, bias=1)
    s.blob([(14, 34), (14, 20), (17, 9), (31, 9), (34, 20), (34, 34)], INK, 9, bias=1)
    s.blob([(12, 26), (13, 19), (24, 22), (35, 19), (36, 26), (36, 35), (24, 38), (12, 35)], INK, 6, bias=1)
    lines(s, [[(12, 33), (24, 36), (36, 33)]], GO, 3)
    s.ell(24, 28, 3, 3.6, JADE, bias=1)


@item
def boatman_hat(s):
    s.blob([(24, 8), (30, 15), (44, 31), (40, 37), (24, 40), (8, 37), (4, 31), (18, 15)], STRAW, 12)
    lines(s, [[(24, 8), (x, 41)] for x in (4, 12, 20, 28, 36, 44)], STRAW, 1)
    lines(s, [[(15, 20), (24, 23), (33, 20)], [(9, 28), (24, 32), (39, 28)]], STRAW, 0)
    lines(s, [[(4, 33), (12, 38), (24, 40), (36, 38), (44, 33)]], STRAW, 5)
    s.ell(24, 9, 2.6, 2.4, RD, bias=1)


@item
def wolf_hood(s):
    for d in (-1, 1):
        s.blob([(24 + 5 * d, 14), (24 + 14 * d, 2), (24 + 17 * d, 19)], GREY, 4, smooth=False)
        s.blob([(24 + 9 * d, 13), (24 + 13.5 * d, 7), (24 + 15 * d, 16)], PLUM, 2, smooth=False)
    s.blob([(24, 8), (36, 13), (42, 27), (43, 42), (38, 38), (35, 46), (30, 40), (18, 40), (13, 46), (10, 38), (5, 42), (6, 27), (12, 13)], GREY, 11, smooth=False)
    s.fur(5, 70, length=4, lean=(0, 1))
    s.blob([(14, 33), (24, 28), (34, 33), (34, 42), (24, 47), (14, 42)], INK, 5, flat=1)  # where the wearer's face goes
    for x, l in ((16, 4), (20, 6), (28, 6), (32, 4)):
        s.limb([(x, 32, 1.3), (x, 32 + l, .4)], BO, bias=1)
    s.blob([(18, 15), (30, 15), (33, 27), (30, 32), (24, 34), (18, 32), (15, 27)], GREY, 7, bias=1)
    s.ell(24, 31, 3.4, 2.2, INK, bias=1)
    for d in (-1, 1):
        s.stroke([(24 + 5 * d, 22), (24 + 9 * d, 20)], EM, 1, 2, glow=True)
        s.stroke([(24 + 4 * d, 20), (24 + 10 * d, 17)], GREY, 0)


@item
def vairocana_hat(s):
    for d in (-1, 1):
        s.limb([(24 + 16 * d, 32, 2), (24 + 18 * d, 39, 2), (24 + 16 * d, 45, .8)], RD, bias=1)
    for x, y in ((9, 14), (39, 14), (16, 9), (32, 9), (24, 5)):
        s.blob([(x, y - 2), (x + 5, y + 7), (x + 5, 33), (x - 5, 33), (x - 5, y + 7)], GO, 4, smooth=False)
        s.ell(x, y + 11, 2.6, 3.2, HUM, bias=1)
        s.px([(x - 1, y + 11), (x + 1, y + 11)], HUM, 0)
        s.stroke([(x - 2, y + 8), (x + 2, y + 8)], INK, 1)
    s.blob([(5, 29), (24, 32), (43, 29), (42, 36), (24, 40), (6, 36)], RD, 4, bias=1)
    lines(s, [[(6, 35), (24, 39), (42, 35)]], GO, 4)


@item
def phoenix_crown(s):
    for x, y, c in ((6, 8, RD), (42, 8, RD), (14, 3, SAF), (34, 3, SAF)):
        s.limb([(24, 29, 1.6), ((24 + x) / 2 + (x - 24) * .15, 20, 2.2), (x, y + 4, 2.8), (x, y, 1)], c, bias=1)
        s.gem(x, y + 4, 1.4, 1.6, EM)
    s.limb([(24, 30, 3), (24, 18, 3.6), (24, 6, 2.8), (24, 2, .8)], BLOOD, bias=1)
    s.gem(24, 8, 1.8, 2.4, EM)
    s.blob([(6, 29), (15, 32), (24, 23), (33, 32), (42, 29), (40, 41), (24, 45), (8, 41)], GO, 5, smooth=False)
    lines(s, [[(8, 39), (24, 43), (40, 39)]], GO, 1)
    s.gem(24, 35, 3, 3.4, EM)
    s.px([(14, 36), (34, 36)], EM, 1, glow=True)


# ---- amulets ---------------------------------------------------------------------------------------
def chain(s, r, w=1.1, drop=26):
    s.limb([(9, 5, w), (10, 14, w), (16, 22, w), (24, drop, w), (32, 22, w), (38, 14, w), (39, 5, w)], r, bias=1)
    for i in range(8):  # gaps between the links
        t = i / 8 * math.pi
        s.px([(24 + 15 * math.cos(t), 7 + (drop - 9) * math.sin(t))], r, 1)


@item
def rosary(s):
    s.beads(24, 20, 16, 15, 18, 2.8, WOOD, 90, 450, 6, GO)
    s.ell(24, 36, 3.6, 3.6, SAF, bias=1)
    s.tassel(24, 40, RD, 6)


@item
def skull_necklace(s):
    s.limb([(6, 6, 1.2), (8, 20, 1.2), (24, 34, 1.2), (40, 20, 1.2), (42, 6, 1.2)], LE)
    for x, y, k in ((6, 8, .75), (42, 8, .75), (8, 18, .85), (40, 18, .85), (14, 27, .95), (34, 27, .95), (24, 34, 1.5)):
        s.ell(x, y, 4 * k, 3.8 * k, BO, bias=1)
        s.blob([(x - 2.3 * k, y + 2 * k), (x + 2.3 * k, y + 2 * k), (x + 1.8 * k, y + 5.4 * k), (x - 1.8 * k, y + 5.4 * k)], BO, 2, smooth=False, line=False)
        e = max(1, round(1.6 * k))
        for ex in ((x - 2 * k), (x + 1.2 * k)):
            s.px([(ex + i, y + j) for i in range(e) for j in range(e)], INK, 0)
    s.px([(24, 38), (22, 42), (24, 42), (26, 42)], BO, 0)


@item
def jade_amulet(s):
    s.limb([(12, 3, 1), (17, 13, 1), (24, 19, 1.2), (31, 13, 1), (36, 3, 1)], RD, bias=1)
    s.hoop(24, 30, 8.5, 8.5, 5, JADE)
    s.hoop(24, 30, 8.5, 8.5, .5, JADE, bias=-2, line=False)
    s.bar(24, 18, 24, 21, 2, GO)
    s.px([(17, 25), (18, 24), (19, 23)], JADE, 5)


@item
def tooth_string(s):
    s.limb([(5, 4, 1.2), (11, 14, 1.2), (24, 20, 1.2), (37, 14, 1.2), (43, 4, 1.2)], LE, bias=2)
    for x, y, l, w, lean in ((7, 9, 11, 2.4, -1), (14, 16, 17, 3.2, 0), (24, 20, 24, 4.4, 2), (33, 17, 14, 2.8, 2), (40, 10, 13, 2.6, 0)):
        s.limb([(x, y, w), (x, y + l * .5, w * .8), (x + lean, y + l, .4)], BO, bias=1)
        s.bar(x - w * .7, y, x + w * .7, y, 1.4, RD)


@item
def moon_locket(s):
    chain(s, PALE, 1, 17)
    s.ell(24, 30, 13, 13, NIGHT, round=9)
    s.hoop(24, 30, 13, 13, 1.7, PALE)
    s.blob([(28, 20), (19, 22), (16, 30), (20, 38), (29, 40), (23, 35), (22, 28)], PALE, 3, bias=2)
    s.px([(29, 26), (31, 32), (27, 31)], CY, 2, glow=True)
    s.bar(24, 15, 24, 17, 1.8, PALE)


@item
def river_pearl(s):
    for i in range(11):
        a = math.pi * i / 10
        x, y = 24 + 18 * math.cos(a), 8 + 22 * math.sin(a)
        k = 2.2 + 1.8 * math.sin(a)
        s.ell(x, y, k, k, PALE, bias=1)
    s.ell(24, 37, 5.4, 5.4, SKY, bias=2)
    s.px([(22, 34), (23, 34), (22, 35)], CY, 2, glow=True)
    s.bar(24, 31, 24, 32, 2.4, GO)


@item
def dragon_torc(s):
    s.hoop(24, 22, 16, 17, 3.6, GO, 118, 422)
    for i in range(12):
        a = math.radians(140 + i * 24)
        s.px([(24 + 16 * math.cos(a), 22 + 17 * math.sin(a)), (24 + 17 * math.cos(a), 23 + 17 * math.sin(a))], GO, 1)
    for d in (-1, 1):  # two dragon heads, face to face
        s.limb([(24 + 14 * d, 32, 1.6), (24 + 18 * d, 28, .5)], GO, bias=1)
        s.blob([(24 + 13 * d, 31), (24 + 7 * d, 32), (24 + 3.5 * d, 36), (24 + 4 * d, 40), (24 + 9 * d, 41), (24 + 13 * d, 38)], GO, 4, bias=1)
        s.px([(24 + 9 * d, 35)], EM, 1, glow=True)
        s.stroke([(24 + 4 * d, 38), (24 + 9 * d, 38)], GO, 0)
    s.gem(24, 38, 3.2, 3.2, CY)


# ---- shoulders -------------------------------------------------------------------------------------
def pair(s, draw, gap=0):
    """Something for each shoulder. d is the side it is on, for shapes that point outwards."""
    for d in (-1, 1):
        draw(d, lambda x, y, d=d: (24 + (x + gap) * d, y))


@item
def straw_cape(s):
    for y, w, n in ((22, 20, 5), (14, 17, 4), (6, 12, 3)):
        jag = [(24 + w - 2 * w * i / (n * 2), y + (21 if i % 2 else 17)) for i in range(n * 2 + 1)]
        s.blob([(24 - w * .5, y), (24 + w * .5, y), *jag], STRAW, 6, smooth=False)
        lines(s, [[(24 + dx * .5, y), (24 + dx, y + 21)] for dx in range(-int(w), int(w) + 1, 4)], STRAW, 1)
    s.limb([(17, 7, 1.8), (24, 9, 2.2), (31, 7, 1.8)], LE, bias=1)
    s.limb([(24, 9, 1.2), (22, 17, 1)], LE, bias=2)


@item
def iron_pauldrons(s):
    def one(d, p):
        for dy, w, b in ((16, 17, -1), (9, 19, 0), (0, 20, 0)):
            s.blob([p(3, 12 + dy), p(9, 8 + dy), p(w - 2, 12 + dy), p(w, 22 + dy), p(w - 5, 22 + dy), p(4, 20 + dy)], AR, 6, bias=b)
            s.px([p(w - 4, 19 + dy), p(6, 17 + dy)], GO, 4)
    pair(s, one, 1)
    s.bar(20, 16, 28, 16, 1.4, LE, bias=1)


@item
def prayer_shawl(s):
    s.blob([(9, 12), (16, 5), (24, 3), (32, 5), (39, 12), (44, 26), (40, 33), (24, 37), (8, 33), (4, 26)], SAF, 9,
           folds=[([(13, 11), (8, 31)], 2, 1.6), ([(35, 11), (40, 31)], 2, 1.6), ([(19, 16), (17, 34)], 1.6, 1.4), ([(30, 16), (31, 34)], 1.6, 1.4)])
    m = s.last
    s.stroke([(4, 28), (10, 32), (24, 35), (38, 32), (44, 28)], RD, 3, 2, clip=m)
    s.ell(24, 8, 8, 4, LE, flat=1)
    s.hoop(24, 8, 8.5, 4.5, 1.4, CRM)
    for x0, x1 in ((22, 19), (27, 30)):  # the two ends, hanging in front
        s.blob([(x0 - 3, 13), (x0 + 3, 13), (x1 + 4, 41), (x1 - 4, 41)], SAF, 3, smooth=False, bias=1)
        s.stroke([(x1 - 4, 38), (x1 + 4, 38)], RD, 3, 2, clip=True)
        for d in (-3, -1, 1, 3):
            s.stroke([(x1 + d, 42), (x1 + d, 45)], CRM, 3)
    s.ell(24, 14, 2.8, 2.8, WOOD, bias=1)


@item
def crane_mantle(s):
    for row, (y, w, n) in enumerate(((19, 21, 7), (13, 18, 6), (8, 13, 5))):
        for i in range(n):
            x = 24 + w * (2 * i / (n - 1) - 1)
            s.limb([(24 + (x - 24) * .6, y, 2), (24 + (x - 24) * .9, y + 9, 3), (x, y + 20 - row * 2, .8)], PALE, bias=1)
            if row == 0:
                s.limb([(24 + (x - 24) * .94, y + 13, 2), (x, y + 21, .8)], INK, bias=1, line=False)
    s.limb([(14, 9, 2.4), (24, 13, 2.8), (34, 9, 2.4)], RD, bias=1)
    s.gem(24, 13, 2.2, 2.2, CY)


@item
def spiked_pauldrons(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    def one(d, p):
        s.blob([p(2, 20), p(8, 13), p(16, 16), p(20, 26), p(18, 37), p(8, 36), p(3, 30)], BROWN, 8)
        s.limb([(*p(4, 35), 1.6), (*p(11, 38), 1.8), (*p(18, 37), 1.6)], AR, bias=1)
        for x, y, tx, ty in ((4, 19, 2, 9), (8, 16, 8, 4), (13, 17, 16, 5), (17, 21, 23, 12), (19, 28, 23.5, 23), (6, 26, 4, 18), (11, 25, 12, 15), (15, 29, 19, 21), (8, 33, 7, 25)):
            dx, dy = tx - x, ty - y
            n = math.hypot(dx, dy)
            s.blob([p(x - 2 * dy / n, y + 2 * dx / n), p(tx, ty), p(x + 2 * dy / n, y - 2 * dx / n)], BO, 2, smooth=False, bias=1)
    pair(s, one, .5)


@item
def lion_pauldrons(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    def one(d, p):
        s.limb([(*p(6, 34), 3), (*p(11, 40), 3), (*p(17, 34), 2.6)], AR)
        for a in range(-150, 60, 30):
            x, y = 11 + 9 * math.cos(math.radians(a)), 22 + 10 * math.sin(math.radians(a))
            s.ell(*p(x, y), 3.4, 3.4, SAF)
        s.blob([p(4, 17), p(11, 13), p(18, 17), p(18, 27), p(14, 34), p(8, 34), p(4, 27)], GO, 7)
        for x in (7, 15):
            s.stroke([p(x - 2, 19), p(x + 2, 20)], GO, 0)
            s.px([p(x, 22), p(x + 1, 22)], EM, 1, glow=True)
        s.ell(*p(11, 26), 2.2, 1.6, LE)
        s.blob([p(7, 29), p(15, 29), p(14, 33), p(8, 33)], RD, 2, smooth=False, flat=1)
        s.px([p(8, 30), p(14, 30), p(8, 31), p(14, 31)], PALE, 5)
    pair(s, one, .5)


# ---- body armour -----------------------------------------------------------------------------------
def coat(s, r, hem=42, sleeve=30, wide=0, folds=True):
    """A jacket or robe laid flat. Returns the part of the picture it covers."""
    f = [([(18, 18), (16, hem)], 1.8, 1.6), ([(31, 18), (33, hem)], 1.8, 1.6)] if folds else None
    for d in (-1, 1):
        s.blob([(24 + 8 * d, 6), (24 + 15 * d, 9), (24 + 22 * d, sleeve - 2), (24 + (17 - wide) * d, sleeve + 3 + wide), (24 + 9 * d, 20)], r, 5, smooth=False, bias=-1 if d > 0 else 0)
    s.blob(even((29, 5), (36, 9), (35, 22), (38, hem), (24, hem + 2)), r, 10, smooth=False, folds=f)
    return s.last


def lapels(s, m, r, x=24, y=22, down=46, tone=4, width=2):
    s.stroke([(18, 4), (x, y)], r, tone, width, clip=m)
    s.stroke([(30, 4), (x, y)], r, tone, width, clip=m)
    if down:
        s.stroke([(x, y), (x, down)], r, tone, width, clip=m)


@item
def padded_coat(s):
    m = coat(s, BLU, 40, 28, folds=False)
    for x in range(12, 40, 5):
        s.stroke([(x, 8), (x, 42)], BLU, 1, clip=m)
    for y in range(12, 42, 7):
        s.stroke([(10, y), (38, y)], BLU, 1, clip=m)
    lapels(s, m, CRM, y=17, tone=3)
    for y in (22, 28, 34):
        s.bar(22, y, 27, y, 1, LE, bias=2)


@item
def patch_robe(s):
    m = coat(s, CRM, 43, 31, 2)
    rng = np.random.default_rng(3)
    cloth = [SAF, RD, BLU, BROWN, TEAL, CRM]
    for i, y in enumerate(range(8, 44, 8)):
        for j, x in enumerate(range(10 + (i % 2) * 3, 40, 8)):
            c = cloth[(i * 2 + j * 3) % 6]
            im = np.zeros_like(m)
            im[y:y + 7, x:x + 7] = True
            im &= m
            s.rid[im] = s._rid(c)
            s.tone[im] = np.clip(s.tone[im], 1, 4)
    for y in range(7, 44, 8):
        s.stroke([(8, y), (40, y)], CRM, 1, clip=m)
    lapels(s, m, LE, y=20, tone=2)
    s.limb([(13, 28, 1.4), (24, 30, 1.6), (35, 28, 1.4)], STRAW)


@item
def scale_vest(s):
    s.blob(even((28, 6), (34, 5), (36, 16), (35, 28), (38, 41), (24, 44)), SNK, 10, smooth=False, bias=1)
    m = s.last
    for i, y in enumerate(range(12, 44, 4)):
        for x in range(8 + (i % 2) * 3, 42, 6):
            s.stroke([(x, y), (x + 1, y + 2), (x + 3, y + 2), (x + 4, y)], SNK, 1, clip=m)
            s.px([(x + 2, y)] if m[min(y, 47), min(x + 2, 47)] else [], SNK, 5)
    lapels(s, m, LE, y=12, down=0, tone=3)
    s.limb([(12, 30, 1.8), (24, 32, 2), (36, 30, 1.8)], LE, bias=1)
    s.ell(24, 32, 2.8, 2.8, GO)


@item
def tiger_kilt(s):
    s.blob([(14, 5), (20, 7), (24, 17), (28, 7), (34, 5), (38, 16), (36, 26), (40, 41), (33, 38), (29, 45), (24, 39), (18, 45), (15, 38), (8, 41), (12, 26), (10, 16)], TI, 9, smooth=False, bias=1)
    for d in (-1, 1):
        lines(s, [[(24 + 14 * d, y), (24 + 9 * d, y + 2), (24 + 5 * d, y + 1)] for y in (13, 19, 34)], LE, 0, 2)
        lines(s, [[(24 + 13 * d, 25), (24 + 8 * d, 26)]], LE, 0)
        lines(s, [[(24 + 4 * d, 38), (24 + 4 * d, 43)]], LE, 0)
        lines(s, [[(24 + 9 * d, 4), (24 + 4 * d, 8), (24, 17)]], CRM, 4)
    s.limb([(12, 27, 1.8), (24, 29, 2), (36, 27, 1.8)], RD, bias=1)
    s.limb([(26, 30, 1.6), (28, 35, 1.8), (27, 40, .8)], RD, bias=1)


def trigram(s, x, y, solid, r, tone):
    for i, whole in enumerate(solid):
        yy = y + i * 2
        s.px([(x + k, yy) for k in range(5) if whole or k != 2], r, tone)


@item
def trigram_robe(s):
    m = coat(s, PLUM, 44, 33, 4)
    lapels(s, m, GO, y=15, down=0, tone=3)
    s.ell(24, 25, 6, 6, PALE, flat=4)
    disc = s.last
    s.blob([(24, 19), (30, 21), (30, 29), (24, 31), (22, 28), (25, 25), (26, 22)], INK, 3, flat=1, line=False)
    s.rid[~disc & (s.rid == s._rid(INK))] = s._rid(PLUM)
    s.px([(22, 23), (22, 22)], INK, 1)
    s.px([(27, 27), (27, 28)], PALE, 5)
    for x, y, t in ((13, 14, (1, 1, 1)), (31, 14, (0, 1, 0)), (12, 34, (1, 0, 1)), (32, 34, (0, 0, 0)), (22, 36, (1, 1, 0))):
        trigram(s, x, y, t, GO, 4)
    s.stroke([(10, 44), (38, 44)], GO, 3, clip=m)


@item
def brocade_cassock(s):
    for d in (-1, 1):  # wide sleeves
        s.blob([(24 + 8 * d, 5), (24 + 15 * d, 8), (24 + 22 * d, 27), (24 + 20 * d, 36), (24 + 11 * d, 33), (24 + 9 * d, 18)], BLOOD, 6, smooth=False, bias=-1)
        s.stroke([(24 + 21 * d, 35), (24 + 11 * d, 32)], GO, 4, 2, clip=True)
    s.blob(even((30, 4), (35, 8), (36, 24), (40, 44), (24, 45)), BLOOD, 11, smooth=False, bias=-1,
           folds=[([(16, 12), (13, 43)], 2, 1.6), ([(32, 12), (35, 43)], 2, 1.6)])
    m = s.last
    for x0, x1 in ((14, 11), (34, 37)):
        s.stroke([(x0, 8), (x1, 44)], GO, 3, clip=m)
    for y in (17, 26, 35):
        s.stroke([(8, y), (24, y + 1), (40, y)], GO, 3, clip=m)
    s.stroke([(8, 43), (24, 44), (40, 43)], GO, 4, 2, clip=m)
    lapels(s, m, GO, y=20, tone=4)
    for x, y in ((17, 22), (30, 22), (17, 31), (31, 31), (17, 39), (31, 39)):
        s.gem(x, y, 1.5, 1.5, CY if (x + y) % 2 else EM)
    s.gem(24, 20, 2.2, 2.2, CY)


@item
def marshal_plate(s):
    for d in (-1, 1):  # skirt, then shoulders
        s.blob([(24 + 2 * d, 32), (24 + 15 * d, 30), (24 + 18 * d, 44), (24 + 5 * d, 45)], AR, 5, smooth=False, bias=-1)
        lines(s, [[(24 + 2 * d, 37), (24 + 18 * d, 35)], [(24 + 3 * d, 41), (24 + 19 * d, 40)]], GO, 3)
    s.blob([(20, 32), (28, 32), (28, 43), (24, 47), (20, 43)], RD, 4, smooth=False, bias=1)
    s.blob(even((29, 5), (34, 8), (37, 20), (35, 31), (24, 35)), AR, 12)
    lines(s, [[(12, 27), (24, 30), (36, 27)]], AR, 0)
    for d in (-1, 1):
        s.blob([(24 + 10 * d, 5), (24 + 18 * d, 7), (24 + 22 * d, 17), (24 + 13 * d, 19)], AR, 5, bias=1)
        s.stroke([(24 + 21 * d, 17), (24 + 13 * d, 19)], GO, 4)
    s.limb([(17, 6, 1.8), (24, 8, 2), (31, 6, 1.8)], GO)
    for d in (-1, 1):  # a boar's face across the chest
        s.blob([(24 + 4 * d, 14), (24 + 10 * d, 10), (24 + 9 * d, 18)], GO, 3, smooth=False)
    s.blob([(17, 14), (24, 12), (31, 14), (32, 22), (28, 28), (20, 28), (16, 22)], GO, 8)
    s.ell(24, 23, 4, 2.8, GO, bias=1)
    s.px([(22, 23), (25, 23)], GO, 0)
    s.stroke([(18, 17), (20, 18)], EM, 1, 2, glow=True)
    s.stroke([(30, 17), (28, 18)], EM, 1, 2, glow=True)
    for d in (-1, 1):
        s.limb([(24 + 5 * d, 28, 1.3), (24 + 7 * d, 23, .5)], BO, bias=1)


# ---- gloves ----------------------------------------------------------------------------------------
def glove(s, r, cuff, fingers=None, wide=0, tips=0):
    """A left glove, seen from the back, fingers up."""
    fingers = fingers or r
    s.blob([(15 - wide, 33), (33 + wide, 33), (35 + wide, 45), (13 - wide, 45)], cuff, 5, smooth=False)
    s.limb([(31, 29, 3.6), (37, 23, 3.1), (39, 17, 2.4)], fingers, bias=-1)
    for x, y in ((14.5, 11), (20, 6), (25.5, 6), (30.5, 10)):
        s.limb([(22 + (x - 22) * .8, 24, 3), (x, y + tips, 2.5)], fingers)
    s.blob([(14, 20), (32, 20), (34, 29), (31, 36), (16, 36), (13, 28)], r, 7, bias=0)
    return s.last


@item
def cloth_wraps(s):
    m = glove(s, CRM, CRM, HUM, -1)
    lines(s, [[(12, y + 3), (35, y - 3)] for y in range(20, 40, 4)], CRM, 1)
    for x, y in ((14.5, 17), (20, 13), (25.5, 13), (30.5, 16)):
        s.bar(x - 2, y, x + 2, y, 1.4, CRM)
    for y in (37, 41):
        s.stroke([(15, y + 2), (33, y - 1)], CRM, 1)
    s.limb([(32, 40, 1.6), (39, 41, 1.6), (41, 46, 1)], CRM, bias=1)


@item
def silk_gloves(s):
    glove(s, PALE, TEAL, None, 2)
    s.stroke([(13, 35), (35, 35)], GO, 4)
    s.stroke([(10, 44), (38, 44)], GO, 3)
    s.limb([(24, 31, .6), (20, 27, 1.4), (24, 24, 1.6), (28, 27, 1.4), (24, 31, .6)], TEAL, bias=1, line=False)
    s.px([(24, 27)], GO, 4)


@item
def iron_gauntlets(s):
    glove(s, AR, AR, None, 3)
    for x, y in ((14.5, 11), (20, 6), (25.5, 6), (30.5, 10)):
        for dy in (4, 9):
            s.stroke([(x - 2, y + dy), (x + 2, y + dy)], AR, 0)
    for y in (25, 30):
        s.stroke([(14, y), (24, y + 2), (33, y)], AR, 0)
        s.stroke([(15, y + 1), (24, y + 3), (32, y + 1)], AR, 5)
    s.stroke([(11, 36), (37, 36)], GO, 3, 2)
    for x in (13, 20, 28, 35):
        s.px([(x, 41)], GO, 4)


@item
def fisher_gloves(s):
    glove(s, LE, TEAL, None, 1)
    for x, y in ((14.5, 9), (20, 4), (25.5, 4), (30.5, 8)):  # fingertips cut off
        s.ell(x, y + 1, 2.4, 2.6, BLU, bias=1)
    for y in (37, 41):
        s.stroke([(13, y), (35, y)], CRM, 3)
    for x in range(14, 36, 4):
        s.stroke([(x, 37), (x + 2, 41)], CRM, 2)
    lines(s, [[(16, 23), (30, 33)], [(30, 23), (16, 33)]], CRM, 3)
    for x, y in ((40, 34), (40, 35), (39, 36), (40, 36), (41, 36), (40, 37)):
        s.px([(x, y)], CY, 1, glow=True)


@item
def tiger_claws(s):
    for x, y in ((14.5, 12), (20, 8), (25.5, 8), (30.5, 11)):
        s.limb([(x, y + 5, 2), (x + (x - 22) * .1, y - 1, 1.5), (x + 1 + (x - 22) * .1, y - 6, .4)], BO, bias=1)
    m = glove(s, TI, LE, None, 2, 5)
    s.stroke([(14, 24), (19, 26)], LE, 0, 2)
    s.stroke([(33, 24), (28, 26)], LE, 0, 2)
    s.stroke([(15, 30), (20, 31)], LE, 0, 2)
    s.stroke([(32, 30), (27, 31)], LE, 0, 2)
    for x, y in ((14.5, 18), (20, 14), (25.5, 14), (30.5, 17)):
        s.stroke([(x - 2, y), (x + 1, y)], LE, 0)
    s.bar(12, 35, 36, 35, 1.8, FUR, bias=2)
    s.fur(8, 14, length=2)


@item
def thunder_gauntlets(s):
    glove(s, NIGHT, GO, GO, 4)
    for x, y in ((14.5, 11), (20, 6), (25.5, 6), (30.5, 10)):
        s.stroke([(x - 2, y + 7), (x + 2, y + 7)], GO, 0)
    s.stroke([(10, 40), (38, 40)], GO, 1)
    s.hoop(23, 28, 6, 5.5, 1, GO)
    s.stroke([(25, 22), (21, 28), (26, 28), (21, 35)], CY, 1, 2, glow=True)
    s.stroke([(25, 22), (22, 27)], CY, 2, glow=True)
    for p in ([(8, 24), (5, 20), (8, 18), (5, 13)], [(43, 34), (40, 31), (44, 28), (41, 25)]):
        for a, b in zip(p, p[1:]):
            s.stroke([a, b], CY, 1, glow=True)


@item
def palm_wraps(s):
    m = glove(s, SAF, RD, HUM)
    lines(s, [[(12, y + 3), (35, y - 3)] for y in range(20, 40, 4)], SAF, 1)
    for x, y in ((14.5, 17), (20, 13), (25.5, 13), (30.5, 16)):
        s.bar(x - 2, y, x + 2, y, 1.4, SAF)
    s.stroke([(15, 35), (33, 35)], GO, 4)
    s.stroke([(14, 43), (34, 43)], GO, 4)
    s.ell(23, 28, 6, 5.5, GO, bias=1)  # the wheel in the Buddha's palm
    s.ell(23, 28, 4, 3.6, RD, flat=1, line=False)
    for a in range(0, 180, 45):
        c, d = 4 * math.cos(math.radians(a)), 4 * math.sin(math.radians(a))
        s.stroke([(23 - c, 28 - d), (23 + c, 28 + d)], GO, 4, clip=m)
    s.gem(23, 28, 1.6, 1.6, GOLD_GLOW)


# ---- belts -----------------------------------------------------------------------------------------
def strap(s, r, w=3.4, back=True, **k):
    """A belt lying in a loop, buckle to the front."""
    if back:
        s.hoop(24, 21, 19, 8, w * .75, r, 180, 360, bias=-1)
    return s.hoop(24, 23, 19, 10, w, r, 0, 180, **k)


@item
def belly_sash(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    m = strap(s, RD, 4.6, bias=1)
    s.stroke([(6, 25), (14, 32), (24, 34), (34, 32), (42, 25)], RD, 1, clip=m)
    for x, y in ((11, 30), (37, 30)):
        s.ell(x, y, 3.2, 4, AR, bias=1)
    s.limb([(21, 36, 2), (18, 41, 2.6), (19, 46, 1.4)], RD, bias=1)
    s.limb([(27, 36, 2), (30, 40, 2.6), (29, 45, 1.4)], RD, bias=1)
    s.ell(24, 33, 6.5, 6, AR, bias=1)
    s.hoop(24, 33, 6.5, 6, 1, GO)
    s.ell(24, 33, 2.4, 2.2, GO, bias=1)


@item
def rope_belt(s):
    s.hoop(24, 19, 18, 8, 2, STRAW, 180, 360, bias=-1)
    m = s.hoop(24, 21, 18, 10, 2.8, STRAW, 0, 180)
    for x in range(4, 48, 4):
        s.stroke([(x, 34), (x + 4, 18)], STRAW, 1, clip=m)
    for pts in ([(23, 32, 2), (18, 38, 2), (17, 45, 1.8)], [(25, 32, 2), (30, 37, 2), (31, 43, 1.8)]):
        m = s.limb(pts, STRAW)
        for y in range(30, 50, 3):
            s.stroke([(14, y + 2), (34, y - 1)], STRAW, 1, clip=m)
    s.ell(24, 31, 4.4, 4, STRAW, bias=1)
    s.stroke([(21, 33), (26, 28)], STRAW, 1)


@item
def bandit_belt(s):
    m = strap(s, LE, 3.4, bias=1)
    for x, y in ((8, 28), (40, 28)):
        s.px([(x, y)], GO, 4)
    for x, y, r in ((13, 35, BROWN), (35, 35, TI), (24, 38, RD)):
        s.blob([(x - 2, y - 4), (x + 2, y - 4), (x + 5, y + 4), (x + 3, y + 8), (x - 3, y + 8), (x - 5, y + 4)], r, 5, bias=1)
        s.bar(x - 2, y - 3, x + 2, y - 3, 1.1, GO)
    s.px([(29, 44), (30, 45)], GO, 4)
    s.box(20, 28, 28, 34, AR, 2, bias=1)
    s.box(22, 30, 26, 32, LE, 1, flat=0)


@item
def scroll_belt(s):
    strap(s, LE, 3, bias=1)
    for i, x in enumerate((8, 15, 22, 29, 36)):
        y = 23 + 8 * math.sin(math.acos((x + 2 - 24) / 19))
        s.bar(x + 1, y - 5, x + 1, y + 8, 2.7, CRM, bias=1)
        s.bar(x + 1, y - 7, x + 1, y - 6, 1.6, (RD, TEAL)[i % 2], bias=1)
        s.bar(x + 1, y + 9, x + 1, y + 10, 1.6, (RD, TEAL)[i % 2], bias=1)
        s.bar(x - 1.5, y + 1, x + 3.5, y + 1, 1.1, LE, bias=1)
    s.hoop(42, 26, 2, 2.6, 1, LE, bias=2)  # the empty loop


def gourd(s, x, y, k, r, band=RD, stopper=WOOD):
    s.bar(x, y - 11 * k, x, y - 8 * k, 1.6 * k, stopper, bias=1)
    s.ell(x, y - 4 * k, 4.6 * k, 4.4 * k, r)
    s.ell(x, y + 6 * k, 7.6 * k, 7.4 * k, r)
    s.bar(x - 3 * k, y, x + 3 * k, y, max(1, 1.2 * k), band, bias=1)


@item
def gourd_belt(s):
    strap(s, LE, 2.6, bias=1)
    for x, y, r in ((9, 33, SAF), (39, 33, SAF), (17, 37, LEAF), (31, 37, LEAF), (24, 36, SAF)):
        gourd(s, x, y, .62 if x != 24 else .8, r)


@item
def jade_belt(s):
    strap(s, GO, 3.6)
    for x, y in ((8, 28), (15, 32), (33, 32), (40, 28)):
        s.box(x - 2.5, y - 3, x + 2.5, y + 3, JADE, 2, bias=1)
    for x in (18, 30):
        s.limb([(x, 36, 1), (x, 41, 1)], GO, bias=1)
        s.hoop(x, 43, 2.2, 2.2, 1.1, JADE, bias=1)
    s.box(17, 26, 31, 39, GO, 3)
    s.box(19, 28, 29, 37, JADE, 5, bias=1)
    s.stroke([(21, 35), (22, 31), (26, 33), (27, 29)], GO, 4)
    s.px([(20, 29), (21, 29), (20, 30)], JADE, 5)


@item
def ferry_girdle(s):
    s.hoop(24, 19, 18, 8, 2.4, BLU, 180, 360, bias=-1)
    m = s.hoop(24, 21, 18, 10, 3.4, BLU, 0, 180, bias=1)
    for x in range(4, 48, 5):
        s.stroke([(x, 34), (x + 5, 18)], CRM, 3, clip=m)
    for x0, x1, y in ((20, 13, 42), (28, 35, 40)):  # two ends, weighted with cork
        s.limb([(24, 32, 1.8), (x0, 36, 1.8), (x1, y - 4, 1.6)], CRM)
        s.box(x1 - 3, y - 4, x1 + 3, y + 3, WOOD, 3, bias=1)
        s.stroke([(x1 - 3, y), (x1 + 2, y)], RD, 3)
    s.hoop(20.5, 30, 4, 3.4, 1.7, CRM, bias=1)  # a reef knot
    s.hoop(27.5, 31, 4, 3.4, 1.7, CRM, bias=1)
    s.stroke([(22, 29), (26, 32)], CRM, 5)


# ---- rings -----------------------------------------------------------------------------------------
def band(s, r, w=2.6, **k):
    s.hoop(24, 30, 12, 12.5, w, r, **k)


@item
def copper_ring(s):
    band(s, COPPER, 3)
    s.hoop(24, 30, 12, 12.5, .5, COPPER, bias=2, line=False)
    s.ell(24, 17, 5, 4, COPPER, bias=1)
    s.stroke([(21, 17), (27, 17)], COPPER, 0)
    s.px([(14, 38), (15, 39), (16, 40), (35, 26), (36, 28), (36, 29)], JADE, 3)  # tarnish


@item
def bone_ring(s):
    band(s, BO, 3)
    for a in range(20, 180, 32):
        x, y = 24 + 12 * math.cos(math.radians(a)), 30 + 12.5 * math.sin(math.radians(a))
        s.px([(x, y), (x + 1, y)], BO, 0)
    s.blob([(16, 6), (21, 10), (27, 10), (32, 6), (32, 16), (27, 20), (24, 24), (21, 20), (16, 16)], BO, 5, smooth=False, bias=1)
    s.px([(20, 14), (21, 15), (28, 14), (27, 15), (24, 21), (23, 21), (24, 22)], BO, 0)


@item
def prayer_ring(s):
    band(s, SAF, 2.2)
    s.bar(16, 13, 32, 13, 5.6, SAF)
    for x in (17, 22, 27, 32):
        s.stroke([(x, 9), (x, 12)], RD, 2)
        s.px([(x - 1, 14), (x + 1, 15), (x, 16)], RD, 2)
    for x in (11, 37):
        s.bar(x, 9, x, 17, 1.4, GO, bias=1)


@item
def ink_ring(s):
    band(s, AR, 2.4)
    s.box(14, 8, 34, 22, CK, 4, bias=1)
    s.box(17, 11, 31, 19, INK, 3, flat=1)
    s.ell(26, 15, 4, 2.6, NIGHT, flat=1)
    s.px([(25, 14), (26, 14)], NIGHT, 5)
    s.limb([(17, 21, 1.4), (17, 26, 1.3), (17, 29, 1.6)], INK, flat=1)
    s.px([(17, 27)], NIGHT, 4)


@item
def coin_ring(s):
    band(s, COPPER, 2.4)
    s.ell(24, 14, 11, 10.5, GO, round=4)
    s.hoop(24, 14, 8.5, 8, .5, GO, bias=-2, line=False)
    s.box(21, 11, 27, 17, INK, 1, flat=0)
    s.stroke([(21, 11), (26, 11)], GO, 1)
    for x, y in ((24, 7), (24, 20), (17, 14), (31, 14)):
        s.px([(x, y), (x - 1, y), (x, y + 1)], GO, 1)


def setting(s, metal, stone, rx=5.5, ry=6, y=13, claws=True):
    s.blob([(17, 20), (31, 20), (28, 25), (20, 25)], metal, 3)
    s.gem(24, y, rx, ry, stone) if len(stone) == 3 else s.ell(24, y, rx, ry, stone, bias=1)
    if claws:
        for d in (-1, 1):
            s.limb([(24 + (rx + 1) * d, y + ry, 1.4), (24 + (rx + 1.5) * d, y, 1), (24 + (rx - 1) * d, y - ry * .6, .7)], metal, bias=1)


@item
def blood_ring(s):
    band(s, AR, 2.4)
    setting(s, AR, BLOOD, 7, 8, 13)
    s.px([(21, 8), (22, 8), (21, 9), (20, 10)], BLOOD, 5)
    s.limb([(29, 22, .7), (30, 27, 1.8)], BLOOD, bias=1)


@item
def hunter_ring(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    band(s, SNK, 2.6)
    s.limb([(9, 21, .8), (13, 12, 1.8), (24, 8, 2.2), (35, 12, 1.8), (39, 21, .8)], WOOD, bias=1)  # a bow across the top
    s.stroke([(9, 21), (39, 21)], CRM, 4)
    s.bar(24, 3, 24, 24, 1, BO, bias=1)
    s.blob([(24, 0), (28, 7), (20, 7)], AR, 2, smooth=False, bias=2)
    s.ell(24, 22, 2.6, 2.6, GR, flat=1)


@item
def mercy_ring(s):
    band(s, PALE, 2.2)
    for x, tx in ((24, 12), (24, 36)):
        s.blob([(24, 24), (tx, 21), ((tx + 24) / 2 - (24 - tx) * .4, 13), ((tx * 2 + 24) / 3, 12)], PINK, 4, bias=1)
    for d in (-1, 1):
        s.blob([(24, 24), (24 + 9 * d, 19), (24 + 8 * d, 8), (24 + 2 * d, 14)], PINK, 4, bias=1)
    s.blob([(24, 3), (29, 13), (24, 24), (19, 13)], PINK, 4, bias=2)
    s.gem(24, 20, 2, 2, GOLD_GLOW)


@item
def diamond_snare(s):
    s.hoop(24, 24, 16, 16, 4.2, PALE, bias=1)
    s.hoop(24, 24, 16, 16, .6, CY, line=False, flat=1)
    for a in range(45, 405, 90):
        x, y = 24 + 16 * math.cos(math.radians(a)), 24 + 16 * math.sin(math.radians(a))
        s.ell(x, y, 5, 5, GO)
        s.gem(x, y, 2.4, 2.4, CY)
    for x, y in ((24, 24), (30, 19), (19, 29)):
        n = 3 if x == 24 else 1
        s.px([(x + i, y) for i in range(-n, n + 1)] + [(x, y + i) for i in range(-n, n + 1)], CY, 1, glow=True)
        s.px([(x, y)], CY, 2, glow=True)


# ---- leggings --------------------------------------------------------------------------------------
def trousers(s, r, hem=43, wide=0, waist=None, **k):
    for d in (1, -1):
        s.blob([(24 - d, 7), (24 + 12 * d, 7), (24 + (15 + wide) * d, hem), (24 + (4 - wide * .3) * d, hem + 1), (24, 23)], r, 7, smooth=False,
               folds=[([(24 + 8 * d, 12), (24 + 10 * d, hem)], 1.8, 1.6)], bias=-1 if d > 0 else 0, **k)
    m = s.rid >= 0
    s.blob([(11, 4), (37, 4), (37, 10), (11, 10)], waist or r, 3, smooth=False)
    return m


@item
def hemp_trousers(s):
    m = trousers(s, CRM, 42, 1, LE)
    for x in (13, 31):
        s.box(x - 2, 17, x + 5, 25, CRM, 3, bias=1)
        s.stroke([(x - 2, 18), (x + 4, 18)], CRM, 1)
    s.limb([(23, 9, 1), (20, 15, 1)], STRAW, bias=1)
    s.limb([(25, 9, 1), (27, 16, 1)], STRAW, bias=1)
    s.box(12, 31, 18, 36, BROWN, 3, bias=1)


def greave(s, x, r, trim, k=0):
    s.blob([(x - 7, 12), (x, 7), (x + 7, 12), (x + 6, 27), (x + 5, 41), (x, 44), (x - 5, 41), (x - 6, 27)], r, 7, folds=[([(x, 12), (x, 42)], 2.4, 1.6)])
    m = s.last
    s.stroke([(x - 6, 40), (x, 43), (x + 5, 40)], trim, 4, clip=m)
    s.ell(x, 13, 5.6, 5, r, bias=1)
    return m


@item
def bronze_greaves(s):
    for y in (22, 33):
        s.bar(4, y, 44, y, 1.3, LE, bias=1)
    for x in (13, 35):
        greave(s, x, COPPER, COPPER)
        s.stroke([(x - 5, 17), (x, 19), (x + 5, 17)], COPPER, 0)
        s.px([(x - 1, 13), (x, 13), (x, 14)], COPPER, 0)


@item
def pilgrim_skirt(s):
    s.blob([(13, 7), (35, 7), (43, 41), (34, 44), (24, 42), (14, 44), (5, 41)], CRM, 10, smooth=False,
           folds=[([(24 + d * .5, 9), (24 + d, 43)], 2, 1.4) for d in (-14, -5, 5, 14)])
    m = s.last
    s.stroke([(5, 37), (14, 40), (24, 38), (34, 40), (43, 37)], SAF, 2, 2, clip=m)
    for x, y in ((9, 41), (13, 42), (18, 42), (30, 42), (37, 41), (22, 40)):
        s.px([(x, y), (x + 1, y)], BROWN, 1)
    s.box(12, 4, 36, 9, SAF, 3)
    s.limb([(30, 8, 1.4), (32, 17, 1.6), (31, 25, .8)], SAF, bias=1)


@item
def rider_leggings(s):
    trousers(s, LE, 42, -1, AR)
    for d in (-1, 1):
        s.blob([(24 + 2 * d, 21), (24 + 7 * d, 14), (24 + 8 * d, 34), (24 + 5 * d, 40)], BROWN, 3, bias=1)  # inner leg
        s.stroke([(24 + 12 * d, 12), (24 + 13 * d, 40)], GO, 3)
        s.ell(24 + 10 * d, 27, 4, 4.6, AR, bias=1)
        s.bar(24 + 5 * d, 38, 24 + 13 * d, 38, 1.2, AR, bias=1)
    s.ell(24, 7, 3, 2.6, GO, bias=1)


@item
def river_leggings(s):
    m = trousers(s, SKY, 41, 3, PALE)
    for y in (19, 26, 33):
        for x in range(4, 46, 8):
            s.stroke([(x, y), (x + 2, y - 2), (x + 4, y), (x + 6, y + 1)], SKY, 5, clip=m)
    s.stroke([(4, 41), (44, 41)], PALE, 5, 2, clip=m)
    s.gem(24, 7, 2.6, 2.6, CY)
    s.limb([(27, 9, 1.2), (30, 16, 1.6), (28, 23, .8)], PALE, bias=1)


@item
def general_greaves(s):
    for x, d in ((14, -1), (34, 1)):
        s.blob([(x + 3 * d, 17), (x + 10 * d, 3), (x + 9 * d, 19), (x + 5 * d, 22)], GO, 2, smooth=False, bias=1)  # wing at the knee
        m = greave(s, x, AR, GO)
        for y in (23, 29, 35):
            s.stroke([(x - 6, y), (x, y + 3), (x + 6, y)], GO, 3, clip=m)
        s.ell(x, 13, 5.6, 5.2, GO)
        s.gem(x, 13, 2.2, 2.4, EM)
        s.stroke([(x - 4, 8), (x + 4, 8)], RD, 3)


# ---- boots, both pointing right --------------------------------------------------------------------
def boot(s, r, sole=LE, top=8, x=0, y=0, toe=0, cuff=None, bias=0):
    s.blob([(9 + x, 37 + y), (32 + x, 38 + y), (32 + x, 43 + y), (9 + x, 43 + y)], sole, 3, smooth=False, bias=bias + 1)
    s.blob([(10 + x, top + y), (21 + x, top + y), (21 + x, 27 + y), (27 + x, 31 + y), (33 + x, 35 + y - toe), (33 + x, 40 + y), (10 + x, 40 + y), (9 + x, 32 + y)], r, 7,
           smooth=False, bias=bias, folds=[([(12 + x, 28 + y), (20 + x, 26 + y)], 1.5, 1.4)])
    m = s.last
    if cuff:
        s.bar(10 + x, top + y + 1, 21 + x, top + y + 1, 2.2, cuff, bias=bias + 1)
    return m


def boots(s, r, more=None, **k):
    for x, y, b in ((10, -4, -1), (0, 1, 0)):
        m = boot(s, r, x=x, y=y, bias=b, **k)
        if more:
            more(x, y, m)


@item
def snakeskin_boots(s):
    def scales(x, y, m):
        for i, yy in enumerate(range(12, 42, 4)):
            for xx in range(8 + (i % 2) * 2, 36, 4):
                s.stroke([(xx + x, yy + y), (xx + x + 1, yy + y + 1), (xx + x + 2, yy + y)], SNK, 1, clip=m)
        s.bar(11 + x, 27 + y, 20 + x, 26 + y, 1, GO)
    boots(s, SNK, scales, cuff=LE)


@item
def straw_sandals(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    for x, y, b in ((7, -9, -1), (-1, 5, 0)):
        s.blob([(6 + x, 28 + y), (18 + x, 26 + y), (32 + x, 23 + y), (40 + x, 27 + y), (37 + x, 33 + y), (20 + x, 36 + y), (8 + x, 35 + y)], STRAW, 4, bias=b)
        m = s.last
        for xx in range(4, 44, 3):
            s.stroke([(xx + x, 38 + y), (xx + 2 + x, 22 + y)], STRAW, 1, clip=m)
        s.limb([(11 + x, 29 + y, 1.4), (15 + x, 20 + y, 1.4), (24 + x, 21 + y, 1.4), (34 + x, 26 + y, 1.2)], RD, bias=b + 1)
        s.limb([(15 + x, 34 + y, 1.4), (19 + x, 24 + y, 1.4), (24 + x, 21 + y, 1.4)], RD, bias=b + 1)


@item
def iron_boots(s):
    def plates(x, y, m):
        s.blob([(24 + x, 30 + y), (34 + x, 34 + y), (34 + x, 41 + y), (24 + x, 41 + y)], AR, 4, bias=1)
        s.bar(9 + x, 42 + y, 33 + x, 42 + y, 1.8, AR)
        for yy in (17, 24):
            s.bar(10 + x, yy + y, 21 + x, yy + y, 1.2, AR, bias=1)
        for xx in (12, 18, 24, 30):
            s.px([(xx + x, 42 + y)], AR, 5)
    boots(s, LE, plates, cuff=AR)


@item
def court_shoes(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    for x, y, b in ((7, -9, -1), (-2, 5, 0)):
        s.blob([(8 + x, 32 + y), (36 + x, 32 + y), (35 + x, 37 + y), (9 + x, 37 + y)], PALE, 3, smooth=False, bias=b + 1)
        s.blob([(7 + x, 22 + y), (12 + x, 21 + y), (17 + x, 26 + y), (27 + x, 26 + y), (34 + x, 20 + y), (40 + x, 17 + y), (39 + x, 26 + y), (36 + x, 33 + y), (8 + x, 33 + y)], PLUM, 5, bias=b)
        s.limb([(8 + x, 22 + y, 1), (16 + x, 26 + y, 1), (28 + x, 26 + y, 1), (39 + x, 18 + y, 1)], GO, bias=b + 1)
        s.ell(30 + x, 29 + y, 2, 1.8, JADE, bias=b + 1)


@item
def cloud_boots(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    def cloud(x, y, m):
        s.stroke([(10 + x, 16 + y), (15 + x, 14 + y), (21 + x, 16 + y)], GO, 4)
        s.limb([(13 + x, 24 + y, .8), (17 + x, 21 + y, 1), (18 + x, 25 + y, .8)], SKY, bias=1, line=False)
        for cx, cy, k in ((8, 41, 3.4), (15, 43, 3.6), (23, 42, 4), (31, 42, 3.4), (37, 42, 2)):
            s.ell(cx + x, cy + y - 1, k, k * .85, PALE, bias=1)
    boots(s, SKY, cloud, cuff=PALE)


@item
def wind_fire_wheels(s):
    for x, y, b in ((33, 16, -1), (16, 32, 0)):
        for a in range(0, 360, 45):  # flames thrown off as they spin
            at = lambda r, turn, a=a, x=x, y=y: (x + r * math.cos(math.radians(a + turn)), y + r * math.sin(math.radians(a + turn)))
            s.blob([at(7, -24), at(11.5, 0), at(15, 34), at(10, 26), at(7, 24)], EM, 3, flat=0, line=False)
            s.blob([at(7, -14), at(10.5, 4), at(12.5, 26), at(7, 16)], EM, 3, flat=1, line=False)
        s.ell(x, y, 7, 7, RD, flat=0)
        s.hoop(x, y, 7, 7, 1.9, GO, bias=b + 1)
        for a in range(0, 180, 45):
            c, d = 6 * math.cos(math.radians(a)), 6 * math.sin(math.radians(a))
            s.stroke([(x - c, y - d), (x + c, y + d)], GO, 3 + b)
        s.ell(x, y, 2.4, 2.4, GO, bias=1 + b)


@item
def road_boots(s):
    s.at = (0, 0, 0, .92)

    def worn(x, y, m):
        for yy in (17, 22, 27):  # cloth wound round the shin
            s.stroke([(10 + x, yy + y + 2), (21 + x, yy + y - 1)], CRM, 1, clip=m)
        s.blob([(24 + x, 31 + y), (30 + x, 33 + y), (30 + x, 38 + y), (24 + x, 38 + y)], SAF, 2, smooth=False, bias=1)
        for dx, dy in ((24, 32), (27, 32), (30, 35), (24, 36), (27, 38)):
            s.px([(dx + x, dy + y)], LE, 0)
        for i, r in enumerate((STRAW, LE, RD)):  # sole on sole on sole
            s.bar(10 + x, 41 + y + i * 1.8, 33 + x, 41 + y + i * 1.8, 1, r, bias=1)
    boots(s, BROWN, worn, cuff=CRM)


# ---- life and spirit flasks ------------------------------------------------------------------------
@item
def elixir_gourd(s):
    s.bar(24, 3, 24, 8, 2.4, RD, bias=1)
    s.ell(24, 15, 7.5, 7, SAF)
    s.ell(24, 33, 12.5, 11.5, SAF)
    s.limb([(17, 21, 1.6), (24, 23, 1.8), (31, 21, 1.6)], PLUM, bias=1)
    s.limb([(31, 22, 1.2), (37, 27, 1.6), (36, 33, .8)], PLUM, bias=1)
    s.box(19, 27, 29, 40, STRAW, 2, bias=1)
    for y in (29, 32, 35):
        s.stroke([(22, y), (26, y)], RD, 3)
    s.stroke([(24, 29), (24, 38)], RD, 3)


@item
def clay_flask(s):
    s.bar(24, 5, 24, 9, 3.4, RD, bias=1)
    s.blob(even((28, 9), (28, 15), (36, 22), (38, 33), (33, 43), (24, 44)), WOOD, 12)
    s.blob(even((28, 13), (29, 15), (36, 22), (37, 28), (32, 25), (28, 30), (24, 26)), CK, 9, line=False, bias=1)  # glaze running down
    s.limb([(20, 13, 1), (24, 14, 1.2), (28, 13, 1)], STRAW, bias=1)
    s.blob([(24, 29), (30, 35), (24, 41), (18, 35)], RD, 2, smooth=False, bias=1)
    s.stroke([(22, 35), (26, 35)], INK, 0)
    s.stroke([(24, 32), (24, 38)], INK, 0)


@item
def peach_wine(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    s.bar(24, 3, 24, 8, 2.6, WOOD, bias=1)
    s.blob(even((27, 8), (27, 17), (34, 24), (36, 34), (32, 43), (24, 44)), PALE, 10)
    s.limb([(19, 9, 1), (24, 10, 1.2), (29, 9, 1)], RD, bias=1)
    s.blob([(24, 24), (31, 27), (31, 35), (24, 40), (17, 35), (17, 27)], PEACH, 7, bias=1)
    s.stroke([(24, 26), (22, 31), (24, 37)], PEACH, 1)
    s.limb([(24, 25, .6), (29, 22, 2), (34, 22, .6)], LEAF, bias=1)


@item
def ginseng_flask(s):
    s.blob(even((27, 9), (34, 15), (38, 28), (34, 41), (24, 44)), JADE, 5)
    s.blob(even((25, 14), (32, 18), (34, 28), (31, 38), (24, 41)), JADE, 9, flat=1, line=False)
    s.blob(even((25, 27), (30, 28), (33, 34), (30, 39), (24, 41)), GOLD_GLOW, 3, flat=1, line=False)
    s.ell(24, 23, 4.5, 4.5, PEACH, bias=1)  # the fruit, curled up like a child
    s.blob([(20, 26), (28, 26), (30, 33), (27, 38), (21, 38), (18, 33)], PEACH, 5, bias=1)
    s.px([(22, 23), (26, 23)], PEACH, 0)
    s.stroke([(21, 32), (24, 34), (27, 32)], PEACH, 1)
    s.limb([(24, 19, .8), (21, 16, 1.4)], LEAF, bias=1)
    s.limb([(24, 19, .8), (27, 16, 1.4)], LEAF, bias=1)
    s.stroke([(13, 24), (13, 32)], JADE, 5)
    s.stroke([(14, 21), (15, 19)], JADE, 5)
    s.bar(20, 10, 28, 10, 2, GO)
    s.blob([(20, 8), (24, 2), (28, 8)], GO, 3, bias=1)


@item
def dew_vase(s):
    s.limb([(24, 12, 1), (29, 5, 1), (38, 5, .9), (42, 13, .7)], WOOD)
    for x, y, a in ((30, 4, -30), (35, 3, 10), (38, 8, 60), (42, 13, 80), (33, 8, 60), (41, 6, 30)):
        s.ell(x, y + 1, 3, 1.2, LEAF, rot=a, bias=1)
    s.blob(even((29, 11), (27, 15), (27, 19), (35, 25), (35, 33), (29, 39), (30, 44), (24, 45)), PALE, 10, bias=1)
    lines(s, [[(12, 27), (24, 30), (36, 27)]], SKY, 3)
    s.limb([(24, 38, .5), (20, 34, 1.4), (24, 32, 1.6), (28, 34, 1.4), (24, 38, .5)], SKY, bias=1, line=False)
    s.bar(20, 11, 28, 11, 1.4, GO)
    s.limb([(42, 21, .4), (42, 24, 1.8)], CY, flat=1)
    s.px([(41, 24)], CY, 2, glow=True)


@item
def tea_flask(s):
    s.hoop(24, 16, 11, 11, 1.5, WOOD, 180, 360)
    s.limb([(33, 30, 2.4), (39, 27, 2), (42, 20, 1.6)], LE, bias=1)
    s.blob(even((30, 18), (37, 25), (37, 35), (31, 42), (24, 43)), LE, 11, bias=1)
    s.blob(even((25, 14), (31, 17), (32, 20), (24, 22)), LE, 4, bias=1)
    s.ell(24, 13, 2.2, 2, GO, bias=1)
    s.limb([(24, 37, .6), (20, 31, 1.8), (22, 26, .5)], LEAF, bias=1)
    s.limb([(24, 37, .6), (28, 30, 1.8), (27, 25, .5)], LEAF, bias=1)


@item
def star_flask(s):
    s.bar(24, 5, 24, 9, 2.8, GO, bias=1)
    s.ell(24, 30, 14.5, 14, NIGHT, round=12)
    s.box(20, 9, 28, 19, NIGHT, 4, bias=1)
    s.bar(19, 12, 29, 12, 1.5, GO)
    for (x0, y0), (x1, y1) in (((31, 21), (25, 27)), ((22, 26), (15, 33)), ((34, 29), (27, 36))):  # falling
        s.stroke([(x0, y0), (x1, y1)], CY, 1, glow=True)
        s.px([(x1 + i, y1) for i in (-1, 0, 1)] + [(x1, y1 + 1), (x1, y1 - 1)], GOLD_GLOW, 1, glow=True)
        s.px([(x1, y1)], GOLD_GLOW, 2, glow=True)
    s.px([(18, 23), (30, 40), (21, 39), (36, 34)], CY, 2, glow=True)
    s.stroke([(12, 27), (13, 23), (16, 20)], NIGHT, 5)


@item
def thunder_flask(s):
    s.at = (0, 0, 0, .92)  # a little smaller, to leave room for the outline
    s.bar(24, 3, 24, 8, 2.8, WOOD, bias=1)
    s.blob(even((28, 9), (28, 16), (38, 38), (36, 43), (24, 44)), PLUM, 10, smooth=False)
    s.blob(even((25, 17), (34, 38), (33, 41), (24, 41)), VI, 4, smooth=False, flat=0, line=False)
    p = [(26, 17), (20, 26), (27, 27), (19, 40)]
    for a, b in zip(p, p[1:]):
        s.stroke([a, b], VI, 1, 3, glow=True)
    for a, b in zip(p, p[1:]):
        s.stroke([a, b], VI, 2, 1, glow=True)
    s.stroke([(27, 27), (32, 34)], VI, 1, glow=True)
    s.limb([(18, 11, 1.2), (24, 13, 1.4), (30, 11, 1.2)], AR, bias=1)
    s.limb([(30, 11, 1), (37, 14, 1), (34, 22, 1)], AR, bias=1)


@item
def tortoise_wine(s):
    s.at = (0, -1, 0, .94)
    s.bar(24, 5, 24, 10, 2.8, WOOD, bias=1)
    for x0, y0, x1, y1 in ((15, 40, 11, 45), (33, 40, 37, 45)):
        s.bar(x0, y0, x1, y1, 2.4, LEAF, bias=1)
    s.limb([(36, 24, 2.4), (41, 20, 2.8), (43, 18, 2.6)], LEAF, bias=1)  # its head, out for a look
    s.px([(43, 17)], INK, 0)
    s.box(20, 11, 28, 18, SNK, 3, bias=1)
    s.blob(even((29, 16), (37, 23), (39, 33), (34, 42), (24, 44)), SNK, 12, bias=1)
    m = s.last
    hexagon = [(24, 22), (30, 26), (30, 34), (24, 38), (18, 34), (18, 26), (24, 22)]
    for a, b in zip(hexagon, hexagon[1:]):
        s.stroke([a, b], SNK, 0, clip=m)
        s.stroke([a, (24 + (a[0] - 24) * 2.4, 30 + (a[1] - 30) * 2.4)], SNK, 0, clip=m)
    s.limb([(19, 13, 1.1), (24, 14, 1.3), (29, 13, 1.1)], RD, bias=1)


@item
def dragonwell_flask(s):
    s.bar(24, 4, 24, 9, 2.6, GO, bias=1)
    s.blob(even((27, 9), (27, 15), (36, 23), (37, 34), (32, 43), (24, 44)), TEAL, 12, bias=1)
    s.blob(even((25, 21), (32, 25), (34, 33), (30, 40), (24, 41)), CY, 5, flat=0, line=False)
    s.limb([(17, 38, 1), (24, 39, 2), (31, 35, 2.2), (29, 29, 2), (22, 30, 1.8), (18, 26, 1.8)], GO, bias=1)  # who lives in the well
    s.ell(19, 25, 3, 2.4, GO, bias=1)
    s.stroke([(21, 22), (24, 20)], GO, 4)
    s.px([(18, 25)], EM, 1, glow=True)
    s.px([(28, 25), (30, 24), (15, 33), (22, 35)], CY, 2, glow=True)
    s.bar(20, 14, 28, 14, 1.5, GO, bias=1)
    s.stroke([(13, 29), (14, 25), (17, 22)], TEAL, 5)


@item
def morning_dew(s):
    s.limb([(24, 7, 1), (17, 8, 2.6), (10, 13, .5)], LEAF, bias=1)
    s.limb([(24, 7, 1), (31, 6, 2.6), (39, 10, .5)], LEAF, bias=1)
    s.bar(24, 7, 24, 10, 2.4, WOOD, bias=1)
    s.blob(even((27, 11), (28, 18), (35, 29), (35, 38), (30, 44), (24, 45)), PALE, 6, bias=-1)
    s.blob(even((25, 28), (31, 30), (33, 37), (29, 42), (24, 43)), SKY, 8, bias=1, line=False)
    s.stroke([(15, 30), (20, 31), (27, 29), (33, 30)], SKY, 5)
    s.stroke([(16, 27), (18, 22), (20, 19)], PALE, 5)
    for x, y in ((39, 14), (21, 37), (28, 35)):
        s.limb([(x, y - 3, .4), (x, y, 1.7)], CY, flat=1)
        s.px([(x - 1, y)], CY, 2, glow=True)


# ---- charms ----------------------------------------------------------------------------------------
@item
def jade_bridle(s):
    s.hoop(24, 22, 14, 16, 1.8, LE, 150, 390, bias=1)
    s.limb([(12, 30, 1.8), (24, 27, 2), (36, 30, 1.8)], LE, bias=1)
    s.limb([(13, 13, 1.8), (24, 16, 2), (35, 13, 1.8)], LE, bias=1)
    for x in (11, 37):
        s.hoop(x, 33, 4, 4, 2, JADE, bias=1)
    s.bar(14, 36, 34, 36, 1.7, AR, bias=1)
    for x, y in ((13, 14), (35, 14)):
        s.ell(x, y, 2.4, 2.4, GO)
    s.ell(24, 16, 3.8, 4.4, JADE, bias=1)
    s.limb([(37, 38, 1), (36, 43, 1), (30, 45, .8)], LE, bias=2)


@item
def wolf_fang(s):
    s.limb([(13, 3, 1), (18, 9, 1), (24, 12, 1.2), (30, 9, 1), (35, 3, 1)], LE, bias=2)
    s.limb([(23, 18, 5), (25, 28, 4.2), (24, 37, 2.6), (19, 44, .5)], BO, bias=1)
    s.stroke([(27, 20), (28, 28), (26, 36)], BO, 1)
    s.blob([(17, 12), (30, 12), (30, 20), (24, 22), (17, 20)], AR, 4, bias=1)
    s.stroke([(17, 19), (24, 21), (30, 19)], AR, 0)
    s.px([(21, 16), (22, 16), (26, 16), (25, 16)], EM, 1, glow=True)
    s.limb([(30, 14, 1.2), (36, 20, 2), (37, 28, .8)], GREY, bias=1)


@item
def paper_talisman(s):
    s.blob([(13, 4), (34, 3), (35, 41), (31, 45), (24, 42), (18, 45), (14, 43)], STRAW, 3, smooth=False, bias=1)
    m = s.last
    s.stroke([(17, 9), (31, 8)], RD, 3, 2, clip=m)
    for p in ([(24, 9), (24, 38)], [(18, 15), (30, 14)], [(18, 20), (30, 19)], [(18, 15), (18, 20)], [(30, 14), (30, 19)],
              [(24, 24), (18, 28)], [(18, 28), (30, 31)], [(30, 31), (18, 35)], [(18, 35), (18, 38)], [(24, 24), (30, 26)]):
        s.stroke(p, RD, 3, clip=m)
    s.ell(24, 17, 1.6, 1.6, RD, flat=4, line=False)


@item
def cinnabar_brush(s):
    with s.placed(45, 0, 0, .92):
        s.bar(24, -4, 24, 28, 2, RD, bias=1)
        s.hoop(24, -7, 2, 2, .8, GO, bias=1)
        s.bar(24, 27, 24, 32, 2.8, GO)
        s.blob([(20.5, 33), (27.5, 33), (29, 40), (24, 53), (19, 40)], PALE, 4, bias=1)
        s.blob([(20, 42), (28, 42), (24, 53)], BLOOD, 3, line=False, bias=1)
    s.stroke([(16, 43), (24, 44), (31, 42), (39, 43)], BLOOD, 3, 2)


@item
def boar_tusk(s):
    s.limb([(33, 36, 5.5), (22, 37, 5), (12, 29, 3.8), (9, 17, 2.2), (13, 7, .5)], BO, bias=1)
    s.stroke([(31, 40), (21, 40), (11, 32), (8, 21)], BO, 1)
    s.bar(33, 31, 34, 42, 2.4, COPPER, bias=1)
    s.bar(37, 32, 38, 41, 2.2, RD, bias=1)
    s.limb([(39, 34, 1), (42, 24, 1), (36, 15, 1), (30, 19, 1), (33, 30, 1)], RD, bias=2)


@item
def river_stone(s):
    s.blob([(8, 28), (12, 17), (25, 12), (37, 17), (42, 28), (36, 37), (22, 40), (12, 36)], BLU, 14, bias=1)
    m = s.last
    s.stroke([(8, 24), (18, 27), (30, 22), (42, 25)], PALE, 4, 2, clip=m)
    s.stroke([(10, 33), (20, 35), (32, 31), (40, 32)], PALE, 3, clip=m)
    s.px([(17, 18), (18, 18), (19, 17), (17, 19)], PALE, 5)


@item
def monkey_hair(s):
    for x0, x1, x2, w in ((22, 13, 17, 1.2), (24, 21, 10, 1.4), (24, 27, 26, 1.6), (25, 33, 34, 1.4), (26, 38, 40, 1.1)):
        s.limb([(24, 36, 1.2), (x0 + (x1 - x0) * .4, 26, w + .4), (x1, 15, w), (x2, 4 + abs(x2 - 24) * .35, .4)], FUR, bias=1)
    s.blob([(20, 33), (28, 33), (29, 44), (24, 46), (19, 44)], FUR, 4)
    s.fur(2, 12, length=3)
    s.bar(20, 33, 28, 33, 2.2, RD, bias=1)
    s.limb([(28, 33, 1), (34, 37, 1.4), (33, 43, .8)], RD, bias=1)
    for x, y in ((9, 8), (40, 22)):
        s.px([(x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)], GOLD_GLOW, 1, glow=True)
        s.px([(x, y)], GOLD_GLOW, 2, glow=True)


@item
def bronze_mirror(s):
    s.bar(24, 34, 24, 42, 2.4, COPPER)
    s.tassel(24, 42, RD, 5)
    s.ell(24, 19, 16, 16, COPPER, round=5)
    for a in range(0, 360, 45):
        s.px([(24 + 14 * math.cos(math.radians(a)), 19 + 14 * math.sin(math.radians(a)))], COPPER, 0)
    s.ell(24, 19, 11.5, 11.5, SKY, round=14, bias=-1)
    m = s.last
    s.blob([(16, 27), (17, 17), (15, 11), (20, 15), (28, 15), (33, 11), (31, 17), (32, 27), (28, 31), (20, 31)], INK, 4, smooth=False, flat=1, line=False)  # what looks back
    s.rid[~m & (s.rid == s._rid(INK))] = s._rid(COPPER)
    s.stroke([(19, 20), (21, 21)], EM, 1, 2, glow=True)
    s.stroke([(28, 20), (26, 21)], EM, 1, 2, glow=True)
    s.stroke([(21, 26), (24, 27), (27, 26)], EM, 1, glow=True)
    s.stroke([(14, 15), (16, 12)], SKY, 5)


@item
def storm_seal(s):
    s.blob([(9, 27), (24, 22), (40, 27), (40, 38), (24, 44), (9, 38)], JADE, 5, smooth=False)
    m = s.last
    s.blob([(9, 27), (24, 22), (40, 27), (24, 33)], JADE, 5, smooth=False, bias=1)
    s.stroke([(9, 36), (24, 42), (40, 36)], RD, 3, 2, clip=m)
    for x, y, k in ((15, 22, 5), (33, 22, 5), (24, 24, 5.5), (19, 15, 6), (29, 14, 6.5), (24, 18, 6)):  # a storm cloud for a handle
        s.ell(x, y, k, k * .9, SKY, bias=-1)
    s.limb([(17, 17, 1), (21, 14, 1.3), (20, 18, .8)], SKY, bias=2, line=False)
    p = [(26, 12), (22, 19), (27, 20), (23, 28)]
    for a, b in zip(p, p[1:]):
        s.stroke([a, b], GOLD_GLOW, 1, 2, glow=True)


@item
def pig_bell(s):
    s.hoop(24, 8, 4, 4, 1.5, RD, bias=1)
    s.ell(24, 27, 15, 15, GO, round=13)
    for d in (-1, 1):
        s.blob([(24 + 6 * d, 15), (24 + 14 * d, 9), (24 + 15 * d, 19)], GO, 4, bias=1)
        s.px([(24 + 6 * d, 23), (24 + 6 * d, 24), (24 + 7 * d, 23)], GO, 0)
    s.ell(24, 29, 6, 4.2, GO, bias=1)
    s.px([(22, 29), (22, 30), (26, 29), (26, 30)], GO, 0)
    s.stroke([(13, 36), (24, 38), (35, 36)], INK, 0, 2)
    s.ell(24, 38, 2.4, 2, INK, flat=0, line=False)
    s.ell(24, 38, 1.2, 1.2, AR, flat=5, line=False)


@item
def heart_sutra(s):
    for x in (11, 37):
        s.bar(x, 5, x, 43, 1.8, GO)
        s.ell(x, 5, 2.6, 2, RD, bias=1)
        s.ell(x, 43, 2.6, 2, RD, bias=1)
    s.box(12, 9, 36, 39, STRAW, 3, bias=1)
    for x in (11, 37):
        s.bar(x, 10, x, 38, 3.4, STRAW, bias=0)
    for i, x in enumerate((17, 20, 28, 31)):
        for y in range(12, 36 - (i % 3) * 3, 3):
            s.px([(x, y), (x + 1, y), (x, y + 1)], INK, 1)
    s.gem(24, 17, 2.2, 2.2, EM)
    s.limb([(24, 34, .8), (20, 28, 2), (24, 25, 2.4), (28, 28, 2), (24, 34, .8)], GO, bias=1)
    for a in (200, 235, 270, 305, 340):
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        s.px([(24 + 5 * c, 17 + 5 * d)], GOLD_GLOW, 1, glow=True)


# ---- finds from chests and pouches: FINDS in data.js ------------------------------------------------
FINDS = {}


def find(draw):
    FINDS[draw.__name__] = draw
    return draw


@find
def iron(s):
    s.blob([(8, 32), (13, 20), (22, 11), (33, 13), (40, 24), (39, 35), (28, 41), (14, 40)], AR, 11, smooth=False, bias=0)
    m = s.last
    for a, b in (((13, 20), (22, 26)), ((22, 26), (33, 13)), ((22, 26), (26, 41)), ((22, 26), (39, 33))):
        s.stroke([a, b], AR, 5, clip=m)
    for x, y in ((16, 31), (31, 23), (31, 35), (22, 17)):
        s.px([(x + i, y) for i in (-2, -1, 0, 1, 2)] + [(x, y + i) for i in (-2, -1, 1, 2)], CY, 1, glow=True)
        s.px([(x, y)], CY, 2, glow=True)


@find
def peach(s):
    s.limb([(25, 13, 1.4), (27, 5, 1.2)], WOOD, bias=1)
    s.blob([(24, 13), (34, 12), (41, 22), (38, 34), (25, 44), (11, 35), (7, 23), (14, 12)], PEACH, 15, folds=[([(25, 13), (16, 22), (17, 34), (24, 43)], -1.6, 1.3)])
    s.limb([(26, 12, .6), (33, 7, 2.8), (42, 9, .5)], LEAF, bias=1)
    s.limb([(25, 12, .6), (17, 7, 2.4), (10, 10, .5)], LEAF)


@find
def elixir(s):
    s.bar(24, 5, 24, 11, 2.6, WOOD, bias=1)
    s.box(20, 11, 28, 20, PALE, 4)
    s.ell(24, 31, 13, 12.5, PALE, round=6)
    s.ell(24, 32, 10.5, 9.5, BLOOD, round=9, bias=1)
    s.stroke([(15, 27), (20, 28), (27, 26), (33, 28)], BLOOD, 5)
    s.px([(20, 34), (27, 32), (24, 37), (29, 36)], BLOOD, 5)
    s.stroke([(14, 28), (16, 23), (19, 21)], PALE, 5)
    s.bar(19, 12, 29, 12, 1.4, GO)


@find
def merit(s):
    for a in range(0, 360, 30):
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        s.stroke([(24 + 17 * c, 23 + 17 * d), (24 + (20 if a % 60 else 22) * c, 23 + (20 if a % 60 else 22) * d)], GOLD_GLOW, 1, glow=True)
    for d in (-1, 1):  # a golden lotus
        s.blob([(24, 35), (24 + 16 * d, 30), (24 + 16 * d, 19), (24 + 6 * d, 24)], GO, 5)
        s.blob([(24, 35), (24 + 11 * d, 25), (24 + 9 * d, 12), (24 + 2 * d, 20)], GO, 5, bias=1)
    s.blob([(24, 8), (30, 20), (24, 35), (18, 20)], GO, 5, bias=1)
    s.limb([(12, 35, 1.6), (24, 38, 2.4), (36, 35, 1.6)], RD, bias=1)


@find
def tea(s):
    for x in (18, 24, 30):  # steam
        s.stroke([(x, 15), (x - 2, 12), (x + 1, 8), (x - 1, 4)], PALE, 4)
    s.ell(24, 40, 14, 3.6, WOOD, bias=1)
    s.blob([(10, 21), (38, 21), (36, 32), (30, 39), (18, 39), (12, 32)], JADE, 11, smooth=False, bias=1)
    s.ell(24, 21, 14.5, 5, JADE, bias=2, round=3)
    s.ell(24, 21.5, 11.5, 3.2, LEAF, flat=3)
    s.limb([(20, 22, .5), (24, 21, 1.2), (28, 21, .4)], LEAF, flat=1, line=False)
    s.stroke([(16, 27), (18, 33)], JADE, 5)


@find
def tiger_wine(s):
    s.bar(24, 5, 24, 10, 3.6, RD, bias=1)
    s.blob(even((29, 10), (29, 15), (37, 22), (38, 34), (33, 43), (24, 44)), TI, 12, bias=1)
    m = s.last
    for d in (-1, 1):
        for y in (21, 27, 34):
            s.stroke([(24 + 15 * d, y), (24 + 10 * d, y + 2), (24 + 7 * d, y + 1)], LE, 0, 2, clip=m)
    s.limb([(17, 13, 1.4), (24, 15, 1.6), (31, 13, 1.4)], RD, bias=1)
    s.bar(18, 36, 30, 26, 1.7, BO, bias=1)  # the bone
    for x, y in ((17, 34), (19, 38), (29, 24), (31, 28)):
        s.ell(x, y, 2.3, 2.3, BO, bias=1)


@find
def turtle_soup(s):
    for x in (17, 31):
        s.stroke([(x, 13), (x - 2, 10), (x + 1, 6), (x - 1, 3)], PALE, 4)
    for d in (-1, 1):
        s.hoop(24 + 17 * d, 24, 3.6, 3.4, 1.5, AR, bias=1)
        s.limb([(24 + 9 * d, 37, 2.4), (24 + 11 * d, 44, 1.8)], AR)
    s.blob([(8, 21), (40, 21), (39, 32), (32, 40), (16, 40), (9, 32)], AR, 12, smooth=False)
    s.ell(24, 21, 16.5, 5.6, AR, bias=1, round=3)
    s.ell(24, 21.5, 13.5, 3.8, SAF, flat=2)
    s.blob([(16, 22), (18, 15), (24, 12), (30, 15), (32, 22), (24, 24)], INK, 7, bias=2)
    for p in ([(21, 14), (27, 14), (29, 18), (26, 21), (22, 21), (19, 18), (21, 14)], [(19, 18), (16, 20)], [(29, 18), (32, 20)]):
        s.stroke(p, SNK, 4, clip=True)
    s.px([(12, 21), (35, 22), (14, 23)], LEAF, 4)
    s.stroke([(12, 31), (24, 34), (36, 31)], GO, 3)


@find
def incense(s):
    s.limb([(23, 15, .8), (18, 11, 1.4), (24, 7, 1.8), (32, 8, 1.6), (33, 3, .8)], PLUM, bias=2)
    s.limb([(28, 15, .6), (34, 14, 1.2), (38, 10, .6)], PLUM, bias=2)
    for x0, x1 in ((20, 17), (24, 24), (28, 31)):
        s.bar(24 + (x0 - 24) * .6, 30, x1, 17, .8, RD, bias=1)
        s.px([(x1, 16), (x1, 17)], EM, 1, glow=True)
    for d in (-1, 1):
        s.limb([(24 + 12 * d, 31, 1.4), (24 + 17 * d, 27, 1.6), (24 + 16 * d, 23, 1)], GO, bias=1)
        s.limb([(24 + 8 * d, 39, 2.2), (24 + 10 * d, 44, 1.5)], GO)
    s.blob([(11, 28), (37, 28), (38, 34), (32, 41), (16, 41), (10, 34)], GO, 9)
    s.ell(24, 28, 13.5, 3.6, GO, bias=1, round=2)
    s.ell(24, 28, 10.5, 2, ASH, flat=3)
    s.stroke([(18, 35), (21, 36), (23, 35)], GO, 0)  # a sleeping face
    s.stroke([(26, 35), (28, 36), (31, 35)], GO, 0)


def jar(s, body, bias=0):
    """A squat pot with a wide mouth, for throwing."""
    s.blob(even((33, 17), (39, 26), (38, 36), (32, 44), (24, 45)), body, 12, bias=bias)
    m = s.last
    s.ell(24, 17, 11.5, 4, body, bias=bias + 1, round=3)
    s.ell(24, 17, 8.5, 2.4, INK, flat=0)
    return m


@find
def viper_jar(s):
    jar(s, COPPER, -1)
    s.stroke([(10, 27), (24, 30), (38, 27)], INK, 1)
    s.stroke([(11, 37), (24, 40), (37, 37)], INK, 1)
    for pts, d in (([(20, 18, 2), (18, 12, 2), (12, 11, 2), (10, 6, 2.2)], -1), ([(28, 18, 2), (31, 13, 2), (36, 14, 2), (38, 9, 2.2)], 1), ([(24, 18, 2.2), (26, 12, 2.2), (22, 8, 2.2), (24, 4, 2.4)], 1)):
        s.limb(pts, SNK, bias=1)
        x, y, _ = pts[-1]
        s.ell(x + d, y, 3.2, 2.4, SNK, bias=1)
        s.px([(x + d * 2, y - 1)], EM, 1, glow=True)
        s.px([(x + d * 5, y + 1), (x + d * 6, y + 2)], RD, 4)
    s.gem(24, 34, 2.6, 3, GR)


@find
def mud_jar(s):
    m = jar(s, BLU)
    s.stroke([(10, 30), (15, 28), (20, 31), (26, 29), (32, 31), (39, 28)], PALE, 3, clip=m)
    s.blob([(14, 17), (18, 12), (24, 10), (30, 12), (34, 17), (24, 20)], BROWN, 6, bias=1)
    for x, y0, y1, w in ((15, 17, 23, 2.4), (22, 19, 31, 2.8), (30, 18, 26, 2.4)):  # running down the side
        s.limb([(x, y0, w), (x, (y0 + y1) / 2, w * .8), (x, y1, w)], BROWN, bias=1, line=False)
    s.ell(23, 12, 1.8, 1.4, BROWN, bias=2, line=False)
    s.limb([(29, 11, 1), (32, 5, 1.1), (30, 2, .4)], LEAF, bias=1)
    s.ell(9, 43, 4, 1.8, BROWN, bias=1)


def scroll(s, paper, cord, rod, grade):
    """A rolled scroll with a blade written on it. A higher grade has more on it."""
    s.blob([(12, 10), (36, 10), (36, 38), (12, 38)], paper, 3, smooth=False, bias=1)
    m = s.last
    if grade >= 2:
        s.stroke([(14, 10), (14, 38)], cord, 3, clip=m)
        s.stroke([(33, 10), (33, 38)], cord, 3, clip=m)
    for y in (15, 19, 29, 33):
        s.px([(17, y), (18, y), (17, y + 1)] if y > 24 else [(30, y), (31, y), (31, y + 1)], INK, 1)
    blade, hilt = {4: (VI, PLUM), 5: (EM, RD)}.get(grade, (AR, LE))
    lit = dict(flat=1) if grade >= 4 else dict(bias=2)
    with s.placed(45, k=.62):
        s.blob([(24, 3), (28, 9), (27, 31), (21, 31), (20, 9)], blade, 3, smooth=False, **lit)
        s.stroke([(24, 8), (24, 30)], blade, 2 if grade >= 4 else 1, glow=grade >= 4)
        s.limb([(16, 32, 2), (24, 34, 2.4), (32, 32, 2)], GO, bias=1)
        s.bar(24, 36, 24, 45, 2.2, hilt, bias=1)
    for y in (9, 39):
        s.bar(9, y, 39, y, 3.6, paper)
        for x in (6, 42):
            s.bar(x, y, x + (1 if x < 24 else -1), y, 2.4 + .2 * grade, rod, bias=1)
        if grade >= 3:
            s.gem(24, y, 1.8, 1.8, {3: CY, 4: VI, 5: EM}[grade])
    s.limb([(33, 42, 1), (35, 45, 1.4)], cord, bias=1)
    for x, y in ((6, 19), (42, 28), (41, 16), (7, 30))[:max(grade - 3, 0) * 2]:
        light = GOLD_GLOW if grade == 5 else VI
        s.px([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], light, 1, glow=True)
        s.px([(x, y)], light, 2, glow=True)


@find
def common_scroll(s):
    scroll(s, CRM, CRM, WOOD, 1)


@find
def uncommon_scroll(s):
    scroll(s, CRM, LEAF, COPPER, 2)


@find
def rare_scroll(s):
    scroll(s, PALE, SKY, AR, 3)


@find
def epic_scroll(s):
    scroll(s, PALE, PLUM, PLUM, 4)


@find
def heavenly_scroll(s):
    scroll(s, STRAW, RD, GO, 5)


def cursed(s, rod, grade, light=BLOOD):
    """A scroll on black paper that bleeds, with an eye where a good one has its blade."""
    s.blob([(12, 10), (36, 10), (36, 38), (12, 38)], SOOT, 1, smooth=False)
    m = s.last
    for x in (14, 33):
        s.stroke([(x, 10), (x, 38)], light, 3, clip=m)
    s.ell(24, 23, 8.5, 5.5, light, bias=2)
    s.ell(24, 23, 2.2, 4.6, INK, flat=1)
    s.px([(23, 21), (23, 22)], light, 4, glow=True)
    for x, y in ((18, 29), (24, 30), (30, 29))[:1 + grade // 2]:
        s.limb([(x, y, .8), (x, y + 4, 1.4)], light, bias=1, line=False)
    for y in (9, 39):
        s.bar(9, y, 39, y, 3.6, SOOT)
        for x in (6, 42):
            s.bar(x, y, x + (1 if x < 24 else -1), y, 2.4 + .2 * grade, rod, bias=1)
        if grade >= 3:
            s.gem(24, y, 1.8, 1.8, light)
    s.limb([(33, 42, 1), (35, 45, 1.4)], light, bias=1)


@find
def blood_scroll(s):
    cursed(s, WOOD, 1)


@find
def gate_scroll(s):
    cursed(s, COPPER, 2, COPPER)


@find
def mountain_scroll(s):
    cursed(s, AR, 3, STRAW)


@find
def ghost_scroll(s):
    cursed(s, PLUM, 4, LEAF)


@find
def bone_scroll(s):
    cursed(s, GO, 5, PALE)


def effect_scroll(s, paper, cord, rod, grade):
    """A pale scroll like the plain ones, but with room for a sign of what it does."""
    s.blob([(12, 10), (36, 10), (36, 38), (12, 38)], paper, 3, smooth=False, bias=1)
    m = s.last
    for x in (14, 33):
        s.stroke([(x, 10), (x, 38)], cord, 3, clip=m)
    for y in (9, 39):
        s.bar(9, y, 39, y, 3.6, cord)
        for x in (6, 42):
            s.bar(x, y, x + (1 if x < 24 else -1), y, 2.4 + .2 * grade, rod, bias=1)


@find
def sting_scroll(s):
    effect_scroll(s, CRM, LEAF, WOOD, 1)
    s.limb([(19, 33, 2.6), (26, 32, 2.4), (30, 27, 2.1), (28, 21, 1.8), (22, 19, 1.5)], LEAF, bias=1)  # a scorpion's tail
    s.limb([(22, 19, 1.6), (18, 23, .6)], BLOOD, bias=1)
    s.px([(17, 27), (17, 28)], LEAF, 4, glow=True)


@find
def sands_scroll(s):
    effect_scroll(s, CRM, STRAW, COPPER, 2)
    s.blob([(18, 15), (30, 15), (25, 24), (30, 33), (18, 33), (23, 24)], SKY, 4, smooth=False)  # an hourglass
    s.blob([(20, 32), (28, 32), (24, 27)], STRAW, 3, smooth=False, bias=1)
    for y in (15, 33):
        s.bar(17, y, 31, y, 1.4, WOOD, bias=1)


@find
def silk_scroll(s):
    effect_scroll(s, NIGHT, PALE, AR, 3)
    for a in range(0, 180, 45):  # a web
        c, d = 8 * math.cos(math.radians(a)), 10 * math.sin(math.radians(a))
        s.stroke([(24 - c, 24 - d), (24 + c, 24 + d)], PALE, 4)
    for k in (.45, .9):
        ring = [(24 + 8 * k * math.cos(math.radians(a)), 24 + 10 * k * math.sin(math.radians(a))) for a in range(0, 361, 45)]
        s.stroke(ring, PALE, 3)
    s.ell(24, 24, 2.2, 2.2, BLOOD, bias=1)


@find
def wind_scroll(s):
    effect_scroll(s, PALE, SAF, PLUM, 4)
    for y, x in ((20, 28), (27, 30), (34, 26)):  # three gusts, each with a curl at the end
        s.stroke([(17, y), (x, y)], SAF, 1)
        s.stroke([(x, y), (x + 1, y - 2)], SAF, 1)
        s.stroke([(x + 1, y - 3), (x - 1, y - 4)], SAF, 1)
        s.stroke([(x - 3, y - 3), (x - 3, y - 2)], SAF, 1)


@find
def hoop_scroll(s):
    effect_scroll(s, STRAW, RD, GO, 5)
    s.hoop(24, 25, 7, 5, 1.6, GO, bias=1)  # the hoop on Monkey King's head
    for x, y in ((17, 17), (24, 14), (31, 17)):
        s.px([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], RD, 3, glow=True)
        s.px([(x, y)], GOLD_GLOW, 2, glow=True)


# ---- one-use treasures ------------------------------------------------------------------------------
@find
def golden_elixir(s):
    for a in range(0, 360, 45):
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        s.stroke([(24 + 15 * c, 18 + 15 * d), (24 + 18 * c, 18 + 18 * d)], GOLD_GLOW, 1, glow=True)
    s.ell(24, 18, 11, 11, GO, bias=1)  # the pill, over a red lacquer dish
    s.hoop(24, 18, 7, 7, 1, RD, 200, 380, bias=1)
    s.px([(19, 12), (20, 12), (19, 13), (18, 14)], GOLD_GLOW, 2, glow=True)
    s.blob([(8, 32), (40, 32), (34, 40), (14, 40)], RD, 6, smooth=False, bias=1)
    s.ell(24, 32, 16, 3.4, RD, bias=2, round=3)
    s.bar(17, 42, 31, 42, 2, GO, bias=1)


@find
def jade_seal(s):
    s.box(9, 27, 39, 41, JADE, 5, bias=1)
    s.box(9, 38, 39, 44, RD, 2, bias=1)
    s.stroke([(13, 33), (18, 33), (18, 36)], JADE, 5)
    s.stroke([(35, 33), (30, 33), (30, 36)], JADE, 5)
    s.limb([(12, 25, 2.4), (14, 17, 3.6), (22, 14, 4.2), (31, 17, 4), (36, 24, 2.4)], JADE, bias=1)  # a dragon lying on top
    s.ell(14, 14, 5.2, 4.4, JADE, bias=2)
    s.limb([(16, 10, 1.2), (21, 5, .8)], GO, bias=1)
    s.limb([(12, 10, 1.2), (10, 4, .8)], GO, bias=1)
    s.px([(12, 13), (13, 13)], INK, 0)
    s.limb([(36, 24, 1.6), (41, 18, 1.2), (38, 12, .6)], GO, bias=1)


@find
def ginseng_fruit(s):
    s.limb([(24, 11, 1.2), (24, 3, 1)], WOOD, bias=1)
    s.limb([(24, 9, .6), (33, 5, 2.8), (42, 9, .5)], LEAF, bias=1)
    s.limb([(24, 9, .6), (15, 5, 2.8), (6, 9, .5)], LEAF)
    for d in (-1, 1):
        s.limb([(24 + 5 * d, 40, 3.6), (24 + 11 * d, 41, 3)], PEACH, bias=1)
        s.limb([(24 + 7 * d, 27, 2.6), (24 + 12 * d, 32, 2.4), (24 + 6 * d, 34, 2)], PEACH, bias=1)
    s.ell(24, 33, 9, 9, PEACH, bias=1)
    s.ell(24, 19, 9, 8.5, PEACH, bias=1)  # it looks like a baby
    s.stroke([(19, 20), (21, 20)], PEACH, 0)
    s.stroke([(27, 20), (29, 20)], PEACH, 0)
    s.stroke([(23, 24), (25, 24)], BLOOD, 2)


@find
def purple_gourd(s):
    s.bar(24, 3, 24, 8, 2.2, GO, bias=1)
    s.ell(24, 15, 7.5, 7, PLUM, bias=1)
    s.ell(24, 33, 12.5, 11.5, PLUM, bias=1)
    s.limb([(16, 22, 1.4), (24, 24, 1.8), (32, 22, 1.4)], GO, bias=1)
    s.limb([(31, 23, 1), (38, 28, 1.4), (36, 35, .7)], GO, bias=1)
    s.hoop(24, 33, 6.5, 6.5, 1, GO, bias=1)
    s.ell(24, 33, 2.4, 2.4, GO, bias=2)


@find
def purple_bells(s):
    s.bar(8, 7, 40, 7, 1.8, GO, bias=1)
    for x, y, light in ((12, 22, EM), (36, 22, PALE), (24, 30, STRAW)):  # fire, smoke and sand
        s.bar(x, 8, x, y - 9, .9, RD, bias=1)
        s.blob([(x - 3, y - 8), (x + 3, y - 8), (x + 6, y), (x + 8, y + 7), (x - 8, y + 7), (x - 6, y)], PLUM, 5, bias=1)
        s.bar(x - 7, y + 7, x + 7, y + 7, 1.5, GO, bias=1)
        s.ell(x, y + 11, 2.2, 2.2, light, bias=1)


@find
def sleep_insects(s):
    s.box(10, 24, 38, 43, WOOD, 4, bias=1)  # a little cage of bamboo
    for x in (15, 20, 28, 33):
        s.bar(x, 26, x, 41, 1, STRAW, bias=1)
    s.bar(9, 25, 39, 25, 1.8, STRAW, bias=1)
    s.bar(9, 43, 39, 43, 1.8, STRAW, bias=1)
    for x, y in ((14, 14), (31, 10), (24, 33)):
        s.ell(x - 3.5, y - 2, 3.6, 2, SKY, rot=30, bias=2)
        s.ell(x + 3.5, y - 2, 3.6, 2, SKY, rot=-30, bias=2)
        s.ell(x, y + 1, 2.2, 3.6, NIGHT, bias=1)
        s.px([(x - 1, y - 1), (x + 1, y - 1)], GOLD_GLOW, 1, glow=True)


def draw(name):
    s = Item()
    (ITEMS.get(name) or FINDS[name])(s)
    return s.image(outline=(20, 13, 20), rim=(104, 92, 128))
