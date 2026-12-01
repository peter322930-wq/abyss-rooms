# 12-01 主人：遺物／HUD 的 Emoji 換成自製像素圖示（跟 gen.py 同一套 px.py：左上光源、4 階色帶、同色系深色描邊）
# python -I art/claude_src/icons_1201.py  -> art/claude/icons/*.png（16x16）＋ manifest.json 的 icons/ 項目＋ icons_1201_preview.png
# 對照表（字元 -> 圖示）在遊戲程式 src/00_setup.js 的 ICON；新增遺物時兩邊都要加。
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
from px import C, H, ramp, mix, strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "claude")
N = 16
ICONS = {}

def icon(name):
    def deco(fn):
        ICONS[name] = fn; return fn
    return deco

def ring(c, cx, cy, r0, r1):
    return c.ell(cx, cy, r1, r1) & ~c.ell(cx, cy, r0, r0)

@icon("power")      # ✦ 猛擊徽記：金色四芒星
def _(c):
    m = c.poly([(8, 1), (9.6, 6.4), (15, 8), (9.6, 9.6), (8, 15), (6.4, 9.6), (1, 8), (6.4, 6.4)])
    c.fill(m, "#ffc23a"); c.px(7, 7, "#fff6c8"); c.px(7, 6, "#ffe68a")

@icon("haste")      # ⚙ 齒輪
def _(c):
    m = c.ell(8, 8, 5.2, 5.2)
    for k in range(8):
        a = k / 8 * math.tau; x, y = 8 + math.cos(a) * 6, 8 + math.sin(a) * 6
        m |= c.ell(x, y, 1.6, 1.6)
    m &= ~c.ell(8, 8, 2, 2)
    c.fill(m, "#9aa8c0")

@icon("split")      # ◈ 分裂彈：三顆往外散的子彈
def _(c):
    for (x, y) in [(4, 11), (8, 5), (12, 11)]:
        c.fill(c.ell(x, y, 2.6, 2.6), "#ffd25a")
    c.flat(c.thick([(8, 14), (4, 11)], 1), "#8a6a3a", noline=True); c.flat(c.thick([(8, 14), (12, 11)], 1), "#8a6a3a", noline=True); c.flat(c.thick([(8, 14), (8, 8)], 1), "#8a6a3a", noline=True)

@icon("pierce")     # ➹ 穿透箭
def _(c):
    c.flat(c.thick([(3, 13), (11, 5)], 2), "#c8a070")
    c.fill(c.poly([(14, 2), (13, 8), (8, 3)]), "#d8e0f0")
    c.flat(c.poly([(2, 11), (5, 14), (2, 15), (1, 12)]), "#e85a5a")

@icon("bounce")     # ↯ 反彈：黃色鋸齒
def _(c):
    c.fill(c.poly([(9, 1), (3, 9), (7, 9), (5, 15), (13, 6), (9, 6), (11, 1)]), "#ffe04a")

@icon("seek")       # ◉ 追蹤：眼睛
def _(c):
    c.flat(c.poly([(1, 8), (5, 4), (11, 4), (15, 8), (11, 12), (5, 12)]), "#f0ead0")
    c.fill(c.ell(8, 8, 3.2, 3.2), "#5ac8ff"); c.flat(c.ell(8, 8, 1.4, 1.4), "#101820"); c.px(7, 6, "#ffffff")

def heart_mask(c, s=1.0, ox=0, oy=0):
    return c.ell(5.2 + ox, 6 + oy, 3.4 * s, 3.4 * s) | c.ell(10.8 + ox, 6 + oy, 3.4 * s, 3.4 * s) | c.poly([(1.9 + ox, 7.2 + oy), (14.1 + ox, 7.2 + oy), (8 + ox, 14 + oy)])

@icon("vamp")       # ♥ 吸血：暗紅心＋滴血
def _(c):
    c.fill(heart_mask(c, 0.9, 0, -1), "#a01838")
    c.flat(c.rect(11, 11, 12, 13), "#e83a5a"); c.px(12, 14, "#e83a5a")
    c.flat(c.rect(5, 4, 5, 5), "#f0ead0", noline=True); c.flat(c.rect(10, 4, 10, 5), "#f0ead0", noline=True)   # 兩顆小尖牙

