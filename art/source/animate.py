"""Animation frames for every character, from all four directions.

A pose is a dictionary of how far each part has moved from the standing picture. Measurements are in
the same units as cast.py and always as if the character faces right: +x is forwards, -y is up.

    go    whole figure: (x, y, turn in degrees about the feet)     mid   pivot for that turn
    up    everything above the hips: (x, y, lean in degrees)       big   stretch (across, up)
    head  (x, y, tilt)                 hand  the hand on the weapon: (x, y)
    arm   weapon: (turn, slide)        free  the empty hand: (x, y)
    step  (far foot x, y, near foot x, y)    hem   the bottom of a robe
    cape  tail    how far the loose end swings   smear degrees of blur behind the weapon
    flat  point the weapon along the ground instead, at this many degrees (0 is right, 90 is towards us)
    empty  True while the weapon is out of the hand
    many  how far the extra heads and arms have grown (0 to 1)       food  (x, y, bites) of a bun being eaten
    over  draw the empty hand in front of the head            view  face another way for this frame
"""
import functools
import math

import numpy as np
from PIL import Image

import cast

FRAMES = 6
ROWS = ["idle", "move", "attack", "ability", "hurt", "defeat"]
RATES = {"idle": 6, "move": 10, "attack": 12, "ability": 10, "hurt": 12, "defeat": 8, "sweep": 12, "somersault": 12, "charge": 11,
         "current": 10, "sixarms": 9, "mantra": 7, "feast": 7, "tidalwave": 10, "skullstorm": 11,
         "skythrow": 12, "fixing": 9, "bell": 9, "barge": 12, "stamp": 10, "dragonleap": 13, "mist": 8, "whirlpool": 10, "chant": 8,
         "thunder": 7, "mercy": 7, "march": 7, "flood": 7, "curtain": 7}
LANDS = 4  # the frame, counting from 1, on which blows and spells land
FRAME, ANCHOR = (192, 144), (96, 108)
BIG_FRAME, BIG_ANCHOR = (352, 256), (176, 200)
HEAVY = {"pigsy", "black_wind_demon", "sandy", "tiger_vanguard", "yellow_wind_demon"}  # slower, weightier walk


def frame(name):
    """(frame size, anchor) of a character's animation sheets."""
    return (BIG_FRAME, BIG_ANCHOR) if cast.CAST[name].get("size") else (FRAME, ANCHOR)


# ---- turning a pose into a rig --------------------------------------------------------------------
def move(x, y):
    return np.array([[1, 0, x], [0, 1, y], [0, 0, 1]], float)


def turn(deg, x, y):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return move(x, y) @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ move(-x, -y)


def between(top, bottom, a, b):
    """Moves points at height top by a and at height bottom by b, and slants what is in between."""
    m = np.eye(3)
    for i in (0, 1):
        k = (b[i] - a[i]) / (bottom - top)
        m[i, 1] += k
        m[i, 2] = a[i] - k * top
    return m


def rigged(pose, v, smears):
    def rig(s, grip):
        kx, ky = s.k
        k = (kx + ky) / 2
        P = lambda x, y: ((x - 40) * kx, (y - 78) * ky)  # a measurement, from the feet
        D = lambda x, y: (x * k, y * k)
        go, up = pose.get("go", (0, 0, 0)), pose.get("up", (0, 0, 0))
        big = pose.get("big", (1, 1))
        mid = P(*pose.get("mid", (41, 78)))
        whole = move(*D(*go[:2])) @ turn(go[2], *mid) @ np.diag([big[0], big[1], 1.0])
        lean = move(*D(*up[:2])) @ turn(up[2], *P(41, 60))
        body = whole @ lean

        def shift(x, y):  # where the lean takes a point, as a movement
            q = P(x, y)
            return (lean @ (*q, 1))[:2] - q

        st = [c * k for c in pose.get("step", (0, 0, 0, 0))]
        hip = shift(41, 58)
        hips, sole, waist, hem = P(0, 60)[1], P(0, 76)[1], P(0, 46)[1], P(0, 76)[1]
        hd = pose.get("head", (0, 0, 0))
        hand, free = pose.get("hand", (0, 0)), pose.get("free", (0, 0))
        spin, slide = pose.get("arm", (0, 0))
        held = body @ move(hand[0] * kx, hand[1] * ky) @ turn(spin, *P(*grip)) @ move(0, -slide * ky)
        if "flat" in pose:
            a = math.radians(pose["flat"])
            along = np.array([math.cos(a), .5 * math.sin(a)])
            across = np.array([-along[1], along[0]]) / np.hypot(*along)
            g = P(*grip)
            lay = np.eye(3)
            lay[:2, 0], lay[:2, 1] = across, -along
            lay[0, 0] *= s.turn  # the ground doesn't turn round when the character does
            lay[0, 1] *= s.turn
            held = body @ move(g[0] + hand[0] * kx, g[1] + hand[1] * ky) @ lay @ move(-g[0], -g[1] - slide * ky)
        elif pose.get("smear"):
            smears.append((held, P(*grip), pose["smear"], pose.get("reach", 40) * ky))
        rig = {
            "body": body, "head": body @ move(*D(*hd[:2])) @ turn(hd[2], *P(41, 45)), "weapon": held,
            "leg1": whole @ between(hips, sole, hip, st[:2]), "leg2": whole @ between(hips, sole, hip, st[2:]),
            "foot1": whole @ move(*st[:2]), "foot2": whole @ move(*st[2:]),
            "skirt": whole @ between(waist, hem, shift(41, 46), (pose.get("hem", 0) * k, 0)),
            "cape": body @ between(P(0, 44)[1], P(0, 76)[1], (0, 0), (-pose.get("cape", 0) * k, -abs(pose.get("cape", 0)) * .4 * k)),
            "tail": body @ turn(pose.get("tail", 0), *P(37, 62)),
        }
        bend = pose.get("bend", (0, 0))
        return (rig, ((hand[0] * .5 + bend[0], hand[1] * .5 + bend[1]), hand), ((free[0] * .5, free[1] * .5), free))
    return rig


