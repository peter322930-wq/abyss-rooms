'use strict'
// node tests/abc_network_test.cjs [--stress]。房主與房客都使用 src 下的遊戲邏輯。
// 不開瀏覽器、不開 socket、不啟用帳號。兩端各自持有遊戲狀態，訊息透過 JSON 複製。
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = fs.existsSync(path.resolve(__dirname, '../src/12_net.js')) ? path.resolve(__dirname, '..') : process.cwd()
const local = require('node:module').createRequire(path.join(root, 'package.json'))
const acorn = local('acorn')
const DATA = local('./data.js'), GEN = local('./gen.js')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const selected = {
  '03_input': ['keys', 'mouse', 'stick', 'touchBtn', 'fireFingers', 'resetStick', 'resetTouch', 'cancelLocalRoll', 'pressRoll', 'releaseAll'],
  '04_run': ['here', 'alivePL', 'nearestPL', 'withP', 'hasSyn'],
  '04x_anomaly': ['wdist', 'anomOn', 'anomK', 'anomPack', 'anomUnpack', 'anomShift', 'anomUnshift'],
  '05_rooms': ['spawnBoss', 'GHOST_FX', 'ghostSetup', 'rmOf', 'inRoom', 'roomsSplit', 'wLoad', 'wStash', 'W_KEYS'],
  '06c_damage': ['hurtPlayer', 'ghostCurse', 'ghostAmp', 'ghostLow'],
  '07_enemies': ['beamLength', 'updateEnemy', 'bossPhase', 'updateBoss', 'nextPattern', 'ghostTick'],
  '08_player': ['simOn', 'doAct', 'roll', 'consumeRoll'],
  '13_update': ['remoteHit', 'compactLive', 'updateWorld', 'updatePlayer', 'roomFx', 'update', 'readLocalInput'],
  '14b_draw_entities': ['drawEnemyWarning']
}
function extract(file, names) {
  const src = read('src/' + file + '.js')
  const ast = acorn.parse(src, {sourceType: 'module', ecmaVersion: 'latest'})
  return names.map(name => {
    const node = ast.body.find(n => n.id?.name === name || n.declarations?.some(d => d.id.name === name))
    assert.ok(node, '找不到 ' + file + '/' + name)
    return src.slice(node.start, node.end)
  }).join('\n')
}
const code = read('src/12_net.js').replace(/^(?:import|export) .*$/gm, '') + '\n' +
  Object.entries(selected).map(([file, names]) => extract(file, names)).join('\n')
let makeApi
const noop = () => {}
const copy = value => JSON.parse(JSON.stringify(value))
const player = id => ({id, name: id, hp: 6, maxHp: 6, r: 12, shield: 0, maxShield: 0,
  x: 100, y: 100, inv: 0, inp: {mx:0,my:0,aim:0,hasAim:true}, rollT: 0, rollCd: 1, rollCdT: 0, buffT:0, slowT:0, skillT:0, skillCd:0, rollDmgT:0, speed: 190, aim: 0, wi: 0, weapons: ['pistol'], relics: []})