@icon("heart")      # ❤ 生命之心
def _(c):
    c.fill(heart_mask(c), "#ff4a6a"); c.px(4, 4, "#ffd0d8"); c.px(5, 4, "#ffb0bc")

@icon("shield")     # ⬡ 護盾
def _(c):
    c.fill(c.poly([(8, 1), (14, 3), (13.5, 9), (8, 15), (2.5, 9), (2, 3)]), "#5ab0f0")
    c.flat(c.rect(7, 4, 8, 11), "#c8ecff", noline=True); c.flat(c.rect(5, 6, 10, 7), "#c8ecff", noline=True)

@icon("boots")      # » 疾行靴
def _(c):
    c.fill(c.poly([(4, 2), (9, 2), (9, 9), (14, 10), (14, 14), (3, 14)]), "#a8703a")
    c.flat(c.rect(3, 13, 14, 14), "#5a3a1c"); c.flat(c.rect(4, 4, 9, 4), "#e0c070")
    c.flat(c.rect(0, 7, 1, 7), "#ffffff", noline=True); c.flat(c.rect(0, 10, 2, 10), "#ffffff", noline=True)

@icon("crit")       # ⚅ 幸運骰
def _(c):
    c.fill(c.rect(2, 2, 13, 13), "#f0ead0", shade=False); c.edge(c.rect(2, 2, 13, 13), "#b8b098", "br")
    for (x, y) in [(4, 4), (11, 4), (4, 8), (11, 8), (4, 11), (11, 11)]: c.flat(c.rect(x, y, x, y), "#c8283a", noline=True)

@icon("burn")       # ♨ 灼燒：火焰
def _(c):
    c.fill(c.poly([(8, 1), (13, 8), (13, 12), (10, 15), (6, 15), (3, 12), (3, 8), (6, 5), (7, 8)]), "#ff7a2a")
    c.flat(c.poly([(8, 7), (10.5, 11), (10, 14), (6, 14), (5.5, 11)]), "#ffd25a", noline=True); c.flat(c.rect(7, 12, 8, 13), "#fff6c8", noline=True)

@icon("big")        # ● 巨型子彈
def _(c):
    c.fill(c.ell(8, 8, 6.4, 6.4), "#ff8a3a"); c.flat(c.rect(5, 4, 6, 5), "#ffe0b0", noline=True)

@icon("magnet")     # ⊕ 磁鐵
def _(c):
    m = ring(c, 8, 7, 2.4, 6.2) & (c.Y < 8)
    m |= c.rect(2, 7, 4, 13) | c.rect(11, 7, 13, 13)
    c.fill(m, "#d83a3a")
    c.flat(c.rect(2, 11, 4, 13), "#e0e4ec"); c.flat(c.rect(11, 11, 13, 13), "#e0e4ec")

@icon("frost")      # ❄ 冰霜之心：雪花
def _(c):
    m = np.zeros((N, N), bool)
    for k in range(3):
        a = k / 3 * math.pi; dx, dy = math.cos(a) * 6.5, math.sin(a) * 6.5
        m |= c.thick([(8 - dx, 8 - dy), (8 + dx, 8 + dy)], 2)
    c.flat(m, "#9adfff"); c.flat(c.ell(8, 8, 1.6, 1.6), "#ffffff")

@icon("beam")       # ▮ 聚能透鏡：直立的雷射水晶
def _(c):
    c.fill(c.poly([(8, 0.5), (12, 4), (12, 12), (8, 15.5), (4, 12), (4, 4)]), "#ff5ad8")
    c.flat(c.rect(7, 3, 8, 12), "#ffd0f4", noline=True)

@icon("reach")      # ◠ 長刃：新月形刀光
def _(c):
    m = c.ell(8, 10, 7, 7) & ~c.ell(8, 12.5, 6.5, 6.5) & (c.Y < 11)
    c.fill(m, "#e0e8ff"); c.flat(c.thick([(6, 15), (10, 11)], 2), "#8a6a3a")

@icon("mirror")     # ⟲ 魔鏡
def _(c):
    c.fill(c.ell(8, 7, 5.6, 6.2), "#d8a84a")
    c.fill(c.ell(8, 7, 3.8, 4.4), "#a8d8f0", oc="#d8a84a"); c.flat(c.rect(6, 4, 6, 6), "#ffffff", noline=True)
    c.flat(c.rect(7, 13, 8, 15), "#8a6a3a")

