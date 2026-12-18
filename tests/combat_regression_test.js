// node tests/combat_regression_test.js [--bench [project-root]]
// Real projectile, weapon and collision code. Isolate the update cost from rendering,
// sounds, AI, loot and networking. Benchmark numbers are informational, not FPS.
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
const root = process.argv[2] === '--bench' && process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(__dirname, '..')
const DATA = require(path.join(root, 'data.js'))
const read = file => fs.readFileSync(path.join(root, 'src', file + '.js'), 'utf8').replace(/^(?:import|export) .*$/gm, '')
const G = {}, NET = {}, noop = () => {}
const ctx = {
  G, NET, DATA, CTRL: {}, TAU: Math.PI * 2, T: 40, RW: 20, RH: 12, VW: 800, VH: 480,
  clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  blessOn: () => false, locked: () => false, nearestPL: () => G.ME,
  here: p => !p.away, withP: (p, fn) => { const prev = G.P; G.P = p; try { return fn() } finally { G.P = prev } },
  anaErr: (_, err) => { throw err }, updateEnemy: noop, petHit: noop, modTick: noop,
  validPickup: () => true, burst: noop, beep: noop, hurtPlayer: dmg => { G.P.hp -= dmg },
  damageEnemy: e => { e.hits++; e.onHit?.() }
}
const code = ['06a_collision', '06b_weapons', '13_update'].map(read).join('\n')
const { updateWorld, tickOrbs, slash, fireLaser, beamSweep, makeWall, nearestEnemy } =
  new Function(...Object.keys(ctx), code + '\nreturn {updateWorld,tickOrbs,slash,fireLaser,beamSweep,makeWall,nearestEnemy}')(...Object.values(ctx))
function reset() {
  const p = { x: 100, y: 100, r: 12, hp: 10, bounce: 0, pierce: 0, homing: 0, dmgMul: 1,
    orbN: 1, orbT: 1000, orbRad: 70, orbHit: {} }
  Object.assign(G, { P:p, ME:p, PL:[p], sub:true, R:{ t:0, allCrit:true }, room:{ grid:Array.from({length:12}, () => Array(20).fill(0)), cleared:true },
    enemies:[], bullets:[], drones:[], parts:[], lines:[], texts:[], pickups:[], temps:[] })
  NET.role = ''
  return p
}
const mob = (x, y, extra) => ({ x, y, r:10, hits:0, spawn:0, d:{}, ...extra })
const shot = (x, y, extra) => ({ x, y, r:5, vx:0, vy:0, dmg:1, life:2, hit:new Set(), own:'p', pierce:0, ...extra })
const frame = () => updateWorld(1/60)
function benchmark() {
  // Six hundred projectiles in six moving lanes. Half the player projectiles seek
  // targets. Enemies and bullets start on separate rows so the work stays constant.
  const p = reset()
  p.x = 400; p.y = 420; p.orbN = 8
  G.enemies = Array.from({length:24}, (_,i) => mob(70 + (i%8)*90, 80 + Math.floor(i/8)*80, {id:i+1}))
  const lanes = [40,120,200,280,300,320]
  G.bullets = Array.from({length:600}, (_,i) => shot(50 + (i%100)*7, lanes[Math.floor(i/100)],
    {lane:lanes[Math.floor(i/100)], own:i>=400?'e':'p', homing:i<200 ? 2 : 0, vx:120, life:1000}))
  function run(n) {
    const t = performance.now()
    for (let j = 0; j < n; j++) {
      for (const b of G.bullets) { b.y = b.lane; b.vx = 120; b.vy = 0; if (b.x > 740) b.x = 50 }
      tickOrbs(p, 1/60); frame()
    }
    assert.equal(G.bullets.length, 600)
    return (performance.now()-t)/n
  }
  run(300)
  const samples = Array.from({length:9}, () => run(300)).sort((a,b)=>a-b)
  console.log('24 enemies, 600 shots, 8 orbs: median ms/update (9 × 300)', samples[4].toFixed(4))
}
if (process.argv.includes('--bench')) { benchmark(); process.exit(0) }

let count = 0
function check(label, test) {
  const p = reset()
  try { test(p); count++ } catch (err) { err.message = label + ' — ' + err.message; throw err }
}
const damageCtx = {...ctx, scale:()=>({bullet:1.12}), DF:()=>({bullet:1.3})}
const { enemyShot, forkShot } = new Function(...Object.keys(damageCtx),
  read('06a_collision') + '\n' + read('06c_damage') + '\nreturn {enemyShot, forkShot}')(...Object.values(damageCtx))
