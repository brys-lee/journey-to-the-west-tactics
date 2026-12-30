"""Lingji's temple, built in three dimensions and seen from the game's own angle, then drawn as pixel art.

Every part is a patch of points with a colour ramp and a pattern. A shadow is cast for each point, the nearest
one wins each pixel, and shades are rounded to the ramps' few tones.

Places are (u, w, z): u along the front from left to right, w into the building, z up. The front looks
towards the lower left of the screen and the right-hand side is seen in shade.
"""
import functools

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation

import temple
from pixel import OUTLINE, ramp

SIZE, ANCHOR = (232, 214), (132, 176)
YAW, SQUASH, TALL = np.radians(28), 0.6, 0.85
C, S = np.cos(YAW), np.sin(YAW)
MOVED = (-26, -5)  # from the centre of the hex to the middle of the front step's edge
FINE = 3  # points are placed on a grid this much finer than the picture
LIGHT = np.array([-0.62, 0.42, 0.78])
LIGHT = LIGHT / np.linalg.norm(LIGHT)

STONE = ramp("2a1c12 4e3722 7a5a36 a07b4a c49c62 e2c088")
SAND = ramp("4a3018 7a5528 a27638 c0944a d8b064 eccb84")
PLASTER = ramp("2e2018 5a4430 8a6c4a b4946a d6ba8c ecd8ae")
TEAL = ramp("0a1a1c 122e32 1c4a4c 2c6c68 489688 86c4ac")
RED = ramp("26090a 4a1212 761d1a a03026 c44c36 e07a54")
WOOD = ramp("170d0a 2c1a12 482c1c 6a442a 8c603c b08656")
DARK = ramp("07050a 0c080d 140d12 1e1418 2c1e1e 3c2a26")
GOLD = ramp("3a2208 6a430e 9c6a18 c8942c e8c050 fff0a0")
IRON = ramp("0c0c12 1a1c24 2e323c 4a505c 747c88 b0b8bc")
PAPER = ramp("5a4a34 8a7654 b8a47c d8c89c ece0b8 fbf4d8")


