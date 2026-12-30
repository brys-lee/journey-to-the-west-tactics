"""Other looks for the Act 2 demons, for choosing between. `python3 variants.py <folder>` draws each from four sides.

Each is written like an entry in cast.CAST. The one that is chosen replaces the entry there.
"""
import sys
from pathlib import Path

import animate
import cast
from cast import *  # noqa: F403  the colours, weapons and body parts

DUSK = ramp("120c0c 2a1a16 4a2e22 6e4832 94684a b8906c")
SILVER = ramp("16151a 302e34 545058 827c80 b0a8a2 dcd4c4")
SNOW = ramp("2a2428 5c5452 928678 c4b8a2 e4dcc8 fbf6e8")
RUST = ramp("240c08 54200e 8c3a16 bc5a20 dc8436 f0b468")
STEEL = ramp("0a0b10 1a1d26 30343f 4e5460 7a818a b4b8b8")


# ---- weapons ----
def w_dao(s, x, a, b, h):
    """A broad chopping blade with rings along its back."""
    s.blob([(x - 2, h - 4), (x + 2, h - 4), (x + 6, h - 14), (x + 7.5, h - 31), (x + 1, h - 37), (x - 3, h - 30), (x - 2.4, h - 16)], AR, 3, bias=1, smooth=False)
    s.stroke([(x + 3.4, h - 7), (x + 5.4, h - 16), (x + 6, h - 30)], AR, 4)
    for k in (12, 19, 26):
        s.ell(x - 3.4, h - k, 1.6, 1.6, GO, bias=1)
    s.limb([(x - 4, h - 3.5, 1.3), (x + 4, h - 3.5, 1.3)], GO, bias=1)
    s.limb([(x, h, 1.3), (x, h + 6, 1.4)], LE)
    s.limb([(x, h + 7, 1.2), (x - 3, h + 11, 1.4), (x - 2, h + 15, .7)], RD)


def w_mace(s, x, a, b, h):
    """A long iron club, ribbed like a melon."""
    a += 6
    pole(s, x, a + 14, b, LE, 1.5)
    s.ell(x, a + 7, 6, 7.5, STEEL, bias=1)
    for d in (-3, 0, 3):
        s.stroke([(x + d * .6, a), (x + d * 1.2, a + 7), (x + d * .6, a + 14)], STEEL, 1)
    for d, k in ((-7, 4), (-7, 10), (7, 4), (7, 10), (0, -2)):
        s.ell(x + d, a + k, 1.5, 1.5, GO, bias=1)
    s.limb([(x, a + 15, 2.2), (x, a + 17, 2)], GO)


def w_halberd(s, x, a, b, h):
    pole(s, x, a + 8, b, RD, 1.4)
    s.blob([(x, a - 7), (x + 3, a + 1), (x + 1.2, a + 9), (x - 1.2, a + 9), (x - 3, a + 1)], AR, 2, smooth=False, bias=1)
    s.blob([(x + 2, a + 5), (x + 8, a), (x + 10, a + 8), (x + 8, a + 16), (x + 2, a + 11)], AR, 3, smooth=False, bias=1)
    s.stroke([(x + 8, a + 1), (x + 9, a + 8), (x + 8, a + 15)], AR, 4)
    s.limb([(x, a + 17, 2.2), (x - 2, a + 22, 2.6), (x - 2, a + 27, 1)], CREAM)


def w_fan(s, x, a, b, h):
    """The great fan that raises the yellow wind, on a long handle."""
    pole(s, x, a + 16, b, GO, 1.5)
    s.blob([(x - 2, a + 18), (x - 13, a + 6), (x - 11, a - 3), (x - 5, a - 8), (x, a - 10), (x + 5, a - 8), (x + 11, a - 3), (x + 13, a + 6), (x + 2, a + 18)], MUST, 5)
    for d in (-10, -5, 0, 5, 10):
        s.stroke([(x, a + 16), (x + d, a - 6 + abs(d) * .5)], MUST, 1)
    s.stroke([(x - 11, a + 3), (x, a - 4), (x + 11, a + 3)], RD, 3, 2)
    s.ell(x, a + 17, 2.6, 2.4, RD, bias=1)


