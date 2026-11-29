# Claude art set for 深淵房間 - same sizes / names as the Grok brief (art/abyss_pixel_v2.task.json).
# python -I art/claude_src/gen.py  -> art/claude/  (+ manifest.json, contact_sheet.png)
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from px import C, H, ramp, dark_of, mix, strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "claude")
MAN = {}

def save(path, frames):
    if isinstance(frames, C): frames = [frames]
    im = strip(frames); full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True); im.save(full)
    MAN[path] = {"w": frames[0].w, "h": frames[0].h, "frames": len(frames)}

TAU = math.tau
STAGES = {1: ("#232b24", "#3b4a3a", "#5a7a52"), 2: ("#1c2630", "#3a5a70", "#6ac0e0"), 3: ("#2a1a18", "#5a2a20", "#ff7a3a")}

# =====================================================================  TILES (20x20, no outline)
def floor(stage, var):
    fl, wl, ac = STAGES[stage]; c = C(20, 20); rnd = random.Random(stage * 31 + var * 7)
    base = H(fl); R = ramp(fl, 4, dark=0.32, light=0.22)
    seam = mix(base, R[0], 0.38); lit = mix(base, R[3], 0.16); shd = mix(base, R[0], 0.2)
    c.flat(c.rect(0, 0, 19, 19), base)
    # big soft value patches (2-4 px clusters) - texture without a visible grid
    for _ in range(3):
        x, y = rnd.randint(1, 15), rnd.randint(1, 15); col = lit if rnd.random() < 0.5 else shd
        w, h = rnd.randint(2, 4), rnd.randint(1, 2); c.flat(c.rect(x, y, x + w, y + h), col)
    # a short hairline seam on some variants only (never touching the tile edge -> no repeating grid)
    if var == 1: c.flat(c.rect(3, 9, 11, 9), seam); c.flat(c.rect(3, 10, 11, 10), lit)
    if var == 3: c.flat(c.rect(12, 3, 12, 9), seam); c.flat(c.rect(13, 3, 13, 9), lit)
    def blob(cx, cy, col, n=3):
        for dx, dy in [(0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (2, 1)][:n]: c.px(min(18, max(1, cx + dx)), min(18, max(1, cy + dy)), col)
    if stage == 1:   # faint moss tufts
        moss = mix(H(ac), base, 0.62)
        if var in (0, 2): x, y = rnd.randint(2, 14), rnd.randint(2, 14); blob(x, y, moss, 5)
    elif stage == 2:   # a few cold glints
        if var in (2, 3): x, y = rnd.randint(3, 14), rnd.randint(3, 14); c.pts([(x, y), (x + 1, y)], mix(H(ac), base, 0.6))
    else:   # rare dim ember crack
        if var == 2: c.pts([(5, 6), (6, 6), (7, 7), (8, 7)], mix(H("#ff7a3a"), base, 0.62))
    return c

def bricks(c, y0, y1, colB, colM, colH, off=0):
    c.flat(c.rect(0, y0, 19, y1), colB)
    rows = list(range(y0, y1 + 1, 4))
    for i, ry in enumerate(rows):
        c.flat(c.rect(0, ry, 19, ry), colM)
        for bx in range(((i * 5 + off) % 10), 20, 10): c.flat(c.rect(bx, ry, bx, min(y1, ry + 3)), colM)
        if ry + 1 <= y1:
            for x in range(20):
                if tuple(c.a[ry + 1, x, :3]) == tuple(colB): c.a[ry + 1, x, :3] = colH

def wall_top(stage):
    fl, wl, ac = STAGES[stage]; c = C(20, 20); R = ramp(wl, 4, dark=0.5, light=0.35)
    c.flat(c.rect(0, 0, 19, 19), R[2])
    # large cap stones
    for (x0, y0, x1, y1) in [(0, 0, 9, 9), (10, 0, 19, 9), (0, 10, 5, 19), (6, 10, 15, 19), (16, 10, 19, 19)]:
        c.flat(c.rect(x0, y0, x1, y0), R[3]); c.flat(c.rect(x0, y0, x0, y1), mix(R[2], R[3], 0.5))
        c.flat(c.rect(x0, y1, x1, y1), R[1]); c.flat(c.rect(x1, y0, x1, y1), R[1])
    if stage == 1: c.pts([(3, 4), (4, 4), (4, 5), (13, 14), (14, 14), (13, 15)], mix(H(ac), R[2], 0.3))
    if stage == 2: c.pts([(14, 4), (15, 3), (15, 4)], "#bfefff"); c.px(4, 14, "#8ad0f0")
    if stage == 3: c.pts([(4, 4), (5, 5), (6, 5)], "#b8401a")
    return c

def wall_front(stage):
    fl, wl, ac = STAGES[stage]; c = C(20, 20); R = ramp(wl, 4, dark=0.55, light=0.35)
    # cap (top surface) rows 0-6, lip row 7, face 8-18, shadow 19
    c.flat(c.rect(0, 0, 19, 6), R[2]); c.flat(c.rect(0, 0, 19, 0), R[3]); c.flat(c.rect(9, 0, 9, 6), R[1])
    c.flat(c.rect(0, 6, 19, 6), mix(R[2], R[1], 0.5)); c.flat(c.rect(0, 7, 19, 7), R[3])
    face = mix(R[1], R[2], 0.35); bricks(c, 8, 18, face, R[0], mix(face, R[2], 0.6))
    c.flat(c.rect(0, 19, 19, 19), mix(R[0], H("#000000"), 0.4))
    if stage == 1:   # moss drips over the lip + a root
        m1, m2 = H("#5a7a52"), H("#7aa26a")
        c.flat(c.rect(0, 6, 19, 7), m1)
        for x, n in [(1, 2), (4, 4), (5, 2), (9, 3), (13, 5), (14, 3), (17, 2)]: c.flat(c.rect(x, 8, x, 7 + n), m1)
        c.pts([(2, 6), (3, 6), (10, 6), (11, 6), (15, 6)], m2)
        c.pts([(7, 12), (7, 13), (8, 14), (8, 15)], "#6a4a2a")
    if stage == 2:   # icicles + a glowing crystal in the face
        ic, ich = H("#9adfff"), H("#e8faff")
        for x, n in [(2, 3), (3, 2), (8, 4), (12, 2), (16, 3), (17, 1)]:
            c.flat(c.rect(x, 8, x, 7 + n), ic); c.px(x, 8, ich)
        c.pts([(11, 13), (12, 12), (12, 13), (13, 13), (12, 14)], "#6ac0e0"); c.px(12, 12, "#e8faff")
    if stage == 3:   # gold trim and a glowing crack
        g, gh = H("#c8902a"), H("#ffd25a")
        c.flat(c.rect(0, 7, 19, 8), g); c.flat(c.rect(0, 7, 19, 7), gh)
        for x in (4, 14): c.px(x, 8, "#ffe8a0")
    return c

def door(stage, locked):
    c = floor(stage, 0); fl, wl, ac = STAGES[stage]
    A = ramp(ac, 4)
    if not locked:
        c.flat(c.rect(2, 2, 17, 17), mix(H(fl), A[1], 0.55))
        c.flat(c.rect(2, 2, 17, 2), A[2]); c.flat(c.rect(2, 2, 2, 17), A[2])
        c.flat(c.rect(2, 17, 17, 17), A[0]); c.flat(c.rect(17, 2, 17, 17), A[0])
        ring = c.ell(10, 10, 6.5, 6.5) & ~c.ell(10, 10, 4.6, 4.6)   # glowing rune ring on the threshold
        c.flat(ring, A[2]); c.flat(ring & (c.X + c.Y < 18), A[3]); c.flat(c.ell(10, 10, 4.6, 4.6), mix(H(fl), A[1], 0.4))
        c.pts([(10, 1 + 2), (10, 16), (3, 10), (16, 10)], A[3])
    else:
        R = [H("#3a0a10"), H("#8a1a20"), H("#ff3a3a"), H("#ffb0a0")]
        c.flat(c.rect(1, 1, 18, 18), mix(H(fl), R[0], 0.6))
        c.flat(c.rect(1, 1, 18, 2), R[1]); c.flat(c.rect(1, 17, 18, 18), R[1])
        for x in (4, 9, 14):
            c.flat(c.rect(x, 3, x + 1, 16), R[2]); c.flat(c.rect(x, 3, x, 16), R[3])
        c.flat(c.rect(2, 9, 17, 10), R[1]); c.flat(c.rect(2, 9, 17, 9), R[2])
    return c

def crate():
    c = C(20, 20); W = ramp("#8a6236", 4)
    c.fill(c.rect(3, 3, 16, 7), W, shade=False); c.flat(c.rect(3, 3, 16, 3), W[3])           # top face
    c.flat(c.rect(3, 8, 16, 17), W[1])                                                          # front face
    for x in (3, 8, 12): c.flat(c.rect(x, 9, x + 3, 16), W[2]); c.flat(c.rect(x, 9, x, 16), W[3])
    c.flat(c.rect(3, 8, 16, 8), W[0]); c.flat(c.rect(3, 12, 16, 12), W[0])
    m = H("#9aa0a8"); c.pts([(3, 8), (16, 8), (3, 17), (16, 17), (3, 3), (16, 3)], m); c.pts([(4, 8), (15, 8)], "#d0d6dc")
    c.oc[c.a[:, :, 3] > 0] = H("#24140a"); c.outline()
    return c

def pit(stage):
    fl, wl, ac = STAGES[stage]; c = C(20, 20)
    deep = [H("#0b0a12"), H("#07070c"), H("#040408")]
    c.flat(c.rect(0, 0, 19, 19), deep[2])
    for y in range(4, 20):   # bayer-ish fade from lip to black
        for x in range(20):
            t = (y - 4) / 15; b = [[0, 2], [3, 1]][y % 2][x % 2] / 4
            c.a[y, x, :3] = deep[0] if t + b * 0.5 < 0.45 else deep[1] if t + b * 0.5 < 0.85 else deep[2]
    W = ramp(wl, 4, dark=0.5)
    c.flat(c.rect(0, 0, 19, 2), W[2]); c.flat(c.rect(0, 0, 19, 0), W[3]); c.flat(c.rect(0, 3, 19, 3), W[0])
    for x in (2, 7, 13, 17): c.px(x, 4, W[0])
    c.flat(c.rect(0, 0, 0, 19), mix(deep[0], W[0], 0.5)); c.flat(c.rect(19, 0, 19, 19), mix(deep[0], W[0], 0.5))
    return c

def ice():
    c = C(20, 20); c.flat(c.rect(0, 0, 19, 19), "#a8dcf0", alpha=150)
    for (x, y) in [(2, 2), (3, 2), (2, 3), (12, 5), (13, 5), (6, 13), (6, 14), (15, 15), (16, 15)]: c.px(x, y, "#e8faff", 200)
    for (x, y) in [(4, 9), (5, 8), (6, 7), (7, 7), (8, 6), (6, 8), (6, 9), (12, 12), (13, 13), (14, 13), (13, 11)]: c.px(x, y, "#ffffff", 230)
    for (x, y) in [(9, 16), (10, 16), (17, 3), (17, 4)]: c.px(x, y, "#7ac8e8", 180)
    return c

def lava(f):
    c = C(20, 20); cols = [H("#a02a10"), H("#e0501a"), H("#ff8a2a"), H("#ffc85a"), H("#fff0a0")]
    ph = f / 4 * TAU
    for y in range(20):
        for x in range(20):
            v = (math.sin(TAU * x / 20 + ph) + math.sin(TAU * y / 20 * 2 - ph) + math.sin(TAU * (x + y) / 20 + ph * 2) * 0.8) / 2.8
            i = 0 if v < -0.45 else 1 if v < -0.05 else 2 if v < 0.45 else 3
            c.a[y, x, :3] = cols[i]; c.a[y, x, 3] = 255
    for k, (bx, by) in enumerate([(5, 6), (14, 13), (12, 4)]):   # bubbles grow and pop
        st = (f + k) % 4
        if st == 1: c.pts([(bx, by)], cols[4])
        if st == 2: c.pts([(bx, by), (bx + 1, by), (bx, by + 1), (bx + 1, by + 1)], cols[3]); c.px(bx, by, cols[4])
        if st == 3: c.pts([(bx - 1, by), (bx + 2, by), (bx, by - 1), (bx + 1, by + 2)], cols[4])
    return c

def vent(state):
    c = floor(3, 0); R = [H("#1a0c08"), H("#3a1a12"), H("#5a2e20"), H("#8a5030")]
    glow = {"idle": H("#7a2a10"), "w0": H("#ff7a2a"), "w1": H("#ffd25a")}[state]
    hot = {"idle": H("#a83a14"), "w0": H("#ffd25a"), "w1": H("#fff4c0")}[state]
    rim = c.ell(10, 10, 8, 8); c.flat(rim, R[2]); c.flat(rim & (c.X + c.Y < 17), R[3]); c.flat(rim & (c.X + c.Y > 23), R[1])
    hole = c.ell(10, 10, 5.6, 5.6); c.flat(hole, R[0])
    c.flat(hole & c.ell(10, 11, 3.6, 3.2), glow); c.flat(c.ell(10, 11, 1.6, 1.4), hot)
    for x in (7, 10, 13): c.flat(c.rect(x, 5, x, 15) & hole, R[1])   # grate bars
    if state != "idle": c.flat(rim & ((c.X + c.Y) % 4 == 0), glow)
    return c

def build_tiles():
    for s in (1, 2, 3):
        for v in range(4): save(f"tiles/s{s}_floor_{v}.png", floor(s, v))
        save(f"tiles/s{s}_wall_top.png", wall_top(s)); save(f"tiles/s{s}_wall_front.png", wall_front(s))
        save(f"tiles/s{s}_door_open.png", door(s, False)); save(f"tiles/s{s}_door_locked.png", door(s, True))
        save(f"tiles/s{s}_crate.png", crate()); save(f"tiles/s{s}_pit.png", pit(s))
    save("tiles/s2_ice.png", ice())
    save("tiles/s3_vent_idle.png", vent("idle")); save("tiles/s3_vent_warn.png", [vent("w0"), vent("w1")])
    save("tiles/s3_lava.png", [lava(f) for f in range(4)])

# =====================================================================  PLAYER (24x24, facing right, feet y=21)
ARM = "#4a8aff"; VIS = "#e8eeff"
def player(pose="idle", f=0):
    c = C(24, 24)
    dy = {"idle": [0, 1], "walk": [0, -1, 0, -1], "hurt": [0]}.get(pose, [0])[f % (2 if pose == "idle" else 4 if pose == "walk" else 1)]
    A = ramp(ARM, 4); G = ramp("#3a4660", 4); V = ramp(VIS, 4)
    if pose == "roll":
        ang = f / 4 * TAU
        ball = c.ell(12, 14.5, 7, 7); c.fill(ball, A)
        bx, by = 12 + math.cos(ang - 0.6) * 3.5, 14.5 + math.sin(ang - 0.6) * 3.5
        c.fill(c.ell(bx, by, 2.6, 2.0), V, shade=False); c.px(int(bx), int(by) - 1, "#ffffff")
        for k in range(3):   # armour seams spinning
            a = ang + k * TAU / 3; c.px(int(12 + math.cos(a) * 5.5), int(14.5 + math.sin(a) * 5.5), A[0])
        c.pts([(5, 21), (6, 21), (18, 21), (19, 21)], "#6a7a9a")   # dust
        c.outline(); return c
    # legs (behind body)
    lx = {"idle": [(9, 13), (9, 13)], "walk": [(8, 14), (10, 12), (14, 8), (12, 10)], "hurt": [(8, 12)]}[pose][f % (2 if pose == "idle" else 4 if pose == "walk" else 1)]
    for i, x in enumerate(lx):
        lift = 1 if pose == "walk" and ((f in (0,) and i == 1) or (f == 2 and i == 0)) else 0
        c.fill(c.rect(x, 17 + dy, x + 2, 20 - lift), G, shade=False); c.flat(c.rect(x, 20 - lift, x + 2, 21 - lift), "#1c2232")
        c.flat(c.rect(x, 17 + dy, x, 19 - lift), G[1])
    # backpack / thruster
    c.fill(c.rect(4, 10 + dy, 7, 16 + dy), G); c.px(5, 16 + dy, "#ff9a3a"); c.px(6, 16 + dy, "#ffd25a")
    # torso
    c.fill(c.ell(12, 14.5 + dy, 5.5, 4.2), A)
    c.flat(c.rect(8, 16 + dy, 15, 16 + dy), G[2]); c.px(12, 16 + dy, "#ffd25a")   # belt + buckle
    # helmet
    hx = 11 if pose == "hurt" else 12
    c.fill(c.ell(hx + 0.5, 7.5 + dy, 6, 5.5), A)
    vis = c.rect(hx + 1, 6 + dy, hx + 5, 9 + dy) & c.ell(hx + 0.5, 7.5 + dy, 6, 5.5)
    c.fill(vis, V, shade=False); c.flat(c.rect(hx + 1, 9 + dy, hx + 5, 9 + dy), V[0])
    c.pts([(hx + 2, 6 + dy), (hx + 3, 6 + dy)], "#ffffff"); c.flat(c.rect(hx + 1, 6 + dy, hx + 1, 9 + dy), V[1])
    c.pts([(hx - 1, 3 + dy), (hx, 2 + dy)], A[3]); c.px(hx - 3, 2 + dy, A[0]); c.px(hx - 3, 1 + dy, "#ffd25a")   # antenna
    # front arm (hand at weapon height)
    c.fill(c.rect(13, 12 + dy, 16, 14 + dy), A, shade=False); c.flat(c.rect(16, 12 + dy, 17, 14 + dy), G[2])
    if pose == "hurt":
        c.a[:, :, :3] = (c.a[:, :, :3].astype(int) * 0.55 + np.array([255, 90, 90]) * 0.45).astype(np.uint8) * (c.a[:, :, 3:4] > 0)
        c.pts([(hx + 2, 7), (hx + 4, 7)], "#ff3a3a")
    c.outline(); return c

def build_player():
    save("player/player_idle.png", [player("idle", f) for f in range(2)])
    save("player/player_walk.png", [player("walk", f) for f in range(4)])
    save("player/player_roll.png", [player("roll", f) for f in range(4)])
    save("player/player_hurt.png", [player("hurt", 0)])

# =====================================================================  WEAPONS (pointing right, grip x=2, y=centre)
STEEL = "#5a6478"; DARK = "#2a3040"
def gun(w, h, draw):
    c = C(w, h); draw(c, h // 2); c.outline(); return c

def W_pistol(c, m):
    c.fill(c.rect(3, m - 3, 13, m), ramp("#ffd25a")); c.fill(c.rect(3, m, 6, m + 3), ramp(DARK)); c.flat(c.rect(7, m + 1, 8, m + 1), DARK)
    c.flat(c.rect(14, m - 2, 14, m - 1), "#fff4c0"); c.px(5, m - 2, "#ffffff")
def W_shotgun(c, m):
    c.fill(c.rect(5, m - 3, 20, m - 1), ramp(STEEL)); c.fill(c.rect(9, m, 19, m + 1), ramp("#ff8a5a"))
    c.fill(c.poly([(1, m - 2), (6, m - 3), (6, m + 2), (1, m + 3)]), ramp("#8a5a32")); c.flat(c.rect(21, m - 3, 21, m - 1), "#ffd0b0")
def W_smg(c, m):
    c.fill(c.rect(3, m - 3, 15, m), ramp("#9dff6a")); c.fill(c.rect(15, m - 2, 18, m - 1), ramp(STEEL))
    c.fill(c.rect(4, m + 1, 6, m + 3), ramp(DARK)); c.fill(c.rect(9, m + 1, 11, m + 4), ramp(STEEL)); c.px(12, m - 2, "#e8ffd0")
def W_rail(c, m):
    c.fill(c.rect(3, m - 3, 14, m + 1), ramp(STEEL)); c.fill(c.rect(14, m - 2, 22, m), ramp("#6ae0ff"))
    for x in (6, 9, 12): c.flat(c.rect(x, m - 2, x, m), "#6ae0ff")
    c.fill(c.rect(4, m + 1, 6, m + 3), ramp(DARK)); c.flat(c.rect(22, m - 1, 22, m - 1), "#ffffff")
def W_rocket(c, m):
    c.fill(c.rect(3, m - 4, 19, m + 1), ramp("#ff5a7a")); c.fill(c.rect(19, m - 5, 22, m + 2), ramp(STEEL))
    c.flat(c.rect(20, m - 3, 22, m), "#1a1018"); c.fill(c.rect(7, m + 2, 9, m + 4), ramp(DARK)); c.flat(c.rect(5, m - 3, 15, m - 3), "#ffb0c0")
    c.pts([(11, m - 2), (12, m - 2), (11, m - 1), (12, m - 1)], "#ffd25a")
def W_trident(c, m):   # crossbow
    c.fill(c.rect(3, m - 1, 16, m + 1), ramp("#7a5a3a")); c.fill(c.thick([(14, m - 5), (17, m), (14, m + 5)], 2), ramp("#c48aff"), shade=False)
    c.line(14, m - 5, 6, m, "#e8e0ff"); c.line(14, m + 5, 6, m, "#e8e0ff")
    for d in (-2, 0, 2): c.flat(c.rect(10, m + d, 19, m + d), "#c48aff"); c.px(19, m + d, "#ffffff")
def W_sword(c, m):
    c.fill(c.rect(1, m - 2, 6, m + 1), ramp("#5a6478")); c.flat(c.rect(6, m - 3, 7, m + 2), "#a0a8b8")
    c.fill(c.rect(8, m - 2, 30, m + 1), ramp("#7affff"), oc="#0a4a5a"); c.flat(c.rect(8, m - 1, 29, m), "#e8ffff"); c.px(30, m - 1, "#ffffff")
def W_flamer(c, m):
    c.fill(c.ell(7, m - 1, 4, 3.5), ramp("#ff9a3a")); c.fill(c.rect(10, m - 2, 20, m), ramp(STEEL)); c.fill(c.rect(20, m - 3, 21, m + 1), ramp(DARK))
    c.fill(c.rect(3, m + 2, 5, m + 5), ramp(DARK)); c.pts([(5, m - 3), (6, m - 3)], "#ffe0a0"); c.px(14, m - 2, "#ff9a3a")
def W_gatling(c, m):
    c.fill(c.rect(3, m - 4, 9, m + 2), ramp("#ffe066")); c.fill(c.rect(9, m - 4, 21, m + 2), ramp(STEEL))
    for y in (m - 3, m - 1, m + 1): c.flat(c.rect(10, y, 22, y), DARK); c.px(22, y, "#ffe066")
    c.flat(c.rect(14, m - 4, 15, m + 2), "#ffe066"); c.fill(c.rect(5, m + 3, 7, m + 5), ramp(DARK))
def W_sniper(c, m):
    c.fill(c.poly([(1, m - 1), (8, m - 2), (8, m + 2), (1, m + 3)]), ramp("#6a5a4a")); c.fill(c.rect(8, m - 1, 28, m), ramp("#e8f0ff"))
    c.fill(c.rect(10, m - 4, 16, m - 2), ramp(STEEL)); c.flat(c.rect(16, m - 4, 16, m - 3), "#6ae0ff"); c.fill(c.rect(10, m + 1, 11, m + 3), ramp(DARK))
def W_staff(col, tip):
    def d(c, m):
        c.fill(c.rect(1, m - 1, 17, m), ramp("#6a4a8a" if tip == "thunder" else "#4a6a8a"))
        for x in (4, 9, 14): c.flat(c.rect(x, m - 1, x, m), "#c8b070")
        if tip == "thunder":
            c.fill(c.ell(20, m, 3.4, 3.4), ramp(col)); c.pts([(20, m - 1), (19, m)], "#ffffff")
            c.pts([(17, m - 4), (18, m - 3), (22, m + 3), (23, m + 4)], "#e8f0ff")
        else:
            c.fill(c.poly([(17, m), (20, m - 4), (23, m), (20, m + 4)]), ramp(col)); c.flat(c.rect(19, m - 2, 19, m), "#ffffff")
    return d
def W_bouncer(c, m):
    c.fill(c.ell(7, m, 5, 4.4), ramp("#ff7ad8")); c.fill(c.rect(11, m - 2, 16, m + 1), ramp("#ffd25a")); c.flat(c.rect(16, m - 3, 16, m + 2), "#ff7ad8")
    c.pts([(5, m - 2), (6, m - 3)], "#ffe0f4"); c.fill(c.rect(4, m + 4, 6, m + 5), ramp("#7a3a6a"))
def W_orb(c, m):
    c.fill(c.rect(2, m - 2, 10, m + 1), ramp(STEEL)); c.fill(c.rect(3, m + 1, 5, m + 4), ramp(DARK))
    c.fill(c.ell(15, m - 0.5, 4.2, 4.2), ramp("#5affc8")); c.pts([(14, m - 2), (13, m - 1)], "#e8fff4")
    c.flat(c.rect(10, m - 4, 11, m - 3), "#5affc8"); c.flat(c.rect(10, m + 3, 11, m + 4), "#5affc8")

WEAPONS = {"pistol": (16, 10, W_pistol), "shotgun": (22, 10, W_shotgun), "smg": (20, 12, W_smg), "rail": (24, 10, W_rail), "rocket": (24, 12, W_rocket),
           "trident": (20, 12, W_trident), "sword": (32, 8, W_sword), "flamer": (22, 12, W_flamer), "gatling": (24, 12, W_gatling), "sniper": (30, 10, W_sniper),
           "thunder": (24, 10, W_staff("#a8b8ff", "thunder")), "bouncer": (18, 12, W_bouncer), "frost": (24, 10, W_staff("#9adfff", "frost")), "orb": (20, 12, W_orb)}
def build_weapons():
    for k, (w, h, d) in WEAPONS.items(): save(f"weapons/{k}.png", gun(w, h, d))

# =====================================================================  ENEMIES (facing right)
def eyes(c, pts, col="#141020", glint=None, w=1, h=2):
    for x, y in pts:
        c.flat(c.rect(x, y, x + w - 1, y + h - 1), col)
        if glint: c.px(x, y, glint)

def slime(S, base, f, magma=False):
    c = C(S, S); R = ramp(base)
    rx, ry, lift = [(0.38, 0.30, 0), (0.44, 0.23, 0), (0.33, 0.36, 0.10), (0.37, 0.31, 0.04)][f]
    bot = S - 3 - lift * S; cx = S / 2; cy = bot - ry * S
    body = c.ell(cx, cy, rx * S, ry * S) & (c.Y < bot); c.fill(body, R)
    c.edge(body, R[0], "b")
    if magma:
        crust = ramp("#4a2a22")
        for ox, oy, r in [(-0.15, -0.15, 0.13), (0.12, -0.2, 0.09), (-0.05, 0.05, 0.08)]:
            m = c.ell(cx + ox * S, cy + oy * S, r * S * 1.2, r * S * 0.8) & body; c.fill(m, crust, shade=False); c.edge(m, crust[3], "t")
        c.pts([(int(cx - 0.02 * S), int(cy - 0.05 * S)), (int(cx - 0.02 * S) + 1, int(cy - 0.05 * S))], "#ffe070")
    hx, hy = int(cx - rx * S * 0.5), int(cy - ry * S * 0.55)
    c.pts([(hx, hy), (hx + 1, hy), (hx, hy + 1)] if S >= 26 else [(hx, hy)], mix(R[3], H("#ffffff"), 0.6))
    ew, eh = (2, 3) if S >= 26 else (1, 2)
    ex = int(cx + rx * S * 0.15); ey = int(cy - ry * S * 0.15)
    eyes(c, [(ex, ey), (ex + ew + (2 if S >= 26 else 1), ey)], "#14201a" if not magma else "#2a0a04", "#ffffff" if S >= 26 else None, ew, eh)
    if S >= 26 and not magma: c.flat(c.rect(ex + 1, ey + eh + 1, ex + ew + 2, ey + eh + 1), R[0])
    c.outline(); return c

def archer(f):
    c = C(28, 28); B = ramp("#e8e0c8", 4); dy = [0, 1, 0, 1][f]; draw = [0, 1, 2, 1][f]
    # legs
    lx = [(12, 15), (13, 14), (11, 16), (13, 14)][f]
    for x0, x1 in ((12, lx[0]), (15, lx[1])):
        c.flat(c.thick([(x0, 20 + dy), (x1, 24)], 1), B[1]); c.flat(c.rect(x1 - 1, 25, x1 + 1, 25), B[0])
    c.fill(c.rect(11, 19 + dy, 16, 20 + dy), B)                                   # pelvis
    c.fill(c.ell(13.5, 15.5 + dy, 4, 3.6), B); c.flat(c.rect(11, 15 + dy, 16, 15 + dy), B[0]); c.flat(c.rect(11, 17 + dy, 15, 17 + dy), B[0])   # ribs
    c.flat(c.rect(13, 13 + dy, 13, 18 + dy), B[2])
    c.fill(c.rect(7, 12 + dy, 10, 17 + dy), ramp("#6a4a2a"))                       # quiver
    c.pts([(7, 10 + dy), (8, 11 + dy), (9, 10 + dy)], "#e8e0c8"); c.px(8, 9 + dy, "#ff6a4a")
    c.fill(c.ell(15, 7.5 + dy, 5, 4.6), B); c.fill(c.rect(13, 11 + dy, 18, 12 + dy), B, shade=False)   # skull + jaw
    c.flat(c.rect(14, 12 + dy, 14, 12 + dy), B[0]); c.flat(c.rect(16, 12 + dy, 16, 12 + dy), B[0])
    eyes(c, [(15, 6 + dy), (18, 6 + dy)], "#1a1010", None, 2, 2); c.px(16, 7 + dy, "#ff5a3a"); c.px(19, 7 + dy, "#ff5a3a")
    # bow + string + arm
    bow = c.thick([(20, 8), (22, 11), (23, 16), (22, 21), (20, 24)], 1); c.flat(bow, "#9a6a3a")
    c.pts([(20, 8), (20, 24)], "#d8b080")
    sx = 20 - draw * 2
    c.flat(c.thick([(20, 9), (sx, 16), (20, 23)], 1), "#c8c8d0", noline=True)
    c.flat(c.thick([(15, 15 + dy), (sx, 16)], 1), B[2])
    if draw: c.flat(c.rect(sx, 16, 25, 16), "#b8a888"); c.px(25, 16, "#e8e8f0"); c.px(26, 16, "#e8e8f0")
    c.outline(); return c

def charger(f):
    c = C(36, 36); R = ramp("#d4884a"); dy = [0, -1, 0, -1][f]
    legs = [(8, 0), (12, 2), (20, 2), (24, 0)] if f % 2 == 0 else [(8, 2), (12, 0), (20, 0), (24, 2)]
    for i, (x, lift) in enumerate(legs):
        col = R[1] if i in (1, 3) else R[2]
        c.fill(c.rect(x, 24 + dy, x + 2, 29 - lift), ramp(mix(H("#d4884a"), (0, 0, 0), 0.15 if i in (1, 3) else 0)), shade=False)
        c.flat(c.rect(x, 29 - lift, x + 2, 30 - lift), "#3a2418")
    c.flat(c.thick([(5, 19 + dy), (2, 15 + dy)], 1), R[1]); c.flat(c.rect(1, 13 + dy, 2, 15 + dy), "#7a4a2a")   # tail
    body = c.ell(15, 20 + dy, 11, 7); c.fill(body, R)
    c.fill(c.ell(20, 15 + dy, 6, 4.5) & ~c.rect(0, 20 + dy, 36, 36), ramp("#7a4a2a"))   # mane
    for x in range(8, 22, 4): c.px(x, 15 + dy, R[1])
    c.fill(c.ell(26, 20 + dy, 5.5, 5), R); c.fill(c.ell(30.5, 22 + dy, 3, 2.6), ramp("#ecb488"))
    c.pts([(32, 21 + dy), (32, 23 + dy)], "#3a2418")
    I = ramp("#f0e6c8")
    c.fill(c.poly([(23, 16 + dy), (25, 14 + dy), (28, 9 + dy), (30, 5 + dy), (29, 10 + dy), (26, 16 + dy)]), I, shade=False); c.px(30, 5 + dy, "#ffffff")
    c.fill(c.poly([(26, 17 + dy), (29, 14 + dy), (32, 10 + dy), (34, 7 + dy), (33, 12 + dy), (29, 17 + dy)]), I); c.px(34, 7 + dy, "#ffffff")
    eyes(c, [(28, 18 + dy)], "#1a0a04", None, 2, 1); c.px(29, 18 + dy, "#ffd25a")
    c.outline(); return c

def turret(f):
    c = C(34, 34); S = ramp("#8a8ad4", 4, dark=0.5)
    c.fill(c.poly([(6, 12), (28, 12), (28, 29), (6, 29)]), S[1:] + [mix(S[3], H("#ffffff"), 0.3)], shade=False)
    c.flat(c.rect(6, 12, 28, 29), S[1]); c.flat(c.rect(6, 7, 28, 12), S[2]); c.flat(c.rect(6, 7, 28, 7), S[3]); c.flat(c.rect(6, 7, 6, 12), S[3])
    c.flat(c.rect(6, 13, 28, 13), S[0]); c.flat(c.rect(6, 29, 28, 29), S[0]); c.flat(c.rect(28, 7, 28, 29), S[0])
    for x0, y0 in [(8, 15), (8, 24), (24, 15), (24, 24)]: c.flat(c.rect(x0, y0, x0 + 1, y0 + 2), S[3] if f else S[2])
    core = ramp("#ff5a8a" if f else "#c84a7a"); c.fill(c.ell(17.5, 21, 5.2, 5.2), ramp("#2a2a4a"), shade=False)
    c.fill(c.ell(17.5, 21, 3.6 + f * 0.6, 3.6 + f * 0.6), core); c.pts([(16, 19), (17, 19), (16, 20)], "#ffe0ec")
    c.fill(c.poly([(15, 7), (17, 1), (20, 7)]), ramp("#a8a8ff")); c.px(17, 2, "#ffffff")
    for x in (10, 13, 21, 24): c.px(x, 9, "#c8c8ff" if f else S[1])
    c.outline(); return c

def sporecap(f):
    c = C(32, 32); R = ramp("#c87ad4"); St = ramp("#e8dcc8")
    rx, ry, cy = [(12, 8, 13), (12.5, 7, 14), (13.5, 8.5, 12), (12, 8, 13)][f]
    c.fill(c.rect(12, 17, 20, 27), St); c.flat(c.rect(12, 17, 20, 18), St[0])
    eyes(c, [(16, 21), (19, 21)], "#2a1030", None, 1, 2); c.flat(c.rect(17, 24, 18, 24), St[0])
    c.flat(c.rect(11, 27, 21, 27), St[1])
    cap = c.ell(16, cy, rx, ry) & (c.Y <= cy + 3); c.fill(cap, R)
    c.flat(cap & (c.Y == cy + 3), ramp("#7a3a8a")[1])
    for sx, sy in [(10, cy - 3), (16, cy - 6), (21, cy - 2), (14, cy)]:
        c.flat(c.rect(int(sx), int(sy), int(sx) + 1, int(sy) + 1) & cap, "#f4dcf8")
    if f in (2, 3):
        o = 0 if f == 2 else -3
        for sx, sy in [(5, 6 + o), (26, 5 + o), (9, 2 + o), (22, 1 + o), (16, 3 + o)]:
            if sy >= 0: c.pts([(sx, sy), (sx + 1, sy)], "#e8b0f0")
    c.outline(); return c

def bomber(f):
    c = C(26, 26); R = ramp("#ff6a4a"); dk = ramp("#3a2030")
    for i, x in enumerate((8, 12, 16)):
        l = (i + f) % 2
        c.flat(c.thick([(x, 19), (x - 1 + l * 2, 22)], 1), dk[1]); c.flat(c.thick([(x, 11), (x - 1 + l * 2, 8 if x != 12 else 9)], 1), dk[1])
    c.fill(c.ell(20, 15, 3.6, 3.4), dk); c.px(22, 14, "#ffd25a"); c.px(22, 16, "#ffd25a")
    c.flat(c.thick([(23, 13), (25, 11)], 1), dk[2]); c.flat(c.thick([(23, 17), (25, 19)], 1), dk[2])
    sh = c.ell(12, 15, 8.4, 6.6); c.fill(sh, R); c.flat(c.rect(4, 15, 20, 15) & sh, R[0])
    for x, y in [(8, 12), (14, 12), (9, 18), (15, 18)]: c.flat(c.rect(x, y, x + 1, y), R[0])
    c.pts([(7, 11), (8, 10)], "#ffd0c0")
    c.flat(c.thick([(12, 9), (11, 6), (12, 4)], 1), "#8a6a4a")
    spark = [[(12, 3), (12, 2), (13, 3), (11, 3)], [(12, 3), (13, 2), (11, 2)], [(12, 3), (12, 1), (14, 3), (10, 3)], [(12, 3), (13, 4), (11, 2)]][f]
    c.pts(spark[1:], "#ffd25a"); c.px(*spark[0], "#ffffff")
    c.outline(); return c

def wisp(f, fire=False):
    c = C(26, 26); R = ramp("#ffb04a" if fire else "#b8a8ff")
    w = [0, 1, 0, -1][f]
    if fire:
        fl = [(7, 17), (9, 7 + w), (11, 12), (13, 3 - w), (15, 11), (18, 6 + w), (20, 16), (19, 21), (8, 21)]
        body = c.poly(fl) | c.ell(13.5, 17, 6.8, 5.5); c.fill(body, [H("#c8401a"), H("#ff7a2a"), H("#ffb04a"), H("#ffe8a0")], alpha=235, oc="#4a1408")
        c.fill(c.ell(13.5, 17.5, 3.4, 3), ramp("#fff0c0"), shade=False, alpha=255)
        eyes(c, [(14, 15), (17, 15)], "#4a1408", None, 1, 2)
    else:
        tail = c.poly([(9, 12), (17, 16), (12, 20), (6 + w, 23), (3, 21 - w), (6, 16)])
        body = c.ell(15, 10.5, 7, 6.5) | tail; c.fill(body, R, alpha=215, oc="#2a2050")
        eyes(c, [(16, 8), (19, 8)], "#1a1040", None, 1, 3); c.pts([(17, 13), (18, 13)], "#1a1040")
        c.pts([(11, 6), (12, 5)], "#ffffff", 235)
    c.outline(); return c

def icebat(f):
    c = C(24, 24); R = ramp("#9adfff"); Wg = ramp("#4a8ab8")
    tip = [3, 9, 16, 9][f]
    for side in (-1, 1):
        pts = [(12 + side * 3, 10), (12 + side * 9, tip), (12 + side * 11, tip + 3), (12 + side * 8, 14), (12 + side * 5, 13), (12 + side * 3, 14)]
        c.fill(c.poly(pts), Wg)
        c.flat(c.thick([(12 + side * 3, 10), (12 + side * 9, tip)], 1), Wg[3])
    c.fill(c.ell(12, 12, 3.6, 4.2), R)
    c.fill(c.poly([(9, 9), (9, 5), (11, 8)]), ramp("#e8faff"), shade=False); c.fill(c.poly([(13, 8), (15, 4), (15, 9)]), ramp("#e8faff"), shade=False)
    eyes(c, [(12, 11), (14, 11)], "#10203a", None, 1, 1); c.px(13, 14, "#ffffff")
    c.outline(); return c

def frostgolem(f):
    c = C(42, 42); R = ramp("#7ab0d4", 4, dark=0.55); I = ramp("#e0f8ff")
    sw = [0, 1, 0, -1][f]
    for x, l in ((15, max(0, sw)), (25, max(0, -sw))):
        c.fill(c.ell(x, 34 - l, 4.5, 4), R); c.flat(c.rect(x - 4, 38 - l, x + 4, 38 - l), R[0])
    c.fill(c.ell(8, 25 - sw, 4.5, 7.5), R); c.fill(c.ell(8, 32 - sw, 4.2, 3.6), R)
    c.fill(c.ell(20, 23, 12, 10.5), R)
    c.fill(c.ell(23, 13, 6.5, 5.5), R)
    c.flat(c.rect(20, 11, 30, 11), R[0])
    c.pts([(24, 12), (25, 12), (28, 12), (29, 12)], "#e8ffff"); c.pts([(24, 13), (28, 13)], "#6ae0ff")
    for x, y in [(14, 24), (15, 25), (18, 29), (24, 27), (25, 28)]: c.px(x, y, R[0])
    for pts in ([(10, 15), (12, 6), (15, 14)], [(15, 13), (18, 3), (20, 12)], [(29, 16), (33, 9), (34, 17)]):
        c.fill(c.poly(pts), I); c.px(pts[1][0], pts[1][1] + 1, "#ffffff")
    c.fill(c.ell(33, 26 + sw, 5, 8), R); c.fill(c.ell(34, 33 + sw, 4.8, 4), R)
    c.fill(c.poly([(34, 21 + sw), (37, 16 + sw), (38, 22 + sw)]), I)
    c.outline(); return c

def icemage(f):
    c = C(28, 28); R = ramp("#cfe8ff"); D = ramp("#5a8ab8"); sw = [0, 1, 0, -1][f]
    c.fill(c.poly([(9, 12), (18, 12), (22 + sw, 25), (5 + sw, 25)]), R)
    c.flat(c.rect(5, 24, 22, 25) & c.poly([(9, 12), (18, 12), (22 + sw, 25), (5 + sw, 25)]), D[1])
    c.flat(c.rect(9, 17, 18, 17) & c.poly([(9, 12), (18, 12), (22, 25), (5, 25)]), D[2])
    c.fill(c.ell(13.5, 9, 5.5, 5.3), R); c.fill(c.ell(15.5, 10, 3, 2.6), ramp("#1a2a40"), shade=False)
    c.pts([(15, 9), (17, 9)], "#7af0ff")
    c.flat(c.rect(21, 7, 21, 25), "#3a4a6a"); c.flat(c.rect(18, 15, 20, 16), R[1])
    g = f % 2
    c.fill(c.poly([(21, 1), (23, 4), (21, 7), (19, 4)]), ramp("#7ae8ff" if not g else "#bff4ff")); c.px(21, 3, "#ffffff")
    if g: c.pts([(17, 2), (25, 3), (24, 7)], "#bff4ff")
    c.outline(); return c

def salamander(f):
    c = C(34, 34); R = ramp("#ff5a3a"); w = [0, 1, 0, -1][f]
    for x, y, d in [(11, 15, -1), (21, 15, -1), (11, 24, 1), (21, 24, 1)]:
        o = (1 if (x == 11) == (f % 2 == 0) else -1)
        c.flat(c.thick([(x, 20), (x + o * 2, y + d)], 2), R[1]); c.flat(c.rect(x + o * 2 - 1, y + d, x + o * 2 + 1, y + d), "#5a1408")
    tail = c.poly([(9, 18), (9, 22), (5, 21 + w), (1, 17 + w * 2), (3, 17 + w)]); c.fill(tail, R)
    fl = [(1, 17 + w * 2), (0, 14 + w * 2), (2, 12), (3, 15 + w)]
    c.fill(c.poly([(0, 18 + w * 2), (0, 13 + w * 2), (3, 15), (4, 18 + w)]), [H("#c8401a"), H("#ff9a3a"), H("#ffd25a"), H("#fff0a0")])
    c.fill(c.ell(17, 20, 9, 4.6), R); c.flat(c.rect(10, 23, 24, 23) & c.ell(17, 20, 9, 4.6), "#ffb07a")
    for x in (12, 16, 20): c.flat(c.rect(x, 18, x + 1, 18), R[0])
    c.fill(c.ell(27, 19, 4.6, 3.6), R); c.px(29, 18, "#ffd25a"); c.px(29, 17, "#1a0804"); c.flat(c.rect(29, 21, 31, 21), R[0])
    c.outline(); return c

def cultist(f):
    c = C(28, 28); R = ramp("#d44a6a"); G = "#e8b03a"; sw = [0, 1, 0, -1][f]
    robe = c.poly([(9, 11), (18, 11), (22 + sw, 26), (5 + sw, 26)]); c.fill(robe, R)
    c.flat(c.rect(13, 13, 14, 26) & robe, G); c.flat(c.rect(5, 25, 22, 26) & robe, G); c.flat(c.rect(13, 13, 13, 26) & robe, "#ffe08a")
    c.fill(c.ell(13.5, 8, 5.5, 5.3), ramp("#a8304e")); c.fill(c.ell(15.5, 9, 3, 2.6), ramp("#2a0a14"), shade=False)
    c.pts([(15, 8), (17, 8)], "#ffb03a"); c.px(13, 2, G); c.px(14, 3, G)
    c.flat(c.rect(17, 14, 20, 16), R[1])
    rr = [2.4, 2.9, 3.3, 2.9][f]
    c.fill(c.ell(22, 14, rr, rr), [H("#c8401a"), H("#ff7a2a"), H("#ffb04a"), H("#fff0a0")]); c.px(21, 13, "#ffffff")
    c.outline(); return c

ENEMIES = {
    "slime": lambda f: slime(32, "#6cd46c", f), "slimelet": lambda f: slime(20, "#9be89b", f),
    "magmaslime": lambda f: slime(32, "#ff7a3a", f, True), "magmalet": lambda f: slime(20, "#ffb05a", f, True),
    "archer": archer, "charger": charger, "turret": turret, "sporecap": sporecap, "bomber": bomber,
    "wisp": lambda f: wisp(f), "firewisp": lambda f: wisp(f, True), "icebat": icebat, "frostgolem": frostgolem,
    "icemage": icemage, "salamander": salamander, "cultist": cultist}
def build_enemies():
    for k, fn in ENEMIES.items(): save(f"enemies/{k}.png", [fn(f) for f in range(2 if k == "turret" else 4)])

# =====================================================================  BOSSES (76x76; idle 4f, attack 2f)
def boss1(f, atk=False):
    c = C(76, 76); St = ramp("#6e7c68", 4, dark=0.55); Ms = ramp("#7ab87a"); dy = [0, 1, 2, 1][f] if not atk else 0
    up = atk and f == 0; slam = atk and f == 1
    for x in (27, 49): c.fill(c.ell(x, 64, 7.5, 6.5), St); c.flat(c.rect(x - 7, 70, x + 7, 70), St[0])
    lf = (14, 22) if up else (13, 63) if slam else (14, 56 + dy); rf = (62, 20) if up else (64, 64) if slam else (62, 58 + dy)
    for (fx, fy), sx in ((lf, 18), (rf, 58)):
        c.fill(c.thick([(sx, 34 + dy), (fx, fy)], 11), St)
    body = c.ell(38, 41 + dy, 21, 17.5); c.fill(body, St)
    moss = body & (c.Y < 37 + dy + ((c.X * 7) % 5 - 2)); c.fill(moss, Ms, box=(38, 41 + dy, 21, 17.5))
    for x in range(20, 58, 4): c.flat(c.rect(x, 37 + dy + (x * 7) % 5 - 2, x, 39 + dy + (x * 3) % 3), Ms[1])
    for x, y in [(30, 48), (31, 49), (32, 49), (45, 52), (46, 51), (40, 44)]: c.px(x, y + dy, St[0])
    for (fx, fy) in (lf, rf):
        c.fill(c.ell(fx, fy, 8, 6.5), St); c.flat(c.rect(fx - 4, fy - 1, fx + 3, fy - 1), St[0])
    c.fill(c.ell(42, 21 + dy, 9.5, 8), St); c.fill(c.ell(42, 17 + dy, 9.5, 4.5) & ~c.ell(42, 22 + dy, 9.5, 5), Ms)
    c.flat(c.rect(36, 20 + dy, 50, 20 + dy), St[0])
    ec = "#ffffff" if atk else "#e8ff7a"
    c.flat(c.rect(41, 21 + dy, 43, 22 + dy), ec); c.flat(c.rect(47, 21 + dy, 49, 22 + dy), ec); c.pts([(42, 22 + dy), (48, 22 + dy)], "#a8d43a")
    c.flat(c.rect(41, 26 + dy, 49, 26 + dy), St[0])
    for mx, my, col, r in [(21, 27, "#d4583a", 4), (28, 23, "#e8784a", 3), (58, 30, "#a85ad4", 3.5)]:
        c.fill(c.rect(mx - 1, my + dy, mx + 1, my + 4 + dy), ramp("#e8dcc8"), shade=False)
        cap = c.ell(mx, my + dy, r + 1, r * 0.7) & (c.Y <= my + dy); c.fill(cap, ramp(col))
        c.pts([(mx - 1, my - 1 + dy), (mx + 1, my - 2 + dy)], "#ffe8e0")
    if slam:
        for x in range(4, 74, 6): c.px(x, 72, "#9aa890"); c.px(x + 1, 73, "#9aa890")
    c.outline(); return c

def boss2(f, atk=False):
    c = C(76, 76); R = ramp("#bfefff"); Hr = ramp("#8ac0e8"); Sk = ramp("#eef6ff"); dy = [0, -1, -2, -1][f] if not atk else -2
    gown = c.poly([(31, 34 + dy), (45, 34 + dy), (57, 62 + dy), (52, 68 + dy), (46, 63 + dy), (40, 69 + dy), (34, 63 + dy), (27, 69 + dy), (21, 62 + dy)])
    c.fill(c.ell(38, 26 + dy, 9, 13) & (c.Y > 22 + dy), Hr)
    c.fill(gown, R, box=(38, 52 + dy, 18, 18))
    for x0, x1 in ((34, 30), (42, 46), (38, 38)): c.flat(c.thick([(x0, 40 + dy), (x1, 62 + dy)], 1), R[1])
    c.flat(c.rect(30, 44 + dy, 46, 44 + dy) & gown, "#7ae8ff")
    c.fill(c.ell(38, 31 + dy, 6.5, 6), R)
    arms = [(31, 33, 22, 26), (45, 33, 54, 26)] if atk else [(32, 33, 27, 44), (44, 33, 49, 44)]
    for x0, y0, x1, y1 in arms: c.fill(c.thick([(x0, y0 + dy), (x1, y1 + dy)], 3), Sk)
    c.fill(c.ell(38, 20 + dy, 6.5, 7), Sk)
    c.fill(c.ell(37, 16 + dy, 7.5, 4.5) & (c.Y < 18 + dy), Hr)
    for hx in (31, 32, 44, 45): c.flat(c.rect(hx, 16 + dy, hx, 27 + dy) & c.ell(38, 22 + dy, 8.5, 9), Hr[1])   # hair framing the face
    eyes(c, [(37, 19 + dy), (41, 19 + dy)], "#1a3a6a", "#7ae8ff", 2, 2); c.pts([(36, 22 + dy), (43, 22 + dy)], "#ffc8dc")
    c.pts([(39, 24 + dy), (40, 24 + dy)], "#5a7aa8")
    Cr = ramp("#7ae8ff" if not atk else "#d8faff")
    for i, (x, h) in enumerate([(32, 4), (35, 7), (38, 10), (41, 7), (44, 4)]):
        c.fill(c.poly([(x - 1, 13 + dy), (x, 13 - h + dy), (x + 1, 13 + dy)]), Cr, shade=False); c.px(x, 13 - h + dy, "#ffffff")
    c.flat(c.rect(31, 13 + dy, 45, 13 + dy), Cr[1])
    rad = 26 if atk else 22
    for k in range(3):
        a = (f / 4 + k / 3) * TAU; sx, sy = 38 + math.cos(a) * rad, 40 + dy + math.sin(a) * rad * 0.55
        s = 3 if atk else 2.4
        c.fill(c.poly([(sx, sy - s * 1.6), (sx + s, sy), (sx, sy + s * 1.6), (sx - s, sy)]), ramp("#9adfff")); c.px(int(sx), int(sy - s), "#ffffff")
    c.outline(); return c

def boss3(f, atk=False):
    c = C(76, 76); Rk = ramp("#4a2420", 4, dark=0.5); L = [H("#a02a10"), H("#ff5a2a"), H("#ffb03a"), H("#fff0a0")]
    dy = [0, 1, 2, 1][f] if not atk else 0; pulse = f % 2 if not atk else 1
    for x in (27, 49): c.fill(c.ell(x, 64, 7.5, 6.5), Rk)
    up = atk and f == 0
    for (sx, fx, fy) in ((18, 12, 20 if up else 56 + dy), (58, 64, 20 if up else 56 + dy)):
        c.fill(c.thick([(sx, 34 + dy), (fx, fy)], 11), Rk)
    body = c.ell(38, 42 + dy, 21, 17); c.fill(body, Rk)
    belly = c.ell(38, 46 + dy, 11, 9); c.fill(belly, L[pulse:pulse + 3] + [L[3]] if pulse else L, box=(38, 44 + dy, 11, 9))
    for pts in ([(22, 34), (27, 40), (25, 47)], [(52, 33), (49, 40), (54, 46)], [(33, 54), (30, 58)], [(44, 55), (47, 59)]):
        c.flat(c.thick([(x, y + dy) for x, y in pts], 1), L[1 + pulse])
    for (sx, fx, fy) in ((18, 12, 20 if up else 56 + dy), (58, 64, 20 if up else 56 + dy)):
        c.fill(c.ell(fx, fy, 8, 6.5), Rk); c.pts([(fx - 3, fy - 2), (fx, fy - 3), (fx + 3, fy - 2)], L[2])
    I = ramp("#e8d0b0")
    c.fill(c.poly([(30, 22 + dy), (24, 16 + dy), (18, 6 + dy), (14, 2 + dy), (20, 12 + dy), (27, 25 + dy)]), I)
    c.fill(c.poly([(46, 22 + dy), (52, 16 + dy), (58, 6 + dy), (62, 2 + dy), (56, 12 + dy), (49, 25 + dy)]), I)
    c.pts([(14, 2 + dy), (15, 3 + dy), (62, 2 + dy), (61, 3 + dy)], "#5a3020")
    c.fill(c.ell(38, 25 + dy, 10, 8), Rk)
    c.flat(c.rect(31, 22 + dy, 35, 23 + dy), L[3]); c.flat(c.rect(41, 22 + dy, 45, 23 + dy), L[3]); c.pts([(31, 22 + dy), (45, 22 + dy)], L[2])
    mh = 4 if atk else 1
    c.fill(c.rect(33, 28 + dy, 43, 28 + mh + dy), L[1:], shade=False); c.flat(c.rect(33, 28 + dy, 43, 28 + dy), L[3])
    for x in (34, 37, 40, 43): c.px(x, 28 + dy, "#f0e0c8")
    c.outline(); return c

def build_bosses():
    for i, fn in ((1, boss1), (2, boss2), (3, boss3)):
        save(f"bosses/boss{i}_idle.png", [fn(f) for f in range(4)]); save(f"bosses/boss{i}_attack.png", [fn(f, True) for f in range(2)])

# =====================================================================  ITEMS
def heart_mask(c, cx, cy, s):
    return c.ell(cx - s * 0.5, cy - s * 0.15, s * 0.55, s * 0.5) | c.ell(cx + s * 0.5, cy - s * 0.15, s * 0.55, s * 0.5) | c.poly([(cx - s * 1.05, cy), (cx + s * 1.05, cy), (cx, cy + s * 1.05)])

def heart(S, base="#ff4a6a", empty=False):
    c = C(S, S); m = heart_mask(c, S / 2, S * 0.45, S * 0.42)
    if empty: c.flat(m, "#442530", oc="#140810"); c.flat(m & c.ell(S * 0.35, S * 0.32, S * 0.15, S * 0.12), "#5a3442")
    else:
        c.fill(m, ramp(base), oc="#3a0a1a"); hx, hy = int(S * 0.27), int(S * 0.28)
        c.pts([(hx, hy), (hx + 1, hy), (hx, hy + 1)] if S >= 12 else [(hx, hy)], "#ffd0dc")
    c.outline(); return c

def coin(f):
    c = C(10, 10); R = ramp("#ffd25a"); rx = [4.2, 3, 1, 3][f]
    m = c.ell(5, 5, rx, 4.4); c.fill(m, R, oc="#5a3a08")
    if f != 2: c.flat(c.rect(5, 3, 5, 6) & m, R[1]) if rx > 2 else None
    else: c.flat(m, R[1], oc="#5a3a08"); c.flat(c.rect(4, 1, 4, 8) & m, R[3])
    if f == 0: c.px(3, 3, "#fff8d0")
    c.outline(); return c

def crystal(f):
    c = C(12, 16); m = c.poly([(6, 1), (10, 6), (6, 14), (2, 6)]); R = ramp("#7ae8ff")
    c.flat(m, R[2], oc="#0a3a5a"); c.flat(m & (c.X < 6), R[3]); c.flat(m & (c.X >= 6) & (c.Y > 6), R[1]); c.flat(m & (c.Y == 6), R[2])
    sy = 2 + f * 3
    c.pts([(5, sy), (5, sy + 1)], "#ffffff") if sy < 13 else None
    c.outline(); return c

def chest(open_):
    c = C(24, 20); W = ramp("#a8701e"); G = ramp("#ffd25a")
    if open_:
        c.fill(c.rect(3, 1, 20, 5), W); c.flat(c.rect(3, 4, 20, 5), W[0])
        c.flat(c.rect(3, 7, 20, 9), "#2a1408"); c.pts([(8, 8), (9, 8), (13, 7), (14, 8), (16, 8)], "#ffd25a"); c.px(13, 6, "#fff0a0")
    c.fill(c.rect(3, 9, 20, 18), W); c.flat(c.rect(3, 9, 20, 9), W[3])
    for x in (5, 18): c.flat(c.rect(x, 9, x, 18), G[1])
    if not open_:
        c.fill(c.ell(11.5, 7, 9, 5) & (c.Y < 9), W); c.flat(c.rect(3, 8, 20, 9), G[2]); c.flat(c.rect(3, 8, 20, 8), G[3])
    c.fill(c.rect(10, 10, 13, 13), G, shade=False); c.px(11, 11, "#2a1408"); c.px(11, 12, "#2a1408")
    c.oc[c.a[:, :, 3] > 0] = H("#2a1406"); c.outline(); return c

def portal(f):
    c = C(40, 40)
    for y in range(40):
        for x in range(40):
            dx, dy = (x + 0.5 - 20) / 18, (y + 0.5 - 20) / 18; r = math.hypot(dx, dy)
            if r > 1: continue
            a = math.atan2(dy, dx); v = math.sin(a * 3 + r * 7 - f / 6 * TAU)
            col = ["#2a1a5a", "#4a3aa8", "#7a6aff", "#6ac8ff", "#e8f4ff"][min(4, int((v + 1) / 2 * 3.2 + (1 - r) * 1.6))]
            c.px(x, y, col, 255 if r < 0.8 else 190)
    c.px(20, 20, "#ffffff"); c.px(19, 20, "#ffffff"); c.px(20, 19, "#ffffff")
    return c

def shop_mat():
    c = C(24, 12); R = ramp("#6a3a5a")
    m = c.rect(2, 2, 21, 9); c.flat(m, R[2], oc="#1a0a14"); c.flat(c.rect(4, 4, 19, 7), R[1]); c.flat(c.rect(5, 5, 18, 6), "#c8903a")
    for x in range(3, 21, 3): c.px(x, 10, "#c8903a"); c.px(x, 1, "#c8903a")
    c.outline(); return c

def build_items():
    save("items/coin.png", [coin(f) for f in range(4)]); save("items/crystal.png", [crystal(f) for f in range(4)])
    save("items/heart_small.png", heart(12)); save("items/heart_big.png", heart(18))
    save("items/chest_closed.png", chest(False)); save("items/chest_open.png", chest(True))
    save("items/portal.png", [portal(f) for f in range(6)]); save("items/shop_mat.png", shop_mat())

# =====================================================================  RELICS 16x16
def relic(k):
    c = C(16, 16)
    if k == "power":
        c.fill(c.poly([(8, 1), (14, 4), (13, 11), (8, 14), (3, 11), (2, 4)]), ramp("#c83a3a")); c.fill(c.rect(6, 5, 10, 9), ramp("#ffd25a"), shade=False); c.flat(c.rect(6, 5, 10, 5), "#fff0a0"); c.flat(c.rect(7, 10, 9, 10), "#ffd25a")
    elif k == "haste":
        g = c.ell(8, 8, 6, 6)
        for a in range(8):
            ang = a / 8 * TAU; g |= c.rect(int(8 + math.cos(ang) * 6.5) - 1, int(8 + math.sin(ang) * 6.5) - 1, int(8 + math.cos(ang) * 6.5), int(8 + math.sin(ang) * 6.5))
        c.fill(g, ramp("#e8b03a")); c.fill(c.ell(8, 8, 2.4, 2.4), ramp("#4a3010"), shade=False)
    elif k == "split":
        c.fill(c.poly([(8, 2), (14, 13), (2, 13)]), ramp("#bfe8ff"), alpha=255)
        for i, col in enumerate(["#ff5a5a", "#ffd25a", "#5aff8a", "#5ab4ff"]): c.px(13 + (i % 2), 8 + i, col); c.px(14, 8 + i, col)
        c.pts([(7, 5), (6, 7)], "#ffffff")
    elif k == "pierce":
        c.fill(c.thick([(2, 13), (13, 2)], 2), ramp("#c8d0e0")); c.flat(c.rect(12, 2, 13, 3), "#ffffff"); c.fill(c.ell(3.5, 12.5, 2, 2), ramp("#c84a4a"))
    elif k == "bounce":
        for i, y in enumerate((3, 6, 9, 12)): c.fill(c.rect(3 + (i % 2), y, 12 + (i % 2), y + 1), ramp("#9aa8c0"))
        c.fill(c.ell(8, 2, 2.5, 1.6), ramp("#ff7ad8"))
    elif k == "seek":
        c.fill(c.ell(8, 8, 6.5, 4.2), ramp("#f0f0e8")); c.fill(c.ell(8, 8, 3, 3), ramp("#5affc8"), shade=False); c.flat(c.rect(7, 7, 8, 8), "#102a20"); c.px(7, 6, "#ffffff")
    elif k == "vamp":
        ring = c.ell(8, 10, 5, 4.5) & ~c.ell(8, 10, 3, 2.6); c.fill(ring, ramp("#c8a03a")); c.fill(c.poly([(8, 1), (11, 5), (8, 8), (5, 5)]), ramp("#e82a4a")); c.px(7, 3, "#ffc0c8")
    elif k == "heart":
        c2 = heart(16, "#e83a5a"); c.a = c2.a; return c
    elif k == "shield":
        c.fill(c.rect(4, 3, 11, 14), ramp("#3a6aa8")); c.flat(c.rect(6, 1, 9, 2), "#9aa8c0")
        for y in (11, 8, 5): c.flat(c.rect(5, y, 10, y + 1), "#7ad0ff")
        c.flat(c.rect(5, 5, 5, 12), "#c8f0ff")
    elif k == "boots":
        c.fill(c.poly([(4, 2), (9, 2), (9, 10), (14, 11), (14, 14), (4, 14)]), ramp("#8a5a3a")); c.flat(c.rect(4, 13, 14, 14), "#3a2418")
        c.fill(c.poly([(9, 4), (15, 1), (13, 5), (15, 6), (10, 8)]), ramp("#e8f4ff"))
    elif k == "crit":
        c.fill(c.rect(2, 3, 12, 13), ramp("#f0ece0")); c.flat(c.rect(3, 2, 13, 2), "#ffffff"); c.flat(c.rect(13, 3, 13, 12), "#a8a49a")
        for x, y in [(4, 5), (9, 5), (4, 10), (9, 10), (4, 7), (9, 7)]: c.flat(c.rect(x, y, x + 1, y), "#c82a3a")
    elif k == "burn":
        c.fill(c.ell(8, 9, 5.5, 5.5), [H("#a02a10"), H("#ff5a2a"), H("#ffb03a"), H("#fff0a0")]); c.pts([(8, 1), (7, 2), (8, 3), (11, 3), (12, 2), (4, 3)], "#ff9a3a")
    elif k == "big":
        c.fill(c.ell(8, 9, 6, 6), ramp("#9aa8c0")); c.fill(c.ell(8, 9, 3.5, 3.5), ramp("#ff5a7a"), shade=False); c.flat(c.rect(7, 1, 9, 3), "#ffd25a")
    elif k == "magnet":
        mg = c.ell(8, 7, 6, 6) & ~c.ell(8, 7, 3, 3) & (c.Y <= 9) | c.rect(2, 7, 4, 13) | c.rect(11, 7, 13, 13)
        c.fill(mg, ramp("#d43a3a")); c.flat(c.rect(2, 11, 4, 13), "#e8eef4"); c.flat(c.rect(11, 11, 13, 13), "#e8eef4")
    elif k == "frostheart":
        c2 = heart(16, "#7ad8ff"); c.a = c2.a; c.pts([(8, 4), (8, 5), (7, 5), (9, 5), (8, 6)], "#ffffff"); return c
    elif k == "lavaheart":
        c.flat(c.thick([(3, 1), (8, 6), (13, 1)], 1), "#c8a03a")
        c.fill(c.poly([(8, 5), (13, 9), (8, 15), (3, 9)]), [H("#a02a10"), H("#ff5a2a"), H("#ffb03a"), H("#fff0a0")]); c.px(7, 8, "#ffffff")
    elif k == "roll":
        c.fill(c.poly([(5, 2), (11, 2), (14, 14), (10, 12), (8, 14), (6, 12), (2, 14)]), ramp("#8a5ad4")); c.flat(c.rect(5, 2, 11, 3), "#ffd25a")
        c.pts([(6, 6), (6, 7), (7, 9)], "#c8a8ff")
    c.outline(); return c

def build_relics():
    for k in ["power", "haste", "split", "pierce", "bounce", "seek", "vamp", "heart", "shield", "boots", "crit", "burn", "big", "magnet", "frostheart", "lavaheart", "roll"]:
        save(f"relics/{k}.png", relic(k))

# =====================================================================  FX + UI
def bullet(S, base, core="#ffffff", oc=None):
    c = C(S, S); m = c.ell(S / 2, S / 2, S / 2 - 1, S / 2 - 1); c.fill(m, ramp(base), oc=oc)
    k = S // 2 - 1; c.pts([(k - 1, k - 1), (k, k - 1), (k - 1, k), (k, k)], core)
    if oc: c.outline()
    return c

def shield_ui(full):
    c = C(9, 9); m = c.poly([(4, 0), (8, 2), (8, 6), (4, 8), (0, 6), (0, 2)])
    if full: c.fill(m, ramp("#7ad0ff")); c.pts([(2, 2), (2, 3)], "#e8faff")
    else: c.flat(m, "#223040"); c.flat(c.poly([(4, 2), (6, 3), (6, 5), (4, 6), (2, 5), (2, 3)]), "#2e4258")
    return c

def build_fx_ui():
    save("fx/bullet_player.png", bullet(8, "#e8e8f0"))
    save("fx/bullet_enemy.png", bullet(10, "#ff5a8a", "#fff0f4", "#5a0a2a")); save("fx/bullet_frost.png", bullet(10, "#9adfff", "#ffffff", "#0a3a5a"))
    hf = heart(9); he = heart(9, empty=True); save("ui/heart_full.png", hf); save("ui/heart_empty.png", he)
    save("ui/shield_full.png", shield_ui(True)); save("ui/shield_empty.png", shield_ui(False))

# =====================================================================  contact sheet
def contact():
    ims = []
    for p, info in MAN.items():
        ims.append((p, Image.open(os.path.join(OUT, p))))
    W = 1200; x = y = 8; rowh = 0; pos = []
    for p, im in ims:
        w, h = im.width * 2, im.height * 2
        if x + w > W - 8: x = 8; y += rowh + 8; rowh = 0
        pos.append((p, im, x, y)); x += w + 8; rowh = max(rowh, h)
    sheet = Image.new("RGBA", (W, y + rowh + 8), (30, 34, 40, 255))
    for p, im, x, y in pos:
        st = p.split("_")[0][-1] if p.startswith("tiles/s") else "1"
        bg = H(STAGES[int(st) if st in "123" else 1][0])
        sheet.paste(Image.new("RGBA", (im.width * 2, im.height * 2), bg + (255,)), (x, y))
        big = im.resize((im.width * 2, im.height * 2), Image.NEAREST); sheet.alpha_composite(big, (x, y))
    sheet.save(os.path.join(OUT, "..", "claude_src", "contact_sheet.png"))

if __name__ == "__main__":
    build_tiles(); build_player(); build_weapons(); build_enemies(); build_bosses(); build_items(); build_relics(); build_fx_ui()
    json.dump(MAN, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
    contact()
    print(len(MAN), "sprites ->", OUT)