@functools.lru_cache(None)
def fur(name, view):
    """Where the fur is in the standing picture, so that it doesn't shimmer when the body moves."""
    s = cast.start(name, view)
    cast.figure(s, *cast.VIEWS[view], cast.CAST[name])
    return s.log


def smear(s, held, grip, degrees, reach):
    """The blur a swung weapon leaves behind it."""
    layer = cast.Sprite(s.w, s.h)
    for width, tone in ((1, 1), (.55, 2)):
        outer, inner = [], []
        for i in range(17):
            t = i / 16
            m = held @ turn(-degrees * width * (1 - t), *grip)
            for r, side in ((reach, outer), (reach * (1 - .5 * t * width), inner)):
                x, y, _ = m @ (grip[0], grip[1] - r, 1)
                side.append((s.foot[0] + x * s.turn, s.foot[1] + y))
        layer.blob(outer + inner[::-1], SMEAR, flat=tone, line=False, smooth=False)
    return layer.image(outline=None)


def whirl(s, start, end, reach=46, height=27):
    """The ring a level staff cuts round the body, as the half behind it and the half in front."""
    halves = []
    for front in (False, True):
        layer = cast.Sprite(s.w, s.h)
        for width, tone in ((1, 1), (.5, 2)):
            for i in range(24):
                a, b = (math.radians(end - (end - start) * width * (1 - j / 24)) for j in (i, i + 1.2))
                if (math.sin((a + b) / 2) > 0) != front:
                    continue
                r = reach * (1 - .3 * i / 24 * width)
                pts = [(s.foot[0] + q * math.cos(k), s.foot[1] - height + q * .5 * math.sin(k)) for q, k in ((reach, a), (reach, b), (r, b), (r, a))]
                layer.blob(pts, SMEAR, flat=tone, line=False, smooth=False)
        halves.append(layer.image(outline=None))
    return halves


SMEAR = cast.ramp("5a5468 a49cac e6dfcc")


def draw(name, view, pose):
    view = pose.get("view", view)
    v, near = cast.VIEWS[view]
    s, smears = cast.start(name, view, *frame(name)), []
    s.rest = fur(name, view)
    s.over = pose.get("over", False)
    s.many, s.food = pose.get("many", 0), pose.get("food")
    s.empty = pose.get("empty", False)
    cast.figure(s, v, near, cast.CAST[name], rigged(pose, v, smears))
    im = cast.finish(s)
    if "whirl" in pose:
        back, front = whirl(s, *pose["whirl"])
        im = Image.alpha_composite(Image.alpha_composite(back, im), front)
    for blur in smears:
        layer = smear(s, *blur)
        im = Image.alpha_composite(im, layer) if near else Image.alpha_composite(layer, im)
    return im


# ---- the poses ------------------------------------------------------------------------------------
def forward(v, x):
    """x steps forwards along the ground, which is also down the screen, or up it from behind."""
    return x, x * (.45 if v == "f" else -.45)


def lunge(v, x, y=0, deg=0):
    a, b = forward(v, x)
    return a, b + y, deg


def idle(name, v, near):
    out = []
    for i in range(FRAMES):
        breath = (0, 0, 1, 1, 1, 0)[i]
        out.append(dict(up=(0, breath, 0), head=(0, (0, 0, 0, 1, 0, 0)[i], 0), free=(0, breath * .5), hand=(0, -breath * .5),
                        cape=(0, 1, 2, 2, 1, 0)[i], tail=(0, 2, 5, 6, 4, 1)[i], hem=(0, 0, .6, 1, .6, 0)[i]))
    return out


def walk(name, v, near):
    heavy = name in HEAVY
    crawl = name == "snake_demon"
    out = []
    for i in range(FRAMES):
        a = math.tau * i / FRAMES
        s, c = math.sin(a), math.cos(a)
        side = 1 if v == "f" else -1
        stride = 4 if heavy else 5
        foot = lambda q: (*np.add(forward(v, stride * math.cos(q)), (0, -max(0, -math.sin(q)) * 4.5)),)
        bob = -abs(s) * 2 + .5
        p = dict(up=(0, bob, 4 if side > 0 else 3), head=(0, abs(s) * .6, -1), step=(*foot(a), *foot(a + math.pi)),
                 hand=(-1.5 * c, -.5), arm=(5 + 3 * c, 0), free=(3.5 * c, -abs(c)), cape=5 + 2 * s, tail=7 * s, hem=-2 + 1.5 * c)
        if heavy:
            p["go"] = (0, 0, 2.5 * s)
        if crawl:
            p.update(up=(2 * s, -abs(c), 5 * s), step=(0, 0, 0, 0), hem=-3 * s, tail=12 * c, hand=(0, 0), head=(1.5 * c, 0, -4 * s))
        out.append(p)
    return out


