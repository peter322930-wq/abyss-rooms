# 12-05 坑洞重畫（玩家把第二關的坑洞當成掩體）：畫成明顯「凹下去的洞」——上緣亮邊、看得到北面內壁（石磚往下漸暗）、洞底全黑＋一點點灰塵。
#   python -I tools/make_pit_tiles.py   → art/claude/tiles/s1～s4_pit.png（20×20），再跑 tools/build_atlas.py
import os, random
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(R, "art", "claude", "tiles")
PAL = {   # 上緣亮邊、上緣暗邊、內壁亮、內壁暗、洞底、灰塵
    1: ((120, 150, 104), (62, 82, 58), (70, 78, 64), (34, 38, 32), (6, 7, 8), (60, 80, 56)),     # 苔石地窖
    2: ((170, 222, 240), (78, 120, 150), (88, 120, 150), (36, 50, 70), (4, 7, 14), (120, 170, 210)),   # 冰晶礦坑
    3: ((240, 130, 70), (130, 56, 34), (96, 52, 40), (44, 22, 18), (10, 4, 4), (200, 90, 40)),      # 熔岩神殿
    4: ((190, 150, 240), (92, 64, 140), (84, 66, 120), (38, 28, 60), (6, 4, 12), (150, 110, 220)),   # 隱藏關
}


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


for f, (lip, lipd, wall, walld, bottom, dust) in PAL.items():
    rnd = random.Random(f * 97)
    im = Image.new("RGBA", (20, 20), bottom + (255,))
    px = im.load()
    for y in range(20):
        for x in range(20):
            if y <= 1:   # 上緣：亮邊（地板的邊緣）
                px[x, y] = (lip if y == 0 else lipd) + (255,)
            elif y <= 8:   # 北面內壁：石磚，越往下越暗
                t = (y - 2) / 7
                c = mix(wall, walld, t)
                if (y - 2) % 3 == 2 or (x + (4 if (y // 3) % 2 else 0)) % 8 == 0:
                    c = mix(c, (0, 0, 0), 0.45)   # 磚縫
                c = mix(c, bottom, t * 0.85)
                px[x, y] = c + (255,)
            else:   # 洞底：幾乎全黑，中間更深
                d = abs(x - 9.5) / 10
                px[x, y] = mix(bottom, (0, 0, 0), 0.5 - d * 0.5) + (255,)
            if x == 0 or x == 19:   # 左右兩側的薄邊，讓它看起來是凹進地板
                px[x, y] = (lipd if y > 1 else lip) + (255,)
    for _ in range(4):   # 洞底的灰塵／微光，看起來有深度
        x, y = rnd.randint(3, 16), rnd.randint(11, 17)
        px[x, y] = mix(dust, bottom, 0.55) + (255,)
    im.save(os.path.join(OUT, f"s{f}_pit.png"))
print("pit tiles written")
