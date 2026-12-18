# 成就展示廳（12-18 主人：大廳下面放一間成就展示房，牆上掛成就牌可以互動）
# 畫法、色票跟 hub_furniture_1218.py（R1 家具組）同一套：3/4 視角方塊、金邊、左上打光、外框比最暗的顏色還暗。
# 輸出 art/claude/hub/hall_*.png（多格＝橫排），總覽 plans/r1/hall_sheet.png
# 用法：python -I art/claude_src/hub_hall_1218.py
import math, os, sys, zlib
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hub_furniture_1218 import mk, flat, light_dir, GOLD, WOOD, STONE_H, OUT, SHEET, C, FONT   # noqa: E402

ITEMS = []
OL = '#0c0a14'
VELVET = ('#240a16', '#3e1226', '#5a1c36', '#7a2a4a')
STAT = ('#1e1c2c', '#3c3a52', '#5c5a78', '#8a88a8')   # 雕像石：比牆的紫石灰一點
RUBY = ('#4a0a18', '#9a1a30', '#e0404a', '#ff9a8a')


def item(name, zh, w, h, frames=1, shade=False):
    def deco(fn):
        ITEMS.append((name, zh, w, h, frames, shade, fn)); return fn
    return deco


# ════════ 牆上的成就牌：金框＋酒紅絨布；徽章、獎章、名字由遊戲畫上去 ════════
# 第 0 格＝還沒全拿；第 1 格＝整類全拿（框變亮金、兩邊月桂葉、頂上紅寶石）
@item('hall_plaque', '成就牌', 44, 50, 2)
def _(cv, f):
    g = GOLD if f == 0 else ('#8a5a1a', '#d09a30', '#ffd050', '#fff4b0')
    cv.r(2, 4, 40, 44, C(OL))
    cv.r(3, 5, 38, 42, C(g[1])); cv.r(3, 5, 38, 1, C(g[3])); cv.r(3, 5, 1, 42, C(g[2]))
    cv.r(40, 6, 1, 41, C(g[0])); cv.r(4, 46, 37, 1, C(g[0]))
    cv.r(5, 7, 34, 38, C(OL))
    cv.r(6, 8, 32, 36, C(VELVET[1]))
    for x in range(8, 38, 4): cv.r(x, 9, 1, 34, C(VELVET[2]))   # 絨布的直紋
    cv.r(6, 8, 32, 1, C(VELVET[0])); cv.r(6, 8, 1, 36, C(VELVET[0]))   # 框投在絨布上的影子（左上）
    # 徽章底座（圓）
    cv.ell(14, 9, 16, 15, C(OL)); cv.ell(15, 10, 14, 13, C(g[0])); cv.ell(16, 11, 12, 11, C('#1a0a12'))
    # 名牌
    cv.r(7, 37, 30, 8, C(OL)); cv.r(8, 38, 28, 6, C(g[1])); cv.r(8, 38, 28, 1, C(g[3])); cv.r(8, 43, 28, 1, C(g[0]))
    cv.r(9, 40, 1, 1, C(g[0])); cv.r(34, 40, 1, 1, C(g[0]))   # 鉚釘
    # 頂上的掛勾
    cv.r(20, 0, 4, 5, C(OL)); cv.r(21, 1, 2, 3, C(g[2]))
    if f == 1:
        cv.r(19, 2, 6, 5, C(OL)); cv.r(20, 3, 4, 3, C(RUBY[2])); cv.r(20, 3, 2, 1, C(RUBY[3])); cv.r(23, 5, 1, 1, C(RUBY[1]))
        for side in (0, 1):   # 月桂葉
            for i in range(4):
                x = 10 - i if side == 0 else 32 + i; y = 21 - i * 3
                xx = x if side == 0 else x - 1
                cv.r(xx, y, 2, 2, C('#4a8a2a')); cv.r(xx + (0 if side == 0 else 1), y, 1, 1, C('#9ad048'))


