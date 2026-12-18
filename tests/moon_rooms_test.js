// Five real levels, real Canvas renderer. Optionally emit staged screenshots into a chosen folder.
const { launch, localPage } = require('../tools/browser')
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const output = process.argv[2]
async function main() {
  const browser = await launch()
  const errors = []
  try {
    const page = await localPage(browser, { viewport: {width:1280,height:768} })
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if (r.status()>=400) errors.push(r.status()+' '+r.url()) })
    await page.addInitScript(() => {
      localStorage.setItem('abyss_ctrl', JSON.stringify({quality:'high',cam:'room',bloom:true,bloomPower:76}))
      window.requestAnimationFrame = () => 0
      window.sceneTime = 5000
      performance.now = () => window.sceneTime
      let seed=58
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    })
    if (output) fs.mkdirSync(output,{recursive:true})
    const snap = async name => { if (output) await page.screenshot({path:path.join(output,name+'.png')}) }
    await page.goto('http://127.0.0.1/?api=0&localplay=1&lang=zh')
    await page.waitForFunction(()=>window.__abyss?.G.R && __abyss.sprites.total && __abyss.sprites.done === __abyss.sprites.total, null, {polling:50,timeout:10000})
    await page.evaluate(async()=>{
      await document.fonts.ready
      document.getElementById('btnTut')?.dispatchEvent(new PointerEvent('pointerdown'))
      const a=window.__abyss; a.G.R.god=1
      a.meta.runs=8
      a.G.state='play'
    })
    for (const floor of [1,2,3,4]) {
      await page.evaluate(n=>{
        const a=__abyss, G=a.G
        G.state='play'
        if(n===4)a.enterGhost()
        else {
          a.enterFloor(n)
          const bossRoom=[...G.floorMap.values()].find(c=>c.type==='boss')
          a.goRoom(bossRoom,null)
        }
        G.ftl=null; G.fade=G.shake=G.bannerT=G.meMark=0; G.texts=[]; G.parts=[]; G.pickups=[]
        const boss=G.enemies.find(e=>e.boss)
        if(!boss)throw new Error('No boss spawned in room '+n)
        Object.assign(boss,{x:528,y:184,spawn:0,st:"idle",flash:0})
        Object.assign(a.P,{x:246,y:320,aim:-.43,face:1,inv:0,mx:0,my:0,recoil:2})
        const e=a.spawn(['','slime','icebat','magmaslime','firewisp'][n],155,188)
        const f=a.spawn(['','sporecap','frostgolem','salamander','icebat'][n],651,316)
        e.spawn=f.spawn=0
        G.bullets=Array.from({length:17},(_,j)=>{
          const angle=(.25+j*.058)*Math.PI
          return {own:'e',x:boss.x+147*Math.cos(angle),y:boss.y+147*Math.sin(angle),r:6.5,slow:n===2,vx:0,vy:0,color:'#fd3669',life:3}
        })
        G.state='pause'; a.step(0)
      },floor)
      await page.waitForFunction(n=>__abyss.moonPlateReady(n),floor,{polling:40,timeout:8000})
      const state=await page.evaluate(()=>{
        const a=__abyss
        // Let the boss introduction finish before capturing combat. Keep both bloom samples on the same frame.
        for(let i=0;i<26;i++){ window.sceneTime+=110; a.step(0) }
        return [a.G.R.floor, a.G.bullets.length, a.G.enemies.some(e=>e.boss),a.G.room.grid.length]
      })
      assert.deepEqual(state,[floor,17,true,12])
      await snap('floor-'+floor)
      if(floor===1){
        await page.evaluate(()=>{document.querySelector('#pause [data-control=bloom]').click();document.querySelector('#pause [data-control=bloom]').click();__abyss.step(0)})
        assert.equal(await page.evaluate(()=>__abyss.G.bloomK),0)
        await snap('floor-1-off')
        await page.evaluate(()=>document.querySelector('#pause [data-control=bloom]').click())
      }
      await page.evaluate(()=>{__abyss.clearRoom();__abyss.step(0)})
    }
    const rift = await page.evaluate(()=>{
      const a = __abyss, G = a.G
      G.state='play'
      a.enterRift()
      const roomTypes = [...G.floorMap.values()].map(c=>c.rift?.id)
      for (const id of ['wrap','fold','time','echo','stasis','grav','core','boss']) {
        if (!roomTypes.includes(id) || !a.riftRoom(id)) throw Error('Rift room missing: '+id)
        a.step(.016)
      }
      G.bullets=[]; G.shake=G.fade=G.bannerT=0; G.ftl=null
      const bodies=G.enemies.filter(e=>e.projG)
      for (const e of bodies) e.spawn=0
      G.state='pause'
      for (let i=0;i<27;i++) {window.sceneTime+=110; a.step(0)}
      return [G.R.floor, a.moonPlateReady(5), bodies.length, new Set(bodies.map(e=>e.projG)).size]
    })
    assert.deepEqual(rift,[5,false,3,1])
    await snap('floor-5')
    const counts=await page.evaluate(()=>{
      const a=__abyss.sprites; return [Object.keys(a.S[a.mode]).length,a.total]
    })
    assert.equal(counts[0],counts[1])
    assert.deepEqual(errors,[])
    console.log('PASS all five boss rooms, rift rules and shared projections, bloom on/off, loaded all '+counts[0]+' registered sheets')
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
