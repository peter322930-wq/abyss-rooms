// 月庭裝備、行囊和火邊小鎮。node art/claude_src/moon_loot.cjs
// 手工像素座標，色階從暗到亮。讀取原有 manifest 的格數和大小，不修改圖集。
// 不用網路、字型或第三方套件。完成後依專案流程重組 atlas。
'use strict'
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib')
const dst = path.resolve(__dirname, '../claude')
const manifest = JSON.parse(fs.readFileSync(path.join(dst, 'manifest.json')))
const ramp = s => s.split(' ').map(x=>parseInt(x,16))
const K=0x070f1a, W=0xfffdf0
const G=ramp('693518 b96a1e f7ac2d ffe773 fffbd5') // brass
const J=ramp('093c45 117771 32c691 91fac2 e7fff3') // jade
const A=ramp('152d4d 1d699c 37cfee 9dfbff f3fffa') // ice
const B=ramp('171e48 263d91 3b74e4 74c4ff d9f9ff') // lapis
const S=ramp('192036 364b62 67869b a2c8cd e8ffff') // steel
const D=ramp('311c24 63352a 9c5131 d69448 f5d18a') // walnut
const R=ramp('57132f ac1937 ec334a ff7962 ffe4b1') // cinnabar
const F=ramp('93202c e83b15 ff7e10 ffd72e ffffad')
const P=ramp('451e64 7529a0 ab59e6 e0a4ff fde7ff')
const M=ramp('67164c b92977 f55097 ff96bb ffe7eb')
const L=ramp('1a4336 467534 82bb37 c2ef52 f8ffd3')
const I=ramp('6b493a b78757 ebc78b ffe9b3 fffcec')
const U=ramp('4e2933 9d5240 e08963 ffb883 ffe0b5')
const N=ramp('171320 302631 52353b 855444 b27552')
const half=Math.PI, tau=half*2
let width,height,px
function p(c,x,y){
  x=Math.round(x); y=Math.round(y)
  if(c===undefined)throw Error('Missing colour')
  if(x>=0&&x<width&&y>=0&&y<height)px[y*width+x]=c
}
function r(c,x,y,u,v){for(let j=y;j<=v;j++)for(let i=x;i<=u;i++)p(c,i,j)}
function l(c,...a){
  for(let i=2;i<a.length;i+=2){
    const x=a[i-2],y=a[i-1],dx=a[i]-x,dy=a[i+1]-y,n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))||1
    for(let k=0;k<=n;k++)p(c,x+k*dx/n,y+k*dy/n)
  }
}
function poly(c,...a){
  for(let y=0;y<height;y++){
    const xs=[]
    for(let i=0,j=a.length-2;i<a.length;j=i,i+=2){
      if ((a[i+1]>y)!==(a[j+1]>y))xs.push(a[i]+(y-a[i+1])*(a[j]-a[i])/(a[j+1]-a[i+1]))
    }
    xs.sort((a,b)=>a-b)
    for(let j=1;j<xs.length;j+=2)r(c,Math.ceil(xs[j-1]),y,Math.floor(xs[j]),y)
  }
  l(c,...a,a[0],a[1])
}
function o(c,x,y,w,h=w){
  for(let j=Math.ceil(y-h);j<=y+h;j++)
    for(let i=Math.ceil(x-w);i<=x+w;i++)
      if(((j-y)/h)**2+((i-x)/w)**2<=1.001)p(c,i,j)
}
function arc(c,x,y,w,h=w,from=0,to=2){
  const n=Math.ceil(10*Math.max(w,h))
  for(let i=0;i<=n;i++){
    const t=half*(from+(to-from)*i/n)
    p(c,x+Math.cos(t)*w,y+Math.sin(t)*h)
  }
}
function plate(t,x,y,u,v){
  r(t[0],x,y,u,v);r(t[2],x,y,u-1,v-1);l(t[3],x,v-1,x,y,u-1,y)
  l(t[1],x+1,v-1,u-1,v-1,u-1,y+1);p(t[4],x+1,y)
}
function ball(t,x,y,z){
  o(t[0],x,y,z)
  o(t[1],x-.25,y-.4,z*.85)
  o(t[2],x-z*.15,y-z*.22,z*.72)
  o(t[3],x-z*.28,y-z*.37,z*.44)
  r(t[4],Math.round(x-z*.46),Math.round(y-z*.53),Math.round(x-z*.3),Math.round(y-z*.42))
  p(t[2],x+z*.43,y+z*.55)
}
function jewel(t,x,y,w,h=w){
  poly(t[1],x,y-h,x+w,y,x,y+h,x-w,y)
  poly(t[3],x,y-h,x+w,y,x-w,y)
  poly(t[2],x-w,y,x,y,x,y+h)
  l(t[4],x-w,y,x,y-h);p(W,x-1,y-1)
}
function glint(t,x,y,z=1){
  l(t[3],x-z,y,x+z,y);l(t[3],x,y-z,x,y+z);p(W,x,y)
}
function crescent(t,x,y,z,bg){
  o(t[3],x,y,z);o(bg,x-z*.36,y-z*.22,z*.84)
  arc(t[4],x,y,z,z,-.5,.25)
}
function flame(x,y,z,f=0){
  const sway=[-1,1,2,0][f%4]
  function tongue(t,k,s){
    const pts=[-6,-4,-5,-10,-3,-7,0,-14,2,-10,3,-6,5,-9,5,-4,3,0,-3,0]
    const a=pts.map((v,i)=>i%2?Math.round(y+v*k):Math.round(x+v*k+(pts[i+1]<-9?s:0)))
    poly(t,...a)
  }
  tongue(F[0],z,sway);tongue(F[1],z*.86,sway)
  tongue(F[2],z*.69,-sway);tongue(F[3],z*.47,sway*.5)
  o(F[4],x,y-z*2,z*1.7,z*2)
}
function heart(t,x,y,z){
  const h=(c,s,dy)=>poly(c,...[-6,-2,-4,-5,-2,-5,0,-3,2,-5,4,-5,6,-2,6,0,0,6,-6,0].map((v,i)=>Math.round(v*s+(i%2?y+dy:x))))
  h(t[0],z,0);h(t[1],z*.91,0);h(t[2],z*.78,-1)
  o(t[3],x-3*z,y-2*z,1.8*z,1.5*z);p(W,x-3*z,y-3*z);p(t[3],x+3*z,y-3*z)
}
function frost(x,y,z){
  for(let i=0;i<6;i++){
    const a=i*tau/6
    const pt=(u,v)=>[Math.round(x+Math.sin(a)*u+Math.cos(a)*v),Math.round(y+Math.cos(a)*u-Math.sin(a)*v)]
    l(A[2],x,y,...pt(z,0));l(A[3],...pt(z-1,2),...pt(z-3,0),...pt(z-1,-2))
    p(W,...pt(z,0))
  }
  jewel(A,x,y,2)
}
// 槍口朝右。護木、護圈、機匣與槍口分開刻畫，細長的槍身留一條高光。
function weapon(id){
  const w=width-1, y=Math.floor(height/2)
  function grip(x=3,t=D){
    poly(t[0],x,y-1,x+5,y-1,x+2,height-2,x-1,height-2)
    l(t[2],x+1,y,x,height-3);p(G[3],x,height-2)
    l(G[1],x+3,y+2,x+6,y+2,x+7,y)
  }
  function tube(t,x,u,v=y-2,h=3){
    r(t[0],x,v,u,v+h-1);l(t[3],x,v,u,v)
    if(h>2)l(t[2],x,v+1,u,v+1)
    l(t[4],x,v,Math.min(u,x+2),v)
  }
  function band(x,t=G,v=y-3,h=5){
    r(t[1],x,v,x+1,v+h-1);l(t[3],x,v,x,v+h-2);p(t[4],x,v)
  }
  function stock(t=D){
    poly(t[0],1,y-2,6,y-2,8,y,1,y+2)
    l(t[2],1,y+1,2,y-1,6,y-1);l(t[3],1,y-2,4,y-2)
  }
  function bolt(t,x,v=y-1){o(K,x,v,2);jewel(t,x,v,1)}
  function staff(t){
    tube(D,1,w-6,y-1);l(t[3],2,y-1,6,y-1)
    for(const x of [1,9,13])band(x,G,y-2,4)
    l(G[3],13,y-1,16,1,19,1);l(G[2],13,y,17,height-2,19,height-2)
  }
  switch(id){
    case 'pistol':
      grip(3);tube(G,1,14,2,4)
      l(D[0],1,5,13,5);l(G[1],1,4,12,4)
      r(G[1],1,2,4,4);l(G[3],2,2,4,2);p(G[4],2,2)
      l(G[2],1,1,2,2);l(G[4],5,2,10,2)
      l(G[2],5,3,10,3);p(W,7,2)
      p(D[0],4,3);p(J[3],3,3);p(G[2],2,4)
      band(11,G,1,5);l(G[1],13,4,14,4);p(D[0],14,3);p(G[4],14,2)
      l(G[3],7,5,7,6,9,6);p(D[3],3,6);p(G[3],3,7);break
    case 'revolver':
      grip(4);tube(G,2,w-1,3,3);l(S[2],10,6,18,6);band(18,S,2,5)
      r(G[3],2,2,3,3);ball(S,8,5,3.7);plate(G,6,2,11,7)
      for(const x of [7,9])l(D[0],x,4,x,5)
      l(G[2],7,6,10,6);l(S[1],12,5,16,5)
      p(G[4],8,3);p(S[3],17,5);p(W,19,2);p(D[3],5,7);p(J[3],5,4);break
    case 'shotgun':
      stock();tube(S,6,w-1,2,4);l(K,9,4,w-1,4);l(S[3],9,5,w-1,5)
      plate(D,9,5,16,7);band(6,G,2,5);band(18,R,2,4)
      for(const x of [10,12,14])p(D[1],x,6)
      l(S[4],9,2,12,2);p(G[3],5,4);l(S[2],14,3,17,3)
      p(R[3],19,1);p(R[1],19,4);p(W,18,3);p(S[1],20,3);break
    case 'smg':
      grip(4,N);tube(S,2,w-1);plate(L,3,3,12,6);band(15,S)
      r(S[0],10,7,12,10);l(L[2],11,7,12,10)
      l(S[3],4,3,6,1,10,1,12,3);l(K,7,4,10,4);p(W,6,4)
      l(S[1],10,7,12,8);l(L[4],3,3,5,3)
      p(J[3],12,4);p(G[4],8,4);p(S[3],16,6);p(G[3],11,9)
      l(S[1],17,5,18,5);p(A[3],18,4);break
    case 'rail':
      stock(S);grip(6,S);tube(A,6,w-1,3,3)
      for(const j of [2,6])tube(S,8,w-2,j,2)
      for(const i of [7,10,13,19])band(i,i===19?G:B,2,6)
      bolt(A,7,4);p(W,21,4)
      l(A[3],15,4,18,4);l(A[2],15,5,18,5)
      p(A[4],16,4);p(B[3],16,2);p(B[2],17,6)
      p(G[3],3,4);p(S[1],19,5);p(B[3],12,4);break
    case 'rocket':
      grip(6);tube(S,1,19,3,5);band(1,G,2,7);plate(R,5,2,13,8)
      poly(R[2],16,2,19,3,22,5,19,7,16,8);l(R[4],16,2,19,3)
      band(14,G,2,7);l(I[4],7,6,9,4,8,6,11,4);p(W,19,4)
      l(R[1],16,7,19,6,21,5);l(R[3],16,3,18,3,20,4)
      p(R[0],17,6);p(G[4],14,3);p(F[4],21,5)
      p(S[1],2,7);l(S[3],2,6,4,6);break
    case 'trident':
      tube(P,1,18,5,3);grip(4);band(5,G,4,5)
      l(G[3],7,6,12,1,16,1);l(G[2],7,6,11,10,16,10)
      for(const v of [2,6,9]){const x=v===6?17:15; l(P[3],10,v,x,v);jewel(P,x,v,2,1)}
      bolt(P,8,6)
      l(G[2],8,5,12,5);p(G[4],9,4)
      for(const [x,v] of [[13,1],[15,5],[13,10]]){p(P[2],x,v);p(P[4],x+1,v)}
      p(P[4],2,6);p(P[2],4,6);p(W,18,6);p(K,19,6);break
    case 'sword':
      tube(S,1,12,3,3);band(1,G,3,3)
      for(let i=3;i<8;i+=2)l(R[2],i,3,i-1,4)
      poly(A[2],10,2,27,2,30,3,25,5,10,5)
      l(W,11,3,29,3);l(A[3],13,4,26,4)
      l(G[2],12,1,8,1,8,6,11,6);bolt(J,9,4)
      l(A[1],12,5,21,5);l(A[2],15,4,22,4);l(A[3],19,4,24,2)
      p(A[4],13,2);p(A[4],21,3);p(A[4],23,2);p(G[4],11,1)
      p(J[3],9,4);p(R[3],5,4);p(G[3],2,3);break
    case 'flamer':
      grip(3);tube(S,1,w-2);plate(R,7,5,13,10);band(4,G)
      poly(G[1],14,4,18,2,18,8,14,6);l(G[3],14,4,18,2)
      l(F[2],19,3,20,5,19,7);p(F[4],19,5)
      l(F[3],8,9,10,6,11,8)
      l(G[0],15,5,18,6);l(G[3],16,4,17,4)
      p(F[3],20,4);p(F[4],20,5);p(R[1],9,7);p(W,10,6)
      p(S[1],6,5);p(G[4],5,4);p(D[3],3,8);break
    case 'gatling':
      grip(4);stock();for(const j of [2,5,8])tube(S,8,22,j,2)
      band(18,G,2,8);band(10,S,1,10);plate(G,3,3,9,8)
      for(const j of [3,5,7])p(K,6,j)
      bolt(F,8,6)
      for(const v of [2,5,8]){p(S[4],12,v);p(S[2],17,v);p(S[4],21,v);p(S[1],22,v+1)}
      l(G[1],18,4,18,7);p(G[4],18,3);p(G[4],6,3);p(F[4],8,6)
      l(S[1],3,7,5,7);p(G[3],2,5);break
    case 'sniper':
      stock(I);grip(7);tube(S,5,w-1,4,2);plate(S,6,4,16,7)
      tube(I,9,17,1,2);band(16,G,1,3);band(24,S,3,4)
      p(A[3],18,2);l(G[3],7,4,14,4);l(S[3],18,6,21,8)
      p(D[0],4,4);l(D[2],2,4,3,4)
      l(S[1],8,6,13,6);l(G[3],10,2,14,2);p(J[3],11,5);p(W,17,1)
      p(S[4],20,4);p(A[2],25,5);p(S[1],26,5);break
    case 'thunder':
      staff(B);arc(B[3],18,4,3,3)
      poly(G[3],19,1,15,5,18,5,17,8,22,3,19,3)
      l(W,18,2,16,4);p(B[4],21,6)
      l(B[2],14,2,17,1,20,2)
      l(G[1],16,6,17,6,17,8);p(G[4],17,6);p(G[4],20,3)
      p(B[4],12,4);p(B[2],7,4);break
    case 'frost':
      staff(A);frost(18,4.5,3.5);p(A[3],22,2)
      l(A[2],3,5,8,5);l(A[3],6,4,8,4)
      p(S[1],17,6);p(A[1],19,4);p(W,18,4)
      p(A[4],14,2);p(A[3],21,7);break
    case 'orbstaff':
      staff(G);arc(G[2],19,5,4,4);ball(G,19,5,3)
      glint(G,23,3);p(W,19,4);p(J[3],17,9)
      l(G[0],17,6,20,7,21,5);p(G[2],20,6)
      l(G[4],17,4,18,3,20,3);p(W,18,4);p(G[4],22,7)
      p(J[2],5,6);p(G[4],10,4);break
    case 'bouncer':
      grip(3,P);tube(M,1,16);band(4,G)
      arc(G[2],10,5,4,4);ball(M,10,5,3)
      band(14,M,3,6);p(W,13,2)
      l(M[4],8,4,9,3,11,3);l(M[1],8,7,10,8,12,7)
      p(W,9,4);p(M[2],11,6);p(G[4],7,7);p(P[3],3,8)
      p(G[4],14,5);p(M[4],16,4);break
    case 'orb':
      arc(G[2],10,6,8,3);arc(J[2],10,5,5,4)
      ball(J,10,5,4);glint(J,9,4);l(G[3],2,7,7,9,14,8,18,5)
      jewel(G,3,6,2);p(W,15,2)
      l(J[0],7,6,9,8,12,7);l(J[1],9,7,11,7)
      p(W,9,3);p(J[3],12,4);p(G[4],15,7);p(G[1],5,8)
      p(J[4],4,5);p(G[3],16,4);break
    case 'laser':
      grip(4,P);tube(M,3,w-1,4,4);plate(P,4,2,11,8)
      l(I[4],10,5,24,5);l(M[3],12,6,22,6)
      for(const x of [10,14,19]){l(S[3],x,4,x+2,2,x+4,2);l(S[2],x,7,x+2,9,x+4,9)}
      bolt(M,7,5);p(W,23,5)
      l(M[2],12,6,17,6);l(M[4],17,6,21,6)
      p(M[4],13,4);p(P[1],18,4);p(M[3],22,5)
      p(M[4],7,5);p(P[3],4,8);p(G[3],10,5);break
    case 'shuriken':
      for(let i=0;i<4;i++){
        const rot=arr=>arr.flatMap(([x,y])=>[7.5+Math.round(2*(x*Math.cos(i*half/2)-y*Math.sin(i*half/2)))/2,7.5+Math.round(2*(x*Math.sin(i*half/2)+y*Math.cos(i*half/2)))/2])
        poly(S[2],...rot([[-2.5,-2.5],[-2.5,-5.5],[1.5,-6.5],[.5,-4.5],[2.5,-2.5],[0,0]]))
        l(A[3],...rot([[-2.5,-2.5],[-2.5,-5.5],[1.5,-6.5]]))
      }
      o(K,7.5,7.5,3.5);arc(G[3],7.5,7.5,2.7);r(A[3],7,7,8,8)
      l(S[1],7,2,6,4,7,5);l(S[1],13,7,11,6,10,7)
      l(S[1],8,13,9,11,8,10);l(S[1],2,8,4,9,5,8)
      p(W,6,3);p(W,12,6);p(W,9,12);p(W,3,9)
      p(G[1],9,10);p(A[4],7,7);p(A[1],8,8);break
    case 'portalgun':
      grip(5,N);tube(S,2,w-6,4,4);plate(I,4,2,14,9);band(14,S,2,8)
      for(const v of [2,9]){const d=v===2?-1:1; l(S[3],14,v,18,v+d,23,v+d,25,v-d);p(W,21,v+d)}
      arc(A[2],19,5.5,2,3.5);arc(F[2],22,5.5,2,3.5)
      bolt(P,10,6);p(A[4],18,4);p(F[4],23,4)
      l(S[1],6,4,7,5,7,8);p(I[4],8,4);l(I[4],11,3,13,5)
      p(A[4],17,5);p(F[4],20,6);p(G[3],22,8);p(P[3],10,6);break
    case 'jetpack':
      grip(6);tube(S,4,18,4,4);band(9,G,2,8)
      for(const j of [2,7]){
        tube(A,2,20,j,3);band(5,S,j-1,5);band(14,G,j,3)
        l(A[4],18,j+1,22,j+1);p(A[2],20,j)
      }
      bolt(A,10,6)
      for(const j of [2,7]){l(S[1],9,j+2,12,j+2);p(A[3],12,j+1);p(A[4],18,j);p(S[3],4,j+1);p(A[2],19,j+1)}
      p(W,10,6);p(A[3],7,6);break
    case 'gravcannon':
      grip(5,P);tube(S,1,22,4,5);plate(P,3,3,12,9);band(10,G,2,9)
      for(const j of [2,11]){tube(S,14,25,j-1,2);l(P[3],12,6,17,j,23,j)}
      arc(G[3],20,6,5,5);ball(P,20,6,4);o(K,20,6,2);arc(P[4],20,6,3,3,.9,1.72)
      glint(P,26,6);bolt(P,6,6)
      p(G[3],9,8);p(P[4],6,6);p(G[4],15,6)
      l(P[3],21,9,23,8,24,6);p(P[4],23,3)
      l(S[1],14,2,16,2);p(P[3],4,9);break
    case 'broom':
      tube(D,1,21,4,2);band(1,G,3,4)
      l(R[2],14,4,10,1,7,2);l(R[3],14,5,12,8,8,7)
      poly(D[2],18,3,29,1,30,8,18,6)
      for(let i=0;i<4;i++)l(i===0?G[4]:G[2],19,3+i,30-(i%2)*2,1+i*2)
      band(17,R,2,6);band(20,G,2,6);glint(G,15,3)
      l(D[1],22,5,25,5,29,7);l(I[3],22,3,26,2,28,2)
      p(I[4],24,3);p(G[3],28,4);p(D[1],27,6)
      l(D[3],2,4,8,4);p(R[3],10,2);p(R[3],12,7);break
    case 'wallgun':
      stock();grip(6);tube(S,2,25,5,5);plate(S,6,3,21,10)
      for(let j=0;j<3;j++)for(let i=0;i<2;i++)plate(D,7+i*6+(j%2)*2,2+j*3,11+i*6+(j%2)*2,4+j*3)
      band(21,G,2,9);band(24,S,4,6);bolt(F,5,6)
      p(D[3],8,4);p(D[2],10,6);p(S[4],15,3)
      l(G[1],17,9,19,9);p(G[4],20,7);p(A[3],25,6)
      l(I[2],9,9,11,9);p(F[4],5,6);break
    default:throw Error(id)
  }
}