# 徽章 14×14：照 achieve.js 分類的順序（遊玩、戰鬥、挑戰、藍量模式、終焉難度、幽幽之王、失序世界、收集、圖鑑、故事）
def em_hourglass(cv):
    cv.r(3, 1, 8, 2, C(GOLD[2])); cv.r(3, 11, 8, 2, C(GOLD[2])); cv.r(3, 1, 8, 1, C(GOLD[3]))
    for i in range(4): cv.r(4 + i, 3 + i, 6 - i * 2, 1, C('#c8e0f0')); cv.r(4 + i, 10 - i, 6 - i * 2, 1, C('#c8e0f0'))
    cv.r(6, 7, 2, 1, C('#e0b046')); cv.r(5, 9, 4, 1, C('#e0b046')); cv.r(4, 10, 6, 1, C('#e0b046'))
    cv.r(4, 3, 1, 3, C('#ffffff'))


def em_swords(cv):
    for i in range(9):
        cv.r(2 + i, 2 + i, 2, 1, C('#d0d8e8')); cv.r(10 - i, 2 + i, 2, 1, C('#a0a8c0'))
    cv.r(2, 2, 1, 1, C('#ffffff')); cv.r(11, 2, 1, 1, C('#ffffff'))
    for (x, y) in ((1, 9), (10, 9)): cv.r(x, y, 3, 1, C(GOLD[2]))
    cv.r(1, 11, 2, 2, C('#7a4a2c')); cv.r(11, 11, 2, 2, C('#7a4a2c'))


def em_skull(cv):
    cv.ell(2, 2, 10, 9, C('#e8e0d0')); cv.r(4, 9, 6, 3, C('#e8e0d0'))
    cv.r(4, 6, 2, 2, C('#2a1018')); cv.r(8, 6, 2, 2, C('#2a1018')); cv.r(6, 8, 2, 1, C('#5a4a48'))
    cv.r(5, 11, 1, 1, C('#5a4a48')); cv.r(7, 11, 1, 1, C('#5a4a48'))
    cv.r(0, 1, 2, 3, C('#c04050')); cv.r(12, 1, 2, 3, C('#c04050')); cv.r(3, 3, 2, 1, C('#ffffff'))


def em_mana(cv):
    cv.r(5, 1, 4, 3, C('#8a8a9a')); cv.r(5, 1, 4, 1, C('#c8c8d8'))
    cv.ell(2, 4, 10, 9, C('#2a5ad0')); cv.ell(3, 7, 8, 5, C('#4a9aff'))
    cv.r(4, 6, 2, 2, C('#c8f0ff')); cv.r(9, 10, 1, 1, C('#1a3a90'))


def em_doom(cv):
    cv.ell(1, 1, 12, 12, C('#5a0a14')); cv.ell(3, 3, 8, 8, C('#c02030')); cv.ell(5, 4, 4, 6, C('#100408'))
    for (x, y) in ((6, 0), (6, 13), (0, 6), (13, 6)): cv.r(x, y, 2 if y in (0, 13) else 1, 1 if y in (0, 13) else 2, C('#ff6a4a'))
    cv.r(4, 4, 1, 1, C('#ff9a8a'))


def em_ghost(cv):
    cv.ell(2, 4, 10, 8, C('#d0d8ff')); cv.r(2, 8, 10, 4, C('#d0d8ff'))
    for x in (2, 6, 10): cv.r(x, 12, 2, 1, C('#d0d8ff'))
    cv.r(4, 7, 2, 2, C('#2a2448')); cv.r(8, 7, 2, 2, C('#2a2448')); cv.r(10, 6, 1, 4, C('#9aa0d0'))
    cv.r(3, 1, 8, 3, C(GOLD[2])); cv.r(3, 0, 1, 1, C(GOLD[3])); cv.r(6, 0, 2, 1, C(GOLD[3])); cv.r(10, 0, 1, 1, C(GOLD[3])); cv.r(6, 2, 2, 1, C('#e0404a'))


def em_chaos(cv):
    pts = []
    for i in range(40):
        a = i * 0.42; r = 0.6 + i * 0.14; pts.append((7 + math.cos(a) * r, 7 + math.sin(a) * r))
    for i, (x, y) in enumerate(pts):
        cv.r(int(x), int(y), 1, 1, C('#e0a0ff' if i > 20 else '#9a5ad0'))
    cv.r(6, 6, 2, 2, C('#ffffff')); cv.r(11, 2, 2, 2, C('#4ad0e0')); cv.r(1, 11, 2, 1, C('#4ad0e0'))


