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
walk(sandbox.__DATA, 'data.js'); walk(sandbox.ABYSS_LORE, 'lore.js'); walk(sandbox.ABYSS_LORE2, 'lore.js'); walk(sandbox.ABYSS_ACH, 'achieve.js'); walk(sandbox.ABYSS_SKINS, 'skins.js')
// 3) index.html 寫死的文字（標籤之間的整段文字＋title／placeholder），translate="no" 的元素跳過
{
  let h = fs.readFileSync(path.join(R, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*translate="no"[^>]*>[^<]*/g, '')
  for (const m of h.matchAll(/>([^<]+)</g)) add(m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), 'index.html')
  for (const m of h.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/g)) add(m[1], 'index.html')
}
// 比對翻譯檔
// 12-05 --ja：改檢查日文（lang/ja.js）；積木模組（16_mods／16b_mod_blockly）的字串先不翻，不算沒翻
const JA = process.argv.includes('--ja'), KO = process.argv.includes('--ko')   // 12-06 --ko：檢查韓文（lang/ko.js）
if ((JA || KO) && !process.argv.includes('--mods')) for (const [k, fs2] of [...keys]) if ([...fs2].every(f => /^16b?_mod/.test(f))) keys.delete(k)   // 12-05 --mods：積木模組也算
const ens = { window: {} }; ens.window = ens; vm.createContext(ens); vm.runInContext(fs.readFileSync(path.join(R, JA ? 'lang/ja.js' : KO ? 'lang/ko.js' : 'lang/en.js'), 'utf8'), ens)
const EN = (JA ? ens.ABYSS_JA : KO ? ens.ABYSS_KO : ens.ABYSS_EN) || {}
const miss = [...keys.keys()].filter(k => EN[k] == null), extra = Object.keys(EN).filter(k => !keys.has(k))
const byFile = {}; for (const k of miss) for (const f of keys.get(k)) byFile[f] = (byFile[f] || 0) + 1
console.log(`要翻譯 ${keys.size} 條，已翻 ${keys.size - miss.length} 條，還沒翻 ${miss.length} 條` + (extra.length ? `（翻譯檔裡有 ${extra.length} 條已經用不到）` : ''))
if (miss.length) console.log('還沒翻（依檔案）：' + Object.entries(byFile).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join('、'))
for (const k of process.argv.includes('--all') ? miss : miss.slice(0, 40)) console.log('  ' + JSON.stringify(k))
{ const i = process.argv.indexOf('--json-out'); if (i > 0) { const o = {}; for (const k of miss) o[k] = [...keys.get(k)]; fs.writeFileSync(process.argv[i + 1], JSON.stringify(o)); } }   // 12-05 給 auto_translate.js 用：還沒翻的字串＋出現在哪些檔
if (process.argv.includes('--keys')) { const o = {}; for (const [k, fs2] of keys) o[k] = [...fs2]; fs.writeFileSync(path.join(R, 'lang/keys.json'), JSON.stringify(o, null, 1)); console.log('已寫 lang/keys.json') }
// 英文翻譯的 {0}{1} 數量要跟原文一樣
const bad = Object.entries(EN).filter(([k, v]) => keys.has(k) && (k.match(/\{\d+\}/g) || []).sort().join() !== (String(v).match(/\{\d+\}/g) || []).sort().join())
if (bad.length) { console.log(`有 ${bad.length} 條翻譯的 {0}{1} 跟原文對不上：`); for (const [k, v] of bad.slice(0, 20)) console.log('  ' + JSON.stringify(k) + ' → ' + JSON.stringify(v)) }
// 12-01 品質檢查（參考 bokucho qa.py 的做法，自己寫）：HTML 標籤、換行數要跟原文一樣；英文裡不能殘留中文
const sig = (s, re) => (String(s).match(re) || []).sort().join('|')
const TAG = /<\/?[a-z][^>]*>/gi, IDEO = /[㐀-鿿豈-﫿]/
const badTag = [], badNl = [], residue = []
for (const [k, v] of Object.entries(EN)) {
  if (!keys.has(k)) continue
  if (sig(k, TAG) !== sig(v, TAG)) badTag.push([k, v])
  if ((k.match(/\n/g) || []).length !== (String(v).match(/\n/g) || []).length) badNl.push([k, v])
  if (!JA && IDEO.test(String(v))) residue.push([k, v])
}
const show = (title, arr) => { if (!arr.length) return; console.log(`有 ${arr.length} 條${title}：`); for (const [k, v] of arr.slice(0, 20)) console.log('  ' + JSON.stringify(k) + ' → ' + JSON.stringify(v)) }
show('翻譯的 HTML 標籤跟原文對不上', badTag); show('翻譯的換行數跟原文對不上', badNl); show('英文翻譯裡還有中文', residue)
// 詞彙表：原文有詞彙表裡的詞，英文就要用指定譯名（只提醒，不算失敗；--glossary 列全部）
const gloss = []
try {
  for (const line of fs.readFileSync(path.join(R, 'lang/GLOSSARY.md'), 'utf8').split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/); if (!m || !CJK.test(m[1]) || /^-+$/.test(m[2])) continue
    const en = m[2].split(/[／/、]/)[0].replace(/[*`（(].*$/, '').trim(); if (en.length >= 3) gloss.push([m[1].trim(), en])
  }
} catch (e) { }
const stem = w => w.toLowerCase().replace(/(es|s)$/, '')
const glossWarn = []
for (const [k, v] of Object.entries(EN)) {
  if (JA || KO || !keys.has(k)) continue
  for (const [zh, en] of gloss) if (k.includes(zh) && !String(v).toLowerCase().includes(stem(en))) glossWarn.push([k, v, zh, en])
}
if (glossWarn.length) {
  console.log(`提醒：有 ${glossWarn.length} 條沒用詞彙表的譯名（不算失敗）`)
  for (const [k, v, zh, en] of process.argv.includes('--glossary') ? glossWarn : glossWarn.slice(0, 8)) console.log(`  ${zh}→${en}：` + JSON.stringify(k) + ' → ' + JSON.stringify(v))
}
if (!bad.length && !badTag.length && !badNl.length && !residue.length) console.log('品質檢查：{0}、HTML 標籤、換行、中文殘留都沒問題' + `（詞彙表 ${gloss.length} 個詞）`)
if (process.argv.includes('--strict') && (miss.length || bad.length || badTag.length || badNl.length || residue.length)) process.exit(1)
