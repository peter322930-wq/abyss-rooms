"""12-15 失序世界（第 5 關）地磚：拿幽幽之境 s4_*.png 的明暗，重新上色成 黑 → 深紫 → 冷白，
牆面再加一點「空間錯位」（某幾列像素往旁邊錯開）。輸出 art/claude/tiles/s5_*.png 並加進 manifest.json。
用法：python -I tools/make_rift_tiles.py   （之後要跑 tools/build_atlas.py）"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TILES = os.path.join(ROOT, "art", "claude", "tiles")
MAN = os.path.join(ROOT, "art", "claude", "manifest.json")
RAMP = [(0.00, (6, 4, 12)), (0.30, (28, 14, 52)), (0.55, (66, 34, 112)), (0.78, (132, 112, 196)), (1.00, (226, 236, 255))]

def ramp(v):
    for (a, ca), (b, cb) in zip(RAMP, RAMP[1:]):
        if v <= b:
            t = (v - a) / (b - a) if b > a else 0
            return tuple(round(ca[i] + (cb[i] - ca[i]) * t) for i in range(3))
    return RAMP[-1][1]

def recolor(src, dst, glitch_rows=()):
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()
    lum = [[0.0] * w for _ in range(h)]
    lo, hi = 1.0, 0.0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            v = (0.3 * r + 0.59 * g + 0.11 * b) / 255
            lum[y][x] = v
            if a > 0:
                lo, hi = min(lo, v), max(hi, v)
    span = max(hi - lo, 1e-3)
    out = Image.new("RGBA", (w, h))
    op = out.load()
    for y in range(h):
        shift = 0
        for gy, gs in glitch_rows:
            if y == gy % h:
                shift = gs
        for x in range(w):
            sx = (x - shift) % w
            r, g, b, a = px[sx, y]
            v = (lum[y][sx] - lo) / span
            c = ramp(0.08 + 0.85 * v)
            op[x, y] = (c[0], c[1], c[2], a)
    out.save(dst)

names = [f for f in os.listdir(TILES) if f.startswith("s4_") and f.endswith(".png")]
made = []
for f in sorted(names):
    g = ((3, 2), (9, -2)) if "wall" in f else ()
    dst = f.replace("s4_", "s5_", 1)
    recolor(os.path.join(TILES, f), os.path.join(TILES, dst), g)
    made.append("tiles/" + dst)
man = json.load(open(MAN, encoding="utf-8"))
for p in made:
    src = p.replace("s5_", "s4_", 1)
    man[p] = dict(man.get(src) or {"w": 20, "h": 20, "frames": 1})
json.dump(man, open(MAN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(made), "tiles:", ", ".join(made))

