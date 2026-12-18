// Regenerate original, native 40px courtyard tiles. No input art or third-party dependency.
// node art/claude_src/moon_world.cjs   (then rebuild the atlas)
const { deflateSync } = require('node:zlib')
const fs = require('node:fs'), path = require('node:path')
const output = path.resolve(__dirname, '../claude/tiles')
fs.mkdirSync(output, {recursive:true})
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b }
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  let crc = -1
  for (const n of body) {
    crc ^= n
    for (let i=0;i<8;i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return Buffer.concat([u32(data.length), body, u32(~crc)])
}
function save(name, frames=1) {
  const w = 40 * frames
  const header = Buffer.concat([u32(w), u32(40), Buffer.from([8,2,0,0,0])])
  const raw = Buffer.alloc((3*w+1)*40)
  for (let i=0; i<pixels.length; i++) {
    const n=pixels[i]
    if (n==null) throw Error(name+' uncovered pixel '+i)
    raw.writeUIntBE(n, 1+3*i+Math.floor(i/w), 3)
  }
  fs.writeFileSync(path.join(output, name+'.png'), Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'), chunk('IHDR',header),
    chunk('IDAT',deflateSync(raw,{level:9})), chunk('IEND',Buffer.alloc(0))
  ]))
}

let seed, pixels, width, offset
function tile(name, fn, frames=1) {
  width=40*frames; pixels=Array(width*40).fill(null)
  for (let i=0; i<frames; i++) {
    offset=40*i; seed=73
    for (const ch of name) seed=Math.imul(seed,31)+ch.charCodeAt(0)
    fn(i)
  }
  save(name,frames)
}
const rand = n => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return Math.floor(seed/4294967296*n) }
const mix = (a,b,k) => [16,8,0].reduce((c,s)=>c | (Math.round(((a>>s)&255)*(1-k)+((b>>s)&255)*k)<<s),0)
function dot(x,y,c) {
  x=Math.round(x); y=Math.round(y)
  if (x>=0 && x<40 && y>=0 && y<40) pixels[y*width+offset+x]=c
}
function box(x,y,w,h,c) {
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) dot(x+i,y+j,c)
}
function cut(x,y,w,h,c) {
  box(x+1,y,w-2,h,c); box(x,y+1,w,h-2,c)
}
function line(x,y,X,Y,c) {
  const steps=Math.max(Math.abs(X-x),Math.abs(Y-y))||1
  for(let i=0;i<=steps;i++)dot(x+(X-x)*i/steps,y+(Y-y)*i/steps,c)
}
function stroke(c,...pts) {
  for(let i=2;i<pts.length;i+=2)line(pts[i-2],pts[i-1],pts[i],pts[i+1],c)
}
const ink=0x061017, black=0x090817, brass=0x94521b, gold=0xe7a637, sun=0xffdc69, pearl=0xfff6b4
// Three separate material ramps per biome. The floor deliberately has a compact value range.
const worlds=[
  {stone:[0x0b1a20,0x183533,0x264945,0x3a584b,0x61745d,0x9d9e73,0xddd39b],
   floor:[0x0c2021,0x112d2c,0x173835,0x1b3d36,0x24463d,0x2b5045],
   leaf:[0x09221a,0x174427,0x437021,0x85aa26,0xc3e139], gem:0x7affcc},
  {stone:[0x091530,0x162c49,0x254766,0x386988,0x669bbb,0x97cee0,0xdafaff],
   floor:[0x0a192b,0x102537,0x173049,0x1b374f,0x264057,0x2e5067],
   leaf:[0x112543,0x25597d,0x538fbe,0x9bd9f2,0xdffeff], gem:0xaef6ff},
  {stone:[0x180c1e,0x2e1928,0x49303a,0x684138,0x955744,0xbf8156,0xf7bc82],
   floor:[0x210f1b,0x2b1522,0x351e29,0x3a2127,0x46282c,0x502f30],
   leaf:[0x3c0c1a,0x6d192b,0xaf3327,0xf36226,0xffb538], gem:0xff9859},
  {stone:[0x100f25,0x211b40,0x362e5d,0x4a4177,0x73598f,0xa481bc,0xf4dcfe],
   floor:[0x130f27,0x1c1734,0x221f40,0x2a2047,0x322854,0x3b315c],
   leaf:[0x200e3a,0x3f226c,0x7d449b,0xbb71d0,0xf9ccff], gem:0xe9adff}
]
function moss(x,y,len,leaf) {
  for(let i=0;i<len;i++){
    const h=rand(4), at=y+(i%8<3?1:0)
    box(x+i,at-h,1,h+2,leaf[0]);box(x+i,at-h,1,h+1,leaf[1+rand(2)])
    if(rand(3))dot(x+i,at-h,leaf[2+rand(2)])
    if(i%6===0)dot(x+i,at-h-1,leaf[4])
  }
}
function chip(x,y,c) {
  box(x-1,y,3,1,c);box(x,y-1,1,3,c);dot(x,y,pearl)
}
// Two staggered pavers share a 40px repeat. Thin drain seams stay legible at 0.7x.
function pavers(P,id) {
  const f=P.floor, l=P.leaf
  box(0,0,40,40,f[0])
  for(const [x,y] of [[0,0],[-20,20],[20,20]]) {
    const base=id===0 || rand(2)===0 ? 2 : 3
    cut(x,y,39,19,f[base])
    box(x+2,y,33,1,f[4]);box(x,y+2,1,13,f[3])
    box(x+3,y+18,33,1,f[1]);box(x+38,y+2,1,15,f[1])
    for(let j=0;j<52;j++){
      const u=x+rand(37),v=y+1+rand(17), c=rand(3)===0 ? f[base+1] : f[base-1]
      box(u,v,1+rand(3),1,c)
      if(!rand(4)) dot(u-1,v+1,c)
    }
    box(x+rand(26),y,1+rand(7),1,f[5])
    if(rand(3)===0)stroke(f[1],x+24,y+18,x+22,y+16,x+23,y+14,x+17,y+13)
  }
  if(id===1||id===3){
    const m=l.map(c=>mix(f[1],c,0.52))
    moss(id===1?6:26,19,id===1?5:9,m)
    dot(15,18,m[2]);dot(23,19,m[3]);dot(20,33,m[2])
  }
  if(id===2) { box(2,4,5,1,f[2]);box(12,7,6,1,f[4]);box(10,8,2,1,f[5]) }
}
// Chiselled face, metal ferrules and recessed celadon panels.
function wall(P,front) {
  const s=P.stone
  box(0,0,40,40,s[0])
  for(const [x,y,w,h] of [[1,1,38,13],[1,15,17,12],[19,15,20,12],[1,28,38,11]]) {
    cut(x,y,w,h,s[2]); box(x+2,y,w-4,1,s[4]);box(x+1,y+1,w-2,1,s[3])
    box(x+1,y+h-2,w-2,2,s[1]);box(x+w-2,y+1,2,h-2,s[1])
    for(let i=0;i<Math.floor(w*.72);i++)box(x+rand(w-3),y+1+rand(h-3),1+rand(3),1,s[1+rand(3)])
    box(x+2+rand(6),y,rand(5)+2,1,s[5])
  }
  if(!front){
    moss(1,28,8,P.leaf);moss(26,14,13,P.leaf); box(3,17,1,5,s[4])
    return
  }
  cut(1,3,38,34,ink);cut(3,4,34,29,s[3]);cut(4,6,32,25,s[1]);cut(5,7,30,22,s[0])
  for(let j=0;j<5;j++) {box(8+j*5,8,2,19,s[1]);box(8+j*5,8,1,17,s[2])}
  for(let side of [0,1]){
    const x=side?32:1
    box(x,5,7,28,ink); box(x+1,6,5,25,s[2]);box(x+1,9,2,18,s[4]); box(x+2,11,1,10,s[5])
    for(let y of [7,26]) {box(x,y,7,4,ink); box(x,y,7,3,brass);box(x+1,y,4,1,gold);dot(x+2,y,sun)}
  }
  // Antique inset crescent.
  for(let y=-9;y<=9;y++)for(let x=-9;x<=9;x++){
    const d=x*x+y*y
    if(d>=64&&d<=83) dot(20+x,18+y,y<0?gold:brass)
    if(d<=34 && (x+2)**2+(y+2)**2>28) dot(20+x,18+y, y>2?sun:gold)
  }
  cut(0,30,40,9,s[0]);cut(1,30,38,6,s[3]);box(3,30,34,1,s[5]);box(3,34,33,2,s[2])
  cut(0,0,40,8,ink);cut(1,0,38,5,s[4]);box(2,0,36,1,s[6]);box(3,4,33,1,s[3]);box(6,2,10,1,s[5])
  moss(0,3,12,P.leaf);moss(31,32,8,P.leaf)
  for(let x of [3,6,9]){const h=rand(8)+2;box(x,5,1,h,P.leaf[2]);box(x-1,5+h,2,2,P.leaf[3])}
}
function crate(P) {
  const dark=0x250e16, deep=0x482119, wood=0x7d3b1d, light=0xb4642c, edge=0xd38b3e
  box(0,0,40,40,P.floor[0]);cut(1,2,38,38,black);cut(2,1,36,36,dark)
  box(4,4,32,31,deep)
  for(let x=5;x<35;x+=6){
    box(x,5,5,29,wood);box(x,5,1,28,light)
    for(let i=0;i<8;i++)box(x+rand(4),8+rand(19),1,1+rand(6),rand(2)?deep:light)
  }
  // X braces remain the primary breakability cue.
  for(let side of [1,-1]) for(let j=-15;j<=15;j++){
    const c=side*j+19
    box(c-3,j+20,8,1,dark);box(c-2,j+20,6,1,light);dot(c-2,j+20,sun);dot(c+2,j+20,wood)
  }
  for(const x of [3,32]){
    box(x-1,4,7,32,dark);box(x,5,5,29,brass);box(x,6,2,27,gold);box(x+1,8,1,17,sun)
  }
  for(const y of [3,31]){
    box(3,y-1,34,7,dark);box(3,y,34,5,brass);box(4,y,32,2,gold);box(4,y,22,1,sun)
  }
  for(const x of [2,30])for(const y of [2,29]){
    cut(x,y,8,8,ink); cut(x+1,y,6,6,gold);box(x+1,y+5,6,1,brass)
    box(x+1,y+1,4,1,sun);box(x+3,y+2,2,3,deep);dot(x+3,y+2,pearl)
  }
  for(let j=-6;j<=6;j++){
    const dx=6-Math.abs(j)
    box(20-dx,20+j,1+2*dx,1,dark)
    if(dx)box(21-dx,20+j,2*dx-1,1,j<0?sun:gold)
    if(dx>2)box(23-dx,20+j,2*dx-5,1,j<0?P.gem:P.stone[3])
  }
  dot(20,18,pearl);box(7,1,22,1,edge)
}
// Each door occupies two adjoining cells. The other leaf is mirrored in world space.
function gate(P,locked) {
  const s=P.stone, accent=locked?0xff6744:0x82ffda
  box(0,0,40,40,s[0])
  if(locked) {
    for(let x=8;x<40;x+=6){
      box(x,0,5,38,0x551627);box(x,0,1,37,0x9d3332)
      for(let y of [7,28]) {box(x+2,y,2,2,brass);dot(x+2,y,sun)}
    }
    for(let y of [3,31]){box(8,y,32,4,black);box(9,y,31,1,brass)}
    for(let i=0;i<5;i++){
      const x=8+i*6, y=8+i*3
      cut(x-1,y-1,10,7,black);cut(x,y,8,5,gold);box(x+1,y+1,6,3,brass);box(x+2,y+1,4,2,ink)
    }
    cut(34,11,12,13,ink);cut(35,12,11,11,sun);cut(37,14,7,8,black)
    cut(31,17,16,13,black);cut(32,18,14,10,0xca3825)
    box(33,18,8,1,sun);box(33,19,2,7,accent)
    cut(38,20,4,4,black);box(39,23,1,3,black)
  } else {
    for(let y=1;y<39;y+=6){
      box(8,y,32,5,s[1]);box(9,y,31,1,s[3]);box(11,y+1,29,1,s[2])
      box(12+rand(20),y,2+rand(5),1,s[4])
    }
    for(let k of [10,20]){
      for(let j=0;j<10;j++){
        const y=k+Math.floor(j*.7)
        box(39-j,y-1,1,7,ink);box(39-j,y,1,4,accent);box(39-j,y,1,2,0xe4ffdf)
      }
    }
    box(15,9,2,17,s[3]);box(17,9,1,12,s[4]);chip(19,15,P.gem)
  }
  box(0,1,11,38,ink);box(2,2,7,35,s[3]);box(3,1,3,34,s[5]);box(4,2,1,29,s[6])
  for(const y of [1,30]){
    cut(0,y,13,9,ink);cut(1,y,11,7,s[4]);box(2,y,9,2,s[6]);box(2,y+4,9,2,s[2])
    box(1,y+2,11,2,brass);box(3,y+2,4,1,sun)
  }
  for(let y of [12,23]){box(1,y,8,3,brass);box(2,y,6,1,sun)}
  box(9,11,3,16,ink); box(10,13,1,12,accent)
  box(13,37,27,3,s[0]);box(13,37,27,1,accent)
}
function pit(P){
  box(0,0,40,40,0x02030b)
  for(let k=0;k<12;k++) {
    const x=rand(40),y=rand(40)
    box(x,y,1+rand(3),1,mix(0x02030b,P.gem,.09))
  }
}
function ice(){
  const palette=[0x255374,0x397998,0x4b96b1,0x6bbad0,0x8edce7,0xb9faf8]
  box(0,0,40,40,palette[1])
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const d=(x+y)%40,v=(x-y+40)%40
    dot(x,y,palette[d===0?4:d<4?3:d<10?2:d<16?3:d<17?4:v<22?1:2])
  }
  for(let k=0;k<44;k++)box(rand(40),rand(40),1+rand(3),1,palette[1+rand(3)])
  stroke(0xc3ffff,0,28,6,24,10,26,14,21,21,18,22,14,30,9,34,11,39,10)
  stroke(palette[0],6,25,11,27,15,22,22,19,23,15)
  stroke(palette[4],20,19,27,23,22,29,24,32,20,39)
  stroke(palette[5],10,0,11,8,17,12,14,20)
  chip(31,15,0xffffff);dot(5,7,0xdbffff)
}
function vent(frame,warning) {
  const s=worlds[2].stone, lit=warning?(frame===0?0xff9233:0xffc337):0xbe4027
  box(0,0,40,40,s[0]);cut(1,1,38,38,s[2]);cut(2,2,36,36,s[3])
  for(let i=0;i<70;i++)box(rand(38),rand(38),1+rand(2),1,s[1+rand(4)])
  for(let j=-14;j<=14;j++){
    const r=Math.min(15,21-Math.abs(j))
    box(20-r,20+j,2*r,1,lit)
    box(21-r,20+j,2*r-2,1,0x1c0c19)
    if(j%4===0)box(23-r,20+j,2*r-6,1,warning?lit:0x802222)
  }
  if(warning){
    cut(15,8,10,24,0x1d0a18)
    cut(17,9,6,14,pearl);cut(18,25,4,5,pearl)
    for(let i=0;i<40;i+=8){box(i+1,1,5,2,lit);box(i+1,37,5,2,lit);box(1,i,2,5,lit);box(37,i,2,5,lit)}
  } else {
    for(let x=11;x<34;x+=6) {box(x,10,3,21,s[0]);box(x,11,1,19,s[3])}
  }
}
function lava(frame) {
  const hot=[0x681525,0xa91c16,0xd93011,0xf15411,0xff8016,0xffb51e,0xffe46b]
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const a=Math.PI*2*x/40,b=Math.PI*2*y/40,q=frame*Math.PI/2
    const heat=(Math.cos(a*2+1.1*Math.sin(2*b+q)) + Math.sin(b*3+.7*Math.cos(a*2-q))+Math.sin(a-b+.4*Math.cos(q)))*.14
    dot(x,y,hot[Math.max(0,Math.min(6,Math.floor((.51+heat)*7)))])
  }
  for(let i=0;i<10;i++){
    const x=rand(40),y=(rand(40)-frame*2+40)%40
    box(x,y,4,1,hot[4]);box(x+1,y-1,2,1,hot[6])
  }
}
for(let k=0;k<4;k++){
  const p=worlds[k], prefix='s'+(k+1)+'_'
  for(let i=0;i<4;i++)tile(prefix+'floor_'+i,()=>pavers(p,i))
  tile(prefix+'wall_top',()=>wall(p,false))
  tile(prefix+'wall_front',()=>wall(p,true))
  tile(prefix+'crate',()=>crate(p))
  tile(prefix+'door_open',()=>gate(p,false))
  tile(prefix+'door_locked',()=>gate(p,true))
  tile(prefix+'pit',()=>pit(p))
}
tile('s2_ice',ice)
tile('s3_vent_idle',()=>vent(0,false))
tile('s3_vent_warn',f=>vent(f,true),2)
tile('s3_lava',lava,4)
console.log('44 courtyard tile strips · 40 × 40 per frame')
// 失序世界：讓斷裂的立方體留在地板低對比色階中，保留首領真身的純白線條。
const rift = {stone:[0x0b0c20,0x1a1c38,0x2a2850,0x3b3760,0x595481,0x9185ae,0xd7d2f4],
  floor:[0x0a0a1b,0x101024,0x15162c,0x18192f,0x1e213a,0x2a2b4a],
  leaf:[0x19142e,0x312651,0x43396d,0x72538f,0xa99ad9],gem:0x94d6fc}
