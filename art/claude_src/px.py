# Tiny pixel-art engine for the Claude art set (rules from the pixel-art-studio skill):
# top-left light, 4-step hue-shifted ramps, 1px outline in a dark tint of the material's own hue,
# directional (never pillow) shading, orphan-pixel cleanup, alpha only 0/255 unless asked.
import colorsys, math
import numpy as np
from PIL import Image, ImageDraw

def H(h):
    h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

def _cl(v): return max(0.0, min(1.0, v))

def hsv(c): return colorsys.rgb_to_hsv(*[v / 255 for v in c])

def rgb(h, s, v): return tuple(int(round(x * 255)) for x in colorsys.hsv_to_rgb(h % 1.0, _cl(s), _cl(v)))

def hue_to(h, target, f):
    d = ((target - h + 0.5) % 1.0) - 0.5
    return h + d * f

def ramp(base, n=4, dark=0.62, light=0.55):
    """dark -> light; base color sits at index n-2. Shadows drift to blue-violet, highlights to warm yellow."""
    c = H(base) if isinstance(base, str) else base
    h, s, v = hsv(c); out = []
    for i in range(n):
        t = (i - (n - 2)) / (n - 2 if n > 2 else 1)
        if t < 0:
            k = -t
            out.append(rgb(hue_to(h, 0.69, 0.26 * k), s * (1 + 0.18 * k) + 0.08 * k, v * (1 - dark * k)))
        elif t == 0:
            out.append(c)
        else:
            out.append(rgb(hue_to(h, 0.13, 0.22 * t), s * (1 - light * t), v + (1 - v) * 0.85 * t + 0.07 * t))
    return out

def dark_of(c, k=0.27):
    h, s, v = hsv(c)
    return rgb(hue_to(h, 0.70, 0.22), min(1, s * 1.05 + 0.25), max(0.05, v * k))

def mix(a, b, t): return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))

LIGHT = np.array([-0.55, -0.62, 0.56]); LIGHT = LIGHT / np.linalg.norm(LIGHT)

