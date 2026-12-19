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
 const a=__abyss,g=a.G,m=a.meta,check=(ok,t)=>{if(!ok)throw Error(t)}
 m.diff='normal';m.forge={made:{wolf:1,titan:1},mount:'wolf',mech:'titan'}
 a.startRun();a.clearRoom();a.setState('play');g.pickups=[];a.step(.01)
 const p=a.P;a.doAct('use')
 document.querySelector('#callTitan').click()
 check(!p.ride&&p.inMech?.ttl===25,'summon')
 const e=a.spawn('slime',p.x+120,p.y);e.hp=e.maxHp=300;e.speed=0
 a.doAct('skill');check(p.inMech.cd===5,'missiles')
 for(let i=0;i<90;i++){g.titan.tick(p,1/60);if(i%15===0)a.step(.01)}
 check(e.hp<270,'damage')
 g.titan.tick(p,25);check(!p.inMech,'expire')
 g.titan.call();check(!p.inMech,'used')
 a.clearRoom();a.enterFloor(2);g.titan.call();check(p.inMech,'new floor')
 p.inv=0;const hp=p.hp;a.hurtMe(100,'mob');check(p.hp===hp&&!p.inMech,'armor')
 a.clearRoom();a.saveRun();a.resumeRun();g.titan.call();check(!a.P.inMech,'remembers spent')
 return 'PASS mech cooldown, 6 rocket volley, timer, once per floor, destruction, resume'
}))
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
