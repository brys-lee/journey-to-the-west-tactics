"""Cave tiles for a flat-top isometric hex map.

Every frame is 64x96. The walkable top face is 64x32 with its centre at
(32, 64); 16 pixels of rock show below it. Neighbouring tiles sit 48 across
and 16 down, or 32 straight down, and fit without gaps or overlaps.

TILES are flat ground and are drawn first. PROPS are taller things that stand
on a tile; they use the same frame and are sorted together with the units.
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from pixel import SS, Sprite, ramp

W, H = 64, 96
TOP, DEPTH = 48, 16

ROCK = ramp("0b0a13 171523 252336 353349 4a4860 67667f 8b8a9e")
STONE = ramp("0d0c14 1d1a26 322d3b 4b4452 686069 8b8285")
WATER = ramp("050d18 0a1b2a 10303f 1b4d58 34787a 7cc0b0")
MOSS = ramp("0c1a1c 143230 1f5146 34785c 5aa878 a4e4a4")
BONE = ramp("2a2028 5a4a4c 8f7e70 c2b193 e8ddba")
WIND = ramp("0a0716 1c1236 38246a 6446a8 a084e0 dccbff")
GOLD = ramp("2a1712 543116 86571e ba8630 e2ba58 fff0a8")
BRONZE = ramp("120f16 2a2024 4a3430 70503c 9c7650 ccaa76")
FIRE = ramp("4a0c14 a02418 e05a1e f89c38 ffd870 fff6c8")


def top_mask(y0=TOP):
    m = np.zeros((H, W), bool)
    for y in range(16):
        m[y0 + y, 15 - y:48 + y] = True
        m[y0 + 16 + y, y:63 - y] = True
    return m


def noise(rng, h, w, size):
    n = gaussian_filter(rng.standard_normal((h * SS, w * SS)), (size * SS / 2, size * SS))
    return n / n.std()


def slabs(rng, count, gap=2.2):
    """Height map of worn flagstones: flat cells with sunken joints."""
    yy, xx = np.mgrid[0:H * SS, 0:W * SS] / SS
    pts = np.column_stack([rng.uniform(-4, 68, count), rng.uniform(TOP - 4, TOP + 36, count)])
    d = np.sort([np.hypot(xx - px, (yy - py) * 2) + 0 for px, py in pts], axis=0)
    return np.minimum(d[1] - d[0], gap) / gap


def reduce(a):
    return a.reshape(H, SS, W, SS).mean(axis=(1, 3))


def light(z, k):
    gy, gx = np.gradient(gaussian_filter(z, SS * 0.5))
    return reduce((gx * 0.6 + gy * 0.8) * SS * k)


def put(s, m, r, tone, lo=0):
    s.rid[m] = s._rid(r)
    s.tone[m] = np.clip(np.floor(tone), lo, len(r) - 1).astype(int)[m]
    s.last = m


def base(seed, r=ROCK, count=13, rough=0.35, level=2.75, lift=0, face=ROCK, face_level=0.0, stretch=1, below=DEPTH):
    """A rock column: textured top face plus the three visible sides.

    below is how much rock shows under floor level: 0 for props.
    """
    s = Sprite(W, H)
    rng = np.random.default_rng(seed)
    y0 = TOP - lift
    top = top_mask(y0)
    # sides, lit from the upper left
    bottom = np.array([np.nonzero(top[:, x])[0].max() if top[:, x].any() else -1 for x in range(W)])
    yy, xx = np.mgrid[0:H, 0:W]
    depth = yy - bottom[None, :]
    side = (bottom[None, :] >= 0) & (depth > 0) & (depth <= below + lift)
    shade = np.where(xx < 16, 2.5, np.where(xx < 47, 2.0, 1.3))
    crag = gaussian_filter(rng.standard_normal((H * SS, W * SS)), (SS * 1.1 * stretch, SS * 2.2))
    crag = crag / crag.std() + 0.8 * np.repeat(noise(rng, 1, W, 1.6)[:1], H * SS, 0)
    fall = depth / max(below + lift, 1)
    put(s, side, face, shade + face_level + light(crag, 0.9) + 0.5 - 1.3 * fall)
    # top
    z = slabs(rng, count) * 2.6 + rough * noise(rng, H, W, 1.6)
    broad = reduce(noise(rng, H, W, 7)) * 0.28
    put(s, top, r, level + light(z, 0.85) + broad, lo=1)
    # thin edge so each hex can be read in play
    up = top & ~np.roll(top, 1, 0)
    down = top & ~np.roll(top, -1, 0)
    s.tone[up] = np.maximum(s.tone[up] - 1, 1)
    s.tone[down] = np.minimum(s.tone[down] + 1, len(r) - 1)
    s.last = top
    return s


def add(s, prop):
    """Outlined details drawn onto a tile."""
    im = s.image(outline=None)
    im.alpha_composite(prop.image())
    return im


def stand(prop, cx, cy, rx, ry, ground=None):
    """A prop over its own see-through shadow, ready to place on any floor."""
    yy, xx = np.mgrid[0:H, 0:W]
    m = (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1) & top_mask()
    out = np.zeros((H, W, 4), np.uint8)
    out[m] = (6, 5, 14, 110)
    im = ground or Image.new("RGBA", (W, H))
    im.alpha_composite(Image.fromarray(out))
    im.alpha_composite(prop.image())
    return im


def floor(seed):
    return base(seed).image(outline=None)


def floor_cracked():
    s = base(21)
    for pts in ([(14, 58), (24, 62), (30, 60), (38, 66), (50, 69)], [(30, 60), (34, 55), (43, 52)], [(24, 62), (22, 69), (27, 75)]):
        m = s.stroke(pts, ROCK, 0, clip=top_mask())
        low = np.roll(m, 1, 0) & ~m & top_mask()
        s.tone[low] = 5
    return s.image(outline=None)


def moss():
    s = base(22, level=2.4)
    rng = np.random.default_rng(5)
    n = reduce(noise(rng, H, W, 4))
    m = top_mask() & (n > 0.25)
    put(s, m, MOSS, 1.9 + light(noise(rng, H, W, 1.2), 0.6) + (n > 0.9) * 0.8, lo=1)
    p = Sprite(W, H)
    for x, y, k in ((16, 63, 4), (21, 66, 6), (26, 64, 3), (43, 57, 4), (47, 59, 3), (38, 73, 4)):
        p.limb([(x, y, 0.9), (x, y - k, 0.8)], BONE, bias=-1)
        p.blob([(x - 3, y - k), (x, y - k - 3), (x + 3.4, y - k)], MOSS, 2, bias=1)
        p.px([(x - 1, y - k - 1)], MOSS, 5)
    return add(s, p)


def bones():
    s = base(23)
    p = Sprite(W, H)
    p.limb([(16, 68, 1.2), (27, 72, 1.2)], BONE)
    p.px([(15, 67), (15, 69), (28, 71), (28, 73)], BONE, 3)
    for i, x in enumerate((36, 40, 44, 48)):
        p.limb([(x, 68 - i, 0.9), (x + 1, 60 - i, 1), (x + 5, 58 - i, 0.8)], BONE, bias=-i % 2)
    p.limb([(33, 69, 1.1), (51, 64, 1.1)], BONE)
    p.blob([(20, 55), (25, 52), (30, 55), (30, 60), (27, 63), (23, 62), (20, 59)], BONE, 4)
    p.px([(22, 57), (23, 57), (22, 58), (23, 58), (27, 57), (28, 57), (27, 58), (28, 58), (25, 60), (24, 62), (26, 62)], ROCK, 0)
    return add(s, p)


def rubble():
    s = base(24, rough=0.7)
    p = Sprite(W, H)
    for x, y, r in ((24, 56, 5), (42, 58, 6), (33, 61, 4), (17, 65, 4.5), (49, 66, 4), (29, 70, 6.5), (41, 73, 4)):
        p.blob([(x - r, y), (x - r * .6, y - r * .8), (x + r * .2, y - r), (x + r, y - r * .3), (x + r * .8, y + r * .5), (x - r * .5, y + r * .6)],
               STONE, 3, smooth=False, bias=0)
    return add(s, p)


def water(seed):
    s = base(seed)
    top = top_mask()
    rng = np.random.default_rng(seed)
    n = reduce(noise(rng, H, W, 5))
    put(s, top, WATER, 1.7 + n * 0.45, lo=0)
    for _ in range(7):
        x, y, k = int(rng.integers(8, 48)), int(rng.integers(51, 77)), int(rng.integers(4, 11))
        s.stroke([(x, y), (x + k, y)], WATER, 3, clip=top)
        s.stroke([(x + 2, y), (x + k // 2 + 1, y)], WATER, 4, clip=top)
    s.px([(int(rng.integers(20, 44)), int(rng.integers(54, 72)))], WATER, 5)
    return s.image(outline=None)


def chasm():
    s = base(31)
    top = top_mask()
    inner = np.zeros_like(top)
    ys, xs = np.nonzero(top)
    cx, cy = 31, 63.5
    wob = np.random.default_rng(8).uniform(0.78, 0.92, 24)
    ang = ((np.arctan2((ys - cy) * 2, xs - cx) / (2 * np.pi)) % 1) * 24
    lim = np.interp(ang, range(25), np.append(wob, wob[0]))
    d = np.maximum(np.abs(ys - cy) / 16, (np.abs(xs - cx) + np.abs(ys - cy)) / 32)
    inner[ys[d < lim], xs[d < lim]] = True
    yy = np.mgrid[0:H, 0:W][0]
    edge = np.array([np.nonzero(inner[:, x])[0].min() if inner[:, x].any() else 0 for x in range(W)])
    fall = yy - edge[None, :]
    crag = np.repeat(noise(np.random.default_rng(9), 1, W, 1.5)[:1], H * SS, 0)
    put(s, inner, ROCK, 3.4 - fall * 0.3 + light(crag, 0.8), lo=0)
    s.tone[inner & (fall > 11)] = 0
    lip = np.roll(inner, 1, 0) & ~inner & top
    s.tone[lip] = 5
    return s.image(outline=None)


def wind_vent():
    s = base(33, level=2.2)
    top = top_mask()
    s.blob([(13, 64), (22, 59), (30, 60), (38, 56), (50, 61), (44, 67), (36, 67), (28, 72), (22, 67)], WIND, 4, flat=0, smooth=False)
    m = s.last
    lip = np.roll(m, 1, 0) & ~m & top
    s.rid[lip], s.tone[lip] = s._rid(WIND), 3
    return s.image(outline=None)


def wind():
    w = Sprite(W, H)
    for pts in ([(24, 66, 1.6), (18, 56, 2), (26, 46, 1.8), (22, 37, 1.3), (27, 31, 0.5)],
                [(33, 64, 1.8), (39, 52, 2.2), (31, 41, 1.8), (36, 29, 1.2), (31, 22, 0.5)],
                [(43, 62, 1.4), (49, 53, 1.7), (43, 44, 1.2), (47, 37, 0.5)]):
        w.limb(pts, WIND, line=False)
    w.px([(15, 47), (29, 34), (42, 34), (51, 45), (38, 20), (20, 28)], WIND, 4)
    return w.image(outline=None)


def dais():
    s = base(35, r=STONE, count=6, rough=0.12, level=2.7, face=STONE)
    top = top_mask()
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.hypot((xx - 31), (yy - 63.5) * 2)
    for a, b, t in ((24, 26, 2), (13, 14.6, 2)):
        ring = (d >= a) & (d < b) & top
        put(s, ring, GOLD, np.where(xx + yy * 2 < 158, 3, t))
    for k in range(8):  # eight trigram marks between the rings
        a = k * np.pi / 4 + np.pi / 8
        x, y = 31 + 19 * np.cos(a), 63.5 + 9.5 * np.sin(a)
        s.stroke([(x - 2, y), (x + 2, y)], GOLD, 3, clip=top)
        s.stroke([(x - 2, y + 2), (x + (2 if k % 2 else -1), y + 2)], GOLD, 2, clip=top)
    s.stroke([(27, 62), (31, 60), (35, 63), (32, 67), (28, 66)], WIND, 4, clip=top)
    return s.image(outline=None)


def ledge():
    return base(36, lift=16, level=3.3, below=0).image(outline=None)


def wall(seed):
    s = base(seed, lift=40, level=1.5, rough=0.5, count=8, face_level=1.0, stretch=5, below=0)
    rng = np.random.default_rng(seed)
    side = (s.rid >= 0) & ~top_mask(8)
    for _ in range(6):  # broken ledges and cracks down the rock face
        x, y = int(rng.integers(4, 54)), int(rng.integers(40, 84))
        pts = [(x, y), (x + 3, y + 2), (x + int(rng.integers(5, 11)), y + 1)]
        s.shift(pts, 1, clip=side)
        s.shift([(a, b + 1) for a, b in pts], -1, clip=side)
        s.shift([(x + 2, y + 2), (x + 1, y + 8), (x + 3, y + 14)], -1, clip=side)
    return s.image(outline=None)


def spikes(items):
    p = Sprite(W, H)
    for x, y, w, h, lean in items:
        p.blob([(x - w, y), (x - w * .55, y - h * .45), (x + lean, y - h), (x + w * .5, y - h * .5), (x + w, y), (x, y + w * .5)],
               STONE, w * 0.9, smooth=False, folds=[([(x - w * .2, y), (x + lean, y - h)], 1.2, 1.2)])
        for k in (0.25, 0.5, 0.7):
            p.shift([(x - w, y - h * k), (x, y - h * k + 2), (x + w, y - h * k)], -1)
    return stand(p, 34, 67, 23, 11)


def pillar():
    p = Sprite(W, H)
    p.blob([(16, 66), (31, 60), (47, 66), (47, 71), (31, 78), (16, 71)], STONE, 3, smooth=False)
    p.blob([(21, 20), (42, 20), (42, 66), (31, 71), (21, 66)], STONE, 10, smooth=False)
    for y in (30, 44, 57):  # a dragon coils up the column
        p.limb([(20, y + 5, 2), (31, y + 5, 2.4), (43, y - 2, 2)], BRONZE)
        for x in range(23, 42, 4):
            p.px([(x, y + 4)], BRONZE, 5)
    p.blob([(16, 14), (31, 8), (47, 14), (47, 19), (31, 26), (16, 19)], STONE, 3, smooth=False, bias=1)
    p.stroke([(17, 18), (31, 24), (46, 18)], GOLD, 2, clip=True)
    p.stroke([(37, 60), (34, 64), (37, 68)], STONE, 0)
    return stand(p, 35, 68, 21, 10)


def brazier():
    yy, xx = np.mgrid[0:H, 0:W]
    glow = (np.hypot(xx - 31, (yy - 64) * 2) < 25) & top_mask()  # firelight on the floor
    firelight = np.zeros((H, W, 4), np.uint8)
    firelight[glow] = (214, 104, 44, 70)
    p = Sprite(W, H)
    for a, b in ((22, 20), (40, 42), (31, 31)):
        p.limb([(a, 54, 1.6), (b, 69 + (4 if a == 31 else 0), 1.4)], BRONZE)
    p.blob([(17, 45), (45, 45), (41, 54), (31, 58), (21, 54)], BRONZE, 6)
    p.limb([(17, 45, 1.6), (31, 47, 1.8), (45, 45, 1.6)], BRONZE, bias=1)
    p.stroke([(23, 51), (31, 54), (39, 51)], GOLD, 3)
    p.blob([(21, 45), (19, 36), (24, 38), (25, 27), (31, 33), (34, 19), (38, 32), (42, 29), (43, 38), (41, 45), (31, 47)], FIRE, 3, flat=1)
    p.blob([(23, 45), (24, 37), (28, 38), (33, 27), (36, 37), (39, 37), (39, 45), (31, 46)], FIRE, 3, flat=3, line=False)
    p.blob([(27, 45), (29, 40), (32, 34), (35, 42), (35, 45)], FIRE, 3, flat=4, line=False)
    p.blob([(29, 45), (32, 40), (33, 45)], FIRE, 3, flat=5, line=False)
    p.px([(27, 21), (38, 15), (43, 23), (31, 12)], FIRE, 3)
    return stand(p, 31, 71, 12, 4, Image.fromarray(firelight))


def furnace():
    p = Sprite(W, H)
    for x, y in ((20, 70), (42, 70), (31, 75)):
        p.limb([(x, y - 12, 3), (x, y, 2.2)], BRONZE)
    p.blob([(14, 48), (20, 40), (31, 38), (42, 40), (48, 48), (46, 60), (38, 68), (24, 68), (16, 60)], BRONZE, 13)
    p.stroke([(14, 52), (31, 57), (48, 52)], GOLD, 3, clip=True)
    p.blob([(25, 59), (31, 57), (37, 59), (36, 66), (26, 66)], FIRE, 2, flat=2, smooth=False)
    p.blob([(28, 61), (31, 59), (34, 62), (33, 66), (29, 66)], FIRE, 2, flat=4)
    for x in (12, 50):
        p.limb([(x, 47, 1.4), (x + (3 if x < 31 else -3), 38, 1.4)], BRONZE, bias=1)
    p.blob([(20, 40), (24, 32), (31, 29), (38, 32), (42, 40), (31, 43)], BRONZE, 7, bias=1)
    p.stroke([(20, 39), (31, 42), (42, 39)], GOLD, 4, clip=True)
    p.ell(31, 27, 3, 3, GOLD)
    p.px([(25, 36), (31, 35), (37, 36)], FIRE, 3)
    im = stand(p, 34, 70, 21, 9)
    w = Sprite(W, H)  # incense smoke
    w.limb([(31, 23, 1), (35, 17, 1.6), (29, 10, 1.3), (33, 3, 0.5)], WIND, line=False)
    im.alpha_composite(w.image(outline=None))
    return im


# name -> (picture, what it is for)
TILES = {
    "cave_floor_1": (lambda: floor(11), "floor"),
    "cave_floor_2": (lambda: floor(12), "floor"),
    "cave_floor_3": (lambda: floor(13), "floor"),
    "cave_floor_4": (lambda: floor(14), "floor"),
    "cave_floor_cracked": (floor_cracked, "floor"),
    "cave_moss": (moss, "floor"),
    "cave_bones": (bones, "floor"),
    "cave_dais": (dais, "floor"),
    "cave_rubble": (rubble, "rough"),
    "cave_water_1": (lambda: water(51), "water"),
    "cave_water_2": (lambda: water(52), "water"),
    "cave_wind_vent": (wind_vent, "hazard"),
    "cave_chasm": (chasm, "pit"),
}

PROPS = {
    "cave_wind": (wind, "hazard"),
    "cave_ledge": (ledge, "high"),
    "cave_wall_1": (lambda: wall(61), "blocked"),
    "cave_wall_2": (lambda: wall(62), "blocked"),
    "cave_stalagmite_1": (lambda: spikes([(24, 60, 6, 26, 1), (41, 63, 8, 44, -2), (26, 71, 6, 20, 2)]), "blocked"),
    "cave_stalagmite_2": (lambda: spikes([(43, 59, 5, 22, 1), (28, 65, 9, 38, 3), (44, 70, 6, 17, -1), (17, 68, 4, 12, 0)]), "blocked"),
    "cave_pillar": (pillar, "blocked"),
    "cave_brazier": (brazier, "blocked"),
    "cave_furnace": (furnace, "blocked"),
}