function side() {
  const room = {x: 0, y: 0, type: 'boss', grid: Array.from({length:12}, () => Array(20).fill(0)), cleared: false}
  const me = player('p0')
  const G = {state: 'play', PL: [me, player('p1')], ME: me, P: me,
    R: {t: 1, depth: 4, floor: 4, loop: 0, diff: 'normal', hpMul: 1, mult: 1, crystals: 0, kills: 0},
    room, floorMap: new Map([['0,0',room]]), enemies: [], bullets: [], pickups: [], drones: [], parts: [],
    texts: [], lines: [], temps: [], atr: [], shake: 0, fade: 0, bannerT: 0}
  let now = 1000, length = 0, dashed = false, start, end
  // 用實際 drawEnemyWarning 計算是否繪製預警虛線。只攔截筆畫，不模擬畫素。
  const cx = {setLineDash: arr => { dashed = arr.length > 0 }, beginPath: noop, moveTo: (x,y) => {start=[x,y]}, lineTo: (x,y) => {end=[x,y]},
    arc: noop, save:noop, restore:noop, stroke: () => { if (dashed && start && end) length=Math.hypot(start[0]-end[0],start[1]-end[1]) }}
  const ctx = {
    G, DATA, GEN, T: 40, VW: 800, VH: 480, TAU: Math.PI*2, CTRL: {}, cx, broomCast: new WeakMap(),
    window: {}, location: {search: ''}, document: {hidden:false, addEventListener: noop},
    performance: {now: () => now}, setTimeout: noop, Math: Object.assign(Object.create(Math), {random: () => .99}),
    meta: {runs: 1}, ACC: {on:false}, SKINS: {}, SFX: {hurt: noop}, $: () => ({style:{}}),
    saveSoon: noop, accRunStart: noop, i18nAny: s => s, setState: s => {G.state = s}, isTouch: false,
    clamp: (x,lo,hi) => Math.min(hi,Math.max(lo,x)), dist: (a,b) => Math.hypot(a.x-b.x,a.y-b.y),
    locked: () => true, beep:noop, playFx:noop, swapWeapon:noop, interact:noop, useSkill:noop, floorKind: () => 'floor',
    DF: () => ({hp:1,dmg:1,rate:1}), threat: () => ({hp:1,dmg:1}),
    scale: () => ({boss:1,dmg:0}), altarOn: () => false, sysBossN: () => 1,
    blessOn: () => false, coach: noop, banner: noop, sysHit: noop, armHurt: noop, burst: noop,
    spr: () => ({w:64,h:64}), blit: noop, animF: () => 0, anomGuestTick: noop,
    shoot: noop, tickOrbs: noop, tickSpins: noop, armPlayerTick: noop, armTrailTick: noop, anomTick: noop,
    tickDrones: noop, portalTick: noop, bholeTick: noop, modTick: noop, validPickup: () => true,
    anaErr: (what,err) => {throw err}, nearestEnemy:()=>null,
    PCOL: ['a','b','c','d'], updateHint: noop, nearItem: () => null, move: () => false
  }
  makeApi ??= new Function(...Object.keys(ctx), '"use strict";\n' + code +
    '\nreturn {NET,hostNet,hostDrop,hostOnData,guestOnData,guestTick,spawnBoss,nextPattern,update,drawEnemyWarning,remoteHit,doAct,keys,pressRoll,releaseAll}')
  const api = makeApi(...Object.values(ctx))
  return {...api,G, advance(dt) { now += dt*1000 }, line() {
    length = 0; dashed = false; start = end = null
    if (!G.enemies.length) return 0
    api.drawEnemyWarning(G.enemies[0])
    return length
  }}
}

