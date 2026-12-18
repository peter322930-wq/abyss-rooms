// node tests/render_cache_test.js — deterministic Canvas command and render-state checks.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const source = name => fs.readFileSync(path.join(__dirname, '..', 'src', name + '.js'), 'utf8').replace(/^(import|export) .*$/gm, '')
const G = { state: 'play', parts: [], room: { x: 0, y: 0, grid: [[1, 0], [2, 0]] }, R: { floor: 1, depth: 1 } }
const NET = {}, CTRL = {}, ART = { done: 1, total: 2 }
const calls = [], noop = () => {}
const cx = {
  canvas: { width: 800, height: 480 }, beginPath: noop, arc: noop, fill: noop,
  drawImage(img, ...args) { calls.push([img, this.globalAlpha, ...args]) },
  stroke() { calls.push(['stroke', this.strokeStyle]) },
  fillRect() { calls.push(['rect', this.fillStyle]) },
  fillText(text) { calls.push(['text', text]) }
}
const deps = {
  G, NET, CTRL, ART, cx, VW: 800, VH: 480, RH: 2, RW: 2, TAU: 2 * Math.PI, DATA: require('../data'),
  locked: () => !!G.lock, simOn: () => G.state === 'play' || NET.role === 'host',
  validPickup: () => true, rerollCost: () => ({ coins: 20, crystals: 30 }),
  animF: () => 3, tinted: (_, color) => color,
  spr: key => ({ key, img: key, w: 8, h: 8, frames: 2 })
}
const read = (file, names) => new Function(...Object.keys(deps), source(file) + '\nreturn {' + names + '}')(...Object.values(deps))
const { setDrawBounds, outsideView, drawFriendlyBullets, drawBullets, roomCached, BGC, feelFx } =
  read('14a_draw_world', 'setDrawBounds, outsideView, drawFriendlyBullets, drawBullets, roomCached, BGC, feelFx')
const { canEmitAmbient, drawItem } = read('14b_draw_entities', 'canEmitAmbient, drawItem')

// A replacing network snapshot must not force a rebuild. A change in place must.
const pix = {}
BGC.info = { floor: 1, depth: 1, x: 0, y: 0, locked: false, pix, low: false, gfx: true, width: 800, height: 480, complete: false }
BGC.grid.set([1, 0, 2, 0])
G.room.grid = G.room.grid.map(row => row.slice())
assert.ok(roomCached(pix))
for (const [obj, key, changed] of [
  [G.room.grid[1], 0, 0], [G.room, 'x', 1], [G.R, 'depth', 2], [G, 'lock', true],
  [ART, 'done', 2], [G, 'lowFx', true], [cx.canvas, 'width', 1600], [CTRL, 'gfx', false]
]) {
  const old = obj[key]
  obj[key] = changed
  assert.ok(!roomCached(pix), key)
  obj[key] = old
}
assert.ok(!roomCached({}))
assert.ok(roomCached(pix))

// Shake, bullets whose center is just outside the view, and enemy-over-player order.
Object.assign(G.cam, { x: 200, y: 120, z: 2, on: true })
setDrawBounds(24)
assert.ok(!outsideView(184, 200, 4))
setDrawBounds(0)
assert.ok(outsideView(184, 200, 4))
const bullet = (own, x) => Object.freeze({ own, x, y: 200, color: 'tint', r: 4 })
G.bullets = Object.freeze([bullet('e', 610), bullet('e', 620), bullet('p', 200), ...Array(40).fill(bullet('p', 750))])
drawFriendlyBullets(); drawBullets()
assert.deepEqual(calls.map(c => c[0]), ['tint', 'fx/bullet_player', 'stroke', 'fx/bullet_enemy'])
assert.equal(calls[0][1], 0.5)
assert.equal(calls[0][2], 8)
assert.equal(calls.at(-1)[1], 1)
CTRL.contrast = true
calls.length = 0
drawFriendlyBullets(); drawBullets()
assert.deepEqual(calls.map(c => c[0]), ['tint', 'fx/bullet_player', 'stroke', 'stroke', 'fx/bullet_enemy', 'rect'])

// Accessibility flags affect drawing only. Keep the flash timer moving.
calls.length = 0
CTRL.dimFlash = true
G.whiteFx = 0.5
feelFx()
assert.equal(calls.length, 0)
CTRL.dimFlash = false
feelFx()
assert.equal(calls[0][0], 'rect')

// A paused player must not keep allocating fire or skin particles.
G.state = 'pause'
assert.equal(canEmitAmbient(), false)
G.state = 'play'; G.mapBig = true
assert.equal(canEmitAmbient(), false)
NET.role = 'guest'
assert.equal(canEmitAmbient(), true)
G.state = 'over'
assert.equal(canEmitAmbient(), false)
NET.role = 'host'; G.state = 'play'
assert.equal(canEmitAmbient(), true)
G.parts.length = 420
assert.equal(canEmitAmbient(), false)
G.P = { coins: 100 }; G.R.crystals = 100
drawItem({ kind: 'reroll', x: 40, y: 20, r: 18 })
assert.deepEqual(calls.at(-1), ['text', '💰20 💎30'])
console.log('Render cache, view bounds, bullet layers, flash, pause and shop regressions passed')