# ---- things to wear ----
def turban(r, band):
    def wear(s, v):
        if v == 'f':
            s.blob([(28, 29), (27, 20), (33, 12), (43, 10), (53, 14), (58, 24), (50, 26), (38, 26)], r, 7)
            for q in ([(28, 24), (40, 14), (54, 17)], [(28, 28), (42, 20), (57, 22)], [(31, 16), (40, 11)]):
                s.stroke(q, r, 1)
            s.limb([(28, 28, 1.6), (40, 26, 1.6), (57, 25, 1.4)], band, bias=1)
            s.limb([(28, 28, 2), (22, 34, 2.4), (20, 43, 2), (22, 50, 1)], r)
        else:
            s.blob([(24, 30), (26, 18), (36, 11), (47, 11), (56, 18), (58, 29), (47, 33), (34, 33)], r, 8)
            for q in ([(25, 24), (40, 16), (56, 20)], [(25, 29), (41, 24), (57, 26)]):
                s.stroke(q, r, 1)
            s.limb([(40, 30, 2.4), (36, 39, 2.8), (39, 48, 2), (36, 55, 1)], r)
    return wear


def bandana(s, v, r=RD):
    if v == 'f':
        s.limb([(24, 25, 1.8), (36, 26, 2.2), (47, 25, 2.2), (58, 24, 1.8)], r, bias=1)
        s.limb([(25, 25, 2), (18, 28, 2), (13, 25, .8)], r)
        s.limb([(25, 26, 1.8), (19, 33, 1.8), (17, 39, .7)], r)
    else:
        s.limb([(23, 26, 1.8), (35, 29, 2.2), (47, 29, 2.2), (58, 25, 1.8)], r, bias=1)
        s.ell(39, 29, 2.6, 2.4, r, bias=1)
        s.limb([(38, 31, 1.8), (33, 39, 2), (30, 47, .7)], r)
        s.limb([(40, 31, 1.8), (42, 40, 2), (40, 48, .7)], r)


def straw_hat(s, v):
    if v == 'f':
        s.blob([(17, 28), (28, 18), (41, 6), (44, 6), (56, 18), (67, 25), (56, 29), (42, 31), (28, 31)], MUST, 8, smooth=False)
        lines = [[(42, 7), (24, 29)], [(42, 7), (34, 31)], [(43, 7), (45, 31)], [(44, 7), (55, 29)], [(44, 7), (63, 26)]]
    else:
        s.blob([(15, 29), (27, 18), (40, 6), (43, 6), (55, 18), (67, 29), (56, 34), (41, 36), (26, 34)], MUST, 9, smooth=False)
        lines = [[(41, 7), (21, 31)], [(41, 7), (32, 35)], [(41, 7), (42, 36)], [(42, 7), (52, 34)], [(42, 7), (62, 31)]]
    for q in lines:
        s.stroke(q, MUST, 2)
    s.stroke([(30, 17), (42, 20), (54, 17)], RD, 3, 2)
    s.ell(42, 6, 1.8, 1.6, RD, bias=1)


