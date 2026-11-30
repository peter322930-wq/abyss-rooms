# 11-30 新怪的像素圖（芽苗怪 sprout、纏藤怪 vine、火藥地精 grenadier），跟 gen.py 同一套引擎與規則（左上光、4 階色、1px 同色系描邊）。
# python -I art/claude_src/mobs_1130.py  -> art/claude/enemies/*.png，並把三筆加進 art/claude/manifest.json（不動其他項目）
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from px import C, H, ramp, mix, strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "claude")

def eyes(c, pts, col="#141020", glint=None, w=1, h=2):
    for x, y in pts:
        c.flat(c.rect(x, y, x + w - 1, y + h - 1), col)
        if glint: c.px(x, y, glint)

def sprout(f):   # 小芽苗：圓圓的綠色球根＋頭頂兩片葉子，小根腳交替走路
    c = C(20, 20); R = ramp("#7ad45a"); L = ramp("#4aa83a"); w = [0, 1, 0, -1][f]
    for x, up in ((7, f % 2), (12, 1 - f % 2)):
        c.flat(c.rect(x, 17 - up, x + 1, 18 - up), "#5a3a22")
    c.fill(c.ell(10, 12.5, 5.6, 5), R)
    c.flat(c.rect(10, 5, 10, 8), "#3a7a2a")
    c.fill(c.poly([(10, 7), (4, 2 + w), (5, 5 + w), (9, 8)]), L)
    c.fill(c.poly([(10, 7), (16, 1 - w), (15, 5 - w), (11, 8)]), L)
    c.px(6, 4 + w, L[3]); c.px(14, 3 - w, L[3])
    eyes(c, [(11, 11), (13, 11)], "#14201a", None, 1, 2)
    c.pts([(7, 10), (8, 9)], mix(R[3], H("#ffffff"), 0.5))
    c.outline(); return c

def vine(f):   # 纏藤怪：一團糾結的藤蔓，觸手擺動，中間一隻黃眼、幾根刺和一個花苞
    c = C(30, 30); R = ramp("#3f9a3a", 4, dark=0.6); w = [0, 1, 0, -1][f]
    cx, cy = 15, 16
    for i, a0 in enumerate([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]):
        a = a0 + w * 0.18 * (1 if i % 2 else -1)
        mid = (cx + math.cos(a) * 7, cy + math.sin(a) * 6)
        tip = (cx + math.cos(a + 0.45) * 10.5, cy + math.sin(a + 0.45) * 9.5)
        curl = (tip[0] + math.cos(a + 1.6) * 2, tip[1] + math.sin(a + 1.6) * 2)
        c.flat(c.thick([(cx, cy), mid, tip, curl], 2), R[1])
        c.px(int(round(tip[0])), int(round(tip[1])), R[3])
        c.px(int(round(mid[0])), int(round(mid[1])) - 1, "#d8e8a0")   # 刺
    body = c.ell(cx, cy, 7.2, 6.6); c.fill(body, R)
    for x, y in [(11, 13), (17, 20), (12, 19)]: c.flat(c.rect(x, y, x + 2, y), R[0])   # 纏繞紋
    c.fill(c.ell(18, 14, 2.6, 2.4), ramp("#ffd25a"), shade=False); c.flat(c.rect(18, 13, 19, 15), "#1a0a10"); c.px(17, 13, "#ffffff")
    c.flat(c.rect(14, 19, 19, 19), "#1a2a12")   # 嘴
    bud = (8, 10) if f < 2 else (9, 10); c.fill(c.ell(bud[0], bud[1], 2, 2), ramp("#ff7ab0"), shade=False); c.px(bud[0], bud[1] - 1, "#ffd0e8")
    c.outline(); return c

def grenadier(f):   # 火藥地精：綠皮小個子、皮帽、皮背心，舉著點燃的炸彈
    c = C(26, 26); Sk = ramp("#8ab04a"); T = ramp("#c8a05a"); dy = [0, 1, 0, 1][f]; up = [0, 1, 2, 1][f]
    for x, l in ((10, f % 2), (14, 1 - f % 2)):
        c.flat(c.rect(x, 20 + dy - l, x + 1, 23 - l), "#4a3a2a"); c.flat(c.rect(x - 1, 24 - l, x + 1, 24 - l), "#2a2018")
    c.fill(c.ell(12.5, 16 + dy, 5, 5), T); c.flat(c.rect(8, 18 + dy, 17, 18 + dy) & c.ell(12.5, 16 + dy, 5, 5), "#6a4a2a")   # 背心＋腰帶
    c.px(12, 18 + dy, "#ffd25a")
    c.fill(c.ell(13, 9 + dy, 5, 4.6), Sk)
    c.fill(c.poly([(9, 8 + dy), (3, 5 + dy), (5, 8 + dy), (9, 11 + dy)]), Sk)                  # 後耳
    c.fill(c.rect(9, 4 + dy, 17, 6 + dy) & c.ell(13, 7 + dy, 5.5, 4), ramp("#6a4428"), shade=False)   # 皮帽
    c.flat(c.rect(9, 6 + dy, 18, 6 + dy), "#4a2e18")
    eyes(c, [(14, 8 + dy), (17, 8 + dy)], "#2a0a04", None, 1, 2); c.px(15, 8 + dy, "#ffd25a")
    c.flat(c.rect(15, 12 + dy, 17, 12 + dy), "#3a4a1a")                                         # 嘴
    hx, hy = 19, 11 - up + dy
    c.flat(c.thick([(15, 15 + dy), (hx, hy + 2)], 2), Sk[1])                                     # 舉起的手
    c.fill(c.ell(hx + 1, hy - 1, 3.3, 3.3), ramp("#2a2a36")); c.px(hx, hy - 2, "#8a8aa0")        # 炸彈
    c.flat(c.thick([(hx + 2, hy - 4), (hx + 4, hy - 6)], 1), "#8a6a4a")
    sp = [(hx + 4, hy - 7), (hx + 5, hy - 6), (hx + 3, hy - 8)][f % 3]
    c.px(*sp, "#ffd25a"); c.px(hx + 4, hy - 7, "#ffffff" if f % 2 else "#ff8a3a")
    c.outline(); return c

if __name__ == "__main__":
    man_p = os.path.join(OUT, "manifest.json"); man = json.load(open(man_p, encoding="utf-8"))
    sheet = []
    for k, fn in {"sprout": sprout, "vine": vine, "grenadier": grenadier}.items():
        frames = [fn(f) for f in range(4)]; im = strip(frames); p = f"enemies/{k}.png"
        im.save(os.path.join(OUT, p)); man[p] = {"w": frames[0].w, "h": frames[0].h, "frames": 4}; sheet.append(im)
    json.dump(man, open(man_p, "w", encoding="utf-8"), indent=1)
    # 預覽圖（放大 6 倍、第 1 關地板色）
    W = sum(i.width for i in sheet) * 6 + 10 * (len(sheet) + 1); Hh = max(i.height for i in sheet) * 6 + 20
    pv = Image.new("RGBA", (W, Hh), H("#232b24") + (255,)); x = 10
    for im in sheet: big = im.resize((im.width * 6, im.height * 6), Image.NEAREST); pv.alpha_composite(big, (x, 10)); x += big.width + 10
    pv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mobs_1130_preview.png")); print("ok", list(man)[-3:])
