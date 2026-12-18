# 田園階段 B（12-18）：新作物 2 種＋靈花 3 種，跟 hub_furniture_1218.py 的 crop_* 同規格
# 76×80、3 格（0 芽、1 長大中、2 成熟），畫在石花台上（遊戲用 x＝花台 x+1、y＝花台 y−64）。
# 靈花的花瓣畫在自發光層（光影之後照樣亮），跟苔石地窖／冰晶礦坑／熔岩神殿三關的主色對應。
# 用法：python -I art/claude_src/hub_farm_1218.py  → art/claude/hub/crop_*.png、spirit_*.png，總覽 plans/r1/farm_b_sheet.png
import math, os, sys, zlib
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hub_furniture_1218 import mk, flat, light_dir, OUT, SHEET, C, FONT, CW, CH, sprout   # noqa: E402

ITEMS = []
SHADE = {'crop_frost', 'spirit_frost', 'spirit_moss', 'spirit_lava'}   # 品質檢查抓到枕頭打光 → 套左上打光


def item(name, zh):
    def deco(fn):
        ITEMS.append((name, zh, fn)); return fn
    return deco


def stem(cv, x, y, h, col='#2f6a38', w=1):
    cv.r(x, y - h, w, h, C(col))


def leaf(cv, x, y, d, s, col='#4f9a48', dk='#2f6a38'):
    x0 = x if d > 0 else x - 3 * s + 1
    cv.r(x0, y, 3 * s, 2, C(col)); cv.r(x0, y + 1, 3 * s, 1, C(dk))