def winged_helm(s, v):
    if v == 'f':
        for q in ([(33, 17, 2.4), (28, 12, 2.2), (28, 6, .8)], [(53, 16, 2.4), (59, 12, 2.2), (59, 6, .8)]):
            s.limb(q, GO, bias=1)
        s.blob([(27, 41), (25, 28), (30, 16), (41, 10), (51, 13), (59, 24), (58, 29), (49, 25), (44, 30), (36, 28), (34, 40)], STEEL, 6, smooth=False)
        s.stroke([(34, 40), (36, 28), (44, 30), (49, 25), (58, 29)], GO, 3, 2)
        s.blob([(41, 9), (45, 9), (47, 24), (44, 29), (40, 24)], GO, 2, smooth=False)
        s.ell(44, 19, 2, 2.4, RD, bias=1)
    else:
        for q in ([(29, 17, 2.4), (23, 12, 2.2), (22, 6, .8)], [(52, 16, 2.4), (58, 12, 2.2), (59, 6, .8)]):
            s.limb(q, GO, bias=1)
        s.blob([(23, 44), (24, 26), (30, 15), (41, 10), (52, 15), (59, 27), (58, 42), (48, 47), (34, 47)], STEEL, 8, smooth=False)
        for y in (38, 43):
            s.stroke([(24, y), (41, y + 4), (58, y - 1)], STEEL, 0)
        s.stroke([(41, 11), (41, 34)], GO, 3, 2)


def dome_helm(s, v):
    x = 45 if v == 'f' else 41
    for k in range(9):  # a stiff brush of red horsehair
        t = k / 8
        s.limb([(x - 4 + 3 * t, 13, 1.7), (x - 10 - 5 * t + 4 * k * .3, 8 - 2 * t + k, 1.7), (x - 17 + k * .8, 7 + 2.4 * k, .8)], RD, bias=(k % 2))
    if v == 'f':
        s.blob([(26, 40), (25, 27), (31, 16), (43, 11), (54, 16), (59, 26), (48, 26), (36, 28), (34, 39)], STEEL, 7, smooth=False)
        s.stroke([(34, 39), (36, 28), (48, 26), (59, 26)], BO, 3, 2)
        s.stroke([(43, 12), (46, 26)], STEEL, 4)
        s.stroke([(34, 16), (38, 27)], STEEL, 1)
    else:
        s.blob([(23, 42), (24, 26), (31, 16), (41, 11), (52, 16), (59, 27), (58, 41), (47, 46), (34, 46)], STEEL, 8, smooth=False)
        s.stroke([(24, 34), (41, 38), (59, 33)], BO, 3, 2)
        s.stroke([(41, 12), (41, 36)], STEEL, 1)
    s.limb([(x - 1, 12, 2), (x - 2, 9, 1.4)], GO, bias=1)


def mantle(r):
    """A thick collar of fur."""
    def wear(s, v):
        p = [(26, 46), (32, 41), (42, 43), (51, 40), (58, 45), (56, 51), (48, 50), (42, 54), (35, 51), (28, 52)]
        s.blob(p, r, 5)
        s.fur(17, 60, length=4, lean=(-.2, .9))
    return wear


# ---- heads ----
def h_bandit(s, v):
    weasel(DUSK, EM)(s, v)
    if v == 'f':
        s.blob([(30, 24), (24, 12), (34, 16)], DUSK, 3, smooth=False)
        s.blob([(49, 19), (54, 8), (56, 21)], DUSK, 3, smooth=False, bias=-1)
        s.blob([(38, 42), (47, 43), (57, 42), (64, 43), (60, 50), (50, 54), (38, 52), (31, 47)], RD, 5)
        s.stroke([(38, 47), (48, 49), (59, 46)], RD, 1)
        s.stroke([(38, 28), (46, 38)], CREAM, 3)
    else:
        s.blob([(29, 23), (24, 11), (35, 16)], DUSK, 3, smooth=False)
        s.blob([(49, 17), (55, 8), (57, 22)], DUSK, 3, smooth=False)
        s.blob([(27, 42), (41, 46), (56, 41), (54, 50), (41, 54), (29, 50)], RD, 5)


def h_lookout(s, v):
    weasel(SILVER, EM)(s, v)
    turban(MUST, RD)(s, v)
    if v == 'f':
        s.stroke([(30, 27), (42, 32), (56, 36)], LE, 0, 2)
        s.ell(44, 32.5, 4, 3.4, LE)


