# 11-30 幽幽之境（第 4 關）圖塊＋幽幽之王（boss4，76x76，待機 4 格、攻擊 2 格）。跟 gen.py 同一套引擎；只加新圖，不動舊圖。
# python -I art/claude_src/ghost_1130.py  -> art/claude/tiles/s4_*.png、bosses/boss4_*.png，合併進 manifest.json
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import gen
from px import C, H, ramp, mix, strip

gen.STAGES[4] = ("#1a1626", "#3a2e5a", "#b8a8ff")   # 地板、牆、強調色（跟 data.js floors[4] 一樣）

def ghost_king(f, atk=False):
    c = C(76, 76); R = ramp("#b8a8ff"); bob = [0, 1, 2, 1][f] if not atk else 0; w = [0, 2, 0, -2][f] if not atk else (3 if f else -3)
    # 尾巴（往左下飄，波浪）
    tail = c.poly([(22, 44 + bob), (40, 52 + bob), (34, 62 + bob), (22 + w, 70), (12 - w, 66), (10, 58 + bob), (16, 50 + bob)])
    body = c.ell(40, 34 + bob, 21, 19) | tail
    c.fill(body, R, alpha=225, oc="#2a2050")
    for x, y in [(26, 58), (18, 62), (30, 50)]: c.px(x, y + bob, R[3], 200)
    # 臉：深色眼窩＋發光的眼睛；攻擊時張嘴
    eye = "#ffffff" if atk else "#e8ff7a"
    for ex in (40, 51):
        c.fill(c.ell(ex, 32 + bob, 4, 4.6), ramp("#1a1040"), shade=False)
        c.flat(c.rect(ex - 1, 31 + bob, ex + 1, 33 + bob), eye)
    if atk: c.fill(c.ell(46, 44, 5, 3.6 + f), ramp("#1a1040"), shade=False); c.pts([(43, 42), (49, 42)], "#ffffff")
    else: c.flat(c.rect(42, 42 + bob, 49, 42 + bob), "#1a1040")
    c.pts([(28, 22 + bob), (29, 21 + bob), (30, 21 + bob)], "#ffffff", 235)
    # 王冠（金色，三個尖各鑲一顆三王的寶石：苔綠、冰藍、熔橘）
    Gd = ramp("#e8b03a"); cy = 15 + bob
    crown = c.poly([(31, cy + 6), (31, cy - 2), (35, cy + 2), (39, cy - 6), (43, cy + 2), (47, cy - 6), (51, cy + 2), (55, cy - 2), (55, cy + 6)])
    c.fill(crown, Gd); c.flat(c.rect(31, cy + 5, 55, cy + 6), Gd[1])
    for x, col in [(39, "#7ab87a"), (47, "#bfefff"), (55, "#ff5a2a")]: c.fill(c.ell(x, cy - 5, 1.8, 1.8), ramp(col), shade=False)
    # 三顆環繞的小魂珠（三個王的顏色）
    t = (f + (4 if atk else 0)) / 4 * math.tau
    for i, col in enumerate(["#7ab87a", "#bfefff", "#ff7a3a"]):
        a = t + i * math.tau / 3; ox, oy = 40 + math.cos(a) * 30, 36 + bob + math.sin(a) * 12
        rr = 3.4 if atk else 2.8
        c.fill(c.ell(ox, oy, rr, rr), ramp(col)); c.px(int(ox) - 1, int(oy) - 1, "#ffffff")
    c.outline(); return c

if __name__ == "__main__":
    s = 4
    for v in range(4): gen.save(f"tiles/s{s}_floor_{v}.png", gen.floor(s, v))
    gen.save(f"tiles/s{s}_wall_top.png", gen.wall_top(s)); gen.save(f"tiles/s{s}_wall_front.png", gen.wall_front(s))
    gen.save(f"tiles/s{s}_door_open.png", gen.door(s, False)); gen.save(f"tiles/s{s}_door_locked.png", gen.door(s, True))
    gen.save(f"tiles/s{s}_crate.png", gen.crate()); gen.save(f"tiles/s{s}_pit.png", gen.pit(s))
    gen.save("bosses/boss4_idle.png", [ghost_king(f) for f in range(4)]); gen.save("bosses/boss4_attack.png", [ghost_king(f, True) for f in range(2)])
    man_p = os.path.join(gen.OUT, "manifest.json"); man = json.load(open(man_p, encoding="utf-8")); man.update(gen.MAN)
    json.dump(man, open(man_p, "w", encoding="utf-8"), indent=1)
    # 預覽：王（放大 4 倍）＋地板拼一塊
    king = Image.open(os.path.join(gen.OUT, "bosses/boss4_idle.png")); atk = Image.open(os.path.join(gen.OUT, "bosses/boss4_attack.png"))
    fl = [Image.open(os.path.join(gen.OUT, f"tiles/s4_floor_{v}.png")) for v in range(4)]; wt = Image.open(os.path.join(gen.OUT, "tiles/s4_wall_front.png"))
    pv = Image.new("RGBA", (king.width * 4 + atk.width * 4 + 30, king.height * 4 + 20 + 8 * fl[0].height * 4), H("#1a1626") + (255,))
    pv.alpha_composite(king.resize((king.width * 4, king.height * 4), Image.NEAREST), (10, 10)); pv.alpha_composite(atk.resize((atk.width * 4, atk.height * 4), Image.NEAREST), (20 + king.width * 4, 10))
    y0 = king.height * 4 + 20
    for i in range(16):
        tile = (wt if i < 8 and False else fl[i % 4]).resize((fl[0].width * 4, fl[0].height * 4), Image.NEAREST)
        pv.alpha_composite(tile, (10 + (i % 8) * tile.width, y0 + (i // 8) * tile.height))
    pv.alpha_composite(wt.resize((wt.width * 4, wt.height * 4), Image.NEAREST), (10 + 8 * fl[0].width * 4 + 10, y0))
    pv.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ghost_1130_preview.png")); print("ok", len(gen.MAN), "sprites")
