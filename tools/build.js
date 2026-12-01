// 把 src/ 的模組檔組回 game.js（包進防作弊閉包）。之後改程式請改 src/，再跑：
//   node tools/build.js            組出 game.js（先備份舊的到 _build_backups/）
//   node tools/build.js --check    只檢查：組出來的內容跟現在的 game.js 一不一樣（不寫檔）
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
const dir = path.join(R, 'src')
const wrap = JSON.parse(fs.readFileSync(path.join(dir, '_wrap.json'), 'utf8'))
const listed = new Set(wrap.order)
const extra = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !listed.has(f))
if (extra.length) { console.log('src/ 裡有沒列進 _wrap.json order 的檔：' + extra.join(', ') + '（要加進 order 才會被組進去）'); process.exit(1) }
// src/ 的 import／export 宣告只給人和工具（TypeScript、編輯器）看：組裝時拿掉，照 _wrap.json 的順序接在同一個閉包裡
const stripModuleLines = t => t.replace(/^import \{[^}\n]*\} from '\.\/[\w.]+';\n/gm, '').replace(/^export \{[^}\n]*\};\n/gm, '')
// 12-01 中英切換：組裝時把每個含中文的字串自動包上 L(...)（原始碼不用改；規則見 tools/i18n_lib.js）
const { transform } = require('./i18n_lib.js')
const out = wrap.head + wrap.order.map(f => transform(stripModuleLines(fs.readFileSync(path.join(dir, f), 'utf8')), null, f)).join('') + wrap.tail
if (/^(import|export) /m.test(out.slice(wrap.head.length))) { console.log('src/ 裡有格式不對的 import／export（必須是單行 import { a, b } from \'./xx.js\'; 或 export { a, b };）'); process.exit(1) }
// 語法檢查：組出來的整份要能被解析（不執行）
try { new Function(out) } catch (e) { console.log('組出來的 game.js 有語法錯誤：' + e.message); process.exit(1) }
const cur = fs.existsSync(path.join(R, 'game.js')) ? fs.readFileSync(path.join(R, 'game.js'), 'utf8') : ''
if (process.argv.includes('--check')) { console.log(out === cur ? '一致：src/ 組出來跟 game.js 完全相同' : '不一致：src/ 有改動還沒 build（或 game.js 被直接改過）'); process.exit(out === cur ? 0 : 2) }
if (out === cur) { console.log('沒有變動'); process.exit(0) }
const bk = path.join(R, '_build_backups'); fs.mkdirSync(bk, { recursive: true })
if (cur) fs.writeFileSync(path.join(bk, 'game_' + new Date().toISOString().replace(/[:.]/g, '-') + '.js'), cur)
fs.writeFileSync(path.join(R, 'game.js'), out)
console.log(`game.js 已更新（${wrap.order.length} 個模組，${out.length} 字元）；舊版備份在 _build_backups/`)
