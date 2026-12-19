'use strict'
;(()=>{
 const cfg={"file":"art/moon/b-atlas.png?v=202612190126","unitsPerPixel":0.0533515731874145,"size":[2060,763],"characters":[{"clip":[103,0,620,763],"foot":[445,746]},{"clip":[737,0,580,763],"foot":[1041,746]},{"clip":[1392,0,528,763],"foot":[1667,746]}]},atlas=new Image(),sprites=cfg.characters
 const colors=[['#ff553e','#ffb342','#fff2b1'],['#bb8eff','#8bd4ff','#fff8a5'],['#5cefb2','#ddf998','#fff5ca']]
 const themes=['flame','star','leaf']
 // 後腳與前腳的切線順著裙邊，保留衣襬、燈籠和所有頭部原畫。
 const legs=[
   [[317,651,346,646,355,618,390,623,427,638,441,641,441,749,317,749],[450,640,542,640,569,682,569,750,450,750]],
   [[920,678,947,653,987,644,1006,618,1045,618,1045,752,920,752],[1046,620,1123,617,1141,655,1160,676,1160,752,1046,752]],
   [[1546,671,1594,651,1600,640,1663,649,1663,750,1546,750],[1665,649,1706,648,1745,647,1785,701,1785,750,1665,750]]
 ]
 // 原圖中不透明度超過一半的直立輪廓高度。各款等比縮放，腳底仍在原世界座標。
 const fieldScale=[731,732,717].map(h=>54/(h*cfg.unitsPerPixel))
 const memo=new Map()
 const scallop=(ctx,p)=>{ctx.moveTo(p[0],p[1]);for(let q=2;q<p.length;q+=2)ctx.lineTo(p[q],p[q+1]);ctx.closePath()}
 function renderFrame(id,walking,idx,hurt){
   const key=[id,+walking,idx,+hurt].join('.')
   if(memo.has(key))return memo.get(key)
   const canvas=document.createElement('canvas');canvas.width=canvas.height=240
   const ctx=canvas.getContext('2d')
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
   const {clip:[sx,sy,sw,sh],foot:[x,y]}=sprites[id],k=cfg.unitsPerPixel
   ctx.scale(5,5);ctx.translate(24,44)
   const t=idx*Math.PI/4,step=walking?Math.sin(t):0
   const rise=hurt?1.3:walking?-1.4*Math.cos(t)**2:.45*Math.sin(t)
   const tilt=hurt?-.11:walking?.035:0
   function sheet(){ctx.drawImage(atlas,sx,sy,sw,sh,sx,sy,sw,sh)}
   // 關節以膝蓋為支點。支撐腳踩地，另一腳屈膝前送，裙下深色補足屈膝時的遮擋。
   for(const i of [1,0]){
     const sign=i?1:-1,arc=step*sign,lift=walking?Math.max(0,Math.cos(t)*sign):0
     const knee=(i?3.4:-3.1),dy=-2.3*lift
     ctx.save()
     ctx.fillStyle=['#411c33','#6b355d','#502235'][id]
     ctx.beginPath();ctx.moveTo(knee-1.7,-8+rise);ctx.lineTo(knee+1.75,-8+rise)
     ctx.lineTo(knee+1.45+arc*.9,-3.6+dy);ctx.lineTo(knee-1.5+arc*.9,-3.6+dy);ctx.fill()
     ctx.translate(knee+arc*1.45,-5.7+dy)
     ctx.rotate(-arc*.29+lift*.12)
     ctx.translate(-knee,5.7);ctx.scale(k,k);ctx.translate(-x,-y)
     ctx.beginPath();scallop(ctx,legs[id][i]);ctx.clip();sheet();ctx.restore()
   }
   ctx.save();ctx.translate(hurt?-1:0,-8+rise);ctx.rotate(tilt);ctx.translate(0,8)
   ctx.scale(k,k);ctx.translate(-x,-y)
   ctx.beginPath();ctx.rect(sx,sy,sw,sh);for(const leg of legs[id])scallop(ctx,leg)
   ctx.clip('evenodd');sheet();ctx.restore()
   memo.set(key,canvas)
   return canvas
 }
 const keys=['foxfire','stardust','lily']
 // 各玩家獨立計步及受傷，只有已繪好的動畫格共用。隊友離線時可釋放狀態。
 const actors=new WeakMap()
 function motion(p){
   let state=actors.get(p)
   if(!state){state={run:null,hitTime:-1,clock:0,dist:0};actors.set(p,state)}
   return state
 }
 const moon=window.MoonSkins={
  ready:false,
  index:skin=>keys.indexOf(skin),
  has:skin=>keys.includes(skin),
  hit(p,run){
    if(this.has(p.skin)&&run){const m=motion(p);m.hitTime=run.t;m.run=run}
  },
  portrait(ctx,skin,x,y,width,height){
    const id=this.index(skin)
    if(!this.ready||id<0)return false
    const {clip:[sx,sy,sw,sh]}=sprites[id],k=Math.min(width/sw,height/sh)
    ctx.save()
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
    ctx.drawImage(atlas,sx,sy,sw,sh,x+(width-sw*k)/2,y+(height-sh*k)/2,sw*k,sh*k)
    ctx.restore();return true
  },
  fx(skin,kind,x,y,emit){
    const id=this.index(skin);if(id<0)return
    const c=colors[id],sh=themes[id]
    if(kind==='skill')return // 由 spells.draw 根據技能剩餘時間繪製
    const n=kind==='clear'?11:3
    for(let i=0;i<n;i++){
      const theta=i*Math.PI*2/n+Math.random()*.2,r=kind==='clear'?60:32
      emit({x,y:y+3,vx:Math.cos(theta)*r,vy:Math.sin(theta)*r-18,life:kind==='roll'?.34:.68,c:c[i%3],s:kind==='roll'?3:5+Math.random()*2,sh,rot:theta})
    }
  },
  draw(ctx,p,run,bloom,low){
    const id=this.index(p.skin)
    if(!this.ready||!run||id<0)return false
    const m=motion(p),t=run.t||0,dt=Math.max(0,Math.min(.08,t-m.clock))
    m.clock=t
    const hurt=run===m.run&&t>=m.hitTime&&t-m.hitTime<.19,walk=!!(p.mx||p.my)&&!hurt&&!(p.frozenT>0||p.grabId)
    if(walk)m.dist+=Math.min(1,Math.hypot(p.mx,p.my))*dt
    const i=Math.floor((walk?m.dist*18:t*4))%8
    return this.paint(ctx,p,id,walk,i,hurt,bloom,low,fieldScale[id])
  },
  hub(ctx,hub,skin,bloom,low){
    const id=this.index(skin);if(!this.ready||id<0)return false
    const i=Math.floor(performance.now()*(hub.moving?.018:.004))%8
    return this.paint(ctx,hub,id,hub.moving,i,false,bloom,low,fieldScale[id])
  },
  paint(ctx,p,id,walk,i,hurt,bloom,low,size=1){
    ctx.save()
    try {
      ctx.translate(p.x,p.y+14)
      if(p.rollT>0){
       // 三種翻滾各有專屬的護符和粒子環，方向跟隨角色位移。
       const a=(1-(p.rollT%.24)/.24)*Math.PI*2, C=colors[id]
       ctx.translate(0,-13-Math.abs(Math.sin(a*.5))*4);ctx.rotate(Math.atan2(p.ry,p.rx))
       ctx.lineWidth=2
       for(let n=0;n<3;n++){
         const phase=a+n*2.094
         ctx.strokeStyle=C[n];ctx.beginPath();ctx.arc(0,0,11+n,phase,phase+1.65);ctx.stroke()
         ctx.fillStyle=C[(n+1)%3];ctx.fillRect(Math.cos(phase)*13-1,Math.sin(phase)*13-1,3,3)
       }
       ctx.fillStyle=['#a71c37','#452190','#14503e'][id];ctx.beginPath();ctx.arc(0,0,10,0,Math.PI*2);ctx.fill()
       ctx.fillStyle=C[2];ctx.rotate(a)
       const motif=[['..#.#..','.#####.','.##.##.','..###..','...#...'],['...#...','..###..','#######','..###..','.#...#.'],['...##..','..####.','..#.##.','.####..','.#.....']][id]
       motif.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='#')ctx.fillRect(2*x-7,2*y-5,2,2)}))
       return true
      }
      ctx.scale(p.face<0?-size:size,size)
      if(bloom&&!low){
        const c=['255,119,65','168,132,255','87,245,194'][id],a=ctx.createRadialGradient(0,-16,2,0,-16,27)
        a.addColorStop(0,'rgba('+c+','+Math.min(.39,bloom*.24)+')');a.addColorStop(1,'rgba('+c+',0)')
        ctx.fillStyle=a;ctx.fillRect(-28,-44,56,56)
      }
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=low?'medium':'high'
      ctx.drawImage(renderFrame(id,walk,hurt?0:i,hurt),-24,-44,48,48)
      return true
    }finally{ctx.restore()}
  }
 }
 atlas.src=cfg.file
 moon.loaded=atlas.decode().then(()=>{
   if(atlas.width!==cfg.size[0]||atlas.height!==cfg.size[1])throw Error('圖集版本不符')
   for(let i=0;i<3;i++)renderFrame(i,false,0,false)
   moon.ready=true
 }).catch(()=>{moon.ready=false})
})()

