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
from people import PEOPLE

HERE = Path(__file__).parent
PICTURED = {"monkey_king", "pigsy", *PEOPLE}  # characters made from a picture instead of drawn in cast.py
FINE = 4  # working pixels to each finished one
SCALE = 1.33  # how large a finished pixel is on the map, next to the drawn characters' pixels
COLOURS = 36


def room(half, height, foot):
    """A frame and its anchor, given in the size they need at 0.66."""
    k = 0.66 / SCALE
    x, y = math.ceil(half * k), math.ceil(foot * k)
    return (x * 2, y + math.ceil((height - foot) * k)), (x, y)


FRAME, ANCHOR = room(176, 288, 226)
STILL, STILL_ANCHOR = room(100, 208, 192)
BIG_FRAME, BIG_ANCHOR = room(267, 388, 303)
BIG_STILL, BIG_STILL_ANCHOR = room(146, 268, 236)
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
P = (60, 75)  # the picture has this much added on the left and above, for the rake
PIG = SimpleNamespace(
    unit=6.7, bigger=1.0, stride=.95, reach=400,
    foot=(305, 700), hip=(305, 565), neck=(300, 365), waist=(305, 585),
    grip=(96, 520), tip=(162, 537), shoulder=(165, 405), palm=(480, 555), shoulder2=(465, 405),
    dark=(52, 6, 20), under=(140, 16, 34), legs=545 + P[1],
    gone=moved([(74, 452), (144, 452), (146, 512), (76, 512)], *P),  # the hand that hung down where the rake now is
    collar=moved([(150, 236), (362, 236), (362, 300), (150, 300)], *P),
    ears=moved([[(98, 204), (98, 178), (165, 130), (186, 146), (182, 190), (165, 208)], [(336, 134), (352, 130), (402, 180), (402, 202), (345, 204)]], *P),
    hat=moved([(188, 146), (188, 84), (196, 64), (220, 48), (272, 48), (304, 68), (312, 90), (312, 146)], *P),
    cut={k: moved(v, *P) for k, v in {
        "head": [(98, 204), (98, 178), (165, 128), (188, 128), (188, 84), (196, 64), (220, 48), (272, 48), (304, 68), (312, 90), (312, 130), (352, 130), (402, 180), (402, 202), (368, 208), (377, 235), (374, 262), (356, 284), (322, 298), (196, 294), (150, 266), (130, 238), (130, 208)],
        "pad1": [(82, 310), (82, 284), (128, 234), (150, 262), (192, 290), (192, 328), (130, 314), (100, 312)],
        "pad2": [(338, 292), (374, 260), (390, 294), (386, 308), (338, 322)],
        "arm1": [(90, 298), (130, 306), (148, 330), (148, 360), (134, 400), (134, 474), (72, 474), (56, 440), (56, 380), (72, 330)],
        "arm2": [(386, 296), (412, 328), (444, 372), (452, 440), (452, 470), (398, 470), (394, 430), (388, 380), (382, 330)],
        "hand2": [(392, 456), (452, 456), (452, 490), (432, 512), (392, 508)],
        "torso": [(110, 262), (380, 262), (390, 300), (388, 380), (400, 440), (394, 490), (342, 532), (260, 537), (196, 524), (146, 514), (134, 470), (130, 400), (146, 350), (130, 308), (100, 300)],
        "skirt": [[(108, 508), (146, 512), (196, 520), (244, 532), (336, 532), (386, 500), (388, 560), (376, 576), (350, 562), (250, 560), (130, 576), (116, 560)]],
        "leg1": [(108, 512), (240, 530), (252, 570), (222, 592), (208, 600), (210, 629), (132, 629), (132, 594), (118, 585)],
        "leg2": [(245, 530), (386, 508), (388, 570), (374, 594), (378, 624), (310, 629), (272, 614), (268, 590), (258, 570)],
    }.items()},
    cape=moved([(110, 290), (370, 290), (420, 400), (434, 490), (422, 586), (400, 578), (372, 566), (240, 560), (118, 572), (84, 598), (54, 584), (60, 470), (70, 380)], *P),
    back=dict(top=345, hem=664, centre=305, wide=132, spread=56, collar=(140, 30, 352)),
    cloth=[(62, 5, 24), (102, 8, 28), (142, 14, 34), (180, 24, 42), (212, 42, 54)],
)
WHO = {"monkey_king": MONKEY, "pigsy": PIG, **PEOPLE}


