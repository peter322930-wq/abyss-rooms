"""朱燈狐巫 • 原生 48×48 像素動畫。使用 Pillow，不需其他美術素材。
python -I art/claude_src/moon_foxfire.py [輸出目錄] [--preview]
"""
from pathlib import Path
import argparse
from PIL import Image, ImageDraw, ImageColor

# 冷色外框、櫻桃色髮絲、琥珀與朱紅。每一層都在整點網格手工配置。
PAL = {
    '#':'100d20', 'k':'211026', 'd':'381932', 'h':'59243d', 'H':'7e334c',
    'm':'ad4056', 'M':'ed6471', 'u':'8642a0', 'v':'c779c2',
    'i':'953346', 'b':'d87973', 'p':'ffb49b', 's':'ffe2c0',
    'P':'ff757a', 'E':'760e22', 'R':'ac142b', 'r':'de2430',
    'a':'ff4f35', 'o':'fc762a', 'l':'ff9c33', 'y':'ffd452',
    'Y':'fff6a4','w':'fff2db', 'W':'ffffff', 'B':'ecbfae', 'D':'b57783',
    'G':'207e70','g':'5ac785','n':'adf7b0','A':'78332f', 'O':'b94a1f',
    'f':'393355', 'F':'665380','L':'b98a65'
}
INK={p:ImageColor.getrgb('#'+c)+(255,) for p,c in PAL.items()}
SIDE=48

class Layer:
    def __init__(self):
        self.im=Image.new('RGBA',(SIDE,SIDE))
        self.draw=ImageDraw.Draw(self.im)
    def stamp(self,x,y,rows):
        for j,row in enumerate(rows.strip().splitlines()):
            for i,c in enumerate(row):
                if c not in ' .':
                    self.draw.point((x+i,y+j),INK[c])
    def line(self,c,*points):
        self.draw.line(points,fill=INK[c])
    def poly(self,c,*points):
        self.draw.polygon(points,fill=INK[c])
    def rect(self,c,x,y,w,h):
        self.draw.rectangle((x,y,x+w-1,y+h-1),fill=INK[c])
    def oval(self,c,x,y,w,h):
        self.draw.ellipse((x,y,x+w-1,y+h-1),fill=INK[c])
    def add(self,other,x=0,y=0,edge=True):
        if edge:
            mask=other.im.getchannel('A')
            for a,b in ((1,0),(-1,0),(0,-1),(0,1)):
                self.im.paste(INK['#'],(x+a,y+b,x+a+SIDE,y+b+SIDE),mask)
        self.im.alpha_composite(other.im,(x,y))

def tail(sway):
    t=Layer()
    # 尾尖先擺動，尾根固定在腰帶。
    for y,row in enumerate("""
...BBWw
..BwwW
.BwwWw
.BwWww
BwWwwwB..Maa
BwWwwwwWWbaaoaa
BwwwwwwBooooooaar
DBwwwwBoooaaaaaarrR
.DBwBwwwooaaaaarrRrr
.BBwwBboaaaarrRRRrRR
..DDBoaarrrrRRRREER
...BaooarrRRREEERR
....barooaaarrrR
.....iirrrrRRR
.......iirRR
.........EE
""".strip().splitlines()):
        for x,color in enumerate(row):
            if color!='.':
                dy=round((17-x)*sway/17)
                t.stamp(2+x,22+y+dy,color)
    return t

def pony(sway):
    t=Layer()
    t.stamp(5,5,"""
....uuvud
..uhhdddhhd
.uhdk...khdh
.hh..kdhHHhHh
..hddHHhhhdhh
.udHMhhddkhhdk
vhHmmhhdkkhdd
uHhdddkdkhdd
hhddkdkdhhkd
hddkkddhhkkh
ddk.dhhhdkk
dk.dhHhdkdd
k.dhHhdkdd
""")
    t.stamp(6,16,"""
...hHhhddd
..hHhhdddk
.uhhhddkk
.uhhddkk
dHhddkk
dhhddk
hhhddk
""")
    t.stamp(5+sway,20,"""
ddddk
hdddk..d
.hhhdkkd
.dhhhhh
..ddhhd
...hdd
..dh
""")
    return t

def ears(twitch):
    t=Layer()
    t.stamp(14-twitch,3+twitch,"""
.uv
.uhh
.uhdr
.dhpir
.hpsboR
.hssppaR
.rspwwpaR
.rpwwWsbaR
.RpBwwwwbr
..EbBBbbR
""")
    t.stamp(27+twitch,3+twitch,"""
.......mu
......hhu
.....rhdh
....arhpH
...arhssH
..orbpwwm
.aabssBwa
.arbpssBR
..aRBwBBR
....rBpR
""")
    return t

