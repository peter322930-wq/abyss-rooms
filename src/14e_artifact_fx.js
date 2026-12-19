import { CTRL, G, T, TAU, cx } from './00_setup.js';
import { moonGlow } from './00a_moon.js';

// 月影苔庭．神器。固定像素圖只依有限的相位製作，不依賴遊戲亂數，也不佔用命中粒子。
const artifactFX = (() => {
  const { cos, sin, PI, floor, round, abs, max, min, sqrt } = Math;
  const dim = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const quiet = () => !!(CTRL.dimFlash || dim?.matches);
  const sparse = () => G.lowFx || (G.fxDetail??G.particleTier) === 0 || quiet();
  const count = (n) => sparse() ? Math.ceil(n / 3) : G.particleTier === 1 ? Math.ceil(n * .67) : n;
  const clock = () => G.R?.t || 0;
  const unit = x => min(1, max(0, x));
  const ease = x => 1 - (1 - unit(x)) ** 3;
  const phase = (t, n) => floor(max(0,t) * (quiet() ? 4 : G.lowFx ? 8 : 16)) % n;
  const ink = "#170f28", brass = "#a76435", gold = "#ffca66", sun = "#fff4bb", ice = "#defffc";
  const violet = [ink,"#27134e","#4c2384","#8245d4","#bb84ff","#fac9ff","#fff4ea"];
  const sky = [ink,"#0e2553","#22459b","#3577db","#40cff4","#9affff",ice];
  const fire = [ink,"#491735","#a8353d","#eb6332","#ffa336","#ffdd71",sun];
  const mint = [ink,"#0b3237","#107060","#1eb694","#69f3c3","#befec5",sun];
  const frames = new Map();
  function tile(key, width, height, paint) {
    let sheet = frames.get(key);
    if (!sheet) {
      sheet = document.createElement("canvas"); sheet.width = width; sheet.height = height;
      const c = sheet.getContext("2d");
      c.translate(width / 2, height / 2); c.imageSmoothingEnabled = false;
      paint(c); frames.set(key, sheet);
    }
    return sheet;
  }
  function stamp(c, sheet, x, y) {
    c.drawImage(sheet, round(x) - sheet.width / 2, round(y) - sheet.height / 2);
  }
  function dot(c, x, y, color, w = 1, h = w) {
    c.fillStyle = color; c.fillRect(round(x), round(y), w, h);
  }
  function oval(c, x, y, rx, ry, color) {
    c.fillStyle = color;
    for (let row = -ry; row <= ry; row++) {
      const dx = round(rx * sqrt(1 - row * row / ((ry + .25) ** 2)));
      c.fillRect(round(x) - dx, round(y) + row, 2 * dx + 1, 1);
    }
  }
  function line(c, x, y, u, v, color, width = 1) {
    const steps = max(1, Math.ceil(max(abs(x-u), abs(y-v)))), bias = floor(width/2);
    c.fillStyle = color;
    for (let i = 0; i <= steps; i++) c.fillRect(round(x+(u-x)*i/steps)-bias, round(y+(v-y)*i/steps)-bias, width, width);
  }
  function star(c, x, y, r, color) {
    const n = max(1, round(r));
    dot(c,x-n,y,color,2*n+1,1); dot(c,x,y-n,color,1,2*n+1);
    if (n > 2) dot(c,x-1,y-1,color,3);
    dot(c,x,y,"#fffdec");
  }
  function jewel(c, x, y, r, p) {
    for (let j = -r; j <= r; j++) {
      const w = floor((r-abs(j))*.78);
      dot(c,x-w,y+j,ink,2*w+1,1);
      if (w) dot(c,x-w+1,y+j,j <= 0 ? gold : brass,2*w-1,1);
      if (w > 1) dot(c,x-w+2,y+j,j < 0 ? p[5] : p[3],2*w-3,1);
    }
    dot(c,x,y-1,p[6],1,2);
  }
  function light(x, y, r, color, a) {
    if (G.bloomK && !G.lowFx && !CTRL.contrast) moonGlow(x,y,r,color,quiet() ? a*.5 : a);
  }
  // 門框的金屬嵌條、彩色玻璃與中央日月符號共用一組像素格。
  function gateFace(c, mode, f) {
    const p = [violet,sky,fire][mode], a = TAU*f/16*(mode === 2 ? -1 : 1);
    oval(c,0,0,20,27,ink); oval(c,0,0,19,26,p[2]);
    oval(c,0,0,18,25,p[4]); oval(c,0,0,17,24,p[6]);
    oval(c,0,0,16,23,p[3]); oval(c,0,0,15,22,p[1]);
    oval(c,0,0,12,19,"#0b0a22");
    for (let i = 0; i < 4; i++) {
      const th = i*PI/2+a;
      for (let j = 0; j < 17; j++) {
        const t = th + j*.075, r = 1-j*.021;
        dot(c,cos(t)*14*r,sin(t)*21*r,p[j<4?4:j<9?3:2],j<4?2:1);
      }
      const b = i*PI/2+a+PI/4;
      star(c,18*cos(b),25*sin(b),2,p[6]);
    }
    for (const d of [-1,1]) {
      for (let j = -1; j <= 1; j+=2) {
        line(c,d*23,j*5,d*16,j*20,ink,4);
        line(c,d*23,j*5,d*16,j*20,brass,2);
        line(c,d*22,j*5,d*15,j*20,gold);
        dot(c,d*15-1,j*20-1,sun,2);
      }
      jewel(c,21*d,0,6,p);
      for (let k = 0; k < 3; k++) {
        const x = 9-k*3, y = 24+k*2;
        dot(c,x-1,d*y,brass,3,2); dot(c,-x-1,d*y,brass,3,2);
        dot(c,x-1,d*y,gold,3,1); dot(c,-x-1,d*y,gold,3,1);
      }
      jewel(c,0,d*28,6,p);
    }
    if (!mode) {
      jewel(c,0,0,8,p);
      dot(c,0,-15,p[5],1,6); dot(c,0,10,p[5],1,6);
    } else if (mode === 1) {
      oval(c,0,0,7,8,p[3]); oval(c,-1,-1,6,7,p[5]);
      oval(c,2,-3,6,7,"#0b0a22"); star(c,4,1,3,sun);
      dot(c,-6,-1,ice,1,4);
    } else {
      for (let j = 0; j < 8; j++) {
        const b = j*PI/4;
        line(c,cos(b)*6,sin(b)*6,cos(b)*(j%2?8:10),sin(b)*(j%2?8:10),gold);
      }
      oval(c,0,0,5,5,p[3]); oval(c,0,0,4,4,gold); oval(c,0,0,2,2,sun);
    }
  }
  function portals() {
    const L = G.portals;
    if (!L?.length) return;
    for (let i = 0; i < L.length; i++) {
      const q=L[i], mode=L.length === 1 ? 0 : i+1, f=phase(q.t,16);
      const p=[violet,sky,fire][mode], g=.22+.78*ease(q.t/.34);
      cx.save(); cx.translate(round(q.x),round(q.y)); cx.imageSmoothingEnabled=false;
      light(0,1,52*g,["134,86,249","42,183,255","255,132,41"][mode],.8);
      oval(cx,0,24,20,4,"#08081880");
      if (!quiet() && q.t < .44) {
        const k = q.t/.44;
        cx.globalAlpha=.68*(1-k); cx.strokeStyle=p[4]; cx.lineWidth=2;
        cx.beginPath(); cx.ellipse(0,0,19+24*k,23+22*k,0,0,TAU); cx.stroke(); cx.globalAlpha=1;
      }
      cx.scale(g,g);
      stamp(cx,tile("gate"+mode+"."+f,64,72,c=>gateFace(c,mode,f)),0,0);
      if(mode && !sparse()) {
        for (const sign of [-1,1]) {
          const t=TAU*f/16*sign;
          for(let j=0;j<8;j++){
            const u=t-j*.047;
            cx.globalAlpha=1-j/8;
            dot(cx,sign*26*cos(u),32*sin(u),j? p[4]:sun,2);
          }
        }
      }
      for (let j=0; j<count(12); j++) {
        const t=(q.t*(quiet() ? .18:.52)+j*.618)%1;
        const x=(j%2?1:-1)*(23+sin(t*PI+j)*6), y=28-62*t;
        cx.globalAlpha=sin(t*PI);
        if(j%4===0) star(cx,x,y,2,p[5]); else dot(cx,x,y,p[4+j%3],j%2+1);
      }
      cx.restore();
    }
  }

  // 引力井。先畫遠側星帶，月蝕遮住後半環，近側金白的亮邊越過黑色中心。
  function eclipse(c, f) {
    const k=f*TAU/24;
    function disk(front) {
      for (let band = 0; band < 6; band++) {
        const r=[61,55,52,48,42,34][band];
        for (let j=0; j<=144; j++) {
          const t=(front?0:PI)+PI*j/144, s=sin(t), x=cos(t)*r;
          const y=s*r*.245-x*.275+(front?-4:0);
          const beat=sin(5*t-k*2+band*.37);
          const col=[violet[2],violet[3],"#e97fea","#ffd688",violet[4],violet[2]][band];
          dot(c,x,y,beat>.72 && band>0 && band<5 ? (band===3?sun:violet[5]) : col,2,band===0?1:3);
        }
      }
    }
    disk(false);
    oval(c,0,0,26,26,violet[2]); oval(c,0,0,24,24,violet[3]);
    oval(c,0,0,23,23,"#fc95e3"); oval(c,0,0,22,22,"#fff4c9");
    oval(c,0,0,21,21,"#8a449e"); oval(c,0,0,20,20,"#080514");
    oval(c,-2,1,17,17,"#03020d");
    for(let j=0;j<5;j++){
      for(let m=0;m<26;m++){
        const t=k+j*TAU/5-m*.033, r=22+m*.31;
        dot(c,cos(t)*r,sin(t)*r,m<6?sun:m<15?"#e386ff":violet[3],m<8?2:1);
      }
    }
    disk(true);
    for (let j=0;j<7;j++){
      const t=TAU*j/7+k, x=cos(t)*51,y=sin(t)*13-x*.275;
      if(sin(t)>0||abs(x)>23)star(c,x,y-3,j%2?2:3,j%2?sun:"#ffd8fb");
    }
  }
  function holes() {
    const B=DATA.weapons.gravcannon.bh;
    for (const h of G.bholes || []) {
      const fade=unit(h.life/.5), size=(.12+.88*ease(h.t/.33))*(.4+.6*fade);
      const t=quiet()?h.t*.32:h.t, f=phase(h.t,24);
      cx.save();cx.translate(round(h.x),round(h.y));cx.imageSmoothingEnabled=false;
      light(0,0,108*size,"128,54,249",.76*fade);
      // 外圈為子彈轉向範圍。內圈刻線才是普通敵人開始受引力的位置。
      cx.globalAlpha=.23*fade;cx.strokeStyle="#b593ff";cx.lineWidth=2;cx.setLineDash([6,9]);cx.lineDashOffset=-t*28;
      cx.beginPath();cx.arc(0,0,B.bulletR,0,TAU);cx.stroke();cx.setLineDash([]);
      for(let j=0;j<24;j++) {
        const a=j*TAU/24, r=B.pull;
        cx.globalAlpha=(j%3 ? .23 : .46)*fade;
        line(cx,cos(a)*r,sin(a)*r,cos(a)*(r-5),sin(a)*(r-5),violet[5]);
      }
      if (!sparse()) {
        // 短促的螺旋光帶由外向內收束，保留大部分地板亮度。
        for (let arm=0;arm<3;arm++) {
          let x0=0,y0=0;
          for(let i=0;i<=30;i++) {
            const u=i/30, a=t*1.7+arm*TAU/3+u*2.6, radius=116-88*u;
            const x=cos(a)*radius,y=sin(a)*radius*.7-x*.22;
            cx.globalAlpha=fade*(.08+.62*u)*(.6+.38*cos(u*9-t*6));
            if(i) line(cx,x0,y0,x,y,arm===1?"#fabbfa":"#be9aff",i<24?1:2);
            x0=x;y0=y;
          }
        }
      }
      const n=count(39);
      for(let j=0;j<n;j++) {
        const l=(j*.618+t*(.57+j%4*.08))%1, r=25+(B.pull-25)*(1-l)**1.6;
        const a=j%3*TAU/3+3.8*l+t*1.4+j*.062;
        cx.globalAlpha=.8*sin(PI*l)*fade;
        const x=cos(a)*r,y=sin(a)*r;
        if(j%6===0)star(cx,x,y,2,"#ffc5f9");
        else {
          line(cx,x,y,cos(a-.045)*(r+4),sin(a-.045)*(r+4),j%2?violet[3]:violet[4]);
          dot(cx,x,y,j%3?violet[5]:gold,2);
        }
      }
      cx.globalAlpha=fade;cx.scale(size,size);
      stamp(cx,tile("well"+f,132,84,c=>eclipse(c,f)),0,0);
      cx.restore();
    }
  }

  // 違建槍。施工前只顯示投影，實牆的暗邊永遠貼著原本的碰撞格。

  function masonry(c) {
    // 女牆頂部留出齒口。錯縫砌磚，正面嵌一塊鉚釘加固的盾牌。
    dot(c,-20,-14,ink,40,34);
    dot(c,-19,-13,"#462033",38,31);
    for(let row=0;row<4;row++) {
      const y=-11+row*7;
      for(let col=-1;col<4;col++) {
        const x=-18+col*12+(row%2)*6, left=max(-18,x), right=min(18,x+11), w=right-left;
        if(w<2)continue;
        const k=(row+col+2)%3;
        dot(c,left,y,["#b74c36","#ce5b3b","#a63e38"][k],w,6);
        dot(c,left,y,"#ffaf64",w-1,1);
        dot(c,left,y+1,"#e77a4c",1,3);
        dot(c,left+1,y+5,"#762b37",w-1,1);
        dot(c,left+1+k,y+2,"#ff9760",1);
      }
    }
    for(const x of [-19,-5,9]) {
      dot(c,x-1,-20,ink,12,8);
      dot(c,x,-19,"#8a3839",10,6);
      dot(c,x,-19,gold,10,2);
      dot(c,x+1,-17,"#e87635",8,2);
      dot(c,x+1,-19,sun,3,1);
    }
    for(const d of [-1,1]) {
      const x=d<0?-19:12;
      dot(c,x,12,ink,7,7);dot(c,x+1,13,brass,5,5);
      dot(c,x+1,13,gold,5,1);dot(c,x+2,14,sun,2);
    }
    for(let row=0;row<14;row++) {
      const w=row<7?7:13-row;
      dot(c,-w-1,row-5,ink,2*w+3,1);
      dot(c,-w,row-5,row<8?gold:brass,2*w+1,1);
      if(w>1 && row>1)dot(c,1-w,row-5,"#602539",2*w-1,1);
    }
    dot(c,-4,-2,fire[4],9,2);dot(c,-1,0,sun,3,5);
    dot(c,-4,-3,sun,2,2);dot(c,3,-3,sun,2,2);
  }
  function wall(t) {
    const w=DATA.weapons.wallgun.wall;
    const hp=t.hp/(t.hp0||w.hp), near=t.life<1.2, warn=t.warn>0;
    cx.save();cx.translate((t.tx+.5)*T,(t.ty+.5)*T);cx.imageSmoothingEnabled=false;
    if(warn) {
      const k=unit(1-t.warn/w.warn), scan=round(18-36*k);
      dot(cx,-19,-19,"#ec852641",38);
      for(const d of [-1,1])for(const e of [-1,1]){
        line(cx,19*d,19*e,11*d,19*e,sun,2);
        line(cx,19*d,19*e,19*d,11*e,gold,2);
      }
      for(let r=0;r<4*k;r++)dot(cx,-15,15-9*r,"#ffc987a6",31,1);
      dot(cx,-18,scan,sun,37,2);
      for(let i=0;i<3;i++)dot(cx,-6+i*5,4-i*4,gold,4,4);
      light(0,scan,21,"255,157,47",.52);
    } else {
      const age=w.life-t.life, seal=1-unit(age/.44);
      oval(cx,0,18,21,5,"#0d081785");
      if(near)cx.globalAlpha=quiet() ? .81:.82+.15*cos(t.life*PI*4);
      stamp(cx,tile("brick",44,44,masonry),0,0);
      if (hp<.8) {
        const cracks=[[-12,-11,-8,-5,-11,-2,-6,3],[12,13,7,9,11,3,8,-1],[6,-13,8,-10,4,-5,6,-2]];
        for(let k=0;k<(hp<.3?3:hp<.55?2:1);k++){
          const path=cracks[k];
          for(let j=0;j<6;j+=2)line(cx,path[j],path[j+1],path[j+2],path[j+3],ink,2);
        }
      }
      if (near || seal>0) {
        const a=near?unit(1-t.life/1.2):seal;
        light(0,0,39,"255,120,32",a*.6);
        if(!near)for (const d of [-1,1]) {
          const x=d*23;
          cx.globalAlpha=seal;
          dot(cx,x,-15,gold,1,32);star(cx,x,round(16-seal*32),3,sun);
          line(cx,d*14,20,x,20,gold);line(cx,d*14,-21,x,-21,gold);
        }
        if(!quiet()){
          for(let j=0;j<count(14);j++){
            const k=(j*.618+(near?1.2-t.life:age)*1.8)%1;
            const x=(j%2?-1:1)*(18+sin(PI*k)*9), y=18-(31+j%5*6)*k;
            cx.globalAlpha=sin(k*PI)*a;
            dot(cx,x,y,j%3?gold:sun,2,3);
          }
        }
        cx.globalAlpha=1;
        if(near) {
          dot(cx,-14,-20,fire[2],28,2);
          dot(cx,-14,-20,gold,round(28*unit(t.life/1.2)),2);
        } else {
          const scan=round(-18+seal*36);
          cx.globalAlpha=seal;dot(cx,-15,scan,sun,31,2);star(cx,0,0,5*seal,sun);
        }
      }
    }
    cx.restore();
  }

  // 三種彈頭的亮部止於本體，彈尾沿速度反向延伸，繪製時沿用友方彈幕透明度。
  function bolt(b, kind) {
    const p=kind===1?violet:fire, t=clock(), a=Math.atan2(b.vy,b.vx);
    const alpha=cx.globalAlpha, n=sparse()?8:19;
    cx.save();cx.translate(round(b.x),round(b.y));cx.imageSmoothingEnabled=false;
    light(0,0,25,kind===1?"166,105,255":kind===2?"155,84,255":"255,138,41",.86);
    cx.rotate(a);
    for(let j=n;j>0;j--){
      const l=1-j/(n+1),x=-j*2-4;
      cx.globalAlpha=alpha*sqrt(l);
      if(kind===1) {
        const y=sin(j*.48+t*17)*5;
        dot(cx,x,y,sky[4],3,2);dot(cx,x,-y,gold,3,2);
      }else if(kind===2){
        dot(cx,x,cos(j*.28+t*13)*4,violet[4],4,2);
        dot(cx,x,-sin(j*.31+t*10)*4,"#fa97ec",3,2);
      }else{
        dot(cx,x,-2,p[j%3+2],3,4);dot(cx,x,0,gold,3,1);
        if(j%3===0)dot(cx,x,(j%2?1:-1)*(j*.37+2),gold,3,2);
      }
    }
    cx.globalAlpha=alpha;
    if(kind===1) {
      jewel(cx,0,0,10,p);star(cx,0,0,3,p[6]);
      for(const d of [-1,1])line(cx,-12,7*d,-5,3*d,d<0?sky[5]:gold,2);
    } else if(kind===2) {
      oval(cx,0,0,8,8,ink);oval(cx,0,0,7,7,violet[4]);oval(cx,0,0,5,5,"#100823");
      line(cx,-12,4,11,-4,"#df89ff",3);line(cx,-11,3,10,-4,sun);star(cx,6,-3,2,ice);
    } else {
      dot(cx,-7,-7,ink,14);dot(cx,-6,-6,fire[2],12);dot(cx,-6,-6,gold,12,2);
      dot(cx,-6,-4,fire[3],2,10);dot(cx,4,-4,gold,2,10);
      line(cx,-3,-1,0,-3,sun,2);line(cx,0,-3,3,-1,sun,2);dot(cx,-1,0,gold,3,4);star(cx,5,-5,2,sun);
    }
    cx.restore();
  }

  // 推進器使用真實的起點及落點。地面羅盤與空中翅膀分開畫，人物只位移一次。
  function plume(c, f) {
    const a=TAU*f/12;
    for(const d of [-1,1]) {
      // 各羽片有深藍背緣、青色亮面及一道白色羽軸。
      for(let i=4;i>=0;i--){
        const x0=10+i*1.6, x1=64-i*6;
        const y0=-14+4.2*i, y1=-49+i*13+sin(a+i*.3)*(5-i*.7);
        for(let j=0;j<=x1-x0;j++){
          const u=j/(x1-x0), x=(x0+j)*d;
          const y=y0+(y1-y0)*u+sin(PI*u)*9;
          const w=round((3+sin(PI*u)*6)*(1-u)**.55);
          dot(c,x,y-w-1,sky[1],1,2*w+4);
          dot(c,x,y-w,sky[3],1,2*w+1);
          dot(c,x,y-w,sky[4],1,w+1);
          dot(c,x,y-w,sky[5],1,max(1,round(w*.55)));
          dot(c,x,y-w,ice,1,1);
          if (w>3 && u>.32)dot(c,x,y+2,sky[5]);
        }
      }
      line(c,d*12,-6,d*23,-17,brass,4);line(c,d*12,-8,d*22,-18,gold,2);
      line(c,d*22,-18,d*41,-25,gold,2);line(c,d*22,-19,d*41,-26,sun);
      jewel(c,d*23,-15,7,sky);
      star(c,d*48,-26+sin(a)*5,3,ice);
    }
  }
  function wings(p) {
    if(!(p.jumpT>0))return;
    const t=(p.jumpDur||.7)-p.jumpT, spread=.36+.64*ease(min(t,p.jumpT)/.22);
    const f=phase(t,12);
    cx.save();cx.translate(round(p.x),round(p.y));cx.imageSmoothingEnabled=false;
    light(0,5,57,"42,186,255",.84);
    cx.scale(spread,spread);
    stamp(cx,tile("wing"+f,136,116,c=>plume(c,f)),0,0);
    for(const d of [-1,1]) {
      const x=11*d, length=36+round(5*sin(f*PI/3+d));
      for(let y=0;y<length;y+=2) {
        const k=1-y/length, w=round(6*k);
        const u=x+d*(y*.18+sin(y*.3+f)*1.4);
        dot(cx,u-w,5+y,sky[3],w*2+2,2);
        dot(cx,u-w/2,5+y,sky[5],w+1,2);
        if (y<11)dot(cx,u-1,5+y,sun,3,2);
      }
      if(!sparse())for(let j=0;j<6;j++) {
        const k=(t*3+j*.74)%1;
        dot(cx,x+d*(6+k*(j%4+3)),26+k*25,j%2?sky[5]:gold,2,3);
      }
    }
    cx.restore();
  }
  const flights = new WeakMap();
  function landing(p) {
    const now=clock(), active=p.jumpT>0;
    let last=flights.get(p);
    if(active) {
      if(!Number.isFinite(p.jx1)||!Number.isFinite(p.jy1))return;
      if(!last||last.room!==G.room||last.x!==p.jx1||last.y!==p.jy1){
        last={room:G.room,x:p.jx1,y:p.jy1,end:0};flights.set(p,last);
      }
      last.end=now+p.jumpT;
    }
    if(!last)return;
    const age=now-last.end;
    if(p.down || last.room!==G.room || (!active && (age>.34||age<-.12))) {flights.delete(p);return;}
    const k=active?unit(1-p.jumpT/(p.jumpDur||.7)):1;
    const expand=active?0:ease(max(0,age)/.36);
    const r=active ? 17+12*(1-k) : 17+((DATA.weapons.jetpack.landR??64)-17)*expand;
    cx.save();cx.translate(round(last.x),round(last.y)+10);
    cx.globalAlpha=active ? .82 : unit(1-age/.34);
    light(0,0,r+17,"51,189,255",.7);
    for(let i=0;i<4;i++){
      const a=i*PI/2, s=a+(quiet()?0:k*1.6);
      cx.beginPath();cx.ellipse(0,0,r,r*.62,0,s+.13,s+1.28);
      cx.strokeStyle=sky[4];cx.lineWidth=2;cx.stroke();
      jewel(cx,cos(a)*r,sin(a)*r*.62,4,sky);
    }
    if(active) {
      dot(cx,-5,0,ice,11,1);dot(cx,0,-3,ice,1,7);
      if(!sparse() && Number.isFinite(p.jx0) && Number.isFinite(p.jy0)){
        const dx=p.jx0-last.x,dy=p.jy0-last.y;
        for(let j=1;j<=10;j++){
          const v=1-k+j*.014;
          if(v<1)dot(cx,dx*v,dy*v-sin(v*PI)*DATA.weapons.jetpack.jumpH,sky[j%2?4:5],2);
        }
      }
    }else if(!sparse())for(let j=0;j<12;j++){
      const a=j*TAU/12, d=expand*(26+j%3*12);
      star(cx,cos(a)*d,sin(a)*d*.58-17*sin(expand*PI),j%2?1:2,j%3?sky[5]:gold);
    }
    cx.restore();
  }

  // 掃帚。命中範圍與割彈範圍分開描邊，環星儀只在轉過的地方留下弧光。
  function leaf(x,y,d,i) {
    const p=i%2?mint:fire;
    for(let k=-3;k<=3;k++){
      const z=round(k*d*.63), h=round(2.2-abs(k)*.65);
      dot(cx,x+k,y+z-h,p[2],1,2*h+1);
      dot(cx,x+k,y+z-h,p[4],1,h+1);
      dot(cx,x+k,y+z,p[5]);
    }
  }
  function broom(p, sw, baseR, baseA) {
    if (!p.swingAt) return;
    const data=broomCast.get(p);
    const [aim,r,arc,n]=data || [p.aim,baseR,baseA,1];
    const age=(performance.now()-p.swingAt)/1000;
    const spin=!!p.orbit || p.relics?.includes("orbit");
    const duration=spin?DATA.orbit.spin:.16;
    if(age<0||age>=duration+.15)return;
    const d=sw.dir || ((p.swingN&1)?1:-1), t=unit(age/duration);
    const fade=unit((duration+.15-age)/.19);
    const angle=spin?min(2.3,t*TAU):arc*ease(t);
    const tip=aim+d*(spin?t*TAU:angle-arc/2);
    const steps=sparse()?22:44;
    cx.save();cx.translate(round(p.x),round(p.y));
    for(let side=0;side<n;side++) {
      const a=tip+side*TAU/n;
      function ribbon(scale,thickness,lag,tint,opacity) {
        // 內外緣向尾端收尖。中心留空，不蓋住臉和手持武器。
        cx.globalAlpha=opacity*fade;cx.fillStyle=tint;cx.beginPath();
        for(let j=0;j<=steps*2;j++){
          const v=j/steps, u=v<=1?v:2-v;
          const b=a-d*(u*angle+lag), width=sin(u*PI)**.7;
          const radius=r*(scale-u*.105-(v>1?width*thickness:0));
          cx.lineTo(round(cos(b)*radius),round(sin(b)*radius));
        }
        cx.closePath();cx.fill();
      }
      ribbon(1,.39,0,mint[2],.48);
      ribbon(.96,.21,0,mint[3],.68);
      ribbon(1,.095,0,mint[4],.94);
      ribbon(.997,.033,0,ice,1);
      ribbon(.824,.036,.09,gold,.94);
      if(!sparse())ribbon(.71,.023,.16,mint[5],.82);
      const jmax=count(18);
      for(let j=0;j<jmax;j++){
        const u=(j+.5)/jmax,b=a-d*angle*u;
        const radius=r*((j%3===0?1.06+.1*sin(j):.66+.38*((j*.618)%1))+.11*(1-fade));
        const x=cos(b)*radius,y=sin(b)*radius;
        cx.globalAlpha=fade*(1-u*.5);
        if(j%3===0)leaf(x,y,j%2?d:-d,floor(j/3));
        else star(cx,x,y,j%2?1:2,j%2?mint[4]:gold);
      }
      cx.globalAlpha=fade;
      light(cos(a-angle*d*.4)*r*.9,sin(a-angle*d*.4)*r*.9,51,"80,247,163",.64);
      if(!sparse())star(cx,cos(a)*r,sin(a)*r,4,sun);
    }
    cx.restore();
  }
  return { portals, holes, wall, bolt, wings, landing, broom };
})();
// 僅記住顯示所需的出手方向、半徑、角度與揮擊數，不寫入角色存檔。
const broomCast = new WeakMap();
export { artifactFX, broomCast };