function coin(x,y,w,h,f){
  o(G[0],x,y,w,h);o(G[2],x-.25,y-.35,w-.4,h-.35)
  arc(G[4],x,y,w-1,h-1,.93,1.63);arc(G[1],x,y,w-1,h-1,.05,.74)
  if(w>2){
    o(G[1],x,y,w-2,h-2);r(G[3],x-1,y-1,x+1,y+1);p(G[0],x,y)
    if(w>4){arc(G[3],x,y,w-2,h-2,0,.91);r(G[3],6,6,9,9);r(D[0],7,7,8,8);l(G[2],7,4,8,4);l(G[2],7,11,8,11)}
  }
  l(G[4],x-w+1+f%2,y-1,x-1,y-h+1)
}
function chest(open){
  // 紅漆箱。雲紋包角、玉扣、銅合頁。
  plate(D,2,8,21,17);plate(R,3,8,20,16)
  for(const y of [12,15])l(R[0],4,y,19,y)
  poly(D[1],2,8,2,6,5,3,18,3,21,6,21,8)
  if(open){
    plate(G,3,2,20,8);r(R[0],5,3,18,7);r(K,4,7,19,9)
    for(const x of [5,7,12,14,18])ball(G,x,8-(x%3),2)
    jewel(J,10,6,2,4);glint(G,16,4,2);glint(J,6,2)
  }else{
    r(R[1],3,6,20,8);r(R[2],4,4,19,6);r(R[3],5,4,16,4)
    for(const x of [4,16]){plate(G,x,4,x+2,9);p(G[4],x+1,5)}
    p(W,7,4);l(G[2],7,3,16,3)
  }
  plate(G,1,9,22,11)
  for(const x of [2,18]){
    plate(G,x,11,x+3,17)
    r(D[0],x+1,13,x+2,14);p(I[4],x+1,13)
    l(G[2],x,17,x+3,17)
  }
  l(G[1],6,16,17,16)
  for(const x of [6,15])l(G[2],x,13,x+1,13,x+1,14)
  o(D[0],11.5,11,3.4,3.6);jewel(G,11.5,11,3,3)
  if(open)jewel(J,11,11,1)
  else {o(K,11.5,10,1);l(K,11,11,11,12);p(J[3],12,10)}
}
function portal(f){
  // 月洞門：六段旋轉光流、鏤空窗花、兩側捲雲與石階。
  const x=19.5,y=18
  o(S[0],x,y+2,17);o(G[1],x,y,17);o(J[0],x,y,16);o(S[1],x,y,15)
  arc(I[3],x,y,17,17,.85,1.65);arc(G[3],x,y,14);arc(G[0],x,y,15,15,0,.85)
  for(let i=0;i<16;i++){
    const a=tau*i/16, c=Math.cos(a),s=Math.sin(a)
    l(K,x+15*c,y+15*s,x+17*c,y+17*s)
    p(G[3],x+15.5*Math.cos(a+.18),y+15.5*Math.sin(a+.18))
  }
  o(A[0],x,y,13);o(J[0],x,y,11);o(0x071b2c,x,y,9)
  for(let i=0;i<3;i++){
    const t=i*2/3+f/9
    arc(J[2],x,y,12,12,t,t+.37);arc(J[4],x,y,12,12,t,t+.15)
    arc(A[2],x,y,10,10,t+.08,t+.30)
    arc(J[1],x,y,8,8,t+.19,t+.43)
    const a=t*half
    glint(J,x+10*Math.cos(a),y+10*Math.sin(a))
  }
  crescent(G,20,17+[0,-1,-1,0,1,1][f],6,0x071b2c)
  glint(J,16,15+[1,0,-1,-1,0,1][f],1)
  for(const s of [-1,1]){
    const x=19.5+s*15.5
    plate(S,x-2,25,x+2,34);plate(G,x-2,24,x+2,26)
    r(J[2],x-1,27,x,31);p(J[4],x,27)
    l(G[3],x+3*s,15,x+3*s,19,x+s,19,x+s,17,x+2*s,17)
    jewel(G,x,20,2,3);jewel(J,x,20,1,2)
    l(L[1],x-2,27,x-3,29,x-3,32);p(L[3],x-3,28)
  }
  jewel(G,19,3,3,2);jewel(J,19,3,1)
  plate(S,6,32,33,35);plate(S,4,35,35,38)
  for(const x of [9,19,27])l(S[0],x,36,x,37)
  l(G[3],11,32,27,32);l(J[3],16,35,22,35)
}
function item(id,f){
  switch(id){
    case 'coin':coin(4.5,4.5,[4,3,1.4,3.3][f],4,f);break
    case 'crystal':{
      const x=[5,6,7,6][f]
      poly(A[1],5,1,10,6,9,11,5,14,1,10,1,6)
      poly(A[3],5,1,x,6,1,9,1,6)
      poly(B[2],x,6,10,6,9,11,5,14)
      poly(A[2],x,6,1,9,5,14)
      l(A[4],1,6,5,1,9,5);l(A[3],x,6,5,13);l(W,3,5,x,6,8,6)
      glint(A,[4,6,8,5][f],[4,5,5,8][f]);break
    }
    case 'heart_small':heart(R,5.5,5,.78);break
    case 'heart_big':heart(R,8.5,8,1.23);r(W,8,5,9,11);r(W,6,7,11,8);break
    case 'chest_closed':chest(false);break
    case 'chest_open':chest(true);break
    case 'portal':portal(f);break
    case 'shop_mat':
      poly(D[0],4,2,19,2,22,9,1,9);poly(R[1],4,2,19,2,21,8,2,8)
      l(G[3],4,3,19,3);l(G[2],3,8,20,8)
      for(let i=3;i<22;i+=2)p(I[2],i,10)
      for(let i=5;i<21;i+=6)jewel(G,i,5,2,1)
      jewel(J,11,5,2,2);break
    default:throw Error(id)
  }
}
function shield(t){
  poly(t[0],2,3,8,1,13,3,13,8,11,12,8,14,4,12,2,8)
  poly(t[2],3,4,8,2,12,4,12,8,8,13,4,10)
  poly(t[1],8,2,12,4,12,8,8,13)
  l(t[4],2,4,7,1,13,3);l(t[3],3,5,4,9,7,12)
  l(G[2],12,8,11,11,8,13)
}
function book(){
  plate(D,1,4,14,13);plate(I,1,3,7,12);plate(I,8,3,14,12)
  l(D[0],7,4,7,12);l(R[2],10,3,10,7,11,6,11,3)
  for(const y of [5,7,9]){l(D[2],3,y,5,y);if(y>5)l(D[2],9,y+1,12,y+1)}
  l(I[4],1,2,5,2);l(I[4],11,2,14,2)
}
function catFace(x,y){
  poly(I[2],x-5,y-1,x-5,y-5,x-2,y-3,x+2,y-3,x+5,y-5,x+5,y+1,x+3,y+3,x-3,y+3,x-5,y+1)
  o(I[3],x,y,5,3);o(I[4],x,y+1,4,1.7)
  for(const i of [-1,1]){p(M[3],x+4*i,y-3);l(K,x+2*i,y-1,x+2*i,y);p(U[2],x+4*i,y+1)}
  p(M[1],x,y+1);l(G[1],x-1,y-3,x-1,y-2);p(G[1],x+1,y-3)
}
function lantern(x,y,f=0){
  o(G[1],x,y,5,4);plate(G,x-4,y-4,x+4,y+3)
  r(F[3],x-3,y-3,x+3,y+2)
  for(const i of [-3,3])l(D[1],x+i,y-3,x+i,y+2)
  jewel(G,x,y,2,3);p(W,x,y)
  l(D[0],x-5,y-4,x+5,y-4);l(G[3],x-5,y-5,x+5,y-5)
  poly(S[1],x-4,y-5,x,y-7,x+4,y-5);p(G[3],x,y-7)
  l(G[2],x-3,y+4,x+3,y+4)
  l(R[2],x,y+5,x+[0,-1,0,1][f],y+7);p(R[3],x,y+5)
}
function blade(s){
  const x=i=>s>0?i:15-i
  l(S[0],x(2),13,x(13),2);l(S[4],x(5),9,x(13),1);l(A[2],x(6),10,x(14),2)
  l(G[3],x(3),8,x(7),12);l(D[3],x(2),13,x(4),11);p(G[4],x(2),13)
}

