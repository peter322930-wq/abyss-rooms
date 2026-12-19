import { G, cx, isTouch, VW, VH } from './00_setup.js';
import { NET } from './12_net.js';
import { hits } from './06a_collision.js';
import { damageEnemy, burst } from './06c_damage.js';
import { banner } from './04_run.js';
// 只保存耐久、座標、房間鍵和冷卻。敵人的碰撞紀錄只活到離開房間。
G.rig = (() => {
  G.forge.sprites.wolf=[
   "..........................b....b....",
   ".........................bcb..bcb...",
   ".......c.................bcwbbcwb...",
   "....c.ct...........c....bcttctwwb...",
   "..ct.cwt...........tc..bttccwwcwtb..",
   ".cttwwt..........ctcccccbccwwkcywb..",
   ".ctwwtb...bbbbbbbcttcbbtbwwwkkgywwbb",
   "..ctwctbbbtcccttbbbbbbgybtccwwwwwkkb",
   "...cttwttcwwctdgggggggydttwwcccwwwb.",
   "....bttccwwwtdyyyyyyydgdbttccwwbbb..",
   ".....bbbcccttdgdppppdgdbttbttwwwcb..",
   ".......btwwctbdggyyggdbttctbttwcb...",
   "......btcwcttbbddggddbbtcwwtbbcb....",
   "......btcctbbbttbggbttttcctbb.b.....",
   "......btctbd..bbbbbbbbbbtttbb.......",
   ".....bctbbbd..........btctbpb.......",
   ".....btb..bb..........bttb.pb.......",
   "....bctb..bpb........bcttb.bpb......",
   "....bwwwb.bbbb.......bwwwb.bbbb.....",
   "....bbbbb............bbbbb.........."];
  const enabled=p=>p&&p===G.ME&&!NET.role&&G.R&&!G.R.daily&&!G.R.modRun;
  const roomKey=()=>[G.R.depth,G.R.floor,G.room.x,G.room.y].join("/");
  function park(p){
    const w=p.wolf;
    w.room=roomKey();
    for(const [dx,dy] of [[52,0],[-52,0],[0,48],[0,-48],[0,0]]){
      const x=p.x+dx,y=p.y+dy;
      if(x>30&&x<VW-30&&y>32&&y<VH-30&&!hits(x,y,12,"walk")){w.x=x;w.y=y;return;}
    }
    w.x=p.x;w.y=p.y;
  }
  function near(p){
    const w=p?.wolf;
    return enabled(p)&&w&&!p.ride&&!p.inMech&&!w.cd&&w.room===roomKey()&&Math.hypot(w.x-p.x,w.y-p.y)<66;
  }
  function ride(p){
    if(!near(p)||p.down||p.frozenT>0||p.grabId||p.jumpT>0||p.rollT>0)return false;
    p.ride=true;banner("霜狼 · 移動衝撞，按技能下馬");return true;
  }
  function skill(p){
    if(!enabled(p))return false;
    if(p.inMech)return G.titan.skill(p);
    if(!p.ride)return false;
    p.ride=false;park(p);return true;
  }
  function tick(p,dt){
    if(!enabled(p))return;
    if(p.mechKey)G.titan?.tick(p,dt);
    if(p.mountKey!=="wolf")return;
    const w=p.wolf??={hp:12,cd:0};
    if(w.cd>0){
      w.cd=Math.max(0,w.cd-dt);if(w.cd)return;
      w.hp=12;park(p);banner("霜狼已恢復");
    }
    if(!p.ride){if(w.room!==roomKey())park(p);return;}
    if(Math.hypot(p.inp.mx,p.inp.my)<.2&&!(p.rollT>0))return;
    for(const e of G.enemies){
      if(e.dead||e.spawn>0||e.ramAt>G.R.t||Math.hypot(e.x-p.x,e.y-p.y)>e.r+22)continue;
      e.ramAt=G.R.t+.72;damageEnemy(e,7*p.dmgMul,false,true);burst(e.x,e.y,"#9ae8ff",5);
    }
  }
  function hurt(p,n){
    if(!enabled(p)||n<=0)return false;
    if(p.inMech)return G.titan.hurt(p,n);
    if(!p.ride)return false;
    const w=p.wolf;w.hp=Math.max(0,w.hp-n);p.inv=.65;
    burst(p.x,p.y,"#8fe3ed",6);
    if(!w.hp){p.ride=false;w.cd=24;banner("霜狼負傷 · 24 秒後恢復");}
    return true;
  }
  function draw(p){
    if(!enabled(p))return false;
    if(p.inMech){G.titan.draw(p);return true;}
    const w=p.wolf;if(!w||w.cd||(!p.ride&&w.room!==roomKey()))return false;
    const x=p.ride?p.x:w.x,y=p.ride?p.y:w.y;
    const running=p.ride&&Math.hypot(p.inp.mx,p.inp.my)>.1;
    const phase=Math.sin(G.R.t*(running?18:3)),step=running?Math.round(phase*3):0;
    const img=G.forge.sprite("wolf");
    cx.save();cx.translate(Math.round(x),Math.round(y));cx.scale((p.ride?p.face:p.x<x?-1:1)||1,1);cx.imageSmoothingEnabled=false;
    cx.fillStyle="#06101988";cx.fillRect(-25,12,53,6);
    const dy=(running?-Math.abs(step):Math.round(phase))-23;
    cx.drawImage(img,0,0,38,16,-41,dy,76,32);
    cx.drawImage(img,0,16,19,6,-41+step,dy+32,38,12);cx.drawImage(img,19,16,19,6,-3-step,dy+32,38,12);
    cx.restore();if(p.ride)cx.translate(0,-17);
    return false;
  }
  function status(p){
    if(!enabled(p))return "";
    if(p.inMech)return G.titan.status(p);
    if(p.wolf?.cd>0)return "霜狼"+" "+Math.ceil(p.wolf.cd)+"s";
    if(p.ride)return "霜狼"+" "+p.wolf.hp+"/12  ·  "+(isTouch?"":"R ")+ "下馬";
    return "";
  }
  return {tick,near,ride,skill,hurt,draw,status};
})();
// 搭載機甲後才建立獨立的觸控按鈕。導彈保存在當前房間，不寫進續局資料。
G.titan=(()=>{
  G.forge.sprites.titan=[
   "...........y....y...........",
   ".....gg...gyg..gyg...gg.....",
   "....gysg..ghhhhhhg..gsyg....",
   "...ggbhsgghsssssshggshbgg...",
   "..gyyghsbgppppppppgbshgyyg..",
   ".gyhhhgsbbkccwwcckbbsghhhyg.",
   ".ghyyhgssbbttttttbbssghyyhg.",
   "ghgssgyghggbbssbbgghgygssghg",
   "gygddgygysyggggggysygygddgyg",
   "gysbbssggyyhhhhyyggssbbsyg",
   ".gbbbbgghsggyyyggshggbbbbg..",
   ".gsyysgghsgywwwygshggsyysg..",
   ".gyhhygbhsgywwwygshbgyhhyg..",
   "ghsssshgbbggyyyggbbghssssshg",
   "gshyyhsg.bttggggttb.gshyyhsg",
   "gsyggysg.bbhhhhbb..gsyggysg",
   "gbbssbbg.gysggsgyg.gbbssbbg.",
   ".ggbbgg.ghssbbsshg..ggbbgg..",
   "..bbbb..gsyyg.gyysg..bbbb...",
   ".......ghyyyg.gyyyhg........",
   ".......gbbbbg.gbbbbg........",
   "......gshhhhg.ghhhhsg.......",
   ".....gyyysssg.gsssyyyg......",
   ".....bbbbbbbb.bbbbbbbb......"];
  let button;
  const volleys=new WeakMap();
  const floor=()=>G.R.depth+"/"+G.R.floor;
  const legal=p=>p?.mechKey==="titan"&&p===G.ME&&!NET.role&&G.R&&!G.R.daily&&!G.R.modRun&&G.state==="play"&&!G.mapBig&&!p.down;
  function ui(){
    const p=G.ME;
    if(!legal(p)||p.inMech||p.mechFloor===floor()){if(button)button.hidden=true;return;}
    if(!button){
      button=document.createElement("button");button.id="callTitan";
      button.style.cssText="position:fixed;z-index:8;left:50%;top:max(env(safe-area-inset-top),5px);transform:translateX(-50%);font:14px Cubic11,sans-serif;background:#351e1c;color:#ffdc97;border:2px solid #da9451;padding:8px;touch-action:manipulation";
      button.textContent=(isTouch?"":"F · ")+"召喚機甲";
      button.onclick=call;document.body.append(button);
    }
    button.hidden=false;
  }
  function call(){
    const p=G.ME;if(!legal(p)||p.inMech||p.mechFloor===floor()||p.frozenT>0||p.grabId||p.jumpT>0||p.rollT>0)return;
    if(p.ride)G.rig.skill(p);
    p.mechFloor=floor();p.inMech={ttl:25,hp:34,cd:0};ui();burst(p.x,p.y,"#ffae55",16);
    banner("熔心機甲 · 按技能齊射導彈");
  }
  function exit(p){
    p.inMech=null;p.inv=Math.max(p.inv,.6);burst(p.x,p.y,"#ffb55e",10);ui();
  }
  function hurt(p,n){
    p.inMech.hp-=n;p.inv=.5;burst(p.x,p.y,"#ffb56e",5);
    if(p.inMech.hp<=0)exit(p);return true;
  }
  function skill(p){
    const s=p.inMech;if(s.cd>0||p.frozenT>0||p.grabId)return true;
    const targets=G.enemies.filter(e=>!e.dead&&e.spawn<=0).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
    if(!targets.length){banner("等待目標進入射程");return true;}
    s.cd=5;
    const list=[];
    for(let i=0;i<6;i++){
      const e=targets[i%targets.length];
      list.push({x:p.x+(i%2?20:-20),y:p.y-10,vx:(i%2?1:-1)*180,vy:-260,t:-i*.075,e});
    }
    volleys.set(G.room,list);return true;
  }
  function tick(p,dt){
    if(p.inMech){
      const s=p.inMech;s.ttl-=dt;s.cd=Math.max(0,s.cd-dt);
      if(s.ttl<=0||p.mechFloor!==floor())exit(p);
    }
    ui();
    const list=volleys.get(G.room);if(!list)return;
    for(let i=list.length-1;i>=0;i--){
      const m=list[i];m.t+=dt;if(m.t<0)continue;
      if(m.e.dead)m.e=G.enemies.find(e=>!e.dead&&e.spawn<=0)??m.e;
      const x=m.e.x-m.x,y=m.e.y-m.y,d=Math.max(1,Math.hypot(x,y));
      if(m.t>.12){m.vx=x/d*525;m.vy=y/d*525;}
      if((m.t>.12&&d<m.e.r+10+dt*525)||m.t>2){
        list.splice(i,1);burst(m.x,m.y,"#ffc174",10);
        for(const e of G.enemies)if(!e.dead&&Math.hypot(e.x-m.x,e.y-m.y)<e.r+46)damageEnemy(e,7*p.dmgMul,false,true);
      }else{m.x+=dt*m.vx;m.y+=dt*m.vy;}
    }
    if(!list.length)volleys.delete(G.room);
  }
  function rockets(){
    const list=volleys.get(G.room);if(!list)return;
    for(const m of list)if(m.t>=0){
      cx.save();cx.translate(m.x,m.y);cx.rotate(Math.atan2(m.vy,m.vx));
      cx.fillStyle="#ff713e";cx.fillRect(-17,-2,16,4);cx.fillStyle="#fffac9";cx.fillRect(-11,-1,9,2);
      cx.fillStyle="#271b24";cx.fillRect(-5,-5,14,10);cx.fillStyle="#ffe3a3";cx.fillRect(-3,-3,10,6);cx.fillStyle="#ee6036";cx.fillRect(5,-2,4,4);cx.restore();
    }
  }
  function draw(p){
    const img=G.forge.sprite("titan"),phase=Math.sin(G.R.t*15);
    const walk=Math.hypot(p.mx,p.my)>.1?Math.round(phase*3):0;
    cx.save();cx.translate(Math.round(p.x),Math.round(p.y));cx.scale(p.face||1,1);
    cx.imageSmoothingEnabled=false;cx.fillStyle="#07112088";cx.fillRect(-27,12,54,6);
    cx.drawImage(img,0,0,30,18,-30,-36-Math.abs(walk),60,36);
    for(let i=0;i<2;i++)cx.drawImage(img,15*i,18,15,8,-30+30*i,Math.min(0,walk*(i?1:-1))-2,30,16);
    cx.fillStyle="#271b24";cx.fillRect(-21,-46,42,6);cx.fillStyle="#ffb854";cx.fillRect(-20,-45,Math.ceil(p.inMech.hp*40/34),4);
    cx.restore();
  }
  const status=p=>"熔心機甲"+" "+Math.ceil(p.inMech.ttl)+"s · "+(isTouch?"":"R ")+"導彈齊射"+" "+(p.inMech.cd>0?Math.ceil(p.inMech.cd)+"s":"✓");
  addEventListener("keydown",e=>{if(e.code==="KeyF"&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)call();});
  return {ui,call,skill,tick,draw,status,rockets,hurt};
})();
