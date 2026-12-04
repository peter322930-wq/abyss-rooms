"""12-04 載入加速：把 art/claude/manifest.json 列的小圖（200 多張）拼成幾張大圖（atlas_0.png…），
遊戲只要下載幾個檔案，再在瀏覽器裡切回一張一張（00_setup.js）。沒拼進來或圖改過的會自動照舊單張載入，不會壞。
美術有改就重跑：python -I tools/build_atlas.py   （tools/test_all.js 會檢查 atlas 是不是最新的）"""
import hashlib, json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art", "claude")
SHEET_W, SHEET_H, PAD = 1024, 1024, 1

man = json.load(open(os.path.join(ART, "manifest.json"), encoding="utf-8"))
items = []
for p in man:
    f = os.path.join(ART, p)
    if not os.path.exists(f):
        continue
    raw = open(f, "rb").read()
    im = Image.open(f).convert("RGBA")
    items.append((p, im, hashlib.sha1(raw).hexdigest()[:12]))
items.sort(key=lambda x: (-x[1].height, -x[1].width))   # 高的先放，貨架式排列

sheets, out, x, y, row_h = [], {}, 0, 0, 0
cur = None
for p, im, h in items:
    w, hh = im.width, im.height
    if w > SHEET_W or hh > SHEET_H:
        continue   # 太大的照舊單張載
    if cur is None or x + w > SHEET_W:
        x, y, row_h = 0, y + row_h + PAD if cur is not None else 0, 0
    if cur is None or y + hh > SHEET_H:
        cur = Image.new("RGBA", (SHEET_W, SHEET_H), (0, 0, 0, 0)); sheets.append(cur); x = y = row_h = 0
    cur.paste(im, (x, y))
    out[p] = [len(sheets) - 1, x, y, w, hh, h]
    x += w + PAD; row_h = max(row_h, hh)

names = []
for i, s in enumerate(sheets):
    bb = s.getbbox() or (0, 0, 1, 1)
    s = s.crop((0, 0, SHEET_W, bb[3]))   # 切掉下面空白
    n = f"atlas_{i}.png"
    s.save(os.path.join(ART, n), optimize=True)
    names.append(n)
ver = hashlib.sha1(json.dumps(out, sort_keys=True).encode()).hexdigest()[:10]
json.dump({"v": ver, "sheets": names, "map": out}, open(os.path.join(ART, "atlas.json"), "w", encoding="utf-8"), separators=(",", ":"))
tot = sum(os.path.getsize(os.path.join(ART, n)) for n in names)
print(f"{len(out)}/{len(man)} sprites -> {len(names)} sheets ({tot // 1024} KB), atlas v{ver}")
