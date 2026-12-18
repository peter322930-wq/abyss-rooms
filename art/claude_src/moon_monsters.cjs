// Moon court • animated bestiary. Node 18+, zero package dependencies.
// Run: node art/claude_src/moon_monsters.cjs [--proof]
// Source is a collection of hand-pixelled poses plus deterministic material brushes.
// Every keyframe is painted into a fresh transparent cell on an integer grid.
// No browser, reference bitmaps or resampling are involved. Rebuild the atlas afterwards.
'use strict'
const path = require('node:path')
const art = path.join(__dirname, '..', 'claude')
const manifest = require('../claude/manifest.json')
const pal = s => s.split(' ').map(x=>parseInt(x,16))
const ink=0x070e1a, milk=0xfff7d6, white=0xffffff
const brass=pal('351c28 733927 b56b28 f0ae3f ffde74 fffac8')
const stone=pal('0c2022 233731 40523b 6f8154 a5ac74 e0d699')
const bark=pal('201723 4f2d29 905138 be7845 f3b957 ffe6a3')
const leaf=pal('0b3029 125537 288143 67ad34 abda44 f0f779')
const jade=pal('082335 0c4141 116456 249775 58d597 b3ffbf')
const bone=pal('211f36 59414b 9b745b d7af7b f9d79a fffbd2')
const amethyst=pal('201331 422049 72307e b353aa e593d9 ffd9f9')
const cold=pal('0b1c38 1a3262 2462a1 33a5ce 7ae7f6 ebffff')
const indigo=pal('16152f 29254d 444686 6377b7 a6acdf d5e9ff')
const lilac=pal('180f34 302060 503095 815ace bc99ff f5eaff')
const hot=pal('310f28 751931 b33129 f95822 ffab21 fff17b')
const coal=pal('130f20 29172c 4a2333 743738 a65139 ed8450')
const berry=pal('2a1027 711637 b51b43 ec2949 ff7373 ffd2bb')
const flare=pal('41142c 91202c e43822 ff8423 ffdf4b fffbd2')
const round=Math.round, sin=Math.sin, cos=Math.cos, tau=Math.PI*2
const wave=[0,1,0,-1], hop=[0,-2,-3,-1], breath=[0,1,0,-1]
function hash(x,y,s=1){let h=Math.imul(x+1213,437021)^Math.imul(y+193,331231)^Math.imul(s,713211);h=Math.imul(h^(h>>>13),0x45d9f3b);return (h^(h>>>15))>>>0}
const box=(w,h=w)=>({w,h,d:new Uint32Array(w*h)})
let cell,X=0,Y=0,dir=1
function at(x,y,fn,flip=1){
  const a=X,b=Y,s=dir
  X+=round(x)*dir;Y+=round(y);dir*=flip;fn();X=a;Y=b;dir=s
}
function both(x,y,fn){for(const d of [-1,1])at(x,y,()=>fn(d),d)}
function p(c,x,y){const i=X+dir*round(x),j=Y+round(y);if(i>=0&&i<cell.w&&j>=0&&j<cell.h)cell.d[j*cell.w+i]=c}
function r(c,x,y,w,h){for(let j=0;j<h;j++)for(let i=0;i<w;i++)p(c,x+i,y+j)}
function l(c,...v){
  for(let i=2;i<v.length;i+=2){
    const x=v[i-2],y=v[i-1],dx=v[i]-x,dy=v[i+1]-y
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))))
    for(let k=0;k<=n;k++)p(c,x+k*dx/n,y+k*dy/n)
  }
}
function e(c,x,y,w,h=w){
  for(let j=-Math.floor(h);j<=h;j++){
    const n=Math.floor((w+.32)*Math.sqrt(1-j*j/((h+.22)**2)))
    r(c,x-n,y+j,n*2+1,1)
  }
}
function poly(c,...v){
  let lo=Infinity,hi=-Infinity
  for(let i=1;i<v.length;i+=2){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}
  for(let y=Math.ceil(lo);y<=hi;y++){
    const xs=[]
    for(let i=0,j=v.length-2;i<v.length;j=i,i+=2){
      const a=v[i+1],b=v[j+1]
      if((a>y)!==(b>y))xs.push(v[i]+(y-a)*(v[j]-v[i])/(b-a))
    }
    xs.sort((a,b)=>a-b)
    for(let i=1;i<xs.length;i+=2)for(let x=Math.ceil(xs[i-1]);x<=xs[i];x++)p(c,x,y)
  }
  l(c,...v,v[0],v[1])
}
function shell(c,...v){poly(c,...v);l(ink,...v,v[0],v[1])}
function dot(x,y,c=milk){p(c,x,y)}
function glint(x,y,c=milk,n=2){l(c,x-n,y,x+n,y);l(c,x,y-n,x,y+n);p(white,x,y)}
function outline(){
  const {d,w,h}=cell,raw=d.slice()
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i
    if(!raw[k]&&((i>0&&raw[k-1])||(i<w-1&&raw[k+1])||raw[k-w]||raw[k+w]))d[k]=ink
  }
}
function gem(x,y,w,h,a=cold){
  at(x,y,()=>{
    shell(a[2],0,-h,w,0,0,h,-w,0)
    poly(a[4],0,1,1,1-h,w-1,0);poly(a[3],0,0,1-w,0,0,1-h)
    poly(a[1],0,1,0,h-1,w-1,0)
    l(a[5],1-w,0,0,1-h,1,2-h);l(a[4],0,1,0,h-1)
    p(white,0,0)
  })
}
function pearl(x,y,h,a=cold){
  e(ink,x,y,h);e(a[1],x,y,h-1);e(a[3],x,y-1,h-2);e(a[4],x-1,y-1,Math.max(0,h-3))
  l(a[5],x-1,y+2-h,x-2,y+3-h);p(white,x-1,y-1);p(a[3],x+1,y+h-1)
}
// Octagonal, chipped temple blocks. Shading stays attached to the rock as it moves.
function block(x,y,w,h,a=stone,seed=1){
  at(x,y,()=>{
    const q=round(w*.56),v=round(h*.62),s=round(w*.36)
    shell(a[2],-w,-v,-q,-h,q,-h+1,w,-v+1,w,h-3,q,h,-s,h,-w,h-3)
    poly(a[1],-w+1,h-3,0,round(h*.48),w-1,0,w-1,h-3,q,h-1,-s,h-1)
    poly(a[3],1-w,-v,1-q,1-h,s,2-h,q,-v+1,q-2,0,-s,round(h*.5),1-w,1)
    poly(a[4],-w+1,-v,1-q,1-h,q,2-h,s,-v,-s,-v+1,1-w,0)
    l(a[5],1-w,-v,1-q,1-h,s,2-h)
    l(a[3],w-1,1-v,w-1,-1);l(a[0],1-w,h-3,-s,h-1,q,h-1,w-1,h-3)
    if(w>5){
      for(let i=-w+2;i<w-1;i++)for(let j=-v+2;j<h-3;j++){
        const n=hash(i,j,seed)%109
        if(n<=3)p(a[n===0?4:n===2?1:2],i,j)
      }
      l(a[1],s+1,1-h,s,2-h,s+1,4-h)
      l(a[4],s+2,2-h,s+2,3-h)
    }
  })
}
function flame(x,y,w,h,f,a=flare){
  at(x,y,()=>{
    const k=wave[f%4]*Math.max(1,round(w*.38))
    poly(a[2],-w,0,-w+1,-h*.65,-w*.5,-h*.42,k,-h,k+1,-h*.7,w*.48,-h*.4,w,-h*.62,w,0,0,w*.5)
    poly(a[3],1-w,0,-w*.5,-h*.25,k,-h*.83,w*.36,-h*.3,w-1,-h*.42,w-1,0,0,w*.5)
    poly(a[4],-w*.57,0,-w*.45,-h*.25,k*.5,-h*.48,0,0,w*.5,-h*.17,w*.6,0,0,w*.4)
    e(a[5],0,0,Math.max(1,w*.33),Math.max(1,h*.15))
  })
}

function flower(x,y){
  e(leaf[0],x,y,4)
  for(let i=0;i<5;i++){
    let dx=cos(i*tau/5-.4),dy=sin(i*tau/5-.4)
    l(bone[2],x+dx,y+dy,x+dx*4,y+dy*4)
    e(milk,x+dx*3,y+dy*3,1)
    p(white,x+dx*2,y+dy*2)
  }
  e(brass[3],x,y,1);p(brass[5],x,y)
}
function seam(...points){
  at(0,1,()=>l(hot[1],...points));at(-1,0,()=>l(hot[2],...points))
  l(flare[4],...points)
  for(let i=0;i<points.length;i+=2)p(milk,points[i],points[i+1])
}

