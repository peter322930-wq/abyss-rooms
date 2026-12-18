// Playwright with a local Chromium, Chrome or Edge. No production API requests.
const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
async function launch() {
  const local = [chromium.executablePath(),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].find(f => fs.existsSync(f))
  const executablePath = process.env.ABYSS_BROWSER || local
  return chromium.launch({ executablePath, args: ['--disable-gpu', '--mute-audio'] })
}
async function localPage(browser, options = {}, assetRoot = root) {
  const site = path.resolve(assetRoot)
  const page = await browser.newPage(options)
  await page.route('**/*', route => {
    const u = new URL(route.request().url())
    if (u.origin !== 'http://127.0.0.1') return route.abort()
    if (u.pathname.startsWith('/api/')) return route.fulfill({ status: 200, json: {} })
    const file = path.resolve(site, '.' + (u.pathname === '/' ? '/index.html' : u.pathname))
    if (!file.startsWith(site + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return route.fulfill({ status: 404, body: 'missing file' })
    }
    return route.fulfill({ path: file })
  })
  return page
}
async function runPage(browser, name, budget = 120000) {
  const page = await localPage(browser)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  try {
    await page.goto('http://127.0.0.1/' + name)
    const session = await page.context().newCDPSession(page)
    let output = ''
    // 讀到結果立即結束，避免測試完成後仍在背景跑數千次繪圖。
    for (let remaining = budget; remaining > 0;) {
      // 把虛擬時間分段，讓軟體繪圖的機器定期回報進度。總遊玩時間與檢查條件不變。
      const ms = Math.min(remaining, /^test_bot/.test(name) ? 5000 : 3500)
      const done = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(name + ' timed out')), 120000)
        session.once('Emulation.virtualTimeBudgetExpired', () => { clearTimeout(timer); resolve() })
      })
      await session.send('Emulation.setVirtualTimePolicy', { policy: 'pauseIfNetworkFetchesPending', budget: ms })
      await done
      output = await page.evaluate(() => document.getElementById('out')?.textContent?.trim())
      if (output && !/^running/i.test(output)) break
      remaining -= ms
    }
    if (errors.length) throw new Error(name + ': ' + errors.slice(0, 3).join(' / '))
    if (!output || output === 'running') throw new Error(name + ': missing result')
    return output
  } finally { await page.close() }
}
module.exports = { launch, localPage, runPage }
