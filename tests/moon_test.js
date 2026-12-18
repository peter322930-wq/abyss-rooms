// Exercise the actual options and rendering paths. No network, no profile edits.
const assert = require('node:assert/strict')
const { launch, localPage } = require('../tools/browser')
async function main() {
  const browser = await launch()
  try {
    const p = await localPage(browser, { viewport: { width: 1200, height: 720 }, deviceScaleFactor: 2 })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.addInitScript(() => {
      // Exercise the low-memory auto default without depending on host CPU count.
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
      window.lightDraws = 0
      const dst = CanvasRenderingContext2D.prototype, orig = dst.drawImage
      dst.drawImage = function (img, ...args) {
        if (img instanceof HTMLCanvasElement && img.width === 96 && img.height === 96) window.lightDraws++
        return orig.call(this, img, ...args)
      }
    })
    await p.goto('http://127.0.0.1/?localplay=1&api=0')
    await p.waitForFunction(() => !!window.__abyss?.G.R)
    const run = await p.evaluate(() => {
      document.getElementById('btnTut')?.dispatchEvent(new PointerEvent('pointerdown'))
      const a = window.__abyss, G = a.G
      const ctl = name => document.querySelector('#pause [data-control="' + name + '"]')
      const click = name => ctl(name).click()
      const power = x => { const s = ctl('bloomPower'); s.value = x; s.dispatchEvent(new Event('input', { bubbles: true })) }
      const states = []
      G.state = 'pause'; a.clearRoom()
      G.P.inv = 0; G.ftl = null
      G.bullets = [{ own:'e', x:400, y:240, vx:0, vy:0, r:6, life:2, color:'#ff4499' }]
      const capture = () => {
        window.lightDraws = 0; a.step(0)
        states.push([G.visualTier, G.particleTier, Math.round(G.bloomK*100), window.lightDraws, G.bullets.length])
      }
      capture()
      click('bloom'); capture()
      click('bloom'); capture()
      power(0); capture()
      power(42); capture()
      click('quality'); click('quality'); capture()
      click('particles'); capture()
      click('quality'); capture()
      click('bloom'); click('bloom'); capture()
      return states
    })
    assert.ok(run.every(s => s[4] === 1))
    assert.deepEqual(run.map(s => s.slice(0,3)), [[0,0,0],[0,0,0],[0,0,65],[0,0,0],[0,0,42],[1,1,42],[1,0,42],[2,0,42],[2,0,0]])
    for (const [, , power, draws] of run) assert.equal(draws>0,power>0)
    await p.reload()
    await p.waitForFunction(() => !!window.__abyss)
    const restored = await p.evaluate(() => { const opts = JSON.parse(localStorage.getItem('abyss_ctrl')); return [opts.quality, opts.bloom, opts.bloomPower, opts.particles, window.__abyss.G.bloomK] })
    assert.deepEqual(restored, ['high',false,42,'low',0])
    assert.deepEqual(errors, [])
    console.log('PASS auto fallback, rendering ON/OFF, zero bloom draw calls at 0%, independent presets, saved settings')
  } finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