def chop(name, v, near, power=1.0):
    """Weapon back over the shoulder, then down hard. The blow lands on the fourth frame."""
    end = 88 if v == "f" else 64
    # The hand starts in front or behind depending on the direction, so it travels a different distance.
    ahead = (3 if v == "f" else 5) if (v == "f") != near else 15
    if v == "b" and not near:
        ahead = 12
    if v == "b" and near:
        ahead = 3
    drop = 5 if v == "f" else -3
    p = power
    return [
        dict(go=lunge(v, -1), up=(-1, 1, -5), hand=(-2, -4), arm=(-18, 0), free=(2, -2), head=(0, 0, 2), cape=1, tail=-4),
        dict(go=lunge(v, -3), up=(-2, 1 * p, -11), hand=(-3, -10 * p), arm=(-48 * p, 0), free=(5, -6), step=(2, -1, -1, 0), head=(0, 0, 5), cape=-2, tail=-9),
        dict(go=lunge(v, 0, -2 * p), up=(0, -1, -4), hand=(1, -12 * p), arm=(-30, 0), free=(4, -6), step=(4, -3, -2, 0), head=(0, 0, 3), cape=2, tail=-5),
        dict(go=lunge(v, 9), up=(2, 3 * p, 14), hand=(ahead, drop), arm=(end, 0), free=(-5, -2), step=(3, 1, -7, -1), head=(1, 1, -6), cape=9, tail=10, smear=(75 if near and v == "f" else 105) * p),
        dict(go=lunge(v, 9), up=(2, 3 * p, 12), hand=(ahead, drop + 1), arm=(end + 7, 0), free=(-4, -1), step=(3, 1, -7, -1), head=(1, 1, -5), cape=5, tail=6, smear=26),
        dict(go=lunge(v, 4), up=(1, 1, 4), hand=(ahead * .45, 0), arm=(end * .4, 0), free=(-1, 0), step=(1, 0, -3, 0), cape=2, tail=2),
    ]


def slash(name, v, near):
    return [{**p, "reach": 34} for p in chop(name, v, near, .8)]


def thrust(name, v, near):
    """Spear level, drawn back, then driven forwards."""
    level = 74 if v == "f" else 50
    back, out = (-3, 6 if v == "f" else 0), ((9, 2) if (v == "f") != near else (14, 2))
    return [
        dict(go=lunge(v, -1), up=(-1, 1, -4), hand=(-1, 1), arm=(level * .5, 0), free=(2, -2), cape=1),
        dict(go=lunge(v, -4), up=(-2, 2, -9), hand=back, arm=(level, -8), free=(6, -5), step=(2, 0, -1, 0), head=(0, 0, 4), cape=-2),
        dict(go=lunge(v, -4), up=(-2, 2, -10), hand=back, arm=(level + 2, -11), free=(7, -5), step=(2, -1, -1, 0), head=(0, 0, 4), cape=-2),
        dict(go=lunge(v, 9), up=(3, 3, 14), hand=out, arm=(level, 5), free=(-7, -2), step=(4, 1, -8, -1), head=(1, 1, -7), cape=10),
        dict(go=lunge(v, 10), up=(3, 3, 13), hand=out, arm=(level, 6), free=(-6, -1), step=(4, 1, -8, -1), head=(1, 1, -6), cape=6),
        dict(go=lunge(v, 4), up=(1, 1, 3), hand=(1, 1), arm=(level * .4, 0), step=(1, 0, -3, 0), cape=2),
    ]


def point(name, v, near):
    """A spell sent forwards from the head of the staff."""
    across = (v == "f") == near  # the weapon has to come round from the far side of the body
    end = (62 if v == "f" else 46) if across else (38 if v == "f" else 28)
    out = (15 if v == "f" else 12, -5) if across else (6, -4)
    return [
        dict(up=(-1, 0, -3), hand=(-1, -3), arm=(-8, 0), free=(1, -3), cape=1, hem=1),
        dict(go=lunge(v, -2), up=(-2, 0, -8), hand=(-3, -8), arm=(-24, 0), free=(3, -8), head=(0, 0, 3), step=(1, 0, 0, 0), hem=2),
        dict(go=lunge(v, -2), up=(-2, -1, -8), hand=(-2, -10), arm=(-26, 0), free=(4, -10), head=(0, 0, 3), step=(1, -1, 0, 0), hem=2),
        dict(go=lunge(v, 5), up=(2, 1, 9), hand=out, arm=(end, 3), free=(-5, -4), step=(3, 1, -4, 0), head=(1, 0, -4), cape=7, hem=-5, smear=24),
        dict(go=lunge(v, 5), up=(2, 1, 8), hand=out, arm=(end + 2, 3), free=(-5, -3), step=(3, 1, -4, 0), head=(1, 0, -3), cape=4, hem=-4),
        dict(go=lunge(v, 2), up=(1, 0, 3), hand=(3, -2), arm=(end * .4, 0), free=(-2, -1), step=(1, 0, -2, 0), cape=2, hem=-2),
    ]


def throw(name, v, near):
    """The empty hand flicks a talisman forwards while the weapon stays back."""
    reach = 17 if near == (v == "b") else 9
    y = 3 if v == "f" else -6
    cocked = (-6, -23) if near == (v == "b") else (4, -17)
    return [
        dict(up=(-1, 0, -3), free=(-2, -6), hand=(-1, 0), arm=(-6, 0)),
        dict(go=lunge(v, -2), up=(-2, 1, -9), over=True, free=(cocked[0], cocked[1] + 3), hand=(-1, 1), arm=(-14, 0), head=(0, 0, 4), step=(1, 0, 0, 0), hem=2, tail=-6),
        dict(go=lunge(v, -2), up=(-2, 1, -10), over=True, free=cocked, hand=(-1, 1), arm=(-16, 0), head=(0, 0, 4), step=(1, -1, 0, 0), hem=2, tail=-8),
        dict(go=lunge(v, 6), up=(2, 2, 11), over=True, free=(reach, -12 + y), hand=(-3, 1), arm=(-24, 0), step=(3, 1, -5, 0), head=(1, 0, -5), hem=-5, tail=9),
        dict(go=lunge(v, 6), up=(2, 2, 10), over=True, free=(reach + 1, -11 + y), hand=(-3, 1), arm=(-22, 0), step=(3, 1, -5, 0), head=(1, 0, -4), hem=-4, tail=6),
        dict(go=lunge(v, 2), up=(1, 1, 3), free=(reach * .4, -3), hand=(-1, 0), arm=(-8, 0), step=(1, 0, -2, 0), hem=-2, tail=2),
    ]


