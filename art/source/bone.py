"""White Tiger Ridge, home of the White Bone Demon: a mountain made of old bones, under a cold green night.

A sample for the third battle. Made the same way as the Burning Temple in temple.py, and on the same grid.
"""
import numpy as np

import temple
from pixel import Sprite, ramp
from temple import H, W, X, Y, Noise, cells, colours, finish, on_top, standing

EARTH = ramp("0c1a1e 16292d 22393c 30494a 42605d 587872")  # cold grave soil
BONE = ramp("2b3a3e 50605f 7d8a82 a6ae9f c9cdb8 e6e5d0 f8f6e6")
GAP = ramp("03080b 071318 0c2026 12313a 1b4c56")
GHOST = ramp("0f4a4c 1c7a74 38b3a0 7fe3c8 d6fff0")
LILY = ramp("3a0612 7a0d1e b81a28 e8343a ff7a68")
STEM = ramp("0d211c 17382c 27563f")


def soil(seed, plates=0.5):
    """Dark soil with worn plates of bone coming up through it. plates: how much of it is bone."""
    n = Noise(seed)
    top = colours(EARTH, 0.50 + 0.5 * (n.rough(X / 13, Y / 8) - 0.5) + 0.10 * (n(X / 2.4, Y / 1.8) - 0.5))
    gap, stone = cells(seed, 15)
    much = n.rough(X / 19 + 4, Y / 11 + 7)
    m = (much > 1 - plates) & (gap > 2.0 + 1.6 * n(X / 5, Y / 4))
    tone = 0.27 + 0.12 * stone + 0.34 * (n.rough(X / 10, Y / 6) - 0.5) + 0.06 * (n(X / 2, Y / 1.6) - 0.5)
    top[m] = colours(BONE, tone)[m]
    lit = m & ~np.roll(m, 1, 0)
    top[lit] = colours(BONE, tone + 0.16)[lit]
    under = ~m & np.roll(m, 1, 0)
    top[under] = colours(EARTH, 0.12 + 0 * X)[under]
    return top


def floor(seed, plates=0.5):
    return finish(soil(seed, plates), seed)


def small_skull(p, x, y, k=1.0, r=BONE):
    p.blob([(x - 6 * k, y - 2 * k), (x - 4 * k, y - 7 * k), (x, y - 8 * k), (x + 5 * k, y - 6 * k), (x + 6 * k, y - k),
            (x + 3 * k, y + 2 * k), (x + 3 * k, y + 5 * k), (x - 3 * k, y + 5 * k), (x - 4 * k, y + 2 * k)], r, 5 * k)
    for e in (-2.5, 2.5):
        p.ell(x + e * k, y - 1, 1.5 * k, 1.7 * k, r, flat=0, line=False)


def long_bone(p, a, b, k=2.0):
    p.limb([(*a, k), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, k * 0.55), (*b, k)], BONE)


def remains():
    """Ribs and a skull half sunk in the soil. Only to look at."""
    p = Sprite(W, H)
    p.limb([(16, 68, 1.6), (32, 62, 1.6), (48, 58, 1.4)], BONE)
    for i in range(5):
        x, y = 21 + i * 6, 66 - i * 2
        p.limb([(x, y, 1.4), (x + 2, y - 7, 1.2), (x + 6, y - 8, 0.8)], BONE)
        p.limb([(x, y, 1.4), (x + 4, y + 5, 1.1), (x + 8, y + 5, 0.7)], BONE)
    small_skull(p, 14, 68, 0.8)
    return on_top(floor(133, 0.25), p)


def rubble():
    p = Sprite(W, H)
    for a, b in (((13, 63), (28, 70)), ((36, 56), (52, 61)), ((31, 75), (47, 69)), ((22, 57), (34, 64)), ((14, 72), (24, 66))):
        long_bone(p, a, b)
    small_skull(p, 41, 66, 0.95)
    small_skull(p, 21, 64, 0.75)
    small_skull(p, 31, 73, 0.7)
    return on_top(floor(135, 0.3), p)


