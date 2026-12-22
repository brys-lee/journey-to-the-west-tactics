"""Animated effects for every ability, status and basic action.

Glows, smoke and fire are painted as a brightness for each pixel, then snapped to a short ramp of colours
with a dither, so they look like pixel art. Solid things (claws, talismans, stones) are drawn like the
characters. Everything lies on the ground as seen in the game: a hex is 64 wide and 40 tall.
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation

from pixel import ramp

FRAMES = 6
TILT = 40 / 64  # how much the ground is squashed by the camera
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16

GOLD = ramp("5a3414 a86a24 e4b448 ffe9a0 fffbe6")
HOLY = ramp("7a4a1c d09a3c ffe08a fff6cc ffffff")
FIRE = ramp("3a0e12 8a1e14 d84a18 f89a30 ffe48a fffbe0")
WATER = ramp("0c2a44 1c5a80 3a98b8 86d4e0 e4fbff")
SAND = ramp("3a2618 6e4a28 a67a40 d4ac68 f2dca0")
VENOM = ramp("14280e 2e5a1a 62962a a8d840 ecffa8")
JADE = ramp("10402e 22785a 52b88a a8ecb8 f2fff0")
BLOOD = ramp("2a080e 6a1218 b02a22 e86038 ffc08a")
PLUM = ramp("1e0e2e 4a2068 8a44b0 d08aec fbe6ff")
WIND = ramp("08080e 1a1826 343048 5e5878 9a94b4")
SMOKE = ramp("2a2834 4e4a5a 7e788a b4aeb8 e8e4e6")
STEEL = ramp("1c2230 46566c 8498ac c8dce4 ffffff")
STONE = ramp("16121a 34282a 5a4638 86694c b89a70")
BONE = ramp("2a2220 6a5a48 a8967a dccca8 fffbe8")
PAPER = ramp("5a3416 a87a30 e4c468 fff0b0")
INK = ramp("0c0a10 1c1a26 3a3648")
RED = ramp("3a0a10 8a1c1c d23a2a")
WHITE = ramp("6c6880 a8a2b0 dcd8d6 fffdf4")
DARK = (20, 13, 20)


class Canvas:
    """One frame. Points are measured from the centre of the hex, with -y up. k draws everything larger."""

    def __init__(self, w, h, ax, ay, k=1):
        self.k = k
        self.im = Image.new("RGBA", (w, h))
        self.w, self.h, self.ax, self.ay = w, h, ax, ay
        y, x = np.mgrid[0:h, 0:w]
        self.x, self.y = (x - ax + .5) / k, (y - ay + .5) / k
        self.dither = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]

    def glow(self, v, r, soft=1.0, cut=.12):
        """Paint brightness v (0 to 1) with a ramp. Below cut nothing is painted."""
        n = len(r)
        level = np.floor(np.clip(v, 0, .999) * n + (self.dither - .5) * soft * .9)
        a = np.zeros((self.h, self.w, 4), np.uint8)
        a[..., :3] = np.array(r, np.uint8)[np.clip(level, 0, n - 1).astype(int)]
        a[..., 3] = np.where(v + (self.dither - .5) * .16 * soft > cut, 255, 0)
        self.im.alpha_composite(Image.fromarray(a))

    def solid(self, draw, outline=DARK):
        """draw(d) paints hard-edged shapes on a fresh layer, which then gets a dark outline."""
        layer = Image.new("RGBA", (self.w, self.h))
        draw(ImageDraw.Draw(layer))
        if outline:
            m = np.asarray(layer)[..., 3] > 0
            a = np.array(layer)
            a[binary_dilation(m) & ~m] = (*outline, 255)
            layer = Image.fromarray(a)
        self.im.alpha_composite(layer)

    def poly(self, pts, colour, outline=DARK):
        self.solid(lambda d: d.polygon([self.p(*q) for q in pts], fill=colour), outline)

    def line(self, pts, colour, width=1, outline=None):
        self.solid(lambda d: d.line([self.p(*q) for q in pts], fill=colour, width=width), outline)

    def p(self, x, y):
        return round(self.ax + x * self.k), round(self.ay + y * self.k)

    def dots(self, pts, colour, size=1):
        d = ImageDraw.Draw(self.im)
        for x, y in pts:
            x, y = self.p(x, y)
            d.rectangle([x, y, x + size - 1, y + size - 1], fill=colour)

    # ---- brightness shapes ----
    def ball(self, x, y, r, ry=None):
        return np.clip(1 - np.hypot((self.x - x) / r, (self.y - y) / (ry or r)), 0, 1)

    def ring(self, r, thick, y=0, tilt=TILT):
        """A ring lying on the ground."""
        d = np.hypot(self.x, (self.y - y) / tilt)
        return np.clip(1 - np.abs(d - r) / thick, 0, 1)

    def angle(self, y=0, tilt=TILT):
        return np.arctan2((self.y - y) / tilt, self.x)


def noise(c, seed, size, dx=0, dy=0):
    """Smooth random blotches, which scroll as dx and dy change."""
    rng = np.random.default_rng(seed)
    g = rng.random((32, 32))
    out = 0
    for octave, weight in ((1, .65), (2, .35)):
        u, v = (c.x + dx) / size * octave, (c.y + dy) / size * octave
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        f, k = u - i, v - j
        f, k = f * f * (3 - 2 * f), k * k * (3 - 2 * k)
        at = lambda a, b: g[(j + b) % 32, (i + a) % 32]
        out = out + weight * ((at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - k) + (at(0, 1) * (1 - f) + at(1, 1) * f) * k)
    return out


def motes(seed, n, spread, rise, i, loop=False, tilt=TILT, start=.0):
    """n points floating up from the ground. Returns (x, y, age from 0 to 1)."""
    rng = np.random.default_rng(seed)
    out = []
    for _ in range(n):
        a, r, born, speed = rng.random() * math.tau, math.sqrt(rng.random()) * spread, rng.random(), .7 + rng.random() * .6
        age = (i / FRAMES + born) % 1 if loop else i / (FRAMES - 1) * 1.25 - born * .35 - start
        if 0 <= age < 1:
            out.append((math.cos(a) * r, math.sin(a) * r * tilt - age * rise * speed, age))
    return out


def shards(seed, n, reach, i, y=-24, gravity=26, flat=.75):
    """n points thrown outwards. Returns (x, y, age, direction)."""
    rng = np.random.default_rng(seed)
    t = i / (FRAMES - 1)
    out = []
    for k in range(n):
        a = (k + rng.random() * .8) / n * math.tau
        d = reach * (.6 + rng.random() * .5) * (1 - (1 - t) ** 2)
        out.append((math.cos(a) * d, y + math.sin(a) * d * flat + gravity * t * t, t, a))
    return out


GROW = [.35, .75, 1, 1.12, 1.2, 1.25]
FADE = [1, 1, .9, .65, .42, .22]


# ---- blows ----------------------------------------------------------------------------------------
def star(c, i, r, size=30, y=-26, points=8):
    """The flash where a blow lands."""
    s = size * GROW[i]
    if i < 4:
        a = np.arctan2(c.y - y, c.x)
        d = np.hypot(c.x, c.y - y)
        spike = .32 + .68 * np.abs(np.cos(a * points / 2)) ** 7
        inner = 0 if i < 2 else (i - 1) * size * .22
        c.glow(np.clip(1.25 - d / (s * spike), 0, 1) * FADE[i] * (d > inner), r)


def staff(c, i):
    star(c, i, GOLD, 34)
    if 0 < i:
        c.glow(c.ring(10 + 8 * i, 5) * FADE[i] * .8, GOLD)
    for x, y, t, a in shards(3, 9, 34, i):
        if i < 5:
            c.dots([(x, y)], GOLD[3 if i < 3 else 2], 2 if i < 4 else 1)


def sweep(c, i):
    """A ring of gold cut all the way round."""
    a = (c.angle(-16) - math.radians(40)) % math.tau
    head = math.tau * min(1, (i + 1) / 3.2)
    behind = (head - a) % math.tau if head < math.tau else (math.tau - a) * .55 + (i - 2) * .5
    trail = np.clip(1 - behind / (2.6 + i * .5), 0, 1) * (a <= head)
    c.glow(c.ring(56 + i * 3, 12 - i, -16) ** .7 * trail * (1.1 if i < 4 else .55), GOLD)
    for x, y, t, _ in shards(8, 14, 78, i, -14, 6, TILT):
        if 1 < i:
            c.dots([(x, y)], GOLD[3 if i < 4 else 1], 2 if i < 4 else 1)


def rake(c, i):
    """Nine furrows, one for each tooth."""
    c.glow(c.ball(0, -26, 34) * [.5, .9, .5, .2, 0, 0][i], BLOOD)
    for k in range(9):
        x = (k - 4) * 6
        top, bottom = -52 + abs(k - 4) * 2.4, -4 - abs(k - 4) * 2.4
        a, b = [(0, .45), (0, 1), (0, 1), (.25, 1), (.55, 1), (.8, 1)][i]
        at = lambda t: (x + 10 - 20 * t, top + (bottom - top) * t)
        if i < 5:
            c.line([at(a), at(b)], (*DARK, 255), 4)
        c.line([at(a), at(b)], WHITE[3] if i < 2 else STEEL[2] if i < 4 else STEEL[1], 2 if i < 4 else 1)


def charge(c, i):
    """The ground splits, and stones fly up."""
    if i:
        c.glow(c.ring(14 + 12 * i, 10) * FADE[i] * (.6 + .5 * noise(c, 4, 9)), STONE)
    rng = np.random.default_rng(5)
    for k in range(7):
        a = k / 7 * math.tau + .3
        pts = [(0, 0)]
        for j in range(1, 5):
            d = j * 13 * min(1, (i + 1) / 2.5)
            pts.append((math.cos(a) * d + rng.uniform(-4, 4), (math.sin(a) * d + rng.uniform(-4, 4)) * TILT))
        c.line(pts, (*DARK, 255), 4)
        c.line(pts[:4], FIRE[(4, 4, 3, 2, 1, 1)[i]], 2 if i < 4 else 1)
    star(c, i, FIRE, 42, -16)
    for n, (x, y, t, a) in enumerate(shards(6, 11, 50, i, -10, 46, .5)):
        y -= math.sin(min(1, t * 1.2) * math.pi) * 34
        if i:
            q = 3 + n % 3
            c.poly([(x - q, y), (x - 1, y - q), (x + q, y - 1), (x + 1, y + q - 1)], STONE[3])
            c.dots([(x - 1, y - 2)], STONE[4], 2)


def crescent(c, i, r, x0=0, flip=1, size=30, y0=-26, thick=.62):
    """A moon-shaped cut."""
    grow = [.6, 1, 1.1, 1.14, 1.17, 1.2][i]
    x, y = (c.x - x0) * flip, c.y - y0
    out = np.clip(1 - np.hypot(x, y) / (size * grow), 0, 1)
    hole = np.hypot(x + size * thick * (1 - .1 * i), y) < size * grow * (.92 + .035 * i)
    c.glow(np.where(hole, 0, (out * 1.5 + .45) * (out > 0)) * FADE[i], r)


def spade(c, i):
    crescent(c, i, STEEL, -6, 1, 36, -26)
    if i > 1:
        crescent(c, i - 2, STEEL, 6, -1, 30, -26)
    for x, y, t, a in shards(9, 7, 36, i):
        if 0 < i < 5:
            c.dots([(x, y)], STEEL[4], 1)


def bite(c, i):
    """Two rows of teeth, closing."""
    gap = [22, 17, 3, 0, 3, 9][i]
    if i in (2, 3):
        c.glow(c.ball(0, -26, 30, 20) * .9, BLOOD)
    if i == 5:
        return [c.dots([(x, y)], BLOOD[3], 1) for x, y, t, a in shards(2, 7, 26, 4)] and None
    for way in (-1, 1):
        y = -26 + way * gap
        pts = [(-23, y + way * 9)]
        for k in range(5):
            x = -20 + k * 10
            long = (12, 8, 7, 8, 12)[k]
            pts += [(x - 4, y + way * 7), (x + (.5 if way < 0 else 3), y + way * (7 - long)), (x + 5, y + way * 7)]
        pts += [(23, y + way * 9), (14, y + way * 15), (0, y + way * 17), (-14, y + way * 15)]
        c.poly(pts, BONE[4] if i < 4 else BONE[3])
        c.line([(-20, y + way * 9), (-12, y + way * 13), (0, y + way * 14), (12, y + way * 13), (20, y + way * 9)], BLOOD[2], 3)
    if i > 1:
        c.dots([(x, y) for x, y, t, a in shards(2, 9, 30, i - 1)], BLOOD[3], 2)


def fan(c, i):
    """Blades of bone spread open like a fan."""
    spread = [.25, .7, 1, 1.05, 1.1, 1.15][i]
    c.glow(c.ball(0, -30, 38 * GROW[i]) * [.7, .8, .5, .3, .1, 0][i], PLUM)
    for k in range(7):
        a = math.radians(-90 + (k - 3) * 25 * spread)
        near, far = [(2, 26), (4, 34), (6, 38), (14, 44), (24, 48), (36, 50)][i]
        u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        at = lambda d, w: (u[0] * d + v[0] * w, -8 + u[1] * d + v[1] * w)
        w = 3.2 if i < 4 else 1.6
        c.poly([at(near, 0), at(far * .7, -w), at(far, 0), at(far * .7, w)], BONE[4 if i < 3 else 3])
        c.line([at(near, 0), at(far * .8, 0)], BONE[2])


def spear(c, i):
    """A hard thrust, straight through."""
    burst = [.4, 1, .85, .6, .4, .2][i]
    for k in range(12):
        a = k / 12 * math.tau + .2
        near, far = 6 + i * 6, (18 + 24 * GROW[i]) * (1 if k % 2 else .7)
        if far > near and i < 5:
            u = (math.cos(a), math.sin(a) * .8)
            c.line([(u[0] * near, -28 + u[1] * near), (u[0] * far, -28 + u[1] * far)], PLUM[4 if i < 2 else 3 if i < 4 else 2], 2 if i < 3 else 1)
    c.glow(c.ball(0, -28, 24 * burst + 1) * 1.6 * (i < 4), PLUM)
    if i:
        c.glow(c.ring(8 + i * 7, 4, -28, .8) * FADE[i], WIND)
    for x, y, t, a in shards(12, 8, 34, i, -28):
        if i:
            c.dots([(x, y)], BLOOD[3], 2 if i < 4 else 1)


# ---- magic ----------------------------------------------------------------------------------------
def puff(c, i, r, spots, size, rise=0):
    """Clouds that swell and thin out."""
    v = np.zeros(c.x.shape)
    for k, (x, y) in enumerate(spots):
        g = GROW[i] * (1 + (k % 3) * .15)
        v = np.maximum(v, c.ball(x * (1 + i * .16), y - rise * i, size * g) ** .6)
    hole = noise(c, 11, 11, i * 3, i * 4)
    v = np.where(hole < (i - 2) * .17 + .02, 0, v * (.72 + .35 * hole))
    c.glow(v * (v > .3), r, cut=.25)


def somersault(c, i):
    """The cloud he lands on bursts under him."""
    spots = [(math.cos(a) * 30, math.sin(a) * 30 * TILT - 5) for a in np.linspace(0, math.tau, 9)[:-1]]
    c.glow(c.ring(24 + 13 * i, 10) * FADE[i], GOLD)
    puff(c, i, WHITE, spots + ([(0, -6)] if i < 2 else []), 17, 1)
    for x, y, t, a in shards(14, 10, 74, i, -6, 4, TILT):
        if i and i < 5:
            c.line([(x * .8, y * .8), (x, y)], GOLD[4 if i < 3 else 3], 2)


def clone(c, i):
    """A puff of white smoke, with loose hairs drifting down."""
    puff(c, i, WHITE, [(0, -30), (-13, -20), (13, -22), (-9, -42), (10, -44), (0, -8), (-15, -6), (15, -7)], 21, 2)
    for k, (x, y, t, a) in enumerate(shards(15, 8, 34, i, -34, 22)):
        if i:
            c.line([(x - 2, y - 2), (x, y), (x + 3, y - 1)], GOLD[2 + k % 2], 1)


def lotus(c, i, r, size=20, y=0):
    """A flower opening on the ground."""
    o = [.35, .7, 1, 1.05, 1.05, 1][i]
    for ring_, tone in ((1, 1), (.62, 2)):
        for k in range(8):
            a = k / 8 * math.tau + (0 if ring_ == 1 else .39)
            d = size * o * ring_
            tip, mid = (math.cos(a) * d * 1.4, y + math.sin(a) * d * 1.4 * TILT), d * .8
            side = [(math.cos(a + s) * mid, y + math.sin(a + s) * mid * TILT) for s in (-.34, .34)]
            c.poly([(0, y), side[0], tip, side[1]], r[tone + (i in (2, 3))], (*r[0],))


def sutra(c, i):
    """A shaft of light with the turning wheel of the law at its foot."""
    wide = [6, 15, 19, 15, 8, 3][i]
    c.glow(c.ring(30, 4) * [.5, 1, 1, .9, .6, .3][i], HOLY)
    for k in range(8):
        a = k / 8 * math.tau + i * .16
        c.line([(math.cos(a) * 6, math.sin(a) * 6 * TILT), (math.cos(a) * 28, math.sin(a) * 28 * TILT)], HOLY[(1, 2, 3, 2, 1, 0)[i]], 1)
    beam = np.clip(1 - np.abs(c.x) / (wide * (1 + (c.y + 60) / 260)), 0, 1) * (c.y < 4) * np.clip((c.y + 84) / 26, 0, 1)
    c.glow(beam * [.6, 1.15, 1.2, .9, .65, .4][i], HOLY)
    for x, y, t in motes(21, 14, 28, 50, i):
        c.dots([(x, y)], HOLY[4 if t < .5 else 2], 2 if t < .6 else 1)


def heal(c, i):
    lotus(c, i, JADE, 17)
    c.glow(c.ball(0, -24, 26, 38) * [.2, .5, .62, .5, .3, .1][i], JADE, 1.6, .16)
    for x, y, t in motes(22, 18, 26, 56, i):
        if t < .55:
            c.dots([(x, y), (x + 1, y), (x - 1, y), (x, y - 1), (x, y + 1)], HOLY[3])
            c.dots([(x, y)], (255, 255, 255))
        else:
            c.dots([(x, y)], JADE[3], 1)


def strips(c, i, turn_, r=24, lift=-26, half=None, open_=1.0, tall=9):
    """Paper sutras circling the target. half picks the ones behind or in front."""
    n = 9
    for k in sorted(range(n), key=lambda k: math.sin(k / n * math.tau + turn_)):
        a = k / n * math.tau + turn_
        front = math.sin(a) > 0
        if half is not None and front != half:
            continue
        x, y = math.cos(a) * r * open_, lift + math.sin(a) * r * open_ * .42
        w = max(1.5, abs(math.sin(a)) * 5.5)
        c.poly([(x - w, y - tall), (x + w, y - tall + math.cos(a) * 2), (x + w, y + tall + math.cos(a) * 2), (x - w, y + tall)], PAPER[3 if front else 1], (*PAPER[0],))
        if w > 3:
            for j in (-5, -1, 3):
                c.line([(x - 1, y + j), (x + 1, y + j)], RED[2] if front else RED[0], 1)


def binding(c, i):
    """Sutra pages fly in and lock around the target."""
    o = [2.2, 1.6, 1.15, .95, 1, 1][i]
    strips(c, i, i * .5, half=False, open_=o)
    if i >= 3:
        c.glow(c.ring(24, 4, -26, .42) * [0, 0, 0, 1, .8, .5][i], HOLY)
        star(c, i - 3, HOLY, 26)
    strips(c, i, i * .5, half=True, open_=o)


def boast(c, i):
    """A bellow you can see: rings rolling out three hexes."""
    for k in range(3):
        r = 30 + i * 27 - k * 26
        if r > 8:
            wob = 1 + .05 * np.sin(c.angle() * 14 + i)
            d = np.hypot(c.x, c.y / TILT) * wob
            c.glow(np.clip(1 - np.abs(d - r) / (9 - k), 0, 1) * (.95 - k * .2) * (1 if i < 4 else .6), BLOOD)
    if i < 4:
        for k in range(10):
            a = k / 10 * math.tau + .2
            u = (math.cos(a), math.sin(a) * TILT)
            c.line([(u[0] * (20 + i * 26), u[1] * (20 + i * 26)), (u[0] * (34 + i * 32), u[1] * (34 + i * 32))], BLOOD[4], 2)


def water(c, i):
    """The lance breaks into a crown of spray."""
    c.glow(c.ring(8 + i * 6, 5) * FADE[i], WATER)
    if i < 3:
        c.glow(c.ball(0, -26, 22 * GROW[i]) * 1.5 * FADE[i], WATER)
    for k in range(9):
        a = k / 9 * math.tau + .2
        t = (i + .6) / 5
        d, h = 34 * t, 70 * t * (1.05 - t)
        x, y = math.cos(a) * d, -14 + math.sin(a) * d * TILT - h
        s = max(1, 5 - i * .8)
        c.glow(c.ball(x, y, s + 1.5, s * 1.7 + 1.5) * 1.7, WATER, .3, .4)


def flames(c, i, spots, size, height, r=FIRE, power=1.0, seed=31):
    """Tongues of fire standing on spots, eaten away by noise that scrolls upwards."""
    v = np.zeros(c.x.shape)
    for k, (x, y) in enumerate(spots):
        up = (y - c.y) / height
        rise = np.clip(up, 0, 1)
        sway = (noise(c, seed + k, 13, k * 13, i * 11) - .5) * 26 * rise
        wide = np.where(up > .12, size * np.clip(1.12 - up, 0, 1) ** .75, size * np.sqrt(np.clip(1 - ((.12 - up) * height / (size * .5)) ** 2, 0, 1)))
        body = np.clip(1 - np.abs(c.x - x + sway) / np.maximum(wide, .1), 0, 1) * (up < 1.1)
        v = np.maximum(v, body ** .7 * (1.3 - rise * .75) - noise(c, seed + 9 + k, 6, k * 5, i * 13) * (.25 + .75 * rise))
    c.glow(v * power, r, .8, .14)


HEXES = [(0, -40), (48, -20), (48, 20), (0, 40), (-48, 20), (-48, -20)]  # the six neighbours


def dragonfire(c, i):
    """Fire bursts on the target and rolls over every hex beside it."""
    tall = [22, 44, 62, 58, 42, 24][i]
    c.glow(c.ball(0, 0, 26 + i * 17, (26 + i * 17) * TILT) ** .5 * [1, 1, .85, .7, .5, .3][i] * (.45 + .7 * noise(c, 7, 9, 0, i * 6)), FIRE)
    if i < 3:
        c.glow(c.ball(0, -18, 44 * GROW[i], 36 * GROW[i]) * [1.6, 1.3, .6][i], FIRE)
    inner = [(x * .5, y * .5) for x, y in HEXES]
    spots = sorted([(0, 4)] + (inner if i else []) + ([(x * .98, y * .98) for x, y in HEXES] if i > 1 else []), key=lambda p: p[1])
    for n, (x, y) in enumerate(spots):  # back to front
        far = math.hypot(x, y) / 50
        flames(c, i, [(x, y)], [15, 17, 18, 17, 15, 10][i], tall * (1.15 - far * .35), power=[1.1, 1.1, 1.05, 1, .85, .6][i], seed=31 + n)
    for x, y, t in motes(33, 26, 66, 80, i):
        c.dots([(x, y)], FIRE[4 if t < .4 else 3 if t < .7 else 2], 2 if t < .5 else 1)


def bubble(c, i, half, strength=1.0, turn_=0.0, r=WATER):
    """A dome of water. half: False is the back, True the front."""
    x, y = c.x / 27, (c.y + 26) / 37
    d = np.hypot(x, y)
    rim = np.clip(1 - np.abs(d - .94) / .11, 0, 1)
    if half:
        band = np.sin((c.y + 26) * .28 + np.sin(c.x * .16 + turn_) * 1.6 - turn_) > .93
        shine = (np.hypot(x + .42, y + .48) < .15) | (np.hypot(x + .55, y + .2) < .07)
        c.glow(np.maximum(rim * .95, np.where((d < .88) & band, .45, 0) + np.where(shine, .95, 0)) * strength, r, .5, .2)
    else:
        c.glow(np.where(d < .95, .34, 0) * strength * (c.dither > .55), r, .2, .2)


def ward(c, i):
    """Water climbs up into a dome."""
    top = [-6, -30, -52, -70, -70, -70][i]
    layer = Canvas(c.w, c.h, c.ax, c.ay)
    bubble(layer, i, False)
    bubble(layer, i, True, 1.1, i)
    a = np.array(layer.im)
    a[c.y < top] = 0
    c.im.alpha_composite(Image.fromarray(a))
    c.glow(c.ring(26 + max(0, i - 2) * 7, 6) * [.8, 1, 1, .8, .5, .25][i], WATER)
    if i == 3:
        star(c, 1, WATER, 20, -58)
    for x, y, t in motes(41, 12, 32, 60, i):
        c.dots([(x, y)], WATER[4], 2 if t < .5 else 1)


def swirl(c, i, reach, r, arms=3, speed=1.0, strength=1.0, tight=5.0, seed=51):
    """Something turning on the ground around the middle."""
    d = np.hypot(c.x, c.y / TILT)
    a = c.angle() - i / FRAMES * math.tau / arms * speed + tight * np.log1p(d / 22)
    v = (.5 + .5 * np.cos(a * arms)) ** 1.4 * np.clip((reach - d) / (reach * .3), 0, 1) * np.clip(d / 9, .4, 1)
    c.glow(v * (.7 + .55 * noise(c, seed, 7, i * 5)) * strength, r, 1.1, .2)


def quicksand(c, i):
    reach = [30, 56, 78, 84, 84, 80][i]
    swirl(c, i, reach, SAND, 3, 1, [1, 1.1, 1.1, 1, .8, .5][i])
    for x, y, t in motes(52, 24, reach * .85, 22, i):
        c.dots([(x, y)], SAND[4 if t < .5 else 3], 2 if t < .6 else 1)


def spit(c, i):
    """Venom splashes and hisses."""
    c.glow(c.ball(0, 0, 12 + 4 * i, (12 + 4 * i) * TILT) * 1.5 * FADE[i], VENOM)
    if i < 3:
        c.glow(c.ball(0, -26, 20 * GROW[i]) * 1.5 * FADE[i], VENOM)
    for k, (x, y, t, a) in enumerate(shards(61, 10, 30, i, -26, 34)):
        s = max(1.2, 5 - i * .7 - k % 3)
        c.glow(c.ball(x, y, s + 1.4) * 1.8, VENOM, .3, .4)
    for x, y, t in motes(62, 7, 18, 40, i, start=.2):
        c.glow(c.ring(3, 1.4, y, 1) * 0 + np.clip(1 - np.abs(np.hypot(c.x - x, c.y - y) - 3) / 1.1, 0, 1), VENOM, .2, .4)


def talisman(c, x, y, a, size=1.0, burnt=0.0):
    u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    at = lambda p, q: (x + (u[0] * p + v[0] * q) * size, y + (u[1] * p + v[1] * q) * size)
    end = 9 - 18 * burnt
    c.poly([at(-9, -4.5), at(end, -4.5), at(end, 4.5), at(-9, 4.5)], PAPER[2])
    if burnt < .5:
        c.line([at(-6, 0), at(-2, -2), at(1, 2), at(5, 0)], RED[2], 1)
        c.line([at(-6, -2), at(-6, 2)], RED[2], 1)


def cinder(c, i):
    """The talisman sticks, then goes up in flames."""
    if i < 2:
        talisman(c, 0, -28, math.radians(80), 1.1, i * .4)
    if i:
        flames(c, i, [(-9, -2), (9, -3), (0, 2)], [0, 12, 15, 14, 11, 7][i], [0, 36, 54, 50, 34, 18][i], power=[0, 1.1, 1.1, 1, .8, .6][i])
    if i < 3:
        star(c, i, FIRE, 30, -28)
    for x, y, t in motes(71, 14, 22, 66, i):
        c.dots([(x, y)], FIRE[4 if t < .4 else 2], 2 if t < .4 else 1)


def elixir(c, i):
    """Red vapour boils up from a gourd."""
    puff(c, i, BLOOD, [(0, -14), (-11, -7), (11, -8), (-6, -28), (7, -32), (0, -46)], 15, 3)
    y = [-68, -66, -64, -64, -66, -68][i]
    if i < 5:
        c.solid(lambda d: (d.ellipse([*c.p(-7, y - 1), *c.p(7, y + 11)], fill=GOLD[1]), d.ellipse([*c.p(-4, y - 8), *c.p(4, y)], fill=GOLD[2]),
                           d.rectangle([*c.p(-1, y - 11), *c.p(1, y - 8)], fill=BLOOD[2]), d.line([*c.p(-4, y), *c.p(4, y)], fill=BLOOD[2], width=2)))
        c.dots([(-4, y + 2), (-2, y - 6)], GOLD[3], 2)
    for x, y, t in motes(81, 16, 20, 60, i):
        c.dots([(x, y)], BLOOD[4 if t < .5 else 3], 2)


def serpent(c, turn_, grow, half, r=WHITE, radius=23, loops=2.1, head=True):
    """A white snake wound around the target from the ground up."""
    n = int(90 * grow)
    pts = []
    for k in range(n):
        t = k / 90
        a = t * loops * math.tau + turn_
        size = radius * (1.08 - .3 * t)
        pts.append((math.cos(a) * size, 2 - t * 46 + math.sin(a) * size * .42, math.sin(a) > -.05, min(5.2, 1.5 + t * 9), t))

    def draw(d):
        for x, y, front, w, t in pts:
            if front == half:
                d.ellipse([*c.p(x - w, y - w), *c.p(x + w, y + w)], fill=r[1 if not front else 2])
        for x, y, front, w, t in pts:
            if front == half and front:
                d.ellipse([*c.p(x - w * .7, y - w), *c.p(x + w * .4, y)], fill=r[3])
        for x, y, front, w, t in pts[::5]:
            if front == half and front:
                d.line([*c.p(x, y + w - 2), *c.p(x + 1, y + w - 1)], fill=r[0], width=1)
    if any(p[2] == half for p in pts):
        c.solid(draw)
    if head and pts and half:
        x, y = pts[-1][:2]
        c.poly([(x - 8, y - 4), (x - 2, y - 9), (x + 7, y - 6), (x + 12, y), (x + 6, y + 4), (x - 5, y + 4)], r[3])
        c.dots([(x + 3, y - 4)], FIRE[2], 2)
        c.line([(x + 12, y + 1), (x + 16, y + 1), (x + 18, y - 1)], BLOOD[3], 1)


def venom(c, i):
    g = [.3, .65, 1, 1, 1, 1][i]
    squeeze = [23, 23, 23, 19, 20, 21][i]
    serpent(c, 1.2, g, False, radius=squeeze)
    serpent(c, 1.2, g, True, radius=squeeze)
    if i >= 3:
        for x, y, t in motes(91, 12, 26, 44, i - 1):
            c.dots([(x, y)], VENOM[3 if t < .6 else 2], 2)
    if i == 3:
        star(c, 1, VENOM, 22, -24)


def blackwind(c, i):
    """A black gale two hexes wide, with leaves of torn cloth in it."""
    reach = [40, 80, 112, 122, 124, 122][i]
    d = np.hypot(c.x, c.y / TILT)
    gloom = np.clip((reach - d) / (reach * .35), 0, 1) * noise(c, 104, 16, -i * 9, i * 4) * [.6, .75, .8, .75, .6, .35][i]
    c.glow(gloom, WIND[:3], 1.2, .2)
    swirl(c, i, reach, WIND, 5, 2.2, [.8, .9, .9, .8, .65, .4][i], 2.6, 101)
    for k, (h, w) in enumerate(((-8, 30), (-24, 38), (-42, 48), (-62, 60))):
        if i < 1 or i > 4 or k > i:
            continue
        a = c.angle(h, .4) + i * 1.7 + k
        band = c.ring(w * [0, .8, 1, 1.08, 1.15][i], 7, h, .4)
        c.glow(band * (.5 + .7 * np.clip(np.cos(a), 0, 1)) * (.9 if i < 4 else .55), WIND, 1, .25)
    rng = np.random.default_rng(103)
    for k in range(22):
        d, a0, h = rng.uniform(.3, .95) * reach, rng.random() * math.tau, rng.uniform(4, 50)
        a = a0 + i * 1.05
        x, y = math.cos(a) * d, math.sin(a) * d * TILT - h
        c.line([(x, y), (x - math.sin(a) * -6, y + math.cos(a) * -6 * TILT)], PLUM[3] if k % 3 else BLOOD[2], 2 if i < 4 else 1)


# ---- basics ---------------------------------------------------------------------------------------
# ---- learned from the skill webs --------------------------------------------------------------------
def column(c, i, front, reach=25, tall=88, r=WATER):
    """Half of a ribbon of water that winds up around the target."""
    top = [.25, .7, 1, 1, 1, 1][i] * tall
    foot = [0, 0, 0, .12, .4, .72][i] * tall
    v = np.zeros(c.x.shape)
    for h in np.arange(foot, top, 1.2):
        a = h / tall * math.tau * 2.3 - i * 1.15
        if (math.sin(a) > 0) != front:
            continue
        wide = reach * (.72 + .4 * h / tall)
        size = (7.5 if front else 6) * min(1, (top - h) / 14 + .35)
        v = np.maximum(v, c.ball(math.cos(a) * wide, -h + math.sin(a) * wide * .38, size, size * .85) ** .55 * (1 if front else .6))
    c.glow(v * [1, 1.05, 1.1, 1, .9, .7][i] * (.8 + .3 * noise(c, 61, 6, i * 6, i * 9)), r, .7, .2)
    return top


def current(c, i):
    """River water winds round the target like a dragon, ready to lift it."""
    swirl(c, i, [22, 32, 38, 38, 34, 28][i], WATER, 3, 1.4, [.8, 1, 1, .9, .7, .45][i])
    column(c, i, False)
    c.glow(np.clip(1 - np.abs(c.x) / 24, 0, 1) * (c.y < 4) * np.clip((c.y + 92) / 30, 0, 1) * [.2, .4, .5, .45, .3, .15][i] * (c.dither > .4), WATER, .4, .1)
    column(c, i, True)
    for x, y, t in motes(62, 16, 34, 84, i):
        c.dots([(x, y)], WATER[4 if t < .6 else 3], 2 if t < .5 else 1)
    if i in (2, 3, 4):
        for x, y, t, a in shards(63, 9, 30, i - 1, -84, 30, .5):
            c.dots([(x, y)], WATER[4], 2)


def sixarms(c, i):
    """Six weapons come down on the six hexes around him at once."""
    c.glow(c.ring(16 + i * 13, 9) * FADE[i], GOLD)
    for k, (x, y) in enumerate(sorted(HEXES, key=lambda p: p[1])):
        d = math.hypot(x, y)
        ux, uy = x / d, y / d
        if i < 4:   # the path each weapon took
            a, b = [(.35, .8), (.4, 1.1), (.75, 1.15), (.95, 1.18)][i]
            if k == 0 and i < 2:   # the one behind him must not cross his face
                continue
            along, off = c.x * ux + (c.y + 10) * uy, np.abs(c.x * uy - (c.y + 10) * ux)
            t = (along / d - a) / (b - a)
            c.glow(np.clip(1.25 - off / (8 * np.clip(t, 0, 1) + .1), 0, 1) * ((t > 0) & (t < 1)) * (.45 + .6 * np.clip(t, 0, 1)) * FADE[i], GOLD, .8, .2)
        if i > 0:
            j = i - 1
            size = 21 * GROW[j]
            a, r = np.arctan2(c.y - y, c.x - x), np.hypot(c.x - x, (c.y - y) * 1.25)
            spike = .35 + .65 * np.abs(np.cos(a * 3 + k)) ** 6
            c.glow(np.clip(1.25 - r / (size * spike), 0, 1) * FADE[j] * (r > (0 if j < 2 else (j - 1) * 5)), FIRE if k % 2 else GOLD)
            for sx, sy, t, _ in shards(70 + k, 5, 20, j, y, 12, .6):
                c.dots([(x + sx, sy - 12 * t * (1 - t) * 4)], (STONE if j > 1 else GOLD)[3], 2 if j < 3 else 1)


def mantra(c, i):
    """A lotus of light opens two hexes wide, and its petals drift up."""
    reach = [30, 66, 98, 116, 122, 124][i]
    d = np.hypot(c.x, c.y / TILT)
    c.glow(np.clip((reach - d) / 60, 0, 1) * [.5, .55, .5, .42, .3, .16][i] * (.7 + .4 * noise(c, 71, 14, i * 3)), JADE, 1.4, .14)
    c.glow(c.ring(reach, 6) * [1, 1, 1, .9, .7, .4][i], HOLY)
    c.glow(c.ring(reach * .62, 3) * [0, .8, 1, .9, .6, .3][i], HOLY)
    if 0 < i:   # strokes of scripture turning between the rings
        for k in range(24):
            a, r = k / 24 * math.tau + i * .07, reach * .81
            x, y = math.cos(a) * r, math.sin(a) * r * TILT
            tone = HOLY[(0, 2, 3, 3, 2, 1)[i]]
            c.line([(x - 3, y - 2), (x + 3, y - 2)], tone, 1)
            c.line([(x, y - 3), (x + (k % 3 - 1) * 2, y + 3)], tone, 1)
    lotus(c, i, JADE, 34)
    lotus(c, i, HOLY, 17)
    for x, y, t in motes(72, 34, 112, 46, i):
        s = 3 if t < .5 else 2
        c.poly([(x - s, y), (x, y - s * .7), (x + s, y - 1), (x, y + s * .6)], JADE[4 if t < .4 else 3], None)


def feast(c, i):
    """Buns hop up into his mouth, and a warm glow spreads through him."""
    c.glow(c.ball(0, -24, 30, 40) * [.15, .3, .5, .7, .55, .25][i], GOLD, 1.6, .16)
    c.glow(c.ring(12 + i * 5, 5) * [0, 0, .7, 1, .7, .35][i], GOLD)
    for k in range(5):
        a = k / 5 * math.tau + .5
        t = (i + .8 - k * .28) / 3.2
        if 0 < t < 1:
            x, y = math.cos(a) * 40 * (1 - t), (math.sin(a) * 22) * (1 - t) - 40 * t - 74 * t * (1 - t)
            s = 6.5 - 2.5 * t

            def bun(d, x=x, y=y, s=s, k=k):
                body, top = (BONE[3], BONE[4]) if k % 2 == 0 else (FIRE[3], FIRE[4])
                d.ellipse([*c.p(x - s, y - s * .8), *c.p(x + s, y + s * .7)], fill=body)
                d.ellipse([*c.p(x - s * .7, y - s * .8), *c.p(x + s * .3, y)], fill=top)
                d.point(c.p(x, y - s * .7), fill=RED[2])
            c.solid(bun)
    if i >= 2:
        for x, y, t, a in shards(74, 8, 24, i - 2, -40, 34):   # crumbs
            c.dots([(x, y)], BONE[4 if i < 4 else 3], 2 if i < 4 else 1)
    for x, y, t in motes(75, 14, 24, 58, i, start=.2):
        c.dots([(x, y), (x + 1, y), (x - 1, y), (x, y - 1), (x, y + 1)], JADE[4 if t < .5 else 2])


def tidalwave(c, i):
    """The river rises on the spot and rolls out over two hexes."""
    reach = [24, 48, 76, 100, 118, 126][i]
    tall = [46, 58, 50, 38, 22, 9][i]
    d = np.hypot(c.x, c.y / TILT)
    c.glow((d < reach) * (.3 + .5 * noise(c, 81, 10, i * 6, i * 3) + .22 * np.sin(d * .3 - i * 2)) * [.9, .9, .8, .7, .55, .35][i], WATER, 1.3, .2)
    half = np.sqrt(np.clip(reach ** 2 - c.x ** 2, 0, None)) * TILT
    inside = np.abs(c.x) < reach
    for sign in (-1, 1):   # the far side of the ring, then the near side
        lip = tall * (.82 + .1 * np.sin(c.x * .21 + i * 2 + sign) + .1 * np.sin(c.x * .09 - i))
        up = (sign * half - c.y) / lip
        wall = inside & (up > 0) & (up < 1)
        grain = noise(c, 85, 7, 0, i * 8)
        v = np.where(wall, .25 + .5 * np.clip(up, 0, 1) ** 1.5 + .35 * (grain - .5) + (up > .8) * .55, 0)
        c.glow(v * [1, 1, 1, 1, .9, .7][i], WATER, .8, .16 if i < 4 else .34)
        foam = np.zeros(c.x.shape)
        many = 14 + i * 5
        for k in range(many):   # foam along the top
            a = (k + .5) / many * math.pi * sign
            x, y = math.cos(a) * reach, math.sin(a) * reach * TILT - tall * (.9 + .1 * math.sin(k * 1.7 + i))
            s = (5 + (k * 5 + i) % 5) * [1, 1.1, 1.1, 1, .75, .4][i]
            foam = np.maximum(foam, c.ball(x, y, s, s * .75) ** .5)
        c.glow(foam * (.75 + .5 * noise(c, 88, 4, i * 5)), WATER, .6, .42)
    if i < 5:
        for x, y, t, a in shards(86, 20, reach * 1.05, 3, -tall * .9, 0, TILT):
            c.dots([(x, y - 5 - (a * 7) % 9)], WATER[4], 2 if i < 3 else 1)


def skull(c, x, y, a, s=1.0, eyes=VENOM):
    """A small skull, turned by a."""
    u, v = (math.cos(a) * s, math.sin(a) * s), (-math.sin(a) * s, math.cos(a) * s)
    at = lambda p, q: (x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q)
    c.poly([at(-6, -1), at(-5, -5), at(-1, -7), at(3, -6), at(6, -2), at(5, 2), at(3, 3), at(3, 7), at(-3, 7), at(-3, 3), at(-6, 2)], BONE[3])
    c.poly([at(-4, -4), at(-1, -6), at(2, -5), at(-2, -3)], BONE[4], None)
    c.line([at(-2, 6), at(3, 6)], BONE[1], 1)
    c.dots([at(-3, 0), at(2, 0)], eyes[1], 3 if s > .8 else 2)
    c.dots([at(-2.5, .5), at(2.5, .5)], eyes[4], 1)


def skullstorm(c, i):
    """Nine skulls whirl round the demon, close in, and burst into venom."""
    reach = [44, 38, 27, 12, 0, 0][i]
    swirl(c, i, [30, 40, 44, 42, 36, 28][i], VENOM, 3, 1.4, [.6, .8, .9, .8, .55, .3][i])
    spots = [(k / 9 * math.tau + i * .75, k) for k in range(9)]
    if i < 4:
        for a, k in sorted(spots, key=lambda q: math.sin(q[0])):
            x, y = math.cos(a) * reach, -28 + math.sin(a) * reach * .5 + (k % 3 - 1) * 9
            tail = (math.sin(a), -math.cos(a) * .5)
            c.line([(x + tail[0] * 7, y + tail[1] * 7), (x + tail[0] * 15, y + tail[1] * 15)], VENOM[2], 3)
            skull(c, x, y, -.35 * tail[0], .82 if math.sin(a) < 0 else .95)
    if i >= 3:
        j = i - 3
        star(c, j + (j > 1), VENOM, 36, -28)
        puff(c, j + 2, VENOM, [(-14, -22), (13, -26), (0, -42), (0, -10)], 15, 3)
        for n, (x, y, t, a) in enumerate(shards(91, 9, 46, j + 1, -28, 44)):
            c.line([(x - 2, y - 1), (x + 2, y + 1)], BONE[4 if j < 2 else 2], 2)


def staff_at(c, x, y, a, half=22):
    """Monkey King's staff on its own, turned by a."""
    u = math.cos(a), math.sin(a)
    at = lambda d: (x + u[0] * d, y + u[1] * d)
    c.line([at(-half), at(half)], STEEL[1], 4, DARK)
    c.line([at(-half), at(-half + 8)], GOLD[2], 4)
    c.line([at(half - 8), at(half)], GOLD[2], 4)
    c.line([at(-half + 9), at(half - 9)], STEEL[2], 1)


