// 深淵房間 - game data (all original). Data-driven layout inspired by abyssal-walker (MIT, EeroLai): every weapon / relic /
// enemy / elite affix / run modifier is a table row, the engine only reads these.
const DATA = {
  // 11-29 owner: "not hard enough" - every hit the player takes is multiplied by this per stage (rounded up)
  enemyDmgMul: [1.5, 1.75, 2],
  weapons: {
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
    // 11-29 owner: three new weapon types
    // laser: instant beam from the gun to the wall, hits every enemy on the line (width grows with the 聚能透鏡 relic)
    laser:    { name: "裂空激光", color: "#ff4ad8", dmg: 7, rate: 1.5, laser: true, width: 10, speed: 0, spread: 0, count: 1, size: 0, range: 1600, price: 28 },
    // shuriken: thrown, flies through walls, no hit damage; for dur s it zaps the zapN nearest enemies every zap s (through walls too)
    shuriken: { name: "電子手裡劍", color: "#5ad8ff", dmg: 6, rate: 0.9, shuriken: true, dur: 10, zap: 2, zapN: 2, zapR: 320, maxOut: 3, speed: 460, spread: 0, count: 1, size: 0, range: 0, price: 26 },
    // orbit staff: summons orbs that circle the player for dur s; they keep going after you switch to the other weapon
    orbstaff: { name: "光球法杖", color: "#fff27a", dmg: 9, rate: 0.5, orbit: true, dur: 12, orbs: 2, orbR: 70, spin: 5, orbSize: 11, hitCd: 0.35, speed: 0, spread: 0, count: 1, size: 0, range: 0, price: 26 },
  },
  // passive relics (pick 1 of 3 in treasure rooms; shop sells them too)
  relics: {
    power:   { name: "猛擊徽記", desc: "傷害 +25%", icon: "✦", apply: (p) => { p.dmgMul *= 1.25; } },
    haste:   { name: "連射齒輪", desc: "射速 +20%", icon: "⚙", apply: (p) => { p.rateMul *= 1.2; } },
    split:   { name: "分光稜鏡", desc: "每次多射 1 發（傷害略降）", icon: "◈", apply: (p) => { p.extraShots += 1; p.dmgMul *= 0.9; } },
    pierce:  { name: "貫穿之針", desc: "子彈多穿透 1 個敵人", icon: "➹", apply: (p) => { p.pierce += 1; } },
    bounce:  { name: "回彈彈簧", desc: "子彈碰牆反彈 2 次", icon: "↯", apply: (p) => { p.bounce += 2; } },
    seek:    { name: "尋蹤之眼", desc: "子彈微微追蹤敵人", icon: "◉", apply: (p) => { p.homing += 1.4; } },
    vamp:    { name: "血契戒指", desc: "擊殺時 12% 回 1 血", icon: "♥", apply: (p) => { p.lifesteal += 0.12; } },
    heart:   { name: "強韌心臟", desc: "最大生命 +2 並回滿", icon: "❤", apply: (p) => { p.maxHp += 2; p.hp = p.maxHp; } },
    shield:  { name: "護盾電池", desc: "護盾 +1，回充更快", icon: "⬡", apply: (p) => { p.maxShield += 1; p.shieldDelay *= 0.8; } },
    boots:   { name: "疾風靴", desc: "移動速度 +15%", icon: "»", apply: (p) => { p.speed *= 1.15; } },
    crit:    { name: "幸運骰", desc: "15% 機率造成雙倍傷害", icon: "⚅", apply: (p) => { p.crit += 0.15; } },
    burn:    { name: "餘燼核心", desc: "命中使敵人燃燒", icon: "♨", apply: (p) => { p.burn += 1; } },
    big:     { name: "巨彈模組", desc: "子彈變大、傷害 +10%", icon: "●", apply: (p) => { p.sizeMul *= 1.5; p.dmgMul *= 1.1; } },
    magnet:  { name: "金幣磁鐵", desc: "自動吸金幣，金幣掉落 +30%", icon: "⊕", apply: (p) => { p.magnet = true; p.coinMul *= 1.3; } },
    // 11-29: stage relics (not in the normal relic deck; drop on their own stage, see game.js stageRelic)
    frostheart: { name: "寒霜之心", desc: "免疫冰霜地板與冰凍減速；命中時短暫冰凍敵人", icon: "❄", stage: 2, apply: (p) => { p.frostImmune = true; p.freezeHit = true; } },
    lavaheart:  { name: "熔心護符", desc: "免疫岩漿灼燒；命中點燃敵人，灼燒傷害 ×2", icon: "♨", stage: 3, apply: (p) => { p.lavaImmune = true; p.burn = Math.max(p.burn, 1); p.burnMul = (p.burnMul ?? 1) * 2; } },
    // 11-29 laser talent: only offered while the player carries 裂空激光 (needW)
    beam:    { name: "聚能透鏡", desc: "激光光束加粗 ×2、激光傷害 +20%", icon: "▮", needW: "laser", apply: (p) => { p.beamMul = (p.beamMul ?? 1) * 2; p.beamDmg = (p.beamDmg ?? 1) * 1.2; } },
    // 11-29 melee talents: only offered while the player carries a melee weapon (needMelee)
    reach:   { name: "斬域擴展", desc: "近戰武器攻擊範圍與斬彈範圍 +50%", icon: "◠", needMelee: true, apply: (p) => { p.meleeMul = (p.meleeMul ?? 1) * 1.5; } },
    mirror:  { name: "鏡面劍刃", desc: "近戰斬到的敵方子彈會反彈回去打敵人", icon: "⟲", needMelee: true, apply: (p) => { p.reflectCut = true; } },
    roll:    { name: "幻影披風", desc: "翻滾冷卻 -40%，翻滾後 1 秒傷害 +50%", icon: "☾", apply: (p) => { p.rollCd *= 0.6; p.rollBuff = true; } },
  },
  enemies: {
    slime:   { name: "泥沼史萊姆", hp: 12, speed: 70, r: 14, color: "#6cd46c", ai: "chase", touch: 1, coins: 1, splitInto: "slimelet" },
    slimelet:{ name: "小史萊姆", hp: 5, speed: 105, r: 9, color: "#9be89b", ai: "chase", touch: 1, coins: 0 },
    archer:  { name: "骨弓手", hp: 10, speed: 60, r: 13, color: "#e8e0c8", ai: "kite", touch: 1, coins: 1, shot: { rate: 0.8, speed: 230, dmg: 1, count: 1 } },
    charger: { name: "角衝獸", hp: 22, speed: 55, r: 17, color: "#d4884a", ai: "charge", touch: 2, coins: 2 },
    turret:  { name: "符文砲台", hp: 26, speed: 0, r: 16, color: "#8a8ad4", ai: "turret", touch: 1, coins: 2, shot: { rate: 0.45, speed: 170, dmg: 1, count: 8, ring: true } },
    wisp:    { name: "游魂", hp: 9, speed: 95, r: 12, color: "#b8a8ff", ai: "wisp", touch: 1, coins: 1, ghost: true },
    // 11-29: stage-specific monsters
    sporecap:  { name: "孢子菇", hp: 18, speed: 0, r: 15, color: "#c87ad4", ai: "turret", touch: 1, coins: 1, shot: { rate: 0.55, speed: 120, count: 3, spread: 0.55, size: 9 } },
    icebat:    { name: "冰晶蝙蝠", hp: 7, speed: 150, r: 10, color: "#9adfff", ai: "swoop", touch: 1, coins: 1, ghost: true },
    frostgolem:{ name: "霜岩魔", hp: 42, speed: 42, r: 20, color: "#7ab0d4", ai: "chase", touch: 2, coins: 3, shot: { rate: 0.45, speed: 190, count: 5, spread: 0.8, slow: 1 } },
    icemage:   { name: "霜術士", hp: 14, speed: 70, r: 13, color: "#cfe8ff", ai: "blink", touch: 1, coins: 2, shot: { rate: 0.7, speed: 220, count: 1, size: 9, slow: 1 } },
    magmaslime:{ name: "熔岩史萊姆", hp: 16, speed: 72, r: 15, color: "#ff7a3a", ai: "chase", touch: 1, coins: 1, splitInto: "magmalet" },
    magmalet:  { name: "小熔岩史萊姆", hp: 6, speed: 110, r: 9, color: "#ffb05a", ai: "chase", touch: 1, coins: 0 },
    salamander:{ name: "火蜥蜴", hp: 24, speed: 62, r: 16, color: "#ff5a3a", ai: "charge", touch: 2, coins: 2 },
    cultist:   { name: "熔岩祭司", hp: 18, speed: 55, r: 13, color: "#d44a6a", ai: "kite", touch: 1, coins: 2, shot: { rate: 0.5, speed: 170, count: 5, spread: 1.0 } },
    firewisp:  { name: "火焰游魂", hp: 10, speed: 100, r: 12, color: "#ffb04a", ai: "wisp", touch: 1, coins: 1, ghost: true },
    // 11-29 support monsters (one may join a wave; kill them first)
    priest:    { name: "治療祭司", hp: 16, speed: 55, r: 13, color: "#7affa8", ai: "kite", touch: 1, coins: 2, support: "heal", shot: { rate: 0.35, speed: 160, count: 1 } },
    hornblower:{ name: "號角兵", hp: 18, speed: 60, r: 14, color: "#ffb84a", ai: "kite", touch: 1, coins: 2, support: "horn", shot: { rate: 0.35, speed: 160, count: 1 } },
    sentinel:  { name: "哨兵之眼", hp: 22, speed: 30, r: 14, color: "#d8a8ff", ai: "kite", touch: 1, coins: 2, support: "alarm", shot: { rate: 0.4, speed: 200, count: 1 } },
    bomber:  { name: "爆裂甲蟲", hp: 8, speed: 125, r: 12, color: "#ff6a4a", ai: "bomber", touch: 0, coins: 1, blast: 60 },
  },
  // elite affixes (weight, min floor, incompatible list, stat mods) - same shape as abyssal-walker's elite_affixes.json
  elites: {
    swift:   { name: "迅捷", weight: 12, minFloor: 1, incompatible: [], mods: { speed: 1.4 } },
    armored: { name: "重甲", weight: 11, minFloor: 1, incompatible: ["frail"], mods: { hp: 1.8 } },
    splitter:{ name: "裂彈", weight: 8, minFloor: 2, incompatible: [], mods: { deathBurst: 8 } },
    regen:   { name: "再生", weight: 7, minFloor: 2, incompatible: [], mods: { regen: 2 } },
    // 11-29 harder elites
    reflect: { name: "反射", weight: 9, minFloor: 1, incompatible: [], mods: { reflect: 0.3 } },
    berserk: { name: "狂暴", weight: 9, minFloor: 1, incompatible: [], mods: { berserk: 1 } },
    shielded:{ name: "護盾", weight: 8, minFloor: 1, incompatible: [], mods: { shield: 0.5 } },
    curse:   { name: "詛咒", weight: 7, minFloor: 2, incompatible: [], mods: { curse: 1 } },
    blinker: { name: "閃現", weight: 6, minFloor: 2, incompatible: [], mods: { blink: 1 } },
    giant:   { name: "巨大", weight: 6, minFloor: 1, incompatible: ["swift"], mods: { hp: 2.2, r: 1.5, speed: 0.8 } },
  },
  bosses: {
    1: { name: "苔石巨像", hp: 280, r: 36, color: "#7ab87a", patterns: ["slam", "spore", "charge", "summon"], desc: "震地衝擊波、孢子雲、召喚史萊姆" },
    2: { name: "冰霜女王", hp: 400, r: 30, color: "#bfefff", patterns: ["shards", "frostfield", "blink", "spiral"], desc: "冰錐扇射、凍結地板、瞬移冰環" },
    3: { name: "熔岩魔神", hp: 560, r: 38, color: "#ff5a2a", patterns: ["rain", "lavafloor", "spiral", "charge", "summon"], desc: "隕石雨、熔岩地裂、火焰螺旋" },
  },
  floors: {
    1: { name: "苔石地窖", floor: "#232b24", wall: "#3b4a3a", accent: "#5a7a52", pool: ["slime", "slime", "archer", "sporecap", "bomber", "charger"], rooms: [8, 10] },
    2: { name: "冰晶礦坑", floor: "#1c2630", wall: "#3a5a70", accent: "#6ac0e0", pool: ["icebat", "icebat", "frostgolem", "icemage", "archer", "charger"], rooms: [10, 12], trap: "frost" },
    3: { name: "熔岩神殿", floor: "#2a1a18", wall: "#5a2a20", accent: "#ff7a3a", pool: ["magmaslime", "salamander", "cultist", "firewisp", "turret", "bomber"], rooms: [11, 13], trap: "lava" },
  },
  // 11-29 difficulty (chosen in the lobby). hp/dmg/bullet multiply enemies, heal multiplies heart drops, elite adds to the elite chance,
  // support = chance a support monster joins a wave, curse = cursed challenge rooms per floor, crystals multiplies every crystal earned
  // 11-29 playable characters (bought once with crystals in the lobby, picked before a run). Skill key: R / touch button.
  chars: {
    rookie: { name: "見習生", price: 0, color: "#4a8aff", icon: "🙂", skill: null, desc: "基本角色，沒有技能。" },
    walker: { name: "遊行者", price: 15, color: "#7ad0ff", icon: "🌀", skill: "翻滾", cd: 14, dur: 6, desc: "技能「翻滾」：6 秒內翻滾距離 ×2、傷害 +10%。冷卻 14 秒。" },
    firex:  { name: "火力克斯", price: 15, color: "#ff8a3a", icon: "🔥", skill: "火力支援", cd: 16, dur: 6, desc: "技能「火力支援」：6 秒內武器發射的子彈變成雙倍（近戰武器一次砍兩刀）。冷卻 16 秒。" },
    druid:  { name: "德魯伊", price: 15, color: "#7ae87a", icon: "🌿", skill: "召喚森靈", cd: 20, dur: 0, desc: "技能「召喚森靈」：召喚一隻森靈跟著你，會對敵人發射圓形子彈，有自己的血量；倒下後可以再召喚。冷卻 20 秒。" },
  },
  difficulty: {
    normal: { name: "普通", hp: 1, dmg: 1, bullet: 1, heal: 1, elite: 0, support: 0.35, curse: 1, crystals: 1, color: "#7affc8" },
    hard:   { name: "困難", hp: 1.35, dmg: 1.25, bullet: 1.15, heal: 0.6, elite: 0.08, support: 0.55, curse: 1, crystals: 1.6, color: "#ffb84a" },
    hell:   { name: "地獄", hp: 1.8, dmg: 1.5, bullet: 1.3, heal: 0.3, elite: 0.18, support: 0.8, curse: 2, crystals: 2.5, color: "#ff5a5a" },
  },
  // chosen after a boss when the player decides to dive deeper (abyssal-walker "beacon modifier" idea: more risk, more reward)
  modifiers: [
    { id: "pressure", name: "高壓", desc: "敵人生命 +20%、數量 +1，結晶 ×1.3", hp: 1.2, count: 1, crystals: 1.3 },
    { id: "elite", name: "菁英獵場", desc: "菁英機率 +15%，結晶 ×1.3", elite: 0.15, crystals: 1.3 },
    { id: "fury", name: "狂怒", desc: "敵人子彈 +30% 速度，結晶 ×1.4", bullet: 1.3, crystals: 1.4 },
  ],
  // permanent upgrades bought with crystals in the lobby
  // 11-29 owner: every permanent upgrade goes 20x higher (max level x20); each level costs a bit more than the last
  meta: (() => {
    const tier = (base, growth, n) => Array.from({ length: n }, (_, i) => Math.round(base * Math.pow(growth, i)));
    return [
      { id: "hp", name: "生命上限 +1", cost: tier(10, 1.1, 60), max: 60 },
      { id: "dmg", name: "基礎傷害 +8%", cost: tier(15, 1.1, 60), max: 60 },
      { id: "relic", name: "開局隨機遺物 +1 個", cost: tier(40, 1.25, 20), max: 20 },
      { id: "revive", name: "每局復活 +1 次", cost: tier(80, 1.25, 20), max: 20 },
      { id: "coins", name: "開局金幣 +15", cost: tier(12, 1.12, 40), max: 40 },
    ];
  })(),
};
if (typeof module !== "undefined") module.exports = DATA;
