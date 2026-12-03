# 12-03 三把以前沒有貼圖、只畫成發光色塊的武器：裂空激光 laser、電子手裡劍 shuriken、光球法杖 orbstaff。
# 跟 gen.py 的武器同一套畫法（朝右、握把在左、px.C 自動陰影＋描邊），存進 art/claude/weapons/ 並寫進 manifest。
# Run: python -I art/claude_src/weapons_1203.py   (from rogue_web/)
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from px import C, ramp, strip

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "claude")
STEEL = "#5a6478"; DARK = "#2a3040"


def W_laser(c, m):   # 26x12 能量步槍：深色槍身、洋紅能量匣、前端稜鏡發射口
    c.fill(c.poly([(1, m - 1), (6, m - 3), (6, m + 2), (1, m + 3)]), ramp("#4a3a5a"))            # 槍托
    c.fill(c.rect(6, m - 3, 18, m + 1), ramp(STEEL))                                             # 槍身
    c.fill(c.rect(8, m - 2, 14, m), ramp("#ff4ad8"), shade=False)                                # 能量匣
    for x in (9, 11, 13): c.px(x, m - 1, "#ffd0f4")
    c.fill(c.rect(18, m - 2, 22, m), ramp(DARK))                                                 # 槍管
    c.fill(c.poly([(22, m - 3), (25, m - 1), (22, m + 1)]), ramp("#ff7ae8"))                     # 稜鏡
    c.px(23, m - 1, "#ffffff")
    c.fill(c.rect(9, m + 2, 11, m + 4), ramp(DARK))                                              # 握把
    c.flat(c.rect(10, m - 5, 15, m - 4), "#3a4458"); c.px(15, m - 5, "#ff4ad8")                  # 瞄準器
    c.flat(c.rect(7, m - 3, 17, m - 3), "#8a94a8")


def W_shuriken(c, m):   # 16x16 四角手裡劍：鋼刃、青色電路、發光核心
    cx = cy = 7.5
    # 四片彎刃（風車形）：每片從中心往外、底寬 6 格，尖端往順時針偏
    blades = [[(cx - 3, cy), (cx + 3, cy - 3), (cx + 1, cy - 7.5)], [(cx, cy - 3), (cx + 3, cy + 3), (cx + 7.5, cy + 1)],
              [(cx + 3, cy), (cx - 3, cy + 3), (cx - 1, cy + 7.5)], [(cx, cy + 3), (cx - 3, cy - 3), (cx - 7.5, cy - 1)]]
    for b in blades: c.fill(c.poly(b), ramp("#9aa8c0"))
    c.fill(c.ell(cx, cy, 2.8, 2.8), ramp(DARK))
    c.fill(c.ell(cx, cy, 1.6, 1.6), ramp("#5ae8ff"), shade=False)
    c.px(7, 7, "#ffffff")
    c.pts([(8, 3), (12, 8), (7, 12), (3, 7)], "#5ae8ff")                                         # 刀刃上的電路
    c.pts([(9, 1), (14, 9), (6, 14), (1, 6)], "#e8ffff")                                         # 刃尖反光


def W_orbstaff(c, m):   # 26x12 木杖＋金色爪托＋發光光球
    c.fill(c.rect(1, m - 1, 17, m), ramp("#7a5232"))
    for x in (3, 4): c.flat(c.rect(x, m - 1, x, m), "#c8a050")                                   # 握把纏繩
    c.flat(c.rect(10, m - 1, 10, m), "#c8a050")
    c.fill(c.rect(16, m - 2, 17, m + 1), ramp("#c8902a"))                                        # 金屬箍
    c.fill(c.ell(21.5, m - 0.5, 3.6, 3.6), ramp("#fff27a"), bias=0.35)                           # 光球
    c.fill(c.ell(21, m - 1, 1.6, 1.6), ramp("#ffffff"), shade=False)                              # 亮芯
    for d in (-1, 1):                                                                               # 上下兩根暗金爪，壓在光球邊緣上
        y = m - 0.5 + d * 2.5
        c.pts([(18, int(m - 0.5 + d * 1.5)), (19, int(y)), (20, int(y + d)), (21, int(y + d)), (22, int(y + d)), (23, int(y))], "#9a6a18")


WEAPONS = {"laser": (26, 12, W_laser), "shuriken": (16, 16, W_shuriken), "orbstaff": (26, 12, W_orbstaff)}

man_p = os.path.join(OUT, "manifest.json")
man = json.load(open(man_p, encoding="utf-8"))
prev = []
for k, (w, h, d) in WEAPONS.items():
    c = C(w, h); d(c, h // 2); c.outline()
    im = strip([c]); im.save(os.path.join(OUT, "weapons", k + ".png"))
    man[f"weapons/{k}.png"] = {"w": w, "h": h, "frames": 1}
    prev.append(im.resize((w * 8, h * 8), Image.NEAREST))
# 光球法杖放出來的光球（14x14、2 格動畫：外圈小光點轉動）
def light_orb(f):
    c = C(14, 14)
    c.fill(c.ell(6.5, 6.5, 4.6, 4.6), ramp("#ffe14a"), bias=0.3, oc="#a06a10")
    c.fill(c.ell(6, 6, 2.2, 2.2), ramp("#ffffff"), shade=False)
    c.pts([(5, 5)], "#ffffff")
    sp = [(1, 6), (12, 7), (6, 1), (7, 12)] if f == 0 else [(2, 2), (11, 11), (11, 2), (2, 11)]
    c.pts(sp, "#fff4a0")
    return c
fr = [light_orb(0), light_orb(1)]
strip(fr).save(os.path.join(OUT, "fx", "light_orb.png")); man["fx/light_orb.png"] = {"w": 14, "h": 14, "frames": 2}
prev.append(strip(fr).resize((28 * 8, 14 * 8), Image.NEAREST))
json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
W = sum(p.width for p in prev) + 40 * len(prev); sheet = Image.new("RGBA", (W, max(p.height for p in prev) + 20), (24, 26, 36, 255))
x = 10
for p in prev: sheet.paste(p, (x, 10), p); x += p.width + 40
sheet.save(os.path.join(HERE, "weapons_1203_preview.png")); print("ok")

