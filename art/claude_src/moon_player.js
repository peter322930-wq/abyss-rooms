// Moon court • character animation source. Node.js, no dependencies.
// node art/claude_src/moon_player.js [--preview]
// 48×48. Foot line 42; hat, chest, greaves at (24,15), (24,28), (24,38).
// Weapons, character highlights, invulnerability, ground shadows and aura belong to the engine.
'use strict'
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib')
const dest = path.resolve(__dirname, '../claude/player')
const size = 48
function png(file, w, h, pixels) {
  const int = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n>>>0); return b }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type),data])
    let crc=0xffffffff
    for (const n of body) { crc^=n; for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1) ? 0xedb88320:0) }
    return Buffer.concat([int(data.length),body,int(~crc)])
  }
  const rows=Buffer.alloc((1+w*4)*h)
  for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const c=pixels[y*w+x]
    if (c) rows.writeUInt32BE(parseInt(c+'ff',16),(w*4+1)*y+1+x*4)
  }
  fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([int(w),int(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}
const ink='080d20', voidBlue='090e26', black='04081a', white='fffde0'
const bronze='81402c', umber='4b272c', gold='f4a83e', sun='ffe36f', silver='faffff'
const shades = {
  player:      '10183d 192861 1e429b 285bc5 4c8aea afd7ff ffd53c',
  ranger:      '102832 14483c 27714e 429656 9bcc55 ebfc8e caff8b',
  frost:       '173255 1e517e 308bb9 65cbea b5ecff f9ffff 63faff',
  ember:       '2c1429 772338 a3322a e65729 ff9741 ffe17c ffa235',
  ninja:       '15132d 272541 3c3a5d 5d5981 8b85ac d9cef0 ff8476',
  engineer:    '391e29 713b29 aa5a23 d98a2a fac14b fff0a6 83fff2',
  astral:      '201349 362067 57299f 8b45cf b177fa e7c4ff ffe787',
  lantern:     '132633 184442 21765e 3fad78 84d875 d5f87f e1ff69',
  prism:       '2c1652 3b338f 6751d9 a175ff f7b4fc ffeeff fcfbff',
  abyss:       '180f2c 2b1742 442063 702990 b047cb f89dff f484ff',
  lanternmaid: '172349 174692 1c79bd 31bcea 8ff3ff f3ffff 30b4de',
  inkmiko:     '160e2b 2c1a3b 463054 64465f 906581 f7abba e23746'
}
// A plotting basis for articulated body parts. Each stroke is quantized on the target pixel grid.
let ox,oy,xx,xy,canvas
function basis(x=0,y=0,q=0) { ox=x;oy=y;xx=[1,0,-1,0][q];xy=[0,1,0,-1][q] }
function dot(c,x,y) {
  const u=ox+x*xx-y*xy,v=oy+y*xx+x*xy
  if(u>=0&&v>=0&&u<size&&v<size)canvas[v*size+u]=c
}
function line(c,...p) {
  for(let i=0;i+3<p.length;i+=2) {
    const x=p[i],y=p[i+1],dx=p[i+2]-x,dy=p[i+3]-y,n=Math.max(Math.abs(dx),Math.abs(dy))||1
    for(let k=0;k<=n;k++)dot(c,x+Math.round(k*dx/n),y+Math.round(k*dy/n))
  }
}
function box(c,x,y,w,h){ for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(c,x+i,y+j) }
function poly(c,...p) {
  const ys=p.filter((_,i)=>i%2)
  for(let y=Math.min(...ys);y<=Math.max(...ys);y++) {
    const xs=[]
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>y)!==(p[j+1]>y))
      xs.push(p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1]))
    xs.sort((a,b)=>a-b)
    for(let k=0;k<xs.length;k+=2) for(let x=Math.ceil(xs[k]);x<=xs[k+1];x++)dot(c,x,y)
  }
  line(c,...p,p[0],p[1])
}
function oval(c,x,y,rx,ry) {
  for(let j=-ry;j<=ry;j++){
    const span=Math.floor(rx*Math.sqrt(1-(j/(ry+.22))**2))
    box(c,x-span,y+j,span*2+1,1)
  }
}
function gem(x,y,c,light=white) {
  poly(ink,x-2,y,x,y-3,x+2,y,x,y+3)
  poly(c,x-1,y,x,y-2,x+1,y,x,y+2);dot(light,x,y-1)
}
function star(x,y,c=white,n=2) { line(c,x-n+1,y,x+n-1,y);line(c,x,y-n,x,y+n);dot(silver,x,y) }
function outlined() {
  const p=canvas.slice()
  for(let i=0;i<p.length;i++)if(!p[i]&&(canvas[i-48]||canvas[i+48]||(i%48&&canvas[i-1])||(i%48!==47&&canvas[i+1])))p[i]=ink
  return p
}
// Dusk, shadow, local colour, lit fold, edge, glint, eye
let D,S,M,L,H,W,E,kind,pose,f,hurt,running,sway,lift
const red='cc2543',pink='ff5163', ruby='781738', rose='ffb583', skin='ffdda7', blush='fc8682'
function eye(x,y,c=E) {
  if(hurt){ line(c,x-1,y,x+1,y+1,x-1,y+2);dot(white,x+1,y+1);return }
  box('221e30',x-1,y-1,4,6)
  box(c,x,y,2,4);box(white,x,y,1,2)
  dot('fff8a6',x+1,y+1);dot('9f6c23',x,y+4)
}
function face(){
  // Visor offset towards the aiming side
  poly(black,-5,1,-1,-3,7,-6,10,-3,10,4,7,7,1,8,-5,6)
  poly(voidBlue,-4,4,0,2,6,1,9,-1,9,4,6,6,1,7,-4,5)
  eye(1,3);eye(7,2)
}
// Twin ceremonial streamers. Fixed knot, independent tip motion, embroidered lozenge and hem.
function streamer(x,y,dy,flap,back) {
  const ninja=kind==='ninja'
  const a=ninja?ruby:S,b=ninja?red:L,c=ninja?pink:H
  const long=back?4:1
  const yy=(u)=>Math.round(y+(dy*(x-u)/(x-long-1))+flap*Math.sin((x-u)*.30))
  for(let u=long+2;u<=x;u++) {
    const d=u-long, j=yy(u)+Math.max(0,Math.round((6-d)*.52))
    const half=d<8 ? 2:1
    box(ink,u,j-half-1,1,half*2+3)
    box(a,u,j-half,1,half*2+1)
    line(b,u,j-half,u,j)
    if(d<8) {
      dot(gold,u,j+2);dot(sun,u,j-2)
      if(d===2||d===7)box(gold,u,j-2,1,5)
      if(d===4||d===5)dot(sun,u,j)
      if(d===3||d===6)dot(c,u,j-1)
    } else if (d<12||u>x-2)dot(c,u,j-1)
  }
  line(a,long+1,yy(long+2)+4,long+2,yy(long+2)+3)
  dot(sun,long+1,yy(long+2)+3)
}
// The two tails share a knot but the tips of the silk travel out of phase.
function silkTail(points,diamond){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    poly(ink,x,y-2,u,v-2,u,v+2,x,y+2)
    poly(S,x,y-1,u,v-1,u,v+1,x,y+1)
    line(M,x,y,u,v);line(i===1?L:H,x,y-1,u,v-1)
  }
  const [x,y]=points.at(-1)
  // A thin brass diamond and a folded-back corner in each embroidered tip.
  poly(D,x-5,y+3,x-2,y-2,x+4,y-3,x+1,y+2,x+1,y+4,x-2,y+3)
  poly(L,x-4,y+2,x-1,y-2,x+3,y-2,x,y+3)
  line(gold,x-4,y+2,x-1,y-2,x+3,y-2,x,y+3,x-4,y+2)
  line(sun,x-3,y+1,x-1,y-2,x+2,y-2)
  dot(diamond?white:sun,x-1,y);dot(gold,x-1,y+1)
}
function scarf(){
  if(kind==='player'){
    const z=running?[1,0,-1,0][f]:hurt?2:f?-1:0
    silkTail([[21,25],[16,29+z],[11,30+sway],[8,(running?30:34)+sway]],false)
    silkTail([[20,24],[15,25+z],[10,24-sway],[6,(running?20:23)-sway]],true)
    return
  }
  streamer(21,27,running?4+sway:7+sway, running?-sway:1+sway,true)
  streamer(20,25,running?-5+sway:-1+sway, -1-sway,false)
}
function hood() {
  // Gathered hood. Dark blue folds are tucked under a silk headband.
  poly(D,-16,2,-12,-4,-7,-8,-2,-10,4,-10,8,-8,11,-5,12,0,11,5,8,8,1,10,-8,9,-13,6,-12,1)
  poly(S,-15,1,-10,-5,-4,-9,3,-9,8,-7,11,-4,0,-1,-5,5,-10,7,-12,5,-10,-1)
  poly(M,-14,0,-10,-5,-4,-9,2,-9,7,-7,9,-4,1,-2,-6,4,-10,4,-8,-2,-11,0)
  poly(L,-11,-4,-7,-7,-3,-9,3,-9,6,-7,6,-5,1,-3,-4,-1,-8,-2)
  poly(H,-9,-5,-4,-9,1,-9,5,-7,0,-7,-3,-5,-5,-5)
  line(W,-4,-9,0,-9,4,-8);dot(W,-8,-6)
  line(L,-14,0,-11,-3,-8,-3)
  line(D,-12,2,-9,-1,-8,-2)
  line(M,-10,1,-9,0,-6,0);line(L,-11,5,-8,5,-6,4)
  line(H,-12,-3,-10,-4);dot(W,-4,-4);dot(H,-6,-1)
  line(D,-11,6,-5,8,1,8);line(M,-9,6,-5,7,1,8)
  face()
  poly('364263',-8,5,-5,0,0,-4,6,-7,10,-5,11,-2,8,-3,2,0,-4,5,-5,7)
  poly('7c86ab',-8,4,-5,0,0,-4,6,-7,9,-5,10,-3,6,-3,1,0,-5,5)
  poly('bcc1d5',-5,0,-1,-4,4,-6,8,-6,10,-3,6,-3,1,0,-2,2)
  poly('ffe4b2',0,-4,5,-7,8,-6,10,-3,6,-3,3,-2)
  line(white,2,-5,5,-7,7,-7)
  line('ac8548',1,-4,3,-2);line(white,2,-5,4,-3)
  line('e1ecff',-5,0,-2,-3);dot('acbee0',-7,3)
  line(S,-5,7,0,9,8,7);line(L,2,8,7,7,10,5);dot(W,9,5)
  if(kind==='player'){
    line(H,1,-8,3,-7,4,-6)
    dot(W,2,-8);dot(W,0,-4)
  }
}
function leaf(x,y,d,t) {
  poly(ink,x,y,x+d*2,y-5,x+d*8,y-7,x+d*6,y-2,x+d*3,y)
  poly(t,x,y-1,x+d*3,y-5,x+d*7,y-6,x+d*5,y-2)
  line('e3ff88',x+d,y-1,x+6*d,y-5);line('6eba49',x+d*4,y-2,x+d*6,y-3)
}
function lantern(x,y,c='dcff67'){
  line(bronze,x-2,y-4,x,y-7,x+2,y-4)
  box(ink,x-4,y-3,9,7);box(bronze,x-3,y-4,7,9)
  box('819534',x-3,y-2,7,5);box(c,x-2,y-2,5,5);box(white,x-1,y-1,3,3)
  line(gold,x-3,y-4,x+3,y-4);box(sun,x-2,y-4,3,1);line(gold,x-3,y+3,x+3,y+3)
  box(red,x,y+5,1,3);dot(gold,x,y+5)
}
function hoodVariants(){
  if(kind==='ranger'){
    poly(S,-10,-2,-15,-7,-9,-6,-5,-4)
    hood()
    poly(M,-8,6,-4,3,2,6,8,5,5,9,-2,9)
    line(H,-6,5,-1,7,5,6,8,5)
    leaf(-9,-4,-1,'8db72f');leaf(-10,-3,-1,'448941')
    box(gold,-11,-4,3,3);dot(white,-10,-4)
  } else if(kind==='lantern'){
    oval(S,0,0,10,9);face()
    poly(D,-15,0,-8,-5,-2,-9,2,-9,10,-5,15,-2,11,-1,4,0,-7,2)
    poly('a35b32',-15,-1,-2,-9,2,-9,14,-3,7,-2,-6,0)
    poly('df9e45',-14,-1,-2,-9,2,-9,10,-5,2,-4,-3,-3)
    line('ffe094',-13,-2,-2,-9,2,-9,9,-6)
    for (let i=-2;i<=2;i++)line('b6722f',0,-8,i*4,-3)
    line(gold,-15,0,-9,0,11,-3,14,-3);box(sun,-10,-1,5,1)
    box('c4393b',-2,-10,5,2);dot(white,-1,-10)
    line(gold,-11,0,-11,6);box(red,-12,5,3,4);dot(sun,-11,5)
    leaf(-3,-7,-1,'92bd3a')
  } else if(kind==='astral'){
    oval(S,0,2,10,8);face()
    poly(D,-15,1,-9,-3,-4,-10,-8,-13,-3,-14,3,-12,9,-5,14,-3,10,-1,0,1,-10,3)
    poly(M,-14,0,-7,-4,-4,-10,-8,-13,-3,-14,2,-12,7,-5,12,-3,0,-1)
    poly(L,-8,-13,-3,-14,2,-12,-1,-11,-4,-11)
    poly(L,-8,-4,-4,-9,0,-8,-2,-5)
    line(H,-7,-13,-3,-14,2,-12);line(W,-5,-14,-3,-14)
    line(sun,-14,1,-7,0,5,-2,12,-3)
    line(gold,-7,-4,0,-6,7,-6);line(white,-2,-6,1,-6)
    oval(sun,4,-6,3,3);oval(M,5,-7,2,2);dot(white,2,-7)
    line(gold,-11,1,-11,6);star(-11,7,sun,3);star(-5,-3,white,1)
    line(gold,-8,-13,-10,-9);star(-10,-8,sun,2)
  } else hood()
}
function crystal(x,y,dx,dy,c1,c2,c3){
  poly(ink,x-3,y-2,x+dx,y+dy,x+3,y-1,x,y+2)
  poly(c1,x-2,y-2,x+dx,y+dy+1,x+2,y-1,x,y+1)
  poly(c2,x-2,y-2,x+dx,y+dy+1,x,y+1)
  line(c3,x-2,y-2,x+dx,y+dy+1)
}
function knight(){
  const ice=kind==='frost', prism=kind==='prism'
  const rainbow=["f95aa6","ffb067","fff783","6effc7","78daff","ad8eff"]
  const i=(f+1)%6
  if(prism){
    crystal(3,-7,4,-7,rainbow[i],rainbow[(i+1)%6],white)
    crystal(-4,-7,-3,-7,rainbow[(i+2)%6],rainbow[(i+3)%6],white)
  } else if(ice){
    crystal(-3,-6,-6,-8,M,H,W);crystal(2,-8,-2,-6,M,H,W)
  }
  poly(D,-11,3,-10,-5,-5,-9,2,-10,8,-7,11,-2,10,6,6,9,-4,9,-10,6)
  poly(S,-10,1,-9,-5,-4,-8,2,-9,8,-6,10,-2,-1,2,-4,7,-9,5)
  poly(M,-10,-2,-8,-6,-2,-9,4,-8,9,-4,0,-2,-6,1)
  poly(L,-9,-4,-5,-8,1,-9,5,-7,-3,-4)
  line(H,-8,-6,-4,-8,1,-9,5,-7);box(W,-5,-8,3,1)
  poly(black,-4,1,2,0,10,-2,10,3,6,7,0,7,-4,5)
  poly(E,-3,2,3,3,8,0,9,1,5,4,1,4);box(white,0,2,3,1);dot(silver,7,2)
  poly(S,-5,4,4,6,10,3,9,7,5,9,-4,7)
  line(L,-4,4,4,6,10,3);line(H,6,5,9,4)
  line(D,1,6,2,7);line(D,-2,5,-1,6)
  const edge=ice?'eefaff':prism?'faf7ff':sun
  poly(L,-5,0,0,-3,3,-7,6,-4,10,-3,4,0,3,3,2,0)
  line(edge,-5,0,0,-2,3,-5,6,-3,10,-3)
  gem(3,-3,ice?'62ebfb':prism?'ff7ba5':'ff582e')
  // Bevel and reflected glint on the helmet's cheek.
  line(S,-9,0,-7,2,-7,5,-5,6)
  line(L,-8,-2,-6,-3,-5,-3)
  line(H,-6,-3,-4,-4);dot(W,-4,-5)
  line(D,8,5,5,7,4,8);dot(W,7,5)
  if(ice){
    crystal(-9,2,-7,-8,M,H,W);crystal(-8,6,-8,-6,S,L,W)
    line(W,-10,-3,-7,-4,-2,-4);star(-6,-5,W,2)
    line(L,7,-5,13,-9,10,-4);line(W,8,-5,13,-9)
  } else if(prism){
    crystal(-8,4,-9,-7,'6032ac',rainbow[i],silver)
    crystal(-8,1,-6,-11,'6541ab',rainbow[(i+3)%6],silver)
    gem(-8,2,white)
    line(rainbow[(i+5)%6],-6,6,-3,8,1,8)
    line(rainbow[(i+1)%6],-7,-5,-4,-7,1,-8)
  } else {
    // Horns curving around a cast-iron faceguard.
    for(const sign of [-1,1]){
      const x=sign>0?8:-8
      poly(bronze,x,-2,x+6*sign,-5,x+7*sign,-13,x+3*sign,-8,x,-7,x-2*sign,-4)
      poly('f1b472',x,-4,x+5*sign,-6,x+7*sign,-13,x+3*sign,-8,x,-7)
      line('ffedb5',x,-7,x+3*sign,-8,x+7*sign,-13)
      line(bronze,x+3*sign,-7,x+4*sign,-5)
      line(gold,x,-7,x-2*sign,-4,x,-2)
    }
    line('ff7d23',-10,1,-6,2,-8,3,-6,6);dot('ffdf57',-9,1)
    poly('f25421',-5,-8,-6,-13,-2,-10,0,-14,1,-9)
    poly('ffe159',-4,-9,-5,-11,-1,-9,-1,-11,0,-9)
  }
}
function night(){
  const crown=kind==='abyss'
  if(!crown){
    oval(D,-6,-9,5,4);oval(M,-7,-10,4,2);line(H,-9,-11,-7,-12,-5,-12)
    line(red,-9,-8,-3,-10);line(pink,-9,-9,-4,-10)
  }
  oval(D,0,0,11,10)
  poly(S,-10,2,-10,-3,-7,-7,-1,-9,5,-8,9,-5,10,1,6,6,-7,6)
  poly(M,-10,-2,-7,-6,-2,-9,3,-8,6,-6,0,-4,-7,-2)
  line(L,-8,-5,-3,-8,3,-8);line(H,-6,-7,-3,-8)
  face()
  line(L,-8,-3,-6,-4,-3,-4)
  line(S,-9,0,-7,-2,-5,-2)
  dot(H,-4,-5)
  if(crown){
    // Crown, violet gemstone, fan-shaped mantle pin
    poly(bronze,-12,-10,-6,-7,-6,-13,0,-8,4,-14,7,-9,12,-13,10,-4,4,-1,-9,0)
    poly(gold,-12,-10,-6,-6,-6,-13,0,-7,4,-14,7,-8,12,-13,9,-5,3,-3,-9,-1)
    poly(D,-9,-6,-5,-4,-4,-9,0,-5,3,-8,7,-6,10,-9,9,-6,4,-4,-8,-2)
    line(sun,-12,-10,-6,-6,-6,-13,0,-7,4,-14,7,-8,12,-13)
    line(white,-10,-1,2,-3,9,-5)
    gem(3,-6,'e84eff');gem(-6,-4,'ba69ee')
    line(gold,-10,-2,-8,5,-2,8);line(sun,-9,-2,-7,4);dot(white,-8,0)
    line(gold,5,8,9,6,10,4)
  } else {
    // Mask, vermilion scarf and inset plate
    poly('e5a26f',-2,1,3,0,10,-1,10,2,4,4,-2,4)
    line(ink,-2,1,2,2,3,1);box(ink,1,2,2,2);line(ink,7,1,9,0);box(ink,7,1,2,2)
    if(!hurt){ dot(white,2,2);dot(white,8,1) }
    poly(D,-5,4,1,4,6,3,10,3,8,7,3,9,-5,8)
    line(L,-4,5,5,3,9,3);line(M,1,6,5,5)
    poly('7777a1',-4,-3,7,-5,10,-2,1,0,-4,0)
    line('d5e6ee',-3,-3,6,-5,9,-3)
    line('393b58',1,-2,3,-4,4,-3,2,-1,5,-2)
    line(red,-10,5,-1,9,6,8,9,6);line(pink,-9,5,-4,7)
    box(red,-12,4,4,4);dot(pink,-11,5)
  }
}
function gearHead(){
  poly(D,-10,4,-10,-3,-7,-8,-1,-10,6,-8,9,-3,9,5,5,9,-4,9)
  face()
  poly(M,-10,0,-9,-5,-4,-9,2,-10,8,-7,10,-3,4,-2,-7,2)
  poly(L,-10,-2,-7,-6,-3,-9,2,-9,6,-7,0,-4)
  line(H,-9,-4,-5,-8,2,-9,7,-7);line(W,-6,-7,-4,-8,-2,-8)
  poly(H,-3,-9,0,-10,4,-5,4,-3,1,-3)
  line(sun,-2,-9,1,-9,4,-4)
  poly(umber,-11,2,-6,1,8,-3,12,-3,12,0,-10,5)
  line(gold,-10,2,5,-2,12,-3);line(sun,-9,2,-7,2)
  for(const x of [1,8]){
    const y=x===1?3:2
    oval(ink,x,y,4,4);oval('c37624',x,y,3,3);oval('235d7d',x,y,2,2)
    box('1daac3',x-1,y-1,3,2);line('7cffff',x-2,y+1,x,y-1,x+1,y-1)
    dot(white,x-1,y-1);line(sun,x-1,y-3,x+1,y-3)
  }
  oval(ink,-9,2,3,4);oval(gold,-9,2,2,3);box('70372f',-10,1,3,3);dot(sun,-9,1)
  line(M,-4,6,2,8,8,7)
  line(W,-6,-6,-5,-7,-3,-7)
  line(S,6,-7,8,-5,8,-4);dot(bronze,-7,-3);dot(white,-8,-3)
  line(umber,-7,6,-4,7);dot(gold,3,7)
}
function maiden(){
  const maid=kind==='lanternmaid'
  oval(D,0,0,11,10)
  poly(rose,-6,-3,10,-3,10,4,6,8,-1,8,-6,5)
  poly(skin,-5,-1,9,-2,9,5,5,8,-2,7,-5,4)
  for(const x of [1,7]){
    const y=x===1?2:1
    if(hurt)line(ink,x-1,y+1,x+1,y+2,x-1,y+3)
    else {
      line(D,x-1,y,x+2,y-1);box(D,x,y,2,4);box(E,x,y+2,2,2);dot(silver,x,y)
    }
    box(blush,x-2,y+3,2,1)
  }
  dot('b54c54',5,6)
  poly(S,-10,6,-11,-3,-7,-8,0,-10,7,-8,11,-4,11,2,8,-2,4,1,5,-3,-1,1,-1,-1,-5,5,-5,9,-8,7)
  poly(M,-10,0,-9,-5,-5,-8,1,-9,6,-8,9,-5,5,-6,2,-4,-3,-3,-5,2,-6,-1,-9,4)
  line(L,-10,-3,-7,-6,-1,-8,4,-8,8,-6)
  line(H,-8,-5,-6,-6);line(H,-5,-5,-1,-6);box(H,1,-6,3,1)
  line(L,-8,1,-9,5,-8,7);line(L,-4,0,-7,5);dot(H,-6,3)
  line(S,-9,-3,-7,-4,-4,-5)
  line(H,-6,-5,-3,-6,-2,-6)
  line(L,-3,-3,-5,-1,-6,1)
  dot(W,-1,-6);dot(W,5,-6)
  if(maid){
    for(let i=0;i<6;i++){
      const x=-9+i*3,y=[-5,-8,-10,-11,-10,-8][i]
      oval('a2bdd7',x,y,2,3);oval(silver,x,y-1,2,2)
    }
    line(D,-10,-3,-5,-7,0,-8,5,-6)
    poly(ruby,-10,-3,-15,-5,-14,1,-10,0,-7,2,-6,-3)
    box(red,-12,-3,3,3);dot(white,-11,-3);box(gold,-11,-1,2,2)
  } else {
    line('bf2436',-9,-6,-6,-9,0,-10,6,-9)
    line(gold,-8,0,-13,-9);star(-13,-9,sun)
    for(const [x,y] of [[-12,-3],[-10,-6],[-7,-4],[-8,-1],[-11,0]]) {
      oval(red,x,y,2,2);dot(pink,x-1,y-1)
    }
    oval(sun,-10,-3,1,1);dot(white,-10,-3)
    line(gold,-11,2,-11,9);box('fff6dc',-12,4,3,4);dot(red,-11,6);box(red,-11,9,2,3)
  }
}
function head(){
  if(['frost','prism','ember'].includes(kind))knight()
  else if(['ninja','abyss'].includes(kind))night()
  else if(kind==='engineer')gearHead()
  else if(['lanternmaid','inkmiko'].includes(kind))maiden()
  else hoodVariants()
}
function cloak(){
  // Secondary motion is delayed by one step relative to the shoulders.
  const tip=running ? 3+f%2 : 8+sway
  const y=running ? 33+sway : 37+sway
  if(kind==='player'||kind==='ninja'){ scarf(); return }
  if(kind==='engineer'){
    poly(ink,9,19,18,17,21,20,20,34,10,34,8,30)
    box('584551',10,20,9,13);box('292a43',11,21,6,11)
    box('779397',9,18,3,14);line('c1e6cc',9,19,9,28);box(gold,9,22,4,2)
    box('207494',13,26,4,5);box('75ffff',14,26,1,4)
    box(bronze,8,17,5,3);box(gold,8,17,5,1)
    line(ink,11,16,9,11);box(sun,8,10,2,2)
    box(gold,9,31,5,2);return
  }
  if(kind==='lanternmaid'||kind==='inkmiko'){
    const a=kind==='inkmiko'
    const tx=running?5:10,ty=running?25-sway:35+sway
    poly(D,20,9,12,16,12,21,tx-3,ty-3,tx+1,ty-4,tx,ty,tx+7,ty-4,22,20)
    poly(M,16,14,13,21,tx,ty-5,tx+4,ty-6,tx+2,ty-3,tx+8,ty-8,20,20)
    line(L,15,20,tx+2,ty-6);line(H,14,19,12,22)
    if(a){
      poly(D,31,14,34,18,39,33,36,31,37,37,30,32,28,18)
      line(M,32,20,36,31);line(L,31,18,34,27)
    }else{
      poly(ruby,19,29,tip-2,y-4,tip+2,y-3,tip,y+1,19,31)
      line(pink,17,29,tip,y-4)
    }
    return
  }
  if(kind==='prism'){
    const shades=['ff65aa','ffc65c','9ffb8b','6bf9ff','7b9cfc']
    for(let i=0;i<4;i++){
      const c=shades[(i+f)%5]
      crystal(17,29+i*2,-13+i,-10+i*4+sway,M,c,W)
    }
    return
  }
  poly(ink,21,21,15,24,tip, y-2,tip+6,y-3,tip+5,y,tip+10,y-2,27,34,30,23)
  poly(D,21,23,14,25,tip+1,y-3,tip+7,y-4,tip+6,y-1,20,34,26,34)
  poly(S,17,24,tip+1,y-3,tip+7,y-5,tip+6,y-2,19,30)
  line(M,17,24,tip+2,y-4);line(H,14,26,tip+3,y-5)
  line(kind==='abyss'||kind==='astral'?sun:L,tip+2,y-3,tip+7,y-4,tip+6,y-1,tip+11,y-3)
  if(kind==='ranger'){ leaf(16,27,-1,'8cca58');leaf(19,27,-1,'56a139') }
  if(kind==='abyss'){ box(gold,tip+5,y-1,1,3);dot(white,tip+5,y+1) }
  if(kind==='ember'){ line(gold,tip+1,y-5,tip+5,y-7,tip+4,y-4,tip+9,y-7);dot(sun,tip+1,y-4) }
}
function boot(x,y,near,kx,ky) {
  const plate=kind==='frost'||kind==='ember'||kind==='prism'
  const leather=plate?S:near?'583035':'361e2b',lit=plate?H:near?'b57548':'87503a'
  // A bent knee and a planted heel have different silhouettes.
  poly(ink,kx-3,ky-3,kx+2,ky-3,kx+3,ky,x+2,y-4,x+5,y-3,x+5,y,x-3,y,x-3,y-4,kx-3,ky)
  poly(D,kx-2,ky-3,kx+2,ky-2,x+1,y-3,x-2,y-3)
  poly(leather,x-2,y-5,x+1,y-5,x+1,y-3,x+4,y-2,x+4,y-1,x-2,y-1)
  line(lit,x-2,y-5,x+1,y-5);line(lit,x+1,y-3,x+3,y-2)
  line(plate?M:'35202a',x-2,y-1,x+1,y-1)
  if(near){dot(gold,x-1,y-4);dot(plate?W:rose,x+2,y-3);dot(plate?L:'965b44',x+2,y-2)}
  if(kind==='inkmiko')line(white,x-2,y-4,x+1,y-4)
}
function feet(){
  // Contact / passing / opposite contact / passing. Front leg crosses over the rear leg.
  const far=[[31,41,29,34],[24,42,26,34],[14,39,23,35],[29,37,31,33]]
  const near=[[14,39,22,35],[27,37,28,33],[31,42,30,34],[21,42,23,34]]
  const a=running?far[f]:hurt?[32,40,30,35]:[29,41,28,34]
  const b=running?near[f]:hurt?[18,42,20,35]:[18,42,21,34]
  boot(a[0],a[1],false,a[2],a[3]);boot(b[0],b[1],true,b[2],b[3])
}
function torso(){
  const skirt=kind==='inkmiko'||kind==='lanternmaid'
  const robe=skirt||kind==='astral'||kind==='abyss'
  const bottom=robe?38:36, left=running?13:16
  poly(ink,19,22,29,22,32,30,35,bottom-1,29,bottom+1,25,35,21,bottom+1,left-1,bottom-1,18,28)
  poly(D,20,23,29,23,31,30,34,bottom-1,29,bottom,25,34,21,bottom,left,bottom-1)
  poly(M,20,25,29,24,30,30,33,bottom-1,29,bottom,25,33,21,bottom,left,bottom-1,20,31)
  poly(S,19,27,24,28,21,bottom-1,left,bottom-1);line(L,24,31,21,bottom-2)
  line(H,29,28,30,32,32,bottom-2)
  if(skirt) {
    if(kind==='inkmiko'){
      poly(red,19,31,29,30,34,37,22,38,14,37)
      for(let x=16;x<=30;x+=4)line(ruby,x+2,32,x,37)
      line(pink,16,36,20,37,31,36)
      poly('fff3d7',19,24,30,25,30,31,20,31)
      line(red,21,26,27,30,30,27)
    } else {
      poly('eee7ef',20,27,28,27,29,32,32,36,24,37,18,36,21,32)
      line('a9b5d2',23,32,21,35);line(silver,26,32,27,35)
      for(let x=16;x<=32;x+=3)box(white,x,37,2,2)
    }
  } else {
    // Split coat and wrapped side panel. A darker layer opens on the stride.
    poly(D,20,33,25,31,32,33,34,35,29,36,25,34,23,35,21,36)
    line(S,left,35,20,36,23,34)
    line(L,left+1,34,20,35,23,33)
    line(gold,20,bottom,23,bottom-3)
    line(H,29,33,31,35,33,35)
    line(sun,30,bottom,33,bottom-1)
    line(S,22,27,26,29,29,26)
    line(umber,22,29,24,31,30,26);line(gold,24,30,28,27)
    dot(white,28,27)
  }
  box(ink,19,31,12,3);line(bronze,20,32,29,32)
  box(gold,25,31,5,3);box(umber,26,32,3,1);box(white,25,31,2,1)
  dot(bronze,29,33);dot(sun,24,32);dot(rose,21,32)
  if(skirt)box(red,20,31,6,2)
  if(kind==='engineer'){box(umber,17,32,5,4);box(gold,17,32,5,1);dot(gold,19,34)}
  if(kind==='abyss')gem(26,29,E)
  // A compact forward sleeve; the game paints the moving weapon over this hand.
  const armY=hurt?29:26
  poly(ink,29,25,33,armY,37,armY-1,38,armY+3,31,armY+6,29,30)
  poly(M,29,26,34,armY,35,armY+4,31,armY+5,30,29)
  line(H,30,26,33,armY);line(gold,34,armY,35,armY+3)
  line(S,31,armY+2,32,armY+4,34,armY+3)
  line(gold,34,armY,35,armY+3)
  line(W,31,armY,33,armY)
  box('6a4130',36,armY,2,3);dot(rose,36,armY)
  dot('a27049',37,armY+1);dot('2c1d28',36,armY+2)
}
function gauntlet(){
  const dx=running?[-2,1,3,0][f]:hurt?-2:0
  const x=16+dx,y=running?[30,32,32,29][f]:hurt?28:30
  const plate=kind==='frost'||kind==='ember'||kind==='prism'
  const silk=kind==='inkmiko'||kind==='lanternmaid'
  poly(ink,18,24,23,25,23,29,x+3,y+3,x-3,y+3,x-4,y,x-2,y-3)
  poly('4a2e32',x-2,y-1,x+2,y,x+2,y+2,x-2,y+2)
  line('976143',x-2,y+1,x,y+1)
  poly(silk?'c0c5dd':S,18,25,22,26,22,28,x+2,y+1,x-3,y)
  poly(silk?white:L,18,25,22,26,20,28,x+1,y-1,x-2,y-1)
  line(silk?red:gold,x-3,y,x+2,y+1)
  line(silk?pink:sun,x-2,y,x,y);box(silk?silver:H,17,26,3,1);dot(white,18,26)
  line(silk?'a7aabd':M,17,27,19,28,x+1,y-1)
  dot(silk?white:W,19,26)
  line(silk?red:gold,x-3,y,x+2,y+1)
  dot(silk?pink:sun,x-1,y)
  dot('d99257',x-1,y+2);dot('824937',x,y+2)
  if(plate){crystal(17,28,-5,-5,M,H,W);gem(18,28,E)}
  if(kind==='lantern'||kind==='lanternmaid'){
    line(gold,x-2,y,x-5,y-1,x-8,y-2)
    lantern(x-8,y+4,kind==='lantern'?'e1ff66':'ff9e51')
  }
  if(kind==='astral')star(x-3,y+2,sun,2)
}
function roll(){
  // Four original contact poses. The head tucks to the chest, one boot leads,
  // coat opens on exit; streamers are drawn outside the rolling body.
  basis()
  const [hx,hy]=[[28,21],[30,26],[23,28],[18,26]][f]
  const [x1,y1,x2,y2]=[[17,37,23,39],[11,23,14,32],[32,14,23,14],[37,31,35,38]][f]
  const accent=kind==='ninja'?red:M
  const light=kind==='ninja'?pink:H
  const traces=[
    [21,29,12,26,6,25,2,28],
    [17,23,19,14,25,10,32,10,37,13],
    [29,16,36,17,41,23,41,30,39,34],
    [34,36,31,40,24,42,16,40,10,35]
  ][f]
  for(let t=0;t<3;t++)line(t===0?light:t===1?accent:S,...traces.map((v,i)=>i%2?v+t:v))
  // Leather shins fold against the coat. The soles turn away on the inverted frame.
  for(const [x,y] of [[x1,y1],[x2,y2]]){
    const plate=kind==='frost'||kind==='prism'||kind==='ember'
    oval(ink,x,y,4,3);oval(plate?S:'6a3e37',x,y,3,2)
    if(f===2) {
      box('39202a',x-2,y-1,5,2);line(plate?H:gold,x-2,y+1,x+1,y+1)
      line(plate?M:bronze,x-2,y-2,x+2,y-2)
    } else {
      line(plate?H:'cc875b',x-2,y-1,x+1,y-2);dot(gold,x,y)
    }
  }
  oval(D,24,28,12,12);oval(S,23,27,10,11);oval(M,22,25,9,8)
  // Foreshortened over-shoulder folds sweep around the back, exposing the sash in the turn.
  if(f===0){
    line(L,13,27,14,32,17,35,21,37,25,37);line(H,14,31,16,33)
    line(accent,12,30,15,35,19,38)
    line(kind==='ninja'?pink:gold,16,34,19,36,22,36)
    if(kind==='player'||kind==='ninja'){
      line(S,16,32,10,32,5,36);line(light,16,31,10,31,5,35)
      line(sun,5,35,6,37,9,34)
    }
  } else if (f===1){
    poly(D,16,16,22,16,20,23,20,33,17,36,13,32,11,27,13,21)
    poly(S,18,16,21,16,17,25,15,31,12,26,14,20)
    line(L,19,15,15,20,13,25,14,30)
    line(H,15,21,14,25)
    line(accent,17,29,17,33,21,38,26,39)
    line(kind==='ninja'?pink:gold,13,26,17,27,18,24)
    line(D,16,34,22,36,26,36)
    dot(sun,14,26)
  } else if(f===2) {
    poly(D,13,22,15,17,21,16,35,16,36,22,27,23)
    poly(S,15,21,19,17,29,17,33,19,29,21)
    line(L,20,18,24,17,30,18);line(H,21,17,24,17)
    line(accent,35,19,37,24,37,29)
    line(kind==='ninja'?pink:gold,29,17,31,21,33,23)
    box(sun,29,18,2,1)
  } else {
    poly(S,26,18,32,21,35,26,33,35,27,35)
    line(L,30,20,34,24,35,29,34,33)
    line(H,31,21,33,24)
    line(kind==='ninja'?pink:gold,29,31,34,29)
    line(accent,30,36,26,38,19,38,14,35)
  }
  // The embroidered seam remains attached through each quarter turn.
  basis(24,27,f)
  line(S,-10,-4,-12,0,-10,5,-8,8)
  line(L,-11,-2,-11,2,-9,6)
  line(kind==='ninja'?red:gold,-10,4,-8,7,-7,7)
  dot(W,-11,1)
  basis(hx,hy,f);head()
  // Fold the forearm across the chin on the inside of the turn.
  poly(ink,-9,5,-3,7,3,8,5,11,-2,13,-8,11,-10,8)
  poly(S,-9,6,-4,8,2,9,3,11,-2,12,-7,10)
  line(H,-8,6,-4,8,2,9);line(gold,0,9,1,11);box(sun,1,9,2,1)
  if(kind==='player'||kind==='ninja')line(kind==='player'?gold:red,-12,4,-16,6,-17,8)
  basis()
}
function render(id,action,index) {
  kind=id;pose=action;f=index;hurt=pose==='hurt';running=pose==='walk'
  ;[D,S,M,L,H,W,E]=shades[kind].split(' ')
  canvas=new Array(size*size).fill(null)
  sway=running?[0,-2,1,2][f]:hurt?2:f?1:-1
  lift=running?[-1,0,-1,1][f]:hurt?1:f
  const lean=running?[2,1,2,1][f]:hurt?-2:0
  if(pose==='roll')roll()
  else {
    basis();cloak();feet()
    basis(0,lift);torso();gauntlet()
    basis(24+lean,16+lift);head()
    basis(0,lift)
    if(kind==='player'||kind==='ninja'){
      line(kind==='player'?M:red,16+lean,24,22+lean,26,28+lean,26,32+lean,24)
      line(kind==='player'?H:pink,19+lean,25,23+lean,26,27+lean,26)
      if(kind==='player'){
        line(S,17+lean,24,22+lean,27,28+lean,27)
        line(L,18+lean,24,24+lean,26,29+lean,25)
        line(W,20+lean,25,23+lean,26)
        box(umber,26+lean,26,3,3);box(sun,26+lean,26,2,2);dot(white,26+lean,26)
      } else gem(26+lean,27,pink)
    }
    if(hurt){
      // Struck pose, not a full red tint; preserve readability during invulnerability.
      line('ffd893',35,9,39,5);line('ff8058',37,13,42,11)
      line('ffb071',37,17,40,18)
    }
  }
  return outlined()
}
const actions={idle:2,walk:4,roll:4,hurt:1},proof=[]
for(const id of Object.keys(shades)){
  let contact=[]
  for (const [action,count] of Object.entries(actions)) {
    const frames=Array.from({length:count},(_,i)=>render(id,action,i))
    const sheet=[]
    for(let y=0;y<size;y++)for(const frame of frames)sheet.push(...frame.slice(y*size,(y+1)*size))
    png(path.join(dest,(id==='player'?id:'skin_'+id)+'_'+action+'.png'),size*count,size,sheet)
    contact.push(...frames)
  }
  proof.push(contact)
}
if(process.argv.includes('--preview')){
  const scale=3,w=48*11,h=48*proof.length,out=[]
  for(let y=0;y<h*scale;y++)for(let x=0;x<w*scale;x++){
    const i=Math.floor(x/scale),j=Math.floor(y/scale),a=Math.floor(i/48),b=Math.floor(j/48)
    out.push(proof[b][a][j%48*48+i%48]||((a+b)%2?'26344b':'1b293b'))
  }
  png(path.resolve(__dirname,'moon_player_proof.png'),w*scale,h*scale,out)
}
