// node tests/network_regression_test.js
// 用 --measure <專案根目錄> 比較相同場景的快照大小，不開網路連線。
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib')
const measure = process.argv[2] === '--measure'
const root = measure && process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'src/12_net.js'), 'utf8').replace(/^(?:import|export) .*$/gm, '')
const key = (x, y) => x + ',' + y
const room = x => ({ x, y: 0, type: 'shop', grid: Array.from({ length: 12 }, () => Array(20).fill(0)), cleared: true })
const player = id => ({ id, name: id, inp: {}, x: 100, y: 100, hp: 3, weapons: ['pistol'], relics: [] })
function setup () {
  let now = 0, hidden, rollDir
  const a = room(0), b = room(1), host = player('p0'), guest = player('p1')
  a.grid[4][5] = 2
  const G = {
    state: 'play', PL: [host, guest], ME: host, P: host, R: { t: 1, depth: 1, floor: 1, loop: 0, mult: 1, crystals: 1, kills: 0 },
    room: a, floorMap: new Map([['0,0', a], ['1,0', b]]),
    bullets: [], enemies: [], parts: [], texts: [], pickups: [], lines: [], temps: [], atr: [], drones: [], shake: 0, fade: 0
  }
  const packets = [], starts = [], link = { send (m) { packets.push(JSON.parse(JSON.stringify(m))); return JSON.stringify(m).length } }
  const g = { p: guest, link, bd: true, z: false, eSent: new Set(), txN: 0, pend: { fx: [], sfx: [], kf: [] } }
  const node = { style: {}, value: 'ABCDE' }, noop = () => {}
  const ctx = {
    G, broomCast: new WeakMap(), GEN: require('../gen.js'), DATA: { setMode: noop, difficulty: {} }, meta: { runs: 0 }, SFX: {}, SKINS: {}, ACC: {}, window: {},
    document: { hidden: true, addEventListener: (name, fn) => { if (name === 'visibilitychange') hidden = fn } },
    location: { search: '' }, performance: { now: () => now }, $: () => node, PCOL: [],
    AbyssNet: { host: cb => new Promise(resolve => starts.push({ cb, resolve })) },
    i18nAny: s => s, saveSoon: noop, accRunStart: noop, setState: s => { G.state = s }, locked: () => false, roomsSplit: () => !!guest.rm,
    rmOf: p => p.rm || a, inRoom (r, fn) { const old = G.room; G.room = r; try { return fn() } finally { G.room = old } },
    withP: (p, fn) => fn(), roll: dir => { rollDir = dir }, swapWeapon: noop, interact: noop, useSkill: noop,
    clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x))
  }
  const methods = 'NET,hostNet,hostOnData,guestOnData,mpHost,mpReset' + (measure ? '' : ',guestSummary,guestViewTime,pushSample,sampleAt')
  const api = new Function(...Object.keys(ctx), source + '\nreturn {' + methods + '}')(...Object.values(ctx))
  Object.assign(api.NET, { role: 'host', guests: [g], round: 1, myId: guest.id })
  const send = () => { now += 110; api.hostNet(0.11); return packets.at(-1) }
  const input = m => api.hostOnData(link, m)
  return { ...api, broomCast: ctx.broomCast, G, a, b, guest, g, starts, send, input, hide: () => { hidden(); return packets.at(-1) }, advance: ms => { now += ms }, dir: () => rollDir }
}

