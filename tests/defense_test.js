// Exercise the same hit / armor paths as the host without rendering or timers.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const block=(file,start,end)=>{
  const s=fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8')
  const i=s.indexOf(start),j=s.indexOf(end,i+1)
  assert.ok(i>=0&&j>i);return s.slice(i,j)
}
const G={R:{floor:1},texts:[],PL:[]},noop=()=>{},mk=props=>({x:0,y:0,hp:10,maxHp:10,inv:0,rollT:0,shield:0,...props})
let kills=0
const ctx={G,DATA:require('../data.js'),DF:()=>({dmg:1}),scale:()=>({dmg:0}),threat:()=>({dmg:1}),isTouch:false,
  simOn:()=>true,coach:noop,sysHit:noop,burst:noop,armHurt:noop,banner:noop,SFX:{hurt:noop,hit:noop},ghostCurse:p=>{p.cursed=true},
  killEnemy:e=>{e.dead=true;kills++},withP:(p,fn)=>{const prev=G.P;G.P=p;try{return fn()}finally{G.P=prev}}}
const hit=new Function(...Object.keys(ctx),block('06c_damage','function hurtPlayer(', 'function damageEnemy(')+
  block('13_update','function bulletHitPlayer(', 'function update(')+'\nreturn bulletHitPlayer')(...Object.values(ctx))
const shot=()=>({dmg:1,slow:1,freeze:1,curse:1,vamp:.2,src:9,burnE:2,life:1})
G.ME=G.P=mk({});const e={id:9,hp:4,maxHp:10};G.enemies=[e]
for(const props of [{jumpT:1},{gold:1},{mossSh:1},{prot:1},{rollT:1},{inv:1},{down:true},{god:true}]){
  G.R.god=props.god;const p=mk(props),b=shot();hit(p,b)
  assert.equal(b.life,0);assert.equal(p.hp,10)
  assert.ok(!p.slowT&&!p.frozenT&&!p.curseT&&!p.cursed&&!p.burnT,JSON.stringify(props))
  assert.equal(e.hp,4);assert.equal(G.ME,G.P)
}
G.R.god=false
const p=mk({});hit(p,shot());assert.ok(p.hp<10&&p.slowT&&p.frozenT&&p.curseT&&p.cursed&&p.burnT);assert.equal(e.hp,6)
const q=mk({shield:1,frostImmune:true,lavaImmune:true});hit(q,shot())
assert.ok(!q.shield&&!q.slowT&&!q.frozenT&&!q.burnT&&q.curseT)
const r=mk({revive:1,hp:1}),mob={hp:5},boss={hp:8,boss:true},dead={hp:0,dead:true},healthy={hp:55}
G.enemies=[mob,boss,dead,healthy];G.PL=[r];hit(r,{dmg:2})
assert.equal(r.hp,5);assert.equal(r.revive,0);assert.equal(kills,1);assert.ok(mob.dead);assert.equal(boss.hp,8);assert.equal(healthy.hp,25)
console.log('Defense / status / revive regressions passed')
