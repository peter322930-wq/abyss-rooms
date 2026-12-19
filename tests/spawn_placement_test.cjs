// node tests/spawn_placement_test.cjs [--full]   普通難度，不啟用每日狀態或其他加成。
'use strict'
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const full = process.argv.includes('--full')
const override = process.argv.indexOf('--rooms')
const root = override > 0 ? process.cwd() : path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.resolve(root, file), 'utf8').replace(/\r\n/g, '\n')
const moduleBody = file => read(file).replace(/^(?:import|export) .*$/gm, '')
const GEN = require(path.join(root, 'gen.js')), DATA = require(path.join(root, 'data.js'))
DATA.setMode('normal')
const G = {}, NET = {}
const run = read('src/04_run.js')
const before = (start, stop) => {
  const i = run.indexOf(start), j = run.indexOf(stop, i)
  assert.ok(i >= 0 && j > i, start)
  return run.slice(i, j)
}
// 執行正式地圖生成、難度倍率、進房、刷怪及碰撞。略過劇情、開場掉落、音效與畫面。
const code = [
  "'use strict'",
  'const {RW, RH}=GEN, T=40, VW=T*RW, VH=T*RH, clamp=(x,a,b)=>Math.max(a,Math.min(b,x))',
  'const noop=()=>{}, SFX={door:noop}, burst=noop, banner=noop, lorePlanFloor=noop, sysMissionNew=noop, anomArrive=noop',
  before('function diffMulOf(', 'function addStrength('),
  before('function scale()', 'const start = [...G.floorMap.values()]') + '\n}',
  run.match(/^function threat\(\) .*$/m)[0],
  moduleBody('src/06a_collision.js'),
  moduleBody(override > 0 ? process.argv[override + 1] : 'src/05_rooms.js'),
  ...(process.argv.includes('--efg') ? [moduleBody('src/05b_wave_safety.js')] : []),
  'return {enterFloor,goRoom,spawnWave,hits,trialAccept,placeWaveEnemies,waveCellFits}'
].join('\n')
const api = new Function('GEN', 'DATA', 'G', 'NET', code)(GEN, DATA, G, NET)
function start (seed, depth, party) {
  G.R = { seed, rng: GEN.rng(seed), diff: 'normal', endless: false, mana: false, str: 0,
    eliteBonus: 0, hpMul: 1, countBonus: 0, bulletMul: 1, t: 0 }
  G.PL = Array.from({ length: party }, (_, id) => ({ id, r: 12, relics: [] }))
  G.P = G.ME = G.PL[0]
  NET.role = party === 1 ? null : 'host'
  NET.eid = 1
  api.enterFloor(depth)
}
function enter (c, lead) {
  const door = Object.keys(c.doors).find(d => {
    const [x, y] = GEN.DIRS[d]
    return G.floorMap.get(GEN.key(c.x + x, c.y + y)).dist === c.dist - 1
  })
  assert.ok(door)
  G.P = G.PL[lead]
  api.goRoom(c, GEN.OPP[door])
}
// 直接呼叫原抽樣器重播這一波，跳過進房選址。固定雜湊另防止抽樣器本身發生變動。
function sample (c, wave = c.wave || 0) {
  const placed = G.enemies, eid = NET.eid
  G.enemies = []
  api.spawnWave(c, wave)
  const raw = G.enemies
  G.enemies = placed; NET.eid = eid
  return raw
}
const xy = e => [e.x, e.y]
const roster = list => list.map(e => [e.type, e.elite, e.hp, e.r, e.speed, e.t])
const tooClose = e => G.PL.some(p => Math.hypot(e.x - p.x, e.y - p.y) <= (e.d.support ? 220 : 170))
const solid = e => api.hits(e.x, e.y, e.r, e.d.ghost ? 'ghost' : 'walk')
const occupied = e => e.x + e.y * 800
function audit (party) {
  const hash = crypto.createHash('sha256')
  const stats = { party, rooms: 0, curse: 0, trial: 0, enemies: 0, stackedBefore: 0, nearBefore: 0,
    moved: 0, movedGiant: 0, wallBefore: 0, fallback: 0 }
  const leaders = new Set()
  for (let seed = 1001; seed <= (full ? 2000 : 1008); seed++) for (const depth of [1, 2, 3]) {
    start(seed, depth, party)
    for (const c of G.floorMap.values()) {
      if (c.type !== 'normal') continue
      const lead = stats.rooms % party
      leaders.add(lead)
      enter(c, lead)
      stats.rooms++; stats.enemies += G.enemies.length
      if (c.curse) stats.curse++
      if (c.trial) stats.trial++
      const where = [party, lead, seed, depth, c.x, c.y, c.seed].join('/')
      const raw = sample(c)
      const actual = JSON.stringify(roster(G.enemies))
      assert.equal(actual, JSON.stringify(roster(raw)), where)
      hash.update(where + actual)
      if (new Set(raw.map(occupied)).size < raw.length) stats.stackedBefore++
      if (raw.some(tooClose)) stats.nearBefore++
      if (c.spawnFallback) {
        stats.fallback++
        console.error('無解：人數/帶隊索引/種子/樓層/房間X/Y/房間種子', where)
        assert.deepEqual(G.enemies.map(xy), raw.map(xy), where)
        continue
      }
      const reserved = new Set()
      assert.equal(new Set(G.enemies.map(occupied)).size, raw.length, where)
      for (let i = 0; i < raw.length; i++) {
        const e = G.enemies[i], was = raw[i]
        const x = Math.floor(e.x / 40), y = Math.floor(e.y / 40)
        assert.ok(!tooClose(e) && x >= 2 && x < 18 && y >= 2 && y < 10, where)
        assert.equal(c.grid[y][x], 0, where)
        assert.ok(e.x % 40 === 20 && e.y % 40 === 20, where)
        const moved = e.x !== was.x || e.y !== was.y
        const inWall = solid(was)
        if (inWall) stats.wallBefore++
        if (!tooClose(was) && !inWall && !reserved.has(occupied(was))) {
          reserved.add(occupied(was))
          assert.ok(!moved, '改動原有安全位置 ' + where)
        }
        assert.ok(!solid(e), '出生時碰到障礙 ' + where)
        if (moved) {
          stats.moved++
          if (e.r > 20) stats.movedGiant++
        }
      }
    }
  }
  assert.equal(leaders.size, party)
  assert.ok(stats.trial && stats.curse && stats.nearBefore + stats.stackedBefore > 0)
  assert.equal(stats.fallback, 0)
  stats.sha256 = hash.digest('hex')
  console.log(JSON.stringify(stats))
  return stats.sha256
}