def em_chest(cv):
    cv.r(1, 5, 12, 8, C(OL)); cv.r(2, 6, 10, 6, C('#8a5630')); cv.r(1, 3, 12, 4, C(OL)); cv.r(2, 3, 10, 3, C('#b07a44'))
    cv.r(2, 3, 10, 1, C('#d09a5a')); cv.r(2, 7, 10, 1, C(GOLD[1])); cv.r(6, 6, 2, 3, C(GOLD[2])); cv.r(6, 6, 1, 1, C(GOLD[3]))
    cv.r(3, 1, 2, 2, C('#ffe28a')); cv.r(9, 0, 2, 2, C('#7ae8ff'))


def em_book(cv):
    cv.r(1, 3, 6, 9, C('#e8dcc0')); cv.r(7, 3, 6, 9, C('#d8c8a0')); cv.r(6, 3, 2, 10, C('#7a2034'))
    cv.r(0, 11, 14, 2, C('#7a2034')); cv.r(2, 5, 4, 1, C('#6a5a4a')); cv.r(2, 7, 3, 1, C('#6a5a4a')); cv.r(8, 5, 4, 1, C('#6a5a4a')); cv.r(8, 7, 4, 1, C('#6a5a4a'))
    cv.r(9, 9, 2, 2, C('#4ab060'))


def em_scroll(cv):
    cv.r(2, 2, 10, 10, C('#e8dcc0')); cv.r(1, 1, 12, 2, C('#c8b890')); cv.r(1, 11, 12, 2, C('#c8b890'))
    cv.r(3, 5, 6, 1, C('#6a5a4a')); cv.r(3, 7, 7, 1, C('#6a5a4a')); cv.r(3, 9, 4, 1, C('#6a5a4a'))
    cv.r(10, 3, 1, 6, C('#ffffff')); cv.r(11, 2, 2, 2, C('#ffd65a')); cv.r(12, 1, 1, 1, C('#fff2b0'))   # 螢火


EMBLEMS = [em_hourglass, em_swords, em_skull, em_mana, em_doom, em_ghost, em_chaos, em_chest, em_book, em_scroll]


@item('hall_emblems', '成就牌徽章（10 類）', 14, 14, len(EMBLEMS))
def _(cv, f): EMBLEMS[f](cv)


# 獎章：0＝空的凹槽、1＝拿到的金章、2＝剛拿到還沒來看的（亮一點）
@item('hall_medal', '獎章', 7, 7, 3)
def _(cv, f):
    if f == 0:
        cv.ell(0, 0, 7, 7, C('#1a0a12')); cv.ell(1, 1, 5, 5, C('#2e0e1e')); cv.r(2, 5, 3, 1, C(VELVET[2]))
        return
    g = GOLD if f == 1 else ('#a8772a', '#e0b046', '#ffe28a', '#ffffff')
    cv.ell(0, 0, 7, 7, C(OL)); cv.ell(1, 1, 5, 5, C(g[1])); cv.r(2, 2, 2, 2, C(g[2])); cv.r(2, 2, 2, 1, C(g[3]))
    cv.r(4, 4, 2, 1, C(g[0])); cv.r(5, 3, 1, 2, C(g[0]))


