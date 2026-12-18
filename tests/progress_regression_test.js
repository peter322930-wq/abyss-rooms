// node tests/progress_regression_test.js — real save modules, deterministic storage and network.
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), DATA = require('../data.js')
const src = ['01_save', '04_run'].map(f => fs.readFileSync(path.join(__dirname, '../src', f + '.js'), 'utf8').replace(/^(?:import|export) .*$/gm, '')).join('\n')
const A = 'AAAAAAAAAAAA', B = 'BBBBBBBBBBBB', C = 'CCCCCCCCCCCC'
const tick = () => new Promise(done => setImmediate(done))
const profile = (acct, crystals) => ({ ok: true, acct, name: acct[0], meta: { crystals, up: {} } })
function fixture(acct, url = 'https://abyss.wujiegames.com/') {
  const G = {}, store = new Map(), handlers = {}, prompts = [], calls = [], timers = []
  if (acct) store.set('abyss_acct', acct)
  const listen = (event, fn) => { handlers[event] = fn }
  const ctx = {
    DATA, G, location:new URL(url), addEventListener:listen, document:{addEventListener:listen,hidden:true},
    prompt:()=>prompts.shift(), confirm:()=>true, alert(){}, history:{replaceState(){}},
    renderLobby(){}, achCheck(){}, armFlush(){}, loreFlush(){}, i18nAny:s=>s, $:()=>null,
    storageWarning(){}, setTimeout:fn=>timers.push(fn),
    localStorage:{getItem:k=>store.get(k) ?? null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    fetch:(url, options)=>new Promise(resolve=>calls.push({
      op:url.split('/').pop(), body:JSON.parse(options.body),
      reply:(status,data)=>resolve({status,ok:status===200,json:async()=>data})
    }))
  }
  const hooks = 'return {ACC,meta,accInit,accSwitch,accRunStart,accRunEnd,endPendingGet,endPendingAdd,endPendingFlush,saveHash,signSave,readSigned,saveSoon}'
  return {...new Function(...Object.keys(ctx),src+'\n'+hooks)(...Object.values(ctx)), G, store, handlers, calls, timers, prompts}
}
async function run() {
  let f = fixture(A), login = f.accInit()
  f.calls[0].reply(404,{error:'missing'}); await tick()
  assert.deepEqual(f.calls.map(c=>c.op), ['me'], 'do not replace a missing existing account')
  await login
  assert.equal(f.store.get('abyss_acct'),A); assert.equal(f.ACC.ok,false)
  f.handlers.online()
  f.calls[1].reply(200,profile(A,100)); await tick()
  assert.equal(f.ACC.ok,true); assert.equal(f.meta.crystals,100)

  f.prompts.push(B,C)
  const slow = f.accSwitch(), last = f.accSwitch()
  assert.equal(f.ACC.acct,A,'keep the current account until verification')
  f.calls[3].reply(200,profile(C,90)); await last
  f.calls[2].reply(404,{error:'missing'}); await slow
  assert.equal(f.ACC.acct,C); assert.equal(f.meta.crystals,90); assert.equal(f.ACC.name,'C')
  f.prompts.push(B); const bad = f.accSwitch()
  f.calls[4].reply(200,profile(A,34)); await bad
  assert.equal(f.store.get('abyss_acct'),C); assert.equal(f.meta.crystals,90)
  f.prompts.push(B); const duringRun = f.accSwitch()
  f.G.state='play'; f.calls[5].reply(200,profile(B,1)); await duringRun
  assert.equal(f.ACC.acct,C); assert.equal(f.meta.crystals,90)

  f = fixture(A,'https://abyss.wujiegames.com/#acct='+B); login = f.accInit()
  assert.equal(f.store.get('abyss_acct'),A,'validate moved account before replacing the original')
  f.calls[0].reply(404,{error:'missing'}); await login
  assert.equal(f.store.get('abyss_acct'),A)

  f = fixture(); login = f.accInit(); f.G.R={seed:3}
  f.accRunStart(false,'normal'); f.accRunStart(false,'normal'); f.accRunEnd({got:16})
  assert.deepEqual(f.calls.map(c=>c.op),['new'])
  f.calls[0].reply(200,profile(A,0)); await login; await tick()
  assert.deepEqual(f.calls.map(c=>c.op),['new','start'])
  f.calls[1].reply(200,{run:'late'}); await tick()
  assert.deepEqual(f.calls[2].body,{acct:A,run:'late',got:16})
  f.handlers.online(); await tick()
  assert.equal(f.calls.length,3,'no duplicate settlement while in flight')
  f.calls[2].reply(200,{ok:true,got:16}); await tick()
  assert.equal(f.endPendingGet().length,0)
  f.endPendingAdd({run:'old',got:30})
  f.handlers.online(); f.handlers.online()
  assert.equal(f.calls.length,4,'coalesce simultaneous reconnects')
  f.calls[3].reply(403,null); await tick()
  assert.equal(f.endPendingGet().length,1,'non-JSON proxy error retains the pending settlement')
  f.handlers.online(); f.calls[4].reply(200,{ok:true,got:30}); await tick()
  assert.equal(f.endPendingGet().length,0)

  f = fixture(null,'http://localhost/')
  for (const obj of [{},{_c:'old'}, {n:13,s:'葉"🌑',items:[null,{k:4}]},{x:undefined}]) {
    const data={...obj}; delete data._c
    const body=JSON.stringify(data), signed=JSON.stringify({...data,_c:f.saveHash('abyss❦'+body+'❦rooms')})
    assert.equal(f.signSave(obj),signed,'byte-for-byte signature compatibility')
    f.store.set('sample',signed); assert.equal(f.readSigned('sample').status,'ok')
  }
  f.meta.runs=15; f.saveSoon(); f.handlers.visibilitychange()
  assert.equal(f.readSigned('abyss_rooms_v1').data.runs,15,'flush local progress before the next frame')
  console.log('Profile switching, deferred first run, reconnect and save compatibility passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