function cases () {
  start(3, 1, 1)
  const c = G.floorMap.get('2,4')
  enter(c, 0)
  assert.equal(c.seed, 333762639)
  assert.deepEqual(xy(G.enemies.find(e => e.type === 'grenadier')), [300, 380])
  assert.deepEqual(xy(G.enemies.find(e => e.type === 'charger')), [300, 340])
  const again = sample(c)
  const placed = G.enemies
  G.enemies = again
  assert.ok(api.placeWaveEnemies(c))
  assert.deepEqual(G.enemies.map(xy), placed.map(xy), '同種子與同距候選應有相同結果')

  // 先保留未處理到的合規格。安全半徑嚴格大於門檻，支援怪不得放在距玩家恰好 220 的格心。
  c.grid = GEN.roomGrid(0, c.doors)
  Object.assign(G.P, { x: 520, y: 220 })
  const mob = (x, y, support = false) => ({ x, y, r: 14, d: { support } })
  G.enemies = [mob(300, 220), mob(300, 220, true), mob(300, 180)]
  assert.ok(api.placeWaveEnemies(c))
  assert.deepEqual(G.enemies.map(xy), [[300, 220], [260, 220], [300, 180]])

  // 強制無解。已有一個可移動的位置，第三隻卻無處可放，整波都應維持原位。
  c.grid.forEach(row => row.fill(1))
  c.grid[9][7] = c.grid[8][7] = 0
  G.enemies = [mob(300, 380), mob(300, 380), mob(300, 380)]
  const before = G.enemies.map(xy)
  assert.equal(api.placeWaveEnemies(c), false)
  assert.deepEqual(G.enemies.map(xy), before)
  c.visited = false
  enter(c, 0)
  assert.ok(G.enemies.length > 2 && c.spawnFallback)
  assert.deepEqual(G.enemies.map(xy), sample(c).map(xy))
}

// 全部版型、普通與巨大半徑、步行與飄浮，逐格對照遊戲正式碰撞器。
function verifyCells () {
  const sizes = new Set(Object.values(DATA.enemies).flatMap(e => [e.r, e.r * DATA.elites.giant.mods.r]))
  assert.ok(Math.max(...sizes) < 60, '怪物半徑超出相鄰格，須擴大檢查')
  for (let layout = 0; layout < GEN.LAYOUTS.length; layout++) {
    for (const trap of [null, 'frost', 'lava']) {
      const grid = GEN.roomGrid(layout, { n: true, w: true }, trap, 391, 'normal')
      G.room = { grid }; G.temps = []
      for (let ty = 2; ty < 10; ty++) for (let tx = 2; tx < 18; tx++) {
        for (const r of sizes) for (const ghost of [false, true]) {
          const e = { x: tx * 40 + 20, y: ty * 40 + 20, r, d: { ghost } }
          const expected = grid[ty][tx] === 0 && !solid(e)
          assert.equal(api.waveCellFits(grid, tx, ty, e), expected, [layout, trap, tx, ty, r, ghost].join('/'))
        }
      }
    }
  }
}

