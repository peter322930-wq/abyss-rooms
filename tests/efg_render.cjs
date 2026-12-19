// node tests/efg_render.cjs [prior public folder] — fixed pressure, no network or accounts.
const {launch,localPage}=require('../tools/browser')
const assert=require('node:assert/strict')
const path=require('node:path')
async function capture(browser,root,mobile){
 const page=await localPage(browser,{viewport:mobile?{width:390,height:844}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1},root)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.addInitScript(()=>{
   Object.defineProperty(navigator,'hardwareConcurrency',{value:6})
   Object.defineProperty(navigator,'deviceMemory',{value:6})
   localStorage.setItem('abyss_ctrl',JSON.stringify({cam:'room',quality:'auto',bloom:true,bloomPower:67,particles:'auto',gfx:false}))
   for(const k of ['keytut','btntut','leftstart','quick','noana'])localStorage.setItem('abyss_'+k,'1')
   let s=74; Math.random=()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296
 })
 await page.goto('http://127.0.0.1/?api=0&localplay=1&nettest=1&manual=1&lang=zh')
 await page.waitForFunction(()=>window.__abyss?.sprites.total&&__abyss.sprites.done===__abyss.sprites.total)
 const info=await page.evaluate(async()=>{
   const a=__abyss,g=a.G, budget=g.frameBudget
   a.startRun();a.clearRoom();a.setState('play');g.ftl=null
   g.pickups=[];g.fade=g.shake=g.bannerT=0;g.texts=[];g.bullets=[];g.parts=[]
   if(budget){
     const check=(ok,m)=>{if(!ok)throw Error(m)}
     for(let i=0;i<40;i++)budget.sample(35)
     budget.begin();check(g.fxPressure===2&&!g.autoLow,'shed ornaments first')
     for(let i=0;i<50;i++)budget.sample(35)
     check(g.autoLow,'resolution fallback')
     for(let i=0;i<1700;i++)budget.sample(16)
     budget.begin();check(!g.autoLow&&g.fxPressure===0,'recover')
     check(budget.stats().count===360,'bounded')
     budget.reset();budget.sample(900);check(!budget.stats().count,'resume')
   }
   g.state='pause'
   for(let i=0;i<600;i++){
     const x=24+(i*47%750),y=24+(i*37%430)
     g.bullets.push({own:i%2?'e':'p',x,y,r:4,vx:0,vy:0,life:1,color:'#ff9970',slow:i%7===0})
     g.parts.push({x,y,s:3,c:'#fecc50',life:1})
   }
   const ctx=document.getElementById('game').getContext('2d'),count={},saved={}
   const sig=()=>JSON.stringify([g.bullets,g.parts,g.P.hp,g.R.t])
   const before=sig()
   a.step(0)
   for(const k of ['drawImage','fillRect','arc','beginPath','stroke','save','restore']){
     saved[k]=ctx[k];count[k]=0
     ctx[k]=function(...args){count[k]++;return saved[k].apply(this,args)}
   }
   a.step(0)
   Object.assign(ctx,saved)
   const ms=[]
   for(let i=0;i<70;i++){
     await new Promise(r=>requestAnimationFrame(r))
     const t=performance.now();a.step(0)
     if(i>=10)ms.push(performance.now()-t)
   }
   ms.sort((x,y)=>x-y)
   return {draws:Object.values(count).reduce((a,b)=>a+b,0),arcs:count.arc,particles:g.drawParticleCap??g.particleCap,
      unchanged:before===sig(),bloom:g.bloomK,p50:+ms[29].toFixed(2),p95:+ms[56].toFixed(2)}
 })
 assert.ok(info.unchanged&&info.arcs>=300&&info.bloom===.67);assert.deepEqual(errors,[])
 return info
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(let round=0;round<Number(process.argv[3]||1);round++)for(const mobile of [true,false]){
   const readOld=()=>process.argv[2]?capture(b,path.resolve(process.argv[2]),mobile):null
   const readNew=()=>capture(b,path.resolve(__dirname,'..'),mobile)
   const [old,next]=round%2?[await readNew(),await readOld()].reverse():[await readOld(),await readNew()]
   console.log(JSON.stringify({mobile,old,next}))
   assert.equal(next.particles,60)
   if(old)assert.ok(next.draws<old.draws&&next.arcs===old.arcs)
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
