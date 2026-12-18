// node tests/controls_regression_test.js — exercise real handlers between simulation frames.
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
class Element {
  constructor(id) { this.id = id; this.listeners = {}; this.style = {} }
  closest(sel) {
    return sel.split(',').some(s => s === '#' + this.id || s === this.id || (s === '.btn' && /^b[A-Z]/.test(this.id))) ? this : null
  }
  addEventListener(name, fn, opts) {
    const list = this.listeners[name] ??= []
    if (opts === true || opts?.capture) list.unshift(fn)
    else list.push(fn)
  }
  send(name, args = {}) {
    const e = { target: this, button: 0, preventDefault() {}, stopPropagation() { this.stop = true }, ...args }
    for (const fn of this.listeners[name] || []) { fn(e); if (e.stop) break }
  }
}
let reads = 0, right = false
const els = Object.fromEntries('stick knob bFire bSwap bRoll bPause bSkill bUse'.split(' ').map(id => [id, new Element(id)]))
const win = new Element('window'), doc = new Element('document'), cv = new Element('game')
cv.getBoundingClientRect = () => { reads++; return {left: 10, top: 20, width: 400, height: 240} }
const p = { x: 400, y: 240, mx: 1, my: 0, aim: 0, inp: {}, rollCd: 1 }
const G = {}
const NET = {}, packets = []
const scope = {
  G, NET, cv, Element, document:doc, $: id => els[id], VW:800, VH:480, isTouch:true,
  addEventListener: win.addEventListener.bind(win), requestAnimationFrame:fn=>fn(), innerWidth:800, ctlScale:()=>1,
  stickOnRight:()=>right, hubActive:()=>false, playFx(){}, beep(){}, netSend:m=>packets.push(m)
}
const code = ['03_input','04_run','08_player','13_update','14c_draw_hud'].map(file =>
  fs.readFileSync(path.join(__dirname, '../src', file+'.js'), 'utf8').replace(/^(?:import|export) .*$/gm, '')
).join('\n')
const A = new Function(...Object.keys(scope), code+'\nreturn { readLocalInput, releaseAll, mouse, stick, keys, touchBtn, HL }')(...Object.values(scope))
// 04_run initializes the lobby. Install the active player after loading its real withP and hasSyn.
Object.assign(G, { state:'play', P:p, ME:p, R:{}, floorMap:new Map(), cam:{on:true, x:60, y:70, z:2} })
const key = (code, args={}) => win.send('keydown', {code, ...args})
const touch = (identifier, clientX, target = cv) => ({identifier, clientX, clientY: 200, target})
const start = (t, touches) => {
  const e = {target:t.target, changedTouches:[t], touches}
  win.send('touchstart', e); t.target.send('touchstart', e); doc.send('touchstart', e)
}
let n = 0
function check(label, fn) {
  A.releaseAll(); G.state='play'; G.mapBig=false; p.rollCdT=0; p.confT=0
  try { fn(); n++ } catch (e) { e.message = label + ' — ' + e.message; throw e }
}
check('stationary pointer follows the moving camera', () => {
  for(let i=0; i<100; i++) win.send('mousemove', {clientX:110,clientY:80})
  assert.equal(A.mouse.x,160); assert.equal(A.mouse.y,130); assert.equal(reads,1)
  G.cam.x = 90; G.cam.z = 1.5
  assert.equal(A.mouse.x, 90+200/1.5); assert.equal(A.mouse.y,150)
  G.cam.on=false; assert.equal(A.mouse.x,200); assert.equal(A.mouse.y,120)
  win.send('resize'); win.send('mousemove',{clientX:110,clientY:80}); assert.equal(reads,2)
})
check('secondary button cannot start or stop shooting', () => {
  cv.send('mousedown',{button:2}); assert.equal(A.mouse.down,false)
  cv.send('mousedown',{clientX:110,clientY:80}); win.send('mouseup',{button:2}); assert.equal(A.mouse.down,true)
  win.send('mousemove',{clientX:110,clientY:80,isTrusted:true,buttons:0}); assert.equal(A.mouse.down,false)
})
check('same frame turn + roll reads physical keys with IME active', () => {
  key('KeyW',{key:'Process'}); key('Space'); assert.equal(p.rx,0); assert.equal(p.ry,-1)
  win.send('keyup',{code:'KeyW',key:'w'}); assert.equal(A.keys.size,1)
})
check('curse reverses once and remote rolls include unit direction', () => {
  p.confT=1; key('KeyW'); key('KeyD'); key('Space')
  assert.ok(p.rx<0 && p.ry>0); NET.role='guest'; key('Space')
  const m=packets.pop(); NET.role=null
  assert.equal(m.a,'roll'); assert.equal(m.dx,p.rx); assert.equal(m.dy,p.ry); assert.ok(Math.abs(Math.hypot(m.dx,m.dy)-1)<1e-8)
})
check('map blocks combat input and ignores repeats, shortcuts, text fields', () => {
  key('KeyM',{key:'m',target:new Element('input')}); key('KeyM',{key:'m',ctrlKey:true}); assert.equal(G.mapBig,false)
  key('KeyJ'); key('KeyM',{key:'m'}); key('KeyM',{key:'m',repeat:true}); assert.equal(G.mapBig,true)
  key('Space'); assert.equal(p.rollCdT,0); assert.equal(A.readLocalInput(p).fire,false)
  key('Escape',{key:'Escape'}); assert.equal(G.mapBig,false)
  A.HL.mapRect=[0,0,800,480]; win.send('pointerdown',{clientX:100,clientY:80,target:els.bRoll}); assert.equal(G.mapBig,false)
})
check('two fire fingers and a stick survive partial cancel, then recover lost touchend', () => {
  const a=touch(0,100), b=touch(1,600,els.bFire), c=touch(2,620,els.bFire)
  start(a,[a]); start(b,[a,b]); start(c,[a,b,c])
  doc.send('touchcancel',{changedTouches:[b],touches:[a,c]}); assert.equal(A.touchBtn.fire,true)
  win.send('mouseup'); assert.equal(A.touchBtn.fire,true)
  const moved=touch(0,310)
  doc.send('touchmove',{changedTouches:[moved],touches:[moved]})
  assert.equal(A.stick.dx,1); assert.equal(A.touchBtn.fire,false)
  doc.send('touchend',{changedTouches:[c],touches:[]}); assert.equal(A.stick.id,null)
})
check('a pre-pause touch does not take over from a fresh fire press', () => {
  const old=touch(1,600,els.bFire), fresh=touch(2,620,els.bFire)
  start(old,[old]); A.releaseAll(); start(fresh,[old,fresh]); assert.equal(A.touchBtn.fire,true)
  doc.send('touchend',{changedTouches:[fresh],touches:[old]}); assert.equal(A.touchBtn.fire,false)
})
check('left-handed mode, deadzone, same-frame touch roll and pagehide', () => {
  right=true
  const a=touch(0,620), b=touch(1,130,els.bRoll)
  start(a,[a]); doc.send('touchmove',{changedTouches:[touch(0,615)],touches:[a]}); assert.equal(Math.abs(A.stick.dx),0)
  doc.send('touchmove',{changedTouches:[touch(0,400)],touches:[a]}); start(b,[a,b])
  assert.equal(p.rx,-1); assert.equal(p.ry,0)
  win.send('pagehide'); assert.equal(A.stick.id,null); assert.equal(Math.abs(A.stick.dx),0)
})
console.log('Controls regressions passed:', n)