def skythrow(c, i):
    """The staff cracks into the demon, then spins up and away to its owner."""
    star(c, i, GOLD, 40)
    if i:
        c.glow(c.ring(8 + 9 * i, 6) * FADE[i] * .9, GOLD)
    for x, y, t, a in shards(101, 10, 40, i):
        if i < 5:
            c.line([(x * .85, -24 + (y + 24) * .85), (x, y)], GOLD[3 if i < 3 else 2], 2 if i < 3 else 1)
    if i < 5:
        staff_at(c, [-4, 0, 3, 5, 6][i], [-26, -34, -48, -62, -74][i], .4 + i * 1.1, [22, 22, 20, 18, 15][i])


# The word "fixed", as strokes on a square from -10 to 10
DING = [[(0, -11), (1, -8)], [(-9, -4), (-9, -7), (9, -7), (8, -3)], [(-5, -2), (5, -2)], [(0, -2), (0, 8)], [(0, 3), (5, 3)],
        [(-4, 2), (-5, 6), (-9, 10)], [(-5, 6), (-1, 9), (10, 10)]]


def fixing(c, i):
    """One word stamps down over the demon, and the ground locks round its feet."""
    size = [2.7, 2.0, 1.45, 1.45, 1.45, 1.45][i]
    c.glow(c.ball(0, -34, 34) * [.4, .7, 1.3, .8, .5, .2][i], HOLY, 1.2, .2)
    if i >= 2:
        j = i - 2
        for r in (17, 27):
            c.glow(c.ring(r, 4) * [1, 1, .8, .5][j], HOLY)
        for k in range(8):   # bars run in from the outer ring
            a = k / 8 * math.tau + .39
            u = math.cos(a), math.sin(a) * TILT
            c.line([(u[0] * 38, u[1] * 38), (u[0] * [24, 18, 18, 22][j], u[1] * [24, 18, 18, 22][j])], HOLY[(4, 3, 2, 1)[j]], 2)
    word = [[(x * size, -34 + y * size) for x, y in stroke] for stroke in DING]
    if i < 5:
        for stroke in word:
            c.line(stroke, HOLY[0], 5)
        for stroke in word:
            c.line(stroke, HOLY[(1, 2, 4, 3, 2)[i]], 3 if i < 4 else 2)
    else:
        for x, y, t, a in shards(102, 12, 26, 3, -34, 6):
            c.dots([(x, y)], HOLY[2], 2)


