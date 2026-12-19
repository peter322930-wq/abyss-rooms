// 深淵房間 - game data (all original). Data-driven layout inspired by abyssal-walker (MIT, EeroLai): every weapon / relic /
// enemy / elite affix / run modifier is a table row, the engine only reads these.
// 12-03 究極簡單的模式開關放在 DATA 外面（DATA 載入後會被整個凍結，見 00_setup.js deepFreeze）
var ABYSS_MODE = { ultra: false };
// 12-04 積木模組「自訂武器」：DATA 會被凍結，所以數值放在外面這個物件，DATA.weapons.modgun 用 getter 讀它（只有模組測試局會拿到 modgun；不進商店、寶箱、圖鑑）
var ABYSS_MODW = { look: "pistol", name: "自訂武器", color: "#ffd25a", dmg: 4, rate: 3, speed: 520, spread: 0.04, count: 1, size: 5, range: 740, pierce: 0, fx: "none" };
const DATA = {
  // 11-29 owner: "not hard enough" - every hit the player takes is multiplied by this per stage (rounded up)
  enemyDmgMul: [1.5, 1.75, 2, 2, 2.2],   // 第 4 個＝幽幽之境、第 5 個＝失序世界（12-15 原型）
  forge: {"halo":{"kind":"weapon","gear":12,"core":1,"grain":1,"sec":300},"mortar":{"kind":"weapon","gear":22,"core":2,"mush":1,"sec":600},"quake":{"kind":"weapon","gear":30,"core":3,"pepper":1,"sec":900},"wolf":{"kind":"mount","gear":35,"core":3,"frost":2,"sec":1200},"titan":{"kind":"mech","gear":60,"core":5,"crystal":2,"sec":1800}},
  weapons: {
    halo: { name:"星環迴力鏢", color:"#87ffe3", dmg:10, rate:1, speed:510, spread:0, count:1, size:9, range:276, price:0, desc:"去回各傷害一次，接住立刻再擲" },
    mortar: { name:"迫擊砲", color:"#ffac68", dmg:24, rate:0.95, speed:350, spread:0, count:1, size:8, range:470, price:0, desc:"越過掩體，在標記處爆炸" },
    quake: { name:"震地巨槌", color:"#ffc575", dmg:19, rate:0.82, speed:0, spread:0, count:1, size:15, range:125, melee:125, arc:6.28, price:0, desc:"震暈近敵，消除範圍內的敵彈" },
    modgun: { mod: true, price: 0, get name() { return ABYSS_MODW.name; }, get color() { return ABYSS_MODW.color; }, get dmg() { return ABYSS_MODW.dmg; }, get rate() { return ABYSS_MODW.rate; }, get speed() { return ABYSS_MODW.speed; }, get spread() { return ABYSS_MODW.spread; }, get count() { return ABYSS_MODW.count; }, get size() { return ABYSS_MODW.size; }, get range() { return ABYSS_MODW.range; },
      get pierce() { return ABYSS_MODW.pierce || 0; }, get chill() { return ABYSS_MODW.fx === "ice" ? 1.2 : 0; }, get ignite() { return ABYSS_MODW.fx === "fire"; }, get blast() { return ABYSS_MODW.fx === "blast" ? 55 : 0; }, get homing() { return ABYSS_MODW.fx === "homing" ? 3 : 0; } },
    pistol:  { name: "星火手槍", color: "#ffd25a", dmg: 4, rate: 3.2, speed: 520, spread: 0.04, count: 1, size: 5, range: 740, price: 0 },
    shotgun: { name: "碎星霰彈", color: "#ff8a5a", dmg: 3, rate: 1.3, speed: 470, spread: 0.42, count: 6, size: 4, range: 430, price: 18 },
    smg:     { name: "蜂群衝鋒槍", color: "#9dff6a", dmg: 2.2, rate: 9, speed: 560, spread: 0.16, count: 1, size: 4, range: 660, price: 20 },
    rail:    { name: "穿刺電磁槍", color: "#6ae0ff", dmg: 11, rate: 1.1, speed: 950, spread: 0, count: 1, size: 4, range: 1250, pierce: 99, price: 26 },
    rocket:  { name: "星爆火箭", color: "#ff5a7a", dmg: 9, rate: 0.9, speed: 330, spread: 0.02, count: 1, size: 8, range: 850, blast: 70, price: 26 },
    trident: { name: "三向光弩", color: "#c48aff", dmg: 4.5, rate: 2.2, speed: 600, spread: 0, fan: 0.28, count: 3, size: 5, range: 800, price: 22 },
    // 11-29: seven more (Soul-Knight-like archetypes, our own names/numbers)
    sword:   { name: "光劍", color: "#7affff", dmg: 9, rate: 2.4, melee: 96, arc: 1.7, speed: 0, spread: 0, count: 1, size: 0, range: 0, price: 24 },
    flamer:  { name: "烈焰噴槍", color: "#ff9a3a", dmg: 1.2, rate: 13, speed: 320, spread: 0.38, count: 1, size: 6, range: 270, ignite: true, price: 24 },
    gatling: { name: "轟鳴加特林", color: "#ffe066", dmg: 2.3, rate: 5, spinup: 2.4, speed: 620, spread: 0.13, count: 1, size: 4, range: 740, price: 28 },
    sniper:  { name: "鷹眼狙擊槍", color: "#e8f0ff", dmg: 26, rate: 0.7, speed: 1400, spread: 0, count: 1, size: 4, range: 1700, pierce: 3, price: 30 },
    thunder: { name: "雷霆法杖", color: "#a8b8ff", dmg: 5, rate: 2, speed: 720, spread: 0.05, count: 1, size: 6, range: 880, chain: 3, price: 28 },
    bouncer: { name: "彈彈球槍", color: "#ff7ad8", dmg: 3.6, rate: 3, speed: 430, spread: 0.12, count: 2, size: 6, range: 1350, bounceW: 4, price: 22 },
    frost:   { name: "寒冰法杖", color: "#9adfff", dmg: 4, rate: 2.6, speed: 500, spread: 0.05, count: 1, size: 7, range: 880, chill: 1.2, price: 24 },
    orb:     { name: "追跡星核", color: "#5affc8", dmg: 3.5, rate: 2.6, speed: 300, spread: 0.1, count: 1, size: 7, range: 980, homing: 3.2, price: 24 },
    // 12-07 主人選的：六響左輪。six＝每 n 發的最後一發是大子彈（傷害 ×dmg、子彈 ×size、爆炸半徑 blast）；角色頭上有 6 個小點顯示現在第幾發
    revolver: { name: "六響左輪", color: "#ffcf6a", dmg: 6, rate: 2.6, speed: 640, spread: 0.03, count: 1, size: 5, range: 760, six: { n: 6, dmg: 3, size: 1.8, blast: 60 }, price: 24 },
    // 11-29 owner: three new weapon types
    // laser: instant beam from the gun to the wall, hits every enemy on the line (width grows with the 聚能透鏡 relic)
    laser:    { name: "裂空激光", color: "#ff4ad8", dmg: 7, rate: 1.5, laser: true, width: 10, speed: 0, spread: 0, count: 1, size: 0, range: 1600, price: 28 },
    // shuriken: thrown, flies through walls, no hit damage; for dur s it zaps the zapN nearest enemies every zap s (through walls too)
    shuriken: { name: "電子手裡劍", color: "#5ad8ff", dmg: 6, rate: 0.9, shuriken: true, dur: 10, zap: 2, zapN: 2, zapR: 320, maxOut: 3, speed: 460, spread: 0, count: 1, size: 0, range: 0, price: 26 },
    // orbit staff: summons orbs that circle the player for dur s; they keep going after you switch to the other weapon
    // 12-02 主人：神器（紅字）。不會出現在商店和寶箱，只會在清房時極低機率掉落，或在大廳用結晶買下後開場帶進去（見 artifacts）
    portalgun: { name: "神器•傳送槍", artifact: true, portal: true, color: "#9a7aff", dmg: 0, rate: 2.2, speed: 560, spread: 0, count: 1, size: 7, range: 540, price: 0, desc: "子彈停下來的地方（飛到盡頭、打到敵人或牆）會開一個傳送門，場上最多兩個；怪物、你和隊友走進傳送門都會被送到另一個（怪物不會受傷）", note: "可以把敵人送走喔！" },   // 12-04
  jetpack: { name: "神器•反重力推進器", artifact: true, jump: 400, jumpH: 120, jumpDur: 0.7, color: "#5ad8ff", dmg: 0, rate: 0.75, speed: 0, spread: 0, count: 1, size: 0, range: 0, price: 0, desc: "按攻擊就往移動的方向高高跳起（沒在移動就往瞄準的方向），可以越過牆、障礙和怪物，跳在空中的時候不會被打到", note: "我跳出來了，我又跳進去了" },   // 12-04
    gravcannon: { name: "神器•引力干涉炮", artifact: true, bh: { life: 6, pull: 190, catch: 22, orbit: 14, force: 400, eat: 26, bulletR: 510, bulletTurn: 7 }, color: "#8a4aff", dmg: 0, rate: 0.35, speed: 420, spread: 0, count: 1, size: 8, range: 480, price: 0, desc: "射出黑洞彈，打到敵人或牆（或飛到盡頭）就開一個黑洞，持續 6 秒；把附近的怪物吸進去，很大範圍內怪物的子彈也會被吸進去吞掉，怪物會被困在裡面轉圈、不能攻擊（Boss 不受影響），場上最多一個黑洞", note: "轉轉回收中！" },   // 12-05 主人設計
  broom:    { name: "神器•掃帚", artifact: true, color: "#ff3a3a", dmg: 0, rate: 1.8, melee: 104, arc: 2.4, kb: 900, speed: 0, spread: 0, count: 1, size: 0, range: 0, price: 0, desc: "掃一下就把敵人擊飛到很遠的地方，但完全不會造成傷害", note: "可以把敵人肘飛喔！" },
    // 12-07 主人選的神器：違建槍。子彈停下來的那一格蓋一面臨時的牆（wall：life 幾秒後塌、hp 被敵人子彈打幾下會碎、max 場上最多幾面、warn 蓋好前的預警秒數）
    wallgun:  { name: "神器•違建槍", artifact: true, wall: { life: 8, hp: 10, max: 3, warn: 0.25 }, color: "#e88464", dmg: 0, rate: 1.4, speed: 520, spread: 0, count: 1, size: 7, range: 240, price: 0, desc: "子彈停下來的地方（飛到盡頭、打到敵人或牆）會蓋一面臨時的牆，擋住怪物和所有子彈（你自己的也會擋），8 秒後塌掉，場上最多 3 面（再蓋，最舊的那面會先塌）；對著自己蓋的牆再射一發會把它補強回全新", note: "沒有申請建照" },
    orbstaff: { name: "光球法杖", color: "#fff27a", dmg: 9, rate: 0.5, orbit: true, dur: 12, orbs: 2, orbR: 70, spin: 5, orbSize: 11, hitCd: 0.35, speed: 0, spread: 0, count: 1, size: 0, range: 0, price: 26 },
  },
  // 12-02 神器：price＝大廳買斷的結晶（伺服器 abyss_api.py ARTIFACTS 要同步），drop＝每清一間普通房掉落的機率
  artifacts: { broom: { price: 1000, drop: 0.004 }, portalgun: { price: 1000, drop: 0.004 }, jetpack: { price: 1000, drop: 0.004 }, gravcannon: { price: 1000, drop: 0.004 }, wallgun: { price: 1000, drop: 0.004 } },   // 12-07 違建槍   // 12-05 引力干涉炮   // 12-04 傳送槍、反重力推進器（伺服器 ARTIFACTS 同步）
  // 12-13 主人：三套大關盔甲（第一／二／三大關的王倒下時掉落，永久擁有）。每套頭盔／胸甲／褲子三件，大廳「盔甲架」每個部位各選一件（可以混搭），
  // 同一套穿 2 件、3 件有套裝加成。任何難度都能帶，每日挑戰不能穿（比技術）。floor＝哪一大關掉（伺服器 abyss_api.py ARMOR 要同步）。
  // （key 叫 gear，因為 armor 已經是護盾數值）drop：每大關第一次打倒王必掉一件還沒有的（first）；之後每次 chance 機率掉一件還沒有的；究極簡單只有 ultra 機率（主人：極低）。系統模式一間有好幾隻王，全倒才判定一次
  // n＝效果數值：moss（hp 生命、thorns 反傷倍率×傷害倍率、thornR 反傷範圍、spore 孢子半徑／減速秒數、heal 清房回血、still 站著幾秒長苔甲）
  //            frost（shield 護盾、trail 冰霜軌跡減速秒數、regen 護盾回復快幾成、burstR／burstT／burstCd 護盾破時冰爆半徑／冰凍秒數／冷卻）
  //            lava（crit 暴擊、low 血量幾成以下加傷、lowDmg 加傷、boom 擊殺爆炸機率／半徑／傷害倍率）
  gear: {
    drop: { first: 1, chance: 0.25, ultra: 0.02 },
    slots: { head: "頭盔", chest: "胸甲", legs: "褲子" },
    sets: {
      circuit:{floor:3,mode:"sys",name:"零域巡衛",col:"#60f7ee",dark:"#166083",theme:"系統限定",
        head:{name:"稜鏡頭盔",desc:"子彈追蹤 +2"},chest:{name:"晶格胸甲",desc:"護盾上限 +1"},legs:{name:"光路護腿",desc:"翻滾距離 +10%"},two:"射速 +10%",three:"護盾上限 +2"},
      night:{floor:3,mode:"doom",name:"終夜冥騎",col:"#dc9dff",dark:"#653990",theme:"終焉限定",
        head:{name:"殘月冠",desc:"暴擊率 +5%"},chest:{name:"夜幕甲",desc:"最大生命 +1"},legs:{name:"踏影靴",desc:"移動速度 +8%"},two:"傷害 +10%",three:"每局一次，致命傷保留一顆心"},
      moss: { floor: 1, name: "苔石守衛", col: "#8ad07a", dark: "#3e6a36", theme: "回血、反擊",
        head: { name: "苔石面罩", desc: "最大生命 +1" }, chest: { name: "荊棘胸甲", desc: "被怪物打中時，反彈傷害給身邊的敵人" }, legs: { name: "藤蔓護腿", desc: "翻滾結束時留下一團孢子，讓附近敵人變慢" },
        two: "每清完一間戰鬥房，回 1 顆心", three: "站著不動 1.5 秒長出一層苔甲，擋下一次傷害（每間房一次）" },
      frost: { floor: 2, name: "霜晶哨兵", col: "#9ae4ff", dark: "#3a6a8a", theme: "護盾、控場",
        head: { name: "霜晶頭冠", desc: "不會被冰凍，冰地也不會變慢" }, chest: { name: "冰殼胸甲", desc: "護盾上限 +1" }, legs: { name: "寒霜護腿", desc: "翻滾的路線會結霜，踩到的敵人變慢" },
        two: "護盾回復速度 +30%", three: "護盾被打破時冰爆，周圍敵人冰凍 1.5 秒（8 秒一次）" },
      lava: { floor: 3, name: "熔岩魔裔", col: "#ff9a4a", dark: "#8a3a1a", theme: "火力、高風險高報酬",
        head: { name: "炎角頭盔", desc: "暴擊率 +5%" }, chest: { name: "熔心胸甲", desc: "不怕岩漿地板，也不會被點燃" }, legs: { name: "焦土護腿", desc: "翻滾留下火焰軌跡，燒傷踩到的敵人" },
        two: "所有攻擊都會讓敵人燃燒", three: "血量一半以下時傷害 +25%；擊殺敵人有 15% 機率小爆炸" },
    },
    n: { moss: { hp: 1, thorns: 3, thornR: 80, spore: [90, 1.2], heal: 1, still: 1.5 },
         frost: { shield: 1, trail: 0.8, regen: 0.3, burstR: 170, burstT: 1.5, burstCd: 8 },
         lava: { crit: 0.05, low: 0.5, lowDmg: 0.25, boom: [0.15, 70, 2.5] },
         trail: { every: 0.04, life: 2.2, r: 20, max: 90 } },
  },
  // passive relics (pick 1 of 3 in treasure rooms; shop sells them too)
  relics: {
    // 12-01：同一種遺物的加成改成加法疊加（疊 n 個＝1＋每個×n），用 stack() 換算成「這一個多乘多少」
    power:   { name: "猛擊徽記", desc: "傷害 +25%（多個是相加：2 個 +50%、4 個 +100%）", icon: "✦", apply: (p) => { p.dmgMul *= DATA.stack(p, "power", 0.25); } },
    haste:   { name: "連射齒輪", desc: "射速 +20%（多個是相加）", icon: "⚙", apply: (p) => { p.rateMul *= DATA.stack(p, "haste", 0.2); } },
    // 11-30 owner: every relic must work on every weapon (laser / melee / shuriken / orbs each get their own version), and stack when picked again
    split:   { name: "分光稜鏡", desc: "每次多射 1 發（傷害略降，最多多 6 發）；激光多 1 道、光劍多斬 1 刀、光球多 1 顆、手裡劍多丟 1 把", icon: "◈", apply: (p) => { if (p.extraShots >= DATA.caps.split) { if (DATA.ultra) p.dmgMul *= DATA.caps.overflow; return; } p.extraShots += 1; p.dmgMul *= DATA.ultra ? 1 : 0.9; } },
    pierce:  { name: "貫穿之針", desc: "子彈多穿透 1 個敵人；激光多穿 1 面牆、光劍傷害 +15%、光球打得更快、手裡劍多電 1 個", icon: "➹", apply: (p) => { p.pierce += 1; } },
    bounce:  { name: "回彈彈簧", desc: "子彈碰牆反彈 2 次；激光碰牆折射 2 次、光劍和光球把敵彈彈回去、手裡劍電流多跳 1 個", icon: "↯", apply: (p) => { if (DATA.ultra && p.bounce >= DATA.caps.bounce) { p.dmgMul *= DATA.caps.overflow; return; } p.bounce += 2; } },
    seek:    { name: "尋蹤之眼", desc: "子彈微微追蹤敵人；激光和光劍自動偏向敵人、手裡劍飛向敵人、光球吸引敵人", icon: "◉", apply: (p) => { p.homing = DATA.ultra ? Math.min(DATA.caps.homing, p.homing + 1.4) : p.homing + 1.4; } },
    vamp:    { name: "血契戒指", desc: "擊殺時 12% 回 1 血（最多 50%）", icon: "♥", apply: (p) => { p.lifesteal = Math.min(DATA.caps.chance, p.lifesteal + 0.12); } },
    heart:   { name: "強韌心臟", desc: "最大生命 +2 並回滿", icon: "❤", apply: (p) => { p.maxHp += 2; p.hp = p.maxHp; } },
    shield:  { name: "護盾電池", desc: "護盾 +1（每格最多擋 3 點，擋不完的換下一格擋），回充更快", icon: "⬡", apply: (p) => { p.maxShield += 1; p.shieldDelay = Math.max(DATA.caps.shieldDelay ?? 0, p.shieldDelay * 0.8); } },
    boots:   { name: "疾風靴", desc: "移動速度 +15%", icon: "»", apply: (p) => { if (DATA.ultra && p.speed * 1.15 > 190 * DATA.caps.speed) { p.dmgMul *= DATA.caps.overflow; p.speed = Math.max(p.speed, 190 * DATA.caps.speed); return; } p.speed *= 1.15; } },
    crit:    { name: "幸運骰", desc: "15% 機率造成雙倍傷害（最多 50%）", icon: "⚅", apply: (p) => { if (DATA.ultra && p.crit + 0.15 > 1) { p.critMul = Math.min(6, (p.critMul ?? 2) + (p.crit + 0.15 - 1)); p.crit = 1; if (p.critMul >= 6) p.dmgMul *= DATA.caps.overflow; return; } p.crit = Math.min(DATA.caps.chance, p.crit + 0.15); } },
    burn:    { name: "餘燼核心", desc: "命中使敵人燃燒（不會造成傷害的神器碰到敵人也算）", icon: "♨", apply: (p) => { p.burn += 1; } },
    big:     { name: "巨彈模組", desc: "子彈和攻擊範圍 +50%（最多 +100%）、傷害 +10%（激光變粗、光劍範圍、光球、手裡劍電擊距離、爆炸都算）", icon: "●", apply: (p) => { p.sizeMul = Math.min(DATA.caps.range, p.sizeMul + 0.5); p.dmgMul *= DATA.stack(p, "big", 0.1); } },
    magnet:  { name: "金幣磁鐵", desc: "戰鬥中也會自動吸金幣（平常清完房間才吸），金幣掉落 +30%（多個是相加）", icon: "⊕", apply: (p) => { p.magnet = true; p.coinMul *= DATA.stack(p, "magnet", 0.3); } },
    // 11-29: stage relics (not in the normal relic deck; drop on their own stage, see game.js stageRelic)
    frostheart: { name: "寒霜之心", desc: "免疫冰霜地板與冰凍減速；命中時短暫冰凍敵人（不會造成傷害的神器碰到敵人也算）", icon: "❄", stage: 2, apply: (p) => { p.frostImmune = true; p.freezeHit = (p.freezeHit || 0) + 1; } },
    lavaheart:  { name: "熔心護符", desc: "免疫岩漿灼燒；命中點燃敵人，灼燒傷害 ×2", icon: "♨", stage: 3, apply: (p) => { p.lavaImmune = true; p.burn = Math.max(p.burn, 1); p.burnMul = (p.burnMul ?? 1) * 2; } },
    // 11-29 laser talent: only offered while the player carries 裂空激光 (needW)
    beam:    { name: "聚能透鏡", desc: "激光光束加粗 ×2（最多 ×2）、激光傷害 +20%", icon: "▮", needW: "laser", apply: (p) => { p.beamMul = Math.min(DATA.caps.range, (p.beamMul ?? 1) * 2); p.beamDmg = (p.beamDmg ?? 1) * 1.2; } },
    // 11-29 melee talents: only offered while the player carries a melee weapon (needMelee)
    reach:   { name: "斬域擴展", desc: "近戰武器攻擊範圍與斬彈範圍 +50%（最多 +100%）", icon: "◠", needMelee: true, apply: (p) => { p.meleeMul = Math.min(DATA.caps.range, (p.meleeMul ?? 1) * 1.5); } },
    mirror:  { name: "鏡面劍刃", desc: "近戰斬到的敵方子彈會反彈回去打敵人", icon: "⟲", needMelee: true, apply: (p) => { p.reflectCut = (p.reflectCut || 0) + 1; } },
    // rollCd floor 0.5: below that you could chain rolls (i-frames) forever
    // 12-01 藍量模式專用（mana:true＝一般模式不會出現；unique:true＝只能拿一次、極低機率、不算在「全部拿過一輪」裡）
    manamag: { name: "魔力磁石", desc: "（藍量模式）MP 掉落率 +6%（最多 +30%）", icon: "💧", mana: true, apply: (p) => { p.mpDrop = Math.min(DATA.mana.magnetMax, (p.mpDrop || 0) + 0.06); } },
    siphon:  { name: "魔力虹吸", desc: "（藍量模式・稀有，只能拿一次）擊殺時 15% 回 1 MP", icon: "🌀", mana: true, unique: true, apply: (p) => { p.siphon = 0.15; } },
    thrift:  { name: "節能核心", desc: "（藍量模式・稀有，只能拿一次）每次攻擊 15% 不消耗 MP", icon: "🔋", mana: true, unique: true, apply: (p) => { p.thrift = 0.15; } },
    roll:    { name: "幻影披風", desc: "翻滾冷卻 -40%，翻滾後 1 秒傷害 +50%", icon: "☾", apply: (p) => { p.rollCd = Math.max(0.5, p.rollCd * 0.6); p.rollBuff = (p.rollBuff || 0) + 1; } },
    // 12-07 主人設計的兩個遺物（數值在下面的 orbit／fork）。orbit 會整個改變打法，所以 noGift＝開局隨機送的遺物不會送它，只會出現在自己選／自己買的地方
    orbit:   { name: "環星儀", desc: "射出的子彈改成繞著你轉圈；光劍變成 360° 迴旋斬（照樣能斬子彈）、激光繞身掃一圈、手裡劍跟著你轉、光球多 1 顆。多個：轉更久、傷害 +10%（相加）", icon: "🪐", noGift: true, apply: (p) => { p.orbit = (p.orbit || 0) + 1; if (p.orbit > 1) p.dmgMul *= (1 + 0.1 * (p.orbit - 1)) / (1 + 0.1 * (p.orbit - 2)); } },
    fork:    { name: "裂變晶核", desc: "攻擊打中敵人時 5% 機率分裂成 2 發，自動飛向附近的敵人（多個是相加，最多 50%）", icon: "🔀", apply: (p) => { p.fork = Math.min(DATA.caps.chance, (p.fork || 0) + DATA.fork.per); } },
    // 12-07 主人選的五個（數值在下面的 amp；傷害加成都在 06c_damage.js 的 hitAmp 一起算，所有武器都吃得到）
    scope:     { name: "遠視鏡", desc: "敵人離你越遠，你對牠的傷害越高（最遠 +40%，多個是相加）", icon: "🔭", apply: (p) => { p.scope = (p.scope || 0) + 1; } },
    knuckle:   { name: "貼臉拳套", desc: "敵人離你越近，你對牠的傷害越高（貼著打 +40%，多個是相加）", icon: "🥊", apply: (p) => { p.knuckle = (p.knuckle || 0) + 1; } },
    overheal:  { name: "溢血護盾", desc: "滿血時吃到的補血會變成額外的護盾（最多多 2 格，用掉不會自己補回來；多個是相加）", icon: "💟", apply: (p) => { p.overheal = (p.overheal || 0) + 1; } },
    piggy:     { name: "存錢筒", desc: "身上每有 20 金幣，傷害 +3%（最多 +30%，多個是相加）；錢花掉加成就變少", icon: "🐷", apply: (p) => { p.piggy = (p.piggy || 0) + 1; } },
    laststand: { name: "背水一戰", desc: "血量剩 2 顆心以下（血量上限很高時是剩不到四分之一）時，傷害 +50%、射速 +20%（多個是相加）", icon: "💢", apply: (p) => { p.laststand = (p.laststand || 0) + 1; } },
    // 12-17 主人：玩法多樣性第一批（plans/variety_plan_20261217.md）。數值在下面的 amp2；傷害加成一樣在 06c hitAmp
    metro:   { name: "節拍器", desc: "連續命中、沒被打到，每次命中傷害 +2%（最多 +40%）；被打到就歸零（多個是相加）", icon: "🎵", apply: (p) => { p.metro = (p.metro || 0) + 1; } },
    opener:  { name: "開場重擊", desc: "對血量還有 90% 以上的敵人，傷害 +60%（多個是相加）", icon: "🔨", apply: (p) => { p.opener = (p.opener || 0) + 1; } },
    steady:  { name: "站樁準星", desc: "站著不動 0.6 秒後傷害 +30%（可以邊站邊打），一移動就沒了（多個是相加）", icon: "📍", apply: (p) => { p.steady = (p.steady || 0) + 1; } },
    blank:   { name: "空包彈", desc: "每間房第一次被打到時，清掉畫面上所有敵人子彈、把身邊的怪震開（多個＝每間房多觸發一次）", icon: "💨", apply: (p) => { p.blank = (p.blank || 0) + 1; } },
    chain:   { name: "殉爆火藥", desc: "打倒敵人時牠會小爆炸，傷到旁邊的怪（多個：爆炸傷害相加）", icon: "🧨", apply: (p) => { p.chainX = (p.chainX || 0) + 1; } },
    // rare＝主人 12-17：「可以做，但取得難度要大幅增加」→ 只能拿一次、不會開局送、牌堆權重低、每次抽還要再過一道機率（DATA.amp2.soul.gate）
    mark: {name:"獵物標記",desc:"首擊標記目標，全隊對其傷害 +25%，擊殺後轉移至最近的敵人",icon:"🎯",noGift:true,apply:p=>{p.hunter=true;}},
    graze: {name:"擦彈充能",desc:"擦過敵彈，下次攻擊傷害 +50%，最多三層",icon:"✦",noGift:true,apply:p=>{p.grazer=true;}},
    reclaim: {name:"彈幕回收",desc:"翻滾穿過敵彈，將它化為追蹤彈",icon:"♻",noGift:true,apply:p=>{p.recycle=true;}},
    soul:    { name: "獵魂瓶", desc: "（稀有，只能拿一次）每打倒 1 隻敵人，這一局傷害永久 +0.5%（最多 +50%）", icon: "🏺", rare: true, noGift: true, w: 0.5, apply: (p) => { p.soul = 1; } },
  },
  // 12-17 主人：遺物組合技。need 裡每一格是「要有這個遺物」（陣列＝其中一個就行）；湊齊就跳橫幅、永久生效到這局結束。效果寫在 src 各處（用 hasSyn(p, id) 判斷），只改數值的在 apply
  synergies: {
    icefire: { name: "冰火反應", need: [["burn", "lavaheart"], "frostheart"], icon: "🌋", desc: "燃燒中的敵人被冰凍時，會炸開傷到旁邊的怪" },
    allrange:{ name: "全距離", need: ["scope", "knuckle"], icon: "🎯", desc: "不管離敵人多遠，傷害至少 +20%" },
    ricochet:{ name: "彈跳穿刺", need: ["bounce", "pierce"], icon: "🔁", desc: "子彈碰牆反彈之後，傷害 +30%" },
    swarm:   { name: "蜂群", need: ["split", "seek"], icon: "🐝", desc: "子彈追蹤更強，傷害 +10%", apply: (p) => { p.homing += 1.5; p.dmgMul *= 1.1; } },
    lifeline:{ name: "生命共鳴", need: ["vamp", "heart"], icon: "💞", desc: "擊殺回血機率再 +10%（可以超過上限）", apply: (p) => { p.lifesteal += 0.1; } },
    fortune: { name: "財神", need: ["piggy", "magnet"], icon: "💰", desc: "存錢筒的加成上限從 +30% 變成 +45%" },
    phantom: { name: "疾影", need: ["roll", "boots"], icon: "👣", desc: "翻滾結束後，再多 0.3 秒不會被打到" },
    nofall:  { name: "破釜沉舟", need: ["laststand", "overheal"], icon: "🔥", desc: "殘血時，護盾回充速度變兩倍" },
  },
  enemies: {
    slime:   { name: "泥沼史萊姆", hp: 12, speed: 70, r: 14, color: "#6cd46c", ai: "chase", touch: 1, coins: 1, splitInto: "slimelet" },
    slimelet:{ name: "小史萊姆", hp: 5, speed: 105, r: 9, color: "#9be89b", ai: "chase", touch: 1, coins: 0 },
    archer:  { name: "骨弓手", hp: 10, speed: 60, r: 13, color: "#e8e0c8", ai: "kite", touch: 1, coins: 1, shot: { rate: 0.8, speed: 230, dmg: 1, count: 1 } },
    charger: { name: "角衝獸", hp: 22, speed: 55, r: 17, color: "#d4884a", ai: "charge", touch: 2, coins: 2 },
    turret:  { name: "符文砲台", hp: 26, speed: 0, r: 16, color: "#8a8ad4", ai: "turret", touch: 1, coins: 2, shot: { rate: 0.45, speed: 170, dmg: 1, count: 8, ring: true } },
    // 11-29: stage-specific monsters
    sporecap:  { name: "孢子菇", hp: 18, speed: 0, r: 15, color: "#c87ad4", ai: "turret", touch: 1, coins: 1, shot: { rate: 0.55, speed: 120, count: 3, spread: 0.55, size: 9, seed: "sprout", seedP: 0.35 } },   // 11-30 孢子落地 35% 長出芽苗怪
    // 11-30 苔癬關新怪：芽苗怪（孢子長出來的小植物）、纏藤怪（纏住玩家，翻滾＋攻擊掙脫；參數在 DATA.ai.vine）
    sprout:    { name: "芽苗怪", hp: 4, speed: 95, r: 9, color: "#7ad45a", ai: "chase", touch: 1, coins: 0 },
    vine:      { name: "纏藤怪", hp: 24, speed: 80, r: 14, color: "#3f9a3a", ai: "vine", touch: 0, coins: 2 },
    // 11-30 延遲圓形炸彈：lob＝每 every 秒朝玩家腳下丟一顆，delay 秒後在半徑 r 內爆炸、扣 dmg、灼燒 burn 秒（翻滾可滅火）
    grenadier: { name: "火藥地精", hp: 14, speed: 62, r: 12, color: "#c8a05a", ai: "kite", touch: 1, coins: 2, aiCfg: { near: 200, far: 330 }, shot: { rate: 0.25, speed: 160, count: 1 }, lob: { every: 3.2, delay: 1.3, r: 58, dmg: 1, burn: 3, range: 460 } },
    mosscore:  { name: "苔核", hp: 14, speed: 0, r: 13, color: "#9adf5a", ai: "core", touch: 0, coins: 0 },   // 12-07 一王種出來的：不會攻擊，活著就幫王回血，10 秒自己枯掉
    icebat:    { name: "冰晶蝙蝠", hp: 7, speed: 150, r: 10, color: "#9adfff", ai: "swoop", touch: 1, coins: 1, ghost: true },
    frostgolem:{ name: "霜岩魔", hp: 42, speed: 42, r: 20, color: "#7ab0d4", ai: "chase", touch: 2, coins: 3, shot: { rate: 0.45, speed: 190, count: 5, spread: 0.8, slow: 1, freeze: 0.7 } },   // 11-30 freeze＝打中冰凍幾秒（不能移動、不能翻滾）
    icemage:   { name: "霜術士", hp: 14, speed: 70, r: 13, color: "#cfe8ff", ai: "blink", touch: 1, coins: 2, shot: { rate: 0.7, speed: 220, count: 1, size: 9, slow: 1, freeze: 1.1 } },
    magmaslime:{ name: "熔岩史萊姆", hp: 16, speed: 72, r: 15, color: "#ff7a3a", ai: "chase", touch: 1, coins: 1, splitInto: "magmalet", fireproof: true },
    magmalet:  { name: "小熔岩史萊姆", hp: 6, speed: 110, r: 9, color: "#ffb05a", ai: "chase", touch: 1, coins: 0, fireproof: true },
    salamander:{ name: "火蜥蜴", hp: 24, speed: 62, r: 16, color: "#ff5a3a", ai: "charge", touch: 2, coins: 2, fireproof: true },
    cultist:   { name: "熔岩祭司", hp: 18, speed: 55, r: 13, color: "#d44a6a", ai: "kite", touch: 1, coins: 2, shot: { rate: 0.5, speed: 170, count: 5, spread: 1.0 }, lob: { every: 4.5, delay: 1.2, r: 64, dmg: 1, burn: 4, range: 480 } },
    firewisp:  { name: "火焰游魂", hp: 10, speed: 100, r: 12, color: "#ffb04a", ai: "wisp", touch: 1, coins: 1, ghost: true, fireproof: true },
    // 11-29 support monsters (one may join a wave; kill them first)
    priest:    { name: "治療祭司", hp: 16, speed: 55, r: 13, color: "#7affa8", ai: "kite", touch: 1, coins: 2, support: "heal", shot: { rate: 0.35, speed: 160, count: 1 } },
    hornblower:{ name: "號角兵", hp: 18, speed: 60, r: 14, color: "#ffb84a", ai: "kite", touch: 1, coins: 2, support: "horn", shot: { rate: 0.35, speed: 160, count: 1 } },
    sentinel:  { name: "哨兵之眼", hp: 22, speed: 30, r: 14, color: "#d8a8ff", ai: "kite", touch: 1, coins: 2, support: "alarm", shot: { rate: 0.4, speed: 200, count: 1 } },
    // 11-30 資料驅動：fireproof＝不怕岩漿地板；aiCfg 可以蓋掉下面 DATA.ai 的個別數字（例：{ near: 120 }）
    bomber:  { name: "爆裂甲蟲", hp: 8, speed: 125, r: 12, color: "#ff6a4a", ai: "bomber", touch: 0, coins: 1, blast: 60, fireproof: true },
  },
  // 11-30 資料驅動：每種 AI 的預設參數（距離單位＝像素，時間＝秒）。chase／turret 沒有參數。
  ai: {
    core:   {},                                                               // 12-07 苔核：不動不攻擊，活著就幫王回血（數值在 boss1.cores）
    wisp:   { wobble: 0.9, wobbleHz: 3 },                                   // 蛇行幅度（弧度）、頻率
    kite:   { near: 170, far: 260, strafe: 0.6, aim: 0.45, jitter: 0.5 },  // 太近就退、太遠就靠近、側移比例、瞄準時間、射擊間隔亂數
    charge: { range: 320, approach: 0.6, wind: 0.6, dash: 0.55, dashSpeed: 420, stun: 0.7, rest: 1.2, recover: 1 },
    swoop:  { orbit: 130, diveMul: 2.4, dive: 0.5, rest: 1.6 },            // 繞圈距離、俯衝速度倍數、俯衝時間、休息時間
    blink:  { near: 200, far: 300, minD: 150, maxD: 320, extra: 0.8 },     // 瞬移落點離玩家 minD～maxD
    bomber: { trigger: 46, fuse: 0.5, dmg: 10 },
    // 纏藤怪：碰到就纏住（reach＝多近算碰到），每 tick 秒扣 dmg；玩家要「翻滾 rolls 次＋打中它 hits 次」才掙脫；最多纏 maxT 秒；
    // 掙脫後掉在地上 fall 秒不能動，cd 秒內不會再纏
    // 11-30 改成掙扎值：每次翻滾 +rollPow、每次射擊／被打中 +hitPow、推搖桿（任何方向）每秒 +wigglePow，滿 100 掙脫
    vine:   { reach: 4, tick: 1.2, dmg: 1, rollPow: 45, hitPow: 20, wigglePow: 30, maxT: 6, fall: 1.2, cd: 2.5 },                            // 多近開始引爆、引信秒數、爆炸傷害（範圍看 blast）
  },
  // 11-30 支援怪（敵人表裡有 support 欄位的才會被抽到）
  support: {
    heal:  { every: 4, radius: 150, heal: 0.25, shield: 0.15 },   // 每 4 秒，150 內友軍回 25% 血＋15% 護盾
    horn:  { every: 6.5, dur: 4 },                                 // 全場加速 4 秒
    alarm: { every: 8, count: 2, cap: 13 },                        // 看得到你就叫 2 隻增援，場上超過 13 隻不叫
  },
  // elite affixes (weight, min floor, incompatible list, stat mods) - same shape as abyssal-walker's elite_affixes.json
  elites: {
    swift:   { name: "迅捷", weight: 12, minFloor: 1, incompatible: [], mods: { speed: 1.4 } },
    armored: { name: "重甲", weight: 11, minFloor: 1, incompatible: [], mods: { hp: 1.8 } },
    splitter:{ name: "裂彈", weight: 8, minFloor: 2, incompatible: [], mods: { deathBurst: 8 } },
    regen:   { name: "再生", weight: 7, minFloor: 2, incompatible: [], mods: { regen: 2 } },
    // 11-29 harder elites
    reflect: { name: "反射", weight: 9, minFloor: 1, incompatible: [], mods: { reflect: 0.3 } },
    berserk: { name: "狂暴", weight: 9, minFloor: 1, incompatible: [], mods: { berserk: 1 } },
    shielded:{ name: "護盾", weight: 8, minFloor: 1, incompatible: [], mods: { shield: 0.5 } },
    curse:   { name: "詛咒", weight: 7, minFloor: 2, incompatible: [], mods: { curse: 1 } },
    blinker: { name: "閃現", weight: 6, minFloor: 2, incompatible: [], mods: { blink: 1 } },
    giant:   { name: "巨大", weight: 6, minFloor: 1, incompatible: ["swift"], mods: { hp: 2.2, r: 1.5, speed: 0.8 } },
    // 12-17 主人：玩法多樣性第一批，新精英詞綴 4 種（數值在 DATA.amp2.elite）
    twin:    { name: "分身", weight: 7, minFloor: 1, incompatible: ["splitter"], mods: { twin: 1 } },
    ember:   { name: "火痕", weight: 6, minFloor: 2, incompatible: [], mods: { ember: 1 } },
    storm:   { name: "磁暴", weight: 6, minFloor: 2, incompatible: ["blinker"], mods: { storm: 1 } },
    guard:   { name: "守護", weight: 7, minFloor: 1, incompatible: [], mods: { guard: 1 } },
  },
  bosses: {
    // 12-07 主人：一、二關的王不要跟三關一樣有全場轟炸，招式要有差異 → 一王＝藤蔓與孢子（藤蔓鞭、種苔核回血、大招拉扯），二王＝冰牆切場地（全場結冰、冰牆、反彈冰球、大招冰封）；
    // ult＝血量剩三成以下多出來的大招（沒寫就是 nuke 全場轟炸）；衝撞、螺旋、召喚小怪留給三王
    1: { name: "苔石巨像", hp: 280, r: 36, color: "#7ab87a", summon: ["slime", "slime", "sporecap"], patterns: ["slam", "spore", "vine", "cores"], ult: "pull", desc: "震地衝擊波、孢子雲、藤蔓鞭、種苔核回血" },
    2: { name: "冰霜女王", hp: 400, r: 30, color: "#bfefff", freeze: 0.9, summon: ["icebat", "icebat", "icemage"], patterns: ["shards", "glaze", "icewall", "bounce", "blink"], ult: "icetomb", desc: "冰錐扇射、全場結冰、冰牆、反彈冰球" },
    // 11-30 幽幽之王（原本的游魂）：第三關打完花 5 結晶挑戰；rotate＝輪流用 1～3 號王的招式（patterns 只是列出來給圖鑑看）
    // 12-15 失序世界的王（原型）：proj＝高維投影，04x_anomaly projSetup 會再分出投影、共用血量
    5: { name: "不存在之物", hp: 1500, r: 30, color: "#dfe6ff", proj: true, summon: ["firewisp", "icebat"], patterns: ["ring", "spiral", "shards", "bounce", "rain", "blink"], desc: "高維生命在這個世界的投影：三個身影共用一條命，只有一個是真的" },
    4: { name: "幽幽之王", hp: 900, r: 34, color: "#b8a8ff", rotate: true, summon: ["firewisp", "icebat", "sprout"], patterns: ["slam", "spore", "vine", "cores", "shards", "glaze", "icewall", "bounce", "blink", "rain", "lavafloor"], desc: "輪流模仿三個王的招式、吸收你的天賦、會奪走武器" },
    3: { name: "熔岩魔神", hp: 560, r: 38, color: "#ff5a2a", summon: ["firewisp", "magmaslime", "firewisp"], patterns: ["rain", "lavafloor", "spiral", "charge", "summon"], desc: "隕石雨、熔岩地裂、火焰螺旋" },
  },
  // 11-30 Boss 共用：每招持續秒數、招與招之間的休息、血量到幾成換階段、各階段招式加速倍數、換階段時的彈幕數
  bossPatterns: { ring: 1.2, spiral: 2.4, charge: 1.8, rain: 1.6, summon: 1, slam: 1.6, spore: 1.2, shards: 1.4, frostfield: 1.4, blink: 1.0, lavafloor: 1.6, nuke: 2.6, beam: 1.6, vine: 2.1, cores: 1.2, pull: 3.6, glaze: 1.2, icewall: 1.4, bounce: 1.5, icetomb: 6.4 },
  // 12-07 一王 苔石巨像：藤蔓鞭（len 長度、w 半寬、warn 鎖定後多久抽下去、yank 抽中往王身上拖幾像素；每階段多抽一下）、
  // 苔核（n 顆、每顆每秒回王最大血量的 heal 倍、活 life 秒就枯掉）、大招拉扯（pow 每秒把人拖幾像素〔玩家跑速 190〕、每 ring 秒放一圈 ringN 顆慢孢子）
  boss1: { vine: { len: 430, w: 15, warn: 0.5, yank: 70 }, cores: { n: 3, heal: 0.004, life: 10 }, pull: { pow: 105, ring: 0.9, ringN: 10, ringSpeed: 75 } },
  // 12-07 二王 冰霜女王：冰牆（len 格、每格 hp〔玩家子彈才打得碎，爆炸直接碎〕、立 life 秒自己融、warn 預警秒數、max 全場最多幾格）、
  // 全場結冰（warn 秒後結冰 life 秒，留 islands 塊半徑 islandR 格的沒結冰區）、反彈冰球（每階段 n 顆、反彈 bounces 次）、
  // 大招冰封（warn 秒後只剩房間中央 kx×ky 格的橢圓沒結冰，外面站著會凍傷，持續 life 秒）
  boss2: { wall: { len: 6, hp: 14, life: 9, warn: 0.8, max: 18 }, glaze: { warn: 0.9, life: 3.5, islands: 3, islandR: 1.6 }, bounce: { n: [2, 3, 4], speed: 190, r: 12, bounces: 3, life: 6 }, tomb: { warn: 1.3, life: 4.4, kx: 4.2, ky: 3 } },
  bossRules: { rest: 1.4, phaseAt: [0.66, 0.33], rage: [1, 1.25, 1.5], phaseInv: 1.2, phaseRing: 24, summonCap: 7 },
  // 11-30 幽幽之王：cost＝挑戰花的本局結晶；steal／retake＝奪武器／奪回機率；天賦照玩家當下的層數全部吸收（主人 11-30 定，不設上限）；
  // rotateEvery＝幾招換模仿下一個王；reward＝打倒後額外結晶（乘本局倍率）；bulletCap＝場上子彈超過這個數就不再放（防卡）
  // 12-15 失序世界（原型）：打倒幽幽之王後可以進去，6 間直線房，每間一種異常法則，最後一間法則輪流崩潰。程式在 src/04x_anomaly.js。
  // time：藍區 slow／紅區 fast（敵人、子彈），玩家吃比較溫和的 pSlow／pFast；fold：裂縫 r 半徑、cd 同一個東西再穿的冷卻、每 moveEvery 秒換位置、子彈最多穿 maxPass 次；
  // echo：殘影延遲 delay 秒、子彈傷害 ×dmg；core：法則每 rotate 秒換一次、提前 warn 秒預告；reward＝通關最後一間的結晶（×本局倍率）
  rift: {
    rooms: [
      { id: "gate", rules: [], title: "裂隙入口", tip: "這裡的法則會一間一間壞掉。往右走" },
      { id: "wrap", rules: ["wrap"], title: "無限迴廊", tip: "上下邊界接在一起：從上面出去會從下面出來，子彈和怪物也一樣" },
      { id: "fold", rules: ["fold"], title: "空間摺痕", tip: "走進裂縫會從另一道出來；子彈穿過去會轉彎。裂縫會換位置" },
      { id: "time", rules: ["time"], title: "時間流速", tip: "藍色區域時間變慢、紅色區域變快——怪物和子彈也一樣" },
      { id: "echo", rules: ["echo"], title: "時間殘影", tip: "你 2.5 秒前的身影會重演你的動作，一起開火" },
      { id: "stasis", rules: ["stasis"], title: "時間凝滯", tip: "白色圓圈裡時間會停住：子彈、怪物都會定在半空，圈子一閃就全部繼續動。把子彈先射進去囤著！" },
      { id: "grav", rules: ["grav"], title: "重力異常", tip: "紫色的奇點把子彈和怪物吸過去，白色的推開——子彈會沿著曲線飛" },
      { id: "core", rules: ["wrap", "time"], title: "法則崩潰", tip: "撐過 3 波。法則會輪流崩潰，注意畫面上的預告", waves: 3, rotate: 12, warn: 2.5 },
      { id: "boss", rules: [], title: "不存在之物", tip: "三個投影共用一條命：發亮的才是真身，打投影只有三分之一效果。真身會換！" },
    ],
    cycle: [["wrap", "time"], ["fold", "echo"], ["stasis", "grav"], ["wrap", "fold"], ["time", "echo"], ["grav", "wrap"], ["stasis", "fold"]],
    time: { slow: 0.35, fast: 1.7, pSlow: 0.72, pFast: 1.25, n: 3, r: [70, 110], drift: 22 },
    fold: { pairs: 2, r: 22, cd: 0.7, moveEvery: 9, maxPass: 3 },
    echo: { delay: 2.5, dmg: 0.5, speed: 520, range: 440, size: 5 },
    // 凝滯場：n 個、半徑 r，停 hold 秒、放 free 秒輪流；玩家在裡面只慢到 pK；每個場最多凍住 cap 顆子彈（超過的照常飛）
    stasis: { n: 2, r: [80, 100], hold: 4, free: 1.6, pK: 0.55, cap: 70 },
    // 重力：wells 個奇點（輪流吸／推），range 內有效，bullet＝子彈加速度、mob＝怪物每秒被拉的距離、player＝玩家（很小）；每 moveEvery 秒換位置
    grav: { wells: 2, range: 260, bullet: 900, mob: 55, player: 18, moveEvery: 11 },
    // Boss「不存在之物」：n 個投影共用血量，真身每 swap 秒換一個；打投影傷害 ×fake；血量到 phaseAt 以下房間法則改成 phaseRules
    proj: { n: 3, swap: 5, fake: 0.35, phaseAt: [0.66, 0.33], phaseRules: [["wrap"], ["wrap", "time"]], patterns: [["ring", "spiral", "blink"], ["shards", "bounce", "blink"], ["rain", "ring", "blink"]] },
    reward: 15,
  },
  ghost: { cost: 5, steal: 0.15, retake: 0.15, rotateEvery: 3, reward: 10, bulletCap: 320,
  // 12-09 主人：幽幽之王也吃得到環星儀（它的子彈繞著它轉）：半徑＝彈速×rK（夾在 rMin～rMax）、轉速＝彈速÷半徑（夾在 wMin～wMax）、壽命 ×(life＋lifePer×個數)。
  // 遠視鏡／貼臉拳套／背水一戰直接用 amp 的數值（背水一戰看它的血量 ≤ 上限×pct）
  orbit: { rK: 0.75, rMin: 80, rMax: 240, wMin: 1, wMax: 2.6, life: 1.2, lifePer: 0.3 } },
  // 12-01 主人：天賦上限。chance＝機率類最多（暴擊、擊殺回血）；range＝攻擊範圍倍率最多（巨彈、斬域、聚能透鏡寬度）
  capsBase: { chance: 0.5, range: 2, split: 6 },   // split＝分光稜鏡最多多幾發；一般模式用這組（DATA.caps 依模式自動換）
  // 12-03 究極簡單的上限（DATA.setMode 會換掉 caps）：bounce／speed／homing 只在究極簡單檢查；超過畫面上限的部分轉成傷害 overflow 倍
  capsUltra: { chance: 1, range: 3, split: 12, bounce: 8, speed: 2.2, homing: 7, shieldDelay: 0.3, overflow: 1.08 },
  get ultra() { return ABYSS_MODE.ultra; },
  get caps() { return ABYSS_MODE.ultra ? this.capsUltra : this.capsBase; },
  setMode(diff) { ABYSS_MODE.ultra = !!DATA.difficulty[diff]?.ultra; },
  // 12-01 加法疊加：玩家已經有 n 個 id（含這一個），回傳這一個要再乘的倍率，使總加成＝1＋per×n
  // 12-03 究極簡單：複利疊加（每一個都再乘 1＋per）
  stack: (p, id, per) => { if (DATA.ultra) return 1 + per; const n = p.relics.filter((k) => k === id).length; return (1 + per * n) / (1 + per * (n - 1)); },
  // 12-03 主人：每日深淵狀態（學星露谷的每日運勢）。依台灣日期固定抽一個，全服一樣；效果都很小（結晶最多 +15%）。
  // crystals／hp 乘在這局，elite 加菁英機率，heal 乘補血掉落，dmg／speed／coin 乘在每個玩家身上
  dailyStates: [
    { id: "tide", name: "結晶潮汐", desc: "結晶 +10%", crystals: 1.1 },
    { id: "gold", name: "金幣雨", desc: "金幣掉落 +30%", coin: 1.3 },
    { id: "elite", name: "菁英出沒", desc: "菁英怪 +10%，結晶 +5%", elite: 0.1, crystals: 1.05 },
    { id: "power", name: "火力日", desc: "傷害 +10%", dmg: 1.1 },
    { id: "swift", name: "疾風日", desc: "移動速度 +10%", speed: 1.1 },
    { id: "spring", name: "生命之泉", desc: "補血掉落 +50%", heal: 1.5 },
    { id: "frenzy", name: "狂暴深淵", desc: "怪物血量 +15%，結晶 +15%", hp: 1.15, crystals: 1.15 },
  ],
  // 12-07 主人：流浪商人（不做每日簽到，改成「每天換貨」）。大廳廣場的商人每天（台灣日期）帶三樣：一把開局武器＋兩個指定遺物，
  // 花結晶買，下一局開局帶上、只用一次（每日挑戰、模組測試、連線當隊友不會用掉）。每樣每天只能買一次；包包最多放 bagMax 樣、武器最多一把。
  // 三條清單照日期輪：第 i 條今天賣 ids[(N + floor(N / 第 0 條長度) * i) % 長度]，N＝台灣日期的天數（程式 04_run merchStock）。
  // 價格是結晶。伺服器 server/abyss_api.py 的 MERCHANT 要一模一樣（node tools/check_data.js 會比對）。
  // 12-07 遺物「環星儀」：子彈繞身的半徑＝射程×rK（夾在 rMin～rMax）、轉速＝彈速÷半徑（夾在 wMin～wMax，弧度／秒）、壽命 ×(life＋lifePer×個數)；
  // spin＝近戰迴旋斬／激光掃一圈要幾秒；beamLen＝激光繞身掃的長度；shurR＝手裡劍繞身的半徑
  orbit: { rK: 0.13, rMin: 56, rMax: 150, wMin: 3.2, wMax: 8.5, life: 1.2, lifePer: 0.3, spin: 0.32, beamLen: 190, shurR: 84 },
  // 12-07 遺物「裂變晶核」：per＝每個加多少機率、n＝分裂成幾發、dmg＝每發是原本那一下的幾倍、reach＝找附近敵人的距離；分裂出來的不會再分裂
  // homing＝飛向別的敵人時的轉彎速度；backHoming＝附近沒有別的敵人、要繞回來打同一隻時的轉彎速度（要夠大，不然會繞著怪轉圈打不到）
  // 12-07 主人選的五個遺物的數值。scope／knuckle：用「敵人離玩家多遠」算（from 以內沒加成、full 以外加滿；near 以內加滿、far 以外沒加成）；
  // piggy：每 per 金幣 +dmg、最多 +cap；laststand：血量 ≤ max(hp, 上限×pct) 時傷害 +dmg、射速 +rate；overheal：每個最多多 cap 格護盾
  amp: { scope: { from: 150, full: 420, max: 0.4 }, knuckle: { near: 70, far: 230, max: 0.4 }, piggy: { per: 20, dmg: 0.03, cap: 0.3 }, laststand: { hp: 2, pct: 0.25, dmg: 0.5, rate: 0.2 }, overheal: { cap: 2 } },
  // 12-17 玩法多樣性第一批：metro 每次命中 +per、最多 cap；opener 血量 ≥hp 時 +dmg；steady 站 t 秒後 +dmg；blank 震開半徑 r、推開距離 push；
  // chain 爆炸半徑 r、傷害＝基礎傷害×k；soul 每殺 +per、最多 cap、gate＝牌堆抽到它時還要過的機率（越小越難拿）
  // syn：組合技數值；elite：新精英詞綴（twin 半血分身、分身血量比例；ember 每 every 秒留一格火、warn 預警、life 秒；storm 每 every 秒拉 pull 秒、範圍 r、速度 v；guard 範圍 r、旁邊的怪受到傷害 ×k）
  amp2: { metro: { per: 0.02, cap: 0.4 }, opener: { hp: 0.9, dmg: 0.6 }, steady: { t: 0.6, dmg: 0.3 }, blank: { r: 170, push: 90 }, chain: { r: 58, k: 1.2 }, soul: { per: 0.005, cap: 0.5, gate: 0.04 },
    syn: { icefire: { r: 70, k: 2 }, allrange: 0.2, ricochet: 1.3, fortune: 0.15, phantom: 0.3 },
    elite: { twin: { at: 0.5, hp: 0.4 }, ember: { every: 0.35, warn: 0.35, life: 2.2, max: 70 }, storm: { every: 5, warn: 0.6, pull: 0.45, r: 360, v: 240 }, guard: { r: 160, k: 0.7 } } },
  fork: { per: 0.05, n: 2, dmg: 1, reach: 300, speed: 400, life: 1.1, homing: 14, backHoming: 30, color: "#ff9a5a" },
  merchant: {
    bagMax: 3,
    lists: [
      { kind: "w", price: 8, ids: ["sniper", "sword", "shotgun", "thunder", "flamer", "rail", "orbstaff", "smg", "laser", "bouncer", "rocket", "frost", "gatling", "shuriken", "trident", "orb"] },
      { kind: "r", price: 12, ids: ["split", "power", "pierce", "haste", "big", "seek", "bounce"] },
      { kind: "r", price: 10, ids: ["heart", "crit", "roll", "shield", "burn", "boots", "vamp", "magnet"] },
    ],
  },
  // 12-18 田園（大廳左邊）：打怪掉種子 → 種在田裡、真實時間長大（伺服器記種下的時間）→ 收成進倉庫；靈花放上祭壇換一個下一局開場帶的遺物（放進流浪商人的包包）。
  // 跟 server/abyss_api.py 的 FARM 要一模一樣（node tools/check_data.js 會比對）。grow＝秒；yield＝一次收幾個（一般作物另外還一顆種子）；pool＝靈花可以換 merchant.lists 第幾條的遺物
  farm: {
    start: 4, max: 10, cost: [500, 800, 1200, 1800, 2500, 3500], gift: { bell: 2, grain: 2 }, altarMax: 1,
    drop: { room: 0.12, boss: 1, spirit: 0.3 }, runCap: { crop: 4, spirit: 1 },
    crops: {
      bell: { name: "鈴光草", floor: 1, grow: 600, yield: 2, spr: "crop_bell" },
      grain: { name: "金穗", floor: 1, grow: 900, yield: 2, spr: "crop_grain" },
      crystal: { name: "晶芽", floor: 2, grow: 900, yield: 2, spr: "crop_crystal" },
      frost: { name: "霜鈴莓", floor: 2, grow: 1200, yield: 2, spr: "crop_frost" },
      mush: { name: "赤焰菇", floor: 3, grow: 1200, yield: 2, spr: "crop_mush" },
      pepper: { name: "熔岩椒", floor: 3, grow: 1500, yield: 2, spr: "crop_pepper" },
      smoss: { name: "苔光靈花", floor: 1, grow: 1800, yield: 1, spirit: 1, pool: [2], spr: "spirit_moss" },
      sfrost: { name: "霜息靈花", floor: 2, grow: 2700, yield: 1, spirit: 1, pool: [1], spr: "spirit_frost" },
      slava: { name: "焰心靈花", floor: 3, grow: 3600, yield: 1, spirit: 1, pool: [1, 2], spr: "spirit_lava" },
    },
    // 12-18 階段 C 料理鍋：收成的作物煮成料理；下一局開場帶 1 道（只在那一局有效，用掉就沒了；每日挑戰、連線當隊友不帶）。need＝要哪些作物各幾個（伺服器 FARM 同步）
    // fx：hp 最大生命、shield 最大護盾、coins 開局金幣、speed 移動速度、dmg 傷害、rate 射速、seed 掉種子機率倍數
    dishMax: 99,
    dishes: {
      soup: { name: "鈴光湯", need: { bell: 2, grain: 1 }, fx: { hp: 2 }, desc: "這局最大生命 +2" },
      bread: { name: "金穗麵包", need: { grain: 3 }, fx: { auto: 1 }, desc: "這局自動攻擊：有怪就自己朝最近的打，按住攻擊鍵還是可以自己瞄" },
      salad: { name: "晶芽沙拉", need: { crystal: 2, bell: 1 }, fx: { shield: 2 }, desc: "這局最大護盾 +2" },
      jelly: { name: "霜莓凍", need: { frost: 2, crystal: 1 }, fx: { speed: 0.1 }, desc: "這局移動速度 +10%" },
      stew: { name: "赤焰菇燉肉", need: { mush: 2, grain: 1 }, fx: { dmg: 0.1 }, desc: "這局傷害 +10%" },
      fry: { name: "熔岩椒炒", need: { pepper: 2, mush: 1 }, fx: { rate: 0.1 }, desc: "這局射速 +10%" },
      plate: { name: "豐收拼盤", need: { bell: 1, grain: 1, crystal: 1, frost: 1, mush: 1, pepper: 1 }, fx: { seed: 2 }, desc: "這局掉種子的機率 ×2" },
    },
  },
  // 12-01 商店刷新：同一家商店第 k 次刷新費用＝base×2^k；無盡打王成長（加法）
  reroll: { coins: 5, crystals: 5, growth: 2 },
  endlessGrowth: { dmg: 0.08, rate: 0.03 },
  // 12-01 主人：怪物依玩家強度成長。遺物數（隊上最多的人）超過 free 的部分，每個讓怪物血量 +hp、傷害 +dmg（一般、無盡都算）
  adaptive: { free: 5, hp: 0.03, dmg: 0.01 },
  // 12-01 主人：後期血太厚、護盾太硬。shieldBlock＝每格護盾最多擋幾點；pctHit＝無盡模式從 fromDepth 層起，每下額外扣最大生命的 base＋perLoop×輪數
  armor: { shieldBlock: 3, blockPerLoop: 3 },   // 12-04 主人：後期護盾要有用 → 每格擋 3＋每輪 3（第 11 輪擋 33）
  pctHit: { fromDepth: 4, base: 0.02, perLoop: 0.01 },   // 12-04 改成以「基礎血量」（角色＋永久升級，不含天賦和打王成長）計算，堆血不再被懲罰
  // 11-30 道具：撿到的炸彈（r＝紅圈半徑，只炸圈內的怪；Boss 在圈內扣最大血量 bossPct；玩家在圈內扣 2）
  items: { bomb: { r: 130, fuse: 1.6, bossPct: 0.08 } },
  // 11-30 玩家狀態：灼燒每 tick 秒扣 1；冰凍結束後 freezeImmune 秒內不會再被冰凍；孢子長芽上限
  status: { burnTick: 1, freezeImmune: 1.2, sproutCap: 5 },
  // 12-01 主人：藍量模式（大廳開關，可搭配難度／無盡）。攻擊扣 MP，沒 MP 只能用身體衝撞（自己也會被撞傷）。
  // cost：每次攻擊扣幾點（rapid＝連射武器每 3 發扣 1，laser 每發 2，cast＝光球／手裡劍每次放出 3）；drop＝一般怪掉 MP 球機率、orb＝一顆幾點；
  // room＝清完戰鬥房回幾點；crate＝打破木箱掉 MP 機率（主人：1%）；npc＝跟 NPC 第一次對話（每層每位）上限 +幾點；spring＝每層有魔力泉的機率（主人：低一點）；
  // potion＝商店 MP 藥水（出現機率、價格、每層倍率、無盡每輪倍率、補多少、每家最多）；ram＝衝撞傷害（基礎＋每層、翻滾倍率、同一隻怪的冷卻）；
  // rareRelic＝魔力虹吸／節能核心（只能拿一次）每次抽天賦時出現的機率（主人：極低）
  // 12-03 打擊感（主人要親自測）：全部數值集中在這裡好調。shakeMul＝「畫面震動」設定的倍率
  feel: { shakeMul: { strong: 1.5, mid: 1, off: 0 },
    hurt: { shake: 16, red: 0.6, slow: 0.12, vib: 90 },          // 被打到：震動、紅邊強度、短暫慢動作（秒）、手機震動毫秒
    hit: { stop: 0.035, critStop: 0.09, knock: 34, eliteKnock: 16, bossKnock: 5, shake: 2.2, spark: 6, pop: 0.35 },   // 12-03 主人：「沒什麼打擊感」→ 全部加大＋命中火花、命中音、怪物被打縮放彈跳   // 打到怪：停頓（秒）、擊退距離（像素）
    kill: { shake: 7, eliteShake: 11, stop: 0.06, spark: 14 },
    shoot: { shake: 1.2, recoil: 5 },                              // 開槍：畫面微震＋槍往後縮
    boss: { shake: 26, stop: 0.35, white: 0.5 },                  // Boss 倒下：大震、慢動作、白閃
    low: { pct: 0.3, red: 0.22, beat: 1.1 } },                     // 低血量：紅邊心跳（每秒幾下）
  altar: { hp: 1.3, bossCry: 2, hold: 1.5 },
  crystalCap: { run: 1e9, hold: 9e15 },   // 12-05 主人：每局最多帶回 10 億（排行榜才有得比）；帳號最多持有 9000 兆（伺服器 abyss_api.py 同步）；12-09 系統模式不套 run 上限
  // 12-05 試煉之間（朋友點子）：每層最多 1 間、chance 機率出現；打完第一波可以拿武器走人，或站上法陣 hold 秒接受更難的一波（必出菁英、不能離開），打完選 1 個祝福（全隊共享，到下一層結束）
  trial: { chance: 0.3, hold: 1.2, hardWave: 3, sands: 0.65, vampMax: 3, gold: 3, rollDmg: 2.5,
    bless: {
      rage: { icon: "🩸", name: "狂怒之血", desc: "傷害 ×2" },
      storm: { icon: "🌪", name: "彈幕風暴", desc: "每次射擊多 3 發子彈" },
      sands: { icon: "⏳", name: "時之沙", desc: "敵人和敵人的子彈變慢 35%" },
      vamp: { icon: "🦇", name: "吸血契約", desc: "擊殺敵人回 1 顆心（每間房最多 3 顆）" },
      gold: { icon: "🛡", name: "金身", desc: "每進一間房，獲得 3 層金身，各擋下一次傷害" },
      thunder: { icon: "⚡", name: "雷霆步伐", desc: "翻滾冷卻 -70%，翻滾撞到敵人造成傷害" },
      crit: { icon: "👁", name: "暴擊之眼", desc: "暴擊率 +40%" },
      phoenix: { icon: "🪶", name: "不死鳥之羽", desc: "倒下時以半血復活一次（只生效一次）" },
    } },   // 12-02 第一層貪婪祭壇：站上去 1.5 秒接受詛咒 → 這層怪物血量 ×1.3、這層 Boss 結晶 ×2
  mana: { ghostCurse: { dur: 4 },   // 12-05 主人：藍量模式被幽幽之王打到＝幽幽詛咒，4 秒內上下左右顛倒（再被打到重新計時）
    start: 60, crystals: 1.5, perUp: 10, cost: { normal: 1, rapid: 1 / 3, laser: 2, cast: 3 }, rapidRate: 5, drop: 0.08, dropElite: 0.3, orb: 5, bossOrb: 30,
    room: 3, crate: 0.01, npc: 10, spring: 0.2, potion: { chance: 0.3, base: 15, perFloor: 1.4, perLoop: 1.6, amount: 20, max: 2 },
    ram: { base: 3, perDepth: 0.5, rollMul: 2, cd: 0.35, inv: 0.45, push: 26, mp: 1 }, rareRelic: 0.03, magnetMax: 0.3,
    // 12-03 主人（空藍改善）：pity＝連續幾隻怪沒掉 MP 球、下一隻必掉；crystal＝戰鬥房打超過 every 秒長出一顆藍晶（補 n 點，每房最多 max 顆，有人 MP 低於 need 才長）；
    // blood＝MP 不夠時改用血透支（每 mpPerHp 點 MP 扣 1 血，最多扣到剩 minHp 血）；ram.inv＝衝撞後這幾秒不吃接觸傷害、push＝撞飛距離、mp＝撞中回幾點 MP
    pity: 5, crystal: { every: 20, n: 10, max: 3, need: 5 }, blood: { mpPerHp: 5, minHp: 1 }, echo: { dmg: 1.8, rate: 2.2, speed: 480, range: 620 }, meditate: { delay: 1, rate: 15 },   /* 12-05 主人：沒 MP 改射免費殘響彈（不再用血透支）；站著不動 1 秒冥想，每秒回 15 MP */
    drain: { floors: [2, 3], chance: 0.15, amount: 10 } },   // 12-01 主人：第二、三大關的怪打中你時 15% 機率扣 MP（一次扣 amount 點）
  // 11-30 開局武器（不會出現在武器牌堆）、牌堆抽光時掉的武器
  start: { weapon: "pistol", fallbackDrop: "smg" },
  floors: {
    1: { name: "苔石地窖", floor: "#232b24", wall: "#3b4a3a", accent: "#5a7a52", pool: ["slime", "slime", "archer", "sporecap", "sporecap", "vine", "vine", "bomber", "charger", "grenadier"], rooms: [8, 10] },
    2: { name: "冰晶礦坑", floor: "#1c2630", wall: "#3a5a70", accent: "#6ac0e0", pool: ["icebat", "icebat", "frostgolem", "icemage", "icemage", "archer", "charger", "grenadier"], rooms: [10, 12], trap: "frost" },
    4: { name: "幽幽之境", floor: "#1a1626", wall: "#3a2e5a", accent: "#b8a8ff", pool: ["firewisp", "icebat", "sprout", "slimelet"], rooms: [1, 1] },
    // 12-15 失序世界（原型，只在測試網址 rogue_rift 出現）：幽幽之王後面的隱藏關，房間規則在 DATA.rift
    5: { name: "失序世界", floor: "#0a0712", wall: "#2a1a44", accent: "#dfe6ff", pool: ["firewisp", "icemage", "cultist", "charger", "archer", "frostgolem", "salamander"], rooms: [12, 13] },
    3: { name: "熔岩神殿", floor: "#2a1a18", wall: "#5a2a20", accent: "#ff7a3a", pool: ["magmaslime", "salamander", "cultist", "firewisp", "turret", "bomber", "grenadier"], rooms: [11, 13], trap: "lava" },
  },
  // 11-29 difficulty (chosen in the lobby). hp/dmg/bullet multiply enemies, heal multiplies heart drops, elite adds to the elite chance,
  // support = chance a support monster joins a wave, curse = cursed challenge rooms per floor, crystals multiplies every crystal earned
  // 11-29 playable characters (bought once with crystals in the lobby, picked before a run). Skill key: R / touch button.
  chars: {
    rookie: { name: "見習生", price: 0, color: "#4a8aff", icon: "🙂", skill: null, desc: "基本角色，沒有技能。" },
    walker: { name: "遊行者", price: 15, color: "#7ad0ff", icon: "🌀", skill: "翻滾", cd: 14, dur: 6, desc: "技能「翻滾」：6 秒內翻滾距離 ×2、傷害 +10%。冷卻 14 秒。" },
    firex:  { name: "火力克斯", price: 15, color: "#ff8a3a", icon: "🔥", skill: "火力支援", cd: 16, dur: 6, desc: "技能「火力支援」：6 秒內武器發射的子彈變成雙倍（近戰武器一次砍兩刀）。冷卻 16 秒。" },
    priest: { name: "慕斯", price: 15, color: "#ffe9a0", icon: "✚", skill: "治癒之光", cd: 18, dur: 0, healPct: 0.2, desc: "技能「治癒之光」：自己回復 20% 最大血量和 20% 護盾（藍量模式再回 20% 藍量）；連線時所有還站著的隊友也一起回復，身上會出現光環。冷卻 18 秒。" },   // 12-05 主人：改成百分比，後期心多了也有用   // 12-04 主人新增職業
    druid:  { name: "德魯伊", price: 15, color: "#7ae87a", icon: "🌿", skill: "召喚森靈", cd: 20, dur: 0, desc: "技能「召喚森靈」：召喚一隻森靈跟著你，會對敵人發射圓形子彈，有自己的血量；倒下後可以再召喚。冷卻 20 秒。" },
  },
  strength: { per: 0.1, crystal: 1.3, soft: 0.25, cap: { spd: 2, rate: 2.5, bullet: 1.8 }, base: { hp: 0.85, bullet: 0.9 } },   // 12-16 base＝「普通 100%」實際跑的血量／彈速（12-06 主人自己小降過，要保留）；soft＝速度類只吃倍率的幾分之一；cap＝速度類硬上限（血量、傷害不設上限）
  // 12-16 主人：難度倍率與怪物強度（計劃 plans/difficulty_rebalance_PLAN_20261216.md）。mul＝難度倍率（普通＝1＝100%）；怪物強度 S 每點 +10%（加算），最終倍率＝mul × (1 + per × S)。
  // 倍率影響血量、傷害（完全照倍率）和彈速、移速、攻速（緩和＋硬上限，不然疊高會玩不了）；不影響數量、精英機率、補血、結晶。DF() 在 src/04_run.js 把這些算成實際數值；舊的 hp/dmg/bullet/spd/rate 欄位已移除。
  difficulty: {
    // 12-03 主人：究極簡單（Ultra Easy）。遺物複利疊加、上限放寬（超過畫面上限的轉成傷害）；不能開無盡、不上排行榜、不累積成就；
    // relics＝開局多送幾個遺物、roomRelic＝清完戰鬥房掉遺物的機率（伺服器 abyss_api.py DIFF_MUL.ultra 要同 crystals）
    ultra:  { name: "究極簡單", mul: 0.5, heal: 2, elite: 0, support: 0.15, curse: 0, crystals: 0.5, color: "#ffe14a", ultra: true, relics: 3, roomRelic: 0.35, keep: 0.5 },   // 12-06 keep＝一般模式結算帶回幾成（無盡 0；伺服器 abyss_api.py ULTRA_KEEP 同步）
    // 12-06 主人用新帳號實測覺得普通偏難 → 小降：怪血 -15%、敵彈慢 10%、補血掉落 +25%、支援怪少一點；怪物傷害、結晶倍率不變
    normal: { name: "普通", mul: 1, heal: 1.25, elite: 0, support: 0.3, curse: 1, crystals: 1, color: "#7affc8" },
    hard:   { name: "困難", mul: 2, heal: 0.6, elite: 0.08, support: 0.55, curse: 1, crystals: 1.6, color: "#ffb84a" },
    hell:   { name: "地獄", mul: 3, heal: 0.3, elite: 0.18, support: 0.8, curse: 1, crystals: 2.5, color: "#ff5a5a" },
    // 12-01 主人：終焉難度（5 紅寶石解鎖）。血量、攻擊速度、移動速度都是地獄的 2 倍；tp＝一般怪有這個機率會不定時瞬移到你附近；
    // hitTp＝被怪打中時傳送到房間裡隨機位置的機率（主人：打到就傳送）；lock＝解鎖要花幾顆紅寶石（伺服器 abyss_api.py 的 DIFF_UNLOCK 要一致）
    doom:   { name: "終焉", mul: 4, heal: 0.3, elite: 0.18, support: 0.8, curse: 1, crystals: 4, color: "#c050ff", tp: 0.35, tpEvery: [2.5, 4.5], hitTp: 1, lock: 5 },
    // 12-09 主人：系統模式（一開始就解鎖、只能單人、一定是無盡）。小怪＝終焉；每關的王 1～bossMax 隻、血量再 ×bossHp（幽幽之王固定 1 隻、血量也 ×bossHp）；
    // 結晶＝終焉的 4 倍（伺服器 abyss_api.py DIFF_MUL.sys 要一致）；lives＝幾條命（復活升級再往上加）、lifeCap＝命最多幾條；
    // 只有打倒幽幽之王才能撤離；倒下或放棄＝這局結晶和帳號裡的結晶全部歸零（進場時伺服器先扣押，撤離才還）。程式在 src/04s_sys.js，數值在下面的 sysMode
    sys:    { name: "系統", mul: 4, heal: 0.3, elite: 0.18, support: 0.8, curse: 1, crystals: 16, color: "#5af0ff", tp: 0.35, tpEvery: [2.5, 4.5], hitTp: 1, sys: true, bossHp: 3, bossMax: 3, lives: 3, lifeCap: 5, bulletCap: 420 },
  },
  // 12-09 系統模式的系統任務（每關一個，完成當場發獎）：n＝目標數（第 1／2／3 關）、bossFast 每隻王給幾秒、gem＝獎勵結晶（再乘結晶倍率和輪數加成）
  sysMode: { kills: [22, 28, 34], elites: [2, 3, 4], bossFast: 120, bossHits: 3, gem: 8, ghostLife: 1 },
  // chosen after a boss when the player decides to dive deeper (abyssal-walker "beacon modifier" idea: more risk, more reward)
  modifiers: [
    { id: "pressure", name: "高壓", desc: "敵人生命 +20%、數量 +1，結晶 ×1.3", hp: 1.2, count: 1, crystals: 1.3 },
    { id: "elite", name: "菁英獵場", desc: "菁英機率 +15%，結晶 ×1.3", elite: 0.15, crystals: 1.3 },
    { id: "fury", name: "狂怒", desc: "敵人子彈 +30% 速度，結晶 ×1.4", bullet: 1.3, crystals: 1.4 },
  ],
  // permanent upgrades bought with crystals in the lobby
  // 11-29 owner: every permanent upgrade goes 20x higher (max level x20); each level costs a bit more than the last
  // 12-13 主人：麥塊 255 級附魔第一批（大廳附魔台）。每級效果一樣多（線性、不遞減）；價格第 1 級 1000 → 第 255 級 1000 萬結晶（等比，伺服器 abyss_api.py ENCH 要一致）
  ench: { max: 255, base: 1000, top: 10000000, list: {
    thunder: { name: "引雷", icon:"⚡", per:0.001,desc:"命中時連鎖雷擊機率",fmt:"pct" },
    shotward: { name: "投射物保護", icon:"◈", per:0.002,desc:"抵擋敵彈機率",fmt:"pct" },
    blastward: { name: "爆炸保護", icon:"✹", per:0.002,desc:"抵擋爆炸機率",fmt:"pct" },
    flameward: { name: "火焰保護", icon:"♨", per:0.00392156862745098,desc:"抵擋燃燒與岩漿機率，滿級免疫",fmt:"pct" },
    ocean: { name: "海之祝福", icon:"♒", per:0.004,desc:"金幣掉落量",fmt:"pct" },
    lure: { name: "魚餌", icon:"⚓", per:0.012,desc:"戰鬥中吸金範圍",fmt:"pct" },
    seek: { name: "追蹤", icon:"◎", per:0.02,desc:"子彈導引強度",fmt:"x" },
    tide: { name: "激流", icon:"≋", per:0.001,desc:"翻滾距離",fmt:"pct" },
    fate: { name: "名刀·司命", icon:"⚔", per:0.00392156862745098,desc:"致命傷保留一顆心機率，每局一次",fmt:"pct" },
    evade: { name: "虛空閃避", icon:"✧", per:0.001,desc:"閃避直接傷害機率",fmt:"pct" },
    sharp: { name: "鋒利", icon: "🗡", per: 0.02, desc: "近戰武器傷害", fmt: "pct" },
    prot: { name: "保護", icon: "🛡", per: 0.002, desc: "被打中時完全擋下的機率", fmt: "pct" },
    quick: { name: "快速填充", icon: "⚡", per: 0.003, desc: "射速／出招速度", fmt: "pct" },
    light: { name: "輕盈", icon: "🪶", per: 0.0015, desc: "移動速度", fmt: "pct" },
    mend: { name: "護盾修補", icon: "💠", per: 0.004, desc: "護盾回復速度", fmt: "pct" },
    // 12-13 第二批（主人「繼續做剩下的」）：一樣線性、每級一樣多
    smite: { name: "不死剋星", icon: "💀", per: 0.01, desc: "對 Boss 的傷害", fmt: "pct" },
    bane: { name: "節肢剋星", icon: "🕷", per: 0.01, desc: "對一般怪物的傷害", fmt: "pct" },
    crit: { name: "穿刺", icon: "🎯", per: 0.001, desc: "暴擊機率（跟遺物合計最多 50%）", fmt: "pct" },
    fire: { name: "火焰附加", icon: "🔥", per: 0.003, desc: "打中時讓敵人燃燒的機率", fmt: "pct" },
    thorns: { name: "尖刺", icon: "🌵", per: 0.02, desc: "被怪打中時，對身邊敵人造成的反擊傷害（以基礎傷害計）", fmt: "x" },
    multi: { name: "多重射擊", icon: "🏹", per: 0.002, desc: "每次開槍多射 1 發的機率", fmt: "pct" },
    swift: { name: "迅捷潛行", icon: "💨", per: 0.002, desc: "翻滾冷卻縮短", fmt: "neg" },
    unbreak: { name: "耐久", icon: "💎", per: 0.02, desc: "護盾上限（每 50 級 +1 格，滿級 +5）", fmt: "int" },
  } },
  meta: (() => {
    const tier = (base, growth, n) => Array.from({ length: n }, (_, i) => Math.round(base * Math.pow(growth, i)));
    return [
      { id: "hp", name: "生命上限 +1", cost: tier(10, 1.1, 60), max: 60 },
      { id: "dmg", name: "基礎傷害 +8%", cost: tier(15, 1.1, 60), max: 60 },
      { id: "relic", name: "開局隨機遺物 +1 個", cost: tier(40, 1.25, 20), max: 20 },
      { id: "revive", name: "每局復活 1 次", cost: tier(80, 1.25, 1), max: 1 },   // 11-30 owner: back to max 1 (extra levels refunded)
      { id: "coins", name: "開局金幣 +15", cost: tier(12, 1.12, 40), max: 40 },
      { id: "mana", name: "藍量模式：初始 MP +10", cost: tier(20, 1.15, 10), max: 10 },   // 12-01 只在藍量模式有效
    ];
  })(),
};
if (typeof window !== "undefined" && window.ABYSS_TR) window.ABYSS_TR(DATA);   // 12-01 英文模式：資料表換成英文（i18n.js）
if (typeof module !== "undefined") module.exports = DATA;