const dt = 1/60
const direct = {send: (packet, receive) => receive(packet), advance:noop}
function session(floor, relics = [], players = 2, wire = direct) {
  const h = side(), G = h.G, peers = []
  G.R.depth = G.R.floor = floor
  Object.assign(h.NET, {role:'host', round:1, guests:[]})
  for (let i=1;i<players;i++) {
    const p = G.PL[i] ?? (G.PL[i]=player('p'+i))
    const c = side(), reports = []
    const link = {send(m) {
      const str=JSON.stringify(m)
      wire.send(JSON.parse(str), c.guestOnData)
      return str.length
    }}
    const back = {send(m) {
      const x=copy(m)
      if (x.t==='hit') reports.push(x)
      wire.send(x, packet => h.hostOnData(link, packet))
    }}
    p.link = link; p.relics = relics
    h.NET.guests.push({p,link,bd:true,z:false,eSent:new Set(),txN:0,needG:true,bClr:true,pend:{fx:[],sfx:[],kf:[]}})
    Object.assign(c.NET,{role:'guest',link:back})
    c.guestOnData({t:'start',rn:1,you:p.id,df:G.R.diff,endless:false,mn:0})
    peers.push({p,c,reports,link})
  }
  h.spawnBoss()
  const boss = G.enemies[0]
  boss.spawn = 0
  function step() {
    h.advance(dt)
    for (const {c} of peers) c.advance(dt)
    wire.advance()
    h.update(dt)
    h.hostNet(dt)
    for (const {c} of peers) c.guestTick(dt)
  }
  return {h,G,boss,peers,step}
}
function teamShots(){
  for(const delta of [true,false]){
    const s=session(1,[],2)
    s.h.NET.guests[0].bd=delta
    const {c,p}=s.peers[0]
    s.G.bullets.push({x:300,y:230,vx:0,vy:0,r:4,life:5,color:'#74bafa',own:'p',pp:p,hit:new Set(),dmg:1})
    for(let i=0;i<8;i++){s.h.advance(dt);c.advance(dt);s.h.hostNet(dt);c.guestTick(dt)}
    assert.ok(c.G.bullets.some(b=>b.ownerId===p.id&&b.own==='p'))
  }
  console.log('PASS full and incremental allied shot ownership')
}
teamShots()
function armorSync(){
  const s=session(1,[],4)
  for(const {c} of s.peers)c.G.receiveArmor=counts=>{if(counts)c.G.lastArmor=counts}
  for(let i=0;i<8;i++)s.step()
  s.G.R.armorClears=[1,0,0]
  for(let i=0;i<12;i++)s.step()
  for(const {c} of s.peers) assert.deepEqual(c.G.lastArmor,[1,0,0])
  console.log('PASS host to three guest armor snapshots')
}
armorSync()
function aimLaser({h,G,boss,peers}, cover) {
  assert.equal(boss.beam,true)
  // 快轉選招，讓幽幽之王從吸收天賦後的招式表選到光束。
  let pattern
  for(let i=0;i<40 && pattern!=='beam';i++) pattern=h.nextPattern(boss)
  assert.equal(pattern,'beam')
  Object.assign(boss,{x:80,y:100,st:'beam',stT:DATA.bossPatterns.beam,k:0})
  Object.assign(G.ME,{x:740,y:416})
  const angle=.347
  for (const {p} of peers) Object.assign(p,{x:boss.x+640*Math.cos(angle),y:boss.y+640*Math.sin(angle)})
  if (cover) G.room.grid[5][10]=6
}
function laser(cover) {
  const s=session(4,['beam']), {h,boss,G,step,peers:[{c,p}]}=s
  aimLaser(s,cover)
  const expected=cover ? 344 : 1104
  let host=0,guest=0
  for(let frame=1;frame<=48;frame++) {
    step()
    const enemy=c.G.enemies[0]
    assert.equal(boss.k,1)
    assert.equal(enemy.k,1,'房客缺少鎖定狀態')
    assert.ok(640*Math.abs(Math.sin(boss.aimA-enemy.aimA))<1,'遠端預警方向偏移超過一像素')
    if (Math.abs(h.line()-expected)<.01) host++
    if (Math.abs(c.line()-expected)<.01) guest++
    assert.equal(p.hp,6)
  }
  assert.deepEqual({host,guest},{host:48,guest:48},'兩端都應繪出預警，且預警長度應受掩體限制')
  step()
  assert.equal(boss.k,2)
  const l=G.lines.find(x=>x.c==='#ff4ad8')
  assert.ok(l && Math.abs(Math.hypot(l.x1-l.x0,l.y1-l.y0)-expected)<.01)
  assert.equal(h.line(),0)
  assert.equal(p.hp,cover?6:4)
  for(let i=0;i<5;i++) step()
  assert.equal(c.line(),0)
  assert.equal(c.G.ME.hp,p.hp)
  console.log('PASS beam',cover?'cover':'open',{host,guest,length:expected})
}
const legacy = {
  advance:noop,
  send(packet, receive) {
    // 舊房主只帶五欄敵人靜態屬性，光束沒有鎖定狀態與隨附長度。
    if (packet.t==='s') {
      for (const q of packet.E) {
        delete q.bk; delete q.bl
        if (q.aa) q.aa=Math.round(q.aa*10)/10
      }
      for (const st of Object.values(packet.ES??{})) st.length=5
    }
    receive(packet)
  }
}
function switchPattern(wire) {
  const s=session(4,['beam'],2,wire), {boss,step,peers:[{c}]}=s
  aimLaser(s,false)
  step()
  assert.ok(c.line()>0)
  Object.assign(boss,{st:'move',stT:1.5})
  for(let i=0;i<5;i++) step()
  assert.equal(c.G.enemies[0].st,'move')
  assert.notEqual(c.G.enemies[0].k,1)
  assert.equal(c.G.enemies[0].beamLen,undefined)
  assert.equal(c.line(),0)
}
function positionContact({G,boss,peers}, gap, status={}) {
  Object.assign(boss,{st:'ring',stT:2,k:3})
  Object.assign(G.ME,{x:boss.x-gap,y:boss.y},status)
  for(const {p} of peers) Object.assign(p,{x:boss.x+gap,y:boss.y},status)
}
function contact(floor, gap, damage, status={}, wire=direct) {
  const s=session(floor,floor===4?['reach']:[],2,wire)
  const {h,G,step,boss,peers:[{p,c,reports,link}]}=s
  positionContact(s,gap,status)
  assert.ok(h.remoteHit(p))
  for(let i=0;i<12;i++) {
    step()
    if (!i && reports.length) h.hostOnData(link,copy(reports[0])) // 重送同一份回報
  }
  const guest=c.G.enemies[0]
  assert.equal(guest.d.touch,boss.d.touch)
  assert.equal(guest.reach??0,boss.reach??0)
  assert.equal(reports.length,damage?1:0)
  assert.deepEqual([G.ME,p,c.G.ME].map(x=>6-x.hp),[damage,damage,damage])
  console.log('PASS contact',floor,gap,status,'loss',damage)
}
function wrapContact() {
  const s=session(1), {G,boss,step,peers:[{p,c,reports}]}=s
  positionContact(s,30)
  Object.assign(G.room,{wrapY:true,rift:{},anom:['wrap']})
  boss.y=15
  Object.assign(p,{x:boss.x,y:465})
  for(let i=0;i<12;i++) step()
  assert.equal(c.G.room.wrapY,true)
  assert.equal(reports.length,1)
  assert.equal(p.hp,3)
  console.log('PASS wrapped contact and host validation')
}
// 已開局不得接管房客，斷線後舊連結的受擊回報無效。下一輪重建預警與碰撞狀態。
function disconnectDuringLock() {
  const s=session(4,['beam'],4), {h,G,peers,step}=s
  aimLaser(s,true)
  for(let i=0;i<5;i++) step()
  const {link,p}=peers.pop()
  const replies=[]
  const stranger={send:msg=>replies.push(msg)}
  h.hostOnData(stranger,{t:'hello'})
  assert.equal(replies[0].t,'deny')
  h.hostDrop(link)
  assert.equal(G.PL.includes(p),false)
  assert.equal(h.NET.guests.length,2)
  const initial=p.hp
  h.hostOnData(link,{t:'hit',k:'t',e:s.boss.id,rn:1})
  assert.equal(p.hp,initial)
  h.hostOnData(stranger,{t:'hello'})
  assert.equal(replies[1].t,'deny')
  for(let i=0;i<8;i++) step()
  for (const {c} of peers) {
    assert.ok(Math.abs(c.line()-344)<.01)
    assert.equal(c.G.PL.length,3)
  }
  const {c,p:active}=peers[0]
  c.NET.hitCd=.3
  c.guestOnData({t:'start',rn:2,you:active.id,df:'normal',endless:false,mn:0})
  assert.equal(c.G.enemies.length,0)
  assert.equal(c.NET.eKnown.size,0)
  assert.equal(c.NET.hitCd,0)
  assert.equal(c.line(),0)
  console.log('PASS late join rejection, disconnect during warning and round reset')
}