PINK = ramp("5a1c3a a83c68 e47a9a ffc0cc fff2f0")


def lotus_step(c, i):
    """A great pink lotus opens under the hero, ready to carry them."""
    c.glow(c.ring([14, 26, 36, 40, 44, 48][i], 6) * [.8, 1, 1, .8, .5, .25][i], HOLY)
    c.glow(c.ball(0, 0, 44, 44 * TILT) * [.4, .8, 1, .9, .6, .3][i], PINK, 1.4, .16)
    lotus(c, i, PINK, 27, -2)
    lotus(c, i, HOLY, 12, -3)
    for x, y, t in motes(103, 18, 36, 64, i):
        s = 3 if t < .5 else 2
        c.poly([(x - s, y), (x, y - s * .7), (x + s, y - 1), (x, y + s * .6)], PINK[3 if t < .6 else 2], None)


def bell(c, i):
    """A golden temple bell drops over the hero and rings, and what ailed them blows away."""
    drop = [-34, -12, 0, 0, 0, 0][i]
    sway = [0, 0, 0, .05, -.04, 0][i]
    y = (c.y - drop + 78) / 82          # 0 at the crown, 1 at the lip
    x = np.abs(c.x + sway * (c.y + 78))
    wide = np.where(y < .16, 21 * np.sqrt(np.clip(y / .16, 0, 1)), 21 + 5 * np.clip(y, 0, 1) + 9 * np.clip(y - .72, 0, 1) ** 1.3 * 3)
    inside = (y > 0) & (y < 1 + .1 * np.sqrt(np.clip(1 - (x / 36) ** 2, 0, 1))) & (x < wide)
    rim = inside & ((wide - x < 2.4) | (y > .93) | (y < .05))
    bands = inside & ((np.abs(y - .22) < .018) | (np.abs(y - .74) < .022) | ((y > .22) & (y < .74) & (np.abs(x - 11) < 1)))
    knobs = inside & (y > .27) & (y < .46) & (np.hypot((x % 7) - 3.5, ((y * 82) % 8) - 4) < 1.7)
    shine = inside & (np.abs(c.x + 13) < 2.5) & (y > .1) & (y < .7)
    v = np.where(inside & (c.dither > .55), .36, 0)
    v = np.maximum.reduce([v, rim * np.where(y > .93, .6, .8), bands * .62, knobs * .7, shine * .92])
    c.glow(v * [.8, 1, 1.1, 1, .8, .5][i], GOLD, .4, .2 if i < 5 else .42)
    if i < 5:
        c.solid(lambda d: d.ellipse([*c.p(-4, -85 + drop), *c.p(4, -77 + drop)], outline=GOLD[3], width=2))
    if i >= 2:   # the ringing, and the poison and chains going with it
        for k in (0, 1):
            c.glow(c.ring(30 + (i - 2) * 9 + k * 9, 4) * [0, 0, 1, .8, .55, .3][i] * (1 - k * .35), HOLY)
        for n, (x, y, t, a) in enumerate(shards(104, 10, 52, i - 1, -26, 10)):
            c.dots([(x, y)], (VENOM if n % 2 else SAND)[3 if i < 4 else 2], 2)


