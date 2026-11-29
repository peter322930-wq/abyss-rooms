# 11-29 side story 〈螢火與骰子〉 sprites for the Claude art set (same px.py engine and rules as gen.py: top-left light,
# hue-shifted ramps, own-hue dark outline, no pillow shading). Colours are kept a little muted so the camp sits in the
# moss-stone cellar (stage 1: floor #232b24 / wall #3b4a3a / moss #5a7a52); the only bright colours are the firefly lamp
# and the camp fire (the warm / green lights of the scene).
# python -I art/claude_src/story_art.py   (run after gen.py - it merges its entries into art/claude/manifest.json)
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from px import C, H, ramp, dark_of, mix, strip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "claude")
MAN = {}
def save(path, frames):
    if isinstance(frames, C): frames = [frames]
    im = strip(frames); full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True); im.save(full)
    MAN[path] = {"w": frames[0].w, "h": frames[0].h, "frames": len(frames)}

MOSS = "#5a7a52"; STONE = "#5a6258"; WOOD = "#6a4428"; SKIN = "#e0b090"
GLOW = [H("#6a9a3a"), H("#a8d860"), H("#d8f890"), H("#f4ffd0")]   # firefly light ramp
FIRE = [H("#b0381a"), H("#f07a2a"), H("#ffc850"), H("#fff0b0")]