// 四個人各自按下相反方向。玩家移動設為零，仍跑正式冷卻、選房、輸入封包與翻滾判斷。
const rollDirections = [{mx:1,my:0},{mx:-1,my:0},{mx:0,my:-1},{mx:0,my:1}]
function rollSession(wire=direct) {
  const s=session(4,[],4,wire)
  s.G.enemies=[]
  s.G.room.cleared=true
  s.step() // 先讓房客收到所在房間與角色
  return s
}
function frames(s,n) { for(let i=0;i<n;i++) s.step() }
function requestRoll(s,i,rs,extras={}) {
  const {mx:dx,my:dy}=rollDirections[i+1]
  s.h.hostOnData(s.peers[i].link,{t:'act',a:'roll',dx,dy,rs,rd:4,rm:'0,0',rn:1,...extras})
}
function isQueued(s,p) { return !!s.G.rollIntents?.get(p) }
function rollBoundary(ms) {
  const s=rollSession()
  const {G,h,peers}=s
  for (const p of G.PL) p.rollCdT=ms/1000
  for(const [i,c] of [h,...peers.map(g=>g.c)].entries()) {
    c.keys.add(['d','a','w','s'][i])
    c.pressRoll()
    c.keys.clear()
    c.keys.add(['a','d','s','w'][i]) // 排隊後立刻反向，不得覆蓋按下時的方向
  }
  for(const p of G.PL) assert.equal(isQueued(s,p),ms>0 && ms<=60,p.id+' at '+ms+'ms')
  if(ms>0) {
    frames(s,3)
    for(const p of G.PL) assert.equal(p.rollT,0,'冷卻結束前不可提早消耗')
    s.step()
  }
  G.PL.forEach((p,i)=>{
    assert.equal(isQueued(s,p),false)
    assert.equal(p.rollT>0,ms<=60,p.id+' at '+ms+'ms')
    if(ms<=60) {
      assert.deepEqual([p.rx,p.ry],[rollDirections[i].mx,rollDirections[i].my])
      assert.equal(p.rollCdT,.9)
    }
  })
  const sn=h.NET.snapN
  for(let i=0;h.NET.snapN===sn && i<8;i++) s.step()
  assert.ok(h.NET.snapN>sn)
  for(const {c} of peers) assert.equal(c.G.ME.rollT>0,ms<=60,'房客 '+c.G.ME.id+' ' +ms+'ms')
}
function rollDelayed() {
  // 三份請求延遲兩幀才交給房主。以抵達時的真實冷卻計算，不讀取量化為 0.1 秒的房客快照。
  const pending=[]
  const s=rollSession({advance:noop,send(packet,receive){
    if (packet.t==='act' && packet.a==='roll') pending.push(()=>receive(packet))
    else receive(packet)
  }})
  s.peers.forEach(({c,p},i)=>{
    p.rollCdT=(i===2?.061:.059)+2*dt
    c.doAct('roll',rollDirections[i+1])
  })
  assert.equal(pending.length,3)
  frames(s,2)
  for (const deliver of pending) deliver()
  assert.deepEqual(s.peers.map(({p})=>isQueued(s,p)),[true,true,false])
  frames(s,4)
  assert.deepEqual(s.peers.map(({p})=>p.rollT>0),[true,true,false])
}
function rollSequence() {
  const s=rollSession(), {G,h,peers}=s
  for(const p of G.PL) p.rollCdT=.05
  requestRoll(s,0,1)
  requestRoll(s,0,3,{dx:1})
  requestRoll(s,0,2)
  requestRoll(s,0,3) // 重送同序號但不同方向，不應覆蓋
  const c=peers[1].c
  c.keys.add('w')
  c.pressRoll()
  assert.ok(isQueued(s,peers[1].p))
  c.releaseAll()
  assert.equal(isQueued(s,peers[1].p),false)
  assert.equal(c.NET.rollSeq,2)
  requestRoll(s,1,1) // 取消後才到達的老封包
  requestRoll(s,2,3)
  h.hostOnData(peers[2].link,{t:'rollCancel',rs:2,rn:1}) // 遲到的取消
  frames(s,5)
  assert.deepEqual(G.PL.map(p=>p.rollT>0),[false,true,false,true])
  assert.equal(peers[0].p.rx,1)
  assert.equal(peers[2].p.ry,1)
  frames(s,58)
  requestRoll(s,0,3)
  assert.equal(peers[0].p.rollT>0,false,'過了冷卻也不得重播同一個序號')
  requestRoll(s,1,4)
  assert.equal(peers[1].p.rollT>0,true,'取消不應鎖死下一次新操作')
}
function rollRooms() {
  const s=rollSession(), {G,peers}=s
  requestRoll(s,0,1,{rd:3})
  requestRoll(s,1,1,{rm:'1,0'})
  requestRoll(s,2,1,{rn:2})
  assert.ok(peers.every(({p})=>p.rollT===0))
  // 房客一和三都先排隊；一換房，二在新房按下，三留在原房。房主正在翻地圖。
  for(const p of G.PL) p.rollCdT=.05
  requestRoll(s,0,2)
  requestRoll(s,2,2)
  assert.ok(isQueued(s,peers[0].p) && isQueued(s,peers[2].p))
  const other={...G.room,x:1,type:'shop',items:[]}
  G.floorMap.set('1,0',other)
  peers[0].p.rm=peers[1].p.rm=other
  G.mapBig=true
  requestRoll(s,1,2,{rm:'1,0'})
  frames(s,6)
  assert.deepEqual(peers.map(({p})=>p.rollT>0),[false,true,true])
  assert.equal(isQueued(s,peers[0].p),false)
}
function rollMenu() {
  const s=rollSession(), {h,G,peers}=s
  for(const p of G.PL) p.rollCdT=.05
  h.doAct('roll',rollDirections[0])
  requestRoll(s,0,1)
  G.state='pause'
  requestRoll(s,1,1)
  requestRoll(s,2,1)
  h.NET.pick={p:peers[2].p,ids:[]}
  frames(s,6)
  assert.deepEqual(G.PL.map(p=>p.rollT>0),[false,true,true,false])
  assert.ok(G.PL.every(p=>!isQueued(s,p)))
  G.state='play'; h.NET.pick=null
  // 不含序號、深度或房間欄位的舊客戶端仍可翻滾。
  h.hostOnData(peers[2].link,{t:'act',a:'roll',dx:0,dy:-1})
  assert.equal(peers[2].p.ry,-1)
  assert.equal(peers[2].p.rollT>0,true)
}
function rollTests() {
  for(const ms of [0,59,60,61]) rollBoundary(ms)
  rollDelayed()
  rollSequence()
  rollRooms()
  rollMenu()
  console.log('PASS 4-player roll timing, delayed actions, directions, duplicates, cancellation, room and menu transitions, legacy guest')
}

