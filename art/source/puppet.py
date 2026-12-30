"""Turns one painted pixel art picture into a character with four directions and every move.

The picture is cut into parts (head, arms, staff, legs, skirt, cape), each part is turned and stretched by the same
poses that move the drawn characters (animate.py), and the result is made into pixels again. The back is painted
here, since the picture only shows the front. Places are in the picture's own pixels.
"""
import functools
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import animate
import cast

HERE = Path(__file__).parent
PICTURED = {"monkey_king", "pigsy"}  # characters made from a picture instead of drawn in cast.py
FINE = 4  # working pixels to each finished one
SCALE = 0.66  # how large a finished pixel is on the map, next to the drawn characters' pixels
COLOURS = 72


def room(half, height, foot):
    """A frame and its anchor, given in the size they need at 0.66."""
    k = 0.66 / SCALE
    x, y = math.ceil(half * k), math.ceil(foot * k)
    return (x * 2, y + math.ceil((height - foot) * k)), (x, y)


FRAME, ANCHOR = room(176, 288, 226)
STILL, STILL_ANCHOR = room(100, 208, 192)
LINE = (12, 8, 18)
FUR, FUR_DARK = (164, 84, 18), (92, 38, 20)
STEEL = [(214, 220, 226), (196, 202, 210), (146, 152, 164), (92, 96, 112), (56, 60, 74)]
GOLD = [(255, 214, 72), (232, 164, 36), (184, 112, 24), (120, 66, 14), (255, 240, 170)]


def moved(points, x, y):
    return [moved(p, x, y) if isinstance(p, list) else (p[0] + x, p[1] + y) for p in points]


