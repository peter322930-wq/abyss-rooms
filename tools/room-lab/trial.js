// 獨立離線試玩。只由本機白名單伺服器注入，不載入一般冒險或正式版。
;(() => {
  if(location.origin!=='http://127.0.0.1:41849') return
  const q=new URLSearchParams(location.search), by=id=>document.getElementById(id)
  const memory=new Map()
  Object.defineProperty(window,'localStorage',{value:{
    get length(){return memory.size},key:i=>[...memory.keys()][i]??null,getItem:k=>memory.get(String(k))??null,
    setItem:(k,v)=>memory.set(String(k),String(v)),clear:()=>memory.clear(),removeItem:k=>memory.delete(String(k))
  }})
  for(const k of ['abyss_noana','abyss_keytut','abyss_btntut','abyss_leftstart','abyss_quick'])localStorage.setItem(k,'1')
  localStorage.setItem('abyss_ctrl',JSON.stringify({cam:'room',quality:'auto',shake:'mid',bloom:'auto'}))
  const looks={stardust:'星砂魔女',foxfire:'朱燈狐巫',lily:'鈴蘭藥師'}
  let skin=Object.hasOwn(looks,q.get('skin'))?q.get('skin'):'stardust'
  const shell=html=>{
    by('dLab')?.remove()
    const ui=document.createElement('section')
    ui.id='dLab';ui.innerHTML='<article>'+html+'</article>'
    document.body.appendChild(ui)
    return ui
  }
  function url(scene=''){
    const u=new URL('/',location.origin)
    for(const [key,value] of Object.entries({lang:'zh',api:0,localplay:1,nettest:1,skin,scene,manual:scene==='beam'?1:0,rhythm:Number(by('rhythm')?.checked??q.get('rhythm')!=='0'),hint:Number(by('hint')?.checked??q.get('hint')!=='0')}))u.searchParams.set(key,value)
    return u.href
  }
  function bar(msg,retry){
    by('dBar')?.remove()
    const b=document.createElement('div');b.id='dBar';b.className=q.get('scene')==='beam'?'drill':'scenes'
    b.innerHTML='<span id="callout"></span><button id="retry">重試</button><button id="home">換場</button>'
    document.body.appendChild(b);by('callout').textContent=msg;by('retry').onclick=retry;by('home').onclick=()=>location.replace(url())
  }
  addEventListener('DOMContentLoaded',()=>{
    const a=window.__abyss
    if(!a||a.ACC.on)throw Error('須以離線版開啟')
    const g=a.G
    a.meta.diff='normal'
    const ui=shell(`<header><div><small>深淵房間　/　月影苔庭</small><h1>深淵演練場</h1></div><small id="status">載入像素圖中…</small></header>
      <div class="looks">${Object.entries(looks).map(([id,name])=>`<button data-skin="${id}" aria-pressed="${skin===id}"><img alt="" src="art/claude/player/skin_${id}_idle.png">${name}</button>`).join('')}</div>
      <div class="paths expedition">
        <button data-scene="forge" disabled><i data-art="core"></i><b>藍圖工坊</b><small>備妥全套材料，用時之砂直接完成製作。</small></button>
        <button data-scene="ride" disabled><i data-art="wolf"></i><b>霜狼與機甲</b><small>E 騎乘，R 下狼。F 召喚機甲，R 導彈齊射。</small></button>
        <button data-scene="halo" disabled><i data-art="halo"></i><b>三把工坊武器</b><small>實戰切換星環迴力鏢、迫擊炮與震地巨槌。</small></button>
        <button data-scene="relic" disabled><i data-art="frost"></i><b>進化與遺物</b><small>永凍、燼星、流星。擦彈蓄力，翻滾反擊。</small></button>
        <button data-scene="event" disabled><i data-art="sand"></i><b>問號房</b><small>十二段小故事。按「下一則」輪流體驗。</small></button>
        <button data-scene="ench" disabled><i data-art="titan"></i><b>附魔與衣櫃</b><small>試升 23 種附魔，穿戴兩套限定盔甲。</small></button>
      </div>
      <div class="paths">
        <button class="ghost" data-scene="beam" disabled><i></i><div><b>幽幽之王 · 雷射迴避</b><small>看準鎖定線，側移或翻滾。出招後可慢放、逐格重看。</small></div><em>開始練習　▶</em></button>
        <button data-scene="curse" disabled><img alt="" src="art/claude/icons/skull.png"><b>詛咒門前</b><small>看清門旁提示，再決定要不要挑戰三波。</small></button>
        <button data-scene="combo" disabled><img alt="" src="art/claude/relics/frostheart.png"><b>冰火反應</b><small>已帶寒霜之心，試選兩種不同的火焰遺物。</small></button>
        <button data-scene="shop" disabled><img alt="" src="art/claude/icons/cart.png"><b>商店刷新</b><small>站在刷新器旁，看看付款後還剩多少。</small></button>
        <button data-scene="cash" disabled><img alt="" src="art/claude/icons/gem.png"><b>撤離或深入</b><small>帶著 137 顆結晶，選擇撤離或挑戰下一層。</small></button>
      </div>
      <div class="controls"><label><input type="checkbox" id="rhythm" checked>減少連續同版房間</label><label><input type="checkbox" id="hint" checked>第一層詛咒門提示</label><a id="adventure" href="#">一般冒險　↗</a></div>
      <footer>演練場可自由試穿，不扣紅寶石，重整即重置。一般冒險另開本機存檔，使用自己的裝備。</footer>`)
    for(const btn of ui.querySelectorAll('[data-skin]'))btn.onclick=()=>{
      skin=btn.dataset.skin
      for(const b of ui.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',String(skin===b.dataset.skin))
    }
    const options=()=>({rhythm:by('rhythm').checked,hint:by('hint').checked})
    function link(){
      by('adventure').href='http://127.0.0.1:41848/?rhythm='+Number(options().rhythm)+'&hint='+Number(options().hint)
    }
    for(const k of ['hint','rhythm']){by(k).checked=q.get(k)!=='0';by(k).onchange=link}
    link()
    const run=scene=>{
      if(q.get('scene')!==scene || (scene==='beam')!==(q.get('manual')==='1')){location.assign(url(scene));return}
      g.roomLab=options()
      ui.remove()
      if(scene==='beam'){practice(a);return}
      const againScene=()=>location.replace(url(scene))
      const all=Object.fromEntries(Object.keys(DATA.forge).map(k=>[k,1]))
      if(['forge','ride','halo','ench'].includes(scene)){
        const m=a.meta
        m.runs=10;m.crystals=30000000
        m.farm={bag:{grain:20,bell:20,pepper:20,mush:20,crystal:20,frost:20}}
        m.forge={plans:all,gear:300,core:60,sand:40,made:scene==='forge'?{}:{...all},mount:'wolf',mech:'titan',weapon:'halo'}
        m.armor={}
        for(const k of ['night','circuit'])for(const slot of ['head','chest','legs'])m.armor[k+'.'+slot]=1
        if(scene==='forge'||scene==='ench'){
          if(scene==='forge')window.__hub.go('work',750,350)
          const panel=scene==='forge'?'w_draft':'ench'
          a.hubOpen(panel);bar('',againScene)
          by('dBar').classList.add('compact')
          const b=document.createElement('button')
          b.textContent=scene==='forge'?'圖鑑':'衣櫃'
          b.onclick=()=>scene==='forge'?g.forge.open('book'):a.hubOpen('armor')
          by('dBar').prepend(b)
          return
        }
      }
      a.startRun(false)
      Object.assign(a.P,{skin,char:'walker'})
      a.R.seed=3;a.enterFloor(1);a.setState('play')
      const rooms=[...a.floorMap.values()]
      const again=()=>location.replace(url(scene))
      if(scene==='event'){
        const n=(Math.abs(parseInt(q.get('story'))||0)%12)
        a.P.coins=30;a.P.hp=a.P.maxHp-2;g.room.encounter=n+1;g.room.cleared=true
        g.variety.offer()
        bar((n+1)+' / 12',()=>{const u=new URL(url(scene));u.searchParams.set('story',String((n+1)%12));location.replace(u.href)})
        by('retry').textContent='下一則'
      }else if(['ride','halo','relic'].includes(scene)){
        a.clearRoom();g.pickups=[];g.room.cleared=false
        const p=a.P;Object.assign(p,{x:370,y:250,hp:40,maxHp:40})
        const magic=scene==='relic'
        if(magic)for(const k of ['mark','reclaim','graze','frostheart','burn','bounce'])a.giveRelic(k)
        const weapons=magic?['frost','pistol','shotgun']:['halo','mortar','quake']
        p.weapons=[weapons[0]];p.wi=0
        for(const [x,y] of [[670,155],[700,360],[135,170],[150,355]]){
          const e=a.spawn(magic?'archer':'slime',x,y)
          e.hp=e.maxHp=200;e.spawn=1.1
        }
        bar(scene==='ride'?'E 騎乘 · F 機甲 · R 技能':'',again)
        by('dBar').classList.add('compact')
        if(scene!=='ride')for(const k of weapons.slice().reverse()){
          const b=document.createElement('button')
          b.textContent=magic?({pistol:'燼星',frost:'永凍',shotgun:'流星'})[k]:DATA.weapons[k].name
          b.onclick=()=>{p.weapons=[k];p.wi=0;p.fireT=0;b.blur()}
          by('dBar').prepend(b)
        }
      }else if(scene==='curse'){
        const curse=rooms.find(c=>c.curse)
        const [dx,dy]=[[1,0],[-1,0],[0,1],[0,-1]].find(([x,y])=>a.floorMap.get((curse.x+x)+','+(curse.y+y))?.dist===curse.dist-1)
        const adj=a.floorMap.get((curse.x+dx)+','+(curse.y+dy))
        adj.cleared=true;a.goRoom(adj,null)
        // 起點對齊詛咒門，按提示方向直走即可開始。
        Object.assign(a.P,{x:400+dx*230,y:240+dy*110})
        bar('往'+(dx>0?'左':dx<0?'右':dy>0?'上':'下')+'走進詛咒房',again)
      }else if(scene==='shop'){
        a.goRoom(rooms.find(c=>c.type==='shop'),null)
        const it=a.pickups.find(c=>c.kind==='reroll')
        Object.assign(a.P,{coins:28,x:it.x,y:it.y+12});a.R.crystals=18
        bar('按 E 或互動刷新',again)
      }else if(scene==='combo'){
        a.giveRelic('frostheart')
        const ids=['burn','lavaheart','bounce'], draw=a.R.relicDeck.draw
        a.R.relicDeck.draw=()=>ids.shift()
        a.pickups.unshift({kind:'chest',x:a.P.x,y:a.P.y,r:22})
        try{a.interact()}finally{a.R.relicDeck.draw=draw}
        bar('選一件遺物',again)
      }else if(scene==='cash'){
        a.R.crystals=137.9;a.floorDone();bar('比較入袋量',again)
      }
      g.ftl=null;g.bannerT=g.fade=g.shake=g.meMark=0
    }
    function ready(){
      if(!a.sprites.total||a.sprites.done!==a.sprites.total)return setTimeout(ready,50)
      by('status').textContent='已就緒　◆　翻滾 60 毫秒'
      for(const b of ui.querySelectorAll('[data-scene]')){
        b.disabled=false
        b.onclick=()=>run(b.dataset.scene)
      }
      const scene=q.get('scene')
      for(const el of ui.querySelectorAll('[data-art]')){
        const k=el.dataset.art
        if(k==='frost')el.innerHTML='<img alt="" src="art/claude/relics/frostheart.png">'
        else el.append(g.forge.icon(k,44))
      }
      if(['forge','ride','halo','relic','event','ench','beam','curse','shop','combo','cash'].includes(scene))run(scene)
    }
    ready()
  })
  // 固定第一招，後續鎖定、射線碰撞、傷害、翻滾都由遊戲本身的 tick 計算。
  function practice(a){
    const g=a.G,cv=by('game')
    let raf=0
    function start(){
      cancelAnimationFrame(raf);by('dLab')?.remove()
      a.startRun(false,false,true)
      Object.assign(a.P,{char:'walker',skin})
      a.R.sandbox=1
      a.giveRelic('beam');a.enterGhost()
      const boss=a.enemies[0]
      boss.stT=6
      g.mapBig=false;g.bannerT=g.meMark=g.shake=g.fade=0;g.ftl=null;g.runSaveT=1e6
      a.setState('play')
      bar('鎖定後向左右移動或翻滾',start)
      let last=performance.now(),locked=-1,shot=-1,rolled=-1,lastRoll=0,hit='',result='',damage=0
      const frames=[]
      function capture(phase){
        // 只保留這次練習的最後 44 幀，固定記憶體上限。
        const img=frames.length>=44?frames.shift().img:document.createElement('canvas')
        if(!img.width||img.width!==560){img.width=560;img.height=336}
        const ctx=img.getContext('2d',{alpha:false})
        ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,0,0,img.width,img.height)
        frames.push({img,time:a.R.t,phase,roll:a.P.rollT>0})
      }
      function loop(now){
        const dt=Math.min(.045,Math.max(0,(now-last)/1000));last=now
        if(!['play','pause'].includes(a.state)){location.replace(url());return}
        if(a.state==='pause'||document.hidden||g.mapBig){raf=requestAnimationFrame(loop);return}
        const hp=a.P.hp,shield=a.P.shield||0
        if(a.R.t>=2&&locked<0)Object.assign(boss,{st:'beam',stT:1.6,k:0})
        g.bannerT=0;g.ftl=null
        a.tick(dt)
        const t=a.R.t,roll=a.P.rollT>0
        let key=false
        if(roll&&!lastRoll){rolled=t;key=true}
        lastRoll=roll
        if(boss.st==='beam'&&boss.k===1&&locked<0){
          locked=t;key=true;by('callout').textContent='已鎖定　← 側移 →'
        }
        const fired=locked>=0&&boss.k===2&&shot<0
        if(fired){shot=t;key=true;by('callout').textContent='雷射發射'}
        if(hp>a.P.hp||shield>(a.P.shield||0)){
          damage+=Math.max(0,hp-a.P.hp)+Math.max(0,shield-(a.P.shield||0))
          if(!hit)hit=fired?'雷射命中':'碰到頭目'
          key=true
        }
        if(fired){
          const x=a.P.x-boss.x,y=a.P.y-boss.y
          const d=Math.abs(x*Math.sin(boss.aimA)-y*Math.cos(boss.aimA))
          result=d>=16+a.P.r?'側移避開':roll?'翻滾避開':a.P.inv>0?'無敵保護':'離開射線範圍'
        }
        if(t>1.1&&(key||!frames.length||t-frames[frames.length-1].time>=.06))
          capture(shot>=0?'發射':locked>=0?'鎖定':'準備')
        if(shot>=0&&t>shot+.47){
          by('dBar').remove();a.setState('pause')
          const title=hit?hit+'　−'+damage+' 點':result+'　·　無傷'
          const tip=hit==='碰到頭目'?'向左右側移，別沿著雷射往頭目身上衝。':hit?
            (rolled>=locked&&rolled<shot?'翻滾時仍要橫移，避免無敵結束後停在直線上。':'虛線出現後按 A 或 D 橫移，也可以配合空白鍵翻滾。'):
            '記住發射瞬間的位置，再試一次，看看能否穩定無傷。'
          review(frames,title,tip,locked,shot)
          return
        }
        raf=requestAnimationFrame(loop)
      }
      raf=requestAnimationFrame(loop)
    }
    function review(frames,title,tip,locked,shot){
      const ui=shell(`<header><h1>${title}</h1><small>幽幽之王 · 鎖定 ${Math.round((shot-locked)*1000)} 毫秒</small></header>
        <p class="blurb">${tip}</p>
        <canvas id="movie" class="movie" width="560" height="336"></canvas>
        <input type="range" id="seek" min="0" max="${frames.length-1}" value="0" aria-label="回放進度">
        <header><small class="reviewline" id="stamp"></small><small>拖曳時間軸逐格查看</small></header>
        <div class="controls"><button id="playback">暫停慢放</button><button id="lock">鎖定</button><button id="fire">發射</button><button id="again">再練一次</button><button id="back">換裝／換場</button></div>`)
      ui.classList.add('review');by('again').focus({preventScroll:true})
      const ctx=by('movie').getContext('2d'),seek=by('seek'),btn=by('playback')
      let playing=true,time=frames[0].time,last=performance.now(),index=-1
      function show(i){
        if(i===index)return
        index=i;const f=frames[i]
        ctx.drawImage(f.img,0,0);seek.value=String(i)
        by('stamp').textContent=f.phase+'　'+(f.time>=shot?'+':'')+Math.round((f.time-shot)*1000)+' ms'+(f.roll?'　翻滾中':'')
      }
      function pause(){playing=false;btn.textContent='半速播放'}
      function go(i){pause();time=frames[i].time;show(i)}
      seek.oninput=()=>go(Number(seek.value))
      by('lock').onclick=()=>go(frames.findIndex(f=>f.time>=locked))
      by('fire').onclick=()=>go(frames.findIndex(f=>f.time>=shot))
      by('back').onclick=()=>location.replace(url())
      by('again').onclick=start
      btn.onclick=()=>{
        if(playing){pause();return}
        if(index===frames.length-1){time=frames[0].time;show(0)}
        playing=true;last=performance.now();btn.textContent='暫停慢放'
      }
      function advance(now){
        if(playing){
          time+=(now-last)/2000
          let i=Math.max(index,0)
          while(i+1<frames.length&&frames[i+1].time<=time)i++
          show(i)
          if(i===frames.length-1)pause()
        }
        last=now;raf=requestAnimationFrame(advance)
      }
      show(0);raf=requestAnimationFrame(advance)
    }
    start()
  }
})()