def bite(name, v, near):
    """All jaws: crouch, spring and snap."""
    return [
        dict(up=(-1, 2, -3), head=(-1, 1, 3), hand=(-1, 1), arm=(-10, 0), free=(-1, 1), tail=-5),
        dict(go=lunge(v, -4), up=(-3, 5, -8), head=(-2, 2, 8), hand=(-3, 1), arm=(-25, 0), free=(-3, 1), step=(1, 0, -2, 0), tail=-14),
        dict(go=lunge(v, 3, -7), up=(1, 0, 6), head=(2, -2, -14), hand=(-3, -4), arm=(-32, 0), free=(4, -9), step=(4, -2, -5, 1), tail=-4),
        dict(go=lunge(v, 13), up=(4, 4, 17), head=(6, 3, 8), hand=(-3, -2), arm=(-40, 0), free=(5, -5), step=(3, 1, -8, -1), tail=16),
        dict(go=lunge(v, 12), up=(3, 4, 15), head=(5, 3, 2), hand=(-3, -1), arm=(-34, 0), free=(4, -4), step=(3, 1, -8, -1), tail=10),
        dict(go=lunge(v, 5), up=(1, 2, 5), head=(1, 1, 0), hand=(-1, 0), arm=(-12, 0), free=(1, -1), step=(1, 0, -3, 0), tail=3),
    ]


def spit(name, v, near):
    """Rears back like a cobra, then whips the head forwards."""
    return [
        dict(up=(-2, 0, -5), head=(-1, 0, -2), tail=5),
        dict(up=(-4, -2, -13), head=(-3, -1, -8), hand=(-1, 1), free=(-1, 1), hem=1, tail=11),
        dict(up=(-5, -3, -15), head=(-4, -1, -11), hand=(-1, 1), free=(-2, 1), hem=1, tail=13),
        dict(up=(6, 2, 17), head=(6, 1, 6), hand=(-3, 0), arm=(-15, 0), free=(-4, -2), hem=-1, tail=-10),
        dict(up=(5, 2, 14), head=(4, 1, 4), hand=(-2, 0), arm=(-12, 0), free=(-3, -1), hem=-1, tail=-6),
        dict(up=(2, 1, 5), head=(1, 0, 1), arm=(-4, 0), tail=-2),
    ]


def raise_up(name, v, near, high=1.0):
    """Weapon lifted to the sky while the power gathers, let go on the fourth frame."""
    h = high
    return [
        dict(up=(0, 1, 2), hand=(0, 2), free=(1, -1), head=(0, 1, 2), cape=1),
        dict(up=(0, 2, 3), hand=(0, 3), free=(3, -7), head=(0, 1, 4), cape=2, hem=1, tail=5),
        dict(up=(0, -1, -3), hand=(0, -7 * h), arm=(-4, 0), free=(4, -15), head=(0, -1, -5), cape=5, hem=2, tail=9),
        dict(go=(0, -3, 0), up=(0, -2, -5), hand=(1, -13 * h), arm=(-6, 0), free=(3, -21), head=(-1, -1, -8), step=(0, 1.5, 0, 1.5), cape=11, hem=4, tail=16),
        dict(go=(0, -2, 0), up=(0, -2, -4), hand=(1, -12 * h), arm=(-5, 0), free=(3, -20), head=(-1, -1, -7), step=(0, 1, 0, 1), cape=8, hem=3, tail=12),
        dict(up=(0, 0, -1), hand=(0, -4 * h), arm=(-2, 0), free=(1, -7), head=(0, 0, -2), cape=3, hem=1, tail=5),
    ]


def pluck(name, v, near):
    """Hair Clone: pull a hair from the head, then blow it forwards."""
    reach = 14 if near == (v == "b") else 8
    return [
        dict(up=(0, 0, -2), free=(1, -10), head=(0, 0, 3), tail=4),
        dict(up=(-1, 1, -5), over=True, free=(2, -27), head=(0, 0, 7), tail=9),
        dict(up=(-2, 0, -8), over=True, free=(1, -33), head=(-1, -1, -5), tail=13, cape=2),
        dict(go=lunge(v, 2), up=(2, 1, 8), over=True, free=(reach, -18), head=(3, 1, 5), tail=-6, cape=5, step=(1, 0, -2, 0)),
        dict(go=lunge(v, 2), up=(2, 1, 8), over=True, free=(reach + 1, -17), head=(3, 1, 4), tail=-9, cape=4, step=(1, 0, -2, 0)),
        dict(up=(1, 0, 3), free=(3, -7), head=(1, 0, 1), tail=-3, cape=1),
    ]


