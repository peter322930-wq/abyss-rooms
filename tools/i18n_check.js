// 12-01 中英切換：找出所有要翻譯的中文（src/ 字串、資料表、index.html），跟 lang/en.js 比對，列出還沒翻的。
//   node tools/i18n_check.js            列出統計＋前 40 個沒翻的
//   node tools/i18n_check.js --all      列出全部沒翻的
//   node tools/i18n_check.js --keys     另外寫 lang/keys.json（每個 key 出現在哪些檔案，翻譯時參考用）
//   node tools/i18n_check.js --strict   有沒翻的就失敗（test_all 用）
'use strict'
const fs = require('fs'), path = require('path'), vm = require('vm')
const { transform, CJK } = require('./i18n_lib.js')
const R = path.join(__dirname, '..')
const keys = new Map(), add = (k, f) => { k = (k || '').trim(); if (!k || !CJK.test(k)) return; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(f) }
// 1) src/ 的字串（跟 build 用同一套規則）
const wrap = JSON.parse(fs.readFileSync(path.join(R, 'src/_wrap.json'), 'utf8'))
for (const f of wrap.order) transform(fs.readFileSync(path.join(R, 'src', f), 'utf8'), add, f)
transform(fs.readFileSync(path.join(R, 'net.js'), 'utf8'), add, 'net.js')   // net.js 的字串用 netT() 包
// 2) 資料表：在沙盒裡載入（不翻譯），收集所有中文字串值
const sandbox = { window: {}, console, module: undefined }; sandbox.window = sandbox; vm.createContext(sandbox)
for (const f of ['data.js', 'lore.js', 'achieve.js', 'skins.js']) {
  let src = fs.readFileSync(path.join(R, f), 'utf8'); if (f === 'data.js') src += '\n;window.__DATA = DATA;'
  vm.runInContext(src, sandbox, { filename: f })
}
const walk = (o, f, seen = new Set()) => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); for (const v of Object.values(o)) { if (typeof v === 'string') add(v, f); else walk(v, f, seen) } }
walk(sandbox.__DATA, 'data.js'); walk(sandbox.ABYSS_LORE, 'lore.js'); walk(sandbox.ABYSS_ACH, 'achieve.js'); walk(sandbox.ABYSS_SKINS, 'skins.js')
// 3) index.html 寫死的文字（標籤之間的整段文字＋title／placeholder），translate="no" 的元素跳過
{
  let h = fs.readFileSync(path.join(R, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*translate="no"[^>]*>[^<]*/g, '')
  for (const m of h.matchAll(/>([^<]+)</g)) add(m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), 'index.html')
  for (const m of h.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/g)) add(m[1], 'index.html')
}
// 比對翻譯檔
const ens = { window: {} }; ens.window = ens; vm.createContext(ens); vm.runInContext(fs.readFileSync(path.join(R, 'lang/en.js'), 'utf8'), ens)
const EN = ens.ABYSS_EN || {}
const miss = [...keys.keys()].filter(k => EN[k] == null), extra = Object.keys(EN).filter(k => !keys.has(k))
const byFile = {}; for (const k of miss) for (const f of keys.get(k)) byFile[f] = (byFile[f] || 0) + 1
console.log(`要翻譯 ${keys.size} 條，已翻 ${keys.size - miss.length} 條，還沒翻 ${miss.length} 條` + (extra.length ? `（翻譯檔裡有 ${extra.length} 條已經用不到）` : ''))
if (miss.length) console.log('還沒翻（依檔案）：' + Object.entries(byFile).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join('、'))
for (const k of process.argv.includes('--all') ? miss : miss.slice(0, 40)) console.log('  ' + JSON.stringify(k))
if (process.argv.includes('--keys')) { const o = {}; for (const [k, fs2] of keys) o[k] = [...fs2]; fs.writeFileSync(path.join(R, 'lang/keys.json'), JSON.stringify(o, null, 1)); console.log('已寫 lang/keys.json') }
// 英文翻譯的 {0}{1} 數量要跟原文一樣
const bad = Object.entries(EN).filter(([k, v]) => keys.has(k) && (k.match(/\{\d+\}/g) || []).sort().join() !== (String(v).match(/\{\d+\}/g) || []).sort().join())
if (bad.length) { console.log(`有 ${bad.length} 條翻譯的 {0}{1} 跟原文對不上：`); for (const [k, v] of bad.slice(0, 20)) console.log('  ' + JSON.stringify(k) + ' → ' + JSON.stringify(v)) }
if (process.argv.includes('--strict') && (miss.length || bad.length)) process.exit(1)