def barge(c, i):
    """A dull, heavy blow: a burst of air, and dust kicked up along the ground."""
    star(c, i, BONE, 36, -26, 6)
    for k in (0, 1):
        r = [10, 22, 32, 40, 46, 50][i] - k * 9
        d = np.hypot(c.x * 1.15, (c.y + 24))
        c.glow(np.clip(1 - np.abs(d - r) / (6 - k * 2), 0, 1) * (r > 4) * [1, 1, .8, .5, .25, 0][i], WHITE)
    puff(c, i, SAND, [(math.cos(a) * 24, math.sin(a) * 24 * TILT) for a in np.linspace(0, math.tau, 8)[:-1]], 11, 1)
    for x, y, t, a in shards(105, 9, 48, i, -6, 6, TILT):
        c.dots([(x, y - 40 * t * (1 - t))], STONE[3 if i < 4 else 2], 3 if i < 3 else 2)


MUD = ramp("1c100c 3c2418 62402a 8c6242 b88e64")


def stamp(c, i):
    """The ground turns to mud in a wave two hexes wide."""
    reach = [30, 64, 94, 112, 118, 118][i]
    d = np.hypot(c.x, c.y / TILT)
    edge = reach * (.93 + .1 * noise(c, 111, 17))
    wet = noise(c, 112, 11, i * 2)
    c.glow(np.clip((edge - d) / 10, 0, 1) * (.3 + .4 * wet + .16 * np.sin(d * .22 - i * 1.6)) * [1, 1, 1, .95, .8, .55][i], MUD, .8, .16 if i < 5 else .26)
    c.glow(np.clip(1 - np.abs(d - edge) / 9, 0, 1) * [1, 1, .95, .75, .45, .2][i], MUD)
    rng = np.random.default_rng(113)
    for k in range(9):   # cracks
        a, pts = k / 9 * math.tau + rng.random() * .4, [(0, 0)]
        for r in range(12, int(reach * .85), 12):
            a += (rng.random() - .5) * .5
            pts.append((math.cos(a) * r, math.sin(a) * r * TILT))
        if len(pts) > 1 and i < 5:
            c.line(pts, MUD[0], 3 if i < 3 else 2)
    for k in range(16):   # gobbets thrown up
        a, r, far = rng.random() * math.tau, rng.random(), rng.random()
        t = (i + .4) / 5 - far * .15
        if 0 < t < 1:
            q = reach * (.45 + .5 * r)
            x, y = math.cos(a) * q, math.sin(a) * q * TILT - 130 * t * (1 - t) * (.6 + r * .5)
            c.solid(lambda d_, x=x, y=y, s=2 + 2.4 * far: d_.ellipse([*c.p(x - s, y - s), *c.p(x + s, y + s)], fill=MUD[3]))