class Scene:
    def __init__(self):
        self.parts = []

    def patch(self, f, a, b, mat, paint=None, base=2.9, tag=0, gain=2.5):
        """f(s, t) gives places for s and t from 0 to 1; a and b are how long the patch is each way."""
        n, m = max(3, int(a * FINE * 1.5)), max(3, int(b * FINE * 1.5))
        s, t = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m))
        p = np.stack(np.broadcast_arrays(*f(s, t)), -1).astype(float)
        q = np.stack([p[..., 0] * C + p[..., 1] * S, p[..., 0] * S - p[..., 1] * C, p[..., 2]], -1)
        nor = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
        nor /= np.linalg.norm(nor, axis=-1, keepdims=True) + 1e-9
        nor *= np.where(nor @ np.array([0, 0.8, 0.6]) < 0, -1, 1)[..., None]
        tone = np.zeros(s.shape) if paint is None else np.broadcast_to(paint(p[..., 0], p[..., 1], p[..., 2], s, t), s.shape).astype(float)
        self.parts.append((q.reshape(-1, 3), nor.reshape(-1, 3), tone.ravel(), mat, base, gain, tag))

    def wall(self, a, b, mat, paint=None, **k):
        """An upright sheet between two places on the ground plan, each (u, w), from z0 to z1."""
        (u0, w0, z0), (u1, w1, z1) = a, b
        self.patch(lambda s, t: (u0 + (u1 - u0) * s, w0 + (w1 - w0) * s, z0 + (z1 - z0) * t), np.hypot(u1 - u0, w1 - w0), z1 - z0, mat, paint, **k)

    def floor(self, u0, w0, u1, w1, z, mat, paint=None, **k):
        self.patch(lambda s, t: (u0 + (u1 - u0) * s, w0 + (w1 - w0) * t, z + 0 * s), u1 - u0, w1 - w0, mat, paint, **k)

    def box(self, u0, w0, z0, u1, w1, z1, mat, paint=None, **k):
        side = {**k, "base": k.get("base", 2.9) - 0.7}  # tops catch the light, so that edges read
        self.wall((u0, w0, z0), (u1, w0, z1), mat, paint, **side)
        self.wall((u1, w0, z0), (u1, w1, z1), mat, paint, **side)
        self.floor(u0, w0, u1, w1, z1, mat, paint, **k)

    def tube(self, path, r, mat, paint=None, **k):
        """A round bar along a path of places; r is one radius or one for each place."""
        path = np.asarray(path, float)
        r = np.broadcast_to(r, len(path)).astype(float)
        along = np.gradient(path, axis=0)
        along /= np.linalg.norm(along, axis=1, keepdims=True) + 1e-9
        side = np.cross(along, np.where(np.abs(along[:, 2:]) > .8, [[1., 0, 0]], [[0, 0, 1.]]))
        side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
        up = np.cross(side, along)
        at = np.linspace(0, 1, len(path))

        def f(s, t):
            get = lambda v: np.stack([np.interp(s, at, v[:, i]) for i in range(3)], -1)  # noqa: E731
            q = get(path) + np.interp(s, at, r)[..., None] * (get(side) * np.cos(6.2832 * t)[..., None] + get(up) * np.sin(6.2832 * t)[..., None])
            return q[..., 0], q[..., 1], q[..., 2]
        self.patch(f, np.linalg.norm(np.diff(path, axis=0), axis=1).sum(), 6.3 * r.max(), mat, paint, **k)

    def ball(self, u, w, z, ru, rw, rz, mat, paint=None, **k):
        self.patch(lambda s, t: (u + ru * np.cos(6.2832 * s) * np.sin(3.1416 * t), w + rw * np.sin(6.2832 * s) * np.sin(3.1416 * t), z + rz * np.cos(3.1416 * t)),
                   6.3 * max(ru, rw), 3.2 * max(ru, rz), mat, paint, **k)

    def render(self):
        """Tone, ramp number, tag and depth of each pixel; ramp -1 where there is nothing."""
        mats = []
        for part in self.parts:
            if part[3] not in mats:
                mats.append(part[3])
        q = np.concatenate([p[0] for p in self.parts])
        nor = np.concatenate([p[1] for p in self.parts])
        size = [len(p[0]) for p in self.parts]
        spread = lambda i: np.repeat([p[i] for p in self.parts], size)  # noqa: E731
        tone, base, gain, tag = np.concatenate([p[2] for p in self.parts]), spread(4), spread(5), spread(6)
        mat = np.repeat([mats.index(p[3]) for p in self.parts], size)
        # What the light reaches first.
        a = np.cross(LIGHT, [0, 0, 1.])
        a /= np.linalg.norm(a)
        b = np.cross(a, LIGHT)
        ia, ib = (((q @ v) * 1.6 + 400).astype(int) for v in (a, b))
        far, first = q @ LIGHT, np.full((800, 800), -1e9)
        np.maximum.at(first, (ia, ib), far)
        lit = np.zeros(len(q))
        for da in (-1, 0, 1):
            for db in (-1, 0, 1):
                lit += far > first[ia + da, ib + db] - 3.2
        shade = np.clip(nor @ LIGHT, 0, 1) * (lit / 9)
        tone = tone + base - 1.5 + gain * shade
        x = ((q[:, 0] + ANCHOR[0] + MOVED[0]) * FINE).astype(int)
        y = ((q[:, 1] * SQUASH - q[:, 2] * TALL + ANCHOR[1] + MOVED[1]) * FINE).astype(int)
        w, h = SIZE[0] * FINE, SIZE[1] * FINE
        ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
        depth = q[:, 1] * 0.8 + q[:, 2] * 0.6
        order = np.argsort(depth[ok], kind="stable")
        cell = (y[ok] * w + x[ok])[order]
        big = [np.full(w * h, v, float) for v in (-1, 0, 0, -1e9)]
        for grid, v in zip(big, (mat, tone, tag, depth)):
            grid[cell] = v[ok][order]  # the last one written is the nearest
        cut = [g.reshape(SIZE[1], FINE, SIZE[0], FINE).transpose(0, 2, 1, 3).reshape(SIZE[1], SIZE[0], -1) for g in big]
        # Each pixel takes the colour most of its points have, so that edges stay crisp.
        best = np.zeros(cut[0].shape[:2], int)
        most = np.zeros(best.shape)
        for i in range(FINE * FINE):
            same = ((cut[0] == cut[0][..., i:i + 1]) & (cut[2] == cut[2][..., i:i + 1])).sum(-1) + (cut[3][..., i] > -1e8) * .5
            best, most = np.where(same > most, i, best), np.maximum(same, most)
        pick = lambda g: np.take_along_axis(g, best[..., None], -1)[..., 0]  # noqa: E731
        m, tags, deep = pick(cut[0]), pick(cut[2]), pick(cut[3])
        alike = (cut[0] == m[..., None]) & (cut[2] == tags[..., None])
        tones = (cut[1] * alike).sum(-1) / np.maximum(alike.sum(-1), 1)
        # A darker line where one part stands well in front of another.
        for dy, dx in ((0, 1), (0, -1), (-1, 0), (1, 0)):
            near = np.roll(deep, (dy, dx), (0, 1))
            tones -= np.where((near - deep > 7) & (near > -1e8), 0.75, 0)
        return tones, m.astype(int), tags.astype(int), mats


