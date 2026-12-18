// 11-29 owner: outfits (skins) - only the look and the skill effects change, never the numbers. Bought with crystals, the rare
// ones with rubies (one per achievement). Original designs (common genre archetypes: ranger, knight, ninja, mage... no copied characters).
// fx: colours / particle shape used by playFx (skill burst, roll trail, room-clear flourish); aura = a soft glow that stays on.
(() => {
  const S = {
    explorer: { name: "深淵探索者", cost: 0, cur: "c", icon: "🔵", desc: "最初的潛淵裝。", fx: { c: ["#4a8aff", "#7ad0ff", "#e8eeff"], shape: "sq" } },
    ranger:   { name: "苔石遊俠", cost: 40, cur: "c", icon: "🍃", desc: "苔綠斗篷的遊俠。技能時捲起一圈落葉。", fx: { c: ["#5a8a3a", "#8ad860", "#d8f0a0"], shape: "leaf" } },
    frost:    { name: "霜晶騎士", cost: 60, cur: "c", icon: "❄", desc: "冰晶鎧甲。技能時炸開冰刺環與雪花。", fx: { c: ["#7ad0ff", "#bfefff", "#ffffff"], shape: "shard" } },
    ember:    { name: "熔岩鬥士", cost: 60, cur: "c", icon: "🔥", desc: "角盔與熔岩紋。技能時噴出火焰環和火星。", fx: { c: ["#ff5a2a", "#ffa83a", "#ffe07a"], shape: "flame" } },
    ninja:    { name: "夜影忍者", cost: 80, cur: "c", icon: "🥷", desc: "紅圍巾的夜行者。技能時爆出煙幕，翻滾留下殘影。", fx: { c: ["#2a2838", "#5a5470", "#e84a5a"], shape: "smoke" } },
    engineer: { name: "齒輪工程師", cost: 80, cur: "c", icon: "⚙", desc: "護目鏡和工具背包。技能時迸出電弧與齒輪。", fx: { c: ["#e8c040", "#7ae8ff", "#ffffff"], shape: "spark" } },
    astral:   { name: "星辰術士", cost: 100, cur: "c", icon: "✨", desc: "尖帽長袍的術士。技能時灑下一圈星星。", fx: { c: ["#9a6aff", "#d8b8ff", "#fff0a0"], shape: "star" } },
    lantern:  { name: "螢火守燈人", cost: 3, cur: "r", icon: "🏮", desc: "提著螢火蟲燈的旅人（紅寶石限定）。技能時放出一群螢火蟲，平常身邊也有微光。", fx: { c: ["#a8d860", "#e8ff90", "#fffff0"], shape: "firefly", aura: "200,255,140" } },
    prism:    { name: "虹彩幻影", cost: 5, cur: "r", icon: "🌈", desc: "會變色的稜鏡裝（紅寶石限定）。技能時擴散彩虹波紋，翻滾拖出彩虹。", fx: { c: ["#ff5a6a", "#ffd25a", "#5ae87a", "#5ab0ff", "#c07aff"], shape: "rainbow", aura: "255,255,255" } },
    abyss:    { name: "深淵王冠", cost: 8, cur: "r", icon: "👑", desc: "黑金王袍與王冠（紅寶石限定）。技能時展開虛空法陣與金色符文，身邊環繞暗紫光。", fx: { c: ["#1a0a2a", "#9a4ae0", "#ffd25a"], shape: "rune", aura: "160,80,255" } },
    foxfire:  { name: "朱燈狐巫", cost: 5, cur: "r", icon: "🦊", theme: "fox", desc: "技能特效「九尾燈祭」。九尾狐火與紅楓圍繞朱燈。", fx: { c: ["#ff553e", "#ffb342", "#fff2b1"], shape: "flame" } },
    stardust: { name: "星砂魔女", cost: 5, cur: "r", icon: "🌠", theme: "witch", desc: "技能特效「月弧星儀」。星晶沿著月牙的軌跡綻放。", fx: { c: ["#bb8eff", "#8bd4ff", "#fff8a5"], shape: "star" } },
    lily:     { name: "鈴蘭藥師", cost: 5, cur: "r", icon: "🌿", theme: "lily", desc: "技能特效「鈴蘭花潮」。花藤攀繞，白鈴蘭引來蝴蝶。", fx: { c: ["#5cefb2", "#ddf998", "#fff5ca"], shape: "leaf" } },
  };
  const freeze = (o) => { Object.freeze(o); for (const v of Object.values(o)) if (v && typeof v === "object") freeze(v); return o; };
  window.ABYSS_SKINS = freeze((window.ABYSS_TR || ((o) => o))(S));   // 12-01 英文模式先翻譯再凍結
})();
