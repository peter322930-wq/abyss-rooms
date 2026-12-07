# 12-07 主人選的一批：遺物圖示 5 張（遠視鏡、貼臉拳套、溢血護盾、存錢筒、背水一戰）＋武器圖 2 張（六響左輪、神器•違建槍）
# python -I art/claude_src/batch_1207b.py   (from rogue_web/)  → 之後要跑 tools/build_atlas.py
# 只新增這幾張，不動其他圖和 manifest 既有項目。圖示字元對照在 src/00_setup.js 的 ICON。
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from px import C

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "claude")
N = 16
ICONS = {}

def icon(name):
    def deco(fn):
        ICONS[name] = fn; return fn
    return deco

@icon("scope")      # 🔭 遠視鏡：斜放的望遠鏡，前端一片藍色鏡片
def _(c):
    c.fill(c.thick([(3, 12), (8, 7)], 2), "#8a6a4a")
    c.fill(c.thick([(8, 7), (12, 3)], 3), "#c8a070")
    c.fill(c.ell(12.4, 3.4, 2.4, 2.4), "#7ad0ff")
    c.px(12, 3, "#ffffff")
    c.flat(c.rect(2, 13, 4, 14), "#5a4632", noline=True)

@icon("knuckle")    # 🥊 貼臉拳套：紅色拳套，白色手腕
def _(c):
    c.fill(c.ell(7.5, 6.5, 5.2, 4.6), "#e8483a")
    c.fill(c.ell(12, 8.2, 2.2, 2.4), "#e8483a")
    c.flat(c.rect(4, 11, 10, 13), "#f0e8d8")
    c.pts([(5, 5), (6, 4)], "#ffb0a0")

@icon("overheal")   # 💟 溢血護盾：一顆心，外面包著一圈藍色護盾
def _(c):
    ring = c.ell(8, 8, 7.2, 7.2) & ~c.ell(8, 8, 5.6, 5.6)
    c.flat(ring, "#5ab8ff")
    heart = c.ell(6, 6.6, 2.4, 2.4) | c.ell(10, 6.6, 2.4, 2.4) | c.poly([(3.6, 7.4), (12.4, 7.4), (8, 12.4)])
    c.fill(heart, "#ff5a7a")
    c.px(5, 6, "#ffffff")

@icon("piggy")      # 🐷 存錢筒：粉紅小豬，背上一道投幣口，上面一枚金幣
def _(c):
    c.fill(c.ell(8, 9.6, 5.6, 4.2), "#ff9ab8")
    c.flat(c.rect(4, 13, 5, 14), "#d86a90", noline=True); c.flat(c.rect(10, 13, 11, 14), "#d86a90", noline=True)
    c.flat(c.ell(13.2, 9.4, 1.6, 1.6), "#ffb8cc")
    c.flat(c.rect(6, 6, 9, 6), "#7a3050", noline=True)
    c.fill(c.ell(7.6, 3, 2, 2), "#ffd25a")
    c.px(11, 8, "#3a2030")

@icon("laststand")  # 💢 背水一戰：一顆裂開的紅心，下面一把火
def _(c):
    heart = c.ell(5.6, 5.4, 2.8, 2.8) | c.ell(10.4, 5.4, 2.8, 2.8) | c.poly([(2.8, 6.4), (13.2, 6.4), (8, 12.6)])
    c.fill(heart, "#c8283a")
    c.pts([(8, 3), (7, 5), (8, 6), (7, 8), (8, 10)], "#2a0a14")
    c.flat(c.poly([(4, 15), (6, 11.6), (8, 14), (10, 11.6), (12, 15)]), "#ff9a3a", noline=True)
    c.pts([(8, 15), (6, 14), (10, 14)], "#ffe066")


OL = (20, 16, 34, 255)

