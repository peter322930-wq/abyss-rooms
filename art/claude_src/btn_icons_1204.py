# 12-04 主人：手機觸控按鈕不要直接寫「射擊／翻滾／換槍／互動」，改成有美術風格的像素圖示
# 每個圖示 15x15 格點手畫 → 自動上亮面（上緣）／暗面（下緣）→ 加 1px 深色外框 → 17x17 PNG（畫面上用 CSS 最近鄰放大）
# Run: python -I art/claude_src/btn_icons_1204.py   (from rogue_web/)
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
OUT = os.path.join(ROOT, "art", "claude", "ui"); os.makedirs(OUT, exist_ok=True)
OUTLINE = (10, 12, 16, 255)

def hexc(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)

ICONS = {
    # 射擊：準心
    "fire": (("#ff6a86", "#ffc8d2", "#b8304c"), [
        "......xxx......",
        "......xxx......",
        "....xxxxxxx....",
        "...xx.....xx...",
        "..xx.......xx..",
        "..x....x....x..",
        "xxx....x....xxx",
        "xxx..xxxxx..xxx",
        "xxx....x....xxx",
        "..x....x....x..",
        "..xx.......xx..",
        "...xx.....xx...",
        "....xxxxxxx....",
        "......xxx......",
        "......xxx......",
    ]),
    # 翻滾：往前衝的雙箭頭＋速度線
    "roll": (("#7ae0ff", "#d8f6ff", "#2a8ab0"), [
        "...............",
        "....xx....xx...",
        ".....xx....xx..",
        "......xx....xx.",
        "xx.....xx....xx",
        ".......xx....xx",
        "xxx...xx....xx.",
        ".....xx....xx..",
        "xx..xx....xx...",
        "...............",
        "...............",
        "...............",
        "...............",
        "...............",
        "...............",
    ]),
    # 換槍：上右下左兩個箭頭
    "swap": (("#ffd25a", "#fff0b0", "#b8801a"), [
        "..........x....",
        "..........xx...",
        "xxxxxxxxxxxxx..",
        "xxxxxxxxxxxxxx.",
        "xxxxxxxxxxxxx..",
        "..........xx...",
        "..........x....",
        "...............",
        "....x..........",
        "...xx..........",
        "..xxxxxxxxxxxxx",
        ".xxxxxxxxxxxxxx",
        "..xxxxxxxxxxxxx",
        "...xx..........",
        "....x..........",
    ]),
    # 互動：伸出食指點一下的手
    "use": (("#f4d8b0", "#fff4e4", "#b8885a"), [
        ".....xx........",
        "....xxxx.......",
        "....xxxx.......",
        "....xxxx.......",
        "....xxxx.......",
        "....xxxxxx.x...",
        "....xxxx.xx.x..",
        ".xx.xxxx.xx.xx.",
        ".xxxxxxxxxxxxx.",
        "..xxxxxxxxxxxx.",
        "..xxxxxxxxxxxx.",
        "...xxxxxxxxxx..",
        "...xxxxxxxxxx..",
        "....xxxxxxxx...",
        "....xxxxxxxx...",
    ]),
    # 技能：閃電
    "skill": (("#c89aff", "#f0e0ff", "#7a4ad0"), [
        ".........xxxx..",
        "........xxxx...",
        ".......xxxx....",
        "......xxxx.....",
        ".....xxxx......",
        "....xxxxxxxxx..",
        "...xxxxxxxxx...",
        "........xxx....",
        ".......xxx.....",
        "......xxx......",
        ".....xxx.......",
        "....xx.........",
        "...xx..........",
        "..x............",
        "...............",
    ]),
}

def make(name, cols, rows):
    base, hi, lo = (hexc(c) for c in cols)
    h, w = len(rows), len(rows[0]); on = lambda x, y: 0 <= x < w and 0 <= y < h and rows[y][x] == "x"
    img = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0)); px = img.load()
    for y in range(h):
        for x in range(w):
            if not on(x, y): continue
            c = hi if not on(x, y - 1) or not on(x - 1, y) and on(x + 1, y) and not on(x, y - 1) else lo if not on(x, y + 1) or not on(x + 1, y) and not on(x, y + 1) else base
            if not on(x, y - 1): c = hi
            elif not on(x, y + 1): c = lo
            px[x + 1, y + 1] = c
    # 1px 外框（上下左右四鄰）
    for y in range(h + 2):
        for x in range(w + 2):
            if px[x, y][3]: continue
            if any(0 <= x + dx < w + 2 and 0 <= y + dy < h + 2 and px[x + dx, y + dy][3] and px[x + dx, y + dy] != OUTLINE for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUTLINE
    # 置中到 17x17（翻滾圖示比較扁）
    bb = img.getbbox(); c = img.crop(bb); img = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
    img.alpha_composite(c, ((w + 2 - c.width) // 2, (h + 2 - c.height) // 2))
    img.save(os.path.join(OUT, f"btn_{name}.png"))
    # 預覽：8 倍
    return img.resize(((w + 2) * 8, (h + 2) * 8), Image.NEAREST)

prev = [make(k, *v) for k, v in ICONS.items()]
sheet = Image.new("RGBA", (sum(p.width for p in prev) + 20 * len(prev), prev[0].height + 20), (40, 46, 40, 255))
x = 10
for p in prev: sheet.alpha_composite(p, (x, 10)); x += p.width + 20
sheet.save(os.path.join(HERE, "_btn_icons_preview.png"))
print("ok", list(ICONS))
