"""鈴蘭藥師 • 原生 48 px 手作動畫。執行 moon_lily.py [輸出目錄] [--preview]。"""
from pathlib import Path
import argparse
from PIL import Image, ImageColor

SIZE = 48
FRAMES = {'idle':4, 'walk':6, 'roll':4, 'hurt':2}
PALETTE = {
    # 墨線、植被、葉緣
    '#':'101027', 'k':'281936', 'g':'0e2636', 'G':'18504d',
    'j':'1c7060', 'J':'36905b', 'l':'72b845', 'L':'bad841', 'Y':'fbf77a',
    # 髮影、薄荷、露珠
    'q':'2a424e', 't':'3b646e', 'T':'659b94', 'm':'9ed6ac',
    'M':'c9f1c3', 'u':'efffd8', 'W':'fffdfc',
    # 臉頰與瞳孔
    'd':'2c1125', 'e':'8f3a29', 'E':'e57826', 'y':'ffce37',
    'a':'b4404e', 'p':'f39382', 's':'ffc6a4', 'S':'ffe1ba', 'r':'ff7873',
    # 奶油色襯裙、皮靴與金線
    'D':'885864', 'v':'cb9488', 'b':'f5d1ac', 'w':'fff1ce',
    'h':'522734', 'H':'844132', 'B':'b96538', 'o':'f39331',
    'O':'ffd764', 'F':'fffcb9',
    # 瓶中藥劑
    'i':'164365', 'I':'09767c', 'c':'10c9ac', 'C':'61ffcf', 'A':'c8ffec',
}
INK = {key:ImageColor.getrgb('#'+color)+(255,) for key,color in PALETTE.items()}


class Sprite:
    def __init__(self):
        self.grid = {}

    def put(self, x, y, rows):
        for dy, row in enumerate(rows.strip().splitlines()):
            for dx, key in enumerate(row):
                if key != '.':
                    self.grid[x+dx, y+dy] = key

    def render(self, turns):
        # 在最終輪廓描上一像素墨線，頭髮等內部交界用局部陰影。
        im = Image.new('RGBA', (SIZE, SIZE))
        for x,y in self.grid:
            assert 1 < x < SIZE-2 and 1 < y < SIZE-2, (x,y)
            for dx,dy in ((0,-1),(0,1),(-1,0),(1,0)):
                im.putpixel((x+dx,y+dy),INK['#'])
        for (x,y),color in self.grid.items():
            im.putpixel((x,y),INK[color])
        for _ in range(turns):
            im = im.transpose(Image.Transpose.ROTATE_270)
        return im