def grain(u, v, size=1.0, seed=0):
    """Rough noise from 0 to 1 that stays with the surface."""
    a, b = np.floor(u / size), np.floor(v / size)
    return np.modf(np.abs(np.sin(a * 12.9898 + b * 78.233 + seed) * 43758.5453))[0]


def bricks(u, v, wide, high, seed=0):
    row = np.floor(v / high)
    across = u / wide + row * 0.5
    line = (np.mod(v, high) < 0.9) | (np.mod(across, 1) * wide < 0.9)
    return -1.3 * line + (grain(np.floor(across), row, 1, seed) - .5) * .9


FRONT, HIGH = 18, 84  # where the front wall stands, and how high the walls go
UP = 12  # the platform
EAVE, RISE, OUT, DEEP, RIDGE = 92, 40, 79, 45, 34  # the roof: height of its edge, its rise, half its width and depth, half its ridge
MID = 42
DOOR = 17


def roof(s, t, front):
    """A place on the roof: s runs from -1 to 1 along the edge, t from the edge to the ridge."""
    z = EAVE + RISE * t ** 1.55 + 11 * np.abs(s) ** 5 * (1 - t) ** 2.2
    if front:
        return s * (OUT - (OUT - RIDGE) * t), MID - DEEP * (1 - t), z
    return OUT - (OUT - RIDGE) * t, MID + s * DEEP * (1 - t), z


def tiles(front):
    def paint(u, w, z, s, t):
        k = np.mod(u if front else w, 6.4) / 6.4
        rows = 1.25 * np.where(k < .22, -1.5, np.where(k < .5, .75, np.where(k < .75, .25, -.5)))
        courses = np.where(np.mod(t * 11, 1) < .16, -.7, 0)
        old = (grain(np.floor((u if front else w) / 6.4), np.floor(t * 11), 1, 5) - .5) * .9
        gone = np.zeros(np.shape(u))
        for a, b, r in (((-40, .4, 4.5), (-35, .33, 4), (31, .62, 4)) if front else ((54, .3, 4),)):
            gone += np.hypot((u if front else w) - a, (t - b) * 52 + 1.5 * np.sin(u * 1.7)) < r
        return np.where(gone > 0, -3.4, rows + courses + old)
    return paint


def worn(across, z0):
    """Old plaster: across gives how far a point is from the middle of the nearest window."""
    def paint(u, w, z, s, t):
        d, h = across(u, w), z - z0
        crack = (np.abs(d - 14 + 2 * np.sin(z * .6)) < .5) & (z < 34)
        dirt = np.where(z < UP + 9 + 3 * np.sin(u * .5 + w * .4), -.9, 0) + (grain(u + w, z, 2.4, 3) - .5) * .7
        return dirt - 1.4 * crack
    return paint


def lattice(u, w, z, s, t):
    """A window's red frame and crossed bars over the dark."""
    rim = (s < .1) | (s > .9) | (t < .07) | (t > .93)
    bar = (np.abs(np.mod(s * 4, 1) - .5) > .36) | (np.abs(np.mod(t * 5, 1) - .5) > .38)
    return np.where(rim, .5, np.where(bar, -.3, -5))


