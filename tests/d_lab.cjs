// 僅在本機演練場已啟動時單獨執行，使用全新的瀏覽器資料夾。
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
const writes=[]
page.on('request',r=>{if(r.method()!=='GET'||r.url().includes('/api/'))writes.push(new URL(r.url()).pathname)})
await page.route('**/*',r=>[base,normal].some(s=>r.request().url().startsWith(s))&&!r.request().url().includes('/api/')?r.continue():r.abort())

for(const skin of ['stardust','lily','foxfire']){
 await page.goto(base+'?scene=beam&manual=1&skin='+skin)
 await page.waitForSelector('#callout')
 const read=()=>page.evaluate(()=>[__abyss.meta.runs,__abyss.meta.crystals,__abyss.meta.wins,JSON.stringify(__abyss.meta.ach),__abyss.R.statsDone,__abyss.R.got,__abyss.P.skin,localStorage.getItem('abyss_rooms_run_v1')])
 const initial=await read()
 assert.equal(initial[6],skin)
 await page.waitForSelector('#again')
 const title=await page.locator('#dLab h1').innerText()
 assert.match(title,/雷射命中/)
 await page.click('#lock')
 assert.match(await page.locator('#stamp').innerText(),/鎖定/)
 await page.click('#fire')
 assert.match(await page.locator('#stamp').innerText(),/發射.*\+0 ms/)
 if(process.argv[2])await page.screenshot({path:path.resolve(process.argv[2],'review-'+skin+'.png')})
 assert.deepEqual(await read(),initial)
 await page.click('#again')
 await page.waitForFunction(()=>__abyss.enemies[0]?.k===1)
 await page.keyboard.down('d')
 await page.keyboard.press('Space')
 await page.waitForTimeout(370);await page.keyboard.up('d')
 await page.waitForSelector('#again')
 const result=await page.locator('#dLab h1').innerText()
 assert.match(result,/無傷/)
 assert.deepEqual(await read(),initial)
 assert.equal(initial[7],null)
 console.log('PASS',skin,title,result)
}
assert.deepEqual(writes,[])
const state=await page.context().storageState()
assert.deepEqual(state.origins,[])
console.log('PASS no persistent writes, no account requests, no settlement')
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