// Marble, moss and fired cobalt. Joint origins are in body space so cracks, pools
// of reflected light and inlays move with each stone rather than sliding on top.
const basalt=pal('102021 1d302b 314438 4b5b43 6c7552 91955e b8b775 dbd689 fcf2ba')
const frond=pal('0b2422 183b21 2a561d 497621 68952a 96bc27 c1db2a eff74a fffbb0')
const glaze=pal('0b232c 133047 163d59 255679 417698')
const gilt=pal('783616 a6510d e58406 ffbe18 fff181 fffbd4')
function inlay(...pts){
  at(0,1,()=>l(gilt[0],...pts))
  at(-1,0,()=>l(gilt[2],...pts))
  l(gilt[3],...pts)
  for(let k=0;k<pts.length;k+=2)p(gilt[4],pts[k],pts[k+1])
}
// A mix of broad leaves and short succession shoots, never a repeated noise fill.
function mossCape(x,y,width,depth,variant){
  at(x,y,()=>{
    const s=frond
    const tips=[0,3,1,5,3,1,4,2,7,2,1,5,0]
    for(let row=0;row<3;row++){
      for(let i=1,j=0;i<width;i+=2,j++){
        const n=tips[(j+row*5+variant*3)%tips.length],m=(i-width*.5)/(width*.5)
        const h=round(depth*(row===0?1:row===1?.66:.35)*(1-Math.abs(m)*.32))+round(n*.65)
        const left=i-width/2+row%2,b=round(1-Math.abs(m)*2)-2*row
        const tip=left+round(m*3)+(j%4===1?-1:j%4===2?1:0),bottom=b+h
        const lit=(m<-.35?1:0)+(n===2?1:0)
        const base=Math.min(4,row+2+lit)
        poly(s[1],left-2,b+1,left,b-2,left+3,b,tip+1,bottom-2,tip,bottom)
        poly(s[base+1],left-2,b+1,left,b-1,left+2,b,tip,bottom-1)
        if(row===0)l(s[base+2],left,b,tip,bottom-2)
        l(s[base+2],left-2,b+1,left,b-1,tip,bottom-3)
        if(n===3||n===5||n===2)l(s[base+3],left-1,b,left,b-1,left+1,b-1)
        if((j+variant*2)%6===0){p(s[6],left-1,b+2);p(s[7],left,b+1)}
      }
    }
    // Layer a few legible broad blades over the fine undergrowth.
    const blades=[[-8,5,-3,6],[-5,3,-2,4],[-3,6,-2,5],[1,5,-1,5],[3,4,0,4],[6,6,1,4],[8,3,1,5]]
    for(const [dx,n,tilt,c] of blades){
      const tx=dx+tilt,base=round(-Math.abs(dx*.25)),tip=round(depth*(n/7))
      poly(s[c-1],dx-1,base-3,dx+1,base-4,dx+2,base,tx,tip,dx-1,base)
      poly(s[c],dx-1,base-3,dx+1,base-4,dx,base,tx,tip-1)
      l(s[c+1],dx-1,base-3,dx,base-4);p(s[c+1],dx-1,base-1)
    }
  })
}
function shroomCap(x,y,r,pal){
  at(x,y,()=>{
    poly(ink,-2,1,-1,-3,1,-4,2,1)
    l(bone[3],0,0,-1,-3);l(bone[5],-1,0,-1,-2)
    const h=r===5?4:3
    e(pal[0],0,-3,r,2)
    poly(pal[1],-r,-3,-r+2,-3-h+1,0,-3-h,r-2,-3-h+1,r,-3,0,-2)
    poly(pal[3],-r+1,-3,-r+2,-2-h,1,-3-h,r-2,-3,0,-3)
    l(pal[4],1-r,-3,2-r,-2-h,-1,-3-h,1,-3-h)
    p(milk,-2,-4);p(milk,0,-2-h);p(pal[5],2,-4)
    if(r>4){p(milk,-4,-3);p(milk,3,-5)}
  })
}
function mossForeleg(x,y,d){
  const a=basalt
  at(x,y,()=>{
    shell(a[2],-9,-7,0,-10,7,-7,10,-3,10,4,6,8,-5,9,-11,4)
    poly(a[3],-9,-5,0,-9,6,-7,9,-3,2,-2,-1,5,-8,4)
    poly(a[4],-8,-6,-1,-8,4,-6,0,-3,-2,0,-7,1)
    poly(a[1],-10,-5,-2,-9,4,-8,2,-6,-5,-4,-9,0)
    l(a[6],1,-6,6,-6,8,-4);l(a[5],-4,-2,-3,-3,-1,-3);l(a[6],-3,-3,-2,-3);l(a[5],-6,-3,-5,1,-5,3)
    l(a[1],0,-3,2,0,1,4);l(a[4],3,0,2,3)
    shell(a[1],-8,7,-4,5,7,5,11,8,10,11,5,12,-8,11)
    for(let i=0;i<3;i++){
      const q=i*6-4
      at(q,i===1?8:9,()=>{
        shell(a[2],-3,-1,-1,-3,2,-3,4,-1,4,2,-3,2)
        poly(a[3],-2,-1,0,-2,2,-2,3,0,-2,0)
        l(a[5],-2,-1,0,-2,2,-2);p(i===0?a[7]:a[6],-1,-1);p(a[4],-2,0)
      })
    }
  },d)
}
function stoneFinger(x,y,tilt,high,light){
  const a=basalt
  at(x,y,()=>{
    const h=high?5:7
    shell(a[2],-4,-h+3,-1,-h,3,-h+1,4,2,3+tilt,h-1,-2+tilt,h,-3+tilt,h-2)
    poly(a[3],-3,2-h,-1,1-h,2,2-h,3,1,-2+tilt,h-2)
    poly(a[4],-3,2-h,-1,1-h,2,2-h,2,high?0:-2,-2,high?1:-1)
    poly(a[5],-3,2-h,-1,1-h,2,2-h,-2,4-h)
    l(a[light?8:6],-3,3-h,-1,1-h,2,2-h)
    if(!high){l(a[1],-3,-1,0,-2,3,-1);l(a[5],-2,0,1,-1)} else {l(a[5],-2,-2,0,0,2,-1)}
    p(a[4],-2+tilt,h-3)
  })
}
function mossFist(x,y,raised,f,attack){
  const a=basalt
  at(x,y,()=>{
    if(raised){
      shell(a[2],-10,-8,0,-12,6,-11,11,-7,12,-2,11,5,5,11,-4,13,-11,7)
      poly(a[3],-9,-6,1,-11,6,-9,10,-5,10,0,6,5,1,7,-5,6)
      poly(a[4],-3,-9,1,-11,6,-9,9,-5,4,-3,-4,-6)
      l(a[6],2,-11,6,-10,9,-7,10,-4)
      l(a[1],-7,6,-2,9,3,8,7,5,10,1)
      inlay(1,-11,5,-7,6,-3,9,0,8,4,4,8,0,10)
      l(gilt[2],9,0,11,-2)
      stoneFinger(-8,-6,0,true,true)
      stoneFinger(-3,-9,0,true,true)
      stoneFinger(2,-3,0,true,true)
      stoneFinger(-5,1,1,true,true)
      // Thumb around the clenched fingers, shadow below it.
      shell(a[2],-10,0,-7,-2,-3,0,1,4,0,7,-5,8,-10,5)
      poly(a[3],-9,1,-7,-1,-4,0,0,4,-3,6,-8,4)
      l(a[6],-9,1,-7,-1,-3,1);p(a[8],-8,0)
      l(a[4],-9,6,-6,9,-3,10)
      l(a[5],-8,-4,-5,-5,-1,-2,2,-1)
      l(a[1],-7,-3,-4,-4,0,-1)
      l(a[7],-6,-5,-5,-5)
      l(frond[2],-7,8,-3,10,0,10);p(frond[4],-6,8)
      if(!attack){
        for(const [q,start,t] of [[-6,11,f],[5,10,(f+2)%4]]){
          const drop=start+[1,2,4,6][t]
          l(0x517577,q,start,q,start+1)
          if(t<3)l(0x8db6ac,q,start+1,q,drop)
          p(0xe2fff9,q,drop);p(0x76bec2,q-1,drop)
        }
      }
    }else{
      shell(a[2],-12,-2,-10,-8,-4,-12,5,-12,11,-8,12,4,9,8,-8,9,-12,4)
      poly(a[3],-11,-2,-9,-8,-4,-11,5,-11,10,-7,8,0,0,5,-9,3)
      poly(a[4],-10,-5,-6,-10,3,-10,6,-7,1,-4,-8,0)
      l(a[6],-10,-6,-6,-10,1,-11);p(a[7],-7,-9)
      inlay(-10,-5,-4,-8,1,-9,6,-7,10,-3)
      stoneFinger(7,0,0,false,false)
      stoneFinger(0,1,0,false,true)
      stoneFinger(-7,3,1,false,false)
      l(a[4],9,7,11,5,11,0)
    }
  })
}
function mossBoss(f,attack){
  const a=basalt, down=attack&&f===1,rise=attack&&!down
  const b=down?4:rise?-4:breath[f],lean=down?-1:rise?1:0
  mossForeleg(32,75,-1);mossForeleg(64,75,1)
  at(48+lean,51+b,()=>{
    // Far elbow rotates with the windup. A pale rim describes its silhouette.
    const ry=down?7:rise?-21:-12+wave[f]*2
    shell(a[2],17,-11,29,-15,38,-11,40,4,31,8,21,5)
    poly(a[3],20,-10,29,-14,36,-10,36,-4,30,3,22,2)
    l(a[5],25,-12,29,-14,34,-11)
    l(a[1],23,0,29,5,34,6);p(frond[4],26,1)
    mossFist(33,ry,true,f,attack)
    // Low centre of mass and overlapping ceramic plates.
    e(ink,0,2,26,23);e(a[1],0,2,25,22)
    e(a[2],0,1,25,21);e(a[3],-2,0,23,19)
    poly(a[4],-23,-6,-16,-11,-3,-8,9,-5,16,2,10,8,-2,12,-17,10,-22,4)
    poly(a[4],4,4,8,0,13,-3,18,-3,18,3,11,8,2,7)
    poly(a[5],-21,-4,-16,-7,-7,-5,-5,0,-8,4,-16,5,-20,3)
    poly(a[3],-22,-5,-8,-11,20,-12,20,-4,13,-6,7,-5,1,-2,-6,-4,-12,-1)
    l(a[6],-11,0,-7,2,-6,5,-4,5);p(a[5],5,5);p(a[3],7,6);p(a[4],5,12);p(a[6],-18,-1)
    poly(a[2],-24,1,-21,4,-20,10,-13,15,-7,14,-6,17,3,18,12,13,14,12,18,10,22,5,22,10,10,18,0,22,-14,19,-22,13)
    l(a[4],-12,12,-4,15,1,14);l(a[3],-5,18,0,20,5,19)
    l(a[5],-24,-1,-24,3,-21,9);l(a[6],-24,0,-24,2)
    l(a[4],20,-10,23,-7,24,-2);p(a[6],23,-4)
    l(a[1],-18,-5,-15,-2,-13,-3,-11,1,-9,1)
    l(a[5],-14,-1,-13,0,-10,2)
    l(a[2],4,-6,2,-2,3,2,0,4);l(a[4],4,-2,5,1)
    l(a[1],11,8,12,12,10,13,12,17)
    // Cobalt spirals wrap the curve of the belly. They dim towards the edges.
    function seal(x,y,w,d){
      at(x,y,()=>{
        const points=[]
        for(let i=0;i<=34;i++){
          const q=i/34*6,theta=q*1.78
          points.push(round(q*cos(theta)*w),round(q*sin(theta)))
        }
        at(-1,0,()=>l(glaze[1],...points))
        at(0,1,()=>l(glaze[1],...points))
        l(glaze[2],...points);l(glaze[3],...points.slice(16,30))
      },d)
    }
    seal(18,4,.78,1);seal(-13,9,.8,-1);seal(-21,5,.55,-1)
    inlay(11,-11,12,-5,9,-2,4,0,1,4,0,8,-5,11,-9,15)
    inlay(0,8,5,8,11,11,16,10,22,8)
    l(gilt[2],-9,15,-8,19);l(gilt[2],11,11,8,14,7,18)
    l(gilt[2],1,4,-2,2,-5,2,-8,-1)
    l(gilt[3],5,0,3,-3);l(gilt[2],12,-5,17,-7,17,-11)
    if(attack){glint(0,8,gilt[5],3);glint(12,-5,gilt[4])}
    // Near arm. The upper stone never disconnects when the fist rises.
    const ly=rise?-9:down?23:17+wave[(f+1)%4]
    block(-23,-5,8,11,a.slice(0,6),8)
    l(a[6],-30,-9,-27,-13,-23,-13);l(a[2],-30,1,-25,4,-21,4)
    at(-31,round(ly*.52),()=>{
      shell(a[2],-11,0,-9,-7,-4,-11,4,-11,10,-8,12,1,8,8,-3,12,-10,7)
      poly(a[3],-10,1,-8,-7,-3,-10,4,-10,9,-7,9,1,4,5,-8,6)
      poly(a[4],-10,1,-7,-7,0,-10,4,-8,2,-4,-3,-3)
      l(a[6],-10,-1,-9,-5,-5,-9,-1,-10)
      inlay(-1,-10,1,-7,-1,-3,1,0)
      mossCape(0,-5,18,4,1)
      l(frond[3],-8,-5,-5,-7,1,-8,6,-8,10,-3)
      l(frond[6],-7,-6,-4,-7,-1,-7);p(frond[7],0,-7)
    })
    mossFist(-33,ly,!down&&rise,f,attack)
    // The mantle casts a deep green shadow before tapering into separate blades.
    poly(frond[1],-28,-12,-22,-18,-8,-22,11,-23,26,-17,27,-12,8,-8,-9,-7)
    mossCape(-18,-14,20,7,1)
    mossCape(16,-15,20,8,3)
    mossCape(-3,-11,24,10,6)
    shroomCap(-20,-16,5,berry);shroomCap(-14,-15,3,berry)
    shroomCap(15,-19,4,amethyst);shroomCap(21,-16,3,amethyst)
    flower(11,-12+wave[f]);p(milk,-9,-9);p(frond[7],6,-8)
    // Weathered cylindrical head, with golden light coming from under the brow.
    at(-1,-24,()=>{
      e(frond[1],0,7,11,4)
      e(ink,0,5,10,4);r(ink,-10,-5,21,11)
      e(a[2],0,5,9,3);r(a[3],-9,3,19,3)
      l(a[4],-8,4,-7,5,-4,6,1,6);l(a[1],-3,4,-2,7)
      l(a[5],-9,3,-8,6);l(a[0],7,4,6,7)
      e(ink,0,-5,10,4)
      r(a[3],-9,-5,19,5);e(a[3],0,-2,9,2)
      l(a[5],-8,-5,-8,-1);l(a[2],-2,-3,-1,-1,3,0)
      l(a[1],5,-4,3,-2,5,0);p(a[5],4,-3)
      e(a[5],0,-5,9,3);e(a[6],-2,-6,7,2)
      l(a[7],-9,-6,-5,-8,4,-8,8,-6);l(a[8],-8,-6,-5,-7,-4,-7)
      l(a[3],3,-8,0,-6,-1,-6,-4,-4,-5,-1)
      l(a[7],5,-8,2,-6,0,-5,-3,-4);p(frond[5],-7,-4)
      p(a[8],7,-5);p(frond[3],8,-3)
      both(0,1,()=>{
        l(ink,2,0,7,0,9,-1);l(ink,2,1,8,1);l(gilt[1],2,0,8,-1,7,1,4,2)
        l(gilt[3],3,0,7,-1,6,1,4,1)
        l(gilt[5],4,0,6,0)
        if(attack){l(white,3,0,7,0);p(gilt[4],8,-1)}
      })
    })
  })
  if(down)for(let i=0;i<4;i++){
    const u=4+i*7,v=88+(i%2)*3
    shell(a[2],u-3,v,u,v-2,u+4,v,u+3,v+2,u-2,v+1)
    l(a[6],u-2,v,u,v-1,u+3,v);p(gilt[4],u+1,v-5-i%3*2)
  }
}

