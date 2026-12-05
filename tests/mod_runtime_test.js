// 12-04 積木模組直譯器測試：node tests/mod_runtime_test.js
// 直接從 src/16_mods.js 拿積木表＋檢查器＋直譯器（不開瀏覽器），用假的 G 跑 modTick，檢查：
//  ① 同一條規則同時只跑一份  ② 額度用完延到下一秒、不會丟掉、各規則額度分開  ③ 生命低於 X% 可重複觸發
const fs = require('fs'), path = require('path')
const src = fs.readFileSync(path.join(__dirname, '..', 'src', '16_mods.js'), 'utf8')
const a = src.indexOf('const MOD_FORMAT'), b = src.indexOf('// Boss 攻擊力倍率')
if (a < 0 || b < 0) { console.log('找不到積木表／直譯器區段'); process.exit(1) }
const body = src.slice(a, b).replace(/^export .*$/gm, '') + '\nreturn { MOD_LIM, modValidate, modTick, modFire, MOD_TEMPLATES };'
function make() {
  const G = { state: 'play', enemies: [], bullets: [], texts: [], ME: { x: 100, y: 100, hp: 10, maxHp: 10, speed: 1 }, R: { kills: 0 } }
  const stub = () => { }
  const S = new Function('location', 'URLSearchParams', 'G', 'alivePL', 'enemyShot', 'addEnemy', 'burst', 'damageEnemy', 'withP', 'TAU', 'VW', 'VH', 'DATA', 'modEnd', 'MODS', body)(
    { pathname: '/' }, URLSearchParams, G, () => [G.ME], stub, stub, stub, stub, stub, Math.PI * 2, 800, 600, { enemies: {} }, stub, { curId: '' })
  return { G, S }
}
function run(mod, secs, onTick) {
  const { G, S } = make()
  const boss = { boss: true, dead: false, x: 300, y: 300, hp: 100, maxHp: 100, speed: 1 }
  G.enemies.push(boss)
  const m = S.modValidate(mod).mod
  const R = { mod: m, t: 0, secT: 0, exec: 0, ex: {}, busy: {}, skip: 0, defer: 0, log: [], dbg: false, capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pending: [], flags: {}, cnt: {}, fired: {}, shots: {}, ctxFoe: null, cur: null, pow: 1, bossSeen: false, endT: 0 }
  G.R.modRun = R
  let maxPend = 0
  for (let i = 0; i < secs * 20; i++) { if (onTick) onTick(R, boss, i / 20, S); S.modTick(0.05); maxPend = Math.max(maxPend, R.pending.length) }
  return { R, maxPend, S }
}
let ok = true
const chk = (n, c, info = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + info)); ok = ok && c }
const M = (rules) => ({ format: 1, name: 't', boss: { floor: 1, hp: 1 }, rules })
const add = (v, n = 1) => ({ a: 'cset', v, op: 'add', n })