def brittle(seed=161, broken=0.0):
    """A thin plate of bone over a drop. Cold light shows through the cracks."""
    n = Noise(seed)
    gap, stone = cells(seed, 17)
    d = np.hypot(X / 31, Y / 19.5)
    top = colours(BONE, 0.74 + 0.12 * stone + 0.26 * (n.rough(X / 11, Y / 7) - 0.5))
    wide = 0.9 + 1.5 * np.clip(1 - d, 0, 1) + 3.5 * broken
    crack = gap < wide
    glow = (gap >= wide) & (gap < wide + 0.9)
    top[glow] = colours(BONE, 0.42 + 0 * X)[glow]
    top[crack] = colours(GHOST, np.clip(0.52 - 0.45 * d, 0, 1))[crack]
    lost = np.hypot((X - 6) / 9, (Y + 1) / 5) + 0.5 * (n(X / 4, Y / 3) - 0.5) < 0.9
    ring = np.hypot((X - 6) / 11, (Y + 1) / 6.6) + 0.5 * (n(X / 4, Y / 3) - 0.5) < 0.9
    top[ring] = colours(BONE, 0.24 + 0 * X)[ring]
    top[lost] = colours(GAP, 0.35 + 0.05 * (Y + 6))[lost]
    return finish(top, seed)


def lilies():
    """Red spider lilies, the flowers that grow on the road of the dead."""
    p = Sprite(W, H)
    rng = np.random.default_rng(5)
    spots = [(13, 63), (22, 56), (33, 52), (45, 56), (53, 63), (17, 71), (47, 71), (27, 76), (38, 77)]
    for x, y in sorted(spots, key=lambda s: s[1]):
        tall = 4 + rng.integers(0, 3)
        p.stroke([(x, y), (x, y - tall)], STEM, 2)
        top = y - tall
        for a in np.linspace(-1.35, 1.35, 7):  # petals curl back, stamens reach far out
            dx, dy = np.sin(a), -np.cos(a)
            p.stroke([(x, top), (x + dx * 4.5, top + dy * 4.2), (x + dx * 6.2, top + dy * 2.2 + 1)], LILY, 3 if abs(a) < 0.8 else 2)
        p.px([(int(x - 6), int(top - 5)), (int(x + 6), int(top - 5)), (int(x), int(top - 7)), (int(x - 3), int(top - 6)), (int(x + 3), int(top - 6))], LILY, 4)
        p.px([(int(x), int(top)), (int(x), int(top - 1))], LILY, 1)
    top = soil(144, 0.12)
    red = np.clip(1.15 - np.hypot(X / 30, Y / 18), 0, 0.5) + 0.16 * (Noise(3).rough(X / 7, Y / 5) - 0.5)
    top = top * (1 - red[..., None]) + np.array((132, 22, 38)) * red[..., None]  # fallen petals
    im = on_top(finish(top, 144), p)
    return im


def mist_floor():
    n = Noise(171)
    top = soil(171, 0.2) * 0.75
    fog = n.rough(X / 15, Y / 7)
    m = fog > 0.47
    top[m] = top[m] * 0.55 + np.array((150, 214, 200)) * 0.45
    return finish(top, 171)


def mist():
    """Low mist that drifts over its hex. Drawn as flat bands, like the black wind of the cave."""
    from PIL import Image
    n = Noise(9)
    y, x = np.mgrid[0:H, 0:W]
    d = np.hypot((x - 31.5) / 32, (y - 60) / 17)
    v = n.rough(x / 15, y / 6) + 0.30 * (1 - d)
    out = np.zeros((H, W, 4), np.uint8)
    for cut, c, a in ((0.50, (112, 176, 168), 90), (0.60, (150, 210, 198), 130), (0.70, (198, 238, 226), 165)):
        out[(v > cut) & (d < 1)] = (*c, a)
    return Image.fromarray(out)


def lantern():
    p = Sprite(W, H)
    p.limb([(33, 70, 2.4), (31, 40, 2), (33, 16, 1.8)], BONE)
    p.limb([(33, 16, 1.8), (41, 12, 1.5), (47, 18, 1.2)], BONE)
    p.stroke([(47, 18), (47, 25)], EARTH, 1)
    p.blob([(41, 27), (53, 27), (55, 36), (51, 44), (43, 44), (39, 36)], GHOST, 7, bias=1)
    p.blob([(44, 31), (50, 31), (51, 37), (47, 42), (43, 37)], GHOST, 3, flat=4, line=False)
    for y in (27, 44):
        p.stroke([(42, y), (52, y)], EARTH, 0, 2)
    p.px([(47, 47), (47, 49), (47, 51)], LILY, 3)
    for x, y, k in ((25, 70, 0.75), (40, 72, 0.8)):
        small_skull(p, x, y, k)
    return standing(p, 15)


