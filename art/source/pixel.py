"""Small pixel-art renderer used to draw every sprite and tile in art/.

A sprite is a stack of parts. Each part is a shape plus a colour ramp (dark to
light). Shapes are lit from the upper left, then snapped to the ramp, so the
result is hard-edged pixels from a small palette rather than a smooth render.
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter

SS = 4  # shapes are measured at 4x, then reduced to whole pixels
LIGHT = np.array([-0.52, -0.66, 0.54])
LIGHT = LIGHT / np.linalg.norm(LIGHT)
OUTLINE = (13, 10, 20)


def ramp(text):
    """'1a1020 402030 ...' -> list of RGB tuples, darkest first."""
    return [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in text.split()]


def spline(pts, closed, steps=8):
    """Catmull-Rom curve through pts (any number of values per point)."""
    p = np.asarray(pts, float)
    n = len(p)
    if n < 3:
        return np.array([p[0] + (p[-1] - p[0]) * t for t in np.linspace(0, 1, steps * 2)])
    out = []
    for i in range(n if closed else n - 1):
        if closed:
            a, b, c, d = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        else:
            a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, n - 1)]
        for t in np.arange(steps) / steps:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2
                              + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.ramps = []
        self.rid = np.full((h, w), -1)
        self.tone = np.zeros((h, w), int)
        self.last = np.zeros((h, w), bool)
        self.glow = np.zeros((h, w), bool)

    # ---- masks -------------------------------------------------------------
    def _blank(self):
        im = Image.new("L", (self.w * SS, self.h * SS), 0)
        return im, ImageDraw.Draw(im)

    def _poly(self, pts, smooth=True):
        im, d = self._blank()
        q = spline(pts, True) if smooth else np.asarray(pts, float)
        d.polygon([(x * SS, y * SS) for x, y in q], fill=255)
        return np.asarray(im) > 0

    def _limb(self, pts):
        im, d = self._blank()
        q = spline(pts, False, 24)
        for x, y, r in q:
            r = max(r, 0.3) * SS
            d.ellipse([x * SS - r, y * SS - r, x * SS + r, y * SS + r], fill=255)
        return np.asarray(im) > 0

    def _reduce(self, big):
        return big.reshape(self.h, SS, self.w, SS).mean(axis=(1, 3))

    # ---- painting ----------------------------------------------------------
    def _rid(self, r):
        if r not in self.ramps:
            self.ramps.append(r)
        return self.ramps.index(r)

    def _paint(self, big, r, round_, bias, line, flat, folds, gain):
        mask = self._reduce(big) >= 0.5
        if not mask.any():
            return mask
        n = len(r)
        if flat is not None:
            tone = np.full(mask.shape, flat)
        else:
            curves = [(spline(pts, False, 24), amp, width) for pts, amp, width in folds or []]
            # Only measure the area around this part: the rest of the frame can't change the result.
            ys, xs = np.nonzero(big.any(1))[0], np.nonzero(big.any(0))[0]
            box = [ys[0] // SS, ys[-1] // SS, xs[0] // SS, xs[-1] // SS]
            for q, _, _ in curves:
                box = [min(box[0], q[:, 1].min()), max(box[1], q[:, 1].max()), min(box[2], q[:, 0].min()), max(box[3], q[:, 0].max())]
            y0, x0 = max(int(box[0]) - 6, 0), max(int(box[2]) - 6, 0)
            y1, x1 = min(int(box[1]) + 7, self.h), min(int(box[3]) + 7, self.w)
            part = big[y0 * SS:y1 * SS, x0 * SS:x1 * SS]
            R = round_ * SS
            d = np.minimum(distance_transform_edt(part), R) / R
            z = np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * R
            for q, amp, width in curves:
                im = Image.new("L", part.shape[::-1], 0)
                ImageDraw.Draw(im).line([((x - x0) * SS, (y - y0) * SS) for x, y in q], fill=255, width=1)
                dist = distance_transform_edt(np.asarray(im) == 0) / SS
                z = z + amp * SS * np.exp(-(dist / width) ** 2)
            z = gaussian_filter(z, SS * 0.6)
            gy, gx = np.gradient(z)
            nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
            v = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * nz
            small = lambda a: a.reshape(y1 - y0, SS, x1 - x0, SS).mean(axis=(1, 3))
            v = small(np.where(part, v, 0)) / np.maximum(small(part), 1e-6)
            tone = np.zeros(mask.shape, int)
            tone[y0:y1, x0:x1] = np.clip(np.floor((v * gain * 0.5 + 0.36) * n + bias).astype(int), 1, n - 1)
        if line:  # dark seam where this part sits over an earlier one
            ring = binary_dilation(mask) & ~mask & (self.rid >= 0)
            self.tone[ring] = 0
        self.rid[mask] = self._rid(r)
        self.tone[mask] = tone[mask]
        self.glow[mask] = False
        self.last = mask
        return mask

    def blob(self, pts, r, round=6, bias=0, line=True, smooth=True, flat=None, folds=None, gain=1.0):
        return self._paint(self._poly(pts, smooth), r, round, bias, line, flat, folds, gain)

    def limb(self, pts, r, round=None, bias=0, line=True, flat=None, folds=None, gain=1.0):
        round = round or max(p[2] for p in pts)
        return self._paint(self._limb(pts), r, round, bias, line, flat, folds, gain)

    def ell(self, cx, cy, rx, ry, r, rot=0, **k):
        a = math.radians(rot)
        pts = [(cx + rx * math.cos(t) * math.cos(a) - ry * math.sin(t) * math.sin(a),
                cy + rx * math.cos(t) * math.sin(a) + ry * math.sin(t) * math.cos(a))
               for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
        k.setdefault("round", min(rx, ry))
        return self.blob(pts, r, smooth=False, **k)

    def stroke(self, pts, r, tone, width=1, clip=None, glow=False):
        """Flat line of whole pixels. clip=True keeps it inside the last part."""
        q = spline(pts, False, 16) if len(pts) > 2 else np.array(pts, float)
        im = Image.new("L", (self.w, self.h), 0)
        ImageDraw.Draw(im).line([(int(math.floor(x)), int(math.floor(y))) for x, y in q], fill=255, width=width)
        m = np.asarray(im) > 0
        if clip is not None:
            m = m & (self.last if clip is True else clip)
        self.rid[m] = self._rid(r)
        self.tone[m] = tone if tone >= 0 else len(r) + tone
        self.glow[m] = glow
        return m

    def shift(self, pts, delta, width=1, clip=None):
        """Lighten or darken along a line, keeping each pixel's own ramp."""
        q = spline(pts, False, 16) if len(pts) > 2 else np.array(pts, float)
        im = Image.new("L", (self.w, self.h), 0)
        ImageDraw.Draw(im).line([(int(x), int(y)) for x, y in q], fill=255, width=width)
        m = (np.asarray(im) > 0) & (self.last if clip is None else clip)
        self.tone[m] += delta

    def px(self, dots, r, tone, glow=False):
        for x, y in dots:
            if 0 <= x < self.w and 0 <= y < self.h:
                self.rid[y, x] = self._rid(r)
                self.tone[y, x] = tone if tone >= 0 else len(r) + tone
                self.glow[y, x] = glow

    def fur(self, seed, count, clip=None, length=3, lean=(0.3, 1), delta=(-1, 1)):
        """Short strokes of lighter and darker fur inside the last part."""
        rng = np.random.default_rng(seed)
        m = self.last if clip is None else clip
        ys, xs = np.nonzero(m)
        hairs = [(xs[i], ys[i], int(rng.choice(delta)), int(rng.integers(2, length + 1)))
                 for i in (rng.integers(0, len(xs), count) if len(xs) else [])]
        for hx, hy, dv, reach in self._hairs(hairs):
            for k in range(reach):
                x, y = int(hx + lean[0] * k), int(hy + lean[1] * k)
                if 0 <= x < self.w and 0 <= y < self.h and m[y, x]:
                    self.tone[y, x] += dv

    def _hairs(self, hairs):
        """Where each stroke of fur starts. Animation overrides this so fur moves with the body."""
        return hairs

    # ---- output ------------------------------------------------------------
    def image(self, outline=OUTLINE, rim=None):
        out = np.zeros((self.h, self.w, 4), np.uint8)
        solid = self.rid >= 0
        for i, r in enumerate(self.ramps):
            m = self.rid == i
            out[m, :3] = np.array(r, np.uint8)[np.clip(self.tone[m], 0, len(r) - 1)]
        out[solid, 3] = 255
        if rim:  # cool edge light so dark figures still read in a dark cave
            up = np.roll(solid, 1, 0) & np.roll(solid, 1, 1)
            up[0], up[:, 0] = False, False
            edge = solid & ~up & ~self.glow
            c = out[edge, :3].astype(float)
            out[edge, :3] = (c * 0.45 + np.array(rim) * 0.55).astype(np.uint8)
        if outline:
            o = binary_dilation(solid) & ~solid
            out[o] = (*outline, 255)
        return Image.fromarray(out)
