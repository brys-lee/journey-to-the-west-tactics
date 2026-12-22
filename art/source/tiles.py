"""Cave tiles for a flat-top isometric hex map.

Every frame is 64x96. The walkable top face is 64x32 with its centre at
(32, 64); 16 pixels of rock show below it. Neighbouring tiles sit 48 across
and 16 down, or 32 straight down, and fit without gaps or overlaps.

The ground, lava, lanterns and pillars of the Burning Temple are in temple.py.
Their file names (cave_moss, cave_water, cave_brazier) are the ones the game
already loads: moss is the healing lotus, brazier is a lantern, water is the lava stream that
nobody can cross, and lava is the bed of coals that burns whoever stops on it.

TILES are flat ground and are drawn first. PROPS are taller things that stand
on a tile; they use the same frame and are sorted together with the units.
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

import temple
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


def wind():
    w = Sprite(W, H)
    for pts in ([(24, 66, 1.6), (18, 56, 2), (26, 46, 1.8), (22, 37, 1.3), (27, 31, 0.5)],
                [(33, 64, 1.8), (39, 52, 2.2), (31, 41, 1.8), (36, 29, 1.2), (31, 22, 0.5)],
                [(43, 62, 1.4), (49, 53, 1.7), (43, 44, 1.2), (47, 37, 0.5)]):
        w.limb(pts, WIND, line=False)
    w.px([(15, 47), (29, 34), (42, 34), (51, 45), (38, 20), (20, 28)], WIND, 4)
    return w.image(outline=None)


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
    "cave_floor_1": (lambda: temple.floor(11), "floor"),
    "cave_floor_2": (lambda: temple.floor(12), "floor"),
    "cave_floor_3": (lambda: temple.floor(13), "floor"),
    "cave_floor_4": (lambda: temple.floor(14), "floor"),
    "cave_floor_cracked": (temple.cracked, "floor"),
    "cave_moss": (temple.lotus, "floor"),
    "cave_bones": (temple.bones, "floor"),
    "cave_dais": (temple.dais, "floor"),
    "cave_rubble": (temple.rubble, "rough"),
    "cave_water_1": (lambda: temple.lava(51), "water"),
    "cave_water_2": (lambda: temple.lava(52), "water"),
    "cave_lava": (temple.coals, "hazard"),
    "cave_wind_vent": (temple.wind_vent, "hazard"),
    "cave_chasm": (chasm, "pit"),
}

PROPS = {
    "cave_lava_glow": (temple.low_flames, "hazard"),
    "cave_wind": (wind, "hazard"),
    "cave_ledge": (ledge, "high"),
    "cave_wall_1": (lambda: wall(61), "blocked"),
    "cave_wall_2": (lambda: wall(62), "blocked"),
    "cave_stalagmite_1": (lambda: temple.spikes([(24, 60, 6, 26, 1), (41, 63, 8, 44, -2), (26, 71, 6, 20, 2)], 3), "blocked"),
    "cave_stalagmite_2": (lambda: temple.spikes([(43, 59, 5, 22, 1), (28, 65, 9, 38, 3), (44, 70, 6, 17, -1), (17, 68, 4, 12, 0)], 4), "blocked"),
    "cave_pillar": (temple.burning_pillar, "blocked"),
    "cave_brazier": (temple.lantern, "blocked"),
    "cave_furnace": (furnace, "blocked"),
}