def head(a, x, y, mood, swing):
    def stamp(u,v,r):
        a.put(x+u,y+v,r)

    # 後髮向外捲，頭頂由葉帽覆蓋。
    stamp(12,8,"""
.......qqqqqqqqqqqq
....qttTTTTmmmmmTTTtq
...qtTTmmmmmMMmmmmTTtq
..qTTmmmMMmMMMMMMMMmmtq
.qTmmmMMmmmmmMMMmuMMmMtq
.qtmmmMmmTmmmMmMmmMmmMmTq
.qTmmmmmTTmMmmmmmTmmmMmmtq
qtTmmmTtTmmmmmTtqTmmmmmMtq
qTmmmTtTmmmTtqqqqqttmmmmtq
tTmMmtTmmTTtqqqqqqqTmmmmt
tmmMmtTmmTtqqqqqqqqTTmmTq
tmmMTtTmmTqqqqqqqqqtTmmTq
tTmMTtTmTttqqqqqqqqttmmmtq
qTmMmTtTmtqqqqqqqqqqtmMmtq
.qtmmTttTtqqqqqqqqqtmMTtq
..qtttqqqqqqqqqqqqqtttq
""")
    stamp(17,12,"""
......pppppppppp
....ppssssssssssp
...psssssssssssss
..psssSSSSSSSSSSS
..pssSSSSSSSSSSSS
.pssSSSSSSSSSSSSS
.ppssSSSSSSSSSSSS
.pspsSSSSSSSSSSSS
..ppssSSSSSSSSSSS
....psrrSSSSSSSrr
.....pssSSSSSSSSp
.......ppsssssp
.........kppk
""")
    # 髮束刻意避開眉眼，兩眼共用同一條水平視線。
    stamp(15,10,"""
...tmmmmmMmmmMMmMMm
..tmmMmuMMmmMmuMMmMt
.tTmMuMMmmmMtMMmTmMmT
.tmmMmmmMmMspTmTpsMmTt
tTmmmmmMmmpsTmTpssTmMt
tmTmmMMmTssTmTpssssTmt
ttTmmmmtssspTpsssssTmt
qTmmMMTpsssspssSSSsTmT
tmmMTTtsSSSSSSSSSSsTmT
TTtTmmtSSSSSSSSSSSsTmT
tqtTmmtsSSSSSSSSSSsmt
.qttTMtpsSSSSSSSSS
...qtTmtps
....qttTmt
""")
    if mood == 'hurt':
        stamp(21,16,"""
.dd.........d
...dd.....dd
..dd.......dd
.d..........d
""")
    elif mood == 'blink':
        stamp(21,17,"""
..dd......dd
.d..d....d..d
""")
    else:
        # 反光點內縮，遠看仍保有清楚的深色瞳心與金色下緣。
        for eye in (23,31):
            stamp(eye-1,15,"""
.dddd
WdWhd
Wdhed
WeEyo
.OyO.
""")
        stamp(21,16,"dd")
        stamp(34,16,"d")
    stamp(20,17,'t\nt\nt\nt\nmT\n.tmT')
    stamp(21,20,'psSSSSSSSSSSSs')
    stamp(21,21,'prrSSSSSSSSrrp')
    stamp(23,22,'ppssSSSSsp')
    stamp(25,23,'ppssssp')
    stamp(26,24,'kkkkk')
    stamp(27,20,'.a.\na.a' if mood=='hurt' else 'a.a\n.a.')
    # 雙側小辮以金色髮扣束起。
    stamp(14,23,"""
.kOOk
.qHot
""")
    stamp(13+swing,25,"""
.tmMt
tTmMt
qtTt
""")
    stamp(32,23,"""
.kOOk
.qHot
""")
    stamp(32+swing,25,"""
.TmMt
.tTmt
..qt
""")
    # 頂部圓葉的放射狀葉脈和右側翻邊。
    stamp(25,7,"""
gggggggggggg
ggggggggggggg
ggggggggggggg
.........ggg
""")
    stamp(8,3,"""
...........JJlll....LLL
.........JJGGlJJjjJlllYL
........jJGGGlGJJllJJIWIl
.......jjGGGGllJllJJJJAJLlll
.....JjjGGlGGGlLJJJJllLLYFFYl
....JjGGGGGlGlLlllLLYFgGGjJJJL
...jjGGGJjllLlljJIWIYg....GGJl
..jlJGGjlGGGGlJljAAFg......GJl
.JIjJLLg.....gJlLLYg.......GjL
jJWAyg........glYYg........glL
jJLLg..........ggg..........GY
YLgg
Ggg
GjG
GjG
.gg
""")
    # 金盞花和兩朵鈴蘭。
    stamp(10,4,"""
....kook
....oOOkoO
..koOyoOFO
..oFOBOook
..kookOogL
....GOokjY
...glgg.Lvww
..jLgg.kbwww
..LGg..vwwWwb
.gLgg..bkbbkv
.vwwk
kwwwb
bwwWwb
vkbvkv
""")


def cloak(a,x,y,swing):
    a.put(x+12,y+23,"""
...........ggggggg
........ggggGGGGGGgg
.......gGGGGGGjjjjjGg
......gGGGjGGgggggjjGg
.....gGjjGGGgkkkkkgjGg
....gGjjGGgggggggggjjGg
...gGjjGgggggggggggjjGg
..gGjjGgggggggggggggjjGg
..gGjGggggggggggggggjjGg
.gGjGgggggggggggggggjjGg
.gGJGgggggggggggggggjjGg
gGJGggggggggggggggggjjGg
gjGgggggggggggggggggjGg
""")
    a.put(x+8+swing,y+30,"""
.....gGj
....gGjG
...gjjGg
.gGjjGgg
jJjjGGgg
gOJGGggg
.gOOgggg
...gggg
""")


def boot(a,x,y,far):
    pixels = """
.ksspk
.kpspk
kBBHHHk
hHoHoH
hHHBHHk
hHBoBoHk
kkkkkkkk
"""
    if far:
        pixels = pixels.translate(str.maketrans('BOHs','HBhp'))
    a.put(x,y,pixels)