def dragonleap(c, i):
    """He comes down in a burst of scalding water, with steam over every hex beside him."""
    c.glow(c.ring([20, 38, 54, 66, 74, 80][i], 10) * FADE[i], WATER)
    for k in range(12):   # a crown of water thrown outwards
        a = k / 12 * math.tau + .13
        t = (i + .7) / 6
        for lag, s in ((0, 7), (.07, 5.5), (.14, 4)):
            q = t - lag
            if q > 0:
                x, y = math.cos(a) * 66 * q, math.sin(a) * 66 * q * TILT - 170 * q * (1 - q) * (.75 + .25 * (k % 2))
                c.glow(c.ball(x, y, s * (1.2 - q * .6), s * 1.5 * (1.2 - q * .6)) * 1.6, WATER, .4, .4)
    if i >= 1:
        puff(c, i - 1 if i < 5 else 5, SMOKE, [(x * .95 + dx, y * .95 + dy) for x, y in HEXES[1:] for dx, dy in ((-9, 0), (9, -2), (0, -10))], 12, 4)
    for x, y, t in motes(114, 20, 62, 60, i):
        c.dots([(x, y)], WATER[4 if t < .5 else 3], 2 if t < .5 else 1)


FOG = ramp("4a6474 7494a4 a4c4ce d2e6ea f6ffff")


def mist(c, i):
    """Sea mist rolls in from all sides and closes over the heroes."""
    spots = [(0, 6)] + [(x * f, y * f + 6) for x, y in HEXES for f in (.5, .8, 1.15)]
    near = [1.45, 1.2, 1.02, 1, 1, 1.05][i]
    body = np.zeros(c.x.shape)
    for k, (x, y) in enumerate(spots):
        drift = math.sin(i * .8 + k) * 5
        body = np.maximum(body, c.ball(x * near + drift, y * near - 6 - (k % 3) * 6, 38, 21) ** .6)
    v = body * (.55 + .75 * noise(c, 115, 13, i * 7, i * 2)) * [.45, .75, 1, 1, .8, .5][i]
    c.glow(v * np.where(c.dither > [.6, .4, .28, .28, .42, .6][i], 1, 0), FOG, .8, .3)
    c.glow(c.ring(74, 5) * [0, .3, .6, .8, .5, .2][i] * (.4 + noise(c, 116, 9, i * 6)), FOG, 1, .3)
    for x, y, t in motes(117, 16, 70, 40, i):
        c.dots([(x, y)], FOG[4], 2 if t < .5 else 1)


def whirlpool(c, i):
    """The ground falls away into turning water that drags at everything on it."""
    reach = [30, 56, 76, 82, 80, 72][i]
    d = np.hypot(c.x, c.y / TILT)
    c.glow(np.clip((reach - d) / 12, 0, 1) * (.18 + .3 * np.clip(d / reach, 0, 1)) * [.8, 1, 1, 1, .9, .6][i], WATER, 1, .12)
    swirl(c, i, reach, WATER, 4, 2, [1, 1.15, 1.2, 1.15, 1, .6][i], 6.5, 118)
    c.glow(np.clip(1 - d / 13, 0, 1) * [.4, 1, 1, 1, .8, .3][i], INK, .6, .3)
    c.glow(c.ring(reach, 5) * (.6 + .6 * noise(c, 119, 8, i * 9)) * [1, 1, 1, .9, .7, .4][i], WATER, .7, .3)
    for k in range(14):   # foam and flotsam, circling in
        a = k * 2.4 + i * (.5 + .3 * (k % 3))
        r = reach * (.92 - (k % 5) * .13) * (1 - i * .05)
        x, y = math.cos(a) * r, math.sin(a) * r * TILT
        c.line([(x, y), (x - math.sin(a) * 6, y + math.cos(a) * 6 * TILT)], WATER[4], 2)