def boast(name, v, near):
    """Pigsy fills his belly, then bellows."""
    return [
        dict(up=(0, 1, 2), head=(0, 1, 4), free=(1, -2)),
        dict(up=(-1, 0, -5), big=(1.05, 1.0), head=(-1, 0, -6), hand=(-1, -2), free=(3, -4), step=(1, 0, -1, 0)),
        dict(up=(-2, -1, -9), big=(1.1, 1.03), head=(-2, -1, -10), hand=(-2, -5), free=(5, -7), step=(2, 0, -2, 0)),
        dict(go=lunge(v, 2), up=(2, 1, 8), big=(1.06, .98), head=(3, 1, 4), hand=(2, 2), arm=(6, 0), free=(-6, -5), step=(3, 0, -3, 0)),
        dict(go=lunge(v, 2, -1), up=(2, 1, 7), big=(1.05, .99), head=(3, 0, -1), hand=(2, 2), arm=(6, 0), free=(-7, -6), step=(3, 0, -3, 0)),
        dict(up=(1, 1, 3), head=(1, 0, 1), free=(-3, -2), step=(1, 0, -1, 0)),
    ]


def roar(name, v, near):
    """The bear coils, then throws its arms wide and roars up the Black Wind."""
    return [
        dict(up=(1, 2, 5), head=(1, 2, 6), cape=1),
        dict(up=(2, 5, 11), head=(2, 3, 10), hand=(-2, 1), free=(4, -2), cape=3, step=(1, 0, -1, 0)),
        dict(up=(2, 5, 12), head=(2, 3, 11), hand=(-2, 1), free=(4, -2), cape=4, step=(1, 0, -1, 0)),
        dict(go=(0, -2, 0), up=(-1, -2, -10), head=(-2, -2, -13), hand=(3, -10), arm=(16, 0), free=(-7, -13), cape=15, step=(3, 1, -3, 1)),
        dict(go=(1, -1, 0), up=(-1, -2, -9), head=(-1, -2, -10), hand=(3, -9), arm=(15, 0), free=(-7, -12), cape=11, step=(3, 1, -3, 1)),
        dict(up=(0, 0, -3), head=(0, 0, -3), hand=(1, -3), arm=(5, 0), free=(-2, -4), cape=5, step=(1, 0, -1, 0)),
    ]


def coil(name, v, near):
    """The Scholar draws a coil in the air with the brush."""
    return [
        dict(up=(-1, 0, -3), hand=(0, -4), arm=(-10, 0), free=(1, -2), tail=5),
        dict(up=(-2, 0, -7), hand=(-2, -9), arm=(-34, 0), free=(3, -7), head=(-1, 0, 3), hem=2, tail=11),
        dict(up=(0, -2, 0), hand=(1, -13), arm=(8, 0), free=(3, -10), head=(0, -1, -3), hem=1, tail=15, smear=42),
        dict(go=lunge(v, 3), up=(2, 1, 9), hand=(5, -5), arm=(48 if v == "f" else 34, 0), free=(-4, -5), head=(2, 0, -3), step=(2, 0, -3, 0), hem=-4, tail=-10, smear=40),
        dict(go=lunge(v, 3), up=(1, 1, 6), hand=(3, -8), arm=(22, 0), free=(-3, -5), head=(1, 0, -2), step=(2, 0, -3, 0), hem=-3, tail=-6),
        dict(up=(0, 0, 2), hand=(1, -3), arm=(6, 0), free=(-1, -2), step=(1, 0, -1, 0), hem=-1, tail=-2),
    ]


def hurt(name, v, near):
    k = .7 if name in HEAVY else 1
    out = []
    for x, deg, hd, arms in ((-3, -9, 8, 5), (-7, -17, 13, 9), (-7, -15, 9, 8), (-5, -10, 4, 5), (-3, -5, 1, 2), (0, -1, 0, 0)):
        out.append(dict(go=lunge(v, x * k), up=(-1 if x else 0, 1 if x else 0, deg * k), head=(1 if x else 0, 0, -hd * k if x < -5 else hd * k * .5),
                        hand=(arms * .5, -arms * .6), arm=(-arms * 1.6, 0), free=(arms, -arms), step=(-x * .4, 0, x * .3, 0),
                        cape=-arms * .6, tail=-arms * 1.6, hem=arms * .5))
    return out


def defeat(name, v, near):
    """Staggers, buckles and falls onto the back. The last frame is held."""
    up = 1 if v == "f" else -1
    fall = dict(mid=(41, 74))
    drop = -13 if (v == "f") != near or (v == "b" and near) else 5  # the weapon ends up on the ground beside the body
    return [
        dict(go=lunge(v, -3), up=(-1, 1, -12), head=(0, 0, -9), hand=(3, -5), arm=(-10, 0), free=(6, -7), step=(2, 0, -1, 0), cape=-3, tail=-9),
        dict(go=lunge(v, -2), up=(1, 8, 12), head=(1, 2, 13), hand=(2, 3), arm=(6, 0), free=(4, 3), step=(3, 0, -3, 0), cape=2, tail=-4),
        dict(go=(-1, 1, -20), up=(-1, 6, -8), head=(0, 1, -8), hand=(3, 0), arm=(14, 0), free=(5, -8), step=(3, -1, 0, 0), cape=-3, tail=-10, **fall),
        dict(go=(11, 1, -52), up=(0, 2, -8), head=(0, 0, -9), hand=(5, -6), arm=(12, 0), free=(8, -11), step=(3, 0, -1, 0), cape=-3, tail=-10, **fall),
        dict(go=(24, 1 - 3 * up, -84), up=(0, 1, 0), head=(0, 0, -4), hand=(drop * .7, -3), arm=(3, 0), free=(5, -7), step=(1, 0, -1, 0), cape=2, tail=5, **fall),
        dict(go=(24, 2 - 3 * up, -82), up=(0, 1, 0), head=(0, 0, 2), hand=(drop, 0), arm=(0, 0), free=(2, -1), step=(0, 0, 0, 0), cape=0, tail=0, **fall),
    ]


ROUND = ["down_right", "down_left", "up_left", "up_right"]  # turning clockwise, seen from above
POINTS = {"down_right": 40, "down_left": 140, "up_left": 220, "up_right": 320}


