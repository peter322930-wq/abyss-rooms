import { mouse } from './03_input.js';
import { G, cx, LANG, VW, VH, clamp, TAU } from './00_setup.js';
import { ACC, api, meta, saveNow } from './01_save.js';
import { DF, banner } from './04_run.js';
import { farmCrop, farmNow, farmPlotInfo, farmState, farmTime } from './04c_farm.js';
import { modal, hubToast, farmOpen } from './17_hub.js';
import { damageEnemy, burst } from './06c_damage.js';
import { NET } from './12_net.js';
// 製作台使用獨立欄位，時間以秒計。角色局內物件不保存敵人或房間參照。
G.forge = (() => {
  const recipes = DATA.forge, ids = Object.keys(recipes);
  const names = {wolf:"霜狼",titan:"熔心機甲",gear:"齒輪",core:"核心",sand:"時之砂"};
  const name = k => names[k] || DATA.weapons[k]?.name || farmCrop(k)?.name || k;
  const desc = k => k === "wolf" ? "互動騎乘，可開槍衝撞，技能鍵下馬" : k === "titan" ? "每層一次，裝甲維持 25 秒，技能齊射導彈" : DATA.weapons[k].desc;
  const clean = (x, cap=9999) => Math.min(cap,Math.max(0,Math.floor(Number(x)||0)));
  function stock() {
    const v=meta.forge || {};
    const flags=(o,keys)=>Object.fromEntries(keys.filter(k=>!!o?.[k]).map(k=>[k,1]));
    const made=flags(v.made,ids);
    const select=kind=>made[v[kind]] && recipes[v[kind]]?.kind===kind ? v[kind] : "";
    const f=farmState(), dishes=Object.keys(DATA.farm.dishes);
    return {gear:clean(v.gear),core:clean(v.core),sand:clean(v.sand),made,
      plans:{...flags(v.plans,ids),...made},first:flags(v.first,[1,2,3,4]),
      cooked:{...flags(v.cooked,dishes),...flags(f.dish,dishes)},
      weapon:select("weapon"),mount:select("mount"),mech:select("mech"),
      job:ids.includes(v.job?.id)&&Number.isFinite(v.job.end)?{id:v.job.id,end:v.job.end}:null};
  }
  function cooked(k){if(DATA.farm.dishes[k]){const s=stock();s.cooked[k]=1;meta.forge=s;}}
  const costs=k=>Object.entries(recipes[k]).filter(([id])=>id!=="kind"&&id!=="sec");
  const bin=(s,f,k)=>k==="gear"||k==="core"?s:f.bag;
  const enough=(s,f,k)=>costs(k).every(([id,n])=>(bin(s,f,id)[id]||0)>=n);
  function local(act,id,plot){
    if(ACC.on)return false;
    const s=stock(),f=farmState(),now=Math.floor(farmNow()),r=ids.includes(id)?recipes[id]:null;
    if(act==="craft"){
      if(!r||s.job||s.made[id]||!s.plans[id]||!enough(s,f,id))return false;
      for(const [k,n] of costs(id))bin(s,f,k)[k]-=Number(n);
      s.job={id,end:now+r.sec};
    }else if(act==="collect"){
      if(!s.job||s.job.id!==id||now<s.job.end)return false;
      s.made[id]=1;s.job=null;
    }else if(act==="equip"){
      if(!r||!s.made[id])return false;
      s[r.kind]=s[r.kind]===id?"":id;
    }else if(act==="rush"){
      if(!s.sand||!s.job||s.job.id!==id||s.job.end<=now)return false;
      s.sand--;s.job.end=Math.max(now,s.job.end-300);
    }else if(act==="grow"){
      const p=f.plots[plot];if(!Number.isInteger(plot)||!p||!s.sand||farmPlotInfo(p).ready)return false;
      s.sand--;p.t-=300;
    }else return false;
    meta.forge=s;meta.farm=f;saveNow();return true;
  }
  let busy=false;
  async function act(op,id,plot=-1){
    if(busy)return;busy=true;
    try{
      if(ACC.on){if(!ACC.ok)throw Error("offline");await api("forge",{act:op,id,plot});}
      else if(!local(op,id,plot))throw Error("invalid");
    }catch{hubToast("操作未完成，請確認材料與進度");}
    finally{busy=false;}
  }
  function equip(){
    if(NET.role||G.R.daily||G.R.modRun)return;
    const s=stock(),p=G.ME;
    if(s.weapon&&!p.weapons.includes(s.weapon)){
      if(p.weapons[0]===DATA.start.weapon)p.weapons[0]=s.weapon;
      else if(p.weapons.length<2)p.weapons.unshift(s.weapon);
    }
    if(s.mount)p.mountKey=s.mount;
    if(s.mech)p.mechKey=s.mech;
  }
  // 每位玩家只在結算收一次。房客使用房主送來的同一份戰利品，不在本地重抽。
  const allowed=()=>G.R&&!G.R.daily&&!G.R.modRun&&!G.R.sandbox&&!DF().ultra;
  const empty=()=>({gear:0,core:0,sand:0,plans:{},first:{}});
  function loot(e,boss=false){
    if(!allowed()||NET.role==="guest"||G.R.floor>4)return;
    const r=G.R, n=r.floor, w=r.work??=empty(), elite=!!e?.elite;
    r.workRoll??=(r.seed||7)%2147483646+1;
    const rand=()=>((r.workRoll=r.workRoll*16807%2147483647)/2147483647);
    const gear=boss?5:elite?3:rand()<.42?1:0,core=boss?1:elite&&rand()<.25?1:0;
    w.gear=Math.min(64*r.depth,w.gear+gear);w.core=Math.min(6*r.depth,w.core+core);
    if(boss){
      const key=r.depth+"-"+n;
      if(!r.sandRooms)r.sandRooms={};
      if(!r.sandRooms[key]){w.sand+=[0,1,2,3,5][n];r.sandRooms[key]=1;}
    }
    if(!boss&&gear)G.texts.push({x:e.x,y:e.y-22,t:"⚙ +"+gear,c:"#fbd57e",life:.65});
    if(!ACC.on){
      const s=boss?stock():null;
      const first=boss&&!s.first[n]&&!w.first[n];
      if(boss&&meta.runs>3)w.first[n]=1;
      if(meta.runs>3&&(first||rand()<(boss?.38:elite?.045:.003))){
        const have=s||stock(), pool=ids.filter(k=>!have.plans[k]&&!w.plans[k]);
        if(pool.length&&Object.keys(w.plans).length<2*r.depth){
          const k=pool[Math.floor(rand()*pool.length)];w.plans[k]=1;
          G.texts.push({x:VW/2,y:VH/2-112,t:"✧ "+name(k)+" · "+label.plan,c:"#82edff",life:3});
        }
      }
    }
  }
  function settle(w=G.R?.work){
    if(!allowed()||ACC.on||!w||G.R.workPaid)return;
    const s=stock(),d=clean(G.R.depth,999)||1;
    for(const [k,max] of [["gear",64],["core",6],["sand",8]])s[k]=clean(s[k]+clean(w[k],d*Number(max)));
    if(meta.runs>3){
      const pool=ids.filter(k=>w.plans?.[k]).slice(0,d*2);
      for(const k of pool)s.plans[k]=1;
      for(let i=1;i<=4;i++)if(w.first?.[i])s.first[i]=1;
    }
    G.R.workPaid=1;meta.forge=s;saveNow();
  }
  function summary(w){
    if(!w||ACC.on||!allowed())return "";
    const plans=ids.filter(k=>w.plans?.[k]&&meta.runs>3).map(name);
    return "<br>"+[...["gear","core","sand"].filter(k=>clean(w[k])).map(k=>name(k)+" +"+clean(w[k])),...plans].join("　");
  }
  const label={plan:"藍圖",gear:"齒輪",core:"核心",sand:"時之砂",make:"開始製作",take:"領取成品",on:"已裝備",off:"帶出門",locked:"未取得藍圖",rush:"時之砂 −1 · 加速 5 分鐘",show:"展示台",book:"收藏手冊",box:"倉庫",title:"藍圖工坊"};
  const el=(tag,text="",style="")=>{const x=document.createElement(tag);x.textContent=text;x.style.cssText=style;return x;};
  function btn(parent,text,fn,disabled=false){
    const b=el("button",text,"min-height:36px;margin:3px 4px 3px 0;padding:6px 10px;font-size:15px;white-space:normal;line-height:1.35;flex:none");
    b.className="hubBtn";b.disabled=disabled;b.onclick=fn;parent.appendChild(b);return b;
  }
  function materials(b,s){
    const row=el("div","","display:flex;gap:8px;flex-wrap:wrap;margin:8px 0");
    for(const k of ["gear","core","sand"]){
      const item=el("span","","display:flex;align-items:center;gap:5px;background:#0e252b;border:1px solid #43605f;padding:4px 10px;color:#ffdda0");
      item.append(icon(k),el("span",name(k)+" ×"+s[k]));row.append(item);
    }
    b.append(row);
  }
  function crop(b,i){
    const s=stock();
    btn(b,label.rush,async()=>{await act("grow","",i);if(b.isConnected)farmOpen("plot",i);},!s.sand);
  }
  function store(b){materials(b,stock());btn(b,label.title,()=>open());btn(b,label.book,()=>open("book"));}
  function open(tab="craft"){
    const s=stock(),f=farmState();
    const b=modal(label.title,"擊敗守護者收集時之砂。第 4 局起，首次擊敗各區守護者必得藍圖。");
    b.parentElement.style.width="min(820px,94vw)";
    const nav=el("div","","display:flex;gap:4px;flex-wrap:wrap");
    btn(nav,label.plan,()=>open());btn(nav,label.show,()=>open("w_show"));btn(nav,label.book,()=>open("book"));btn(nav,label.box,()=>farmOpen("store"));
    b.append(nav);materials(b,s);
    if(tab==="book"&&G.folio){G.folio.book(b,s);return;}
    const handle=(op,k)=>async()=>{const y=b.scrollTop;await act(op,k);if(!b.isConnected)return;open(tab);const body=document.querySelector(".hubModal .hubBody");if(body)body.scrollTop=y;};
    if(s.job){
      const job=el("div","","background:#33243a;border:2px solid #bb8669;padding:8px;margin:7px 0;color:#ffe0ae;display:flex;align-items:center;gap:8px;flex-wrap:wrap");
      const k=s.job.id,t=el("strong",name(k),"flex:auto"),bar=el("progress","","width:100%;height:9px;accent-color:#efba70");
      const left=()=>Math.max(0,Math.ceil(s.job.end-farmNow()));
      job.append(t);
      if(left())btn(job,label.rush,handle("rush",k),!s.sand);
      else btn(job,label.take,handle("collect",k));
      job.append(bar);b.append(job);
      const initial=left();
      const tick=()=>{if(!b.isConnected)return;const n=left();if(initial&&!n){open(tab);return;}
        t.textContent=name(k)+"　"+(n?farmTime(n):label.take);bar.value=1-n/recipes[k].sec;
        if(n)setTimeout(tick,600);};tick();
    }
    const cards=el("div","","display:grid;gap:9px;grid-template-columns:repeat(auto-fit,minmax(min(100%,214px),1fr))");b.append(cards);
    for(const k of ids){
      const r=recipes[k],owned=s.made[k],known=s.plans[k],worn=s[r.kind]===k;
      if(tab==="w_show"&&!owned)continue;
      const tile=el("section","","padding:10px;background:linear-gradient(135deg,#19363b,#101b27);border:2px solid "+(worn?"#efbf6c":known?"#588c87":"#344452")+";display:flex;flex-direction:column;gap:5px;justify-content:space-between");
      tile.dataset.plan=k;
      const header=el("div","","display:flex;align-items:center;gap:10px;color:#ffe6ab;font-size:18px");
      header.append(icon(k,48),el("strong",name(k)));tile.append(header,el("span",desc(k),"font-size:14px;line-height:1.45;color:#c0dfd9"));
      if(owned){btn(tile,worn?"✓ "+label.on:label.off,handle("equip",k));}
      else{
        const list=el("div","","font-size:14px;line-height:1.6");
        for(const [c,n] of costs(k)){
          const v=bin(s,f,c)[c]||0;list.append(el("span",name(c)+" "+v+"/"+n+"　","display:inline-block;color:"+(v>=n?"#99efbe":"#ffaf98")));
        }
        tile.append(list,el("small","◷ "+farmTime(r.sec),"color:#adcad4"));
        btn(tile,known?label.make:label.locked,handle("craft",k),!known||!!s.job||!enough(s,f,k));
      }
      cards.append(tile);
    }
    if(!cards.childElementCount)b.append(el("p","製成後可在這裡選擇出戰裝備。"));
  }
  // 繪製帶深色輪廓的低解析度圖示，UI 與戰場共用。
  const sprites={
    gear:["....ggg....",".gg.gyg.gg.",".gyyyyyyyg.","..ygddgyy..","gygd...dgyg","gygd...dgyg","gygd...dgyg","..yygdgyy..",".gyyyyyyyg.",".gg.gyg.gg.","....ggg...."],
    sand:[".yyyyyyy.",".g.....g.",".gwwwwwg.","..gyyyg..","...gyg...","....y....","...gyg...","..g.y.g..",".g.yyy.g.",".gyyyyyg.",".yyyyyyy."],
    core:["....cc....","...cwwc...","..cwwttc..",".cwwttbbc.","cwwttbbppc","ctttbbpppc",".ctbbpppc.","..cbpppc..","...cppc...","....cc...."],
    halo:["....ccwwwc....","..ccwwttttcc..",".cwttb....btc.",".wtb...g...tc.","cwt...gyg...tc","ct...gg.gg..tc","ct..gy...yg.tc","ct...gg.gg..tc",".tb...gyg..bc.",".ctb...g..btc.","..cttbbbbtc...","....ccctcc...."],
    mortar:["..................","...........kkkkkk.","........kkkhshhhk.","...kkkkkhsssbhhsk.","..kggggghshhbhssk.","..kysyggssssbhhsk.","..kgddggdbbbbbbkk.","...kkhhhhkkkkkk...","....kbbhk..kk.....","...khbbk..........","...kkkk..........."],
    quake:["..............gggg..",".............gyhhyg.",".............gsccsg.",".............gsbbsg.",".............gyhhyg.","..gggggggggggyccccyg",".yhhshhshhshhyytttyg","..gggggggggggyccccyg",".............gyhhyg.",".............gsbbsg.","............gyyyyyyg","............hssssssh"]
  };
  const colors={g:"#ae5c31",y:"#ffce63",d:"#452635",w:"#fffbe5",c:"#91fffb",t:"#35c8d2",b:"#22628a",p:"#6348a5",k:"#100f22",h:"#e2d3b5",s:"#67718c"};
  const cache={};
  function sprite(k){
    if(cache[k])return cache[k];
    const rows=sprites[k]||sprites.core,cv=document.createElement("canvas");cv.width=Math.max(...rows.map(l=>l.length))+2;cv.height=rows.length+2;
    const c=cv.getContext("2d");
    for(const outline of [true,false])rows.forEach((row,y)=>[...row].forEach((v,x)=>{
      if(colors[v]){c.fillStyle=outline?"#0a0d19":colors[v];if(outline)c.fillRect(x,y,3,3);else c.fillRect(x+1,y+1,1,1);}
    }));
    cache[k]=cv;return cv;
  }
  function icon(k,size=24){
    const cv=el("canvas","","width:"+size+"px;height:"+size+"px;image-rendering:pixelated");
    cv.width=cv.height=size;
    const c=cv.getContext("2d"),img=sprite(k),m=Math.min(size/img.width,size/img.height);
    c.imageSmoothingEnabled=false;c.drawImage(img,(size-img.width*m)/2,(size-img.height*m)/2,img.width*m,img.height*m);return cv;
  }
  const shots=new WeakMap();
  function active(){return shots.get(G.room)||[];}
  function attack(p,w,scale){
    const k=p.weapons[p.wi];if(!recipes[k])return false;
    const list=active(),a=p.aim,x=p.x,y=p.y;
    let range=w.range;
    if(k==="mortar"){
      const target=G.enemies.filter(e=>!e.dead&&e.spawn<=0).sort((l,r)=>Math.hypot(l.x-x,l.y-y)-Math.hypot(r.x-x,r.y-y))[0];
      if(G.usingMouse)range=Math.hypot(mouse.x-x,mouse.y-y);
      else if(target)range=Math.hypot(target.x-x,target.y-y);
      range=clamp(range,36,w.range);
    }
    const dmg=w.dmg*p.dmgMul*scale*(w.melee?(p.sharp??1):1);
    const obj={x,y,ox:x,oy:y,tx:clamp(x+Math.cos(a)*range,20,VW-20),ty:clamp(y+Math.sin(a)*range,20,VH-20),k,t:0,p,dmg,hit:new Set(),back:false};
    list.push(obj);shots.set(G.room,list);
    if(k==="quake"){pulse(obj,125,true);G.shake=Math.max(G.shake,5);}
    if(k==="halo")p.fireT=1.8;
    return true;
  }
  function pulse(q,rad,stun){
    for(const e of G.enemies)if(!e.dead&&e.spawn<=0&&Math.hypot(e.x-q.x,e.y-q.y)<e.r+rad){
      damageEnemy(e,q.dmg,false,true,{wid:q.k});if(stun&&!e.boss)e.quakeT=.55;
    }
    if(stun)G.bullets=G.bullets.filter(b=>b.own==="p"||Math.hypot(b.x-q.x,b.y-q.y)>rad+b.r);
    burst(q.x,q.y,DATA.weapons[q.k].color,16);
  }
  function tick(p,dt){
    if(!shots.has(G.room))return;
    const all=active();
    for(let i=all.length-1;i>=0;i--){
      const q=all[i];if(q.p!==p)continue;
      const prev=q.t;q.t+=dt;
      if(q.k==="halo"){
        const d=Math.hypot(q.x-(q.back?p.x:q.tx),q.y-(q.back?p.y:q.ty)),a=Math.atan2((q.back?p.y:q.ty)-q.y,(q.back?p.x:q.tx)-q.x);
        const step=Math.min(d,(q.back?645:510)*dt);q.x+=Math.cos(a)*step;q.y+=Math.sin(a)*step;
        for(const e of G.enemies)if(!e.dead&&e.spawn<=0&&!q.hit.has(e)&&Math.hypot(e.x-q.x,e.y-q.y)<e.r+14){
          q.hit.add(e);damageEnemy(e,q.dmg,false,true,{wid:q.k});
        }
        if(!q.back&&step>=d){q.back=true;q.hit.clear();}
        else if(q.back&&(d-step<12||q.t>1.8)){if(p.weapons[p.wi]===q.k)p.fireT=0;all.splice(i,1);}
      }else{
        if(q.k==="mortar"&&q.t>=.62&&prev<.62){q.x=q.tx;q.y=q.ty;pulse(q,85,false);}
        if(q.t>(q.k==="mortar"?.91:.35))all.splice(i,1);
      }
    }
    if(!all.length)shots.delete(G.room);
  }
  function draw(){
    if(!shots.has(G.room))return;
    for(const q of active()){
      cx.save();cx.imageSmoothingEnabled=false;
      if(q.k==="halo"){
        cx.translate(q.x,q.y);cx.rotate(q.t*13);cx.drawImage(sprite("halo"),-15,-15,30,30);
      }else{
        const m=q.k==="mortar",t=m?q.t-.62:q.t;
        const x=m?q.tx:q.x,y=m?q.ty:q.y;
        const rad=(m?85:125)*(t<0?.55:Math.min(1,.12+t*4));
        cx.strokeStyle=t<0?"#ffe997":"#ffbb77";cx.lineWidth=2;cx.globalAlpha=t<0?.85:Math.max(0,1-t*3);
        if(t<0)cx.setLineDash([5,5]);cx.beginPath();cx.arc(x,y,rad,0,TAU);cx.stroke();
        if(t<0){const u=q.t/.62;cx.drawImage(sprite("core"),q.ox+(x-q.ox)*u-8,q.oy+(y-q.oy)*u-90*4*u*(1-u)-8,16,16);}
      }
      cx.restore();
    }
  }
  function held(w,off){
    const p=G.P,k=p.weapons[p.wi];if(!recipes[k])return false;
    if(k==="halo"&&active().some(q=>q.p===p&&q.k===k))return true;
    const img=sprite(k);cx.save();cx.imageSmoothingEnabled=false;cx.translate(p.x,p.y);cx.rotate(p.aim+off);
    if(Math.cos(p.aim)<0)cx.scale(1,-1);cx.drawImage(img,6,-img.height,img.width*2,img.height*2);cx.restore();return true;
  }
  return {open,store,crop,stock,act,cooked,equip,loot,settle,summary,attack,draw,tick,held,sprite,sprites,icon,name};
})();

