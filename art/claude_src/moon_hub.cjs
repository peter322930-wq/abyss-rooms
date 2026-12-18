// 月影苔庭 • 四房原生像素素材。從空白 RGBA 畫布產生，不讀舊貼圖。
// node art/claude_src/moon_hub.cjs，再執行 python -I tools/build_atlas.py。
// 只寫入 art/claude/hub 中宣告的 PNG。每張圖橫排，各幀沿用原始錨點。
'use strict'
const fs = require('node:fs'), path = require('node:path'), z = require('node:zlib')
const out = path.resolve(__dirname, '../claude/hub')
const specFile = path.resolve(out, '../manifest.json')
const spec = fs.existsSync(specFile) ? JSON.parse(fs.readFileSync(specFile,'utf8')) : null
fs.mkdirSync(out, {recursive:true})
function be(n) {const b=Buffer.alloc(4); b.writeUInt32BE(n>>>0); return b}
function chunk(tag,data) {
  const b=Buffer.concat([Buffer.from(tag),data]); let crc=-1
  for (const byte of b) {
    crc ^= byte
    for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return Buffer.concat([be(data.length),b,be(~crc)])
}
const made=new Set(), tau=Math.PI*2, {sin,cos,round:R,abs,max,min,floor}=Math
let W,H,off,B,stride,seed,total=0
function sprite(name,w,h,n,draw) {
  if(made.has(name))throw Error('重複 '+name)
  if(spec) {
    const m=spec['hub/'+name+'.png']
    if(!m || m.w!==w || m.h!==h || m.frames!==n)throw Error('請檢查幀數或尺寸 '+name)
  }
  W=w;H=h;stride=4*w*n+1; B=Buffer.alloc(h*stride)
  for(let f=0;f<n;f++) {
    off=1+4*w*f;seed=53
    for(const ch of name) seed=Math.imul(seed,37)+ch.charCodeAt(0)
    draw(f);total++
  }
  const ihdr=Buffer.concat([be(w*n),be(h),Buffer.from([8,6,0,0,0])])
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),
    chunk('IDAT',z.deflateSync(B,{level:9})),chunk('IEND',Buffer.alloc(0))])
  fs.writeFileSync(path.resolve(out,name+'.png'),png);made.add(name)
}
function rand(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return floor(n*seed/4294967296)}
function p(x,y,c,a=255){
  x=R(x);y=R(y)
  if(x<0||x>=W||y<0||y>=H)return
  if(!Number.isFinite(c))throw Error('缺少色票')
  let k=y*stride+off+4*x
  B[k]=c>>>16;B[k+1]=c>>>8;B[k+2]=c;B[k+3]=a
}
function box(x,y,w,h,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)p(x+i,y+j,c,a)}
function h(x,y,w,c,a){box(x,y,w,1,c,a)}
function v(x,y,n,c,a){box(x,y,1,n,c,a)}
function cut(x,y,w,h,c,k=1,a) {
  for(let j=0;j<h;j++){const dx=max(0,k-j,j-h+k+1);box(x+dx,y+j,w-2*dx,1,c,a)}
}
function line(x,y,X,Y,c,a){
  const n=max(abs(R(x)-R(X)),abs(R(y)-R(Y)),1)
  for(let i=0;i<=n;i++)p(x+(X-x)*i/n,y+(Y-y)*i/n,c,a)
}
function stroke(c,...q){for(let i=2;i<q.length;i+=2)line(q[i-2],q[i-1],q[i],q[i+1],c)}
function poly(c,...q){
  const x=q.filter((_,i)=>i%2===0),y=q.filter((_,i)=>i%2===1)
  for(let j=min(...y);j<=max(...y);j++){
    let xs=[]
    for(let i=0,k=x.length-1;i<x.length;k=i++)if((y[i]>j)!==(y[k]>j))
      xs.push(x[i]+(j-y[i])*(x[k]-x[i])/(y[k]-y[i]))
    xs.sort((a,b)=>a-b)
    for(let k=0;k<xs.length;k+=2)h(R(xs[k]),j,R(xs[k+1])-R(xs[k])+1,c)
  }
  stroke(c,...q,q[0],q[1])
}
function oval(x,y,rx,ry,c,a){
  for(let i=-ry;i<=ry;i++){
    const dx=R(rx*Math.sqrt(max(0,1-i*i/((ry+.1)*(ry+.1)))))
    h(x-dx,y+i,2*dx+1,c,a)
  }
}
function arc(x,y,rx,ry,c,start=0,end=1,a){
  const n=Math.ceil(tau*max(rx,ry)*(end-start)*1.65)
  for(let j=0;j<=n;j++){const t=tau*(start+(end-start)*j/n);p(x+cos(t)*rx,y+sin(t)*ry,c,a)}
}
const ink=0x070f1a,night=0x10142a,white=0xfff8d6
const pal=s=>s.split(' ').map(q=>parseInt(q,16))
// 青釉、鎏金、烏木、青石、鑄鐵、苔葉、碧水與火漆的亮暗階。
const J=pal('091a22 123137 205051 32766c 66a685 b0d59e f1f2bd')
const G=pal('321b1b 6e3920 a95622 d69034 f1bc4a ffe587 fff9c2')
const D=pal('1d121d 3d1b1c 64301f 914b2c b26a3b dc985a f4c881')
const S=pal('0d1722 1b2b38 2f4952 506966 768f7c aebb92 dbddb1')
const M=pal('0e1020 24243a 43405a 696888 9796ac d0c8c8 f8efd1')
const L=pal('071f20 103725 22562b 43813b 84ab38 bbdc4a e8f786')
const A=pal('0a1731 113450 195b76 218c9a 52cdbb a1f8d0 e8fff3')
const V=pal('190f26 38204a 653576 9c5bbc ce8fea fdbff9 fff0fe')
const F=pal('310e25 6e1631 b32a39 e44f2c ff8c35 ffd65d fff5b2')
const C=pal('110f38 232362 3748aa 587ee0 85c5fb c1f7ff f7ffff')
const Q=pal('260e1d 50152b 7a2039 ae3044 dd5351 f5916b fcc090')
const shadow=(x,y,w,r)=>oval(x,y,w,r,0x060816,132)
function cornice(x,y,w,h,P=G){
  cut(x,y,w,h,ink);cut(x+1,y+1,w-2,h-2,P[1])
  box(x+1,y+1,w-3,h-3,P[3]);v(x+1,y+1,h-2,P[4]);v(x+w-3,y+1,h-2,P[2])
  box(x+2,y+1,w-4,1,P[4]);box(x+2,y+1,max(1,w>>2),1,P[5])
  if(w>9&&h>4){p(x+2,y+2,P[6]);p(x+w-4,y+2,P[4]);box(x+w-7,y+1,2,1,P[5])}
}
function plank(x,y,w,b,P=D) {
  box(x,y,w,b,P[1]);box(x+1,y+1,w-2,b-2,P[2]);h(x+1,y,w-2,P[4])
  for(let j=1;j<b-1;j+=2){
    const a=rand(4)+1
    for(let i=a;i<w-3;i+=10+rand(9))h(x+i,y+j,min(3+rand(8),w-i-1),P[j===1?3:rand(2)+2])
  }
}
function panel(x,y,w,b,P=D) {
  cut(x,y,w,b,ink,2);cut(x+1,y+1,w-2,b-2,P[1],1)
  for(let i=2;i<w-2;i+=5) {
    let width=min(4,w-i-2);box(x+i,y+2,width,b-4,P[2])
    v(x+i,y+2,b-4,P[3]);v(x+i+1,y+3,2+rand(max(1,b-8)),P[3])
  }
  h(x+2,y+1,w-4,P[4]);h(x+2,y+b-3,w-4,P[1])
  for(const u of [x+1,x+w-4]){box(u,y+2,3,2,P[1]);h(u,y+2,3,G[2]);p(u+1,y+2,G[4])}
}
function gem(x,y,r,P=A){
  for(let j=-r;j<=r;j++)for(let i=-r+abs(j);i<=r-abs(j);i++)
    p(x+i,y+j,P[abs(i)+abs(j)===r?0:j>=1?2:i>0?3:i<0?4:5])
  p(x-1,y-1,P[6]);p(x,y+1,P[4])
}
function star(x,y,P=G,r=2){
  h(x-r,y,2*r+1,P[4]);v(x,y-r,2*r+1,P[4]);p(x,y,P[6])
}
function crescent(x,y,r,P=G){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++) {
    if(i*i+j*j>r*r||((i+r*.35)**2+(j+r*.28)**2)<r*r*.84)continue
    p(x+i,y+j,P[j>r*.5?4:i+j>r*.5?5:6])
  }
}
function ivy(x,y,n,dx=1,P=L){
  for(let j=0;j<n;j++){
    let sx=x+R(sin(j/3)*1.4)*dx
    p(sx,y+j,P[1]);if(j%3===0){const d=j%2?dx:-dx
    h(sx+(d>0?0:-2),y+j,3,P[2]);p(sx+d,y+j,P[4]);p(sx+d*2,y+j+1,P[3]);p(sx+d*2,y+j+2,P[2])}
  }
}
function moss(x,y,w,d=2){
  for(let j=0;j<d;j++)for(let i=0;i<w;){
    let len=2+rand(5)
    h(x+i,y+j,min(w-i,len),L[j===0?3:2]);p(x+i,y+j,L[j===0?4:3])
    i+=len+rand(3)
  }
}
function blossom(x,y,P=Q){
  for(const [u,d] of [[0,-1],[-1,0],[1,0],[-1,1],[1,1]])p(x+u,y+d,P[d>0?3:5])
  p(x,y,G[5])
}
function lamp(x,y,f=0){
  cut(x-4,y-5,9,12,ink,2);cut(x-3,y-4,7,10,G[1],1)
  h(x-4,y-4,9,G[2]);h(x-2,y-5,5,G[4]);p(x-2,y-5,G[6]);p(x,y-6,G[3])
  cut(x-2,y-3,5,7,F[4],1);box(x-1,y-2,3,5,F[5]);v(x,y-2+f,4,F[6])
  h(x-3,y+4,7,G[2]);h(x-1,y+5,3,G[4]);v(x,y+6,3,Q[3]);p(x,y+8,G[4])
}
function flame(x,y,r,f){
  for(let k=-r;k<=r;k++){
    const n=R((1-abs(k)/(r+1))*r*2)+R(sin(k*1.7+f*2)*r*.25)
    for(let j=0;j<=n;j++)p(x+k+(j>r?R(sin(f+j*.6)):0),y-j,F[j===n||abs(k)===r?3:j>n*.73?4:j>n*.4?5:6])
  }
}
function brick(x,y,w,b,P=S) {
  box(x,y,w,b,P[0]);for(let j=0;j<b;j+=5)for(let k=j%2?-5:0;k<w;k+=10){
    const lx=x+max(0,k),ww=min(w,k+9)-max(0,k),height=min(4,b-j)
    if(ww<=0)continue
    box(lx,y+j,ww,height,P[2]);h(lx,y+j,ww,P[rand(3)===0?4:3]);p(lx,y+j,P[1])
    if(ww>=4 && height>=3){h(lx+rand(ww-3),y+j+1,2+rand(2),P[3]);h(lx+ww-3,y+j+height-1,3,P[1])}
  }
}
function vase(x,y,r,P=J){
  oval(x,y-r,r,r,ink);oval(x,y-r,r-1,r-1,P[1]);oval(x-1,y-r-1,r-2,r-2,P[3])
  oval(x-2,y-r-2,max(1,r-4),max(1,r-4),P[4])
  h(x-r+1,y-r+1,2*r-1,G[2]);h(x-r+2,y-r+1,r,G[4]);h(x-r+2,y-r*2,2*r-3,P[5])
  h(x-r+2,y-r*2-1,2*r-3,P[1]);p(x-r+2,y-r-2,P[6])
}
function barrel(x,y,P=D){
  shadow(x,y+8,8,2);cut(x-7,y-9,15,18,ink,2)
  for(let i=-6;i<=6;i++)v(x+i,y-7,15,P[i===-5?5:(i+8)%4===0?1:i<-1?3:i<4?2:1])
  oval(x,y-7,6,2,P[4]);oval(x,y-7,5,1,P[1]);h(x-3,y-7,7,P[3])
  for(const j of [-4,4]){h(x-6,y+j,13,ink);h(x-6,y+j-1,13,M[2]);h(x-5,y+j-1,6,M[4]);p(x-4,y+j-1,M[6]);p(x+4,y+j-1,G[4])}
}
function anvil(x,y,r){
  const w=r*2+1
  shadow(x,y+R(r*.62),r,2)
  cut(x-r*.54,y+r*.26,r*1.14,r*.32+1,M[0]);box(x-r*.46,y+r*.29,r*.96,r*.2,M[2])
  box(x-r*.22,y-r*.23,r*.61,r*.66,M[0]);box(x-r*.15,y-r*.26,r*.48,r*.6,M[2]);v(x-r*.15,y,r*.3,M[4])
  poly(ink,x-r,y-r*.5,x+r,y-r*.5,x+r,y,x-r*.5,y,x-r,y-r*.36)
  poly(M[3],x-r+1,y-r*.5+1,x+r-1,y-r*.5+1,x+r-1,y-2,x-r*.5,y-2)
  h(x-r+2,y-r*.5+1,w-4,M[5]);h(x-r*.5,y-r*.5+2,r*.5,M[4]);h(x+r*.5,y-2,r*.5,M[1])
  h(x-r*.12,y+r*.29,r*.5,G[3]);p(x,y+r*.29,G[5])
}
function starMap(x,y,rx,ry,phi,P){
  for(let i=0;i<12;i++){
    const a=tau*i/12+phi
    const X=x+cos(a)*rx,Y=y+sin(a)*ry
    if(i%3===0)star(R(X),R(Y),P,1)
    else p(X,Y,P[4])
  }
}

