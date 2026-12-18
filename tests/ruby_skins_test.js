// node tests/ruby_skins_test.js [截圖資料夾]。全程使用獨立的瀏覽器和測試存檔。
'use strict'
const { launch, localPage } = require('../tools/browser')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
const out = process.argv[2]
async function run() {
  if (out) fs.mkdirSync(out,{recursive:true})
  const browser = await launch()
  try {
    for (const id of ['foxfire','stardust','lily']) {
      const p = await localPage(browser,{viewport:{width:1280,height:768}})
      const errors = [], api = []
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{ if(new URL(r.url()).pathname.startsWith('/api/'))api.push([r.method(),new URL(r.url()).pathname]) })
      await p.addInitScript(()=>{
        localStorage.setItem('abyss_noana','1')
        localStorage.setItem('abyss_keytut','1');localStorage.setItem('abyss_btntut','1')
        let seed=124; Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
        window.clockT = 2000; performance.now=()=>window.clockT
      })
      await p.goto('http://127.0.0.1/?api=0&nettest=1&manual=1&lang=zh')
      const ready = () => p.waitForFunction(()=>window.__abyss?.sprites.total && __abyss.sprites.done===__abyss.sprites.total && __abyss.moonPlateReady(1))
      await ready()
      const snap=async name=>{if(out)await p.screenshot({path:path.join(out,id+'-'+name+'.png')})}
      const result=await p.evaluate(id=>{
        const a=__abyss,m=a.meta
        const s=window.ABYSS_SKINS[id]
        const frames=['idle','walk','roll','hurt'].map(pose=>a.sprites.S.claude['player/skin_'+id+'_'+pose].frames)
        m.stats={kills:20000,dmg:2e8,time:40000,bosses:60,elites:60,chests:30,crates:300,coins:2000,relics:200,buys:40,curse:10}
        m.crystals=950;m.rubySpent=0;m.skins={};m.skin='explorer'
        m.rubySpent=a.rubies()-4
        a.setState('skins');a.renderSkins()
        const btn=()=>document.querySelector('[data-skin="'+id+'"]')
        btn().click();btn().click()
        const short=[a.rubies(),!!m.skins[id],m.skin]
        m.rubySpent--; a.renderSkins()
        const button=btn();button.click()
        const first=[a.rubies(),!!m.skins[id],button.classList.contains('armed')]
        button.click();button.click()
        const purchase=[m.skin,a.rubies(),m.crystals,!!m.skins[id]]
        document.querySelector('[data-skin="explorer"]').click()
        btn().click()
        const second=[a.rubies(),m.skin,m.crystals]
        return {cost:s.cost,cur:s.cur,frames,short,first,purchase,second,spent:m.rubySpent}
      },id)
      assert.equal(result.cur,'r');assert.equal(result.cost,5)
      assert.deepEqual(result.frames,[4,6,4,2])
      assert.deepEqual(result.short,[4,false,'explorer'])
      assert.deepEqual(result.first,[5,false,true])
      assert.deepEqual(result.purchase,[id,0,950,true])
      assert.deepEqual(result.second,[0,id,950])
      await p.reload()
      await ready()
      const equipped=await p.evaluate(async id=>{
        await document.fonts.ready
        const a=__abyss, g=a.G
        a.startRun(false);a.clearRoom();a.setState('play')
        g.bannerT=g.fade=g.meMark=g.shake=0;g.ftl=null;g.texts=[];g.parts=[];g.pickups=[]
        g.P.inv=g.P.rollT=0;g.P.face=1;g.P.aim=0;g.P.x=400;g.P.y=258
        g.codexT=60;g.achT=60
        a.tick(1/60)
        const net=a.NET;net.role='host';net.kfx.length=0
        a.playFx(id,'skill',400,258);a.playFx(id,'roll',400,258)
        const synced=a.snap().P[0].kn===id && net.kfx.some(k=>k[0]===id && k[1]==='skill')
        net.role=null;net.kfx.length=0
        for(let n=0;n<13;n++){window.clockT+=32;a.tick(1/30)}
        return {skin:a.P.skin,owned:a.ownedSkin(id),spent:a.meta.rubySpent,synced,fx:a.parts.some(x=>x.sh===id)}
      },id)
      assert.deepEqual(equipped,{skin:id,owned:id,spent:result.spent,synced:true,fx:true})
      await snap('skill')
      await p.evaluate(()=>{const a=__abyss;a.G.parts=[];a.P.rollT=.115;a.P.inv=.11;window.clockT=2800;a.tick(1/120)})
      await snap('roll')
      assert.deepEqual(errors,[]);assert.deepEqual(api,[])
      console.log('PASS',id,'16 frames, ruby balance, confirmation, purchase, equip, signed reload, FX and co-op snapshot')
      await p.close()
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