# unit: picture pixels to one unit of a pose. tip: where the hand of the weapon arm is in the picture. grip: where it
# holds the weapon. palm: the empty hand. cut: the parts, as outlines. under: what shows where one part moves off another.
MONKEY = SimpleNamespace(
    unit=6.19, bigger=1.16, stride=1.25, reach=340,
    foot=(240, 664), hip=(240, 432), neck=(246, 262), waist=(240, 425),
    grip=(87, 381), tip=(87, 381), shoulder=(158, 330), palm=(371, 462), shoulder2=(332, 325),
    dark=(27, 5, 24), under=(100, 8, 24), legs=566,
    collar=[(204, 250), (286, 250), (276, 282), (240, 292), (212, 280)],
    cut={
        "head": [(188, 144), (300, 144), (300, 205), (287, 235), (285, 250), (277, 264), (262, 272), (240, 280), (214, 262), (200, 244), (186, 226)],
        "pad1": [(149, 280), (180, 281), (191, 292), (189, 318), (157, 357), (112, 345), (130, 312)],
        "pad2": [(291, 292), (302, 281), (338, 277), (382, 345), (340, 359), (308, 336), (291, 318)],
        "arm1": [(99, 356), (125, 352), (150, 345), (174, 336), (176, 372), (142, 402), (99, 407)],
        "hand1": [(66, 358), (104, 358), (106, 402), (66, 402)],
        "arm2": [(308, 334), (366, 356), (384, 395), (384, 450), (352, 448), (336, 420), (308, 372)],
        "hand2": [(350, 447), (386, 445), (390, 480), (366, 493), (350, 486)],
        "torso": [(148, 278), (172, 256), (202, 248), (288, 246), (338, 270), (339, 282), (304, 300), (306, 440), (176, 440), (176, 330), (186, 296), (152, 284)],
        "skirt": [[(176, 424), (204, 436), (200, 462), (164, 556), (154, 558), (116, 546)], [(198, 430), (278, 430), (278, 596), (262, 616), (240, 616), (212, 604), (198, 592)], [(274, 436), (306, 428), (360, 548), (352, 560), (312, 560), (274, 470)]],
        "leg1": [(158, 470), (204, 470), (206, 606), (192, 618), (192, 665), (114, 665), (114, 655), (144, 634), (146, 612), (126, 600), (124, 552)],
        "leg2": [(274, 470), (330, 470), (354, 552), (354, 602), (334, 612), (334, 636), (358, 655), (358, 665), (293, 665), (290, 625), (274, 606)],
    },
    cape=[(168, 268), (322, 268), (352, 372), (392, 470), (440, 532), (453, 560), (450, 580), (436, 596), (410, 607), (408, 560), (356, 557), (240, 562), (120, 546), (68, 560), (64, 601), (46, 588), (32, 556), (38, 528), (70, 482), (112, 408), (140, 330)],
    back=dict(top=262, hem=592, centre=243, wide=80, spread=96, collar=(92, 23, 268)),
    cloth=[(62, 5, 24), (100, 8, 24), (140, 14, 26), (176, 24, 26), (206, 40, 34)],
)
P = (60, 80)  # the picture has this much added on the left and above, for the rake
PIG = SimpleNamespace(
    unit=6.7, bigger=1.0, stride=.95, reach=400,
    foot=(301, 700), hip=(301, 550), neck=(300, 350), waist=(301, 536),
    grip=(92, 520), tip=(150, 545), shoulder=(155, 430), palm=(474, 556), shoulder2=(460, 420),
    dark=(3, 8, 40), under=(2, 24, 78), legs=560 + P[1],
    gone=moved([(44, 440), (132, 440), (132, 508), (60, 508)], *P),  # the hand that hung down where the rake now is
    collar=moved([(150, 262), (350, 262), (340, 300), (165, 300)], *P),
    cut={k: moved(v, *P) for k, v in {
        "head": [(88, 165), (120, 148), (138, 122), (170, 120), (200, 104), (270, 104), (312, 124), (345, 126), (384, 165), (384, 186), (345, 199), (358, 215), (363, 240), (352, 266), (300, 293), (215, 297), (180, 289), (140, 262), (116, 238), (116, 199), (88, 188)],
        "pad1": [(104, 238), (122, 236), (152, 262), (154, 300), (160, 325), (128, 362), (90, 369), (30, 346), (30, 328), (72, 258)],
        "pad2": [(345, 262), (362, 238), (386, 255), (404, 300), (430, 328), (430, 346), (385, 343), (345, 312)],
        "arm1": [(48, 345), (128, 345), (129, 395), (116, 440), (120, 474), (60, 476), (46, 430)],
        "arm2": [(366, 330), (424, 340), (438, 385), (438, 460), (388, 460), (386, 420), (374, 392)],
        "hand2": [(386, 452), (440, 452), (440, 482), (426, 502), (392, 502)],
        "torso": [(145, 268), (355, 262), (352, 300), (380, 400), (374, 450), (372, 478), (118, 478), (114, 380), (128, 362), (160, 320)],
        "skirt": [[(120, 455), (210, 474), (212, 560), (150, 562), (94, 536), (92, 498)], [(205, 474), (342, 474), (336, 571), (214, 571)], [(334, 470), (376, 455), (388, 530), (382, 550), (334, 562)]],
        "leg1": [(98, 500), (216, 500), (219, 582), (201, 598), (201, 623), (120, 623), (118, 600), (98, 582)],
        "leg2": [(245, 500), (365, 500), (369, 582), (354, 592), (372, 600), (372, 623), (300, 623), (272, 616), (262, 600), (248, 575)],
    }.items()},
    cape=moved([(150, 280), (360, 280), (420, 360), (436, 500), (432, 588), (400, 568), (370, 560), (110, 570), (60, 566), (58, 594), (24, 568), (24, 480), (40, 350)], *P),
    back=dict(top=352, hem=668, centre=290, wide=128, spread=64, collar=(132, 26, 362)),
    cloth=[(2, 8, 40), (2, 22, 74), (4, 38, 104), (6, 60, 142), (26, 88, 176)],
)
WHO = {"monkey_king": MONKEY, "pigsy": PIG}


def inside(shape, points):
    m = Image.new("L", shape[::-1])
    for poly in points if isinstance(points[0], list) else [points]:
        ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    return np.array(m) > 0


def staff_mask(shape):
    """The Monkey King's staff, which leans a little in his picture."""
    y, x = np.mgrid[:shape[0], :shape[1]]
    middle = 74 + (y - 50) * 0.0475
    wide = np.where(y < 201, 18.5, np.where(y < 224, 10.5, np.where(y < 640, 9.5, 12)))
    return (abs(x - middle) < wide) & (y > 33) & (y < 669)


