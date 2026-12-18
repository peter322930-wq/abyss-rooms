"""星砂魔女 • 48 px 手繪遊戲圖格。執行 python -I moon_stardust.py [輸出目錄] [--preview]"""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw

N = 48
frames = {'idle':4, 'walk':6, 'roll':4, 'hurt':2}
# 紺紫斗篷、粉色髮捲、金屬星盤、眼睛各有獨立色階。
ink, dark, dusk, navy, indigo, blue, lilac, aster = (
    '#180f2a','#25163c','#342058','#392b74','#5043a2','#7362c9','#ac86ef','#e7baff')
wine, plum, mulberry, pink, rose, petal, glint = (
    '#492047','#7c326a','#b74983','#e86099','#ff87ad','#ffb9c5','#fff0df')
rust, gold, sun, butter = '#a34c44','#de894c','#ffd277','#fff3b2'
tan, peach, cheek, skin, light = '#984453','#e38482','#ff9090','#ffc6ad','#ffe1c5'
royal, azure, ice, white = '#24429b','#408ad8','#6beaff','#fff9fa'
linen, mid, shade = '#ffeafe','#e3c0ef','#986fae'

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
        self.drift = {'idle':[0,-1,0,1], 'walk':[-2,-1,0,-2,-1,0], 'hurt':[2,1], 'roll':[0,-1,-2,-1]}[pose][i]
        if self.roll:
            self.tumble()
        else:
            y = {'idle':[0,-1,0,1],'walk':[0,-1,0,0,-1,0],'hurt':[0,1]}[pose][i]
            lean = (2 if self.walk else -2+i if self.hurt else 0)
            self.origin(0,y)
            self.cape()
            self.origin()
            self.boots()
            self.origin(0,y)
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
        from PIL import ImageChops, ImageFilter
        edge.putalpha(ImageChops.lighter(a.filter(ImageFilter.MaxFilter(3)),a))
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
    def star(self,x,y,c=sun):
        self.line(c,x-1,y,x+1,y)
        self.line(c,x,y-1,x,y+1)
        self.dot(white,x,y)

    def cape(self):
        p,l,b = self.poly,self.line,self.dot
        dx,dy = (self.drift-2,-3) if self.walk else (self.drift,0)
        x,y = 10+dx,37+dy
        p(dark, 17,24,28,24,35,31,37+dx,37+dy,33,39,28,37,24,40,17,39,x+1,y+2,x-2,y)
        p(indigo,17,27,x-1,y,x+4,y+1,17,32,21,30)
        p(blue,17,28,x-1,y-1,x+3,y-2)
        p(dusk,x+3,y+2,19,31,15,38)
        l(lilac,17,28,x,y-2)
        l(gold,x-1,y,x+2,y,x+4,y+2)
        b(butter,x,y,x+1,y)
        p(indigo,31,27,35+dx,34+dy,36+dx,37+dy,33,37,31,34)
        l(gold,36+dx,37+dy,33,37)
        b(aster,34+dx,34+dy)
        self.star(x+3,y-3)

    def boot(self,x,y,lit):
        p,l,b = self.poly,self.line,self.dot
        p(ink,x-2,y-6,x+1,y-6,x+2,y-2,x+3,y-1,x+3,y,x-2,y)
        l(mid if lit else shade,x-1,y-5,x+1,y-5)
        l(linen if lit else mid,x-1,y-4,x+1,y-4)
        p(navy if lit else dusk,x-1,y-3,x+1,y-3,x+1,y-2,x+2,y-1,x-1,y-1)
        l(gold if lit else rust,x-1,y-3,x+1,y-3)
        l(indigo if lit else navy,x-1,y-1,x+2,y-1)
        l(dusk,x-1,y,x+2,y)
        b(lilac if lit else blue,x+1,y-1)
        b(sun if lit else gold,x,y-3,x+1,y-2)


    def boots(self):
        i=self.f
        a=(-1,0)
        d=(0,0)
        if self.walk:
            a=[(8,0),(3,0),(-1,0),(-5,0),(-4,-2),(2,-3)][i]
            d=[(-8,0),(-4,-2),(1,-3),(5,0),(2,0),(-2,0)][i]
        elif self.hurt: a,d=(-3,0),(2,-1+i)
        for x,dx,dy,lit in [(28,*d,False),(21,*a,True)]:
            self.line(tan,x,35,x+dx,39+dy)
            self.boot(x+dx,41+dy,lit)

    def dress(self):
        p,l,b = self.poly,self.line,self.dot
        sway = -1 if self.walk else self.drift
        # 右側袖口避開實際武器握把。
        p(ink,26,25,31,26,34,30,34,32,30,32,28,29)
        p(indigo,28,26,31,27,32,29,30,30)
        l(mid,30,30,32,29)
        l(skin,32,31,33,30,33,31)
        p(ink,19,25,28,25,30,28,29,31,34+sway,36,32,37,28,38,24,37,19,38,14+sway,36,20,31)
        p(mid,16+sway,35,21,34,29,34,32+sway,35,31+sway,36,27,37,25,36,23,36,19,37)
        b(linen,17+sway,36,20,36,26,36,29,36,31+sway,35)
        b(shade,18+sway,36,23,36,28,36)
        p(navy,20,28,29,27,28,31,33+sway,35,29,36,25,35,23,36,16+sway,35,21,31)
        p(indigo,23,32,19+sway,35,22,35)
        p(indigo,27,32,30,35,31,34)
        l(dark,25,31,24,35)
        l(gold,16+sway,35,22,36,24,35,26,32,28,35,31,36,33+sway,35)
        b(sun,20,35,24,35,30,35,33+sway,35)
        b(butter,21+sway,33,28,33,30,34)
        l(ink,20,31,29,31)
        l(gold,24,31,27,31)
        b(sun,24,31,27,31,25,32)
        b(dusk,25,31)
        # 左臂擺動與前腿相反。
        dx = [-2,0,2,3,0,-2][self.f] if self.walk else (-2 if self.hurt else 0)
        x,y = 16+dx,32-(1 if self.walk and abs(dx)>=2 else 0)
        p(ink,18,25,22,27,x+2,y+1,x+1,y+2,x-1,y+2,x-2,y+1,x-2,y-2)
        p(indigo,18,26,21,27,x+1,y,x-1,y-1)
        l(gold,x-1,y-3,x+1,y-2)
        l(mid,x-1,y-1,x+1,y)
        b(linen,x,y-1,x-1,y)
        l(skin,x-1,y+1,x,y+1,x+1,y+1)
        b(peach,x+1,y+1)
        # 蕾絲領巾與星石。
        p(dusk,16,26,31,25,30,29,26,28,20,30)
        l(gold,17,28,20,29,22,28)
        p(mid,25,26,28,26,29,29,27,30,23,29)
        l(linen,24,29,26,27,27,29)
        b(shade,26,29,28,30)
        self.star(26,27)
        b(ice,26,27)


    def curl(self, right):
        p,l,b=self.poly,self.line,self.dot
        x=34 if right else 15
        y=24 if not self.roll else 23
        dx=self.drift*(1 if right else -1)
        if self.walk: dx-=2
        if self.roll: dx-=1
        dy=1 if self.drift>0 else 0
        anchor=x+dx
        p(wine,x-2,y,x+1,y-2,x+2,y,anchor+3,y+2,anchor+3,y+4,anchor+2,y+5,anchor,y+6-dy,anchor-2,y+5-dy,anchor-3,y+2)
        p(mulberry,x-1,y,x+1,y,anchor+2,y+2,anchor+2,y+3,anchor,y+5-dy,anchor-2,y+4,anchor-2,y+2)
        p(pink,x,y,anchor+1,y+1,anchor,y+3,anchor-1,y+4,anchor-2,y+2)
        l(rose,anchor-1,y+2,anchor+1,y+1)
        b(petal,anchor-1,y+2)
        l(wine,anchor+2,y+3,anchor,y+4,anchor,y+5)
        b(rose,anchor-1,y+4)
        p(dusk,x-2,y-1,x+2,y-2,x+2,y,x+1,y,x,y+1,x-2,y)
        b(blue,x-2,y-1,x+2,y)
        self.star(x,y-1)

    def head(self):
        p,l,b=self.poly,self.line,self.dot
        # 金邊帽簷的內側，星圖投影在右手邊。
        p(dusk,5,17,14,12,23,10,33,6,39,5,42,6,43,8,42,12,38,15,32,17,17,22,10,22,6,20)
        p(navy,6,17,38,6,42,7,41,11,38,14,30,16,14,21,8,20)
        p(indigo,32,11,40,8,42,8,41,11,37,14,34,14)
        p(blue,40,12,35,14,33,13,39,11)
        p(indigo,6,18,13,18,16,20,10,21,7,20)
        l(lilac,40,12,37,14,34,15)
        l(blue,7,20,10,21,13,21)
        l(gold,32,7,38,5,41,6,42,7)
        b(butter,36,6,37,5,38,5)
        l(lilac,34,9,38,8,37,11)
        b(linen,34,9,38,8,37,11,9,19,12,20,15,18)
        if self.f%2: self.star(38,8,aster)
        else: self.star(10,19,aster)
        # 髮底與雙馬尾。
        p(wine,14,16,23,10,29,9,34,12,36,15,36,20,35,22,30,25,20,26,15,24,12,22)
        p(mulberry,14,17,19,14,33,13,35,16,35,21,31,24,20,25,15,23,13,21)
        l(rose,14,17,13,21,15,22)
        l(pink,17,16,15,20,16,23)
        l(plum,18,17,17,21,19,24)
        self.curl(True)
        self.curl(False)
        # 右偏三分之四側臉。雙眼的藍色下緣留一顆高光。
        p(peach,20,17,29,13,34,17,34,21,33,24,30,25,26,26,22,25,20,23)
        p(skin,20,17,30,14,33,17,33,23,30,25,25,25,21,23)
        p(light,21,17,30,15,33,18,33,22,30,24,24,24,21,22)
        l(cheek,22,23,24,23)
        b(cheek,32,23,33,22)
        b(petal,23,23,31,23)
        if self.blink or self.hurt or self.roll:
            for x in (23,31):
                if self.hurt or self.roll:
                    l(wine,x-1,19,x+1,21,x-1,22)
                    if x==31:
                        l(light,x-1,19,x+1,21,x-1,22)
                        l(wine,33,19,31,21,33,22)
                else:
                    l(wine,x-1,21,x,22,x+2,22,x+3,21)
        else:
            for x,w in ((23,3),(31,2)):
                l(white,x-1,20,x-1,22)
                l(ink,x-2,19,x-1,20,x+1,19,x+w,19)
                l(wine,x,19,x+w-1,19)
                l(royal,x,20,x+w-1,20)
                l(azure,x,21,x+w-1,21)
                l(ice,x,22,x+w-1,22)
                b(white,x+w-1,20)
                b(royal,x,20,x,21)
                b(ink,x-1,19)
            b(white,26,21)
            b(plum,23,18,24,18,32,18)
        if self.hurt: l(wine,27,23,28,22,29,23)
        else: b(plum,27,23,28,23)
        # 沿帽簷垂落的髮束，臉側保留一圈粉桃反光。
        p(wine,14,16,25,10,30,9,34,12,35,15,38,14,36,18,33,18,31,16,30,18,28,20,26,21,27,18,25,16,23,18,21,18,20,21,22,24,18,23,18,20,15,20)
        p(pink,15,16,25,11,30,10,33,12,34,16,37,15,35,17,33,17,30,14,29,17,27,19,27,17,25,15,23,17,21,17,19,20,21,23,19,22,18,19,16,19)
        p(rose,17,16,27,11,24,15,21,16,18,19,16,19)
        p(rose,25,14,27,11,29,12,29,16,28,17)
        p(rose,30,11,32,12,33,16,31,14)
        l(mulberry,29,10,30,13,30,15)
        l(petal,25,14,28,13)
        b(glint,27,13,32,13,21,16)
        b(petal,34,16,18,17,19,21,28,17,31,12)
        # 帽冠與軟尖。翻滾時軟帽折起來，讓角色收進較小的輪廓內。
        tip = 10 if self.roll else 7+self.drift
        top = 6 if self.roll else (3 if self.oy < 0 else 2)
        p(dark,tip,9,12,top+2,16,top,20,top,25,top+2,31,9,33,10,25,15,13,17,13,13,16,7,tip+2,10)
        p(navy,tip,8,14,top+1,17,top,21,top+1,25,top+3,30,9,21,13,14,14,17,6,14,5,tip+2,9)
        p(indigo,tip,8,13,top+2,15,top+1,12,8,tip+2,9)
        p(dusk,13,10,15,5 if not self.roll else 7,18,5 if not self.roll else 8,15,10,14,14,13,13)
        l(blue,tip,8,13,top+2,16,top,20,top,23,top+1,26,top+3)
        b(lilac,17,top,18,top)
        l(indigo,17,5 if not self.roll else 6,14,12)
        # 懸星按步伐擺盪。
        chain=tip+self.drift//2
        l(rust,tip,9,chain,12)
        b(sun,tip,10,chain,12)
        self.star(chain,13,ice if self.f==1 else sun)
        # 前側帽簷、折帶與金縫。
        p(dark,5,17,12,14,16,13,25,10,29,8,34,7,30,11,25,14,18,17,12,18,6,18)
        p(navy,6,17,13,14,19,13,28,9,33,7,30,10,25,13,18,16,13,17)
        l(blue,6,16,10,15,14,15,19,14)
        l(gold,5,17,12,17,17,16,23,14,29,10,32,8,36,6)
        b(butter,6,17,7,17,19,15,24,13,29,10,32,8,34,7,35,6)
        p(dusk,11,11,14,11,16,13,14,15,10,14)
        p(indigo,11,11,15,12,12,14,10,14)
        l(blue,11,11,13,11)
        l(dark,14,12,15,13,13,15)
        b(lilac,14,12)
        l(rust,16,12,17,14,19,14,21,12)
        b(sun,17,14,19,14,15,11)
        # 新月形胸針中鑲入天青色星砂。
        p(rust,16,9,18,6,21,6,23,8,23,11,20,13,17,12)
        p(sun,16,9,18,6,21,6,23,8,22,11,19,12,17,11)
        p(dusk,19,7,21,7,22,8,22,10,20,11,18,10)
        self.star(20,9,ice)
        b(butter,17,8,18,7,22,7,18,11,20,12,15,9,20,5,24,8)
        b(gold,16,7,19,4 if not self.roll else 5,23,6,24,10)
        if self.f==2: b(white,18,8,21,8)
        if self.f in (1,2): b(ice,chain,13)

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
