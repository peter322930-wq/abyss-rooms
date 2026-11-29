# Score every sprite (frame 0, upscaled x8) with the pixel-art-studio quality_check.py; prints the worst ones.
import json, os, subprocess, sys, tempfile
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), sys.argv[1] if len(sys.argv) > 1 else "claude")
QC = os.path.expanduser(r"~\.claude\skills\pixel-art-studio\scripts\quality_check.py")
man = json.load(open(os.path.join(ROOT, "manifest.json")))
tmp = tempfile.mkdtemp(); rows = []
for p, info in man.items():
    im = Image.open(os.path.join(ROOT, p)).convert("RGBA").crop((0, 0, info["w"], info["h"]))
    t = os.path.join(tmp, p.replace("/", "_")); im.resize((im.width * 8, im.height * 8), Image.NEAREST).save(t)
    r = subprocess.run([sys.executable, "-I", QC, t], capture_output=True, text=True)
    try:
        o = json.loads(r.stdout); s = o["summary"]
        rows.append((s["score"], p, "; ".join((i if isinstance(i, str) else i.get("type", str(i))) for i in s.get("issues", []) + s.get("warnings", []))))
    except Exception as e:
        rows.append((-1, p, (r.stderr or str(e)).strip().splitlines()[-1][:120]))
rows.sort()
print("avg %.1f  min %d  n=%d" % (sum(r[0] for r in rows) / len(rows), rows[0][0], len(rows)))
for s, p, i in rows[: int(sys.argv[2]) if len(sys.argv) > 2 else 20]: print(s, p, i[:160])