def h_brawler(s, v):
    cast.h_tiger(s, v, RUST)
    bandana(s, v)
    if v == 'f':
        s.stroke([(49, 27), (46, 38)], CREAM, 4)


def h_white_tiger(s, v):
    cast.h_tiger(s, v, SNOW)
    straw_hat(s, v)


def h_black_general(s, v):
    cast.h_tiger(s, v)
    winged_helm(s, v)


def h_war_chief(s, v):
    cast.h_tiger(s, v, RUST)
    dome_helm(s, v)
    if v == 'f':
        s.stroke([(41, 28), (45, 40)], CREAM, 4)
        s.blob([(46, 47), (55, 47), (53, 56), (50, 60), (47, 55)], CREAM, 3)


def feathers(s):
    for q in ([(38, 12, 1.6), (30, 4, 1.8), (18, 1, 1.6), (6, 8, .7)], [(48, 11, 1.6), (56, 2, 1.8), (67, 1, 1.6), (77, 9, .7)]):
        s.limb(q, RD, bias=1)


def h_king(s, v):
    if v == 'f':
        s.blob([(49, 20), (56, 3), (60, 24)], YEL, 4, smooth=False, bias=-1)
        weasel(YEL, EM)(s, v)
        s.blob([(28, 26), (23, 5), (38, 18)], YEL, 4, smooth=False)
        s.blob([(29, 22), (26, 10), (34, 18)], PINK, 2, smooth=False, line=False)
        s.blob([(31, 24), (34, 14), (39, 18), (44, 7), (49, 17), (54, 13), (56, 23), (44, 26)], GO, 4, smooth=False)
        s.ell(44, 19, 2.2, 2.8, RD, bias=1)
    else:
        weasel(YEL, EM)(s, v)
        s.blob([(26, 27), (22, 6), (37, 18)], YEL, 4, smooth=False)
        s.blob([(47, 18), (57, 5), (58, 26)], YEL, 4, smooth=False)
        s.blob([(28, 28), (30, 15), (36, 19), (41, 8), (46, 19), (53, 14), (55, 27), (41, 31)], GO, 5, smooth=False)
    feathers(s)


def h_old_warlord(s, v):
    if v == 'f':
        s.blob([(38, 14), (28, 14), (20, 22), (12, 20), (17, 30), (8, 34), (17, 40), (12, 50), (24, 49), (28, 57), (36, 49)], YEL, 8, smooth=False)
        s.fur(51, 90, length=5, lean=(-.9, .4))
    weasel(YEL, EM)(s, v)
    if v == 'f':
        s.blob([(42, 43), (52, 45), (62, 41), (61, 52), (56, 64), (51, 71), (47, 61), (42, 53)], CREAM, 5, smooth=False)
        s.fur(52, 50, length=5, lean=(-.2, 1))
        s.blob([(28, 30), (30, 18), (38, 12), (48, 12), (56, 18), (58, 27), (47, 26), (38, 27), (33, 36)], GO, 6, smooth=False)
        s.stroke([(33, 36), (38, 27), (47, 26), (58, 27)], RD, 3, 2)
        s.ell(47, 20, 2.4, 2.8, RD, bias=1)
    else:
        s.blob([(29, 16), (20, 24), (16, 36), (21, 48), (18, 58), (30, 54), (36, 64), (43, 54), (52, 60), (54, 48), (59, 36), (55, 20)], YEL, 9, smooth=False)
        s.fur(53, 140, length=6, lean=(-.2, 1))
        s.blob([(26, 28), (29, 17), (38, 11), (48, 12), (55, 18), (58, 28), (48, 32), (34, 32)], GO, 7, smooth=False)
        s.stroke([(26, 29), (34, 32), (48, 32), (58, 28)], RD, 3, 2)
    for k in range(7):  # a red crest that streams back in the wind
        s.limb([(45, 12, 1.8), (36 - k, 4 - 2 + k, 2), (24 - k, 1 + 3 * k, 1.8), (12 + k, 2 + 5 * k, .8)], RD, bias=k % 2)