class C:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.a = np.zeros((h, w, 4), np.uint8)
        s.oc = np.zeros((h, w, 3), np.uint8)      # outline colour each opaque pixel asks for
        s.no = np.zeros((h, w), bool)             # pixels that must not get an outline next to them
        s.Y, s.X = np.mgrid[0:h, 0:w]

    # ---------- masks
    def ell(s, cx, cy, rx, ry):
        return ((s.X + 0.5 - cx) / max(rx, 0.01)) ** 2 + ((s.Y + 0.5 - cy) / max(ry, 0.01)) ** 2 <= 1.0

    def poly(s, pts):
        im = Image.new("1", (s.w, s.h), 0); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=1, outline=1)
        return np.array(im, bool)

    def rect(s, x0, y0, x1, y1):   # inclusive
        return (s.X >= x0) & (s.X <= x1) & (s.Y >= y0) & (s.Y <= y1)

    def thick(s, pts, w=1):
        im = Image.new("1", (s.w, s.h), 0); ImageDraw.Draw(im).line([tuple(p) for p in pts], fill=1, width=w)
        return np.array(im, bool)

    # ---------- painting
    def shade_idx(s, mask, n=4, light=None, bias=0.0, box=None):
        L = LIGHT if light is None else np.array(light) / np.linalg.norm(light)
        ys, xs = np.nonzero(mask)
        if not len(ys): return np.zeros(mask.shape, int)
        if box: cx, cy, rx, ry = box
        else:
            cx, cy = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
            rx, ry = max(1, (xs.max() - xs.min() + 1) / 2), max(1, (ys.max() - ys.min() + 1) / 2)
        nx = (s.X + 0.5 - cx) / rx; ny = (s.Y + 0.5 - cy) / ry
        nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0.05, 1))
        val = (nx * L[0] + ny * L[1] + nz * L[2]) / np.sqrt(nx ** 2 + ny ** 2 + nz ** 2) + bias
        th = {4: [0.05, 0.42, 0.86], 3: [0.18, 0.80], 5: [-0.1, 0.2, 0.5, 0.86]}[n]
        idx = np.zeros(mask.shape, int)
        for t in th: idx += (val > t)
        return idx

    def clean(s, mask, idx, passes=2):
        """remove orphan shade pixels: a pixel whose 4 in-mask neighbours all differ from it takes the majority."""
        for _ in range(passes):
            nidx = idx.copy()
            for y, x in zip(*np.nonzero(mask)):
                nb = [idx[yy, xx] for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)) if 0 <= yy < s.h and 0 <= xx < s.w and mask[yy, xx]]
                if len(nb) >= 3 and all(v != idx[y, x] for v in nb):
                    nidx[y, x] = max(set(nb), key=nb.count)
            idx = nidx
        return idx

    def fill(s, mask, base, n=4, shade=True, light=None, bias=0.0, alpha=255, oc=None, box=None, rmp=None, noline=False):
        if isinstance(base, (list, tuple)) and len(base) and isinstance(base[0], (list, tuple)): rmp = list(base)
        R = rmp or ramp(base, n)
        if shade:
            idx = s.clean(mask, s.shade_idx(mask, len(R), light, bias, box))
        else:
            idx = np.full(mask.shape, len(R) - 2 if len(R) > 1 else 0)
        o = dark_of(R[len(R) - 2] if len(R) > 1 else R[0]) if oc is None else (H(oc) if isinstance(oc, str) else oc)
        for i, col in enumerate(R):
            m = mask & (idx == i)
            s.a[m, :3] = col; s.a[m, 3] = alpha
        s.oc[mask] = o; s.no[mask] = noline
        return R

    def flat(s, mask, col, alpha=255, oc=None, noline=False):
        c = H(col) if isinstance(col, str) else col
        s.a[mask, :3] = c; s.a[mask, 3] = alpha
        s.oc[mask] = dark_of(c) if oc is None else (H(oc) if isinstance(oc, str) else oc); s.no[mask] = noline

    def px(s, x, y, col, alpha=255):
        if 0 <= x < s.w and 0 <= y < s.h:
            c = H(col) if isinstance(col, str) else col
            s.a[y, x, :3] = c; s.a[y, x, 3] = alpha; s.oc[y, x] = dark_of(c)

    def pts(s, lst, col, alpha=255):
        for x, y in lst: s.px(x, y, col, alpha)

    def line(s, x0, y0, x1, y1, col, alpha=255):
        s.flat(s.thick([(x0, y0), (x1, y1)], 1), col, alpha)

    def edge(s, mask, col, sides="br"):
        """darken the rim of `mask` on the given sides (b,r,t,l) - inner separation line"""
        c = H(col) if isinstance(col, str) else col
        m = np.zeros_like(mask)
        if "b" in sides: m |= mask & ~np.roll(mask, -1, 0)
        if "r" in sides: m |= mask & ~np.roll(mask, -1, 1)
        if "t" in sides: m |= mask & ~np.roll(mask, 1, 0)
        if "l" in sides: m |= mask & ~np.roll(mask, 1, 1)
        s.a[m, :3] = c

    def rim(s, lo=0.32, hi=0.22):
        """directional rim: inner bottom/right edge one step darker, inner top/left edge one step lighter (top-left light)."""
        op = s.a[:, :, 3] > 0
        pad = np.pad(op, 1)
        down, right = ~pad[2:, 1:-1], ~pad[1:-1, 2:]
        up, left = ~pad[:-2, 1:-1], ~pad[1:-1, :-2]
        dk = op & (down | right) & ~s.no; lt = op & (up | left) & ~(down | right) & ~s.no
        a = s.a[:, :, :3].astype(float)
        for y, x in zip(*np.nonzero(dk)):
            a[y, x] = np.array(mix(tuple(int(v) for v in a[y, x]), dark_of(tuple(int(v) for v in a[y, x]), 0.55), lo))
        for y, x in zip(*np.nonzero(lt)):
            c0 = tuple(int(v) for v in a[y, x]); h, sat, v = hsv(c0)
            a[y, x] = np.array(mix(c0, rgb(hue_to(h, 0.13, 0.15), sat * 0.8, min(1, v * 1.25 + 0.08)), hi / 0.22 * 0.6))
        s.a[:, :, :3] = a.clip(0, 255).astype(np.uint8)

    def outline(s, diag=False, rim=True):
        if rim: s.rim()
        op = s.a[:, :, 3] > 0
        out = s.a.copy()
        dirs = [(0, 1), (0, -1), (1, 0), (-1, 0)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if diag else [])
        for y in range(s.h):
            for x in range(s.w):
                if op[y, x]: continue
                for dy, dx in dirs:
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < s.h and 0 <= xx < s.w and op[yy, xx] and not s.no[yy, xx]:
                        out[y, x, :3] = s.oc[yy, xx]; out[y, x, 3] = 255; break
        s.a = out
        return s

    def paste(s, other, ox, oy):
        m = other.a[:, :, 3] > 0
        for y, x in zip(*np.nonzero(m)):
            X, Y = x + ox, y + oy
            if 0 <= X < s.w and 0 <= Y < s.h:
                s.a[Y, X] = other.a[y, x]; s.oc[Y, X] = other.oc[y, x]; s.no[Y, X] = other.no[y, x]

    def flipx(s):
        s.a = s.a[:, ::-1].copy(); s.oc = s.oc[:, ::-1].copy(); s.no = s.no[:, ::-1].copy(); return s

    def img(s): return Image.fromarray(s.a, "RGBA")

def strip(frames):
    w, h = frames[0].w, frames[0].h
    im = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames): im.paste(f.img(), (i * w, 0))
    return im