function icon(id,relic=false){
  // 地面遺物有金色底座或裝飾角，HUD 用小輪廓。
  if(relic){
    for (const x of [2,13]) { l(G[1],x,11,x,13,15-x,13);p(G[3],x,12) }
    l(G[2],6,14,9,14)
  }
  switch(id){
    case 'power':
      poly(G[1],7,1,10,5,14,7,10,10,8,14,5,10,1,8,5,5)
      jewel(G,7.5,7,6,6);jewel(R,7.5,7,3,4);glint(G,7,7);p(W,12,2);break
    case 'haste':
      for(let i=0;i<8;i++){
        const x=Math.round(7.5+5.5*Math.cos(tau*i/8)), y=Math.round(7.5+5.5*Math.sin(tau*i/8))
        plate(G,x-1,y-1,x+1,y+1)
      }
      ball(G,7.5,7.5,5.8);o(K,7.5,7.5,3.4);arc(I[3],7.5,7.5,3.4);jewel(J,7.5,7.5,1.5);break
    case 'split':
      poly(A[1],7,1,14,13,1,13);poly(J[2],7,1,7,10,1,13)
      poly(P[2],7,10,14,13,1,13);l(W,7,1,1,13,7,10,13,12)
      l(G[3],1,7,6,7);l(R[3],8,7,14,4);l(B[3],8,8,14,9);glint(A,7,7);break
    case 'pierce':
      l(G[1],2,12,12,2);l(I[4],3,12,13,2);l(S[3],3,13,13,3)
      poly(A[3],7,4,14,1,12,8,11,4);p(W,13,2)
      l(R[2],2,9,2,13,6,13);l(G[2],4,8,7,11);break
    case 'bounce':
      for(let i=0;i<3;i++){const y=4*i+3;l(D[0],12,y-1,3,y+1,12,y+3);l(G[2],12,y-2,3,y,12,y+2)
        l(G[4],4,y,7,y+1)}
      plate(S,2,12,13,14);p(W,4,12);break
    case 'seek':
      poly(I[3],1,8,5,4,10,4,14,8,10,11,5,11)
      ball(J,8,7,4);o(K,8,7,1.5,2.5);p(W,7,5)
      l(G[3],1,7,5,3,10,3,14,7);p(G[2],8,1);p(J[3],8,13);break
    case 'vamp':
      arc(G[1],7.5,9,5,5);arc(G[3],7.5,9,4,4)
      arc(G[4],7.5,9,5,5,.9,1.25);r(G[0],4,3,11,5)
      jewel(R,8,4,4,3);l(R[3],8,8,8,10);p(R[2],8,11);break
    case 'heart':heart(R,7.5,7,1);glint(R,5,5);break
    case 'shield':shield(B);jewel(A,8,7,3,4);p(W,8,6);break
    case 'boots':
      poly(D[2],5,3,10,3,10,8,14,11,14,13,3,13,3,10)
      plate(J,4,3,10,6);l(G[3],4,8,9,9,12,9);l(G[2],3,12,13,12)
      l(I[3],5,7,1,4,2,7,5,9);p(W,3,6);p(G[4],12,10);break
    case 'crit':
      poly(G[0],1,4,7,1,14,4,14,11,8,14,1,11)
      poly(I[4],1,4,7,1,14,4,8,7);poly(I[2],1,5,7,8,7,14,1,11)
      poly(I[1],8,8,14,5,14,11,8,14);o(R[2],7,4,1.6,1)
      for(const [x,y] of [[3,7],[5,8],[3,10],[5,11],[10,9],[12,7],[10,12],[12,10]])p(D[0],x,y)
      break
    case 'burn':flame(8,14,.92);glint(G,8,11);break
    case 'big':
      ball(S,8,8,6.5);arc(G[2],8,8,5,5,-.15,.52)
      l(G[3],2,11,5,11,11,5,11,2);l(G[1],4,12,7,11,12,6,12,3)
      glint(I,5,5);break
    case 'magnet':
      o(R[0],7.5,8,6.5);o(R[2],7.5,8,5.6);o(K,7.5,8,2.7)
      r(null,1,0,14,7);for(const x of [1,10]){
        r(R[2],x,4,x+3,8);plate(S,x,2,x+3,5);l(R[3],x+1,6,x+1,9)}
      arc(R[3],7.5,8,5,5,.58,1);p(W,3,4);break
    case 'frostheart':heart(A,7.5,7,1);frost(8,7,4);break
    case 'lavaheart':heart(F,7.5,7,1);jewel(R,8,8,3,4);glint(G,8,8,2);break
    case 'frost':frost(8,7,6);break
    case 'beam':
      o(B[0],8,8,3,6);arc(A[3],8,8,3,6);l(G[3],1,8,8,8)
      poly(M[2],8,8,14,5,14,11);l(W,6,8,14,8);glint(M,9,8,1);break
    case 'reach':
      arc(A[2],1,14,13,13,1.5,2);arc(A[3],1,14,11,11,1.55,1.95)
      arc(W,1,14,12,12,1.66,1.9);l(G[3],2,13,8,7);l(G[1],1,9,6,14);break
    case 'mirror':
      plate(G,6,9,9,14);ball(G,7.5,6,5.5);o(A[1],7.5,6,3.7,4.1)
      l(A[3],4,6,8,2);l(W,5,8,10,3);l(A[2],7,9,10,6);p(J[2],7,12);break
    case 'manamag':
      poly(B[2],8,1,13,9,11,13,8,14,4,13,3,9)
      ball(A,8,9,5);poly(A[2],6,6,8,2,10,6);glint(A,6,7);break
    case 'siphon':
      for(let i=0;i<3;i++){let x=8,y=8
        for(let j=1;j<15;j++){
          const a=i*tau/3+j*.18,u=8+j*.42*Math.cos(a),v=8+j*.42*Math.sin(a)
          l(B[2],x,y+1,u,v+1);l(A[j<10?2:3],x,y,u,v);x=u;y=v
        }}
      glint(A,8,8);break
    case 'thrift':
      plate(S,3,3,12,14);r(G[3],6,1,9,2);r(J[0],5,4,10,12)
      for(let y=6;y<13;y+=3)r(L[3],5,y-1,10,y);l(W,8,4,6,8,9,8,7,12);break
    case 'roll':
      poly(P[1],1,13,6,5,6,3,12,4,11,8,14,12,10,10,8,14,5,12)
      l(P[3],2,12,6,6,7,3,12,4);l(P[2],6,12,8,7,9,12)
      crescent(G,9,6,3,P[1]);p(W,12,3);glint(P,3,4);break
    case 'coin':coin(7.5,7.5,6.5,6.5,0);glint(G,4,3);break
    case 'gem':
    case 'ruby':{
      const t=id==='ruby'?R:A
      poly(t[1],1,6,4,2,11,2,14,6,8,14)
      poly(t[2],1,6,6,6,8,14);poly(t[3],4,2,11,2,14,6,2,6)
      poly(t[2],6,6,8,2,10,6,8,12);l(W,2,6,4,2,10,2);l(t[4],4,6,12,6)
      glint(t,6,5);break
    }
    case 'gun':plate(D,3,8,6,13);plate(G,2,4,14,8);plate(S,1,4,4,7)
      l(G[1],7,11,9,11,10,8);p(W,12,3);r(K,12,6,14,7);break
    case 'warn':poly(G[2],1,13,7.5,1,14,13);l(G[4],1,13,7,1,10,5)
      r(K,7,5,8,9);r(K,7,11,8,12);break
    case 'crown':
      poly(G[1],1,3,5,7,8,2,11,7,14,3,12,13,3,13)
      poly(G[2],1,3,5,7,8,2,11,7,14,3,12,10,3,10)
      l(G[3],1,3,5,7,8,2,11,7,14,3);l(G[3],3,12,12,12)
      jewel(R,8,8,2,3);for(let x of [2,8,13])p(W,x,3);break
    case 'skull':
      ball(I,7.5,7,6.3);plate(I,5,9,10,14)
      for(let x of [5,10])o(K,x,7,1.8,2)
      p(K,7,10);p(K,8,10);l(D[1],6,12,6,13);l(D[1],9,12,9,13);break
    case 'trophy':
      for(let x of [4,11])arc(G[3],x,6,3,3)
      plate(D,3,12,12,14);r(G[2],7,8,8,12)
      poly(G[2],3,2,12,2,11,8,8,10,5,8)
      l(G[4],3,2,12,2);l(G[3],4,3,5,7,7,9);jewel(R,8,5,1,2);break
    case 'swords':blade(1);blade(-1);break
    case 'blast':poly(R[2],1,1,6,5,8,1,10,5,14,3,12,8,14,13,9,11,6,14,6,10,1,11,4,7)
      jewel(F,8,8,5);glint(G,7,7,2);break
    case 'book':book();break
    case 'door':
      plate(G,2,2,13,14);r(K,3,3,12,14);plate(D,4,3,10,13)
      r(D[1],6,5,8,8);l(I[3],4,3,9,3);p(G[3],9,10);r(G[3],3,14,13,14);break
    case 'heal':
      r(J[0],5,1,10,14);r(J[0],1,5,14,10)
      r(J[2],6,1,9,13);r(J[2],1,6,13,9);l(J[4],1,6,6,6,6,1,9,1)
      glint(J,8,7);break
    case 'cloud':o(S[2],5,9,4);o(S[2],11,9,3.6);o(S[2],8,7,4.8)
      o(S[3],8,7,4);o(S[3],4,8,3);o(S[3],11,8,3);o(W,7,5,2);l(W,2,8,4,6,6,6);break
    case 'phone':plate(G,3,1,12,14);r(K,4,2,11,13);plate(B,4,3,11,11);l(A[3],5,7,8,4);p(G[3],8,13);break
    case 'note':l(J[2],5,11,5,4,13,2,13,9);l(J[3],5,6,13,4)
      l(J[4],5,4,13,2);ball(J,4,12,2.5);ball(J,11,10,2.5);break
    case 'save':plate(B,2,2,13,13);plate(I,4,7,11,13);plate(S,4,2,10,5)
      r(K,8,2,9,4);l(D[2],5,9,9,9);l(D[2],5,11,8,11);p(W,12,4);break
    case 'timer':plate(G,6,1,9,3);ball(G,8,9,5.8);o(S[0],8,9,4.4)
      arc(I[4],8,9,4,4,1,1.48);l(A[3],8,5,8,9,11,10);p(W,8,9);break
    case 'scroll':plate(I,3,3,12,13);plate(G,2,2,13,4);plate(G,2,12,13,14)
      for(let y of [6,8,10])l(D[2],5,y,10-y%3,y);ball(R,11,10,2);break
    case 'lantern':lantern(8,8);break
    case 'check':poly(J[2],1,8,3,6,6,9,12,2,14,4,6,14)
      l(J[4],1,8,3,6,6,9,12,2);l(J[1],4,12,6,14,14,4);break
    case 'refresh':arc(J[2],7.5,7.5,5.5,5.5,.12,1.48);arc(J[3],7.5,7.5,4.5,4.5,.12,1.48)
      poly(G[3],7,1,13,4,8,6);p(W,7,1);break
    case 'bomb':ball(S,7,9,5.6);plate(G,8,3,11,5);l(I[3],10,3,11,1,13,2)
      glint(F,13,3);glint(S,5,7);break
    case 'wizard':
      o(B[0],8,10,4,4);r(K,5,9,11,11);p(G[3],7,10);p(G[3],10,10)
      poly(B[2],1,8,4,6,7,2,12,1,10,4,12,6,14,8)
      l(B[3],1,8,4,6,7,2,12,1);l(G[3],4,6,11,6);jewel(J,8,6,1);break
    case 'masks':
      for(const [x,y,t] of [[1,2,I],[6,5,P]]){
        poly(t[2],x,y,x+8,y,x+7,y+6,x+4,y+9,x+1,y+6)
        l(t[4],x+1,y+4,x,y,x+8,y)
        for(let i of [2,6])r(K,x+i-1,y+2,x+i,y+3)
        l(K,x+3,y+6,x+5,y+6);p(K,x+4,y+(x===1?7:5))
      }break
    case 'party':for(const [x,y,t] of [[5,5,A],[11,6,J]]){
      o(t[1],x,y+6,3.9,3);o(t[2],x,y+5,3,2);ball(t,x,y,3)}
      break
    case 'sound':
    case 'mute':
      poly(A[2],1,6,4,6,8,2,8,13,4,10,1,10)
      l(A[4],1,6,4,6,8,2);l(A[1],1,10,4,10,8,13)
      if(id==='sound')for(const z of [4,6])arc(J[3],8,8,z,z,-.25,.25)
      else {l(R[2],10,6,14,10);l(R[3],10,10,14,6)}break
    case 'vine':
      l(L[2],4,14,9,1)
      for(const [x,y,s] of [[6,12,1],[6,10,-1],[8,8,1],[8,6,-1],[9,4,1]]){
        poly(J[2],x,y,x+2*s,y-3,x+5*s,y-3,x+3*s,y)
        l(L[3],x,y,x+4*s,y-3)
      }break
    case 'lock':
      for(let z of [3,4])arc(S[z],7.5,6,z,5,1,2)
      plate(G,2,6,13,14);o(K,8,9,1.7);l(K,8,9,8,12);break
    case 'blue_orb':ball(B,7.5,7.5,6.5);glint(A,5,5,2);arc(A[2],8,8,5,5,.05,.41);break
    case 'play':poly(J[1],3,1,14,8,3,14);poly(J[2],3,1,13,7,4,11);l(J[4],3,1,13,7);break
    case 'hazard':
      for(let i=0;i<3;i++)for(let j=3;j<7;j++)arc(G[j>5?3:2],7.5,7.5,j,j,i*2/3+.03,i*2/3+.30)
      ball(G,7.5,7.5,1.6);break
    case 'palette':
      ball(I,7.5,7.5,6.6);o(null,12,12,3);o(K,9,9,1.4)
      for(const [x,y,t] of [[4,9,J],[5,5,B],[9,4,R],[12,7,G]])ball(t,x,y,1.6);break
    case 'ice_cube':
      plate(A,2,3,12,14);poly(A[3],2,3,5,1,14,1,12,4);poly(A[1],12,4,14,1,14,11,12,14)
      l(W,3,9,7,5);l(A[3],5,11,10,6);glint(A,5,4);break
    case 'hourglass':
      for(let y of [1,12])plate(G,2,y,13,y+2)
      l(A[3],4,3,4,5,11,10,11,12);l(A[3],11,3,11,5,4,10,4,12)
      poly(G[3],5,4,10,4,8,7);poly(G[2],5,11,8,9,10,11);p(W,8,8);break
    case 'slider':
      for(const [x,y] of [[3,5],[8,10],[13,6]]){l(S[3],x,2,x,13);plate(G,x-1,y-1,x+1,y+1)}
      break
    case 'smile':
      ball(G,7.5,7.5,6.5);for(let x of [5,10])l(K,x,5,x,7)
      l(D[0],4,9,6,11,9,11,11,9);break
    case 'potion':
      ball(A,8,10,5);r(A[1],6,3,10,7);plate(D,5,1,11,3);l(I[4],5,4,11,4)
      o(M[2],8,11,4,2.8);o(M[3],8,9,4,1.2);glint(I,5,9);p(W,8,6);break
    case 'speech':
      o(S[2],7.5,7,6.8,5);poly(S[2],4,10,3,14,9,10);o(I[4],7.5,6,6.5,4)
      for(let x of [4,7,10])r(K,x,6,x+1,7);break
    case 'fountain':
      plate(S,3,12,12,14);plate(S,6,7,9,12);o(S[2],8,8,6,2.6);o(A[2],8,7,6,1.6)
      for(const x of [4,11])arc(A[3],x,6,3,3,1,2)
      l(A[4],7,7,7,2);p(W,8,2);p(A[3],2,10);break
    case 'gift':
      plate(J,3,6,12,14);plate(R,2,4,13,7);r(G[3],7,4,8,14)
      for(const x of [5,10])arc(G[3],x,3,2,1.6);p(W,7,4);break
    case 'crate':
      plate(D,2,2,13,13);r(D[1],4,4,11,11)
      for(let i of [0,1]){l(D[3-i],3,3+i,12,12+i);l(D[3-i],3,12+i,12,3+i)}
      for(let x of [3,12])for(let y of [3,12])p(G[3],x,y);break
    case 'orb':
      plate(G,4,11,11,14);ball(P,8,7,5.8);crescent(I,8,7,3,P[2]);glint(P,5,4);break
    case 'cart':
      l(G[3],1,2,3,2,5,11,13,11);poly(S[2],4,4,14,4,12,9,5,9)
      for(let x of [6,9,12])l(S[0],x,5,x-1,8)
      for(let x of [6,12])ball(G,x,13,1.5);l(S[4],4,4,14,4);break
    case 'leaf':
      poly(J[1],3,12,3,7,6,4,14,1,12,9,9,12)
      poly(L[2],3,12,3,7,6,4,14,1);l(L[4],1,14,12,3);l(J[3],6,9,11,8);l(L[3],6,9,6,5);break
    case 'ninja':
      ball(S,7.5,8,6);r(K,3,9,12,11);r(R[2],2,5,13,6)
      l(R[3],3,6,1,3);l(G[3],5,9,6,10);l(G[3],10,10,11,9);jewel(G,8,5,1);break
    case 'sparkles':
      jewel(G,6,8,5,6);glint(I,6,9,2);glint(J,12,3,2);glint(G,13,12);break
    case 'rainbow':
      for(const [i,t] of [R,G,L,J,B,P].entries())arc(t[2],7.5,12,6.5-i,9-i,1,2)
      o(I[4],3,12,2,1.7);o(I[4],12,12,2,1.7);break
    case 'sun':for(let i=0;i<8;i++)l(G[3],7.5+5*Math.cos(i*tau/8),7.5+5*Math.sin(i*tau/8),7.5+6.5*Math.cos(i*tau/8),7.5+6.5*Math.sin(i*tau/8))
      ball(G,7.5,7.5,4.3);break
    case 'cat':catFace(8,9);r(R[2],5,12,11,13);ball(G,8,13,1);break
    case 'orbit':
      arc(G[2],7.5,7.5,6.5,3);ball(B,7.5,7,5.2);arc(G[3],7.5,7.5,6.5,3,0,1)
      ball(J,3,10,1.6);glint(G,12,3);break
    case 'fork':
      jewel(P,5,8,4,5);for(let y of [4,12]){l(A[2],5,8,10,y,13,y);jewel(A,12,y,2,2)}
      glint(P,4,7);break
    case 'scope':
      o(B[0],7.5,7.5,5.5);arc(G[3],7.5,7.5,5.5)
      for(let x of [1,11]){l(I[4],x,8,x+3,8);l(I[4],8,x,8,x+3)}
      jewel(R,8,8,1);l(A[3],4,6,6,4);break
    case 'knuckle':
      plate(G,4,10,11,14);ball(R,8,6,5.3);plate(R,7,6,13,10)
      for(let x of [3,6,9])plate(R,x,3,x+2,6)
      p(W,5,3);l(G[3],6,11,9,11);break
    case 'overheal':shield(J);heart(M,8,7,.67);glint(I,6,5);break
    case 'piggy':
      o(M[2],7,8,6,4.7);poly(M[3],9,5,10,2,12,6);plate(M,11,7,14,10)
      for(let x of [4,9])r(M[1],x,12,x+1,13);p(K,10,6);p(K,13,8);l(M[4],3,6,5,5)
      l(K,5,4,8,4);ball(G,6,2,1.8);break
    case 'laststand':
      for(const s of [-1,1])l(R[2],8+s*4,1,8+s*2,5,8+s*6,4,8+s*5,8)
      heart(R,8,10,.72);l(I[4],8,6,6,10,9,10,7,13);break
    default:throw Error(id)
  }
}

