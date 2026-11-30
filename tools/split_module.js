// 把一個 src/ 模組在指定的程式碼行之前切開成幾個新模組（內容不動，只是分檔），更新 _wrap.json 的順序，
// 再呼叫 phase3_modules.js --regen 重算 import／export。組出來的 game.js 必須跟切之前完全相同。
// 用法：node tools/split_module.js <原檔> <新檔名1> "<切點1：某行開頭的文字>" [<新檔名2> "<切點2>" ...] [--first <第一段的新檔名>]
// 例：node tools/split_module.js 14_draw.js 14b_draw_entities.js "function glowAt(" 14c_draw_hud.js "function drawHud("
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const R = path.join(__dirname, '..')
const SRC = path.join(R, 'src')
const args = process.argv.slice(2)
let firstName = null; const fi = args.indexOf('--first'); if (fi >= 0) { firstName = args[fi + 1]; args.splice(fi, 2) }
const [orig, ...pairs] = args
if (!orig || pairs.length < 2 || pairs.length % 2) { console.log('參數錯誤，看檔案開頭的用法'); process.exit(1) }
const before = execFileSync(process.execPath, [path.join(R, 'tools', 'build.js'), '--check'], { cwd: R, encoding: 'utf8' })
if (!/一致/.test(before)) { console.log('src/ 跟 game.js 不一致，先 build 再切'); process.exit(1) }
const wrapP = path.join(SRC, '_wrap.json'); const wrap = JSON.parse(fs.readFileSync(wrapP, 'utf8'))
const strip = t => t.replace(/^import \{[^}\n]*\} from '\.\/[\w.]+';\n/gm, '').replace(/^export \{[^}\n]*\};\n/gm, '')
const body = strip(fs.readFileSync(path.join(SRC, orig), 'utf8'))
const lines = body.split('\n')
const cuts = []
for (let i = 0; i < pairs.length; i += 2) {
  const at = lines.findIndex(l => l.startsWith(pairs[i + 1]))
  if (at < 0) { console.log(`找不到切點「${pairs[i + 1]}」`); process.exit(1) }
  cuts.push([pairs[i], at])
}
cuts.sort((a, b) => a[1] - b[1])
const pieces = []; let from = 0; let name = firstName || orig
for (const [nm, at] of cuts) { pieces.push([name, lines.slice(from, at).join('\n') + '\n']); from = at; name = nm }
pieces.push([name, lines.slice(from).join('\n')])
if (pieces.map(p => p[1]).join('') !== body) { console.log('切完拼不回原文，停止'); process.exit(1) }
const bk = path.join(R, '_build_backups', 'src_before_split'); fs.mkdirSync(bk, { recursive: true }); fs.copyFileSync(path.join(SRC, orig), path.join(bk, orig)); fs.copyFileSync(wrapP, path.join(bk, '_wrap.json'))
if (firstName && firstName !== orig) fs.unlinkSync(path.join(SRC, orig))
for (const [nm, txt] of pieces) fs.writeFileSync(path.join(SRC, nm), txt)
const idx = wrap.order.indexOf(orig); wrap.order.splice(idx, 1, ...pieces.map(p => p[0])); fs.writeFileSync(wrapP, JSON.stringify(wrap, null, 1))
console.log(`${orig} → ${pieces.map(p => `${p[0]}（${p[1].split('\n').length - 1} 行）`).join('、')}`)
console.log(execFileSync(process.execPath, [path.join(R, 'tools', 'phase3_modules.js'), '--write', '--regen'], { cwd: R, encoding: 'utf8' }).split('\n')[0])
const after = execFileSync(process.execPath, [path.join(R, 'tools', 'build.js'), '--check'], { cwd: R, encoding: 'utf8' }).trim()
console.log(after)
