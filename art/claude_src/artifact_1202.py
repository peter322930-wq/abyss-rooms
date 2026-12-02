# 12-02 神器•掃帚 weapon sprite (32x10, handle on the left = the hand side, like weapons/sword.png), added to the manifest.
# Run: python -I art/claude_src/artifact_1202.py   (from rogue_web/)
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "claude")
W, H = 32, 10
img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
px = img.load()

OUT_D = (46, 18, 24, 255)        # outline (dark red-brown)
WOOD = [(92, 50, 34, 255), (138, 82, 48, 255), (182, 120, 70, 255)]   # dark, mid, light (top-left light)
STRAW = [(150, 96, 34, 255), (214, 160, 60, 255), (246, 214, 120, 255)]
RED = [(150, 20, 30, 255), (230, 50, 50, 255)]   # artifact binding band

# handle: x 1..19, rows 4..5 (2 px thick) with outline rows 3 and 6
for x in range(1, 20):
    px[x, 3] = OUT_D; px[x, 6] = OUT_D
    px[x, 4] = WOOD[2] if x % 5 else WOOD[1]
    px[x, 5] = WOOD[1] if x % 7 else WOOD[0]
px[0, 4] = OUT_D; px[0, 5] = OUT_D
# grip wrap near the hand
for x in (3, 4):
    px[x, 4] = RED[0]; px[x, 5] = RED[0]

# red binding band where the straw starts
for y in range(2, 8):
    px[20, y] = RED[1] if y in (3, 4) else RED[0]
    px[21, y] = RED[0]
px[20, 1] = OUT_D; px[21, 1] = OUT_D; px[20, 8] = OUT_D; px[21, 8] = OUT_D

# straw head: flares from height 6 (at x=22) to full 10 (x>=26), bristle tips at the right
for x in range(22, 32):
    half = min(5, 3 + (x - 22) // 2)
    top, bot = 5 - half, 4 + half
    top = max(0, top); bot = min(H - 1, bot)
    for y in range(top, bot + 1):
        if y == top or y == bot or x == 31:
            px[x, y] = OUT_D; continue
        stripe = (y + x // 3) % 3
        c = STRAW[2] if y <= top + 1 else STRAW[1] if stripe else STRAW[0]
        if y >= bot - 1: c = STRAW[0]
        px[x, y] = c
# ragged bristle ends
for y in (1, 4, 7):
    px[31, y] = (0, 0, 0, 0)
    px[30, y] = OUT_D

dst = os.path.join(OUT, "weapons", "broom.png")
img.save(dst)
img.resize((W * 8, H * 8), Image.NEAREST).save(os.path.join(HERE, "artifact_1202_preview.png"))
man_p = os.path.join(OUT, "manifest.json")
man = json.load(open(man_p, encoding="utf-8"))
man["weapons/broom.png"] = {"w": W, "h": H, "frames": 1}
json.dump(man, open(man_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("saved", dst)
