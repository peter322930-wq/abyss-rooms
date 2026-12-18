# R1 家具組（12-18，主人定案的 R0 概念圖 → 一件一件的像素貼圖）
# 輸出 art/claude/hub/<名稱>.png（多格動畫＝橫排，每格同寬），還沒進 manifest／atlas（R2 接進遊戲時才加）。
# 顏色、形狀照 tools/concept_r0.py（主人 12-18 說「就這一版」），不要重新設計。
# 用法：python -I art/claude_src/hub_furniture_1218.py  → 也會出總覽 plans/r1/r1_sheet.png
import json, math, os, sys, random, zlib
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from concept_r0 import Cv, C, spr, flame, crate, barrel, bookshelf, plant_pot, FONT   # noqa: E402

OUT = os.path.join(ROOT, 'art', 'claude', 'hub'); os.makedirs(OUT, exist_ok=True)
SHEET = os.path.join(ROOT, 'plans', 'r1'); os.makedirs(SHEET, exist_ok=True)
GOLD = ('#6b4a1e', '#a8772a', '#e0b046', '#ffe28a')
IRON = ('#1e1e26', '#3a3a46', '#5a5a68', '#8a8a9a')
WOOD = ('#2a160e', '#5a321e', '#7a4a2c', '#a06a3e')
WOOD2 = ('#3a2014', '#6a3e22', '#8a5630', '#b07a44')
STONE_H = ('#1a1530', '#3b3463', '#514a80', '#6e68a3')
STONE_F = ('#1c2630', '#36505a', '#4f707a', '#7aa0a0')
ITEMS = []   # (名稱, 中文, 房間, w, h, 格數, fn(cv, 格))


def item(name, zh, room, w, h, frames=1):
    def deco(fn):
        ITEMS.append((name, zh, room, w, h, frames, fn)); return fn
    return deco


def mk(w, h, seed):
    cv = Cv(w, h, seed); cv.im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); cv.d = ImageDraw.Draw(cv.im); return cv


def flat(cv):
    im = cv.im.copy(); im.alpha_composite(cv.em); return im


# ════════ 大廳 ════════
@item('hub_pillar', '柱子＋旗子', 'hub', 14, 60)
def _(cv, f):
    cv.r(0, 0, 14, 60, C('#0c0a14'))
    cv.r(1, 5, 12, 50, C('#3b3463')); cv.r(1, 5, 2, 50, C('#514a80')); cv.r(11, 5, 2, 50, C('#241e40'))
    cv.r(0, 0, 14, 5, C(GOLD[1])); cv.r(0, 0, 14, 1, C(GOLD[3]))
    cv.r(0, 54, 14, 6, C(GOLD[0])); cv.r(0, 54, 14, 1, C(GOLD[2]))
    cv.r(2, 8, 10, 1, C(GOLD[2]))
    cv.r(3, 9, 8, 20, C('#6a2a78')); cv.r(3, 9, 2, 20, C('#9a44a8')); cv.r(10, 9, 1, 20, C('#3d1a4a'))
    cv.d.polygon([(3, 29), (10, 29), (7, 33)], fill=C('#6a2a78'))
    cv.r(6, 15, 2, 6, C(GOLD[2])); cv.r(5, 17, 4, 2, C(GOLD[2]))