// 第四版角色專屬演出。時間完全取自技能剩餘秒數，不寫入遊戲狀態。
;(()=>{
 const moon=window.MoonSkins
 const names=['九尾燈祭','月弧星儀','鈴蘭花潮']
 const tones=['#ffbd82','#ceb5ff','#a2f4c1']
 const P=Math.PI,T=P*2,cos=Math.cos,sin=Math.sin,round=Math.round
 const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=sat(x),x*x*(3-2*x))
 const ease=x=>1-(1-sat(x))**3
 const sheet=document.createElement('canvas');sheet.width=320;sheet.height=240
 const pen=sheet.getContext('2d')
 const cache=new Map(),lights=new Map()
 const palettes=[
  ['#62132d','#db2540','#fe582d','#ffa12d','#ffe170','#fffbd1','#ff9c9d'],
  ['#291455','#663ade','#9c61ff','#db99ff','#85faff','#fdf6ff','#ffda64'],
  ['#0b393c','#008368','#25d595','#9fee56','#ffdf69','#ffffed','#aefbe6']
 ]
 // 用手繪色碼定義小圖，旋轉與位移只作用在特效。
 function sprite(name,lines,colors){
  const cv=document.createElement('canvas');cv.width=Math.max(...lines.map(s=>s.length));cv.height=lines.length
  const c=cv.getContext('2d')
  lines.forEach((row,y)=>{for(let x=0;x<row.length;x++){
    const n=row[x]
    if(n==='.')continue
    if(!colors[n])throw Error('特效色碼 '+name+'/'+n)
    c.fillStyle=colors[n];c.fillRect(x,y,1,1)
  }})
  cache.set(name,cv)
 }
 const gold=['#641d31','#b93429','#fc6430','#ffa628','#ffe27c','#ffffcd','#fff1a2']
 sprite('lantern',[
 '.....3.....','...04440...','..0101010..','.022332220.','01232223210','01233433210','01234543210','01245554210','01234543210','01233433210','.011222110.','..0033300..','...04440...','.....3.....','....232....','....212....','.....1.....'
 ],gold)
 sprite('fox',[
 '0.............0','02...........20','042..00000..240','054215555512450','.2545554555452.','.0455542455540.','.0545552555450.','..25155555152..','..05400500450..','...054555450...','....0541450....','.....05550.....','......000......'
 ],gold)
 sprite('maple',['...2...','1.232.1','.23332.','1234321','..232..','.1.2.1.','...1...'],gold)
 sprite('star',['.....5.....','.....4.....','....464....','....454....','..4455544..','54465556445','..4455544..','....454....','....464....','.....4.....','.....5.....'],palettes[1])
 sprite('crystal',['...5...','..454..','..542..','.45532.','4554332','.43532.','..342..','..242..','...4...'],palettes[1])
 sprite('moon',[
 '......4444....','....45556.....','...4556.......','..4556........','.4556.........','.456..........','4556..........','4556..........','4556..........','.456........45','.4556......45.','..4556666655..','...44555554...','.....4444.....'
 ],['#240d50','#5e38cd','#a87fff','#d1bcff','#ffbe53','#fffacb','#ffe388'])
 sprite('bell',[
 '....01.....','...0131....','..112221...','..1566661..','.165555561.','.655556656.','.655565556.','.665666556.','65566656656','65.66566.56','6...656...6','....4.4....'
 ],['#175445','#258456','#67e38e','#d8fe88','#ffcd4c','#fffde4','#baf8ed'])
 sprite('wing',[
 '55.........55','535.......535','5235.....5325','62325.3.52326','.61230303216.','..621501126..','...2511152...','..635101536..','..25..0..52..','..6.......6..'
 ],palettes[2])
 sprite('leaf',['......3','....335','..33331','.332211','232211.','3111...','1......'],palettes[2])
 sprite('dew',['..5..','..6..','.565.','65566','65626','.626.','..1..'],palettes[2])
 sprite('petal',['..555..','.555555.','6555556','6655566','.66566.','.36663.','..363..','...2...'],palettes[2])
 sprite('core',['..111..','.14441.','1455541','1454541','1444441','.13331.','..111..'],palettes[2])
 function stamp(key,x,y,s=1,a=1,rot=0,flip=1){
  const img=cache.get(key)
  if(a<=.012||s<.08)return
  pen.save();pen.globalAlpha=sat(a);pen.translate(round(x),round(y))
  if(rot)pen.rotate(rot)
  pen.scale(s*flip,s)
  pen.drawImage(img,-Math.floor(img.width/2),-Math.floor(img.height/2));pen.restore()
 }
 function pixel(x,y,width,col,a=1){
   if(a<=0||width<=0)return
   pen.globalAlpha=sat(a);pen.fillStyle=col
   const w=Math.max(1,round(width))
   pen.fillRect(round(x)-Math.floor(w/2),round(y)-Math.floor(w/2),w,w)
 }
 function twinkle(x,y,r,c,a){
  if(r<.8||a<.02)return
  pen.globalAlpha=sat(a);pen.fillStyle=c
  x=round(x);y=round(y);r=round(r)
  pen.fillRect(x-r,y,r*2+1,1);pen.fillRect(x,y-r,1,r*2+1)
  if(r>=3)pixel(x,y,3,c,a*.7)
  pixel(x,y,1,'#fffceb',a)
 }
 let bloom=0,low=false,quiet=false,particles=2
 function glow(x,y,r,col,a){
  if(!bloom||a<.01||r<=0)return
  let cv=lights.get(col)
  if(!cv){
    cv=document.createElement('canvas');cv.width=cv.height=72
    const g=cv.getContext('2d'),stop=g.createRadialGradient(36,36,0,36,36,36)
    stop.addColorStop(0,col);stop.addColorStop(.43,col+'80');stop.addColorStop(1,col+'00')
    g.fillStyle=stop;g.fillRect(0,0,72,72);lights.set(col,cv)
  }
  pen.globalCompositeOperation='lighter';pen.globalAlpha=sat(a*bloom)
  pen.drawImage(cv,round(x-r),round(y-r),round(r*2),round(r*2));pen.globalCompositeOperation='source-over'
 }
 function arc(x,y,rx,ry,from,to,color,w,a,rot=0){
   if(rx<=0||ry<=0||a<=.012)return
   pen.globalAlpha=sat(a);pen.strokeStyle=color;pen.lineWidth=w
   pen.beginPath();pen.ellipse(x,y,rx,ry,rot,from,to);pen.stroke()
 }
 function line(x,y,u,v,c,w,a){
   pen.globalAlpha=sat(a);pen.strokeStyle=c;pen.lineWidth=w;pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
 }
 // 地面印記只出現在玩家後方，留出面部與攻擊方向。
 function seal(id,t,p,a,burst){
   const c=palettes[id],r=32*p+burst*50
   if(!r)return
   const v=t*[.66,-.84,.47][id]
   arc(0,12,r,r*.36,0,T,c[1],3,a*.55)
   arc(0,12,r,r*.36,0,T,c[4],1,a)
   const n=id===0?9:id===1?8:6
   for(let k=0;k<n;k++){
    const u=T*k/n+v, x=cos(u)*r, y=12+sin(u)*r*.36
    arc(0,12,r+5,r*.36+2,u,u+T/n*.68,c[3],1.25,a*.9)
    if(!low)line(x,y,x*1.085,12+(y-12)*1.085,c[5],1,a*.9)
    pixel(x,y,2,c[5],a)
   }
   if(!low&&burst>.02){
    const r2=35+80*ease((t-.06)/.83)
    arc(0,13,r2,r2*.4,0,T,c[4],1,.7*(1-smooth((t-.23)/.65)))
   }
 }


 // 九束弧形狐火由尾根依次扇開，尖端擺動比根部慢半拍。
 function fox(t,p,a,b){
  const c=palettes[0], out=1-smooth((t-1.3)/.74)
  if(b>.015){
   for(let j=-4;j<=4;j++){
    const ratio=j/4, side=j===0?1:Math.sign(j),d=Math.abs(j)
    const phase=t*3.8-d*.64
    const spread=ratio*1.53+.055*sin(phase)*side
    const reach=(94+9*cos(j*1.37)+6*sin(phase))*ease((t-d*.045)/.52)*(.62+.38*out)
    if(reach<3)continue
    const sx=7*j, sy=7, ex=sin(spread)*reach,ey=-12-cos(spread)*reach
    const px=cos(spread)*side,py=sin(spread)*side
    const count=low?11:22
    // 在同一條曲線上拉出焰芯和金邊，避免逐點相疊的斷紋。
    const dx=ex-sx,dy=ey-sy,k=Math.min(1,reach/56)
    function plume(inner,tip,radius,offset,color,alpha){
      pen.beginPath()
      for(const sign of [-1,1]){
       for(let h=0;h<=count;h++){
        const v=sign<0?h/count:1-h/count,z=inner+(tip-inner)*v
        const f=sin(P*z),wave=(8*sin(z*6.3-.5)+5*sin(phase-z*6.7))*f*out*k
        const width=Math.pow(Math.max(0,sin(P*v)),.76)*(.64+.60*v)
        const normal=wave+sign*radius*k*width+offset*f*k
        const x=sx+dx*z+px*normal,y=sy+dy*z+py*normal-8*f*k
        if(h===0&&sign<0)pen.moveTo(round(x),round(y));else pen.lineTo(round(x),round(y))
       }
      }
      pen.closePath();pen.fillStyle=color;pen.globalAlpha=sat(alpha*b);pen.fill()
    }
    plume(0,1,10.3,0,'#970f37',.86)
    plume(.04,1,9.1,.3,'#f93432',.94)
    plume(.17,1,7.2,.65,'#ff712c',1)
    plume(.37,.985,5.4,1.3,'#ffc041',.98)
    plume(.65,1,4.1,1,'#fff6c8',1)
    if(!low){
     plume(.07,.8,1.5,-4,'#ffeb87',.82)
     plume(.71,.94,1,2,'#ffffff',.96)
     for(let r=0;r<3;r++){
       const drift=(t*1.36+j*.3+r*.34+3)%1
       const ox=ex+px*5*sin(drift*5+phase)+sin(spread)*drift*16
       const oy=ey-(7+cos(spread)*11)*drift
       pixel(ox,oy,2.6-2*drift,c[3+r%3],(1-drift)*b)
     }
    }
    glow(ex,ey,22,c[2],.78*b)
    if(!low)twinkle(ex,ey-2,2+sin(phase),c[5],b)
   }
   glow(0,-18,72,'#ff421b',.5*b)
   stamp('fox',0,-82+Math.sin(t*4)*3,1.85*ease(t/.45),b)
  }
  for(const side of [-1,1]){
    const x=side*(36+44*b+4*sin(t*4+side)), y=-10-46*b+5*cos(t*3+side)
    glow(x,y,19+7*b,'#ff662b',.92*a)
    stamp('lantern',x,y,(.84+.47*b)*p,a,.11*sin(t*4+side))
    if(!low)for(let j=0;j<4;j++)pixel(x+Math.sin(t*5+j)*2,y+10+j*2,1,c[4],a*(4-j)*.2)
    const n=low?1:3
    for(let k=0;k<n;k++){
      const f=(t*.62+k/n+.13*side+1)%1,theta=side*(f*2.4+.23)
      const dx=Math.sin(theta)*(39+b*61),dy=14-f*(53+48*b)
      stamp('maple',dx,dy,.65+.45*b,a*Math.sin(f*P),theta+t)
    }
  }
 }
 // 兩條傾角相反的橢圓軌道，彗尾由之前的相位取樣。
 function astral(t,p,a,b){
  const c=palettes[1], cy=-13-10*b, R=(37+55*b)*p
  if(R<=0)return
  if(b>.02){
    glow(0,cy,105,c[1],.72*b)
    const r=R*.87, spin=-.29*t
    arc(0,cy,r,r,0,T,c[2],3,.7*b)
    arc(0,cy,r-3,r-3,0,T,c[6],1,.8*b)
    const n=low?8:24
    for(let j=0;j<n;j++){
     const u=spin+T*j/n,x=r*cos(u),y=r*sin(u)
     line(x,y+cy,1.055*x,cy+1.055*y,c[6],1,b*.9)
     if(!(j%(low?2:6)))twinkle(x,y+cy,4,c[5],b)
    }
    for(let j=0;j<5;j++){
      const u=T*j/5-P/2+t*.4,v=u+T*2/5
      const x=r*.81*cos(u),y=cy+r*.81*sin(u)
      line(x,y,r*.81*cos(v),cy+r*.81*sin(v),c[3],1,b*.61)
      stamp('crystal',x,y,1,b,u+P/2)
    }
    for(let k=0;k<4;k++){
      const u=k*P/2+.25+t*.8
      arc(0,cy,r+6,r+6,u,u+.87,c[6],1.45,b*.9)
      stamp('star',cos(u)*(r+6),cy+sin(u)*(r+6),.87,b*.84,u)
      arc(0,cy,r+9,r+9,u+.17,u+.6,c[4],.8,b*.6)
    }
    const mx=0,my=cy-r*.74
    glow(mx,my,32,c[3],b*.85)
    stamp('moon',mx,my,2*b+.45,b,-.35+.16*sin(t*2))
    twinkle(mx+7,my-2,5,c[5],b)
  }
  for(const side of [-1,1]){
    const tilt=side*(.32+.21*b),u=t*side*2.35+(side<0?P:0)
    const ry=R*(.34+.06*b),cs=cos(tilt),sn=sin(tilt)
    arc(0,cy,R,ry,0,T,side<0?c[3]:c[4],1.1,a*.74,tilt)
    for(let j=0;j<(b>.2&&!low?2:1);j++){
      const angle=u+j*P*.82, steps=low?4:14
      for(let k=steps;k>=0;k--){
        const z=angle-k*side*.066
        const x=R*cos(z)*cs-ry*sin(z)*sn,y=cy+R*cos(z)*sn+ry*sin(z)*cs
        if(k){pixel(x,y,3*(1-k/steps),k<steps*.42?c[4]:c[2],a*(1-k/steps));continue}
        glow(x,y,17+6*b,j?c[2]:'#329aff',a)
        stamp(j?'crystal':'star',x,y,(.95+.56*b)*p,a,j?z:.14*t)
      }
    }
  }
 }
 // 鈴蘭枝條按生長進度分段展開。花鐘下垂，花葉和蝴蝶各有獨立相位。
 function garden(t,p,a,b){
  const c=palettes[2]
  if(b>.015){
   glow(0,-13,100,c[2],b*.43)
   // 藤尖合攏後，兩層白花由外向內盛開。
   const bud=ease((t-.42)/.46)
   if(bud>.01){
    const y=-90+3*cos(t*3)
    glow(0,y,30,'#4dfb9b',b*.67)
    for(let j=0;j<6;j++){
      const u=j*T/6+t*.19, o=12*bud
      stamp('leaf',cos(u)*o,y+sin(u)*o,1.6*bud,b,u+P/4)
    }
    for(let j=0;j<5;j++){
      const u=(j+.25)*T/5-t*.31
      stamp('petal',cos(u)*9*bud,y+sin(u)*9*bud,1.4*bud,b,u+P/2)
    }
    stamp('core',0,y,1.45*bud,b,t*.35)
    twinkle(0,y,3,c[5],b)
    if(!low)for(let j=0;j<7;j++){
     const u=t*.77+T*j/7, f=(j*.44+t*.68)%1
     stamp('petal',cos(u)*(36+18*f),y+25+f*42,.66,b*sin(f*P),u*2)
    }
   }
   for(const side of [-1,1]){
    const n=low?24:56, grow=ease(t/.89)
    let lx=0,ly=12
    for(let j=1;j<=n;j++){
      const q=j/n;if(q>grow)break
      const theta=q*P, x=side*(82*sin(theta*.89)+18*sin(q*P*2)+7*q+5*sin(4*t+q*6)*q)
      const y=13-111*(1-cos(theta))*.5-9*sin(theta*2)
      line(lx,ly,x,y,c[0],4,.91*b)
      line(lx,ly,x,y,c[3],1.65,b)
      if(j%(low?4:7)===0&&j<n-1){
       const size=ease((grow-q)*9)
       stamp('leaf',x+side*6,y-5,1.6*size,b,-.2+side*q,side)
       if(!low)stamp('leaf',x-side*4,y+3,1.12*size,b,.8,-side)
      }
      lx=x;ly=y
    }
    for(let k=0;k<4;k++){
      const q=[.33,.52,.68,.91][k],theta=q*P
      const scale=ease((grow-q)*11)
      if(scale===0)continue
      const x=side*(82*sin(theta*.89)+18*sin(q*P*2)+7*q+5*sin(4*t+q*6)*q)
      const y=13-111*(1-cos(theta))*.5-9*sin(theta*2)
      const dir=k%2?1:-1
      const bx=x+side*dir*(13+2*sin(t*4+k)),by=y+6+4*cos(t*3+k)
      line(x,y,bx,by-7,c[3],1.5,b)
      glow(bx,by,21,'#65ff98',b*.48)
      stamp('bell',bx,by,scale*(1.75-.12*k),b,.2*sin(4*t+k+side))
    }
   }
  }
  for(const side of [-1,1]){
    const u=t*2.8+side*.4, x=side*(36+6*sin(u)+58*b),y=-14+15*sin(1.22*u)-22*b
    glow(x,y,17,c[2],a*.77)
    stamp('wing',x,y,(.93+.42*b)*p,a,side*.31*cos(u),side*(.63+.35*sin(t*15+side)))
    for(let i=0;i<(low?1:3);i++){
     const f=(t*.57+i/3+.23*side+1)%1
     const dx=side*(28+50*b+11*sin(f*6+side)),dy=18-f*(64+47*b)
     stamp(i?'leaf':'dew',dx,dy,.93,a*sin(f*P),i?f*5:0,side)
    }
  }
 }


 const artists=[fox,astral,garden]
 const reduce=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
 function compose(id,time,duration,light,weak,tier,dim,attack){
   const c=palettes[id]
   quiet=!!(dim||reduce?.matches)
   low=!!(weak||tier===0)
   particles=low?0:Math.min(2,tier??2)
   bloom=weak?0:sat(light)*(quiet ? .62 : 1)
   pen.setTransform(1,0,0,1,0,0)
   pen.clearRect(0,0,320,240)
   pen.translate(160,160)
   pen.imageSmoothingEnabled=false
   const t=quiet ? .76+time*.22 : time
   const rest=duration-time, show=1-smooth((time-1.22)/.95)
   const a=ease(time/(quiet ? .38 : .16))*smooth(rest/.5)
   const b=(quiet?smooth(time/.38):ease(time/.38))*show*(quiet ? .7 : 1)
   const p=(quiet?1:ease(time/.4))*(.65+.35*smooth(rest/.6))
   if(!a)return
   if(!low)glow(0,8,56+44*b,c[1],.64*a)
   seal(id,t,p,a*(.7+.25*b),b)
   artists[id](t,p,a,b)
   // 每顆星屑從固定相位推算位置。暫停、重播或幀率變化不會影響遊戲亂數。
   const count=[8,20,36][particles],end=smooth((time-duration+.94)/.82)
   for(let j=0;j<count;j++){
     const theta=j*2.3999632+id*.74+t*.35
     const f=(t*(.39+j%5*.045)+j*.618034)%1
     const dist=(27+f*21+b*(20+f*61)+end*f*35)*p
     const x=cos(theta)*dist, y=-6+sin(theta)*dist*.52-f*(34+b*38)
     const brightness=a*sin(f*P)*(.45+.5*b)
     if(j%5===0)twinkle(x,y,1.6+1.8*b,c[5],brightness)
     else pixel(x,y,1+(j%3===0),c[2+j%4],brightness)
   }
   if(attack&&!quiet&&!low){
     const k=attack.aim
     for(const side of [-1,1]){
      const x=cos(k)*39-sin(k)*side*8,y=sin(k)*39+cos(k)*side*8
      twinkle(x,y,2.5,c[4],sat(attack.recoil/4)*a)
     }
   }
 }
 moon.spells={
  names,tones,
  draw(ctx,player,character,light,weak,tier,dim,opacity=1){
    if(!player||player.down||!character)return
    const id=moon.index(player.skin)
    if(id<0)return
    // 瞬發職業用已同步的冷卻倒數定位特效，不延長技能或改動碰撞判定。
    const duration=character.dur||6
    const time=character.dur ? duration-player.skillT : character.cd-player.skillCd
    if(!(time>0&&time<duration))return
    compose(id,time,duration,light,weak,tier,dim,player.recoil>0?player:null)
    ctx.save()
    try{
      ctx.imageSmoothingEnabled=false
      ctx.globalAlpha=((dim || reduce?.matches) ? .6 : .88)*opacity
      ctx.drawImage(sheet,round(player.x)-160,round(player.y)-160)
    } finally {ctx.restore()}
  }
 }
})()
