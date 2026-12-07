# 12-07 主人要的兩個新遺物圖示（跟 icons_1201.py 同一套 px.py 畫法；只新增這兩張，不動其他圖示和 manifest 既有項目）
# python -I art/claude_src/icons_1207.py  -> art/claude/icons/orbit.png、fork.png（16x16）＋ manifest.json 補兩筆＋ icons_1207_preview.png
# 對照表（字元 -> 圖示）在 src/00_setup.js 的 ICON："🪐": "orbit"、"🔀": "fork"
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from px import C

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "claude")
N = 16
ICONS = {}

def icon(name):
    def deco(fn):
        ICONS[name] = fn; return fn
    return deco

@icon("orbit")      # 🪐 環星儀：中間一顆核心，外面一圈軌道，軌道上有兩顆子彈
def _(c):
    ring = c.ell(8, 8, 6.6, 6.6) & ~c.ell(8, 8, 5.2, 5.2)
    c.flat(ring, "#4a8ad8")
    c.fill(c.ell(8, 8, 2.6, 2.6), "#7affff")
    c.fill(c.ell(12.6, 3.6, 2.1, 2.1), "#ffd25a")
    c.fill(c.ell(3.4, 12.4, 2.1, 2.1), "#ffd25a")
    c.px(7, 7, "#ffffff")

@icon("fork")       # 🔀 裂變晶核：一發子彈打中後岔成兩發
def _(c):
    c.flat(c.thick([(2, 13), (7, 8)], 2), "#c8a070")
    c.flat(c.thick([(7, 8), (12, 4)], 1), "#ff9a5a", noline=True)
    c.flat(c.thick([(7, 8), (13, 11)], 1), "#ff9a5a", noline=True)
    c.fill(c.ell(7, 8, 2.2, 2.2), "#fff27a")
    c.fill(c.ell(12.6, 3.6, 2.2, 2.2), "#ff7a5a")
    c.fill(c.ell(13, 11.6, 2.2, 2.2), "#ff7a5a")

def build():
    os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)
    man_p = os.path.join(OUT, "manifest.json"); man = json.load(open(man_p, encoding="utf-8"))
    sheet = Image.new("RGBA", (len(ICONS) * 140, 150), (30, 26, 48, 255)); d = ImageDraw.Draw(sheet)
    for i, (name, fn) in enumerate(ICONS.items()):
        c = C(N, N); fn(c); c.outline()
        im = c.img(); im.save(os.path.join(OUT, "icons", name + ".png"))
        man["icons/" + name + ".png"] = {"w": N, "h": N, "frames": 1}
        big = im.resize((128, 128), Image.NEAREST)
        sheet.paste(big, (i * 140 + 6, 4), big); d.text((i * 140 + 6, 136), name, fill=(220, 220, 200))
    json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons_1207_preview.png"))
    print("icons", list(ICONS))

if __name__ == "__main__":
    build()
