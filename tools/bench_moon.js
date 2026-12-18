// 在專案根目錄執行 node tools/bench_moon.js。只使用本機網頁和隔離的 Chromium 設定檔。
// 特效繪製計數與計時分開。時間是暫停同一遊戲畫面時的 JS 畫布指令提交耗時，不代表實機 FPS。
'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const { launch, localPage } = require(path.resolve(process.cwd(), 'tools/browser'))
const warmup = 24, frames = 90
const burst = process.argv.includes('--burst') // 連續壓測會讓軟體光柵化指令堆積並反映於 P95。
async function main () {
  const browser = await launch()
  try {
    const page = await localPage(browser, {
      viewport: { width: 1280, height: 768 }, deviceScaleFactor: 2, reducedMotion: 'no-preference'
    }, process.cwd())
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()) })
    await page.addInitScript(() => {
      // 自動降級僅模擬裝置能力判斷。實際 CPU 和計時器維持原樣。
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
      if (!localStorage.getItem('abyss_ctrl')) {
        localStorage.setItem('abyss_ctrl', JSON.stringify({
          quality: 'high', particles: 'auto', cam: 'room', bloom: true, bloomPower: 100,
          contrast: false, dimFlash: false, gfx: true, size: 1.2, vib: false, hudA: 0.45, dps: false
        }))
      }
      window.realNow = performance.now.bind(performance)
      window.benchFrame = window.requestAnimationFrame.bind(window)
      window.sceneTime = 5000
      window.requestAnimationFrame = () => 0
      performance.now = () => window.sceneTime
      let seed = 813
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
      // 只標記 96×96 徑向光暈核心，排除相同尺寸的角色圖與其他快取。
      const proto = CanvasRenderingContext2D.prototype, radial = proto.createRadialGradient
      window.kernels = new WeakSet()
      proto.createRadialGradient = function (...args) {
        if (this.canvas.width === 96 && this.canvas.height === 96 && args.join(',') === '48,48,0,48,48,48') window.kernels.add(this.canvas)
        return radial.apply(this, args)
      }
    })
    await page.goto('http://127.0.0.1/?localplay=1&api=0&lang=zh')
    await page.waitForFunction(() => window.__abyss?.G.R && __abyss.sprites.total &&
      __abyss.sprites.done === __abyss.sprites.total && __abyss.moonPlateReady(1), null, { polling: 40, timeout: 15000 })
    await page.evaluate(async () => {
      await document.fonts.ready
      document.getElementById('btnTut')?.dispatchEvent(new PointerEvent('pointerdown'))
      const a = __abyss, G = a.G
      G.state = 'play'
      a.enterFloor(1)
      a.goRoom([...G.floorMap.values()].find(c => c.type === 'boss'), null)
      Object.assign(G.enemies.find(e => e.boss), { x: 528, y: 184, spawn: 0, st: 'idle', flash: 0 })
      Object.assign(a.P, { x: 246, y: 320, aim: -0.43, inv: 0, recoil: 2 })
      Object.assign(G, { state: 'pause', fade: 0, shake: 0, bannerT: 0, meMark: 0, ftl: null, texts: [], pickups: [] })
      G.bullets = Array.from({ length: 240 }, (_, i) => ({
        x: 70 + i * 47 % 660, y: 80 + i * 37 % 330, vx: 0, vy: 0, life: 3, r: 4,
        own: i % 4 ? 'e' : 'p', slow: i % 7 === 0, color: '#fc4572'
      }))
      G.parts = Array.from({ length: 480 }, (_, i) => ({
        x: 64 + i * 31 % 672, y: 75 + i * 43 % 336, life: 1, c: '#ed791b', s: 3.125
      }))
      window.barrage = JSON.stringify(G.bullets)
      for (let i = 0; i < 28; i++) { window.sceneTime += 110; a.step(0) }
    })
    const cases = [
      ['manual100', 'high', true, 100, 100],
      ['manual50', 'high', true, 50, 50],
      ['manual0', 'high', true, 0, 0],
      ['off', 'high', false, 100, 0],
      ['autoHigh', 'high', 'auto', 65, 65],
      ['autoLow', 'low', 'auto', 65, 0],
      ['manualLow', 'low', true, 100, 100],
      ['autoDevice', 'auto', 'auto', 65, 0]
    ]
    const results = {}
    for (const [name, quality, bloom, power, expected] of cases) {
      const r = await page.evaluate(async ({ quality, bloom, power, warmup, frames, burst }) => {
        const a = __abyss, G = a.G
        const read = () => JSON.parse(localStorage.getItem('abyss_ctrl'))
        const ctl = k => document.querySelector('#pause [data-control="' + k + '"]')
        for (const [key, target] of [['quality', quality], ['bloom', bloom]]) {
          for (let n = 0; n < 4 && read()[key] !== target; n++) ctl(key).click()
          if (read()[key] !== target) throw Error('無法切換 ' + key)
        }
        const s = ctl('bloomPower')
        s.value = String(power)
        s.dispatchEvent(new Event('input', { bubbles: true }))
        if (read().bloomPower !== power) throw Error('強度未保存')
        const game = document.querySelector('#game'), ctx = game.getContext('2d')
        const img = ctx.drawImage, rect = ctx.fillRect, arc = ctx.arc
        let glow = 0, alpha = 0, particles = 0, enemyRings = 0
        ctx.drawImage = function (src, ...args) {
          if (window.kernels.has(src) && src.width === 96 && src.height === 96) { glow++; alpha += this.globalAlpha }
          return img.call(this, src, ...args)
        }
        ctx.fillRect = function (x, y, w, h) {
          if (w === 3.125 && h === 3.125 && this.fillStyle === '#ed791b') particles++
          return rect.call(this, x, y, w, h)
        }
        ctx.arc = function (x, y, r, ...args) {
          if (r === 4 * 1.3 + 2) enemyRings++
          return arc.call(this, x, y, r, ...args)
        }
        try { a.step(0) } finally { Object.assign(ctx, { drawImage: img, fillRect: rect, arc }) }
        const times = []
        for (let i = -warmup; i < frames; i++) {
          if (!burst) await new Promise(resolve => window.benchFrame(resolve))
          const t = window.realNow()
          a.step(0)
          const elapsed = window.realNow() - t
          if (i >= 0) times.push(elapsed)
        }
        times.sort((a, b) => a - b)
        const median = (times[frames / 2 - 1] + times[frames / 2]) / 2
        return {
          tier: G.visualTier, resolution: game.width + '×' + game.height,
          power: Math.round(G.bloomK * 100), glow, alpha: +alpha.toFixed(3),
          particles, cap: G.particleCap, particleRate: G.particleRate, maxPfx: G.maxPfx,
          enemyRings, bullets: G.bullets.length, intact: window.barrage === JSON.stringify(G.bullets),
          medianMs: +median.toFixed(3), p95Ms: +times[Math.ceil(frames * 0.95) - 1].toFixed(3)
        }
      }, { quality, bloom, power, warmup, frames, burst })
      results[name] = r
      assert.equal(r.power, expected, name)
      assert.equal(r.glow > 0, expected > 0, name)
      assert.equal(r.tier, quality === 'high' ? 2 : 0, name)
      assert.equal(r.particles, r.cap, name)
      assert.equal(r.bullets, 240, name)
      assert.equal(r.enemyRings, 180, name)
      assert(r.intact, name + ' 彈幕改變')
      assert(r.medianMs >= 0 && r.p95Ms >= r.medianMs && r.p95Ms > 0, name + ' 計時異常')
    }
    const { manual100: full, manual50: half, autoDevice: low, manualLow } = results
    assert.equal(full.glow, half.glow)
    assert(Math.abs(full.alpha - half.alpha * 2) < 0.01, '實際光暈透明度須反映強度')
    assert(low.particles < full.particles && low.particleRate < full.particleRate && low.maxPfx < full.maxPfx)
    assert(manualLow.glow < full.glow, '低畫質應降低泛光繪製預算')
    assert.notEqual(low.resolution, full.resolution)
    await page.reload()
    await page.waitForFunction(() => !!window.__abyss, null, { polling: 40, timeout: 10000 })
    const restored = await page.evaluate(() => {
      const c = JSON.parse(localStorage.getItem('abyss_ctrl'))
      return [c.quality, c.bloom, c.bloomPower, c.particles, c.size, c.vib, c.hudA, c.dps, c.cam, __abyss.G.bloomK, __abyss.G.visualTier]
    })
    assert.deepEqual(restored, ['auto', 'auto', 65, 'auto', 1.2, false, 0.45, false, 'room', 0, 0])
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({
      passed: true, browser: browser.version(), warmup, frames,
      pacing: burst ? '連續提交壓測' : '每次 requestAnimationFrame 提交一幀，排程等待時間不計',
      scope: '同一首領房，模擬雙核心裝置判斷，暫停遊戲，每幀 JS 畫布指令提交耗時（毫秒），非實機 FPS。',
      preferencesRestored: true, results
    }, null, 2))
  } finally { await browser.close() }
}
main().catch(err => { console.error(err); process.exitCode = 1 })

