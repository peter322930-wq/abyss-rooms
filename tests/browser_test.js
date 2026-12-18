// Chromium smoke tests of the real page with local resources and no public traffic.
const assert = require('node:assert/strict')
const { launch, localPage } = require('../tools/browser')
const home = 'http://127.0.0.1/?api=0&localplay=1'
const phone = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
const errors = []
async function open(browser, options, prefs = {}) {
  const p = await localPage(browser, options)
  p.setDefaultTimeout(8000)
  p.on('pageerror', e => errors.push(e.message))
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await p.addInitScript(values => {
    for (const [k, v] of Object.entries(values)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v)
    window.nCanvas = 0
    const make = document.createElement.bind(document)
    document.createElement = (name,...args) => {
      if (name === 'canvas') window.nCanvas++
      return make(name,...args)
    }
  }, prefs)
  return p
}
async function tutorial(browser, lang, left) {
  const p = await open(browser, { ...phone, reducedMotion: 'reduce' }, { abyss_ctrl: JSON.stringify({ left }) })
  try {
    await p.goto(home + '&lang=' + lang)
    await p.waitForSelector('#btnTut .tutGoal')
    const check = async () => {
      const metrics = await p.evaluate(() => {
        const el = s => document.querySelector(s), rect = s => el(s).getBoundingClientRect()
        const btns = [...document.querySelectorAll('#hud-touch .btn')].filter(b=>b.offsetWidth && b.id !== 'bPause')
        const rings = [...document.querySelectorAll('#btnTut .ring')]
        return {
          goal: el('.tutGoal').textContent,
          left: rect('#bFire').x < innerWidth/2,
          leftMargin: rect('#game').left, rightMargin: innerWidth-rect('#game').right,
          inside: btns.every(b=>{const r=b.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1}),
          aligned: rings.length===btns.length && rings.every((q,i)=>Math.abs(q.getBoundingClientRect().x+4-btns[i].getBoundingClientRect().x)<1),
          noCover: getComputedStyle(el('#bPause')).visibility === 'hidden'
        }
      })
      assert.equal(metrics.left, left)
      assert.ok(metrics.inside && metrics.aligned && metrics.noCover, JSON.stringify(metrics))
      if (lang !== 'zh') assert.doesNotMatch(metrics.goal,/跟著金色/)
      return metrics
    }
    const layout = await check()
    assert.equal(layout.leftMargin > layout.rightMargin,left)
    await p.setViewportSize({width:390,height:844})
    await p.waitForFunction(()=>document.querySelector('#hudTop').style.display === 'block')
    await check()
    await p.waitForTimeout(200)
    await p.touchscreen.tap(118,120)
    await p.waitForFunction(()=>window.__abyss.state==='play' && !document.querySelector('#btnTut'))
    await p.evaluate(()=>{ __abyss.roll(); __abyss.tick(0.02) })
    await p.waitForSelector('#bRoll.recharging')
    await p.waitForSelector('#bRoll.recharging',{state:'detached'})
    await p.evaluate(()=>{document.querySelector('#bPause').dispatchEvent(new TouchEvent('touchstart',{bubbles:true}))})
    assert.equal(await p.evaluate(()=>__abyss.state),'pause')
    for (const key of ['contrast','dimFlash']) await p.evaluate(k=>document.querySelector('#pause [data-control="'+k+'"]').click(), key)
    const prefs = await p.evaluate(()=>JSON.parse(localStorage.getItem('abyss_ctrl')))
    assert.equal(prefs.contrast,true)
    assert.equal(prefs.dimFlash,false)
    assert.equal(await p.evaluate(()=>!!window.ABYSS_EN),lang==='en')
    assert.equal(await p.evaluate(()=>window.ABYSS_LANG),lang)
    const n = await p.evaluate(()=>window.nCanvas)
    assert.ok(n<150,'atlas should not allocate a canvas per sprite on startup')
    await p.reload()
    await p.waitForFunction(()=>window.__abyss?.state === 'lobby')
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('abyss_ctrl')).contrast),true)
    console.log('PASS mobile tutorial / rotation / cooldown / settings / return',lang, left?'left':'right',n,'canvas elements created')
  } finally { await p.close() }
}
async function desktop(browser) {
  const p = await open(browser,{ viewport:{width:1366,height:768} })
  try {
    await p.goto(home)
    await p.waitForSelector('#btnTut.keyTut .tutGoal')
    await p.waitForTimeout(220)
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>__abyss.state==='play')
    await p.keyboard.press('m')
    await p.waitForSelector('#bigMap')
    const stable = await p.evaluate(async()=>{
      await document.fonts.ready
      const a=window.__abyss
      a.tick(.016)
      const t=a.R.t, ctx=document.querySelector('#bigMap').getContext('2d'), clear=ctx.clearRect
      let count=0
      ctx.clearRect=function(...args){count++; return clear.apply(this,args)}
      for(let i=0;i<60;i++) a.tick(.016)
      ctx.clearRect=clear
      return [a.R.t===t,count]
    })
    assert.deepEqual(stable,[true,0])
    await p.setViewportSize({width:800,height:600})
    await p.waitForFunction(()=>document.getElementById('bigMap').width===800)
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!__abyss.G.mapBig && __abyss.state==='play')
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>__abyss.state==='pause')
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>__abyss.state==='play')
    console.log('PASS desktop tutorial, map pause + reuse, resize, dismiss and resume')
  } finally { await p.close() }
}
async function multiTouch(browser) {
  const page = await open(browser,phone,{abyss_btntut:'1'})
  try {
    await page.goto(home)
    await page.waitForFunction(()=>window.__abyss?.state==='play')
    const [fire,roll,pause]=await page.evaluate(()=> {
      const a=window.__abyss;a.clearRoom();a.ME.x=400;a.ME.y=240
      return ['bFire','bRoll','bPause'].map((id,i)=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:i+2}})
    })
    const session=await page.context().newCDPSession(page)
    const tap=async(type,points)=>{await session.send('Input.dispatchTouchEvent',{type,touchPoints:points});await page.waitForTimeout(80)}
    const st={id:1,x:135,y:255},mv={...st,y:167}
    await tap('touchStart',[st]);await tap('touchMove',[mv]);await tap('touchStart',[mv,fire])
    await page.waitForFunction(()=>__abyss.ME.inp.fire && __abyss.ME.inp.my < -.95)
    await tap('touchStart',[mv,fire,roll])
    assert.equal(await page.evaluate(()=>__abyss.ME.ry),-1)
    await tap('touchCancel',[])
    await page.waitForFunction(()=>!__abyss.ME.inp.fire && !__abyss.ME.inp.my && document.querySelector('#stick').style.display==='none')
    await tap('touchStart',[pause]);await tap('touchEnd',[])
    assert.equal(await page.evaluate(()=>__abyss.state),'pause')
    console.log('PASS three touches: move + shoot + roll, cancellation, pause')
  } finally { await page.close() }
}
async function main() {
  const browser = await launch()
  try {
    await desktop(browser)
    for (const lang of ['zh','en','ja','ko','zhs']) await tutorial(browser,lang,['ja','en'].includes(lang))
    await multiTouch(browser)
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e,errors);process.exitCode=1})
