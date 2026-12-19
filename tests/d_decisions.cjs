const {launch,localPage}=require(require('path').resolve('tools/browser.js'))
const assert=require('node:assert/strict')
;(async()=>{
const browser=await launch(),errors=[]
try{
const page=await localPage(browser,{viewport:{width:1180,height:700}})
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{for(const k of ['abyss_noana','abyss_keytut','abyss_btntut','abyss_leftstart','abyss_quick'])localStorage.setItem(k,'1')})
await page.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:require('fs').readFileSync('game.js','utf8').replace('window.__abyss = { G,','window.__abyss = { comboPreview,choiceCard,runPayout,payoutLine,rerollCost,rerollShop,itemLabel,synCheck,openChoice,giveShared:giveRelic,makeSnap, G,')}))
await page.goto('http://127.0.0.1/?api=0&localplay=1&nettest=1&manual=1&lang=zh')
await page.waitForFunction(()=>window.__abyss?.sprites.total && __abyss.sprites.done===__abyss.sprites.total)
const result=await page.evaluate(()=>{
 const a=__abyss, check=(condition,m)=>{if(!condition)throw Error(m)}, entries=Object.entries(DATA.synergies)
 a.meta.diff='normal';a.startRun()
 let pairs=0
 for(const [key,spec] of entries) for(const need of spec.need) for(const item of [].concat(need)){
    const p={...a.P,relics:[],syn:[]}, b=document.createElement('button')
    const other=spec.need.filter(n=>n!==need).map(n=>[].concat(n)[0])
    const q=a.comboPreview(key,spec,p,item)
    check(!q.ready&&!q.active&&q.missing.length===other.length,'empty '+key)
    a.choiceCard(b,item,p);check(b.textContent.includes('還缺'),'hint')
    p.relics=other
    check(a.comboPreview(key,spec,p,item).ready,'not ready '+key)
    a.choiceCard(b,item,p);check(b.textContent.includes('選取即啟動'),'ready')
    p.relics.push(item);check(a.synCheck(p).includes(key),'activation')
    check(a.comboPreview(key,spec,p,item).active&&!a.synCheck(p).length,'twice '+key);pairs++
 }
 a.giveRelic('burn');a.G.PL.push({...a.P,id:2,relics:['lavaheart'],syn:[]})
 a.giveShared('frostheart')
 check(a.PL.every(p=>p.syn.includes('icefire')),'shared')
 a.PL.pop()
 a.R.crystals=14.9;a.P.coins=24
 const shop=[...a.floorMap.values()].find(c=>c.type==='shop')
 a.goRoom(shop,null);const roll=a.pickups.find(it=>it.kind==='reroll')
 const first=a.itemLabel(roll)
 a.rerollShop(roll);const second=a.itemLabel(roll)
 check(first.includes('剩餘 💰19 💎9')&&first.includes('下次 💰10 💎10')&&second.includes('還缺 💰0 💎1'),[first,second])
 a.rerollShop(roll);check(a.P.coins===19&&Math.floor(a.R.crystals)===9&&shop.rerollN===1,'overspend')
 const cases=[[13.9,{},13,4],[13.9,{keepMul:0.5},6,2],[100,{ultraFree:true},0,0],[2e9,{},1e9,6e8],[15,{},2,2,DATA.crystalCap.hold-2]]
 for(const [value,flags,win,die,bal=0] of cases) for(const extract of [true,false]){
   a.startRun();a.clearRoom();a.meta.crystals=bal;Object.assign(a.R,flags,{crystals:value})
   a.floorDone()
   const caption=document.querySelector('#extractInfo').textContent
   check(caption.includes('現在撤離 +'+win)&&caption.includes('若現在倒下 +'+die),caption)
   check([...document.querySelectorAll('#extractBody .risk')].every(b=>b.textContent.includes('倒下只剩 '+die+' 結晶')), 'risk cards')
   if(extract)document.querySelector('#extractBody button').click()
   else a.endRun(false,false)
   check(a.meta.crystals-bal===(extract?win:die),'settled '+value+' '+a.meta.crystals)
 }
 a.startRun();a.enterFloor(3);a.clearRoom();a.meta.crystals=0;a.R.crystals=DATA.ghost.cost+13.9;a.floorDone()
 check(document.querySelector('#extractBody').textContent.includes('付費後若倒下 +4 結晶'),'ghost')
 return {combos:entries.length,pairs,shop:[first,second],settled:cases.length*2,ghost:true}
})
assert.equal(result.combos,8)
console.log('PASS',result)
assert.deepEqual(errors,[])
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
