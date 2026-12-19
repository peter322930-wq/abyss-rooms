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

console.log(await page.evaluate(()=>{
 const a=__abyss,g=a.G,m=a.meta,chk=(v,s)=>{if(!v)throw Error(s)};m.diff='normal';
 m.armor={};a.startRun();a.clearRoom();a.setState('play')
 a.NET.role='host';a.armDrop();chk(a.R.armorClears[0]===1,'host')
 m.armor={};a.NET.role='guest';g.receiveArmor([1,0,0]);chk(Object.keys(m.armor).length===1,'guest')
 g.receiveArmor([1,0,0]);chk(a.R.armorSeen[0]===1&&Object.keys(m.armor).length===1,'dedup')
 a.NET.role='';const counts=new Set()
 for(let seed=1;seed<=60&&counts.size<3;seed++){
   a.startRun();a.clearRoom();a.setState('play')
   a.R.diff='sys';a.R.sys=true;a.R.seed=seed;g.room.type='boss';a.boss()
   const bosses=g.enemies.filter(e=>e.boss),n=bosses.length;counts.add(n)
   const boxes=()=>g.pickups.filter(it=>it.bossBox)
   for(const e of bosses){e.spawn=e.inv=0;e.x=400;e.y=300;a.hurt(e,1e9,true)}
   chk(boxes().length===n,'drop '+n)
   chk(new Set(boxes().map(it=>it.x+','+it.y)).size===n,'spacing')
   g.pickups=[];g.restoreChests();chk(boxes().length===n,'restore')
   const b=boxes()[0];a.P.x=b.x;a.P.y=b.y;a.doAct('use');g.restoreChests()
   chk(boxes().length===n-1,'no duplicate')
   const room=JSON.parse(JSON.stringify({...g.room,W:null,items:[]}))
   g.room=room;g.pickups=[];g.restoreChests();chk(boxes().length===n-1,'serialized')
 }
 chk(counts.size===3,'boss variants '+[...counts])
 return 'PASS rewards'
}))
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