def spin(name, v, near):
    """Staff Sweep: the staff held level while he turns all the way round."""
    here = next(k for k, look in cast.VIEWS.items() if look == (v, near))
    turned = [ROUND[(ROUND.index(here) + i) % 4] for i in range(5)]
    a = POINTS[here]
    wide = dict(up=(0, 1, 0), free=(3, -7), cape=12, tail=18, step=(2, 0, -3, 0))
    level = lambda view, start, end: dict(wide, view=view, flat=end, arm=(0, 13), hand=(0, -1), whirl=(start, end))
    return [
        dict(up=(-1, 2, -5), hand=(-1, -2), arm=(-22, 0), free=(3, -3), tail=-8, step=(1, 0, -1, 0)),
        dict(up=(-2, 4, -9), flat=a - 60, arm=(0, 10), hand=(0, 0), free=(4, -4), tail=-14, cape=-3, step=(2, 0, -2, 0)),
        level(turned[1], a - 20, a + 90),
        level(turned[2], a + 60, a + 200),
        level(turned[3], a + 160, a + 290),
        dict(up=(1, 2, 6), hand=(1, -1), arm=(30, 0), free=(-2, -2), cape=8, tail=12, step=(2, 0, -2, 0)),
    ]


def tuck(name, v, near):
    """Cloud Somersault: spring, two frames of tumbling, and a landing on the fifth."""
    ball = dict(mid=(41, 52), up=(0, 8, 14), head=(0, 4, 16), step=(4, -9, 3, -10), hand=(-3, 1), free=(4, 1), arm=(12, 0))
    if near == (v == "f"):
        ball["hand"] = (2, 0)
    return [
        dict(up=(0, 7, 9), head=(1, 2, 5), hand=(-1, 2), arm=(-14, 0), free=(-3, 2), step=(2, 0, -2, 0), tail=-10),
        dict(go=(1, -8, 12), up=(0, -2, 5), head=(0, -1, -6), hand=(1, -6), free=(4, -14), step=(-3, 4, -5, 5), cape=8, tail=16),
        dict(ball, go=(0, -11, 125), cape=6, tail=20),
        dict(ball, go=(0, -11, 245), cape=8, tail=20),
        dict(go=(0, 0, 0), up=(1, 8, 16), head=(1, 2, 4), hand=(2, 0), arm=(28, 0), free=(-7, -9), step=(5, 1, -5, 0), cape=14, tail=20),
        dict(up=(0, 3, 6), head=(0, 1, 0), arm=(9, 0), free=(-2, -3), step=(2, 0, -2, 0), cape=5, tail=7),
    ]


def furrow(name, v, near):
    """Furrow the Earth: the same chop with everything behind it."""
    p = chop(name, v, near, 1.25)
    p[2]["go"] = lunge(v, 2, -11)
    p[2]["step"] = (4, 1, -4, 2)
    p[3]["up"] = (4, 8, 22)
    p[4]["up"] = (4, 8, 21)
    return p


def six_arms(name, v, near):
    """Three Heads, Six Arms: he hunches, bursts open, and strikes every way at once."""
    return [
        dict(up=(0, 4, 8), head=(0, 1, 6), hand=(-2, 1), arm=(-8, 0), free=(3, -1), step=(1, 0, -1, 0), tail=-6),
        dict(up=(0, 6, 11), head=(0, 2, 9), many=.25, hand=(-3, 1), arm=(-14, 0), free=(5, -3), step=(2, 0, -2, 0), tail=-12, cape=-3),
        dict(go=(0, -4, 0), up=(0, -1, -4), head=(0, -1, -6), many=.75, hand=(1, -7), arm=(-10, 0), free=(-2, -8), step=(3, 2, -3, 2), tail=12, cape=9),
        dict(go=(0, -2, 0), up=(0, 0, 0), head=(0, 0, 0), many=1, hand=(2, -4), arm=(18, 0), free=(-5, -5), step=(4, 1, -4, 1), tail=20, cape=14),
        dict(up=(0, 1, 2), many=1, hand=(2, -3), arm=(24, 0), free=(-5, -4), step=(4, 0, -4, 0), tail=14, cape=9),
        dict(up=(0, 1, 1), many=.55, hand=(1, -1), arm=(10, 0), free=(-2, -2), step=(2, 0, -2, 0), tail=6, cape=4),
    ]


def pray(name, v, near):
    """Mantra of Mercy: he rises off the ground with one palm raised."""
    far = near == (v == "f")
    palm = (-2, -10) if far else (13, -11)
    lift = (0, -1, -5, -8, -7, -3)
    out = []
    for i, k in enumerate((.3, .8, 1, 1, 1, .5)):
        out.append(dict(go=(0, lift[i], 0), up=(0, 0, (2, 3, 0, -2, -2, 0)[i]), head=(0, (1, 2, 1, -1, -1, 0)[i], (4, 7, 3, -5, -4, 0)[i]),
                        free=(palm[0] * k, palm[1] * k), over=i in (1, 2, 3, 4), hand=(0, (0, 0, -2, -4, -3, -1)[i]), hem=(0, 1, 3, 4, 2, 1)[i], cape=(0, 1, 4, 6, 4, 1)[i]))
    return out


