"""星砂魔女 • 48 px 手繪遊戲圖格。執行 python -I moon_stardust.py [輸出目錄] [--preview]"""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

N = 48
frames = {'idle':4, 'walk':6, 'roll':4, 'hurt':2}
# 紺紫斗篷、粉色髮捲、金屬星盤、眼睛各有獨立色階。
ink, dark, dusk, navy, indigo, blue, lilac, aster = (
    '#160e28','#22143d','#35205d','#332976','#4d439e','#7261d6','#b58beb','#f1baff')
wine, plum, mulberry, pink, rose, petal, glint = (
    '#492047','#823372','#c04d8a','#ea679c','#ff91b6','#ffcbd3','#fff0df')
rust, gold, sun, butter = '#a34c44','#de894c','#ffd277','#fff3b2'
tan, peach, cheek, skin, light = '#984453','#e38482','#ff7a85','#ffc6ad','#ffe1c5'
royal, azure, ice, white = '#2657ab','#269bde','#69f6ff','#fff9fa'
linen, mid, shade = '#ffeafe','#e3c0ef','#986fae'

# 小面積的光影用逐點圖樣，服裝與帽形用可動的多邊形。
colors = dict(zip('kdvniula', [ink,dark,dusk,navy,indigo,blue,lilac,aster]))
colors.update(zip('wpmhrfW', [wine,plum,mulberry,pink,rose,petal,white]))
colors.update(zip('tgsY', [rust,gold,sun,butter]))
colors.update(zip('bex', [royal,azure,ice]))
colors.update(zip('LSA', [linen,mid,shade]))
colors.update(zip('PH~!', [peach,skin,light,cheek]))