def chant(c, i):
    """The song beats like a drum: rings climb the hero, and notes fly up."""
    c.glow(c.ball(0, -26, 28, 42) * [.2, .5, .6, .65, .5, .2][i], FIRE, 1.6, .2)
    for k in range(3):
        t = i / 5 * 1.3 - k * .22
        if 0 <= t < 1:
            r, lift = 30 - 8 * t, -66 * t
            rim = np.clip(1 - np.abs(np.hypot(c.x, (c.y - lift) / .5) - r) / 5, 0, 1)
            c.glow(rim * (1.1 - t * .6), FIRE)
    c.glow(c.ring(16 + i * 7, 6) * FADE[i], BLOOD)
    for k in range(6):
        t = (i + .5) / 6 * 1.2 - k * .09
        if 0 < t < 1:
            x = (-1) ** k * (14 + k * 4 + 5 * math.sin(t * 7 + k))
            y = -14 - 68 * t
            tone = FIRE[5 if t < .5 else 4]

            def note(d, x=x, y=y, tone=tone):
                d.ellipse([*c.p(x - 4, y - 2), *c.p(x + 1, y + 2)], fill=tone)
                d.line([c.p(x + 1, y), c.p(x + 1, y - 10)], fill=tone, width=2)
                d.line([c.p(x + 1, y - 10), c.p(x + 6, y - 6)], fill=tone, width=2)
            c.solid(note)


# ---- heavenly favours: one strip for each hex that Heaven answers on ---------------------------------
STORM = ramp("12101e 2a2644 4c4678 807cb4 c4c2ea")
BOLTLIGHT = ramp("4a3a9a 8a7af0 ffe27a fff6c8 ffffff")
SKY = -236  # how far above the hex these begin


