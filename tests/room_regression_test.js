// node tests/room_regression_test.js — run the actual modules with small deterministic fixtures.
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), DATA = require('../data.js')
const read = file => fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8').replace(/^(?:import|export) .*$/gm, '')
const G = { room: {}, pickups: [], enemies: [], R: { t: 1 }, texts: [], parts: [], P: { burn: 0 } }
let plates = 0, draws = 0
const document = { createElement(tag) {
  assert.equal(tag, 'canvas'); plates++
  const g = { fillRect(x, y, w, h) { assert.ok(g.fillStyle && x>=0 && y>=0 && x+w<=14 && y+h<=12) } }
  return {getContext(){ return g }}
} }
const stack = [], cx = { drawImage(c){ assert.equal(c.width,14); assert.equal(c.height,12); draws++ }, globalAlpha: .6, fillRect() {}, save() { stack.push(this.globalAlpha) }, restore() { this.globalAlpha = stack.pop() } }
let floor = '', tests = 0
const ctx = { document, G, DATA, cx, VW:800, VH:480, NET:{}, scale:()=>({}), dist:()=>0, floorKind:()=>floor, blessOn:()=>false, burst:()=>{}, damageEnemy:()=>{} }
function load(code, names) {
  return new Function(...Object.keys(ctx), code + '\nreturn {' + names + '}')(...Object.values(ctx))
}
const armor = load(read('04a_armor'), 'drawArmOn,armTrailTick,armHurt')
const rooms = load(read('05_rooms'), 'inRoom,placeAtDoor')
const enemy = load(read('07_enemies'), 'updateEnemy')
const freeze = load(read('06c_damage').split('\n').find(l => l.startsWith('function freezeOn(')), 'freezeOn')
function check(label, fn) { try { fn(); tests++ } catch(e) { e.message = label + ' — ' + e.message; throw e } }
check('armor keeps the caller canvas state', () => {
  cx.save(); cx.globalAlpha = .4
  armor.drawArmOn({arm:{head:'moss'}}, 0, 0)
  assert.equal(stack.length,1); assert.equal(cx.globalAlpha,.4); cx.restore()
})
check('all nine armor overlays reuse their exact graphic on the next frame', () => {
  for(const set of ['moss','frost','lava'])for(let frame=0;frame<2;frame++) {
    armor.drawArmOn({arm:{head:set, chest:set, legs:set}}, 10, 12)
  }
  assert.equal(plates,9); assert.equal(draws,19); assert.equal(stack.length,0)
})
check('room trails survive a round trip without leaking', () => {
  const next = {}
  G.atr = [{k:'l'}]
  rooms.inRoom(next, () => { assert.deepEqual(G.atr,[]); G.atr.push({k:'f'}) })
  assert.deepEqual(G.atr,[{k:'l'}])
  rooms.inRoom(next, () => assert.deepEqual(G.atr,[{k:'f'}]))
})
check('door cancels roll and stand timers', () => {
  const p = {armRolled:1,armTrT:.1,armStill:5}
  rooms.placeAtDoor(p,null)
  assert.equal(p.armRolled,0); assert.equal(p.armStill,0); assert.equal(p.armTrT,0)
})
check('expired trail cannot hit', () => {
  const e = {x:0,y:0}; G.enemies=[e]; G.atr=[{k:'l',life:.01,r:20,x:0,y:0}]
  armor.armTrailTick(.02); assert.equal(e.burn,undefined); assert.equal(G.atr.length,0)
})
check('ice burst respects spawn protection', () => {
  G.P = {arm:{},armBurst:1,shield:0,x:0,y:0,burn:0}
  const a = {x:0,y:0,spawn:1}, b = {x:0,y:0}
  G.enemies=[a,b]; armor.armHurt(1,'mob')
  assert.equal(a.frozenT,undefined); assert.ok(b.frozenT>0)
})
check('weak freeze does not shorten an ice burst', () => {
  const e = {frozenT:1.4}; freeze.freezeOn(e,{freezeHit:1}); assert.equal(e.frozenT,1.4)
})
const mob = () => ({spawn:0,d:{},t:0,flash:0,x:40,y:50,burn:0,burnT:0,bh:true})
check('blink recovers after a fractional freeze timer', () => {
  const e = {...mob(),blink:true,blinkT:2,frozenT:-.01}
  enemy.updateEnemy(e,.1); assert.equal(e.blinkT,1.9)
})
check('frozen support cannot heal allies', () => {
  const e = {...mob(),bh:false,d:{support:'heal'},supT:1,frozenT:.5}
  enemy.updateEnemy(e,.1); assert.equal(e.supT,1)
})
check('burn immunity covers lava tiles', () => {
  floor = 'lava'; const e={...mob(),burnImm:true}
  enemy.updateEnemy(e,.1); assert.equal(e.burn,0); floor=''
})
const player = load(read('08_player'), 'nearItem,validPickup')
check('invalid shop entries cannot take payment or obscure a usable item', () => {
  const good = {kind:'weapon',id:'pistol'}
  G.pickups = [null,{kind:'weapon',id:'retired'}, {kind:'relic',id:null}, {kind:'bless',id:'unknown'}, good]
  assert.equal(player.nearItem(),good)
  assert.deepEqual(G.pickups.filter(player.validPickup),[good])
})
console.log('Room regressions passed:', tests)
