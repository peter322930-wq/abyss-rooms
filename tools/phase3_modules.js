// 第 3 階段（一次性轉換）：替每個 src/ 模組加上明確的 import／export 宣告。
// 這些宣告是給「人和工具」看的（看得出誰依賴誰、編輯器能跳轉、TypeScript 能檢查）；
// build.js 組裝時會把它們拿掉、照原本順序接起來，所以遊戲實際執行的程式不變。
// 用法：node tools/phase3_modules.js --write            第一次加上
//       node tools/phase3_modules.js --write --regen    拆分／新增模組後重算所有 import／export
const fs = require('fs')
const path = require('path')
const acorn = require(require.resolve('acorn', { paths: [__dirname, 'C:/AI/_tools_js'] }))
const R = path.join(__dirname, '..')
const SRC = path.join(R, 'src')
const wrap = JSON.parse(fs.readFileSync(path.join(SRC, '_wrap.json'), 'utf8'))
const files = wrap.order
// --regen：先拿掉現有的 import／export 再重算（新增、拆分、搬動模組之後用）
const strip = t => t.replace(/^import \{[^}\n]*\} from '\.\/[\w.]+';\n/gm, '').replace(/^export \{[^}\n]*\};\n/gm, '')
const texts = files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).map(t => process.argv.includes('--regen') ? strip(t) : t)
if (texts.some(t => /^(import|export) /m.test(t))) { console.log('已經有 import／export（要重算請加 --regen）'); process.exit(1) }
const all = texts.join('')
const offs = []; { let o = 0; for (const t of texts) { offs.push(o); o += t.length } }
const fileIdx = pos => { let i = 0; while (i + 1 < offs.length && offs[i + 1] <= pos) i++; return i }
const ast = acorn.parse(all, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true })

const declIn = {}
const pnames = (p, out) => { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => pnames(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(q => pnames(q, out)); else if (p.type === 'AssignmentPattern') pnames(p.left, out); else if (p.type === 'RestElement') pnames(p.argument, out); return out }
for (const n of ast.body) {
  if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') declIn[n.id.name] = fileIdx(n.start)
  if (n.type === 'VariableDeclaration') n.declarations.forEach(d => pnames(d.id, []).forEach(nm => { declIn[nm] = fileIdx(n.start) }))
}
// 每個模組用到哪些「別的模組宣告的頂層名字」（簡化：只要識別字名稱相同就算；被區域變數遮蔽的少數情況會多 import 一個名字，無害）
const uses = files.map(() => new Set())
;(function walk (node) {
  if (!node || typeof node.type !== 'string') return
  if (node.type === 'Identifier' && node.name in declIn) uses[fileIdx(node.start)].add(node.name)
  for (const k of Object.keys(node)) { if (k === 'start' || k === 'end') continue; const v = node[k]; if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue; if ((node.type === 'Property' || node.type === 'MethodDefinition') && k === 'key' && !node.computed && !node.shorthand) continue; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v) }
})(ast)
const exportsOf = files.map(() => new Set())
const importsOf = files.map(() => ({}))
files.forEach((f, i) => { for (const nm of uses[i]) { const d = declIn[nm]; if (d === i) continue; exportsOf[d].add(nm); (importsOf[i][d] ||= []).push(nm) } })
let nImp = 0
const out = files.map((f, i) => {
  const imp = Object.entries(importsOf[i]).sort((a, b) => a[0] - b[0]).map(([d, names]) => { nImp += names.length; return `import { ${names.sort().join(', ')} } from './${files[d]}';\n` }).join('')
  const exp = exportsOf[i].size ? `export { ${[...exportsOf[i]].sort().join(', ')} };\n` : ''
  return imp + texts[i] + exp
})
console.log(`${files.length} 個模組；import ${nImp} 個名字；export ${exportsOf.reduce((a, s) => a + s.size, 0)} 個名字`)
files.forEach((f, i) => console.log(`  ${f.padEnd(16)} 依賴 ${Object.keys(importsOf[i]).length} 個模組、匯出 ${exportsOf[i].size} 個名字`))
if (!process.argv.includes('--write')) process.exit(0)
const bk = path.join(R, '_build_backups', 'src_before_phase3'); fs.mkdirSync(bk, { recursive: true })
files.forEach((f, i) => { fs.copyFileSync(path.join(SRC, f), path.join(bk, f)); fs.writeFileSync(path.join(SRC, f), out[i]) })
console.log('src/ 已加上 import／export；備份在 _build_backups/src_before_phase3/')