@functools.lru_cache(None)
def build(locked):
    k = Scene()
    # Steps, platform and floor.
    k.box(-76, 0, -3, 76, 88, UP, STONE, lambda u, w, z, s, t: bricks(u + w, z + 3, 15, 7.5) if np.ptp(z) > 1 else bricks(u, w, 17, 11, 2) * .7)
    k.box(-78, -2, UP - 3, 78, 90, UP + .2, STONE, base=3.4)
    for i, z in enumerate((9, 5, 1)):
        k.box(-22 - i, -6 - 5 * i, -3, 22 + i, 0, z, STONE, lambda u, w, z, s, t: (grain(u, w, 5, 7) - .5) * .7, base=3.2)
    for u in (-26, 26):
        k.box(u - 3, -15, -3, u + 3, 0, 9, STONE, base=3.3)
        k.ball(u, -12, 13, 4, 4, 4.6, STONE)
    # The room behind the door.
    k.floor(-DOOR - 14, FRONT, DOOR + 14, 60, UP + .3, DARK, lambda u, w, z, s, t: np.where(np.mod(u, 7) < 1, -1, .9 - (w - FRONT) / 12), base=4.2, tag=1)
    k.wall((-DOOR - 14, 60, UP), (DOOR + 14, 60, HIGH), DARK, lambda u, w, z, s, t: np.where(np.mod(u, 9) < 1, .8, 0), base=1.8, tag=1)
    k.wall((-DOOR, FRONT, UP), (-DOOR, 60, HIGH), DARK, base=2.2, tag=1)
    # Walls either side of the door, above it, and down the right.
    front = worn(lambda u, w: np.abs(u) - 42, 26)
    for a, b in ((-60, -DOOR), (DOOR, 60)):
        k.wall((a, FRONT, UP), (b, FRONT, HIGH), PLASTER, front)
    k.wall((-DOOR, FRONT, 68), (DOOR, FRONT, HIGH), RED, base=2.4)
    k.wall((60, FRONT, UP), (60, 72, HIGH), PLASTER, worn(lambda u, w: np.mod(w - FRONT, 27) - 13.5, 26), base=2.9)
    for u in (-42, 42):
        k.wall((u - 11, FRONT - 1, 28), (u + 11, FRONT - 1, 64), RED, lattice, base=2.9)
    for w in (31, 59):
        k.wall((61, w - 9, 28), (61, w + 9, 64), RED, lattice, base=3.3)
    for u in (-DOOR - 1.5, DOOR + 1.5):  # door frame
        k.box(u - 2, FRONT - 2.5, UP, u + 2, FRONT, 70, RED)
    k.box(-DOOR - 3, FRONT - 2.5, 66, DOOR + 3, FRONT, 70, RED, base=3.2)
    k.box(-DOOR, FRONT - 2, UP, DOOR, FRONT + 1, UP + 3, WOOD, base=3.2)
    k.box(-61, FRONT - 1.4, UP, -DOOR - 3, FRONT, UP + 6, STONE)
    k.box(DOOR + 3, FRONT - 1.4, UP, 61.4, FRONT, UP + 6, STONE)
    k.wall((61.4, FRONT, UP), (61.4, 72, UP + 6), STONE)
    # Columns on round feet, the beams they carry, and brackets under the eaves.
    posts = [(-68, 7), (-25, 7), (25, 7), (68, 7), (68, 42), (68, 78)]
    for u, w in posts:
        k.tube([(u, w, UP), (u, w, HIGH)], 3.6, RED, lambda u, w, z, s, t: np.where((z > 72) & (z < 74), 1.5, 0), base=3.1)
        k.tube([(u, w, UP), (u, w, UP + 4)], [5.6, 4.6], STONE, base=3.4)
    pattern = lambda u, w, z, s, t: np.where((np.mod(u + w, 9) < 4) & (np.abs(t - .5) < .25), 1.6, 0)  # noqa: E731
    k.box(-72, 4.5, HIGH - 7, 72, 9.5, HIGH, RED, pattern, base=2.6)
    k.box(65.5, 5, HIGH - 7, 70.5, 80, HIGH, RED, pattern, base=2.6)
    for u in np.arange(-66, 67, 12):
        k.box(u - 2.5, 0, HIGH, u + 2.5, 7, HIGH + 4, WOOD, base=3.4)
        k.box(u - 1.5, -3, HIGH + 4, u + 1.5, 7, HIGH + 7, TEAL, base=3.4)
    for w in np.arange(8, 82, 12):
        k.box(68, w - 2.5, HIGH, 74, w + 2.5, HIGH + 4, WOOD, base=3.4)
        k.box(68, w - 1.5, HIGH + 4, 77, w + 1.5, HIGH + 7, TEAL, base=3.4)
    # The roof, its edge with a round tile at the foot of each row, and the ridges.
    for front in (True, False):
        k.patch(lambda s, t, front=front: roof(s * 2 - 1, t, front), 2 * OUT if front else 2 * DEEP, 74, TEAL, tiles(front), base=3.0 if front else 3.4, gain=2.4)
        def edge(s, t, front=front):  # noqa: E306
            u, w, z = roof(s * 2 - 1, 0 * s, front)
            return u, w, z - 4 * t
        k.patch(edge, 2 * OUT if front else 2 * DEEP, 4, TEAL, base=1.9)
        half = OUT if front else DEEP
        for a in np.arange(-half + 3.2, half, 6.4):
            u, w, z = roof(np.array(a / half), np.array(0.), front)
            k.ball(float(u) + (0 if front else .8), float(w) - (.8 if front else 0), float(z) - .6, 2.2, 2.2, 2.4, TEAL, base=3.6)
    t = np.linspace(0, 1, 14)
    for s, front in ((-1, True), (1, True), (1, False)):
        u, w, z = roof(np.full(14, float(s)), t, front)
        path = np.stack([u, w, z + 1.5], 1)
        out = path[0] + (path[0] - path[2]) * [.55, .55, 0] + [0, 0, 5]
        k.tube(np.vstack([out, path]), np.r_[1.4, np.linspace(2.6, 3, 14)], TEAL, lambda u, w, z, s, t: np.where(np.mod(s * 16, 1) < .2, -1, 0), base=3.5)
        k.ball(*(out + [0, 0, 1]), 2, 2, 2.4, GOLD)
        if s == -1 or front:  # wind bells at the corners we see
            k.tube([out - [0, 0, 1], out - [0, 0, 7]], .6, IRON)
            k.tube([out - [0, 0, 7], out - [0, 0, 12]], [1.4, 2.8], GOLD)
    top = EAVE + RISE
    k.box(-RIDGE - 2, MID - 2.5, top - 2, RIDGE + 2, MID + 2.5, top + 6, TEAL, lambda u, w, z, s, t: np.where(np.abs(z - top - 1) < .8, -1.4, 0), base=3.3)
    k.tube([(-RIDGE - 3, MID, top + 6.5), (RIDGE + 3, MID, top + 6.5)], 2.6, TEAL, base=3.7)
    for e in (-1, 1):  # fish tails that guard the ridge from fire
        k.tube([(e * (RIDGE - 3), MID, top + 5), (e * (RIDGE + 5), MID, top + 8), (e * (RIDGE + 7), MID, top + 15), (e * (RIDGE + 2), MID, top + 19)], [4, 4.4, 3, 1], TEAL, base=3.7)
        k.ball(e * (RIDGE + 3), MID - 4, top + 8, 1.2, 1.2, 1.2, GOLD)
    k.ball(0, MID, top + 13, 5.4, 5.4, 5, GOLD)
    k.tube([(0, MID, top + 16), (0, MID, top + 21), (0, MID, top + 28)], [3, 2.2, .7], GOLD)
    # The name board, hung crooked.
    def board(s, t):
        return -16 + 32 * s, -10 + 2 * t, 85 + 13 * t + 2.2 * (s - .5)
    def words(u, w, z, s, t):  # noqa: E306
        rim = (s < .06) | (s > .94) | (t < .14) | (t > .86)
        a, b = np.mod(s * 3 + .0, 1) - .5, t - .5
        ink = ((np.abs(a) < .07) & (np.abs(b) < .27)) | ((np.abs(a) < .25) & (np.abs(np.abs(b) - .2) < .055))
        return np.where(rim, 1.6, np.where(ink, 3.2, -.6))
    k.patch(board, 32, 13, RED, words, base=2.6)
    # Sand that has blown in.
    drift = lambda u, w, z, s, t: np.where(np.mod(w + u * .4 + 2 * np.sin(u * .2), 6) < 1.2, -.6, 0)  # noqa: E731
    for u, w, a, b, c in ((-58, -1, 26, 9, 8), (-40, -3, 13, 5, 4), (58, -1, 24, 8, 7), (79, 34, 7, 28, 7), (-52, 13, 15, 4, 5)):
        k.ball(u, w, UP if w == 12 else -3, a, b, c, SAND, drift, base=3.2)
    if locked:
        bars(k)
    return k.render()