@functools.lru_cache(None)
def parts(name):
    """The pieces of the picture, as { part: colour picture with see-through edges }, for the front and the back."""
    a = np.array(Image.open(HERE / "pictures" / f"{name}.png").convert("RGB")).astype(int)
    shape = a.shape[:2]
    pale = abs(a - a[4, 4]).max(2) < 10
    # The plain ground is what can be reached from the edge, so pale spots on the armour stay.
    label, _ = ndimage.label(pale)
    edge = np.unique(np.r_[label[0], label[-1], label[:, 0], label[:, -1]])
    big = np.flatnonzero(np.bincount(label.ravel()) > 50)
    solid = ~np.isin(label, [v for v in {*edge, *big} if v])
    solid &= ~((a.mean(2) > 120) & (np.ptp(a, axis=2) < 16) & ndimage.binary_dilation(~solid, iterations=2))
    out, me = {}, WHO[name]

    def piece(key, mask, colours=a):
        out[key] = np.dstack([colours, (mask & solid) * 255]).astype(np.uint8)

    for key, points in me.cut.items():
        piece(key, inside(shape, points))
    if name == "pigsy":
        staff = np.zeros(shape, bool)
        out["staff"], out["hand1"] = rake(shape), fist(shape)
    else:
        staff = staff_mask(shape)
        whole = a.copy()
        whole[356:408, :] = a[300:352, :]  # the staff behind the hand
        whole[356:408, 1:] = whole[356:408, :-1]
        out["staff"] = np.dstack([whole, (staff & (solid | (abs(np.mgrid[:shape[0], :shape[1]][0] - 382) < 26))) * 255]).astype(np.uint8)
    # Behind the head the scarf goes on, and behind the skirt the legs do.
    t = out["torso"]
    under = inside(shape, me.collar) & inside(shape, me.cut["head"])
    t[under] = (*me.under, 255)
    for leg in ("leg1", "leg2"):
        p = out[leg]
        hole = inside(shape, me.cut[leg]) & inside(shape, me.cut["skirt"]) & (np.mgrid[:shape[0], :shape[1]][0] < me.legs)
        p[hole] = (*(me.under if name == "monkey_king" else (24, 22, 34)), 255)
    others = staff | inside(shape, me.gone) if hasattr(me, "gone") else staff.copy()
    for key in me.cut:
        others |= inside(shape, me.cut[key])
    m = inside(shape, me.cape)
    cape = np.dstack([np.where((others | ~solid)[..., None], me.dark, a), m * 255]).astype(np.uint8)
    rim = m & ~ndimage.binary_erosion(m, iterations=4)
    cape[rim & others] = (*me.under, 255)
    out["cape"] = cape
    out.update(back(name, out, shape))
    return {k: shrink(v, me) for k, v in out.items()}


def rake(shape):
    """Pigsy's nine-toothed rake, upright: a steel head with gold ends on a dark red pole."""
    im = Image.new("RGBA", shape[::-1])
    d = ImageDraw.Draw(im)
    x, line = PIG.grip[0], (*LINE, 255)

    def bar(x0, y0, x1, y1, tones):
        d.rectangle((x0 - 5, y0 - 5, x1 + 5, y1 + 5), fill=line)
        n = len(tones)
        for k, tone in enumerate(tones):
            a, b = k / n, (k + 1) / n
            wide = x1 - x0 > y1 - y0
            d.rectangle((x0, y0 + (y1 - y0) * a, x1, y0 + (y1 - y0) * b) if wide else (x0 + (x1 - x0) * a, y0, x0 + (x1 - x0) * b, y1), fill=(*tone, 255))

    bar(x - 6, 130, x + 6, 690, [(150, 62, 40), (108, 36, 30), (66, 18, 24)])
    for y in (420, 455, 575, 610):
        bar(x - 8, y, x + 8, y + 7, [GOLD[1]])
    teeth = 9 if 18 / PIG.unit / SCALE > 1.6 else 7  # each needs a dark pixel beside it
    for k in range(teeth):
        q = x - 72 + 144 / (teeth - 1) * k
        d.polygon([(q - 8, 142), (q + 8, 142), (q + 6, 188), (q, 206), (q - 6, 188)], fill=line)
        d.polygon([(q - 4, 142), (q + 4, 142), (q + 2, 190), (q - 2, 190)], fill=(214, 220, 226, 255))
    bar(x - 78, 118, x + 78, 140, STEEL[1:4])
    for s in (-1, 1):
        bar(x + s * 78 - 7, 113, x + s * 78 + 7, 145, [GOLD[0], GOLD[1], GOLD[2]])
    bar(x - 13, 100, x + 13, 152, [GOLD[4], GOLD[0], GOLD[1], GOLD[2]])
    bar(x - 9, 684, x + 9, 695, [GOLD[1]])
    return np.array(im)