async function run () {
  const h = setup()
  for (let i = 0; i < 350; i++) h.G.bullets.push({ own: 'e', x: 60 + (i % 30) * 20, y: 60 + Math.floor(i / 30) * 25, vx: 41 * (i % 7), vy: 117 - (i % 5) * 61, color: '#c86bff', r: 4.5, dmg: 1 })
  const first = h.send()
  h.a.grid[4][5] = 0
  const changed = h.send(), str = JSON.stringify(changed)
  const z = zlib.deflateRawSync(str).toString('base64')
  const envelope = str.length < 1500 ? str : JSON.stringify({ t: 'z', d: z })
  console.log('Crate break, 350 stable bullets:', { resent: changed.Bd.n?.length || 0, rawBytes: Buffer.byteLength(str), estimatedBytesWithCompression: Buffer.byteLength(envelope) })
  if (measure) return
  assert.equal(first.Bd.n.length, 350)
  assert.equal(changed.G[4][5], 0)
  assert.deepEqual(changed.Bd, {})
  const client = setup()
  client.NET.role = 'guest'
  client.guestOnData(first)
  assert.deepEqual(client.G.room.doors, { e: true })
  assert.deepEqual(client.G.floorMap.get(key(1, 0)).doors, { w: true })
  h.a.rerollN = 2
  const newer = h.send()
  client.guestOnData(newer)
  client.guestOnData(changed) // 打破箱子的地圖比位置封包晚到。
  assert.equal(client.G.room.grid[4][5], 0)
  assert.equal(client.G.room.rerollN, 2)
  assert.equal(client.G.bullets.length, 350)
  h.G.bullets.pop()
  client.guestOnData(h.hide())
  assert.equal(client.G.bullets.length, 349)
  assert.equal(client.NET.hostAway, true)
  h.guest.rm = h.b
  const sub = h.hide()
  assert.equal(sub.rm, '1,0')
  assert.equal(sub.Bd.c, 1)
  client.guestOnData(sub)
  assert.equal(client.G.room.x, 1)
  client.guestOnData({ ...first, X: [[1, 1, 'wrong room', 'white', 1]] })
  assert.equal(client.G.texts.length, 0)

  const u = setup()
  u.input({ t: 'in', q: 1, mx: 1, f: 1 })
  assert.equal(u.guest.inp.fire, true)
  u.advance(1300); u.send()
  assert.equal(u.guest.inp.fire, false)
  assert.equal(u.guest.inp.mx, 0)
  u.input({ t: 'in', rn: 2, q: 2, mx: -1, f: 1 })
  assert.equal(u.guest.inp.mx, 0)
  u.input({ t: 'in', q: 2, mx: -1 })
  assert.equal(u.guest.inp.mx, -1)
  u.input({ t: 'act', a: 'roll', dx: 0, dy: -1 })
  assert.deepEqual(u.dir(), { mx: 0, my: -1 })
  u.input({ t: 'act', a: 'roll', dx: 5, dy: -1 })
  assert.equal(u.dir(), undefined)

  const early = { ...first, rn: 2 }
  client.guestOnData(early)
  assert.equal(client.G.room.x, 1)
  client.guestOnData({ t: 'start', rn: 2, you: 'p1' })
  assert.equal(client.G.room.x, 0)
  assert.equal(client.G.ME.id, 'p1')
  client.guestOnData({ ...sub, sn: 999 })
  assert.equal(client.NET.lastSn, first.sn)
  client.guestOnData({ t: 'start', rn: 2, you: 'p0' })
  assert.equal(client.NET.myId, 'p1')

  // 房客從首次揮掃就要看見掃帚。跳躍與揮掃只在使用時附加顯示資料。
  const hostFX = setup(), guestFX = setup()
  guestFX.NET.role = 'guest'
  const idle = hostFX.send()
  assert.equal(idle.P[0].bf, undefined)
  assert.equal(idle.P[0].jf, undefined)
  guestFX.guestOnData(idle)
  const broom = hostFX.G.PL[0], pack = hostFX.G.PL[1]
  Object.assign(broom, {weapons:['broom'], wi:0, swingN:1, swingAt:105})
  const cast = [0.8,156,2.58,2]
  hostFX.broomCast.set(broom, cast)
  Object.assign(pack, {jumpDur:.7, jumpT:.5, jx0:122, jy0:145, jx1:522, jy1:145})
  guestFX.advance(220)
  guestFX.guestOnData(hostFX.send())
  const [b, j] = guestFX.G.PL
  assert.equal(b.swingAt, 220)
  assert.deepEqual(guestFX.broomCast.get(b), cast)
  assert.equal(j.jumpT,.5)
  assert.deepEqual([j.jx0,j.jy0,j.jx1,j.jy1],[122,145,522,145])
  guestFX.advance(110)
  guestFX.guestOnData(hostFX.send())
  assert.equal(b.swingAt, 220)
  hostFX.advance(1200); pack.jumpT=0
  const ended=hostFX.send()
  assert.equal(ended.P[0].bf,undefined)
  assert.equal(ended.P[1].jf,undefined)

  const view = setup(), obj = {}
  for (let i = 0; i <= 10; i++) {
    view.NET.curHt = i / 20
    view.pushSample(obj, i, 0)
  }
  assert.equal(view.sampleAt(obj, 0.2)[0], 4) // 回看 300 ms 仍能取得歷史軌跡
  view.NET.clk = 0.5
  const t = view.guestViewTime(1 / 60)
  view.NET.delay = 0.22; view.NET.clk += 1 / 60
  const u1 = view.guestViewTime(1 / 60)
  assert.ok(u1 > t && u1 < t + 0.02)
  view.NET.delay = 0.05; view.NET.clk += 1 / 60
  const u2 = view.guestViewTime(1 / 60)
  assert.ok(u2 > u1 && u2 < u1 + 0.02)

  // 舊 PeerJS 比新房間晚開啟、晚失敗，皆不能關掉新房間。
  const c = setup()
  let closed = 0
  const old = c.mpHost(), current = c.mpHost()
  c.starts[1].resolve({ close () { closed++ } })
  await current
  c.starts[1].cb.onOpen('NEW12')
  c.starts[0].cb.onOpen('OLD34')
  c.starts[0].cb.onError(new Error('late error'))
  c.starts[0].resolve({ close () { closed++ } })
  await old
  assert.equal(c.NET.code, 'NEW12')
  assert.equal(closed, 1)
  c.mpReset()
  assert.equal(closed, 2)
  assert.equal(c.guestSummary('<b>5</b><br><input><div class="nextWhy">host only</div>'), '<b>5</b><br>&lt;input>')
  console.log('Network regressions passed')
}
run().catch(e => { console.error(e); process.exitCode = 1 })