def fork(c, seed, x0, power=1.0, thick=7.0):
    """A bolt of lightning from the sky to the middle of the hex, with branches."""
    rng = np.random.default_rng(seed)
    pts, n = [(x0, SKY + 14)], 11
    for k in range(1, n):
        t = k / n
        pts.append((x0 * (1 - t) + (rng.random() - .5) * 40 * (1 - t * .6), (SKY + 14) * (1 - t)))
    pts.append((0, 0))
    runs = [(pts, thick, 1)]
    for k in (3, 5, 7, 8):
        x, y = pts[k]
        side, twig = rng.choice((-1, 1)), [(x, y)]
        for _ in range(3):
            x, y = x + side * (6 + rng.random() * 9), y + 8 + rng.random() * 12
            twig.append((x, y))
        runs.append((twig, thick * .5, .75))
    v = np.zeros(c.x.shape)
    for run, wide, bright in runs:
        for (ax, ay), (bx, by) in zip(run, run[1:]):
            dx, dy = bx - ax, by - ay
            t = np.clip(((c.x - ax) * dx + (c.y - ay) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1)
            v = np.maximum(v, np.clip(1 - np.hypot(c.x - ax - dx * t, c.y - ay - dy * t) / wide, 0, 1) * bright)
    c.glow(v ** .7 * 1.15 * power, BOLTLIGHT, .5, .3)


def storm(c, i, strength, y=SKY + 14):
    """A shelf of thundercloud."""
    v = np.zeros(c.x.shape)
    for k in range(7):
        v = np.maximum(v, c.ball((k - 3) * 15 + math.sin(i + k) * 3, y - (k % 2) * 7, 23, 15) ** .6)
    c.glow(v * (.45 + .7 * noise(c, 121, 11, i * 4)) * strength, STORM, .8, .28)


def thunder(c, i):
    """The clouds close, and three bolts come down on the same spot."""
    lit = [.75, 1.3, 1.5, 1.35, .9, .5][i]
    if 1 <= i <= 4:
        seed, x0 = [(0, 0), (122, -24), (123, 6), (124, 26), (124, 26)][i]
        fork(c, seed, x0, [0, .95, 1.1, 1.05, .5][i], [0, 6, 10, 8, 4][i])
    storm(c, i, lit)
    if i >= 1:
        star(c, min(5, i - 1), BOLTLIGHT, 44, -8)
        c.glow(c.ring(8 + i * 10, 7) * FADE[i], BOLTLIGHT)
        rng = np.random.default_rng(125 + i)
        if i < 5:   # sparks crawling along the ground
            for k in range(7):
                a, r = k / 7 * math.tau + rng.random(), 8
                pts = [(0, 0)]
                for _ in range(4):
                    r += 5 + rng.random() * 6
                    a += (rng.random() - .5) * .9
                    pts.append((math.cos(a) * r, math.sin(a) * r * TILT))
                c.line(pts, BOLTLIGHT[4 if i < 3 else 2], 2 if i < 3 else 1)
    if i >= 3:
        puff(c, i - 1, SMOKE, [(-14, -4), (12, -6), (0, -16)], 11, 4)
    for x, y, t, a in shards(126, 12, 48, i, -8, 30):
        if i:
            c.dots([(x, y)], FIRE[4 if i < 4 else 2], 2)


def mercy(c, i):
    """Guanyin's halo opens overhead. Light, dew and willow leaves fall on the hero, who stands on a lotus."""
    open_ = [.35, .8, 1, 1, .95, .8][i]
    fade = [.6, 1, 1.1, 1, .75, .4][i]
    hy = -132
    c.glow(np.clip(1 - np.abs(c.x) / (20 + 18 * np.clip((c.y - hy) / 130, 0, 1)), 0, 1) * (c.y > hy) * (c.y < 8) * .45 * fade, HOLY, 1.2, .16)
    lotus(c, i, PINK, 22, -1)
    d = np.hypot(c.x, c.y - hy)
    r = 34 * open_
    turned = np.arctan2(c.y - hy, c.x)
    rays = (.5 + .5 * np.cos(turned * 16 + i * .3)) ** 3 * np.clip(1 - (d - r) / 22, 0, 1) * (d > r)
    c.glow(rays * fade, HOLY, .8, .25)
    c.glow((d < r) * (.35 + .35 * np.clip(d / max(r, 1), 0, 1)) * fade, GOLD, 1, .2)
    c.glow(np.clip(1 - np.abs(d - r) / 4, 0, 1) * 1.1 * fade, HOLY, .6, .3)
    c.glow(np.clip(1 - np.abs(d - r * .72) / 2, 0, 1) * fade, HOLY, .6, .3)
    # the vase of dew, tipped over them
    if i:
        tip = [0, .5, 1.7, 2.1, 2.1, 1.6][i]
        u, w = (math.cos(tip), math.sin(tip)), (-math.sin(tip), math.cos(tip))
        at = lambda p, q: (u[0] * p + w[0] * q, hy + u[1] * p + w[1] * q)
        shape = [(-3, -13), (3, -13), (2, -8), (7, -2), (6, 6), (3, 11), (-3, 11), (-6, 6), (-7, -2), (-2, -8)]
        c.poly([at(*q) for q in shape], WHITE[3 if i < 5 else 2])
        c.line([at(-2, -6), at(-4, -1), at(-3, 6)], WHITE[1], 1)
        c.line([at(0, -13), at(4, -22), at(11, -25)], JADE[2], 2)
        c.dots([at(7, -26), at(12, -23), at(5, -20)], JADE[3], 3)
    rng = np.random.default_rng(131)
    for k in range(26):
        t = (i + .3) / 5 * 1.25 - rng.random() * .55 - .2
        x, sway = (rng.random() - .5) * 60, rng.random() * 6
        if 0 < t < 1:
            y = hy + 14 + (118 + rng.random() * 14) * t
            x = x * (.35 + .65 * t) + math.sin(t * 6 + sway) * 4
            if k % 3:
                c.dots([(x, y), (x, y - 3)], HOLY[4], 2)
            else:
                c.poly([(x - 5, y + 2), (x, y - 1), (x + 5, y - 2), (x, y + 2)], JADE[3], None)
    c.glow(c.ring(18 + i * 7, 5) * FADE[i], HOLY)


def spear_down(c, x, y, tone=1.0):
    """A heavenly spear, point down, with a red tassel. (x, y) is its point."""
    lean = .13
    at = lambda p, q: (x + p + (y - (y - q)) * lean, y - q)
    c.line([at(0, 16), at(0, 92)], GOLD[1], 3, DARK)
    c.line([at(-1, 18), at(-1, 90)], GOLD[3 if tone > .5 else 2], 1)
    c.poly([at(-7, 26), at(0, 19), at(7, 26), at(3, 34), at(-3, 34)], RED[2])
    c.poly([at(0, 0), at(5, 13), at(0, 21), at(-5, 13)], STEEL[3])
    c.line([at(0, 2), at(0, 19)], STEEL[4], 1)


def march(c, i):
    """The army of the Heavenly River lets fly: seven spears, one after another."""
    c.glow(c.ball(0, 0, 46, 46 * TILT) * [.3, .6, .9, 1, .7, .35][i], GOLD, 1.3, .18)
    falls = [(-26, -8, 0), (22, -12, .5), (2, -16, 1), (-13, 7, 1.4), (30, 5, 1.8), (9, 12, 2.2), (-32, 9, 2.6)]
    for x, y, when in sorted(falls, key=lambda q: q[1]):
        t = (i + .55 - when) / 1.15
        if t <= 0:
            continue
        if t < 1:
            high = (1 - t) * 112
            sx = x + high * .13
            c.glow(np.clip(1 - np.abs(c.x - sx - (y - high - c.y) * .13) / 7, 0, 1) * (c.y < y - high - 40) * np.clip((c.y - (y - high - 180)) / 140, 0, 1) * .8, GOLD, .8, .2)
            spear_down(c, sx, y - high)
        else:
            since = i + .55 - when - 1.15
            if since < 1.2:
                d = np.hypot(c.x - x, (c.y - y) / TILT)
                c.glow(np.clip(1 - np.abs(d - 6 - since * 14) / 5, 0, 1) * (1 - since * .6), GOLD)
                c.glow(c.ball(x, y - 4, 12 * (1.2 - since * .7)) * 1.6, HOLY)
            if i < 5:
                spear_down(c, x, y + 3, 1 if i < 4 else .3)
            else:   # they go back to light
                for k in range(12):
                    c.dots([(x + (k * 7 % 5) - 2 + (6 + k * 8) * .13, y - 6 - k * 8)], GOLD[4 if k % 2 else 3], 2)
    for x, y, t in motes(141, 14, 44, 60, i, start=.1):
        c.dots([(x, y)], GOLD[4], 2 if t < .5 else 1)


def sea_dragon(c, tail, head, i):
    """A dragon made of sea water, diving. tail and head are heights above the ground."""
    v, path = np.zeros(c.x.shape), []
    for h in np.arange(head, tail, 3.0):
        x = math.sin(h * .042 + i * 1.2) * 20
        size = 15 * min(1, .55 + (h - head) / 60) * min(1, (tail - h) / 60 + .25)
        path.append((x, h))
        v = np.maximum(v, c.ball(x, -h, size, size * .9) ** .55 * (.86 + .14 * math.sin(h * .5)))
    c.glow(v * (.72 + .45 * noise(c, 151, 7, 0, -i * 14)), WATER, .8, .26)
    for n, (x, h) in enumerate(path[6::5]):   # fins along the back
        s = 1 if n % 2 else -1
        c.poly([(x + s * 10, -h - 5), (x + s * 21, -h - 15), (x + s * 10, -h + 5)], WATER[3], None)
    x, h = path[0]
    y = -h
    turn_ = max(-.5, min(.5, (path[0][0] - path[5][0]) / 26))
    ca, sa = math.cos(turn_), math.sin(turn_)
    at = lambda p, q: (x + p * ca + q * sa, y - p * sa + q * ca)
    for s in (-1, 1):
        c.poly([at(s * 7, -10), at(s * 20, -30), at(s * 25, -29), at(s * 13, -5)], WATER[4], WATER[0])      # horns
        c.poly([at(s * 11, -3), at(s * 26, -8), at(s * 20, 3), at(s * 27, 9), at(s * 11, 9)], WATER[2], WATER[0])   # mane
        c.line([at(s * 6, 20), at(s * 19, 14), at(s * 24, 0)], WATER[4], 1)                                  # whiskers
    c.poly([at(-13, -8), at(0, -15), at(13, -8), at(14, 4), at(8, 12), at(9, 24), at(4, 29), at(-4, 29), at(-9, 24), at(-8, 12), at(-14, 4)], WATER[3], WATER[0])
    c.poly([at(-4, -10), at(4, -10), at(5, 20), at(-5, 20)], WATER[4], None)
    for s in (-1, 1):
        c.poly([at(s * 5, 1), at(s * 12, -4), at(s * 11, 3)], WATER[0], None)
        c.dots([at(s * 8, 0)], GOLD[4], 2)
        c.dots([at(s * 4, 23)], WATER[0], 2)


def flood(c, i):
    """The Dragon King dives out of the sky as water, and the sea breaks over the hex."""
    if i < 3:
        sea_dragon(c, [232, 236, 190][i], [150, 66, 22][i], i)
        c.glow(c.ring([26, 20, 16][i], 6) * [.3, .6, 1][i], WATER)
    if i >= 2:
        j = i - 2
        reach = [20, 34, 46, 52][j]
        c.glow(np.clip((reach - np.hypot(c.x, c.y / TILT)) / 8, 0, 1) * (.45 + .4 * noise(c, 152, 8, i * 6)) * [1, 1, .85, .5][j], WATER, 1, .16)
        c.glow(np.clip(1 - np.abs(c.x + np.sin(c.y * .1 + i) * 4) / [0, 24, 11, 0.1][j], 0, 1) * (c.y < 2) * np.clip((c.y + [1, 130, 84, 1][j]) / 40, 0, 1), WATER, .8, .2) if j in (1, 2) else None
        for k in range(16):   # the crown of spray
            a = k / 16 * math.tau + .1
            t = (j + .7) / 4.4
            for lag, s in ((0, 8), (.06, 6.5), (.12, 5)):
                q = t - lag
                if q > 0:
                    x, y = math.cos(a) * 56 * q, math.sin(a) * 56 * q * TILT - (300 + 60 * (k % 2)) * q * (.92 - q)
                    c.glow(c.ball(x, y, s * (1.2 - q * .7), s * 1.4 * (1.2 - q * .7)) * 1.7, WATER, .4, .36)
        c.glow(c.ring(reach, 7) * (.7 + .5 * noise(c, 153, 6, i * 8)) * [1, 1, .85, .5][j], WATER, .7, .25)
    for x, y, t in motes(154, 18, 40, 70, i, start=.25):
        c.dots([(x, y)], WATER[4], 2 if t < .6 else 1)


def curtain(c, i):
    """The Jade Emperor's crown hangs over the hero, and its strings of jade beads fall like a curtain."""
    down = [.12, .5, 1, 1, 1, 1][i]
    fade = [.8, 1, 1, 1, .8, .45][i]
    ty, r = -112, 33
    c.glow(np.clip(1 - np.abs(c.x) / 38, 0, 1) ** .4 * (c.y > ty) * (c.y < ty + 120 * down) * .5 * fade * (c.dither > .5), JADE, .8, .16)
    c.glow(c.ring(34 + max(0, i - 2) * 5, 6) * [.2, .5, 1, 1, .7, .4][i], JADE)
    strings = sorted(((math.sin(k / 18 * math.tau), math.cos(k / 18 * math.tau), k) for k in range(18)))
    for s, x, k in strings:
        front = s > 0
        x0, y0 = x * r, ty + 4 + s * r * .38
        long = (110 + (4 if front else 0)) * down
        shine = (i * 3 + k) % 9
        n = int(long / 7)
        sway = math.sin(i * 1.1 + k * .6) * 1.6
        if i == 5 and k % 2:
            continue
        for b in range(n):
            q = b / 16
            bx, by = x0 + sway * q, y0 + 5 + b * 7
            if front:
                tone = GOLD[3] if b % 5 == 4 else JADE[4 if (b + shine) % 9 < 2 else 3 if fade > .5 else 2]
                c.dots([(bx - 1, by - 1)], JADE[0], 5)
                c.dots([(bx, by)], tone, 3)
            else:
                c.dots([(bx, by)], JADE[2 if fade > .5 else 1], 2)
    # the board of the crown, seen from above
    board = [(-40, ty), (-24, ty - 15), (24, ty - 15), (40, ty), (24, ty + 15), (-24, ty + 15)]
    c.poly([(x, y + 5) for x, y in board], GOLD[1])
    c.poly(board, INK[2])
    c.poly([(x * .82, ty + (y - ty) * .78) for x, y in board], JADE[1], GOLD[3])
    c.glow(np.clip(1 - np.hypot(c.x / 13, (c.y - ty) / 6), 0, 1) * 1.4 * fade, JADE, .6, .2)
    if i in (2, 3):
        star(c, i - 1, JADE, 30, ty)
    for x, y, t in motes(161, 16, 38, 80, i):
        c.dots([(x, y)], JADE[4 if t < .5 else 3], 2 if t < .5 else 1)


def rest(c, i):
    c.glow(c.ring(12 + i * 4, 5) * FADE[i] * .8, JADE)
    for k in range(3):
        a = k / 3 * math.tau + i * .75
        t = i / 5
        x, y = math.cos(a) * 24, -t * 50 + math.sin(a) * 24 * .42 - 4 - k * 5
        c.poly([(x - 4, y), (x, y - 3), (x + 5, y - 1), (x, y + 2)], JADE[3 if i < 4 else 2])
    for x, y, t in motes(111, 12, 24, 44, i):
        c.dots([(x, y)], JADE[4], 2 if t < .5 else 1)


def shield(c, x, y, s, tone=0, narrow=1.0):
    pts = lambda k: [(x + a * s * k * narrow, y + b * s * k) for a, b in ((-9, -10), (0, -12), (9, -10), (9, 2), (5, 9), (0, 13), (-5, 9), (-9, 2))]
    c.poly(pts(1), GOLD[1 + tone])
    c.poly(pts(.78), STEEL[1 + tone], None)
    c.poly([(x, y - 9 * s), (x, y + 10 * s), (x - 7 * s * narrow, y + 2 * s), (x - 7 * s * narrow, y - 8 * s)], STEEL[2 + tone], None)
    c.line([(x, y - 9 * s), (x, y + 9 * s)], GOLD[2 + tone], 2 if s > 1 else 1)


def fortify(c, i):
    """A bronze-bound shield slams down in front."""
    y = [-62, -40, -24, -26, -26, -26][i]
    if i >= 2:
        c.glow(c.ring(14 + (i - 2) * 11, 7) * [0, 0, 1, .8, .5, .25][i], STEEL)
    if i < 5:
        shield(c, 0, y, [1.5, 1.6, 1.7, 1.6, 1.6][i], 1 if i in (2, 3) else 0)
    if i in (2, 3):
        star(c, i - 1, STEEL, 24, -36)
    for x, yy, t, a in shards(121, 8, 40, max(0, i - 2), -20):
        if i > 2:
            c.dots([(x, yy)], GOLD[3], 2)


# ---- statuses: loops with one layer behind the character and one in front ---------------------------
def s_bind(c, i, front):
    strips(c, i, i / FRAMES * math.tau / 9, 24, -20, front, 1, 7)
    c.glow(c.ring(24, 2.6, -20, .42) * ((c.y > -20) == front) * .8, HOLY, .4, .3)


def s_slow(c, i, front):
    if not front:
        return swirl(c, i, 34, SAND, 3, 1, .95, 5)
    for x, y, t in motes(131, 9, 26, 16, i, True):
        if y > -10:
            c.dots([(x, y)], SAND[4 if t < .5 else 3], 2 if t < .6 else 1)
    v = c.ball(0, 6, 27, 9) * (.5 + .8 * noise(c, 132, 6, 0, 0)) * (np.cos(c.angle() * 3 - i / FRAMES * math.tau) > 0)
    c.glow(v, SAND, 1, .3)


def s_taunt(c, i, front):
    """An angry vein over the head, and a red pulse on the ground."""
    if not front:
        r = 14 + i * 3.6
        return c.glow(c.ring(r, 4) * (1 - i * .13), BLOOD)
    s = [1, 1.18, 1.3, 1.18, 1.05, 1][i]
    x, y = 17, -68
    for a in (45, 135, 225, 315):
        a = math.radians(a)
        u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        at = lambda p, q: (x + (u[0] * p + v[0] * q) * s, y + (u[1] * p + v[1] * q) * s)
        c.line([at(8, -6), at(3.4, -2), at(3.4, 2), at(8, 6)], BLOOD[3], 2, (*BLOOD[0],))


def s_guard(c, i, front):
    """Three small shields keeping watch."""
    for k in sorted(range(3), key=lambda k: math.sin(k / 3 * math.tau + i / FRAMES * math.tau / 3)):
        a = k / 3 * math.tau + i / FRAMES * math.tau / 3
        if (math.sin(a) > 0) == front:
            shield(c, math.cos(a) * 27, -26 + math.sin(a) * 11, .74, 1 if front else 0, .45 + .55 * abs(math.sin(a)))


def s_frenzy(c, i, front):
    """Red heat pouring off the body."""
    if not front:
        k = i / FRAMES * math.tau
        spots = [(-17, 0), (17, -1), (-8, -4), (9, -5)]
        v = np.zeros(c.x.shape)
        for n, (x, y) in enumerate(spots):
            tall = 62 + 9 * math.sin(k + n * 1.9)
            up = (y - c.y) / tall
            bend = np.sin(c.y * .13 + k + n) * 5 * np.clip(up, 0, 1)
            w = np.where(up > .1, 13 * np.clip(1.15 - up, 0, 1) ** .7, 13 * np.sqrt(np.clip(1 - ((.1 - up) * tall / 9) ** 2, 0, 1)))
            v = np.maximum(v, np.clip(1 - np.abs(c.x - x + bend) / np.maximum(w, .1), 0, 1) * (up < 1) * (1.05 - up * .7))
        return c.glow(v, BLOOD, .8, .16)
    for x, y, t in motes(141, 10, 26, 58, i, True):
        c.dots([(x, y)], BLOOD[4 if t < .4 else 3], 2 if t < .6 else 1)


def s_poison(c, i, front):
    if not front:
        return c.glow(c.ball(0, 0, 32, 32 * TILT) * (.75 + .5 * noise(c, 151, 7)) * (1.05 + .12 * math.sin(i / FRAMES * math.tau)), VENOM, 1, .22)
    for n, (x, y, t) in enumerate(motes(152, 10, 25, 50, i, True)):
        r = 2 + n % 3
        if t < .82:
            c.glow(np.clip(1 - np.abs(np.hypot(c.x - x, c.y - y) - r) / 1.0, 0, 1) * .85, VENOM, .2, .35)
            c.dots([(x - r * .5, y - r * .5)], VENOM[4])
        else:
            c.dots([(x - r, y), (x + r, y), (x, y - r)], VENOM[3])


def s_shield(c, i, front):
    bubble(c, i, front, 1, i / FRAMES * math.tau)


# ---- things that fly: pointing right, turned by the game --------------------------------------------
def fly(c, i, r, length, size, wob=2.0):
    """A bright head with a tail behind it."""
    k = i / FRAMES * math.tau
    back = (9 - c.x) / length
    w = size * np.clip(1 - back, 0, 1) ** .8 * np.where(c.x > 9, 0, 1)
    tail = np.clip(1 - np.abs(c.y + np.sin(c.x * .35 + k) * wob * np.clip(back, 0, 1)) / np.maximum(w, .1), 0, 1) * (1.1 - back * .8)
    c.glow(np.maximum(tail, c.ball(9, 0, size * 1.25) * 1.7), r, .8, .16)


def p_sutra(c, i):
    fly(c, i, HOLY, 30, 5)
    a = i / FRAMES * math.tau / 4
    for k in range(4):
        u = math.cos(a + k * math.pi / 2), math.sin(a + k * math.pi / 2)
        c.line([(9 + u[0] * 4, u[1] * 4), (9 + u[0] * 11, u[1] * 11)], HOLY[3], 2)


def p_binding(c, i):
    for k in range(3):
        y = math.sin(i / FRAMES * math.tau + k * 2) * 6
        c.line([(-16 - k * 3, y), (4 - k * 9, y)], HOLY[1], 1)
        x = 10 - k * 13
        c.poly([(x - 7, y - 4), (x + 7, y - 3), (x + 7, y + 4), (x - 7, y + 3)], PAPER[3], (*PAPER[0],))
        c.line([(x - 4, y), (x + 4, y)], RED[2], 1)


def p_water(c, i):
    fly(c, i, WATER, 34, 6, 3)
    c.dots([(-14 - (i * 5 + k * 7) % 14, (-6, 5, -3)[k]) for k in range(3)], WATER[4], 2)


def p_dragonfire(c, i):
    fly(c, i, FIRE, 34, 10, 4)
    c.dots([(-10 - (i * 6 + k * 8) % 16, (-8, 7, 2)[k]) for k in range(3)], FIRE[3], 2)


def p_quicksand(c, i):
    fly(c, i, SAND, 32, 8, 4)
    c.dots([(-4 - (i * 5 + k * 6) % 20, (-7, 6, -2, 3)[k]) for k in range(4)], SAND[4], 1)


def p_current(c, i):
    """Two strands of river winding round each other."""
    fly(c, i, WATER, 40, 5, 2)
    for k in (0, math.pi):
        v = np.zeros(c.x.shape)
        for x in range(-24, 14):
            v = np.maximum(v, c.ball(x, math.sin(x * .28 - i / FRAMES * math.tau + k) * 9 * min(1, (16 - x) / 14), 3.6 * min(1, (x + 28) / 16)) ** .6)
        c.glow(v, WATER, .6, .3)


def p_tidalwave(c, i):
    """A bow of water, foaming at the front."""
    d = np.hypot(c.x + 14, c.y * 1.15)
    edge = 29 + np.sin(c.y * .8 + i / FRAMES * math.tau) * 1.2
    v = np.clip(1 - (edge - d) / 26, 0, 1) * (d < edge) * (c.x > -26) * np.clip(1.9 - np.abs(c.y) / 11.5, 0, 1)
    c.glow(v * (.75 + .5 * noise(c, 87, 6, i * 7)) + (edge - d < 4) * (v > 0) * .5, WATER, .8, .2)
    c.dots([(-16 - (i * 5 + k * 7) % 14, (-12, 9, -2, 15)[k]) for k in range(4)], WATER[4], 2)


def p_skullstorm(c, i):
    """Nine skulls tumbling over one another."""
    k = i / FRAMES * math.tau
    for n in range(9):
        x, y = 24 - n * 9, math.sin(n * 2.4 + k) * (6 + n * 1.1)
        c.line([(x - 6, y), (x - 17, y - math.cos(n * 2.4 + k) * 3)], VENOM[2], 3)
    for n in reversed(range(9)):
        skull(c, 24 - n * 9, math.sin(n * 2.4 + k) * (6 + n * 1.1), k * (1 if n % 2 else -1) + n, .92 - n * .035)


def p_skythrow(c, i):
    """The staff, spinning end over end."""
    a = i / FRAMES * math.pi
    d, turned = np.hypot(c.x, c.y), np.arctan2(c.y, c.x)
    for k in (0, math.pi):
        lag = (a + k - turned) % math.tau
        c.glow(np.clip(1 - lag / 1.5, 0, 1) * (d < 23) * (d > 12) * .9, GOLD, .8, .2)
    staff_at(c, 0, 0, a, 22)


def p_fixing(c, i):
    fly(c, i, HOLY, 32, 4, 1)
    c.poly([(1, -8), (17, -8), (17, 8), (1, 8)], PAPER[3], (*PAPER[0],))
    for stroke in DING:
        c.line([(9 + x * .62, .5 + y * .62) for x, y in stroke], RED[2], 1)


def p_whirlpool(c, i):
    """A spinning disc of water."""
    d = np.hypot(c.x, c.y)
    v = (.5 + .5 * np.cos((np.arctan2(c.y, c.x) - i / FRAMES * math.tau / 3 * 2 + d * .22) * 3)) * np.clip((21 - d) / 8, 0, 1)
    c.glow(np.maximum(v, np.clip(1 - np.abs(d - 18) / 3, 0, 1) * .8), WATER, .7, .2)


def p_spit(c, i):
    fly(c, i, VENOM, 24, 6, 2)
    c.dots([(-10 - (i * 4 + k * 6) % 12, (-4, 5)[k]) for k in range(2)], VENOM[3], 2)


def p_cinder(c, i):
    fly(c, i, FIRE, 30, 7, 3)
    talisman(c, 8, 0, math.sin(i / FRAMES * math.tau) * .2)


def p_fan(c, i):
    a = i / FRAMES * math.tau / 3
    for k in range(3):
        b = a + k * math.tau / 3
        u, v = (math.cos(b), math.sin(b)), (-math.sin(b), math.cos(b))
        at = lambda p, q: (u[0] * p + v[0] * q, u[1] * p + v[1] * q)
        c.poly([at(0, 0), at(9, -4), at(17, 1), at(8, 2)], BONE[4 if k else 3])


def p_venom(c, i):
    k = i / FRAMES * math.tau
    pts = [(12 - j, math.sin(j * .34 + k) * 5 * min(1, j / 8)) for j in range(0, 34)]

    def draw(d):
        for j, (x, y) in enumerate(pts):
            w = 3.4 if j < 22 else 3.4 - (j - 22) * .25
            d.ellipse([*c.p(x - w, y - w), *c.p(x + w, y + w)], fill=WHITE[2])
        for x, y in pts[:26]:
            d.point(c.p(x, y - 2), fill=WHITE[3])
    c.solid(draw)
    c.poly([(9, -5), (17, -3), (21, 1), (15, 4), (9, 4)], WHITE[3])
    c.dots([(14, -2)], FIRE[2], 2)


# ---- what gets drawn --------------------------------------------------------------------------------
ONE, NEXT, WIDE, ROAR = ((112, 128), (56, 92)), ((208, 176), (104, 104)), ((288, 224), (144, 136)), ((368, 240), (184, 120))
HEAVEN = ((144, 320), (72, 264))
BOLT = ((64, 48), (36, 24))
# name: (how to draw it, (frame size, anchor), frames per second)
EFFECTS = {
    "staff": (staff, ONE, 15), "sweep": (sweep, NEXT, 14), "somersault": (somersault, NEXT, 12), "clone": (clone, ONE, 10),
    "sutra": (sutra, ONE, 11), "heal": (heal, ONE, 9), "binding": (binding, ((128, 112), (64, 84)), 11),
    "rake": (rake, ONE, 14), "charge": (charge, ((176, 176), (88, 108)), 12), "boast": (boast, ROAR, 12),
    "water": (water, ONE, 13), "dragonfire": (dragonfire, ((224, 192), (112, 118)), 11),
    "spade": (spade, ONE, 15), "ward": (ward, ONE, 10), "quicksand": (quicksand, NEXT, 10),
    "bite": (bite, ONE, 14), "spit": (spit, ONE, 13), "cinder": (cinder, ONE, 12), "elixir": (elixir, ONE, 9),
    "fan": (fan, ((128, 112), (64, 84)), 14), "venom": (venom, ONE, 10), "spear": (spear, ((128, 128), (64, 92)), 15), "blackwind": (blackwind, WIDE, 11),
    "current": (current, ((112, 152), (56, 116)), 9), "sixarms": (sixarms, ((192, 176), (96, 96)), 13), "mantra": (mantra, ((288, 208), (144, 116)), 8),
    "feast": (feast, ((128, 144), (64, 108)), 8), "tidalwave": (tidalwave, ((288, 224), (144, 128)), 10), "skullstorm": (skullstorm, ((128, 144), (64, 96)), 11),
    "skythrow": (skythrow, ((128, 160), (64, 116)), 13), "fixing": (fixing, ((112, 128), (56, 92)), 9), "lotus": (lotus_step, ((128, 144), (64, 104)), 9),
    "bell": (bell, ((160, 192), (80, 142)), 9), "barge": (barge, ((144, 144), (72, 96)), 13), "stamp": (stamp, ((288, 208), (144, 116)), 10),
    "dragonleap": (dragonleap, ((240, 192), (120, 118)), 11), "mist": (mist, ((240, 192), (120, 108)), 7), "whirlpool": (whirlpool, ((208, 160), (104, 80)), 9),
    "chant": (chant, ((128, 144), (64, 104)), 9),
    "thunder": (thunder, HEAVEN, 8), "mercy": (mercy, ((144, 232), (72, 188)), 7), "march": (march, HEAVEN, 8), "flood": (flood, HEAVEN, 8),
    "curtain": (curtain, ((144, 192), (72, 154)), 7),
    "rest": (rest, ONE, 9), "fortify": (fortify, ONE, 11),
}
UNDER = {"boast", "quicksand", "blackwind", "mantra", "lotus", "stamp", "whirlpool"}  # these lie on the ground, beneath the characters
PROJECTILES = {
    "sutra": p_sutra, "binding": p_binding, "water": p_water, "dragonfire": p_dragonfire, "quicksand": p_quicksand,
    "spit": p_spit, "cinder": p_cinder, "fan": p_fan, "venom": p_venom,
    "current": p_current, "tidalwave": p_tidalwave, "skullstorm": p_skullstorm,
    "skythrow": p_skythrow, "fixing": p_fixing, "whirlpool": p_whirlpool,
}
STATUSES = {"bind": s_bind, "slow": s_slow, "taunt": s_taunt, "guard": s_guard, "frenzy": s_frenzy, "poison": s_poison, "shield": s_shield}
BOLTS = {"skullstorm": ((128, 64), (84, 32)), "skythrow": ((64, 64), (32, 32)), "whirlpool": ((64, 64), (32, 32))}  # any that need a bigger frame
LOOP = ((96, 112), (48, 84))
LOOP_RATE = 8
BIG = 1.75  # the Black Wind Demon needs larger statuses


def row(draw, size, anchor, *args, k=1):
    im = Image.new("RGBA", (size[0] * FRAMES, size[1]))
    for i in range(FRAMES):
        c = Canvas(*size, *anchor, k)
        draw(c, i, *args)
        im.paste(c.im, (i * size[0], 0))
    return im


def effect(name):
    draw, (size, anchor), _ = EFFECTS[name]
    return row(draw, size, anchor)


def projectile(name):
    return row(PROJECTILES[name], *BOLTS.get(name, BOLT))


def status_frame(big=False):
    k = BIG if big else 1
    return tuple(tuple(int(v * k) for v in pair) for pair in LOOP)


def status(name, big=False):
    """Two rows: the part behind the character, then the part in front."""
    size, anchor = status_frame(big)
    im = Image.new("RGBA", (size[0] * FRAMES, size[1] * 2))
    for y, front in enumerate((False, True)):
        im.paste(row(STATUSES[name], size, anchor, front, k=BIG if big else 1), (0, y * size[1]))
    return im
