"""12-06〈下一份宣告〉的像素圖：羅雯、小克（24x24，2 格呼吸動畫）＋紙條圖示 frag_100～111（16x16）。
python -I tools/make_story2_art.py  → art/claude/story/，並把它們加進 manifest.json（之後跑 build_atlas.py）"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art", "claude", "story")

def grid(rows, pal):
    h, w = len(rows), max(len(r) for r in rows)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != "." and ch != " ":
                c = pal[ch]
                im.putpixel((x, y), tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    return im

def person(rows, pal, name):
    f1 = grid(rows, pal)
    # 第二格：頭和身體往下 1 格（呼吸），腳不動
    f2 = Image.new("RGBA", f1.size, (0, 0, 0, 0))
    body = f1.crop((0, 0, 24, 20)); feet = f1.crop((0, 20, 24, 24))
    f2.paste(body, (0, 1), body); f2.paste(feet, (0, 20), feet)
    sheet = Image.new("RGBA", (48, 24), (0, 0, 0, 0)); sheet.paste(f1, (0, 0)); sheet.paste(f2, (24, 0))
    sheet.save(os.path.join(OUT, name + ".png"))

# 羅雯：紅棕色頭髮綁髻、額頭上推著黃銅護目鏡、米色襯衫、皮圍裙、手裡捲著藍色設計圖
ROWEN = [
    "........................",
    "..........kkk...........",
    ".........kRRRk..........",
    ".......kkRRrRRkk........",
    "......kRRrrrrrRRk.......",
    "......kRgGgkgGgRk.......",
    "......kRgwgkgwgRk.......",
    "......kRsssssssRk.......",
    "......kRsesssesRk.......",
    ".......ksssmsssk........",
    "........kssssk..........",
    ".......kcckkcck.........",
    "......kcccaacccbbk......",
    "......kcakaaakcbBbk.....",
    "......kscaaaaacbBbk.....",
    "......ksaaapaaskbk......",
    ".......kaaaaaaak........",
    ".......kaaaaaaak........",
    ".......kAaaaaaAk........",
    ".......kkAAkAAkk........",
    "........kdk.kdk.........",
    "........kdk.kdk.........",
    ".......kDDk.kDDk........",
    "........................",
]
RP = {"k": "#1a1014", "R": "#8a3a26", "r": "#b4553a", "g": "#7a5a20", "G": "#d8a440", "w": "#9ae0e8",
      "s": "#f0c8a0", "e": "#2a1a1a", "m": "#b46a5a", "c": "#e8dcc0", "a": "#7a4a2a", "A": "#5a3418",
      "p": "#c8a050", "b": "#3a6ab0", "B": "#8ac0ff", "d": "#3a3040", "D": "#241c26"}

# 小克：黃銅智械，圓頭、青色發光眼、天線、鉚釘、胸口小齒輪、背後發條鑰匙
KE = [
    "...........y............",
    "...........Y............",
    "........kkkkkkk.........",
    ".......kOooooOOk........",
    "......kOoHHoooOOk.......",
    "......kOooooooOOk.......",
    "......kokkkkkkkok.......",
    "......kokCckCckok.......",
    "......kokkkkkkkok.......",
    ".......kOoooooOk........",
    "........kkddkkk.........",
    ".......kOoooooOkkk......",
    "......kOoHrooroOKKk.....",
    "......kookYyYkookKk.....",
    "......kdokyCykodkk......",
    "......kd.kYyYk.dk.......",
    ".......kOoooooOk........",
    ".......kooroorook.......",
    "........kOoooOk.........",
    "........kdk.kdk.........",
    "........kdk.kdk.........",
    "........kOk.kOk.........",
    ".......kOOk.kOOk........",
    "........................",
]
KP = {"k": "#1c1410", "O": "#8a5a1c", "o": "#c8902c", "H": "#ffe08a", "C": "#5af0ff", "c": "#1a8aa0",
      "d": "#4a3a2a", "r": "#6a4414", "y": "#ffe08a", "Y": "#b07a20", "K": "#d8b060"}

def frag(i, kind):
    P = {"k": "#2a1e14", "p": "#e8dcb8", "P": "#c8b890", "l": "#8a7a5a", "r": "#c83a3a", "R": "#ff6a5a",
         "s": "#6a6a78", "S": "#9a9aa8", "b": "#d8a440", "B": "#8a5a1c", "i": "#3a3a48", "I": "#5a5a6a", "c": "#5af0ff", "g": "#2a5aa0"}
    T = {
        "decree": ["....kkkkkkkk....", "...kppppppppk...", "...kpllllllpk...", "...kppppppppk...", "...kpllllllpk...", "...kpllllppPk...",
                   "...kppppppppk...", "...kplllllPpk...", "...kppppppppk...", "...kpllllppPk...", "...kpppprRppk...", "...kppprRRrpk...",
                   "...kPpppprrpk...", "...kPPPPPPPPk...", "....kkkkkkkk....", "................"],
        "stone": ["................", "....kkkkkkkk....", "...kSSSSSSSSk...", "..kSsSSSSSSsSk..", "..kSSccSSccSSk..", "..kSSccSSccSSk..",
                  "..kSSSSSSSSSSk..", "..kSsSSSSSSsSk..", "..kSSSSSSSSSSk..", "..kSSSSSSSSSSk..", "..ksSSSSSSSSsk..", "..kssssssssssk..",
                  "...kkkkkkkkkk...", "................", "................", "................"],
        "book": ["................", "...kkkkkkkkkk...", "..kBBBBBBBBBBk..", "..kBppppppppBk..", "..kBpllllllpBk..", "..kBppppppppBk..",
                 "..kBpllllllpBk..", "..kBppppppppBk..", "..kBplllllppBk..", "..kBppppppppBk..", "..kBppbbbpppBk..", "..kBppbbbpppBk..",
                 "..kBBBBBBBBBBk..", "...kkkkkkkkkk...", "................", "................"],
        "stamp": ["................", "...kkkkkkkkkk...", "...kppppppppk...", "...kpllllllpk...", "...kppppppppk...", "...kplllpllpk...",
                  "...kppppppppk...", "...kpllllllpk...", "...kppppppppk...", "...kpppgggppk...", "...kppgpppgpk...", "...kppgpppgpk...",
                  "...kpppgggppk...", "...kkkkkkkkkk...", "................", "................"],
        "brass": ["................", "...kkkkkkkkkk...", "...kppppppppk...", "...kpbbbbbbpk...", "...kppppppppk...", "...kpbbbbbppk...",
                  "...kppppppppk...", "...kpbbbbbbpk...", "...kppppppppk...", "...kpbbbbppPk...", "...kpppppBBPk...", "...kpppppBBPk...",
                  "...kPPPPPPPPk...", "...kkkkkkkkkk...", "................", "................"],
        "letter": ["................", "................", "..kkkkkkkkkkkk..", "..kPppppppppPk..", "..kpPppppppPpk..", "..kppPppppPppk..",
                   "..kpppPrrPpppk..", "..kppppRRppppk..", "..kppppppppppk..", "..kpllllpppppk..", "..kppppppppppk..", "..kkkkkkkkkkkk..",
                   "................", "................", "................", "................"],
        "iron": ["................", "................", "................", "..kkkkkkkkkkkk..", ".kIIIIIIIIIIIIk.", ".kIiIiIIIiIiIIk.",
                 ".kIIIIIIIIIIIIk.", ".kkkkIIIIIIkkkk.", "....kIIIIIIk....", "....kIiIIiIk....", "...kIIIIIIIIk...", "..kiiiiiiiiiik..",
                 "..kkkkkkkkkkkk..", "................", "................", "................"],
        "news": ["................", "..kkkkkkkkkkkk..", "..kPPPPPPPPPPk..", "..kPllllllllPk..", "..kPPPPPPPPPPk..", "..kPllPPllllPk..",
                 "..kPllPPPPPPPk..", "..kPPPPPllllPk..", "..kPllllPPPPPk..", "..kPPPPPPrrrPk..", "..kPllllrPPPrk..", "..kPPPPPPrrrPk..",
                 "..kkkkkkkkkkkk..", "................", "................", "................"],
        "invoice": ["................", "....kkkkkkkk....", "....kppppppk....", "....kpllllpk....", "....kppppppk....", "....kplpllpk....",
                    "....kppppppk....", "....kplllppk....", "....kppppppk....", "....kpRRRRpk....", "....kpRppRpk....", "....kpRRRRpk....",
                    "....kppppppk....", "....kpkpkpkk....", "................", "................"],
        "crumple": ["................", "................", "....kkk..kkk....", "...kpppkkpPPk...", "..kpPppppPpppk..", "..kpprrrrrrppk..",
                    "..kPpppppppPpk..", "...kpprrrrrPk...", "..kppppppppppk..", "..kpPlllllpPpk..", "...kppppppPPk...", "....kkpPkpkk....",
                    "......kk.k......", "................", "................", "................"],
        "final": ["................", "...kkkkkkkkkk...", "...kppppppppk...", "...kpllllllpk...", "...kppppppppk...", "...kpllllllpk...",
                  "...kppppppppk...", "...kplllbbbpk...", "...kpppbBBbpk...", "...kpppbBBbpk...", "...kppppbbppk...", "...kpppppcppk...",
                  "...kppppppppk...", "...kkkkkkkkkk...", "................", "................"],
    }
    grid(T[kind], P).save(os.path.join(OUT, "frag_%d.png" % i))

KINDS = {100: "decree", 101: "stone", 102: "book", 103: "stamp", 104: "decree", 105: "brass", 106: "letter",
         107: "iron", 108: "news", 109: "invoice", 110: "crumple", 111: "final"}

if __name__ == "__main__":
    person(ROWEN, RP, "rowen")
    person(KE, KP, "ke")
    for i, k in KINDS.items():
        frag(i, k)
    mp = os.path.join(ROOT, "art", "claude", "manifest.json")
    man = json.load(open(mp, encoding="utf-8"))
    for n in ("rowen", "ke"):
        man["story/%s.png" % n] = {"w": 24, "h": 24, "frames": 2}
    for i in KINDS:
        man["story/frag_%d.png" % i] = {"w": 16, "h": 16, "frames": 1}
    json.dump(man, open(mp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ok")
