// 11-29 achievements (owner: "collection / play time / damage ... and the story; every achievement gives a ruby, use TBD").
// Each one is "stat >= n". Stats: kept totals in meta.stats (time s, kills, elites, bosses, dmg, chests, crates, coins, relics,
// buys, curse, talkXh, gmask = bit per camp neighbour talked to, winsHard, winsHell) plus derived ones game.js works out:
// runs, wins, best, bestEndless, lore (fragments found), chars (characters bought), upTotal (sum of permanent upgrade levels),
// gossip (neighbours talked to). One ruby per achievement; rubies = number unlocked (nothing to spend them on yet).
(() => {
  const A = [
    // play
    { id: "run1", g: "遊玩", icon: "🚪", name: "第一次下去", desc: "開始 1 局冒險", stat: "runs", n: 1 },
    { id: "run10", g: "遊玩", icon: "🚪", name: "常客", desc: "開始 10 局冒險", stat: "runs", n: 10 },
    { id: "run50", g: "遊玩", icon: "🚪", name: "深淵是我家", desc: "開始 50 局冒險", stat: "runs", n: 50 },
    { id: "time30", g: "遊玩", icon: "⏱", name: "暖身完畢", desc: "在深淵裡待滿 30 分鐘", stat: "time", n: 1800 },
    { id: "time180", g: "遊玩", icon: "⏱", name: "時間去哪了", desc: "在深淵裡待滿 3 小時", stat: "time", n: 10800 },
    { id: "time600", g: "遊玩", icon: "⏱", name: "住在下面的人", desc: "在深淵裡待滿 10 小時", stat: "time", n: 36000 },
    // combat
    { id: "kill100", g: "戰鬥", icon: "⚔", name: "清道夫", desc: "擊倒 100 隻怪物", stat: "kills", n: 100 },
    { id: "kill1k", g: "戰鬥", icon: "⚔", name: "千人斬", desc: "擊倒 1,000 隻怪物", stat: "kills", n: 1000 },
    { id: "kill10k", g: "戰鬥", icon: "⚔", name: "深淵的惡夢", desc: "擊倒 10,000 隻怪物", stat: "kills", n: 10000 },
    { id: "elite50", g: "戰鬥", icon: "✦", name: "專挑硬的打", desc: "擊倒 50 隻菁英怪", stat: "elites", n: 50 },
    { id: "dmg1e4", g: "戰鬥", icon: "💥", name: "有點痛", desc: "累計造成 1 萬點傷害", stat: "dmg", n: 1e4 },
    { id: "dmg1e6", g: "戰鬥", icon: "💥", name: "百萬傷害", desc: "累計造成 100 萬點傷害", stat: "dmg", n: 1e6 },
    { id: "dmg1e8", g: "戰鬥", icon: "💥", name: "數字已經沒有意義", desc: "累計造成 1 億點傷害", stat: "dmg", n: 1e8 },
    { id: "boss1", g: "戰鬥", icon: "👑", name: "守護者倒下了", desc: "擊倒 1 個守護者", stat: "bosses", n: 1 },
    { id: "boss10", g: "戰鬥", icon: "👑", name: "守護者殺手", desc: "擊倒 10 個守護者", stat: "bosses", n: 10 },
    { id: "boss50", g: "戰鬥", icon: "👑", name: "守護者都怕你", desc: "擊倒 50 個守護者", stat: "bosses", n: 50 },
    // progress
    { id: "win1", g: "挑戰", icon: "🏆", name: "活著出來", desc: "通關一般模式", stat: "wins", n: 1 },
    { id: "winHard", g: "挑戰", icon: "🏆", name: "困難也不難", desc: "在困難難度通關", stat: "winsHard", n: 1 },
    { id: "winHell", g: "挑戰", icon: "🔥", name: "從地獄回來", desc: "在地獄難度通關", stat: "winsHell", n: 1 },
    { id: "end10", g: "挑戰", icon: "∞", name: "往下看不到底", desc: "無盡模式到達第 10 層", stat: "bestEndless", n: 10 },
    { id: "end25", g: "挑戰", icon: "∞", name: "深淵行者", desc: "無盡模式到達第 25 層", stat: "bestEndless", n: 25 },
    { id: "end50", g: "挑戰", icon: "∞", name: "沒有盡頭", desc: "無盡模式到達第 50 層", stat: "bestEndless", n: 50 },
    { id: "curse5", g: "挑戰", icon: "☠", name: "解咒師", desc: "完成 5 間詛咒房", stat: "curse", n: 5 },
    // 12-01 藍量模式（主人：攻擊扣 MP、沒 MP 用身體撞）
    { id: "manaRun", g: "藍量模式", icon: "💧", name: "初嚐魔力", desc: "第一次用藍量模式開局", stat: "manaRuns", n: 1 },
    { id: "manaRam", g: "藍量模式", icon: "💥", name: "撞出一條路", desc: "用身體衝撞擊倒 50 隻怪", stat: "ramKills", n: 50 },
    { id: "manaBoss0", g: "藍量模式", icon: "🫗", name: "一滴不剩", desc: "MP 0 的時候打倒任何一隻 Boss", stat: "manaBoss0", n: 1 },
    { id: "manaWin", g: "藍量模式", icon: "🏆", name: "精打細算", desc: "藍量模式通關（一般模式 3 層）", stat: "manaWins", n: 1 },
    { id: "manaDeep", g: "藍量模式", icon: "∞", name: "魔力深淵", desc: "藍量模式＋無盡模式到第 10 層", stat: "manaDeep10", n: 1 },
    { id: "manaHell", g: "藍量模式", icon: "🔥", name: "地獄藍調", desc: "藍量模式＋地獄難度通關", stat: "manaHell", n: 1 },
    { id: "manaPot", g: "藍量模式", icon: "🧪", name: "貴客", desc: "在商店買 5 瓶 MP 藥水", stat: "manaPotions", n: 5 },
    { id: "manaNpc", g: "藍量模式", icon: "💬", name: "健談", desc: "一局裡跟 3 位 NPC 對話提升 MP 上限", stat: "manaNpc3", n: 1 },
    { id: "manaSpring", g: "藍量模式", icon: "⛲", name: "泉水常客", desc: "累計喝 10 次魔力泉", stat: "springs", n: 10 },
    { id: "manaGhost", g: "藍量模式", icon: "👑", name: "幽幽藍光", desc: "藍量模式打倒幽幽之王", stat: "manaGhost", n: 1 },
    // 12-01 終焉難度（主人：5 紅寶石解鎖；血量／攻速／移速都是地獄 2 倍、怪會瞬移、被打中會被傳送）
    { id: "doomRun", g: "終焉難度", icon: "☠", name: "踏入終焉", desc: "第一次用終焉難度開局", stat: "doomRuns", n: 1 },
    { id: "doomBoss", g: "終焉難度", icon: "⚔", name: "終焉初陣", desc: "在終焉難度打倒任何一隻 Boss", stat: "doomBosses", n: 1 },
    { id: "doomTp", g: "終焉難度", icon: "🌀", name: "時空亂流", desc: "在終焉難度累計被傳送 50 次", stat: "doomTps", n: 50 },
    { id: "doomKill", g: "終焉難度", icon: "💥", name: "屠戮終焉", desc: "在終焉難度累計擊倒 500 隻怪物", stat: "doomKills", n: 500 },
    { id: "doomExt", g: "終焉難度", icon: "⇧", name: "全身而退", desc: "在終焉難度打完 Boss 後成功撤離", stat: "doomExtract", n: 1 },
    { id: "doomWin", g: "終焉難度", icon: "🏆", name: "終焉生還者", desc: "在終焉難度通關（一般模式 3 層）", stat: "doomWins", n: 1 },
    { id: "doomWin5", g: "終焉難度", icon: "👑", name: "終焉常客", desc: "在終焉難度通關 5 次", stat: "doomWins", n: 5 },
    { id: "doomMana", g: "終焉難度", icon: "💧", name: "枯竭的終焉", desc: "終焉難度＋藍量模式通關", stat: "doomMana", n: 1 },
    { id: "doomDeep", g: "終焉難度", icon: "∞", name: "終焉之下", desc: "終焉難度＋無盡模式到第 10 層", stat: "doomDeep10", n: 1 },
    { id: "doomGhost", g: "終焉難度", icon: "🔮", name: "終焉王座", desc: "在終焉難度打倒幽幽之王", stat: "doomGhost", n: 1 },
    // 11-30 幽幽之王（第三關打完花 5 結晶挑戰的隱藏王）
    { id: "ghostTry", g: "幽幽之王", icon: "🚪", name: "敲門的人", desc: "第一次花結晶挑戰幽幽之王", stat: "ghostTries", n: 1 },
    { id: "ghost1", g: "幽幽之王", icon: "👑", name: "王冠落地", desc: "擊倒幽幽之王", stat: "ghostKills", n: 1 },
    { id: "ghost5", g: "幽幽之王", icon: "👑", name: "幽幽之王的宿敵", desc: "擊倒幽幽之王 5 次", stat: "ghostKills", n: 5 },
    { id: "ghostRetake", g: "幽幽之王", icon: "⚔", name: "物歸原主", desc: "從幽幽之王手上奪回武器 10 次", stat: "ghostRetakes", n: 10 },
    { id: "ghostClean", g: "幽幽之王", icon: "🛡", name: "一把都沒丟", desc: "武器一次都沒被奪走，就擊倒幽幽之王", stat: "ghostNoSteal", n: 1 },
    { id: "ghostMirror", g: "幽幽之王", icon: "🪞", name: "鏡中的自己", desc: "幽幽之王吸收了 10 層以上的天賦，還是把它打倒", stat: "ghostBig", n: 1 },
    // 12-15 失序世界（幽幽之王之後的隱藏關）
    { id: "riftIn", g: "失序世界", icon: "⟁", name: "越界的人", desc: "走進失序世界", stat: "riftEnters", n: 1 },
    { id: "riftCore", g: "失序世界", icon: "🌀", name: "法則崩潰之後", desc: "撐過「法則崩潰」那一間", stat: "riftCores", n: 1 },
    { id: "rift1", g: "失序世界", icon: "🧊", name: "不存在的勝利", desc: "打倒不存在之物", stat: "riftClears", n: 1 },
    { id: "riftReal", g: "失序世界", icon: "✦", name: "看穿真身", desc: "最後一擊打在不存在之物的真身上", stat: "riftReal", n: 1 },
    { id: "rift5", g: "失序世界", icon: "♾", name: "失序的常客", desc: "打倒不存在之物 5 次", stat: "riftClears", n: 5 },
    // collection
    { id: "chest20", g: "收集", icon: "🎁", name: "開箱狂", desc: "打開 20 個寶箱", stat: "chests", n: 20 },
    { id: "crate200", g: "收集", icon: "📦", name: "木箱終結者", desc: "打破 200 個木箱", stat: "crates", n: 200 },
    { id: "coin1k", g: "收集", icon: "💰", name: "撿錢高手", desc: "撿起 1,000 枚金幣", stat: "coins", n: 1000 },
    { id: "relic100", g: "收集", icon: "🔮", name: "遺物收藏家", desc: "拿到 100 個遺物", stat: "relics", n: 100 },
    { id: "buy30", g: "收集", icon: "🛒", name: "老主顧", desc: "在商店買 30 次東西", stat: "buys", n: 30 },
    { id: "chars", g: "收集", icon: "🧙", name: "全員到齊", desc: "買下全部 3 個角色", stat: "chars", n: 3 },
    { id: "up50", g: "收集", icon: "💎", name: "越來越強", desc: "永久升級合計 50 級", stat: "upTotal", n: 50 },
    // 12-02 收藏圖鑑（大廳 →📚 收藏圖鑑）
    { id: "cxW5", g: "圖鑑", icon: "🔫", name: "武器愛好者", desc: "拿過 5 種不同的武器", stat: "codexW", n: 5 },
    { id: "cxW17", g: "圖鑑", icon: "🔫", name: "移動軍火庫", desc: "拿過全部 17 種武器", stat: "codexW", n: 17 },
    { id: "cxR10", g: "圖鑑", icon: "✨", name: "遺物收藏家", desc: "拿過 10 種不同的遺物", stat: "codexR", n: 10 },
    { id: "cxR23", g: "圖鑑", icon: "✨", name: "深淵博物館", desc: "拿過全部 23 種遺物", stat: "codexR", n: 23 },
    { id: "cxE10", g: "圖鑑", icon: "📖", name: "怪物觀察員", desc: "遇過 10 種不同的怪物", stat: "codexE", n: 10 },
    { id: "cxE21", g: "圖鑑", icon: "📖", name: "深淵生態學家", desc: "遇過全部 21 種怪物", stat: "codexE", n: 21 },
    { id: "cxB4", g: "圖鑑", icon: "👑", name: "首領全圖鑑", desc: "遇過全部 4 位首領", stat: "codexB", n: 4 },
    { id: "cxA1", g: "圖鑑", icon: "🧹", name: "神器持有者", desc: "第一次拿到神器", stat: "codexA", n: 1 },
    { id: "sweep100", g: "圖鑑", icon: "🧹", name: "深淵清潔隊", desc: "用神器•掃帚把怪物肘飛 100 次", stat: "sweeps", n: 100 },
    // story 〈螢火與骰子〉
    { id: "lore1", g: "故事", icon: "📜", name: "不屬於你的信", desc: "撿到第一張〈螢火與骰子〉的紙條", stat: "lore", n: 1 },
    { id: "lore6", g: "故事", icon: "📜", name: "拼到一半", desc: "找到 6 張〈螢火與骰子〉的紙條", stat: "lore", n: 6 },
    { id: "lore12", g: "故事", icon: "🏮", name: "最長情的告白", desc: "找齊 12 張紙條，讀到最後一頁", stat: "lore", n: 12 },
    { id: "lore2a", g: "故事", icon: "📜", name: "城門上的宣告", desc: "撿到第一張〈下一份宣告〉的紙條（冰晶礦坑、熔岩神殿）", stat: "lore2", n: 1 },   // 12-06
    { id: "lore2all", g: "故事", icon: "🏮", name: "下一份宣告", desc: "找齊 11 張〈下一份宣告〉的紙條，讀到小克的回信", stat: "lore2", n: 11 },
    { id: "talkXh", g: "故事", icon: "🔒", name: "鎖匠學徒", desc: "在營地跟小禾說話", stat: "talkXh", n: 1 },
    { id: "gossip", g: "故事", icon: "🔥", name: "營火邊的閒話", desc: "跟營地的 8 位鄰居都聊過天", stat: "gossip", n: 8 },
    { id: "cookBook", g: "遊玩", icon: "🍲", name: "七味名廚", desc: "完成 7 種料理", stat: "cookBook", n: 7 },
    { id: "planBook", g: "遊玩", icon: "🔧", name: "熔爐巧匠", desc: "收集 5 張工坊藍圖", stat: "planBook", n: 5 },
  ];
  const freeze = (o) => { Object.freeze(o); for (const v of Object.values(o)) if (v && typeof v === "object") freeze(v); return o; };
  window.ABYSS_ACH = freeze((window.ABYSS_TR || ((o) => o))(A));   // 12-01 英文模式先翻譯再凍結
})();