def frame(name):
    """(frame size, anchor) of a character's animation sheets."""
    return (BIG_FRAME, BIG_ANCHOR) if hasattr(WHO[name], "big") else (FRAME, ANCHOR)


def still_frame(name):
    return (BIG_STILL, BIG_STILL_ANCHOR) if hasattr(WHO[name], "big") else (STILL, STILL_ANCHOR)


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
    big = [] if hasattr(WHO[name], "whole") else big
    solid = ~np.isin(label, [v for v in {*edge, *big} if v])
    solid &= ~((a.mean(2) > 120) & (np.ptp(a, axis=2) < 16) & ndimage.binary_dilation(~solid, iterations=2))
    out, me = {}, WHO[name]
    if name in PEOPLE:
        if hasattr(me, "before"):
            im = Image.fromarray(a.astype(np.uint8))
            me.before(ImageDraw.Draw(im))
            a = np.array(im).astype(int)
        out = people_parts(me, a, solid)
        return {k: shrink(v, me) for k, v in out.items()}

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


def people_parts(me, a, solid):
    """The pieces of a picture from people.py."""
    shape, y = a.shape[:2], np.mgrid[:a.shape[0], :a.shape[1]][0]
    pale = (a.mean(2) > 175) & (np.ptp(a, axis=2) < 14)  # the last of the ground along the edges
    solid = solid & ~(pale & ndimage.binary_dilation(~solid, iterations=14 if hasattr(me, "clean") else 4))
    mask = {k: inside(shape, v) for k, v in me.cut.items()}
    pole = inside(shape, me.pole) if hasattr(me, "pole") else np.zeros(shape, bool)
    out = {}

    def piece(m, *over):
        """What the mask shows. Where something lies over it, the nearest colours go on."""
        covered = m & np.any(over, axis=0) if over else np.zeros(shape, bool)
        seen = m & solid & ~covered
        near = ndimage.distance_transform_edt(~seen, return_distances=False, return_indices=True)
        return np.dstack([a[near[0], near[1]], (seen | covered & solid) * 255]).astype(np.uint8)

    wide = ndimage.binary_dilation(pole, iterations=3)
    for key, m in mask.items():
        over = {"arm1": [wide, ndimage.binary_dilation(mask.get("hand1", pole), iterations=2)], "arm2": [ndimage.binary_dilation(mask["hand2"], iterations=2)] if "hand2" in mask else [], "torso": [wide], "skirt": [wide]}.get(key, [])
        out[key] = piece(m, *over)
    if hasattr(me, "pole") or hasattr(me, "mend"):
        im = Image.new("RGBA", shape[::-1])
        if hasattr(me, "mend"):
            me.mend(ImageDraw.Draw(im), me)
        if hasattr(me, "pole"):
            q = piece(pole, ndimage.binary_dilation(mask["hand1"], iterations=2) & pole) if not hasattr(me, "mend") else piece(pole & (y < me.grip[1] - 95 + 15))
            im.alpha_composite(Image.fromarray(q))
        out["staff"] = np.array(im)
    out["torso"][mask["torso"] & mask["head"]] = (*me.under, 255)
    for leg in ("leg1", "leg2"):
        out[leg][mask[leg] & mask["skirt"] & (y < me.legs)] = (*me.under, 255)
    if hasattr(me, "loose"):
        out["cape"] = piece(inside(shape, me.loose), wide, *mask.values())
    if hasattr(me, "tail"):
        out["tail"] = piece(inside(shape, me.tail), wide)
    # From behind: no face, no buckle, and the robe or mane over the body.
    x = np.mgrid[:shape[0], :shape[1]][1].astype(float)
    head = out["head"].copy()
    m = head[..., 3] > 0
    kept = np.any([inside(shape, k) for k in me.keep], axis=0) if me.keep else np.zeros(shape, bool)
    (y0, x0), (y1, x1) = np.argwhere(m & ~kept).min(0), np.argwhere(m & ~kept).max(0)
    lit = 1.25 - np.hypot((x - x0 * .6 - x1 * .4) / (x1 - x0) * 1.35, (y - y0 * .7 - y1 * .3) / (y1 - y0) * 1.3) + .07 * np.sin(x * .33 + np.sin(y * .09) * 2)
    for low, colour in zip((-9, .42, .68, 1.02), me.fur):
        head[m & ~kept & (lit > low), :3] = colour
    head[m & ~ndimage.binary_erosion(m, iterations=5), :3] = LINE
    for points, colour in getattr(me, "crown", []):  # a bald head or a headband, seen from behind
        head[inside(shape, points) & ndimage.binary_erosion(m, iterations=5), :3] = colour
    if hasattr(me, "touch"):
        for key, part in (("head", out["head"]), ("head_back", head)):
            im = Image.fromarray(part)
            me.touch(ImageDraw.Draw(im))
            out[key] = np.array(im)
    else:
        out["head_back"] = head
    for key in ("torso", "skirt"):
        p = out[key].copy()
        hidden = np.zeros(shape, bool)
        for h in getattr(me, "hide", []):
            hidden |= inside(shape, h)
        if key in mask and (hidden & mask[key]).any():
            near = ndimage.distance_transform_edt(hidden | (p[..., 3] == 0), return_distances=False, return_indices=True)
            p[hidden, :3] = p[near[0], near[1]][hidden, :3]
        if hasattr(me, "plain"):
            q = p[..., 3] > 0
            f = np.sin(x * .1 + (x - 270) * (y - 350) * .0002)
            for low, colour in zip((-9, -.8, -.2, .5), me.plain):
                p[q & (f > low), :3] = colour
            p[q & ~ndimage.binary_erosion(q, iterations=4), :3] = LINE
        for points, colour in getattr(me, "cover", []):
            p[inside(shape, points) & (p[..., 3] > 0), :3] = colour
        out[key + "_back"] = p
    if hasattr(me, "back"):
        out.update(cloak(me, shape))
    return out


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
        band = skull & (abs(y - (196 + ((x - 244) / 56) ** 2 * 10)) < 9)
        head[band, :3] = np.where((np.sin(x * .09) > .2)[..., None], GOLD[0], GOLD[1])[band]
        head[skull & (abs(abs(y - (196 + ((x - 244) / 56) ** 2 * 10)) - 11) < 2.6), :3] = LINE
        rim = m & ~ndimage.binary_erosion(m, iterations=4)
        head[rim, :3] = LINE
    else:
        ears, hat = inside(shape, me.ears), inside(shape, me.hat)
        skin = m & ~ears & ~hat
        light = 1.25 - np.hypot((x - 298) / 150, (y - 285) / 110)
        for low, colour in ((-9, (150, 50, 80)), (.12, (194, 80, 102)), (.42, (250, 160, 166))):
            head[skin & (light > low), :3] = colour
        for k, w in ((336, 74), (354, 58)):  # folds at the back of the neck
            fold = skin & (abs(y - k + ((x - 310) / w) ** 2 * 9) < 3) & (abs(x - 310) < w)
            head[fold, :3] = (150, 50, 80)
        shade = (x - 310) / 62 + (y - 170) / 160  # the hat is plain from behind
        for low, colour in ((-9, (62, 68, 86)), (-.2, (46, 50, 66)), (.5, (30, 32, 46))):
            head[m & hat & (shade > low), :3] = colour
        head[m & hat & (abs(y - 203) < 5), :3] = (22, 22, 34)
        head[m & hat & (y > 214), :3] = LINE
        head[m & ~ndimage.binary_erosion(m, iterations=5), :3] = LINE
    out["head_back"] = head
    out.update(cloak(me, shape))
    return out