def eat(name, v, near):
    """Feast: a steamed bun, gone in three bites."""
    far = near == (v == "f")
    start = (55, 59) if v == "f" and far else (26, 61) if v == "f" else (55, 61) if far else (24, 59)
    hidden = v == "b" and not far  # seen from behind, that arm passes in front of him
    mouth = (54, 41) if v == "f" else (59, 40)
    out = []
    for i, (k, bites) in enumerate(((.25, 0), (1, 0), (.75, 1), (1, 1), (.75, 2), (.2, 3))):
        x, y = (mouth[0] - start[0]) * k, (mouth[1] - start[1]) * k
        chew = i in (1, 3)
        p = dict(up=(0, 1 if chew else 0, 4 if chew else -2), head=(1 if chew else 0, 1 if chew else 0, 6 if chew else (-8 if i == 5 else -2)), free=(12 * k, -12 * k) if hidden else (x, y), over=not hidden,
                 big=(1.05, 1) if i == 5 else (1, 1))
        if bites < 3 and not (hidden and i == 0):
            p["food"] = (mouth[0] + 1, mouth[1] - 1, bites) if hidden else (start[0] + x + 1, start[1] + y - 4, bites)
        out.append(p)
    return out


def heave(name, v, near):
    """Tidal Wave: the staff scoops low, then hauls the river up and over."""
    e = 58 if v == "f" else 44
    out = (14, -10) if (v == "f") == near else (7, -9)
    return [
        dict(up=(1, 2, 6), hand=(0, 3), arm=(-14, 0), free=(2, 1), hem=1),
        dict(go=lunge(v, -3), up=(-1, 5, -12), hand=(-4, 4), arm=(-42, 0), free=(5, 1), head=(0, 1, 6), step=(3, 0, -2, 0), hem=3, cape=-3),
        dict(go=(0, -5, 0), up=(0, -2, -6), hand=(0, -14), arm=(-8, 0), free=(5, -20), head=(0, -1, -8), step=(1, 2, -1, 2), hem=4, cape=5, smear=34),
        dict(go=lunge(v, 6), up=(3, 3, 14), hand=out, arm=(e, 0), free=(-6, -7), head=(1, 1, -7), step=(4, 1, -6, 0), hem=-7, cape=10, smear=62),
        dict(go=lunge(v, 6), up=(3, 3, 12), hand=out, arm=(e + 3, 0), free=(-6, -6), head=(1, 1, -5), step=(4, 1, -6, 0), hem=-5, cape=6),
        dict(go=lunge(v, 2), up=(1, 1, 4), hand=(3, -3), arm=(e * .4, 0), free=(-2, -2), step=(1, 0, -2, 0), hem=-2, cape=2),
    ]


def hurl(name, v, near):
    """Thrown Staff: a full overarm throw. The staff is gone for two frames, then smacks back into his hand."""
    swing = chop(name, v, near)
    for p in swing[3:5]:
        p.pop("smear", None)
        p["empty"] = True
    swing[5].update(hand=(1, -8), arm=(-20, 0), up=(-1, 0, -5))
    return swing


def point_out(name, v, near):
    """Fixing Spell: two fingers snap out and stay there."""
    p = throw(name, v, near)
    p[4] = dict(p[3])
    return p


def knock(name, v, near):
    """Golden Bell: the staff is lifted, then rapped on the ground."""
    return [
        dict(up=(0, 1, 2), hand=(0, -2), hem=1),
        dict(go=(0, -1, 0), up=(0, -2, -3), hand=(0, -9), head=(0, -1, -4), free=(-1, -4), hem=2),
        dict(go=(0, -3, 0), up=(0, -3, -5), hand=(0, -14), head=(0, -1, -6), free=(-2, -7), hem=3, cape=4),
        dict(up=(0, 4, 6), hand=(0, 2), head=(0, 2, 7), free=(1, 2), hem=-4, cape=-4, big=(1.04, .96)),
        dict(up=(0, 3, 4), hand=(0, 2), head=(0, 1, 5), free=(1, 1), hem=-2, cape=-2),
        dict(up=(0, 1, 1), hand=(0, 1), head=(0, 0, 2)),
    ]


def ram(name, v, near):
    """Shoulder Barge: he sinks back, then throws his whole weight forward."""
    return [
        dict(go=lunge(v, -3), up=(-1, 3, -8), hand=(-2, 0), arm=(-6, 0), step=(2, 0, -2, 0)),
        dict(go=lunge(v, -7), up=(-2, 7, -14), hand=(-4, 2), arm=(-12, 0), free=(-3, 3), head=(0, 2, 10), step=(3, 0, -3, 0), big=(1.06, .94)),
        dict(go=lunge(v, 6, -4, 6), up=(3, 2, 16), hand=(-6, 3), arm=(-24, 0), free=(-6, 1), head=(1, 3, 6), step=(5, 3, -6, 2), cape=10),
        dict(go=lunge(v, 15, 0, 8), up=(5, 4, 24), hand=(-7, 4), arm=(-30, 0), free=(-7, 2), head=(2, 4, 4), step=(6, 0, -8, -1), cape=14, big=(1.06, .96)),
        dict(go=lunge(v, 12), up=(4, 4, 18), hand=(-5, 3), arm=(-20, 0), free=(-5, 1), head=(1, 3, 2), step=(5, 0, -6, 0), cape=8),
        dict(go=lunge(v, 5), up=(1, 1, 6), hand=(-2, 1), arm=(-7, 0), step=(2, 0, -2, 0), cape=2),
    ]


