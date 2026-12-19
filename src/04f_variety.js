import { G, cx } from './00_setup.js';
import { NET } from './12_net.js';
import { setState } from './11_panels.js';
import { burst } from './06c_damage.js';
G.variety=(()=>{
  const stories=[
    "月井浮起一枚生鏽的銀幣。",
    "苔庭的守夜人伸出空碗。",
    "霜鏡裡的你，傷口已經癒合。",
    "熔爐還留著最後一點餘火。",
    "石門後，有人用指節敲了三下。",
    "迷路的霜狼叼來一袋錢。",
    "無名墓碑前，鈴蘭開了。",
    "星圖少了一顆指路的星。",
    "渡船人只載有影子的人。",
    "黑市商人攤開一張舊契約。",
    "裂開的護符裡傳出心跳聲。",
    "老凱的背包裡藏著一封家書。"
  ];
  function plan(){
    const r=G.R;
    if(NET.role||r.modRun||r.endless||r.daily||r.sandbox)return;
    const rooms=[...G.floorMap.values()].filter(c=>c.type==="normal"&&!c.curse&&!c.trial&&!c.altar&&!c.spring&&!c.lore&&!c.waves);
    const seed=(r.seed+Math.imul(r.depth,2654435761))>>>0;
    if(rooms.length)rooms[(seed>>>8)%rooms.length].encounter=1+seed%stories.length;
  }
  function offer(){
    const c=G.room,p=G.ME,i=c.encounter-1;
    if(!stories[i]||c.eventDone||NET.role||!c.cleared||!p||p.down)return;
    const box=document.getElementById("choiceCards"),h=document.querySelector("#choice h2");
    box.replaceChildren();
    const old=h?.textContent;
    if(h)h.textContent="✧ "+stories[i];
    /** @type {[string,string,()=>boolean,()=>void][]} */
    const actions=[
      ["獻血換金", "♥ −1   🪙 +18",()=>p.hp>1,()=>{p.hp--;p.coins+=18;}],
      ["祈願", "🪙 −8   ♥ +2",()=>p.coins>=8&&p.hp<p.maxHp,()=>{p.coins-=8;p.hp=Math.min(p.maxHp,p.hp+2);}],
      ["重鑄", "🪙 −15   🛡 MAX +1",()=>p.coins>=15,()=>{p.coins-=15;p.maxShield++;p.shield++;}],
      ["締約", "♥ −1   ⚔ +5%",()=>p.hp>1,()=>{p.hp--;p.dmgMul*=1.05;}],
      ["休息", "♥ +1",()=>p.hp<p.maxHp,()=>{p.hp++;}],
      ["離開", "→",()=>true,()=>{}]
    ];
    for(const k of [...[[0,2],[1,3],[4,2],[2,3],[0,4],[4,1],[3,4],[0,1],[1,2],[0,3],[2,4],[4,0]][i],5]){
      const [name,detail,ok,apply]=actions[k],btn=document.createElement("button");
      btn.className="card";btn.style.cssText="min-height:84px;padding:14px;white-space:pre-line;line-height:1.6;color:#ffe6a4;background:#142838;border:2px solid #bf9762";
      btn.textContent=name+"\n"+detail;btn.disabled=!ok();if(btn.disabled)btn.style.opacity=".48";
      btn.onclick=()=>{
        if(c!==G.room||c.eventDone||!ok())return;
        c.eventDone=true;apply();if(h)h.textContent=old;
        box.replaceChildren();setState("play");
      };
      box.append(btn);
    }
    setState("choice");
  }
  const forms={frost:["frostheart","永凍法杖","#84ffff"],pistol:["burn","燼星手槍","#ff9251"],shotgun:["bounce","流星霰彈","#cc98ff"]};
  function form(p){
    const f=forms[p.weapons[p.wi]];
    return f&&p.relics.includes(f[0])?f:null;
  }
  function evolve(p,b){
    const f=form(p);if(!f)return;
    b.color=f[2];b.dmg*=1.25;
    if(b.wid==="frost"){b.chill=2;b.pierce++;}
    if(b.wid==="pistol")b.blast+=36;
    if(b.wid==="shotgun")b.homing+=3;
    burst(b.x,b.y,f[2],2);
  }
  function marked(e,dmg,src){
    if(src&&G.P?.hunter&&!G.enemies.some(q=>q.hunt&&!q.dead))e.hunt=true;
    return e.hunt?dmg*1.25:dmg;
  }
  function transfer(e){
    if(!e.hunt)return;
    let near=null,best=Infinity;
    for(const q of G.enemies)if(!q.dead&&q!==e){
      const d=(q.x-e.x)**2+(q.y-e.y)**2;if(d<best){best=d;near=q;}
    }
    if(near)near.hunt=true;
  }
  const grazed=new WeakMap();
  function pass(b,p){
    if(!(p.grazer||p.recycle)||p.down||b.life<=0||b.own!=="e")return;
    const gap=Math.hypot(p.x-b.x,p.y-b.y)-p.r-b.r+3;
    if(p.recycle&&p.rollT>0&&gap<=2){
      const a=Math.atan2(-b.vy,-b.vx);
      Object.assign(b,{own:"p",pp:p,vx:420*Math.cos(a),vy:420*Math.sin(a),hit:new Set(),homing:9,
        life:1.6,dmg:Math.max(4,b.dmg*3)*p.dmgMul,pierce:0,bounce:0,blast:0,seed:null,orb:null,phase:false,color:"#75ffcf"});
      G.P=p;burst(b.x,b.y,b.color,5);return;
    }
    if(!p.grazer||p.rollT>0||gap<=0||gap>11||(b.x-p.x)*b.vx+(b.y-p.y)*b.vy<0)return;
    if(!grazed.has(b))grazed.set(b,new Set());
    if(grazed.get(b).has(p))return;
    grazed.get(b).add(p);p.charge=Math.min(3,(p.charge||0)+1);
    G.texts.push({x:p.x,y:p.y-28,t:"✦ ×"+p.charge,c:"#72ffeb",life:.55});
  }
  function draw(e){
    if(!e.hunt||e.dead)return;
    cx.save();cx.translate(Math.round(e.x),Math.round(e.y-e.r-18));
    for(let n=0;n<3;n++){cx.fillStyle=["#360e29","#ff5676","#ffe585"][n];for(let i=0;i<4-n;i++)cx.fillRect(-8+i*2+n*2,i*2+n,16-4*i-4*n,2);}
    cx.restore();
  }
  return {plan,offer,evolve,title:p=>form(p)?.[1],marked,transfer,pass,draw};
})();
