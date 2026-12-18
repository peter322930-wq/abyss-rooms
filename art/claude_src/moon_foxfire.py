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
    # 尾根留在腰後，只有尾尖跟著步伐上揚。
    for j,row in enumerate("""
......www
....wwwW
...wwWW
..wwWWW
.BwwwWWw
.BwwwWwwwB.M
BwBBwwwBbaaar
BwwBwwBooaaarR
DBwwBBLoaaaaarrr
.DBWBooaaaraaarrr
.DBBLaaaaarrrrrrr
..baaaaarrrrrrRRR
...brarrrrRRRRRE
....iRRRRRRREEE
......iEEEEEE
""".strip().splitlines()):
        for x,c in enumerate(row):
            if c!='.':
                t.stamp(2+x,23+j+round((16-x)*sway/16),c)
    return t

def pony(sway):
    t=Layer()
    t.stamp(8,8,"""
.....uuud
...ufhhdddh
..uhhddk.dd
.uhdkk..dk
.uhk..dddk
uhd..dhhdd
uhddhhhhh
uhhhhmhhd
hhhmhhhd
dhdhhhd
dddhhhd
kddhhd
.dhhhhd
""")
    t.stamp(7+sway,18,"""
.uhhhhhdd
.uhhhhdd
uhhhdhd
uhhddd
.hhddkd
.dhhddd
..dhhhhd
...ddhhhhd
.....ddd
""")
    return t

def head(mood,twitch,sway):
    t=Layer()
    # 兩耳之間保留明確分界，俯身時向外偏。
    t.stamp(14-twitch,3+twitch,"""
..ud
.uhhr
.uhrar
.hbspaR
.rpwwpaR
.rsWwwpaR
rwWWsppR
rBwwppR
""")
    t.stamp(26+twitch,3+twitch,"""
.....md
....rhh
...arph
..arpsr
.arpswr
arrpWwr
.rbBwwR
..rBBR
""")
    t.oval('d',13,8,22,15)
    t.oval('p',16,10,18,13)
    t.oval('s',18,12,15,11)
    t.line('p',18,20,21,22,23,22)
    t.stamp(12,7,"""
.........uhhhd
......uhhhhhhhhm
....uhhHHhhhhhhhm
...uhHHhhhhddhhhhmM
..uhHmhMhhhdhhmhHhmM
.uhhMmmhhhdhhHmmhhhHm
.hhMhhhhhhdhhhhhhphhm
hhhhhhhdhpdhhhhhdpshhH
hhdhhdhhppdhhhdpppsdhh
hhdhddd...dhhd......hh
hhdhd......dd.......dh
hddh.................h
dddh................dh
.dhhh...............dh
..dhhh.............dhd
..ddhhhd..........dhhd
...ddhhh..........dhd
....dhhd.........dhd
.....dhd.........dd
......dd
""")
    # 兩側頭髮框住臉頰，眼角和笑肌之間留出一行亮色。
    t.stamp(16,13,"""
...hhhdpdhhhhdphhd
..hhdppsphhdpsssdhd
.dhdpsssphdpssssphd
.dhpsssssppssssssdh
.dhpssssspsssssssdh
.dhpsssssssssssssd
.dhpsssssssssssssd
..dpPPpssssssssPPd
..hdppssssssssssp
...hhdppsssssssp
.....ddppsssssp
""")
    if mood=='squeeze':
        t.stamp(19,16,"""
kk...........kk
..kk.......kk
....k.....k
..kk.......kk
kk...........kk
""")
        t.stamp(25,20,'iii\niri')
    elif mood=='smile':
        t.stamp(19,17,"""
..kkk.......kkk
.kkkkk.....kkkkk
k.....k...k.....k
""")
        t.stamp(25,20,'i..i\n.ii')
    else:
        # 琥珀虹膜同高，深色睫毛與眼白只佔一列。
        t.stamp(18,14,"""
...pssp...pssp
..kkkkk...kkkk.
.kkdWkd...dWkkk
..wdEkO...dEkO
..wAloo...Aloo
....yyp....yyp
""")
        if mood=='wince':
            t.rect('s',18,15,7,5)
            t.line('k',18,18,20,17,22,17,24,18)
        t.stamp(25,20,'i..i\n.ii')
    # 山茶、結繩與金鈴
    t.stamp(9,9,"""
...raR
..raarR..gG
.rrryrrRGg
.aryYorR
.rroyrrR
wRrrRrE
w.RRrE
Wr..w
.wrrw
""")
    t.stamp(11,16,"""
.r..r
.y.Wr
yYl.y
loOyYl
.k.loO
....k
""")
    t.stamp(10+sway,21,"""
.Rw
RrwR
RrwRr
Ew.rR
...R
""")
    return t

def robe(kick):
    t=Layer()
    # 領口、腰封與褶裙以同一條垂直中線對位。
    t.stamp(17,22,"""
.....ipppi
...DBwppBwDB
..BwWwrrwWwBw
.rBwwwrrwWwwwR
rRBwwrrwwwwwRrR
ryRwrRwwwwwRryR
.RBrrwwwwwBB.R
..EkkkEyylokE
..doyyloGngkk
..kylddEGGgRE
..rkrrrEkoErr
""")
    t.stamp(14+kick,32,"""
....BWkErrEkoErrkB
...BwRkrraRkyRrrRrB
..BwrRkrraRkyRrrRrRB
.BwryEraarrRkRryyRryB
EEERRErrrrrRkRRRREEEE
""")
    return t

def sleeve(far):
    t=Layer()
    if far:
        t.stamp(29,25,"""
.rrr
ryrwwB
.RwWwwRBps
.BwwWwrWBp
.BwwwBrWB
..BwBBrwD
...BBBrwD
....DBrw
.....DrR
......R
""")
    else:
        t.stamp(10,25,"""
........rr
......wryrR
.....wWWRr
....wWWwwB
...BwWWwBD
..rwWWwwB
.rwrwwBBB
.kERrwBBD
.pspERwB
.ppbDwrB
....Bwr
....DrR
.....R
""")
    return t

def lantern(sway):
    t=Layer()
    t.stamp(8+sway,31,"""
...y
..oyo
.EyoyE
Rraaaar
raoyoar
royWYor
.royor
..EoE
...y
..rRr
""")
    return t

def foot(lift):
    t=Layer()
    t.stamp(16,35,"""
..dddk
..ffdk
..ffdk
.rRRrr
.oyoyk
.hofddk
hFfhhdd
rRRrrrr
""")
    if lift:
        t.im=t.im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        return t, -9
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
        for side in (0,9):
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
        t.add(boot,(10 if leg else 0)+dx+offset,dy)
    t.add(robe(-sway if running else 0),0,bounce)
    t.add(sleeve(True),-sway,bounce)
    t.add(sleeve(False),sway*2 if running else 0,bounce-sway)
    t.add(lantern(sway),sway*2 if running else 0,bounce-sway)
    t.add(head(mood,twitch,sway),lean,max(-1,bounce))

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

