// node tests/save_retry_test.js — delayed API responses and multiple accounts, no real network
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const src = fs.readFileSync(path.join(__dirname, '../src/01_save.js'), 'utf8')
const storage = new Map(), acc = {on:true,ok:true,acct:'a'}, G = {}, calls = [], applied = []
const localStorage = {getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)}
let response, retry
const ctx = {ACC:acc, G, localStorage, applyMeta:m=>applied.push(m), i18nAny:s=>s, SFX:{pick(){}},
  $:()=>null, achCheck:()=>{}, setTimeout:fn=>{retry=fn}, fetch:(url,o)=>{calls.push(JSON.parse(o.body));return response}}
const block = (from,to) => src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)))
const code = [block('async function api(', '\n}'),'}',block('const REF_IN =','const acctFmt'),block('const COMM_ON =','function accDo('),
  'return {api,refClaim,accRunEnd,endPendingAdd,endPendingGet,endPendingFlush}'].join('\n')
const a = new Function(...Object.keys(ctx),code)(...Object.values(ctx))
const reply = (status,data={})=>({ok:status===200,status,json:async()=>data})
const tick = ()=>new Promise(resolve=>setImmediate(resolve))
async function run(){
  const key='abyss_ref_in'
  for(const status of [408,429,503,400,200]){
    localStorage.setItem(key,'ABCDEF')
    response=reply(status,{gift:50})
    a.refClaim(); await tick()
    assert.equal(storage.has(key),[408,429,503].includes(status),'referral status '+status)
  }
  localStorage.setItem(key,'ABCDEF'); a.refClaim(); localStorage.setItem(key,'NEWREF'); await tick()
  assert.equal(storage.get(key),'NEWREF')
  response=reply(200,null); await assert.rejects(a.api('me'))
  response=reply(200,{meta:{crystals:10}})
  const late=a.api('me'); acc.acct='b'; await assert.rejects(late); assert.deepEqual(applied,[])
  a.endPendingAdd({run:'run-b'}); acc.acct='a'; a.endPendingAdd({run:'run-a'})
  response=reply(408); await a.endPendingFlush(); assert.equal(a.endPendingGet().length,2)
  response=reply(200); await a.endPendingFlush()
  assert.deepEqual(a.endPendingGet().map(b=>b.run),['run-b'])
  G.R={sid:'delayed'}; response=reply(503); a.accRunEnd({}); await tick()
  const n=calls.length; acc.acct='b'; retry(); await tick(); assert.equal(calls.length,n)
  response=reply(200); await a.endPendingFlush()
  assert.deepEqual(a.endPendingGet().map(b=>b.run),['delayed'])
  console.log('Save retries passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