def revolver():     # 六響左輪 22x12：握把在左下、彈巢（6 個彈孔的圓）、長槍管
    W, H = 22, 12
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    GM = [(60, 58, 74, 255), (112, 110, 132, 255), (176, 174, 196, 255)]
    WD = [(96, 58, 34, 255), (150, 96, 56, 255)]
    for y in range(6, 12):                       # 握把（木頭）
        for x in range(1, 6):
            if x - 1 > (y - 6) * 0.5 + 2: continue
            px[x, y] = OL if (x in (1,) or y == 11 or x - 1 > (y - 6) * 0.5 + 1) else (WD[1] if x < 3 else WD[0])
    for x in range(4, 12):                       # 彈巢 x4..11, y2..8
        for y in range(2, 9):
            d = (x - 7.5) ** 2 + (y - 5) ** 2
            if d > 14: continue
            px[x, y] = OL if d > 9.5 else GM[2] if y <= 3 else GM[1] if y <= 6 else GM[0]
    for (x, y) in ((6, 4), (9, 4), (6, 6), (9, 6)): px[x, y] = (30, 26, 44, 255)   # 彈孔
    px[7, 5] = (255, 207, 106, 255); px[8, 5] = (255, 207, 106, 255)               # 中軸
    for x in range(11, 21):                      # 槍管 y3..6
        px[x, 3] = OL; px[x, 6] = OL
        px[x, 4] = GM[2]; px[x, 5] = GM[1]
    px[21, 4] = OL; px[21, 5] = OL
    px[19, 2] = OL; px[19, 3] = GM[0]            # 準星
    px[6, 9] = OL; px[7, 9] = OL; px[8, 8] = OL  # 扳機護弓
    return img

def wallgun():      # 神器•違建槍 28x14：握把在左，粗方管＋黃黑警示條＋槍口卡著一塊紅磚
    W, H = 28, 14
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    GM = [(52, 50, 66, 255), (92, 90, 112, 255), (150, 148, 172, 255)]
    YL = (255, 207, 64, 255); BK = (30, 26, 40, 255)
    BR = [(120, 48, 36, 255), (190, 84, 60, 255), (232, 132, 100, 255)]
    for y in range(8, 14):                       # 握把
        for x in range(4, 8):
            px[x, y] = OL if x in (4, 7) or y == 13 else (72, 66, 84, 255)
    for x in range(1, 20):                       # 機身 x1..19, y3..9
        for y in range(3, 10):
            if y in (3, 9) or x == 1: px[x, y] = OL; continue
            px[x, y] = GM[2] if y == 4 else GM[1] if y < 7 else GM[0]
    for x in range(9, 18):                       # 黃黑警示條 y5..7
        for y in range(5, 8):
            px[x, y] = YL if ((x + y) // 2) % 2 == 0 else BK
    for x in range(2, 5):                        # 後面的砂漿斗
        px[x, 1] = OL; px[x, 2] = (200, 196, 180, 255)
    px[1, 2] = OL; px[5, 2] = OL
    for x in range(20, 27):                      # 槍口卡著的紅磚 x20..26, y2..10
        for y in range(2, 11):
            if x in (20, 26) or y in (2, 10): px[x, y] = OL; continue
            px[x, y] = BR[2] if y == 3 else BR[1] if y < 8 else BR[0]
    for x in range(21, 26): px[x, 6] = (90, 36, 28, 255)       # 磚縫
    px[23, 4] = (90, 36, 28, 255); px[23, 5] = (90, 36, 28, 255); px[22, 7] = (90, 36, 28, 255); px[22, 8] = (90, 36, 28, 255); px[24, 7] = (90, 36, 28, 255); px[24, 8] = (90, 36, 28, 255)
    return img


def build():
    man_p = os.path.join(OUT, "manifest.json"); man = json.load(open(man_p, encoding="utf-8"))
    sheet = Image.new("RGBA", (len(ICONS) * 140 + 2 * 330, 160), (30, 26, 48, 255)); d = ImageDraw.Draw(sheet)
    for i, (name, fn) in enumerate(ICONS.items()):
        c = C(N, N); fn(c); c.outline()
        im = c.img(); im.save(os.path.join(OUT, "icons", name + ".png"))
        man["icons/" + name + ".png"] = {"w": N, "h": N, "frames": 1}
        big = im.resize((128, 128), Image.NEAREST)
        sheet.paste(big, (i * 140 + 6, 4), big); d.text((i * 140 + 6, 140), name, fill=(220, 220, 200))
    x0 = len(ICONS) * 140 + 10
    for j, (name, fn) in enumerate((("revolver", revolver), ("wallgun", wallgun))):
        im = fn(); im.save(os.path.join(OUT, "weapons", name + ".png"))
        man["weapons/" + name + ".png"] = {"w": im.width, "h": im.height, "frames": 1}
        big = im.resize((im.width * 10, im.height * 10), Image.NEAREST)
        sheet.paste(big, (x0 + j * 330, 4), big); d.text((x0 + j * 330, 146), name, fill=(220, 220, 200))
    json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sheet.save(os.path.join(HERE, "batch_1207b_preview.png"))
    print("icons", list(ICONS), "weapons revolver wallgun")

if __name__ == "__main__":
    build()