function basic() {
  rollTests()
  disconnectDuringLock()
  laser(false)
  laser(true)
  switchPattern(direct)
  switchPattern(legacy)
  contact(1,30,3,{},legacy)
  wrapContact()
  contact(1,30,3)
  contact(1,45,3)
  contact(1,46,0)
  contact(4,56,4)
  contact(4,68,0)
  contact(1,30,0,{inv:.5})
  contact(1,30,0,{rollT:.4,rx:1,ry:0})
}

// C：已入房後的快照故障注入。JS 物件先序列化才入列，避免與房主共用可變狀態。
// 每次單向送件延遲＝RTT/2 + 均勻抖動，最短 0 ms，於下一個 60 Hz 模擬幀依到期順序交付。
// 初始入房與地圖先同步成功，再於施放前隨機 0…3 幀開始掉包，僅丟 s 快照。
// 每一筆接觸回報都故意再投遞一次，確認房主不會再扣血。
function delayedWire(random, rttMs, jitterMs, lossPct, stats) {
  let now=0, active=false
  const queue=[]
  function schedule(packet,receive,delay) {
    queue.push({at:now+delay,packet,receive})
  }
  return {
    activate() { active=true },
    send(packet,receive) {
      if (active && packet.t==='s') {
        stats.snapshots++
        if (random()*100 < lossPct) { stats.dropped++; return }
      }
      const delay=Math.max(0, rttMs/2 + (2*random()-1)*jitterMs)
      schedule(packet,receive,delay)
      if (packet.t==='hit') {
        stats.duplicatedReports++
        schedule(copy(packet),receive,delay+50)
      }
    },
    advance() {
      now+=1000*dt
      queue.sort((a,b)=>a.at-b.at)
      let n=0
      while(n<queue.length && queue[n].at<=now) n++
      for(const m of queue.splice(0,n)) m.receive(m.packet)
    }
  }
}
function experiment({players,rttMs,jitterMs,lossPct},seed,stats,leadTimes) {
  const random=GEN.rng(seed)
  function prepare(floor,relics,position) {
    const wire=delayedWire(random,rttMs,jitterMs,lossPct,stats)
    const s=session(floor,relics,players,wire)
    position(s)
    // 入房期間頭目已可見但未攻擊，所有房客都必須收到這間房的完整資料。
    s.boss.spawn=1
    for(let frame=0;frame<12;frame++) s.step()
    for(const {c} of s.peers) assert.ok(c.G.ME && c.G.enemies[0]?.boss)
    wire.activate()
    const offset=Math.floor(random()*4)
    for(let frame=0;frame<offset;frame++) s.step()
    s.boss.spawn=0
    return s
  }
  const beam=prepare(4,['beam'],s=>aimLaser(s,false))
  const seen=beam.peers.map(()=>null)
  let fired
  for(let frame=1;frame<=67;frame++) {
    beam.step()
    if (beam.boss.k===2 && !fired) fired=frame
    if (!fired) beam.peers.forEach(({c},i)=>{
      if (seen[i]===null && c.line()>0) seen[i]=frame
    })
  }
  assert.equal(fired,49)
  for (const [i,{p,c}] of beam.peers.entries()) {
    if (seen[i]===null) stats.missedWarning++
    else leadTimes.push((fired-seen[i])*dt*1000)
    if (p.hp!==4) stats.wrongLaserDamage++
    if (c.G.ME.hp!==p.hp) stats.desync++
  }
  const touch=prepare(1,[],s=>positionContact(s,30))
  // 停留時間短於一秒無敵期，足以走完最慢模擬連線兩次往返。
  for(let frame=0;frame<45;frame++) touch.step()
  assert.equal(touch.G.ME.hp,3)
  for (const {p,c,reports} of touch.peers) {
    if (p.hp<3) stats.doubleDamage++
    else if (p.hp!==3 || !reports.length) stats.missedContact++
    if (c.G.ME.hp!==p.hp) stats.desync++
  }
}
function stress() {
  const groups=[]
  let seed=121900
  for(const players of [2,4]) for(const rttMs of [40,100,180]) {
    for(const jitterMs of [0,30]) for(const lossPct of [0,2]) {
      const config={players,rttMs,jitterMs,lossPct}
      const lead=[], stats={snapshots:0,dropped:0,missedWarning:0,wrongLaserDamage:0,duplicatedReports:0,
        doubleDamage:0,missedContact:0,desync:0}
      for(let n=0;n<30;n++) experiment(config,++seed,stats,lead)
      lead.sort((a,b)=>a-b)
      const pct=p=>lead.length ? +lead[Math.floor(p*(lead.length-1))].toFixed(1) : null
      groups.push({...config,trials:30,guestSamples:30*(players-1),minMs:pct(0),p05Ms:pct(.05),medianMs:pct(.5),...stats})
    }
  }
  const sum=key=>groups.reduce((a,g)=>a+g[key],0)
  const totals={groups:groups.length,minMs:Math.min(...groups.map(g=>g.minMs??Infinity))}
  for(const key of ['trials','guestSamples','snapshots','dropped','missedWarning','wrongLaserDamage',
    'duplicatedReports','doubleDamage','missedContact','desync']) totals[key]=sum(key)
  console.log(JSON.stringify({seedStart:121901,seedEnd:seed,totals,groups},null,2))
  assert.equal(totals.trials,720)
  assert.equal(totals.guestSamples,1440)
  assert.ok(totals.dropped>0)
  assert.ok(totals.duplicatedReports>=totals.guestSamples)
  for(const key of ['missedWarning','wrongLaserDamage','doubleDamage','missedContact','desync']) assert.equal(totals[key],0,key)
}
if (process.argv.includes('--stress')) stress()
else basic()
