// 分析 src/ 模組之間共用了哪些頂層名字：哪些是常數（const／function）、哪些是會被重新指派的 let，
// 以及每個 let 在哪些模組被「重新指派」（ES 模組不允許別的模組直接改 import 進來的變數，這是改 ES 模組的最大障礙）。
// node tools/analyze_state.js
const fs = require('fs')
const path = require('path')
const acorn = require('C:/AI/_tools_js/node_modules/acorn')
const R = path.join(__dirname, '..')
const wrap = JSON.parse(fs.readFileSync(path.join(R, 'src', '_wrap.json'), 'utf8'))
const files = wrap.order
const body = files.map(f => fs.readFileSync(path.join(R, 'src', f), 'utf8'))
const all = body.join('')
const offs = []; let o = 0; for (const b of body) { offs.push(o); o += b.length }
const fileAt = pos => { let i = 0; while (i + 1 < offs.length && offs[i + 1] <= pos) i++; return files[i] }
const ast = acorn.parse(all, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true })
const decl = {} // name -> {kind, file}
for (const n of ast.body) {
  if (n.type === 'FunctionDeclaration') decl[n.id.name] = { kind: 'function', file: fileAt(n.start) }
  if (n.type === 'VariableDeclaration') for (const d of n.declarations) { const names = []; (function c (p) { if (!p) return; if (p.type === 'Identifier') names.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => c(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(c) })(d.id); for (const nm of names) decl[nm] = { kind: n.kind, file: fileAt(n.start) } }
}
// 找所有指派（a = …、a += …、a++）
const assigned = {} // name -> Set(file)
const used = {} // name -> Set(file)
;(function walk (node, scopeShadow) {
  if (!node || typeof node.type !== 'string') return
  if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') (assigned[node.left.name] ||= new Set()).add(fileAt(node.start))
  if (node.type === 'UpdateExpression' && node.argument.type === 'Identifier') (assigned[node.argument.name] ||= new Set()).add(fileAt(node.start))
  if (node.type === 'Identifier') (used[node.name] ||= new Set()).add(fileAt(node.start))
  for (const k of Object.keys(node)) { if (k === 'start' || k === 'end') continue; const v = node[k]; if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue; if (node.type === 'Property' && k === 'key' && !node.computed) continue; if (Array.isArray(v)) v.forEach(c => walk(c)); else if (v && typeof v.type === 'string') walk(v) }
})(ast)
const lets = Object.entries(decl).filter(([, d]) => d.kind === 'let' || d.kind === 'var')
const cross = lets.filter(([nm, d]) => [...(assigned[nm] || [])].some(f => f !== d.file))
console.log(`頂層名字 ${Object.keys(decl).length} 個：function ${Object.values(decl).filter(d => d.kind === 'function').length}、const ${Object.values(decl).filter(d => d.kind === 'const').length}、let/var ${lets.length}`)
console.log(`會被「別的模組」重新指派的 let：${cross.length} 個`)
for (const [nm, d] of cross) console.log(`  ${nm}（宣告在 ${d.file}）被 ${[...assigned[nm]].filter(f => f !== d.file).join('、')} 改；用到的模組 ${(used[nm] || new Set()).size} 個`)
// 每個模組用到別的模組多少名字（耦合度）
console.log('\n模組耦合（用到別的模組宣告的名字數）：')
for (const f of files) { let n = 0; for (const [nm, d] of Object.entries(decl)) if (d.file !== f && used[nm]?.has(f)) n++; console.log(`  ${f.padEnd(16)} ${n}`) }
