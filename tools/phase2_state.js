// 第 2 階段（一次性轉換）：把「會被別的模組重新指派」的頂層 let 收進共用狀態物件 G。
//   let P = null;      →  G.P = null;
//   P.x += 1; P = ME;  →  G.P.x += 1; G.P = ME;
// 有作用域分析：函式裡同名的區域變數、參數不會被改。簡寫屬性 { P } 會變成 { P: G.P }。
// 用法：node tools/phase2_state.js          只分析、列出要改幾處
//       node tools/phase2_state.js --write  改寫 src/（先備份到 _build_backups/src_before_phase2/）
const fs = require('fs')
const path = require('path')
const acorn = require('C:/AI/_tools_js/node_modules/acorn')
const R = path.join(__dirname, '..')
const SRC = path.join(R, 'src')
const wrap = JSON.parse(fs.readFileSync(path.join(SRC, '_wrap.json'), 'utf8'))
const files = wrap.order
const texts = files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8'))
const all = texts.join('')
const offs = []; { let o = 0; for (const t of texts) { offs.push(o); o += t.length } }
const ast = acorn.parse(all, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true })

// ---------- 1. 找出目標：頂層 let，被宣告以外的模組重新指派 ----------
const fileIdx = pos => { let i = 0; while (i + 1 < offs.length && offs[i + 1] <= pos) i++; return i }
const topLet = {}
for (const n of ast.body) if (n.type === 'VariableDeclaration' && n.kind !== 'const') for (const d of n.declarations) if (d.id.type === 'Identifier') topLet[d.id.name] = fileIdx(n.start)

// ---------- 2. 作用域分析 ----------
function patternNames (p, out) {
  if (!p) return out
  if (p.type === 'Identifier') out.push(p.name)
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patternNames(q.type === 'RestElement' ? q.argument : q.value, out))
  else if (p.type === 'ArrayPattern') p.elements.forEach(q => patternNames(q, out))
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out)
  else if (p.type === 'RestElement') patternNames(p.argument, out)
  return out
}
function varNames (node, out) { // 函式內所有 var（不進入巢狀函式）
  if (!node || typeof node.type !== 'string') return out
  if (/Function/.test(node.type)) return out
  if (node.type === 'VariableDeclaration' && node.kind === 'var') node.declarations.forEach(d => patternNames(d.id, out))
  for (const k of Object.keys(node)) { const v = node[k]; if (Array.isArray(v)) v.forEach(c => varNames(c, out)); else if (v && typeof v.type === 'string' && k !== 'loc') varNames(v, out) }
  return out
}
function blockNames (stmts) {
  const out = []
  for (const s of stmts) {
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach(d => patternNames(d.id, out))
    if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) out.push(s.id.name)
  }
  return out
}
const scopes = [] // 不含頂層；頂層的名字就是我們要找的
const shadowed = name => scopes.some(s => s.has(name))
const edits = [] // {start, end, text}
let targets = null // Set，第二輪才有
const refs = {} // name -> Set(fileIdx)（被引用的模組）
const assignIn = {} // name -> Set(fileIdx)