@icon("manamag")    # 💧 魔力磁石：藍色水滴
def _(c):
    c.fill(c.ell(8, 10, 5, 5) | c.poly([(8, 1), (12.6, 8.5), (3.4, 8.5)]), "#3a8aff"); c.flat(c.rect(5, 8, 5, 10), "#c8e4ff", noline=True)

@icon("siphon")     # 🌀 魔力虹吸：紫色漩渦
def _(c):
    pts = [(8 + math.cos(t) * t * 0.62, 8 + math.sin(t) * t * 0.62) for t in np.linspace(0.6, 11.5, 60)]
    c.flat(c.thick(pts, 2), "#a86aff"); c.flat(c.ell(8, 8, 1.2, 1.2), "#f0e0ff")

@icon("thrift")     # 🔋 節能核心：電池
def _(c):
    c.fill(c.rect(4, 3, 11, 14), "#3a4048", shade=False); c.flat(c.rect(6, 1, 9, 2), "#8a90a0")
    c.flat(c.rect(5, 8, 10, 13), "#6adf6a", noline=True); c.flat(c.rect(5, 8, 5, 13), "#c8ffc8", noline=True)

@icon("roll")       # ☾ 幻影披風：月牙
def _(c):
    c.fill(c.ell(7.5, 8, 6.4, 6.4) & ~c.ell(10.5, 6.5, 5.2, 5.2), "#c8b8ff")

@icon("coin")       # 💰 金幣
def _(c):
    c.fill(c.ell(8, 8, 6.2, 6.2), "#ffc23a"); c.flat(c.ell(8, 8, 4, 4) & ~c.ell(8, 8, 3, 3), "#c88a1a", noline=True); c.flat(c.rect(7, 6, 8, 10), "#c88a1a", noline=True); c.px(5, 4, "#fff6c8")

@icon("gem")        # 💎 結晶
def _(c):
    c.fill(c.poly([(4, 2), (12, 2), (15, 6), (8, 15), (1, 6)]), "#5ae0ff")
    c.flat(c.thick([(1, 6), (15, 6)], 1), "#c8f8ff", noline=True); c.flat(c.thick([(6, 6), (8, 14)], 1), "#2a9ac0", noline=True)

@icon("gun")        # 🔫 武器
def _(c):
    c.fill(c.rect(1, 4, 14, 8), "#9aa8c0", shade=False); c.flat(c.rect(1, 4, 14, 4), "#d0d8e8")
    c.flat(c.poly([(5, 8), (9, 8), (8, 14), (4, 14)]), "#7a4a2a"); c.flat(c.rect(13, 3, 14, 3), "#d0d8e8")

# ---------------------------------------------------------------- 12-01 第二批：大廳／選單／成就／外觀／提示文字用到的 Emoji
def tri(c, pts, col, **k): c.fill(c.poly(pts), col, **k)

@icon("warn")       # ⚠
def _(c):
    tri(c, [(8, 1), (15, 14), (1, 14)], "#ffd25a", shade=False); c.flat(c.rect(7, 5, 8, 9), "#2a1a08", noline=True); c.flat(c.rect(7, 11, 8, 12), "#2a1a08", noline=True)

@icon("crown")      # 👑
def _(c):
    tri(c, [(1, 4), (5, 8), (8, 2), (11, 8), (15, 4), (14, 13), (2, 13)], "#ffc23a")
    c.px(4, 11, "#e83a5a"); c.px(8, 10, "#5ac8ff"); c.px(11, 11, "#e83a5a")

@icon("skull")      # ☠
def _(c):
    c.fill(c.ell(8, 7, 6, 5.6), "#e8e0c8"); c.flat(c.rect(5, 11, 11, 14), "#e8e0c8")
    c.flat(c.rect(4, 6, 6, 8), "#1a1418", noline=True); c.flat(c.rect(10, 6, 12, 8), "#1a1418", noline=True); c.px(8, 10, "#1a1418")
    c.flat(c.rect(7, 13, 7, 14), "#8a8070", noline=True); c.flat(c.rect(9, 13, 9, 14), "#8a8070", noline=True)