// 中庭與共用器物
sprite('barrel',18,22,1,()=>barrel(8,10))
sprite('crate',22,24,1,()=>{
  shadow(10,21,10,2);panel(1,2,20,19)
  for(const j of [3,16])plank(2,j,18,4)
  for(let j=0;j<4;j++)line(4,6+j,17,13+j,D[[1,4,3,1][j]])
  for(const x of [3,18])for(const y of [4,17])p(x,y,G[5])
})
sprite('bench',30,14,1,()=>{
  shadow(14,11,14,2)
  for(let i of [3,22]){panel(i,5,5,8);h(i,9,5,G[2]);p(i,9,G[5])}
  cut(1,1,28,8,ink);plank(2,2,26,4);h(2,6,26,D[3])
  for(let i of [4,24]){v(i,2,5,M[2]);p(i,3,G[5])}
})
sprite('hub_pillar',14,60,1,()=>{
  brick(1,3,12,53);v(1,4,51,S[4]);v(12,4,51,S[1])
  for(let y of [0,54])cornice(0,y,14,6)
  for(let y of [6,49])cornice(1,y,12,5,J)
  h(1,10,12,G[3]);p(2,10,G[5]);p(11,10,G[5])
  for(let i=0;i<8;i++){
    let j=abs(i-3)
    v(i+3,11,24-j,ink);v(i+3,11,23-j,i===0?Q[4]:i<4?Q[3]:Q[2]);v(i+3,31-j,1,G[3])
  }
  gem(6,19,3,G);p(6,19,G[6]);v(6,23,4,G[4]);moss(2,47,6);ivy(11,4,9)
})
sprite('hub_window',22,48,1,()=>{
  oval(10,10,10,10,ink);box(0,10,22,36,ink)
  for(let j=0;j<3;j++){const c=[G[2],J[1],J[4]][j];arc(10,11,9-j,10-j,c,.5,1);for(const x of [1+j,19-j])v(x,11,34,c)}
  oval(10,12,6,7,A[2]);box(4,12,13,32,A[1])
  for(let i=0;i<5;i++)for(let j=0;j<2;j++){
    const x=4+j*7,y=12+6*i
    box(x,y,6,5,[C,A,J,A,C][i][2+j]);stroke(A[4],x,y+3,x+3,y,x+5,y+2);h(x,y+5,6,S[0])
  }
  oval(10,12,6,6,A[0]);arc(10,12,6,6,G[3]);crescent(10,12,5)
  for(const y of [18,30,42])gem(10,y,2,G)
  v(1,11,30,G[3]);cornice(0,43,22,5);ivy(3,6,13)
})
sprite('hub_sconce',7,12,2,f=>{
  cut(0,2,7,8,ink);cut(1,3,5,6,F[3]);box(2,3,3,5,F[5]);v(3,3+f,3,F[6])
  h(0,2,7,G[1]);h(1,1,5,G[3]);h(2,0,3,G[4]);h(1,8,5,G[2]);h(2,9,3,G[4]);v(3,10,2,Q[4])
})
function shelf(x,y,w,n){
  panel(x,y,w,n*11+5)
  for(let j=0;j<n;j++){
    const Y=y+3+j*11;box(x+3,Y,w-6,10,D[0])
    for(let i=x+4;i<x+w-6;){
      const P=[Q,J,C,G,V,L][rand(6)],b=5+rand(5),a=rand(2)+2
      box(i,Y+9-b,a,b,P[2]);v(i,Y+9-b,b,P[4]);h(i,Y+10-b,a,P[5]);p(i,Y+7,G[3])
      i+=a+1+rand(2)
    }
    plank(x+2,Y+9,w-4,3)
  }
  cornice(x-1,y-1,w+2,5);ivy(x+w-3,y+2,11)
}
sprite('hub_bookshelf',40,50,1,()=>{
  shadow(19,47,19,2);shelf(2,1,36,4)
  vase(27,35,4,J);ivy(6,3,15);blossom(5,6,V)
})
sprite('hub_notice',50,46,1,()=>{
  shadow(25,42,23,3)
  for(const x of [7,39]){panel(x,13,5,30);cornice(x-2,37,9,6,J)}
  panel(2,4,46,28)
  for(const [x,y,P] of [[5,9,G],[19,8,D],[32,10,G],[11,18,A],[27,19,F]]){
    box(x,y,11,9,D[0]);cut(x,y,10,8,0xd7bb80);box(x+1,y+1,8,5,0xf4dfaa)
    h(x+1,y+2,7,P[1]);h(x+1,y+4,5,D[3]);box(x+7,y+5,2,2,Q[3]);p(x+4,y,G[1])
  }
  cornice(0,1,50,6,J);moss(2,0,12);ivy(4,5,10);gem(25,4,4,G)
})
sprite('hub_wardrobe',36,62,1,()=>{
  shadow(18,58,17,3);panel(3,4,30,53)
  for(let x of [4,18]){
    panel(x,8,14,43)
    for(let y of [11,33]){
      cut(x+2,y,10,14,G[2],2);cut(x+3,y+1,8,12,D[1]);cut(x+4,y+2,6,10,D[3])
      gem(x+7,y+7,3,J);p(x+7,y+7,G[5])
    }
  }
  for(const x of [14,20]){arc(x,29,2,2,G[4]);p(x,26,G[5]);p(x,27,G[3])}
  cornice(2,2,32,7,J);cornice(2,51,32,6)
  for(let i=0;i<4;i++)h(8+i*2,2-i,20-i*4,G[2+i])
  gem(17,5,4,G);ivy(30,6,10)
})
sprite('hub_stele',24,36,1,()=>{
  shadow(12,33,11,2);cornice(1,27,22,7,S)
  cut(4,1,16,28,ink,4);cut(5,2,14,26,S[3],3);cut(7,4,11,22,J[1],2)
  stroke(G[3],6,22,6,6,9,3,14,3,17,6,17,22)
  crescent(12,10,4);h(9,16,7,G[2]);h(10,19,5,G[3]);h(8,22,8,G[2]);p(10,16,G[5])
  moss(3,27,7);ivy(5,8,9);gem(12,30,2,G)
})
sprite('hub_enchant',56,40,2,f=>{
  shadow(28,34,26,5);cornice(10,27,36,10,J);panel(12,16,32,14,V)
  for(const x of [12,40])cornice(x,17,5,15)
  cornice(8,13,40,7);gem(28,25,6,V)
  for(const d of [-1,1]){
    for(let i=0;i<10;i++){
      const x=28+i*d,y=10-R(sin(i*.23)*2)
      v(x,y,10,D[1]);v(x,y,8,i===0?G[2]:G[5]);h(x,y,1,white)
      if(i>1&&i<8)for(const j of [2,5])p(x,y+j,V[(i+j)%2+1])
    }
  }
  for(let j=0;j<8;j++) {const a=tau*(j+f/2)/8;star(R(28+23*cos(a)),R(13+9*sin(a)),j%2?V:A,1)}
})
sprite('hub_counter',90,36,1,()=>{
  shadow(45,32,44,3);panel(3,11,84,23);cornice(2,28,86,6)
  for(let j=0;j<4;j++){
    const x=9+18*j;cut(x,19,17,10,D[0]);cut(x+1,20,15,8,J[2]);h(x+2,21,13,J[4])
    h(x+5,23,6,G[3]);h(x+6,24,4,G[4]);p(x+6,23,G[5])
  }
  plank(2,9,86,9);h(2,17,86,G[3])
  for(let i of [5,82]){v(i,17,11,G[3]);p(i,18,G[5]);p(i,26,G[5])}
  cut(10,1,18,15,ink,2);panel(11,2,16,13);h(11,7,15,G[4]);gem(19,8,3,G)
  vase(67,15,5);vase(77,16,4,C);h(47,12,9,D[1]);h(48,11,7,G[5]);p(52,10,G[4])
})
sprite('hub_goods_rug',72,14,1,()=>{
  box(2,0,68,14,Q[1]);box(3,1,66,12,Q[2])
  for(let j of [1,12]) h(3,j,66,G[3])
  for(let i of [0,70])for(let j=1;j<14;j+=2)h(i,j,2,G[4])
  for(let i=0;i<6;i++){const x=i*11+8;stroke(Q[4],x-5,7,x,3,x+5,7,x,10,x-5,7);gem(x,7,2,G)}
})
sprite('hub_dummy',20,40,1,()=>{
  shadow(10,37,9,2);panel(7,9,6,29);plank(0,14,20,4)
  for(let i=0;i<4;i++){oval(9,7,7-i,7-i,[ink,G[2],G[3],G[4]][i]);oval(9,23,7-i,6-i,[ink,D[2],G[3],G[4]][i])}
  for(const y of [7,23]){arc(9,y,4,4,Q[3]);oval(9,y,2,2,Q[4]);p(8,y-1,Q[6])}
  h(6,14,8,Q[3]);stroke(Q[4],13,15,16,18,19,18)
})
sprite('hub_anvil_small',32,22,1,()=>anvil(15,10,14))
function leaf(x,y,dx,dy,b,P=L){
  const len=Math.hypot(dx,dy)||1
  for(let yy=min(0,dy)-2*b;yy<=max(0,dy)+b;yy++)for(let xx=min(0,dx)-b;xx<=max(0,dx)+b;xx++){
    const t=(xx*dx+yy*dy)/(len*len)
    if(t<0||t>1)continue
    const s=max(.5,b*(sin(t*Math.PI)**.8)),i=(xx*dy-yy*dx)/len+sin(t*Math.PI)*b*.32
    if(abs(i)>s)continue
    const k=abs(i)>s-.8?1:abs(i)<.55?4:(i*dx<0?2:3)
    p(x+xx,y+yy,P[k])
  }
}
sprite('hub_pot',22,34,1,()=>{
  shadow(10,31,10,2);vase(10,31,7);h(7,28,7,G[3]);box(8,14,4,5,D[2])
  for(const [x,y,r] of [[7,12,6],[14,10,6],[11,6,5]]){
    oval(x,y,r,r,L[0]);oval(x,y,r-1,r-1,L[2]);oval(x-1,y-1,r-2,r-2,L[3])
    moss(x-r+2,y-r+2,2*r-4);p(x-2,y-1,L[5])
  }
  ivy(16,12,8);blossom(8,11,V);blossom(15,6,Q)
})
sprite('hub_flower_barrel',18,28,1,()=>{
  barrel(8,17,J);for(let i=0;i<7;i++){const x=2+i*2,y=2+rand(6);v(x,y,12-y,L[2]);blossom(x,y,[Q,G,V][i%3])}
})
sprite('hub_campfire_ring',40,16,1,()=>{
  shadow(20,8,19,7);oval(20,8,16,5,D[0]);stroke(D[3],10,5,28,10);stroke(F[2],13,11,27,5)
  for(let i=0;i<12;i++){const x=R(19+16*cos(i*tau/12)),y=R(8+5*sin(i*tau/12));cut(x-3,y-2,6,5,ink);cut(x-2,y-2,5,4,S[2]);h(x-2,y-1,4,S[4]);p(x-1,y-2,G[3])}
})
function stair(x,y,w,b,asc){
  box(x,y,w,b,ink)
  for(let i=0;i<b/5;i++){
    const Y=asc?y+b-5-i*5:y+i*5,P=i<3?S:M
    box(x+1,Y,w-2,4,P[i<3?2:1]);h(x+1,Y,w-2,P[i<3?4:3]);h(x+w*.5-5,Y,11,Q[2])
    for(const j of [x+1,x+w-3]){h(j,Y,2,G[3]);h(j,Y+1,2,G[1])}
  }
}
sprite('hub_stairs_down',36,36,1,()=>{
  stair(2,3,32,31,false);cornice(0,0,36,5)
  for(let i of [0,32]){box(i,3,4,33,S[1]);v(i+1,3,32,G[3]);for(let j of [5,27])gem(i+1,j,2,G)}
  h(11,4,14,Q[4]);ivy(3,5,10)
})

