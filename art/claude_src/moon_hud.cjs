// Moon Gate • original HUD, projectiles, and hand-timed pixel effects.
// Run with Node.js 18+ from anywhere. No image processing dependencies.
// Indexed PNGs use a transparent zero and flat colours, no baked halo.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {deflateSync} = require('node:zlib')
const root = path.join(__dirname, '../claude')
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b }
function chunk(type, b = Buffer.alloc(0)) {
  const body = Buffer.concat([Buffer.from(type), b])
  let crc = -1
  for (const v of body) {
    crc ^= v
    for (let i=0;i<8;i++) crc = (crc >>> 1) ^ ((crc & 1) * 0xedb88320)
  }
  return Buffer.concat([u32(b.length),body,u32(~crc)])
}
const colors = {
  '.':'000000', x:'07131e', k:'32142a', w:'fffce0', W:'ffffff', o:'f37934', g:'ffd260',
  h:'fff29a', y:'f59c32', b:'824133', n:'492736', s:'325269', J:'105258', j:'21887c',
  m:'4bceb1', l:'a6ffda', p:'d7fff4', r:'f73464', R:'ae1447', v:'ff91a0', z:'790f3d',
  B:'204e9d', a:'3094e1', c:'6addff', t:'257383', q:'72a7ad', u:'8371da', f:'eee5ff',
  D:'151d36', F:'ff4b2b', S:'b23032', C:'f9b372', L:'457384', Y:'ffa621',
  U:'6c4fa2', A:'35425e', M:'98bbc4', P:'d5e9e2'
}
const palette = Object.keys(colors)
function write(name, width, height, rows) {
  const data = Buffer.alloc((width+1)*height)
  rows.forEach((row,y) => {
    if (row.length!==width) throw new Error(name+' invalid row '+y)
    for (let x=0;x<width;x++) {
      const n=palette.indexOf(row[x]); if (n<0) throw new Error(name+' unknown pixel '+row[x])
      data[y*(width+1)+1+x]=n
    }
  })
  const header=Buffer.concat([u32(width),u32(height),Buffer.from([8,3,0,0,0])])
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('PLTE',Buffer.from(Object.values(colors).join(''),'hex')),chunk('tRNS',Buffer.of(0)),
    chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND')])
  fs.writeFileSync(path.join(root,name+'.png'),png)
}
function stamp(file, text) {
  const rows = text.trim().split(/\s+/)
  write(file,rows[0].length,rows.length,rows)
}
// Single-pixel facets still read at small HUD scales.
stamp('ui/heart_full', `
.xx...xx.
xvvx.xvvx
xwvvxvvrx
xwvrrrrRx
xvrrrrRRx
.xrvrRRx.
..xrRRx..
...xzx...
....x....
`)
stamp('ui/heart_empty', `
.xx...xx.
xbnx.xbnx
xbnnxnnnx
xnDDDDDnx
xnDDDDDnx
.xnDDDnx.
..xnDnx..
...xnx...
....x....
`)
stamp('ui/shield_full', `
...xxx...
.xxxwxxx.
xwpppcccx
xpcwcaBcx
xcwaaaBax
xcpaaBBax
.xcaBBax.
..xcBax..
...xxx...
`)
stamp('ui/shield_empty', `
...xxx...
.xxxsxxx.
xqssssssx
xsDDDDDsx
xsDDDDDsx
xsDDDDDsx
.xsDDDsx.
..xsDsx..
...xxx...
`)
stamp('fx/bullet_enemy', `
...kkkk...
..kvvvrk..
.kvwwvrrk.
kkwwvrrrrk
kvwvrrrrRk
krrrrrrRRk
krrrrrRRzk
.krrRRRzk.
..kRzzzk..
...kkkk...
`)
stamp('fx/bullet_frost', `
....xx....
...xppx...
..xwpccx..
.xwwpcacx.
xppccaaBcx
xcccaaaBcx
.xaaBaBax.
..xcBBax..
...xaax...
....xx....
`)
stamp('fx/bullet_player', `
...gg...
..ghhg..
.ghwwhg.
ghwWWwhg
ghwWWwhg
.ghwwhg.
..ghhg..
...gg...
`)
// Four-way fire sight with ruby cabochon. The thin interior annulus stays open.
stamp('ui/btn_fire', `
.......xxx.......
.....xxwhhxx.....
....xhgwhhgox....
...xgxxghgxxox...
..xgx..xyx..xox..
.xgx...xxx...xox.
.xhx....x....xox.
xwwgyx.xvx.xygggx
xhggyxkwvrkxyyyox
xggyxx.xrx.xxyyox
.xgx....x....xox.
.xyx...xxx...xox.
..xyx..xyx..xox..
...xyxxghgxxox...
....xyyghgyox....
.....xxgyoxx.....
.......xxx.......
`)
stamp('ui/btn_roll', `
.................
.................
....xxx..xxx.....
...xwplxxwplx....
....xplmx.plmx...
.....xlmmx.lmmx..
..xx..xmmjx.mmjx.
.xppxxxjmmlxjmmlx
.xlllllllllmjmmlx
..xxx.xmlmlxjmmlx
.....xlmmjx.mmjx.
..xxxplmjx.lmmx..
.xplllmjx.plmx...
..xxxxx..xxxx....
.................
.................
.................
`)
stamp('ui/btn_swap', `
.................
.........xx......
.........xwx.....
........xxwgx....
...xxxxxggwhgx...
..xwhhhhhhwhgyx..
.xggyyyyggygox...
.xbx.....xyox....
..x..xx..xxx.....
....xwx......xxx.
...xwhx.....xpmx.
..xwhhxxxxxxpljx.
.xwhhhllllllmjx..
..xyggmmmmjjjx...
...xygx.xxxxx....
....xxx..........
.................
`)
stamp('ui/btn_use', `
...x.....x.......
....x..xx.x.x....
......xwhx.......
..xx..xwgx..xx...
......xhgx.......
....x.xhgx..x....
......xhgxxx.....
......xhgxwhxx...
..xxx.xhghggwhxx.
.xwhgxhhgggggghx.
..xwhghhggggggyx.
...xhghggggggyyx.
....xgggggggyyx..
.....xyyyyyyyx...
.....xmmmmmmmx...
.....xjjjjjjjx...
......xxxxxxx....
`)
stamp('ui/btn_skill', `
...........xx....
..........xwx....
....xx...xwlx....
...xp...xwlmx....
..xmx..xwlmx.....
.xmx..xwlmx..x...
.xjx.xwlmmxxxpx..
..x.xwpllllmmpx..
...xwllmmjmlmx...
...xjjjjxmlmx....
....xxxxxmmx..x..
.......xmlx..xmx.
......xmlx..xmx..
......xlx..xmx...
.....xlx...x.....
.....xx..........
.................
`)
const TAU=Math.PI*2
function sheet(name,w,h,cols,count,ax,ay,unit,paint) {
  const W=w*cols,H=h*Math.ceil(count/cols)
  const rows=Array.from({length:H},()=>Array(W).fill('.'))
  for(let frame=0;frame<count;frame++){
    const x0=frame%cols*w,y0=Math.floor(frame/cols)*h
    const pixel=(x,y,c)=>{
      const px=ax+Math.round(x)*unit,py=ay+Math.round(y)*unit
      for(let j=0;j<unit;j++) for(let i=0;i<unit;i++) if(px+i>=0&&px+i<w&&py+j>=0&&py+j<h)
        rows[y0+py+j][x0+px+i]=c
    }
    const disc=(x,y,r,c,sy=1)=>{
      if (r<0) return
      for(let j=-Math.floor(r*sy);j<=r*sy;j++) for(let i=-Math.floor(r);i<=r;i++)
        if (i*i+j*j/(sy*sy)<=r*r) pixel(x+i,y+j,c)
    }
    const ray=(x,y,a,len,c,width=1)=>{
      for(let i=0;i<=len;i+=.55) disc(x+i*Math.cos(a),y+i*Math.sin(a),Math.max(0,width*(1-i/(len+1))-.1),c)
    }
    const arc=(x,y,r,start,end,c,sy=1)=>{
      for(let a=start;a<=end;a+=.44/Math.max(r,1))
        pixel(x+Math.cos(a)*r,y+Math.sin(a)*r*sy,c)
    }
    const star=(x,y,r,c='h')=>{
      if(r<.25)return
      for(let k=0;k<4;k++) ray(x,y,k*TAU/4,r*(k%2?1:.77),c,r*.23)
      disc(x,y,Math.max(0,r*.35),'w')
    }
    paint({pixel,disc,ray,arc,star},frame,frame/count)
  }
  write(name,W,H,rows)
}
sheet('fx/light_orb',14,14,2,2,7,7,1,({pixel,disc,arc,star},i)=>{
  disc(0,0,6,'x');disc(0,0,5.6,'y');disc(0,-1,4.8,'h')
  disc(0,0,4.5,'J');arc(0,0,4.3,0,Math.PI,'m')
  disc(0,0,3.4,'h');disc(-1,-1,2.7,'J')
  star(-2,-2,1.7+i,'p');pixel(3,2,'w')
})
// Clipped arcs and a fan of shards give the hit a direction without obscuring the enemy.
sheet('pfx/crit',216,136,4,11,84,80,2,({disc,star,arc,ray},f,t)=>{
  const r=6+27*(1-(1-t)**3)
  if(f<5){
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+t*1.75
      arc(0,0,r,a,a+1.25-t*2,'y')
      arc(0,0,r-1,a+.1,a+.88-t,'w')
    }
    ray(0,0,-.47,43-55*t,'y',4-f*.65)
    ray(0,0,-.47,37-58*t,'w',2-f*.31)
    ray(0,0,Math.PI-.47,24-45*t,'g',2)
    star(0,0,(15-f*3),'h')
  }
  for(let i=0;i<19;i++){
    const k=(i*19%23)/23, a=TAU*i/19-.29
    const d=(5+18*k)+(1-(1-t)**2)*(13+12*k)
    const x=Math.cos(a)*d,y=Math.sin(a)*d*.62+t*t*8
    if(t>.66+.33*k)continue
    ray(x,y,a,Math.max(0,(1-t*1.6)*(4+k*5)),i%3?'g':'l',1.6-1.4*t)
    if(i%3===0)star(x,y,3.1*(1-t),'w')
  }
})
// Golden motes curl upward around a jade crescent when a pickup is collected.
sheet('pfx/pick',112,108,4,16,56,54,2,({arc,star,disc},f,t)=>{
  const r=5+18*(1-(1-t)**3),y=-2-t*13
  if(f<7) {
    for (let i=0;i<4;i++){
      const a=i*TAU/4+t*2
      arc(0,0,r,a,a+1.4-2.9*t,i%2?'l':'g',.65)
    }
    star(0,-2,6*(1-f/7),'w')
  }
  if(f>1 && f<11){
    const a=.6+f*.05
    for (let k=0;k<3;k++) arc(0,y,8-k,a+k*.4,4.45-k*.4,k===2?'y':'h')
    star(3,y-1,2,'l')
  }
  for(let i=0;i<10;i++){
    const k=(i*7%11)/11,a=i*TAU/10+t,t1=(t-k*.22)/.8
    if(t1<0||t1>1)continue
    const x=(6+16*(1-(1-t1)**3))*Math.cos(a),y=12*Math.sin(a)-t1*t1*15
    star(x,y,(1+2*k)*Math.sin(t1*Math.PI),i%3?'h':'l')
  }
})
// An expanding ground wave, eight curling flame lobes and a second lighter inner crest.
sheet('pfx/boom',224,200,5,13,112,100,2,({pixel,disc,arc,ray,star},f,t)=>{
  const k=1-(1-t)**3
  const r=7+45*k
  if(f<9){
    for(let i=0;i<10;i++){
      const a=i*TAU/10+.02
      arc(0,2,r,a,a+.61-t*.7,'g',.49)
      arc(0,1,r-2,a+.05,a+.47-t*.62,'o',.49)
      arc(0,0,r*.85,a+.08,a+.59-t*.73,'y')
    }
  }
  if (f<9) {
    for(let z=0;z<4;z++) for(let i=0;i<9;i++){
      const a=i*TAU/9-1.1+t*1.4, d=(5+16*k)*(1-.09*z)
      const x=d*Math.cos(a),y=d*Math.sin(a)*.85-t*7
      const size=(7+4*Math.sin(t*6))*(1-t*.84)-z*2
      disc(x,y,size,['S','o','g','w'][z])
      if(z>0)ray(x,y,a+.6,Math.max(0,13-20*t-z),['S','o','g','w'][z],size*.4)
    }
    if(f<4)star(0,0,17-f*3,'w')
  }
  for(let i=0;i<28;i++) {
    const m=(i*17%29)/29,a=i*TAU/28+.2
    if(t>.76+.24*m)continue
    const q=(8+40*k)*(.75+.25*m),x=q*Math.cos(a),y=q*Math.sin(a)*.74-9*t+12*t*t
    if(i%4===0)star(x,y,3*(1-t)+.4,'h')
    else ray(x,y,a,Math.max(0,7-11*t),i%2?'o':'g',Math.max(.8,2-t*2))
  }
})
// Reserved legacy puff sheet. Kept at the original pitch even when the effect is disabled.
sheet('pfx/poof',112,92,5,20,56,62,2,({disc,star},f,t)=>{
  for(let j=0;j<4;j++)for(let i=0;i<9;i++){
    const k=(i*7%11)/11,a=i*TAU/9-.4,d=(2+17*(1-(1-t)**3))*(.7+.3*k)
    const x=d*Math.cos(a),y=d*Math.sin(a)*.5-17*t
    const r=(4+4*Math.sin(Math.PI*t))*(1-t)*(.8+k*.35)-j*1.4
    disc(x,y-j*.5,r,['D','L','M','P'][j])
    if(j===3 && t<.62) star(x*1.4,y*1.4-4,Math.max(0,1.8-t*3),'g')
  }
})
