# 12-07 一王「苔核」圖：32x32、4 格橫排（跟 sporecap 同規格），深色外框、綠色苞＋會一亮一暗的黃綠核心
# 用法：python -I tools\make_mosscore_art.py  → art\claude\enemies\mosscore.png（再跑 tools\build_atlas.py）
import os
from PIL import Image

S = 32
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "art", "claude", "enemies", "mosscore.png")
OUTLINE = (22, 32, 18, 255)
ROCK_D, ROCK, ROCK_L = (58, 70, 58, 255), (84, 98, 80, 255), (118, 134, 108, 255)
MOSS_D, MOSS, MOSS_L = (50, 122, 52, 255), (88, 168, 70, 255), (150, 222, 96, 255)
POD_D, POD, POD_L = (44, 110, 50, 255), (78, 158, 66, 255), (134, 208, 96, 255)
CORE = [(200, 240, 90, 255), (232, 255, 130, 255), (255, 255, 214, 255)]
LEAF, LEAF_L = (64, 150, 60, 255), (160, 232, 104, 255)


def ell(px, cx, cy, rx, ry, col, cond=None):
    for y in range(S):
        for x in range(S):
            dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1 and (cond is None or cond(x, y, dx, dy)):
                px[x, y] = col


def frame(i):
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = im.load()
    bob = [0, -1, -1, 0][i]
    glow = [1, 2, 3, 2][i]
    # 石頭底座
    ell(px, 16, 25.5, 10.5, 4.5, ROCK)
    ell(px, 16, 26.5, 10.5, 3.5, ROCK_D, lambda x, y, dx, dy: dy > 0.25)
    ell(px, 13, 24, 5, 1.6, ROCK_L, lambda x, y, dx, dy: dy < 0)
    for x, y in [(7, 25), (8, 24), (9, 24), (22, 24), (23, 25), (24, 25), (18, 27), (12, 27)]:
        px[x, y] = MOSS
    for x, y in [(8, 25), (23, 24), (13, 26)]:
        px[x, y] = MOSS_L
    # 根（兩側抓著石頭）
    for x, y in [(9, 22), (8, 23), (22, 22), (23, 23), (10, 21), (21, 21)]:
        px[x, y] = POD_D
    # 苞
    cy = 14.5 + bob
    ell(px, 16, cy, 7.5, 8.5, POD)
    ell(px, 16, cy, 7.5, 8.5, POD_D, lambda x, y, dx, dy: dx * 0.8 + dy * 0.9 > 0.55)
    ell(px, 16, cy, 7.5, 8.5, POD_L, lambda x, y, dx, dy: dx * 0.8 + dy * 0.9 < -0.62)
    # 苞上的直紋
    for y in range(int(cy - 6), int(cy + 7)):
        for x in (12, 20):
            if px[x, y][3] and px[x, y] == POD:
                px[x, y] = POD_D
    # 裂開的口子＋發亮的核
    ell(px, 16, cy + 0.5, 3.2, 4.6, (26, 54, 26, 255))
    ell(px, 16, cy + 0.5, 1.2 + glow * 0.55, 2.2 + glow * 0.7, CORE[0])
    ell(px, 16, cy + 0.5, 0.8 + glow * 0.35, 1.4 + glow * 0.5, CORE[1])
    if glow >= 2:
        ell(px, 16, cy + 0.3, 0.9, 1.3 + (glow - 2) * 0.6, CORE[2])
    # 頂上的兩片葉子
    t = int(cy - 9)
    for x, y, c in [(15, t + 1, LEAF), (14, t, LEAF), (13, t, LEAF_L), (12, t + 1, LEAF), (17, t + 1, LEAF), (18, t, LEAF_L), (19, t - 1 if i in (1, 2) else t, LEAF), (20, t, LEAF), (16, t + 1, POD_D)]:
        if 0 <= y < S:
            px[x, y] = c
    # 亮的時候旁邊飄一兩顆光點
    if glow == 3:
        px[6, int(cy) - 3] = CORE[1]
        px[26, int(cy) + 1] = CORE[1]
    elif glow == 2:
        px[5, int(cy) - 5 + i] = CORE[0]
        px[27, int(cy) - 1] = CORE[0]
    # 外框
    src = im.copy().load()
    for y in range(S):
        for x in range(S):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < S and 0 <= ny < S and src[nx, ny][3] and src[nx, ny] not in (CORE[0], CORE[1]) or (0 <= nx < S and 0 <= ny < S and src[nx, ny][3] and 8 < nx < 24):
                    px[x, y] = OUTLINE
                    break
    return im


sheet = Image.new("RGBA", (S * 4, S), (0, 0, 0, 0))
for i in range(4):
    sheet.paste(frame(i), (i * S, 0))
sheet.save(OUT)
sheet.resize((S * 4 * 6, S * 6), Image.NEAREST).save(os.path.join(os.environ.get("TEMP", "."), "mosscore_preview.png"))
print("ok", os.path.normpath(OUT))
