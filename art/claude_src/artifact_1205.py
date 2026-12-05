# 12-05 神器•引力干涉炮（gravcannon 30x14）武器圖：握把在左，粗炮管＋紫色奇點能量艙＋炮口的漩渦環
# Run: python -I art/claude_src/artifact_1205.py   (from rogue_web/)  → 之後要跑 tools/build_atlas.py
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "claude")
OL = (20, 16, 34, 255)
GM = [(46, 44, 62, 255), (78, 76, 100, 255), (128, 126, 156, 255)]       # 炮身金屬（暗、中、亮）
PU = [(60, 20, 120, 255), (138, 74, 255, 255), (200, 150, 255, 255)]   # 紫色能量
PK = (255, 122, 216, 255)
CORE = (8, 2, 16, 255)


def gravcannon():
    W, H = 30, 14
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = img.load()
    for y in range(7, 13):                       # 握把
        for x in range(4, 8):
            px[x, y] = OL if x in (4, 7) or y == 12 else (60, 56, 72, 255)
    for x in range(1, 21):                       # 炮身 x1..20, y2..9
        for y in range(2, 10):
            if y in (2, 9) or x == 1:
                px[x, y] = OL; continue
            px[x, y] = GM[2] if y == 3 else GM[1] if y < 7 else GM[0]
    for x in (5, 6):                             # 後方散熱片
        for y in range(3, 9):
            px[x, y] = GM[0] if y % 2 else GM[2]
    for x in range(9, 17):                       # 奇點能量艙（黑色核心＋紫色光暈）
        for y in range(3, 9):
            d = (x - 12.5) ** 2 + (y - 5.5) ** 2
            if d < 1.6: px[x, y] = CORE
            elif d < 4.0: px[x, y] = PU[2]
            elif d < 7.5: px[x, y] = PU[1]
            elif d < 10: px[x, y] = PU[0]
    px[11, 4] = PK
    for x in range(21, 25):                      # 炮管
        px[x, 3] = OL; px[x, 8] = OL
        for y in range(4, 8): px[x, y] = GM[1] if y < 6 else GM[0]
    for y in range(1, 13):                       # 炮口漩渦環
        px[25, y] = OL if y in (1, 12) else PU[1] if 3 <= y <= 10 else PU[0]
        px[26, y] = OL if y in (1, 12) else PU[0]
    for y in range(4, 10):
        px[27, y] = PU[2] if y in (5, 8) else CORE
    px[28, 6] = PK; px[28, 7] = PU[2]; px[27, 3] = OL; px[27, 10] = OL
    return img


man_p = os.path.join(OUT, "manifest.json")
man = json.load(open(man_p, encoding="utf-8"))
img = gravcannon(); img.save(os.path.join(OUT, "weapons", "gravcannon.png"))
man["weapons/gravcannon.png"] = {"w": img.width, "h": img.height, "frames": 1}
json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
img.resize((img.width * 10, img.height * 10), Image.NEAREST).save(os.path.join(HERE, "artifact_1205_preview.png"))
print("ok")
