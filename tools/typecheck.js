// TypeScript 型別檢查（只檢查、不產生檔案）。src/ 有 import／export，所以 TypeScript 看得懂模組之間的依賴，
// 能抓到：打錯的變數／函式名稱、呼叫不存在的函式、參數數量錯、把物件當數字用……
// 現有的 16 個警告都是「瀏覽器型別太嚴格」的誤報（11-30 逐條看過），記在 types/tsc_baseline.json；
// 只有「比基準多出來的新問題」才算失敗（只會越來越少，不會偷偷變多）。
//   node tools/typecheck.js              檢查
//   node tools/typecheck.js --baseline   把目前的警告存成新基準（修掉舊警告後用）
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
const r = spawnSync(process.execPath, ['C:/AI/_tools_js/node_modules/typescript/bin/tsc', '-p', path.join(R, 'tsconfig.json')], { encoding: 'utf8', cwd: R })
const errs = (r.stdout + r.stderr).split('\n').filter(l => / error TS\d+:/.test(l))
// 用「檔案＋錯誤碼＋訊息」比對（不看行號，改程式行號會跑掉）
const key = l => l.replace(/\(\d+,\d+\)/, '')
const BASE = path.join(R, 'types', 'tsc_baseline.json')
if (process.argv.includes('--baseline')) { fs.writeFileSync(BASE, JSON.stringify(errs.map(key).sort(), null, 1)); console.log(`基準已更新：${errs.length} 個已知警告`); process.exit(0) }
const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : []
const left = base.slice(); const fresh = []
for (const e of errs) { const i = left.indexOf(key(e)); if (i >= 0) left.splice(i, 1); else fresh.push(e) }
if (fresh.length) { console.log(`型別檢查：${fresh.length} 個新問題`); fresh.forEach(e => console.log('  ' + e)); process.exit(1) }
console.log(`型別檢查通過（已知警告 ${errs.length} 個${left.length ? `，比基準少 ${left.length} 個，可以跑 --baseline 更新` : ''}）`)
