# 11-29 player outfits for the Claude art set: same 24x24 frames / poses / feet line as gen.py player() (idle 2, walk 4, roll 4,
# hurt 1, facing right), one set per skin in skins.js. Original designs. python -I art/claude_src/skins_art.py (after gen.py).
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from px import C, H, ramp, dark_of, mix, strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "claude"); MAN = {}
TAU = math.tau
def save(path, frames):
    im = strip(frames); full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True); im.save(full)
    MAN[path] = {"w": frames[0].w, "h": frames[0].h, "frames": len(frames)}

SK = {   # body, legs/dark, accent, head style
    "ranger":   dict(body="#4e7a3a", dark="#3a3428", acc="#c8a060", head="hood", hood="#3e6a30", skin="#e0b090"),
    "frost":    dict(body="#8ac8f0", dark="#3a5a7a", acc="#ffffff", head="knight", visor="#1a2a40", crest="#7ad0ff"),
    "ember":    dict(body="#c84a2a", dark="#3a2420", acc="#ffb040", head="horned", visor="#ffd25a", horn="#e8dcc4"),
    "ninja":    dict(body="#2e2c3c", dark="#1a1824", acc="#d83a4a", head="ninja", skin="#e0b090"),
    "engineer": dict(body="#d8a838", dark="#4a4a54", acc="#7ae8ff", head="goggles", skin="#e0b090", hair="#6a4428"),
    "astral":   dict(body="#5a3a9a", dark="#2a1a4a", acc="#fff0a0", head="wizard", skin="#e0b090", hat="#4a2a8a"),
    "lantern":  dict(body="#5a5a48", dark="#2e2c28", acc="#c8f070", head="hood", hood="#4a4a3a", skin="#e0b090", lamp=True),
    "prism":    dict(body="RAINBOW", dark="#4a4a5a", acc="#ffffff", head="knight", visor="#e8f4ff", crest="#ffd25a"),
    "abyss":    dict(body="#2a1a36", dark="#120a18", acc="#ffd25a", head="crown", visor="#c07aff", cape="#6a2a9a"),
}

