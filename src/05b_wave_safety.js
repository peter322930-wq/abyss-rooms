import { G, T, RW, RH, VH } from './00_setup.js';
import { rmOf, waveCellFits } from './05_rooms.js';

// 抽樣完成後才分配位置。只修改這一波的座標，失敗時不留下半套移動。
G.waveGuard = (() => {
  let last = null;
  function arrange(c, start = 0) {
    const team = G.PL.filter(p => !p.down && rmOf(p) === c);
    const fresh = G.enemies.slice(start);
    if (!team.length || !fresh.length || c.type !== "normal" || !G.R.waveSafety || G.R.daily || G.R.modRun) return;
    const hazards = (G.pickups || []).filter(i => !i.gone && ["warn","fuse","ebomb"].includes(i.kind));
    const temps = (G.temps || []).filter(t => !t.gone && t.life > 0);
    const walls = new Set(temps.filter(t => t.kind === "icewall" || t.kind === "pwall").map(t => t.ty * RW + t.tx));
    const dist2 = (p,x,y) => {
      const dy = Math.abs(p.y-y);
      return (p.x-x)**2 + (c.wrapY ? Math.min(dy,VH-dy) : dy)**2;
    };
    // 從玩家腳下找連通區。上下相連的房間也從另一側量距。
    const seen = new Uint8Array(RW * RH), queue = [], spots = [];
    function visit(x,y) {
      if (c.wrapY) y = (y+RH)%RH;
      if (x<1 || x>=RW-1 || (!c.wrapY && (y<1 || y>=RH-1))) return;
      const i=y*RW+x, v=c.grid[y][x];
      if (seen[i] || walls.has(i) || v===1 || v===2 || v===3 || v===6) return;
      seen[i]=1; queue.push(i);
    }
    for (const p of team) visit(Math.max(1,Math.min(RW-2,Math.floor(p.x/T))),Math.max(0,Math.min(RH-1,Math.floor(p.y/T))));
    for (let n=0;n<queue.length;n++) {
      const tx=queue[n]%RW,ty=Math.floor(queue[n]/RW);
      visit(tx-1,ty);visit(tx+1,ty);visit(tx,ty-1);visit(tx,ty+1);
    }
    const doors=c.doors||{};
    for (let ty=2;ty<RH-2;ty++) for (let tx=2;tx<RW-2;tx++) {
      if (!seen[ty*RW+tx] || c.grid[ty][tx]!==0) continue;
      if (Math.abs(tx+.5-RW/2)<1 && ((doors.n && ty<4)||(doors.s && ty>=RH-4))) continue;
      if (Math.abs(ty+.5-RH/2)<1 && ((doors.w && tx<4)||(doors.e && tx>=RW-4))) continue;
      const x=(tx+.5)*T,y=(ty+.5)*T;
      const gap=Math.min(...team.map(p=>dist2(p,x,y)));
      spots.push({tx,ty,x,y,gap});
    }
    const free = (s,e) => waveCellFits(c.grid,s.tx,s.ty,e) &&
      !temps.some(t => (Math.max(0,Math.abs(s.tx-t.tx)-.5)**2+Math.max(0,Math.abs(s.ty-t.ty)-.5)**2)*T*T < e.r**2) &&
      !hazards.some(t => dist2(t,s.x,s.y)<((t.r||0)+e.r)**2);
    // 大型菁英與支援怪較難擺，優先選擇。四人分散時才逐級縮短距離。
    const order = fresh.slice().sort((a,b)=> Number(!!b.d.support)-Number(!!a.d.support) || b.r-a.r);
    for (const [radius,support] of [[170,220],[150,185],[125,150],[100,120]]) {
      const used=G.enemies.slice(0,start).filter(e=>!e.dead), moves=[];
      for (const e of order) {
        let best=null, cost=Infinity;
        for (const s of spots) {
          if (s.gap <= (e.d.support?support:radius)**2) continue;
          const d=dist2(e,s.x,s.y);
          if (d>=cost || !free(s,e) || used.some(p=>dist2(p,s.x,s.y)<(p.r+e.r)**2 || (p.x===s.x&&p.y===s.y))) continue;
          best=s; cost=d;
          if (!cost) break;
        }
        if (!best) break;
        used.push({x:best.x,y:best.y,r:e.r});moves.push({e,s:best});
      }
      if (moves.length!==order.length) continue;
      let shifted=0, min=Infinity;
      for (const {e,s} of moves) {
        if (e.x!==s.x || e.y!==s.y) shifted++;
        e.x=s.x;e.y=s.y;min=Math.min(min,s.gap);
      }
      last={radius,support,shifted,min:Math.floor(Math.sqrt(min)),count:fresh.length};
      return true;
    }
    last={failed:true,count:fresh.length};
    return false;
  }
  return {arrange,stats:()=>last};
})();
