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
 m.diff='normal';m.forge={made:{wolf:1},mount:'wolf'}
 a.startRun();a.clearRoom();a.setState('play');a.P.x=390;a.P.y=242;g.pickups=[];g.ftl=null
 a.step(.016);let p=a.P
 check(p.wolf&&g.rig.near(p),'spawn')
 a.doAct('use');check(p.ride,'mount')
 a.doAct('skill');check(!p.ride&&!(p.skillT>0),'skill exit')
 a.doAct('use');p.inv=0
 const hp=p.hp;a.hurtMe(1,'mob');check(p.hp===hp&&p.wolf.hp<12,'absorb')
 p.inv=0;a.hurtMe(999,'mob');check(p.hp===hp&&!p.ride&&p.wolf.cd>0,'destroy')
 g.rig.tick(p,23);check(!g.rig.near(p),'cooldown');g.rig.tick(p,1.1)
 a.doAct('use');check(p.ride&&p.wolf.hp===12,'respawn')
 const e=a.spawn('slime',p.x+12,p.y);e.hp=200;p.inp.mx=1;g.rig.tick(p,.016);check(e.hp<200,'ram')
 a.clearRoom();a.step(.016);check(a.saveRun(),'save');check(a.resumeRun()&&a.P.ride,'resume')
 a.startRun(false,true);a.step(.016);check(!a.P.mountKey,'daily')
 return 'PASS mount, shield, break, cooldown, ram, skill, resume, daily'
}))
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
