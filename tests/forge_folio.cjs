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
const r=await page.evaluate(()=>{
 const a=__abyss,g=a.G,m=a.meta,many=o=>Object.fromEntries(Object.keys(o).map(k=>[k,1]))
 const before=a.rubies()
 m.forge={plans:many(DATA.forge),cooked:many(DATA.farm.dishes),made:{wolf:1,titan:1}}
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350
 const c=canvas.getContext('2d');g.folio.card(c)
 a.hubOpen("w_draft");const count=document.querySelectorAll('[data-plan]').length
 g.forge.open("book")
 return [count,a.rubies()-before,c.getImageData(0,0,1080,250).data.some(v=>v>0),document.querySelector('.hubBody').innerText.includes('7 / 7')]
})
assert.deepEqual(r,[5,2,true,true]);console.log('PASS blueprints, cookbook, two achievements and trophy art',r)
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