def rainbowize(c, x0=0):
    op = c.a[:, :, 3] > 0; bands = ["#e84a5a", "#f0a040", "#e8e050", "#5ad86a", "#4ab0e8", "#9a5ae0"]
    for y in range(c.h):
        for x in range(c.w):
            if not op[y, x] or c.no[y, x]: continue
            v = sum(int(t) for t in c.a[y, x, :3]) / 765; b = ramp(bands[((x + y + x0) // 3) % 6])
            c.a[y, x, :3] = b[0] if v < 0.3 else b[1] if v < 0.5 else b[2] if v < 0.7 else b[3]

def head(c, s, hx, dy):
    st = s["head"]; hy = 7.5 + dy
    if st == "hood":
        c.fill(c.ell(hx + 0.2, hy, 6, 5.6), ramp(s["hood"])); c.fill(c.ell(hx + 2, hy + 0.8, 3.4, 3.2), ramp(s["skin"]))
        c.flat(c.rect(int(hx) + 3, int(hy), int(hx) + 3, int(hy) + 1), "#241a1a"); c.pts([(int(hx) - 4, int(hy) + 4), (int(hx) - 5, int(hy) + 5)], ramp(s["hood"])[1])
    elif st in ("knight", "horned", "crown"):
        body = s["body"] if s["body"] != "RAINBOW" else "#c8c8d8"
        c.fill(c.ell(hx + 0.5, hy, 6, 5.5), ramp(body if st != "crown" else "#3a2a4a"))
        vis = (c.rect(int(hx) - 1, int(hy) - 1, int(hx) + 5, int(hy)) | c.rect(int(hx) + 2, int(hy), int(hx) + 3, int(hy) + 3)) & c.ell(hx + 0.5, hy, 6, 5.5); c.flat(vis, s["visor"]); c.no[vis] = True   # T-shaped visor slit
        if st == "knight": c.flat(c.rect(int(hx) - 2, int(hy) - 7, int(hx) + 1, int(hy) - 5), s["crest"]); c.px(int(hx) - 3, int(hy) - 6, s["crest"])
        if st == "horned":
            for hx2, d in ((int(hx) - 4, -1), (int(hx) + 4, 1)): c.fill(c.thick([(hx2, int(hy) - 3), (hx2 + d, int(hy) - 6), (hx2 + 2 * d, int(hy) - 7)], 1), ramp(s["horn"]), shade=False)
        if st == "crown":
            G = ramp("#e8c040"); c.fill(c.rect(int(hx) - 4, int(hy) - 6, int(hx) + 4, int(hy) - 4), G, shade=False)
            for x in (int(hx) - 4, int(hx), int(hx) + 4): c.px(x, int(hy) - 7, G[2])
            c.px(int(hx), int(hy) - 5, "#c83a4a")
    elif st == "ninja":
        c.fill(c.ell(hx + 0.5, hy, 5.6, 5.4), ramp(s["body"])); c.flat(c.rect(int(hx) + 1, int(hy) - 1, int(hx) + 5, int(hy)), s["skin"])
        c.pts([(int(hx) + 3, int(hy) - 1), (int(hx) + 4, int(hy) - 1)], "#241a1a")
        c.flat(c.rect(int(hx) - 4, int(hy) + 3, int(hx) + 4, int(hy) + 4), s["acc"]); c.flat(c.thick([(int(hx) - 4, int(hy) + 4), (int(hx) - 8, int(hy) + 6 + dy)], 1), s["acc"])   # scarf tail
    elif st == "goggles":
        c.fill(c.ell(hx + 0.5, hy + 0.5, 5, 4.8), ramp(s["skin"])); c.fill(c.ell(hx, hy - 2.4, 5.4, 2.8), ramp(s["hair"]))
        c.flat(c.rect(int(hx) - 4, int(hy) - 2, int(hx) + 5, int(hy) - 2), "#3a3a42"); c.fill(c.ell(hx + 3, hy - 2, 1.8, 1.6), ramp(s["acc"]), shade=False)
        c.flat(c.rect(int(hx) + 3, int(hy) + 1, int(hx) + 3, int(hy) + 2), "#241a1a")
    elif st == "wizard":
        c.fill(c.ell(hx + 1, hy + 1.5, 4, 3.8), ramp(s["skin"])); c.flat(c.rect(int(hx) + 3, int(hy) + 1, int(hx) + 3, int(hy) + 2), "#241a1a")
        c.fill(c.poly([(hx - 3, hy - 1), (hx + 5, hy - 1), (hx, hy - 9), (hx - 5, hy - 13), (hx - 3, hy - 7)]), ramp(s["hat"]))   # tall hat, tip bent back
        c.flat(c.rect(int(hx) - 6, int(hy) - 1, int(hx) + 7, int(hy)), ramp(s["hat"])[1]); c.flat(c.rect(int(hx) - 6, int(hy), int(hx) + 7, int(hy)), ramp(s["hat"])[0])   # brim
        c.px(int(hx) - 1, int(hy) - 5, s["acc"]); c.px(int(hx) + 1, int(hy) - 3, s["acc"]); c.px(int(hx) - 5, int(hy) - 12, s["acc"])

def skin_player(sid, pose="idle", f=0):
    s = SK[sid]; c = C(24, 24)
    dy = {"idle": [0, 1], "walk": [0, -1, 0, -1], "hurt": [0]}.get(pose, [0])[f % (2 if pose == "idle" else 4 if pose == "walk" else 1)]
    body = s["body"] if s["body"] != "RAINBOW" else "#d8d8e0"; A = ramp(body); G = ramp(s["dark"])
    if pose == "roll":
        ang = f / 4 * TAU; c.fill(c.ell(12, 14.5, 7, 7), A)
        bx, by = 12 + math.cos(ang - 0.6) * 3.5, 14.5 + math.sin(ang - 0.6) * 3.5; c.fill(c.ell(bx, by, 2.4, 2.0), ramp(s["acc"]), shade=False)
        for k in range(3): a = ang + k * TAU / 3; c.px(int(12 + math.cos(a) * 5.5), int(14.5 + math.sin(a) * 5.5), A[0])
        if s["body"] == "RAINBOW": rainbowize(c, f * 2)
        c.outline(); return c
    if s.get("cape") or s["head"] in ("hood",):   # cape / cloak behind the body
        cape = s.get("cape") or s.get("hood"); c.fill(c.poly([(6, 10 + dy), (12, 10 + dy), (11, 20), (4, 20)]), ramp(cape))
    lx = {"idle": [(9, 13), (9, 13)], "walk": [(8, 14), (10, 12), (14, 8), (12, 10)], "hurt": [(8, 12)]}[pose][f % (2 if pose == "idle" else 4 if pose == "walk" else 1)]
    robe = s["head"] in ("wizard",) or sid == "abyss"
    if robe:
        c.fill(c.poly([(7, 13 + dy), (17, 13 + dy), (18, 21), (6, 21)]), ramp(body)); c.flat(c.rect(6, 20, 18, 20), s["acc"])
    else:
        for i, x in enumerate(lx):
            lift = 1 if pose == "walk" and ((f == 0 and i == 1) or (f == 2 and i == 0)) else 0
            c.fill(c.rect(x, 17 + dy, x + 2, 20 - lift), G, shade=False); c.flat(c.rect(x, 20 - lift, x + 2, 21 - lift), dark_of(G[1], 0.4))
    if s["head"] == "goggles": c.fill(c.rect(4, 10 + dy, 7, 16 + dy), ramp("#6a6e78")); c.px(5, 12 + dy, s["acc"])   # tool pack
    c.fill(c.ell(12, 14.5 + dy, 5.5, 4.2), A)
    c.flat(c.rect(8, 16 + dy, 15, 16 + dy), G[2]); c.px(12, 16 + dy, s["acc"])
    hx = 11 if pose == "hurt" else 12
    head(c, s, hx, dy)
    c.fill(c.rect(13, 12 + dy, 16, 14 + dy), A, shade=False); c.flat(c.rect(16, 12 + dy, 17, 14 + dy), G[2])
    if s.get("lamp"):   # firefly lantern in the back hand
        c.flat(c.rect(6, 12 + dy, 6, 14 + dy), "#4a3a2a"); c.fill(c.rect(5, 15 + dy, 7, 18 + dy), ramp("#c8f070"), shade=False); c.px(6, 16 + dy, "#ffffe8")
    if s["body"] == "RAINBOW": rainbowize(c)
    if pose == "hurt":
        c.a[:, :, :3] = (c.a[:, :, :3].astype(int) * 0.55 + np.array([255, 90, 90]) * 0.45).astype(np.uint8) * (c.a[:, :, 3:4] > 0)
    c.outline(); return c

def main():
    for sid in SK:
        save(f"player/skin_{sid}_idle.png", [skin_player(sid, "idle", f) for f in range(2)])
        save(f"player/skin_{sid}_walk.png", [skin_player(sid, "walk", f) for f in range(4)])
        save(f"player/skin_{sid}_roll.png", [skin_player(sid, "roll", f) for f in range(4)])
        save(f"player/skin_{sid}_hurt.png", [skin_player(sid, "hurt", 0)])
    mp = os.path.join(OUT, "manifest.json"); man = json.load(open(mp, encoding="utf-8"))
    man = {k: v for k, v in man.items() if not k.startswith("player/skin_")}; man.update(MAN); json.dump(man, open(mp, "w", encoding="utf-8"), indent=1)
    from PIL import Image
    sheet = Image.new("RGBA", (len(SK) * 6 * 24 * 4 // 6 + 40, 24 * 4 * 2 + 20), (35, 43, 36, 255))
    x = 8
    for sid in SK:
        for k, pose in enumerate(("idle", "walk")):
            im = Image.open(os.path.join(OUT, f"player/skin_{sid}_{pose}.png")).crop((0, 0, 24, 24)).resize((96, 96), Image.NEAREST); sheet.paste(im, (x, 4 + k * 100), im)
        x += 100
    sheet = sheet.crop((0, 0, x + 4, sheet.height)); sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "skins_sheet.png"))
    print("skins", len(SK), "sprites", len(MAN))

if __name__ == "__main__":
    main()
