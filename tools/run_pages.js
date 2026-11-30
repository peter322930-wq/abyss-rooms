// 跑所有 test_*.html（無頭 Edge），印出每頁 <pre id="out"> 的結果摘要。
// node tools/run_pages.js [關鍵字]   例：node tools/run_pages.js mp
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p))
const kw = process.argv[2] || ''
const pages = fs.readdirSync(R).filter(f => /^test_.*\.html$/.test(f) && f.includes(kw) && f !== 'test_bot.html')
const run = f => new Promise(res => {
  const url = 'file:///' + path.join(R, f).replace(/\\/g, '/')
  const p = spawn(edge, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=' + (/endless|ime/.test(f) ? 400000 : 120000), `--user-data-dir=${path.join(process.env.TEMP, 'abyss_pages_' + f)}`, '--dump-dom', url])
  let out = ''; p.stdout.on('data', d => { out += d })
  const t = setTimeout(() => p.kill(), 300000)
  p.on('close', () => { clearTimeout(t); const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(out); res([f, m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') : '（沒有 #out 輸出）']) })
})
;(async () => {
  const results = []
  for (let i = 0; i < pages.length; i += 4) results.push(...await Promise.all(pages.slice(i, i + 4).map(run)))
  let bad = 0
  for (const [f, o] of results) {
    const s = o.trim()
    const looksBad = /^running|^ERROR|"FAIL|FAIL |"(nErrors|errorsCount)":\s*[1-9]|"errors":\s*\[\s*"|失敗|✗/.test(s)
    if (looksBad) bad++
    console.log(`${looksBad ? '✗' : '✓'} ${f.padEnd(24)} ${(process.env.FULL ? s : s.replace(/\s+/g, ' ').slice(0, 220))}`)
  }
  console.log(bad ? `${bad} 頁看起來有問題（要人工看）` : '全部看起來正常')
})()