@item('hub_window', '彩窗', 'hub', 22, 48)
def _(cv, f):
    cv.r(0, 8, 22, 38, C('#0c0a14')); cv.ell(0, 0, 22, 20, C('#0c0a14'))
    cv.r(2, 10, 18, 34, C('#2a5a9a')); cv.ell(2, 2, 18, 18, C('#2a5a9a'))
    for i, c in enumerate(['#5ab0e0', '#9a5ad0', '#e0b046', '#3a8ac0', '#c070e0', '#5ad0c0']):
        cv.r(3 + (i % 2) * 9, 12 + (i // 2) * 10, 7, 8, C(c))
    cv.r(4, 5, 3, 3, C('#9a5ad0')); cv.r(15, 5, 3, 3, C('#5ab0e0')); cv.r(9, 2, 4, 3, C('#e0b046'))
    cv.r(10, 4, 2, 40, C('#1a1530')); cv.r(2, 22, 18, 1, C('#1a1530')); cv.r(2, 32, 18, 1, C('#1a1530'))
    cv.r(0, 45, 22, 3, C(GOLD[1])); cv.r(0, 45, 22, 1, C(GOLD[3]))


@item('hub_sconce', '壁燈', 'hub', 7, 12, 2)
def _(cv, f):
    cv.r(2, 8, 3, 4, C(GOLD[1])); cv.r(1, 11, 5, 1, C(GOLD[0])); cv.r(1, 7, 5, 1, C(GOLD[2]))
    cv.r(2, 4 - f, 3, 3 + f, C('#ff7a2a')); cv.r(3, 3 - f, 1, 3, C('#ffd65a')); cv.p(3 - f + (f and 1), 2 - f, C('#fff2b0'))


@item('hub_bookshelf', '書櫃', 'hub', 40, 50)
def _(cv, f): bookshelf(cv, 3, 1, 34, 40)


@item('hub_notice', '布告欄', 'hub', 50, 46)
def _(cv, f):
    cv.shadow(2, 38, 46, 7)
    cv.r(8, 16, 3, 26, C('#3a2014')); cv.r(40, 16, 3, 26, C('#3a2014')); cv.r(8, 16, 1, 26, C('#6a3e22')); cv.r(40, 16, 1, 26, C('#6a3e22'))
    cv.box(2, 2, 46, 3, 26, WOOD2, shadow=False)
    for (nx, ny, c) in ((6, 8, '#e8dcc0'), (20, 7, '#d8c8a0'), (32, 10, '#e8dcc0'), (12, 18, '#c8e0f0'), (28, 19, '#f0d0c0')):
        cv.r(nx, ny, 10, 8, C(c)); cv.r(nx, ny + 7, 10, 1, C('#9a8a70'))
        cv.r(nx + 2, ny + 2, 6, 1, C('#6a5a4a')); cv.r(nx + 2, ny + 4, 5, 1, C('#6a5a4a')); cv.r(nx + 4, ny, 2, 1, C('#c03030'))


@item('hub_wardrobe', '衣櫃', 'hub', 36, 62)
def _(cv, f):
    cv.box(3, 1, 30, 6, 50, WOOD)
    cv.r(17, 9, 1, 40, C(WOOD[0])); cv.r(14, 27, 2, 4, C(GOLD[2])); cv.r(19, 27, 2, 4, C(GOLD[2]))
    for yy in (14, 40): cv.r(7, yy, 7, 6, C(WOOD[1])); cv.r(20, yy, 7, 6, C(WOOD[1])); cv.r(7, yy, 7, 1, C(WOOD[3])); cv.r(20, yy, 7, 1, C(WOOD[3]))
    cv.r(3, 1, 30, 2, C(GOLD[1])); cv.r(3, 1, 30, 1, C(GOLD[3]))


@item('hub_stele', '難度石碑', 'hub', 24, 36)
def _(cv, f):
    cv.box(3, 1, 18, 4, 28, STONE_H)
    cv.r(7, 9, 10, 2, C(GOLD[2])); cv.r(7, 14, 10, 1, C(GOLD[1])); cv.r(7, 18, 7, 1, C(GOLD[1])); cv.r(7, 22, 9, 1, C(GOLD[1]))
    cv.r(3, 1, 18, 1, C(GOLD[2]))


@item('hub_enchant', '附魔台', 'hub', 56, 40, 2)
def _(cv, f):
    cv.over(lambda d: d.ellipse([2, 22, 54, 38], fill=(80, 30, 120, 120)))
    cv.box(12, 14, 32, 8, 16, ('#1a0e2a', '#3a1a5a', '#5a2a80', '#8a4ab0'))
    cv.r(12, 14, 32, 1, C(GOLD[2])); cv.r(12, 37, 32, 1, C(GOLD[1]))
    cv.r(19, 12, 18, 6, C('#e8dcc0')); cv.r(27, 12, 2, 6, C('#a89070')); cv.r(19, 17, 18, 1, C('#a89070'))
    cv.r(21, 14, 5, 1, C('#7a3ac0')); cv.r(30, 14, 5, 1, C('#7a3ac0'))
    for i in range(6):
        a = i / 6 * math.tau + f * math.pi / 6; x, y = 28 + math.cos(a) * 21, 16 + math.sin(a) * 7
        cv.r(int(x), int(y) - 3, 2, 3, C('#c896ff'))


@item('hub_counter', '古董商櫃台', 'hub', 90, 36)
def _(cv, f):
    cv.box(3, 8, 84, 10, 18, WOOD)
    cv.r(3, 8, 84, 1, C(GOLD[2])); cv.r(8, 22, 74, 6, C(WOOD[0])); cv.r(9, 23, 72, 4, C('#4a2416'))
    for k in range(4): cv.r(14 + k * 18, 24, 6, 2, C(GOLD[1]))
    cv.put(spr('items/chest_closed.png'), 11, 0)
    cv.r(63, 10, 6, 5, C('#4ab0e0')); cv.r(64, 9, 4, 1, C('#aef0ff')); cv.r(63, 14, 6, 1, C('#2a6a9a'))
    cv.r(73, 12, 8, 3, C('#a8a8b8')); cv.r(79, 11, 3, 2, C(GOLD[2]))


@item('hub_goods_rug', '流浪商人貨攤', 'hub', 72, 14)
def _(cv, f):
    cv.r(0, 0, 72, 14, C('#4a1a3a')); cv.r(2, 2, 68, 10, C('#7a2a5a')); cv.r(2, 2, 68, 1, C(GOLD[2])); cv.r(2, 11, 68, 1, C(GOLD[1]))
    for x in (0, 71):
        for y in range(1, 14, 3): cv.p(x, y, C(GOLD[2]))
    for i in range(3): cv.r(14 + i * 20, 5, 12, 4, C('#5a1a44')); cv.r(14 + i * 20, 5, 12, 1, C('#9a3a7a'))   # 擺貨的三格（貨由遊戲程式畫）


@item('hub_dummy', '訓練木人', 'hub', 20, 40)
def _(cv, f):
    cv.shadow(2, 35, 16, 5)
    cv.r(9, 12, 3, 26, C('#5a321e')); cv.r(9, 12, 1, 26, C('#8a5630'))
    cv.r(2, 16, 17, 3, C('#7a4a2c')); cv.r(2, 16, 17, 1, C('#a06a3e'))
    cv.ell(4, 2, 13, 13, C('#a06a3e'), outline=C('#3a2014')); cv.r(8, 6, 2, 2, C('#c03030')); cv.r(11, 9, 2, 1, C('#7a4a2c'))
    cv.r(4, 22, 13, 10, C('#3a2014')); cv.r(5, 22, 11, 9, C('#8a5630')); cv.r(5, 22, 11, 1, C('#b07a44')); cv.r(5, 26, 11, 1, C('#6a3e22'))


@item('hub_anvil_small', '鍛造師小鐵砧', 'hub', 32, 22)
def _(cv, f):
    cv.shadow(2, 16, 28, 6)
    cv.r(8, 8, 14, 10, C('#0c0a14')); cv.r(9, 9, 12, 8, C('#2a2a32'))
    cv.r(3, 1, 26, 9, C('#0c0a14')); cv.r(4, 2, 24, 7, C('#5a5a66')); cv.r(4, 2, 24, 1, C('#9a9aa8')); cv.r(0, 3, 5, 3, C('#5a5a66'))
    cv.r(4, 8, 24, 1, C('#3a3a46'))


@item('hub_pot', '盆栽', 'hub', 22, 34)
def _(cv, f): plant_pot(cv, 4, 6)


@item('crate', '木箱', 'all', 22, 24)
def _(cv, f): crate(cv, 2, 1)


@item('barrel', '木桶', 'all', 18, 22)
def _(cv, f): barrel(cv, 2, 1)


@item('hub_flower_barrel', '花桶', 'hub', 18, 28)
def _(cv, f):
    barrel(cv, 2, 7, 14, 18, ('#1d3a26', '#2f6a38', '#4f9a48', '#8fd068'))
    for (x, y, c) in ((4, 4, '#e85060'), (9, 2, '#ffe28a'), (12, 5, '#c8a0ff'), (7, 6, '#e85060')):
        cv.r(x, y + 2, 1, 4, C('#2f6a38')); cv.r(x - 1, y, 3, 3, C(c)); cv.p(x, y + 1, C('#fff2b0'))


@item('hub_campfire_ring', '營火石圈', 'hub', 40, 16)
def _(cv, f):
    for i in range(10):
        a = i / 10 * math.tau; x, y = 20 + math.cos(a) * 16, 8 + math.sin(a) * 5
        cv.r(int(x) - 2, int(y) - 1, 5, 4, C('#0c0a14')); cv.r(int(x) - 1, int(y) - 1, 3, 2, C('#6a6a7a')); cv.p(int(x) - 1, int(y) - 1, C('#9a9aa8'))


@item('bench', '長椅', 'all', 30, 14)
def _(cv, f):
    cv.box(3, 1, 24, 3, 6, WOOD2)
    cv.r(5, 9, 2, 3, C(WOOD2[0])); cv.r(23, 9, 2, 3, C(WOOD2[0]))


@item('hub_portal_frame', '深淵入口石框', 'hub', 92, 64)
def _(cv, f):
    cv.r(0, 0, 92, 64, C('#0c0a14')); cv.r(2, 2, 88, 62, C('#1a1530'))
    for side in (2, 80):
        cv.r(side, 4, 10, 60, C('#3b3463')); cv.r(side, 4, 2, 60, C('#514a80')); cv.r(side + 8, 4, 2, 60, C('#241e40'))
        cv.r(side, 4, 10, 3, C(GOLD[2])); cv.r(side, 58, 10, 6, C(GOLD[0])); cv.r(side, 58, 10, 1, C(GOLD[2]))
    cv.d.arc([10, -6, 82, 40], 180, 360, fill=C(GOLD[1]), width=2)
    cv.r(43, 0, 6, 4, C(GOLD[2])); cv.r(45, 1, 2, 2, C('#c8a0ff'))


@item('hub_portal_swirl', '深淵入口漩渦', 'hub', 68, 74, 3)
def _(cv, f):
    cols = ['#3a1a6a', '#6a3ac0', '#4ab0e0', '#9a6ae0', '#c8a0ff', '#2a0a4a']
    cols = cols[f * 2:] + cols[:f * 2]
    cv.ell(0, 0, 68, 74, C('#140a26'))
    for i, c in enumerate(cols):
        k = i * 5
        cv.ell(2 + k, 2 + k, 64 - 2 * k, 70 - 2 * k, None, outline=C(c))
        cv.ell(3 + k, 3 + k, 62 - 2 * k, 68 - 2 * k, None, outline=C(c, 160))
    cv.ell(26, 26, 16, 22, C('#0a0418'))
    for i in range(6):
        a = i / 6 * math.tau + f * 0.7; cv.p(int(34 + math.cos(a) * 24), int(37 + math.sin(a) * 27), C('#ffffff'))


@item('hub_magic_circle', '入口魔法陣', 'hub', 126, 38, 2)
def _(cv, f):
    def magic(d):
        d.ellipse([1, 1, 125, 37], outline=(170, 110, 255, 150))
        d.ellipse([13, 5, 113, 33], outline=(120, 200, 255, 120))
        for i in range(12):
            a = i / 12 * math.tau + f * math.pi / 12; x, y = 63 + math.cos(a) * 56, 19 + math.sin(a) * 16
            d.rectangle([x - 1, y - 1, x + 1, y], fill=(220, 190, 255, 170))
        for i in range(3):
            a = i / 3 * math.tau - math.pi / 2; b = a + math.tau / 3
            d.line([(63 + math.cos(a) * 48, 19 + math.sin(a) * 13), (63 + math.cos(b) * 48, 19 + math.sin(b) * 13)], fill=(170, 110, 255, 110))
    cv.over(magic)


@item('pet_wisp', '燈靈寵物', 'hub', 11, 13, 2)
def _(cv, f):
    y = 1 - f
    cv.ell(1, y + 1, 9, 9, C('#2a8aa0')); cv.ell(1, y, 9, 9, C('#4ad0e0')); cv.ell(3, y + 2, 5, 5, C('#c8f8ff'))
    cv.p(4, y + 4, C('#0c2a3a')); cv.p(6, y + 4, C('#0c2a3a'))
    cv.r(4, y + 9, 1, 2 + f, C('#4ad0e0', 160)); cv.r(6, y + 9, 1, 3 - f, C('#4ad0e0', 160))


# ════════ 田園：深淵溫室 ════════
@item('farm_bay', '溫室拱窗（可橫向重複）', 'farm', 80, 72)
def _(cv, f):
    rng = random.Random(5)
    bands = ['#060d1c', '#08132a', '#0b1a36', '#0d2340', '#0f2c48', '#12384c']
    for i, c in enumerate(bands): cv.r(0, i * 11, 80, 11, C(c))
    for i in range(10): cv.p(rng.randint(0, 79), rng.randint(5, 50), C(rng.choice(['#9fe8ff', '#5ab0e0', '#ffe28a', '#c8a0ff'])))
    for bx in (18, 58):
        bh = rng.randint(22, 40); cv.r(bx, 62 - bh, 5, bh, C('#0a2a34')); cv.ell(bx - 11, 62 - bh - 8, 28, 15, C('#0c3440'))
        for k in range(4): cv.p(bx - 7 + rng.randint(0, 18), 62 - bh - 4 + rng.randint(0, 7), C('#4ae0c0'))
    cv.r(0, 0, 6, 62, C('#1a2630')); cv.r(1, 0, 1, 62, C('#3a5a6a'))
    for mx in (26, 53): cv.r(mx, 10, 2, 52, C('#1a2630'))
    cv.d.arc([3, -4, 83, 40], 180, 360, fill=C('#1a2630'), width=2)
    cv.r(0, 34, 80, 1, C('#1a2630')); cv.r(0, 0, 80, 4, C('#141c24'))
    cv.over(lambda d: d.line([(12, 58), (34, 14)], fill=(140, 220, 255, 40), width=3))
    cv.r(0, 62, 80, 10, C('#0c0a14')); cv.r(0, 63, 80, 7, C('#36505a')); cv.r(0, 63, 80, 1, C('#7aa0a0')); cv.r(0, 70, 80, 1, C(GOLD[1]))
    for vx in (9, 44, 70):
        L = rng.randint(6, 12); cv.r(vx, 62, 2, L, C('#2f5a30'))
        for k in range(0, L, 4): cv.r(vx - 1, 62 + k, 2, 2, C('#4f9a48'))


@item('farm_water', '水渠（可橫向重複）', 'farm', 20, 14, 3)
def _(cv, f):
    cv.r(0, 0, 20, 14, C('#0c0a14')); cv.r(0, 2, 20, 10, C('#0f3a50'))
    for (x, y, L) in ((2, 4, 6), (12, 6, 5), (5, 8, 7), (15, 9, 4)):
        xx = (x + f * 3) % 20; cv.r(xx, y, min(L, 20 - xx), 1, C('#2a7090'))
    cv.p((7 + f * 6) % 20, 5, C('#aef0ff'))
    cv.r(0, 12, 20, 2, C('#4f707a'))


def planter_base(cv, x, y):
    w, top, front = 72, 22, 16
    cv.box(x, y, w, top, front, STONE_F)
    cv.r(x + 1, y + top, w - 2, 1, C('#7aa0a0'))
    cv.r(x + 6, y + top + 3, w - 12, front - 6, C('#2a3e48')); cv.r(x + 6, y + top + 3, w - 12, 1, C('#1c2630'))
    for cx in (x + 6, x + w - 8): cv.r(cx, y + top + 3, 2, 2, C(GOLD[2]))
    for cx in (x + 1, x + w - 3): cv.r(cx, y + 2, 2, 2, C(GOLD[1]))


@item('farm_planter', '石花台（可種）', 'farm', 78, 46)
def _(cv, f):
    x, y = 3, 2; planter_base(cv, x, y)
    rng = random.Random(9)
    cv.r(x + 4, y + 4, 64, 15, C('#24160f')); cv.r(x + 4, y + 4, 64, 1, C('#140c08'))
    for i in range(16): cv.p(x + 6 + rng.randint(0, 59), y + 7 + rng.randint(0, 10), C('#4ae0c0'))
    for i in range(8): cv.r(x + 6 + rng.randint(0, 58), y + 7 + rng.randint(0, 9), 2, 1, C('#3a2418'))
    cv.r(x + 33, y + 27, 6, 3, C(GOLD[2])); cv.r(x + 34, y + 27, 4, 1, C(GOLD[3]))


@item('farm_planter_locked', '石花台（上鎖）', 'farm', 78, 50)
def _(cv, f):
    x, y = 3, 2; planter_base(cv, x, y); rng = random.Random(4)
    cv.r(x + 4, y + 4, 64, 15, C('#141010'))
    for i in range(30):
        vx = x + rng.randint(1, 68); vy = y + rng.randint(1, 32)
        cv.r(vx, vy, rng.randint(2, 5), 2, C(rng.choice(['#1f3a24', '#2f5a30', '#244a2a'])))
    for i in range(6):
        vx = x + rng.randint(4, 66); L = rng.randint(6, 20); cv.r(vx, y + 22, 2, L, C('#244a2a')); cv.p(vx + 2, y + 22 + L - 2, C('#4f9a48'))
    lx, ly = x + 33, y + 26
    cv.r(lx, ly + 3, 7, 6, C('#0c0a14')); cv.r(lx + 1, ly + 3, 5, 5, C(GOLD[1])); cv.r(lx + 1, ly + 3, 5, 1, C(GOLD[3]))
    cv.r(lx + 1, ly, 1, 3, C(GOLD[1])); cv.r(lx + 5, ly, 1, 3, C(GOLD[1])); cv.r(lx + 1, ly - 1, 5, 1, C(GOLD[1]))
    cv.p(lx + 3, ly + 5, C('#3a2014')); cv.p(lx + 3, ly + 6, C('#3a2014'))


# 作物：3 個階段（0 芽、1 長大中、2 成熟）。成熟版刻意畫得大（主人看過的概念圖就是大的），細節還是 1px
CW, CH = 76, 80


def sprout(cv, col):
    x, y = CW // 2, CH - 2
    cv.r(x, y - 6, 1, 6, C('#2f6a38')); cv.r(x - 3, y - 8, 3, 2, C('#4f9a48')); cv.r(x + 1, y - 9, 3, 2, C('#4f9a48')); cv.p(x, y - 7, C(col))


def crop_bell(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#4ad0e0')
    s = 1 if f == 1 else 2
    for dx, h in ((-14, 16), (0, 22), (14, 14)):
        dx, h = dx * s // 1 if s == 2 else dx // 2, h * s if s == 2 else h
        cv.r(x + dx, y - h, 1 + (s == 2), h, C('#2f6a38'))
        cv.r(x + dx + 2, y - h // 2, 3 * s, 2, C('#4f9a48')); cv.r(x + dx - 3 * s + 1, y - h // 3, 3 * s, 2, C('#3f8a40'))
        for k in range(3 if s == 2 else 1):
            bx, by = x + dx + (k - 1) * 3 * s, y - h + k * 4 * s
            cv.r(bx - s, by, 2 * s + 1, 2 * s + 1, C('#2a8aa0')); cv.r(bx - s, by, 2 * s, 2 * s, C('#4ad0e0'))
            if s == 2: cv.r(bx - s, by, 2, 1, C('#c8f8ff'))


def crop_mush(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#e85060')
    s = 1 if f == 1 else 2
    sh = 18 * s // (1 if s == 2 else 2) + (0 if s == 2 else 4)
    cv.r(x - 2 * s, y - sh, 4 * s + 1, sh, C('#d8c8b0')); cv.r(x - 2 * s, y - sh, 1, sh, C('#f0e8d8')); cv.r(x + 2 * s, y - sh, 1, sh, C('#a89880'))
    cw, chh = 28 * s if s == 2 else 18, 16 * s if s == 2 else 10
    cy = y - sh - chh + 3
    cv.ell(x - cw // 2, cy, cw + 1, chh, C('#3a0a10')); cv.ell(x - cw // 2 + 1, cy + 1, cw - 1, chh - 3, C('#c02838'))
    cv.ell(x - cw // 2 + 4, cy + 1, cw // 2, chh // 3, C('#e85060'))
    for (dx, dy) in ((-0.25, .3), (.1, .15), (.3, .45), (-.05, .6)):
        cv.r(int(x + dx * cw), int(cy + dy * chh), s + 1, s + 1, C('#fff0e0'))
    if s == 2:
        for dx in (-24, 20):
            cv.r(x + dx, y - 12, 3, 12, C('#d8c8b0')); cv.ell(x + dx - 5, y - 18, 13, 8, C('#3a0a10')); cv.ell(x + dx - 4, y - 17, 11, 5, C('#c02838'))


def crop_crystal(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#8aa0ff')
    s = 1 if f == 1 else 2
    for (dx, h, c0, c1, c2) in ((-10, 14, '#1a2470', '#3a4ac0', '#8aa0ff'), (-2, 24, '#2a1a70', '#5a3ac0', '#c0a0ff'), (8, 17, '#1a3a90', '#3a6ae0', '#a0d0ff')):
        dx, h = dx * s if s == 2 else dx // 2 * 2, h * s if s == 2 else h
        hw = 3 * s
        cv.d.polygon([(x + dx - hw, y), (x + dx + hw, y), (x + dx + 1, y - h), (x + dx - 1, y - h)], fill=C(c0))
        cv.d.polygon([(x + dx - hw + 1, y), (x + dx, y), (x + dx, y - h + 1)], fill=C(c1))
        cv.line([(x + dx - 1, y - 3), (x + dx - 1, y - h + 3)], C(c2))
        cv.p(x + dx, y - h, C('#ffffff'))


def crop_grain(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#e0b046')
    s = 1 if f == 1 else 2
    n = 5 if s == 1 else 9
    for i in range(n):
        gx = x - (n - 1) * 5 * s // 2 // (2 if s == 1 else 1) + i * (5 if s == 2 else 5) - (0 if s == 2 else 0)
        gx = x - (n - 1) * 5 // 2 + i * 5 if s == 2 else x - 10 + i * 5
        h = (10 + (i * 7) % 9) * s
        cv.r(gx, y - h, 1, h, C('#8a7a2a')); cv.r(gx + 1, y - h // 2, 2, 1, C('#6a8a2a'))
        cv.r(gx - 1, y - h - 4 * s, 3, 5 * s, C('#a8772a')); cv.r(gx - 1, y - h - 4 * s, 2, 5 * s - 1, C('#e0b046'))
        cv.r(gx, y - h - 4 * s, 1, 2, C('#ffe28a'))


for _n, _zh, _fn in (('crop_bell', '作物：鈴光草', crop_bell), ('crop_mush', '作物：赤焰菇', crop_mush),
                     ('crop_crystal', '作物：晶芽', crop_crystal), ('crop_grain', '作物：金穗', crop_grain)):
    ITEMS.append((_n, _zh + '（芽／長大／成熟）', 'farm', CW, CH, 3, _fn))


@item('farm_altar', '靈花祭壇', 'farm', 64, 76, 2)
def _(cv, f):
    ax, ay = 32, 58; b = -f
    cv.shadow(2, ay + 10, 60, 10)
    cv.ell(ax - 28, ay - 2, 56, 18, C('#0c0a14')); cv.ell(ax - 27, ay - 2, 54, 15, C('#4f707a')); cv.ell(ax - 22, ay, 44, 10, C('#36505a'))
    cv.over(lambda d: d.ellipse([ax - 22, ay, ax + 22, ay + 10], outline=(255, 210, 120, 220)))
    cv.box(ax - 8, ay - 26, 16, 5, 26, ('#1c2630', '#4f707a', '#7aa0a0', '#a8d0d0'), shadow=False)
    cv.r(ax - 8, ay - 26, 16, 1, C(GOLD[2])); cv.r(ax - 5, ay - 16, 10, 2, C(GOLD[1]))
    cv.ell(ax - 6, ay - 44 + b, 12, 12, C('#4a1a80')); cv.ell(ax - 6, ay - 45 + b, 12, 11, C('#7a3ac0')); cv.ell(ax - 3, ay - 42 + b, 5, 5, C('#e0c0ff'))
    for k in range(5):
        a = k / 5 * math.tau + f * .6; cv.r(int(ax + math.cos(a) * 11) - 1, int(ay - 38 + b + math.sin(a) * 4), 2, 3, C('#ff8ad0'))


@item('farm_seed_cabinet', '種子櫃', 'farm', 36, 54)
def _(cv, f):
    cv.box(3, 1, 30, 6, 44, WOOD)
    cols = ['#4ae0c0', '#e85060', '#8aa0ff', '#e0b046', '#7ad070', '#ff9ad0', '#c8a0ff', '#ffb070']
    for k in range(4):
        for j in range(2):
            dx, dy = 6 + j * 13, 10 + k * 10
            cv.r(dx, dy, 11, 9, C(WOOD[0])); cv.r(dx + 1, dy + 1, 9, 7, C(WOOD[2])); cv.r(dx + 1, dy + 1, 9, 1, C(WOOD[3]))
            cv.r(dx + 4, dy + 5, 3, 1, C(GOLD[2])); cv.r(dx + 2, dy + 2, 3, 2, C(cols[k * 2 + j]))


@item('farm_tool_rack', '工具架（鋤頭、澆水壺）', 'farm', 32, 36)
def _(cv, f):
    cv.r(2, 4, 26, 3, C(WOOD[1])); cv.r(2, 4, 26, 1, C(WOOD2[3])); cv.r(3, 7, 2, 2, C(WOOD[0])); cv.r(25, 7, 2, 2, C(WOOD[0]))
    cv.r(6, 6, 1, 22, C('#8a5630')); cv.r(3, 26, 7, 2, C('#9a9aa8')); cv.r(3, 26, 7, 1, C('#c8c8d8'))
    cv.r(12, 6, 1, 20, C('#8a5630')); cv.r(10, 6, 5, 3, C('#9a9aa8'))
    cv.shadow(16, 31, 14, 4)
    cv.r(17, 21, 10, 10, C('#0c0a14')); cv.r(18, 22, 8, 8, C('#3a6a8a')); cv.r(18, 22, 8, 1, C('#7ab0d0'))
    cv.r(26, 24, 4, 2, C('#3a6a8a')); cv.r(29, 23, 2, 2, C('#7ab0d0')); cv.r(19, 18, 6, 4, None or C('#0c0a14')); cv.r(20, 19, 4, 3, C('#2a4a6a'))


@item('farm_compost', '堆肥桶', 'farm', 20, 26)
def _(cv, f):
    barrel(cv, 2, 2, 16, 22, ('#1f2a18', '#3a4a26', '#5a6a34', '#7a8a44'))
    cv.r(5, 2, 9, 2, C('#4a3a1a')); cv.p(7, 1, C('#7ad070')); cv.p(11, 1, C('#5a4a2a'))


@item('farm_glow_mushroom', '發光蘑菇', 'farm', 12, 12, 2)
def _(cv, f):
    cv.r(5, 6, 2, 5, C('#c8c0b0')); cv.r(5, 6, 1, 5, C('#e8e0d0'))
    cv.ell(1, 2, 10, 6, C('#1a6a80')); cv.ell(2, 2 + 0, 8, 4, C('#4ad0e0' if f == 0 else '#6ae0f0')); cv.p(5, 3, C('#c8f8ff'))
    cv.r(8, 8, 1, 3, C('#c8c0b0')); cv.r(7, 7, 3, 2, C('#4ad0e0'))


@item('farm_lamp_post', '路燈', 'farm', 10, 34, 2)
def _(cv, f):
    cv.shadow(0, 30, 10, 4)
    cv.r(4, 7, 3, 25, C('#1a2630')); cv.r(4, 7, 1, 25, C('#4f707a')); cv.r(3, 30, 5, 2, C('#1a2630'))
    cv.r(2, 1, 7, 7, C('#6b4a1e')); cv.r(3, 2, 5, 5, C('#e0b046' if f == 0 else '#ffd06a')); cv.r(4, 3, 3, 3, C('#fff2b0')); cv.r(2, 0, 7, 1, C('#6b4a1e'))


@item('farm_hanging_lamp', '吊燈', 'farm', 9, 44, 2)
def _(cv, f):
    cv.r(4, 0, 1, 34, C('#3a3a46')); cv.r(5, 0, 1, 34, C('#24242c'))
    cv.r(0, 34, 9, 3, C(GOLD[1])); cv.r(1, 37, 7, 6, C('#ffd06a' if f == 0 else '#ffe08a')); cv.r(2, 38, 5, 3, C('#fff2b0')); cv.r(0, 43, 9, 1, C(GOLD[0]))
    cv.r(0, 34, 1, 10, C(GOLD[0])); cv.r(8, 34, 1, 10, C(GOLD[0]))


@item('pet_snail', '發光蝸牛', 'farm', 16, 12, 2)
def _(cv, f):
    cv.shadow(1, 9, 14, 3)
    cv.r(1 + f, 7, 12, 4, C('#3a2a20')); cv.r(2 + f, 7, 10, 3, C('#7a6a5a')); cv.r(11 + f, 5, 3, 3, C('#7a6a5a')); cv.p(12 + f, 3, C('#7a6a5a')); cv.p(12 + f, 2, C('#ffffff'))
    cv.ell(2, 1, 9, 8, C('#1a6a80')); cv.ell(2, 0, 9, 8, C('#4ad0e0')); cv.ell(4, 2, 4, 4, C('#c8f8ff')); cv.p(5, 3, C('#4ad0e0'))


@item('pet_frog', '青蛙', 'farm', 12, 10, 2)
def _(cv, f):
    cv.shadow(1, 7, 10, 3)
    cv.ell(1, 2, 10, 7, C('#1f3a24')); cv.ell(1, 2, 10, 6, C('#2f6a38')); cv.ell(2, 2, 8, 4, C('#4f9a48'))
    cv.r(2, 1, 2, 2, C('#e0e060')); cv.r(8, 1, 2, 2, C('#e0e060')); cv.p(3, 1, C('#0c0a14')); cv.p(9, 1, C('#0c0a14'))
    if f: cv.ell(3, 5, 6, 4, C('#e8e0a0'))


# ════════ 工坊：熔爐工坊 ════════
@item('ws_pegboard', '工具掛板', 'ws', 98, 40)
def _(cv, f):
    cv.r(0, 0, 98, 40, C('#0c0a14')); cv.r(1, 1, 96, 38, C('#7a5a3a')); cv.r(1, 1, 96, 1, C('#9a7a52')); cv.r(1, 38, 96, 1, C('#4a3420'))
    for yy in range(4, 37, 5):
        for xx in range(4, 95, 5): cv.p(xx, yy, C('#4a3420'))
    def hammer(x, y):
        cv.r(x, y, 2, 16, C('#8a5630')); cv.r(x - 4, y - 2, 10, 5, C('#0c0a14')); cv.r(x - 3, y - 2, 8, 4, C(IRON[2])); cv.r(x - 3, y - 2, 8, 1, C(IRON[3]))
    def wrench(x, y):
        cv.r(x, y, 3, 18, C(IRON[2])); cv.r(x, y, 1, 18, C(IRON[3])); cv.r(x - 2, y - 3, 7, 4, C(IRON[2])); cv.r(x, y - 3, 3, 2, C('#7a5a3a'))
    def saw(x, y):
        cv.r(x, y, 22, 6, C(IRON[2])); cv.r(x, y, 22, 1, C(IRON[3])); cv.r(x - 6, y - 1, 7, 8, C('#8a3a2a')); cv.r(x - 4, y + 1, 3, 4, C('#7a5a3a'))
        for k in range(0, 22, 2): cv.p(x + k, y + 6, C(IRON[1]))
    def pliers(x, y):
        cv.line([(x, y), (x + 4, y + 14)], C(IRON[2])); cv.line([(x + 6, y), (x + 2, y + 14)], C(IRON[2])); cv.r(x + 1, y + 14, 2, 4, C('#c02828')); cv.r(x + 3, y + 14, 2, 4, C('#c02828'))
    hammer(12, 8); wrench(30, 8); saw(48, 10); wrench(80, 14); hammer(58, 22); pliers(86, 6); pliers(20, 22)


@item('ws_blueprint_a', '藍圖（大）', 'ws', 42, 30)
def _(cv, f):
    bx, by, bw, bh = 1, 2, 40, 28
    cv.r(bx, by, bw, bh, C('#0c1a3a')); cv.r(bx + 1, by + 1, bw - 2, bh - 2, C('#1f4a8a'))
    for xx in range(bx + 5, bx + bw - 2, 6): cv.r(xx, by + 1, 1, bh - 2, C('#2a5a9a'))
    cv.line([(bx + 4, by + bh - 6), (bx + bw // 2, by + 5), (bx + bw - 5, by + bh - 6)], C('#c8e0ff'))
    cv.ell(bx + bw // 2 - 4, by + bh // 2 - 2, 8, 8, None, outline=C('#c8e0ff'))
    cv.r(bx + 3, by + bh - 4, bw - 6, 1, C('#8ab0e0')); cv.r(bx + bw // 2 - 1, by - 1, 3, 3, C('#d03030'))


@item('ws_blueprint_b', '藍圖（小）', 'ws', 32, 26)
def _(cv, f):
    bx, by, bw, bh = 1, 2, 30, 24
    cv.r(bx, by, bw, bh, C('#0c1a3a')); cv.r(bx + 1, by + 1, bw - 2, bh - 2, C('#1f4a8a'))
    cv.ell(bx + 5, by + 10, 9, 9, None, outline=C('#c8e0ff')); cv.ell(bx + 17, by + 10, 9, 9, None, outline=C('#c8e0ff'))
    cv.line([(bx + 9, by + 14), (bx + 15, by + 6), (bx + 21, by + 14)], C('#c8e0ff')); cv.r(bx + 3, by + bh - 4, bw - 6, 1, C('#8ab0e0'))
    cv.r(bx + bw // 2 - 1, by - 1, 3, 3, C('#d03030'))


@item('ws_shelf', '層架（瓶子、齒輪）', 'ws', 92, 34)
def _(cv, f):
    rng = random.Random(3)
    for sy in (0, 20):
        cv.r(1, sy + 10, 90, 3, C('#2a140c')); cv.r(1, sy + 10, 90, 1, C('#8a5630')); cv.r(4, sy + 13, 2, 3, C('#2a140c')); cv.r(84, sy + 13, 2, 3, C('#2a140c'))
        for k in range(7):
            jx = 5 + k * 12; c = rng.choice(['#4ab0e0', '#e85060', '#7ad070', '#e0b046', '#9a9aa8'])
            if rng.random() < .55:
                cv.r(jx - 1, sy + 1, 9, 10, C('#0c0a14')); cv.r(jx, sy + 2, 7, 8, C(c)); cv.r(jx + 1, sy + 1, 5, 1, C('#d8d0c0')); cv.r(jx + 1, sy + 3, 1, 5, C('#ffffff'))
            else:
                cv.ell(jx, sy + 1, 9, 9, C(IRON[0])); cv.ell(jx, sy + 1, 9, 8, C(IRON[2])); cv.ell(jx + 3, sy + 4, 3, 3, C(IRON[0]))


@item('ws_furnace', '大熔爐', 'ws', 96, 118, 3)
def _(cv, f):
    rng = random.Random(8); fx, fy = 2, 40
    cv.r(fx + 26, 0, 40, fy + 4, C('#0c0a14'))
    for yy in range(0, fy + 2, 5):
        for xx in range(fx + 27, fx + 65, 8):
            o = 4 if (yy // 5) % 2 else 0; x0 = max(fx + 27, xx - o)
            cv.r(x0, yy, min(7, fx + 65 - x0), 4, C(rng.choice(['#5a2a20', '#6a3426', '#4a221a'])))
    cv.box(fx, fy, 92, 16, 58, ('#2a120e', '#5a2a20', '#2a2a32', '#7a3a28'))
    cv.r(fx + 1, fy + 1, 90, 15, C('#2a2a32'))
    for xx in range(fx + 6, fx + 88, 6): cv.r(xx, fy + 4, 3, 9, C('#141418'))
    for yy in range(fy + 17, fy + 72, 6):
        o = 5 if ((yy - fy) // 6) % 2 else 0
        for xx in range(fx + 1 - o, fx + 91, 10):
            x0 = max(fx + 1, xx); x1 = min(fx + 91, xx + 9)
            cv.r(x0, yy, x1 - x0, 5, C(rng.choice(['#6a3426', '#7a3a28', '#5a2a20', '#82432e'])))
    mx, my = fx + 28, fy + 30
    cv.ell(mx - 2, my - 6, 40, 22, C('#0c0a14')); cv.r(mx - 2, my + 4, 40, 24, C('#0c0a14'))
    fire = ('#c0301a', '#ff5a1e', '#ff9a2a', '#ffd65a', '#fff2b0')
    for i, c in enumerate(fire):
        k = i * 3 + (1 if (i + f) % 3 == 0 and i else 0)
        cv.ell(mx + k, my - 4 + k - (f == 1) * (i > 2), 36 - 2 * k, 18 - k, C(c)); cv.r(mx + k, my + 4 + k // 2, 36 - 2 * k, 23 - k, C(c))
    for k in range(3):
        sx = mx + 6 + ((k * 11 + f * 5) % 26); cv.p(sx, my - 6 - (k + f) % 3 * 2, C('#ffd65a'))
    cv.r(mx - 3, my + 27, 42, 3, C(GOLD[1])); cv.r(mx - 3, my + 27, 42, 1, C(GOLD[3]))


@item('ws_coal', '煤堆', 'ws', 30, 16, 2)
def _(cv, f):
    rng = random.Random(2); cv.shadow(0, 9, 30, 6)
    for k in range(16): cv.r(2 + rng.randint(0, 22), 3 + rng.randint(0, 8), 4, 3, C(rng.choice(['#141418', '#24242c', '#1a1a20'])))
    for k in range(3): cv.p(5 + (k * 7 + f * 4) % 20, 6 + k * 2, C('#ff7a2a'))


@item('ws_anvil', '大鐵砧', 'ws', 54, 36)
def _(cv, f):
    ax, ay = 12, 6
    cv.shadow(ax - 4, ay + 24, 46, 8)
    cv.r(ax + 6, ay + 18, 26, 10, C('#0c0a14')); cv.r(ax + 7, ay + 19, 24, 8, C(IRON[1])); cv.r(ax + 7, ay + 19, 24, 1, C(IRON[2]))
    cv.r(ax + 12, ay + 10, 14, 9, C('#0c0a14')); cv.r(ax + 13, ay + 10, 12, 9, C(IRON[1])); cv.r(ax + 13, ay + 10, 2, 9, C(IRON[2]))
    cv.r(ax, ay, 40, 11, C('#0c0a14')); cv.r(ax + 1, ay + 1, 38, 4, C(IRON[3])); cv.r(ax + 1, ay + 5, 38, 5, C(IRON[2]))
    cv.d.polygon([(ax - 10, ay + 2), (ax, ay), (ax, ay + 8)], fill=C(IRON[2])); cv.line([(ax - 10, ay + 2), (ax, ay)], C('#0c0a14'))
    cv.r(ax + 14, ay - 2, 12, 3, C('#ff9a2a')); cv.r(ax + 16, ay - 2, 8, 1, C('#ffd65a'))


@item('ws_drafting', '製圖桌', 'ws', 110, 64)
def _(cv, f):
    tx, ty = 4, 10
    cv.shadow(tx - 4, ty + 46, 108, 8)
    for lx in (tx + 3, tx + 93): cv.r(lx, ty + 22, 4, 30, C('#3a2014')); cv.r(lx, ty + 22, 1, 30, C('#6a3e22'))
    cv.r(tx + 5, ty + 44, 90, 2, C('#3a2014'))
    cv.box(tx, ty, 100, 24, 8, WOOD2, shadow=False)
    cv.r(tx + 8, ty + 3, 62, 18, C('#0c1a3a')); cv.r(tx + 9, ty + 4, 60, 16, C('#1f4a8a')); cv.r(tx + 9, ty + 4, 60, 1, C('#4a7ac0'))
    cv.line([(tx + 14, ty + 17), (tx + 30, ty + 6), (tx + 46, ty + 14), (tx + 62, ty + 7)], C('#c8e0ff'))
    cv.ell(tx + 32, ty + 8, 10, 10, None, outline=C('#c8e0ff'))
    cv.r(tx + 74, ty + 16, 20, 2, C('#e0c080')); cv.r(tx + 74, ty + 16, 20, 1, C('#f0d8a0'))
    cv.line([(tx + 76, ty + 6), (tx + 80, ty + 13)], C(IRON[3])); cv.line([(tx + 80, ty + 6), (tx + 78, ty + 13)], C(IRON[3]))
    cv.r(tx + 86, ty - 6, 2, 12, C(IRON[2])); cv.r(tx + 80, ty - 8, 10, 4, C(GOLD[1])); cv.r(tx + 82, ty - 4, 6, 2, C('#fff2b0'))


@item('ws_lift', '組裝台（坐騎骨架）', 'ws', 104, 66)
def _(cv, f):
    lx_, ly_ = 6, 26
    cv.shadow(lx_ - 6, ly_ + 28, 104, 10)
    cv.box(lx_, ly_ + 18, 92, 6, 10, IRON, shadow=False)
    for k in range(4): cv.r(lx_ + 6 + k * 24, ly_ + 25, 10, 2, C(GOLD[2])); cv.r(lx_ + 16 + k * 24, ly_ + 25, 10, 2, C('#1e1e26'))
    c = (200, 130, 80, 255); c2 = (120, 70, 40, 255); d = cv.d
    d.ellipse([lx_ + 10, ly_ - 4, lx_ + 30, ly_ + 16], outline=c2, width=2); d.ellipse([lx_ + 62, ly_ - 4, lx_ + 82, ly_ + 16], outline=c2, width=2)
    d.point((lx_ + 20, ly_ + 6), fill=c); d.point((lx_ + 72, ly_ + 6), fill=c)
    d.line([(lx_ + 20, ly_ + 6), (lx_ + 44, ly_ - 12), (lx_ + 72, ly_ + 6)], fill=c, width=2)
    d.line([(lx_ + 44, ly_ - 12), (lx_ + 52, ly_ - 22), (lx_ + 66, ly_ - 20)], fill=c, width=2)
    d.line([(lx_ + 30, ly_ - 4), (lx_ + 60, ly_ - 4)], fill=c, width=2)
    d.rectangle([lx_ + 38, ly_ - 18, lx_ + 48, ly_ - 13], fill=(70, 40, 30, 255))
    cv.r(lx_ + 58, ly_ - 24, 12, 3, C('#ff9a2a')); cv.r(lx_ + 58, ly_ - 24, 12, 1, C('#ffd65a'))


@item('ws_display', '展示台', 'ws', 66, 42, 2)
def _(cv, f):
    sx, sy = 33, 8
    cv.shadow(sx - 32, sy + 22, 64, 10)
    cv.ell(sx - 30, sy + 4, 60, 22, C('#0c0a14')); cv.r(sx - 30, sy + 10, 60, 10, C('#0c0a14'))
    cv.r(sx - 29, sy + 12, 58, 8, C(IRON[1])); cv.ell(sx - 29, sy + 14, 58, 12, C(IRON[1]))
    cv.ell(sx - 29, sy + 4, 58, 18, C(IRON[2])); cv.ell(sx - 29, sy + 4, 58, 18, None, outline=C(GOLD[2]))
    cv.ell(sx - 20, sy + 8, 40, 10, None, outline=C('#4ad0e0' if f == 0 else '#8ae8f0'))
    for k in range(6): cv.r(sx - 26 + k * 10, sy + 19, 4, 1, C(GOLD[1]))


@item('ws_hologram', '展示台全息投影', 'ws', 36, 46, 2)
def _(cv, f):
    sx, sy = 18, 36
    def holo(d):
        c = (90, 220, 255, 200 if f == 0 else 150)
        d.rectangle([sx - 9, sy - 26, sx + 9, sy - 6], outline=c); d.rectangle([sx - 5, sy - 34, sx + 5, sy - 27], outline=c)
        d.line([(sx - 9, sy - 22), (sx - 16, sy - 12)], fill=c); d.line([(sx + 9, sy - 22), (sx + 16, sy - 12)], fill=c)
        d.line([(sx - 5, sy - 6), (sx - 7, sy + 8)], fill=c); d.line([(sx + 5, sy - 6), (sx + 7, sy + 8)], fill=c)
        d.rectangle([sx - 2, sy - 31, sx + 2, sy - 30], fill=c)
        for yy in range(sy - 34 + f, sy + 8, 3): d.line([(sx - 16, yy), (sx + 16, yy)], fill=(90, 220, 255, 30))
    cv.over(holo)


@item('ws_chest', '倉庫大箱（關／開）', 'ws', 40, 38, 2)
def _(cv, f):
    bx, by = 3, 8
    if f == 1:
        cv.r(bx, by - 8, 34, 10, C('#0c0a14')); cv.r(bx + 1, by - 7, 32, 8, C(WOOD2[1])); cv.r(bx + 1, by - 7, 32, 1, C(WOOD2[3]))
        cv.r(bx + 6, by - 8, 3, 10, C(IRON[1])); cv.r(bx + 25, by - 8, 3, 10, C(IRON[1]))
    cv.box(bx, by, 34, 10, 18, WOOD2)
    if f == 1:
        cv.r(bx + 2, by + 1, 30, 8, C('#2a160e'))
        for k in range(4): cv.r(bx + 5 + k * 7, by + 3 + (k % 2), 5, 4, C(['#e0b046', '#4ab0e0', '#7ad070', '#e85060'][k]))
    else:
        cv.r(bx, by + 10, 34, 2, C(IRON[2]))
    cv.r(bx + 6, by, 3, 28, C(IRON[1])); cv.r(bx + 25, by, 3, 28, C(IRON[1])); cv.r(bx + 6, by, 1, 28, C(IRON[2])); cv.r(bx + 25, by, 1, 28, C(IRON[2]))
    cv.r(bx + 14, by + 12, 6, 6, C('#0c0a14')); cv.r(bx + 15, by + 12, 4, 5, C(GOLD[2])); cv.p(bx + 16, by + 15, C('#3a2014'))


@item('ws_workbench', '工作台＋虎鉗', 'ws', 74, 44)
def _(cv, f):
    wx, wy = 2, 8
    for lx in (wx + 3, wx + 63): cv.r(lx, wy + 16, 4, 20, C('#3a2014')); cv.r(lx, wy + 16, 1, 20, C('#6a3e22'))
    cv.box(wx, wy, 70, 14, 8, WOOD2)
    cv.r(wx + 6, wy - 6, 12, 9, C('#0c0a14')); cv.r(wx + 7, wy - 5, 10, 7, C(IRON[2])); cv.r(wx + 7, wy - 5, 10, 1, C(IRON[3])); cv.r(wx + 18, wy - 3, 6, 2, C(IRON[1]))
    for k in range(5): cv.ell(wx + 30 + k * 7, wy + 3 + (k % 2) * 3, 6, 6, C(IRON[2]), outline=C(IRON[0]))


@item('ws_barrel_green', '油桶（綠）', 'ws', 18, 24)
def _(cv, f): barrel(cv, 2, 2, 14, 20, ('#1e1e26', '#3a5a3a', '#4a7a4a', '#7aa07a'))


@item('ws_barrel_red', '油桶（紅）', 'ws', 18, 24)
def _(cv, f): barrel(cv, 2, 2, 14, 20, ('#1e1e26', '#7a2a1a', '#9a3a24', '#c05a3a'))


@item('ws_gear_pile', '零件堆', 'ws', 40, 24)
def _(cv, f):
    rng = random.Random(6); cv.shadow(0, 14, 40, 8)
    cv.r(2, 16, 30, 4, C('#0c0a14')); cv.r(2, 16, 30, 3, C('#a0603a')); cv.r(2, 16, 30, 1, C('#e09a5a'))
    for k in range(10):
        gx, gy = 4 + rng.randint(0, 28), 2 + rng.randint(0, 14)
        cv.ell(gx, gy, 7, 7, C(rng.choice([IRON[2], '#a0603a', IRON[1]])), outline=C(IRON[0])); cv.p(gx + 3, gy + 3, C(IRON[0]))


@item('ws_valve', '管線閥門＋壓力表', 'ws', 22, 30)
def _(cv, f):
    cv.r(8, 0, 5, 30, C('#0c0a14')); cv.r(9, 0, 3, 30, C('#a0603a')); cv.r(9, 0, 1, 30, C('#e09a5a'))
    cv.ell(3, 12, 15, 15, None, outline=C('#c02828')); cv.r(10, 12, 1, 15, C('#c02828')); cv.r(3, 19, 15, 1, C('#c02828'))
    cv.ell(4, 0, 13, 12, C('#0c0a14')); cv.ell(5, 1, 11, 10, C('#e8e0d0')); cv.line([(10, 6), (13, 3)], C('#c02828'))


@item('pet_robot', '小機器人寵物', 'ws', 14, 18, 2)
def _(cv, f):
    rx, ry = 1, 5 - f
    cv.shadow(1, 14, 12, 4)
    cv.r(rx, ry, 12, 11, C('#0c0a14')); cv.r(rx + 1, ry + 1, 10, 9, C(IRON[2])); cv.r(rx + 1, ry + 1, 10, 2, C(IRON[3])); cv.r(rx + 1, ry + 8, 10, 2, C(IRON[1]))
    cv.r(rx + 3, ry + 4, 6, 3, C('#0c1a2a')); cv.r(rx + 4, ry + 5, 2, 1, C('#4ad0e0')); cv.r(rx + 7, ry + 5, 1, 1, C('#4ad0e0'))
    cv.r(rx + 5, ry - 4, 1, 4, C(IRON[1])); cv.p(rx + 5, ry - 5, C('#ff5a5a' if f == 0 else '#ffb0b0'))
    cv.r(rx + 2, ry + 11, 3, 2 + f, C(IRON[1])); cv.r(rx + 7, ry + 11, 3, 3 - f, C(IRON[1]))


# ════════ 輸出 ════════
# 左上打光：家具的右側和下緣暗一階（像素美術技能的「單一光源」規則；外框、自發光的亮點不動）
SHADE = {'farm_seed_cabinet', 'hub_bookshelf', 'ws_shelf', 'ws_pegboard',
         'ws_gear_pile', 'hub_wardrobe', 'hub_counter', 'ws_drafting', 'ws_workbench', 'ws_chest'}


def light_dir(im):
    import numpy as np
    a = np.asarray(im).astype(np.float32); al = a[..., 3]
    ys, xs = np.nonzero(al > 200)
    if len(xs) == 0: return im
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    h, w = al.shape; yy, xx = np.mgrid[0:h, 0:w]
    lum = a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11
    body = (al > 200) & (lum > 30) & (lum < 215)
    fx = (xx - x0) / max(1, x1 - x0); fy = (yy - y0) / max(1, y1 - y0)
    k = np.ones((h, w), np.float32)
    k[fx > .62] *= .8; k[fy > .78] *= .88; k[(fx < .22) & (fy < .5)] *= 1.12
    a[..., :3] = np.where(body[..., None], np.clip(a[..., :3] * k[..., None], 0, 255), a[..., :3])
    return Image.fromarray(a.astype(np.uint8))


def render_all():
    meta = {}
    for (name, zh, room, w, h, frames, fn) in ITEMS:
        strip = Image.new('RGBA', (w * frames, h), (0, 0, 0, 0))
        for k in range(frames):
            cv = mk(w, h, zlib.crc32(name.encode())); fn(cv, k); fr = flat(cv)
            if name in SHADE: fr = light_dir(fr)
            strip.alpha_composite(fr, (k * w, 0))
        strip.save(os.path.join(OUT, name + '.png'))
        meta[name] = {'zh': zh, 'room': room, 'w': w, 'h': h, 'frames': frames}
    json.dump(meta, open(os.path.join(OUT, 'furniture.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    return meta


def contact_sheet(meta, scale=3):
    rooms = [('hub', '大廳'), ('farm', '田園（深淵溫室）'), ('ws', '工坊（熔爐工坊）'), ('all', '共用')]
    f1 = ImageFont.truetype(FONT, 22); f2 = ImageFont.truetype(FONT, 15)
    W = 1500; pad = 14; blocks = []
    for key, title in rooms:
        names = [n for n, m in meta.items() if m['room'] == key]
        x = pad; y = 40; rowh = 0; placed = []
        for n in names:
            m = meta[n]; im = Image.open(os.path.join(OUT, n + '.png')).resize((m['w'] * m['frames'] * scale, m['h'] * scale), Image.NEAREST)
            bw = max(im.width, 120) + pad
            if x + bw > W: x = pad; y += rowh + 34; rowh = 0
            placed.append((n, im, x, y)); x += bw; rowh = max(rowh, im.height)
        blocks.append((title, placed, y + rowh + 40))
    H = sum(b[2] for b in blocks)
    sheet = Image.new('RGB', (W, H), (22, 20, 34)); d = ImageDraw.Draw(sheet); oy = 0
    for title, placed, bh in blocks:
        d.text((pad, oy + 8), title, font=f1, fill=(255, 226, 138))
        for n, im, x, y in placed:
            m = meta[n]
            for k in range(m['frames']):
                d.rectangle([x + k * m['w'] * scale, oy + y, x + (k + 1) * m['w'] * scale - 1, oy + y + im.height - 1], fill=(44, 40, 64) if k % 2 == 0 else (38, 34, 56))
            sheet.paste(im, (x, oy + y), im)
            lab = m['zh'] + (f'  ×{m["frames"]}格' if m['frames'] > 1 else '')
            d.text((x, oy + y + im.height + 4), lab, font=f2, fill=(230, 220, 205))
        oy += bh
    p = os.path.join(SHEET, 'r1_sheet.png'); sheet.save(p); return p


if __name__ == '__main__':
    meta = render_all(); print(len(meta), 'items'); print(contact_sheet(meta))