# ---- bodies ----
def low_bandit(s, v):
    boots(s, v, LE, LE)
    s.blob(PL, DUSK, 8)
    m = s.inside(PL)
    s.blob([(31, 44), (38, 43), (40, 58), (31, 58)], LE, 4, smooth=False)
    s.stroke([(50, 44), (32, 57)] if v == 'f' else [(32, 44), (50, 57)], RD, 3, 3, clip=m)
    kilt(s, v, LE, None)
    if v == 'b':  # a quiver of spare javelins
        s.limb([(34, 60, 3.6), (46, 42, 3.6)], LE)
        for d in (-2, 1, 4):
            s.limb([(46 + d, 43, .8), (52 + d, 31, .8)], BO, bias=1)


def low_lookout(s, v):
    boots(s, v, SILVER, LE)
    s.blob(PL, CRM, 8)
    kilt(s, v, CRM, None)
    belt(s, RD)


def low_brawler(s, v):
    boots(s, v, RUST, LE)
    s.blob(PL, STEEL, 8, bias=-1)
    m = s.inside(PL)
    for x in range(32, 52, 5):
        for y in (46, 50, 54):
            s.px([(x + (y == 50) * 2, y)], GO, 4)
    s.stroke([(32, 44), (50, 57)] if v == 'f' else [(50, 44), (32, 57)], LE, 3, 4, clip=m)
    kilt(s, v, LE, None, b=False)
    s.limb([(29, 56, 2.4), (40, 58, 2.8), (52, 55, 2.4)], RD, bias=1)
    if v == 'f':
        s.limb([(34, 58, 2.2), (32, 66, 2.6), (34, 73, 1)], RD)


def low_spearman(s, v):
    boots(s, v, SNOW, LE, STEEL)
    s.blob(PL, TEAL, 8)
    kilt(s, v, TEAL, None)
    belt(s, LE)
    if v == 'f':
        s.stroke([(34, 44), (42, 52), (50, 43)], CREAM, 3, 2)


def low_black_general(s, v):
    boots(s, v, STEEL, AR, STEEL)
    mail(s, STEEL, GO)
    kilt(s, v, STEEL, GO)
    if v == 'f':
        s.ell(42, 50, 3.6, 3.6, GO)
        s.ell(42, 50, 1.8, 1.8, RD, bias=1)
        s.blob([(39, 58), (45, 58), (46, 70), (42, 74), (38, 70)], RD, 3)


def low_war_chief(s, v):
    boots(s, v, RUST, LE, AR)
    mail(s, TI, AR)
    kilt(s, v, TI, AR)
    if v == 'f':
        for x in (35, 49):
            s.ell(x, 47, 3, 3, GO)


def low_king(s, v):
    boots(s, v, YEL, GO, GO)
    mail(s, GO, MUST)
    kilt(s, v, CREAM, GO)
    if v == 'f':
        s.ell(42, 50, 3.4, 3.4, GO)
        s.ell(42, 50, 1.8, 2, RD, bias=1)
        s.blob([(38, 58), (46, 58), (47, 71), (42, 76), (38, 71)], GO, 3)


def low_old_warlord(s, v):
    boots(s, v, MUST, AR, AR)
    mail(s, TI, AR)
    kilt(s, v, MUST, RD)


