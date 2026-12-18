'use strict'
// 從新版工作副本執行 node tests/save_compat.cjs <舊版前端本機目錄>。
// 隔離的空白瀏覽器全程沿用同一來源與同一份儲存空間。所有遊戲進度都經由正式遊戲的本機存檔函式寫入。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const current = process.cwd()
assert(process.argv[2], '請提供舊版前端本機目錄')
const old = path.resolve(process.argv[2])
const { launch, localPage } = require(path.join(current, 'tools', 'browser.js'))
const sha = data => createHash('sha256').update(data).digest('hex')

async function main() {
  const versions = [old, current].map(root => sha(fs.readFileSync(path.join(root, 'game.js'))))
  assert.notEqual(versions[0], versions[1], '需要兩份不同的遊戲前端')
  const browser = await launch()
  try {
    const page = await localPage(browser, {
      serviceWorkers:'block', locale:'zh-TW', viewport:{width:1280,height:768}
    }, old)
    const faults = []
    let mode = 0
    let httpRequests = 0
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => faults.push(e.message))
    page.on('console', msg => { if (msg.type() === 'error') faults.push(msg.text().slice(0,180)) })
    page.on('response', r => { if (r.status() >= 400) faults.push([r.status(), new URL(r.url()).pathname]) })
    // localPage 在底層提供舊版檔案。切換版本只改上層攔截規則，不匯入或複製任何瀏覽器資料。
    await page.route('**/*', async route => {
      const req = route.request(), u = new URL(req.url())
      if (u.origin !== 'http://127.0.0.1' || req.method() !== 'GET' || u.pathname.startsWith('/api/')) {
        faults.push('攔截非遊戲靜態檔請求')
        return route.abort('blockedbyclient')
      }
      httpRequests++
      const root = mode ? current : old
      const name = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)
      const file = path.resolve(root, '.' + name)
      if (!file.startsWith(root + path.sep) || !/^\/(?:[a-z0-9_.-]+\.(?:html|js|ico|webmanifest)|(?:lang|art|music|icons|vendor|tut)\/[a-z0-9_./-]+\.(?:woff2?|ttf|js|png|webp|json|jpg|mp3|ogg|webm|mp4|vtt))$/i.test(name)) {
        faults.push('非前端檔案 ' + name)
        return route.abort('blockedbyclient')
      }
      if (!mode) return route.fallback()
      return fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({path:file}) : route.fulfill({status:404,body:'missing'})
    })
    await page.routeWebSocket('**/*', socket => { faults.push('攔截 WebSocket'); socket.close() })
    await page.addInitScript(() => {
      localStorage.setItem('abyss_noana','1')
      localStorage.setItem('abyss_keytut','1')
    })
    const selectVersion = async code => {
      mode = code
      const game = page.waitForResponse(r => new URL(r.url()).pathname === '/game.js')
      await page.goto('http://127.0.0.1/?api=0&lang=zh&build=' + code)
      assert.equal(sha(await (await game).body()),versions[mode], '瀏覽器載入的程式與預期版本不同')
      await page.waitForFunction(() => window.__hub?.HUB.bgs.main && window.__abyss?.state === 'lobby')
      await page.locator('#boot').waitFor({state:'hidden'})
      assert.deepEqual(await page.evaluate(() => [__abyss.ACC.on, !!__abyss.ACC.acct, !!__abyss.G.saveWarn, !!__abyss.sprites]),[false,false,false,!!code])
      assert.deepEqual(faults,[])
    }
    const stored = () => page.evaluate(() => ({
      run:localStorage.getItem('abyss_rooms_run_v1'),meta:localStorage.getItem('abyss_rooms_v1'),
      prefs:localStorage.getItem('abyss_ctrl')
    }))
    const normal = () => page.evaluate(() => {
      const b=[...document.querySelectorAll('#diffRow button')].find(el => el.querySelector('b')?.textContent.includes('普通'))
      if (!b) throw Error('沒有普通難度按鈕')
      b.click()
    })
    const quit = () => page.evaluate(() => {
      const a=__abyss
      a.setState('pause')
      document.querySelector('#bSaveQuit').click()
      if (a.state!=='lobby'||a.R) throw Error('未能儲存並返回大廳')
    })
    const continueRun = () => page.evaluate(() => {
      __abyss.hubOpen('more')
      const button=document.querySelector('#bContinue')
      if (button.style.display === 'none') throw Error('舊版進度沒有續玩入口')
      button.click()
      if (__abyss.state!=='play') throw Error('未能續玩')
    })
    const state = () => page.evaluate(() => {
      const a=__abyss,m=a.meta,p=a.P,r=a.R
      const picked=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]))
      return JSON.parse(JSON.stringify({
        meta:picked(m,['crystals','runs','wins','best','up','diff','ench','farm','merch','arts','lore']),
        controls:['.ctlBsz input','.ctlHudA input'].map(sel => +document.querySelector(sel).value),
        run: r && {
          run:picked(r,['seed','depth','floor','loop','diff','str','crystals','dish','seeds','kills']),
          inventory:picked(p,['weapons','wi','relics','coins','hp','maxHp','autoFire','sharp','dmgMul']),
          room:[a.room.x,a.room.y],rooms:[...a.floorMap.values()].map(q=>[q.x,q.y,q.type,q.cleared,q.visited]),
          relics:r.relicDeck.state(),weapons:r.weaponDeck.state()
        }
      }))
    })
    await selectVersion(0)
    assert.equal((await stored()).run,null)
    // 只在測試用記憶體準備進度，透過 v3.32 的難度按鈕儲存永久資料，透過原滑桿寫入設定。
    await page.evaluate(() => {
      const a=__abyss
      if (a.ACC.on || a.meta.runs || a.meta.crystals) throw Error('不是乾淨的離線測試環境')
      a.hubOpen('more')
      Object.assign(a.meta, {
        runs:12, wins:2, best:3, crystals:735, up:{hp:2,coins:3,dmg:1},
        ench:{sharp:6}, arts:{broom:true},lore:[1,3],
        farm:{open:4,gift:1,plots:[{c:'grain',t:Math.floor(Date.now()/1000)},...Array(9).fill(null)],
          seeds:{bell:2,grain:3},bag:{bell:4,grain:6},dish:{bread:2,soup:1},eat:'bread'}
      })
      for(const [sel,v] of [['.ctlBsz input',135],['.ctlHudA input',65]]){
        const input=document.querySelector(sel)
        input.value=String(v)
        input.dispatchEvent(new Event('input',{bubbles:true}))
      }
    })
    await normal()
    await page.evaluate(() => {
      const a=__abyss
      a.startRun(false)
      a.clearRoom(); a.enterFloor(2); a.clearRoom()
      a.giveRelic('heart'); a.giveRelic('pierce')
      Object.assign(a.P,{hp:3, coins:77,weapons:['pistol','sniper'],wi:1})
      Object.assign(a.R,{str:2,crystals:21,seeds:{grain:1},kills:16})
      if (!a.P.autoFire || a.R.dish!=='bread') throw Error('舊版金穗麵包未生效')
      if (!a.saveRun()) throw Error('舊版 saveRun() 失敗')
    })
    const played = await state()
    assert.equal(played.run.run.floor,2)
    assert.equal(played.run.inventory.autoFire,true)
    assert.deepEqual(played.controls,[135,65])
    await quit()
    // 玩家存檔回大廳後取得下局的物資。續玩舊局不能再扣一份料理或清空下局背包。
    await page.evaluate(() => {
      __abyss.hubOpen('more')
      __abyss.meta.merch={bag:[{k:'w',id:'shotgun'},{k:'r',id:'power'},{k:'r',id:'roll',a:1}]}
    })
    await normal()
    const wanted = await state()
    const first = await stored()
    assert.ok(JSON.parse(first.meta)._c && JSON.parse(first.run)._c)
    assert.equal(JSON.parse(first.run).v,1)
    assert.equal(JSON.parse(first.prefs).bloom,undefined)
    assert.deepEqual(wanted.meta.farm.dish,{bread:1,soup:1})
    assert.equal(wanted.meta.merch.bag.length,3)
    await selectVersion(1)
    assert.deepEqual(await stored(),first,'首次開啟新版時舊資料遭到改寫')
    assert.deepEqual(await state(),wanted,'新版沒有完整保留永久進度、背包或舊設定')
    await continueRun()
    const resumed=await state()
    assert.deepEqual(resumed,{...wanted,run:played.run})
    // 模擬至少十秒遊戲時間，再用新版的寫入路徑儲存。測試戰鬥中禁止覆蓋。
    await page.evaluate(() => {
      const a=__abyss
      for(let i=0;i<301;i++)a.step(1/30)
      if(a.state!=='play')throw Error('續玩後遊戲中斷')
      a.P.coins+=12
      if(!a.saveRun())throw Error('新版存檔失敗')
      const key='abyss_rooms_run_v1',safe=localStorage.getItem(key)
      a.spawn('charger',600,200)
      if(a.saveRun()||safe!==localStorage.getItem(key))throw Error('戰鬥中覆寫了安全存檔')
      a.clearRoom()
    })
    const next = await state()
    assert.equal(next.run.inventory.coins,89)
    await quit()
    await normal()
    const second=await stored()
    assert.notEqual(first.run,second.run)
    assert.ok(JSON.parse(second.run)._c)
    await selectVersion(0)
    await continueRun()
    assert.deepEqual(await state(),next,'還原前端後讀不到新版寫出的進度')
    await quit()
    await selectVersion(1)
    await continueRun()
    assert.deepEqual(await state(),next,'再次升版時狀態有差異')
    await quit()
    const used = await page.evaluate(() => {
      const a=__abyss
      a.startRun(false)
      return {items:a.R.merch,weapon:a.P.weapons[0],power:a.P.relics.includes('power'),roll:a.P.relics.includes('roll'),
        bag:a.meta.merch.bag,dish:a.meta.farm.dish,auto:a.P.autoFire,ingredients:a.meta.farm.bag}
    })
    assert.deepEqual(used,{items:3,weapon:'shotgun',power:true,roll:true,bag:[],dish:{soup:1},auto:true,ingredients:{bell:4,grain:6}})
    await quit()
    await selectVersion(1)
    await continueRun()
    const after=await state()
    assert.deepEqual(after.meta.merch.bag,[])
    assert.deepEqual(after.meta.farm.dish,{soup:1})
    assert.equal(after.run.inventory.weapons[0],'shotgun')
    assert.deepEqual(faults,[])
    console.log('通過：v3.32 → 新版 → v3.32 回復 → 新版，簽章存檔、第二層進度、牌堆、武器、遺物、永久升級、田園、金穗麵包、商人背包、戰鬥保護與舊設定。')
    console.log(JSON.stringify({old:versions[0],current:versions[1],interceptedLocalRequests:httpRequests,faults}))
  } finally { await browser.close() }
}
main().catch(err=>{console.error(err);process.exitCode=1})