# ════════ 地上的東西 ════════
@item('hall_trophy', '大獎盃台', 64, 72, 4)
def _(cv, f):
    cv.shadow(2, 60, 60, 11)
    cv.box(6, 46, 52, 6, 16, STONE_H)                # 底座第一階
    cv.r(6, 46, 52, 1, C(GOLD[2])); cv.r(7, 58, 50, 1, C(GOLD[1]))
    cv.box(14, 36, 36, 5, 12, STONE_H, shadow=False)  # 第二階
    cv.r(14, 36, 36, 1, C(GOLD[2]))
    cv.r(28, 43, 8, 4, C(GOLD[1])); cv.r(28, 43, 8, 1, C(GOLD[3]))   # 刻字小牌
    # 獎盃本體
    cv.r(24, 31, 16, 6, C(OL)); cv.r(25, 32, 14, 4, C(GOLD[1])); cv.r(25, 32, 14, 1, C(GOLD[2]))   # 盃座
    cv.r(29, 24, 6, 8, C(OL)); cv.r(30, 24, 4, 8, C(GOLD[1])); cv.r(30, 24, 1, 8, C(GOLD[2]))      # 盃腳
    cv.ell(18, 4, 28, 24, C(OL)); cv.r(18, 4, 28, 10, C(OL))
    cv.ell(19, 5, 26, 22, C(GOLD[1])); cv.r(19, 5, 26, 9, C(GOLD[1]))
    cv.ell(21, 7, 14, 16, C(GOLD[2])); cv.r(21, 5, 14, 8, C(GOLD[2]))
    cv.r(38, 8, 5, 14, C(GOLD[0]))                                                                 # 右邊背光
    cv.r(18, 4, 28, 2, C(OL)); cv.r(19, 5, 26, 1, C(GOLD[3])); cv.r(20, 6, 24, 2, C('#4a2a10'))   # 盃口（看得到裡面）
    for sx in (0, 1):   # 把手
        x0 = 12 if sx == 0 else 45
        cv.r(x0, 8, 7, 3, C(OL)); cv.r(x0, 8, 3, 11, C(OL)); cv.r(x0 + 1, 9, 5, 1, C(GOLD[1])); cv.r(x0 + 1, 9, 1, 9, C(GOLD[1])); cv.r(x0 + 1, 17, 6, 3, C(OL)); cv.r(x0 + 2, 18, 4, 1, C(GOLD[1]))
        if sx == 1: cv.r(x0 + 1, 9, 5, 1, C(GOLD[0])); cv.r(x0 + 1, 9, 1, 9, C(GOLD[0]))
    cv.ell(28, 12, 8, 8, C(OL)); cv.ell(29, 13, 6, 6, C(RUBY[1])); cv.r(30, 14, 3, 3, C(RUBY[2])); cv.r(30, 14, 1, 1, C(RUBY[3]))   # 紅寶石
    # 一道亮光從左往右掃過去（4 格）
    sx = 20 + f * 6
    for y in range(7, 24):
        x = sx + (y - 7) // 3
        if 20 <= x <= 40 and cv.im.getpixel((x, y))[3] > 0 and cv.im.getpixel((x, y))[:3] != C(OL)[:3]:
            cv.r(x, y, 1, 1, C(GOLD[3]))


@item('hall_statue', '騎士石像', 24, 54, 1, True)
def _(cv, f):
    cv.box(1, 40, 22, 4, 10, STONE_H)
    cv.r(1, 40, 22, 1, C(GOLD[1]))
    s = STAT
    cv.r(6, 12, 12, 29, C(OL)); cv.r(7, 13, 10, 27, C(s[2])); cv.r(7, 13, 3, 27, C(s[3])); cv.r(15, 14, 2, 26, C(s[1]))   # 身體＋披風
    cv.r(6, 22, 12, 2, C(s[1]))                                    # 腰帶
    cv.ell(7, 2, 10, 11, C(OL)); cv.ell(8, 3, 8, 9, C(s[2])); cv.r(9, 4, 3, 3, C(s[3])); cv.r(9, 7, 6, 1, C(s[0]))   # 頭盔、面罩縫
    cv.r(11, 0, 2, 3, C(OL)); cv.r(11, 1, 2, 2, C('#7a2034'))     # 盔頂羽毛
    cv.r(10, 24, 4, 3, C(OL)); cv.r(11, 24, 2, 3, C(s[3]))       # 雙手握劍柄
    cv.r(11, 27, 2, 14, C(OL)); cv.r(11, 27, 1, 13, C('#c8c8d8')); cv.r(12, 27, 1, 13, C('#8a8a9a'))   # 劍往下插
    cv.r(8, 26, 8, 2, C(OL)); cv.r(9, 26, 6, 1, C(GOLD[1]))      # 護手
    cv.r(3, 14, 4, 12, C(OL)); cv.r(4, 15, 2, 10, C(s[2])); cv.r(17, 14, 4, 12, C(OL)); cv.r(18, 15, 2, 10, C(s[1]))   # 肩甲／手臂