for(let i=0;i<4;i++)tile('s5_floor_'+i,()=>{
  const f=rift.floor, k=i%2
  box(0,0,40,40,f[0]);cut(0,0,39,39,f[2+k]);box(3,0,32,1,f[4]);box(0,3,1,33,f[4])
  box(3,38,33,1,f[1]);box(38,3,1,33,f[1])
  for(let j=0;j<38;j++)box(2+rand(34),2+rand(35),1+rand(3),1,f[1+rand(4)])
  if(i===1) {
    stroke(f[4],11,14,20,9,29,14,29,25,20,30,11,25,11,14,20,19,29,14)
    line(20,19,20,30,f[4]);box(8,22,26,2,f[3]);box(9,22,3,1,f[5]);box(29,23,5,1,f[5])
  } else if(i===2) {
    stroke(f[4],1,9,8,9,8,3,13,3)
    stroke(f[4],38,30,31,30,31,36,27,36)
    dot(9,8,f[5]);dot(32,29,f[5])
  } else if(i===3) {
    box(12,30,15,1,f[4]);box(24,29,6,1,f[5]);box(25,10,4,1,f[4]);dot(19,26,0x524978)
  }
})
tile('s5_wall_top',()=>wall(rift,false))
tile('s5_wall_front',()=>wall(rift,true))
tile('s5_crate',()=>crate(rift))
tile('s5_pit',()=>pit(rift))
tile('s5_door_open',()=>gate(rift,false))
tile('s5_door_locked',()=>gate(rift,true))
console.log('10 additional rift tiles · 40 × 40 per frame')