// Empress of the frozen mirage. Shards hinge outwards followed by the trailing ribbons.
function shard(x,y,dx,dy,w,a=cold){
  at(x,y,()=>{
    const mx=round(dx*.4),my=round(dy*.4)
    shell(a[2],0,0,mx-w,my,dx,dy,mx+w,my)
    poly(a[4],0,-1,mx-w+1,my,dx,dy)
    poly(a[3],0,-1,mx-w+1,my,mx,my)
    l(a[5],0,-2,mx,my,dx,dy);l(a[5],mx-w,my,round((mx-w+dx)/2),round((my+dy)/2))
  })
}
function iceBoss(f,attack){
  const b=attack?[-2,2][f]:[0,2,0,-2][f], k=attack?[-4,3][f]:wave[f]*2
  at(48,47+b,()=>{
    both(0,0,d=>{
      // Fractured fan of translucent-looking solid ice.
      for(let i=0;i<4;i++){
        const x=12+i*8+k, y=-37+i*i*3+(attack?-2:4)
        shard(5+i*2,4,x-(5+i*2),y,5+i%2, i%2?cold:indigo)
        if(i===2)glint(x-1,4+y,cold[5],f%2+1)
      }
      poly(indigo[1],0,-22,11,-23,20,-11,19,0,26,18,37,23,30,25,26,22,30,28,12,20,4,8)
      poly(cold[3],5,-20,14,-19,19,-7,17,4,23,17,32,23,22,19,15,10,8,16)
      poly(cold[4],6,-20,14,-17,17,-9,15,2,19,13,12,9,6,18)
      l(cold[5],15,-15,17,-8,16,-4)
      l(cold[4],16,-11,21,6,31+k,14,35+k,12)
      p(white,27+k,13)
      // Reflected sky and blue shadows under the crystal fan.
      l(indigo[3],8,-18,12,-15,13,-10,13,-2)
      l(cold[5],16,3,19,10,23,14,27,16)
      l(indigo[2],15,9,23,20,30,23)
      l(cold[2],22,14,26,16,30+k,17)
      // Asymmetrical layers of the skirt, silver piping and hanging crystal weights.
      shell(indigo[1],0,0,10,1,16+k*.5,19,29+k,31,16+k,30,13+k,37,5,34,0,40)
      poly(cold[2],0,0,9,3,14+k*.5,18,25+k,29,13+k,26,10+k,33,2,27)
      poly(cold[4],4,2,9,5,9,15,19+k,26,10,22,5,27)
      l(cold[5],8,6,11,14,17+k,23)
      l(brass[3],0,29,8,33,14+k,27,25+k,30)
      gem(14+k,31,2,4)
      // A row of crossing silver lines separates the folds of the skirt.
      l(indigo[3],4,14,9,25,14+k,27,19+k,29)
      l(indigo[4],7,20,10,24,14+k,26)
      l(cold[5],8,16,10,19,12,20);p(white,10,22)
      l(brass[2],1,34,6,36,11+k,33)
      p(brass[5],7,35);p(cold[3],6+k,38)
      // Broad sleeves.
      const y=attack?-11+k:3+wave[(f+(d>0?1:0))%4]*2
      shell(indigo[2],7,-7,15,-5,22,y,28,y-4,26,y+10,20,y+16,17,y+9,8,6)
      poly(cold[3],9,-6,16,-3,23,y+1,25,y,22,y+9,17,y+5)
      l(cold[5],8,-6,15,-4,21,y+2,26,y-2)
      l(brass[3],14,y+4,19,y+8,25,y+2);p(milk,19,y+8)
      l(indigo[1],12,y+3,18,y+6,20,y+5,22,y+6,25,y+3)
      l(cold[4],11,-3,15,0,19,y+3)
      l(cold[5],17,y+9,20,y+13,24,y+9)
      p(cold[3],21,y+14);p(brass[5],18,y+7)
      e(indigo[1],26,y-3,4,3);e(cold[5],26,y-4,3,2)
      gem(30,y-11,attack?5:4,attack?8:6)
      glint(34,y-12,cold[5],attack?3:1)
      p(cold[4],38,y-17);p(white,36,y-6)
    })
    poly(cold[5],-5,0,0,3,5,0,7+k,22,k,34,-9+k,22)
    poly(cold[3],0,8,4,13,5+k,21,k,30,-2+k,20)
    l(brass[3],-8+k,22,k,34,7+k,22);gem(k,21,3,7,indigo)
    shell(indigo[1],-11,-9,-6,-12,8,-12,12,-7,7,3,9,7,0,13,-9,7,-7,3)
    poly(cold[3],-8,-6,1,0,9,-6,5,2,0,8,-6,1)
    l(brass[4],-8,3,0,9,8,3)
    gem(0,2,4,5)
    // Porcelain mask with a dark visor.
    e(indigo[1],0,-17,13,12);e(ink,1,-17,10,9)
    both(1,-17,()=>{
      l(cold[3],1,2,7,-1)
      l(cold[5],2,1,6,0);l(white,4,0,4,2)
      if(attack)l(white,2,2,9,-1)
      poly(cold[4],6,-8,12,-4,11,5,15,13,9,11,6,7,8,1)
      l(white,10,-4,9,4,12,10)
      gem(12,4,2,4,brass)
    })
    poly(cold[5],-7,-12,0,-10,7,-12,4,-7,0,-5,-4,-7)
    l(cold[3],-5,-10,0,-8,5,-10)
    // Filigree repeats the shape of a snow crystal under the silver mask.
    both(0,-7,()=>{
      l(indigo[3],5,-3,6,-1,3,2)
      l(cold[4],1,-2,3,-1,5,-2)
      p(brass[5],5,2);p(indigo[4],7,3)
    })
    // Crown, spike and diadem.
    both(0,-25,()=>{
      shell(indigo[1],0,-6,5,-4,9,-12,11,-5,16,-8,12,1,0,5)
      poly(brass[3],1,1,5,-2,10,-9,10,-3,14,-6,11,0,0,4)
      l(brass[5],0,2,5,-1,10,-7)
      gem(8,-4,2,4);l(cold[4],13,-1,17,-4,19,-9)
    })
    gem(0,-31,5,11);gem(0,-23,3,5,brass);glint(-2,-34,cold[5])
  })
}
// Obsidian forge. Hammer fists, split horns, chained bracers and a chest furnace.
function furnaceFist(x,y,f,raised){
  at(x,y,()=>{
    block(0,0,10,12,coal,7)
    for(let i=-1;i<2;i++){
      const yy=raised?-5:6
      block(i*6,yy,3,5,coal,3+i)
      l(hot[3],i*6-2,yy-3,i*6,yy-4,i*6+2,yy-2)
    }
    const y=raised?7:-5
    shell(brass[2],-11,y-4,0,y-2,11,y-4,10,y+2,0,y+5,-10,y+2)
    l(brass[5],-9,y-3,0,y-1,9,y-3)
    l(brass[4],-9,y+1,0,y+4,9,y+1)
    gem(0,y+1,3,4,hot)
    block(-7,raised?0:2,4,5,coal,2)
    if(raised)flame(0,-11,5,10,f)
  })
}
function lavaBoss(f,attack){
  const b=attack?[-3,3][f]:breath[f], wind=attack&&f===0
  both(48,75,d=>{
    const step=attack?0:wave[f]*d*2
    block(13,step,9,10,coal,5);block(15,9+step,10,5,coal,8)
    l(hot[3],7,8+step,12,7+step,14,11+step,21,10+step)
    for(let i=0;i<3;i++)poly(bone[3],11+i*5,9+step,12+i*5,13+step,15+i*5,10+step)
  })
  at(48,50+b,()=>{
    both(0,0,d=>{
      flame(21,-17,8,16+3*d*wave[f],(f+(d<0?0:2))%4)
      block(23,-7,10,12,coal,4)
      shard(24,-10,10,-14,5,coal)
      block(30,1,9,12,coal,9)
      seam(22,-12,25,-8,25,-3,31,0,30,4,34,9)
      const raised=attack&&((wind&&d===1)||(!wind&&d===-1))
      furnaceFist(34,raised?-10:12+d*wave[f]*2,f,raised)
      if(attack)glint(30,-4,flare[4])
    })
    block(0,4,23,22,coal,2)
    both(0,0,()=>{
      block(13,-2,10,8,coal,3)
      l(hot[1],5,4,14,7,21,2)
      seam(11,10,19,8,21,2)
      seam(9,14,13,20,18,21)
      l(brass[2],3,-6,14,-1,24,-8)
      l(brass[4],3,-7,14,-2,24,-9)
      for(let i=0;i<3;i++) {e(brass[2],7+i*5,-5+i%2*2,3,2); e(coal[1],7+i*5,-5+i%2*2,2,1);p(brass[5],6+i*5,-7+i%2*2)}
    })
    both(0,0,()=>{
      // Ember spill runs along the hammered edges of the cuirass.
      l(hot[1],10,4,14,7,14,14,11,18)
      l(coal[4],14,13,19,11,22,7)
      l(coal[3],10,16,16,16,20,13)
      l(hot[3],14,6,17,5,21,2)
      p(hot[4],16,14);p(brass[4],18,4)
    })
    e(ink,0,9,13,14);e(brass[2],0,9,12,13)
    e(ink,0,9,11,12);e(hot[1],0,9,9,10)
    e(flare[2],0,9,8,9);flame(0,13,7,attack?16:12,f)
    e(flare[5],0,10,4,5)
    // Three brass vents rotate with the charge, revealing the molten heart.
    const gate=attack?9:6+breath[f]
    both(0,9,()=>{
      l(brass[4],3,-12,8,-9,10,-6)
      l(hot[2],gate,-4,gate-2,0,gate,5)
      l(brass[1],gate+1,-4,gate-1,0,gate+1,5)
      l(brass[4],gate-1,-3,gate-2,0)
      p(brass[5],gate,-4);p(hot[4],gate-1,4)
      l(hot[1],0,8,5,7,8,4)
      l(brass[3],1,9,6,8,8,6)
    })
    both(0,0,()=>{
      l(brass[3],9,2,12,6,12,11)
      poly(coal[1],7,17,15,14,11,20,5,23)
      l(hot[4],7,17,12,15)
    })
    both(0,0,()=>{
      l(coal[4],6,-22,11,-26,14,-24)
      l(hot[2],14,-1,19,-3,21,-7)
      l(brass[3],17,-7,19,-6,22,-10)
      l(coal[4],28,0,31,3,36,1)
    })
    // Demonic ox mask. Horns curl up from brass sockets on the temples.
    e(ink,0,-15,15,14)
    both(0,0,()=>{
      shell(bone[2],10,-19,21,-25,26,-39,27,-28,23,-20,13,-14)
      poly(brass[4],12,-19,21,-24,25,-35,24,-26,19,-20)
      l(bone[5],15,-21,21,-25,26,-37)
      l(coal[3],16,-22,18,-18);l(coal[3],20,-25,22,-22)
      e(brass[2],13,-18,4,5);gem(14,-19,3,4,hot)
      poly(coal[3],0,-28,9,-26,14,-17,6,-16,3,-11,1,-16)
      l(coal[5],2,-27,9,-25,13,-19);l(hot[2],5,-24,6,-20,10,-20)
      poly(flare[2],2,-15,11,-18,7,-12,3,-12)
      l(flare[5],3,-14,8,-15);p(white,6,-14)
      poly(coal[2],13,-14,10,-6,6,-3,9,-12)
      poly(bone[4],7,-6,9,-12,4,-7)
    })
    poly(coal[3],0,-16,5,-9,0,-7,-5,-9)
    l(brass[3],-4,-9,0,-8,4,-9)
    for(let i=-1;i<=1;i++)r(flare[attack?5:3],3*i-1,-5,2,attack?4:2)
    flame(0,-27,7,15+wave[(f+1)%4],f);gem(0,-23,4,6,hot);glint(-1,-25,flare[5],1)
    if(attack)glint(1,10,milk,4)
    for(let j=0;j<6;j++){const k=(j+f)%4;p(flare[3+j%2],(j%2?-1:1)*(14+j*3),-25-k*4)}
  })
}
// Three stolen souls circle the revenant, passing behind its cloak on the far half.
function ghostBoss(f,attack){
  const b=attack?[-2,2][f]:[0,2,0,-2][f], flutter=wave[f]*3
  const souls=[leaf,cold,hot].map((a,i)=>{
    const t=tau*(f/4+i/3)+.3
    return {a,x:round(37*cos(t)),y:round(16*sin(t))+5,front:sin(t)>0}
  })
  function mote(s){at(s.x,s.y,()=>{
    flame(0,0,5,attack?12:9,f,s.a)
    pearl(0,1,5,s.a);p(white,0,0);glint(-4,-1,s.a[4],1)
  })}
  at(48,45+b,()=>{
    souls.filter(q=>!q.front).forEach(mote)
    for(let j=0;j<3;j++){
      const x=flutter+(j-1)*8,y=40-j*3
      poly(lilac[1],-20+j*10,5,14+j*2,6,20-j*5,22,x,y-4,x-16,y,x-25,y-9,x-21,y-17,x-16,y-10,-12+j*6,18)
      poly(lilac[j+2],-16+j*10,9,16-j*4,9,15-j*5,21,x,y-6,x-14,y-2,x-22,y-9,x-12,y-6,-7+j*6,19)
      l(lilac[4],x-20,y-9,x-14,y-4,x-6,y-5)
    }
    both(0,0,d=>{
      shell(lilac[1],8,-8,23,-8,34,3,26,3,37,19,27,16,28,24,10,18)
      poly(lilac[3],10,-5,21,-6,29,0,23,-1,31,15,19,11)
      l(brass[4],13,-6,21,-7,29,0)
      const y=attack?-6+4*d*(f?1:-1):10+d*wave[f]*3
      at(30,y,()=>{
        e(lilac[1],0,0,7,7);e(lilac[4],0,-1,6,5)
        for(let i=-1;i<2;i++){
          const h=attack?8:5
          shell(lilac[3],3*i-2,-1,3*i-2,1-h,3*i+1,-h-2,3*i+2,-1)
          p(lilac[5],3*i,-h);l(lilac[4],3*i,-h+1,3*i,-4)
        }
        l(brass[4],-5,3,0,5,5,3);e(lilac[5],-4,0,2,2);e(lilac[2],0,-1,2,1)
      })
    })
    e(lilac[1],0,-4,23,24);e(lilac[3],-1,-5,22,22);e(lilac[4],-3,-8,20,19)
    e(lilac[5],-8,-13,10,9)
    e(lilac[3],3,-6,18,16);e(ink,3,-6,17,14)
    both(3,-5,()=>{
      e(lilac[1],7,-1,5,6)
      e(cold[3],7,-1,3,4);e(cold[5],7,-2,2,3)
      if(attack)glint(7,-1,cold[5],6)
    })
    if(attack){e(lilac[2],3,3,5,5);e(lilac[5],3,3,3,4)}
    else l(lilac[4],-1,2,3,4,7,2)
    both(0,0,()=>{
      poly(lilac[2],1,13,18,5,25,0,19,15,9,24,0,21)
      l(brass[3],1,14,15,8,24,2);l(brass[5],6,11,15,7)
      for(let j=0;j<3;j++)p(lilac[4],8+j*4,14-j*2)
      l(brass[2],0,21,10,23,19,14)
    })
    gem(0,17,6,8,brass);gem(0,17,3,5,lilac)
    // Follow the fold of the collar with graduated violet damask.
    both(0,0,()=>{
      l(lilac[1],8,12,11,15,16,12,14,11)
      l(lilac[3],9,11,12,13,16,11,16,9,15,10)
      l(brass[3],11,16,14,14,17,15,15,18)
      p(brass[5],13,15);p(lilac[5],18,10)
      l(lilac[3],18,5,21,1,23,-5,22,-10)
      p(lilac[5],19,-9)
    })
    l(lilac[4],-16,2,-18,-2,-18,-6,-15,-10)
    l(lilac[5],-15,-10,-14,-13,-12,-14)
    // Antique imperial crown; emerald, frost and ember stones match the soul flames.
    shell(brass[2],-17,-19,-20,-31,-10,-25,-10,-36,-4,-28,1,-39,7,-28,14,-35,13,-25,21,-29,17,-17,0,-15)
    poly(brass[4],-16,-20,-18,-28,-9,-23,-9,-32,-4,-25,1,-36,6,-25,12,-32,12,-23,19,-27,16,-20)
    l(brass[5],-17,-19,0,-18,16,-19)
    for(const [x,y,a] of [[-11,-23,leaf],[1,-26,cold],[13,-23,hot]])gem(x,y,4,5,a)
    l(brass[1],-16,-20,-10,-19,-3,-19,1,-20,8,-19,14,-20,17,-22)
    l(brass[5],-14,-21,-11,-20,-5,-20);l(brass[3],3,-20,10,-20)
    for(const i of [-6,7]){p(brass[5],i,-21);p(brass[2],i,-22);p(brass[3],i,-23)}
    glint(1,-37,brass[5]);glint(-18,-30,brass[4],1)
    souls.filter(q=>q.front).forEach(mote)
  })
}
function paint(size,fn){cell=box(size);fn();outline();return cell}
const bosses=[mossBoss,iceBoss,lavaBoss,ghostBoss]
// Moss district. Bells of jelly, a porcelain mushroom, reed sentries and a thorn witch.
const sap=pal('082516 0b421d 135e25 288331 50a631 87d73a b9f059 e7ffab')
function jelly(f,little,lava){
  const w=little?[8,7,6,7][f]:[13,12,11,12][f]
  const h=little?[5,6,7,6][f]:[8,10,11,10][f]
  const a=lava?hot:sap,b=little?1:2,y=little?[12,11,lava?9:10,10][f]:[20,18,15,17][f]
  at(little?10:16,y,()=>{
    if(!lava){
      const v=round(h*.4),top=-h-2,d=round(w*.55)
      // A single droplet compresses into a thin translucent skirt upon landing.
      e(a[0],0,v-1,w,2)
      e(a[2],0,v-1,w-1,1)
      e(a[1],0,-2,w-1,h-1)
      r(a[1],1-w,-2,2*w-1,v+3);r(a[0],1-d,v+2,2*d-1,1)
      e(a[2],-1,-2,w-2,h-1)
      r(a[2],2-w,-2,2*w-3,v+3);r(a[1],-d,v+1,d*2,1)
      e(a[3],-2,-4,w-3,h-3)
      e(a[4],-3,-4,w-5,h-3)
      e(a[2],2,-1,d+1,v+1);e(a[1],3,0,d,v)
      poly(a[1],d,0,w-2,-2,w-1,v-1,1,v)
      l(a[5],1-w,v-1,-w+2,round(-h*.55),-d,top+1,-2,top,2,top,d,top+1,w-3,-round(h*.57))
      l(a[6],-d,top+1,-2,top,1,top);l(a[7],2,top,d-1,top+1)
      const hx=-round(w*.38),hy=top+3
      if(!little){
        poly(0x88db75,hx-3,hy+2,hx,hy-1,hx+3,hy-1,hx+1,hy+2,hx-1,hy+3)
        l(0xc6ffe2,hx-2,hy+1,hx,hy-1,hx+2,hy-1)
        p(white,hx,hy);p(white,hx-1,hy+1)
        p(0xcafaa0,hx-4,hy+4)
        l(a[4],1-w,v-3,3-w,v-2,6-w,v-2)
        p(a[6],-w+3,v-2);p(a[5],-w+5,v-2)
        l(a[3],w-1,v-1,w-2,-3,w-3,-5)
        l(a[2],1-w,v-3,2-w,v-2)
      }else{p(white,hx,hy-1);p(a[7],hx-1,hy)}
      l(a[3],-w+1,v,-w+4,v+1,d,v+1,w-1,v-1)
      if(!little){
        l(a[4],-w+2,v,-d,v+1,-2,v+1,2,v+2,d,v+1,w-2,v)
        l(a[5],-w+2,v,-d,v+1,-3,v+1);l(a[5],3,v+2,d,v+1)
        p(a[7],-6,v+1);p(a[4],2-w,v-1)
      }
      l(a[6],2-w,v,4-w,v+1);p(a[7],-w+2,v-1)
      p(a[5],w-2,v);p(a[6],3,v+1)
    }else{
      e(a[1],0,0,w,round(h*.55));e(a[2],0,-2,w-1,h-1)
      e(a[3],-1,-2,w-2,h-2);e(a[4],-2,-3,w-4,h-3)
      e(a[1],b,0,w-4,h*.55);e(a[2],-b,-2,round(w*.45),round(h*.45))
      e(a[3],-b,-3,round(w*.41),round(h*.4))
      flame(-b,-h+2,b+1,little?2:5,f)
      for(const i of [-1,1]){
        at((w-4)*i,-round(h*.63),()=>{
          shell(coal[2],-3,-1,-2,-3,2,-3,4,0,1,2,-3,1)
          l(coal[5],-2,-2,1,-2,2,-1);p(hot[4],0,-2)
          l(coal[1],-2,0,1,1,3,0);p(coal[4],-1,-1)
        })
      }
      l(flare[4],-w,0,-w+3,-2,-w+4,0,-w+6,1)
      l(flare[4],1-w,1,0,round(h*.42),w-2,1)
      r(coal[0],1,-2,little?5:7,4)
      if(!little){e(a[3],-10,3,2,1);p(a[5],-11,2);p(a[5],-7,0);p(a[4],-5,1)}
    }
    for(const x of little?[1,4]:[2,7]){
      const cy=little?-1:0
      r(lava?flare[5]:0xffec59,x,-b+cy,b,b*2)
      p(milk,x,-b+cy)
      if(!little)p(lava?hot[4]:0xbdd62c,x+1,2+cy)
    }
  })
}
function cap(f){
  const y=[15,14,13,14][f],s=wave[f]
  const cap=pal('321733 512249 703060 984182 b45ca2 d37ab8 f7abd9 ffd6da')
  at(16,y,()=>{
    for(const d of [-1,1]){
      at(d*5,12-s*d,()=>{
        shell(bark[2],-3,1,-2,-2,1,-3,3,-1,3,1)
        l(bark[4],-2,-1,0,-2,1,-2);p(bone[5],0,-2)
      })
    }
    e(bone[1],0,6,7,7);e(bone[3],0,6,6,6);e(bone[4],-1,5,5,6)
    l(bone[5],-4,6,-4,10,-2,11)
    both(0,7,d=>{
      at(6,s*d,()=>{
        shell(bark[2],0,-1,2,0,3,3,1,4,-1,2)
        l(bone[4],0,0,2,2);p(bone[5],1,2)
      })
    })
    e(cap[0],0,1,13,3)
    for(let i=-10;i<=10;i+=3)l(bone[2],i,3,i*.6,0)
    poly(bone[2],-6,1,-2,2,7,3,5,6,-4,4)
    l(bone[3],-3,4,3,5,5,5)
    for(const x of [0,4]){r(ink,x,5,1,4);p(bark[1],x+1,5)}
    p(bark[4],-2,8);p(bone[5],-3,8);p(bone[3],1,10)
    // Curved gills and separate pearl drops on a violet felt cap.
    at(0,0,()=>{
      shell(cap[1],-14,1,-12,-3,-8,-7,-2+s,-11,4+s,-11,9,-6,13,-2,14,1,14,2,5,1,-4,2,-12,3)
      poly(cap[2],-13,1,-10,-4,-1,-9,5,-9,12,-2,12,1,5,0,-5,1)
      poly(cap[3],-10,0,-7,-6,-1,-10,3,-10,7,-4,9,0,3,-1)
      poly(cap[4],-5,-1,-4,-7,1,-10,4,-9,8,-3,2,-2)
      poly(cap[5],-4,-6,0,-10,3,-10,6,-6,3,-5)
      l(cap[6],-6,-7,-2+s,-10,3+s,-10,6+s,-8)
      l(cap[4],-11,-2,-8,-5,-5,-6)
      l(cap[6],-12,1,-6,0,2,-1,9,0)
      l(cap[3],-12,2,-4,1,5,0,13,1)
      for(const [x,yy,n] of [[-9,-2,1],[-4,-5,1],[1,-7,2],[4,-3,1],[9,-3,1]]){
        e(cap[2],x+s,yy+1,n,n-1)
        e(bone[3],x+s,yy,n,n-1)
        e(bone[4],x+s,yy-1,n,n-1)
        p(milk,x+s,yy-1)
      }
      p(cap[6],-10,-3);p(cap[5],8,-6);p(cap[7],-3,-1)
    })
  })
}