def tall(p, foot, rx):
    """A set piece larger than a hex, with its shadow. foot: where its middle touches the ground."""
    from PIL import Image
    y, x = np.mgrid[0:p.h, 0:p.w]
    out = np.zeros((p.h, p.w, 4), np.uint8)
    out[((x - foot[0] - 2) / rx) ** 2 + ((y - foot[1] - 3) / (rx * 0.42)) ** 2 <= 1] = (3, 12, 16, 130)
    im = Image.fromarray(out)
    im.alpha_composite(p.image())
    return im


def ribs():
    """The ribs of something enormous, standing in an arch."""
    p = Sprite(112, 128)
    for i, (x, h) in enumerate(((84, 70), (60, 92), (34, 80))):  # far to near
        y = 92 + i * 7
        for s, dark in ((1, -1), (-1, 0)):
            w = 25 if s > 0 else 27
            p.limb([(x + s * w * 0.55, y + (3 if s < 0 else -2), 5.2), (x + s * w, y - h * 0.36, 4.6), (x + s * w * 0.86, y - h * 0.70, 3.8), (x + s * w * 0.30, y - h * 0.94, 2.6), (x + s * 2, y - h * 0.97, 1.2)], BONE, bias=dark)
            for k in (0.25, 0.5):
                p.shift([(x + s * w - 5, y - h * k), (x + s * w + 5, y - h * k + 2)], -1)
        for bx, by in ((x - 14, y + 3), (x + 12, y)):
            p.ell(bx, by + 1, 8, 4, EARTH, bias=1)
    return tall(p, (56, 100), 46)


def tree():
    """A dead tree, bleached white, with torn prayer paper on it."""
    p = Sprite(96, 128)
    c, y = 48, 104
    for a in ([(c, y, 7), (c - 12, y + 6, 3), (c - 20, y + 8, 1)], [(c, y, 7), (c + 12, y + 5, 3), (c + 21, y + 5, 1)], [(c, y, 6), (c + 1, y + 10, 2)]):
        p.limb(a, BONE, bias=-1)
    p.limb([(c + 4, y - 48, 3.6), (c + 18, y - 62, 2.6), (c + 24, y - 78, 1.6), (c + 34, y - 84, 0.7)], BONE, bias=-1)
    p.limb([(c + 19, y - 64, 2), (c + 32, y - 64, 1.3), (c + 40, y - 58, 0.7)], BONE, bias=-1)
    p.limb([(c, y, 7.5), (c - 5, y - 22, 5.6), (c + 4, y - 44, 4.6), (c - 3, y - 64, 3.2), (c + 3, y - 86, 1.8), (c - 2, y - 98, 0.7)], BONE)
    p.limb([(c - 3, y - 36, 3.6), (c - 18, y - 48, 2.6), (c - 24, y - 64, 1.8), (c - 35, y - 72, 0.7)], BONE)
    p.limb([(c - 20, y - 50, 2), (c - 33, y - 48, 1.4), (c - 40, y - 54, 0.7)], BONE)
    p.limb([(c - 1, y - 72, 2), (c - 12, y - 82, 1.3), (c - 14, y - 92, 0.6)], BONE)
    p.blob([(c - 5, y - 18), (c - 1, y - 24), (c + 2, y - 16), (c - 2, y - 11)], GAP, 3, flat=1)
    for x, z, h in ((c - 33, y - 47, 12), (c - 20, y - 48, 9), (c + 31, y - 63, 13), (c + 19, y - 60, 9)):
        p.blob([(x - 2, z), (x + 3, z), (x + 3, z + h), (x, z + h - 3), (x - 2, z + h)], BONE, 2, flat=5, smooth=False)
        p.stroke([(x, z + 3), (x, z + h - 5)], LILY, 2)
    return tall(p, (c, y), 24)


