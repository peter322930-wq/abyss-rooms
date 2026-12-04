# 12-04 手機「加到主畫面」的圖示：深色底＋紫色深淵漩渦＋主角像素圖（最近鄰放大），輸出 icons/icon-512.png、icon-192.png、apple-touch-icon.png（180）
# Run: python -I art/claude_src/app_icon_1204.py   (from rogue_web/)
import math, os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
OUT = os.path.join(ROOT, "icons"); os.makedirs(OUT, exist_ok=True)
S = 512
img = Image.new("RGBA", (S, S), (11, 12, 20, 255)); d = ImageDraw.Draw(img)
# 深淵漩渦：一圈一圈的同心圓（外暗內亮），像傳送門
for i in range(26, 0, -1):
    r = i * 8.2; k = i / 26
    c = (int(40 + 90 * (1 - k)), int(20 + 40 * (1 - k)), int(70 + 150 * (1 - k)), 255)
    d.ellipse([S / 2 - r, S / 2 - r * 1.08 + 18, S / 2 + r, S / 2 + r * 1.08 + 18], fill=c)
# 像素外框（石牆感）
for t in range(0, S, 32):
    for (x, y) in ((t, 0), (t, S - 32), (0, t), (S - 32, t)):
        d.rectangle([x + 2, y + 2, x + 29, y + 29], fill=(34, 44, 40, 255), outline=(20, 26, 24, 255), width=3)
# 主角（player_idle 第一格）
sp = Image.open(os.path.join(ROOT, "art", "claude", "player", "player_idle.png")).convert("RGBA")
fw = sp.height if sp.width >= sp.height else sp.width
fr = sp.crop((0, 0, fw, sp.height)); bb = fr.getbbox(); fr = fr.crop(bb)
scale = int(260 / max(fr.size)); fr = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
img.alpha_composite(fr, ((S - fr.width) // 2, (S - fr.height) // 2 + 30))
img.save(os.path.join(OUT, "icon-512.png"))
img.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, "icon-192.png"))
img.convert("RGB").resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, "apple-touch-icon.png"))
print("ok", fr.size)