// 對照未啟用的模式、詛咒房後兩波及試煉困難波，連座標一起檢查。
function special () {
  const hash = crypto.createHash('sha256')
  const record = () => hash.update(JSON.stringify([roster(G.enemies), G.enemies.map(xy)]))
  for (const mode of ['endless', 'daily', 'modRun', 'sys', 'rift']) {
    start(3, 1, 4)
    const c = G.floorMap.get('2,4')
    if (mode === 'rift') {
      G.R.floor = 5
      Object.assign(c, { curse: false, rift: { waves: 3 }, waves: 3 })
    } else G.R[mode] = true
    enter(c, 1)
    assert.deepEqual(G.enemies.map(xy), sample(c).map(xy), mode)
    record()
  }
  start(3, 1, 4)
  const c = G.floorMap.get('2,4')
  enter(c, 0)
  for (const wave of [2, 3]) {
    G.enemies = []
    api.spawnWave(c, wave)
    record()
  }
  G.enemies = []; G.shake = 0
  Object.assign(c, { curse: false, trial: true, tw: 2 })
  api.trialAccept({ x: 500, y: 260 })
  assert.equal(c.tw, 3)
  record()
  return hash.digest('hex')
}

// 取自改版前種子 1001–2000。雜湊包含隊伍、帶隊者、關卡與房間種子，及每波完整有序怪物清單。
const expected = [
  '5d9897c307e59c4cdacd9581efab2d9d15d3abe4ea5ed96c7963a044c4725226',
  'f663364c9d7f410bcf92528f3b5660eaae936a3212ea9c4a9adfd3065b0c794c',
  'e080c8145eeb53d062241052a113da6d4afa034d203fb3c78c596be46eb72852',
  '27c797c0e1431ee763844c2260d6a10810d04795c98320a57983455163f40cb4'
]
// 只切換新版型開關；房間圖、房種與原版抽樣逐房比對。
function auditTempo () {
  const stats = {floors:0, rooms:0, changed:0, mainPairs:0, repeatBefore:0, repeatAfter:0, returnSteps:0}
  const graph = map => [...map.values()].map(c=>[c.x,c.y,c.dist,c.type,c.doors,c.seed,c.trial,c.curse,c.altar])
  for(let seed=1001;seed<=(full?2000:1024);seed++) for(const depth of [1,2,3]) {
    start(seed,depth,1)
    const base=G.floorMap
    const first=new Map()
    for(const c of base.values()) if(c.type==='normal'){
      enter(c,0)
      first.set(c.seed,roster(G.enemies))
    }
    start(seed,depth,1)
    G.R.rhythm=1
    G.R.rng=GEN.rng(seed)
    api.enterFloor(depth)
    assert.deepEqual(graph(G.floorMap),graph(base))
    stats.floors++
    const boss=[...base.values()].find(c=>c.type==='boss')
    stats.returnSteps+=base.size-1-boss.dist // 探完支線再往頭目的最少回程邊數
    const parent=c=>Object.values(GEN.DIRS).map(([x,y])=>base.get(GEN.key(c.x+x,c.y+y))).find(o=>o&&o.dist===c.dist-1)
    const match=c=>G.floorMap.get(GEN.key(c.x,c.y))
    for(let c=parent(boss);c.dist>1;c=parent(c)){
      stats.mainPairs++
      const prev=parent(c)
      if(c.layout===prev.layout)stats.repeatBefore++
      if(match(c).layout===match(prev).layout)stats.repeatAfter++
    }
    for(const c of G.floorMap.values()) if(c.type==='normal'){
      stats.rooms++
      if(c.sampleLayout!=null){stats.changed++;assert.ok(!c.curse&&!c.trial)}
      enter(c,0)
      assert.deepEqual(roster(G.enemies),first.get(c.seed))
      assert.ok(!c.spawnFallback && !G.enemies.some(e=>solid(e)||tooClose(e)))
    }
  }
  assert.ok(stats.repeatAfter<stats.repeatBefore)
  console.log('PASS tempo',JSON.stringify(stats))
}
function verifyGuard () {
  const stats={waves:0,moved:0,relaxed:0,fallback:0,coverBefore:0,coverAfter:0,doors:new Set()}
  function check (c,wave) {
    const st=G.waveGuard.stats()
    assert.deepEqual(roster(G.enemies),roster(sample(c,wave)))
    stats.waves++
    if(st.failed){if(!stats.fallback)console.log(c.layout,wave,G.PL.map(xy),st);stats.fallback++;return}
    if(st.radius<170)stats.relaxed++
    stats.moved+=st.shifted
    assert.equal(st.count,G.enemies.length)
    for(const e of G.enemies){
      assert.ok(!solid(e))
      for(const p of G.PL){
        const dy=Math.abs(p.y-e.y)
        assert.ok(Math.hypot(p.x-e.x,c.wrapY?Math.min(dy,480-dy):dy)>(e.d.support?st.support:st.radius))
      }
      assert.ok(!G.enemies.some(o=>o!==e&&Math.hypot(o.x-e.x,o.y-e.y)<o.r+e.r))
      const d=c.doors
      assert.ok(!(Math.abs(e.x-400)<40 && ((d.n&&e.y<160)||(d.s&&e.y>320))))
      assert.ok(!(Math.abs(e.y-240)<40 && ((d.w&&e.x<160)||(d.e&&e.x>640))))
    }
  }
  function nearCover(){
    return [...G.floorMap.values()].filter(c=>c.type==='normal'&&!c.curse&&!c.trial&&[1,3,6].includes(c.layout)&&
      Object.values(GEN.DIRS).some(([x,y])=>{const n=G.floorMap.get(GEN.key(c.x+x,c.y+y));return n?.curse||n?.trial})).length
  }
  for(let seed=1;seed<=(full?150:10);seed++)for(const party of [1,4]){
    const depth=seed%3+1
    start(seed,depth,party)
    G.R.rhythm=1;api.enterFloor(depth)
    if(party===1)stats.coverBefore+=nearCover()
    start(seed,depth,party)
    G.R.rhythm=1; G.R.waveSafety=1;api.enterFloor(depth)
    if(party===1)stats.coverAfter+=nearCover()
    const rooms=[...G.floorMap.values()].filter(c=>c.type==='normal')
    for(const c of rooms){
      const door=Object.keys(c.doors).find(d=>{const [x,y]=GEN.DIRS[d];return G.floorMap.get(GEN.key(c.x+x,c.y+y)).dist===c.dist-1})
      stats.doors.add(door)
      enter(c,seed%party)
      check(c,c.wave||0)
    }
    const c=rooms.at(-1)
    G.PL.forEach((p,i)=>{
      const cells=c.grid.flatMap((row,y)=>row.map((v,x)=>({v,x:x*40+20,y:y*40+20}))).filter(s=>!s.v&&s.x>=100&&s.x<=700&&s.y>=100&&s.y<=380)
      const cost=s=>Math.hypot(s.x-200-(i%2)*400,s.y-140-Math.floor(i/2)*200)
      const s=cells.sort((a,b)=>cost(a)-cost(b))[0]
      p.x=s.x;p.y=s.y
    })
    G.temps=[{tx:8,ty:7,kind:'pwall',warn:0,life:5}]
    for(const mode of ['curse','trial','endless','rift']){
      c.wrapY=mode==='rift';G.R.endless=mode==='endless';G.R.floor=c.wrapY?5:depth
      for(const wave of mode==='trial'?[3]:[2,3]){
        G.enemies=[]
        if(mode==='trial')api.trialAccept({x:400,y:240})
        else api.spawnWave(c,wave)
        check(c,wave)
      }
    }
  }
  const c=G.room, old=G.enemies.map(xy)
  c.grid=c.grid.map(row=>row.map(()=>1))
  assert.equal(G.waveGuard.arrange(c),false)
  assert.deepEqual(old,G.enemies.map(xy))
  console.log('G',stats)
  assert.equal(stats.doors.size,4)
  assert.equal(stats.fallback,0)
  assert.ok(stats.coverAfter>stats.coverBefore)
}
if(process.argv.includes('--efg'))verifyGuard()
if(process.argv.includes('--tempo'))auditTempo()
cases()
verifyCells()
assert.equal(special(), 'c28cc99dda8a64ca67e256c0920fef3bc6172eef6d5e2bca3fb947cd4b463323')
for (const players of [1, 2, 3, 4]) {
  const digest = audit(players)
  if (full) assert.equal(digest, expected[players - 1], players + ' 人的怪物抽樣改變了')
}
console.log('PASS 首波全員距離、怪物分格與抽樣、固定順序、特殊波次及無解回復')
