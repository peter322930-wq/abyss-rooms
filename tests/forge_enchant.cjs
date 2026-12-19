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
 m.ench=Object.fromEntries(["thunder","shotward","blastward","flameward","ocean","lure","seek","tide","fate","evade"].map(k=>[k,255]))
 m.armor={};a.startRun();a.clearRoom();a.setState('play')
 const p=a.P
 chk(p.en_fate===1&&p.lavaImmune&&p.coinMul>=2&&p.rollScale>1.2&&p.homing>5,'enchant')
 p.hp=1;p.inv=p.shield=p.rollT=0;p.en_evade=0;a.hurtMe(5)
 chk(p.hp===1&&p.fateUsed&&p.inv>0,'save')
 for(const [diff,key] of [['normal','lava'],['sys','circuit'],['doom','night']]){
   a.R.floor=3;a.R.diff=diff;a.armDrop()
   chk(Object.keys(m.armor).some(s=>s.startsWith(key+'.')),key)
 }
 for(const k of ['night','circuit']){
   m.wear={head:k,chest:k,legs:k};for(const s in m.wear)m.armor[k+'.'+s]=1
   a.startRun();chk(k==='night'?a.P.nightLife:a.P.maxShield>=5,k)
 }
 return 'PASS enchant'
}))
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
