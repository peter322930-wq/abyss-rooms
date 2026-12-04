import sys, os, glob
sys.path.insert(0, r"C:\AI\_tools_py\fonttools")
from fontTools import subset
from fontTools.ttLib import TTFont
files = ["game.js", "data.js", "lore.js", "achieve.js", "skins.js", "gen.js", "net.js", "i18n.js", "index.html", "credits.html", "lang/en.js"] + glob.glob("community/*.html") + glob.glob("community/*.js")
chars = set()
for f in files:
    chars |= set(open(f, encoding="utf-8").read())
for a, b in ((0x20, 0x7E), (0xA0, 0xFF), (0x2000, 0x206F), (0x2190, 0x21FF), (0x2500, 0x25FF), (0x3000, 0x303F), (0xFF00, 0xFFEF)):
    chars |= {chr(c) for c in range(a, b + 1)}
full = TTFont("vendor/Cubic_11.woff2")
cmap = full.getBestCmap()
keep = sorted(c for c in chars if ord(c) in cmap)
print("chars wanted", len(chars), "in font", len(keep), "font total glyphs", len(cmap))
opt = subset.Options(); opt.flavor = "woff2"; opt.layout_features = ["*"]; opt.name_IDs = ["*"]; opt.notdef_outline = True
font = TTFont("vendor/Cubic_11.woff2")
sub = subset.Subsetter(opt); sub.populate(unicodes=[ord(c) for c in keep]); sub.subset(font)
font.flavor = "woff2"; font.save("vendor/Cubic_11_sub.woff2")
print("full KB", os.path.getsize("vendor/Cubic_11.woff2") // 1024, "-> subset KB", os.path.getsize("vendor/Cubic_11_sub.woff2") // 1024)
