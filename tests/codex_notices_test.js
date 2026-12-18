// node tests/codex_notices_test.js [截圖目錄]
// 單機武器、遺物、敵人同批收錄時的截圖與重疊檢查。
const path=require('node:path'), fs=require('node:fs'),assert=require('node:assert/strict')
const {launch,localPage}=require(path.resolve('tools/browser.js'))
const captureDir = process.argv[2]
const out=captureDir && path.resolve(captureDir)
if(out)fs.mkdirSync(out,{recursive:true})
const results={gameHash:require('node:crypto').createHash('sha256').update(fs.readFileSync('game.js')).digest('hex'),tests:[],errors:[],queue:[]}
async function go(browser,label,lang,viewport,phone){
 const p=await localPage(browser,{viewport,locale:'zh-TW',hasTouch:phone,isMobile:phone})
 try{
  p.on('pageerror',e=>results.errors.push(e.message))
  await p.addInitScript(()=>{
   localStorage.setItem('abyss_keytut','1');localStorage.setItem('abyss_btntut','1')
   let seed=87
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  })
  await p.goto('http://127.0.0.1/?api=0&localplay=1&nettest=1&manual=1&lang='+lang)
  await p.waitForFunction(()=>window.__abyss?.sprites.total>0&&__abyss.sprites.done===__abyss.sprites.total&&__abyss.moonPlateReady(1))
  await p.evaluate(async()=>{await document.fonts.ready;window.proofClock=performance.now();performance.now=()=>window.proofClock;__abyss.meta.diff='ultra';__abyss.startRun(false)})
  async function inspect(key,seconds,spawn){
   const state=await p.evaluate(({seconds,spawn})=>{
    const a=__abyss
    if(spawn){a.spawn('slime',170,250);a.spawn('turret',620,350);a.spawn('slime',140,140)}
    const seen=new Set(),overlaps=[]
    for(let j=0;j<Math.round(seconds*30);j++){
     window.proofClock+=1000/30;a.tick(1/30)
     const rows=a.G.texts.filter(t=>t.t.includes('📚')&&t.life>0)
     rows.forEach((r,i)=>{
      seen.add(r.t)
      if(rows.slice(0,i).some(q=>Math.abs(q.y-r.y)<16&&Math.abs(q.x-r.x)<100))overlaps.push(j)
     })
    }
    return {cx:a.R.cx,run:a.state,detected:[...seen],text:a.G.texts.filter(t=>t.t.includes('📚')).map(({x,y,t})=>({x,y,t})),
      overlapFrames:new Set(overlaps).size,hints:document.querySelector('#notices')?.innerText?.trim()?.slice(0,160)}
   },{seconds,spawn})
   results.tests.push({label,key,...state})
   if(out)await p.screenshot({path:path.join(out,label+'-'+key+'.png')})
   console.log(label,key,JSON.stringify(state))
   assert(state.cx.w.length>=1&&state.cx.r.length>=2)
   if(spawn)assert.deepEqual(state.cx.e.sort(),['slime','turret'])
  }
  await inspect('first',1.25,false)
  await inspect('enemy',1,true)

  {
    const expected={
      zh:['星火手槍 · 貼臉拳套','回彈彈簧 · 空包彈','泥沼史萊姆 · 符文砲台'],
      en:['Starfire Pistol · Point-Blank Knuckles','Bounce Spring · Blank Shot','Bog Slime · Rune Turret'],
      ja:['星火ピストル · 密着ナックル','反発スプリング · 空包弾','沼スライム · ルーン砲台']
    }[lang]
    async function verify(key,advance,kind,names,action,capture=true){
      const state=await p.evaluate(({advance,action})=>{
        const a=__abyss
        if(action==='story')a.loreGain(0,false)
        if(action==='pause')a.setState('pause')
        if(action==='play')a.setState('play')
        if(action==='fresh'){a.boss();a.G.codexT=0;a.tick(1/30)}
        if(action==='quit')a.setState('lobby')
        window.proofClock+=advance
        a.tick(1/30)
        const toast=document.querySelector('#toast')
        const visible=toast.checkVisibility({opacityProperty:true,visibilityProperty:true})
        const rect=toast.getBoundingClientRect()
        const text=visible?toast.innerText.replace(/\s+/g,' ').trim():''
        const codex=document.querySelectorAll('#toast[data-codex]').length
        return {visible,text,codex,left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,
          clipped:toast.scrollWidth>toast.clientWidth+1||rect.left<0||rect.top<0||rect.right>innerWidth||rect.bottom>innerHeight,
          combat:a.G.texts.filter(t=>t.t.includes('📚')).length,sent:action==='quit'?false:JSON.stringify(a.snap()).includes('📚'),
          queued:a.G.codexNotice?.names||[],inRun:!!a.G.codexNotice,state:a.state}
      },{advance,action})
      results.queue.push({label,key,...state})
      console.log(label,key,state.text || '-',state.queued.length)
      if(capture && out)await p.screenshot({path:path.join(out,label+'-'+key+'.png')})
      assert.equal(state.codex,kind==='📚'?1:0,key)
      assert.equal(state.visible,!!kind,key)
      if(kind)assert(state.text.includes(kind),key)
      if(names)assert(state.text.endsWith(names),key+': '+state.text)
      assert.equal(state.sent,false,key)
      assert.equal(state.combat,0,key)
      assert.equal(state.clipped,false,key)
      if(label==='landscape' && kind==='📚')assert(state.bottom<=67,'通知遮住起始武器標籤 '+state.bottom)
      return state
    }
    assert.equal((await verify('batch-one',0,'📚',expected[0],null,false)).queued.length,4)
    assert.equal((await verify('story',2200,'📜',null,'story')).queued.length,4)
    assert.equal((await verify('achievement',5300,'🏆')).queued.length,4)
    assert.equal((await verify('paused',2200,null,null,'pause',false)).queued.length,4)
    assert.equal((await verify('batch-two',10,'📚',expected[1],'play')).queued.length,2)
    assert.equal((await verify('batch-three',2200,'📚',expected[2])).queued.length,0)
    assert.equal((await verify('empty',2200,null,null,null,false)).queued.length,0)
    assert.equal((await verify('boss',100,'📚',null,'fresh',false)).inRun,true)
    assert.equal((await verify('cleared-on-lobby',100,null,null,'quit',false)).inRun,false)
  }

 }finally{await p.close()}
}
async function run(){
 const browser=await launch()
 try{
  await go(browser,'desktop','zh',{width:1366,height:768},false)
  await go(browser,'landscape','en',{width:844,height:390},true)
  await go(browser,'portrait','ja',{width:390,height:844},true)
  assert.deepEqual(results.errors,[])
  assert(results.tests.every(t=>t.overlapFrames===0))
  assert.equal(results.gameHash,require("node:crypto").createHash("sha256").update(fs.readFileSync("game.js")).digest("hex"))
  results.passed=true
 }finally{
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2))
  await browser.close()
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
