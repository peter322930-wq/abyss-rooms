# 12-04 神器•傳送槍（portalgun 28x12）、神器•反重力推進器（jetpack 24x12）武器圖：握把在左（手的位置），跟其他 weapons/*.png 一樣
# Run: python -I art/claude_src/artifact_1204.py   (from rogue_web/)
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "claude")
OL = (20, 16, 34, 255)


def portalgun():
    W, H = 28, 12
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    WH = [(150, 150, 170, 255), (210, 212, 225, 255), (245, 246, 252, 255)]   # 白色機身（暗、中、亮）
    BL = [(40, 90, 200, 255), (80, 160, 255, 255), (170, 225, 255, 255)]      # 藍色能量
    OR = [(200, 90, 20, 255), (255, 160, 40, 255)]                             # 橘色槍口
    # 握把（左下）
    for y in range(6, 11):
        for x in range(3, 7):
            px[x, y] = OL if x in (3, 6) or y == 10 else (60, 56, 72, 255)
    # 機身 x 2..19, y 2..7
    for x in range(2, 20):
        for y in range(2, 8):
            if y in (2, 7) or x == 2:
                px[x, y] = OL; continue
            px[x, y] = WH[2] if y == 3 else WH[1] if y < 6 else WH[0]
    # 中間的能量艙（藍色圓）
    for x in range(9, 15):
        for y in range(3, 7):
            d = (x - 11.5) ** 2 + (y - 4.5) ** 2
            if d < 5.5: px[x, y] = BL[2] if d < 1.2 else BL[1] if d < 3.2 else BL[0]
    # 槍管 + 三叉環
    for x in range(20, 25):
        px[x, 3] = OL; px[x, 6] = OL; px[x, 4] = WH[1]; px[x, 5] = WH[0]
    for y in range(1, 10):
        px[25, y] = OL if y in (1, 9) else OR[1] if 3 <= y <= 6 else OR[0]
        px[26, y] = OL if y in (1, 9) else OR[0]
    for y in (2, 7):
        px[27, y] = OL
    for y in (4, 5):
        px[27, y] = BL[2]
    return img


def jetpack():
    W, H = 24, 12
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    MT = [(70, 80, 100, 255), (120, 135, 160, 255), (185, 200, 220, 255)]     # 金屬罐
    CY = [(40, 150, 190, 255), (90, 216, 255, 255)]                            # 反重力藍
    FL = [(255, 120, 40, 255), (255, 210, 90, 255), (255, 250, 200, 255)]     # 噴口火焰
    # 握把
    for y in range(5, 11):
        for x in range(2, 5):
            px[x, y] = OL if x in (2, 4) or y == 10 else (60, 56, 72, 255)
    # 兩個圓筒 x 4..16
    for x in range(4, 17):
        for y in range(1, 11):
            if y in (1, 5, 6, 10) or x in (4, 16):
                px[x, y] = OL; continue
            col = MT[2] if y in (2, 7) else MT[1] if y in (3, 8) else MT[0]
            px[x, y] = col
    for y in (3, 8):   # 藍色反重力環
        for x in (9, 10):
            px[x, y] = CY[1]
    for y in (2, 4, 7, 9):
        for x in (9, 10):
            px[x, y] = CY[0]
    # 噴嘴 + 火焰（往右，等於往後噴）
    for y in (2, 3, 4, 7, 8, 9):
        px[17, y] = OL; px[18, y] = MT[0]
    for y in (3, 8):
        px[19, y] = FL[2]; px[20, y] = FL[1]; px[21, y] = FL[0]; px[22, y] = FL[0]
    for y in (2, 4, 7, 9):
        px[19, y] = FL[1]; px[20, y] = FL[0]
    return img


man_p = os.path.join(OUT, "manifest.json")
man = json.load(open(man_p, encoding="utf-8"))
prev = []
for name, fn in (("portalgun", portalgun), ("jetpack", jetpack)):
    img = fn(); img.save(os.path.join(OUT, "weapons", name + ".png"))
    man["weapons/%s.png" % name] = {"w": img.width, "h": img.height, "frames": 1}
    prev.append(img.resize((img.width * 8, img.height * 8), Image.NEAREST))
json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
sheet = Image.new("RGBA", (sum(p.width for p in prev) + 40, max(p.height for p in prev)), (30, 30, 40, 255))
x = 0
for p in prev:
    sheet.paste(p, (x, 0), p); x += p.width + 40
sheet.save(os.path.join(HERE, "artifact_1204_preview.png"))
print("ok")