def bars(k):
    """What keeps Lingji in: bars across the door, a chain with a lock, and the demon's paper seals."""
    on = dict(tag=2)
    w = FRONT - 5
    for u in (-14, -5, 5, 14):
        k.tube([(u, w, UP + 1), (u, w, 68)], 1.3, IRON, base=3.3, **on)
    for z in (20, 58):
        k.tube([(-22, w - 1.5, z), (22, w - 1.5, z)], 2.3, WOOD, base=3.6, **on)
    for a in np.linspace(-1, 1, 15):
        k.ball(20 * a, w - 3, 38 - 8 * (1 - a * a), 1.9, 1.5, 1.6, IRON, base=3.8, **on)
    k.box(-5, w - 7, 20, 5, w - 3, 30, GOLD, lambda u, w, z, s, t: np.where((np.abs(u) < 1.3) & (np.abs(z - 25) < 2.6), -4, 0), **on)
    ink = lambda u, w, z, s, t: np.where((np.abs(s - .5) < .1) & (t > .15) & (t < .88) | (np.abs(np.mod(t * 4, 1) - .5) < .16) & (np.abs(s - .5) < .32), -3.4, 0)  # noqa: E731
    for u, lean in ((-25, 1.5), (25, -2)):
        k.patch(lambda s, t, u=u, lean=lean: (u - 5 + 10 * s + lean * (1 - t), 2.6 - 1.2 * (1 - t) + 0 * s, 40 + 20 * t), 10, 20, PAPER, ink, base=3.6, **on)


