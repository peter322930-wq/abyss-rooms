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

const result=await page.evaluate(()=>{
 const a=__abyss,g=a.G,f=g.focusFX
 a.startRun();a.clearRoom();g.state='pause';g.ftl=null
 const p=g.ME;Object.assign(p,{x:400,y:240,inv:0})
 const click=k=>document.querySelector('#pause [data-control="'+k+'"]').click()
 g.bullets=[{own:'e',x:465,y:240,vx:-310,vy:0,r:5,life:1},{own:'e',x:401,y:155,vx:0,vy:132,slow:1,r:5,life:1}]
 g.pickups=[{kind:'warn',x:400,y:270,r:34,t:.25},{kind:'ebomb',x:300,y:210,r:58,t:.4,t0:1.4}]
 g.temps=[{kind:'lava',tx:12,ty:6,warn:.6,life:2}]
 const e=a.spawn('charger',160,170);Object.assign(e,{st:'wind',spawn:0,aimA:0})
 const ctx=document.querySelector('#game').getContext('2d'),strokes=[],stroke=ctx.stroke
 ctx.stroke=function(...args){strokes.push(this.strokeStyle);return stroke.apply(this,args)}
 const check=(ok,s)=>{if(!ok)throw Error(s)}
 const state=()=>JSON.stringify([g.bullets,g.pickups,g.temps,p.hp])
 const original=state()
 a.step(0)
 check(f.risk&&f.dim(465,240)&&!f.dim(180,30),'focus area')
 check(f.opacity(false,300,100)<f.opacity(true,300,100),'peer opacity')
 check(f.opacity(true,460,241)<f.opacity(true,300,100),'near dim')
 check(['#ffaf74','#9ffaff','#ffbc84','#ff6454','#ffca75','#92ffdc'].every(c=>strokes.includes(c)),'visual signals '+strokes.join(','))
 click('teamFX');click('selfFX')
 check(f.opacity(false,300,100)===.4&&f.opacity(true,300,100)===.65,'independent prefs')
 click('quality');click('contrast');click('dimFlash');click('bloom')
 strokes.length=0;a.step(0)
 check(!g.bloomK&&g.lowFx&&strokes.includes('#fff368')&&strokes.includes('#9ffaff'),'low, muted bloom')
 click('alerts');a.step(0);check(!f.risk&&!f.dim(465,240),'opt out')
 check(state()===original,'no gameplay changes')
 return 'PASS incoming, frost, charge, impact, lava, locator, toggles, low FX, zero bloom'
})
console.log(result)
await page.close()
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
