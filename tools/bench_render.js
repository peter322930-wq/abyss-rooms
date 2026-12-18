// 同一場景、同一組主畫布 API。只比較指令數和暫停粒子，無法由此推算實機 FPS。
// node tools/bench_render.js [另一份已建置的專案根目錄]
const { launch, localPage } = require('./browser')
const path = require('node:path')
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'))
async function sample(browser, cam) {
  const page = await localPage(browser, {
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1
  }, root)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  try {
    await page.addInitScript(cam => {
      localStorage.setItem('abyss_ctrl', JSON.stringify({ cam, contrast: false, dimFlash: false, quality: 'high', gfx: false }))
      window.requestAnimationFrame = () => 0
      let seed = 813
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    }, cam)
    await page.goto('http://127.0.0.1/?quick=1&lang=zh')
    await page.waitForFunction(() => !!window.__abyss, null, { polling: 50, timeout: 8000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(800)
    const result = await page.evaluate(() => {
      const A = window.__abyss, G = A.G
      A.startRun()
      A.clearRoom()
      G.state = 'pause'
      G.parts = []; G.texts = []; G.pickups = []
      G.P.x = 400; G.P.y = 240; G.P.inv = 0
      G.cam.room = null; G.fade = G.shake = G.bannerT = 0; G.ftl = null
      performance.now = () => 1200
      for (let i = 0; i < 600; i++) {
        const x = 24 + (i * 47 % 750), y = 24 + (i * 37 % 430)
        G.bullets.push({ x, y, r: 4, own: i % 2 ? 'e' : 'p', color: '#ff709a', slow: i % 7 === 0 })
        G.parts.push({ x, y, life: 1, c: '#ff9406', s: 3 })
      }
      A.step(0)
      const ctx = document.getElementById('game').getContext('2d'), draws = {}, original = {}
      for (const m of ['drawImage', 'fillRect', 'stroke', 'arc', 'beginPath', 'fill', 'save', 'restore', 'translate']) {
        original[m] = ctx[m]
        draws[m] = 0
        ctx[m] = function (...args) { ++draws[m]; return original[m].apply(this, args) }
      }
      A.step(0)
      Object.assign(ctx, original)
      G.bullets = []; G.parts = []
      const e = A.spawn('slime', 380, 220)
      e.burn = 1; G.P.skin = 'lantern'
      Math.random = () => 0.001
      for (let i = 0; i < 60; i++) A.step(0)
      return { draws, total: Object.values(draws).reduce((a, b) => a + b, 0), pausedParticles: G.parts.length }
    })
    if (errors.length) throw new Error(errors.join('\n'))
    console.log(cam, JSON.stringify(result))
  } finally { await page.close() }
}
async function main() {
  const browser = await launch()
  try { for (const cam of ['follow', 'room']) await sample(browser, cam) }
  finally { await browser.close() }
}
main().catch(err => { console.error(err); process.exitCode = 1 })