BIG = dict(size=(192, 176), anchor=(96, 150))
OPTIONS = {
    'weasel_scout': [
        ('Hooded javelin scout', None),
        ('Masked bandit', dict(bulk=(.96, .98), behind=lambda s, v: brushtail(s, v, DUSK), lower=low_bandit, sleeve=DUSK, bracer=RD, hand=DUSK, weapon=w_javelin, head=h_bandit, head_size=(.95, .95))),
        ('One-eyed lookout', dict(bulk=(.94, .94), behind=lambda s, v: (cape(s, v, MUST), brushtail(s, v, SILVER)), lower=low_lookout, sleeve=CRM, bracer=LE, hand=SILVER, weapon=w_spear, neck=scarf(MUST), head=h_lookout, head_size=(.95, .95))),
    ],
    'tiger_soldier': [
        ('Leather-clad swordsman', None),
        ('Headband brawler', dict(bulk=(1.16, 1.02), behind=lambda s, v: tail(s, v, RUST), lower=low_brawler, sleeve=RUST, bracer=RD, hand=RUST, weapon=w_dao, shoulder=STEEL, head=h_brawler)),
        ('White tiger spearman', dict(bulk=(1.06, 1.02), behind=lambda s, v: tail(s, v, SNOW), lower=low_spearman, sleeve=SNOW, bracer=LE, hand=SNOW, weapon=w_spear, neck=scarf(TEAL), head=h_white_tiger)),
    ],
    'tiger_vanguard': [
        ('Plumed captain', None),
        ('Black and gold general', dict(bulk=(1.2, 1.1), behind=lambda s, v: (cape(s, v, INK), tail(s, v, TIG, 1.2)), lower=low_black_general, sleeve=STEEL, bracer=GO, hand=TIG, weapon=w_glaive, shoulder=STEEL, neck=mantle(SNOW), head=h_black_general, head_size=(1.06, 1.04))),
        ('Scarred war chief', dict(bulk=(1.26, 1.1), behind=lambda s, v: (cape(s, v, RD), tail(s, v, RUST, 1.2)), lower=low_war_chief, sleeve=RUST, bracer=AR, hand=RUST, weapon=w_mace, shoulder=TI, neck=mantle(CREAM), head=h_war_chief, head_size=(1.08, 1.06))),
    ],
    'yellow_wind_demon': [
        ('Horned helm and trident', None),
        ('Crowned marten king', dict(**BIG, bulk=(1.6, 1.62), behind=lambda s, v: (cape(s, v, MUST), brushtail(s, v, YEL)), lower=low_king, sleeve=YEL, bracer=GO, hand=YEL, weapon=w_fan, shoulder=GO, neck=mantle(SNOW), head=h_king, head_size=(1.42, 1.4))),
        ('Bearded storm warlord', dict(**BIG, bulk=(1.8, 1.55), behind=lambda s, v: (cape(s, v, TI), brushtail(s, v, YEL)), lower=low_old_warlord, sleeve=YEL, bracer=AR, hand=YEL, weapon=w_trident, shoulder=TI, neck=scarf(YEL), head=h_old_warlord, head_size=(1.55, 1.48))),
    ],
}


# Brys's picks, counting from 1. export.py puts these on the characters.
CHOSEN = {'weasel_scout': 3, 'tiger_soldier': 2, 'tiger_vanguard': 3, 'yellow_wind_demon': 3}


def wear_chosen():
    for name, n in CHOSEN.items():
        cast.CAST[name] = cast_entry(name, n - 1)


def cast_entry(name, n):
    """The CAST entry for one option, counting from 0."""
    return {**cast.CAST[name], **OPTIONS[name][n][1], 'side': 'enemies'} if OPTIONS[name][n][1] else cast.CAST[name]


STANDS = {'tiger_soldier-3': animate.thrust, 'tiger_vanguard-2': animate.thrust}  # long weapons are thrust, not swung


def enlist():
    """Adds every option to the cast under its own name, such as tiger_soldier-2, moves included."""
    for name, options in OPTIONS.items():
        for n in range(len(options)):
            new = f'{name}-{n + 1}'
            cast.CAST[new] = cast_entry(name, n)
            animate.MOTION[new] = {**animate.MOTION[name], **({'attack': STANDS[new]} if new in STANDS else {})}


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    enlist()
    for name, options in OPTIONS.items():
        for n in range(len(options)):
            for view in cast.VIEWS:
                cast.draw(f'{name}-{n + 1}', view).save(out / f'{name}-{n + 1}-{view}.png')
