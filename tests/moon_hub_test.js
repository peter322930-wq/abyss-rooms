// Local regression for the live multi-room lobby. Optional screenshots: node tests/moon_hub_test.js <folder>
const { launch, localPage } = require('../tools/browser')
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const output = process.argv[2]

async function main() {
  const browser = await launch()
  const errors = []
  try {
    const page = await localPage(browser, { viewport: { width:1280, height:768 } })
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()) })
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status()+' '+r.url()) })
    if (output) fs.mkdirSync(output,{recursive:true})
    const snap = async name => {
      if (output) await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'})
      assert.deepEqual(errors,[])
    }
    await page.addInitScript(()=>{
      if (!localStorage.getItem('abyss_ctrl')) localStorage.setItem('abyss_ctrl',JSON.stringify({quality:'high', bloom:true, bloomPower:72}))
      localStorage.setItem('abyss_keytut','1')
    })
    await page.goto('http://127.0.0.1/?api=0&lang=zh')
    await page.waitForFunction(()=>window.__hub?.HUB.bgs.main && window.__abyss?.sprites.total &&
      __abyss.sprites.done===__abyss.sprites.total && __abyss.state==='lobby')
    await page.evaluate(()=>document.fonts.ready)
    await page.locator('#boot').waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>__abyss.ACC.on),false)
    const registered = await page.evaluate(()=>{
      const art=__abyss.sprites
      return Object.keys(art.S[art.mode]).filter(k=>k.startsWith('hub/'))
    })
    for (const k of ['hub_portal_frame','hall_plaque','hall_medal','ws_furnace','farm_planter','farm_cookpot','dish_icons','crop_bell','crop_grain']) {
      assert.ok(registered.includes('hub/'+k),'Missing hub sprite: '+k)
    }

    // Fast-forward walking distances only. Door tests still cross the real threshold using the keyboard.
    async function position(x,y,near) {
      await page.evaluate(([x,y])=>{ Object.assign(__hub.HUB,{x,y,tgt:null,near:null}) },[x,y])
      if (near) await page.waitForFunction(id=>__hub.HUB.near?.id===id,near)
    }
    async function cross(x,y,key,room) {
      await position(x,y)
      await page.keyboard.down(key)
      try { await page.waitForFunction(name=>__hub.HUB.room===name,room) }
      finally { await page.keyboard.up(key) }
      await page.waitForFunction(()=>__hub.HUB.fade===0)
    }
    async function view(room) {
      await page.waitForFunction(r=>__hub.HUB.room===r && __hub.HUB.bgs[r]?.bg && !__hub.HUB.modal && __hub.HUB.fade===0,room)
      await page.waitForTimeout(130)
      const result = await page.evaluate(()=>{
        const h=__hub.HUB, b=h.bgs[h.room], cv=document.querySelector('#game')
        const small=document.createElement('canvas')
        small.width=100; small.height=60
        const ctx=small.getContext('2d')
        ctx.drawImage(cv,0,0,100,60)
        const pixels=ctx.getImageData(0,0,100,60).data
        const colors=new Set(new Uint32Array(pixels.buffer))
        return { colors:colors.size, width:b.bg.width, height:b.bg.height, lit:!!(b.mul && b.add), visible:cv.clientWidth>0 && cv.clientHeight>0 }
      })
      assert.ok(result.colors>100 && result.visible && result.lit,'Blank or incomplete scene: '+JSON.stringify(result))
      assert.equal(result.width,({main:480,farm:680,hall:640,work:680})[room])
      assert.equal(result.height,280)
      await snap('hub-'+room)
    }
    const close = async () => {
      await page.locator('.hubHead button').click()
      await page.locator('.hubModal').waitFor({state:'hidden'})
    }
    const farm = () => page.evaluate(()=>__hub.meta.farm)
    const settled = () => page.waitForFunction(()=>!__hub.HUB.busy)
    const card = title => page.locator('.farmC').filter({hasText:title})
    const use = async (x,y,id) => {
      await position(x,y,id)
      await page.keyboard.press('e')
    }

    await view('main')
    await page.locator('#hubMenu').click()
    await page.locator('#bStart').waitFor()
    await page.waitForTimeout(250)
    assert.ok(await page.locator('#lobby').evaluate(e=>e.scrollWidth<=e.clientWidth))
    const difficulty = [await page.locator('#diffInfo').innerText()]
    // Avoid the ultra-easy starter relics when checking the soup's exact health increase.
    await page.locator('#diffRow button').filter({hasText:'普通'}).click()
    assert.equal(await page.evaluate(()=>__hub.meta.diff),'normal')
    difficulty.push(await page.locator('#diffInfo').innerText())
    await page.locator('#lobby').evaluate(node=>node.scrollTop=0)
    await snap('hub-menu')
    await page.locator('#lobby > button.meta').first().click()
    await page.locator('#hubMenu').waitFor()

    await cross(480,507,'s','hall')
    await view('hall')
    await use(640,360,'trophy')
    await page.locator('.hallG button').first().waitFor()
    assert.equal(await page.locator('.hallG button').count(),10)
    await page.waitForTimeout(200)
    await snap('hub-achievements')
    await page.locator('.hallG button').first().click()
    await page.locator('.hallA').first().waitFor()
    await close()
    await cross(640,130,'w','main')
    await cross(910,284,'d','work')
    await position(383,300)
    await view('work')
    await use(304,348,'craft')
    await page.locator('.hubHead h3').filter({hasText:'藍圖工坊'}).waitFor()
    await close()
    await cross(51,332,'a','main')
    await cross(52,284,'a','farm')
    await page.waitForFunction(()=>__hub.meta.farm?.gift===1 && !__hub.HUB.busy)
    assert.deepEqual((await farm()).seeds,{bell:2,grain:2})
    for (const [plot,x,title,crop] of [[0,160,'鈴光草','bell'],[1,384,'金穗','grain']]) {
      await use(x,496,'plot'+plot)
      await card(title).locator('button').click()
      await settled()
      const state=await farm()
      assert.equal(state.plots[plot].c,crop)
      assert.equal(state.seeds[crop],1)
      await close()
    }
    // Advance only these two local timestamps. Harvest, ingredient validation and cooking use normal UI handlers.
    await page.evaluate(()=>{ for (const p of __hub.meta.farm.plots) if (p) p.t-=1800 })
    await position(410,360)
    await view('farm')
    await use(160,496,'plot0')
    await page.waitForFunction(()=>__hub.meta.farm.bag.bell && !__hub.HUB.busy)
    const harvested=await farm()
    assert.deepEqual(harvested.seeds,{bell:2,grain:2})
    assert.deepEqual(harvested.bag,{bell:2,grain:2})
    assert.ok(harvested.plots.every(p=>!p))

    await use(1216,499,'f_pot')
    const soup=card('鈴光湯')
    await soup.waitFor()
    await page.waitForTimeout(200)
    assert.equal(await card('金穗麵包').locator('button').first().isDisabled(),true)
    assert.ok(await soup.locator('canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n)))
    await snap('hub-kitchen')
    await soup.locator('button').first().click()
    await settled()
    const cooked=await farm()
    assert.deepEqual(cooked.bag,{grain:1})
    assert.deepEqual(cooked.dish,{soup:1})
    assert.equal(await soup.locator('button').first().isDisabled(),true)
    await soup.locator('button').filter({hasText:'帶這道'}).click()
    await settled()
    assert.equal((await farm()).eat,'soup')
    await close()

    await cross(1308,332,'d','main')
    // 靜態陰影獨立於泛光。用 0 強度啟動大廳時，不應產生加光畫布。
    await page.evaluate(()=>localStorage.setItem('abyss_ctrl',JSON.stringify({quality:'high',bloom:true,bloomPower:0,gfx:true})))
    await page.reload()
    await page.waitForFunction(()=>window.__hub?.HUB.bgs.main?.mul && window.__abyss?.state==='lobby')
    assert.deepEqual(await page.evaluate(()=>[__abyss.G.bloomK,!!__hub.HUB.bgs.main.add]),[0,false])
    await page.evaluate(()=>{
      const slider=document.querySelector('#pause [data-control=bloomPower]')
      slider.value='60'
      slider.dispatchEvent(new Event('input',{bubbles:true}))
    })
    await page.waitForFunction(()=>window.__hub.HUB.bgs.main.add && __abyss.G.bloomK===.6)
    // Reload verifies the saved dish and the low graphics path in a fresh lobby.
    await page.evaluate(()=>localStorage.setItem('abyss_ctrl',JSON.stringify({quality:'low',bloom:false})))
    await page.reload()
    await page.waitForFunction(()=>window.__hub?.HUB.bgs.main && window.__abyss?.state==='lobby')
    assert.equal((await farm()).eat,'soup')
    assert.deepEqual(await page.evaluate(()=>[__abyss.G.lowFx,__abyss.G.bloomK,!!__hub.HUB.bgs.main.mul]),[true,0,false])
    await position(480,203)
    await page.locator('.hubBtn.go').click()
    await page.waitForFunction(()=>window.__abyss?.state==='play' && __abyss.R?.dish==='soup')
    assert.deepEqual(await page.evaluate(()=>[__abyss.R.diff,__abyss.ME.maxHp-__abyss.ME.baseMaxHp]),['normal',2])
    const consumed=await farm()
    assert.equal(consumed.eat,'')
    assert.deepEqual(consumed.dish,{})
    await page.waitForTimeout(500)
    await snap('hub-run')
    for (const text of difficulty) assert.doesNotMatch(text,/undefined|NaN|Infinity/, 'Invalid difficulty preview: '+text)
    console.log('PASS multi-room hub, six door directions, '+registered.length+' hub sheets, achievement details, farming, cooking, persisted meal and single-use consumption')
  } catch (err) {
    console.error(errors)
    throw err
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
