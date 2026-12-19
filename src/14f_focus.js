import { G, CTRL, cx, TAU, VW, VH, T } from './00_setup.js';

// 畫面提示只依當下可見的資訊繪製。不預測命中、不改碰撞半徑或封包的傷害欄位。
G.focusFX=(()=>{
  const stride=Math.ceil(VW/24)+2,field=new Uint8Array(stride*(Math.ceil(VH/24)+2));
  let on=false,risk=false,nearby=false;
  const index=(x,y)=>(Math.floor(y/24)+1)*stride+Math.floor(x/24)+1;
  const alpha=(n)=>n===40?.4:n===65?.65:1;
  function begin(){
    field.fill(0);risk=nearby=false;
    const p=G.ME;
    on=!!p&&!p.down&&CTRL.alerts!==false;
    if(!on)return;
    for(const q of G.PL)if(q!==p&&!q.down&&(!q.rm||q.rm===G.room)&&(q.x-p.x)**2+(q.y-p.y)**2<65**2)nearby=true;
    for(const b of G.bullets){
      if(b.own!=="e"||b.x<0||b.x>=VW||b.y<0||b.y>=VH)continue;
      const d=(b.x-p.x)**2+(b.y-p.y)**2;
      if(d>175**2)continue;
      if(d<94**2)risk=true;
      const i=index(b.x,b.y);
      for(let j=i-stride;j<=i+stride;j+=stride){field[j-1]=field[j]=field[j+1]=1;}
    }
    for(const it of G.pickups)if((it.kind==="ebomb"||it.kind==="warn"||it.kind==="fuse")&&
      (it.x-p.x)**2+(it.y-p.y)**2<(it.r+p.r+30)**2)risk=true;
  }
  function dim(x,y){return on&&field[index(x,y)]===1;}
  function opacity(mine,x,y){
    return alpha(mine?CTRL.selfFX:CTRL.teamFX)*(dim(x,y)?.39:1);
  }
  const ink="#160e24";
  function outline(color,w){
    cx.strokeStyle=ink;cx.lineWidth=w+2;cx.stroke();
    cx.strokeStyle=color;cx.lineWidth=w;cx.stroke();
  }
  // 只給逼近的高速彈加尾跡，方向與目前速度一致。冰彈的四角在靜止時也能辨認。
  function trails(){
    if(!on)return;
    const p=G.ME;
    cx.save();cx.lineCap="butt";cx.beginPath();
    let fast=false;
    for(const b of G.bullets){
      if(b.own!=="e")continue;
      const dx=p.x-b.x,dy=p.y-b.y,v=b.vx*b.vx+b.vy*b.vy;
      if(!(v>210*210)||dx*dx+dy*dy>190**2||dx*b.vx+dy*b.vy<=0)continue;
      const s=Math.sqrt(v),start=(b.r*1.3+1)/s,end=start+Math.min(17,s*.036)/s;
      cx.moveTo(b.x-b.vx*start,b.y-b.vy*start);cx.lineTo(b.x-b.vx*end,b.y-b.vy*end);fast=true;
    }
    if(fast)outline(CTRL.contrast?"#fff368":"#ffaf74",1.6);
    cx.beginPath();let frost=false;
    for(const b of G.bullets)if(b.own==="e"&&(b.slow||b.freeze)){
      const x=b.x,y=b.y,r=b.r*1.3+5;
      if((p.x-x)**2+(p.y-y)**2>220**2)continue;
      cx.moveTo(x-r,y);cx.lineTo(x+r,y);cx.moveTo(x,y-r);cx.lineTo(x,y+r);frost=true;
    }
    if(frost)outline("#9ffaff",2);
    cx.restore();
  }
  function hazards(){
    if(!on)return;
    cx.save();cx.lineCap="butt";
    for(const it of G.pickups){
      const safe=it.kind==="safe";
      if(it.gone||(!safe&&it.kind!=="ebomb"&&it.kind!=="warn"&&it.kind!=="fuse"))continue;
      const {x,y,r}=it;
      const fill=safe?1:Math.min(1,Math.max(0,1-it.t/(it.t0||.9)));
      cx.beginPath();cx.arc(x,y,r,0,TAU);
      outline(safe?"#55ffcf":CTRL.contrast?"#fff368":"#ff6454",1.5);
      if(!safe){
        cx.beginPath();cx.arc(x,y,Math.max(1,r-4),-TAU/4,TAU*(fill-.25));
        outline("#ffe39c",2);
      }
      cx.beginPath();
      for(const d of [-1,1]){
        cx.moveTo(x+d*(r-6),y);cx.lineTo(x+d*(r+4),y);
        cx.moveTo(x,y+d*(r-6));cx.lineTo(x,y+d*(r+4));
      }
      outline(safe?"#dffff0":"#fff2cd",2);
    }
    for(const t of G.temps)if(t.kind==="lava"&&t.warn>0&&t.tx>=0){
      const x=t.tx*T+T/2,y=t.ty*T+T/2;
      cx.beginPath();cx.moveTo(x-6,y-6);cx.lineTo(x+6,y+6);cx.moveTo(x+6,y-6);cx.lineTo(x-6,y+6);
      outline("#ffca75",2);
    }
    cx.restore();
  }
  function charge(e){
    if(!on||!Number.isFinite(e.aimA))return;
    cx.save();cx.translate(e.x,e.y);cx.rotate(e.aimA);
    cx.beginPath();
    for(let i=0;i<3;i++){
      const x=e.r+14+i*19;
      cx.moveTo(x-6,-6);cx.lineTo(x,0);cx.lineTo(x-6,6);
    }
    outline(CTRL.contrast?"#fff368":"#ffbc84",2.4);cx.restore();
  }
  function marker(){
    if(!on||!nearby&&!risk)return;
    const p=G.ME,r=p.inMech?32:24;
    cx.save();cx.translate(Math.round(p.x),Math.round(p.y));
    cx.beginPath();
    for(const x of [-1,1])for(const y of [-1,1]){
      cx.moveTo(x*(r-6),y*r);cx.lineTo(x*r,y*r);cx.lineTo(x*r,y*(r-6));
    }
    outline("#92ffdc",2);
    if(nearby){
      cx.beginPath();cx.moveTo(-5,-r-6);cx.lineTo(0,-r-1);cx.lineTo(5,-r-6);
      outline("#ffeda2",3);
    }
    cx.restore();
  }
  return {begin,dim,opacity,hazards,charge,trails,marker,get risk(){return risk;}};
})();
