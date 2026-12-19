const {launch,localPage}=require(require('path').resolve('tools/browser.js'))
const assert=require('node:assert/strict')
;(async()=>{
const browser=await launch(),errors=[]
try{
const page=await localPage(browser,{viewport:{width:1180,height:700}})
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{for(const k of ['abyss_noana','abyss_keytut','abyss_btntut','abyss_leftstart','abyss_quick'])localStorage.setItem(k,'1')})
await page.goto('http://127.0.0.1/?api=0&localplay=1&nettest=1&manual=1&lang=zh')
await page.waitForFunction(()=>window.__abyss?.sprites.total && __abyss.sprites.done===__abyss.sprites.total)
const info=await page.evaluate(async()=>{
 const a=__abyss,g=a.G,f=g.forge,m=a.meta
 const chk=(ok,t)=>{if(!ok)throw Error(t)}
 m.diff='normal';m.runs=3
 const bag={grain:1,mush:1,pepper:1,crystal:2,frost:2}
 m.farm={bag,plots:[{c:'grain',t:Math.floor(Date.now()/1000)}]}
 m.forge={gear:200,core:50,sand:30,plans:Object.fromEntries(Object.keys(DATA.forge).map(k=>[k,1]))}
 for(const k of Object.keys(DATA.forge)){
   await f.act('craft',k)
   chk(f.stock().job.id===k,k)
   const pre=f.stock().gear;await f.act('craft',k);await f.act('collect',k)
   chk(!f.stock().made[k]&&pre===f.stock().gear,'duplicate/early')
   for(let i=0;i<DATA.forge[k].sec/300;i++)await f.act('rush',k)
   await f.act('collect',k)
   chk(f.stock().made[k]&&!f.stock().job,'collect '+k)
   await f.act('equip',k);chk(f.stock()[DATA.forge[k].kind]===k,'equip')
 }
 const t=m.farm.plots[0].t;await f.act('grow','',0);chk(t-m.farm.plots[0].t===300,'grow')
 const damage={}
 for(const k of ['halo','mortar','quake']){
   if(f.stock().weapon!==k)await f.act('equip',k)
   a.startRun(false);a.clearRoom();a.setState('play');g.ftl=null
   chk(a.P.weapons.includes(k),'weapon '+k)
   const p=a.P
   p.x=250;p.y=240;p.aim=0
   const e=a.spawn('slime',340,240);e.hp=e.maxHp=500;e.speed=0
   g.usingMouse=false
   chk(f.attack(p,DATA.weapons[k],1),'attack')
   for(let i=0;i<110;i++){f.tick(p,1/60);if(i%20===0)f.draw()}
   damage[k]=500-e.hp;chk(damage[k]>0,'damage '+k)
 }
 m.forge={};a.startRun();a.clearRoom();m.runs=3;f.loot({},true);chk(!Object.keys(a.R.work.plans).length,'first3')
 m.runs=4;a.startRun()
 for(let floor=1;floor<=4;floor++){a.R.floor=floor;a.R.depth=Math.min(floor,3);f.loot({},true)}
 chk(a.R.work.sand===11&&Object.keys(a.R.work.plans).length===4,'first clears')
 f.settle();f.settle();chk(f.stock().sand===11,'once')
 a.startRun(false,true);f.loot({},true);chk(!a.R.work,'daily')
 return damage
})
console.log('PASS craft cost, single job, speed, loadout, boss guarantee and caps',info)
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