def stomp(name, v, near):
    """Mudslide: one foot goes up high, and comes down hard."""
    return [
        dict(up=(0, 2, 4), step=(1, 0, -1, 0), hand=(0, 1)),
        dict(go=(0, -2, 0), up=(-1, -1, -8), hand=(1, -5), arm=(-6, 0), free=(-3, -8), head=(0, -1, -4), step=(-1, 0, 5, -7)),
        dict(go=(0, -7, 0), up=(-2, -2, -12), hand=(2, -9), arm=(-9, 0), free=(-5, -13), head=(0, -1, -8), step=(-1, 3, 7, -11)),
        dict(go=(0, 1, 0), up=(1, 8, 10), hand=(3, 5), arm=(8, 0), free=(-6, 4), head=(0, 3, 8), step=(5, 0, -5, 0), big=(1.12, .9)),
        dict(up=(1, 6, 7), hand=(2, 4), arm=(6, 0), free=(-5, 3), head=(0, 2, 5), step=(5, 0, -5, 0), big=(1.05, .96)),
        dict(up=(0, 2, 2), hand=(1, 1), free=(-2, 1), step=(2, 0, -2, 0)),
    ]


def soar(name, v, near):
    """Dragon Leap: he springs, arches through the air, and lands low."""
    return [
        dict(up=(0, 7, 12), hand=(0, 4), arm=(-10, 0), free=(3, 4), step=(2, 0, -2, 0), big=(1.05, .92), hem=2),
        dict(go=(0, -3, -10), up=(0, -4, -6), hand=(1, -10), arm=(-14, 0), free=(-3, -12), head=(0, -1, -8), step=(-1, -4, 2, -5), hem=8, cape=14, big=(.95, 1.08)),
        dict(go=(0, -3, 14), up=(1, -2, 8), hand=(3, -8), arm=(16, 0), free=(-8, -6), head=(1, 0, -10), step=(-3, 3, -6, 4), hem=10, cape=18),
        dict(go=(0, -1, 26), up=(2, 0, 12), hand=(4, -4), arm=(28, 0), free=(-8, -4), head=(1, 0, -12), step=(-2, 4, -5, 5), hem=10, cape=18),
        dict(up=(1, 8, 12), hand=(3, 5), arm=(14, 0), free=(-6, 2), head=(0, 2, 6), step=(5, 0, -5, 0), hem=-6, cape=8, big=(1.08, .9)),
        dict(up=(0, 3, 4), hand=(1, 2), arm=(4, 0), free=(-2, 1), step=(2, 0, -2, 0), hem=-2, cape=2),
    ]


def invoke(name, v, near):
    """A heavenly favour: the hero gathers, lifts off, and holds the weapon up to Heaven until it answers."""
    far = near == (v == "f")
    palm = (4, -22) if far else (-5, -20)
    return [
        dict(up=(0, 3, 5), hand=(0, 2), head=(0, 1, 7), free=(1, 2), hem=1, cape=-2, tail=-5),
        dict(go=(0, -2, 0), up=(0, 0, 0), hand=(0, -6), head=(0, 0, 0), free=(palm[0] * .4, palm[1] * .4), hem=3, cape=5, tail=6),
        dict(go=(0, -4, 0), up=(0, -2, -4), hand=(1, -10), head=(0, -1, -9), free=palm, over=True, hem=5, cape=10, tail=14),
        dict(go=(0, -6, 0), up=(0, -2, -6), hand=(1, -12), head=(0, -2, -13), free=palm, over=True, hem=7, cape=15, tail=20, big=(1.02, 1.01)),
        dict(go=(0, -5, 0), up=(0, -2, -6), hand=(1, -11), head=(0, -2, -13), free=palm, over=True, hem=6, cape=13, tail=17),
        dict(go=(0, -3, 0), up=(0, 0, -2), hand=(0, -6), head=(0, 0, -5), free=(palm[0] * .4, palm[1] * .4), hem=3, cape=6, tail=8),
    ]


# Which motion each character uses for the attack and ability rows, and any extra moves of their own.
MOTION = {
    "monkey_king": dict(attack=chop, ability=pluck, sweep=spin, somersault=tuck, sixarms=six_arms, skythrow=hurl, fixing=point_out, thunder=invoke),
    "tripitaka": dict(attack=point, ability=raise_up, mantra=pray, bell=knock, mercy=invoke),
    "pigsy": dict(attack=chop, ability=boast, charge=furrow, feast=eat, barge=ram, stamp=stomp, march=invoke),
    "white_dragon_horse": dict(attack=point, ability=raise_up, current=coil, tidalwave=heave, dragonleap=soar, mist=pray, flood=invoke),
    "sandy": dict(attack=chop, ability=raise_up, skullstorm=throw, whirlpool=heave, chant=boast, curtain=invoke),
    "wolf_demon": dict(attack=bite, ability=raise_up),
    "snake_demon": dict(attack=spit, ability=raise_up),
    "grey_wolf_taoist": dict(attack=throw, ability=raise_up),
    "white_snake_scholar": dict(attack=slash, ability=coil),
    "black_wind_demon": dict(attack=thrust, ability=roar),
    "weasel_scout": dict(attack=throw, ability=raise_up),
    "tiger_soldier": dict(attack=slash, ability=raise_up),
    "tiger_vanguard": dict(attack=slash, ability=boast),
    "yellow_wind_demon": dict(attack=thrust, ability=roar),
    "lingji": dict(attack=point, ability=raise_up),
}


def extras(name):
    return [k for k in MOTION[name] if k not in ("attack", "ability")]


def poses(name, view, row):
    v, near = cast.VIEWS[view]
    motion = MOTION[name].get(row) or {"idle": idle, "move": walk, "hurt": hurt, "defeat": defeat}[row]
    return motion(name, v, near)


def strip(name, view, rows):
    """A sheet with one row of six frames for each of rows."""
    (w, h), _ = frame(name)
    sheet = Image.new("RGBA", (w * FRAMES, h * len(rows)))
    for y, row in enumerate(rows):
        for x, pose in enumerate(poses(name, view, row)):
            sheet.paste(draw(name, view, pose), (x * w, y * h))
    return sheet
