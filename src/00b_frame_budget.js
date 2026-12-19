import { G, CTRL } from './00_setup.js';

// 只管畫面。保留彈體、判定、遊戲時間、網路快照與玩家指定的泛光強度。
G.frameBudget = (() => {
  const lowDevice = !!G.autoLow;
  const samples = new Float32Array(360);
  let crowd=0, count=0, cursor=0, avg=16.67, slow=0, calm=0, hot=0, level=0;
  function reset(){
    count=cursor=slow=calm=hot=0; avg=16.67;
  }
  function sample(ms){
    const auto=CTRL.quality==="auto";
    if(!auto){level=slow=calm=hot=0;}
    if(G.state!=="play"||G.mapBig||document.hidden||ms<=0||ms>=250){
      slow=calm=hot=0;return false;
    }
    samples[cursor]=ms;cursor=(cursor+1)%samples.length; count=Math.min(count+1,samples.length);
    avg+=(Math.min(80,ms)-avg)*Math.min(.25,ms/240);
    if(!auto)return false;
    const load=G.bullets.length+G.parts.length*.45+G.texts.length*2;
    const strained=avg>23||(avg>19&&load>240);
    slow=strained?slow+ms:Math.max(0,slow-ms);
    calm=avg<19&&load<210?calm+ms:0;
    hot=avg>25?hot+ms:0;
    // 快降慢升，兩段效果之後才降低自動解析度。低記憶體裝置維持原解析度上限。
    if(slow>=450&&level<2){level++;slow=calm=0;}
    if(hot>=2000&&!G.autoLow){G.autoLow=true;hot=calm=0;return true;}
    if(calm>=3500&&level>0){level--;slow=calm=0;}
    if(calm>=10000&&!level&&G.autoLow&&!lowDevice){G.autoLow=false;reset();return true;}
    return false;
  }
  function begin(){
    const auto=CTRL.quality==="auto", n=G.bullets.length;
    crowd=n>=420||(crowd===2&&n>335)?2:n>=225||(crowd>0&&n>170)?1:0;
    const pressure=auto?Math.max(level,crowd):0;
    const particles=CTRL.particles==="auto"?pressure:0;
    G.fxPressure=pressure;
    G.fxDetail=Math.max(0,G.particleTier-particles);
    G.drawParticleCap=Math.min(G.particleCap,particles===2?60:particles===1?155:Infinity);
    G.simpleShots=pressure===2||(G.lowFx&&n>=90);
  }
  // 只在試玩儀表或測試讀取時才分配統計陣列。
  function stats(){
    const values=Array.from(samples.subarray(0,count)).sort((x,y)=>x-y);
    const quantile=k=>Math.round(10*(values[Math.ceil(values.length*k)-1]||0))/10;
    return {count,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),
      long:values.filter(x=>x>50).length,pressure:G.fxPressure||0,limit:G.drawParticleCap,low:G.lowFx};
  }
  return {begin,sample,stats,reset};
})();