@icon("trophy")     # 🏆
def _(c):
    c.fill(c.poly([(3, 1), (13, 1), (12, 7), (8, 10), (4, 7)]), "#ffc23a")
    c.flat(ring(c, 3, 4, 1.2, 2.6) & (c.X < 4), "#d89a2a"); c.flat(ring(c, 13, 4, 1.2, 2.6) & (c.X > 12), "#d89a2a")
    c.flat(c.rect(7, 10, 8, 12), "#d89a2a"); c.flat(c.rect(4, 13, 11, 14), "#8a5a2a")

@icon("swords")     # ⚔
def _(c):
    c.flat(c.thick([(2, 2), (13, 13)], 2), "#d8e0f0"); c.flat(c.thick([(13, 2), (2, 13)], 2), "#d8e0f0")
    c.flat(c.rect(1, 12, 4, 13), "#8a5a2a"); c.flat(c.rect(11, 12, 14, 13), "#8a5a2a")

@icon("blast")      # 💥
def _(c):
    pts = [(8 + math.cos(k / 16 * math.tau) * (7 if k % 2 == 0 else 3.4), 8 + math.sin(k / 16 * math.tau) * (7 if k % 2 == 0 else 3.4)) for k in range(16)]
    tri(c, pts, "#ff8a2a"); c.flat(c.ell(8, 8, 2.6, 2.6), "#fff0a0", noline=True)

@icon("ruby")       # 🔴 紅寶石
def _(c):
    tri(c, [(5, 2), (11, 2), (14, 6), (8, 14), (2, 6)], "#e8304a"); c.flat(c.thick([(2, 6), (14, 6)], 1), "#ff9aa8", noline=True)

@icon("book")       # 📖
def _(c):
    c.fill(c.poly([(1, 3), (7, 2), (8, 4), (9, 2), (15, 3), (15, 13), (9, 12), (8, 14), (7, 12), (1, 13)]), "#f0ead0", shade=False)
    c.flat(c.rect(8, 4, 8, 13), "#8a7a5a", noline=True)
    for y in (5, 7, 9): c.flat(c.rect(3, y, 6, y), "#a89a7a", noline=True); c.flat(c.rect(10, y, 13, y), "#a89a7a", noline=True)

@icon("door")       # 🚪
def _(c):
    c.fill(c.rect(3, 1, 12, 15), "#8a5a2a", shade=False); c.flat(c.rect(5, 3, 10, 7), "#6a4220", noline=True); c.flat(c.rect(5, 9, 10, 13), "#6a4220", noline=True); c.px(10, 8, "#ffd25a")

@icon("heal")       # ✚
def _(c):
    c.fill(c.rect(6, 2, 9, 13) | c.rect(2, 6, 13, 9), "#5ad86a")

@icon("cloud")      # ☁
def _(c):
    c.fill(c.ell(5, 9, 3.6, 3.2) | c.ell(9, 7, 4.2, 4) | c.ell(12, 10, 3, 2.6) | c.rect(3, 9, 13, 12), "#e0e8f0")

@icon("phone")      # 📱
def _(c):
    c.fill(c.rect(4, 1, 11, 14), "#3a4048", shade=False); c.flat(c.rect(5, 3, 10, 11), "#7ad0ff", noline=True); c.px(7, 13, "#9aa8c0"); c.px(8, 13, "#9aa8c0")

@icon("note")       # 🎵 ♪
def _(c):
    c.fill(c.ell(5, 12, 2.6, 2.2) | c.ell(11, 11, 2.6, 2.2), "#c8a8ff"); c.flat(c.rect(7, 3, 7, 12) | c.rect(13, 2, 13, 11) | c.rect(7, 2, 13, 4), "#c8a8ff")

@icon("save")       # 💾
def _(c):
    c.fill(c.rect(2, 2, 13, 13), "#4a6ad8", shade=False); c.flat(c.rect(5, 2, 10, 6), "#d0d8e8", noline=True); c.flat(c.rect(4, 9, 11, 13), "#f0ead0", noline=True); c.px(9, 3, "#3a4048"); c.px(9, 4, "#3a4048")

@icon("timer")      # ⏱
def _(c):
    c.fill(c.ell(8, 9, 6, 6), "#e0e4ec"); c.flat(c.rect(7, 1, 8, 2), "#9aa8c0"); c.flat(c.rect(8, 5, 8, 9) | c.rect(8, 9, 11, 9), "#2a3040", noline=True)

