// node tests/ruby_skins_test.js [截圖資料夾]。使用獨立的瀏覽器與測試存檔。
'use strict'
const {launch,localPage}=require('../tools/browser')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const removed=['foxfire','stardust','lily']
const out=process.argv[2]
async function run(){
  const browser=await launch()
  if(out)fs.mkdirSync(out,{recursive:true})
  try{
    for(const [i,id] of removed.entries()){
      const p=await localPage(browser,{viewport:i===1?{width:390,height:844}:{width:1280,height:768}})
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{
        if(r.url().includes('/api/')||removed.some(k=>r.url().includes('_'+k)))errors.push(r.url())
      })
      await p.addInitScript(()=>{
        localStorage.setItem('abyss_noana','1')
        localStorage.setItem('abyss_keytut','1')
        localStorage.setItem('abyss_btntut','1')
      })
      await p.goto('http://127.0.0.1/?api=0&nettest=1&manual=1&lang=zh')
      await p.waitForFunction(()=>window.__abyss?.sprites.total&&__abyss.sprites.done===__abyss.sprites.total)
      const result=await p.evaluate(async ({id,removed})=>{
        const a=__abyss,m=a.meta, g=a.G
        m.stats={kills:20000,dmg:2e8,time:40000,bosses:60,elites:60,chests:30,crates:300,coins:2000,relics:200,buys:40,curse:10}
        m.skins={foxfire:true,stardust:true,lily:true,ranger:true}
        m.skin=id;m.rubySpent=15;m.crystals=317
        const snapshot=()=>JSON.stringify([a.rubies(),m.rubySpent,m.crystals,m.skins])
        const before=a.rubies()
        a.startRun(false);a.clearRoom();a.setState('play')
        const fresh=g.P.skin, initial=snapshot()
        // 模擬下架前的進行中存檔，包括原有的造型欄位與校驗碼。
        g.P.skin=id
        const saved=a.saveRun()
        const resumed=a.resumeRun()
        const resumedSkin=a.G.P.skin
        const noLoss=m.rubySpent===15 && m.crystals===317 && a.rubies()>=before && removed.every(k=>m.skins[k]) && initial===snapshot() && m.skin===id
        a.setState('skins');a.renderSkins()
        const catalog=Object.keys(window.ABYSS_SKINS)
        const missing=removed.every(k=>!catalog.includes(k)&&a.ownedSkin(k)==='explorer')
        const cards=()=>[...document.querySelectorAll('#skinList .skin')]
        const cardCount=cards().length
        const selected=cards().find(b=>b.classList.contains('on'))?.dataset.skin
        cards().find(b=>b.dataset.skin==='ranger').click()
        const free=m.skin==='ranger'&&snapshot()===initial
        await document.fonts.ready
        await Promise.all([...document.querySelectorAll('#skinList img')].map(i=>i.decode()))
        return {missing,cardCount,selected,fresh,saved,resumed,resumedSkin,noLoss,free}
      },{id,removed})
      assert.deepEqual(result,{missing:true,cardCount:10,selected:'explorer',fresh:'explorer',saved:true,resumed:true,resumedSkin:'explorer',noLoss:true,free:true})
      if(out)await p.screenshot({path:path.join(out,id+'-retired.png')})
      assert.deepEqual(errors,[])
      await p.close()
      console.log('PASS',id,'unlisted, 10 skins, old signed run, fresh run, balance, ownership, free switch')
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
