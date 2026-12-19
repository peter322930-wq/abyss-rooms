const {launch,localPage}=require(require('path').resolve('tools/browser.js'))
const assert=require('node:assert/strict')
;(async()=>{
const browser=await launch(),errors=[]
try{
const page=await localPage(browser,{viewport:{width:1180,height:700}})
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{for(const k of ['abyss_noana','abyss_keytut','abyss_btntut','abyss_leftstart','abyss_quick'])localStorage.setItem(k,'1')})
// 先實繪確認提示。計時時只停用畫圖，不跳過 tick 的戰鬥流程。
await page.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:require('fs').readFileSync('game.js','utf8').replace('function draw() {','function draw() { if (window.skipTestDrawing) return;')}))
await page.goto('http://127.0.0.1/?api=0&localplay=1&nettest=1&manual=1&lang=zh')
await page.waitForFunction(()=>window.__abyss?.sprites.total && __abyss.sprites.done===__abyss.sprites.total)
const results=await page.evaluate(()=>{
 const a=__abyss,g=a.G,res=[];a.meta.diff='normal'
 const check=(ok,txt)=>{if(!ok)throw Error(txt)}
 g.roomLab={rhythm:true,hint:true}
 a.startRun(false,true)
 check(!a.R.rhythm&&!a.R.curseHint,'daily')
 const original=CanvasRenderingContext2D.prototype.fillText;let seen=0
 CanvasRenderingContext2D.prototype.fillText=function(t,...args){if(String(t).includes('撐過三波'))seen++;return original.call(this,t,...args)}
 function begin(seed,rhythm){
  g.roomLab={rhythm,hint:true};a.startRun(false)
  a.R.seed=seed;a.enterFloor(1);a.setState('play');g.ftl=null;g.shake=g.fade=0
  a.setAuto();a.P.autoFire=1;a.P.weapons=['pistol'];a.P.wi=0
 }
 const dirs=[[-1,0,'e'],[1,0,'w'],[0,-1,'s'],[0,1,'n']]
 function from(c){return dirs.find(([x,y])=>a.floorMap.get((c.x+x)+','+(c.y+y))?.dist===c.dist-1)}
 begin(3,true)
 const curse=[...a.floorMap.values()].find(c=>c.curse)
 const [dx,dy]=from(curse),adj=a.floorMap.get((curse.x+dx)+','+(curse.y+dy))
 adj.cleared=true;a.goRoom(adj,null);a.step(0);check(seen,'no sign')
 a.R.curseHint=0;seen=0;a.step(0);check(!seen,'sign leaks')
 window.skipTestDrawing=true
 for(let seed=1;seed<=60&&res.length<10;seed++){
  begin(seed,true)
  const room=[...a.floorMap.values()].find(c=>c.sampleLayout!=null)
  if(!room)continue
  const example=[seed,room.x,room.y,room.sampleLayout,room.layout]
  for(const flag of [false,true]){
   begin(seed,flag);const c=a.floorMap.get(room.x+','+room.y)
   a.goRoom(c,from(c)[2]);let i=0
   let state=seed
   const rand=Math.random;Math.random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
   try{for(;!c.cleared&&i<3600;i++){
     a.P.inv=10; if(i===0){for(const k of ['w','a','s','d'])window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))}
     if(i%60===0){for(const k of ['w','a','s','d'])window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))
      const k=['d','s','a','w','w','d','d','s','a','a'][(i/60+Math.floor(i/600)*3)%10]
      window.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:'Key'+k.toUpperCase()}))}
     a.tick(1/60)
   }}finally{Math.random=rand}
   if(!c.cleared)example.push(a.enemies.map(e=>[e.type,e.x,e.y]));example.push(c.cleared?Number((i/60).toFixed(2)):null)
  }
  res.push(example)
 }
 return res
})
console.log(JSON.stringify(results))
assert.equal(results.length,10)
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
