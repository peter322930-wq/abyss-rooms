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
 a.startRun();a.clearRoom();a.setState('play')
 const p=a.P,c=g.room,v=g.variety;
 chk([...g.floorMap.values()].filter(r=>r.encounter).length===1,'room')
 for(let i=1;i<=12;i++){
   c.encounter=i;c.eventDone=false;c.cleared=true;v.offer()
   const bs=document.querySelectorAll('#choiceCards button');chk(bs.length===3,'choices')
   const b=i===1?bs[0]:bs[2];b.click();const before=p.coins;b.click();chk(c.eventDone&&before===p.coins,'repeat')
 }
 for(const k of ['graze','mark','reclaim','frostheart'])a.giveRelic(k)
 p.weapons=['frost'];p.wi=0
 const f={wid:'frost',dmg:4,pierce:0,x:90,y:90};v.evolve(p,f);chk(f.dmg===5&&f.pierce===1,'evolution')
 const b={own:'e',x:p.x+18,y:p.y,r:4,vx:70,vy:0,life:2,dmg:1};p.rollT=0
 v.pass(b,p);v.pass(b,p);chk(p.charge===1,'single graze')
 for(let j=0;j<5;j++)v.pass({...b},p)
 chk(p.charge===3,'cap');p.rollT=.1;b.x=p.x;v.pass(b,p);chk(b.own==='p'&&b.pp===p,'reflect')
 const e=a.spawn('slime',220,220),q=a.spawn('slime',240,220);e.spawn=q.spawn=0
 chk(v.marked(e,8,true)===10,'mark');e.dead=true;v.transfer(e);chk(q.hunt,'transfer')
 a.setState('menu');return 'PASS variety'
}))
assert.deepEqual(errors,[]);await page.close()
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