def picture(tones, m, keep, mats, line=True):
    out = np.zeros((SIZE[1], SIZE[0], 4), np.uint8)
    for i, r in enumerate(mats):
        at = keep & (m == i)
        out[at, :3] = np.array(r, np.uint8)[np.clip(np.round(tones[at]), 0, 5).astype(int)]
    out[keep, 3] = 255
    if line:
        solid = m >= 0
        sand = solid & (m == mats.index(SAND))  # drifts melt into the ground, so they get no line
        out[binary_dilation(solid & ~sand) & ~solid] = (*OUTLINE, 255)
    return Image.fromarray(out)


def house():
    """The temple with a hole where the door is."""
    tones, m, tags, mats = build(False)
    return picture(tones, m, (m >= 0) & (tags == 0), mats)


def house_inside():
    """The dark room seen through the door."""
    tones, m, tags, mats = build(False)
    return picture(tones, m, (m >= 0) & (tags == 1), mats, line=False)


def house_bars():
    tones, m, tags, mats = build(True)
    return picture(tones, m, (m >= 0) & (tags == 2), mats, line=False)


def spot(u, w, z):
    """Where a place in the temple is on the screen, from the centre of the hex."""
    return round(u * C + w * S + MOVED[0]), round((u * S - w * C) * SQUASH - z * TALL + MOVED[1])


if __name__ == "__main__":
    im = house_inside()
    print("Lingji's feet:", spot(0, FRONT + 5, UP))
    guest = Image.open("../characters/heroes/lingji/down_left.png")
    x, y = spot(0, FRONT + 5, UP)
    im.alpha_composite(guest, (ANCHOR[0] + x - guest.width // 2, ANCHOR[1] + y - 80))
    im.alpha_composite(house())
    im.alpha_composite(house_bars())
    back = Image.new("RGBA", im.size, (196, 152, 84, 255))
    back.alpha_composite(im)
    back.resize((im.width * 5, im.height * 5), 0).save("/tmp/work/house.png")