class Frame:
    # 以局部座標標記配件，翻滾時用整數四分之一圈，保留像素邊界。
    def __init__(self, pose, i):
        self.im = Image.new('RGBA', (N,N))
        self.d = ImageDraw.Draw(self.im)
        self.rot = self.ox = self.oy = 0
        self.f = i
        self.roll = pose == 'roll'
        self.walk = pose == 'walk'
        self.hurt = pose == 'hurt'
        self.blink = pose == 'idle' and i == 3
        self.drift = {'idle':[0,-1,1,0], 'walk':[-2,-1,0,-2,-1,0], 'hurt':[2,1], 'roll':[0,-1,-2,-1]}[pose][i]
        if self.roll:
            self.tumble()
        else:
            y = {'idle':[0,-1,0,0],'walk':[0,-1,0,0,-1,0],'hurt':[0,1]}[pose][i]
            lean = (1 if self.walk else -2+i if self.hurt else 0)
            self.origin(0,y-1)
            self.cape()
            self.origin()
            self.boots()
            self.origin(0,y-1)
            self.dress()
            self.origin(lean,y)
            self.head()
            self.origin()
            if self.hurt:
                x = 39-i
                self.line(butter,x,13,x+3,10)
                self.line(gold,x+1,16,x+5,15)
                self.line(sun,x+1,19,x+3,20)
        # 最外圈統一使用一像素暗色描邊。
        edge = Image.new('RGBA',self.im.size,ink)
        a = self.im.getchannel('A')
        edge.putalpha(a.filter(ImageFilter.MaxFilter(3)))
        edge.alpha_composite(self.im)
        self.im = edge

    def origin(self,x=0,y=0):
        self.ox,self.oy = x,y

    def point(self,x,y):
        x,y = x+self.ox,y+self.oy
        if self.rot == 1: return 24-(y-25),25+(x-24)
        if self.rot == 2: return 48-x,50-y
        if self.rot == 3: return 24+(y-25),25-(x-24)
        return x,y

    def pts(self,xy): return [self.point(x,y) for x,y in zip(xy[::2],xy[1::2])]
    def poly(self,c,*xy): self.d.polygon(self.pts(xy),c)
    def line(self,c,*xy): self.d.line(self.pts(xy),c)
    def dot(self,c,*xy): self.d.point(self.pts(xy),c)
    def stamp(self,x,y,rows):
        for dy,row in enumerate(rows.strip().splitlines()):
            for dx,c in enumerate(row):
                if c!='.':
                    self.dot(colors[c],x+dx,y+dy)

    def star(self,x,y,c=sun):
        self.line(c,x-1,y,x+1,y)
        self.line(c,x,y-1,x,y+1)
        self.dot(white,x,y)

    def cape(self):
        p,l,b=self.poly,self.line,self.dot
        x,y=8+self.drift,38
        if self.walk: x,y=x-1,y-2
        # 柔軟的夜色斗篷外側偏冷，內側映出紫光。
        p(dark,19,25,30,25,35,31,37,38,33,40,28,39,24,39,17,40,x,y+1,x-1,y-1)
        p(dusk,17,29,24,35,15,40,x+1,y,x,y-2)
        p(indigo,18,28,x,y-2,x+4,y-1,19,31)
        l(blue,16,30,x+1,y-2)
        l(lilac,13,32,x,y-3)
        l(gold,x-1,y-1,x+2,y-1,x+5,y+1)
        l(sun,x,y-1,x+2,y-1)
        self.star(x+3,y-4)
        p(navy,30,28,34,30,36,36,35,39,30,36)
        l(blue,33,30,36,36,35,38)
        l(gold,36,38,34,39,32,38)
        b(sun,35,38,32,38)
        b(lilac,34,33,35,35)

    def boot(self,x,y,lit):
        rows="""
.kkkkk.
.ALLSk.
.SSSAk.
knnnnk.
kgsink.
knsinnk
kniiuuk
kdddddk
"""
        if not lit:
            rows=rows.translate(str.maketrans("LSnuigYs","SAvintsg"))
        self.stamp(x-3,y-7,rows)

    def boots(self):
        i=self.f
        a,d=(0,0),(0,0)
        if self.walk:
            a=[(12,0),(8,0),(2,0),(-3,0),(1,-2),(9,-2)][i]
            d=[(-12,0),(-9,-2),(1,-2),(3,0),(-2,0),(-8,0)][i]
        elif self.hurt:
            a,d=(-3,0),(1,-2+i)
        for x,(dx,dy),lit in [(29,d,False),(19,a,True)]:
            self.poly(dark,x-1,35,x+1,35,x+dx+2,39+dy,x+dx-1,39+dy)
            self.boot(x+dx,42+dy,lit)

    def dress(self):
        p,l,b=self.poly,self.line,self.dot
        sway = -1 if self.walk else self.drift
        # 遠手袖口和包腕。
        p(ink,27,25,32,26,35,30,35,32,31,32,28,30)
        p(indigo,28,26,31,26,33,29,31,31)
        self.stamp(31,29,"""
..LkPH
.LSkHH
LSkHHP
SAkkk
..kk
""")
        # 三層裙襬；中縫星軌與金線隨下擺左右擺動。
        base_y=self.oy
        self.origin(0,base_y-2)
        p(ink,19,25,29,25,31,28,30,32,34+sway,37,30,39,27,39,25,38,21,40,16+sway,38,14+sway,37,20,31)
        self.origin(sway,self.oy)
        self.stamp(16,36,"""
.ASSLSA.ALLSASSLA
ASLLSLASAALLSALLS
..ASLSA...ALSASA
""")
        p(navy,21,30,29,30,33,36,31,37,27,37,25,36,24,38,21,38,15,36)
        p(indigo,22,32,19,36,21,37)
        p(indigo,28,32,28,36,32,36)
        l(dark,26,32,24,37)
        l(gold,15,36,21,38,24,38,26,33)
        l(sun,18,37,21,38)
        l(gold,26,34,25,36,30,37,33,36)
        self.star(21,35)
        b(sun,28,34,30,35)
        self.origin(0,base_y-1)
        # 深色束腰，金屬扣環。
        self.stamp(20,28,"""
nnniiininvk
uinnnnnnivk
nnnninnnnvk
kktttggttkk
wpppswnsgtk
kwwwwggwwkk
""")
        # 近手低垂；邁步時與同側腿反向擺盪。
        dx = [-3,-1,2,4,1,-2][self.f] if self.walk else (-2 if self.hurt else 0)
        x,y = 16+dx,34-(1 if self.walk and abs(dx)>=2 else 0)
        p(ink,17,25,22,27,x+3,y-2,x+1,y+1,x-3,y,x-3,y-4)
        p(indigo,18,26,21,27,x+2,y-3,x-2,y-4)
        self.stamp(x-3,y-4,"""
..uiivk
.igsnnk
kLLSgsk
kSLSSSk
kkSAASk
.kHHHPk
.kHHPk
..kkk
""")
        # 披肩、白色領花與天青寶石。
        p(dusk,16,26,31,25,31,29,28,28,23,30,20,29,16,31)
        p(indigo,16,26,23,25,24,28,21,28,20,27,16,30)
        l(gold,16,31,20,28,23,30)
        b(sun,19,29,20,28,22,29)
        self.stamp(22,25,"""
..dSSSdd
...tsgt
..nsWxgn
..kgsgkk
..SLWLSA
.ALSLSLA
..ASLSA
""")

    def curls(self):
        # 兩條髮辮沿絲帶打結處擺盪。
        dx=self.drift
        self.stamp(9+dx,23,"""
...wmhmw
..mrrhmpw
.hrffrrhm
.hrfrhhmw
.hrrhhmw
.mrhhmpw
..phmww
...ww
""")
        self.stamp(32-dx if not self.walk else 31+dx,21,"""
..mmmw
.mhrhhp
mhrrrhhp
phrfrhhp
pmrrhhmw
.wmhhmw
..wmmw
...ww
""")
        self.stamp(12,21,"""
..nnsgnn.
.inngYsui
.nnvkgunv
.vkdkvnnv
..knukkk
""")
        self.stamp(31,21,"""
.nngsn
.indsgui
.vnsnnik
..kkkdk
""")

    def face(self):
        # 星髮與臉側留一層桃色反光，眼下留一列膚色隔開腮紅。
        self.stamp(18,14,"""
..rhHHHmrhmHHHmr
.frHHHHHrmHHHHHwm
rhH~~~~~m~~~~~~Hw
mwH~~~~~~~~~~~~Hw
mwH~~~~~~~~~~~~Hw
rhw~~~~~~~~~~~~Hw
hrwH~~~~~~~~~~~Hw
mhrH!f!~~~~~!f!w
.hrwpH~~~~~~~Hw
..hrmwwPHHHHww
....vdwwwwwwwv
""")
        l,b=self.line,self.dot
        # 寶石眼。睫毛與虹膜各自排像素，兩側保持相同眼高和注視方向。
        if self.hurt or self.roll:
            l(wine,20,16,23,18,20,19)
            l(wine,32,16,29,18,32,19)
        elif self.blink:
            l(wine,19,17,21,18,23,18,24,17)
            l(wine,28,17,29,18,31,18,33,17)
        else:
            for x in (21,29):
                self.stamp(x-1,15,"""
kkkkk
wbWkw
Wbdb.
Weee.
.bxx.
""")
            b(ink,20,16)
            b(ink,32,16)
        if self.hurt:
            l(plum,25,22,26,21,27,21,28,22)
        else:
            l(plum,26,21,27,21)
            b(tan,28,20)

    def hair(self):
        p,l,b=self.poly,self.line,self.dot
        # 大片粉色髮束，空出兩眼與眉間。
        p(wine,12,15,22,12,28,9,31,8,34,11,36,14,38,13,36,16,33,15,31,12,29,14,27,17,25,18,26,16,24,13,21,15,19,15,18,18,20,20,20,22,22,24,19,26,17,25,19,24,16,20,15,21,12,19)
        p(mulberry,13,16,23,12,29,9,31,9,34,12,35,14,37,14,36,15,34,15,31,11,29,14,26,17,26,15,24,12,22,14,18,15,17,19,19,20,20,23,21,24,18,25,19,23,16,19,15,20,13,19)
        p(pink,14,16,23,12,29,9,31,10,34,13,35,15,32,13,30,11,29,13,26,16,26,14,24,12,22,14,18,15,16,18,16,19,14,20)
        p(rose,18,15,23,12,21,14,18,16,15,18)
        p(rose,25,12,28,10,29,13,26,16,26,14)
        p(rose,31,11,33,12,35,14,33,14)
        l(pink,17,17,17,19,19,21,20,24,18,25)
        l(rose,18,19,19,21,20,23)
        l(petal,25,13,28,12)
        b(rose,27,14,26,15,27,15)
        b(glint,27,12,32,12,19,15)
        b(petal,20,15,28,11,16,17,34,14,19,22)

    def head(self):
        p,l,b=self.poly,self.line,self.dot
        # 帽簷內側的薄暮色與小星座。
        p(dusk,5,17,11,13,28,8,35,5,40,5,42,7,42,11,39,15,35,17,17,21,10,21,6,19)
        p(navy,6,17,23,11,34,6,40,6,41,7,41,11,39,14,33,16,14,20,8,19)
        p(indigo,33,13,39,11,41,7,41,11,39,14,36,16)
        p(blue,38,14,40,12,41,9,41,12)
        l(lilac,40,12,38,14,35,15)
        l(gold,31,7,36,5,40,5,42,7)
        l(butter,35,5,39,5)
        l(blue,9,20,12,20)
        l(blue,33,10,38,8,37,11,33,10)
        b(linen,34,10,38,8,37,11)
        self.star(38,8,aster if self.f%2 else lilac)
        self.star(10,18,lilac if self.f%2 else aster)
        # 髮底、髮辮、臉與瀏海。
        p(wine,14,16,22,10,30,8,34,12,36,15,37,19,35,22,30,23,19,24,13,22,11,20)
        p(mulberry,14,16,32,11,34,14,36,18,35,21,31,22,19,23,14,22,12,20)
        p(pink,13,15,16,15,14,19,15,21,13,20,12,19)
        l(rose,15,17,13,20)
        b(petal,14,18,13,19)
        l(plum,16,19,16,21,18,22)
        l(pink,35,16,35,19,33,21)
        self.curls()
        self.hair()
        self.hat()
        self.face()

    def hat(self):
        p,l,b=self.poly,self.line,self.dot
        # 翻滾時折起軟帽。星墜與髮絲的擺幅不同。
        tip = 10 if self.roll else 6+self.drift
        top = 6 if self.roll else 3
        p(dark,tip,9,12,top+2,16,top,20,top,25,top+2,31,8,32,9,25,12,13,15,13,11,16,7,tip+2,10)
        p(navy,tip,8,14,top+1,17,top,21,top+1,25,top+3,30,8,21,12,14,14,17,6,14,5,tip+3,9)
        p(indigo,tip,8,13,top+2,15,top+1,12,9,tip+2,9)
        p(dusk,13,10,15,top+2,16,top+2,15,10,14,14,13,13)
        l(blue,tip,8,13,top+1,16,top,20,top,23,top+1,26,top+3)
        b(lilac,17,top,18,top)
        l(indigo,17,top+2,14,12)
        chain=tip+self.drift//2
        l(rust,tip,9,chain,12)
        b(sun,tip,10,chain,12)
        self.star(chain,13,ice if self.f==1 else sun)
        p(dark,5,17,12,13,16,12,27,8,34,6,30,9,25,12,18,15,12,16,6,17)
        p(navy,6,16,13,13,19,12,28,8,33,6,30,8,25,11,18,15,13,16)
        l(blue,6,16,10,14,14,14,19,13)
        l(gold,5,17,8,16,13,16,17,15,19,14,25,12,30,8,35,5)
        l(sun,8,16,12,16)
        b(butter,7,16,17,15,24,12,29,9,32,7,34,6,35,5)
        self.stamp(10,10,"""
.uuikdnn
.iinndiuu
.innvnunk
.dnnknnk
""")
        # 小金環上的月牙星石，在抬頭瞬間掠過亮光。
        self.stamp(15,5,"""
....s..g.
..g.ssg..
g.sYnvns.
.Ysnbxbvg
.gsneWxkg
gsYgnbngs
..sYggs.
.gttg...
""")
        if self.f==2:
            b(white,17,8,18,7)
        if self.f in (1,2):
            b(ice,chain,13)

    def tumble(self):
        p,l,b=self.poly,self.line,self.dot
        i=self.f
        # 將膝蓋與靴子收向胸口，斗篷繞著重心翻轉。
        self.rot=i
        p(ink,13,21,29,16,34,20,37,28,35,34,31,38,24,40,17,38,11,32,10,27)
        p(dusk,13,22,29,20,34,23,36,30,31,36,22,39,16,36,12,31)
        p(indigo,13,24,15,32,19,37,24,38,19,34,17,29)
        l(lilac,12,25,13,31,17,35)
        l(sun,14,30,16,34,22,37)
        self.star(16,30)
        self.boot(30,35,True)
        self.origin(0,3)
        self.head()
        self.origin()
        p(ink,20,27,25,28,32,27,34,29,31,32,24,33,20,31)
        p(indigo,21,28,26,30,31,28,30,31,25,32,21,30)
        l(gold,26,30,30,28)
        l(mid,30,29,31,31)
        b(skin,32,29,32,30,33,29)
        l(blue,8,27,9,32,11,35)
        l(lilac,9,31,10,33)
        self.star(13,37)

def generate(dest, preview):
    dest.mkdir(parents=True,exist_ok=True)
    proof = Image.new('RGB',(N*6,N*4),'#142133')
    for y,(action,n) in enumerate(frames.items()):
        sheet = Image.new('RGBA',(N*n,N))
        for i in range(n):
            f=Frame(action,i).im
            sheet.paste(f,(N*i,0))
            if (i+y)%2: proof.paste('#29324b',(N*i,N*y,N*(i+1),N*(y+1)))
            proof.paste(f,(N*i,N*y),f)
        sheet.save(dest/f'skin_stardust_{action}.png')
    if preview: proof.resize((N*6*5,N*4*5),Image.Resampling.NEAREST).save(dest/'preview.png')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dest',nargs='?',type=Path,default=Path(__file__).resolve().parents[1]/'claude'/'player')
    parser.add_argument('--preview',action='store_true')
    args=parser.parse_args()
    generate(args.dest,args.preview)
