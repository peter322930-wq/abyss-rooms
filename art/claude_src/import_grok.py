"""Import Grok delivery (art/grok_raw/abyss_pixel_v2_sprites.zip) into art/v2 and validate.
Usage: python -I -X utf8 import_grok.py <rogue_web dir>
"""
import sys, os, json, zipfile, shutil
from PIL import Image

root = sys.argv[1]
raw = os.path.join(root, 'art', 'grok_raw')
out = os.path.join(root, 'art', 'v2')
ref = json.load(open(os.path.join(root, 'art', 'claude', 'manifest.json'), encoding='utf8'))
gm = json.load(open(os.path.join(raw, 'manifest.json'), encoding='utf8'))

if os.path.exists(out):
    shutil.rmtree(out)
os.makedirs(out)
with zipfile.ZipFile(os.path.join(raw, 'abyss_pixel_v2_sprites.zip')) as z:
    for n in z.namelist():
        if n.endswith('/') or not n.lower().endswith('.png'):
            continue
        parts = n.replace('\\', '/').split('/')
        if '..' in parts or n.startswith('/'):
            print('SKIP unsafe', n); continue
        # strip a possible top-level wrapper folder
        while parts and parts[0] not in ('tiles', 'player', 'weapons', 'enemies', 'bosses', 'items', 'relics', 'fx', 'ui'):
            parts = parts[1:]
        if not parts:
            print('SKIP', n); continue
        rel = '/'.join(parts)
        dst = os.path.join(out, *parts)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with z.open(n) as f, open(dst, 'wb') as g:
            g.write(f.read())

ALLOW_SEMI = ('wisp', 'firewisp', 's2_ice', 'portal')
man = {}
problems = []
for rel, info in gm.items():
    p = os.path.join(out, *rel.split('/'))
    if not os.path.exists(p):
        problems.append('missing file for manifest entry ' + rel); continue
    im = Image.open(p).convert('RGBA')
    W, H = im.size
    fr = int(info.get('frames', 1))
    w = int(info.get('w', W // fr)); h = int(info.get('h', H))
    if w * fr != W or h != H:
        problems.append(f'{rel}: size {W}x{H} != {w}x{h}x{fr}')
    base = os.path.basename(rel)[:-4]
    semi = sum(1 for a in im.getchannel('A').getdata() if 0 < a < 255)
    if semi and base not in ALLOW_SEMI:
        problems.append(f'{rel}: {semi} semi-transparent px')
    man[rel] = {'w': w, 'h': h, 'frames': fr}
    if rel in ref and (ref[rel]['w'], ref[rel]['h'], ref[rel]['frames']) != (w, h, fr):
        problems.append(f'{rel}: differs from claude set {ref[rel]} vs {(w,h,fr)}')
missing = sorted(set(ref) - set(man))
extra = sorted(set(man) - set(ref))
json.dump(man, open(os.path.join(out, 'manifest.json'), 'w', encoding='utf8'), indent=1)
print('imported', len(man))
print('missing vs claude set:', missing)
print('extra vs claude set:', extra)
print('problems:', len(problems))
for p in problems: print('  ', p)