@icon("scroll")     # 📜
def _(c):
    c.fill(c.rect(3, 3, 12, 12), "#e8d8a8", shade=False); c.flat(c.rect(2, 1, 13, 3), "#c8a870"); c.flat(c.rect(2, 12, 13, 14), "#c8a870")
    for y in (6, 8, 10): c.flat(c.rect(5, y, 10, y), "#8a7a5a", noline=True)

@icon("lantern")    # 🏮
def _(c):
    c.fill(c.ell(8, 8, 5.4, 5.6), "#e8402a"); c.flat(c.rect(6, 1, 9, 2), "#3a2a20"); c.flat(c.rect(6, 13, 9, 15), "#ffd25a")
    for y in (5, 8, 11): c.flat(c.rect(4, y, 11, y), "#a82a1a", noline=True)

@icon("check")      # ✔
def _(c):
    c.flat(c.thick([(2, 8), (6, 12), (14, 3)], 3), "#5ad86a")

@icon("refresh")    # 🔄
def _(c):
    c.fill(ring(c, 8, 8, 3.2, 6.2) & ~((c.X > 8) & (c.Y < 6)), "#7ad0ff"); tri(c, [(9, 0), (14, 4), (9, 7)], "#7ad0ff")

@icon("bomb")       # 💣
def _(c):
    c.fill(c.ell(7, 10, 5.4, 5.4), "#3a3a48"); c.flat(c.rect(9, 3, 10, 5), "#8a7a5a"); c.px(11, 2, "#ffd25a"); c.px(12, 1, "#ff8a2a"); c.px(5, 8, "#9aa0b8")

@icon("wizard")     # 🧙 巫師帽
def _(c):
    tri(c, [(8, 0), (12, 11), (4, 11)], "#6a4ad8"); c.flat(c.rect(1, 11, 14, 13), "#4a2ab0"); c.px(8, 5, "#ffd25a"); c.px(7, 8, "#ffd25a")

@icon("masks")      # 🎭
def _(c):
    c.fill(c.ell(6, 7, 4.6, 5.4), "#f0ead0"); c.fill(c.ell(11, 9, 4.2, 5), "#ffd25a")
    c.px(4, 6, "#1a1418"); c.px(7, 6, "#1a1418"); c.flat(c.rect(4, 9, 7, 9), "#1a1418", noline=True)
    c.px(10, 8, "#1a1418"); c.px(13, 8, "#1a1418"); c.flat(c.rect(10, 12, 13, 12), "#1a1418", noline=True)

@icon("party")      # 👥
def _(c):
    c.fill(c.ell(5, 5, 2.6, 2.6) | c.ell(5, 12, 4, 3), "#7ad0ff"); c.fill(c.ell(11, 6, 2.6, 2.6) | c.ell(11, 13, 4, 3), "#5ad86a")

def speaker(c):
    c.fill(c.rect(1, 6, 4, 10) | c.poly([(4, 6), (9, 2), (9, 14), (4, 10)]), "#d0d8e8")

@icon("sound")      # 🔊
def _(c):
    speaker(c); c.flat(ring(c, 9, 8, 3, 4) & (c.X > 10), "#7ad0ff"); c.flat(ring(c, 9, 8, 5, 6) & (c.X > 11), "#7ad0ff")

@icon("mute")       # 🔇
def _(c):
    speaker(c); c.flat(c.thick([(11, 5), (15, 11)], 1) | c.thick([(15, 5), (11, 11)], 1), "#e85a5a")

@icon("vine")       # 🌿
def _(c):
    c.flat(c.thick([(3, 15), (12, 1)], 2), "#3a8a3a")
    for (x, y) in [(4, 9), (9, 5), (11, 10), (6, 13), (12, 2)]: c.fill(c.ell(x, y, 3, 2), "#6adf6a")

@icon("lock")       # 🔒
def _(c):
    c.flat(ring(c, 8, 6, 2, 3.6) & (c.Y < 7), "#9aa8c0"); c.fill(c.rect(3, 7, 12, 14), "#ffc23a"); c.flat(c.rect(7, 9, 8, 12), "#6a4a1a", noline=True)

@icon("blue_orb")   # 🔵
def _(c):
    c.fill(c.ell(8, 8, 6, 6), "#3a8aff"); c.flat(c.rect(5, 5, 6, 6), "#c8e4ff", noline=True)

