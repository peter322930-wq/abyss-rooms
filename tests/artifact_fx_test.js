// node tests/artifact_fx_test.js [截圖資料夾]
// 本機隔離存檔。用遊戲原本的按鍵、物理與繪圖流程逐格施放，截圖保留戰場中央。
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {launch, localPage} = require('../tools/browser')
const out = process.argv[2]
const weapons = ['portalgun', 'jetpack', 'gravcannon', 'broom', 'wallgun']

async function checkMode(browser, quality) {
  const page = await localPage(browser, {viewport: {width: 1600, height: 960}, deviceScaleFactor: 1.5})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', request => {
    const u = new URL(request.url())
    if (u.pathname.startsWith('/api/') || /^https?:$/.test(u.protocol) && u.origin !== 'http://127.0.0.1') errors.push(u.origin + u.pathname)
  })
  await page.addInitScript(quality => {
    for (const key of ['abyss_noana', 'abyss_keytut', 'abyss_btntut', 'abyss_leftstart']) localStorage.setItem(key, '1')
    localStorage.setItem('abyss_ctrl', JSON.stringify({
      quality, particles: quality, bloom: quality === 'high', bloomPower: 100,
      dimFlash: false, shake: 'off', dps: false, cam: 'room'
    }))
    let seed = 124
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    window.clockT = 2000
    performance.now = () => window.clockT
  }, quality)
  await page.goto('http://127.0.0.1/?api=0&nettest=1&manual=1&lang=zh')
  await page.waitForFunction(() => window.__abyss?.sprites.total &&
    __abyss.sprites.done === __abyss.sprites.total && __abyss.moonPlateReady(1))
  const mode = await page.evaluate(async () => {
    await document.fonts.ready
    const a = __abyss, g = a.G
    const key = type => window.dispatchEvent(new KeyboardEvent(type, {code: 'KeyJ', key: 'j'}))
    const step = frames => {
      for (let i = 0; i < frames; i++) {
        window.clockT += 1000 / 60
        a.step(1 / 60)
      }
    }
    const shoot = () => {
      key('keydown')
      step(1)
      key('keyup')
      if (!(a.P.fireT > 0)) throw Error('神器沒有觸發攻擊')
    }
    window.fxTest = {step, shoot}
    return [a.ACC.on, g.visualTier, g.particleTier, g.bloomK]
  })
  assert.deepEqual(mode, quality === 'high' ? [false, 2, 2, 1] : [false, 0, 0, 0])
  for (const id of weapons) {
    const shot = async (suffix = '') => {
      if (!out) return
      await page.screenshot({path: path.join(out, id + '-' + quality + suffix + '.png'),
        clip: suffix === '-land' ? {x: 790, y: 394, width: 736, height: 430}
          : suffix === '-orbit' ? {x: 130, y: 152, width: 956, height: 742}
          : {x: 360, y: 308, width: 768, height: 432}})
    }
    const start = await page.evaluate(id => {
      const a = __abyss, g = a.G
      a.startRun(false); a.clearRoom(); a.setState('play'); a.setAuto()
      g.bannerT = g.fade = g.meMark = g.shake = 0
      g.ftl = null; g.texts = []; g.parts = []; g.pickups = []
      g.codexT = g.achT = 60
      const x = {portalgun: 370, jetpack: 190, gravcannon: 260, broom: 304, wallgun: 248}[id]
      // 固定開局的遺物倍率，先驗證無加成的 104 格掃擊，再獨立驗證巨彈模組與環星儀。
      Object.assign(a.P, {x, y: id === 'jetpack' ? 326 : 262, inv: 0, fireT: 0, weapons: [id], wi: 0,
        aim: 0, face: 1, burn: 0, freezeHit: 0, sizeMul: 1, meleeMul: 1, rateMul: 1, extraShots: 0,
        homing: 0, orbit: 0, relics: []})
      if (id === 'portalgun') a.spawn('slime', 190, 262)
      if (id === 'gravcannon') a.spawn('slime', 522, 262)
      if (id === 'broom') a.spawn('slime', 358, 262)
      const hp = g.enemies[0]?.hp
      fxTest.shoot()
      if (id === 'jetpack') {
        fxTest.step(21)
        const path = a.snap().P[0].jf
        return path?.length === 4 && path[2] === a.P.jx1 && path[3] === a.P.jy1 &&
          a.P.jumpT > 0 && a.P.x > a.P.jx0 && a.P.x < a.P.jx1
      }
      if (id === 'broom') {
        fxTest.step(6)
        const e = g.enemies[0]
        const strike = a.snap().P[0].bf
        return strike?.length === 4 && strike[1] === 104 && strike[2] === 2.4 && strike[3] === 1 &&
          a.P.swingN === 1 && performance.now() - a.P.swingAt < 160 &&
          e.kbT > 0 && e.x > 358 && e.hp === hp
      }
      if (id === 'portalgun') {
        fxTest.step(32)
        if (g.portals.length !== 1 || a.P.fireT > 0) return false
        a.clearRoom()
        a.spawn('slime', 550, 262)
        fxTest.shoot()
      }
      fxTest.step(id === 'portalgun' ? 8 : 15)
      const kind = {portalgun: 'portal', gravcannon: 'bhole', wallgun: 'wall'}[id]
      return g.bullets.some(b => b.own === 'p' && b[kind] && b.life > 0 && Number.isFinite(b.x + b.y))
    }, id)
    if (!start) console.log(await page.evaluate(() => {
      const a=__abyss, p=a.P, e=a.enemies[0]
      return {pose:p.swingN, elapsed:performance.now()-p.swingAt, relics:p.relics, radius:p.sizeMul,
        melee:p.meleeMul, burn:p.burn, extra:p.extraShots, hp:e?.hp, kb:e?.kbT, x:e?.x, arc:a.snap().P[0].bf}
    }))
    assert.equal(start, true, quality + ' ' + id + ' 啟動')
    const projectile = id !== 'jetpack' && id !== 'broom'
    await shot(projectile ? '-flight' : '')
    if (id === 'wallgun') {
      await page.evaluate(() => fxTest.step(15))
      await shot('-warning')
    }
    const active = await page.evaluate(id => {
      const a = __abyss, g = a.G, {step} = fxTest
      if (id === 'portalgun') {
        step(23)
        return g.portals.length === 2 && g.portals[0].x < a.P.x && g.portals[1].x > a.P.x &&
          g.portals.every(p => p.t > .25) && g.enemies[0].x < a.P.x
      }
      if (id === 'jetpack') {
        step(24)
        return a.P.jumpT === 0 && a.P.x === a.P.jx1 && a.P.y === a.P.jy1
      }
      if (id === 'gravcannon') {
        step(34)
        return g.bholes.length === 1 && g.bholes[0].life > 0 && g.enemies[0]?.bh === g.bholes[0]
      }
      if (id === 'broom') {
        step(9)
        return g.enemies[0].kbT > 0 && g.enemies[0].x > 460
      }
      const wall = g.temps.find(t => t.kind === 'pwall')
      if (!(wall?.warn > 0)) return false
      step(17)
      return wall.warn <= 0 && wall.life > 0 && wall.hp === wall.hp0 && g.temps.includes(wall)
    }, id)
    assert.equal(active, true, quality + ' ' + id + ' 持續效果')
    if (projectile) await shot()
    if (id === 'jetpack') await shot('-land')
    if (id === 'wallgun') {
      await page.evaluate(() => {
        const t = __abyss.G.temps.find(t => t.kind === 'pwall')
        t.hp = 2; t.life = .86
        fxTest.step(2)
      })
      await shot('-cracked')
      const gone = await page.evaluate(() => {
        fxTest.step(55)
        return !__abyss.G.temps.some(t => t.kind === 'pwall')
      })
      assert.ok(gone)
    }
    if (id === 'broom') {
      const orbit = await page.evaluate(() => {
        const a = __abyss
        Object.assign(a.P,{orbit:1, extraShots:1, sizeMul:1.5, fireT:0})
        a.P.relics.push('big','orbit')
        fxTest.shoot(); fxTest.step(5)
        const cast = a.snap().P[0].bf
        return [cast[1],Math.round(cast[2]*100),cast[3],a.P.spins?.length]
      })
      assert.deepEqual(orbit,[156,258,2,1])
      await shot('-orbit')
    }
    assert.deepEqual(errors, [])
    console.log('PASS', quality, id)
  }
  await page.close()
}

async function main() {
  if (out) fs.mkdirSync(out, {recursive: true})
  const browser = await launch()
  try {
    for (const quality of ['high', 'low']) await checkMode(browser, quality)
  } finally { await browser.close() }
}
main().catch(err => { console.error(err); process.exitCode = 1 })