function greenShoot(f){
  const b=hop[f]
  at(10,12+Math.max(b,-2),()=>{
    both(0,0,d=>{
      e(bark[3],d*wave[f]+3,5,2,1)
      shell(leaf[3],0,-5,3,-9+wave[f]*d,8,-9+wave[f]*d,6,-5,1,-4)
      l(leaf[5],1,-6,5,-8+wave[f]*d)
    })
    e(jade[1],0,0,6,5);e(leaf[2],0,0,5,4);e(leaf[3],-1,-1,4,4)
    e(leaf[5],-3,-3,1);e(leaf[0],2,0,3,2)
    r(milk,1,-1,1,3);r(milk,4,-1,1,3)
    l(jade[3],-3,2,0,4,4,3)
    l(leaf[4],-4,0,-3,2,-1,3);p(leaf[5],-3,1)
    l(leaf[2],-4,-6,-4,-7,-6,-8+wave[f])
    l(leaf[4],3,-5,6,-7+wave[f]);p(jade[4],0,3)
  })
}
function thorn(f){
  at(15,17,()=>{
    both(0,0,d=>{
      const s=wave[(f+(d>0?1:0))%4]*2
      const path=[1,8,8,9,11,5,11,-2,8,-8+s,9,-12+s,11,-13+s,12,-10+s]
      for(const [i,j] of [[-1,0],[0,1],[1,0],[0,-1]])at(i,j,()=>l(leaf[1],...path))
      l(leaf[4],...path);l(jade[3],9,8,12,5,12,0)
      poly(leaf[3],11,-2,13,-6,13,-1)
      p(berry[4],12,-10+s)
    })
    const b=wave[f]
    e(jade[1],0,b,8,8);e(leaf[2],0,b,7,6)
    for(let i=-1;i<2;i++)poly(leaf[3+i],i*4-2,b+4,i*4+3,b+4,i*4,b+10-(i+1)%2)
    e(ink,1,b,6,4);l(leaf[4],-6,b,-1,b-5,6,b-1)
    r(flare[4],-2,b,2,3);r(flare[4],4,b,2,3)
    flower(-2,b-8)
    both(0,b,()=>{
      l(jade[4],3,4,5,5,5,7);p(leaf[5],5,5)
      p(berry[4],11,-4);p(berry[3],10,-3)
      l(leaf[3],6,0,7,2,6,4)
    })
    l(leaf[3],-4,b+3,2,b+5,6,b+3)
  })
}
function seed(f){
  at(16,17,()=>{
    both(0,0,d=>{
      shell(jade[2],2,10,8,4,14,3,10,10,2,12)
      l(leaf[4],5,10,12,5)
      shell(leaf[2],2,9,7,-3,11,-8+wave[f]*d,12,1,7,8)
      l(leaf[4],5,7,8,-1,11,-6+wave[f]*d)
      p(leaf[5],12,-10+3*d*wave[f])
    })
    gem(0,wave[f]-2,7,10,jade)
    gem(0,wave[f]-2,4,7,leaf)
    r(milk,-1,wave[f]-5,3,7);r(milk,-3,wave[f]-3,7,3)
    poly(leaf[1],-5,9,-5,5,0,7,5,5,4,10,0,12)
    l(brass[4],-5,5,0,7,5,5)
    both(0,0,()=>{
      l(leaf[3],7,9,11,7,13,4)
      l(jade[1],8,3,11,0,11,-3)
      p(brass[3],7,6);p(brass[5],6,6)
    })
    glint(-6,-9+wave[f],leaf[5],f%2+1);p(leaf[5],6+wave[(f+1)%4],-10)
  })
}
function turret(f){
  at(17,17,()=>{
    for(let j=0;j<8;j++){
      const a=tau*j/8+f*.24,x=round(cos(a)*12),y=round(sin(a)*12)
      block(x,y,3,3,indigo,j)
      dot(x,y,brass[4])
    }
    block(0,1,12,10,stone)
    e(ink,0,0,11);e(brass[2],0,0,10);e(indigo[1],0,0,9)
    for(let i=0;i<8;i++){
      const a=tau*i/8+f*.33
      l(brass[4],cos(a)*7,sin(a)*7,cos(a)*9,sin(a)*9)
    }
    gem(0,0,6,7,berry);e(berry[5],0,0,f+1,2);p(milk,0,-1)
    for(let j=0;j<4;j++){
      const angle=j*Math.PI*.5+f*.33
      const x=round(8*cos(angle)),y=round(8*sin(angle))
      p(berry[4],x,y);p(brass[5],x-1,y)
    }
    l(brass[4],-10,-3,-8,-7,-4,-9);l(brass[3],5,9,8,7,10,3)
  })
}
function stag(f){
  const b=wave[f]
  at(17,20+b,()=>{
    for(let i=0;i<4;i++){
      const dx=(i%2?1:-1)*b*2
      at((i<2?-7:5)+i%2*4+dx,8+(i%2?1:-1)*wave[(f+1)%4],()=>{
        r(bark[2],-2,-4,5,7);r(ink,-2,2,6,2);r(brass[3],-1,0,4,1)
      })
    }
    l(bark[3],-7,-2,-14,-4,-15,-9+2*b)
    e(bark[1],-2,0,12,8);e(bark[3],-3,-1,11,6)
    poly(bark[4],-13,-3,-7,-7,3,-7,-5,-4)
    for(let i=0;i<3;i++)l(brass[2],-9+3*i,-6,-7+3*i,-2,-8+3*i,2)
    shell(bark[2],0,-3,1,-9,5,-12,10,-11,13,-8,15,-1,12,3,5,3)
    poly(bark[4],4,-10,8,-10,10,-6,5,-5)
    shell(ink,5,-5,13,-6,13,-2,7,-1)
    l(flare[4],8,-4,11,-4,9,-3)
    e(bark[1],11,1,5,3);p(bark[4],11,0);p(ink,14,0)
    for(let i=0;i<2;i++)at(i*7,0,()=>{
      shell(bone[3],1,-7,-2,-12,0,-17,1,-13,4,-12,8,-16,5,-9)
      l(bone[5],-1,-13,1,-10,4,-10,7,-14)
      r(brass[3],2,-9,4,2)
    })
    poly(bark[2],-13,-1,-9,1,-3,2,1,4,-4,5,-10,4)
    l(bark[4],-10,-4,-7,-4,-6,-2,-4,-3)
    for(let i=0;i<3;i++){p(bark[5],i*3-10,-3+(i%2));p(bark[4],-8+i*2,1)}
    l(brass[2],-4,-5,-2,0,0,4,4,5);l(brass[4],-3,-5,-1,-1)
    l(bark[3],11,2,14,2);p(bone[5],14,2)
    gem(3,-2,3,4,jade)
  })
}
function boots(f,x,y){
  const s=wave[f]
  for(const d of [-1,1]){
    e(ink,x+d*3+s*d,y+d*wave[(f+1)%4],3,2)
    l(brass[2],x+d*3+s*d-2,y+d*wave[(f+1)%4],x+d*3+s*d+1,y+d*wave[(f+1)%4])
  }
}
function archer(f){
  boots(f,11,24)
  at(11,12+wave[f],()=>{
    for(let i=0;i<3;i++){
      const x=-9+i*2
      l(bark[2],x,0,x+5,9);l(jade[4],x-1,-1,x+1,1)
    }
    r(bone[2],-4,3,9,7);r(ink,-3,4,7,5)
    for(let j=0;j<3;j++)l(bone[4],-3,4+2*j,1,5+2*j,4,4+2*j)
    e(bone[1],0,-3,7,7);e(bone[3],0,-4,6,5);e(bone[5],-1,-5,5,4)
    r(bone[4],-2,-2,8,5)
    for(let x of [-1,4]){e(ink,x,-3,2,2);p(hot[4],x+1,-3)}
    p(ink,2,-1);p(ink,1,2);p(ink,3,2)
    l(bone[2],1,-9,-1,-7,1,-6)
    l(berry[2],-8,5,-4,3,0,4,5,3);l(berry[4],-4,2,0,3,4,2)
    const k=wave[f]*2
    l(bone[3],8,-6,4+k,3,8,11)
    l(brass[3],8,-6,11,-4,13,2,13,5,11,9,8,11)
    l(brass[5],8,-5,10,-4,12,2)
    l(brass[4],3+k,3,14,3);l(cold[5],13,2,15,3,13,4)
    l(bone[4],0,6,4+k,4);r(bone[4],7,4,5,2)
    l(bone[2],-5,-5,-5,-2,-3,0,-4,1)
    l(bone[3],-2,1,-1,2,1,2);p(ink,2,1)
    p(brass[4],-4,3);l(berry[2],-5,2,-7,6,-9,7)
    l(bone[1],-3,7,0,8,3,7);p(bone[5],-1,7)
    p(jade[4],11,2);p(brass[5],12,4)
  })
}
function grenadier(f){
  boots(f,11,22)
  at(11,12+wave[f],()=>{
    block(-4,3,5,6,bark,3)
    r(brass[3],-9,0,6,2);r(brass[2],-9,6,7,2)
    poly(coal[3],-4,2,5,1,7,8,0,10,-4,8)
    l(brass[4],-3,7,3,6,6,4)
    both(0,-2,d=>{shell(leaf[2],3,-1,10,-5,8,0,4,2);l(leaf[4],5,0,9,-4)})
    e(leaf[2],0,-2,6,5);e(leaf[3],0,-3,5,4)
    l(leaf[4],-4,-3,-4,-1,-3,0,-1,0)
    r(ink,-2,-3,8,3);p(milk,-1,-2);p(milk,4,-2)
    poly(leaf[4],2,-2,6,0,2,1)
    l(ink,-1,2,4,2);p(white,0,1);p(white,3,1)
    poly(berry[2],-6,-4,-3,-8,3,-8,6,-5,-1,-5)
    l(berry[4],-5,-5,-2,-8,2,-8);l(brass[4],-3,-5,3,-5);r(bone[5],2,-7,2,2)
    at(8,4+wave[(f+1)%4],()=>{
      pearl(0,0,5,indigo);r(brass[3],-1,-5,3,2)
      l(bark[4],0,-6,2,-8)
      glint(2,-8,flare[4],1+f%2)
      l(hot[3],-2,1,2,1);l(indigo[2],-2,3,1,3,3,1)
      l(brass[4],-2,-3,1,-4,2,-3);p(white,-2,-2)
    })
    l(bark[1],-8,2,-8,4,-6,6)
    l(berry[3],-5,3,-4,5,-2,7,1,8)
    l(brass[3],-6,8,-4,7,0,7);p(brass[5],-3,7)
    p(bone[5],-2,0);p(leaf[5],3,-4)

  })
}
function beetle(f){
  const b=wave[f]
  at(13,14+b,()=>{
    both(0,0,d=>{
      for(let i=-1;i<=1;i++)l(brass[3],5,2+i*3,9+i+b*d,2+i*4,10+i,5+i*4)
    })
    e(ink,0,1,9,8);e(berry[1],-1,0,8,7);e(berry[3],-2,-2,7,5)
    e(berry[2],-4,1,4,3);l(brass[3],-8,-1,-5,2,0,3);p(milk,-6,-3)
    e(hot[4],-4,-4,3,1);p(milk,-5,-4)
    l(ink,-1,-7,1,-4,2,0,0,6);l(brass[4],-1,-6,1,-3,2,0)
    e(ink,5,2,5,4);r(flare[5],4,1,2,3);r(flare[5],8,1,1,3)
    l(ink,8,3,10,3,11,1)
    l(brass[3],-3,-6,-3,-9,-6,-11)
    glint(-6,-10,flare[4],1+f%2);p(hot[4],-8+wave[(f+1)%4],-9);p(white,-6,-10)
    l(berry[2],-8,0,-7,3,-4,5,-1,6)
    l(berry[4],-7,-3,-6,-5,-3,-6)
    l(brass[2],3,-5,6,-3,6,-2);p(brass[5],5,-3)
    p(milk,2,-4);p(berry[4],-4,3)
  })
}
// Frost and cinder courts.
function bat(f){
  const b=wave[f],flap=[-6,-10,-5,2][f]
  at(11,12+b,()=>{
    both(0,0,()=>{
      shell(indigo[2],2,-1,6,flap+1,11,flap-1,10,flap+5,8,flap+4,7,flap+7,4,flap+5,3,4)
      poly(cold[3],3,0,6,flap+1,10,flap,8,flap+2,6,flap+2,5,flap+5)
      l(cold[5],3,0,6,flap+1,10,flap);p(cold[3],9,flap+2)
      poly(cold[3],2,0,4,-5,0,-3)
      l(indigo[3],5,flap+2,6,flap+4,7,flap+5)
      l(cold[4],7,flap+2,9,flap+3)
      p(cold[5],4,-4)
    })
    e(indigo[1],0,1,4,4);r(ink,-3,-1,7,3)
    p(cold[5],-1,0);p(cold[5],2,0);l(cold[4],-2,2,0,3,2,2)
    gem(0,4,2,3,cold);p(white,1,3)
  })
}
function glacier(f){
  const b=wave[f]
  both(21,30,d=>block(6,3+d*b,6,4,indigo,8))
  at(21,21+b,()=>{
    both(0,0,d=>{
      shard(9,-3,6,-11+d*b,4,cold)
      block(11,-1,6,7,indigo)
      block(14,6+d*b*2,5,6,cold)
      l(cold[5],10,5+2*d*b,14,7+2*d*b,18,6+2*d*b)
      l(indigo[1],13,9+2*d*b,13,12+2*d*b)
    })
    block(0,2,10,9,indigo,8)
    both(0,0,()=>{
      poly(cold[2],1,2,10,-4,8,4,2,9);l(cold[5],1,2,8,-3)
      shard(6,-7,2,-10,3,cold)
    })
    gem(0,5,4,6,cold);glint(wave[(f+1)%4],4+b,cold[5],1)
    block(0,-7,8,6,cold)
    r(ink,-6,-9,14,5)
    l(cold[5],-5,-8,-1,-6);l(cold[5],3,-6,6,-8)
    both(0,0,d=>{
      l(cold[3],9,-5,12,-7,14,-5)
      l(indigo[1],11,6+2*d*b,14,8+2*d*b,17,7+2*d*b)
      p(cold[5],15,5+2*d*b);p(indigo[5],11,-4)
      l(indigo[3],1,10,3,12,5,11)
    })
    shard(0,-10,2,-9,4,cold)
  })
}
function mage(f,fire){
  const a=fire?berry:cold,b=wave[f],k=wave[(f+1)%4]
  at(13,13+b,()=>{
    shell(a[1],-5,-2,5,-2,6,4,9,11,4,10,1,12,-3,10,-11,11,-7,6)
    poly(a[3],-4,-1,3,2,1,7,-9,10,-5,5)
    l(brass[4],-8,10,-3,8,1,10,5,9)
    l(a[4],-4,1,-6,6,-9,8)
    if(fire){
      shell(berry[2],-8,-3,-3,-11,2,-7,7,-11,8,-1,4,2,-7,1)
      l(berry[4],-7,-3,-3,-10,0,-7)
      l(brass[3],-4,-9,1,-5,6,-9)
      flame(1,-7,2,4,f)
    }else{
      shell(indigo[2],-9,-3,-8,-9,-4,-7,1,-11,7,-6,8,-2,4,2,-3,1)
      l(cold[4],-8,-4,-8,-8,-5,-6,1,-10,6,-6)
      shard(-4,-4,-5,-7,2)
      shard(0,-5,2,-6,3)
    }
    e(ink,1,-2,6,4)
    l(a[4],-6,-1,-1,-6,6,-4)
    for(let x of [0,5])r(fire?flare[5]:cold[5],x,-2,1,3)
    gem(-2,3,2,3,brass)
    l(a[2],-5,1,-4,5,-6,7)
    l(a[4],-5,2,-4,3,-6,5)
    l(brass[2],-4,4,-2,6,1,6,3,4)
    p(brass[5],1,7);p(a[5],-7,7);p(a[4],3,8)
    l(a[3],4,4,10,2);r(bone[3],8,1,3,3)
    if(fire)flame(10,-1+k,3,6,f)
    else{l(brass[2],9,-2+k,9,10+k);l(brass[4],10,-2+k,10,9+k);gem(10,-5+k,3,5)}
  })
}
function fireLizard(f){
  const b=wave[f],k=wave[(f+1)%4]
  at(16,20+b,()=>{
    l(hot[2],-1,1,-10,1,-13,-1,-14,-5+k)
    l(hot[3],-1,2,-10,2,-13,0,-14,-4+k)
    flame(-13,-6+k,2,6,f)
    for(let i=0;i<4;i++){
      const x=(i%2?6:-5)+b*(i<2?2:-2), y=i<2?7:5
      l(hot[2],x,1,x-2,y-2,x+2,y);l(hot[4],x-1,y-1,x+3,y)
    }
    for(let i=0;i<4;i++)flame(-5+i*4,-2,2,6+wave[(f+i)%4]*2,(f+i)%4)
    e(coal[1],0,1,10,5);e(hot[2],0,0,9,4)
    l(brass[4],-8,0,-5,1,-3,-1,0,1,3,-1,6,1)
    shell(hot[2],3,2,4,-7,2,-10,9,-7,14,-5,16,-1,14,3,8,4)
    poly(hot[3],4,-8,10,-6,14,-3,7,-3)
    l(coal[0],6,-5,10,-3,12,-4)
    r(milk,9,-4,2,2);l(ink,9,1,14,1);p(bone[4],11,2)
    l(hot[4],7,3,12,3,15,1)
    l(coal[2],-7,2,-5,3,-3,2,0,3,3,2)
    l(hot[3],-7,-2,-5,-1,-3,-2,0,-1,2,-2)
    p(flare[4],-4,-3);p(flare[5],13,-3)
    l(coal[2],6,0,8,1,10,1);p(bone[5],13,2)
  })
}
function spirit(f,fire){
  const b=wave[f],a=fire?flare:lilac
  at(13,13+b,()=>{
    if(fire){
      flame(0,2,9,13,f)
      e(hot[3],0,3,8,6);e(flare[4],1,3,6,5)
      flame(-1,5,5,11,(f+2)%4)
      r(hot[0],0,1,2,4);r(hot[0],5,1,2,4)
      l(hot[4],-6,0,-4,-2,-3,-5+b);p(milk,-3,0)
      l(hot[2],-7,5,-5,7,-2,8,1,8)
      p(white,-1,6);p(hot[4],5,-4-b)
      l(hot[4],-10,b,-11,b-2);p(hot[5],8,-8+b);p(flare[4],-7,-9+wave[(f+1)%4]*2)
    }else{
      shell(a[2],-5,-4,6,-3,8,3,4,8,-2,11,-10,9,-11,4,-7,6,-4,3)
      poly(a[4],-11,6,-5,7,-2,4,0,2,3,6,-2,9,-7,9)
      e(a[3],1,-2,8,8);e(a[4],0,-3,7,6);e(a[5],-3,-6,2,1)
      e(ink,3,-2,5,4);r(milk,2,-3,1,3);r(milk,6,-3,1,3)
      glint(-9,-3+b,a[4],1);p(a[4],-11,-1+wave[(f+1)%4]*2)
      l(a[5],-5,-4,-4,-6,-2,-7)
      l(a[2],-5,3,-3,5,0,5,4,3)
      l(a[5],-6,8,-4,8,-1,6);p(brass[4],-2,4);p(brass[5],-1,4)
      p(a[2],-7,7);p(cold[5],-8,7)
    }
  })
}
// Support enemies keep recognizable profiles even behind the engine's healing / horn / eye icon.
function healer(f){
  const b=wave[f]
  at(15,15+b,()=>{
    both(0,0,()=>{
      shell(jade[3],0,-2,10,0,14,7,9,5,8,10,0,12)
      l(jade[5],4,0,10,1,13,6)
      l(brass[4],2,12,7,9,8,5,13,7)
    })
    e(jade[1],0,-4,9,9);e(jade[4],-1,-5,8,8)
    e(ink,1,-4,7,5)
    r(leaf[5],-2,-6,2,4);r(leaf[5],4,-6,2,4)
    r(bone[5],-6,-11,13,3)
    gem(0,-10,3,4,brass)
    poly(jade[1],-5,4,0,7,5,4,4,12,0,13,-4,12)
    l(brass[4],-4,11,0,12,4,11)
    both(0,0,()=>{
      l(jade[2],4,3,6,6,7,7)
      l(jade[4],6,2,9,3,10,5)
      p(brass[5],7,6);p(jade[5],5,6)
      l(jade[3],3,6,3,9,1,11)
    })
    gem(0,8,2,3,brass)
    at(11,-3+wave[(f+1)%4],()=>{
      l(brass[3],0,-1,0,12)
      gem(0,-2,4,5,leaf)
      glint(0,-2,white,2)
    })
  })
}
function horn(f){
  const b=wave[f]
  boots(f,13,27)
  at(14,15+b,()=>{
    shell(berry[2],-6,-7,-2,1,5,9,-3,7,-12,10,-9,3)
    l(berry[4],-7,-2,-9,6,-12,9)
    block(-1,5,6,5,indigo)
    r(brass[2],-6,6,12,2);gem(0,7,2,3,brass)
    e(indigo[1],-1,-5,8,8)
    poly(indigo[3],-9,-5,-6,-10,-2,-12,5,-10,6,-5)
    l(indigo[5],-7,-7,-4,-10,0,-11);l(brass[2],3,-9,4,-6);p(milk,4,-6)
    l(brass[4],-9,-5,6,-5)
    poly(berry[3],-3,-11,-5,-13,-11,-12,-13,-8,-9,-10)
    r(ink,-4,-4,10,4);p(milk,-2,-3);p(milk,4,-3)
    l(indigo[2],-8,-6,-5,-7,-2,-7,1,-6)
    l(indigo[4],-6,-8,-3,-9,1,-9)
    l(brass[3],-5,0,-1,2,2,0)
    p(brass[5],-4,1);p(indigo[5],-5,-9)
    l(berry[3],-6,3,-9,8,-7,7)
    at(4,0,()=>{
      const k=wave[(f+1)%4]
      shell(brass[3],0,0,5,-1,10,-6+k,11,4+k,6,2,0,2)
      e(brass[5],10,-1+k,2,6);e(bark[1],10,-1+k,1,4)
      l(brass[5],0,0,5,0,8,-3+k)
    })
    r(bone[3],6,2,3,2)
  })
}
function seer(f){
  const b=wave[f]
  at(16,16+b,()=>{
    both(0,0,d=>{
      const k=b*d
      shell(lilac[2],6,-4,14,-8+k,11,-1,14,4+k,9,3,7,8)
      l(brass[4],7,-3,13,-7+k,10,-1)
      p(lilac[5],13,3+k)
    })
    gem(0,0,11,13,brass);gem(0,0,9,11,lilac)
    e(ink,0,0,10,7);e(lilac[5],0,0,8,5)
    e(lilac[3],b,0,5,5);e(lilac[1],b,0,2,4)
    e(white,b-2,-2,1);glint(6,6,lilac[5],1);glint(1,-10+wave[(f+1)%4],brass[5],1)
    l(brass[5],-8,-4,-3,-7,3,-7,8,-4)
    both(0,0,()=>{
      l(lilac[3],10,0,12,2,11,2)
      l(lilac[4],7,5,5,7,1,9)
      l(brass[3],2,10,4,8)
      p(brass[5],4,8);p(lilac[5],9,-2)
    })
    p(lilac[5],b+2,2)
  })
}
const creatures={
  slime:f=>jelly(f,false,false),slimelet:f=>jelly(f,true,false),sporecap:cap,
  sprout:greenShoot,vine:thorn,mosscore:seed,
  turret,charger:stag,archer,grenadier,bomber:beetle,icebat:bat,
  frostgolem:glacier,icemage:f=>mage(f,false),wisp:f=>spirit(f,false),
  magmaslime:f=>jelly(f,false,true),magmalet:f=>jelly(f,true,true),firewisp:f=>spirit(f,true),
  salamander:fireLizard,cultist:f=>mage(f,true),priest:healer,hornblower:horn,sentinel:seer
}
require('./moon_monsters_runner.cjs')({art,manifest,box,paint,bosses,creatures})