// ① 每 1 秒＋等待 5 秒：以前同時疊到 5 份、吃光 40 個等待名額；現在同一條只跑一份
{
  const { R, maxPend } = run(M([{ who: 'boss', on: { e: 'every', sec: 1 }, if: [], do: [add('A'), { a: 'wait', sec: 5 }, add('B')] }]), 13)
  chk('每條規則同時只跑一份（等待名額最多 1）', maxPend <= 1, 'maxPend=' + maxPend)
  chk('重疊的觸發被略過', R.skip > 0 && (R.cnt.A ?? 0) <= 3, `skip=${R.skip} A=${R.cnt.A}`)
  chk('等待後面的行為有做', (R.cnt.B ?? 0) >= 1, 'B=' + R.cnt.B)
}
// 另一條規則的等待不會被吃光
{
  const rules = [0, 1, 2, 3, 4, 5].map(() => ({ who: 'boss', on: { e: 'every', sec: 1 }, if: [], do: [{ a: 'wait', sec: 10 }] }))
  rules.push({ who: 'boss', on: { e: 'start' }, if: [], do: [{ a: 'wait', sec: 2 }, add('C')] })
  const { G, S } = make(); G.enemies.push({ boss: true, dead: false, x: 0, y: 0, hp: 100, maxHp: 100 })
  const R3 = { mod: S.modValidate(M(rules)).mod, t: 0, secT: 0, exec: 0, ex: {}, busy: {}, skip: 0, defer: 0, log: [], capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pending: [], flags: {}, cnt: {}, fired: {}, shots: {}, pow: 1 }
  G.R.modRun = R3; for (let i = 0; i < 25; i++) S.modTick(0.05); S.modFire('start'); for (let i = 0; i < 80; i++) S.modTick(0.05)   /* 先讓 6 條規則都進入等待，再觸發這條 */
  chk('別條規則一直等待，不會擋到這條的等待', (R3.cnt.C ?? 0) === 1, 'C=' + R3.cnt.C)
}
// ② 額度：重複 10 次 × 4 個行為＝40 個，每條每秒 12 個 → 分 4 秒做完，一個都不少
{
  const { G, S } = make(); G.enemies.push({ boss: true, dead: false, x: 0, y: 0, hp: 100, maxHp: 100 })
  const mod = S.modValidate(M([
    { who: 'boss', on: { e: 'start' }, if: [], do: [{ a: 'repeat', n: 10, do: [add('A'), add('A'), add('A'), add('A')] }] },
    { who: 'boss', on: { e: 'every', sec: 1 }, if: [], do: [add('B')] }])).mod
  const R = { mod, t: 0, secT: 0, exec: 0, ex: {}, busy: {}, skip: 0, defer: 0, log: [], capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pending: [], flags: {}, cnt: {}, fired: {}, shots: {}, pow: 1 }
  G.R.modRun = R; S.modFire('start')
  const lim = S.MOD_LIM.execRule
  chk('第一秒只做到這條規則的額度', R.cnt.A === lim, 'A=' + R.cnt.A + ' lim=' + lim)
  for (let i = 0; i < 100; i++) S.modTick(0.05)
  chk('額度用完延到下一秒，40 個全部做完', R.cnt.A === 40, 'A=' + R.cnt.A)
  chk('有記到延後', R.defer >= 3, 'defer=' + R.defer)
  chk('別條規則有自己的額度，照常每秒觸發', (R.cnt.B ?? 0) >= 4, 'B=' + R.cnt.B)
}
// ③ 生命低於 50%：again 可重複觸發、once 只一次
for (const mode of ['again', 'once']) {
  const hp = [100, 40, 40, 60, 40, 60, 30]
  const { R } = run(M([{ who: 'boss', on: { e: 'hpBelow', pct: 50, again: mode }, if: [], do: [add('A')] }]), hp.length, (R, b, t) => { b.hp = hp[Math.floor(t)] })
  chk(`生命低於（${mode}）觸發次數`, R.cnt.A === (mode === 'again' ? 3 : 1), 'A=' + R.cnt.A)
}
// 舊模組沒有 again 參數 → 當成只一次
{
  const { S } = make(); const m = S.modValidate(M([{ who: 'boss', on: { e: 'hpBelow', pct: 30 }, if: [], do: [add('A')] }])).mod
  chk('舊模組預設只一次', m.rules[0].on.again === 'once', JSON.stringify(m.rules[0].on))
}
// 12-04 官方範例：每個都要通過檢查器（0 個警告）、名字不重複、模擬打 40 秒不出錯、至少有一條規則真的觸發
{
  const { S } = make(); const T = S.MOD_TEMPLATES
  chk('官方範例至少 10 個', T.length >= 10, 'n=' + T.length)
  chk('官方範例名字不重複', new Set(T.map((t) => t.name)).size === T.length)
  for (const t of T) {
    const v = S.modValidate(t)
    chk(`範例「${t.name}」檢查器 0 警告、規則數不變`, v.warn.length === 0 && v.mod.rules.length === t.rules.length, v.warn.join('；'))
    const { R } = run(t, 40, (R, b, tt, S2) => { b.hp = Math.max(10, 100 - tt * 2); if (Math.floor(tt * 20) % 20 === 0) { S2.modFire('kill', { who: 'player' }); S2.modFire('bhit', { who: 'player', e: b }); for (let k = 0; k < 6; k++) S2.modFire('fire', { who: 'player' }); S2.modFire('hitP', { who: 'boss', dmg: 2 }) } })
    chk(`範例「${t.name}」模擬 40 秒沒錯誤且有觸發`, !R.err && Object.values(R.fired).some((n) => n > 0), 'err=' + R.err + ' fired=' + JSON.stringify(R.fired))
  }
}
// 12-05 「打中玩家時」＋變數「這一下的傷害」：只能用在 Boss、數值跟著傷害、事件結束後變 0
{
  const { S } = make()
  chk('打中玩家時只能用在 Boss', S.modValidate(M([{ who: 'player', on: { e: 'hitP' }, if: [], do: [add('A')] }])).mod.rules.length === 0)
  const { R } = run(M([{ who: 'boss', on: { e: 'hitP' }, if: [], do: [{ a: 'cset', v: 'A', op: 'add', n: { v: 'dmg', k: 2, b: 1 } }] }]), 2, (R, b, tt, S2) => { if (tt === 0.5) S2.modFire('hitP', { who: 'boss', dmg: 3 }); if (tt === 0.6) S2.modFire('hitP', { who: 'boss', dmg: 3 }); if (tt === 1.5) S2.modFire('hitP', { who: 'boss', dmg: 1 }) })
  chk('吸血數值＝傷害×2＋1，0.3 秒內只算一次', R.cnt.A === 7 + 3, 'A=' + R.cnt.A)
  chk('事件結束後傷害變數歸零', R.ctxDmg === 0, 'ctxDmg=' + R.ctxDmg)
}
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exit(ok ? 0 : 1)