function arch(x,y,r,b) {
  oval(x,y,r,r,ink);box(x-r,y,2*r+1,b,ink)
  for(let i=0;i<7;i++){
    const P=[S[0],S[4],S[3],S[2],J[2],G[3],ink][i];arc(x,y,r-i,r-i,P,.5,1)
    for(let d of [-1,1])v(x+d*(r-i),y,b,P)
  }
  for(let i=0;i<=12;i++){
    const a=.5*tau+i*tau/24
    line(x+cos(a)*(r-4),y+sin(a)*(r-4),x+cos(a)*r,y+sin(a)*r,S[1])
    if(i%3===0)gem(R(x+cos(a)*(r-3)),R(y+sin(a)*(r-3)),3,G)
  }
  for(let d of [-1,1])for(let j of [0,b-8])cornice(x+d*(r-3)-4,y+j,9,8,J)
}
sprite('hall_door_arch',44,62,1,()=>{
  arch(21,21,21,41);stair(7,17,29,45,true);ivy(5,12,16);ivy(37,13,8)
})
sprite('hub_portal_frame',92,64,1,()=>{
  brick(2,4,88,60);arch(45,36,36,28)
  for(const x of [1,78]){
    panel(x,7,13,55,J)
    for(const y of [4,16,54])cornice(x-1,y,15,7)
    lamp(x+6,30);ivy(x+2,6,13);moss(x+3,53,8)
  }
  for(const x of [1,64]){cornice(x,2,26,6,J);moss(x+2,0,18)}
  ivy(18,5,15);ivy(74,5,10)
})
sprite('hub_portal_swirl',68,74,3,f=>{
  // 拱月之門。天空與星軌分開繪製，三幀只移動繞行的星軌、星塵與水中反光。
  const x=34,y=36
  oval(x,y,33,36,ink);oval(x,y,32,35,J[1]);oval(x,y,30,33,A[1])
  oval(x,y,29,32,A[0]);oval(x,y,26,28,0x112238);oval(x,y,23,24,0x17364c)
  for(let i=0;i<29;i++){const a=rand(90),r=rand(11)+11;p(x+cos(a)*r,y+sin(a)*r,i%3?A[3]:C[4])}
  for(const d of [-1,1]) {
    const X=x+d*22
    poly(0x12303d,X,22,X-d*7,32,X-d*9,31,X-d*19,43,X+d*3,40)
    poly(0x09192c,X,30,X-d*9,37,X-d*10,34,X-d*16,43,X+d*2,43)
    for(let i=0;i<6;i++){
      const Y=33+i*2;h(X-d*3-(d<0?i:0),Y,2+i,J[1])
    }
  }
  for(let i=0;i<17;i++){
    const w=R(Math.sqrt(max(0,26**2-(i+6)**2)))
    h(x-w,42+i,w*2+1,i<3?A[2]:A[1]);h(x-w+rand(w),42+i,3+rand(6),A[3])
    h(x-4+rand(3)+sin(i*3+f*2)*3,42+i,3+rand(6),i%2?G[4]:G[2])
  }
  oval(x,y-5,13,13,J[1]);arc(x,y-5,13,13,G[2]);crescent(x,y-5,11)
  star(x-2,y-6,G,2);star(x-6,y-2,A,1)
  for(let i=0;i<4;i++){
    const a=i/4+.018*f
    arc(x,y,32,35,G[3],a,a+.26);arc(x,y,31,34,G[5],a+.05,a+.14)
    arc(x,y,29,32,C[3],a,a+.22);arc(x,y,28,31,C[5],a+.12,a+.16)
    arc(x,y,26,29,V[3],a+.06,a+.26);arc(x,y,26,29,V[5],a+.18,a+.21)
  }
  starMap(x,y,28,31,f*tau/36,C)
  for(let i=0;i<4;i++)gem(x+31*cos(tau*i/4),y+34*sin(tau*i/4),3,G)
})
sprite('hub_magic_circle',126,38,2,f=>{
  for(let d of [0,2,9])arc(63,19,62-d,18-d*.5,d?A[3]:G[3])
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){
    const a=i*tau/3+j*Math.PI
    line(63+cos(a)*50,19+sin(a)*13,63+cos(a+tau/3)*50,19+sin(a+tau/3)*13,V[3])
  }
  starMap(63,19,57,16,0,f?V:C);arc(63,19,20,8,G[3]);crescent(63,19,6)
})
// 展示廳。中間獎章、頂部徽記與名牌預留給動態文字和進度。
sprite('hall_plaque',44,50,2,f=>{
  const P=f?G:D
  cut(2,3,40,46,ink,3);cut(3,4,38,44,P[2],2);cut(4,5,36,42,G[f?5:3],2)
  cut(5,6,34,40,ink);box(6,7,32,38,Q[1])
  for(let x=7;x<37;x+=4){v(x,8,29,Q[2]);h(x,8,2,Q[3])}
  for(const x of [4,39])for(const y of [6,45])gem(x,y,2,P)
  for(let i=0;i<3;i++)arc(22,16,10-i,9-i,[G[1],G[3],G[0]][i])
  oval(22,16,7,7,0x190e20);cornice(6,36,32,10)
  box(8,38,28,6,G[f?5:4]);h(8,38,28,G[6])
  for(const d of [-1,1])for(let i=0;i<5;i++){
    const x=22+d*(10+i),y=22-i*3;line(x,y,x+d,y-3,G[2])
    if(f){box(x-1,y-3,3,2,L[3]);p(x-d,y-3,L[5])}
  }
  gem(22,4,4,f?Q:G);if(f)star(33,5,G)
})
sprite('hall_medal',7,7,3,f=>{
  const P=f===0?Q:G
  cut(1,0,5,6,ink);box(2,1,3,3,f?F[2]:Q[0])
  oval(3,4,2,2,P[f?1:0]);oval(3,4,1,1,P[f?4:1]);p(3,3,P[f===2?6:f?5:2]);if(f===2)star(4,3,G,1)
})
function skull(x,y){
  oval(x,y,5,5,ink);oval(x,y,4,4,M[5]);cut(x-2,y+2,5,4,M[4])
  for(let i of [-2,2]){box(x+i-1,y-1,2,2,ink);p(x+i,y,ink);v(x+i/2,y+4,2,M[1])}
  p(x,y+1,M[2]);h(x-2,y-3,3,white)
}
function sword(x,y,d){
  line(x-5*d,y+5,x+5*d,y-5,D[3]);line(x-2*d,y+2,x+5*d,y-5,C[5])
  line(x-d,y+3,x+5*d,y-3,M[3]);line(x-d,y+5,x-5*d,y+1,G[4]);p(x-3*d,y+3,G[6]);p(x+5*d,y-5,white)
}
function crown(x,y){
  for(let i=-6;i<=6;i++){
    const j=abs(i)%3;v(x+i,y-3+min(j,2),7-j,G[2]);v(x+i,y-3+j,5-j,G[4]);p(x+i,y+2,G[5])
  }
  for(let i of [-6,0,6])p(x+i,y-4,G[6])
  gem(x,y,2,Q)
}
sprite('hall_emblems',14,14,10,f=>{
  if(f===0){
    for(let j=0;j<9;j++){const k=abs(j-4);h(6-k,j+3,k*2+1,j<7?C[4]:G[4]);p(6-k,j+3,white)}
    for(let y of [1,11]){h(1,y,11,G[5]);h(1,y+1,11,G[2])}
  }else if(f===1){sword(6,6,1);sword(7,6,-1)}
  else if(f===2){skull(7,6);for(const i of [0,12])box(i,2,2,3,Q[4])}
  else if(f===3){vase(6,13,5,C);h(4,2,5,G[4]);h(5,3,3,C[5]);star(5,7,A,1)}
  else if(f===4){oval(6,6,6,5,Q[1]);oval(6,6,4,4,F[3]);cut(5,2,3,9,ink);p(4,4,white);v(6,0,2,F[4]);v(6,11,3,F[4])}
  else if(f===5){oval(6,7,5,5,C[5]);box(1,7,11,4,C[5]);for(const x of [2,6,10])v(x,11,2,C[4]);for(const x of [4,8])v(x,7,2,ink);h(2,3,9,G[4]);for(const x of [2,6,10])v(x,1,2,G[5])}
  else if(f===6){for(let i=0;i<88;i++){let a=i*.19,r=i/14;p(6+cos(a)*r,6+sin(a)*r,i<38?V[4]:V[5])}star(6,6,V,1)}
  else if(f===7){panel(1,3,12,10);h(2,7,10,G[4]);gem(7,8,2,G);p(3,1,G[5]);p(10,2,A[5])}
  else if(f===8){cut(1,2,12,10,D[3]);box(2,3,10,8,G[5]);v(6,3,9,G[2]);for(let y of [5,7,9]){h(3,y,2,D[2]);h(8,y,3,D[2])}}
  else {cut(1,3,11,8,G[5]);h(3,5,7,D[3]);h(3,7,5,D[3]);gem(10,9,3,Q);stroke(white,1,1,6,5,11,1)}
})
sprite('hall_case',30,40,4,f=>{
  shadow(14,36,14,3);panel(2,21,26,15);cornice(1,21,28,6,J)
  cut(3,2,24,20,ink);cut(4,3,22,18,A[1]);oval(15,17,9,3,Q[1]);h(9,16,12,Q[4])
  if(!f)crown(15,11)
  else if(f===1)skull(15,10)
  else if(f===2)sword(14,11,1)
  else {
    oval(15,10,5,7,V[0]);oval(15,10,4,6,V[2]);oval(14,9,3,5,V[3])
    for(const [x,y] of [[14,5],[16,9],[12,11],[15,14]]){h(x-1,y,3,V[1]);p(x,y+1,V[5])}
    p(13,7,V[6])
  }
  h(5,3,19,A[4]);v(4,4,16,A[3]);v(24,5,14,A[2]);line(5,8,9,4,C[4]);line(6,10,9,7,C[3])
  gem(15,29,3,G)
})
sprite('hall_statue',24,54,1,()=>{
  shadow(12,51,11,2);panel(1,40,22,11,S);cornice(0,39,24,6)
  cut(7,12,11,28,M[0],2);box(8,18,8,21,M[2]);v(9,23,14,M[4]);v(14,23,15,M[3])
  cut(3,14,18,10,ink,3);cut(4,15,16,8,M[3],2);h(5,16,12,M[4])
  for(let i of [3,16])cornice(i,18,5,12,M)
  cut(6,4,12,12,M[0],4);cut(7,5,10,10,M[3],3);h(8,8,8,M[5]);h(8,10,8,M[0]);v(11,6,9,G[3])
  stroke(G[4],10,5,11,1,12,1,13,5);h(7,25,10,G[3]);gem(11,24,3,J)
  v(12,26,13,M[5]);v(13,26,13,M[3]);moss(3,39,6)
})
sprite('hall_records',32,44,1,()=>{
  shadow(15,41,15,2);cut(5,1,22,34,ink,6);cut(6,2,20,33,S[3],5);cut(8,4,16,30,J[1],4)
  gem(16,9,5,G);crescent(16,9,3)
  for(let i=0;i<4;i++){h(12,17+i*4,8+i%3,G[3]);p(10,17+i*4,G[5])}
  cornice(2,32,28,8,S);moss(3,31,9);ivy(23,6,11)
})
sprite('hall_rope',40,20,1,()=>{
  for(let i=4;i<36;i++){
    const y=5+R(6*sin((i-4)/31*Math.PI));v(i,y,3,Q[1]);p(i,y,Q[4]);if(i%6===0)p(i,y+1,G[3])
  }
  for(let x of [3,36]){shadow(x,17,3,1);cornice(x-3,13,7,5);v(x,4,11,G[2]);v(x-1,4,11,G[5]);gem(x,4,3,G)}
})
sprite('hall_trophy',64,72,4,f=>{
  shadow(32,65,31,6);panel(5,52,54,15,J);cornice(3,50,58,7)
  panel(13,38,38,15,S);cornice(10,36,44,7,J);cornice(20,42,24,8)
  for(let i of [13,51]){
    arc(i,17,10,10,G[1]);arc(i,17,9,9,G[4]);arc(i,17,8,8,G[2]);arc(i,17,7,7,G[1])
    arc(i,17,9,9,G[6],.5,.83)
  }
  cornice(26,24,13,12);cornice(20,33,25,6)
  for(let j=0;j<22;j++) {
    const w=R(16-12*(j/21)**2.5)
    for(let i=-w;i<=w;i++){
      const k=(i+w)*16/w/2
      p(32+i,7+j,G[i===-w||i===w?0:k<2?3:k<4?5:k<6?6:k<9?4:k<11?3:k<14?2:k<15?1:4])
    }
  }
  oval(32,7,17,4,G[0]);oval(32,7,16,3,G[5]);oval(32,7,14,2,G[1]);h(22,7,13,G[2])
  gem(32,19,7,G);gem(32,19,5,Q);p(31,17,white)
  for(let d of [-1,1])for(let i=0;i<4;i++)leaf(32+d*(11+i*2),36-i*3,5*d,-4,2)
  star([17,23,44,50][f],[8,5,8,13][f],G,2);star(39,42,G,1)
  gem(32,60,4,G)
})

