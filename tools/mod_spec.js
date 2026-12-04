// 12-03 從 src/16_mods.js 的積木表產生給 Agent／AI 讀的規格檔 mod_spec.json（積木、參數上下限、硬上限、範本）。
// 用法：node tools/mod_spec.js <輸出資料夾>   （改了積木表就重跑，再跟 agent.md 一起放到 rogue_mod/）
const fs = require('fs'), path = require('path')
const src = fs.readFileSync(path.join(__dirname, '..', 'src', '16_mods.js'), 'utf8')
const a = src.indexOf('const MOD_FORMAT'), b = src.indexOf('// ---------------------------------------------------------------- 檢查器')
if (a < 0 || b < 0) { console.log('找不到積木表區段'); process.exit(1) }
const body = src.slice(a, b) + '\nreturn { MOD_FORMAT, MOD_LIM, MB, MOD_VARS, MOD_TEMPLATES };'
const location = { pathname: '/' }, URLSearchParams = globalThis.URLSearchParams
const S = new Function('location', 'URLSearchParams', body)(location, URLSearchParams)
const blocks = {}
for (const [cat, tbl] of Object.entries(S.MB)) {
  blocks[cat] = {}
  for (const [id, d] of Object.entries(tbl)) blocks[cat][id] = { label_zh: d.zh, onlyFor: d.only ?? null,
    params: d.p.map((p) => ({ key: p.k, type: p.t === 'n' ? 'number' : p.t === 's' ? 'choice' : 'text', min: p.lo, max: p.hi, step: p.step ?? (p.t === 'n' ? 1 : undefined), default: p.d, choices: p.o ? Object.keys(p.o) : undefined, choices_zh: p.o })) }
}
const spec = { format: S.MOD_FORMAT, limits: S.MOD_LIM, blocks: { events: blocks.ev, conditions: blocks.cond, actions: blocks.act },
  variables: S.MOD_VARS, templates: S.MOD_TEMPLATES,
  notes: ['rule = { who: "boss"|"player", on: { e: <event id>, ...params }, if: [ { c: <condition id>, ...params } ], do: [ { a: <action id>, ...params } ] }',
    'numeric params may also be { v: "lost"|"time"|"kills", k: <multiplier -5..5>, b: <base> } -> b + k*variable, then clamped to min/max',
    'out-of-range numbers are clamped, unknown blocks are dropped, a rule with no actions is dropped',
    'boss.floor 1..3 picks which floor guardian you fight, boss.hp 0.5..3 multiplies its HP',
    'each rule runs at most one copy at a time: if it triggers again while an earlier run is still waiting (wait) or deferred, the new trigger is skipped',
    'execution budget: each rule may run limits.execRule actions per second, all rules together limits.execPerSec; when a budget runs out the rest of that run is deferred to the next second (not dropped)',
    'hpBelow with again:"again" fires again every time HP drops below pct after having gone back above it (needs healing); again:"once" (default) fires only once'] }
const out = process.argv[2] || '.'
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'mod_spec.json'), JSON.stringify(spec, null, 1))
console.log('mod_spec.json：事件 ' + Object.keys(blocks.ev).length + '、條件 ' + Object.keys(blocks.cond).length + '、行為 ' + Object.keys(blocks.act).length)
