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
    // collection
    { id: "chest20", g: "收集", icon: "🎁", name: "開箱狂", desc: "打開 20 個寶箱", stat: "chests", n: 20 },
    { id: "crate200", g: "收集", icon: "📦", name: "木箱終結者", desc: "打破 200 個木箱", stat: "crates", n: 200 },
    { id: "coin1k", g: "收集", icon: "💰", name: "撿錢高手", desc: "撿起 1,000 枚金幣", stat: "coins", n: 1000 },
    { id: "relic100", g: "收集", icon: "🔮", name: "遺物收藏家", desc: "拿到 100 個遺物", stat: "relics", n: 100 },
    { id: "buy30", g: "收集", icon: "🛒", name: "老主顧", desc: "在商店買 30 次東西", stat: "buys", n: 30 },
    { id: "chars", g: "收集", icon: "🧙", name: "全員到齊", desc: "買下全部 3 個角色", stat: "chars", n: 3 },
    { id: "up50", g: "收集", icon: "💎", name: "越來越強", desc: "永久升級合計 50 級", stat: "upTotal", n: 50 },
    // story 〈螢火與骰子〉
    { id: "lore1", g: "故事", icon: "📜", name: "不屬於你的信", desc: "撿到第一張〈螢火與骰子〉的紙條", stat: "lore", n: 1 },
    { id: "lore6", g: "故事", icon: "📜", name: "拼到一半", desc: "找到 6 張〈螢火與骰子〉的紙條", stat: "lore", n: 6 },
    { id: "lore12", g: "故事", icon: "🏮", name: "最長情的告白", desc: "找齊 12 張紙條，讀到最後一頁", stat: "lore", n: 12 },
    { id: "talkXh", g: "故事", icon: "🔒", name: "鎖匠學徒", desc: "在營地跟小禾說話", stat: "talkXh", n: 1 },
    { id: "gossip", g: "故事", icon: "🔥", name: "營火邊的閒話", desc: "跟營地的 8 位鄰居都聊過天", stat: "gossip", n: 8 },
  ];
  const freeze = (o) => { Object.freeze(o); for (const v of Object.values(o)) if (v && typeof v === "object") freeze(v); return o; };
  window.ABYSS_ACH = freeze(A);
})();