@icon("play")       # ▶
def _(c):
    tri(c, [(4, 2), (13, 8), (4, 14)], "#5ad86a")

@icon("hazard")     # ☢
def _(c):
    c.fill(c.ell(8, 8, 6.4, 6.4), "#ffd25a", shade=False)
    for k in range(3):
        a = k / 3 * math.tau - math.pi / 2
        c.flat(c.poly([(8, 8), (8 + math.cos(a - 0.5) * 6, 8 + math.sin(a - 0.5) * 6), (8 + math.cos(a + 0.5) * 6, 8 + math.sin(a + 0.5) * 6)]), "#2a2a20", noline=True)
    c.flat(c.ell(8, 8, 1.8, 1.8), "#ffd25a", noline=True)

@icon("palette")    # 🎨
def _(c):
    c.fill(c.ell(8, 8, 6.6, 5.8) & ~c.ell(11, 11, 1.6, 1.6), "#d8b88a")
    for (x, y, col) in [(5, 5, "#e8304a"), (9, 4, "#ffd25a"), (12, 7, "#5ad86a"), (5, 9, "#3a8aff")]: c.flat(c.rect(x, y, x + 1, y + 1), col, noline=True)

@icon("ice_cube")   # 🧊
def _(c):
    c.fill(c.rect(3, 3, 12, 12), "#a8e4ff"); c.flat(c.rect(4, 4, 6, 5), "#ffffff", noline=True)

@icon("hourglass")  # ⏳
def _(c):
    c.flat(c.rect(2, 1, 13, 2) | c.rect(2, 13, 13, 14), "#8a5a2a")
    tri(c, [(4, 3), (11, 3), (8, 8)], "#e8d8a8", shade=False); tri(c, [(8, 8), (11, 12), (4, 12)], "#e8d8a8", shade=False)
    c.flat(c.poly([(6, 12), (8, 10), (10, 12)]), "#ffc23a", noline=True)

@icon("slider")     # 🎚
def _(c):
    for x, y in [(4, 5), (8, 10), (12, 4)]:
        c.flat(c.rect(x, 1, x, 14), "#5a6070"); c.fill(c.rect(x - 2, y, x + 2, y + 2), "#d0d8e8", shade=False)

@icon("smile")      # 🙂
def _(c):
    c.fill(c.ell(8, 8, 6.4, 6.4), "#ffd25a", shade=False); c.flat(c.rect(5, 5, 6, 7) | c.rect(10, 5, 11, 7), "#3a2a10", noline=True); c.flat(c.rect(5, 11, 10, 11), "#3a2a10", noline=True); c.px(4, 10, "#3a2a10"); c.px(11, 10, "#3a2a10")

@icon("potion")     # 🧪 🫗
def _(c):
    c.flat(c.rect(6, 1, 9, 5), "#c8d8e8"); c.fill(c.ell(8, 10, 5.2, 4.8), "#c8d8e8", shade=False); c.flat(c.ell(8, 11, 4, 3.4), "#e83ad8", noline=True); c.px(6, 9, "#ffd0f4")

@icon("speech")     # 💬
def _(c):
    c.fill(c.ell(8, 7, 6.6, 5), "#f0ead0", shade=False); c.flat(c.poly([(4, 10), (7, 11), (3, 15)]), "#f0ead0")
    for x in (5, 8, 11): c.px(x, 7, "#5a5040")

@icon("fountain")   # ⛲
def _(c):
    c.fill(c.rect(2, 11, 13, 14), "#9aa8c0", shade=False); c.flat(c.rect(7, 5, 8, 11), "#9aa8c0")
    c.flat(c.thick([(8, 4), (4, 10)], 1) | c.thick([(8, 4), (12, 10)], 1), "#7ad0ff"); c.flat(c.rect(3, 11, 12, 11), "#5ab0f0", noline=True)

@icon("gift")       # 🎁
def _(c):
    c.fill(c.rect(2, 6, 13, 14), "#e8304a", shade=False); c.flat(c.rect(1, 4, 14, 6), "#ff5a6a"); c.flat(c.rect(7, 4, 8, 14), "#ffd25a", noline=True)
    c.flat(ring(c, 5, 3, 0.8, 2) | ring(c, 10, 3, 0.8, 2), "#ffd25a")