// 寫入無損 RGBA PNG。每格獨立描邊，再橫接成動畫圖。
function chunk(tag,data) {
  const buf = Buffer.alloc(12 + data.length)
  buf.writeUInt32BE(data.length);buf.write(tag,4);data.copy(buf,8)
  let crc = 0xffffffff
  for(const b of buf.subarray(4,-4)){
    crc ^= b
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  buf.writeUInt32BE((~crc)>>>0,buf.length-4);return buf
}
function writePNG(file,w,h,rows) {
  const info=Buffer.alloc(13)
  info.writeUInt32BE(w);info.writeUInt32BE(h,4);info[8]=8;info[9]=6
  const out=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',info),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))])
  fs.writeFileSync(file,out)
}
function generate(){
  let count=0,frameCount=0
  for(const [file,{w,h,frames}] of Object.entries(manifest)){
    const [dir,id]=file.slice(0,-4).split('/')
    if(!['weapons','items','relics','icons','story'].includes(dir))continue
    width=w;height=h
    const row=1+4*w*frames,rows=Buffer.alloc(h*row),seen=new Set()
    for(let f=0;f<frames;f++){
      px=Array(w*h).fill(null)
      if(dir==='weapons')weapon(id)
      else if(dir==='items')item(id,f)
      else if(dir==='story')story(id,f)
      else icon(id,dir==='relics')
      if(!px.some(Boolean))throw Error('Empty drawing: '+file)
      seen.add(JSON.stringify(px))
      for(let i=0;i<px.length;i++){
        const x=i%w,y=Math.floor(i/w)
        let col=px[i]
        if(col===null&&((x>0&&px[i-1])||(x<w-1&&px[i+1])||px[i-w]||px[i+w]))col=K
        if(col!==null)rows.writeUInt32BE(col*256+255,y*row+1+4*(f*w+x))
      }
    }
    if(seen.size!==frames)throw Error('Repeated keyframe: '+file)
    writePNG(path.join(dst,file),w*frames,h,rows)
    count++;frameCount+=frames
  }
  console.log(count+' sprites / '+frameCount+' frames')
}

// 爐火邊的人物。頭朝右、鞋底固定在 y=21，兩幀間上身輕輕移動。
function person(id,f){
  const roles={
    xiaohe:[B,N,D],rowen:[I,D,D],villager_0:[R,D,I],villager_1:[P,S,P],
    villager_2:[M,D,M],villager_3:[I,G,I],villager_4:[J,S,J],
    villager_5:[G,N,L],villager_6:[D,S,D],villager_7:[I,N,J]
  }
  const [t,h,apron]=roles[id],v=id.startsWith('villager_')?Number(id.slice(9)):-1,rw=id==='rowen'
  const child=v===5,robe=v===1||v===2||v===3||v===4
  const y=7+f+(child?2:0), top=y+4
  for(let x of [8,13]){
    r(D[0],x,17,x+2,21);r(D[1],x,18,x+1,20);r(K,x-1,21,x+3,21)
    l(D[3],x,20,x+2,20);p(G[3],x+2,20)
  }
  if(v===2||v===4||v===3)o(h[1],9,y+2,5,7)
  if(v===6){ball(D,5,y+7,4);plate(G,2,y+7,6,y+11);p(I[4],4,y+8)}
  if(v===1||v===3||v===6){
    poly(t[0],5,y,8,y-5,13,y-5,17,y,16,top+2,7,top+3)
    l(t[3],5,y+1,6,y-3,9,y-5,13,y-5,16,y-2)
  }
  const hem=robe?20:18
  poly(t[0],8,top,15,top,17,hem,6,hem)
  poly(t[2],8,top,15,top,15,hem-1,7,hem-1)
  poly(apron[1],10,top,14,top,16,hem,9,hem)
  l(apron[3],10,top+1,10,hem-1,14,hem-1)
  r(D[0],8,top+3,16,top+3);r(G[2],12,top+3,14,top+3);p(G[4],12,top+3)
  if(robe){l(G[2],7,19,15,19);p(G[4],8,19);p(t[3],12,18)}
  // 耳朵、紅暈和低光
  o(K,12,y+.5,6,5.5);o(U[1],12,y+1,5.5,4.5)
  o(U[3],12,y+1,5,3.8);o(U[4],13,y+.5,4.2,3.5)
  r(U[3],7,y+1,8,y+2);p(U[2],7,y+1)
  for(let x of [11,15]){r(K,x,y,x,y+1);p(U[1],x,y-1)}
  l(U[2],9,y+2,10,y+2);p(U[2],16,y+2);p(D[2],13,y+3)
  if(v!==3&&v!==6){
    o(h[0],11,y-2,5.9,3.3);o(h[1],11,y-2.5,5.5,2.6)
    l(h[2],6,y-2,9,y-5,13,y-5,16,y-3);l(h[3],7,y-3,10,y-4,12,y-4)
    poly(h[1],6,y-2,10,y-3,9,y+2,7,y+3)
    poly(h[1],10,y-3,15,y-3,13,y,12,y-2,10,y-1)
    l(h[2],7,y-2,7,y+1);p(h[3],9,y-2)
    for(let x of [11,15])p(K,x,y)
  }
  if(v===4||rw){ball(h,6,y-3,3.1);l(G[2],4,y-1,8,y-3);p(I[4],5,y-5)}
  if(v===5){for(let x of [5,17]){ball(h,x,y-1,2.2);l(R[3],x-1,y-3,x+1,y-3);p(G[4],x,y-3)}}
  if(v===3||v===6){
    arc(t[2],12,y+1,6,5,1,1.95);arc(t[3],12,y+1,6,6,1,1.8)
    l(G[2],6,y-1,9,y-4,14,y-4,17,y-1)
    jewel(G,12,y-4,1,2)
  }
  if(v===0){
    poly(I[2],4,y,5,y-4,9,y-6,14,y-5,17,y-2,12,y-3,8,y-2,6,y+3)
    l(I[4],5,y-3,9,y-6,13,y-5);r(R[2],5,y,6,y+1)
  }
  if(v===1){
    plate(P,7,y-6,15,y-3);r(G[2],7,y-3,15,y-3)
    l(P[3],4,y-2,18,y-2);l(G[3],8,y-3,4,y-6,2,y-6);jewel(J,13,y-3,1)
  }
  if(v===1||v===6){
    poly(S[2],8,y+2,12,y+3,16,y+2,15,y+6,12,y+7,9,y+5)
    l(S[4],9,y+3,12,y+5,13,y+6);p(K,13,y+3)
  }
  if(v===7||rw){
    const j=y+(rw?-3:0)
    for(const x of [10,15]){
      o(K,x,j,2.6,2.4);arc(G[2],x,j,2.1)
      o(A[1],x,j,1.4);p(A[4],x-1,j-1);p(K,x,j+1)
    }
    p(G[2],12,j);p(G[2],13,j)
  }
  if(v===2){
    l(h[2],6,y-1,6,y+5,5,y+9);l(h[3],5,y,5,y+2)
    glint(M,7,y-3);p(W,8,y-2);p(M[3],6,y-1)
  }
  if(v!==7) {
    for(const x of [11,15]){l(K,x,y,x,y+1);p(h[0],x,y-1)}
    p(U[3],11,y+2);p(U[3],15,y+2)
  }
  // 領巾、袖套、手持的職業道具
  if(id==='xiaohe'){
    poly(B[1],6,top,10,top,7,top+4,3,top+3,1,top+4)
    l(B[3],2,top+3,6,top+2,8,top);r(B[2],9,top,15,top+1)
    l(G[3],12,top+1,15,top+1);l(B[2],8,top,6,top-1,3,top-1);p(A[3],9,y-5);p(J[3],7,top)
  }
  if(rw) { p(G[3],8,y-2);p(A[4],15,y-4);p(A[4],10,y-4) }
  if(v===4){poly(L[1],5,top+4,8,top,16,top+1,10,top+4);l(L[3],6,top+3,9,top+1,15,top+1)}
  plate(t,7,top+1,10,top+5);r(t[3],8,top+3,10,top+3);r(U[3],9,top+5,10,top+6)
  r(t[1],15,top+1,17,top+4);r(U[3],17,top+2,18,top+3)
  const q=top+2
  if(rw){
    plate(B,16,q-2,20,q+4);l(A[3],17,q+1,19,q-1);l(A[4],17,q+2,19,q+2)
    r(I[3],16,q-3,21,q-2);p(G[3],17,q+4)
  }else switch(v){
    case 0:
      o(D[2],18,q,4,2.5);o(G[2],18,q-1,3.6,1.6)
      for(let x of [16,18,20])l(I[3],x-1,q,x,q-2);break
    case 1:
      plate(D,14,q-1,21,q+3);r(I[3],14,q-1,21,q+2)
      l(D[2],18,q-1,18,q+2);p(R[2],16,q+1);p(R[2],20,q+1);break
    case 2:
      plate(D,16,q-3,20,q+3);r(G[2],17,q-2,19,q+2)
      l(I[4],17,q,19,q-1);l(G[3],19,q,21,q+1,20,q+4);break
    case 3:
      r(D[2],19,6,20,21);l(G[2],19,8,19,20);plate(G,17,3+f,21,7+f)
      p(D[0],18,4+f);p(D[0],20,6+f);glint(G,20,3+f);break
    case 4:
      l(D[2],18,13+f,20,13+f,20,21);l(D[3],17,13+f,19,13+f);p(G[4],20,15+f);break
    case 5:ball(R,18,q,2.4);l(L[3],17,q-3,19,q-4);break
    case 6:plate(D,16,q,20,q+5);plate(G,17,q+1,19,q+4);p(W,18,q+2);break
    case 7:plate(I,13,q,18,q+5);l(J[1],16,q+1,16,q+4);l(J[1],14,q+2,17,q+2);break
    default:
      arc(G[3],17,q,2);l(G[2],17,q+2,17,q+6,19,q+6)
      p(I[4],16,q-2);p(G[3],19,q+4)
  }
}
function automaton(f){
  for(const x of [8,14]){plate(S,x,16,x+2,20);plate(G,x-1,19,x+3,21)}
  arc(G[3],4,12+f,2,2);arc(G[2],4,16+f,2,2);r(D[2],5,13+f,9,14+f)
  plate(G,8,10+f,16,17+f);plate(S,5,12+f,8,16+f);plate(S,17,12+f,20,16+f)
  for(let x of [6,17]){plate(G,x,13+f,x+3,16+f);p(I[4],x+1,14+f)}
  const y=7+f
  l(G[3],11,y-4,10,y-6);ball(f?J:A,10,y-5.5,1)
  o(G[0],12,y,6.7,5.2);o(G[2],12,y-.5,6,4)
  l(G[4],7,y-2,10,y-4,14,y-4);plate(D,7,y-2,18,y+3);r(K,8,y-1,17,y+2)
  for(let x of [10,15]){r(A[2],x,y,x+1,y+1);p(A[4],x,y)}
  plate(S,5,y-1,7,y+2);p(G[3],6,y)
  o(D[0],13,y+7,2.7);arc(G[3],13,y+7,2,2);jewel(J,13,y+7,1)
}
function story(id,f){
  if(id.startsWith('frag_'))return fragment(+id.slice(5))
  switch(id){
    case 'ke':automaton(f);break
    case 'cat':{
      const y=[4,2,3,5][f]
      l(D[1],4,8,1,6,1,y);l(G[2],4,7,2,6,2,y);p(I[3],2,y)
      o(I[2],7,7.5,5.5,2.8);o(I[3],7,7,5,2.5)
      for(let x of [5,10,13]){r(I[4],x-1,9,x,10);p(D[2],x,10)}
      o(G[2],5,6,2,1);poly(I[2],7,5,7,1,10,4,13,1,14,6)
      o(I[3],10.5,6,4.3,3);o(I[4],11,7,3,1.5)
      for(let x of [9,13]){p(K,x,6);if(f!==2)p(K,x,5)}
      p(M[2],11,7);p(G[2],10,4);p(G[2],11,4);p(M[3],8,3);p(M[3],13,3);break
    }
    case 'lamp':
      r(D[0],5,7,6,20);l(D[3],5,15,5,19)
      plate(S,3,18,8,20);l(G[2],3,17,8,17);lantern(6,8,f)
      r(L[2],4,5,8,10);jewel(L,6,8,2,3);glint(L,6,7+[0,1,1,0][f]);break
    case 'campfire':
      o(D[0],9.5,14,8,2);for(let i=0;i<9;i++){
        const a=tau*i/9;ball(S,9.5+Math.cos(a)*7,13+Math.sin(a)*2.5,1.9)}
      l(D[2],4,12,14,16);l(D[3],5,15,14,12);flame(10,14,.86,f)
      p(F[3],5+f,5-f);p(G[4],13+f,7-f);break
    case 'bench':
      for(let x of [4,17])plate(D,x,4,x+2,8)
      plate(D,2,2,21,6);l(D[3],7,4,13,4,15,3);l(D[1],4,5,9,5)
      for(let x of [3,6,18]){r(J[1],x,2,x+2,4);l(L[3],x,2,x+2,2);p(L[2],x,5)}
      break
    default:person(id,f)
  }
}

function fragment(id){
  function paper(t=I){
    plate(t,3,2,12,13);r(t[3],4,3,10,11);l(t[1],9,2,9,5,12,5)
    poly(t[4],9,2,12,5,9,5)
  }
  function text(c=D[2],x=5,y=5,n=3){
    for(let i=0;i<n;i++)l(c,x,y+i*2,x+(i%2?3:5),y+i*2)
  }
  function letter(t){
    plate(I,1,4,14,12);r(I[3],2,5,13,10)
    l(I[1],1,4,7,9,14,4);l(I[4],2,4,8,8,13,4)
    l(I[1],2,11,6,8);l(I[1],9,8,13,11)
    ball(t,8,9,2.2);p(t[4],8,8)
  }
  switch(id){
    case 0:
      paper();text(D[2],5,5,2);r(D[1],6,1,9,2);p(G[3],7,1)
      ball(L,10,10,3);glint(I,10,10);break
    case 1:letter(R);l(G[2],2,4,6,1,11,2,13,4);break
    case 2:paper();text();jewel(R,11,11,3,3);glint(G,4,11);break
    case 3:paper();text(D[2],5,7,3);ball(G,11,4,3);glint(G,11,4);p(G[3],6,3);break
    case 4:
      plate(P,3,2,13,10);plate(G,1,5,14,12);r(P[1],2,6,12,10)
      for(let y of [6,8,10])p(I[4],10,y)
      jewel(I,6,8,3);l(P[0],4,8,7,8);p(G[4],12,8);break
    case 5:paper();text(D[1],5,5,1);ball(R,6,9,3.2);l(J[1],4,6,7,6)
      o(W,10,11,3,2);ball(G,10,11,1.3);break
    case 6:catFace(8,9);l(G[2],5,12,10,12);p(D[1],8,12);break
    case 7:
      letter(M);r(M[2],7,4,8,12);for(let x of [5,10])arc(M[2],x,4,2,1.7)
      glint(I,8,5);break
    case 8:
      plate(D,2,2,13,14);r(I[4],3,4,12,12);plate(S,5,1,10,4)
      l(R[2],4,9,6,9,7,6,8,11,10,8,12,8);break
    case 9:
      paper(B);r(B[1],4,3,11,11);crescent(G,9,6,3,B[1])
      glint(I,5,6);l(A[3],5,10,10,10);p(W,11,3);break
    case 10:
      letter(J);l(J[2],5,9,3,6,6,7);l(L[2],10,9,12,6,10,7);glint(L,8,8);break
    case 11:
      paper();text(D[2],4,4,2)
      poly(J[2],8,4,10,5,12,4,13,6,11,8,14,13,6,13,9,8,7,6)
      l(G[3],8,8,12,8);l(L[3],7,12,13,12);glint(L,10,10);break
    case 12:
      paper();text(D[2],4,4,2)
      poly(A[1],3,9,13,9,10,13,6,13);o(W,8,9,5,1.5)
      p(W,13,12);p(W,3,11);p(A[3],7,11);break
    case 100:case 104:
      paper();text();r(id===100?R[2]:P[2],3,2,12,3)
      ball(id===100?R:P,10,11,2.4)
      if(id===104){plate(G,1,1,4,14);p(I[4],10,10)}
      else r(G[3],5,11,7,11)
      break
    case 101:
      plate(S,2,2,13,13);r(S[0],4,4,11,10);jewel(J,8,7,4,4)
      l(A[4],5,7,7,9,11,5);l(G[3],6,12,9,12);break
    case 102:book();l(B[2],7,13,13,3);r(G[2],12,2,13,5);break
    case 103:paper();text();arc(B[2],10,10,3);l(B[2],8,10,10,12,12,9)
      r(B[2],4,3,7,3);break
    case 105:
      plate(D,2,2,13,13);r(D[0],3,3,12,12);text(G[2],4,4,4)
      glint(G,11,11);l(I[3],5,6,6,6);break
    case 106:letter(B);jewel(A,8,8,2);glint(A,12,3);break
    case 107:
      plate(S,4,10,13,13);poly(S[2],1,4,14,4,12,8,10,8,10,11,6,11,6,8,3,8)
      l(S[4],1,4,14,4);l(S[1],3,6,12,6);glint(G,11,3)
      p(J[3],8,9);break
    case 108:
      plate(I,1,3,14,13);r(I[3],2,4,12,11);r(D[1],3,5,11,6)
      text(D[2],3,8,2);plate(S,9,7,12,10);p(A[3],10,8);break
    case 109:
      paper();text(D[2],4,4,3);l(J[1],4,10,7,10)
      coin(11,11,3.5,3.5,0);break
    case 110:
      poly(I[2],1,6,4,2,8,4,10,1,14,5,12,8,14,12,8,14,3,12)
      poly(I[4],4,2,8,4,10,1,12,6,6,7)
      l(D[2],3,5,7,7,11,5);l(D[3],6,7,3,10,8,9,10,13)
      l(R[2],5,9,10,6);l(R[2],5,6,10,9);break
    case 111:
      letter(G);plate(G,5,6,11,10);r(K,6,7,10,9)
      p(A[3],7,8);p(A[3],9,8);glint(J,12,3);break
    default:throw Error('Unknown fragment '+id)
  }
}
generate()