def head(mood,twitch,sway):
    # 額髮壓住眼尾，亮點及眼底保留一像素的高光。
    t=Layer()
    t.add(ears(twitch),edge=False)
    t.oval('d',12,7,25,17)
    t.oval('p',16,10,20,15)
    t.oval('s',18,12,17,13)
    t.line('p',18,21,20,23,23,24,29,24)
    t.line('s',24,24,29,24)

    # 兩鬢與後髮
    t.stamp(12,11,"""
.hHHhhhd
uhhhhdhd
hhddhdhd
hhdddhhd
dhdhhhd
khhddd
dHhdhd
kdhhhd
.kdhhhd
..dhhhhd
..dddhhhd
...hdddddd
...hHdd
...hHhd
....hHhd
.....hhd
......dd
""")
    t.stamp(33,10,"""
Mmh
hMMm
hhMmm
dhhHm
.hhhm
.hdhmh
..dhmh
..dhh
..hHh
.dhhd
dhhd
.hhd
.hhd
.hhh
.hHd
.dd
.d
""")
    t.stamp(14,6,"""
.........uuhhd
......uhhhhdddhm
....uhhhHHhhddhhhM
...uhhHHHhhddhhhhmM
..uhhHMhhhdhhhhhhhmM
.hhHMMmhhhdhhhmmMmhh
hhHmhMhhhdhMhMhhhdhh
hHhhhhhhhdhhhhhhdphhh
hhhhhhhhdphhhhhhdphhh
hhddhhhdpphhhdhdp..hh
dddhhhd...hhdhd....hh
hdhhhd....hdhd......h
ddhhd.....dhd
.hdd.....dd
.dd
""")
    t.stamp(22,14,"""
.h..hh
..ddhh
....dh
""")
    t.stamp(17,19,"""
hp..............pb
hPp.............PP
.hpPp...........ps
..bpp...........p
""")
    if mood=='squeeze':
        t.stamp(20,16,"""
kk............k
..kk........kk
...kk......kk
..kk........kk
kk............k
""")
        t.stamp(26,22,"""
.ii
iRRi
iaai
.ii
""")
    elif mood=='smile':
        t.stamp(19,17,"""
..kkk.......kkk
kkkkkk.....kkkkk
kk............kk
""")
        t.stamp(26,22,"""
i..i
.ii
""")
    else:
        t.stamp(18,16,"""
khkhhp
.kkkkkk
.WAWkkp
.sWoEOs
.sWoyl
...lYp
""")
        t.stamp(30,15,"""
..hhk
.kkkkk
.WkWk
sWoEA
sWoll
.sYyp
""")
        if mood=='wince':
            t.rect('s',19,17,6,5)
            t.line('s',20,16,22,16)
            t.line('k',19,19,21,18,23,18,24,19)
        t.stamp(26,21,"""
i..i
.ii
""")
    t.stamp(19,21,"""
PPp..........PP
""")
    # 山茶花、紅白結繩和一對金鈴
    t.stamp(8,11,"""
..rWWr
.Wr..rr
rr...w
Ww..wR
.rwRr
..wr
""")
    t.stamp(10,8,"""
...rra
.aarar..gG
.rrrRrrGg
.rRyYarR
..ryyrRR
.ErRrR
..RRR
""")
    t.stamp(11,14,"""
.r..W
.R.Rw
.y..R
yYl.y
loOYYl
.OkylO
..R.O
""")
    t.stamp(11+sway,20,"""
.Rw
RrwR
RrWr
RrWra
E..rR
...R
""")
    return t

def robe(kick):
    t=Layer()
    # 交領、朱袴、腰間的翡翠珠
    t.poly('R',18,31,23,25,29,25,32,32,30,34,16,34)
    t.stamp(18,23,"""
....bippb
..BDwBBpwDB
.BWwrBwrrwBw
rBWWwrrwwWwRr
BDwwwrwwwwBBB
.DBwwwwwwBB.
..EkdkkdkkE
..loylyolyl
..dyoyyGyyo
.dEErkygnrrE
.BErRkGgkrErR
.wrRrklokrEraB
wERRrkyykRrRrb
""")
    t.stamp(16+kick,32,"""
...wRrRrEkGgkrERrb
..BwErRrkryokrErarB
.BwrRrRrRkyokRRrrRb
wBrroyrRRryRrRylrEr
BEERERrrRErrrREEEED
""")
    t.stamp(19,26,"""
rR
ayr
.R
""")
    return t