@item('hall_case', '玻璃展示櫃', 30, 40, 4, True)
def _(cv, f):
    cv.box(1, 22, 28, 4, 14, WOOD)
    cv.r(1, 22, 28, 1, C(GOLD[2]))
    # 玻璃罩
    cv.r(3, 2, 24, 21, C(OL)); cv.over(lambda d: d.rectangle([4, 3, 25, 22], fill=(120, 170, 220, 60)))
    cv.r(4, 3, 22, 1, C('#c8e8ff')); cv.r(4, 3, 1, 19, C('#9ac8f0'))
    cv.r(10, 18, 10, 3, C('#3e1226')); cv.r(10, 18, 10, 1, C('#7a2a4a'))   # 絨布墊
    x, y = 15, 11
    if f == 0:   # 王冠
        cv.r(9, 12, 12, 5, C(OL)); cv.r(10, 13, 10, 3, C(GOLD[2])); cv.r(10, 13, 10, 1, C(GOLD[3]))
        for px in (9, 14, 19): cv.r(px, 9, 2, 4, C(OL)); cv.r(px, 10, 2, 2, C(GOLD[2]))
        cv.r(14, 14, 2, 1, C(RUBY[2]))
    elif f == 1:   # 頭骨
        cv.ell(10, 7, 10, 9, C(OL)); cv.ell(11, 8, 8, 7, C('#e8e0d0')); cv.r(12, 14, 6, 3, C('#e8e0d0'))
        cv.r(12, 11, 2, 2, C('#2a1018')); cv.r(16, 11, 2, 2, C('#2a1018')); cv.r(12, 9, 2, 1, C('#ffffff'))
    elif f == 2:   # 劍
        cv.r(14, 4, 2, 11, C(OL)); cv.r(14, 4, 1, 11, C('#e0e8f0')); cv.r(15, 4, 1, 11, C('#9aa0b0'))
        cv.r(11, 14, 8, 2, C(OL)); cv.r(12, 14, 6, 1, C(GOLD[2])); cv.r(14, 16, 2, 3, C('#7a4a2c'))
    else:   # 龍蛋
        cv.ell(10, 5, 10, 13, C(OL)); cv.ell(11, 6, 8, 11, C('#4a9a8a')); cv.r(12, 8, 2, 3, C('#9ae8d0'))
        for (px, py) in ((15, 9), (13, 13), (17, 13)): cv.r(px, py, 2, 1, C('#2a5a50'))
    cv.r(22, 6, 1, 4, C('#ffffff')); cv.r(21, 11, 1, 2, C('#c8e8ff'))   # 玻璃反光


@item('hall_rope', '紅絨圍欄', 40, 20, 1, True)
def _(cv, f):
    for px in (1, 34):
        cv.shadow(px - 1, 16, 7, 4)
        cv.r(px, 4, 5, 15, C(OL)); cv.r(px + 1, 5, 3, 13, C(GOLD[1])); cv.r(px + 1, 5, 1, 13, C(GOLD[2])); cv.r(px + 3, 5, 1, 13, C(GOLD[0]))
        cv.r(px, 2, 5, 4, C(OL)); cv.r(px + 1, 2, 3, 3, C(GOLD[2])); cv.r(px + 1, 2, 1, 1, C(GOLD[3]))
        cv.r(px - 1, 17, 7, 2, C(OL)); cv.r(px, 17, 5, 1, C(GOLD[1]))
    for x in range(6, 34):
        t = (x - 6) / 27; y = int(6 + math.sin(t * math.pi) * 4)
        cv.r(x, y, 1, 3, C(OL)); cv.r(x, y + 1, 1, 1, C('#c02840'))
        cv.r(x, y + 1, 1, 1, C('#e05068') if 10 < x < 22 else C('#c02840'))


@item('hall_records', '紀錄石碑', 32, 44, 1, True)
def _(cv, f):
    cv.box(2, 34, 28, 3, 7, STONE_H)
    cv.r(6, 2, 20, 34, C(OL)); cv.ell(6, 0, 20, 8, C(OL))
    cv.r(7, 4, 18, 31, C(STONE_H[2])); cv.ell(7, 1, 18, 7, C(STONE_H[2]))
    cv.r(7, 4, 3, 31, C(STONE_H[3])); cv.r(22, 5, 3, 30, C(STONE_H[1]))
    cv.r(11, 6, 10, 6, C(GOLD[1])); cv.r(13, 7, 6, 3, C(GOLD[2])); cv.r(15, 10, 2, 2, C(GOLD[1]))   # 刻的小獎盃
    for (yy, w) in ((15, 12), (19, 10), (23, 12), (27, 9), (31, 11)): cv.r(10, yy, w, 1, C(GOLD[1])); cv.r(10, yy, 2, 1, C(GOLD[2]))


