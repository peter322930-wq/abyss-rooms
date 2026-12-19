// 需先啟動獨立本機試玩站。逐一從首頁實際點選，避免只測場景網址而漏掉導向問題。
const {launch}=require(require('path').resolve('tools/browser.js'))
const assert=require('node:assert/strict'),path=require('node:path')
const base='http://127.0.0.1:41849/',normal='http://127.0.0.1:41848/'
;(async()=>{
const browser=await launch(),errors=[]
try{
const page=await browser.newPage({viewport:{width:1136,height:700}})
page.setDefaultTimeout(8500)
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,280))})
page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().slice(0,90))})
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
await page.route('**/*',r=>[base,normal].some(s=>r.request().url().startsWith(s))&&!r.request().url().includes('/api/')?r.continue():r.abort())

await page.goto(base)
for(const [scene,target] of [['combo','#choiceCards button'],['shop','#callout'],['cash','#extractBody button'],['curse','#callout'],['beam','#again']]){
 await page.waitForSelector('[data-scene=beam]:enabled')
 await page.click('[data-scene='+scene+']')
 await page.waitForURL(u=>u.searchParams.get('scene')===scene)
 await page.waitForSelector(target)
 console.log('PASS',scene,await page.evaluate(()=>[__abyss.state,__abyss.room.type,document.querySelector('#callout')?.textContent]))
 if(scene==='combo'){
   assert.equal(await page.locator('#choiceCards button').count(),3)
   await page.click('#choiceCards button')
   assert.ok(await page.evaluate(()=>__abyss.P.syn.includes('icefire')))
 }else if(scene==='shop'){
   assert.equal(await page.evaluate(()=>__abyss.room.type),'shop')
   await page.keyboard.press('e');await page.waitForTimeout(160)
   assert.equal(await page.evaluate(()=>__abyss.R.crystals),13)
 }else if(scene==='curse'){
   await page.keyboard.down('a')
   await page.waitForFunction(()=>__abyss.room.curse&&__abyss.room.wave===1)
   await page.keyboard.up('a')
   assert.ok(await page.evaluate(()=>__abyss.enemies.length>0))
 }
 await page.click(scene==='beam'?'#back':'#home')
 await page.waitForURL(u=>u.searchParams.get('scene')==='')
}
await page.waitForSelector('[data-scene=beam]:enabled')
await page.uncheck('#rhythm')
await page.click('#adventure')
await page.waitForURL(u=>u.port==='41848')
await page.waitForFunction(()=>__abyss?.G.roomLab!=null)
assert.deepEqual(await page.evaluate(()=>__abyss.G.roomLab),{rhythm:false,hint:true})
console.log('PASS local adventure toggle')
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