def cloak(me, shape):
    """What covers the back: a cape, a robe or long hair, and its collar."""
    y, x = np.mgrid[:shape[0], :shape[1]].astype(float)
    out = {}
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
    if not hasattr(b, "collar"):
        return out
    collar = np.zeros((*shape, 4), np.uint8)
    q = ((x - centre) / b.collar[0]) ** 2 + ((y - b.collar[2]) / b.collar[1]) ** 2
    m = q < 1
    dark, light = getattr(me, "ruff", (me.cloth[1], me.cloth[3]))
    collar[m] = (*dark, 255)
    collar[m & (np.sin(x * .12 + y * .16) - (y - b.collar[2]) * .05 > -.1)] = (*light, 255)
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


def draw(name, view, pose, size=None, anchor=None):
    if size is None:
        size, anchor = frame(name)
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
    UNIT, SHRINK, HIP, NECK, WAIST = me.unit * getattr(me, "swing", 1), shrinking(me), me.hip, me.neck, me.waist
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
        if key not in P:
            return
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
    drag *= getattr(me, "sway", 1)
    hang = getattr(me, "back", dict(top=me.neck[1], hem=me.foot[1]))
    cape = body @ between(hang['top'] + 28, hang['hem'], (0, 0), (-drag * 1.3, -abs(drag) * .5))
    tail = body @ turn(pose.get("tail", 0) * .8, *me.root) if hasattr(me, "root") else body
    hd = pose.get("head", (0, 0, 0))
    head = body @ shift(*U(*hd[:2])) @ turn(hd[2], *NECK) @ bigger
    hand, free = pose.get("hand", (0, 0)), pose.get("free", (0, 0))
    if "food" in pose and v == "f":  # his mouth is further from his hand than the drawn Pigsy's
        free = (free[1], free[1] * 1.3)
    grip, palm = np.array(at(me.grip)), np.array(at(me.palm))
    spin, slide = pose.get("arm", (0, 0))
    if slide > 0:
        slide *= getattr(me, "thrust", 1)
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
        if which == 1 and hasattr(me, "sleeve"):
            weapon()
        rest = at(getattr(me, "held", me.grip) if which == 1 else me.palm)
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
        put("tail", tail)
        put("leg2", leg(st[:2]))
        put("leg1", leg(st[2:]))
        put("torso", body)
        put("skirt", skirt)
        if not pose.get("over"):
            arm(2, palm + U(*free))
            put("pad2", body)
        if pose.get("smear"):
            smear(pose["smear"])
        if not hasattr(me, "sleeve"):
            weapon()
        arm(1, target, spin * .25)
        put("pad1", body)
    else:
        if not hasattr(me, "sleeve"):
            weapon()
        if pose.get("smear"):
            smear(pose["smear"])
        put("leg1", leg(st[:2]))
        put("leg2", leg(st[2:]))
        put("skirt_back" if name in PEOPLE else "skirt", skirt)
        arm(1, target, spin * .25)
        arm(2, palm + U(*free))
        put("torso_back" if name in PEOPLE else "torso", body)
        put("pad1", body)
        put("pad2", body)
        put("cape_back", cape, False)
        put("collar_back", body, False)
        put("tail", tail)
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
PIG_TONES = {"K": LINE, "W": WHITE, "R": ROSE, "S": SNOUT, "h": (255, 188, 190), "s": SKIN, "d": (194, 80, 102)}
PIG_FACE = [  # one letter for each finished pixel
    "  ssssssssssss ",
    "  ssssssssssss ",
    "  KWKssssWKsss ",
    "  sKKKRRRRKKss ",
    "  ssssRhhhhRss ",
    " ssssRhSSSSSRs ",
    " KWKsRSRSSRSRWK",
    " KWKKRSRSSRSRWK",
    " sKWWRSSSSSSRWK",
    "  sKKKRRRRRRKK ",
    "   ssddSSSSdd  ",
    "      dRRRRd   ",
]
STONE = (84, 20, 30)
FACE = {"pigsy": [*PIG_TONES.values()], "monkey_king": [EYE, BROW, MOUTH, STONE]}