@icon("crate")      # 📦
def _(c):
    c.fill(c.rect(2, 3, 13, 13), "#b07a3a", shade=False); c.flat(c.rect(2, 3, 13, 5), "#d09a5a", noline=True); c.flat(c.rect(7, 3, 8, 13), "#6a4220", noline=True)

@icon("orb")        # 🔮
def _(c):
    c.fill(c.ell(8, 7, 5.6, 5.6), "#b48aff"); c.flat(c.rect(4, 13, 11, 14), "#8a5a2a"); c.flat(c.rect(5, 4, 6, 5), "#f0e0ff", noline=True)

@icon("cart")       # 🛒
def _(c):
    c.fill(c.poly([(3, 3), (15, 5), (13, 10), (4, 10)]), "#9aa8c0", shade=False); c.flat(c.rect(0, 2, 3, 3), "#5a6070")
    c.flat(c.ell(5, 13, 1.6, 1.6) | c.ell(12, 13, 1.6, 1.6), "#3a4048")

@icon("leaf")       # 🍃
def _(c):
    c.fill(c.ell(8, 8, 6.4, 3.4), "#6adf6a"); c.flat(c.thick([(2, 12), (13, 5)], 1), "#2a7a2a", noline=True)

@icon("ninja")      # 🥷
def _(c):
    c.fill(c.ell(8, 8, 6, 6.4), "#2a2a38"); c.flat(c.rect(3, 6, 13, 8), "#e8c8a0", noline=True); c.px(6, 7, "#1a1418"); c.px(10, 7, "#1a1418"); c.flat(c.rect(12, 4, 15, 5), "#e8304a")

@icon("sparkles")   # ✨
def _(c):
    for (x, y, r) in [(6, 7, 5), (12, 4, 2.6), (12, 12, 2.6)]:
        c.fill(c.poly([(x, y - r), (x + r * 0.3, y - r * 0.3), (x + r, y), (x + r * 0.3, y + r * 0.3), (x, y + r), (x - r * 0.3, y + r * 0.3), (x - r, y), (x - r * 0.3, y - r * 0.3)]), "#ffe07a")

@icon("rainbow")    # 🌈
def _(c):
    for i, col in enumerate(["#e8304a", "#ffc23a", "#5ad86a", "#3a8aff"]):
        c.flat(ring(c, 8, 13, 6.6 - i * 1.4, 8 - i * 1.4) & (c.Y < 13), col, noline=i > 0)

@icon("sun")        # ☀
def _(c):
    for k in range(8):
        a = k / 8 * math.tau; c.flat(c.thick([(8 + math.cos(a) * 5, 8 + math.sin(a) * 5), (8 + math.cos(a) * 7, 8 + math.sin(a) * 7)], 1), "#ffc23a")
    c.fill(c.ell(8, 8, 3.8, 3.8), "#ffd25a")

@icon("cat")        # 🐱
def _(c):
    c.fill(c.ell(8, 9, 6, 5) | c.poly([(2, 3), (6, 6), (3, 8)]) | c.poly([(14, 3), (10, 6), (13, 8)]), "#f0ead0")
    c.px(5, 9, "#1a1418"); c.px(10, 9, "#1a1418"); c.px(8, 11, "#e8a0a8")

def build():
    os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)
    man_p = os.path.join(OUT, "manifest.json"); man = json.load(open(man_p, encoding="utf-8"))
    man = {k: v for k, v in man.items() if not k.startswith("icons/")}
    sheet = Image.new("RGBA", (len(ICONS) * 72, 90), (30, 34, 40, 255)); d = ImageDraw.Draw(sheet)
    for i, (name, fn) in enumerate(ICONS.items()):
        c = C(N, N); fn(c); c.outline()
        im = c.img(); im.save(os.path.join(OUT, "icons", name + ".png"))
        man["icons/" + name + ".png"] = {"w": N, "h": N, "frames": 1}
        sheet.paste(im.resize((64, 64), Image.NEAREST), (i * 72 + 4, 4), im.resize((64, 64), Image.NEAREST)); d.text((i * 72 + 4, 74), name, fill=(220, 220, 200))
    json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons_1201_preview.png"))
    print("icons", len(ICONS))

if __name__ == "__main__":
    build()