def costume(a,x,y,swing):
    # 奶油色荷葉邊和短裙，皮革斜揹帶。
    a.put(x+15,y+24,"""
......gggpkpkg
....gGgwwbvvwwg
...gGgGwwwbwvbHg
...gGgwvbvwvHBhw
....gGwOwwBHHhwg
....kgwvwBHHoOkg
....kHHHBHhHHHhk
...kgJljjGGglJOog
...gJlLljGgjlJoBg
..gJlLlJjgGjJjBOhg
..kJlLlJjgJjlJjGgk
.kbOLllJJgggJJlbvwk
.Dvwbbwwbbvwbbwbwk
..kDDkDDkkDDkDDkk
""")
    a.put(x+29,y+25,"""
jg
Jjgg
JjjGg
GLLOO
.kwwbk
.kbwbD
..kvoH
..ksspk
..kppk
""")
    # 左肩披風配金線及胸前月扣。
    a.put(x+13,y+24,"""
......kbwwbbwk
....kgwwwbwbbOo
...gjjObbwwgOgO
..gjjjjjgggkOOk
.gjjjjlljGg.gGg
gjjJjOlOjGg.gGg
gGjJjjOJGg..g
gOOjjjOJg
.kkOFOOg
""")
    a.put(x+16+swing,y+30,"""
..kkHHHHk
.kbOvOCbHk
kBBvDICIhk
kHHHOOHHhk
khhhOBhhk
khBBHHHhk
.kHHhhhk
..kkkkk
""")


def potion(a,x,y):
    # 持藥的左手與垂袖靠近腰側，讓出右方的武器位置。
    a.put(x+10,y+29,"""
....kbwwk
...kbwwbk
..kbwwbDk
.kOvbbDk
kpsBvDk
ksspkk
kppk
""")
    a.put(x+6,y+23,"""
...OBH
..HOFOH
..kiAik
.kiAWIik
kiWAIIIik
iWIIccccI
iAcCCCCcI
iCCcccCcI
.icCAACik
..iIIii
""")


def sprite(pose,i):
    moving = pose=='walk'
    rolling = pose=='roll'
    hurt = pose=='hurt'
    lean = (1 if moving else i-2 if hurt else 0)
    sway = ([-1,-1,0,1,1,0] if moving else [0,-1,1,0])[i]
    rise = ([0,-1,0,0,-1,0] if moving else [1,0] if hurt else [0,0,1,0])[i]
    mood = 'hurt' if hurt else 'blink' if rolling or (pose=='idle' and i==3) else 'idle'
    a = Sprite()
    if rolling:
        cloak(a,0,0,0)
        boot(a,16,32,False)
        boot(a,25,32,True)
        costume(a,0,-1,0)
        head(a,0,[4,5,6,5][i],mood,0)
        potion(a,[2,3,4,3][i],[0,0,1,0][i])
        return a.render(i)
    cloak(a,0,rise,sway)
    for leg in (1,0):
        phase = (i+leg*3)%6
        foot = [27,22,17,12,13,21][phase] if moving else 15+leg*10
        lift = [0,0,0,0,3,2][phase] if moving else 0
        if moving:
            # 支撐腳平移，後腳先提踵再向前落地。
            a.put(foot,34-lift,'..ksspk\n.kssspk')
        boot(a,foot,36-lift,leg)
    costume(a,0,rise,sway)
    head(a,lean,rise,mood,sway)
    potion(a,-sway if moving else 0,rise-1 if i==1 else rise)
    if hurt:
        a.put(39-i,9,"""
..Y
.O...
....Y
..OO.
""")
    return a.render(0)


def build(dest,preview):
    dest.mkdir(parents=True, exist_ok=True)
    proof = Image.new('RGB', (SIZE*6,SIZE*4),'#142334')
    for row,(pose,n) in enumerate(FRAMES.items()):
        sheet = Image.new('RGBA',(SIZE*n,SIZE))
        distinct = set()
        for i in range(n):
            frame = sprite(pose,i)
            distinct.add(frame.tobytes())
            sheet.paste(frame,(SIZE*i,0))
            proof.paste(frame,(SIZE*i,SIZE*row),frame)
            if pose!='roll':
                assert frame.getbbox()[3] == 44
        assert len(distinct)==n
        sheet.save(dest/f'skin_lily_{pose}.png',optimize=True)
    if preview:
        proof.resize((proof.width*5,proof.height*5),Image.Resampling.NEAREST).save(dest/'preview.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, nargs='?', default=Path(__file__).resolve().parent.parent/'claude'/'player')
    parser.add_argument('--preview', action='store_true')
    args = parser.parse_args()
    build(args.output,args.preview)
