// 專項測試。四個 test_shot*.html 是截圖工具，沒有自動判定結果。
const fs = require('node:fs')
const path = require('node:path')
const { launch, runPage } = require('./browser')
const kw = process.argv[2] || ''
const pages = fs.readdirSync(path.resolve(__dirname, '..'))
  .filter(f => /^test_.*\.html$/.test(f) && !/^test_shot/.test(f) && f.includes(kw) && (kw || f !== 'test_bot.html'))
if (pages.includes('test_mplag.html')) pages.push('test_mplag.html?lag=150&shuf=1')
async function main() {
  if (!pages.length) throw new Error('找不到相符的測試頁')
  const browser = await launch()
  let failures = 0
  async function check(f) {
    try {
      const s = await runPage(browser, f, /endless/.test(f) ? 400000 : /bot/.test(f) ? 200000 : 45000)
      const j = JSON.parse(s.replace(/^(?:ALL PASS|FAILED)\s+/, ""))
      const idleBot = /^test_bot/.test(f) && (!j.frames || !j.rooms || !j.kills)
      const bad = idleBot || s.startsWith("FAILED") || j.err || j.fail || j.fails?.length || j.nErrors || j.errorsCount || j.errors?.length || j.errorsSeen?.length || /FAIL[ "\b]|失敗|✗/.test(s)
      if (bad) failures++
      console.log((bad ? '✗ ' : '✓ ') + f + ' ' + (process.env.FULL || bad ? s : s.replace(/\s+/g, ' ').slice(0, 220)))
    } catch (e) { failures++; console.error('✗ ' + f + ' ' + e.message) }
  }
  try {
    for (let i = 0; i < pages.length; i += 2) await Promise.all(pages.slice(i, i + 2).map(check))
  } finally { await browser.close() }
  console.log(pages.length + ' pages, ' + failures + ' flagged')
  if (failures) process.exitCode = 1
}
main().catch(e => { console.error(e); process.exitCode = 1 })