function ref (id, isAssign) {
  if (shadowed(id.name) || !(id.name in topLet)) return
  if (isAssign) (assignIn[id.name] ||= new Set()).add(fileIdx(id.start))
  ;(refs[id.name] ||= new Set()).add(fileIdx(id.start))
  if (targets && targets.has(id.name)) edits.push({ start: id.start, end: id.end, text: 'G.' + id.name })
}
function walkPatternRef (p) { // 解構「指派」（不是宣告）裡的名字是參照
  if (!p) return
  if (p.type === 'Identifier') return ref(p, true)
  if (p.type === 'MemberExpression') return walk(p)
  if (p.type === 'ObjectPattern') {
    for (const q of p.properties) {
      if (q.type === 'RestElement') { walkPatternRef(q.argument); continue }
      if (q.computed) walk(q.key)
      if (q.shorthand && q.value.type === 'Identifier' && targets && targets.has(q.value.name) && !shadowed(q.value.name)) { edits.push({ start: q.start, end: q.end, text: `${q.key.name}: G.${q.key.name}` }); (assignIn[q.key.name] ||= new Set()).add(fileIdx(q.start)); continue }
      if (q.shorthand && q.value.type === 'AssignmentPattern') { walk(q.value.right); walkPatternRef(q.value.left); continue }
      walkPatternRef(q.value)
    }
  } else if (p.type === 'ArrayPattern') p.elements.forEach(walkPatternRef)
  else if (p.type === 'AssignmentPattern') { walkPatternRef(p.left); walk(p.right) }
  else if (p.type === 'RestElement') walkPatternRef(p.argument)
}
function walkBindingDefaults (p) { // 宣告用的解構：只走預設值與計算鍵
  if (!p) return
  if (p.type === 'AssignmentPattern') { walkBindingDefaults(p.left); walk(p.right) }
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.type === 'RestElement') return walkBindingDefaults(q.argument); if (q.computed) walk(q.key); walkBindingDefaults(q.value) })
  else if (p.type === 'ArrayPattern') p.elements.forEach(walkBindingDefaults)
  else if (p.type === 'RestElement') walkBindingDefaults(p.argument)
}
function fnScope (fn) {
  const names = []
  if (fn.type === 'FunctionExpression' && fn.id) names.push(fn.id.name)
  fn.params.forEach(p => patternNames(p, names))
  if (fn.body.type === 'BlockStatement') { varNames(fn.body, names); names.push(...blockNames(fn.body.body)); names.push('arguments') }
  return new Set(names)
}
function walk (node) {
  if (!node || typeof node.type !== 'string') return
  switch (node.type) {
    case 'Identifier': return ref(node, false)
    case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
      scopes.push(fnScope(node))
      node.params.forEach(walkBindingDefaults)
      if (node.body.type === 'BlockStatement') node.body.body.forEach(walk); else walk(node.body)
      scopes.pop(); return
    }
    case 'BlockStatement': case 'StaticBlock': scopes.push(new Set(blockNames(node.body))); node.body.forEach(walk); scopes.pop(); return
    case 'SwitchStatement': walk(node.discriminant); scopes.push(new Set(blockNames(node.cases.flatMap(c => c.consequent)))); node.cases.forEach(c => { walk(c.test); c.consequent.forEach(walk) }); scopes.pop(); return
    case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
      const init = node.init || node.left
      const names = init && init.type === 'VariableDeclaration' && init.kind !== 'var' ? init.declarations.flatMap(d => patternNames(d.id, [])) : []
      scopes.push(new Set(names))
      if (init && init.type === 'VariableDeclaration') walk(init); else if (node.type === 'ForStatement') walk(init); else walkPatternRef(node.left)
      walk(node.test); walk(node.update); walk(node.right); walk(node.body)
      scopes.pop(); return
    }
    case 'CatchClause': scopes.push(new Set(patternNames(node.param, []))); walk(node.body); scopes.pop(); return
    case 'VariableDeclaration': node.declarations.forEach(d => { walkBindingDefaults(d.id); walk(d.init) }); return
    case 'ClassDeclaration': case 'ClassExpression': walk(node.superClass); walk(node.body); return
    case 'MethodDefinition': case 'PropertyDefinition': if (node.computed) walk(node.key); walk(node.value); return
    case 'MemberExpression': walk(node.object); if (node.computed) walk(node.property); return
    case 'Property':
      if (node.computed) walk(node.key)
      if (node.shorthand && node.value.type === 'Identifier' && targets && targets.has(node.value.name) && !shadowed(node.value.name)) { edits.push({ start: node.start, end: node.end, text: `${node.key.name}: G.${node.key.name}` }); return }
      walk(node.value); return
    case 'AssignmentExpression': if (node.left.type === 'Identifier') ref(node.left, true); else walkPatternRef(node.left); walk(node.right); return
    case 'UpdateExpression': if (node.argument.type === 'Identifier') ref(node.argument, true); else walk(node.argument); return
    case 'LabeledStatement': walk(node.body); return
    case 'BreakStatement': case 'ContinueStatement': return
  }
  for (const k of Object.keys(node)) { if (k === 'start' || k === 'end') continue; const v = node[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v) }
}
const walkTop = () => { for (const n of ast.body) { if (n.type === 'VariableDeclaration') { n.declarations.forEach(d => walk(d.init)); continue } walk(n) } }