def sleeve(far):
    t=Layer()
    if far:
        t.stamp(29,26,"""
.rr
rayrw
.RbwwR
.ywwwrBpsp
.oBwwrWBpb
..BwwrWD
..DwwrwD
...Bwrw
...DrwD
....EE
""")
    else:
        t.stamp(14,26,"""
.....RrR
....rwRyl
...rBwBr
..BwwWB
.BwWWwB
wrwwwB
rrrwBB
kERrwD
pspED
pbBwr
..BDr
..Br
..r
""")
    return t

def lantern(sway):
    t=Layer()
    t.stamp(13+sway,30,"""
..y.
.kok
.yoy
RrarR
rayar
ryYor
.olk
..r
..r
""")
    return t

def foot(lift):
    t=Layer()
    t.stamp(19,34,"""
.kkd
.ddd
.fdk
drrr
RyloE
hFhkr
khfddk
rrRRRE
""")
    if lift:
        t.im=t.im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        return t, -4
    return t,0

def make_frame(action,index):
    t=Layer()
    running=action=='walk'
    hurt=action=='hurt'
    rolling=action=='roll'
    i=index
    sway=([0,1,1,0,-1,-1] if running else [0,1] if hurt else [0,1,0,-1])[i]
    bounce=([0,-1,-2,0,-1,-2] if running else [1,0] if hurt else [0,0,1,0])[i]
    lean=([1,1,2,1,1,2] if running else [-2,-1] if hurt else [0,0,0,0])[i]
    twitch=int((action=='idle' and i==2) or (running and i in (2,5)) or hurt)
    mood='smile' if (action=='idle' and i==3) else ('squeeze' if i==0 else 'wince') if hurt else 'look'
    if rolling:
        # 團身時把袖、袴和腿收在胸腹，尾尖掃過翻滾外緣。
        t.add(tail(sway),1,-1)
        t.add(pony(sway),2,6)
        t.add(robe(sway),-1,0)
        for side in (-3,6):
            boot,dx=foot(False)
            t.add(boot,side+dx,-3)
        t.add(head('squeeze' if i in (1,2) else 'look',1,sway),0,6)
        t.stamp(17,29,"""
.DBwwwBrd
BwwWWWwrrBpp
DBBwwwBrrwBb
.DBBBBBrRw
..rRRRrRR
""")
        t.im=t.im.rotate(-90*i,center=(24,24))
        return t.im
    t.add(tail(sway*2),0,1 if hurt else 0)
    t.add(pony(sway),lean,bounce)
    for leg in range(2):
        phase=((i+3*leg)%6)
        dx=[-3,-1,2,3,0,-3][phase] if running else 0
        dy=[0,-1,-1,0,-2,-4][phase] if running else 0
        boot,offset=foot(running and phase==5)
        t.add(boot,(7 if leg else 0)+dx+offset,dy)
    t.add(robe(-sway if running else 0),0,bounce)
    t.add(sleeve(True),-sway,bounce)
    t.add(sleeve(False),sway*2 if running else 0,bounce-sway)
    t.add(lantern(sway),0,bounce)
    t.add(head(mood,twitch,sway),lean,max(-1,bounce))
    t.stamp(22,26+bounce,"""
BWwRrww
.BrrwwB
.RrwwBD
""")
    if hurt:
        t.line('y',37,7,40,4)
        t.line('a',39,10,43,9)
        t.line('Y',38,13,41,14)
    return t.im

def build(dest,preview):
    dest.mkdir(exist_ok=True,parents=True)
    proof=Image.new('RGB',(6*SIDE,4*SIDE),'#122535')
    for j,(name,n) in enumerate((('idle',4),('walk',6),('roll',4),('hurt',2))):
        sheet=Image.new('RGBA',(n*SIDE,SIDE))
        frames=[]
        for i in range(n):
            frame=make_frame(name,i)
            left,top,right,bottom=frame.getbbox()
            assert 0<left<right<SIDE and 0<top<bottom<SIDE
            frames.append(frame.tobytes())
            sheet.alpha_composite(frame,(i*SIDE,0))
            x=i*SIDE; y=j*SIDE
            if (i+j)%2:
                proof.paste('#2a4a4c',(x,y,x+SIDE,y+SIDE))
            proof.paste(frame,(x,y),frame)
        assert len(set(frames))==n
        sheet.save(dest/('skin_foxfire_'+name+'.png'),optimize=True)
    if preview:
        proof.resize((proof.width*6,proof.height*6),Image.Resampling.NEAREST).save(dest/'preview.png')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path,nargs='?',default=Path(__file__).resolve().parent.parent/'claude'/'player')
    p.add_argument('--preview',action='store_true')
    args=p.parse_args()
    build(args.output,args.preview)