# =====================================================================  PEOPLE (24x24, facing right, feet on y=21)
def person(f, coat, pants="#3a3a48", hair="#3a2a1a", skin=SKIN, robe=False, short=0, hunch=0, hairstyle="short", hood=None, hat=None):
    """basic villager body; returns (canvas, dy, head centre) so the caller adds clothes details and props"""
    c = C(24, 24); dy = [0, 1][f % 2]; top = short
    if not robe:   # legs
        for x in (9, 13):
            c.fill(c.rect(x, 17 + top // 2, x + 2, 20), ramp(pants), shade=False); c.flat(c.rect(x, 20, x + 2, 21), "#1e1c24")
    else:
        c.pts([(9, 21), (10, 21), (14, 21), (15, 21)], "#1e1c24")
    # torso (robe goes down to the feet)
    body = c.poly([(8, 11 + top + dy), (16, 11 + top + dy), (17 if robe else 16, (20 if robe else 17) + (0 if robe else dy)), (7 if robe else 8, (20 if robe else 17) + (0 if robe else dy))])
    c.fill(body, ramp(coat))
    hx, hy = 12.5 + hunch, 7.2 + top + dy + hunch * 0.6
    if hood:   # hood all round the head, the face shows in front
        c.fill(c.ell(hx - 0.4, hy - 0.4, 5.2, 5.2), ramp(hood)); c.fill(c.ell(hx + 1.2, hy + 0.8, 3.2, 3.2), ramp(skin))
        c.flat(c.rect(int(hx) - 1, int(hy) - 3, int(hx) + 3, int(hy) - 3), ramp(hood)[1])
    else: c.fill(c.ell(hx, hy, 4.4, 4.2), ramp(skin))
    hr = ramp(hair)
    if hairstyle == "short":
        c.fill(c.ell(hx - 0.8, hy - 2.0, 4.4, 2.6) | c.rect(int(hx) - 4, int(hy) - 2, int(hx) - 2, int(hy) + 1), hr)
        c.pts([(int(hx) + 2, int(hy) - 3), (int(hx) + 3, int(hy) - 2)], hr[1])   # messy fringe
    elif hairstyle == "long":
        c.fill(c.ell(hx - 0.6, hy - 1.6, 4.6, 3.0) | c.rect(int(hx) - 5, int(hy) - 2, int(hx) - 2, int(hy) + 6), hr)
    elif hairstyle == "bun":
        c.fill(c.ell(hx - 0.6, hy - 2.2, 4.4, 2.4), hr); c.fill(c.ell(hx - 4.2, hy - 3.6, 2.0, 2.0), hr)
    elif hairstyle == "tails":
        c.fill(c.ell(hx - 0.6, hy - 2.0, 4.4, 2.6), hr); c.fill(c.ell(hx - 5, hy + 0.5, 1.6, 2.2), hr)
    elif hairstyle == "none":
        pass
    if hat == "kerchief": c.fill(c.ell(hx - 0.4, hy - 2.6, 4.8, 2.4), ramp("#e2d2a8")); c.px(int(hx) - 5, int(hy) - 1, "#c8b488")
    ex, ey = int(hx) + 2, int(hy)
    c.flat(c.rect(ex, ey - 1, ex, ey), "#241a1a")            # eye (2px tall)
    c.px(ex - 1, ey + 2, mix(H(skin), H("#d06a6a"), 0.35))   # cheek
    return c, dy, (hx, hy)

def arm(c, dy, col, y=12, hand=True, x0=13, x1=15):
    c.fill(c.rect(x0, y + dy, x1, y + 2 + dy), ramp(col), shade=False)
    if hand: c.flat(c.rect(x1 + 1, y + dy, x1 + 1, y + 2 + dy), SKIN)

def xiaohe(f):   # locksmith apprentice: messy dark hair, navy work jacket, leather apron, a big iron key on the belt
    c, dy, (hx, hy) = person(f, "#34425e", pants="#2e2e3a", hair="#2e2018")
    ap = c.poly([(9, 14 + dy), (15, 14 + dy), (16, 20), (8, 20)]) & ~c.rect(0, 0, 7, 23)
    c.fill(ap, ramp("#86583a")); c.flat(c.rect(9, 14 + dy, 15, 14 + dy), "#5a3a24")   # apron + its strap line
    c.flat(c.rect(10, 16 + dy, 11, 17 + dy), "#6a4428")                               # apron pocket
    c.flat(c.rect(8, 13 + dy, 16, 13 + dy), "#232a3a")                                # belt
    c.pts([(16, 14 + dy), (16, 15 + dy), (17, 16 + dy), (16, 17 + dy)], "#b8bcc8"); c.px(17, 17 + dy, "#e8ecf4")   # key ring + key
    c.flat(c.rect(int(hx) + 1, int(hy) + 2, int(hx) + 2, int(hy) + 2), "#8a5a4a")     # a small, tight mouth
    arm(c, dy, "#34425e", y=12, x0=13, x1=14); c.flat(c.rect(14, 12 + dy, 14, 14 + dy), "#b08870")   # rolled sleeve
    c.outline(); return c

VILLAGERS = [
    # 0 麵包師莉拉: kerchief, white apron, a loaf of honey bread
    lambda f: _lila(f),
    lambda f: _palo(f), lambda f: _wes(f), lambda f: _aurora(f),
    lambda f: _mila(f), lambda f: _xiaomi(f), lambda f: _kai(f), lambda f: _clinic(f),
]
def _lila(f):
    c, dy, (hx, hy) = person(f, "#a8643a", hair="#7a4a2a", hat="kerchief")
    c.fill(c.poly([(9, 13 + dy), (15, 13 + dy), (16, 17 + dy), (8, 17 + dy)]), ramp("#dcd6c8"))
    arm(c, dy, "#a8643a"); c.fill(c.ell(18, 13.5 + dy, 3.2, 2.0), ramp("#c88a40")); c.pts([(17, 13 + dy), (19, 13 + dy)], "#e8b868")
    c.outline(); return c
def _palo(f):   # storyteller: tall feathered hat, long purple robe, open book
    c, dy, (hx, hy) = person(f, "#5a3e78", robe=True, hair="#4a3a30", hairstyle="none")
    c.fill(c.rect(int(hx) - 4, int(hy) - 7, int(hx) + 3, int(hy) - 3), ramp("#4a3266")); c.flat(c.rect(int(hx) - 5, int(hy) - 3, int(hx) + 4, int(hy) - 3), "#3a2650")
    c.pts([(int(hx) - 3, int(hy) - 8), (int(hx) - 4, int(hy) - 9), (int(hx) - 5, int(hy) - 10)], "#d8b850")   # feather
    c.flat(c.rect(int(hx) - 1, int(hy) + 3, int(hx) + 2, int(hy) + 4), "#7a6a5a")       # beard
    arm(c, dy, "#5a3e78"); c.fill(c.rect(16, 11 + dy, 20, 14 + dy), ramp("#e4dcc4"), shade=False); c.flat(c.rect(18, 11 + dy, 18, 14 + dy), "#7a3a2a")
    c.outline(); return c
def _wes(f):   # weaver: long auburn hair, rose dress, a spool of shining thread
    c, dy, (hx, hy) = person(f, "#a85a6e", robe=True, hair="#7a3424", hairstyle="long")
    c.flat(c.rect(8, 13 + dy, 16, 13 + dy), "#e0c8a0")
    arm(c, dy, "#a85a6e"); c.fill(c.rect(17, 11 + dy, 19, 15 + dy), ramp("#8a6a4a"), shade=False); c.flat(c.rect(17, 12 + dy, 19, 14 + dy), "#e8d070")
    c.outline(); return c
def _aurora(f):   # temple keeper: white robe with gold trim, hood, a staff topped with a gold die
    c, dy, (hx, hy) = person(f, "#d8d2c4", robe=True, hair="#c8b890", hairstyle="none", hood="#cfc8b6")
    c.flat(c.rect(12, 11 + dy, 12, 20), "#c8a040"); c.flat(c.rect(8, 19, 16, 19), "#c8a040")
    c.flat(c.rect(19, 3 + dy, 19, 21), "#7a5a34"); c.fill(c.rect(18, 1 + dy, 21, 4 + dy), ramp("#e0b848"), shade=False); c.pts([(19, 2 + dy), (20, 3 + dy)], "#5a3a14")
    arm(c, dy, "#d8d2c4", y=13, x1=17)
    c.outline(); return c
def _mila(f):   # grandma: grey bun, mossy shawl, bent forward on a cane
    c, dy, (hx, hy) = person(f, "#6a5040", robe=True, hair="#b4b4bc", hairstyle="bun", hunch=1, short=1)
    c.fill(c.poly([(7, 12 + dy), (17, 12 + dy), (16, 16 + dy), (8, 16 + dy)]), ramp("#62744e"))
    c.flat(c.rect(19, 13 + dy, 19, 21), "#7a5a34"); c.flat(c.rect(18, 13 + dy, 19, 13 + dy), "#7a5a34")
    arm(c, dy, "#62744e", y=13, x1=17)
    c.outline(); return c
def _xiaomi(f):   # neighbour kid: short, pigtails, yellow shirt, green overalls
    c, dy, (hx, hy) = person(f, "#d0a83a", pants="#3e6a40", hair="#5a3a22", hairstyle="tails", short=3)
    c.fill(c.rect(9, 17, 15, 18), ramp("#3e6a40"), shade=False); c.pts([(10, 15 + dy), (14, 15 + dy)], "#3e6a40")
    arm(c, dy, "#d0a83a", y=15)
    c.outline(); return c
def _kai(f):   # old scavenger: hooded brown coat, grey beard, a big sack with a small lantern
    c, dy, (hx, hy) = person(f, "#6a5038", hair="#8a8a8a", hairstyle="none", hood="#5a4230")
    c.fill(c.ell(6, 14 + dy, 3.4, 4.4), ramp("#86704e")); c.flat(c.rect(5, 10 + dy, 7, 10 + dy), "#5a4a30")
    c.flat(c.rect(int(hx) - 1, int(hy) + 2, int(hx) + 3, int(hy) + 4), "#a0a0a4")
    arm(c, dy, "#6a5038"); c.fill(c.rect(17, 14 + dy, 19, 17 + dy), ramp("#d8c060"), shade=False); c.px(18, 13 + dy, "#3a3030")
    c.outline(); return c
def _clinic(f):   # clinic apprentice: white coat, round glasses, a satchel with a green cross
    c, dy, (hx, hy) = person(f, "#dfe3e6", pants="#3a4a5a", hair="#2a2a3a")
    c.flat(c.rect(11, 11 + dy, 13, 13 + dy), "#4a8a8a")
    c.pts([(int(hx) + 1, int(hy) - 1), (int(hx) + 3, int(hy) - 1), (int(hx) + 1, int(hy) + 1), (int(hx) + 3, int(hy) + 1)], "#5a6a7a")
    c.fill(c.rect(6, 14 + dy, 9, 17 + dy), ramp("#8a6a4a"), shade=False); c.pts([(7, 15 + dy), (8, 15 + dy), (7, 16 + dy)], "#5aa86a")
    arm(c, dy, "#dfe3e6")
    c.outline(); return c

# =====================================================================  CAT 麻糬 (16x12): a round cream loaf, tail flick + blink
def cat(f):
    c = C(16, 12); R = ramp("#efe6d6"); tw = [0, -1, 0, 1][f]
    c.fill(c.ell(7.5, 8, 6.2, 3.6), R)                       # body (loaf)
    c.fill(c.ell(11.5, 5.2, 3.4, 3.0), R)                    # head
    c.fill(c.poly([(9, 3), (10, 1), (11, 3)]), R, shade=False); c.fill(c.poly([(12, 3), (13, 1), (14, 3)]), R, shade=False)
    c.pts([(10, 3), (13, 3)], "#d89a9a"); c.pts([(5, 6), (6, 6), (7, 7)], R[3]); c.pts([(3, 9), (4, 10)], R[1])   # fur light / shadow                     # inner ears
    c.fill(c.thick([(2, 9), (0, 7 + tw), (1, 5 + tw)], 2), ramp("#d8c8b0"), shade=False)   # tail
    if f == 3: c.pts([(11, 5), (13, 5)], "#5a4a40")          # blink
    else: c.pts([(11, 5), (13, 5), (11, 4), (13, 4)], "#3a2e2a")
    c.px(12, 6, "#c87a7a")
    c.flat(c.rect(4, 10, 6, 10), R[1]); c.flat(c.rect(9, 10, 11, 10), R[1])   # tucked paws
    c.outline(); return c

# =====================================================================  PROPS
def lamp(f):   # the firefly lamp on a crooked wooden stake (12x22)
    c = C(12, 22)
    c.fill(c.rect(5, 6, 6, 21), ramp(WOOD), shade=False); c.flat(c.rect(5, 2, 9, 3), "#4a3020"); c.flat(c.rect(9, 3, 9, 5), "#5a5048")
    c.fill(c.rect(7, 6, 11, 14), [GLOW[0], GLOW[1], GLOW[1], GLOW[2]], shade=True, light=(-0.7, -0.4, 0.5))
    c.flat(c.rect(7, 5, 11, 5), "#3a3028"); c.flat(c.rect(7, 15, 11, 15), "#3a3028"); c.flat(c.rect(9, 6, 9, 14), "#4a4030")   # cage frame
    flies = [[(8, 8), (10, 11), (8, 13)], [(8, 9), (10, 10), (10, 13)], [(8, 10), (10, 8), (8, 12)], [(10, 9), (8, 11), (10, 12)]][f]
    c.pts(flies, "#ffffe8"); c.pts([(x + 1, y) for x, y in flies if x + 1 < 11 and x + 1 != 9], GLOW[3])   # two-pixel glints so they read
    c.pts([(3, 21), (4, 21), (7, 21), (8, 21)], MOSS)         # moss at the foot of the stake
    c.outline(); return c

def campfire(f):   # ring of mossy stones, crossed logs, flickering flame (20x18)
    c = C(20, 18)
    for (x, y) in [(2, 14), (6, 16), (11, 16), (15, 15), (17, 12), (1, 11)]:
        c.fill(c.ell(x + 1.5, y, 2.2, 1.6), ramp(STONE)); c.px(x + 1, y - 1, MOSS)
    c.fill(c.thick([(4, 14), (15, 11)], 2), ramp(WOOD)); c.fill(c.thick([(4, 11), (15, 14)], 2), ramp("#5a3a22"))
    sway = [0, 1, 0, -1][f]; h = [0, 1, 2, 1][f]
    c.fill(c.poly([(6, 13), (14, 13), (12 + sway, 6 - h), (10 + sway, 2 - h), (8 + sway, 7 - h)]), FIRE, light=(-0.2, -0.9, 0.4), noline=True)
    c.fill(c.poly([(8, 13), (12, 13), (11 + sway, 8 - h), (10 + sway, 6 - h), (9 + sway, 9 - h)]), [FIRE[2], FIRE[3], FIRE[3], FIRE[3]], shade=False, noline=True)
    c.pts([[(5, 4), (15, 6)], [(14, 3), (6, 7)], [(4, 6), (13, 2)], [(15, 4), (7, 3)]][f], "#ffc850")   # embers
    c.outline(); return c

def bench(f=0):   # a mossy log to sit on (24x10)
    c = C(24, 10); R = ramp(WOOD)
    c.fill(c.rect(2, 2, 21, 8), R); c.fill(c.ell(21.5, 5, 2.2, 3.4), ramp("#a07a4a"), shade=False); c.pts([(21, 4), (22, 5), (21, 6)], "#7a5432")
    for x in (5, 10, 15): c.flat(c.rect(x, 4, x + 2, 4), R[0])
    c.pts([(3, 2), (4, 2), (5, 2), (12, 2), (13, 2)], MOSS); c.pts([(4, 1), (12, 1)], mix(H(MOSS), H("#a8d860"), 0.3))
    c.outline(); return c

# =====================================================================  STORY ITEMS (16x16) - one per fragment + the ending
PAPER = "#e6dab8"
def paper(c, x0=3, y0=2, x1=12, y1=13, col=PAPER, fold=True, lines=3):
    c.fill(c.rect(x0, y0, x1, y1), ramp(col), light=(-0.6, -0.6, 0.5))
    if fold: c.pts([(x1, y0), (x1 - 1, y0), (x1, y0 + 1)], mix(H(col), H("#8a7a5a"), 0.5))
    for i in range(lines): c.flat(c.rect(x0 + 2, y0 + 3 + i * 3, x1 - 2 - (i % 2) * 2, y0 + 3 + i * 3), "#8a7a5a")
def frag(i):
    c = C(16, 16)
    if i == 0:   # notice-board note: pinned, a firefly-lamp doodle
        paper(c, lines=1); c.fill(c.ell(8, 2.5, 1.6, 1.6), ramp("#b04a3a"), shade=False)
        c.flat(c.rect(7, 7, 9, 10), "#b8c870"); c.flat(c.rect(7, 6, 9, 6), "#6a5a40"); c.px(8, 8, "#f4ffd0")
    elif i == 1:   # folded reply with a grinning face
        c.fill(c.poly([(2, 4), (13, 3), (14, 12), (3, 13)]), ramp(PAPER)); c.flat(c.thick([(2, 8), (14, 7)]), "#c8b890")
        c.pts([(6, 10), (9, 10)], "#4a3a2a"); c.pts([(6, 11), (7, 12), (8, 12), (9, 11)], "#4a3a2a")
    elif i == 2:   # wasteland list + the red prize
        paper(c, x1=10); c.fill(c.poly([(11, 9), (14, 9), (15, 11), (12.5, 15), (10, 11)]), ramp("#c83a3a")); c.px(12, 10, "#ffd0c0")
    elif i == 3:   # morning note slipped under the door: a little sun
        paper(c, y0=4, y1=13, lines=2); c.fill(c.ell(11, 4, 2.4, 2.4), ramp("#e8b848"), shade=False); c.pts([(11, 0), (14, 4), (8, 1)], "#e8b848")
    elif i == 4:   # ticket stub (two tickets), knight mask stamp
        c.fill(c.rect(1, 4, 14, 11), ramp("#7a5a9a")); c.pts([(1, 6), (1, 9), (14, 6), (14, 9)], (0, 0, 0)); c.a[[6, 9, 6, 9], [1, 1, 14, 14], 3] = 0
        c.flat(c.rect(5, 6, 8, 9), "#d8c8e8"); c.pts([(6, 7), (8, 7)], "#3a2a4a"); c.flat(c.rect(10, 5, 10, 10), "#5a3e78")
    elif i == 5:   # recipe: tomato + egg + an oil spot
        paper(c, lines=1); c.fill(c.ell(6, 9, 2.4, 2.2), ramp("#c84a3a")); c.px(6, 6, "#5a8a3a")
        c.fill(c.ell(10, 10, 2.2, 1.8), ramp("#f0ece0"), shade=False); c.px(10, 10, "#e8b848"); c.flat(c.rect(9, 4, 10, 4), "#c8b070")
    elif i == 6:   # paper folded into a fat cat
        c.fill(c.ell(8, 10, 6, 4), ramp(PAPER)); c.fill(c.poly([(4, 8), (5, 3), (7, 7)]), ramp(PAPER)); c.fill(c.poly([(9, 7), (11, 3), (12, 8)]), ramp(PAPER))
        c.pts([(6, 9), (10, 9)], "#4a3a2a"); c.px(8, 11, "#c87a7a"); c.flat(c.thick([(8, 5), (8, 13)]), mix(H(PAPER), H("#8a7a5a"), 0.4))
    elif i == 7:   # tiny folded note tied with a ribbon ("two more years")
        c.fill(c.rect(4, 5, 11, 11), ramp(PAPER)); c.flat(c.rect(4, 8, 11, 8), "#d87a9a"); c.flat(c.rect(7, 5, 8, 11), "#d87a9a")
        c.pts([(6, 3), (9, 3), (5, 4), (10, 4)], "#d87a9a")
    elif i == 8:   # clinic chart on a clipboard: a heart line
        c.fill(c.rect(3, 2, 12, 14), ramp("#8a6a4a")); c.fill(c.rect(4, 4, 11, 13), ramp("#ecebe4"), shade=False); c.flat(c.rect(6, 1, 9, 3), "#9aa0a8")
        c.pts([(4, 9), (5, 9), (6, 9), (7, 6), (8, 11), (9, 8), (10, 9), (11, 9)], "#c84a5a")
    elif i == 9:   # note left the night before: moon and stars
        paper(c, col="#c8c4d8", lines=2); c.fill(c.ell(10, 5, 2, 2), ramp("#f0e0a0"), shade=False); c.px(11, 4, "#c8c4d8"); c.pts([(5, 3), (7, 5)], "#f0e0a0")
    elif i == 10:   # the last letter: envelope sealed with a dried firefly wing
        c.fill(c.rect(1, 4, 14, 12), ramp("#e0d4b4")); c.flat(c.thick([(1, 4), (7, 9), (14, 4)]), "#a8987a")
        c.fill(c.ell(7.5, 9, 2, 1.6), ramp("#b8e090"), shade=False); c.px(7, 9, "#f4ffd0")
    elif i == 11:   # tailor's order + the glowing firefly dress
        paper(c, x1=8, lines=2); c.fill(c.poly([(11, 3), (13, 3), (15, 14), (9, 14)]), GLOW, light=(-0.5, -0.6, 0.5)); c.flat(c.rect(11, 5, 13, 5), "#e8f8c0")
    elif i == 12:   # the salty paper: a bowl and spilled salt
        paper(c, lines=2); c.fill(c.poly([(5, 10), (11, 10), (10, 13), (6, 13)]), ramp("#7a8a9a")); c.pts([(12, 12), (13, 11), (12, 10), (4, 12)], "#ffffff")
    c.outline(); return c

def main():
    save("story/xiaohe.png", [xiaohe(f) for f in range(2)])
    for k, fn in enumerate(VILLAGERS): save(f"story/villager_{k}.png", [fn(f) for f in range(2)])
    save("story/cat.png", [cat(f) for f in range(4)])
    save("story/lamp.png", [lamp(f) for f in range(4)])
    save("story/campfire.png", [campfire(f) for f in range(4)])
    save("story/bench.png", bench())
    for i in range(13): save(f"story/frag_{i}.png", frag(i))
    mp = os.path.join(OUT, "manifest.json")
    man = json.load(open(mp, encoding="utf-8")) if os.path.exists(mp) else {}
    man = {k: v for k, v in man.items() if not k.startswith("story/")}; man.update(MAN)
    json.dump(man, open(mp, "w", encoding="utf-8"), indent=1)
    # contact sheet (x6) for review
    from PIL import Image
    ims = [(k, Image.open(os.path.join(OUT, k))) for k in MAN]
    W = 6; tiles = []
    for k, im in ims:
        fw = MAN[k]["w"]; fr = im.crop((0, 0, fw, im.height)); tiles.append(fr.resize((fw * W, im.height * W), Image.NEAREST))
    cols = 8; cw = max(t.width for t in tiles) + 8; ch = max(t.height for t in tiles) + 8
    sheet = Image.new("RGBA", (cw * cols, ch * ((len(tiles) + cols - 1) // cols)), (35, 43, 36, 255))
    for n, t in enumerate(tiles): sheet.paste(t, ((n % cols) * cw + 4, (n // cols) * ch + 4), t)
    sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "story_sheet.png"))
    print("story sprites:", len(MAN))

if __name__ == "__main__":
    main()