check('enemy speed multipliers and reflection use fresh hit sets', p => {
  p.bounce = 2; G.R.bulletMul = 1.2
  enemyShot(mob(170,100,{hasteT:1}), .2, 120)
  const b = G.bullets[0]
  assert.equal(b.vx,Math.cos(.2)*120*1.2*1.12*1.3*1.2)
  assert.equal(b.vy,Math.sin(.2)*120*1.2*1.12*1.3*1.2)
  tickOrbs(p,.01); assert.equal(b.own,'p'); assert.equal(b.hit.size,0)
})
check('fork shots target closest enemies in original tie order', () => {
  const e = mob(200,200)
  G.enemies = [e, mob(200,120), mob(50,200), mob(280,200)]
  forkShot(e,1)
  assert.equal(G.bullets.length,DATA.fork.n)
  assert.ok(G.bullets[0].vy < 0 && G.bullets[1].vx > 0)
  assert.ok(G.bullets.every(b=>b.hit.has(e)))
})
check('strict circle edges and piercing order', () => {
  const a = mob(200, 200), b = mob(220, 200), tip = mob(240, 200)
  G.enemies = [a, b, tip]
  const projectile = shot(210, 200, {r:20, pierce:3})
  G.bullets = [projectile]
  frame(); frame()
  assert.deepEqual([...projectile.hit], [a,b])
  assert.deepEqual(G.enemies.map(e => e.hits), [1,1,0])
})
check('host leaves remote hit detection to linked guests', () => {
  NET.role = 'host'
  const guest = { x:200, y:200, hp:5, r:12, link:true }
  G.PL.push(guest); G.bullets = [shot(200,200,{own:'e'})]
  frame(); assert.equal(guest.hp,5); assert.equal(G.bullets.length,1)
})
check('only live, vulnerable homing targets', () => {
  const b = shot(200, 200, {homing:3,vx:200})
  G.enemies = [mob(200,160,{spawn:1}), mob(200,280)]
  G.bullets = [b]; frame()
  assert.ok(b.vy > 0)
})
check('initial frame of boss victory clears pending enemy shots', p => {
  G.enemies = [mob(220,220,{onHit: () => { G.bullets = G.bullets.filter(b=>b.own==='p') }})]
  G.bullets = [shot(220,220),shot(p.x,p.y,{own:'e'})]
  frame(); assert.equal(p.hp,10); assert.equal(G.bullets.length,0)
})
check('shots added by a hit still run in order', () => {
  G.enemies = [mob(220,220,{onHit:()=>G.bullets.push(shot(300,300))}),mob(300,300)]
  G.bullets = [shot(220,220)]
  frame(); assert.deepEqual(G.enemies.map(e=>e.hits),[1,1])
})
check('remove expired first, then oldest player bullets only', () => {
  const all = Array.from({length:604}, (_,i)=>shot(230,230,{own:i%2?'p':'e',life:i===7 ? .001 : 2}))
  const expected = all.filter((_,i)=>![1,3,5,7].includes(i))
  G.bullets = all; frame()
  assert.equal(G.bullets.length,600)
  expected.forEach((b,i)=>assert.equal(G.bullets[i],b))
})
check('a broken player wall stops exactly its last shot', () => {
  G.temps = [{tx:5,ty:5,kind:'pwall',warn:0,life:1,hp:1,hp0:10}]
  const b = shot(220,220,{own:'e'})
  G.bullets = [shot(220,220,{own:'e'}), b]
  frame(); assert.deepEqual(G.bullets,[b])
  makeWall(220,220)
  assert.equal(G.temps.length,1); assert.ok(!G.temps[0].gone && G.temps[0].warn>0)
})
check('shattered ice immediately lets subsequent shots through', () => {
  G.temps = [{tx:5,ty:5,kind:'icewall',warn:0,life:1,hp:1}]
  G.enemies = [mob(220,220)]; G.bullets = [shot(220,220), shot(220,220)]
  frame(); assert.equal(G.enemies[0].hits,1)
})
check('orbs and slashes release reflected shots from their previous orbit', p => {
  p.bounce = 2
  for (const attack of [()=>tickOrbs(p,.01), ()=>slash({melee:100,arc:1,dmg:1},0,new Set(),1)]) {
    const b = shot(170,100,{own:'e',orb:{eid:99}})
    G.bullets = [b]; attack()
    assert.equal(b.own,'p'); assert.equal(b.pp,p); assert.ok(!b.orb); assert.ok(b.vx>0)
  }
})
check('orb retains inclusive edge and split enemies wait for the next orb', p => {
  const child = mob(170,100,{id:2})
  G.enemies = [mob(191,100,{id:1,onHit:()=>G.enemies.push(child)})]
  tickOrbs(p,.01); assert.deepEqual(G.enemies.map(e=>e.hits),[1,0])
  tickOrbs(p,.01); assert.deepEqual(G.enemies.map(e=>e.hits),[1,1])
})
check('piercing beam cannot cross cover adjoining a penetrable wall', p => {
  p.pierce = 1
  const target = mob(270,100)
  G.enemies = [target]; G.room.grid[2][4] = 1; G.room.grid[2][5] = 6
  fireLaser(DATA.weapons.laser, 0)
  beamSweep(DATA.weapons.laser,0,.2,new Set(),true)
  assert.equal(target.hits,0)
  G.room.grid[2][5] = 0
  fireLaser(DATA.weapons.laser, 0); beamSweep(DATA.weapons.laser,0,.2,new Set(),true)
  assert.equal(target.hits,2)
})
check('aim still prefers visible enemies and falls back to closest blocked target', () => {
  const a = mob(240,100), b = mob(100,300)
  G.enemies = [a,b]; G.room.grid[2][4] = 1
  assert.equal(nearestEnemy(),b)
  G.room.grid[4][2]=1; assert.equal(nearestEnemy(),a)
})
check('aim remains stable when another target is only slightly closer', () => {
  const a = mob(200,100), b = mob(100,210)
  G.enemies = [a,b]; assert.equal(nearestEnemy(),a)
  b.y=190; assert.equal(nearestEnemy(),a)
  b.y=160; assert.equal(nearestEnemy(),b)
})
console.log('Combat regressions passed:', count)