def fist(shape):
    """His hand round the pole, which hangs open in the picture."""
    im = Image.new("RGBA", shape[::-1])
    d = ImageDraw.Draw(im)
    x, y = PIG.grip
    d.rounded_rectangle((x - 29, y - 31, x + 31, y + 31), 15, fill=(*LINE, 255))
    d.rounded_rectangle((x - 24, y - 26, x + 26, y + 26), 11, fill=(192, 78, 100, 255))
    d.rounded_rectangle((x - 24, y - 26, x + 20, y + 16), 11, fill=(251, 158, 164, 255))
    for k in (-9, 6):
        d.rectangle((x - 24, y + k, x + 12, y + k + 3), fill=(150, 48, 78, 255))
    return np.array(im)


def back(name, front, shape):
    """The same character from behind: the cape over the body, and no face."""
    me = WHO[name]
    y, x = np.mgrid[:shape[0], :shape[1]].astype(float)
    out = {}
    head = front["head"].copy()
    m = head[..., 3] > 0
    if name == "monkey_king":
        ear = inside(shape, [(192, 206), (214, 206), (214, 240), (196, 236)])
        lit = 1 - np.hypot((x - 222) / 74, (y - 176) / 92)
        strand = np.sin(x * .55 + np.sin(y * .11) * 1.4 + (x - 246) * (y - 150) * .0022)
        tone = lit * 2.6 + strand * .42
        hair = np.zeros((*shape, 3))
        for low, colour in ((-9, (64, 26, 20)), (.15, FUR_DARK), (.75, (130, 62, 20)), (1.35, FUR), (2.35, (210, 132, 44))):
            hair[tone > low] = colour
        skull = m & ~ear
        head[skull, :3] = hair[skull]
        band = skull & (abs(y - (196 + ((x - 244) / 56) ** 2 * 10)) < 7)
        head[band, :3] = np.where((np.sin(x * .09) > .2)[..., None], (240, 190, 70), (176, 108, 24))[band]
        head[skull & (abs(abs(y - (196 + ((x - 244) / 56) ** 2 * 10)) - 8) < 2.2), :3] = LINE
        rim = m & ~ndimage.binary_erosion(m, iterations=4)
        head[rim, :3] = LINE
    else:
        ears = inside(shape, [moved([(80, 100), (166, 118), (170, 188), (146, 199), (80, 199)], *P), moved([(318, 118), (392, 118), (392, 200), (340, 198), (326, 188)], *P)])
        skin = m & ~ears
        light = 1.25 - np.hypot((x - 282) / 150, (y - 245) / 120)
        for low, colour in ((-9, (150, 50, 80)), (.12, (194, 80, 102)), (.42, (250, 160, 166))):
            head[skin & (light > low), :3] = colour
        for k, w in ((322, 74), (342, 58)):  # folds at the back of the neck
            fold = skin & (abs(y - k + ((x - 298) / w) ** 2 * 9) < 3) & (abs(x - 298) < w)
            head[fold, :3] = (150, 50, 80)
        head[m & ~ndimage.binary_erosion(m, iterations=5), :3] = LINE
    out["head_back"] = head
    # The cape hangs from the shoulders and spreads towards the hem, in folds.
    b = SimpleNamespace(**me.back)
    centre, t = b.centre, np.clip((y - b.top) / (b.hem - b.top), 0, 1)
    wide = b.wide + b.spread * t ** 1.25
    hem = b.hem + 12 * np.sin((x - centre) * .052) - ((x - centre) / 170) ** 2 * 10
    m = (abs(x - centre) < wide) & (y > b.top + abs(x - centre) * .12) & (y < hem)
    f = (x - centre) / wide
    fold = np.sin(f * 11 + .7) + .45 * np.sin(f * 23 + 2 + t * 1.5)
    tone = fold * (.35 + .65 * t) - f * .55 - .35 * t + .55 * (t < .12)
    cape = np.zeros((*shape, 4), np.uint8)
    for low, colour in zip((-9, -.95, -.3, .25, .95), me.cloth):
        cape[m & (tone > low)] = (*colour, 255)
    for k in (-.62, -.2, .3, .7):  # creases that open towards the hem
        cape[m & (abs(f - k - .03 * np.sin(y * .02)) < .012 + .012 * t) & (y > b.top + 68 + 90 * abs(k))] = (*(np.array(me.cloth[0]) * .65).astype(int), 255)
    cape[m & ~ndimage.binary_erosion(m, iterations=4)] = (*LINE, 255)
    out["cape_back"] = cape
    collar = np.zeros((*shape, 4), np.uint8)
    q = ((x - centre) / b.collar[0]) ** 2 + ((y - b.collar[2]) / b.collar[1]) ** 2
    m = q < 1
    collar[m] = (*me.cloth[1], 255)
    collar[m & (np.sin(x * .12 + y * .16) - (y - b.collar[2]) * .05 > -.1)] = (*me.cloth[3], 255)
    collar[m & ~ndimage.binary_erosion(m, iterations=4)] = (*LINE, 255)
    out["collar_back"] = collar
    return out


