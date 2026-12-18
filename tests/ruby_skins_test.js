// node tests/ruby_skins_test.js [截圖資料夾]。瀏覽器使用獨立測試存檔，所有請求都在本機攔截。
'use strict'
const {launch,localPage}=require('../tools/browser')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const skins={foxfire:'九尾燈祭',stardust:'月弧星儀',lily:'鈴蘭花潮'}
const out=process.argv[2]

async function checkShop(browser,id,viewport){
  const p=await localPage(browser,{viewport})
  const errors=[],requests=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
  p.on('request',r=>{if(r.url().includes('/api/'))requests.push([new URL(r.url()).pathname,r.postDataJSON()])})
  await p.addInitScript(()=>{
    localStorage.setItem('abyss_noana','1')
    localStorage.setItem('abyss_keytut','1')
    localStorage.setItem('abyss_btntut','1')
  })
  const ready=()=>p.waitForFunction(()=>window.__abyss?.sprites.total &&
    __abyss.sprites.done===__abyss.sprites.total && window.MoonSkins?.ready)
  const snap=async name=>{if(out)await p.screenshot({path:path.join(out,id+'-'+name+'.png')})}
  const card='[data-skin="'+id+'"]'
  await p.goto('http://127.0.0.1/?api=0&nettest=1&manual=1&lang=zh')
  await ready()
  const old=await p.evaluate(({id,card})=>{
    const a=__abyss,m=a.meta,s=ABYSS_SKINS[id]
    m.stats={kills:20000,dmg:2e8,time:40000,bosses:60,elites:60,chests:30,crates:300,coins:2000,relics:200,buys:40,curse:10}
    m.skins={foxfire:true,stardust:true,lily:true,ranger:true}
    m.skin=id;m.rubySpent=15;m.crystals=317
    a.startRun(false);a.clearRoom();a.setState('play')
    const fresh=a.P.skin,saved=a.saveRun(),resumed=a.resumeRun(),restored=a.P.skin
    a.setState('skins');a.renderSkins()
    const balance=()=>JSON.stringify([a.rubies(),m.rubySpent,m.crystals,m.skins])
    const before=balance()
    document.querySelector('[data-skin="ranger"]').click()
    document.querySelector(card).click()
    const selected=document.querySelector('#skinList .on')?.dataset.skin
    return {cost:s.cost,cur:s.cur,fresh,saved,resumed,restored,selected,
      free:before===balance() && m.rubySpent===15 && m.crystals===317,
      count:document.querySelectorAll('#skinList .skin').length,unknown:a.ownedSkin('retired')}
  },{id,card})
  assert.deepEqual(old,{cost:5,cur:'r',fresh:id,saved:true,resumed:true,restored:id,
    selected:id,free:true,count:13,unknown:'explorer'})
  assert.ok((await p.locator(card).innerText()).includes(skins[id]))
  await p.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.querySelectorAll('#skinList img')].map(i=>i.decode()))
  })
  await snap('shop')
  await p.locator(card+' + .portraitButton').click()
  await p.waitForSelector('#skinPortrait[open]')
  const art=await p.evaluate(({id,card})=>{
    const matches=canvas=>{
      const expected=document.createElement('canvas')
      expected.width=canvas.width;expected.height=canvas.height
      const blank=expected.toDataURL()
      MoonSkins.portrait(expected.getContext('2d'),id,0,0,canvas.width,canvas.height)
      return expected.toDataURL()!==blank && canvas.toDataURL()===expected.toDataURL()
    }
    const dialog=document.querySelector('#skinPortrait')
    const rect=dialog.querySelector('button').getBoundingClientRect()
    return [matches(document.querySelector(card+' canvas')),matches(dialog.querySelector('canvas')),
      rect.left>=0 && rect.top>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight]
  },{id,card})
  assert.deepEqual(art,[true,true,true])
  await snap('portrait')
  await p.locator('#skinPortrait button').click()
  await p.waitForSelector('#skinPortrait',{state:'detached'})
  const purchase=await p.evaluate(({id,card})=>{
    const a=__abyss,m=a.meta,btn=()=>document.querySelector(card)
    m.crystals=950;m.rubySpent=0;m.skins={};m.skin='explorer'
    m.rubySpent=a.rubies()-4;a.renderSkins()
    btn().click();btn().click()
    const short=[a.rubies(),!!m.skins[id],m.skin]
    m.rubySpent--;a.renderSkins()
    const start=m.rubySpent,button=btn()
    button.click()
    const first=[a.rubies(),!!m.skins[id],button.classList.contains('armed')]
    button.click();button.click()
    document.querySelector('[data-skin="explorer"]').click()
    btn().click()
    return {short,first,charged:m.rubySpent-start,skin:m.skin,rubies:a.rubies(),crystals:m.crystals}
  },{id,card})
  assert.deepEqual(purchase,{short:[4,false,'explorer'],first:[5,false,true],
    charged:5,skin:id,rubies:0,crystals:950})
  await p.reload()
  await ready()
  const reload=await p.evaluate(id=>{
    const a=__abyss,net=a.NET
    a.startRun(false);a.clearRoom();a.setState('play')
    net.role='host';net.kfx.length=0
    a.playFx(id,'skill',400,240);a.playFx(id,'roll',400,240)
    const synced=a.snap().P[0].kn===id && net.kfx.some(k=>k[0]===id && k[1]==='skill')
    net.role=null;net.kfx.length=0
    return [a.P.skin,a.ownedSkin(id),a.meta.crystals,synced]
  },id)
  assert.deepEqual(reload,[id,id,950,true])
  // 由正式戰鬥邏輯觸發技能，核對角色圖、特效層、已同步的技能時間。
  const skill=await p.evaluate(id=>{
    const a=__abyss, hero=a.P, painted={actor:0,effect:0}
    const job={foxfire:'firex',stardust:'walker',lily:'priest'}[id]
    hero.char=job;hero.skillT=0;hero.skillCd=0
    a.setAuto();a.doAct('skill')
    const active=hero.skillT, cooldown=hero.skillCd
    const proto=CanvasRenderingContext2D.prototype, draw=proto.drawImage
    try{
      proto.drawImage=function(source,...args){
        if(source instanceof HTMLCanvasElement){
          if(source.width===240 && source.height===240)painted.actor++
          if(source.width===320 && source.height===240)painted.effect++
        }
        return draw.call(this,source,...args)
      }
      for(let i=0;i<21;i++)a.step(1/30)
    }finally{proto.drawImage=draw}
    return [active,cooldown,painted.actor>0,painted.effect>0,hero.skin]
  },id)
  assert.deepEqual(skill,[id==='lily'?0:6,{foxfire:16,stardust:14,lily:18}[id],true,true,id])
  await snap('skill')

  assert.deepEqual(requests,[])

  // 模擬正式服舊帳號，餘額為零仍可換裝。連點只允許一筆 set，不能送 buy。
  const acct='RUBYTEST0001'
  const spent=await p.evaluate(()=>__abyss.achDone().length)
  await p.route('**/api/abyss/**',route=>route.fulfill({json:{meta:{skin:id,skins:{[id]:true},rubySpent:spent}}}))
  await p.evaluate(({acct,card})=>{
    const a=__abyss
    Object.assign(a.ACC,{on:true,ok:true,acct})
    a.meta.skin='explorer';a.meta.rubySpent=a.achDone().length
    a.setState('skins');a.renderSkins()
    const b=document.querySelector(card)
    b.click();b.click()
  },{acct,card})
  await p.waitForSelector(card+'.on:enabled')
  assert.deepEqual(requests,[['/api/abyss/set',{acct,skin:id}]])
  assert.deepEqual(await p.evaluate(()=>[__abyss.rubies(),__abyss.meta.crystals]),[0,950])
  // 同一介面換成尚未購買的測試帳號。第一次預覽不送請求，之後連按只送一筆 buy。
  const buyer='RUBYTEST0002'
  await p.evaluate(({buyer,spent,card})=>{
    const a=__abyss
    a.ACC.acct=buyer
    Object.assign(a.meta,{skin:'explorer',skins:{},rubySpent:spent-5})
    a.renderSkins()
    document.querySelector(card).click()
  },{buyer,spent,card})
  assert.equal(await p.locator(card+'.armed').count(),1)
  assert.equal(requests.length,1)
  await p.evaluate(card=>{const b=document.querySelector(card);b.click();b.click()},card)
  await p.waitForSelector(card+'.on:enabled')
  assert.deepEqual(requests.slice(1),[['/api/abyss/buy',{acct:buyer,kind:'skin',id}]])
  assert.deepEqual(await p.evaluate(()=>[__abyss.rubies(),__abyss.meta.crystals]),[0,950])
  assert.deepEqual(errors,[])
  await p.close()
  console.log('PASS',id,'portrait, 5 rubies, confirmation, signed save, co-op FX, owned account set only')
}

async function run(){
  const browser=await launch()
  if(out)fs.mkdirSync(out,{recursive:true})
  try{
    await checkShop(browser,'foxfire',{width:1280,height:768})
    await checkShop(browser,'stardust',{width:390,height:844})
    await checkShop(browser,'lily',{width:844,height:390})
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