// 館藏統計是已取得的種類，不是目前背包的份數。
G.folio=(()=>{
  function counts(){
    const s=G.forge.stock();
    return {cookBook:Object.keys(s.cooked).length,planBook:Object.keys(s.plans).length};
  }
  function book(b,s){
    for(const cooking of [false,true]){
      const items=cooking?DATA.farm.dishes:DATA.forge,found=cooking?s.cooked:s.plans;
      const keys=Object.keys(items);
      const title=document.createElement("h4");
      title.textContent=(cooking?"料理圖鑑":"藍圖圖鑑")+"　"+Object.keys(found).length+" / "+keys.length+(keys.every(k=>found[k])?"　★":"");
      b.append(title);
      for(const k of keys){
        const item=items[k],row=document.createElement("div");
        row.style.cssText="display:flex;align-items:center;gap:10px;padding:7px 5px;border-top:1px solid #345155;font-size:15px;line-height:1.5;color:"+(found[k]?"#ffe6ae":"#a4b9c9");
        if(!cooking)row.append(G.forge.icon(k,38));
        const detail=document.createElement("span");
        detail.textContent=(found[k]?"✓ ":"◇ ")+(cooking?item.name:G.forge.name(k));
        if(cooking){
          const line=document.createElement("div");
          line.textContent=Object.entries(item.need).map(([id,n])=>farmCrop(id).name+" ×"+n).join(" · ")+"　"+item.desc;
          line.style.cssText="font-size:13px;color:#bed3d0";detail.append(line);
        }
        row.append(detail);b.append(row);
      }
    }
  }
  function exhibit(ctx,k,x,y,scale){
    if(!meta.forge?.made?.[k])return;
    const im=G.forge.sprite(k);
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#05152696";ctx.fillRect(x-12*scale,y-2*scale,24*scale,4*scale);
    ctx.drawImage(im,x-im.width*scale/2,y-im.height*scale,im.width*scale,im.height*scale);ctx.restore();
  }
  function card(ctx){exhibit(ctx,"wolf",155,206,5);exhibit(ctx,"titan",915,206,5);}
  return {counts,book,exhibit,card};
})();
