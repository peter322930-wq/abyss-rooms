# 田園階段 C（12-18）：料理鍋（家具，3 格動畫：冒泡＋火）＋ 7 道料理圖示（每格 20×20，順序＝data.js farm.dishes）
# 畫法跟 hub_furniture_1218.py 同一套：外框比最暗的顏色還暗、左上打光、火和蒸氣畫在自發光層。
# 用法：python -I art/claude_src/hub_cook_1218.py  → art/claude/hub/farm_cookpot.png、dish_icons.png，總覽 plans/r1/cook_sheet.png
import os, sys, zlib, math
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hub_furniture_1218 import mk, flat, light_dir, OUT, SHEET, C, FONT, GOLD, STONE_F   # noqa: E402

OL = '#0c0a14'
IRON = ('#14141c', '#2a2a36', '#44445a', '#6e6e88')


def cookpot(cv, f):
    # 石灶：3/4 視角方塊
    cv.box(4, 30, 40, 8, 12, STONE_F)
    cv.r(14, 40, 20, 8, C('#120a08'))   # 灶口
    fl = [(17, 4), (22, 6), (27, 5)]
    for i, (x, h) in enumerate(fl):
        hh = h + (1 if (f + i) % 3 == 0 else 0) - (1 if (f + i) % 3 == 2 else 0)
        cv.r(x, 47 - hh, 3, hh, C('#ff7a2a'), em=True); cv.r(x + 1, 47 - hh + 1, 1, hh - 1, C('#ffd060'), em=True)
    # 鍋：大鑄鐵鍋
    cv.ell(5, 14, 38, 22, C(OL)); cv.ell(6, 15, 36, 20, C(IRON[1]))
    cv.ell(8, 18, 32, 15, C(IRON[2])); cv.r(9, 21, 6, 2, C(IRON[3]))   # 左上亮
    cv.ell(22, 18, 20, 16, C(IRON[1])); cv.ell(20, 16, 18, 14, C(IRON[2]))   # 右下暗面（新月形）
    # 鍋口＋湯
    cv.ell(7, 11, 34, 10, C(OL)); cv.ell(8, 12, 32, 8, C(IRON[3]))
    cv.ell(10, 13, 28, 6, C('#7a3a14')); cv.ell(11, 13, 24, 4, C('#c06a24'))
    for k in range(3):   # 泡泡
        bx = 13 + ((f * 7 + k * 9) % 22); cv.r(bx, 14 + (k % 2), 2, 2, C('#f0a050')); cv.p(bx, 14 + (k % 2), C('#ffd090'))
    # 把手
    cv.r(3, 18, 3, 6, C(OL)); cv.r(42, 18, 3, 6, C(OL)); cv.r(4, 19, 1, 4, C(IRON[3])); cv.r(43, 19, 1, 4, C(IRON[2]))
    # 蒸氣（半透明，自發光層）
    def steam(d):
        for k in range(3):
            y = 8 - ((f * 3 + k * 4) % 10); x = 16 + k * 7 + (1 if (f + k) % 2 else -1)
            d.rectangle([x, y, x + 2, y + 2], fill=(230, 230, 240, 120 - k * 20))
    cv.over(steam, em=True)


# ════════ 料理圖示（20×20） ════════
def bowl(cv, soup, hi):
    cv.ell(2, 9, 16, 10, C(OL)); cv.ell(3, 10, 14, 8, C('#c8a070')); cv.r(12, 11, 4, 6, C('#9a7848')); cv.r(5, 15, 10, 2, C('#8a6a40')); cv.r(4, 11, 2, 3, C('#ecc890'))
    cv.ell(3, 8, 14, 5, C(OL)); cv.ell(4, 9, 12, 3, C(soup)); cv.r(6, 9, 3, 1, C(hi))


def i_soup(cv):
    bowl(cv, '#4ab8c8', '#bff4ff')
    for x in (6, 11): cv.r(x, 6, 2, 2, C('#2a8aa0')); cv.p(x, 6, C('#c8f8ff'))
    cv.r(9, 3, 1, 4, C('#2f6a38'))


def i_bread(cv):
    cv.ell(2, 7, 16, 11, C(OL)); cv.ell(3, 8, 14, 9, C('#a8661e')); cv.ell(4, 8, 10, 6, C('#e0a040'))
    for x in (6, 10, 14): cv.r(x - 1, 10, 2, 1, C('#7a4410'))
    cv.r(5, 9, 3, 1, C('#ffe0a0'))