def shrink(p, me):
    h, w = p.shape[:2]
    im = Image.fromarray(p)
    return im.resize((round(w * shrinking(me)), round(h * shrinking(me))), Image.NEAREST)


def shrinking(me):
    """Picture pixels to working pixels."""
    return FINE / (me.unit * SCALE)


def shift(x, y):
    return animate.move(x, y)




def stretch(root, tip, target):
    """Turns and lengthens a part so that it still starts at root but its tip reaches target."""
    a, b = np.subtract(tip, root), np.subtract(target, root)
    la, lb = np.hypot(*a), max(np.hypot(*b), 1)
    ta, tb = math.atan2(a[1], a[0]), math.atan2(b[1], b[0])
    r = lambda t: np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]])  # noqa: E731
    m = shift(*root) @ r(tb) @ np.diag([min(max(lb / la, .55), 1.5), 1, 1]) @ r(-ta) @ shift(-root[0], -root[1])
    return m, math.degrees(tb - ta)


def canvas(size):
    return Image.new("RGBA", (size[0] * FINE, size[1] * FINE))


def draw(name, view, pose, size=FRAME, anchor=ANCHOR):
    view = pose.get("view", view)
    v = "f" if view.startswith("down") else "b"
    if view.endswith("left"):  # drawn facing right and then mirrored, so what is measured on the ground is mirrored first
        pose = {**pose, **({"flat": 180 - pose["flat"]} if "flat" in pose else {}), **({"whirl": tuple(180 - a for a in pose["whirl"])} if "whirl" in pose else {})}
    im = compose(name, v, pose, size, anchor)
    if view.endswith("left"):
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if size[0] != anchor[0] * 2:
            raise ValueError("the anchor has to be in the middle")
    return im


