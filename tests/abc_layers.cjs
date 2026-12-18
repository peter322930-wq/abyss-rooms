// 本機瀏覽器以真實的遊戲畫布檢驗三種設定、五神器與三款造型交叉重疊。
'use strict'
const {launch, localPage} = require('../tools/browser')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path')
async function main() {
  const out = process.argv[2]
  if (out) fs.mkdirSync(out, {recursive:true})
  const browser = await launch()
  try {
    for (const mode of ['high','low','contrast']) {
      const errors=[]
      const page=await localPage(browser,{viewport:{width:1200,height:720}})
      page.on('pageerror',e=>errors.push(e.message))
      await page.addInitScript(mode=>{
        for (const k of ['abyss_noana','abyss_keytut','abyss_btntut','abyss_leftstart']) localStorage.setItem(k,'1')
        localStorage.setItem('abyss_ctrl',JSON.stringify({quality:mode==='low'?'low':'high',cam:'room',shake:'off',
          bloom:mode!=='low',bloomPower:mode==='high'?100:50,contrast:mode==='contrast',dimFlash:mode!=='high'}))
        let seed=532
        Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
        performance.now=()=>3150
      },mode)
      await page.goto('http://127.0.0.1/?api=0&nettest=1&manual=1&lang=zh')
      await page.waitForFunction(()=>window.__abyss?.sprites.total && __abyss.sprites.done===__abyss.sprites.total && __abyss.moonPlateReady(1))
      await page.evaluate(async()=>{await document.fonts.ready})
      let n=0
      for(const skin of ['foxfire','stardust','lily']) for(const weapon of ['gravcannon','portalgun','wallgun','broom','jetpack']){
        const result=await page.evaluate(({weapon,skin})=>{
          const a=__abyss,g=a.G
          a.startRun(false);a.clearRoom();a.setState('play');a.setAuto()
          g.bannerT=g.fade=g.meMark=g.shake=0;g.ftl=null;g.texts=[];g.parts=[];g.pickups=[]
          g.codexT=g.achT=60
          Object.assign(a.P,{x:350,y:274,inv:0,fireT:0,skillCd:0,char:"walker",weapons:[weapon],wi:0,skin,
            aim:0,face:1,burn:0,freezeHit:0,extraShots:0,relics:[]})
          a.spawn('slime',524,274)
          a.doAct('skill')
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ',key:'j'}))
          a.step(1/60)
          window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ',key:'j'}))
          for(let i=0;i<6;i++)a.step(1/60)
          const fired=a.P.fireT>0||a.P.jumpT>0||g.portals.length>0
          const used=a.P.skillCd>0||a.P.skillT>0
          g.enemies=[]; a.boss()
          const e=g.enemies[0]
          Object.assign(e,{x:640,y:236,st:'beam',boss:true,k:1,aimA:Math.PI,spawn:0})
          const ice={x:397,y:236,r:7,vx:0,vy:0,own:'e',life:1,slow:1,color:'#aef'}
          for(let i=0;i<16;i++){
            const t=i*Math.PI/8
            g.bullets.push({...ice,x:400+110*Math.cos(t),y:245+100*Math.sin(t),slow:i%2,r:5})
          }
          g.parts.push({x:ice.x,y:ice.y,s:15,c:'#ffe597',life:.8})
          g.texts.push({x:ice.x,y:ice.y+2,t:'128',c:'#ffee91',life:1})
          g.bullets.push(ice)
          g.state='pause'
          const cv=document.getElementById('game'),cx=cv.getContext('2d'),order=[]
          const orig=[cx.drawImage,cx.fillRect,cx.stroke]
          cx.fillRect=function(...v){if(v[0]===389.5&&v[1]===228.5)order.push('particle');return orig[1].apply(this,v)}
          cx.stroke=function(...v){if(this.getLineDash()[0]===10)order.push('warning');return orig[2].apply(this,v)}
          cx.drawImage=function(...v){if(v.length===9&&Math.abs(v[5]+v[7]/2-397)<.01&&Math.abs(v[6]+v[8]/2-236)<.01)order.push('ice');return orig[0].apply(this,v)}
          const snapshot=()=>JSON.stringify([a.P.x,a.P.y,a.P.hp,g.bullets.map(b=>[b.x,b.y,b.r,b.life])])
          const before=snapshot()
          try{a.step(0)}finally{[cx.drawImage,cx.fillRect,cx.stroke]=orig}
          return {fired,used,order,unchanged:snapshot()===before,off:!a.ACC.on}
        },{weapon,skin})
        assert.ok(result.unchanged&&result.off&&result.fired&&result.used,JSON.stringify({mode,weapon,skin,result}))
        const o=result.order
        assert.ok(o.indexOf('particle')>=0&&o.indexOf('warning')>o.indexOf('particle')&&o.lastIndexOf('ice')>o.indexOf('warning'),JSON.stringify({mode,weapon,skin,result}))
        n++
        if(out&&weapon==='gravcannon'&&skin==='stardust')await page.screenshot({path:path.join(out,mode+'.png')})
      }
      assert.deepEqual(errors,[])
      console.log('PASS',mode,n,'combinations')
      await page.close()
    }
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