def i_salad(cv):
    bowl(cv, '#3f8a40', '#6ab858')
    cv.r(12, 10, 4, 2, C('#2f6a38')); cv.r(11, 13, 5, 3, C('#5a3e22'))
    for (x, y, c) in ((5, 5, '#8aa0ff'), (9, 3, '#c0a0ff'), (12, 6, '#a0d0ff')):
        cv.r(x, y, 3, 5, C('#6a6ad0')); cv.r(x, y, 2, 4, C(c)); cv.p(x, y, C('#ffffff'))


def i_jelly(cv):
    cv.r(4, 16, 12, 2, C(OL)); cv.r(5, 16, 10, 1, C('#c8d8e8'))
    cv.r(5, 5, 10, 11, C(OL)); cv.r(6, 6, 8, 10, C('#5a8ad8')); cv.r(6, 6, 3, 9, C('#9ac0ff')); cv.r(12, 8, 2, 8, C('#3a5aa8'))
    cv.r(8, 3, 3, 3, C('#1a3a80')); cv.r(8, 3, 2, 2, C('#e8f6ff'))


def i_stew(cv):
    bowl(cv, '#a8401a', '#ff9a5a')
    cv.r(6, 8, 3, 2, C('#e85060')); cv.r(11, 8, 3, 2, C('#7a3a20')); cv.p(6, 8, C('#fff0e0'))


def i_fry(cv):
    cv.ell(1, 10, 18, 7, C(OL)); cv.ell(2, 11, 16, 5, C('#2a2a36')); cv.r(16, 12, 4, 2, C(OL))
    for (x, c) in ((4, '#e8401a'), (8, '#ff6a20'), (12, '#e8401a')):
        cv.r(x, 8, 2, 5, C('#4a0c06')); cv.r(x, 8, 1, 4, C(c))
    cv.r(6, 10, 2, 2, C('#4a7a2a'))


def i_plate(cv):
    cv.ell(1, 8, 18, 10, C(OL)); cv.ell(2, 9, 16, 8, C('#e8e0d0')); cv.r(4, 15, 12, 1, C('#a8a090'))
    for (x, y, a, b) in ((4, 9, '#4ad0e0', '#2a8aa0'), (8, 8, '#e0b046', '#a8772a'), (12, 9, '#8aa0ff', '#3a4ac0'),
                         (5, 12, '#7ab8ff', '#1a3a80'), (9, 12, '#e85060', '#8a1a20'), (13, 12, '#ff6a20', '#6a1408')):
        cv.r(x, y, 3, 2, C(b)); cv.r(x, y, 2, 1, C(a))


DISHES = [('soup', '鈴光湯', i_soup), ('bread', '金穗麵包', i_bread), ('salad', '晶芽沙拉', i_salad), ('jelly', '霜莓凍', i_jelly),
          ('stew', '赤焰菇燉肉', i_stew), ('fry', '熔岩椒炒', i_fry), ('plate', '豐收拼盤', i_plate)]


def render():
    pw, ph = 48, 50
    strip = Image.new('RGBA', (pw * 3, ph), (0, 0, 0, 0))
    for k in range(3):
        cv = mk(pw, ph, zlib.crc32(b'cookpot')); cookpot(cv, k); strip.alpha_composite(light_dir(flat(cv)), (k * pw, 0))
    strip.save(os.path.join(OUT, 'farm_cookpot.png'))
    ic = Image.new('RGBA', (20 * len(DISHES), 20), (0, 0, 0, 0))
    for i, (_, _, fn) in enumerate(DISHES):
        cv = mk(20, 20, i); fn(cv); fr = light_dir(flat(cv))
        if i == 2: fr = light_dir(fr)   # 沙拉：品質檢查抓到枕頭打光 → 再加一次左上打光
        ic.alpha_composite(fr, (i * 20, 0))
    ic.save(os.path.join(OUT, 'dish_icons.png'))
    sc = 6; f2 = ImageFont.truetype(FONT, 15)
    sheet = Image.new('RGB', (max(strip.width, ic.width) * sc + 40, (ph + 20) * sc + 80), (30, 36, 44)); d = ImageDraw.Draw(sheet)
    big = strip.resize((strip.width * sc, strip.height * sc), Image.NEAREST); sheet.paste(big, (20, 20), big)
    big = ic.resize((ic.width * sc, ic.height * sc), Image.NEAREST); y = 40 + ph * sc; sheet.paste(big, (20, y), big)
    for i, (_, zh, _) in enumerate(DISHES): d.text((20 + i * 20 * sc, y + 20 * sc + 4), zh, font=f2, fill=(230, 220, 205))
    p = os.path.join(SHEET, 'cook_sheet.png'); sheet.save(p); return p


if __name__ == '__main__':
    print(render())