def compose(name, v, pose, size, anchor):
    """One frame facing right: from the front, or from behind with the staff on the far side of the picture."""
    P, me = parts(name), WHO[name]
    UNIT, SHRINK, HIP, NECK, WAIST = me.unit, shrinking(me), me.hip, me.neck, me.waist
    bigger = shift(*NECK) @ np.diag([me.bigger, me.bigger, 1]) @ shift(-NECK[0], -NECK[1])  # a larger head reads better from far away
    flip = v == "b"  # seen from behind, the body's left and right change places
    F = np.array(me.foot, float)
    side = -1 if flip else 1
    U = lambda x, y: (x * UNIT, y * UNIT)  # noqa: E731  a movement
    at = lambda p: (F[0] + (p[0] - F[0]) * side, p[1])  # noqa: E731
    im = canvas(size)
    mirror = np.array([[side, 0, F[0] * (1 - side)], [0, 1, 0], [0, 0, 1]], float)

    def put(key, m, facing=True, onto=None):
        """Lays a part down; facing: it is mirrored with the body when seen from behind."""
        full = shift(anchor[0] * FINE, anchor[1] * FINE) @ np.diag([SHRINK, SHRINK, 1]) @ shift(-F[0], -F[1]) @ m @ (mirror if facing else np.eye(3)) @ np.diag([1 / SHRINK, 1 / SHRINK, 1])
        inv = np.linalg.inv(full)
        layer = P[key].transform(im.size, Image.AFFINE, tuple(inv[:2].ravel()), Image.NEAREST)
        (onto or im).alpha_composite(layer)

    turn = animate.turn
    go, up = pose.get("go", (0, 0, 0)), pose.get("up", (0, 0, 0))
    big = pose.get("big", (1, 1))
    mid = pose.get("mid")
    pivot = (F[0], F[1] - 190) if mid else tuple(F)
    whole = shift(*U(*go[:2])) @ turn(go[2], *pivot) @ shift(*F) @ np.diag([big[0], big[1], 1.0]) @ shift(-F[0], -F[1])
    lean = shift(*U(*up[:2])) @ turn(up[2] * .8, *at(HIP))
    body = whole @ lean
    st = [c * UNIT * me.stride for c in pose.get("step", (0, 0, 0, 0))]
    hip = (lean @ (*at(HIP), 1))[:2] - at(HIP)
    between = animate.between
    leg = lambda q: whole @ between(HIP[1], F[1], hip, q)  # noqa: E731
    hem = pose.get("hem", 0) * UNIT
    drag = pose.get("cape", 0) * UNIT
    skirt = whole @ between(WAIST[1], F[1] - 54, hip, (hip[0] * .3 + hem, hip[1] * .5))
    cape = body @ between(me.back['top'] + 28, me.back['hem'], (0, 0), (-drag * 1.3, -abs(drag) * .5))
    hd = pose.get("head", (0, 0, 0))
    head = body @ shift(*U(*hd[:2])) @ turn(hd[2], *NECK) @ bigger
    hand, free = pose.get("hand", (0, 0)), pose.get("free", (0, 0))
    if "food" in pose and v == "f":  # his mouth is further from his hand than the drawn Pigsy's
        free = (free[1], free[1] * 1.3)
    grip, palm = np.array(at(me.grip)), np.array(at(me.palm))
    spin, slide = pose.get("arm", (0, 0))
    target = grip + U(*hand)
    held = body @ shift(*U(*hand)) @ turn(spin, *grip) @ shift(0, -slide * UNIT)
    if "flat" in pose:
        a = math.radians(pose["flat"])
        along = np.array([math.cos(a), .5 * math.sin(a)])
        across = np.array([-along[1], along[0]]) / np.hypot(*along)
        lay = np.eye(3)
        lay[:2, 0], lay[:2, 1] = across, -along
        held = body @ shift(*(grip + U(*hand))) @ lay @ shift(-grip[0], -grip[1] - slide * UNIT)

    def smear(degrees):
        layer = canvas(size)
        d = ImageDraw.Draw(layer)
        reach = me.reach
        for width, colour in ((1, (118, 104, 96, 255)), (.55, (236, 222, 186, 255))):
            outer, inner = [], []
            for i in range(25):
                t = i / 24
                m = held @ turn(-degrees * width * (1 - t), *grip)
                for r, q in ((reach, outer), (reach * (1 - .4 * t * width), inner)):
                    x, y, _ = m @ (grip[0], grip[1] - r, 1)
                    q.append((anchor[0] * FINE + (x - F[0]) * SHRINK, anchor[1] * FINE + (y - F[1]) * SHRINK))
            d.polygon(outer + inner[::-1], fill=colour)
        im.alpha_composite(layer)

    def whirl(start, end, front):
        layer = canvas(size)
        d = ImageDraw.Draw(layer)
        cx, cy, reach = anchor[0] * FINE, anchor[1] * FINE - 250 * SHRINK, 350 * SHRINK
        for width, colour in ((1, (118, 104, 96, 255)), (.5, (236, 222, 186, 255))):
            for i in range(40):
                a, b = (math.radians(end - (end - start) * width * (1 - j / 40)) for j in (i, i + 1.2))
                if (math.sin((a + b) / 2) > 0) != front:
                    continue
                r = reach * (1 - .26 * i / 40 * width)
                d.polygon([(cx + q * math.cos(k), cy + q * .5 * math.sin(k)) for q, k in ((reach, a), (reach, b), (r, b), (r, a))], fill=colour)
        im.alpha_composite(layer)

    def arm(which, tip, turned=0):
        sh, end = (me.shoulder, me.tip) if which == 1 else (me.shoulder2, me.palm)
        sh = at(sh)
        m, deg = stretch(sh, at(end), tip)
        put(f"arm{which}", body @ m)
        rest = at(me.grip if which == 1 else me.palm)
        put(f"hand{which}", body @ shift(*(np.array(tip) - rest)) @ turn(deg if which == 2 else turned, *rest))

    def weapon():
        if not pose.get("empty"):
            put("staff", held)

    def bun(bites):
        x, y, _ = body @ (*(palm + U(free[0] - 1, free[1] - 5)), 1)
        x, y, s = anchor[0] * FINE + (x - F[0]) * SHRINK, anchor[1] * FINE + (y - F[1]) * SHRINK, UNIT * SHRINK
        layer = canvas(size)
        d = ImageDraw.Draw(layer)
        for k, colour in ((6.4, LINE), (5.4, (222, 196, 150)), (4.6, (250, 240, 214))):
            o = (5.4 - k) * .6 if k < 6 else 0
            d.ellipse((x - (k + o) * s, y - (k + o) * s, x + (k - o) * s, y + (k - o) * s), fill=(*colour, 255))
        for i in range(bites):
            q = x - (4.6 - 3.4 * i) * s
            d.ellipse((q - 3 * s, y - 6 * s, q + 3 * s, y), fill=(0, 0, 0, 0))
        im.alpha_composite(layer)

    if "whirl" in pose:
        whirl(*pose["whirl"], False)
    many = pose.get("many", 0)
    if many:  # Three Heads, Six Arms
        for s, out, rise, deg in ((-1, 26, -22, -52), (1, 26, -22, 52), (-1, 30, 3, -96), (1, 30, 3, 96)):
            root = np.array((F[0] + s * 70, 320.))
            tip = root + (s * out * many * UNIT * .8, rise * many * UNIT * .8)
            put("staff", body @ shift(*(tip - grip)) @ turn(deg * many, *grip))
            which = 1 if (s < 0) != flip else 2
            sh, end = (me.shoulder, me.tip) if which == 1 else (me.shoulder2, me.palm)
            m, d = stretch(at(sh), at(end), tip - root + at(sh))
            carry = shift(*(root - at(sh)))
            put(f"arm{which}", body @ carry @ m)
            put(f"hand{which}", body @ carry @ shift(*(tip - root + at(sh) - at(end))) @ turn(d, *at(end)))
    if v == "f":
        put("cape", cape)
        put("leg2", leg(st[:2]))
        put("leg1", leg(st[2:]))
        put("torso", body)
        put("skirt", skirt)
        if not pose.get("over"):
            arm(2, palm + U(*free))
            put("pad2", body)
        if pose.get("smear"):
            smear(pose["smear"])
        weapon()
        arm(1, target, spin * .25)
        put("pad1", body)
    else:
        weapon()
        if pose.get("smear"):
            smear(pose["smear"])
        put("leg1", leg(st[:2]))
        put("leg2", leg(st[2:]))
        put("skirt", skirt)
        arm(1, target, spin * .25)
        arm(2, palm + U(*free))
        put("torso", body)
        put("pad1", body)
        put("pad2", body)
        put("cape_back", cape, False)
        put("collar_back", body, False)
    key = "head" if v == "f" else "head_back"
    if many > .4:
        for s in (-1, 1):
            put(key, body @ shift(s * 82 * many, 14) @ turn(s * 12 * many, *NECK) @ bigger, False)
    put(key, head, False)
    if v == "f" and SCALE > 1.2:
        face(name, im, lambda x, y: shift(anchor[0] * FINE, anchor[1] * FINE) @ np.diag([SHRINK, SHRINK, 1]) @ shift(-F[0], -F[1]) @ head @ (x, y, 1), me.bigger * SHRINK / FINE)
    if v == "f" and pose.get("over"):
        arm(2, palm + U(*free))
        if "food" in pose:
            bun(pose["food"][2])
        put("pad2", body)
    if "whirl" in pose:
        whirl(*pose["whirl"], True)
    return pixels(im, palette(name))