def face(name, im, where, r):
    """Large pixels lose a face, so its features are set down again, each on whole finished pixels.
    where: from the picture to the working canvas. r: finished pixels to one of the picture's."""
    (x0, y0, _), (x1, y1, _) = where(0, 0), where(1, 0)
    if name != "pigsy" and abs(math.atan2(y1 - y0, x1 - x0)) > .5:
        return  # whole pixels can't tilt, so a head that lies down keeps what the picture shows
    d = ImageDraw.Draw(im)
    n = lambda size, least=1: max(least, round(size * r))  # noqa: E731

    def block(x, y, w, h, colour, dx=0, dy=0):
        """w by h finished pixels round a place in the picture, moved by dx and dy finished pixels."""
        px, py, _ = where(x, y)
        x0, y0 = round(px / FINE - w / 2) + dx, round(py / FINE - h / 2) + dy
        d.rectangle((x0 * FINE, y0 * FINE, (x0 + w) * FINE - 1, (y0 + h) * FINE - 1), fill=(*colour, 255))

    if name == "pigsy":
        px, py, _ = where(358, 307)  # the middle of his snout
        block(334, 188, 4, 4, GOLD[1])
        block(334, 188, 2, 2, GOLD[3])
        block(334, 188, 1, 1, GOLD[0], dx=-1, dy=-1)
        x0, y0 = round(px / FINE) - 9, round(py / FINE) - 6
        for y, line in enumerate(PIG_FACE):
            for x, ch in enumerate(line):
                if ch != " ":
                    a, b = (x0 + x) * FINE, (y0 + y) * FINE
                    d.rectangle((a, b, a + FINE - 1, b + FINE - 1), fill=(*PIG_TONES[ch], 255))
    elif name in PEOPLE:
        for spot in getattr(WHO[name], "face", []):
            block(*spot)
    else:
        # The gold headband, with a dark stone in the middle.
        for x, w in ((218, 7), (244, 6), (281, 4)):
            block(x, 172, w, 1, GOLD[0])
            block(x, 172, w, 1, GOLD[1], dy=1)
            block(x, 172, w, 1, LINE, dy=2)
        block(262, 176, 4, 4, GOLD[0])
        block(262, 176, 2, 2, STONE)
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
    return np.vstack([np.array(q.getpalette()[:COLOURS * 3]).reshape(-1, 3), [LINE, (118, 104, 96), (236, 222, 186), *GOLD, *STEEL, *(FACE.get(name, [s[4] for s in getattr(WHO[name], "face", [])]) if SCALE > 1.2 else [])]])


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
    size, _ = frame(name)
    sheet = Image.new("RGBA", (size[0] * animate.FRAMES, size[1] * len(rows)))
    for y, row in enumerate(rows):
        for x, pose in enumerate(poses(name, view, row)):
            sheet.paste(draw(name, view, pose), (x * size[0], y * size[1]))
    return sheet


def still(name, view):
    return draw(name, view, {}, *still_frame(name))


if __name__ == "__main__":
    out = Path(sys.argv[2])
    for view in ("down_right", "up_right"):
        still(sys.argv[1], view).save(out / f"{view}.png")