@item('hall_door_arch', '往上的拱門', 44, 62)
def _(cv, f):
    cv.r(0, 10, 44, 52, C(OL)); cv.ell(0, 0, 44, 24, C(OL))
    cv.r(3, 12, 38, 50, C('#3b3463')); cv.ell(3, 3, 38, 20, C('#3b3463'))
    cv.r(3, 12, 2, 50, C('#514a80')); cv.r(39, 12, 2, 50, C('#241e40'))
    cv.r(7, 14, 30, 48, C('#08060e')); cv.ell(7, 7, 30, 16, C('#08060e'))
    for i in range(5):   # 往上的樓梯（越上面越暗）
        y = 58 - i * 9; tone = ['#3a3458', '#2e2948', '#24203a', '#1a172c', '#12101f'][i]
        cv.r(7 + i, y - 3, 30 - i * 2, 4, C(tone)); cv.r(7 + i, y - 3, 30 - i * 2, 1, C('#4a4470' if i < 2 else '#2a2648'))
    for x in (2, 41): cv.r(x - 1, 22, 2, 40, C(GOLD[1]))
    cv.r(16, 1, 12, 4, C(GOLD[1])); cv.r(16, 1, 12, 1, C(GOLD[3])); cv.r(20, 2, 4, 2, C(RUBY[2]))   # 拱頂石


# 大廳地板上挖下去的樓梯井（紅地毯的盡頭）：上緣金邊、兩側石牆＋金扶手、台階越往下越暗
@item('hub_stairs_down', '大廳往下的樓梯口', 36, 36)
def _(cv, f):
    cv.r(0, 0, 36, 36, C(OL))
    cv.r(3, 2, 30, 34, C('#08060e'))
    for i in range(7):
        y = 3 + i * 5; tone = ['#4a4470', '#3a3458', '#2e2948', '#24203a', '#1a172c', '#130f22', '#0c0a16'][i]
        cv.r(3, y, 30, 4, C(tone)); cv.r(3, y, 30, 1, C('#5a5488' if i < 2 else '#2a2648')); cv.r(3, y + 3, 30, 1, C('#0c0a14'))
    for x in (0, 33):   # 兩側石牆
        cv.r(x, 0, 3, 36, C('#3b3463')); cv.r(x + (0 if x == 0 else 2), 0, 1, 36, C('#514a80' if x == 0 else '#241e40'))
    cv.r(0, 0, 36, 2, C(GOLD[1])); cv.r(0, 0, 36, 1, C(GOLD[3]))       # 上緣金邊
    for x in (1, 34):
        cv.r(x, 2, 1, 30, C(GOLD[2] if x == 1 else GOLD[0]))           # 扶手
    cv.r(14, 0, 8, 2, C(RUBY[1])); cv.r(15, 0, 6, 1, C(RUBY[2]))           # 地毯接到樓梯口


def render_all():
    meta = {}
    for (name, zh, w, h, frames, shade, fn) in ITEMS:
        strip = Image.new('RGBA', (w * frames, h), (0, 0, 0, 0))
        for k in range(frames):
            cv = mk(w, h, zlib.crc32(name.encode())); fn(cv, k); fr = flat(cv)
            if shade: fr = light_dir(fr)
            strip.alpha_composite(fr, (k * w, 0))
        strip.save(os.path.join(OUT, name + '.png'))
        meta[name] = {'zh': zh, 'w': w, 'h': h, 'frames': frames}
    return meta


def sheet(meta, scale=4):
    f2 = ImageFont.truetype(FONT, 15); W = 1400; pad = 16; x = pad; y = pad; rowh = 0; placed = []
    for n, m in meta.items():
        im = Image.open(os.path.join(OUT, n + '.png')); im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        if x + im.width + pad > W: x = pad; y += rowh + 34; rowh = 0
        placed.append((n, im, x, y)); x += max(im.width, 110) + pad; rowh = max(rowh, im.height)
    sh = Image.new('RGB', (W, y + rowh + 40), (22, 20, 34)); d = ImageDraw.Draw(sh)
    for n, im, x, y in placed:
        d.rectangle([x, y, x + im.width - 1, y + im.height - 1], fill=(44, 40, 64)); sh.paste(im, (x, y), im)
        d.text((x, y + im.height + 4), meta[n]['zh'], font=f2, fill=(230, 220, 205))
    p = os.path.join(SHEET, 'hall_sheet.png'); sh.save(p); return p


if __name__ == '__main__':
    meta = render_all(); print(len(meta), 'items'); print(sheet(meta))