# ════════ 冰晶礦坑：霜鈴莓（藍白的小莓果叢） ════════
@item('crop_frost', '作物：霜鈴莓')
def _(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#bfe8ff')
    s = 1 if f == 1 else 2
    rng = __import__('random').Random(31)
    # 矮叢：幾片寬葉
    for dx in ((-8, 0, 8) if s == 1 else (-22, -11, 0, 11, 22)):
        h = (8 if s == 1 else 16) + rng.randint(0, 4 * s)
        stem(cv, x + dx, y, h, '#2a5a48')
        leaf(cv, x + dx + 1, y - h // 2, 1, s, '#4a8a7a', '#2a5a48'); leaf(cv, x + dx - 1, y - h // 3, -1, s, '#3a7a6a', '#1e4a3c')
        cv.r(x + dx - s, y - h - 1, 2 * s + 1, 2, C('#5aa08a'))
        # 莓果：成熟才多
        for k in range(1 if s == 1 else 3):
            bx, by = x + dx + rng.randint(-3 * s, 3 * s), y - h + 2 + k * 5
            cv.r(bx - s, by, 2 * s + 1, 2 * s + 1, C('#1a3a80')); cv.r(bx - s, by, 2 * s, 2 * s, C('#7ab8ff'))
            cv.r(bx - s, by, 2, 1, C('#e8f6ff'))


# ════════ 熔岩神殿：熔岩椒（紅橘色辣椒） ════════
@item('crop_pepper', '作物：熔岩椒')
def _(cv, f):
    x, y = CW // 2, CH - 2
    if f == 0: return sprout(cv, '#ff7a3a')
    s = 1 if f == 1 else 2
    stems = (-6, 6) if s == 1 else (-18, -6, 6, 18)
    for i, dx in enumerate(stems):
        h = (12 if s == 1 else 24) + (i % 2) * 4 * s
        stem(cv, x + dx, y, h, '#3a5a24', 1 + (s == 2))
        leaf(cv, x + dx + 2, y - h // 2, 1, s, '#5a8a2a', '#3a5a24'); leaf(cv, x + dx - 1, y - h + 4, -1, s, '#4a7a2a', '#2a4a1a')
        # 辣椒：上寬下尖、尖端往外彎，頂端綠蒂；外框暗紅、左上亮
        for k in range(1 if s == 1 else 2):
            px, py = x + dx + (3 if k else -4) * s, y - h + 4 + k * 6 * s
            w0, ln, mid = 2 * s + 1, 6 * s + 2, ('#e8401a' if (i + k) % 2 else '#ff6a20')
            cv.r(px, py - 2, w0, 2, C('#4a7a2a')); cv.r(px + 1, py - 3, 1, 1, C('#4a7a2a'))
            cv.r(px - 1, py, w0 + 2, ln * 2 // 3 + 1, C('#4a0c06'))   # 外框
            cv.r(px, py, w0, ln * 2 // 3, C(mid))
            tx = px + (1 if k else 0)
            cv.r(tx - 1, py + ln * 2 // 3, w0, ln // 3 + 1, C('#4a0c06')); cv.r(tx, py + ln * 2 // 3, w0 - 2, ln // 3, C('#c02a10'))
            cv.r(px, py + 1, 1, max(2, ln // 3), C('#ffb070'))   # 高光
            cv.r(px + w0 - 1, py + 1, 1, ln * 2 // 3 - 1, C('#a01e0c'))   # 右側暗面


# ════════ 靈花：細莖＋一朵大花，花瓣在自發光層 ════════
def spirit(cv, f, pet, core, glow, leafc=('#2f6a38', '#4f9a48')):
    x, y = CW // 2, CH - 2
    if f == 0:
        sprout(cv, pet[2]); cv.p(x, y - 7, C(pet[3]), em=True); return
    s = 1 if f == 1 else 2
    h = 16 if s == 1 else 40
    cv.r(x, y - h, 1 + (s == 2), h, C(leafc[0]))
    for (ly, d) in ((y - h // 3, 1), (y - h // 2 - 2, -1), (y - h * 2 // 3, 1)) if s == 2 else ((y - h // 2, 1),):
        leaf(cv, x + (2 if d > 0 else -1), ly, d, s, leafc[1], leafc[0])
    if s == 1:   # 花苞
        cv.ell(x - 3, y - h - 6, 7, 8, C(pet[0])); cv.ell(x - 2, y - h - 5, 5, 6, C(pet[1]))
        cv.p(x, y - h - 4, C(pet[3]), em=True); return
    # 盛開：6 片花瓣
    cx, cy = x + 1, y - h - 6
    if glow:   # 花後面一圈淡光（半透明，自發光層）
        cv.over(lambda d: d.ellipse([cx - 16, cy - 15, cx + 16, cy + 15], fill=glow), em=True)
    for k in range(6):
        a = k / 6 * math.tau - math.pi / 2
        px, py = cx + math.cos(a) * 8, cy + math.sin(a) * 7
        cv.ell(int(px) - 3, int(py) - 3, 9, 8, C(pet[0]), em=True)   # 暗面往右下偏（光從左上來）
        cv.ell(int(px) - 4, int(py) - 4, 8, 7, C(pet[1]), em=True)
        cv.ell(int(px) - 4, int(py) - 4, 4, 3, C(pet[2]), em=True)
    cv.ell(cx - 4, cy - 4, 9, 9, C(core[0]), em=True); cv.ell(cx - 3, cy - 3, 6, 6, C(core[1]), em=True)
    cv.p(cx - 2, cy - 2, C('#ffffff'), em=True)
    for (dx, dy) in ((-18, -8), (15, -14), (-12, 10), (18, 6)):   # 飄著的光點
        cv.p(cx + dx, cy + dy, C(pet[3]), em=True)


@item('spirit_moss', '靈花：苔光靈花（苔石地窖）')
def _(cv, f):
    spirit(cv, f, ('#1a6a5a', '#3ac0a0', '#8af0d0', '#d8fff0'), ('#e0b046', '#ffe28a'), (90, 240, 200, 60))


@item('spirit_frost', '靈花：霜息靈花（冰晶礦坑）')
def _(cv, f):
    spirit(cv, f, ('#3a4ab0', '#7a9aff', '#c8d8ff', '#ffffff'), ('#8aa0ff', '#e8f0ff'), (140, 170, 255, 60), ('#2a4a5a', '#4a7a8a'))


@item('spirit_lava', '靈花：焰心靈花（熔岩神殿）')
def _(cv, f):
    spirit(cv, f, ('#8a1a10', '#e8502a', '#ffa040', '#fff0a0'), ('#ffd050', '#fff4b0'), (255, 140, 60, 70), ('#4a3a1a', '#7a6a2a'))


def render_all():
    meta = {}
    for (name, zh, fn) in ITEMS:
        strip = Image.new('RGBA', (CW * 3, CH), (0, 0, 0, 0))
        for k in range(3):
            cv = mk(CW, CH, zlib.crc32(name.encode())); fn(cv, k); fr = flat(cv)
            if name in SHADE: fr = light_dir(fr)
            strip.alpha_composite(fr, (k * CW, 0))
        strip.save(os.path.join(OUT, name + '.png'))
        meta[name] = {'zh': zh}
    return meta


def sheet(meta, scale=4):
    f2 = ImageFont.truetype(FONT, 15); pad = 16
    ims = [(n, Image.open(os.path.join(OUT, n + '.png'))) for n in meta]
    W = max(im.width for _, im in ims) * scale + pad * 2; H = sum(im.height * scale + 34 for _, im in ims) + pad
    out = Image.new('RGB', (W, H), (30, 36, 44)); d = ImageDraw.Draw(out); y = pad
    for n, im in ims:
        big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        for k in range(3): d.rectangle([pad + k * CW * scale, y, pad + (k + 1) * CW * scale - 1, y + big.height - 1], fill=(44, 52, 60) if k % 2 == 0 else (38, 46, 54))
        out.paste(big, (pad, y), big); d.text((pad, y + big.height + 4), meta[n]['zh'], font=f2, fill=(230, 220, 205)); y += big.height + 34
    p = os.path.join(SHEET, 'farm_b_sheet.png'); out.save(p); return p


if __name__ == '__main__':
    meta = render_all(); print(len(meta), 'items'); print(sheet(meta))