// 溫室。窗格橫向銜接，中段留給種植提示與花朵。
sprite('farm_bay',80,72,1,()=>{
  for(let i=0;i<6;i++)box(0,12*i,80,12,[0x090f26,0x0b1832,0x112845,0x173e55,0x1b5259,0x285253][i])
  for(let i=0;i<20;i++)p(rand(80),rand(40),i%4?A[3]:C[5])
  for(let i=0;i<4;i++){
    let x=[10,32,51,67][i],y=[28,41,37,23][i],P=i%2?A:J
    poly(P[1],x-3,y,x+2,y,x+7,65,x-8,65)
    stroke(P[2],x+2,y,x+3,y+14,x+7,65)
    for(let j=0;j<4;j++){
      const X=x-12+j*8,Y=y+abs(j-1)*3
      oval(X,Y,9,5,P[1]);oval(X-1,Y-1,7,4,P[2]);h(X-3,Y-5,6,P[3])
    }
    for(let j=0;j<5;j++)p(x-9+rand(18),y+rand(5),A[4])
  }
  for(const x of [6,17,33]){line(x,56,x+23,16,A[3],95);line(x+1,56,x+24,16,A[3],95)}
  for(const x of [1,21,40,58,77]){v(x,4,61,S[0]);v(x+1,5,60,S[2])}
  for(let r=0;r<5;r++)arc(39,33,38-r,32-r,[J[1],G[2],J[1],J[3],S[0]][r],.5,1)
  for(const y of [29,50]){h(0,y,80,J[0]);h(0,y+1,80,J[2])}
  h(0,0,80,J[0]);for(let x of [1,39,77]){v(x,0,12,J[2]);gem(x,7,3,G)}
  for(let x of [0,17,36,58,75]){moss(x,0,13);ivy(x+1,1,5+rand(14))}
  brick(0,63,80,9);h(0,63,80,S[4]);h(0,70,80,G[2])
  for(let x of [3,22,63]){moss(x,61,13);ivy(x+6,63,5)}
})
sprite('farm_water',20,14,3,f=>{
  for(let j=0;j<14;j++)h(0,j,20,[S[2],J[0],A[1],A[1],A[2],A[2],A[2],A[1],A[2],A[2],J[1],ink,S[3],S[1]][j])
  for(const [x,y,n] of [[2,4,7],[13,6,3],[4,8,6],[17,9,4]])for(let i=0;i<n;i++)
    p((x+i+f*7)%20,y,i===2?A[4]:A[3])
  p((4+f*7)%20,5,A[5]);h(11,12,5,S[4])
})
function planter(locked){
  shadow(39,39,38,5);cut(3,2,72,39,ink,2);brick(4,22,70,17)
  cut(4,3,70,22,S[3]);h(5,3,68,S[5]);cut(7,6,64,15,J[0],2);cut(8,7,62,13,locked?D[0]:0x332024)
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){
    const x=10+i*7+rand(3),y=9+j*4+rand(2)
    h(x,y,5,locked?L[0]:D[1]);h(x+1,y-1,3,locked?L[1]:D[2]);p(x+2,y-1,locked?L[2]:D[3])
    if(!locked&&(i+j)%3===0)p(x+2,y,A[4])
  }
  h(5,22,68,S[4]);h(4,24,70,J[1]);cut(10,26,58,10,S[1]);cut(11,27,56,8,J[2])
  for(const x of [6,66]){cornice(x,23,6,16,J);gem(x+2,29,2,G)}
  for(const d of [-1,1]){
    const a=39+d*8,b=39+d*22
    stroke(J[4],a,31,b,31,b,29,b-d*3,29)
    p(a+d*2,30,G[3]);p(a+d*3,29,G[3]);p(a+d*2,32,G[3])
  }
  gem(39,30,5,G);gem(39,30,3,A)
  moss(4,3,8);moss(61,21,10);ivy(66,24,9)
  if(locked){
    for(let x of [6,18,47,61]){moss(x,4,13);ivy(x+3,6,10+rand(12));moss(x,20,11);ivy(x+6,23,10+rand(12))}
    for(let d of [-1,1])for(let i=0;i<7;i++){
      const x=39+d*(6+i*4),y=29-i*2;arc(x,y,3,2,M[0]);arc(x,y,2,1,M[3]);p(x-1,y-1,M[4])
    }
    arc(39,28,4,6,ink);arc(39,28,3,5,G[4]);cornice(32,27,15,11);oval(39,31,1,1,G[0]);v(39,32,3,G[0])
  }
}
sprite('farm_planter',78,46,1,()=>planter(false))
sprite('farm_planter_locked',78,50,1,()=>planter(true))
sprite('farm_hanging_lamp',9,44,2,f=>{
  v(4,0,30,G[1]);for(let j=0;j<28;j+=5){v(4,j,2,G[3]);p(3,j+1,G[2])}
  lamp(4,35,f)
})
sprite('farm_lamp_post',10,34,2,f=>{
  shadow(5,32,4,1);box(3,11,4,18,ink);v(4,11,17,J[4]);v(5,11,17,J[2]);cornice(1,27,8,6,J);lamp(4,6,f)
})
sprite('farm_altar',64,76,2,f=>{
  shadow(32,67,31,8)
  oval(32,61,29,11,J[0]);oval(32,59,28,10,S[2]);arc(32,59,25,8,G[3]);starMap(32,59,25,8,0,G)
  panel(19,30,26,31,J);cornice(16,55,32,8,S);cornice(14,28,36,8,G)
  for(const x of [20,39])cornice(x,35,5,20,S)
  gem(32,45,6,G);gem(32,45,4,V);moss(17,54,10);ivy(41,33,15)
  for(let i=0;i<9;i++){
    const dx=i-4
    leaf(32+dx*2,29,dx*3,-9+abs(dx),3,J)
  }
  const y=15-f
  arc(32,y,16,13,V[2]);starMap(32,y,16,13,f*tau/24,V)
  oval(32,y,10,10,V[0]);oval(32,y,9,9,V[2]);oval(30,y-2,7,7,V[3]);oval(28,y-4,4,3,V[4])
  crescent(32,y,7);star(28,y-3,V)
  for(let x of [10,52]){moss(x-5,57,10);blossom(x,55,V)}
})
sprite('farm_seed_cabinet',36,54,1,()=>{
  shadow(17,51,17,2);panel(1,4,34,46);cornice(0,1,36,6,J)
  for(let i=0;i<8;i++){
    const x=4+(i%2)*14,y=8+floor(i/2)*10,P=[A,G,V,C,Q,F,L,J][i]
    cut(x,y,13,9,D[0]);plank(x+1,y+1,11,7);gem(x+4,y+4,3,P);h(x+8,y+4,3,G[4]);p(x+8,y+4,G[6])
  }
  moss(1,0,14);ivy(3,5,13);gem(17,4,4,G)
})
sprite('farm_tool_rack',32,36,1,()=>{
  shadow(16,33,15,2);panel(3,5,4,28);panel(26,5,4,28);plank(1,2,30,6);plank(1,17,30,5)
  box(9,6,2,25,D[3]);v(9,6,23,G[3]);cut(6,28,8,7,M[1]);cut(7,29,6,5,M[4]);v(10,30,4,M[5])
  arc(23,21,5,6,A[1]);arc(23,21,4,5,A[4]);vase(23,34,6,A)
  stroke(A[3],19,30,15,24,15,21);h(13,21,4,A[5]);ivy(27,4,8)
})
sprite('farm_compost',20,26,1,()=>{
  barrel(10,15,L)
  for(let i=0;i<5;i++){const x=5+i*2;leaf(x,9,i*3-5,-5-rand(4),2)}
  gem(10,15,3,G)
})
sprite('farm_glow_mushroom',12,12,2,f=>{
  cut(4,5,4,7,A[1]);v(5,7,4,A[4]);oval(5,5,5,3,A[0]);oval(5,4,4,3,A[3+f]);h(3,2,4,A[5]);p(7,4,A[6]);p(3,5,A[6])
})
sprite('farm_cookpot',48,50,3,f=>{
  shadow(24,46,23,3);brick(4,31,40,18)
  cornice(3,33,42,6,S);cut(12,38,24,11,F[0],2)
  for(let i=0;i<3;i++)flame(17+i*7,47,3+(f+i)%2,f+i)
  for(let x of [5,42]){arc(x,22,4,5,G[1]);arc(x,22,3,4,G[4])}
  oval(24,24,17,12,ink);oval(24,24,16,11,M[1]);oval(22,23,14,10,J[2])
  arc(23,24,14,9,J[4],.29,.54);arc(24,24,15,10,G[2],.09,.37)
  h(10,23,5,S[5]);gem(24,27,5,G);gem(24,27,3,F)
  oval(24,17,18,6,ink);oval(24,16,17,5,S[4]);oval(24,16,15,4,D[1]);oval(24,17,14,3,F[3])
  for(let i=0;i<7;i++){const x=12+i*4,y=16+(i+f)%3;h(x,y,3,i%3?G[4]:L[4]);p(x,y-1,G[6])}
  for(let i=0;i<3;i++)for(let j=0;j<9;j++){
    const x=15+i*9+R(1.2*sin(j*.7+f*2+i)),y=12-j-(f+i)%3
    p(x,y,0xc7f7ef,190-17*j);p(x+1,y,white,100-8*j)
  }
})
// 作物以 (38,78) 扎根。三幀依序為萌芽、成長與成熟。
function stalk(x,y,X,Y,P=L){
  const midx=R((X+x)/2)+2,midy=R((Y+y)/2)
  for(let i=-1;i<=1;i++)stroke(P[[3,2,1][1+i]],x+i,y,midx+i,midy,X+i,Y)
}
function bud(x,y,r,P){
  oval(x,y,r,r,P[0]);oval(x,y,r-1,r-1,P[2]);oval(x-1,y-1,max(1,r-2),max(1,r-2),P[4])
  p(x-1,y-1,P[6]);p(x+1,y+1,P[3])
}
function mushroom(x,y,r){
  const top=y-R(1.32*r)
  cut(x-R(r*.25),top,R(.48*r)+1,y-top,D[0],2)
  box(x-R(.19*r),top,R(.35*r),y-top-1,0xb59074)
  box(x-R(.17*r),top,R(.13*r),y-top-2,0xf6dfb2)
  for(let j=0;j<3;j++){
    const width=R(r*(.2+j*.04));h(x-width,top+R(r*.35)+j,width*2,j===2?D[1]:G[5])
  }
  oval(x,top,r,roundPos(r*.5),F[0]);oval(x,top+1,r-1,roundPos(r*.36),0xf9c386)
  for(let i=-r+2;i<r;i+=3)line(x,top,x+i,top+R(Math.sqrt(r*r-i*i)*.34),D[3])
  for(let i=-r;i<=r;i++){
    const b=R(Math.sqrt(r*r-i*i)*.84)
    v(x+i,top-b,b+2,F[0]);if(b<2)continue
    v(x+i,top-b+1,b-1,Q[2]);v(x+i,top-b+1,R(b*(i<0?.77:.53)),F[3]);p(x+i,top-b+1,F[4])
  }
  for(let [a,b,k] of [[-.65,.32,.12],[-.28,.58,.16],[.31,.47,.12],[.66,.2,.1],[-.1,.2,.07]]){
    const X=x+R(r*a),Y=top-R(r*b)
    oval(X,Y,roundPos(k*r),roundPos(r*k*.75),G[5]);p(X-1,Y-1,white)
  }
}
const roundPos=k=>max(1,R(k))
function petal(x,y,a,length,w,P){
  const ux=cos(a),uy=sin(a)
  for(let yy=-length;yy<=length;yy++)for(let xx=-length;xx<=length;xx++){
    const t=(xx*ux+yy*uy)/length,i=yy*ux-xx*uy
    if(t<0||t>1)continue
    const b=w*(.16+.84*(sin(t*Math.PI)**.85))
    if(abs(i)>b)continue
    const index=abs(i)>b-.82?1:t<.25?2:abs(i)<.65?5:i<0?3:4
    p(x+xx,y+yy,P[index])
  }
}
function grow(name,P,f){
  shadow(38,77,f===2?24:10,2)
  if(!f) {
    stalk(38,77,38,66);leaf(37,70,-7,-6,3);leaf(39,68,7,-7,3);bud(38,65,2,P);return
  }
  const large=f===2
  for(let i=0;i<(large?9:5);i++){
    const d=i%2?1:-1
    leaf(38+d*R(i*1.4),76,d*(5+rand(large?13:6)),-6-rand(large?12:5),large?4:3)
  }
  if(name.startsWith('spirit')){
    const y=large?31:56
    stalk(37,76,38,y,J);leaf(39,67,-(large?21:10),large?-15:-7,large?6:3,J)
    leaf(40,60,large?18:11,large?-16:-6,large?6:3,J)
    if(!large){bud(38,y,6,P);star(36,y-3,P,1);return}
    const n=P===F?9:P===A?8:6,r=P===C?23:21
    for(let i=0;i<n;i++)petal(38,y,i*tau/n-tau/4,r,6,P)
    for(let i=0;i<n;i++)petal(38,y,(i+.5)*tau/n-tau/4,14,4,P)
    bud(38,y,7,P===C?C:G);star(37,y-1,G,3)
    for(const [x,Y] of [[14,15],[65,24],[17,43],[54,9],[29,57]])star(x,Y,P,1)
  }else if(name==='crop_mush'){
    mushroom(38,76,large?26:11);if(large){mushroom(19,76,8);mushroom(54,78,6)}
  }else if(name==='crop_crystal'){
    for(let i=0;i<(large?5:3);i++) {
      const angle=-tau/4+[.84,-.66,.43,-.36,0][i],r=(large?29:9)+5*i
      const X=38+R(r*cos(angle)),Y=76+R(r*sin(angle)),w=large?7:4
      poly(P[0],38-w,76,X-w,Y+w,X,Y-w,X+w,Y+w,38+w,76)
      poly(P[3],38-w+1,75,X-w+1,Y+w,X,Y-w+2,X+w-1,Y+w,38+w-1,75)
      poly(P[5],38-w+1,75,X-w+1,Y+w,X,Y-w+2,X,Y+w+4)
      poly(P[2],38,75,X,Y+w+4,X+w-1,Y+w,38+w-1,75)
      line(X,Y-w+1,X-w+1,Y+w,P[6]);p(X,Y,P[6])
    }
    if(large){star(31,34,P);star(52,51,P)}
  }else if(name==='crop_grain'){
    for(let i=0;i<(large?7:3);i++){
      const x=38+(i%2?1:-1)*i*(large?4:5),y=large?19+rand(20):51+rand(9),k=large?5:3
      stalk(38,76,x,y,L)
      for(let j=0;j<k;j++)for(const d of [-1,1]){
        const Y=y+4*j+(d>0?2:0);line(x,Y,x+d*4,Y-8,G[3])
        oval(x+d*2,Y-1,2,3,G[1]);oval(x+d*2,Y-2,1,2,G[4]);p(x+d*2,Y-3,G[6])
      }
      leaf(x, y+k*4,x<38?-7:7,-8,2)
    }
  }else {
    const stems=large?5:3
    for(let i=0;i<stems;i++){
      const d=i%2?1:-1,x=38+d*(large?6:5)*i,y=large?29+i*4:56+i*3
      stalk(38+d*i*2,76,x,y);leaf(x,y+4,d*8,-5,3);leaf(x,y+13,-d*7,-7,2)
      if(name==='crop_pepper'){
        const n=large?19:11
        for(let j=0;j<n;j++) {
          const dx=d*R((j/n)**3*6),k=R((large?5:3)*(1-j/n)**.65)
          h(x+dx-k,y+j,2*k+1,P[0]);if(k>0)h(x+dx-k+1,y+j,2*k,P[2])
          if(k>=2){h(x+dx-k+1,y+j,k,P[3]);p(x+dx-k+1,y+j,P[4])}
        }
        h(x-2,y,5,L[3]);v(x-2,y+3,4,G[5])
      }else for(let j=0;j<(large?3:1);j++){
        const X=x+[0,d*5,-d*3][j],Y=y+j*7
        if(P===A){line(x,y,X,Y+2,J[4]);bud(X,Y+4,large?4:3,A);h(X-4,Y+7,9,A[3]);p(X,Y+8,G[5])}
        else bud(X,Y+3,large?5:3,C)
      }
    }
  }
  for(let i=0;i<5;i++)leaf(38+(i-2)*3,77,(i-2)*5,-4-rand(4),2)
}
for(const [name,P] of Object.entries({crop_bell:A,crop_mush:Q,crop_crystal:V,crop_grain:G,crop_frost:C,crop_pepper:F,spirit_moss:A,spirit_frost:C,spirit_lava:F})){
  sprite(name,76,80,3,f=>grow(name,P,f))
}
sprite('dish_icons',20,20,7,f=>{
  shadow(10,17,9,2)
  if(f===1){
    oval(9,11,8,6,D[0]);oval(9,11,7,5,G[2]);oval(8,10,6,4,G[4]);h(5,7,7,G[5])
    for(let i of [6,9,12]){line(i,7,i-2,10,D[2]);p(i,8,G[6])}
  }else if(f===3){
    oval(10,16,9,2,C[4]);cut(4,5,13,12,C[1],3);cut(5,6,11,10,C[3],2)
    h(7,6,7,C[5]);v(6,8,6,C[4]);p(7,8,C[6]);bud(10,5,3,C);leaf(11,5,5,-3,2)
  }else{
    const P=[A,G,L,C,F,Q,L][f],b=f>=5?5:7
    oval(9,11,8,b,ink);oval(9,11,7,b-1,J[3]);h(4,14,11,G[3]);p(4,13,J[6])
    oval(9,10,8,3,G[5]);oval(9,10,7,2,P[3])
    if(f===5)h(15,12,5,D[4])
    for(let i=0;i<3;i++){
      const x=5+i*4,y=7+i%2
      if(!f){bud(x,y,2,A);v(x-1,y-4,2,A[5])}
      else if(f===2)gem(x,y,3,V)
      else if(f===4){cut(x-1,y,4,4,D[2]);h(x,y,3,G[4]);p(x,y+1,F[5])}
      else if(f===5)stroke(F[4],x-1,y,x,y+3,x+2,y+3)
      else bud(x,y,3,[F,G,A][i])
    }
  }
})

