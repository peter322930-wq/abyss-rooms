// Delayed start response, no external network or real timers.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const read = f => fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')
const save = read('01_save'), armor = read('04a_armor')
const cut = (s,a,b) => { const i=s.indexOf(a),j=s.indexOf(b,i+1); assert.ok(i>=0&&j>i,a); return s.slice(i,j) }
const code = [cut(save,'async function api(', 'const SAFE_HOST'),cut(save,'function accRunStart(', 'function accDo('),
  cut(armor,'const ARM_PEND', 'G.atr = []'), 'return { accRunStart,accRunEnd,armGrant,armFlush,endPendingFlush }'].join('\n')
const tick = () => new Promise(r=>setImmediate(r))
function fixture(){
  let done, clock=0
  const calls=[],tasks=[],storage=new Map(),run={seed:17},G={R:run},ACC={acct:'a',on:true,ok:true},meta={}
  const schedule=(fn,ms,repeat)=>{const t={fn,ms,repeat,next:clock+ms};tasks.push(t);return t}
  const advance=ms=>{for(let i=0;i<ms;i+=1000){clock+=1000;for(const t of tasks) if(t.next<=clock){t.next=t.repeat?t.next+t.ms:Infinity;t.fn()}}}
  const fetch=async(url,opts)=>{
    const op=url.split('/').pop(),body=JSON.parse(opts.body);calls.push({op,...body})
    const data=op==='start'?await new Promise(r=>{done=r}):{ok:true,got:body.got}
    return {ok:true,status:200,json:async()=>data}
  }
  const localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)}
  const ctx={fetch,ACC,G,meta,localStorage,applyMeta:m=>Object.assign(meta,m),i18nAny:s=>s,$:()=>null,
    achCheck(){},saveNow(){},storageWarning(){},signSave:JSON.stringify,RUN_KEY:'current',readSigned:k=>({data:JSON.parse(storage.get(k)||'null'),status:'ok'}),
    setInterval:(fn,ms)=>schedule(fn,ms,true),setTimeout:(fn,ms)=>schedule(fn,ms,false),clearInterval:t=>{t.next=Infinity}}
  const a=new Function(...Object.keys(ctx),code)(...Object.values(ctx))
  a.accRunStart(false,'normal')
  return {a,G,run,ACC,storage,calls,advance,respond:async(data={ok:true,run:'original'})=>{done(data);await tick();advance(1000);await tick()}}
}
async function main(){
  let f=fixture()
  f.a.armGrant('moss.head');f.advance(31000);f.a.accRunEnd({got:77})
  f.G.R={seed:18,sid:'next'};await f.respond()
  const armorCalls=f.calls.filter(x=>x.op==='armor'),ends=f.calls.filter(x=>x.op==='end')
  console.log('31s delay: armor =',armorCalls.length,'end =',ends.length)
  assert.deepEqual(armorCalls.map(x=>[x.run,x.id]),[['original','moss.head']])
  assert.deepEqual(ends.map(x=>[x.run,x.got]),[['original',77]])
  assert.equal(f.G.R.sid,'next')
  f=fixture();f.a.armGrant('lava.legs');f.a.accRunEnd({got:9});f.ACC.acct='b';await f.respond()
  assert.equal(f.calls.length,1)
  f.ACC.acct='a';f.a.armFlush();await f.a.endPendingFlush();await tick()
  assert.deepEqual(f.calls.slice(1).map(x=>[x.op,x.acct,x.run]),[['armor','a','original'],['end','a','original']])
  f=fixture();f.storage.set('current',JSON.stringify({R:f.run}));f.G.R={...f.run};await f.respond()
  assert.equal(f.G.R.sid,'original');assert.equal(JSON.parse(f.storage.get('current')).R.sid,'original')
  f=fixture();f.storage.set('current',JSON.stringify({R:{seed:18,sid:'next'}}));await f.respond()
  assert.equal(JSON.parse(f.storage.get('current')).R.sid,'next')
  f=fixture();f.a.armGrant('moss.head');f.a.accRunEnd({got:77});await f.respond({});assert.equal(f.calls.length,1)
  f=fixture();f.a.armGrant('moss.head');f.a.armGrant('frost.legs');f.a.accRunEnd({got:77});f.a.accRunEnd({got:77});await f.respond()
  assert.equal(f.calls.filter(x=>x.op==='armor').length,2);assert.equal(f.calls.filter(x=>x.op==='end').length,1)
  console.log('Registration regressions passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