// 第一輪：統計
walkTop()
const T = Object.keys(topLet).filter(nm => [...(assignIn[nm] || [])].some(f => f !== topLet[nm])).sort()
if (Object.keys(topLet).includes('G') || /(^|[^\w$.])G([^\w$]|$)/.test(all.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\/.*$/gm, ''))) { console.log('原始碼裡已經有叫 G 的東西，停止'); process.exit(1) }
console.log(`目標 ${T.length} 個：${T.join(' ')}`)

// 第二輪：產生改寫
targets = new Set(T); edits.length = 0
walkTop()
// 頂層宣告：let a = 1, P = null; → let a = 1; G.P = null;
for (const n of ast.body) {
  if (n.type !== 'VariableDeclaration' || n.kind === 'const') continue
  if (!n.declarations.some(d => d.id.type === 'Identifier' && targets.has(d.id.name))) continue
  const parts = []; let keep = []
  const flush = () => { if (keep.length) { parts.push(`${n.kind} ${keep.join(', ')};`); keep = [] } }
  for (const d of n.declarations) {
    const init = d.init ? all.slice(d.init.start, d.init.end) : null
    // 宣告的初始值裡如果用到其他目標，也要換（用已收集的 edits 套在這段文字上）
    const fix = s => { if (!d.init) return s; const inner = edits.filter(e => e.start >= d.init.start && e.end <= d.init.end).sort((a, b) => b.start - a.start); let t = s; for (const e of inner) t = t.slice(0, e.start - d.init.start) + e.text + t.slice(e.end - d.init.start); return t }
    if (d.id.type === 'Identifier' && targets.has(d.id.name)) { flush(); parts.push(`G.${d.id.name} = ${init === null ? 'undefined' : fix(init)};`) } else keep.push(all.slice(d.start, d.end).replace(init ?? '\u0000', init === null ? '' : fix(init)))
  }
  flush()
  for (let i = edits.length - 1; i >= 0; i--) if (edits[i].start >= n.start && edits[i].end <= n.end) edits.splice(i, 1)
  edits.push({ start: n.start, end: n.end, text: parts.join(' ') })
}
edits.sort((a, b) => a.start - b.start)
for (let i = 1; i < edits.length; i++) if (edits[i].start < edits[i - 1].end) { console.log('改寫範圍重疊，停止：', edits[i - 1], edits[i]); process.exit(1) }
console.log(`要改寫 ${edits.length} 處`)
for (const f of files.map((f, i) => [f, edits.filter(e => fileIdx(e.start) === i).length])) if (f[1]) console.log(`  ${f[0].padEnd(16)} ${f[1]} 處`)
if (!process.argv.includes('--write')) process.exit(0)

// 套用：每個檔各自套
const bk = path.join(R, '_build_backups', 'src_before_phase2'); fs.mkdirSync(bk, { recursive: true })
files.forEach((f, i) => {
  fs.copyFileSync(path.join(SRC, f), path.join(bk, f))
  let t = texts[i]
  const mine = edits.filter(e => fileIdx(e.start) === i).sort((a, b) => b.start - a.start)
  for (const e of mine) { const s = e.start - offs[i]; const en = e.end - offs[i]; t = t.slice(0, s) + e.text + t.slice(en) }
  if (i === 0) t = t.replace(/^/, '// 11-30 共用遊戲狀態：各模組之間會互相改的狀態都放在這裡（玩家 P、這一局 R、目前房間 room、子彈／敵人清單…）\nconst G = {};\n')
  fs.writeFileSync(path.join(SRC, f), t)
})
console.log('src/ 已改寫；備份在 _build_backups/src_before_phase2/')