// 熔爐工坊。古銅軸承、包鐵桌角、琺瑯器皿和木匠的手繪藍圖。
function gear(x,y,r,P=G) {
  oval(x,y,r-1,r-1,ink)
  for(let j=0;j<8;j++){
    const a=tau*j/8,X=x+R(cos(a)*(r-1)),Y=y+R(sin(a)*(r-1))
    box(X-1,Y-1,3,3,P[1]);h(X-1,Y-1,2,P[3])
  }
  oval(x,y,r-2,r-2,P[2]);arc(x,y,r-2,r-2,P[4],.47,.88)
  oval(x,y,max(1,r-4),max(1,r-4),P[0])
  p(x-1,y-1,P[4]);p(x,y,P[1])
}
function instrument(x,y,r){
  oval(x,y,r+1,r+1,G[0]);oval(x,y,r,r,G[3]);oval(x,y,r-1,r-1,M[1]);oval(x,y,r-2,r-2,0xead798)
  for(let i=0;i<7;i++){const a=(i+6)*Math.PI/6;p(x+(r-3)*cos(a),y+(r-3)*sin(a),i>4?Q[4]:D[2])}
  line(x,y,x+(r-2)*.61,y-(r-2)*.75,Q[3]);p(x,y,ink)
}
function pipe(x,y,n){
  box(x,y,6,n,M[0]);box(x+1,y,4,n,G[1]);v(x+1,y,n,G[3]);v(x+2,y,n,G[4])
  for(let j=y;j<y+n-4;j+=17)cornice(x-1,j,8,5,M)
}
function hammer(x,y,d,P=M) {
  line(x,y,x+8*d,y+9,D[1]);line(x+1,y,x+8*d+1,y+9,G[3])
  for(let j=0;j<5;j++)line(x-4*d,y+4-j,x+3*d,y-3-j,P[[0,2,3,4,5][j]])
}
function valve(x,y,r){
  for(let j=0;j<8;j++){const a=j*tau/8;line(x,y,x+r*cos(a),y+r*sin(a),Q[2])}
  arc(x,y,r,r,Q[0]);arc(x,y,r-1,r-1,Q[4]);arc(x,y,r-2,r-2,Q[2]);arc(x,y,r-1,r-1,F[5],.6,.8);gem(x,y,3,G)
}
sprite('ws_valve',22,30,1,()=>{
  pipe(8,5,25);valve(10,20,9);instrument(10,7,6)
})
sprite('ws_furnace',96,118,3,f=>{
  const brickRamp=pal('1c1020 3c1721 6b3029 8c4735 b86337 e29049 ffc677')
  brick(29,0,39,47,brickRamp);v(29,0,41,ink);v(67,0,41,ink)
  for(const y of [4,30]){cornice(27,y,43,6,M);h(29,y+2,38,G[2]);for(let x=31;x<68;x+=8)p(x,y+2,G[5])}
  for(const x of [18,71]){pipe(x,19,29);cornice(x-1,16,8,6,G)}
  panel(3,43,90,73,M);brick(5,52,86,61,brickRamp)
  for(const x of [0,81]){
    panel(x,47,15,68,M);pipe(x+4,52,60)
    for(const j of [53,84,105])cornice(x,j,15,7,G)
    gear(x+7,74,7)
  }
  for(const y of [40,55,110])cornice(1,y,94,7,M)
  cut(4,46,88,11,M[0]);for(let x=6;x<89;x+=5){
    v(x,47,9,M[3]);v(x+1,47,9,M[2]);v(x+3,48,6,F[1]);v(x+3,52,2,F[3])
  }
  gear(48,43,14,G);instrument(48,43,9)
  for(let x of [21,74]){instrument(x,49,7);gear(x,101,7,M)}
  arch(48,84,24,24)
  // 拱內銅環與熔火，保留足夠深色磚襯托火舌。
  for(let i=0;i<5;i++){
    const c=[G[1],G[2],F[1],F[2],F[3]][i],r=17-i
    oval(48,85,r,r,c);box(48-r,85,2*r+1,22,c)
  }
  for(let i=0;i<7;i++){
    const x=36+4*i,height=10+((f+i*2)%3)*4+(3-abs(i-3))*3
    for(let j=0;j<height;j++){
      const w=R(5*(1-j/height)),dx=R(2.1*sin(j*.29+i+f))
      h(x-w+dx,105-j,2*w+1,F[j<height*.38?6:j<height*.73?5:4])
    }
  }
  for(let j=0;j<12;j++){
    const x=34+rand(26),y=75+((j*3+f*7)%18);p(x,y,G[6]);if(j%3===0)p(x,y-1,F[5])
  }
  cornice(25,103,47,8,M);h(27,104,43,F[4]);h(34,104,29,G[5])
  for(let x=32;x<67;x+=6){v(x,98,7,D[1]);v(x+1,99,5,G[1]);p(x+1,98,F[5])}
  for(let i=0;i<5;i++){const x=18+i*15;cut(x,112,4,5,M[0]);p(x+1,112,G[4])}
})
sprite('ws_coal',30,16,2,f=>{
  shadow(14,13,14,2)
  for(let i=0;i<8;i++){
    const x=3+3*i,y=5+R(abs(i-4)*2)
    cut(x-3,y-3,7,6,ink,2);h(x-2,y-2,4,M[2]);h(x-2,y-1,2,M[1]);p(x,y+1,F[f===i%2?4:2])
  }
})
sprite('ws_anvil',54,36,1,()=>{
  anvil(26,17,25);h(23,5,16,F[3]);h(24,4,14,F[5]);h(28,4,8,F[6]);hammer(35,7,1)
  gem(28,17,4,G);h(20,29,15,G[2])
})
sprite('ws_pegboard',98,40,1,()=>{
  panel(0,1,98,39);cut(4,5,90,29,D[1])
  for(let y=7;y<33;y+=4)for(let x=6;x<93;x+=5)p(x,y,D[0])
  for(const x of [11,30,46])hammer(x,13,1)
  for(let j=0;j<3;j++){const x=60+j*6;v(x,9,15,M[4]);v(x+1,9,11,M[2]);box(x-1,20,4,8,[J,Q,G][j][2]);v(x,21,6,G[3])}
  gear(85,13,6);gear(83,25,5,M)
  h(7,29,49,M[4]);h(9,30,32,M[2]);h(9,28,10,G[3]);cornice(1,1,96,5,M)
})
function print(x,y,w,b,style){
  cut(x,y,w,b,ink);box(x+1,y+1,w-2,b-2,A[1])
  for(let j=4;j<w-2;j+=5)v(x+j,y+1,b-2,0x184666)
  for(let j=4;j<b-2;j+=5)h(x+1,y+j,w-2,0x184666)
  const cy=y+R(b*.55),cx=x+R(w/2),r=R(b*.26)
  arc(cx,cy,r,r,A[4]);arc(cx,cy,r-2,r-2,A[3]);p(cx,cy,C[5])
  if(style) {
    for(let d of [-1,1]){arc(cx+d*r,cy+1,r-1,r-1,C[5]);line(cx,cy-r,cx+d*r,cy+1,C[4])}
  }else{
    stroke(C[5],x+3,y+b-5,cx,y+4,x+w-4,y+b-5,x+3,y+b-5)
    for(let i=0;i<4;i++)v(x+4+i*3,y+b-4,2,A[3])
  }
  for(let X of [x+2,x+w-3])for(let Y of [y+2,y+b-3])p(X,Y,C[4])
  box(cx-1,y,3,3,Q[3]);p(cx,y,G[6])
}
sprite('ws_blueprint_a',42,30,1,()=>print(0,0,42,30,0))
sprite('ws_blueprint_b',32,26,1,()=>print(0,0,32,26,1))
sprite('ws_shelf',92,34,1,()=>{
  for(let x of [4,45,83])panel(x,3,5,30)
  for(let j=0;j<2;j++){
    const y=11+j*16
    plank(0,y+1,92,5)
    for(let i=0;i<8;i++){
      const x=7+i*11
      if((i+j)%3===0)gear(x,y-4,5,j?M:G)
      else {const P=[C,F,J,G,Q,A,V,G][(i+j)%8];vase(x,y,4,P);h(x-2,y-9,5,G[3]);p(x-1,y-9,G[5])}
    }
    for(let x of [4,45,83])gem(x,y+3,2,G)
  }
})
function desk(w,b){
  shadow(w/2,b-4,w/2-2,3)
  const y=R(b*.17),layer=R(b*.44)
  for(let x of [6,w-12]){
    panel(x,y+layer,7,b-y-layer-4);cornice(x-1,b-12,9,6,M)
    v(x+2,y+layer+5,b-y-layer-11,D[4])
    h(x+1,b-5,5,G[2])
  }
  panel(2,y,w-4,layer+5)
  for(let j=y+2;j<=y+layer-4;j+=5)plank(4,j,w-8,5)
  cornice(1,y+layer,w-2,6,D)
  for(let x of [4,w-8]){box(x,y+1,4,layer,M[2]);v(x,y+2,layer-1,M[4]);gem(x+2,y+layer+2,2,G)}
}
sprite('ws_drafting',110,64,1,()=>{
  desk(110,64);print(12,13,52,26,0);print(60,18,28,20,1)
  for(let i of [0,1]){h(19,40+i,40,i?G[2]:G[4]);for(let j=23;j<58;j+=4)p(j,40,G[1])}
  vase(96,36,5,J);for(let i=-1;i<2;i++)line(96+i,26,96+i*4,17,G[4])
  lamp(93,6);h(86,14,15,D[1])
})
sprite('ws_workbench',74,44,1,()=>{
  desk(74,44);hammer(38,16,1);gear(56,17,5);gear(62,20,5,M)
  cornice(10,3,15,16,M);cornice(15,0,18,7,M);v(24,1,5,ink);h(7,14,22,G[2]);v(7,11,8,G[4])
})
sprite('ws_lift',104,66,1,()=>{
  shadow(52,61,51,4);panel(4,45,96,15,M);cornice(1,43,102,8,M)
  for(let x=6;x<96;x+=12){for(let j=0;j<3;j++)line(x+j,56,x+j+5,51,G[3]);p(x+7,54,M[4])}
  for(let x of [24,79]){
    for(let i=0;i<10;i++)line(x,30,x+12*cos(tau*i/10),30+12*sin(tau*i/10),M[2])
    for(let i=0;i<4;i++)arc(x,30,13-i,13-i,[ink,G[2],G[3],M[0]][i])
    arc(x,30,12,12,G[5],.55,.82);gear(x,30,5)
  }
  for(let j=0;j<4;j++){
    stroke(G[[0,3,4,1][j]],24,28+j,43,11+j,54,30+j,70,12+j,43,11+j,24,28+j,54,30+j)
    stroke(G[[0,3,4,1][j]],79,29+j,64,3+j,75,3+j)
  }
  gear(54,31,7);cut(35,6,15,5,D[1]);h(36,6,12,D[4]);vase(55,22,4,A)
})
sprite('ws_display',66,42,2,f=>{
  shadow(33,35,31,5);oval(33,26,29,11,M[0]);box(4,14,59,14,M[1])
  for(let x=7;x<62;x+=7){v(x,17,12,M[2]);v(x+1,16,10,M[3])}
  arc(33,24,29,11,G[3],0,.5);oval(33,16,30,12,ink);oval(33,15,29,11,M[2])
  arc(33,15,27,10,G[4]);oval(33,15,22,8,A[1]);arc(33,15,21,7,A[4+f]);arc(33,15,14,4,A[3])
  starMap(33,15,25,9,f*.12,A);gem(33,30,4,G);gem(33,30,2,A)
})
sprite('ws_hologram',36,46,2,f=>{
  for(let y=5;y<43;y+=3)h(3,y,30,A[3],78)
  const c=A[4+f]
  stroke(c,12,43,14,31,12,18,7,18,3,27)
  stroke(c,24,43,22,31,24,18,29,18,32,27)
  stroke(c,12,18,18,21,24,18);arc(18,11,6,7,c);gem(18,26,4,A)
  h(12,10,13,A[5]);h(14,30,9,A[3]);for(const i of [13,24])star(i,16+f*6,A,1)
})
sprite('ws_chest',40,38,2,f=>{
  shadow(19,34,19,3);panel(2,f?1:7,36,18);cornice(2,f?0:7,36,6,G)
  if(f){
    cut(4,3,32,14,J[0]);for(let i of [6,14,28])gear(i+1,18,5,G);star(20,11,G)
  }
  panel(2,19,36,15);h(3,19,34,G[4]);h(4,32,33,G[3])
  for(let i of [6,29]){box(i,f?20:9,5,f?13:24,M[1]);v(i+1,f?21:10,f?11:22,M[4]);p(i+2,29,G[5])}
  cornice(14,18,12,10,G);v(19,21,4,ink);p(20,21,ink)
})
for(let [name,P] of [['green',J],['red',Q]])sprite('ws_barrel_'+name,18,24,1,()=>{
  barrel(8,11,P);gem(8,11,3,G);h(6,4,4,M[3]);p(7,4,M[6])
})
sprite('ws_gear_pile',40,24,1,()=>{
  shadow(19,20,19,3);gear(9,12,8,M);gear(20,11,10,G);gear(31,14,7,J);gear(12,17,5,G);hammer(28,8,1)
})
// 四隻小寵物
sprite('pet_wisp',11,13,2,f=>{
  const y=6+f;oval(5,y,5,5,A[1]);oval(5,y,4,4,A[4]);oval(4,y-1,3,3,A[5])
  v(3,y-1,2,A[1]);v(6,y-1,2,A[1]);p(4,y+2,A[3]);p(5,y+2,A[3]);p(5+f,y-6,A[6]);p(2,y+5,A[4])
})
sprite('pet_frog',12,10,2,f=>{
  shadow(5,8,5,1);oval(5,5,5,3,L[1]);oval(5,5,4,2,L[4]);oval(5,6,3,1+f,L[6])
  for(let x of [2,8]){oval(x,3,2,2,L[3]);box(x-1,2,2,2,ink);p(x-1,2,G[6]);h(x-1,7,3,L[3])}
  h(4,5,3,L[1])
})
sprite('pet_robot',14,18,2,f=>{
  shadow(7,16,6,1);for(let x of [3,9])box(x,13+f,2,3,M[3]);v(6,1,5,M[4]);p(6,1,F[4+f])
  cut(1,4+f,12,10,ink,2);cut(2,5+f,10,8,M[3]);cut(3,6+f,8,5,M[0]);for(let x of [4,8])h(x,8+f,2,A[5])
  h(5,12+f,4,G[4]);p(3,5+f,M[5])
})
sprite('pet_snail',16,12,2,f=>{
  shadow(8,10,7,1);cut(1,7,14,4,G[2]);h(3,8,11,G[5]);bud(6,5,5,A)
  arc(6,5,2,2,A[2],0,.82)
  for(let x of [11,14]){v(x,4+f,5,G[4]);p(x,4+f,ink)}
})
if(made.size!==74)throw Error('缺少素材，只有 '+made.size+' 組')
console.log('月影苔庭四房完成 '+made.size+' 組、'+total+' 幀')