def grave():
    p = Sprite(W, H)
    p.ell(32, 70, 24, 9, EARTH, bias=1)
    p.blob([(20, 70), (17, 38), (24, 28), (36, 26), (43, 34), (45, 67)], ramp("131f24 24353a 3b5053 57706e 7c9489 a5b8a6"), 7, smooth=False)
    for y0 in (38, 45, 52):
        p.stroke([(29, y0), (35, y0 - 1)], GAP, 0)
        p.stroke([(32, y0 - 2), (32, y0 + 3)], GAP, 0)
    p.stroke([(41, 34), (37, 44), (40, 52)], GAP, 0)
    long_bone(p, (13, 72), (27, 77))
    small_skull(p, 47, 71, 0.95)
    small_skull(p, 38, 75, 0.7)
    p.limb([(17, 70, 1.6), (17, 63, 1.6)], LILY)
    p.px([(17, 60), (17, 59)], GHOST, 4)
    return standing(p, 25)


def skull():
    """The giant's skull, over the White Bone Demon's seat."""
    p = Sprite(200, 190)
    dark = GAP
    for s in (-1, 1):  # horns
        p.limb([(100 + s * 52, 70, 13), (100 + s * 78, 52, 10), (100 + s * 88, 26, 6), (100 + s * 78, 6, 1.5)], BONE, bias=-1)
    p.blob([(100, 12), (62, 20), (40, 48), (38, 84), (50, 108), (64, 120), (66, 150), (134, 150), (136, 120), (150, 108), (162, 84), (160, 48), (138, 20)], BONE, 46)
    for s in (-1, 1):
        q = lambda x: 100 + s * x
        p.blob([(q(8), 82), (q(18), 66), (q(38), 62), (q(50), 74), (q(46), 94), (q(28), 101), (q(12), 95)], dark, 8, flat=0)
        p.blob([(q(20), 86), (q(27), 78), (q(35), 81), (q(33), 89), (q(25), 92)], LILY, 4, flat=2, line=False)
        p.blob([(q(25), 85), (q(29), 82), (q(31), 85), (q(28), 88)], LILY, 2, flat=4, line=False)
        p.limb([(q(6), 74, 3), (q(24), 58, 5), (q(48), 62, 4)], BONE, bias=1)  # brow
        p.limb([(q(40), 104, 5), (q(56), 98, 5), (q(58), 84, 3)], BONE)  # cheek
    p.blob([(100, 96), (91, 112), (96, 116), (100, 112), (104, 116), (109, 112)], dark, 4, flat=0, smooth=False)
    p.blob([(68, 134), (132, 134), (136, 172), (100, 178), (64, 172)], dark, 5, flat=0, smooth=False)  # the way in
    for i in range(7):
        x = 72 + i * 9.3
        p.blob([(x - 4, 124), (x + 4, 124), (x + 3.4, 138 + 5 * (i in (0, 6)) - 3 * (i == 3)), (x, 143 + 7 * (i in (1, 5)) - 4 * (i == 3)), (x - 3.4, 138)], BONE, 4, smooth=False, bias=1)
    for a in ([(100, 13), (94, 28), (102, 38), (96, 54)], [(150, 60), (140, 50), (143, 40)], [(58, 40), (66, 48), (62, 58)]):
        p.stroke(a, BONE, 1)
        p.shift([(x + 1, y) for x, y in a], 1)
    for s in (-1, 1):
        for x, y, k in ((62, 168, 1.1), (76, 176, 0.9), (52, 178, 0.9)):
            small_skull(p, 100 + s * x, y, k)
        p.limb([(100 + s * 40, 178, 3), (100 + s * 66, 183, 3)], BONE)
    return tall(p, (100, 164), 84)


TILES = {
    **{f"bone_floor_{i}": (lambda s=180 + i, k=(0.40, 0.30, 0.22, 0.46, 0.34)[i - 1]: floor(s, k), "floor") for i in range(1, 6)},
    "bone_remains": (remains, "floor"),
    "bone_rubble": (rubble, "rough"),
    "bone_brittle": (brittle, "hazard"),
    "bone_lilies": (lilies, "floor"),
    "bone_mist": (mist_floor, "floor"),
    "bone_dais": (lambda: floor(190, 0.95), "floor"),
}
PROPS = {
    "bone_mist_glow": (mist, "floor"),
    "bone_lantern": (lantern, "blocked"),
    "bone_ribs": (ribs, "blocked"),
    "bone_tree": (tree, "blocked"),
    "bone_grave": (grave, "blocked"),
    "bone_skull": (skull, "blocked"),
}
ANCHORS = {"bone_ribs": (56, 100), "bone_tree": (48, 104), "bone_skull": (100, 160)}