SNOUT, ROSE, SKIN, WHITE = (232, 98, 118), (150, 50, 80), (251, 158, 164), (250, 246, 236)
EYE, BROW, MOUTH = (236, 150, 24), (72, 22, 22), (150, 74, 50)
FACE = {"pigsy": [SNOUT, ROSE, SKIN, WHITE], "monkey_king": [EYE, BROW, MOUTH]}


def face(name, im, where, r):
    """Large pixels lose a face, so its features are set down again, each on whole finished pixels.
    where: from the picture to the working canvas. r: finished pixels to one of the picture's."""
    d = ImageDraw.Draw(im)
    n = lambda size, least=1: max(least, round(size * r))  # noqa: E731

    def block(x, y, w, h, colour, dx=0, dy=0):
        """w by h finished pixels round a place in the picture, moved by dx and dy finished pixels."""
        px, py, _ = where(x, y)
        x0, y0 = round(px / FINE - w / 2) + dx, round(py / FINE - h / 2) + dy
        d.rectangle((x0 * FINE, y0 * FINE, (x0 + w) * FINE - 1, (y0 + h) * FINE - 1), fill=(*colour, 255))

    if name == "pigsy":
        block(324, 296, n(118), n(66), SKIN)
        w, h = n(64, 5), n(46, 3)
        block(341, 304, w + 2, h + 2, ROSE)
        block(341, 304, w, h, SNOUT)
        block(341, 304, w, 1, SKIN, dy=-(h // 2))
        for s in (-1, 1):
            block(341, 304, n(7), n(15), ROSE, dx=s * max(1, round(w * .2)))
        for x, s in ((289, 1), (367, -1)):
            wide = n(18)
            block(x, 276 if r > .1 else 266, wide, n(17, 2 if r > .1 else 1), LINE)
            if wide > 1:
                block(x, 276, 1, 1, WHITE, dy=-1 if n(17) > 2 else 0)
            if r > .1:
                block(x, 252, 1, 1, LINE, dx=-s)
                block(x, 252, max(1, n(18, 2) - 1), 1, LINE, dy=1)
        for x, s in ((276, -1), (391, 1)):
            block(x, 312, 1, n(18, 2), WHITE)
            block(x, 312, 1, 1, LINE, dy=n(18, 2) // 2 + 1)
    else:
        block(263, 188, n(16), n(14), GOLD[0])
        for x in (246, 276):
            wide = n(15)
            block(x, 218, wide + (x < 260), 1, BROW)
            block(x, 226, wide, n(9), EYE)
            if wide > 1:
                block(x, 226, 1, n(9), BROW, dx=wide - wide // 2 - 1)
        block(266, 250, n(24, 2), 1, MOUTH)


@functools.lru_cache(None)
def palette(name):
    """The few colours the finished frames may use."""
    P = parts(name)
    every = np.concatenate([np.array(p).reshape(-1, 4) for p in P.values()])
    every = every[every[:, 3] > 0][:, :3]
    q = Image.fromarray(every[:: max(1, len(every) // 160000)][None]).quantize(COLOURS, method=Image.MEDIANCUT, kmeans=3)
    return np.vstack([np.array(q.getpalette()[:COLOURS * 3]).reshape(-1, 3), [LINE, (118, 104, 96), (236, 222, 186), *GOLD, *STEEL, *(FACE[name] if SCALE > 1.2 else [])]])


def pixels(im, colours):
    """Makes finished pixels: each takes the colour that fills most of it, and the figure gets a dark line round it."""
    a = np.array(im)
    h, w = a.shape[0] // FINE, a.shape[1] // FINE
    cut = lambda g: g.reshape(h, FINE, w, FINE, *g.shape[2:]).swapaxes(1, 2).reshape(h, w, FINE * FINE, *g.shape[2:])  # noqa: E731
    alpha, rgb = cut(a[..., 3]) > 127, cut(a[..., :3])
    solid = alpha.sum(2) >= FINE * FINE / 2
    out = np.zeros((h, w, 4), np.uint8)
    px = rgb[solid].astype(int)
    near = ((px[:, :, None] - colours[None, None]) ** 2).sum(-1).argmin(-1)
    near[~alpha[solid]] = -1
    same = (near[:, :, None] == near[:, None, :]).sum(-1) * (near >= 0)
    best = near[np.arange(len(near)), same.argmax(1)]
    out[solid, :3], out[solid, 3] = colours[best], 255
    line = ndimage.binary_dilation(solid) & ~solid
    out[line] = (*LINE, 255)
    return Image.fromarray(out)


def poses(name, view, row):
    """The poses are written for a weapon in the hand nearest us, which it always is here. A spin has to know the
    direction it really starts from."""
    if row != "sweep":
        want = "f" if view.startswith("down") else "b"
        view = next(k for k, look in cast.VIEWS.items() if look == (want, True))
    return animate.poses(name, view, row)


def strip(name, view, rows):
    """A sheet with one row of six frames for each of rows, like animate.strip."""
    sheet = Image.new("RGBA", (FRAME[0] * animate.FRAMES, FRAME[1] * len(rows)))
    for y, row in enumerate(rows):
        for x, pose in enumerate(poses(name, view, row)):
            sheet.paste(draw(name, view, pose), (x * FRAME[0], y * FRAME[1]))
    return sheet


def still(name, view):
    return draw(name, view, {}, STILL, STILL_ANCHOR)


if __name__ == "__main__":
    out = Path(sys.argv[2])
    for view in ("down_right", "up_right"):
        still(sys.argv[1], view).save(out / f"{view}.png")
