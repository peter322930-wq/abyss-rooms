// 12-01 深淵房間英文翻譯：key＝程式裡的中文原文（範本字串的 `${...}` 換成 {0}、{1}…），value＝英文。
// 要翻哪些：node tools/i18n_check.js 會列出還沒翻的。名詞統一見 lang/GLOSSARY.md。
window.ABYSS_EN = Object.assign(window.ABYSS_EN || {}, {
  // ---------------------------------------------------------------- 系統訊息、存檔、伺服器
  "像素・Claude 版": "Pixel (Claude set)",
  "朱燈狐巫": "Emberlight Fox Maiden",
  "星砂魔女": "Stardust Witch",
  "鈴蘭藥師": "Lily Apothecary",
  "技能特效「九尾燈祭」。九尾狐火與紅楓圍繞朱燈。": "Nine-Tails Festival · Foxfire and maple leaves swirl around crimson lanterns.",
  "技能特效「月弧星儀」。星晶沿著月牙的軌跡綻放。": "Lunar Orrery · Crystal stars bloom along a crescent moon.",
  "技能特效「鈴蘭花潮」。花藤攀繞，白鈴蘭引來蝴蝶。": "Lily Tide · Vines unfurl and white lily bells draw butterflies.",
  "查看立繪": "View portrait",
  "⚠ 存檔被手動修改過（檢查碼不符），已重置成新存檔。": "⚠ Your save was edited by hand (checksum mismatch) and has been reset.",
  "⚠ 連不到進度伺服器：可以玩，但結晶和購買不會存。": "⚠ Can't reach the progress server: you can play, but crystals and purchases won't be saved.",
  "輸入其他裝置上的帳號碼（12 碼，大廳下方看得到）：": "Enter the account code from your other device (12 characters, shown at the bottom of the lobby):",
  "找不到這個帳號碼，請確認有沒有打錯。": "Account code not found. Please check for typos.",
  "現在連不到伺服器：": "Can't reach the server right now: ",
  "⚠ 這一局沒有連上進度伺服器，結晶沒有存到。": "⚠ This run wasn't connected to the progress server, so the crystals weren't saved.",
  "⚠ 伺服器核對後只認列 {0} 結晶（超過這一局可能拿到的上限）。": "⚠ The server only counted {0} crystals (more than this run could have earned).",
  "✔ 已存到伺服器（目前結晶 {0}）": "✔ Saved to the server (crystals: {0})",
  "⚠ 結算失敗：": "⚠ Couldn't save the result: ",
  "⚠ 「繼續上一局」的存檔被手動修改過，已刪除。": "⚠ The \"Continue\" save was edited by hand and has been deleted.",
  "▶ 繼續上一局：{0}第 {1} 層　{2}": "▶ Continue: {0}Floor {1}  {2}",
  "開新的一局會蓋掉「繼續上一局」的存檔，確定嗎？": "Starting a new run will overwrite your \"Continue\" save. Are you sure?",
  "💾 已存檔，": "💾 Saved. ",
  "💾 戰鬥中，保留上一個清完房間的存檔，": "💾 You're mid-fight, so the save from the last cleared room was kept. ",
  "按「繼續上一局」就能回來。": "Press \"Continue\" to come back.",
  // ---------------------------------------------------------------- 樓層提示、橫幅
  "❄ 冰霜地板會讓你大幅減速，繞開它！（寒霜之心可以免疫）": "❄ Frost floors slow you down a lot. Go around them! (Frost Heart makes you immune)",
  "♨ 發光的地板會噴出岩漿，等它退了再走！（熔心護符可以免疫）": "♨ Glowing floor tiles erupt with lava. Wait for them to cool! (Magma Heart Charm makes you immune)",
  "⚠ 從這層開始：每被怪物打中一次，扣 1 金幣和 1 結晶！": "⚠ From this floor on, every monster hit costs 1 gold and 1 crystal!",
  "∞ 第 {0} 層　{1}（第 {2} 輪）": "∞ Floor {0}  {1} (Loop {2})",
  "第 {0} 層　{1}": "Floor {0}  {1}",
  "👑 幽幽之境：幽幽之王現身了": "👑 Wisp Realm: the King of Wisps appears",
  "☠ 詛咒房：撐過 3 波敵人，獎勵寶箱！": "☠ Cursed Room: survive 3 waves for a chest!",
  // 幽幽之王吸收天賦後的效果
  "子彈傷害 +25%": "bullet damage +25%",
  "出招速度 +20%": "attack speed +20%",
  "每發子彈多 1 發": "+1 bullet per shot",
  "子彈穿牆": "bullets pass walls",
  "子彈碰牆反彈": "bullets bounce off walls",
  "子彈追蹤你": "bullets home in on you",
  "打中你會回血": "heals when it hits you",
  "血量 +20%": "HP +20%",
  "會長護盾": "grows a shield",
  "移動速度 +15%": "move speed +15%",
  "15% 子彈雙倍傷害": "15% double-damage bullets",
  "子彈會灼燒你": "bullets burn you",
  "把你吸過去": "pulls you in",
  "免疫冰凍和緩速": "immune to freeze and slow",
  "免疫灼燒、灼燒加倍": "immune to burning, burns twice as hard",
  "學會激光掃射": "learns a laser sweep",
  "碰撞範圍變大": "bigger hitbox",
  "反彈你的子彈": "reflects your bullets",
  "被打會閃現躲開": "blinks away when hit",
  "、": ", ",
  "：": ": ",
  "等 {0} 種": " and {0} more",
  "👑 幽幽之王吸收了你的天賦：{0}{1}": "👑 The King of Wisps absorbed your relics: {0}{1}",
  // ---------------------------------------------------------------- 商店、戰鬥飄字
  "需要 {0} 金幣＋{1} 結晶": "Needs {0} gold + {1} crystals",
  "🔄 商店刷新！": "🔄 Shop restocked!",
  "💧 沒 MP、血也不夠透支！用身體撞怪（撞中回 MP）": "💧 No MP and too little HP to overdraw! Ram monsters with your body (rams restore MP)",
  "🩸 透支 -1❤": "🩸 Overdraw -1❤",
  "🩸 沒 MP，正在用血透支（每 {0} MP 扣 1 血）": "🩸 Out of MP - overdrawing with HP (1 HP per {0} MP)",
  "🔷 地上長出了藍晶！": "🔷 A mana crystal grew from the floor!",
  "反彈 {0} 發": "Reflected {0}",
  "斬斷 {0} 發": "Cut {0}",
  "☀ 光球 ×{0}（{1} 秒）": "☀ Orbs ×{0} ({1}s)",
  "護盾擋 {0}，穿透 {1}": "Shield blocked {0}, {1} got through",
  "護盾 ×{0} 擋 {1}，穿透 {2}": "Shield ×{0} blocked {1}, {2} got through",
  "護盾 ×{0} 擋下 {1}": "Shield ×{0} blocked all {1}",
  "✚ 復活！（還剩 {0} 次）": "✚ Revived! ({0} left)",
  "{0} 倒下了": "{0} is down",
  "☠ {0} 倒下了！清完這間房就會復活": "☠ {0} is down! They'll revive when this room is cleared",
  "護盾破了！": "Shield broken!",
  "⚔ 奪回了": "⚔ Took back",
  "👑 {0} 被奪走了！打它有機會搶回來": "👑 {0} was stolen! Hit it for a chance to get it back",
  "{0} {1}！": "{0} {1}!",
  "👑 幽幽之王倒下，拿回了": "👑 The King of Wisps fell. You got back",
  "掙脫了！": "Broke free!",
  "藤蔓鬆開了": "The vines let go",
  "被藤蔓纏住了！翻滾、射擊或推搖桿掙脫": "Caught by vines! Dash, shoot or push the stick to break free",
  "✚ 治療": "✚ Heal",
  "♪ 戰鼓！全體加速": "♪ War drums! Everyone speeds up",
  "◉ 發現入侵者！增援來了": "◉ Intruder spotted! Reinforcements incoming",
  "⚠ {0} 進入第二階段！": "⚠ {0} enters phase two!",
  "⚠⚠ {0} 最終階段！小心全場轟炸": "⚠⚠ {0}: final phase! Watch out for the room-wide barrage",
  "☢ 全場轟炸！快躲進綠色安全圈": "☢ Room-wide barrage! Get into a green safe circle",
  "👑 模仿「{0}」！": "👑 Mimicking {0}!",
  "{0} 被擊倒了！": "{0} has been defeated!",
  "生命上限 +1、傷害 +{0}%、射速 +{1}%": "Max HP +1, damage +{0}%, fire rate +{1}%",
  "、護盾 +1": ", shield +1",
  "∞ 成長：{0}": "∞ Growth: {0}",
  "掙扎！": "Struggle!",
  "金幣不足": "Not enough gold",
  "取得": "Got",
  "{0} 冷卻中 {1}s": "{0} on cooldown {1}s",
  "森靈倒下了": "Forest Spirit is down",
  "撿到": "Found",
  "又看到了": "Found again",
  "📜 {0}〈{1}〉": "📜 {0}: \"{1}\"",
  "收進「冒險者手記」（{0} / {1}）　大廳或暫停選單可以閱讀": "Added to the Adventurer's Journal ({0} / {1}). Read it from the lobby or pause menu",
  "這張已經在冒險者手記裡了": "This one is already in your Adventurer's Journal",
  "🏮 冒險者手記的最後一頁，多了一張〈一張很鹹的紙〉": "🏮 A new page appeared at the end of the Adventurer's Journal: \"A Very Salty Note\"",
  "💧 MP 上限 +{0}": "💧 Max MP +{0}",
  "寶箱裡沒有新天賦，改拿 +{0}💰 +{1}💎": "No new relics in the chest, so you get +{0}💰 +{1}💎 instead",
  "💥 翻滾衝撞！": "💥 Dash ram!",
  "衝撞": "Ram",
  "☠ 第 {0} / 3 波": "☠ Wave {0} / 3",
  "+{0} MP（清房）": "+{0} MP (room cleared)",
  "詛咒解除！+{0}💎": "Curse lifted! +{0}💎",
  "☠ 詛咒房完成！打開寶箱": "☠ Cursed Room cleared! Open the chest",
  "{0} 地上出現了「{1}」！": "{0} \"{1}\" appeared on the ground!",
  "✚ {0} 復活": "✚ {0} revived",
  "🧊 冰凍！": "🧊 Frozen!",
  "💥 炸到 {0} 隻": "💥 Hit {0}",
  "🔥 灼燒！翻滾可以滅火": "🔥 Burning! Dash to put it out",
  "💧 喝了魔力泉，MP 全滿！": "💧 You drank from the Mana Spring. MP fully restored!",
  "💣 炸彈點燃了！紅圈內的怪會被炸，你快離開紅圈！": "💣 Bomb lit! Monsters in the red circle will blow up. Get out of it!",
  "🧲 吸取 {0} 個": "🧲 Pulled in {0}",
  "滅火！": "Fire out!",
  "灼燒！": "Burning!",
  "按「互動」": "Press \"Use\"",
  "按 E": "Press E",
  // ---------------------------------------------------------------- 武器說明
  "瞬發激光、穿透整條直線": "Instant laser that pierces the whole line",
  "穿牆、{0} 秒內每 {1} 秒電擊 {2} 個敵人": "Passes walls; zaps {2} enemies every {1}s for {0}s",
  "{0} 顆光球環繞 {1} 秒、可擋子彈、換武器也持續": "{0} orbs circle you for {1}s, block bullets, and stay when you switch weapons",
  "近戰、可斬斷子彈": "Melee; cuts through bullets",
  "連鎖 {0} 個敵人": "chains to {0} enemies",
  "越射越快": "fires faster the longer you shoot",
  "點燃敵人": "sets enemies on fire",
  "命中緩速": "slows on hit",
  "反彈 {0} 次": "bounces {0} times",
  "穿透 {0}": "pierces {0}",
  "{0}（傷害 {1}×{2}、射速 {3}{4}）{5}": "{0} (damage {1}×{2}, fire rate {3}{4}){5}",
  "{0} {1}：{2}{3}": "{0} {1}: {2}{3}",
  "回復 2 點生命{0}": "Restore 2 HP{0}",
  "寶箱：三選一遺物": "Chest: pick 1 of 3 relics",
  "🔄 刷新商店商品：花 {0} 金幣＋{1} 結晶（每刷一次下次翻倍；目前 💰{2}、💎{3}）": "🔄 Restock the shop: {0} gold + {1} crystals (doubles each time; you have 💰{2} 💎{3})",
  // ---------------------------------------------------------------- 互動提示
  "🔒 鎖匠學徒 小禾：說話": "🔒 Xiaohe, the Locksmith's Apprentice: Talk",
  "🐱 麻糬：摸摸看": "🐱 Mochi: Pet",
  "鄰居": "Neighbor",
  "{0}：聊天": "{0}: Chat",
  "傳送門：撤離、繼續深入或挑戰幽幽之王": "Portal: extract, go deeper, or challenge the King of Wisps",
  "傳送門：通關或挑戰幽幽之王": "Portal: finish the run or challenge the King of Wisps",
  "離開深淵（通關）": "Leave the Abyss (finish the run)",
  "傳送門：撤離或繼續深入": "Portal: extract or go deeper",
  "安全": "Safe",
  "乾掉的魔力泉": "Dried-up Mana Spring",
  "💧 魔力泉（走進去補滿 MP）": "💧 Mana Spring (step in to refill MP)",
  "倒下": "Down",
  // ---------------------------------------------------------------- HUD
  "每 3 發 1 MP": "1 MP per 3 shots",
  "每發 {0} MP": "{0} MP per shot",
  "🧊 冰凍中（{0}）": "🧊 Frozen ({0})",
  "🔥 灼燒中（翻滾可以滅火）": "🔥 Burning (dash to put it out)",
  "❄ 緩速中": "❄ Slowed",
  "☠ 詛咒：射速 -40%（{0}）": "☠ Cursed: fire rate -40% ({0})",
  "隱藏關・深淵最深處的主人": "Hidden Floor · Master of the Deepest Abyss",
  "第 {0} 層的守門者": "Gatekeeper of Floor {0}",
  "最終階段": "Final Phase",
  "第二階段": "Phase Two",
  "🌿 被纏住了！連按翻滾、射擊或推搖桿掙扎": "🌿 Entangled! Mash dash, shoot or the stick to struggle free",
  "☠ 詛咒房 第 {0} / 3 波": "☠ Cursed Room: wave {0} / 3",
  "☠ 倒下": "☠ Down",
  "生效中 {0}s": "Active {0}s",
  "冷卻 {0}s": "Cooldown {0}s",
  "就緒！": "Ready!",
  "森靈 {0}/{1}": "Spirit {0}/{1}",
  "{0} {1}{2}：{3}{4}": "{0} {1}{2}: {3}{4}",
  "、傷害 +{0}": ", damage +{0}",
  "，你的遺物再 +{0}%": ", +{0}% from your relics",
  "⚔ 怪物血量 ×{0}{1}（越往下越強{2}）": "⚔ Monster HP ×{0}{1} (stronger the deeper you go{2})",
  "隱藏關": "Hidden Floor",
  "第 {0} 層": "Floor {0}",
  "第{0}輪": "Loop {0}",
  "結晶×{0}": "Crystals ×{0}",
  "吸收的天賦：": "Absorbed relics: ",
  "{0}　{1}%": "{0}  {1}%",
  "門已鎖上：剩 {0} 個敵人": "Doors locked: {0} enemies left",
});

// ---------------------------------------------------------------- 資料表：武器、天賦、怪物、Boss、樓層、角色、難度、修飾、升級
Object.assign(window.ABYSS_EN, {
  "星火手槍": "Starfire Pistol", "碎星霰彈": "Starshatter Shotgun", "蜂群衝鋒槍": "Swarm SMG", "穿刺電磁槍": "Piercing Railgun",
  "星爆火箭": "Starburst Rocket", "三向光弩": "Tri-Beam Crossbow", "光劍": "Light Saber", "烈焰噴槍": "Flamethrower",
  "轟鳴加特林": "Thunder Gatling", "鷹眼狙擊槍": "Hawkeye Sniper", "雷霆法杖": "Thunder Staff", "彈彈球槍": "Bouncer Gun",
  "寒冰法杖": "Frost Staff", "追跡星核": "Homing Star Core", "裂空激光": "Skysplitter Laser", "電子手裡劍": "Electro Shuriken", "光球法杖": "Orb Staff",
  "猛擊徽記": "Power Sigil",
  "傷害 +25%（多個是相加：2 個 +50%、4 個 +100%）": "Damage +25% (stacks additively: 2 = +50%, 4 = +100%)",
  "連射齒輪": "Rapid Gear",
  "射速 +20%（多個是相加）": "Fire rate +20% (stacks additively)",
  "分光稜鏡": "Split Prism",
  "每次多射 1 發（傷害略降，最多多 6 發）；激光多 1 道、光劍多斬 1 刀、光球多 1 顆、手裡劍多丟 1 把": "+1 projectile per shot (slightly less damage, up to +6); lasers get +1 beam, the saber +1 slash, orbs +1 orb, shuriken +1 throw",
  "貫穿之針": "Piercing Needle",
  "子彈多穿透 1 個敵人；激光多穿 1 面牆、光劍傷害 +15%、光球打得更快、手裡劍多電 1 個": "Bullets pierce +1 enemy; lasers pierce +1 wall, saber damage +15%, orbs hit faster, shuriken zap +1 enemy",
  "回彈彈簧": "Bounce Spring",
  "子彈碰牆反彈 2 次；激光碰牆折射 2 次、光劍和光球把敵彈彈回去、手裡劍電流多跳 1 個": "Bullets bounce off walls twice; lasers reflect twice, the saber and orbs knock enemy bullets back, shuriken arcs +1 jump",
  "尋蹤之眼": "Seeker Eye",
  "子彈微微追蹤敵人；激光和光劍自動偏向敵人、手裡劍飛向敵人、光球吸引敵人": "Bullets slightly home in on enemies; lasers and the saber auto-aim, shuriken fly at enemies, orbs pull enemies in",
  "血契戒指": "Blood Pact Ring",
  "擊殺時 12% 回 1 血（最多 50%）": "12% chance to heal 1 HP on kill (up to 50%)",
  "強韌心臟": "Sturdy Heart",
  "最大生命 +2 並回滿": "Max HP +2 and fully heal",
  "護盾電池": "Shield Cell",
  "護盾 +1（每格最多擋 3 點傷害），回充更快": "Shield +1 (each point blocks up to 3 damage), recharges faster",
  "護盾 +1（每格最多擋 3 點，擋不完的換下一格擋），回充更快": "Shield +1 (each point blocks up to 3 damage; the rest spills to the next point), recharges faster",
  "疾風靴": "Gale Boots",
  "幸運骰": "Lucky Die",
  "15% 機率造成雙倍傷害（最多 50%）": "15% chance to deal double damage (up to 50%)",
  "餘燼核心": "Ember Core",
  "命中使敵人燃燒": "Hits set enemies on fire",
  "巨彈模組": "Big Shot Module",
  "子彈和攻擊範圍 +50%（最多 +100%）、傷害 +10%（激光變粗、光劍範圍、光球、手裡劍電擊距離、爆炸都算）": "Bullet and attack size +50% (up to +100%), damage +10% (also widens lasers, saber reach, orbs, shuriken zap range and explosions)",
  "金幣磁鐵": "Coin Magnet",
  "自動吸金幣，金幣掉落 +30%（多個是相加）": "Pulls in gold automatically, gold drops +30% (stacks additively)",
  "寒霜之心": "Frost Heart",
  "免疫冰霜地板與冰凍減速；命中時短暫冰凍敵人": "Immune to frost floors and freezing slow; hits briefly freeze enemies",
  "熔心護符": "Magma Heart Charm",
  "免疫岩漿灼燒；命中點燃敵人，灼燒傷害 ×2": "Immune to lava burns; hits ignite enemies, burn damage ×2",
  "聚能透鏡": "Focus Lens",
  "激光光束加粗 ×2（最多 ×2）、激光傷害 +20%": "Laser beams twice as wide (up to ×2), laser damage +20%",
  "斬域擴展": "Wide Slash",
  "近戰武器攻擊範圍與斬彈範圍 +50%（最多 +100%）": "Melee attack and bullet-cutting range +50% (up to +100%)",
  "鏡面劍刃": "Mirror Blade",
  "近戰斬到的敵方子彈會反彈回去打敵人": "Enemy bullets you slash are sent back at enemies",
  "魔力磁石": "Mana Lodestone",
  "（藍量模式）MP 掉落率 +6%（最多 +30%）": "(Mana Mode) MP drop chance +6% (up to +30%)",
  "魔力虹吸": "Mana Siphon",
  "（藍量模式・稀有，只能拿一次）擊殺時 15% 回 1 MP": "(Mana Mode · rare, once per run) 15% chance to restore 1 MP on kill",
  "節能核心": "Thrift Core",
  "（藍量模式・稀有，只能拿一次）每次攻擊 15% 不消耗 MP": "(Mana Mode · rare, once per run) 15% chance for an attack to cost no MP",
  "幻影披風": "Phantom Cloak",
  "翻滾冷卻 -40%，翻滾後 1 秒傷害 +50%": "Dash cooldown -40%; +50% damage for 1s after dashing",
  "泥沼史萊姆": "Bog Slime", "小史萊姆": "Slimelet", "骨弓手": "Bone Archer", "角衝獸": "Horn Charger", "符文砲台": "Rune Turret",
  "孢子菇": "Sporecap", "芽苗怪": "Sproutling", "纏藤怪": "Vine Lurker", "火藥地精": "Powder Goblin", "冰晶蝙蝠": "Ice Bat",
  "霜岩魔": "Frost Golem", "霜術士": "Frost Mage", "熔岩史萊姆": "Magma Slime", "小熔岩史萊姆": "Magmalet", "火蜥蜴": "Salamander",
  "熔岩祭司": "Magma Cultist", "火焰游魂": "Fire Wisp", "治療祭司": "Healer Priest", "號角兵": "Hornblower", "哨兵之眼": "Sentinel Eye", "爆裂甲蟲": "Blast Beetle",
  "迅捷": "Swift", "重甲": "Armored", "裂彈": "Splitter", "再生": "Regen", "反射": "Reflect", "狂暴": "Berserk", "護盾": "Shielded", "詛咒": "Cursed", "閃現": "Blinker", "巨大": "Giant",
  "苔石巨像": "Moss Colossus", "震地衝擊波、孢子雲、召喚史萊姆": "Ground-slam shockwaves, spore clouds, summons slimes",
  "冰霜女王": "Frost Queen", "冰錐扇射、凍結地板、瞬移冰環": "Ice-shard fans, frozen floors, blink ice rings",
  "熔岩魔神": "Magma Demon", "隕石雨、熔岩地裂、火焰螺旋": "Meteor rain, lava fissures, fire spirals",
  "幽幽之王": "King of Wisps", "輪流模仿三個王的招式、吸收你的天賦、會奪走武器": "Takes turns copying the three bosses' attacks, absorbs your relics, and steals weapons",
  "苔石地窖": "Mossstone Cellar", "冰晶礦坑": "Crystal Ice Mine", "熔岩神殿": "Magma Temple", "幽幽之境": "Wisp Realm",
  "見習生": "Rookie", "基本角色，沒有技能。": "The starting character. No skill.",
  "遊行者": "Wanderer", "翻滾": "Dash",
  "技能「翻滾」：6 秒內翻滾距離 ×2、傷害 +10%。冷卻 14 秒。": "Skill \"Dash\": for 6s, dash distance ×2 and damage +10%. Cooldown 14s.",
  "火力克斯": "Firex", "火力支援": "Fire Support",
  "技能「火力支援」：6 秒內武器發射的子彈變成雙倍（近戰武器一次砍兩刀）。冷卻 16 秒。": "Skill \"Fire Support\": for 6s your weapon fires double bullets (melee weapons slash twice). Cooldown 16s.",
  "德魯伊": "Druid", "召喚森靈": "Summon Forest Spirit",
  "技能「召喚森靈」：召喚一隻森靈跟著你，會對敵人發射圓形子彈，有自己的血量；倒下後可以再召喚。冷卻 20 秒。": "Skill \"Summon Forest Spirit\": a forest spirit follows you and fires round bullets at enemies. It has its own HP and can be summoned again after it falls. Cooldown 20s.",
  "普通": "Normal", "困難": "Hard", "地獄": "Hell",
  "高壓": "High Pressure", "敵人生命 +20%、數量 +1，結晶 ×1.3": "Enemy HP +20%, +1 enemy per room, crystals ×1.3",
  "菁英獵場": "Elite Grounds", "菁英機率 +15%，結晶 ×1.3": "Elite chance +15%, crystals ×1.3",
  "狂怒": "Fury", "敵人子彈 +30% 速度，結晶 ×1.4": "Enemy bullets +30% speed, crystals ×1.4",
  "生命上限 +1": "Max HP +1", "基礎傷害 +8%": "Base Damage +8%", "開局隨機遺物 +1 個": "+1 Random Starting Relic",
  "每局復活 1 次": "1 Revive per Run", "開局金幣 +15": "+15 Starting Gold", "藍量模式：初始 MP +10": "Mana Mode: Starting MP +10",
});
// ---------------------------------------------------------------- 選單、大廳、結算、角色、外觀、多人連線、操作設定
Object.assign(window.ABYSS_EN, {
  "✔ 使用中": "✔ Selected", "點一下選擇": "Tap to select", "💎{0} 購買": "Buy 💎{0}",
  "⚠ 連不到進度伺服器，現在不能購買或切換。": "⚠ Can't reach the progress server. Buying and switching are unavailable right now.",
  "結晶不足：{0} 要 {1} 結晶（你有 {2}）": "Not enough crystals: {0} costs {1} (you have {2})",
  "{0} {1}：{2}": "{0} {1}: {2}",
  "深淵探索者": "Abyss Explorer",
  "💎 結晶 {0}　🔴 紅寶石 {1}（達成成就獲得）　造型只改外觀和技能特效，不影響數值；連線時隊友也看得到。": "💎 Crystals {0}  🔴 Rubies {1} (earned from achievements). Outfits only change looks and skill effects, not stats. Teammates can see them online.",
  "✔ 穿著中": "✔ Wearing", "點一下換上": "Tap to wear", "{0} 購買": "Buy {0}", "紅寶石": "Rubies", "結晶": "Crystals",
  "{0}不足：{1} 要 {2}（你有 {3}）": "Not enough {0}: {1} costs {2} (you have {3})",
  "⚠ 連不到進度伺服器，現在不能購買。": "⚠ Can't reach the progress server. Buying is unavailable right now.",
  "等待 {0} 選遺物…": "Waiting for {0} to pick a relic…",
  "等待房主決定：撤離，還是繼續深入…": "Waiting for the host to choose: extract or go deeper…",
  "會輪流使出三個王的招式、吸收你的天賦、奪走你的武器。打倒它多拿結晶": "Uses all three bosses' attacks, absorbs your relics and steals your weapons. Beat it for extra crystals",
  "本局結晶不夠（還差 {0}）": "Not enough crystals this run ({0} short)",
  "<div class=\"ic\">👑</div><b>挑戰幽幽之王（💎{0}）</b><span>{1}</span>": "<div class=\"ic\">👑</div><b>Challenge the King of Wisps (💎{0})</b><span>{1}</span>",
  "三層都打完了！本局結晶 {0}。可以直接通關帶走全部結晶，或花 {1} 結晶挑戰隱藏的第四關（死了只留 30%）。": "All three floors cleared! Crystals this run: {0}. Finish now and keep them all, or spend {1} crystals to challenge the hidden fourth floor (you keep only 30% if you die).",
  "<div class=\"ic\">🏆</div><b>通關</b><span>帶走 {0} 結晶</span>": "<div class=\"ic\">🏆</div><b>Finish</b><span>Keep {0} crystals</span>",
  "本局結晶 {0}。撤離就全部帶走；繼續深入要選一個危險修飾，之後結晶倍率提高，但死亡只能留下 30%。": "Crystals this run: {0}. Extract to keep them all. Going deeper adds a danger modifier and raises the crystal multiplier, but you keep only 30% if you die.",
  "<div class=\"ic\">⇧</div><b>撤離</b><span>帶走 {0} 結晶，結束這一局</span>": "<div class=\"ic\">⇧</div><b>Extract</b><span>Keep {0} crystals and end the run</span>",
  "無盡模式：已經到第 {0} 層。撤離就帶走 {1} 結晶；繼續往下，敵人會更強，你也會繼續成長。": "Endless Mode: you've reached floor {0}. Extract to keep {1} crystals, or keep going: enemies get stronger, and so do you.",
  "<div class=\"ic\">∞</div><b>繼續往下</b><span>前往第 {0} 層，不加額外修飾</span>": "<div class=\"ic\">∞</div><b>Keep going</b><span>Head to floor {0} with no extra modifier</span>",
  "<div class=\"ic\">⇩</div><b>深入：{0}</b><span>{1}</span>": "<div class=\"ic\">⇩</div><b>Go deeper: {0}</b><span>{1}</span>",
  "無": "None", "{0}：{1}": "{0}: {1}",
  "🏆 通關！": "🏆 Victory!", "⇧ 結束無盡模式（第 {0} 層）": "⇧ Endless run ended (floor {0})", "⇧ 成功撤離": "⇧ Extracted!",
  "☠ 無盡模式止步第 {0} 層": "☠ Endless run ended on floor {0}", "☠ 倒下了": "☠ You fell",
  "（💧 藍量模式）": " (💧 Mana Mode)", "💧 藍量模式（結晶 ×{0}）": "💧 Mana Mode (crystals ×{0})", "∞ 無盡模式": "∞ Endless Mode",
  "（最佳 {0} 層）": " (best: floor {0})", "（死亡只留下 30%）": " (only 30% kept on death)", "<br>修飾：": "<br>Modifiers: ",
  "<b>[{0}]{1}</b><br>{2}到達第 {3} 層{4}　擊殺 {5}　時間 {6}:{7}<br>帶回結晶 <b>{8}</b>{9}<br>遺物：{10}{11}<br><small>種子 {12}</small>": "<b>[{0}]{1}</b><br>{2}Reached floor {3}{4}  Kills {5}  Time {6}:{7}<br>Crystals kept: <b>{8}</b>{9}<br>Relics: {10}{11}<br><small>Seed {12}</small>",
  "<br><small id=\"overSrv\">☁ 結算中…</small>": "<br><small id=\"overSrv\">☁ Saving result…</small>",
  "持有的天賦（{0} 個）：點一下看效果": "Your relics ({0}): tap one to see what it does",
  "還沒有天賦（開寶箱、逛商店可以拿到）": "No relics yet (get them from chests and shops)",
  "你有 {0} 個（效果會疊加）": "You have {0} (effects stack)",
  "離開房間（這局的結晶拿不到）": "Leave the room (you won't get this run's crystals)",
  "放棄這一局（全隊結束，結晶只留 30%）": "Abandon run (ends it for the whole team, keep only 30% of crystals)",
  "放棄這一局（結晶只留 30%）": "Abandon run (keep only 30% of crystals)",
  "<b>{0}</b><span>結晶 ×{1}</span>": "<b>{0}</b><span>Crystals ×{1}</span>",
  "開": "On", "關": "Off",
  "<b>💧 藍量模式：{0}</b><span>結晶 ×{1}</span>": "<b>💧 Mana Mode: {0}</b><span>Crystals ×{1}</span>",
  "怪物血量 ×{0}、傷害 ×{1}、子彈速度 ×{2}、補血掉落 ×{3}、詛咒房每層 {4} 間": "Monster HP ×{0}, damage ×{1}, bullet speed ×{2}, healing drops ×{3}, {4} cursed room(s) per floor",
  "｜💧 藍量模式：每次攻擊扣 MP（開局 {0}），沒 MP 會用血透支（每 {1} MP 扣 1 血），血只剩 1 就用身體撞怪（撞中回 MP、翻滾撞 ×2）；連續 {2} 隻沒掉藍必掉，打太久房裡會長出藍晶，第二、三大關被怪打中有 {3}% 機率扣 {4} MP，結晶 ×{5}": " | 💧 Mana Mode: every attack costs MP (start with {0}). With no MP you overdraw with HP (1 HP per {1} MP); at 1 HP you ram monsters with your body (rams restore MP, dash-ram ×2). If {2} kills in a row drop no MP, the next one always does, and long fights grow mana crystals in the room. On floors 2 and 3, monster hits have a {3}% chance to drain {4} MP. Crystals ×{5}",
  "∞ 無盡": "∞ Endless ",
  "▶ 繼續上一局（{0}第 {1} 層・{2}・遺物 {3} 個）": "▶ Continue ({0}floor {1} · {2} · {3} relics)",
  "☁ 進度存在伺服器　帳號碼 {0}（換裝置時輸入，別給別人看）": "☁ Progress saved on the server. Account code {0} (enter it on a new device; keep it private)",
  "☁ 連線到進度伺服器中…": "☁ Connecting to the progress server…",
  "換裝置／輸入帳號碼": "Switch device / enter account code",
  "📖 冒險者手記（{0} / {1}）": "📖 Adventurer's Journal ({0} / {1})",
  "🏆 成就（{0} / {1}）　🔴 紅寶石 {2}": "🏆 Achievements ({0} / {1})  🔴 Rubies {2}",
  "結晶 {0}　最深 {1} 層　通關 {2}／{3} 局　∞ 無盡最深 {4} 層": "Crystals {0}  Deepest floor {1}  Wins {2}/{3} runs  ∞ Endless best: floor {4}",
  "已滿": "Maxed", "Lv {0}/{1}　💎{2}": "Lv {0}/{1}  💎{2}",
  "〈螢火與骰子〉已找到 {0} / {1}　點一張重新閱讀": "\"Fireflies and Dice\": found {0} / {1}. Tap a note to read it again",
  "冒險途中，偶爾會撿到一些不屬於你的紙條。撿到的會留在這裡，死掉也不會弄丟。": "On your adventures you'll sometimes find notes that don't belong to you. They're kept here, even if you die.",
  "集齊 {0} 張後解鎖": "Unlocks after collecting {0}", "還不是時候": "Not yet",
  "<b>？？？</b><span>{0}</span>": "<b>???</b><span>{0}</span>",
  "已達成 {0} / {1}　🔴 紅寶石 {2} 顆（每個成就 1 顆，用途之後公布）": "Unlocked {0} / {1}  🔴 {2} Rubies (1 per achievement)",
  "億": "B", "萬": "K",
  "{0} / {1} 分鐘": "{0} / {1} min",
  "已達成": "Unlocked",
  "<b>🏆 成就達成：{0}</b><span>{1}　+1 🔴 紅寶石</span>": "<b>🏆 Achievement unlocked: {0}</b><span>{1}  +1 🔴 Ruby</span>",
  "同一個房間，按開始再來一局（房間代碼不變）。": "Same room: press Start to play again (the room code stays the same).",
  "等房主開下一局…": "Waiting for the host to start the next run…",
  "建立房間把代碼給朋友，或輸入朋友的代碼加入。電腦和手機都可以一起玩。": "Create a room and share the code, or enter a friend's code to join. PC and phone players can play together.",
  "已離開房間。": "You left the room.",
  "按鈕": "Buttons", "小": "Small", "中": "Medium", "大": "Large", "左手模式": "Left-handed", "受傷震動": "Vibrate on hit",
  "畫質": "Quality", "自動": "Auto", "高": "High", "省電": "Battery saver",
  "🔇 音效關": "🔇 Sound: Off", "🔊 音效開": "🔊 Sound: On", "🎵 音樂開": "🎵 Music: On", "🎵 音樂關": "🎵 Music: Off",
  "原版": "Classic", "🎨 畫風：{0}（點一下切換）": "🎨 Art style: {0} (tap to switch)", "🎨 畫風：原版": "🎨 Art style: Classic",
  "P1（你，房主）": "P1 (you, host)", "隊伍：": "Party: ", "離開房間": "Leave room", "返回大廳": "Back to lobby", "P1（房主）": "P1 (host)",
  "正在建立房間…": "Creating room…",
  "把房間代碼告訴朋友，他們在「加入房間」輸入就能進來（最多 4 人）。人到齊再按開始。": "Share the room code with friends. They enter it under \"Join Room\" (up to 4 players). Press Start when everyone is in.",
  "房主正在遊戲中，請等這局結束再加入": "The host is in a run. Please join after it ends",
  "房間已滿（最多 4 人）": "Room is full (max 4 players)",
  "{0} 離開了": "{0} left",
  "請輸入房主給你的房間代碼": "Enter the room code from the host",
  "連線中…（第一次可能要 5～10 秒）": "Connecting… (the first time can take 5–10 seconds)",
  "已加入房間": "Joined the room",
  "，等房主按開始…": ". Waiting for the host to press Start…",
  "房主離開了，連線中斷": "The host left. Disconnected",
  "連線中斷": "Disconnected",
  "已選擇，回到戰鬥…": "Picked. Back to the fight…",
  "<br>你的遺物：{0}": "<br>Your relics: {0}",
});
// ---------------------------------------------------------------- index.html、成就、外觀
Object.assign(window.ABYSS_EN, {
  "深淵房間 Abyss Rooms": "Abyss Rooms",
  "📱 把手機橫過來玩，戰鬥畫面會大很多": "📱 Turn your phone sideways for a much bigger battle view",
  "一間一間清空房間、撿武器和遺物，打倒每層最深處的守護者。打完 Boss 要決定：": "Clear the rooms one by one, grab weapons and relics, and defeat the guardian at the bottom of each floor. After each boss you decide: ",
  "帶著結晶撤離": "extract with your crystals",
  "，還是": ", or ",
  "冒更大的險繼續往下": "risk it all and go deeper",
  "。結晶可以買永久升級。": ". Crystals buy permanent upgrades.",
  "🧙 選擇角色": "🧙 Choose a character",
  "⚔ 一般模式（3 層通關）": "⚔ Normal Mode (3 floors)",
  "📖 冒險者手記": "📖 Adventurer's Journal",
  "🏆 成就": "🏆 Achievements",
  "🎭 造型": "🎭 Outfits",
  "👥 多人連線（房間代碼）": "👥 Multiplayer (room code)",
  "無盡模式：三大關一直循環，怪物和你都會一層一層無限變強，遺物可以重複疊加。隨時可以在暫停選單關掉、帶著結晶回來。": "Endless Mode: the three floors loop forever. Monsters and you keep getting stronger every floor, and relics can stack. Quit from the pause menu anytime and keep your crystals.",
  "📱 操作設定": "📱 Controls",
  "💎 永久升級": "💎 Permanent Upgrades",
  "電腦：WASD 移動、滑鼠瞄準按住射擊、空白鍵翻滾、R 角色技能、Q 換槍、E 互動、Esc 暫停": "PC: WASD to move, aim with the mouse and hold to shoot, Space to dash, R for your skill, Q to switch weapons, E to interact, Esc to pause",
  "手機：左半邊拖曳移動、按住「射擊」自動瞄準最近的敵人": "Phone: drag on the left half to move, hold \"Shoot\" to auto-aim at the nearest enemy",
  "製作說明與授權": "Credits & Licenses",
  "👥 多人連線": "👥 Multiplayer",
  "房間代碼": "Room code",
  "建立房間": "Create Room",
  "加入房間": "Join Room",
  "⚔ 開始：一般模式": "⚔ Start: Normal Mode",
  "∞ 開始：無盡模式": "∞ Start: Endless Mode",
  "點對點直連（WebRTC），房主的電腦負責跑遊戲。倒下的隊友在清完房間後復活，全員倒下才結束。每個人都帶回同樣的結晶，永久升級各算各的。": "Peer-to-peer (WebRTC): the host's device runs the game. Fallen teammates revive when the room is cleared; the run ends only when everyone is down. Everyone gets the same crystals, and upgrades are your own.",
  "★ 選一件遺物": "★ Pick a relic",
  "傳送門": "Portal",
  "回到大廳": "Back to lobby",
  "暫停": "Paused",
  "繼續": "Resume",
  "🎚 音樂音量": "🎚 Music volume",
  "⇧ 關閉無盡模式（帶走全部結晶、回到大廳）": "⇧ End Endless Mode (keep all crystals, back to lobby)",
  "💾 存檔並回到大廳（下次可以繼續）": "💾 Save and return to lobby (continue later)",
  "射擊": "Shoot", "換槍": "Swap", "互動": "Use", "技能": "Skill", "返回": "Back",
  // 成就分類與成就
  "遊玩": "Playing", "戰鬥": "Combat", "挑戰": "Challenges", "藍量模式": "Mana Mode", "收集": "Collecting", "故事": "Story",
  "第一次下去": "First Descent", "開始 1 局冒險": "Start 1 run",
  "常客": "Regular", "開始 10 局冒險": "Start 10 runs",
  "深淵是我家": "The Abyss Is Home", "開始 50 局冒險": "Start 50 runs",
  "暖身完畢": "Warmed Up", "在深淵裡待滿 30 分鐘": "Spend 30 minutes in the Abyss",
  "時間去哪了": "Where Did the Time Go", "在深淵裡待滿 3 小時": "Spend 3 hours in the Abyss",
  "住在下面的人": "Lives Down There", "在深淵裡待滿 10 小時": "Spend 10 hours in the Abyss",
  "清道夫": "Sweeper", "擊倒 100 隻怪物": "Defeat 100 monsters",
  "千人斬": "Thousand Cuts", "擊倒 1,000 隻怪物": "Defeat 1,000 monsters",
  "深淵的惡夢": "Nightmare of the Abyss", "擊倒 10,000 隻怪物": "Defeat 10,000 monsters",
  "專挑硬的打": "Picks on the Tough Ones", "擊倒 50 隻菁英怪": "Defeat 50 elites",
  "有點痛": "That Stings", "累計造成 1 萬點傷害": "Deal 10,000 total damage",
  "百萬傷害": "Million Damage", "累計造成 100 萬點傷害": "Deal 1,000,000 total damage",
  "數字已經沒有意義": "Numbers Mean Nothing Now", "累計造成 1 億點傷害": "Deal 100,000,000 total damage",
  "守護者倒下了": "Guardian Down", "擊倒 1 個守護者": "Defeat 1 guardian",
  "守護者殺手": "Guardian Slayer", "擊倒 10 個守護者": "Defeat 10 guardians",
  "守護者都怕你": "Guardians Fear You", "擊倒 50 個守護者": "Defeat 50 guardians",
  "活著出來": "Made It Out Alive", "通關一般模式": "Beat Normal Mode",
  "困難也不難": "Hard Isn't Hard", "在困難難度通關": "Win on Hard",
  "從地獄回來": "Back from Hell", "在地獄難度通關": "Win on Hell",
  "往下看不到底": "No Bottom in Sight", "無盡模式到達第 10 層": "Reach floor 10 in Endless Mode",
  "深淵行者": "Abyss Walker", "無盡模式到達第 25 層": "Reach floor 25 in Endless Mode",
  "沒有盡頭": "No End", "無盡模式到達第 50 層": "Reach floor 50 in Endless Mode",
  "解咒師": "Curse Breaker", "完成 5 間詛咒房": "Clear 5 cursed rooms",
  "初嚐魔力": "First Taste of Mana", "第一次用藍量模式開局": "Start your first Mana Mode run",
  "撞出一條路": "Ram Your Way Through", "用身體衝撞擊倒 50 隻怪": "Defeat 50 monsters by ramming them",
  "一滴不剩": "Not a Drop Left", "MP 0 的時候打倒任何一隻 Boss": "Defeat any boss with 0 MP",
  "精打細算": "Every Drop Counts", "藍量模式通關（一般模式 3 層）": "Win a Mana Mode run (Normal Mode, 3 floors)",
  "魔力深淵": "Mana Abyss", "藍量模式＋無盡模式到第 10 層": "Reach floor 10 in Mana + Endless Mode",
  "地獄藍調": "Hell Blues", "藍量模式＋地獄難度通關": "Win in Mana Mode on Hell",
  "貴客": "Valued Customer", "在商店買 5 瓶 MP 藥水": "Buy 5 MP potions from shops",
  "健談": "Chatty", "一局裡跟 3 位 NPC 對話提升 MP 上限": "Raise your max MP by talking to 3 NPCs in one run",
  "泉水常客": "Spring Regular", "累計喝 10 次魔力泉": "Drink from Mana Springs 10 times",
  "幽幽藍光": "Wisp Blue", "藍量模式打倒幽幽之王": "Defeat the King of Wisps in Mana Mode",
  "敲門的人": "Knocking on the Door", "第一次花結晶挑戰幽幽之王": "Spend crystals to challenge the King of Wisps for the first time",
  "王冠落地": "The Crown Falls", "擊倒幽幽之王": "Defeat the King of Wisps",
  "幽幽之王的宿敵": "Nemesis of the King", "擊倒幽幽之王 5 次": "Defeat the King of Wisps 5 times",
  "物歸原主": "Returned to Owner", "從幽幽之王手上奪回武器 10 次": "Take back your weapon from the King of Wisps 10 times",
  "一把都沒丟": "Didn't Lose a Single One", "武器一次都沒被奪走，就擊倒幽幽之王": "Defeat the King of Wisps without having a weapon stolen",
  "鏡中的自己": "Your Own Reflection", "幽幽之王吸收了 10 層以上的天賦，還是把它打倒": "Defeat the King of Wisps after it absorbed 10+ relic stacks",
  "開箱狂": "Chest Fiend", "打開 20 個寶箱": "Open 20 chests",
  "木箱終結者": "Crate Crusher", "打破 200 個木箱": "Break 200 crates",
  "撿錢高手": "Penny Picker", "撿起 1,000 枚金幣": "Pick up 1,000 gold",
  "遺物收藏家": "Relic Collector", "拿到 100 個遺物": "Get 100 relics",
  "老主顧": "Loyal Customer", "在商店買 30 次東西": "Buy 30 things from shops",
  "全員到齊": "Full Roster", "買下全部 3 個角色": "Buy all 3 characters",
  "越來越強": "Getting Stronger", "永久升級合計 50 級": "Reach 50 total upgrade levels",
  "不屬於你的信": "A Letter Not Meant for You", "撿到第一張〈螢火與骰子〉的紙條": "Find your first \"Fireflies and Dice\" note",
  "拼到一半": "Halfway There", "找到 6 張〈螢火與骰子〉的紙條": "Find 6 \"Fireflies and Dice\" notes",
  "最長情的告白": "The Longest Confession", "找齊 12 張紙條，讀到最後一頁": "Find all 12 notes and read the last page",
  "鎖匠學徒": "The Locksmith's Apprentice", "在營地跟小禾說話": "Talk to Xiaohe at camp",
  "營火邊的閒話": "Campfire Gossip", "跟營地的 8 位鄰居都聊過天": "Chat with all 8 neighbors at camp",
  // 外觀
  "最初的潛淵裝。": "The original diving gear.",
  "苔石遊俠": "Moss Ranger", "苔綠斗篷的遊俠。技能時捲起一圈落葉。": "A ranger in a moss-green cloak. Skills whirl up a ring of leaves.",
  "霜晶騎士": "Frost Knight", "冰晶鎧甲。技能時炸開冰刺環與雪花。": "Ice-crystal armor. Skills burst into a ring of ice spikes and snowflakes.",
  "熔岩鬥士": "Magma Brawler", "角盔與熔岩紋。技能時噴出火焰環和火星。": "Horned helm and lava markings. Skills blast a ring of fire and sparks.",
  "夜影忍者": "Shadow Ninja", "紅圍巾的夜行者。技能時爆出煙幕，翻滾留下殘影。": "A night runner in a red scarf. Skills burst into a smoke screen; dashes leave afterimages.",
  "齒輪工程師": "Gear Engineer", "護目鏡和工具背包。技能時迸出電弧與齒輪。": "Goggles and a tool pack. Skills spark with arcs and gears.",
  "星辰術士": "Astral Mage", "尖帽長袍的術士。技能時灑下一圈星星。": "A mage in a pointed hat and robe. Skills scatter a ring of stars.",
  "螢火守燈人": "Firefly Lamplighter", "提著螢火蟲燈的旅人（紅寶石限定）。技能時放出一群螢火蟲，平常身邊也有微光。": "A traveler carrying a firefly lamp (ruby exclusive). Skills release a swarm of fireflies, and a soft glow follows you.",
  "虹彩幻影": "Prism Phantom", "會變色的稜鏡裝（紅寶石限定）。技能時擴散彩虹波紋，翻滾拖出彩虹。": "Color-shifting prism gear (ruby exclusive). Skills spread rainbow ripples; dashes trail a rainbow.",
  "深淵王冠": "Abyss Crown", "黑金王袍與王冠（紅寶石限定）。技能時展開虛空法陣與金色符文，身邊環繞暗紫光。": "A black-and-gold robe and crown (ruby exclusive). Skills unfold a void circle with golden runes, wrapped in a dark violet glow.",
});
// ---------------------------------------------------------------- NPC 台詞（依職業／進度）、營地
Object.assign(window.ABYSS_EN, {
  "見習生啊……第一次下來的人，眼睛都跟你一樣亮。": "A rookie… Everyone coming down for the first time has eyes as bright as yours.",
  "遊行者？你走路沒聲音，難怪我剛才沒發現你。": "A wanderer? You walk without a sound. No wonder I didn't notice you.",
  "火力克斯，你身上的火藥味從走廊另一頭就聞到了。": "Firex. I could smell the gunpowder on you from the other end of the hall.",
  "德魯伊……地底下也長得出你那些小東西嗎？": "A druid… Can those little things of yours even grow down here?",
  "你在流血。先喘口氣吧，這裡暫時安全。": "You're bleeding. Catch your breath. It's safe here, for now.",
  "你身上帶著 {0} 件遺物，走路不會叮噹響嗎？": "You're carrying {0} relics. Don't you jingle when you walk?",
  "你的魔力快見底了。泉水在哪，我也只知道個大概。": "Your mana's nearly gone. As for where the springs are, I only have a rough idea.",
  "藍光在你手上流動……省著點用，越深越難補。": "Blue light flows in your hands… Use it sparingly. It's harder to refill the deeper you go.",
  "又繞回來了？這是你第 {0} 次走過這裡。": "Back again? This is your trip number {0} through here.",
  "苔蘚底下有東西在動，小心腳邊。": "Something's moving under the moss. Watch your step.",
  "這裡冷得連說話都會結霜。再往下，就換成燙了。": "It's so cold here your words frost over. Further down, it turns scorching.",
  "熔岩的聲音像在呼吸。最下面那位，一直醒著。": "The lava sounds like breathing. The one at the bottom never sleeps.",
  "你下來好幾次了吧？每次倒下，地窖都記得你。": "You've been down here quite a few times, haven't you? The cellar remembers every time you fell.",
  "聽說有人好幾次帶著結晶活著出去。是你吧。": "I heard someone keeps making it out alive with crystals. That's you, isn't it?",
  "守門者們開始傳你的名字了。不是好話，但聽得出敬意。": "The gatekeepers have started passing your name around. Not kindly, but with respect.",
  "……你見過幽幽之王，而且回來了。": "…You've seen the King of Wisps, and you came back.",
  "鎖匠學徒 小禾": "Xiaohe, the Locksmith's Apprentice",
  "麻糬": "Mochi",
  "麻糬瞇起眼睛，沒有理你。": "Mochi narrows her eyes and ignores you.",
  "麻糬把頭轉開，看著那盞螢火蟲燈。": "Mochi turns away and watches the firefly lamp.",
  "麻糬打了個呵欠。": "Mochi yawns.",
  "麻糬讓你摸了一下。小禾看起來有點驚訝。": "Mochi lets you pet her once. Xiaohe looks a little surprised.",
  "有事嗎？我還得修幾把鎖。": "Need something? I still have a few locks to fix.",
  "別碰那隻貓，牠只讓一個人摸過。": "Don't touch the cat. She's only ever let one person pet her.",
  "下去的話，帶盞燈。下面很暗。": "If you're going down, take a lamp. It's dark down there.",
  "……這盞燈？不賣。": "…This lamp? Not for sale.",
  "以前也有人很喜歡收集這些小東西。": "Someone else used to love collecting little things like these, too.",
  "你在找那些紙條？……隨便你。": "You're looking for those notes? …Suit yourself.",
  "她寫字很醜，對吧。可是每一張我都收著。……本來都收著。": "Her handwriting was awful, wasn't it? But I kept every single note. …I used to.",
  "深淵會收走人弄丟的東西。福爾圖娜的老人都這麼說。": "The Abyss takes the things people lose. That's what the old folks of Fortuna say.",
  "她自己說她做飯天下第一。其實有時候很難吃……不過我每次都吃完了。": "She said she was the best cook in the world. Honestly, sometimes it was terrible… but I always finished it.",
  "如果你去荒原開方塊，小的那種，別嫌它小。": "If you go open blocks in the wasteland, don't look down on the little ones.",
  "她教我鹽放一小撮。我到現在還是抓不準。": "She taught me to use just a pinch of salt. I still can't get it right.",
  "麻糬以前不給任何人抱。她一來，牠就自己跳到她腿上。": "Mochi never let anyone hold her. The moment she came over, Mochi jumped right into her lap.",
  "她說過，要穿最好看的裙子來見我。": "She said she'd come see me in her prettiest dress.",
  "裁縫店那件裙子，七月才上架。她沒等到。": "That dress at the tailor's only went on sale in July. She didn't make it that long.",
  "你知道鴛鴦鍋嗎？她說她請客。……她還欠我一頓。": "Do you know split hotpot, half spicy, half mild? She said it was her treat. …She still owes me that meal.",
  "她怕我看到她生病的樣子。我寧願她讓我陪著，就算只是坐在旁邊。": "She was afraid of me seeing her sick. I'd rather she'd let me stay with her, even just sitting beside her.",
  "謝謝你把它們都找回來。": "Thank you for bringing them all back.",
  "我現在每天早上，還是會先看一下門縫。……習慣了。": "Every morning I still check under the door first. …Old habit.",
  "這盞燈我會一直點著。下面上來的人，看到就知道到了。": "I'll keep this lamp lit. Anyone climbing up from below will see it and know they've made it.",
  "下次回來，我煮東西給你吃。……鹽我會少放一點。": "Next time you're back, I'll cook for you. …I'll go easy on the salt.",
  "麵包師莉拉": "Lila the Baker",
  "她以前每天都會買兩個蜂蜜麵包。一個自己吃，一個用紙包好。": "She used to buy two honey buns every day. One for herself, and one wrapped up in paper.",
  "小禾那孩子以前每天早上都在門口站一下，看門縫。現在也還是。": "That boy Xiaohe used to stand at his door every morning and check under it. He still does.",
  "說書人帕洛": "Palo the Storyteller",
  "以前最前排總有兩個人，現在空了一個。": "There used to be two people in the front row. Now one seat is empty.",
  "《螢火騎士》的結局我改了三次。怎麼改，都覺得對不起那兩個聽眾。": "I've rewritten the ending of \"The Firefly Knight\" three times. However I change it, I feel I've let those two listeners down.",
  "織布的薇絲": "Wes the Weaver",
  "那件螢火裙啊，有人訂了，說不用包裝。": "That firefly dress? Someone ordered it. Said there was no need to wrap it.",
  "她來量過一次尺寸。說是兩年後要穿，叫我別告訴任何人。": "She came in once to be measured. Said she'd wear it in two years, and asked me not to tell anyone.",
  "神殿看守奧蘿": "Auro the Temple Keeper",
  "那個女孩以前常去命運之心旁邊。她只許了一個很小的願望。": "That girl often came to sit by the Heart of Fate. She only ever made one very small wish.",
  "命運之心跳得快的那幾天，她都不來。我後來才知道為什麼。": "On days when the Heart of Fate beat fast, she never came. Only later did I understand why.",
  "奶奶米拉": "Grandma Mira",
  "心跟著命運之心一起跳的人，會比較累。我年輕時見過一個，就是銀鈴那孩子。": "People whose hearts beat along with the Heart of Fate tire easily. I've only met one in my life: that girl Yinling.",
  "那孩子笑起來很大聲。整條街都聽得到。現在街上安靜多了。": "That girl laughed so loud the whole street could hear. The street is much quieter now.",
  "鄰居小米": "Mimi next door",
  "鎖匠家的貓叫麻糬，誰都不給摸，只會趴在織燈坊的窗台上。": "The locksmith's cat is called Mochi. She won't let anyone pet her, and just lies on the windowsill of the Lantern Weavery.",
  "小禾最近開始自己做飯了。每次都很鹹，我聞得出來。": "Xiaohe has started cooking for himself lately. It's always too salty. I can smell it.",
  "拾荒者老凱": "Old Kai the Scavenger",
  "她弟弟石頭來過一次，把一袋騎士面具放在小禾門口，什麼都沒說就走了。": "Her little brother Stone came by once, left a bag of knight masks at Xiaohe's door, and walked away without a word.",
  "下面的房間裡偶爾有螢火蟲。那不是深淵的東西，是從燈裡飛下去的。": "Sometimes there are fireflies in the rooms below. They don't belong to the Abyss. They flew down from the lamp.",
  "診所的學徒": "The Clinic Apprentice",
  "醫生說，那種病不是誰的錯。也不是多愛一點就會好。": "The doctor said that illness was nobody's fault. And loving someone more doesn't cure it.",
  "小禾來問過，是不是他早點發現就好了。醫生跟他說：不是的。": "Xiaohe came and asked if it would have helped if he'd noticed sooner. The doctor told him: no, it wouldn't.",
  "春．相遇": "Spring · Meeting", "夏．日常": "Summer · Days", "秋．約定": "Autumn · The Promise", "冬．螢火": "Winter · Fireflies", "尾聲": "Epilogue",
  "也許在某間清空的房間角落": "Maybe in the corner of a cleared room",
  "也許藏在某個木箱裡": "Maybe hidden in a crate",
  "也許在寶藏房的寶箱旁邊": "Maybe beside a chest in a treasure room",
  "也許在商人的櫃台下面": "Maybe under the merchant's counter",
  "也許在詛咒解除之後": "Maybe after a curse is lifted",
  "也許在守護者倒下的地方": "Maybe where a guardian fell",
});
// ---------------------------------------------------------------- 支線故事〈螢火與骰子〉"Fireflies and Dice"（忠實翻譯，保留語氣）
Object.assign(window.ABYSS_EN, {
  "布告欄上的紙條": "A Note on the Notice Board",
  "清空的房間角落，螢火蟲停在一張紙上": "In the corner of a cleared room, a firefly resting on a sheet of paper",
  "那兩張螢火蟲燈的畫，可以給我嗎？我用一顆金粒換。\n\n（下面是另一個人的字）\n兄弟，畫拿去，金粒你留著吧。": "Could I have those two drawings of firefly lamps? I'll trade you a gold nugget.\n\n(Below, in someone else's handwriting)\nTake the drawings, brother. Keep your nugget.",
  "寫給「兄弟」的回信": "A Reply to \"Brother\"",
  "被打破的木箱裡，夾在稻草中間": "Inside a smashed crate, tucked into the straw",
  "兄弟：\n你那天戴著兜帽，整晚只比手勢，我就當你是不愛講話的傢伙。\n明天還去荒原嗎？我請你喝麥茶。\n——小禾\n\n（紙的背面，另一個人的字，寫得很用力：）\n好啊，兄弟。\n（旁邊畫了一個在偷笑的臉。）": "Brother,\nYou wore your hood all evening and only talked with your hands, so I figured you just weren't the talkative type.\nGoing to the wasteland again tomorrow? Barley tea's on me.\n—Xiaohe\n\n(On the back, in another hand, pressed hard into the paper:)\nSure thing, brother.\n(Next to it, a little face trying not to laugh.)",
  "荒原的收穫清單": "A Wasteland Harvest List",
  "寶箱旁邊，被壓在一枚舊骰子底下": "Beside a chest, pinned under an old die",
  "（小禾的字）\n\n今天跟戴兜帽的那傢伙去荒原開幸運方塊。\n我們都很爛，只敢開沒人要的小方塊。\n\n我開到一顆紅色的大獎，沒告訴他。\n他撿了一百多顆小金粒，高興得在原地轉圈。\n\n……大概明天就不會再見面了吧。": "(Xiaohe's handwriting)\n\nWent to the wasteland today with that hooded guy to open lucky blocks.\nWe're both hopeless, so we only dared open the little blocks nobody wants.\n\nI got a big red jackpot and didn't tell him.\nHe picked up a hundred-something tiny gold nuggets and spun around on the spot, he was so happy.\n\n…I probably won't see him again after tomorrow.",
  "門縫裡的紙條": "A Note Under the Door",
  "早安！今天吃了莉拉的蜂蜜麵包，擲到了六。\n你家的貓好胖，可以摸嗎？以後我要摸。\n\n（背面，小禾的字：嗯。）\n\n——\n\n早安。你回「嗯」已經回十天了喔。\n沒關係，我會一直寫到你回兩個字為止。\n\n（背面：……早安。）": "Good morning! Had one of Lila's honey buns today and rolled a six.\nYour cat is so chubby. Can I pet her? Someday I'm going to.\n\n(On the back, in Xiaohe's handwriting: \"Mm.\")\n\n—\n\nGood morning. You've answered \"Mm\" for ten days straight now.\nThat's fine. I'll keep writing until you answer with two words.\n\n(On the back: \"…Good morning.\")",
  "說書會的票根": "A Storytelling Ticket Stub",
  "商人的櫃台下面，和零錢收在一起": "Under the merchant's counter, kept with the loose change",
  "《螢火騎士》第三十二回。兩張。\n\n他說我的錢都拿去買騎士面具了。我說對啊，所以這次換你請。\n\n「我們從來不知道那天看見的花叫什麼名字。」\n帕洛今天講到這句，他假裝打呵欠。\n我有看到，他眼睛紅紅的。": "\"The Firefly Knight,\" Chapter 32. Two tickets.\n\nHe said all my money goes on knight masks. I said yep, so this time it's your treat.\n\n\"We never did learn the name of the flower we saw that day.\"\nWhen Palo read that line today, he pretended to yawn.\nI saw it, though. His eyes were red.",
  "一張食譜": "A Recipe",
  "清空的房間角落，紙上有一點油漬": "In the corner of a cleared room, the paper has a small grease stain",
  "番茄炒蛋：蛋先炒、先起鍋。番茄出汁再下蛋。\n鹽一小撮——一小撮！不是一把！\n\n禾寶你做菜不准偷懶，多做就會了。\n\n還有，你吃辣嗎？不吃？\n那以後吃火鍋點鴛鴦鍋，我請客，不准跟我搶。\n\n——阿銀\n（這是她第一次在紙條上署名。）": "Tomato and egg stir-fry: cook the eggs first and take them out. When the tomatoes go juicy, put the eggs back in.\nA pinch of salt. A PINCH! Not a handful!\n\nHebao, no slacking in the kitchen. You'll get it if you keep cooking.\n\nAlso, do you eat spicy food? No?\nThen next time we get hotpot, we'll order the split pot, half spicy, half mild. My treat. Don't you dare fight me for the bill.\n\n—Ah-Yin\n(The first time she signed one of her notes.)",
  "一張畫了貓的紙": "A Drawing of a Cat",
  "被打破的木箱裡，摺成一隻貓的形狀": "Inside a smashed crate, folded into the shape of a cat",
  "他說要拿他的骰子換我的麻糬。\n\n那我拿我自己跟你換你的貓，好不好？\n\n（紙角畫了一隻很胖的貓，和兩個牽著手的小人。\n其中一個小人戴著兜帽，下面寫著：是女生喔，笨蛋。）": "He said he'd trade his dice for my Mochi.\n\nThen how about I trade myself for your cat?\n\n(In the corner, a drawing of a very fat cat and two little figures holding hands.\nOne of them wears a hood. Underneath it says: I'm a girl, you dummy.)",
  "說好的兩年": "The Two Years We Promised",
  "清空的房間角落，紙被摺得很小很小": "In the corner of a cleared room, folded very, very small",
  "昨天你說我們還小，說你要負責。\n……講得好像我要跟你借錢一樣。\n\n那我們說好了：再等兩年。\n到時候我穿最好看的裙子來見你，你不准看呆。\n\n（背面，小禾的字：我才不會看呆。）\n（下面又補了一行，更小的字：大概會。）": "Yesterday you said we're still young, and that you want to do this properly.\n…You made it sound like I was asking you for a loan.\n\nThen it's a promise: we wait two more years.\nWhen the time comes, I'll come see you in my prettiest dress, and you're not allowed to stare.\n\n(On the back, in Xiaohe's handwriting: I won't stare.)\n(Below it, a line added in even smaller writing: I probably will.)",
  "診所的手記（抄本）": "Clinic Notes (Copy)",
  "詛咒解除後的地上，跟著一陣很慢的心跳聲出現": "On the floor after a curse is lifted, appearing along with a very slow heartbeat",
  "病人：銀鈴，十九歲。\n心跳與星球中心的「命運之心」同步。它跳得越快，她的心越累。\n建議：多休息，少擲骰。\n\n醫生附註：這種病沒有藥能治。能做的，是讓她少受點苦、讓身邊的人多陪陪她。\n撐不過二十五歲，我已經告訴她了。\n\n她只問我，二十五歲以前，可不可以穿裙子跳舞。\n她也拜託我，先別告訴那個鎖匠家的孩子。\n我答應了。我不確定這樣對不對。": "Patient: Yinling, age 19.\nHer heartbeat is synchronized with the Heart of Fate at the planet's core. The faster it beats, the more her heart tires.\nAdvice: rest more, roll dice less.\n\nDoctor's note: no medicine can cure this. What we can do is ease her suffering and let the people around her spend more time with her.\nShe will not live past twenty-five. I have already told her.\n\nAll she asked was whether, before twenty-five, she could still dance in a dress.\nShe also asked me not to tell the locksmith's boy yet.\nI agreed. I'm not sure it was the right thing to do.",
  "出門前的紙條": "A Note Left Before Leaving",
  "守護者倒下的地方，傳送門的光照著它": "Where a guardian fell, lit by the portal's glow",
  "禾寶，我要去城外找朋友玩幾天。\n你今天早點睡，不准熬夜。回來給你帶好吃的。\n\n（那天晚上她特別黏人，一直催我早點睡。）\n（半夜我醒過來，夢到自己從樓梯踩空。）\n（我以為只是作夢。）": "Hebao, I'm going to visit friends outside the city for a few days.\nGo to bed early tonight. No staying up late. I'll bring you back something tasty.\n\n(That night she was especially clingy, and kept telling me to get to sleep.)\n(I woke up in the middle of the night, dreaming I'd missed a step on the stairs.)\n(I thought it was only a dream.)",
  "門縫裡的最後一封信": "The Last Letter Under the Door",
  "守護者倒下的地方，信封上壓著一片乾掉的螢火蟲翅膀": "Where a guardian fell, a dried firefly wing pressed onto the envelope",
  "禾寶：\n\n對不起，我騙了你。我不是去找朋友，是去城外的療養院。醫生說，這個雨季我的心就撐不住了。\n\n我不是不想見你。我只是不想讓你記住我一天比一天虛弱的樣子。\n我知道這樣對你不公平。你一定會生氣，說你寧願陪在我旁邊。\n對不起，我還是太膽小了。\n\n謝謝你這些日子陪我說話、聽我胡鬧。\n我答應過要穿最好看的裙子來見你——這次先欠著。\n\n要好好吃飯。鹽一小撮，記得嗎？\n\n——阿銀": "Hebao,\n\nI'm sorry. I lied to you. I didn't go to see friends. I went to the sanatorium outside the city. The doctor says my heart won't make it through this rainy season.\n\nIt's not that I don't want to see you. I just don't want you to remember me getting weaker day by day.\nI know that isn't fair to you. You'll be angry, and say you'd rather have stayed by my side.\nI'm sorry. I'm still too much of a coward.\n\nThank you for all these days of talking with me and putting up with my nonsense.\nI promised to come see you in my prettiest dress. I'll have to owe you that one.\n\nEat properly. A pinch of salt, remember?\n\n—Ah-Yin",
  "窗台上的螢火裙": "The Firefly Dress on the Windowsill",
  "商人的櫃台下面，是一張被雨淋過的訂單": "Under the merchant's counter, a rain-soaked order slip",
  "螢火裙，一件。七月上架。\n訂的人：小禾。\n送到：織燈坊二樓，靠窗的那張椅子上。\n\n（備註，織布的薇絲的字：他付了錢，說不用包裝。他說她會想直接穿。）\n\n（訂單背面，石頭的字：\n姊姊走的那天早上，叫我把這個拿給你。是她最喜歡的那頂兜帽。\n她說你冬天老是忘記戴帽子。）": "One firefly dress. On sale in July.\nOrdered by: Xiaohe.\nDeliver to: the Lantern Weavery, second floor, the chair by the window.\n\n(A note in Wes the Weaver's handwriting: He paid and said no wrapping. He said she'd want to wear it right away.)\n\n(On the back of the slip, in Stone's handwriting:\nThe morning my sister left, she told me to give you this. It's her favorite hood.\nShe said you always forget to wear a hat in winter.)",
  "一張很鹹的紙": "A Very Salty Note",
  "集齊十二張之後，手記最後一頁自己多了這一張": "After all twelve were collected, this one appeared by itself on the journal's last page",
  "我現在會做六道菜了。都是她教的。\n可是不管怎麼做，都太鹹。\n\n那天晚上她說要拿自己跟我換麻糬，我以為她在開玩笑。\n哪有女孩子會拿自己去換一隻貓。\n——那是她說過最長、最長的一句告白。\n\n如果能重來，我想跟她說：生病不用一個人扛。\n我不怕看到你虛弱的樣子，我只怕你一個人。\n\n那盞螢火蟲燈，我還點在深淵口。\n她說過，走夜路的人看到燈，就知道有人在等。\n現在換我等。不是等她回來，是等每一個從下面爬上來的人。\n\n謝謝你們把她的字帶回來。\n阿銀，我好想你。我會好好吃飯。": "I can cook six dishes now. She taught me every one.\nBut no matter what I do, they all come out too salty.\n\nThat night she said she'd trade herself for Mochi, I thought she was joking.\nWhat girl trades herself for a cat?\n—That was the longest, longest confession she ever made.\n\nIf I could do it over, I'd tell her: you don't have to carry an illness alone.\nI'm not afraid of seeing you weak. I'm only afraid of you being alone.\n\nI still keep that firefly lamp lit at the mouth of the Abyss.\nShe once said that people walking at night see a lamp and know someone is waiting.\nNow it's my turn to wait. Not for her to come back, but for everyone who climbs up from below.\n\nThank you all for bringing her words back.\nAh-Yin, I miss you so much. I'll eat properly.",
});
Object.assign(window.ABYSS_EN, { "深淵房間": "Abyss Rooms" });

// ---------------------------------------------------------------- net.js 連線錯誤
Object.assign(window.ABYSS_EN, {
  "載入 PeerJS 失敗": "Couldn't load PeerJS",
  "找不到這個房間": "Room not found",
  "房間代碼撞到了，請再按一次": "That room code is taken. Please try again",
  "連不上房間（代碼錯誤，或雙方網路不允許直連）": "Can't connect to the room (wrong code, or a network blocks direct connections)",
  "找不到這個房間，請確認代碼": "Room not found. Please check the code",
  "連線失敗：": "Connection failed: ",
});
// ---------------------------------------------------------------- 伺服器（server/abyss_api.py）回的錯誤訊息：遊戲端用 i18nAny 翻
Object.assign(window.ABYSS_EN, {
  "太頻繁了，請稍後再試": "Too many requests. Please try again later",
  "建立帳號太多次了，請一小時後再試": "Too many accounts created. Please try again in an hour",
  "帳號碼錯太多次了，請 10 分鐘後再試": "Too many wrong account codes. Please try again in 10 minutes",
  "找不到這個帳號碼": "Account code not found",
  "已經滿級了": "Already at max level",
  "結晶不足": "Not enough crystals",
  "紅寶石不足": "Not enough rubies",
  "不認得的項目": "Unknown item",
  "開局太頻繁了": "Starting runs too quickly",
  "這一局沒有在伺服器登記（可能已經結算過）": "This run isn't registered on the server (it may already have been saved)",
  "不認得的紙條": "Unknown note",
  "這一局撿到的紙條太多或太快了": "Too many notes picked up this run, or too quickly",
  "稍後再試": "Please try again later",
});
// ---------------------------------------------------------------- 12-01 結算畫面大改
Object.assign(window.ABYSS_EN, {
  "🔄 再來一局": "🔄 Play Again",
  "返回主選單": "Main Menu",
  "提供遊戲意見": "Send Feedback",
  "支持遊戲開發": "Support the Game",
});
// ---------------------------------------------------------------- 12-01 終焉難度 Doom
Object.assign(window.ABYSS_EN, {
  "⟲ 被傳送了！": "⟲ Teleported!",
  "紅寶石不足：解鎖「{0}」要 {1} 顆（你有 {2}）。達成成就就能拿到紅寶石。": "Not enough rubies: unlocking {0} costs {1} (you have {2}). Earn rubies by unlocking achievements.",
  "<b>🔒 {0}</b><span>🔴 {1} 解鎖</span>": "<b>🔒 {0}</b><span>Unlock: 🔴 {1}</span>",
  "｜☠ 怪物移動速度 ×{0}、攻擊速度 ×{1}，部分怪物會瞬移，被怪打中會被隨機傳送": " | ☠ Monster move speed ×{0}, attack speed ×{1}. Some monsters teleport, and monster hits teleport you to a random spot",
  "終焉": "Doom", "終焉難度": "Doom",
  "踏入終焉": "Into the Doom", "第一次用終焉難度開局": "Start your first Doom run",
  "終焉初陣": "First Blood of Doom", "在終焉難度打倒任何一隻 Boss": "Defeat any boss on Doom",
  "時空亂流": "Spacetime Turbulence", "在終焉難度累計被傳送 50 次": "Get teleported 50 times on Doom",
  "屠戮終焉": "Doom Slayer", "在終焉難度累計擊倒 500 隻怪物": "Defeat 500 monsters on Doom",
  "全身而退": "Walked Away Clean", "在終焉難度打完 Boss 後成功撤離": "Extract after beating a boss on Doom",
  "終焉生還者": "Doom Survivor", "在終焉難度通關（一般模式 3 層）": "Win on Doom (Normal Mode, 3 floors)",
  "終焉常客": "Doom Regular", "在終焉難度通關 5 次": "Win on Doom 5 times",
  "枯竭的終焉": "Doom Run Dry", "終焉難度＋藍量模式通關": "Win on Doom in Mana Mode",
  "終焉之下": "Beneath the Doom", "終焉難度＋無盡模式到第 10 層": "Reach floor 10 on Doom in Endless Mode",
  "終焉王座": "Throne of Doom", "在終焉難度打倒幽幽之王": "Defeat the King of Wisps on Doom",
});
// ---------------------------------------------------------------- 12-01 暫停畫面操作說明
Object.assign(window.ABYSS_EN, {
  "（按「技能」按鈕施放）": " (tap the \"Skill\" button to use)",
  "（按 R 鍵施放）": " (press R to use)",
});
// 12-02 貪心賭注：第一層提示、撤離畫面的賭注、戰績卡
Object.assign(window.ABYSS_EN, {
  "💎 打倒這層的守護者後：帶著結晶撤離，還是賭一把繼續深入？": "💎 Beat this floor's guardian, then choose: extract with your crystals, or gamble and go deeper?",
  "本局結晶 {0}。撤離就全部帶走；繼續深入要選一個危險修飾，之後結晶倍率提高，但倒下會失去 {1} 結晶（只剩 30%）。": "Crystals this run: {0}. Extract to keep them all. Going deeper adds a danger modifier and raises the crystal multiplier, but if you fall you lose {1} crystals (only 30% kept).",
  "<div class=\"ic\">⇧</div><b>撤離</b><span>穩穩帶走 {0} 結晶，結束這一局</span>": "<div class=\"ic\">⇧</div><b>Extract</b><span>Safely keep {0} crystals and end the run</span>",
  "<div class=\"ic\">⇩</div><b>深入：{0}</b><span>{1}</span><span style=\"color:#ff9a9a\">倒下只剩 {2} 結晶</span>": "<div class=\"ic\">⇩</div><b>Go deeper: {0}</b><span>{1}</span><span style=\"color:#ff9a9a\">If you fall: only {2} crystals left</span>",
  "通關！": "Cleared!",
  "撤離成功・帶回 {0} 結晶": "Extracted with {0} crystals",
  "倒下了・只帶回 {0} 結晶": "Fell — kept only {0} crystals",
  "・無盡模式": " · Endless",
  "・藍量模式": " · Mana mode",
  "{0}{1}{2}　到達第 {3} 層": "{0}{1}{2} · Reached floor {3}",
  "擊殺 {0}　時間 {1}:{2}": "Kills {0} · Time {1}:{2}",
  "打完 Boss，帶走還是賭下去？": "Beat the boss — take the loot, or risk it all?",
  "深淵房間 Abyss Rooms：https://abyss.wujiegames.com": "Abyss Rooms: https://abyss.wujiegames.com",
  "📸 分享戰績": "📸 Share my run",
});
// 12-02 greed altar + weekly leaderboard
Object.assign(window.ABYSS_EN, {
  "無盡": "Endless",
  "一般": "Normal",
  "🥇 本週{0}排行第 {1} 名": "🥇 #{1} on this week's {0} board",
  "讀取中…": "Loading…",
  "排行榜讀取失敗，等一下再試": "Couldn't load the leaderboard, try again later",
  "本週從 {0} 開始，每週一 00:00（台灣時間）重置": "This week started {0}; resets every Monday 00:00 (Taiwan time)",
  "你目前第 {0} 名": "You're #{0}",
  "你這週還沒上榜": "You're not on the board yet this week",
  "這週還沒有人上榜：帶著結晶活著撤離就能上榜！": "Nobody's on the board yet this week. Extract alive with crystals to get on it!",
  "{0} 層": "{0} floors",
  "<b>{0}</b><span></span><small>{1}　{2}</small><i>{3} 💎</i>": "<b>{0}</b><span></span><small>{1} · {2}</small><i>{3} 💎</i>",
  "無名冒險者#": "Nameless Adventurer #",
  "✔ 暱稱改成「{0}」": "✔ Nickname set to \"{0}\"",
  "✔ 已改回匿名": "✔ Back to anonymous",
  "☠ 你接受了貪婪的詛咒：這層怪物更強，Boss 結晶 ×2！": "☠ You took the Curse of Greed: tougher enemies on this floor, boss crystals ×2!",
  "祭壇已接受詛咒": "Curse accepted",
  "☠ 貪婪祭壇": "☠ Altar of Greed",
  "站上去 1.5 秒：這層怪物更強、Boss 結晶 ×2": "Stand here 1.5s: tougher enemies this floor, boss crystals ×2",
  "🥇 本週排行": "🥇 Weekly Board",
  "🥇 本週排行：單局帶回最多結晶": "🥇 Weekly Board: Most Crystals Brought Back in One Run",
  "一般模式": "Normal",
  "無盡模式": "Endless Mode",
  "儲存暱稱": "Save nickname",
  "排行榜暱稱（可不填）": "Leaderboard nickname (optional)",
  "今天改名太多次了，明天再試": "Too many name changes today, try again tomorrow",
  "暱稱只能用 1～12 個中文、英文、數字或底線，也不能有不雅字": "Nicknames must be 1-12 letters, digits, underscores or Chinese characters, with no rude words",
});Object.assign(window.ABYSS_EN, { "☠ 貪婪詛咒：這層 Boss 結晶 ×2": "☠ Curse of Greed: boss crystals ×2 this floor" });

// 12-02 artifacts (神器) + collection codex
Object.assign(window.ABYSS_EN, {
  "肘飛！": "Swept!",
  "📚 圖鑑新增：{0}": "📚 New in collection: {0}",
  "📚 收藏圖鑑（{0} / {1}）": "📚 Collection ({0} / {1})",
  "✦ 帶著{0}": "✦ Carrying {0}",
  "神器": "Artifacts",
  "武器": "Weapons",
  "遺物": "Relics",
  "怪物": "Monsters",
  "首領": "Bosses",
  "瞬發激光，穿透整條直線": "Instant beam that pierces the whole line",
  "穿牆飛行，持續電擊附近的敵人": "Flies through walls and keeps zapping nearby enemies",
  "光球環繞身邊，可以擋子彈": "Orbs circle you and block bullets",
  "近戰揮砍，可以斬斷子彈": "Melee swing that cuts bullets",
  "電流連鎖 {0} 個敵人": "Lightning chains to {0} enemies",
  "命中讓敵人變慢": "Hits slow enemies down",
  "子彈反彈 {0} 次": "Bullets bounce {0} times",
  "子彈穿透 {0} 個敵人": "Bullets pierce {0} enemies",
  "命中會爆炸": "Explodes on hit",
  "傷害 {0}{1}・射速 {2}": "DMG {0}{1} · Rate {2}",
  "死掉會分裂": "Splits when it dies",
  "會支援身邊的怪物，先打它": "Supports nearby monsters - take it out first",
  "可以穿牆": "Moves through walls",
  "不怕岩漿": "Immune to lava",
  "血量 {0}・移動速度 {1}": "HP {0} · Speed {1}",
  "藏在幽幽之境的王，會偷走你的武器": "The king hiding in the Hollow Realm - steals your weapons",
  "第 {0} 層的守護者": "Guardian of floor {0}",
  "血量 {0}": "HP {0}",
  "已收藏 {0} / {1}　拿過的武器、遺物和遇過的怪物都會留在這裡": "Collected {0} / {1} - every weapon and relic you've held and every monster you've met stays here",
  "？？？": "???",
  "💎 {0} 買下（之後每局開場都能帶）": "Buy for 💎 {0} (bring it into every run)",
  "結晶不足：還差 {0} 顆": "Not enough crystals: {0} short",
  "✔ 開場會帶著它（點一下改成不帶）": "✔ Bringing it into runs (tap to leave it home)",
  "開場不帶（點一下改成帶著它）": "Leaving it home (tap to bring it into runs)",
  "也可能在冒險途中清完房間時極低機率撿到（只能用在那一局）。": "There's also a tiny chance to find one when you clear a room (it only lasts for that run).",
  "✦ 傳說中的神器出現了：{0}！": "✦ A legendary artifact appeared: {0}!",
  "✦ {0}：{1}（{2}）{3}": "✦ {0}: {1} ({2}){3}",
  "神器•掃帚": "Artifact • Broom",
  "掃一下就把敵人擊飛到很遠的地方，但完全不會造成傷害": "One sweep sends enemies flying far away - but deals no damage at all",
  "可以把敵人肘飛喔！": "Elbow them out of the room!",
  "圖鑑": "Collection",
  "武器愛好者": "Weapon Fan",
  "拿過 5 種不同的武器": "Hold 5 different weapons",
  "移動軍火庫": "Walking Armory",
  "拿過全部 17 種武器": "Hold all 17 weapons",
  "遺物收藏家": "Relic Collector",
  "拿過 10 種不同的遺物": "Hold 10 different relics",
  "深淵博物館": "Abyss Museum",
  "拿過全部 23 種遺物": "Hold all 23 relics",
  "怪物觀察員": "Monster Watcher",
  "遇過 10 種不同的怪物": "Meet 10 different monsters",
  "深淵生態學家": "Abyss Ecologist",
  "遇過全部 21 種怪物": "Meet all 21 monsters",
  "首領全圖鑑": "Boss Dex Complete",
  "遇過全部 4 位首領": "Meet all 4 bosses",
  "神器持有者": "Artifact Bearer",
  "第一次拿到神器": "Get an artifact for the first time",
  "深淵清潔隊": "Abyss Cleanup Crew",
  "用神器•掃帚把怪物肘飛 100 次": "Sweep monsters away 100 times with the Artifact • Broom",
});Object.assign(window.ABYSS_EN, { "📚 收藏圖鑑": "📚 Collection" });
Object.assign(window.ABYSS_EN, { "☁ 網路不穩，重新結算中…": "☁ Connection is unstable, retrying…", "⚠ 現在連不到伺服器，結晶先存在這台裝置，下次打開遊戲會自動補存。": "⚠ Can't reach the server right now. Your crystals are kept on this device and will be saved next time you open the game.", "☁ 補存了上次沒存到的結晶 {0} 顆": "☁ Saved {0} crystals from your last run" });

Object.assign(window.ABYSS_EN, { "究極簡單": "Ultra Easy", "兆": "T", "⚠ 究極簡單模式不能開無盡模式，先換成普通以上的難度。": "⚠ Endless Mode isn't available on Ultra Easy. Pick Normal or higher first.", "⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；結晶 ×{0}、不能開無盡、不上排行榜、不算成就｜": "⭐ Recommended for your first run! Relics stack multiplicatively with higher caps - the more you stack, the crazier it gets. Crystals ×{0}, no Endless Mode, no leaderboard, no achievements | " });
Object.assign(window.ABYSS_EN, { "偵測到你在舊網址用的帳號碼 {0}。\n要換成它嗎？（這台裝置目前的帳號碼是 {1}，換掉前可以先記下來）": "Found the account code you used on the old address: {0}.\nSwitch to it? (This device currently uses {1}. Write it down first if you want to keep it.)", "🔒 已搬到加密連線的新網址，帳號和結晶都在": "🔒 Moved to the new secure address. Your account and crystals are all here" });
Object.assign(window.ABYSS_EN, { "💎 本局 {0} 顆 × 30% = 帶回 {1} 顆（撤離或通關可以全部帶走）": "💎 This run {0} × 30% = {1} brought back (extract or clear to keep all of it)", "⇧ 打倒這層的守護者後，可以選「帶著結晶撤離」或「賭一把繼續深入」": "⇧ After you beat this floor's guardian, you choose: extract with your crystals, or gamble and go deeper", "✦ 結晶夠買{0}了（{1}），去大廳收藏圖鑑看看": "✦ You can afford {0} now ({1}). Check the Collection in the lobby", "✦ 離{0}（{1}）還差 {2} 顆": "✦ {2} more crystals for {0} ({1})", "⬆ 現在就買得起升級「{0}」（{1}）": "⬆ You can buy the upgrade \"{0}\" now ({1})", "⬆ 下一個升級「{0}」還差 {1} 顆": "⬆ {1} more crystals for the upgrade \"{0}\"", "📚 收藏圖鑑 {0} / {1}": "📚 Collection {0} / {1}" });
Object.assign(window.ABYSS_EN, { "💡 左手搖桿移動，右邊按鈕射擊；「翻滾」可以閃開攻擊": "💡 Left stick to move, buttons on the right to shoot; Roll dodges attacks", "💡 WASD 移動、滑鼠瞄準按住射擊、空白鍵翻滾、Q 換武器、E 互動": "💡 WASD to move, aim and hold the mouse to shoot, Space to roll, Q to swap weapons, E to interact", "💡 被打到了？按「翻滾」，翻滾的時候不會受傷": "💡 Got hit? Tap Roll. You can't be hurt while rolling", "💡 被打到了？按空白鍵翻滾，翻滾的時候不會受傷": "💡 Got hit? Press Space to roll. You can't be hurt while rolling", "💡 門開了：走到門口去下一間，右上角小地圖看得到還沒去過的房間": "💡 Doors are open: walk through to the next room. The minimap (top right) shows rooms you haven't visited" });
Object.assign(window.ABYSS_EN, { "⇧ 撤離成功": "⇧ Extracted", "帶回的結晶": "Crystals brought back", "帶回的結晶（倒下只留 30%）": "Crystals brought back (30% kept on death)", "到達第 {0} 層　擊殺 {1}　時間 {2}:{3}": "Floor {0}   Kills {1}   Time {2}:{3}", "手機打開網頁就能玩・最多 4 人連線": "Play in your phone browser · up to 4 player co-op", "遺物": "Relics" });
Object.assign(window.ABYSS_EN, { "📅 今日挑戰第 {0} 名": "📅 Daily Challenge rank #{0}", "（📅 每日挑戰）": " (📅 Daily Challenge)", "今天 {0}（台灣時間）全服同一張地圖，普通難度、不套永久升級，比誰最快通關；{1} 人挑戰過": "Today {0} (Taiwan time): everyone plays the same map on Normal with no permanent upgrades. Fastest clear wins. {1} players so far", "你今天還沒挑戰": "You haven't tried today", "今天還沒有人挑戰：大廳按「📅 每日挑戰」搶第一！": "Nobody has tried yet today. Hit \"📅 Daily Challenge\" in the lobby and take first place!", "🏆 通關": "🏆 Cleared", "到第 {0} 層": "Reached floor {0}", "⚠ 每日挑戰只能一個人玩（離開連線房間再按）。": "⚠ The Daily Challenge is solo only (leave the co-op room first).", "📅 每日挑戰": "📅 Daily Challenge", "📅 每日挑戰：全服同一張地圖，比誰最快通關": "📅 Daily Challenge: same map for everyone, fastest clear wins", "📅 今日挑戰": "📅 Today", "你目前第 {0} 名": "You are #{0}" });
Object.assign(window.ABYSS_EN, { "🌑 今日深淵：{0}（{1}）": "🌑 Today's Abyss: {0} ({1})", "🌑 今日深淵：{0}（{1}）・每天台灣時間 00:00 換": "🌑 Today's Abyss: {0} ({1}) · changes daily at 00:00 Taiwan time", "結晶潮汐": "Crystal Tide", "結晶 +10%": "Crystals +10%", "金幣雨": "Gold Rain", "金幣掉落 +30%": "Coin drops +30%", "菁英出沒": "Elite Hunt", "菁英怪 +10%，結晶 +5%": "Elites +10%, crystals +5%", "火力日": "Firepower Day", "傷害 +10%": "Damage +10%", "疾風日": "Gale Day", "移動速度 +10%": "Move speed +10%", "生命之泉": "Spring of Life", "補血掉落 +50%": "Healing drops +50%", "狂暴深淵": "Raging Abyss", "怪物血量 +15%，結晶 +15%": "Monster HP +15%, crystals +15%" });
Object.assign(window.ABYSS_EN, { "⭐ 究極簡單＋無盡：不給結晶，盡情疊到爆吧！": "⭐ Ultra Easy + Endless: no crystals, just stack until it gets ridiculous!", "⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；結晶 ×{0}（無盡模式不給結晶）、不上排行榜、不算成就｜": "⭐ Recommended for your first run! Relics stack multiplicatively with higher caps. Crystals ×{0} (none in Endless), no leaderboard, no achievements | " });
// 12-03 究極簡單：局內拿結晶（刷新商店用），結算不帶回
Object.assign(window.ABYSS_EN, {
  "⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；局內結晶 ×{0}（只能在局內用，結算不帶回）、不上排行榜、不算成就｜": "⭐ Recommended for your first run! Relics stack multiplicatively with higher caps. In-run crystals ×{0} (spend them this run only, none kept at the end), no leaderboard, no achievements | ",
  "⭐ 究極簡單：結晶只能在這局裡用（刷新商店等），結算不會帶回": "⭐ Ultra Easy: crystals can only be spent this run (shop rerolls, etc.) and aren't kept at the end",
  "（究極簡單不帶回結晶）": " (Ultra Easy keeps no crystals)",
  "⭐ 究極簡單的結晶只在局內用，換普通以上難度才帶得回來": "⭐ Ultra Easy crystals are for this run only. Play Normal or harder to keep them",
  "（究極簡單：結晶只在這局用，結算不帶回）": " (Ultra Easy: crystals are for this run only and aren't kept)",
});
Object.assign(window.ABYSS_EN, { "深淵房間 Abyss Rooms｜免費網頁肉鴿射擊遊戲": "Abyss Rooms | Free browser roguelite shooter", "往這裡出發": "Go this way", "清房間、撿遺物、打王，然後決定：帶著結晶撤離，還是賭一把往下？": "Clear rooms, grab relics, beat the boss. Then decide: leave with your crystals, or gamble and go deeper?" });Object.assign(window.ABYSS_EN, {"戰鬥開始時": "When the fight starts", "每隔 {sec} 秒": "Every {sec} s", "秒": "s", "生命低於 {pct}% 時（只一次）": "When HP drops below {pct}% (once)", "受到傷害時": "When hurt", "擊殺敵人時": "When killing an enemy", "機率 {pct}%": "Chance {pct}%", "{who}生命低於 {pct}%": "{who} HP below {pct}%", "自己": "Self", "對手": "Opponent", "場上{what}少於 {n} 個": "Fewer than {n} {what} on the field", "我的召喚物": "of my summons", "敵人": "enemies", "個": "", "發射彈幕 {n} 發（{aim}・{kind}）": "Fire {n} bullets ({aim}, {kind})", "發": "bullets", "一圈": "ring", "瞄準對手": "aimed", "扇形": "fan", "火球": "fireball", "冰彈（減速）": "ice (slows)", "光彈": "light", "速度": "speed", "傷害": "damage", "召喚 {n} 隻{type}（{dur} 秒）": "Summon {n} {type} ({dur} s)", "史萊姆": "slime", "蝙蝠": "bat", "骷髏": "skeleton", "火花精靈": "spark sprite", "隻": "", "{who}回復 {amt}": "{who} heals {amt}", "全隊": "Whole team", "（玩家＝顆心、Boss＝%）": "(player = hearts, boss = %)", "{who}速度 ×{mul}（{dur} 秒）": "{who} speed ×{mul} ({dur} s)", "倍": "×", "秒（0＝一直）": "s (0 = forever)", "{who}攻擊力 ×{mul}（{dur} 秒）": "{who} attack ×{mul} ({dur} s)", "對{who}造成 {amt} 傷害": "Deal {amt} damage to {who}", "所有敵人": "all enemies", "顯示「{msg}」": "Show \"{msg}\"", "火焰的怒吼！": "Roar of flame!", "已損失血量 %": "HP lost %", "戰鬥秒數": "fight seconds", "擊殺數": "kills", "火球 Boss": "Fireball Boss", "每 5 秒噴一圈火球，血少於 30% 會狂暴": "A ring of fireballs every 5 s; goes berserk below 30% HP", "我生氣了！": "Now I'm angry!", "亡靈召喚師": "Necromancer", "擊殺敵人有 20% 機率召喚友方骷髏": "20% chance to raise a friendly skeleton on each kill", "越打越痛": "Hurts More and More", "Boss 每 3 秒的彈幕數量跟著損失的血量變多": "Every 3 s the boss fires more bullets the more HP it has lost", "反擊！": "Counter!", "{0} 不是數字，改成 {1}": "{0} is not a number, set to {1}", "{0} 超出範圍，夾到 {1}～{2}": "{0} out of range, clamped to {1}–{2}", "未命名模組": "Untitled mod", "這個模組是用比較新的版本做的，有些積木可能不支援": "This mod was made with a newer version; some blocks may not work", "不認得的事件 {0}，整條規則略過": "Unknown event {0}, rule skipped", "「{0}」只能用在玩家身上": "\"{0}\" only works on the player", "有一條規則沒有行為，略過": "A rule has no action, skipped", "規則最多 {0} 條，多的略過": "At most {0} rules; extra ones skipped", "⚡ 加速": "⚡ Faster", "🐌 減速": "🐌 Slower", "💪 攻擊 ×{0}": "💪 Attack ×{0}", "🧩 測試模組：{0}（不給結晶）": "🧩 Testing mod: {0} (no crystals)", "🏆 打倒 Boss 了！": "🏆 Boss defeated!", "⚠ 有 {0} 次碰到效能上限（彈幕／召喚太多被擋下）": "⚠ Hit the performance limit {0} times (too many bullets/summons were blocked)", "{0}（{1} 秒）{2}{3}": "{0} ({1} s){2}{3}", "連不到伺服器": "Can't reach the server", "<div class=\"mw\"><div class=\"mrow\"><h2>🧩 積木模組（封閉測試）</h2><button class=\"mbtn\" id=\"modClose\">✕ 回大廳</button></div>\n<div class=\"mrow\"><input type=\"text\" id=\"modName\" maxlength=\"16\"><input type=\"text\" id=\"modDesc\" maxlength=\"40\"></div>\n<div class=\"mrow\"><span class=\"who\">Boss：</span><select id=\"modFloor\" class=\"mbtn\"><option value=\"1\">第 1 層的王</option><option value=\"2\">第 2 層的王</option><option value=\"3\">第 3 層的王</option></select>\n<span class=\"who\">血量 ×</span><select id=\"modHp\" class=\"mbtn\"><option>0.5</option><option selected>1</option><option>1.5</option><option>2</option><option>3</option></select></div>\n<div class=\"mrow\"><span class=\"who\">範本：</span><span id=\"modTpl\"></span></div>\n<div id=\"modRules\"></div>\n<div class=\"mrow\"><button class=\"blk add\" id=\"modAddB\">＋ 新增 Boss 規則</button><button class=\"blk add\" id=\"modAddP\">＋ 新增玩家（職業）規則</button></div>\n<div class=\"msg\" id=\"modMsg\"></div>\n<div class=\"mrow\"><button class=\"big2\" id=\"modTest\">▶ 進測試房間</button><button class=\"mbtn\" id=\"modSave\">☁ 存到伺服器</button><button class=\"mbtn\" id=\"modWant\">💡 我想要但做不到</button></div>\n<div class=\"mrow\"><button class=\"mbtn\" id=\"modExp\">📤 匯出 JSON</button><button class=\"mbtn\" id=\"modImp\">📥 匯入 JSON</button></div>\n<div class=\"who\">有模組的局不給結晶、不上排行、不算成就。存到伺服器的模組會記「玩過人數、通關率、平均時間」。</div></div>": "<div class=\"mw\"><div class=\"mrow\"><h2>🧩 Block Mods (closed beta)</h2><button class=\"mbtn\" id=\"modClose\">✕ Lobby</button></div>\n<div class=\"mrow\"><input type=\"text\" id=\"modName\" maxlength=\"16\"><input type=\"text\" id=\"modDesc\" maxlength=\"40\"></div>\n<div class=\"mrow\"><span class=\"who\">Boss:</span><select id=\"modFloor\" class=\"mbtn\"><option value=\"1\">Floor 1 boss</option><option value=\"2\">Floor 2 boss</option><option value=\"3\">Floor 3 boss</option></select>\n<span class=\"who\">HP ×</span><select id=\"modHp\" class=\"mbtn\"><option>0.5</option><option selected>1</option><option>1.5</option><option>2</option><option>3</option></select></div>\n<div class=\"mrow\"><span class=\"who\">Templates:</span><span id=\"modTpl\"></span></div>\n<div id=\"modRules\"></div>\n<div class=\"mrow\"><button class=\"blk add\" id=\"modAddB\">+ New boss rule</button><button class=\"blk add\" id=\"modAddP\">+ New player (class) rule</button></div>\n<div class=\"msg\" id=\"modMsg\"></div>\n<div class=\"mrow\"><button class=\"big2\" id=\"modTest\">▶ Test room</button><button class=\"mbtn\" id=\"modSave\">☁ Save to server</button><button class=\"mbtn\" id=\"modWant\">💡 I want something the blocks can't do</button></div>\n<div class=\"mrow\"><button class=\"mbtn\" id=\"modExp\">📤 Export JSON</button><button class=\"mbtn\" id=\"modImp\">📥 Import JSON</button></div>\n<div class=\"who\">Mod runs give no crystals and don't count for boards or achievements. Saved mods record plays, clear rate and average time.</div></div>", "已套用範本「{0}」，可以直接進測試房間，或改一改再試": "Template \"{0}\" applied. Test it now, or tweak it first", "👑 Boss 規則": "👑 Boss rule", "🧙 玩家規則": "🧙 Player rule", "⧉ 複製": "⧉ Copy", "規則最多 {0} 條": "At most {0} rules", "當": "When", "如果": "If", "＋ 加條件（全部成立才做）": "+ Add condition (all must be true)", "然後": "then", "就": "do", "＋ 加行為（依序做）": "+ Add action (done in order)", "<div class=\"mcard who\">還沒有規則。按下面「＋ 新增 Boss 規則」，或先點一個範本試試看。</div>": "<div class=\"mcard who\">No rules yet. Tap \"+ New boss rule\" below, or try a template first.</div>", "選事件（什麼時候）": "Pick an event (when)", "選條件（如果）": "Pick a condition (if)", "選行為（做什麼）": "Pick an action (do)", "🗑 刪掉這個": "🗑 Delete this", "對象": "Target", "方向": "Direction", "種類": "Type", "召喚什麼": "Summon", "選項": "Option", "文字（最多 20 字）": "Text (max 20 characters)", "{0}＋{1}×{2}": "{0} + {1}×{2}", "✓ 好": "✓ OK", "← 換一個": "← Pick another", "☁ 已存到伺服器（編號 {0}）{1}": "☁ Saved to the server (id {0}){1}", "你想做但現在的積木做不到的是什麼？（會傳給開發者，最多 200 字）": "What do you want to make that the blocks can't do yet? (sent to the developer, max 200 characters)", "💡 收到了，謝謝！": "💡 Got it, thanks!", "請輸入封閉測試邀請碼（例：ABYS-7K2M）": "Enter your closed-beta invite code (e.g. ABYS-7K2M)", "✓ 邀請碼正確，可以開始做模組了": "✓ Code accepted. Start making mods!", "🧩 積木模組（封閉測試）": "🧩 Block Mods (closed beta)", "（作者": " (by", "）": ")", "🧩 「{0}」{1}\n{2}\n\n要試玩嗎？（不給結晶）": "🧩 \"{0}\"{1}\n{2}\n\nPlay it? (no crystals)"});   // 12-03 積木模組（封閉測試）
Object.assign(window.ABYSS_EN, { "模組名稱": "Mod name", "一句簡介": "One-line description" });
Object.assign(window.ABYSS_EN, { "間隔": "Interval", "百分比": "Percent", "數量": "Count", "子彈速度": "Bullet speed", "每發傷害": "Damage per bullet", "持續": "Duration", "數值": "Amount", "倍率": "Multiplier" });
Object.assign(window.ABYSS_EN, { "{0}：{1} {2}": "{0}: {1} {2}" });
Object.assign(window.ABYSS_EN, { "📤 已複製模組 JSON，可以貼給 AI 改，改完用「匯入」貼回來": "📤 Mod JSON copied. Give it to an AI to edit, then paste it back with Import", "複製下面的 JSON：": "Copy this JSON:", "貼上模組 JSON（格式說明：封閉測試網址後面加 agent.md）": "Paste mod JSON (format guide: add agent.md to the beta URL)", "⚠ 這不是正確的 JSON": "⚠ That is not valid JSON", "⚠ 沒有可以用的規則": "⚠ No usable rules", "⚠ 有 {0} 個地方被修正：{1}": "⚠ {0} things were fixed: {1}", "📥 已匯入「{0}」（{1} 條規則）{2}": "📥 Imported \"{0}\" ({1} rules){2}" });
Object.assign(window.ABYSS_EN, { "開關 {f} {is}": "Switch {f} {is}", "已打開": "is on", "還沒打開": "is off", "{on}開關 {f}": "{on} switch {f}", "打開": "Turn on", "關掉": "Turn off", "等待 {sec} 秒": "Wait {sec} s", "兩段變身 Boss": "Two-Phase Boss", "血少於 50% 之後換招：每 2 秒瞄準你噴冰彈": "Below 50% HP it changes moves: an aimed ice spread every 2 s", "第二形態！": "Phase two!", "⤵ 接著再加一段（這段發生過之後才開始）": "⤵ Add a next stage (starts only after this one happens)", "↳ 接著（第 {0} 段）": "↳ Then (stage {0})", "規則最多 {0} 段": "At most {0} stages", "這一段的行為已經 {0} 個了，先刪掉一個才能往下接": "This stage already has {0} actions; delete one before adding a next stage", "開關都用完了（最多 6 個）": "All switches are used (max 6)" });
Object.assign(window.ABYSS_EN, { "自己生命 %": "own HP %", "場上怪物數": "monsters on field", "這條規則觸發次數": "times this rule fired", "{0}＋{1}×{2}（最後會夾在 {3}～{4}）": "{0} + {1}×{2} (clamped to {3}–{4})", "基本值": "Base", "倍數（可以是負的）": "Multiplier (can be negative)", "跟著變（例如血越少彈幕越多）": "Changes with… (e.g. more bullets as HP drops)" });
Object.assign(window.ABYSS_EN, { "看血量換招": "Moves by HP", "每 3 秒：血多就噴一圈火，血少就朝你噴冰；30% 機率嘲諷": "Every 3 s: a ring of fire at high HP, aimed ice at low HP; 30% chance to taunt", "就這點本事？": "Is that all?", "每條規則最多 {0} 個分支": "At most {0} branches per rule", "{0} 分支：": "{0} branch:", "＋ 加分支條件（不加＝一定成立）": "+ Add branch condition (none = always true)", "＋ 再加條件（全部成立）": "+ Another condition (all must be true)", "否則": "else", "＋ 條件成立時做…": "+ If true, do…", "＋ 否則做…": "+ Else do…", "🗑 刪掉這個分支": "🗑 Delete this branch", "⑂ 加分支（如果…就…否則…）": "⑂ Add branch (if… then… else…)" });
Object.assign(window.ABYSS_EN, { "畫面震動": "Screen shake", "強": "Strong" });
Object.assign(window.ABYSS_EN, { "打擊感": "Hit feel" });
Object.assign(window.ABYSS_EN, { "按鈕大小：{0}%": "Button size: {0}%" });
Object.assign(window.ABYSS_EN, { "（結晶不足：你有 {0}）": " (not enough crystals: you have {0})", "👀 {0}　→ 再按一次「{1}」就購買": "👀 {0} → tap \"{1}\" again to buy", "✓ 再按一次購買（{0}）": "✓ Tap again to buy ({0})" });
Object.assign(window.ABYSS_EN, { "計數器 {v} {cmp} {n}": "Counter {v} {cmp} {n}", "計數器 {v} {op} {n}": "Counter {v} {op} {n}", "加上": "add", "設成": "set to", "計數器 A": "Counter A", "計數器 B": "Counter B", "計數器 C": "Counter C", "計數器 D": "Counter D", "計數器 E": "Counter E", "計數器 F": "Counter F", "每條規則最多 {0} 個分支／重複": "At most {0} branches/repeats per rule", "或": "or", "（{0}）": "({0})", "不是": "not", "{0}🔁 重複 {1} 次　✎": "{0}🔁 Repeat {1} times ✎", "重複幾次？（1～10）": "Repeat how many times? (1–10)", "＋ 重複做…": "+ Repeat this…", "🗑 刪掉這個重複": "🗑 Delete this repeat", "🔁 加重複（N 次）": "🔁 Add repeat (N times)", "<h3>{0}</h3><p class=\"who\">這是進階積木，請用電腦版「拖拉積木」修改。</p>": "<h3>{0}</h3><p class=\"who\">This is an advanced block; edit it in the PC drag-and-drop editor.</p>", "改回一般數字（算式要在電腦版改）": "Back to a plain number (edit formulas on PC)", "相反（「不是」這樣才成立）": "Invert (\"not\")" });Object.assign(window.ABYSS_EN, { "載入失敗：": "Failed to load: ", "🧙 玩家": "🧙 Player", "一條規則：這件事發生時，條件成立就做下面的行為": "A rule: when this happens and the condition is true, do the actions below", "且": "and", "那麼": "then", "重複": "repeat", "次": "times", "事件": "Events", "行為": "Actions", "控制": "Control", "條件": "Conditions", "「不是」裡面只能放一個條件": "\"not\" can hold only one condition", "「或」裡面不能再放「不是（…或…）」": "\"or\" can't contain \"not (… or …)\"", "分支／重複裡面不能再放分支或重複（手機也要能改），裡面那個先略過": "No branch/repeat inside a branch/repeat (phones must be able to edit it); the inner one was skipped", "有積木沒有接在任何「當…」下面，不會生效": "Some blocks aren't attached to a \"when…\" block and won't run", "🧩 已從拖拉積木套用（{0} 條規則）{1}": "🧩 Applied from blocks ({0} rules){1}", "⚠ 還沒有可以用的規則": "⚠ No usable rules yet", "載入中…": "Loading…", "從左邊拖積木出來；改好按「套用回卡片」或直接「進測試房間」。": "Drag blocks from the left. When done, press \"Apply\" or go straight to the test room.", "🖥 拖拉積木（Scratch 風格）": "🖥 Drag-and-drop blocks (Scratch style)", "🧩 拖拉積木（Scratch 風格）": "🧩 Drag-and-drop blocks (Scratch style)", "✓ 套用回卡片": "✓ Apply", "✕ 不套用": "✕ Discard" });Object.assign(window.ABYSS_EN, { "▶ 進測試房間": "▶ Test room" });
Object.assign(window.ABYSS_EN, { "🔗 分享": "🔗 Share", "✎ 創作者：{0}": "✎ Creator: {0}", "✎ 取一個創作者名字": "✎ Pick a creator name", "你的創作者名字（1～12 個中英文、數字或底線，會顯示在你的模組上）": "Your creator name (1–12 letters, numbers or underscores; shown on your mods)", "✓ 創作者名字：{0}": "✓ Creator name: {0}", "我的模組": "My mod", "（作者 {0}）": " (by {0})", "我在深淵房間做了一個模組「{0}」{1}，來挑戰看看！": "I made a mod \"{0}\"{1} in Abyss Rooms. Try it!", "<h3>🔗 分享「{0}」</h3><p class=\"who\">連結已經複製了，可以直接貼給朋友。沒有邀請碼的人也能試玩，但不能進編輯器。</p>": "<h3>🔗 Share \"{0}\"</h3><p class=\"who\">Link copied. Anyone can play it, even without an invite code (but they can't open the editor).</p>", "分享到": "Share to" });
Object.assign(window.ABYSS_EN, { "等隊友靠過來… {0}": "Waiting for teammates… {0}", "{0} 要去下一間，靠過去集合… {1}": "{0} is heading to the next room, regroup… {1}", "你在這裡": "You are here" });
Object.assign(window.ABYSS_EN, { "等待房主決定：撤離、繼續往下，還是挑戰幽幽之王（要 💎{0}，本局有 {1}）…": "Waiting for the host: extract, go deeper, or challenge the Wraith King (needs 💎{0}, this run has {1})…", "等待房主決定：通關，還是挑戰幽幽之王（要 💎{0}，本局有 {1}）…": "Waiting for the host: finish the run, or challenge the Wraith King (needs 💎{0}, this run has {1})…", "<b style=\"color:#ff8a8a\">本局結晶不夠：要 💎{0}，你有 {1}（還差 {2}）</b>": "<b style=\"color:#ff8a8a\">Not enough crystals: needs 💎{0}, you have {1} ({2} short)</b>" });
Object.assign(window.ABYSS_EN, { "房主切到背景了，遊戲暫停中…": "The host switched away - the game is paused…", "等待房主的畫面中…（房主可能切到背景，或網路不穩）": "Waiting for the host… (the host may have switched away, or the connection is unstable)" });
Object.assign(window.ABYSS_EN, {"換頭像":"Change avatar","☁ 已存（編號 {0}）　📊 {1}":"☁ Saved (ID {0})  📊 {1}","{0} 人玩過・{1} 局・通關率 {2}%・平均 {3}:{4}":"{0} players · {1} runs · {2}% cleared · avg {3}:{4}","<h3>🖼 選一個頭像</h3><p class=\"who\">會顯示在你的模組旁邊。可以選遊戲裡的造型，或上傳自己的圖（會縮成 32×32 像素）。</p><div id=\"avGrid\" style=\"display:flex;flex-wrap:wrap;gap:8px\"></div>":"<h3>🖼 Pick an avatar</h3><p class=\"who\">Shown next to your mods. Pick an in-game outfit, or upload your own picture (shrunk to 32×32 pixels).</p><div id=\"avGrid\" style=\"display:flex;flex-wrap:wrap;gap:8px\"></div>","✓ 頭像換好了":"✓ Avatar updated","📷 上傳自己的圖":"📷 Upload a picture","⚠ 這張圖讀不出來":"⚠ Couldn't read that image","取消":"Cancel","{0} 作者 {1}":"{0} by {1}","作者還沒取名字":"The creator hasn't picked a name yet","還沒有人玩過，你是第一個！":"Nobody has played it yet - you're the first!","<h3>🧩 {0}</h3><p class=\"who\">{1}</p>{2}<p class=\"who\">📊 {3}</p><p class=\"who\">玩家用積木做的模組。試玩不會拿到結晶、也不算成就。</p>":"<h3>🧩 {0}</h3><p class=\"who\">{1}</p>{2}<p class=\"who\">📊 {3}</p><p class=\"who\">A mod made by a player with blocks. Playing it gives no crystals and doesn't count for achievements.</p>","▶ 試玩":"▶ Play","不用了":"No thanks"});
Object.assign(window.ABYSS_EN, {"每開 {n} 槍時":"Every {n} shots","槍":"shots","我的子彈打中敵人時":"When my bullet hits an enemy","手槍":"Pistol","霰彈槍":"Shotgun","衝鋒槍":"SMG","電磁槍":"Railgun","火箭筒":"Rocket launcher","噴火槍":"Flamethrower","加特林":"Gatling","狙擊槍":"Sniper rifle","彈跳槍":"Bouncer","冰杖":"Ice staff","星核":"Star core","雷電槍":"Thunder gun","雷射槍":"Laser gun","手裡劍":"Shuriken","三叉戟":"Trident","冰凍減速":"Freeze (slow)","灼燒":"Burn","小爆炸":"Small explosion","追蹤":"Homing","金":"Gold","紅":"Red","橘":"Orange","綠":"Green","藍":"Blue","紫":"Purple","白":"White","每秒開幾槍":"Shots per second","一次幾發":"Bullets per shot","散射角度（度）":"Spread (degrees)","子彈大小":"Bullet size","射程":"Range","穿透幾隻":"Pierce","自訂武器":"Custom weapon","武器太強了，傷害自動調成 {0}（傷害×射速×發數最多 {1}）":"Weapon too strong - damage set to {0} (damage × fire rate × bullets is capped at {1})","連發冰槍":"Rapid Ice Gun","自訂武器：每開 6 槍多噴一圈冰彈；子彈打中有 10% 機率回 1 顆心":"Custom weapon: every 6 shots fires an extra ring of ice; hits have a 10% chance to heal 1 heart","🔫 自訂武器「{0}」：{1} 傷害 × {2}/秒 × {3} 發{4}　✎":"🔫 Custom weapon \"{0}\": {1} dmg × {2}/s × {3} bullets{4}  ✎"});
Object.assign(window.ABYSS_EN, {"＋ 🔫 做一把自訂武器（玩家開局拿這把）":"+ 🔫 Make a custom weapon (the player starts with it)","我的武器":"My weapon","<h3>🔫 自訂武器</h3><p class=\"who\">玩家進測試房間就拿這把。強度上限：傷害×射速×發數最多 {0}（大約一般武器的 2～3 倍）。</p>":"<h3>🔫 Custom weapon</h3><p class=\"who\">The player starts the test room with it. Power cap: damage × fire rate × bullets up to {0} (about 2-3× a normal weapon).</p>","名字（最多 10 字）":"Name (up to 10 characters)","外觀":"Look","子彈顏色":"Bullet color","子彈效果":"Bullet effect","（超過 {0}，存檔時傷害會自動調低）":" (over {0} - damage will be lowered when saved)","每秒傷害約 {0}{1}":"About {0} damage per second{1}","🔫 「{0}」做好了，按「測試」試試看":"🔫 \"{0}\" is ready - press Test to try it","🗑 不要自訂武器":"🗑 Remove custom weapon"});
Object.assign(window.ABYSS_EN, { "⚠ 連線房間裡不能測試模組，先離開房間再測": "⚠ You can't test mods in a co-op room - leave the room first" });
Object.assign(window.ABYSS_EN, {"📂 我的模組":"📂 My mods","套用範本會換掉現在編輯器裡還沒存到伺服器的內容，確定嗎？":"Using a template replaces what's in the editor that isn't saved to the server yet. Continue?","<h3>📂 我的模組</h3><p class=\"who\">讀取中…</p>":"<h3>📂 My mods</h3><p class=\"who\">Loading…</p>","<h3>📂 我的模組</h3><p class=\"who\">⚠ {0}</p>":"<h3>📂 My mods</h3><p class=\"who\">⚠ {0}</p>","點一個繼續改（現在編輯器裡沒存的改動會被換掉）":"Pick one to keep editing (unsaved changes in the editor will be replaced)","還沒有存到伺服器的模組。做好之後按「☁ 存到伺服器」就會出現在這裡。":"No mods saved to the server yet. Press \"☁ Save to server\" and they'll show up here.","<h3>📂 我的模組</h3><p class=\"who\">{0}</p>":"<h3>📂 My mods</h3><p class=\"who\">{0}</p>","（現在開著的）":" (open now)","{0}{1}　第 {2} 版・{3} 人玩過{4}":"{0}{1}  v{2} · {3} players{4}","📂 已打開「{0}」（編號 {1}）":"📂 Opened \"{0}\" (ID {1})","＋ 開一個新模組":"+ New mod","開新模組？現在編輯器裡的內容如果還沒存到伺服器會不見。":"Start a new mod? Anything in the editor that isn't saved to the server will be lost.","已開一個新模組（從「火球 Boss」範本開始）":"New mod started (from the \"Fireball Boss\" template)","關閉":"Close","（編號 {0}）":" (ID {0})","（還沒存到伺服器）":" (not saved to the server yet)","↩ 已恢復上次的草稿「{0}」{1}":"↩ Restored your last draft \"{0}\"{1}"});
Object.assign(window.ABYSS_EN, {"🚩 檢舉":"🚩 Report","<h3>🚩 檢舉這個模組</h3><p class=\"who\">送出後這個模組會先隱藏，管理員看過再決定刪掉或恢復。</p>":"<h3>🚩 Report this mod</h3><p class=\"who\">After you send it, the mod is hidden until an admin checks it and decides to remove or restore it.</p>","不雅／色情":"Obscene / sexual","侵權（用了別人的作品）":"Copyright (uses someone else's work)","歧視／霸凌":"Hate / bullying","廣告／洗版":"Ads / spam","其他":"Other","想補充說明嗎？（可以不填，最多 100 字）":"Anything to add? (optional, up to 100 characters)","<h3>✓ 收到了</h3><p class=\"who\">謝謝你，管理員會盡快處理。</p>":"<h3>✓ Got it</h3><p class=\"who\">Thanks - an admin will look at it soon.</p>","🚩 被檢舉，暫時隱藏":"🚩 Reported, hidden for now","{0}{1}　第 {2} 版・{3} 人玩過{4}{5}":"{0}{1}  v{2} · {3} players{4}{5}"});
Object.assign(window.ABYSS_EN, {"📺 教學影片":"📺 Tutorial videos","先玩一個範本":"Start with a template","規則：當／如果／就":"Rules: WHEN / IF / THEN","數字跟著變、分支":"Changing numbers & branches","存檔、我的模組、分享":"Save, My mods, Share","電腦版拖拉積木":"Drag-and-drop blocks (PC)","<h3>📺 教學影片 {0}／{1}：{2}</h3>":"<h3>📺 Tutorial {0}/{1}: {2}</h3>","◀ 上一段":"◀ Previous","下一段 ▶":"Next ▶","{0}. {1}（{2} 秒）":"{0}. {1} ({2}s)","📺 第一次做模組？右上角「教學影片」有 6 段短片，忘了隨時可以回來看":"📺 New to mods? \"Tutorial videos\" (top right) has 6 short clips - come back any time"});
Object.assign(window.ABYSS_EN, {"生命低於 {pct}% 時（{again}）":"When HP drops below {pct}% ({again})","只一次":"only once","補回來再掉下去會再觸發":"again each time it drops after healing","略過：上一次還沒做完":"skipped: previous run not finished","觸發":"triggered","額度用完，延到下一秒":"budget used up, continues next second","🧩 除錯　本秒 {0}/{1}　等待中 {2}":"🧩 Debug  this second {0}/{1}  waiting {2}","規則 {0}：{1}（{2} 秒前）":"Rule {0}: {1} ({2}s ago)","計數器 {0}　開關 {1}":"Counters {0}  Switches {1}","延後 {0}・略過 {1}・碰上限 {2}":"Deferred {0} · Skipped {1} · Hit limits {2}","錯誤：{0}":"Error: {0}","沒有接在任何「當…」下面，不會生效":"Not attached to any \"When…\" block - it won't do anything","規則最多 {0} 條，這條會被略過":"Up to {0} rules - this one will be ignored","條件最多 {0} 個，多的會被略過":"Up to {0} conditions - extra ones are ignored","「就」下面還沒有行為，這條不會生效":"Nothing under \"do\" yet - this rule won't do anything","「就」下面最多 {0} 個積木（如果、重複各算 1 個），第 {1} 個起會被略過":"Up to {0} blocks under \"do\" (if / repeat count as 1 each) - block {1} onward is ignored","每條規則最多 {0} 個如果／重複":"Up to {0} if / repeat blocks per rule","條件最多 {0} 個":"Up to {0} conditions","裡面最多 {0} 個積木，多的會被略過":"Up to {0} blocks inside - extra ones are ignored","如果／重複裡面不能再放如果或重複（手機也要能改），這個會被略過":"No if / repeat inside another if / repeat (so it stays editable on phones) - this one is ignored","「不是」裡面只能放一個條件（或用「或」）":"\"not\" can only hold one condition (or an \"or\")","⚠ 有 {0} 個積木有問題，點積木上的 ⚠ 看原因（規則 {1}/{2}）":"⚠ {0} blocks have problems - click the ⚠ on a block to see why (rules {1}/{2})","規則 {0}/{1}。從左邊拖積木出來；改好按「套用回卡片」或直接「進測試房間」。":"Rules {0}/{1}. Drag blocks from the left; when done press \"Apply to cards\" or go straight to the test room."});Object.assign(window.ABYSS_EN, { "分支或重複裡面不能再放分支／重複（只能一層），裡面那層已經略過": "Branches and repeats can't contain another branch/repeat (one level only) - the inner one was skipped", "不認得的行為 {0}，已略過": "Unknown action {0}, skipped" });
Object.assign(window.ABYSS_EN, {"看情況：{0}，不然 {1}":"Depends: {0}, otherwise {1}","幾":"some","重複 {0} 次：{1}":"Repeat {0}×: {1}","（切換到下一段）":"(switches to the next stage)","🧙 你":"🧙 You","（下一段）":"(next stage) ","，如果":", if","而且":"and","{0}｜{1}{2}{3} → {4}":"{0} | {1}{2}{3} → {4}","🔫 你會拿到「{0}」：{1} 傷害 × {2}／秒 × {3} 發{4}":"🔫 You get \"{0}\": {1} dmg × {2}/s × {3} bullets{4}","📜 玩法（這個模組會發生的事）":"📜 How it plays (what this mod does)","打的時候，規則一觸發，畫面上方會用小字說是哪一條。":"During the fight, whenever a rule triggers, a small line at the top tells you which one."});
Object.assign(window.ABYSS_EN, {"送啦":"Bye!","牛頓起床":"Newton wakes up","神器•傳送槍":"Artifact • Portal Gun","子彈停下來的地方（飛到盡頭、打到敵人或牆）會開一個傳送門，場上最多兩個；怪物走進傳送門會被送到另一個，不會受傷":"Where a shot stops (max range, an enemy or a wall) it opens a portal - two at most; monsters that walk in come out of the other one, unharmed","可以把敵人送走喔！":"Send your enemies away!","神器•反重力推進器":"Artifact • Anti-Gravity Thruster","按攻擊就往移動的方向高高跳起（沒在移動就往瞄準的方向），可以越過牆、障礙和怪物，跳在空中的時候不會被打到":"Attack to leap high in the direction you're moving (or aiming), over walls, obstacles and monsters - nothing can hit you mid-air","我跳出來了，我又跳進去了":"I jumped out, then I jumped back in"});
Object.assign(window.ABYSS_EN, { "＋{0} 個成就": " +{0} more", "<b>🏆 {0}{1}　+{2} 🔴</b>": "<b>🏆 {0}{1}  +{2} 🔴</b>" });

// 12-04 觸控按鈕改圖示＋按鍵說明
Object.assign(window.ABYSS_EN, {"手機：左半邊拖曳移動，右邊按鈕：":"Phone: drag on the left half to move. Buttons on the right:","射擊：按住連射，自動瞄準最近的敵人":"Shoot: hold to fire, auto-aims at the nearest enemy","翻滾：往前衝一段，翻滾中不會受傷":"Dash: lunge forward, you can't be hit while dashing","換槍：切換身上的武器":"Swap: switch between your weapons","互動：撿東西、開寶箱、買東西（能用時會發亮）":"Use: pick up, open chests, buy (glows when usable)","技能：角色專屬技能（有的角色才有，數字是冷卻秒數）":"Skill: your character's special skill (some characters only; the number is the cooldown)","再看一次按鍵說明":"Show the button guide again","按鍵說明":"Buttons","左半邊畫面：手指按住拖曳＝移動":"Left half of the screen: hold and drag to move","射擊":"Shoot","翻滾":"Dash","換槍":"Swap","互動":"Use","技能":"Skill","按住連射，自動瞄準最近的敵人":"Hold to fire, auto-aims at the nearest enemy","往前衝一段，翻滾中不會受傷":"Lunge forward, you can't be hit while dashing","切換身上的武器":"Switch between your weapons","撿東西、開寶箱、買東西（能用時會發亮）":"Pick up, open chests, buy (glows when usable)","角色專屬技能，數字是冷卻秒數":"Your character's special skill; the number is the cooldown","點任何地方開始":"Tap anywhere to start","💡 按鈕忘了是什麼？暫停 ❚❚ 裡可以再看":"💡 Forgot a button? See the guide again under Pause ❚❚","💡 被打到了？按翻滾鍵（藍色雙箭頭），翻滾的時候不會受傷":"💡 Got hit? Press Dash (the blue double arrow) — you can't be hit while dashing"});
Object.assign(window.ABYSS_EN, {"{0}<div class=\"btBox\"><h3>按鍵說明</h3><div class=\"btRow\"><span class=\"btNum\">←</span><span>左半邊畫面：手指按住拖曳＝移動</span></div>{1}<div class=\"btGo\">點任何地方開始</div></div>":"{0}<div class=\"btBox\"><h3>Buttons</h3><div class=\"btRow\"><span class=\"btNum\">←</span><span>Left half of the screen: hold and drag to move</span></div>{1}<div class=\"btGo\">Tap anywhere to start</div></div>"});
// 12-04 神器商店
Object.assign(window.ABYSS_EN, {"✦ 神器商店":"✦ Artifact Shop","✦ 開場帶著":"✦ Carrying","✔ 已擁有":"✔ Owned","💎 你的結晶：{0}　買下的神器之後每局開場都可以選一把帶著":"💎 Your crystals: {0}  Artifacts you buy can be carried into any run (pick one)"});
// 12-04 玩家社區
Object.assign(window.ABYSS_EN, {"👥 玩家社區":"👥 Community","玩家名稱（全服唯一）":"Player name (must be unique)","儲存名稱":"Save name","名稱全服唯一（排行榜和玩家社區共用）・第一次取名後 7 天能改一次":"Names are unique (shared by the leaderboard and the community). After your first name, you can change it once every 7 days","✔ 名稱改成「{0}」":"✔ Name changed to \"{0}\""});
Object.assign(window.ABYSS_EN, {"📣 轉發到玩家社區":"📣 Post to Community"});
Object.assign(window.ABYSS_EN, {"👥 玩家社區":"👥 Community"});
Object.assign(window.ABYSS_EN, {"💎 永久升級":"💎 Upgrades"});

Object.assign(window.ABYSS_EN, {"倒數炸彈":"Countdown Bomb","Boss 每秒倒數，數到 10 就炸出一圈 24 發火球":"The boss counts down every second; at 10 it bursts into a ring of 24 fireballs","計數器＋分支：數到某個數字才做事":"Counter + branch: act only when a count is reached","要爆了！":"About to blow!","冰火交替":"Fire and Ice","Boss 每 3 秒輪流出招：一次火球圈、一次朝你噴冰":"Every 3 s the boss alternates: a ring of fire, then aimed ice","開關當成「輪流」：這次打開、下次關掉":"A switch as a toggle: on this time, off the next","連續掃射":"Barrage","每 6 秒朝你連射 4 輪；血少於 50% 動作變快":"Fires 4 volleys at you every 6 s; moves faster below 50% HP","重複＋等待：一個事件做出連續動作":"Repeat + wait: one event, a chain of moves","認真了！":"Now I'm serious!","援軍號角":"War Horn","Boss 血到 70%、40% 各叫一次援軍；小兵太少會再補":"The boss calls reinforcements at 70% and 40% HP, and tops up when minions run low","好幾個血量門檻＋「場上數量」條件":"Several HP thresholds + the \"count on field\" condition","援軍！":"Reinforcements!","全部上！":"Everyone, attack!","獵人本能":"Hunter's Instinct","每殺 5 隻，攻擊力 ×1.5 五秒；子彈打中有 4% 機率回 1 顆心":"Every 5 kills: attack ×1.5 for 5 s; hits have a 4% chance to heal 1 heart","玩家規則＋計數器：自己做一個職業":"Player rules + counter: make your own class","獵殺！":"Hunt!","越拖越強":"Stronger Over Time","戰鬥越久 Boss 子彈越多；你血少於 40% 會爆發（可以重複）":"The longer the fight, the more bullets; below 40% HP you power up (can repeat)","數字跟著時間變＋「補回來再掉下去會再觸發」":"Numbers that grow with time + \"triggers again after healing back up\"","背水一戰！":"Last stand!","📚 全部範例（{0}）":"📚 All examples ({0})","<h3>📚 官方範例（{0} 個）</h3><p class=\"who\">每個都只用現有的積木組出來。點「套用」放進編輯器，可以直接測試，或照著改。</p>":"<h3>📚 Official examples ({0})</h3><p class=\"who\">Each one is built only from the existing blocks. Press \"Use\" to load it into the editor, then test it or change it.</p>","🧩 {0}":"🧩 {0}","💡 示範：{0}":"💡 Shows: {0}","✓ 套用":"✓ Use","・{0}":"・{0}"});   // 12-04 官方範例第 2 批
Object.assign(window.ABYSS_EN, {"如果{0} {1} 就 {2}":"If{0} {1}, {2}","不是":"not","條件到了才 {0}":"When the time comes: {0}"});   // 12-04 分支白話
Object.assign(window.ABYSS_EN, {"🔗 傳邀請連結給朋友":"🔗 Send invite link","✔ 已複製邀請連結，貼給朋友就好":"✔ Invite link copied, paste it to your friends","複製這個邀請連結給朋友：":"Copy this invite link for your friends:","來跟我一起打深淵房間！點連結直接進我的房間（代碼 {0}）":"Come play Abyss Rooms with me! The link takes you straight into my room (code {0})","朋友邀請你加入房間 {0}":"A friend invited you to room {0}"});
// 12-04 好友
Object.assign(window.ABYSS_EN, {"要連上進度伺服器才能用好友（重新整理試試）。":"Friends need the progress server (try reloading).","你的玩家名稱：{0}（朋友用這個名字加你）":"Your player name: {0} (friends add you by this name)","還沒取玩家名稱：先到「🥇 本週排行」或玩家社區取一個名字，才能加好友":"No player name yet: pick one in \"🥇 Weekly board\" or the Community before adding friends","📨 好友邀請（{0}）":"📨 Friend requests ({0})","同意":"Accept","拒絕":"Decline","封鎖":"Block","封鎖「{0}」？對方就不能再加你或邀請你。":"Block \"{0}\"? They won't be able to add or invite you.","好友（{0}）":"Friends ({0})","還沒有好友：在上面輸入朋友的玩家名稱，按「＋ 加好友」。":"No friends yet: type a friend's player name above and tap \"＋ Add\".","🟢 在連線房間":"🟢 In a co-op room","🟢 在線上":"🟢 Online","🟠 遊戲中":"🟠 In a run","⚫ 離線":"⚫ Offline","邀請":"Invite","刪除":"Delete","刪除好友「{0}」？":"Remove friend \"{0}\"?","等對方同意：":"Waiting for: ","已封鎖":"Blocked","解除":"Unblock","✔ 你和「{0}」成為好友了":"✔ You and \"{0}\" are now friends","✔ 已送出好友邀請給「{0}」，等對方同意":"✔ Friend request sent to \"{0}\"","✔ 好了":"✔ Done","你現在是房客，要邀請朋友請先離開房間、自己開房":"You're a guest in a room; leave it and host your own to invite friends","正在幫你開房間…":"Opening a room for you…","⚠ 開房間失敗，請再試一次":"⚠ Couldn't open a room, try again","已邀請「{0}」，等他進來（房間代碼 {1}）":"Invited \"{0}\", waiting for them (room code {1})","「{0}」現在沒開遊戲，他 5 分鐘內打開就會看到邀請；也可以按「🔗 傳邀請連結給朋友」":"\"{0}\" isn't playing right now; they'll see the invite if they open the game within 5 minutes. You can also tap \"🔗 Send invite link\"","🤝 {0} 邀請你一起玩":"🤝 {0} invited you to play","加入 {0} 的房間…":"Joining {0}'s room…","請輸入朋友的玩家名稱":"Type your friend's player name","🤝 好友":"🤝 Friends","＋ 加好友":"＋ Add","按「邀請」會自動幫你開房間，好友的遊戲畫面會跳出邀請（對方要開著遊戲；沒開的話下次打開 5 分鐘內還會看到）。":"\"Invite\" opens a room for you and pops up an invite on your friend's screen (they need the game open, or open it within 5 minutes).","加入":"Join","忽略":"Ignore","輸入玩家名稱":"Player name"});
Object.assign(window.ABYSS_EN, {"∞ 第 {0} 輪開始！地圖回到第一關，但這不是重來：天賦、武器、結晶都還在，怪物更強":"∞ Round {0} begins! The map goes back to the first area, but this isn't a restart: your relics, weapons and crystals are all still here, and enemies are tougher","<div class=\"ic\">∞</div><b>繼續往下</b><span>前往第 {0} 層：回到苔石地窖開始第 {1} 輪（地圖重來、怪物更強，天賦和結晶都保留）</span>":"<div class=\"ic\">∞</div><b>Go deeper</b><span>To floor {0}: back to the Mossstone Cellar for round {1} (same maps, tougher enemies; you keep your relics and crystals)</span>"});
Object.assign(window.ABYSS_EN, {"剩下的 {0} 隻小怪跟著消失了":"The {0} remaining minions vanish with it"});
Object.assign(window.ABYSS_EN, {"結晶：買永久升級、角色、神器　紅寶石：解鎖終焉難度、造型":"Crystals: buy upgrades, characters and artifacts.  Rubies: unlock Doom difficulty and skins"});
Object.assign(window.ABYSS_EN, {"生命上限 +{0}、傷害 +{1}%、射速 +{2}%":"Max HP +{0}, damage +{1}%, fire rate +{2}%","、護盾 +{0}":", shield +{0}"});
// 12-04 牧師
Object.assign(window.ABYSS_EN, {"慕斯":"Muse","治癒之光":"Healing Light","技能「治癒之光」：自己回 1 顆心；連線時所有還站著的隊友也一起回 1 顆心，回血的瞬間身上會出現光環。冷卻 18 秒。":"Skill \"Healing Light\": heal 1 heart; in co-op every teammate still standing heals 1 heart too, with a halo of light. 18 s cooldown.","+{0} ❤":"+{0} ❤","❤ 已滿":"❤ Full","慕斯？這裡很久沒有人帶光下來了。":"Muse? Nobody has brought light down here in a long time."});

Object.assign(window.ABYSS_EN, { "地城生成中…　Loading…": "Loading…" });   // 12-05 開場載入畫面

Object.assign(window.ABYSS_EN, { "{0}（你，房主）": "{0} (you, host)", "{0}（房主）": "{0} (host)", "延遲 {0}": "Ping {0}", "漏 {0}": "Lost {0}", "房主 {0}fps": "Host {0}fps", "本機 {0}fps": "You {0}fps" });   // 12-05 聯機名字＋連線狀態

Object.assign(window.ABYSS_EN, { "<em>📱 把手機橫過來玩，畫面會大很多</em>": "<em>📱 Turn your phone sideways for a much bigger view</em>", "<b>深淵房間</b><small>清房間、撿遺物、打王，然後決定：帶著結晶撤離，還是賭一把往下？</small><button id=\"qsGo\">▶ 開始冒險</button>{0}<a id=\"qsLobby\" href=\"#\">先看主選單</a>": "<b>Abyss Rooms</b><small>Clear rooms, grab relics, beat the boss, then decide: extract with your crystals, or gamble and go deeper?</small><button id=\"qsGo\">▶ Start Adventure</button>{0}<a id=\"qsLobby\" href=\"#\">Main menu first</a>", "準備中…": "Getting ready…" });   // 12-05 第一次來跳過大廳

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）4 條
Object.assign(window.ABYSS_EN, {
  "鏡頭": "Camera",
  "跟隨角色": "Follow Player",
  "整間房": "Whole Room",
  "白色＝你在這裡　☠ Boss　★ 寶箱　$ 商店　! 詛咒房　｜　點任何地方關閉": "White = You are here　☠ Boss　★ Chest　$ Shop　! Cursed Room　｜　Tap anywhere to close",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "🗺 {0}　第 {1} 層": "🗺 {0}　Floor {1}",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "白色＝你在這裡　☠ Boss　★ 寶箱　$ 商店　! 詛咒房": "White = You are here　☠ Boss　★ Chest　$ Shop　! Cursed Room",
  "點任何地方關閉": "Tap anywhere to close",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "💧 沒 MP：改射殘響彈　站著不動可以冥想回藍": "💧 No MP: fires Echo Shot instead　Stand still to meditate and regain MP",
  "冥想 +MP": "Meditate +MP",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "對話文字": "Dialogue Text",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "⬆ 現在就買得起升級「{0}」（{1}）<br><button class=\"upgGo\" onclick=\"ABYSS_GOUPG()\">💎 去買永久升級，下一局更強</button>": "⬆ You can afford the upgrade \"{0}\" ({1}) right now<br><button class=\"upgGo\" onclick=\"ABYSS_GOUPG()\">💎 Buy Upgrades, get stronger next run</button>",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "有升級買得起！": "You can afford an upgrade!",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）36 條
Object.assign(window.ABYSS_EN, {
  "⚔ 試煉之間：先打倒這一波敵人": "⚔ Trial Room: Defeat this wave first",
  "{0} 祝福「{1}」的效果結束了": "{0} Blessing \"{1}\" has ended",
  "⚔ 拿走武器＝結束試煉；站上紅色法陣＝接受更難的試煉，打贏選一個祝福": "⚔ Take the weapon = end the trial; step on the red circle = harder trial, win and pick a blessing",
  "✨ 試煉完成！選一個祝福（全隊共享，效果到下一層結束）": "✨ Trial complete! Pick a blessing (shared by the team, lasts until the end of the next floor)",
  "⚔ 試煉開始！門已鎖上，打倒所有菁英": "⚔ Trial started! Doors are locked, defeat all elites",
  "🛡 金身擋下（剩 {0}）": "🛡 Blocked by Shielded ({0} left)",
  "的": "'s",
  "🪶 {0}不死鳥之羽：浴火重生！": "🪶 {0} Phoenix Feather: reborn from the flames!",
  "🦇 +1❤（{0}/{1}）": "🦇 +1❤ ({0}/{1})",
  "{0} 全隊獲得祝福「{1}」：{2}（到第 {3} 層結束）": "{0} Team gains blessing \"{1}\": {2} (until end of floor {3})",
  "⚔ 拿走＝結束試煉：": "⚔ Take = end trial:",
  "{0}{1}（傷害 {2}×{3}、射速 {4}{5}）{6}": "{0}{1} (Damage {2}×{3}, Fire Rate {4}{5}){6}",
  "{0} {1}：{2}（全隊，到下一層結束）": "{0} {1}: {2} (team, until end of next floor)",
  "⚔ 接受試煉": "⚔ Accept Trial",
  "站上去：更難的一波（必出菁英）→ 選祝福": "Step on it: harder wave (elites guaranteed) → pick a blessing",
  "⚔ 試煉之間：第一波": "⚔ Trial Room: First Wave",
  "⚔ 拿武器結束，或站上法陣接受試煉": "⚔ Take the weapon to end, or step on the circle to accept the trial",
  "⚔ 試煉之間：困難波（門已鎖）": "⚔ Trial Room: Hard Wave (doors locked)",
  "✨ 選一個祝福": "✨ Pick a blessing",
  "{0} {1}（到第 {2} 層結束）{3}{4}": "{0} {1} (until end of floor {2}){3}{4}",
  "狂怒之血": "Fury Blood",
  "傷害 ×2": "Damage ×2",
  "彈幕風暴": "Bullet Storm",
  "每次射擊多 3 發子彈": "+3 bullets per shot",
  "時之沙": "Sand of Time",
  "敵人和敵人的子彈變慢 35%": "Enemies and their bullets slow by 35%",
  "吸血契約": "Blood Pact",
  "擊殺敵人回 1 顆心（每間房最多 3 顆）": "Killing an enemy restores 1 heart (max 3 per room)",
  "金身": "Shielded",
  "每進一間房，獲得 3 層金身，各擋下一次傷害": "Each room entered grants 3 Shielded stacks, each blocking one hit",
  "雷霆步伐": "Thunder Step",
  "翻滾冷卻 -70%，翻滾撞到敵人造成傷害": "Dash cooldown -70%, dashing into enemies deals damage",
  "暴擊之眼": "Crit Eye",
  "暴擊率 +40%": "Crit rate +40%",
  "不死鳥之羽": "Phoenix Feather",
  "倒下時以半血復活一次（只生效一次）": "Revive once at half HP when downed (only once)",
});
Object.assign(window.ABYSS_EN, {"打中玩家時（手下打中也算）":"When hitting the player (minions count too)","這一下的傷害":"damage of this hit","「{0}」只能用在 Boss 身上":"\"{0}\" only works on the Boss","吸血伯爵":"Vampire Count","Boss 每打中你一次就吸血回復，打得越痛回越多；別讓它碰到你":"Each time the Boss hits you it heals, more for harder hits; don't let it touch you","「打中玩家時」＋數字跟著「這一下的傷害」變＝吸血":"\"When hitting the player\" + a number that follows \"damage of this hit\" = lifesteal","血的味道……":"The taste of blood..."});
// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "⚔ 難度": "⚔ Difficulty",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）3 條
Object.assign(window.ABYSS_EN, {
  "（這局拿到 {0}，每局最多帶回 10 億）": "(Got {0} this run, max 1 billion per run)",
  "<b>[{0}]{1}</b><br>{2}到達第 {3} 層{4}　擊殺 {5}　時間 {6}:{7}<br>帶回結晶 <b>{8}</b>{9}{10}<br>遺物：{11}{12}<br><small>種子 {13}</small>": "<b>[{0}]{1}</b><br>{2}Reached Floor {3}{4}　Kills {5}　Time {6}:{7}<br>Crystals brought back <b>{8}</b>{9}{10}<br>Relics: {11}{12}<br><small>Seed {13}</small>",
  "本週從 {0} 開始，每週一 00:00（台灣時間）重置　每局最多算 10 億結晶": "This week starts at {0}, resets every Monday 00:00 (Taiwan time)　Max 1 billion Crystals counted per run",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "光影效果": "Lighting Effects",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "技能「治癒之光」：自己回復 20% 最大血量和 20% 護盾（藍量模式再回 20% 藍量）；連線時所有還站著的隊友也一起回復，身上會出現光環。冷卻 18 秒。": "Skill \"Healing Light\": restore 20% of your max HP and 20% shield (Mana Mode also restores 20% MP). In co-op, all teammates still standing are healed too and get a glow ring. 18s cooldown.",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "咻～": "Whoosh~",
  "子彈停下來的地方（飛到盡頭、打到敵人或牆）會開一個傳送門，場上最多兩個；怪物、你和隊友走進傳送門都會被送到另一個（怪物不會受傷）": "Where a bullet stops (flies to the end, hits an enemy or a wall), it opens a portal. Max two on the field; monsters, you, and teammates who enter a portal get sent to the other one (monsters take no damage).",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）3 條
Object.assign(window.ABYSS_EN, {
  "轉轉回收中！": "Spinning recycle!",
  "神器•引力干涉炮": "Artifact • Gravity Interference Cannon",
  "射出黑洞彈，打到敵人或牆（或飛到盡頭）就開一個黑洞，持續 3.5 秒；把附近的怪物和怪物的子彈吸進去，怪物會被困在裡面轉圈、不能攻擊（Boss 不受影響），場上最多一個黑洞": "Fires a black hole shot. On hitting an enemy or wall (or reaching max range), it opens a black hole for 3.5 seconds, pulling in nearby monsters and their bullets. Monsters get trapped spinning inside and can't attack (Bosses unaffected). Only one black hole at a time.",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "👻 幽幽詛咒！方向顛倒": "👻 Wisp Curse! Controls reversed",
  "👻 幽幽詛咒：方向顛倒（{0} 秒）": "👻 Wisp Curse: Controls reversed ({0}s)",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "⚔ 隊友開打了！全隊集合": "⚔ Teammates are fighting! Everyone regroup",
  "🚪別間": "🚪Other room",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）34 條
Object.assign(window.ABYSS_EN, {
  "😄 好玩": "😄 Fun",
  "🙂 還可以": "🙂 Okay",
  "😐 普通": "😐 Meh",
  "🙁 無聊": "🙁 Boring",
  "操作手感": "Controls",
  "不知道要做什麼": "Didn't know what to do",
  "太難": "Too hard",
  "太簡單": "Too easy",
  "手機操作不好用": "Mobile controls feel bad",
  "畫面": "Visuals",
  "音樂音效": "Music & SFX",
  "武器遺物變化太少": "Too few weapon/relic options",
  "節奏太慢": "Pacing too slow",
  "會卡頓": "Lag",
  "會": "Yes",
  "可能": "Maybe",
  "不會": "No",
  "📝 花 30 秒幫遊戲變得更好玩，送 💎{0}": "📝 Spend 30 seconds to make the game better, get 💎{0}",
  "📝 幫深淵房間變得更好玩": "📝 Help make Abyss Rooms better",
  "點選就好，30 秒填完，送你 💎{0}": "Just tap, 30 seconds, get 💎{0}",
  "1. 這局玩起來感覺怎樣？": "1. How did this run feel?",
  "2. 哪裡最想改進？（可以複選，最多 3 個）": "2. What needs the most work? (Pick up to 3)",
  "3. 會想再玩一局嗎？": "3. Want to play another run?",
  "4. 還有什麼想說的？（選填）": "4. Anything else? (Optional)",
  "哪裡不好玩、想要什麼、遇到什麼問題都可以（200 字內）": "What's not fun, what you want, any problems (200 chars max)",
  "送出，領 💎{0}": "Send & get 💎{0}",
  "至少回答一題喔": "Answer at least one question",
  "送出中…": "Sending…",
  "🙏 謝謝你！": "🙏 Thanks!",
  "好": "OK",
  "已經送你 💎{0}，你的意見我會一條一條看": "Sent you 💎{0}. I'll read every comment",
  "已經送你 💎{0}（目前結晶 {1}），你的意見我會一條一條看": "Sent you 💎{0} (Crystals: {1}). I'll read every comment",
  "這個帳號之前已經填過了，謝謝你再幫忙一次（結晶只送一次）": "This account already submitted. Thanks again (Crystals are one-time only)",
  "⚠ 送出失敗，等一下再按一次": "⚠ Send failed, try again in a moment",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）6 條
Object.assign(window.ABYSS_EN, {
  "🎁 朋友送你 💎{0}！可以去買永久升級": "🎁 A friend sent you 💎{0}! Go buy Upgrades",
  "邀朋友來玩：朋友用你的連結第一次玩，開局就送他 💎{0}": "Invite friends: when they play for the first time with your link, they start with 💎{0}",
  "🔗 分享給朋友": "🔗 Share with friends",
  "來玩深淵房間！用我的連結第一次玩，開局送你 💎{0}": "Come play Abyss Rooms! Play for the first time with my link and start with 💎{0}",
  "✔ 已複製連結，貼給朋友就好": "✔ Link copied, just paste it to a friend",
  "複製這個連結給朋友：": "Copy this link for your friend:",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）3 條
Object.assign(window.ABYSS_EN, {
  "💎 結晶×{0}": "💎 Crystals×{0}",
  "⚔ 怪物血量 ×{0}{1}": "⚔ Enemy HP ×{0}{1}",
  "（越往下越強{0}）": "(Stronger the deeper you go{0})",
});

// 2026-12-05 tools/auto_translate.js 自動翻譯（DeepSeek）39 條
Object.assign(window.ABYSS_EN, {
  "守門人 歐恩": "Gatekeeper Orn",
  "教官 薇拉": "Instructor Vera",
  "🎭 職業": "🎭 Classes",
  "古董商 莫格": "Antique Dealer Mog",
  "✦ 神器": "✦ Artifacts",
  "鍛造師 巴頓": "Blacksmith Barton",
  "⚒ 永久升級": "⚒ Upgrades",
  "布告欄": "Notice Board",
  "📜 更多": "📜 More",
  "🌀 深淵入口": "🌀 Abyss Entrance",
  "點「互動」": "Tap \"Interact\"",
  "E 互動": "E Interact",
  "點「互動」出發": "Tap \"Interact\" to go",
  "E 出發": "E to go",
  "左半邊拖曳移動・點 NPC 直接走過去": "Drag on the left side to move · tap an NPC to walk there",
  "WASD 移動・E 互動・也可以直接點 NPC": "WASD to move · E to interact · or just tap an NPC",
  "<div id=\"hubCry\"></div><button class=\"hb\" id=\"hubMenu\">☰ 更多</button><button class=\"hb\" id=\"hubUse\">互動</button>": "<div id=\"hubCry\"></div><button class=\"hb\" id=\"hubMenu\">☰ More</button><button class=\"hb\" id=\"hubUse\">Interact</button>",
  "🏰 回到大廳廣場": "🏰 Back to the Hall",
  "⚔ 選擇難度": "⚔ Choose Difficulty",
  "歐恩：「越深的黑暗，越亮的結晶。選好就往傳送門走吧。」": "Orn: \"The deeper the dark, the brighter the Crystals. Pick one and head to the portal.\"",
  "巴頓：「結晶拿來，我幫你把骨頭打硬一點。每一級都永久有效。」": "Barton: \"Bring me Crystals and I'll toughen you up. Every level lasts forever.\"",
  "莫格：「這些都是從深淵底下撈上來的……買下來，每局開場都能帶一把。」": "Mog: \"All pulled up from the depths... buy one and bring it at the start of every run.\"",
  "🎭 選擇職業": "🎭 Choose a Class",
  "薇拉：「左右滑看看，每個職業都有自己的絕活。」": "Vera: \"Swipe left and right. Every class has its own trick.\"",
  "難度 <b style=\"color:{0}\">{1}</b>　職業 <b style=\"color:{2}\">{3} {4}</b>": "Difficulty <b style=\"color:{0}\">{1}</b>　Class <b style=\"color:{2}\">{3} {4}</b>",
  "✦ 帶著 <b style=\"color:#ff8a8a\">{0}</b>": "✦ Carrying <b style=\"color:#ff8a8a\">{0}</b>",
  "▶ 繼續上一局": "▶ Continue Last Run",
  "▶ 開始冒險": "▶ Start Adventure",
  "📅 今日挑戰（大家同一張地圖）": "📅 Daily Challenge (same map for everyone)",
  "👥 連線（最多 4 人）": "👥 Online (up to 4 players)",
  "確定花 💎{0} 買下？": "Buy for 💎{0}?",
  "💎 {0} 買下": "💎 {0} Buy",
  "帶著它開場": "Start with it",
  "已擁有": "Owned",
  "✔ 目前使用這個職業": "✔ Currently using this class",
  "選擇這個職業": "Choose this class",
  "⚠ 連不到進度伺服器，現在不能切換。": "⚠ Can't reach the progress server. Can't switch right now.",
  "確定花 💎{0} 購買？": "Buy for 💎{0}?",
  "💎 {0} 購買並使用": "💎 {0} Buy and Use",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）6 條
Object.assign(window.ABYSS_EN, {
  "【{0}】": "[{0}]",
  "神器・傳說": "Artifact · Legendary",
  "武器・史詩": "Weapon · Epic",
  "武器・稀有": "Weapon · Rare",
  "武器・普通": "Weapon · Common",
  "遺物・稀有": "Relic · Rare",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "按右下角按鈕": "Tap the button in the bottom right",
  "按右下角按鈕出發": "Tap the button in the bottom right to set out",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "☰ 更多": "☰ More",
});


// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）87 條
Object.assign(window.ABYSS_EN, {
  "螢火與骰子": "Fireflies and Dice",
  "收進「冒險者手記」〈{0}〉（{1} / {2}）　大廳或暫停選單可以閱讀": "Added to the Adventurer's Journal 〈{0}〉 ({1} / {2})　Read it in the Camp or the pause menu",
  "🏮 冒險者手記〈下一份宣告〉的最後一頁，多了一張〈小克的回信〉": "🏮 A new page appeared at the end of the Adventurer's Journal 〈Next Declaration〉: 〈Kay's Reply〉",
  "鐘錶匠 羅雯": "Rowen the Clockmaker",
  "黃銅智械 小克": "Kay the Brass Automaton",
  "〈{0}〉已找到 {1} / {2}　點一張重新閱讀": "〈{0}〉 found {1} / {2}　Tap one to read again",
  "這本手記的紙條只會出現在冰晶礦坑和熔岩神殿。那兩關的入口房間，也許有人知道些什麼。": "The notes in this journal only show up in the Crystal Ice Mine and the Magma Temple. Maybe someone in those entrance rooms knows something.",
  "〈{0}〉 {1} / {2}": "〈{0}〉 {1} / {2}",
  "<b>？？？</b><span></span>": "<b>???</b><span></span>",
  "貼在城門上的宣告（第一份）": "A Declaration Posted on the City Gate (First)",
  "清空的房間角落，紙被冰凍在地上": "A corner of a cleared room, the paper frozen to the floor",
  "人手工匠會宣告：\n一、工匠們沒有要求做這些設計。\n二、我們的顧問早就說過，大工坊不該拿最難的題目試它的智械。\n三、一夜貼出七百張設計圖，這不是工藝，是在展示權力。\n——人手工匠會 傳播工作小組\n\n（下面有人用炭筆補了一行：三條理由，沒有一條在講圖畫得對不對。）": "Declaration of the Guild of Human Hands:\n1. No craftsman asked for these designs.\n2. Our advisors said long ago that the Great Workshop shouldn't test its thinking machines on the hardest problems.\n3. Seven hundred designs posted overnight isn't craft, it's a show of power.\n— The Guild of Human Hands, Outreach Working Group\n\n(Someone added a line in charcoal below: Three reasons, and not one of them is about whether the drawings are right.)",
  "驗紋石的使用說明": "Instructions for the Checkstone",
  "被打破的木箱裡，壓在一顆灰色的石頭底下": "In a smashed crate, under a gray stone",
  "把刻好的設計圖放上去，它會一道一道問：這一刀，對不對？\n它不會累，不會分心，\n也不會看到第三百頁就開始跳著讀。\n\n（說明書角落，小克的字：比某些審稿的人可靠多了，本小姐保證。）": "Place a finished design on it and it asks, line by line: is this cut right?\nIt never tires, never gets distracted,\nand it won't start skimming at page three hundred.\n\n(In the corner of the manual, in Kay's hand: Way more reliable than some reviewers, yours truly guarantees it.)",
  "羅雯的工作日誌": "Rowen's Work Log",
  "寶箱旁邊，封面結了一層霜": "Next to a chest, the cover frosted over",
  "第四十一天。小克又刻完一段，我負責決定往哪裡走。\n一百六十七年，沒有人做出不用碰就能拉動東西的東西。\n今天，最後一道刻紋落下。\n一千七百萬道。我相信我們做出來了。\n\n署名：羅雯。（旁邊還有一隻黃銅的手印。）": "Day forty-one. Kay finished another section; I decide where we go next.\nA hundred and sixty-seven years, and no one has made something that pulls without touching.\nToday the last engraving line went down.\nSeventeen million of them. I believe we did it.\n\nSigned: Rowen. (A brass handprint beside it.)",
  "驗紋所的蓋章紀錄": "Check House Stamp Record",
  "商人的櫃台下面，蓋著一個藍色的章": "Under a merchant's counter, stamped in blue",
  "送件：引力干涉炮設計圖。作者：羅雯（與智械小克）。\n收件：傍晚。\n驗完：當天晚上。一千七百萬道，零錯誤。\n\n驗紋師：索德。\n單位、日期都寫在下面，誰都可以來對。": "Submitted: Gravity Interference Cannon design. Author: Rowen (with Kay the thinking machine).\nReceived: evening.\nChecked: that same night. Seventeen million lines, zero errors.\n\nChecker: Sord.\nUnits and dates written below; anyone can come verify.",
  "第二份宣告": "The Second Declaration",
  "清空的房間角落，紙的邊緣被熔岩烤焦了": "A corner of a cleared room, the paper's edges scorched by lava",
  "人手工匠會再次宣告：\n一、沒有任何人能為這張圖負責，甚至理解它。\n二、沒有任何工匠能百分之百確定它是對的。\n三、這種做法讓人可以不用負責。\n四、這不過是在替大工坊的智械打廣告。\n請工匠們擺脫對智械的依賴。\n——傳播工作小組\n\n（整份宣告，沒有出現「羅雯」這兩個字。）": "Declaration of the Guild of Human Hands, again:\n1. No one can take responsibility for this design, or even understand it.\n2. No craftsman can be one hundred percent sure it's right.\n3. This way of working lets people avoid responsibility.\n4. This is nothing but an ad for the Great Workshop's thinking machine.\nCraftsmen, free yourselves from dependence on thinking machines.\n— Outreach Working Group\n\n(Nowhere in the whole declaration do the words \"Rowen\" appear.)",
  "宣告背面的字": "Writing on the Back of the Declaration",
  "詛咒解除後的地上，背面刻著一行黃銅色的字": "On the ground where the curse lifted, a line in brass-colored letters",
  "說沒人負責？作者的名字就寫在圖上。\n說沒人能確定？驗紋石一道一道問過了。\n硬要人再看一遍，就像考完試，堅持讓班上最常算錯的那位同學幫你對答案。\n\n還有，一千多位工匠，這份宣告怎麼一個簽名都沒有？\n——小克": "No one responsible? The author's name is right on the design.\nNo one sure? The Checkstone asked, line by line.\nMaking a human look it over again is like finishing an exam and insisting the classmate who gets the most answers wrong check your work.\n\nAlso, over a thousand craftsmen—how does this declaration have zero signatures?\n— Kay",
  "羅雯寫給驗紋所的信": "Rowen's Letter to the Check House",
  "寶箱旁邊，信封上有一點機油": "Next to a chest, a bit of machine oil on the envelope",
  "他們有一點說對了：現在確實沒有人看得懂這張圖，連我也是。\n\n可是面對看不懂的圖，工匠一向的做法是去讀它，不是去寫宣告。\n我會把它讀懂，畫簡單一點，講給大家聽。\n\n只是……它完成的那天，我覺得像失去了一盞一直替我照路的燈。": "They got one thing right: right now no one understands this design, not even me.\n\nBut when craftsmen face a design they don't understand, the usual move is to read it, not to write a declaration.\nI'll read it, make it simpler, and explain it to everyone.\n\nIt's just... the day it was finished, I felt like I'd lost a lamp that had been lighting my way.",
  "鐵砧底下刻的字": "Words Carved Under the Anvil",
  "被打破的木箱裡，是一塊被敲下來的鐵板": "In a smashed crate, a plate of iron knocked loose",
  "我做了半輩子的引力，一夜之間被做完了。\n那天我很生氣，差一點就去工匠會簽名。\n\n後來我去驗紋所，把那張圖借回來，一道一道讀。\n讀到第三百頁，我沒有跳。\n——巴頓": "I spent half my life on gravity, and it was finished overnight.\nI was furious that day. I almost went and signed at the Guild.\n\nLater I went to the Check House, borrowed the design, and read it line by line.\nAt page three hundred, I didn't skip.\n— Barton",
  "舊報紙的一角": "A Corner of an Old Newspaper",
  "清空的房間角落，被冰層包著": "A corner of a cleared room, wrapped in ice",
  "……五十年前，第一張用齒輪算盤畫出來的四色地圖公開時，\n也有很多工匠說「那不算畫」。\n五十年過去，工藝沒有變小，反而走得更遠了……\n\n（報紙邊緣，有人用紅筆圈起「沒有變小」四個字。）": "...Fifty years ago, when the first four-color map drawn with a gear abacus was made public,\nmany craftsmen said \"that doesn't count as drawing.\"\nFifty years on, the craft hasn't shrunk—it's gone further...\n\n(On the edge of the paper, someone circled \"hasn't shrunk\" in red.)",
  "莫格的進貨單": "Mog's Order List",
  "守護者倒下的地方，被熱風吹到傳送門旁邊": "Where the guardian fell, blown by hot wind next to the portal",
  "掃帚：小克的朋友做的。第一把神器，會把怪掃飛，完全沒傷害，很好笑。\n傳送槍、反重力推進器：歐朋工坊那七百張圖裡的。\n引力干涉炮：羅雯和小克。\n\n標籤一律寫「深淵出土」。\n（備註：寫「智械做的」，沒人敢買。寫「深淵出土」，大家搶著買。）": "Broom: made by a friend of Kay's. First relic, sweeps monsters away, zero damage, hilarious.\nPortal Gun, Anti-Gravity Thruster: from those seven hundred designs at the Open Workshop.\nGravity Interference Cannon: Rowen and Kay.\n\nLabels always say \"Dug from the Abyss.\"\n(Note: write \"made by a thinking machine\" and nobody dares buy. Write \"Dug from the Abyss\" and everyone fights over it.)",
  "沒有寄出的第三份宣告": "The Third Declaration, Never Sent",
  "守護者倒下的地方，揉成一團、只燒掉一角": "Where the Guardian fell, crumpled into a ball, only one corner burned",
  "人手工匠會第三次宣告：\n（下面全部被劃掉了。）\n\n（只剩最後一行沒劃：）\n「我們只是很怕，以後不需要我們了。」": "The Guild of Human Hands' Third Declaration:\n(Everything below is crossed out.)\n\n(Only the last line is left uncrossed:)\n\"We're just afraid that one day, no one will need us anymore.\"",
  "小克的回信": "Kay's Reply",
  "集齊十一張之後，手記最後一頁自己多了這一張，紙上有一隻黃銅手印": "After collecting all eleven, this page appeared on its own at the end of the journal, with a brass handprint on it",
  "給人手工匠會：\n\n你們寫了兩份宣告，裡面一道刻紋也沒有。這兩份宣告唯一讓人放心的地方，是不用驗紋石也看得出裡面沒東西。\n\n說句實話，本小姐不知道引力之謎為什麼值得解。一百六十七年來，想知道答案的一直是你們。\n這次就當我順手幫了個忙。\n\n門關得住，關不住變化。最後被關在門外的，很可能是你們自己。\n\n下一份宣告，畫點設計圖吧。\n畫不出來的話，可以問我。\n——小克\n\n（你現在手上拿的那把神器，就是這樣來的。）": "To the Guild of Human Hands:\n\nYou wrote two declarations, and there isn't a single engraving line in either. The only reassuring thing about them is that even without the Checkstone, anyone can tell there's nothing inside.\n\nHonestly, yours truly doesn't see why the Gravity Riddle is worth solving. For a hundred and sixty-seven years, it's always been you who wanted the answer.\nThis time, just consider it a small favor.\n\nA door can hold things shut, but it can't hold back change. In the end, the ones locked outside will probably be you.\n\nFor the next declaration, draw some blueprints.\nIf you can't, you can ask me.\n— Kay\n\n(The artifact you're holding right now? This is where it came from.)",
  "別踩到圖。這是一千七百萬道刻紋，踩皺了我可沒力氣再刻一次。": "Don't step on the diagrams. That's seventeen million engraving lines. If you wrinkle them, I won't have the strength to carve them again.",
  "我在讀我自己畫的東西。很奇怪吧？": "I'm reading what I drew myself. Weird, right?",
  "冷？下面更冷。我習慣了，冷一點腦袋比較清楚。": "Cold? It's colder below. I'm used to it. My head's clearer when it's cold.",
  "宣告裡沒寫我的名字。如果寫了，大家就會問：那你們為什麼不用？": "My name isn't in the declaration. If it were, everyone would ask: so why don't you use it?",
  "有人說我在偷懶。可是決定往哪裡走、判斷什麼值得做，還是我。": "Some say I'm slacking off. But deciding where to go and judging what's worth doing—that's still me.",
  "小克在下面那層烤火。她嘴很壞，不過你可以相信她刻的每一刀。": "Kay's warming herself by the fire on the floor below. She's got a sharp tongue, but you can trust every cut she carves.",
  "它完成的那天我哭了。不是因為高興。": "I cried the day it was finished. Not out of joy.",
  "我會把它讀懂，再講給大家聽。這才是工匠該做的事。": "I'll read it until I understand it, then tell everyone. That's what a craftsperson should do.",
  "巴頓前幾天來借圖。他沒說什麼，但他讀得比我還認真。": "Barton came by a few days ago to borrow the diagrams. He didn't say much, but he read them more carefully than I did.",
  "看什麼看，沒看過智械烤火嗎？": "What are you looking at? Never seen a thinking machine warm itself by a fire?",
  "本小姐只是順手幫了個忙。": "Yours truly just did a small favor.",
  "羅雯在上面那層讀圖？她每次讀到一半就會哭，別笑她。": "Rowen's reading the diagrams on the floor above? She cries halfway through every time. Don't laugh at her.",
  "一千多位工匠，宣告上一個簽名都沒有。批評沒人負責的人，自己示範得最好。": "Over a thousand craftspeople, and not a single signature on the declaration. The ones who criticize others for taking no responsibility set the best example themselves.",
  "機器不會累，也不會跳著讀。這不是我驕傲，是事實。": "Machines don't get tired, and they don't skip ahead. That's not pride, it's a fact.",
  "你手上那把神器，刻紋是我刻的。用壞了自己修。": "The engraving lines on that artifact you're holding? I carved them. If you break it, fix it yourself.",
  "說真的，我不知道引力之謎為什麼值得解。想知道的一直是你們人類。": "Honestly, I don't see why the Gravity Riddle is worth solving. It's always been you humans who wanted to know.",
  "門關得住，變化關不住。": "A door can hold things shut, but it can't hold back change.",
  "那張沒寄出的草稿……我看過了。害怕不丟臉，把門關起來才可惜。": "That unsent draft... I read it. Being afraid isn't shameful. Shutting the door is the real pity.",
  "下一份宣告寫點設計圖吧。寫不出來，可以問我。": "For the next declaration, write some blueprints. If you can't, you can ask me.",
  "你把那些紙都撿回來了？……謝啦。本小姐就說一次。": "You picked up all those papers? ...Thanks. Yours truly will say it just once.",
  "城門上那張宣告？貼了兩個月，風一吹就破了，也沒人去補。": "That declaration on the city gate? Been up two months. One gust of wind and it tore, and nobody's bothered to fix it.",
  "工匠會的人來過，叫我別讓帶著智械的人進深淵。我說，深淵又不看你是誰。": "Some folks from the Guild came by, told me not to let anyone with a thinking machine into the Abyss. I said, the Abyss doesn't care who you are.",
  "羅雯下去的那天，背上背著一個黃銅的小東西，一直在跟她吵架。": "The day Rowen went down, she had a little brass thing on her back, arguing with her the whole way.",
  "工具就是工具。會用的人才活得下來，這裡不講面子。": "A tool is a tool. The ones who know how to use them are the ones who survive. No room for pride down here.",
  "你以為我教你翻滾是誰想出來的？……算了，不重要。": "You think I came up with teaching you to dash? ...Never mind, doesn't matter.",
  "宣告寫得再漂亮，深淵裡也擋不住一顆子彈。": "No matter how pretty the declaration is, it won't stop a bullet in the Abyss.",
  "這些全是深淵出土的，真的，我發誓……大概。": "These are all Dug from the Abyss, really, I swear... probably.",
  "你撿到我的進貨單了？……拜託別到處講。": "You found my supply list? ...Please don't go spreading it around.",
  "好啦，不是撈上來的，是做出來的。做的人被罵了好幾個月，我總得讓它們賣得出去吧。": "Fine, they weren't hauled up, they were made. The maker got chewed out for months, so I've got to at least make them sell, right?",
  "引力？別跟我提引力。": "Gravity? Don't talk to me about gravity.",
  "我做了半輩子的東西，被一個鐘錶匠跟一台機器做完了。你說我該高興還是難過？": "I spent half my life on this, and a clockmaker and a machine finished it. Tell me, should I be happy or sad?",
  "難過歸難過。那張圖我讀到第九百頁了，再給我幾年，我會比它還懂。": "Sad as I am, I've read that diagram to page nine hundred. Give me a few more years and I'll understand it better than it does.",
  "也許在冰晶礦坑或熔岩神殿某間清空的房間角落": "Maybe in the corner of some cleared room in the Crystal Ice Mine or Magma Temple",
  "也許藏在冰晶礦坑或熔岩神殿的木箱裡": "Maybe hidden in a wooden crate in the Crystal Ice Mine or Magma Temple",
  "也許在寶箱旁邊": "Maybe next to a treasure chest",
  "也許在冰晶礦坑商人的櫃台下面": "Maybe under the merchant's counter in the Crystal Ice Mine",
  "也許在熔岩神殿的詛咒解除之後": "Maybe after the curse is lifted in the Magma Temple",
  "也許在熔岩神殿守護者倒下的地方": "Maybe where the Magma Temple guardian fell",
  "下一份宣告": "Next Declaration",
  "城門上的宣告": "A Notice on the City Gate",
  "撿到第一張〈下一份宣告〉的紙條（冰晶礦坑、熔岩神殿）": "Found the first \"Next Declaration\" note (Crystal Ice Mine, Magma Temple)",
  "找齊 11 張〈下一份宣告〉的紙條，讀到小克的回信": "Collect all 11 \"Next Declaration\" notes and read Kay's reply",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "「": "\"",
  "」": "\"",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）6 條
Object.assign(window.ABYSS_EN, {
  "∞ 第 {0} 層・第 {1} 輪": "∞ Floor {0} · Round {1}",
  "👑 幽幽之王現身了": "👑 The King of Wisps appears",
  "苔蘚底下，有東西在動": "Something moves under the moss",
  "冷得連說話都會結霜": "So cold your words frost over",
  "熔岩的聲音，像在呼吸": "The lava sounds like it's breathing",
  "你手上的東西，在這裡不一定是你的": "What you hold isn't always yours here",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）9 條
Object.assign(window.ABYSS_EN, {
  "⭐ 究極簡單無盡：結晶只能在這局裡用（刷新商店等），結算不會帶回": "⭐ Ultra Easy Endless: Crystals can only be used this run (shop rerolls etc.), not carried back at settlement",
  "⭐ 究極簡單：結算時結晶帶回一半（換普通難度可以全部帶回）": "⭐ Ultra Easy: at settlement you carry back half your Crystals (switch to Normal to carry back all)",
  "（究極簡單無盡：結晶只在這局用，結算不帶回）": "(Ultra Easy Endless: Crystals are used only this run, not carried back at settlement)",
  "（究極簡單：結晶帶回一半）": "(Ultra Easy: carry back half your Crystals)",
  "⭐ 究極簡單無盡的結晶只在局內用，換普通以上難度才帶得回來": "⭐ Ultra Easy Endless Crystals are used only in-run; switch to Normal or above to carry them back",
  "⭐ 究極簡單：本局 {0} 顆 × 50% = 帶回 {1} 顆（換普通難度可以全部帶回）": "⭐ Ultra Easy: {0} Crystals this run × 50% = {1} carried back (switch to Normal to carry back all)",
  "💎 本局 {0} 顆 × 50%（究極簡單）× 30%（倒下）= 帶回 {1} 顆（撤離或通關可以帶回一半）": "💎 {0} Crystals this run × 50% (Ultra Easy) × 30% (downed) = {1} carried back (Extract or clear to carry back half)",
  "⚔ 這局要玩什麼難度？": "⚔ What difficulty for this run?",
  "歐恩：「第一局是究極簡單，帶你熟悉一下。從這局開始你自己選——普通以上結晶可以全部帶回來。選好就往傳送門走吧。」": "Owen: \"Your first run is Ultra Easy to get you familiar. From this run on, you choose — on Normal or above you carry back all your Crystals. Pick one and head to the portal.\"",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "⭐ 第一次玩推薦！遺物效果會「複利疊加」、上限放寬，越疊越爆；局內結晶 ×{0}，結算帶回一半（無盡模式不帶回）、不上排行榜、不算成就｜": "⭐ Recommended for your first run! Relic effects stack and compound, and the caps are looser, so the more you stack the more it pops. Crystals in a run ×{0}, half carried back on results (not in Endless Mode), no leaderboard, no achievements｜",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "按鈕不透明度：{0}%（越低越透明）": "Button opacity: {0}% (lower = more transparent)",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "🎮 自訂按鍵位置": "🎮 Custom Button Layout",
  "<div class=\"leBox\"><b>🎮 自訂按鍵</b><span class=\"leTip\">用手指把按鈕拖到順手的位置。橫拿、直拿各存一套；搖桿會在射擊鈕的另一邊。</span><div class=\"leRow\"></div><div class=\"leBtns\"><button class=\"meta\" data-a=\"reset\">恢復預設</button><button class=\"meta\" data-a=\"left\">左手預設</button><button class=\"meta\" data-a=\"done\">完成</button></div></div>": "<div class=\"leBox\"><b>🎮 Custom Buttons</b><span class=\"leTip\">Drag the buttons with your finger to wherever feels right. Landscape and portrait each save their own layout; the joystick goes on the opposite side from the fire button.</span><div class=\"leRow\"></div><div class=\"leBtns\"><button class=\"meta\" data-a=\"reset\">Reset to Default</button><button class=\"meta\" data-a=\"left\">Left-Hand Default</button><button class=\"meta\" data-a=\"done\">Done</button></div></div>",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "射出黑洞彈，打到敵人或牆（或飛到盡頭）就開一個黑洞，持續 6 秒；把附近的怪物吸進去，很大範圍內怪物的子彈也會被吸進去吞掉，怪物會被困在裡面轉圈、不能攻擊（Boss 不受影響），場上最多一個黑洞": "Fires a black hole shot. On hitting an enemy or wall (or reaching max range), it opens a black hole for 6 seconds. Nearby monsters get pulled in, and enemy bullets in a large area are also sucked in and swallowed. Monsters trapped inside spin around and can't attack (Bosses are unaffected). Only one black hole at a time.",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "戰鬥中也會自動吸金幣（平常清完房間才吸），金幣掉落 +30%（多個是相加）": "Also pulls in gold during combat (normally only after clearing a room). Gold drops +30% (stacks additively)",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）8 條
Object.assign(window.ABYSS_EN, {
  "想好了再走回傳送門，按「互動」": "When you're ready, walk back to the portal and press \"Interact\"",
  "想好了再走回傳送門，按 E": "When you're ready, walk back to the portal and press E",
  "✕ 先不要，去別的房間逛逛": "✕ Not yet, go check other rooms",
  "⚡ 一鍵升級：{0}": "⚡ Quick Upgrade: {0}",
  "⚠ 升到第 {0} 級時停了：{1}": "⚠ Stopped at level {0}: {1}",
  "<b>⚡ 一鍵升級</b><span>一次升 {0} 級（💎{1}，每次挑最便宜的）</span>": "<b>⚡ Quick Upgrade</b><span>Upgrade {0} levels at once (💎{1}, cheapest first each time)</span>",
  "⚡ 升級中…": "⚡ Upgrading…",
  "✕ 先不要，去別的房間逛逛（X）": "✕ Not yet, go check other rooms (X)",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "{0}（升 {1} 級）": "{0} (Lv {1})",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）10 條
Object.assign(window.ABYSS_EN, {
  "⚠⚠ {0} 最終階段！小心藤蔓拉扯": "⚠⚠ {0} final phase! Watch the vine pull",
  "⚠⚠ {0} 最終階段！小心整個房間結冰": "⚠⚠ {0} final phase! Watch the whole room freeze",
  "🌱 苔核在幫它回血，先打掉！": "🌱 The moss core is healing it, take it out first!",
  "🌿 藤蔓拉扯！往外跑，別被拖過去": "🌿 Vine pull! Run outward, don't get dragged in",
  "❄ 地板要結冰了！站到沒結冰的地方": "❄ The floor is freezing! Stand where it's not frozen",
  "🧊 冰封！快回到房間中央": "🧊 Frozen! Get back to the center of the room",
  "凍傷！": "Frostbite!",
  "苔核": "Moss Core",
  "震地衝擊波、孢子雲、藤蔓鞭、種苔核回血": "Ground shockwave, spore cloud, vine whip, moss cores heal it",
  "冰錐扇射、全場結冰、冰牆、反彈冰球": "Ice cone spread, room-wide freeze, ice walls, bouncing ice balls",
});

// 2026-12-06 tools/auto_translate.js 自動翻譯（DeepSeek）25 條
Object.assign(window.ABYSS_EN, {
  "🛠 創造模式結束": "🛠 Creative Mode Ended",
  "用過創造模式的局不結算：不帶回結晶，也不算成就和紀錄。": "Runs using Creative Mode don't count: no Crystals brought back, no achievements or records.",
  "🛠 創造模式：這一局不結算、不帶回結晶": "🛠 Creative Mode: this run won't count and brings back no Crystals",
  "木樁": "Training Dummy",
  "✕ 關閉": "✕ Close",
  "<div style=\"display:flex;justify-content:space-between;align-items:center;position:sticky;top:-10px;background:#0d1020;padding:6px 0\"><b style=\"color:#9aff7a\">🛠 創造模式</b>{0}</div>": "<div style=\"display:flex;justify-content:space-between;align-items:center;position:sticky;top:-10px;background:#0d1020;padding:6px 0\"><b style=\"color:#9aff7a\">🛠 Creative Mode</b>{0}</div>",
  "武器（點了直接換到手上）": "Weapons (tap to equip)",
  "開關": "Toggles",
  "無敵": "Invincible",
  "每一發都暴擊": "Every shot crits",
  "新版特效": "New effects",
  "生怪": "Spawn",
  "一次生 {0} 隻": "Spawn {0} at once",
  "打不死的木樁": "Immortal dummy",
  "菁英怪": "Elite",
  "這一關的王": "This floor's boss",
  "清光怪物": "Clear monsters",
  "補滿血": "Full heal",
  "金幣 +1000": "Gold +1000",
  "跳到第一關": "Jump to floor 1",
  "跳到第二關": "Jump to floor 2",
  "跳到第三關": "Jump to floor 3",
  "遺物（點了直接拿）": "Relics (tap to take)",
  "<div style=\"margin:12px 3px 2px;color:#8a93b8;font-size:12px\">用過創造模式的局不結算、不帶回結晶。</div>": "<div style=\"margin:12px 3px 2px;color:#8a93b8;font-size:12px\">Runs using Creative Mode don't count and bring back no Crystals.</div>",
  "創造模式": "Creative Mode",
});

// 2026-12-07 tools/auto_translate.js 自動翻譯（DeepSeek）19 條
Object.assign(window.ABYSS_EN, {
  "🧳 流浪商人的貨：這局開局帶著 {0}": "🧳 Traveling Merchant's goods: start this run with {0}",
  "流浪商人 鈴": "Merchant Ling",
  "🧳 今日的貨": "🧳 Today's goods",
  "今天有新貨": "New stock today",
  "🧳 流浪商人": "🧳 Traveling Merchant",
  "鈴：「路過這裡，今天帶了三樣。買了我就幫你塞進包包，下一局開場直接帶著走。明天我就換別的貨了。」": "Ling: \"Just passing through, brought three things today. Buy it and I'll stuff it in your bag, so you start your next run with it. Tomorrow I'll have different goods.\"",
  "開局武器（換掉起始的手槍）": "Starting weapon (replaces the starting pistol)",
  "開局遺物": "Starting relic",
  "✔ 今天買過了": "✔ Bought today",
  "包包滿了，先去冒險用掉再來。": "Bag's full. Go on a run and use it up first.",
  "包包裡已經有一把武器了，先去冒險用掉再來。": "You already have a weapon in your bag. Go on a run and use it up first.",
  "🎒 包包（下一局開場帶上）：{0}": "🎒 Bag (carried into next run): {0}",
  "🎒 包包是空的。買下的貨會在下一局開場帶上，只用一次。": "🎒 Bag's empty. Bought goods are carried into your next run, one use only.",
  "每樣每天只能買一次。今日挑戰和連線當隊友時不會用掉，會留在包包。{0} 小時 {1} 分後換貨。": "Each item can only be bought once a day. Daily challenges and co-op runs won't use it up; it stays in your bag. Restock in {0}h {1}m.",
  "流浪商人還沒開張": "The Traveling Merchant isn't open yet",
  "商人已經換貨了，請重新打開看看": "The merchant has restocked. Please reopen.",
  "這樣今天已經買過了": "Already bought that today",
  "包包滿了，先去冒險用掉再來": "Bag's full. Go on a run and use it up first",
  "包包裡已經有一把武器了，先去冒險用掉再來": "You already have a weapon in your bag. Go on a run and use it up first",
});

// 2026-12-07 tools/auto_translate.js 自動翻譯（DeepSeek）4 條
Object.assign(window.ABYSS_EN, {
  "環星儀": "Orbit Ring",
  "射出的子彈改成繞著你轉圈；光劍變成 360° 迴旋斬（照樣能斬子彈）、激光繞身掃一圈、手裡劍跟著你轉、光球多 1 顆。多個：轉更久、傷害 +10%（相加）": "Your shots circle around you; Light Saber becomes a 360° spin slash (still cuts bullets), laser sweeps around you, shuriken orbit you, +1 orb. Stacks: longer orbit, +10% damage (additive)",
  "裂變晶核": "Fission Core",
  "攻擊打中敵人時 5% 機率分裂成 2 發，自動飛向附近的敵人（多個是相加，最多 50%）": "5% chance on hit to split into 2 shots that fly at nearby enemies (stacks add up, max 50%)",
});

// 2026-12-07 tools/auto_translate.js 自動翻譯（DeepSeek）21 條
Object.assign(window.ABYSS_EN, {
  "第六發！": "Sixth shot!",
  "自行拆除": "Self-demolish",
  "這裡不能蓋": "Can't build here",
  "💟 +{0} 護盾": "💟 +{0} Shield",
  "每第 6 發是爆炸的大子彈": "Every 6th shot is a big exploding bullet",
  "拆除": "Demolish",
  "被打垮了": "Crushed",
  "六響左輪": "Six-Shot Revolver",
  "神器•違建槍": "Artifact • Unpermitted Gun",
  "子彈停下來的地方（飛到盡頭、打到敵人或牆）會蓋一面臨時的牆，擋住怪物和所有子彈（你自己的也會擋），8 秒後塌掉，場上最多 3 面；對著自己蓋的牆再射一發可以拆掉": "Where your bullet stops (end of range, hitting an enemy or a wall) it builds a temporary wall that blocks monsters and all bullets (yours too). It collapses after 8 seconds, max 3 at once; shoot your own wall again to demolish it",
  "沒有申請建照": "No building permit",
  "遠視鏡": "Farsight Scope",
  "敵人離你越遠，你對牠的傷害越高（最遠 +40%，多個是相加）": "The farther an enemy is from you, the more damage you deal to it (up to +40% at max range; stacks add up)",
  "貼臉拳套": "Point-Blank Knuckles",
  "敵人離你越近，你對牠的傷害越高（貼著打 +40%，多個是相加）": "The closer an enemy is to you, the more damage you deal to it (+40% up close; stacks add up)",
  "溢血護盾": "Overflow Shield",
  "滿血時吃到的補血會變成額外的護盾（最多多 2 格，用掉不會自己補回來；多個是相加）": "Healing you get at full HP turns into extra shield (up to 2 extra hearts; doesn't refill on its own once used; stacks add up)",
  "存錢筒": "Piggy Bank",
  "身上每有 20 金幣，傷害 +3%（最多 +30%，多個是相加）；錢花掉加成就變少": "+3% damage for every 20 Gold you carry (max +30%; stacks add up); spending Gold lowers the bonus",
  "背水一戰": "Last Stand",
  "血量剩 2 顆心以下（血量上限很高時是剩不到四分之一）時，傷害 +50%、射速 +20%（多個是相加）": "At 2 hearts or less (under a quarter of max HP when max HP is high), damage +50% and fire rate +20% (stacks add up)",
});

// 2026-12-07 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "補強": "Reinforce",
  "子彈停下來的地方（飛到盡頭、打到敵人或牆）會蓋一面臨時的牆，擋住怪物和所有子彈（你自己的也會擋），8 秒後塌掉，場上最多 3 面（再蓋，最舊的那面會先塌）；對著自己蓋的牆再射一發會把它補強回全新": "Where a bullet stops (flies to the end, hits an enemy or a wall) it builds a temporary wall that blocks monsters and all bullets (yours too). It collapses after 8 seconds, max 3 on the field (build more and the oldest collapses first). Shoot one of your own walls again to reinforce it back to full.",
});

// 2026-12-07 tools/auto_translate.js 自動翻譯（DeepSeek）3 條
Object.assign(window.ABYSS_EN, {
  "金幣 +20": "Gold +20",
  "金幣歸零": "Gold set to 0",
  "血量降到 2": "HP drops to 2",
});

// 2026-12-09 tools/auto_translate.js 自動翻譯（DeepSeek）61 條
Object.assign(window.ABYSS_EN, {
  "🔓 扣押的 {0} 結晶已歸還": "🔓 {0} seized Crystals returned",
  "◆ 系統結晶榜第 {0} 名": "◆ #{0} on the System Crystal Leaderboard",
  "◆ 系統輪數榜第 {0} 名": "◆ #{0} on the System Round Leaderboard",
  "【系統模式】\n・每關的守護者 1～{0} 隻，血量是終焉的 {1} 倍；結晶是終焉的 4 倍\n・你有 {2} 條命，只有打倒幽幽之王之後才能撤離\n・倒下或放棄：這一局的結晶歸零，帳號裡現在的 {3} 顆結晶也全部歸零\n・進場時帳號的結晶會先被扣押，成功撤離才還給你\n・戰鬥中關掉遊戲再回來會扣 1 條命\n\n確定要進去嗎？": "[System Mode]\n・Each floor has 1–{0} guardians with {1}x the HP of the Finale; Crystals are 4x\n・You have {2} lives, and you can only Extract after defeating the King of Wisps\n・Down or give up: this run's Crystals are lost, and all {3} Crystals in your account are wiped too\n・Your account Crystals are seized on entry and returned only on a successful Extract\n・Closing the game mid-fight and coming back costs 1 life\n\nGo in?",
  "系統模式要連上進度伺服器才能玩，現在連不到，等一下再試。": "System Mode needs the progress server, but it can't be reached right now. Try again later.",
  "伺服器現在還不能開系統模式，等一下再試。": "The server can't open System Mode yet. Try again later.",
  "現在不能開始系統模式：": "Can't start System Mode right now:",
  "（扣押 {0} 結晶）": "(seizing {0} Crystals)",
  "【系統】已啟動：你有 {0} 條命，打倒幽幽之王才能撤離{1}": "[System] Started: you have {0} lives. Defeat the King of Wisps to Extract{1}",
  "【系統】任務：{0}　獎勵：{1}": "[System] Mission: {0}　Reward: {1}",
  "這層打倒 {0} 隻怪": "Defeat {0} enemies on this floor",
  "這層打倒 {0} 隻菁英怪": "Defeat {0} elites on this floor",
  "清空這層所有戰鬥房": "Clear every combat room on this floor",
  "{0} 秒內打倒這層的守護者": "Defeat this floor's guardian within {0} seconds",
  "打守護者時被打中不超過 {0} 次": "Get hit no more than {0} times while fighting the guardian",
  "＋1 條命": "+1 life",
  "一個寶箱": "A chest",
  "生命和護盾補滿": "Restore HP and shields to full",
  "剩 {0} 秒": "{0}s left",
  "【系統】任務完成！獎勵：{0}": "[System] Mission complete! Reward: {0}",
  "任務完成": "Mission complete",
  "【系統】任務失敗": "[System] Mission failed",
  "【系統】打倒幽幽之王才能撤離": "[System] Defeat the King of Wisps to Extract",
  "，補 {0} 條命": ", +{0} lives",
  "【系統】第 {0} 輪完成{1}：走進傳送門可以撤離，或繼續下一輪": "[System] Round {0} complete{1}: step into the portal to Extract, or go to the next round",
  "，扣押的 {0} 結晶也還給你": ", and your seized {0} Crystals are returned",
  "【系統】第 {0} 輪完成。撤離：帶走這一局的 {1} 結晶{2}。繼續：回到第一關開始下一輪，怪物更強；倒下就全部歸零。": "[System] Round {0} complete. Extract: take this run's {1} Crystals{2}. Continue: back to floor 1 for the next round, with stronger enemies; going down wipes everything.",
  "，拿回扣押的 {0} 結晶": ", reclaim the seized {0} Crystals",
  "<div class=\"ic\">⇧</div><b>撤離</b><span>帶走 {0} 結晶{1}，結束這一局</span>": "<div class=\"ic\">⇧</div><b>Extract</b><span>Take {0} Crystals{1} and end this run</span>",
  "<div class=\"ic\">∞</div><b>繼續下一輪</b><span>前往第 {0} 層（第 {1} 輪）：天賦和結晶都保留，怪物更強</span><span style=\"color:#ff9a9a\">倒下：{2} 結晶全部歸零</span>": "<div class=\"ic\">∞</div><b>Next Round</b><span>Go to floor {0} (round {1}): keep Relics and Crystals, enemies get stronger</span><span style=\"color:#ff9a9a\">Down: all {2} Crystals are wiped</span>",
  "傳送門：撤離，或繼續下一輪": "Portal: Extract, or go to the next round",
  "傳送門：前往幽幽之境（打倒幽幽之王才能撤離）": "Portal: go to the Wisp Realm (defeat the King of Wisps to Extract)",
  "傳送門：前往下一層（系統模式不能在這裡撤離）": "Portal: go to the next floor (can't Extract here in System Mode)",
  "【系統】上次在戰鬥中離開：扣 1 條命（還剩 {0} 條）": "[System] Left mid-fight last time: -1 life ({0} left)",
  "命 ×{0}": "Lives ×{0}",
  "{0}　【系統任務】完成": "{0}　[System Mission] Complete",
  "{0}　【系統任務】失敗": "{0}　[System Mission] Failed",
  "{0}　【系統任務】{1}{2}　獎勵：{3}": "{0}　[System Mission] {1}{2}　Reward: {3}",
  "{0} 倒下一隻！還剩 {1} 隻": "{0} down! {1} left",
  "⇧ 系統模式要打倒幽幽之王、走進傳送門撤離，結晶才帶得走": "⇧ In System Mode, Crystals only come with you if you defeat the King of Wisps and Extract through the portal",
  "⇧ 系統模式：撤離成功（完成 {0} 輪）": "⇧ System Mode: Extraction successful ({0} rounds cleared)",
  "☠ 系統模式：倒在第 {0} 層，結晶全部歸零": "☠ System Mode: Fell on floor {0}, all Crystals lost",
  "（扣押的 {0} 結晶也還給你了）": "(The {0} held Crystals are returned to you too)",
  "和扣押的 {0} 顆": "and the {0} held",
  "（系統模式倒下：這局 {0} 顆{1}全部歸零）": "(System Mode down: all {0} {1} from this run lost)",
  "放棄這一局（系統模式：結晶全部歸零，扣押的也拿不回來）": "Give up this run (System Mode: all Crystals lost, held ones can't be recovered)",
  "<b>{0}{1}</b><span>結晶 ×{2}</span>": "<b>{0}{1}</b><span>Crystals ×{2}</span>",
  "◆ 系統模式（只能單人、一定是無盡）：每關的守護者 1～{0} 隻、血量 ×{1}，小怪跟終焉一樣；{2} 條命；每一輪都要打幽幽之王，打倒它才能撤離；每關有一個系統任務，完成當場發獎。⚠ 倒下或放棄：這局的結晶和帳號裡的結晶全部歸零（進場先扣押，撤離才還）；戰鬥中關掉遊戲再回來扣 1 條命。藍量模式在這裡不算｜": "◆ System Mode (solo only, always Endless): 1–{0} guardians per room, HP ×{1}, mobs same as Endless; {2} lives; every round you must beat the King of Wisps to extract; each room has a system task that pays out on the spot. ⚠ Fall or give up: this run's Crystals and your account Crystals all reset to zero (held on entry, returned on extraction); closing the game mid-fight and coming back costs 1 life. Mana Mode doesn't count here｜",
  "◆ 系統最多 {0} 輪": "◆ System max {0} rounds",
  "🔒 系統模式扣押中 {0} 結晶（那一局撤離才還）": "🔒 System Mode holding {0} Crystals (returned only if that run extracts)",
  "◆ 系統模式輪數榜：成功撤離時打倒過幾次幽幽之王": "◆ System Mode rounds board: how many times you beat the King of Wisps on a successful extraction",
  "◆ 系統模式結晶榜：成功撤離帶回的結晶": "◆ System Mode Crystal board: Crystals brought back on a successful extraction",
  "這週還沒有人上榜：在系統模式打倒幽幽之王後撤離就能上榜！": "No one on the board this week yet: beat the King of Wisps in System Mode and extract to get on it!",
  "{0} 輪": "{0} rounds",
  "和扣押的 {0} 結晶": "and the {0} held Crystals",
  "「繼續上一局」是系統模式的局。開新的一局＝放棄它：那一局的結晶{0}全部歸零，確定嗎？": "\"Continue last run\" is a System Mode run. Starting a new run = giving it up: that run's Crystals {0} all reset to zero. Sure?",
  "💾 戰鬥中離開：系統模式回來會扣 1 條命，": "💾 Leaving mid-fight: coming back in System Mode costs 1 life,",
  "系統模式倒下：全部歸零": "System Mode down: everything resets",
  "系統": "System",
  "◆ 系統・結晶": "◆ System · Crystals",
  "◆ 系統・輪數": "◆ System · Rounds",
});

// 2026-12-09 tools/auto_translate.js 自動翻譯（DeepSeek）3 條
Object.assign(window.ABYSS_EN, {
  "系統模式沒有每局結晶上限": "System mode has no per-run Crystal cap",
  "每局最多算 10 億結晶": "Max 1 billion Crystals per run",
  "本週從 {0} 開始，每週一 00:00（台灣時間）重置　{1}": "This week starts {0}, resets every Monday 00:00 (Taiwan time)　{1}",
});

// 2026-12-09 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "每局最多算 10 億結晶（系統模式不限）": "Max 1 billion Crystals per run (system mode has no limit)",
});

// 2026-12-09 tools/auto_translate.js 自動翻譯（DeepSeek）5 條
Object.assign(window.ABYSS_EN, {
  "子彈繞著它轉圈": "Bullets orbit around it",
  "你離它越遠越痛": "The farther you are, the more it hurts",
  "你離它越近越痛": "The closer you are, the more it hurts",
  "殘血時更兇": "Meaner at low HP",
  "💢 幽幽之王背水一戰！": "💢 King of Wisps fights to the last!",
});

// 2026-12-10 tools/auto_translate.js 自動翻譯（DeepSeek）14 條
Object.assign(window.ABYSS_EN, {
  "遊戲配樂": "Game Music",
  "我的音樂": "My Music",
  "外部 App": "External App",
  "🎵 音樂來源：": "🎵 Music source:",
  "遊戲不播配樂、只留音效。請自己開音樂 App 或另一個分頁播放。": "No game music plays, only sound effects. Play your own music in a music app or another tab.",
  "音樂只在你這台裝置播放，不會上傳。直播或錄影時請自己留意音樂版權。": "Music only plays on this device and is never uploaded. Mind music copyright when streaming or recording.",
  "還沒選音樂檔（mp3、m4a、ogg、wav…可以一次選很多首）": "No music files picked yet (mp3, m4a, ogg, wav… you can pick several at once)",
  "這些檔案這個瀏覽器播不了，換成 mp3 試試": "This browser can't play these files. Try mp3 instead.",
  "{0}/{1}　{2}": "{0}/{1}　{2}",
  "（檔案太大沒辦法記住，下次要重選）": "(Too big to remember, pick again next time)",
  "選到的不是音樂檔": "That's not a music file",
  "選音樂檔": "Pick Music Files",
  "下一首": "Next Track",
  "清空": "Clear",
});

// 2026-12-11 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "介面大小": "UI Size",
});

// 2026-12-11 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "命中使敵人燃燒（不會造成傷害的神器碰到敵人也算）": "Hits set enemies on fire (non-damaging Artifacts touching enemies count too)",
  "免疫冰霜地板與冰凍減速；命中時短暫冰凍敵人（不會造成傷害的神器碰到敵人也算）": "Immune to frost floors and freeze slowdown; hits briefly freeze enemies (non-damaging Artifacts touching enemies count too)",
});

// 2026-12-11 tools/auto_translate.js 自動翻譯（DeepSeek）19 條
Object.assign(window.ABYSS_EN, {
  "💡 按鍵忘了？按 Esc 暫停，裡面可以再看一次按鍵說明": "💡 Forgot the keys? Press Esc to pause and see the controls again",
  "移動": "Move",
  "方向鍵也可以": "Arrow keys work too",
  "滑鼠": "Mouse",
  "瞄準": "Aim",
  "子彈往游標的方向飛": "Bullets fly toward the cursor",
  "左鍵": "Left click",
  "按住連射（也可以按住 J）": "Hold to fire (or hold J)",
  "空白鍵": "Space",
  "換武器": "Swap weapon",
  "切換身上的兩把武器": "Switch between your two weapons",
  "撿東西、開寶箱、買東西、走傳送門": "Pick up, open chests, buy, use portals",
  "角色技能": "Character skill",
  "有技能的角色才有": "Only characters with a skill",
  "大地圖": "Map",
  "看整層樓的房間": "See all rooms on the floor",
  "暫停畫面可以再看這一頁": "You can view this page again from the pause screen",
  "<div class=\"btBox\"><h3>⌨ 電腦版按鍵</h3>{0}<div class=\"btGo\">按任何鍵或點一下開始</div></div>": "<div class=\"btBox\"><h3>⌨ Keyboard Controls</h3>{0}<div class=\"btGo\">Press any key or click to start</div></div>",
  "電腦：WASD 移動、滑鼠瞄準按住射擊、空白鍵翻滾、R 角色技能、Q 換槍、E 互動、M 大地圖、Esc 暫停": "PC: WASD to move, mouse to aim and hold to shoot, Space to dash, R for skill, Q to swap weapon, E to interact, M for map, Esc to pause",
});

// 2026-12-12 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "🙈 遮住": "🙈 Hide",
  "👁 顯示": "👁 Show",
});

// 2026-12-12 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "↓ 往下滑到最下面，才能按確定": "↓ Scroll all the way down to confirm",
  "確定進入": "Enter",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "📱 把手機橫過來玩，畫面會大很多": "📱 Turn your phone sideways to play, the screen gets much bigger",
  "還沒去過": "Not visited yet",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）52 條
Object.assign(window.ABYSS_EN, {
  "🛡 掉落盔甲：{0}！永久擁有，回大廳到「盔甲架」穿上": "🛡 Armor dropped: {0}! Yours forever — head to the Armor Stand in the lobby to wear it",
  "🌿 長出苔甲": "🌿 Moss armor grew",
  "❄ 冰爆！": "❄ Ice burst!",
  "盔甲・永久": "Armor・Permanent",
  "🌿 苔甲擋下": "🌿 Blocked by moss armor",
  "盔甲架": "Armor Stand",
  "🛡 盔甲": "🛡 Armor",
  "🛡 盔甲架": "🛡 Armor Stand",
  "從前三大關的守護者身上掉下來的盔甲。每個部位挑一件穿，可以混搭；同一套穿 2 件、3 件有套裝效果。任何難度都能穿（每日挑戰除外）。": "Armor dropped by the guardians of the first three stages. Pick one piece per slot — mix and match; wearing 2 or 3 pieces of the same set gives a set bonus. Usable on any difficulty (except Daily Challenge).",
  "🛡 穿著盔甲 {0} 件": "🛡 Wearing {0} armor pieces",
  "⚠ 連不到進度伺服器，現在不能換。": "⚠ Can't reach the progress server, can't change right now.",
  "{0}（{1}）": "{0} ({1})",
  "第 {0} 大關的守護者掉落・已收集 {1}/3": "Dropped by the Stage {0} guardian・Collected {1}/3",
  "？？？（{0}）": "??? ({0})",
  "在第 {0} 大關打倒守護者有機會掉落": "Chance to drop from the Stage {0} guardian",
  "✔ 穿著（點一下脫下）": "✔ Worn (tap to remove)",
  "點一下穿上（{0}）": "Tap to wear ({0})",
  "{0} 穿 {1} 件：{2}": "{0} {1} pc: {2}",
  "每個部位只能穿一件，可以不同套混搭。第一次打倒該大關的守護者一定掉一件，之後每次有機會再掉（究極簡單機率很低）。每日挑戰不會穿盔甲；連線時每個人穿自己的。": "One piece per slot; mix different sets. The first guardian kill in a stage always drops a piece, later kills have a chance (very low on Ultra Easy). No armor in Daily Challenge; in co-op each player wears their own.",
  "頭盔": "Helmet",
  "胸甲": "Chest",
  "褲子": "Pants",
  "苔石守衛": "Mossstone Warden",
  "回血、反擊": "Heal, counter",
  "苔石面罩": "Mossstone Mask",
  "最大生命 +1": "Max HP +1",
  "荊棘胸甲": "Thorn Chestplate",
  "被怪物打中時，反彈傷害給身邊的敵人": "When hit by a monster, reflect damage to nearby enemies",
  "藤蔓護腿": "Vine Leggings",
  "翻滾結束時留下一團孢子，讓附近敵人變慢": "Leaves a spore cloud at the end of a dash that slows nearby enemies",
  "每清完一間戰鬥房，回 1 顆心": "Recover 1 heart after clearing each combat room",
  "站著不動 1.5 秒長出一層苔甲，擋下一次傷害（每間房一次）": "Stand still 1.5s to grow a moss shield that blocks one hit (once per room)",
  "霜晶哨兵": "Frost Sentinel",
  "護盾、控場": "Shield, control",
  "霜晶頭冠": "Frost Crown",
  "不會被冰凍，冰地也不會變慢": "Immune to freeze; ice doesn't slow you",
  "冰殼胸甲": "Ice Shell Chestplate",
  "護盾上限 +1": "Max shield +1",
  "寒霜護腿": "Frost Leggings",
  "翻滾的路線會結霜，踩到的敵人變慢": "Your dash path frosts over, slowing enemies that step on it",
  "護盾回復速度 +30%": "Shield regen speed +30%",
  "護盾被打破時冰爆，周圍敵人冰凍 1.5 秒（8 秒一次）": "When your shield breaks, an ice burst freezes nearby enemies for 1.5s (once every 8s)",
  "熔岩魔裔": "Magma Spawn",
  "火力、高風險高報酬": "Firepower, high risk high reward",
  "炎角頭盔": "Flamehorn Helmet",
  "暴擊率 +5%": "Crit chance +5%",
  "熔心胸甲": "Magma Heart Chestplate",
  "不怕岩漿地板，也不會被點燃": "Immune to lava floors and can't be set on fire",
  "焦土護腿": "Scorched Leggings",
  "翻滾留下火焰軌跡，燒傷踩到的敵人": "Dash leaves a trail of fire that burns enemies who step on it",
  "所有攻擊都會讓敵人燃燒": "All your attacks set enemies on fire",
  "血量一半以下時傷害 +25%；擊殺敵人有 15% 機率小爆炸": "Damage +25% below half HP; kills have a 15% chance to cause a small explosion",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）7 條
Object.assign(window.ABYSS_EN, {
  "🛡 掉落盔甲：{0}！永久擁有，回大廳打開「衣櫃」穿上": "🛡 Armor dropped: {0}! Yours forever. Open the Wardrobe in the hub to wear it",
  "衣櫃": "Wardrobe",
  "🚪 衣櫃": "🚪 Wardrobe",
  "從前三大關的守護者身上掉下來的盔甲都收在這裡。每個部位挑一件穿，可以混搭；同一套穿 2 件、3 件有套裝效果。任何難度都能穿（每日挑戰除外）。": "Armor dropped by the guardians of the first three zones is kept here. Pick one piece per slot and mix and match; wearing 2 or 3 pieces of the same set gives a set bonus. Works on any difficulty (except Daily Challenge).",
  "👁 盔甲外觀：隱藏中（點一下顯示）": "👁 Armor look: hidden (tap to show)",
  "👁 盔甲外觀：顯示中（點一下隱藏）": "👁 Armor look: shown (tap to hide)",
  "隱藏只是看不到，穿在身上的效果照樣有。": "Hiding only changes the look; the effects still apply.",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）4 條
Object.assign(window.ABYSS_EN, {
  "附魔台": "Enchanting Table",
  "✨ 附魔": "✨ Enchant",
  "✨ 附魔台": "✨ Enchanting Table",
  "書頁上的字在發光，可是還讀不懂。附魔還在準備中——之後可以在這裡用結晶把附魔一級一級往上升，最高 255 級，每升一級效果都加一樣多。": "The words on the page glow, but you can't read them yet. Enchanting is still in the works — later you'll be able to raise enchant levels here with Crystals, one level at a time, up to 255. Each level adds the same amount.",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）21 條
Object.assign(window.ABYSS_EN, {
  "✨ 保護擋下": "✨ Blocked",
  "書頁上的字在發光。用結晶把附魔一級一級往上升，最高 255 級，每升一級效果都加一樣多；越後面越貴（第 1 級 1000、第 255 級 1000 萬）。附魔永久有效、任何難度都有（每日挑戰除外）。": "The words on the page glow. Spend Crystals to raise an enchantment one level at a time, up to level 255. Each level adds the same amount; higher levels cost more (level 1 costs 1000, level 255 costs 10 million). Enchantments are permanent and work on any difficulty (except Daily Challenge).",
  "💎 結晶不夠": "💎 Not enough Crystals",
  "⚠ 連不到進度伺服器，現在不能附魔。": "⚠ Can't reach the progress server. Enchanting is unavailable right now.",
  "{0}：現在 {1}": "{0}: now {1}",
  "（已滿級）": "(max level)",
  "→ 下一級 {0}（每級 {1}）": "→ Next level {0} (per level {1})",
  "+1　💎{0}": "+1　💎{0}",
  "+{0}　💎{1}": "+{0}　💎{1}",
  "升到買不起 +{0}　💎{1}": "Upgrade to unaffordable +{0}　💎{1}",
  "💎 現在有 {0} 結晶。鋒利只對近戰武器有效；保護是被打中時有機率整下擋掉。": "💎 You have {0} Crystals. Sharp only works on melee weapons; Protection is the chance to fully block a hit.",
  "鋒利": "Sharp",
  "近戰武器傷害": "Melee weapon damage",
  "保護": "Protection",
  "被打中時完全擋下的機率": "Chance to fully block a hit",
  "快速填充": "Quick Reload",
  "射速／出招速度": "Fire rate / attack speed",
  "輕盈": "Lightfoot",
  "移動速度": "Move speed",
  "經驗修補": "Mending",
  "護盾回復速度": "Shield regen speed",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "護盾修補": "Shield Repair",
});

Object.assign(window.ABYSS_EN, {
  "⚠ 瀏覽器無法儲存資料，關閉分頁後可能遺失進度。點此關閉": "⚠ Browser storage unavailable. Progress may be lost when you close this tab. Tap to dismiss.",
  "存檔失敗，這一局仍在。請允許瀏覽器儲存資料或騰出空間再試。": "Save failed. Your run is still open. Allow browser storage or free up space and try again.",
  "目前沒有可恢復的存檔。請先清完房間再存檔。": "No checkpoint to resume yet. Clear the room before saving.",
  "右半邊畫面：手指按住拖曳＝移動": "Hold and drag on the right half to move"
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "⚠ 再按一次才會放棄（結晶只留 30%）": "⚠ Press again to give up (keep only 30% Crystals)",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）18 條
Object.assign(window.ABYSS_EN, {
  "每 50 級 +1 格": "+1 slot every 50 levels",
  "+{0} 格": "+{0} slots",
  "不死剋星": "Boss Bane",
  "對 Boss 的傷害": "Damage to Bosses",
  "節肢剋星": "Arthropod Bane",
  "對一般怪物的傷害": "Damage to regular monsters",
  "穿刺": "Piercing",
  "暴擊機率（跟遺物合計最多 50%）": "Crit chance (max 50% with relics)",
  "火焰附加": "Fire Bonus",
  "打中時讓敵人燃燒的機率": "Chance to set enemies burning on hit",
  "尖刺": "Spikes",
  "被怪打中時，對身邊敵人造成的反擊傷害（以基礎傷害計）": "Counter damage to nearby enemies when hit (based on base damage)",
  "多重射擊": "Multishot",
  "每次開槍多射 1 發的機率": "Chance to fire 1 extra shot each time",
  "迅捷潛行": "Swift Stealth",
  "翻滾冷卻縮短": "Dash cooldown reduction",
  "耐久": "Durability",
  "護盾上限（每 50 級 +1 格，滿級 +5）": "Max shield (+1 slot every 50 levels, +5 at max)",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）7 條
Object.assign(window.ABYSS_EN, {
  "🛠 測試附魔等級：這一局不結算、不帶回結晶": "🛠 Test enchant level: this run won't count and won't bring back Crystals",
  "🛠 測試等級開著：下一局用下面每一排右邊的「測試」等級，不結算、不帶回結晶。": "🛠 Test levels are on: next run uses the \"Test\" level on the right of each row below. It won't count and won't bring back Crystals.",
  "🛠 測試網址專用：每一排可以直接設定測試等級（不花結晶）；用了測試等級的局不結算、不帶回結晶。": "🛠 Test URL only: set test levels directly on each row (no Crystals spent); runs using test levels won't count and won't bring back Crystals.",
  "全部 255 級": "All 255 levels",
  "全部 50 級": "All 50 levels",
  "關掉測試等級": "Turn off test levels",
  "測試 {0}": "Test {0}",
});

// 2026-12-13 tools/auto_translate.js 自動翻譯（DeepSeek）4 條
Object.assign(window.ABYSS_EN, {
  "狀態列": "Status Bar",
  "顯示": "Show",
  "隱藏（受傷時短暫出現）": "Hide (briefly appears when hurt)",
  "狀態列不透明度：{0}%（越低越透明）": "Status bar opacity: {0}% (lower is more transparent)",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）28 條
Object.assign(window.ABYSS_EN, {
  "被囚禁的不是怪物，是法則本身": "What's imprisoned isn't the monsters — it's the laws themselves",
  "⟁ 現實在這裡裂開了": "⟁ Reality is cracking here",
  "⟁ {0}：{1}": "⟁ {0}: {1}",
  "裂縫移動了": "The rift moved",
  "＋": "＋",
  "⚠ 法則即將崩潰 → {0}": "⚠ Laws about to collapse → {0}",
  "⟁ 法則重新拼回來了。出口打開了": "⟁ The laws snapped back together. The exit is open",
  "無限迴廊": "Endless Corridor",
  "空間摺痕": "Space Fold",
  "時間流速": "Time Flow",
  "時間殘影": "Time Echo",
  "幽幽之王倒下的地方，空間裂開了一道縫。可以帶著 {0} 結晶離開，或走進「失序世界」（測試中）——那裡的空間、時間、法則都不正常。倒下一樣只留 30%。": "Where the King of Wisps fell, space split open. Leave with {0} Crystals, or step into the \"Disorder World\" (testing) — where space, time, and laws are all broken. Dying still keeps only 30%.",
  "<div class=\"ic\">⇧</div><b>撤離</b><span>帶走 {0} 結晶</span>": "<div class=\"ic\">⇧</div><b>Extract</b><span>Take {0} Crystals</span>",
  "<div class=\"ic\">⟁</div><b>進入失序世界（測試）</b><span>6 間房：無限迴廊、空間摺痕、時間流速、時間殘影，最後法則輪流崩潰。通關多拿結晶</span>": "<div class=\"ic\">⟁</div><b>Enter Disorder World (test)</b><span>6 rooms: Endless Corridor, Space Fold, Time Flow, Time Echo, then laws collapse one by one. Clear it for bonus Crystals</span>",
  "<div class=\"ic\">∞</div><b>繼續往下</b><span>前往第 {0} 層</span>": "<div class=\"ic\">∞</div><b>Go Deeper</b><span>Head to floor {0}</span>",
  "▶▶ 快": "▶▶ Fast",
  "◀ 慢": "◀ Slow",
  "{0} 第 {1} / {2} 波": "{0} Wave {1} / {2}",
  "傳送門：通關或進入失序世界": "Portal: clear the room or enter the Disorder World",
  "裂隙入口": "Rift Entrance",
  "這裡的法則會一間一間壞掉。往右走": "The laws here break one room at a time. Go right",
  "上下邊界接在一起：從上面出去會從下面出來，子彈和怪物也一樣": "Top and bottom edges are joined: exit the top and you come out the bottom — bullets and monsters too",
  "走進裂縫會從另一道出來；子彈穿過去會轉彎。裂縫會換位置": "Step into a rift and come out the other one; bullets bend when they pass through. Rifts move around",
  "藍色區域時間變慢、紅色區域變快——怪物和子彈也一樣": "Time slows in blue zones and speeds up in red zones — monsters and bullets too",
  "你 2.5 秒前的身影會重演你的動作，一起開火": "Your shadow from 2.5 seconds ago replays your moves and fires with you",
  "法則崩潰": "Law Collapse",
  "撐過 3 波。法則會輪流崩潰，注意畫面上的預告": "Survive 3 waves. Laws collapse one by one — watch the warnings on screen",
  "失序世界": "Disorder World",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "🛠 失序世界測試捷徑：這一局不結算、不帶回結晶": "🛠 Broken World test shortcut: this run won't be scored or bring back Crystals",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）32 條
Object.assign(window.ABYSS_EN, {
  "⏸→▶ {0} 發子彈一起放出去": "⏸→▶ {0} fires all shots at once",
  "⟲ 奇點反轉了": "⟲ The singularity reversed",
  "✦ 真身移到這裡了": "✦ The real one moved here",
  "⟁ 法則暫時拼回來了。往右——有個不該存在的東西在等你": "⟁ The laws are patched back together for now. Go right — something that shouldn't exist is waiting for you",
  "⟁ 失序世界通關 +{0} 💎": "⟁ Disorder World cleared +{0} 💎",
  "時間凝滯": "Time Freeze",
  "重力異常": "Gravity Anomaly",
  "⟁ 不存在之物扭曲了空間：上下邊界接起來了": "⟁ The Unthing warps space: top and bottom edges are now connected",
  "⟁⟁ 最終階段：時間也開始崩潰": "⟁⟁ Final phase: time starts collapsing too",
  "<div class=\"ic\">⟁</div><b>進入失序世界（測試）</b><span>9 間房：無限迴廊、空間摺痕、時間流速、時間殘影、時間凝滯、重力異常、法則崩潰，最後是「不存在之物」。通關多拿結晶</span>": "<div class=\"ic\">⟁</div><b>Enter Disorder World (Test)</b><span>9 rooms: Infinite Corridor, Space Fold, Time Flow, Time Echo, Time Freeze, Gravity Anomaly, Law Collapse, and finally \"The Unthing\". Clear it for bonus Crystals</span>",
  "⏸ 凝滯 {0}": "⏸ Freeze {0}",
  "▶ 流動": "▶ Flow",
  "◎ 吸": "◎ Pull",
  "◉ 推": "◉ Push",
  "✦ 真身": "✦ Real",
  "投影": "Projection",
  "失序世界・不該存在的東西": "Disorder World · The Unthing",
  "不存在之物": "The Unthing",
  "高維生命在這個世界的投影：三個身影共用一條命，只有一個是真的": "A higher-dimensional being's projection in this world: three forms share one life, only one is real",
  "白色圓圈裡時間會停住：子彈、怪物都會定在半空，圈子一閃就全部繼續動。把子彈先射進去囤著！": "Time stops inside the white circle: bullets and monsters freeze midair, and when the circle flashes everything moves again. Shoot bullets in first to stockpile them!",
  "紫色的奇點把子彈和怪物吸過去，白色的推開——子彈會沿著曲線飛": "The purple singularity pulls bullets and monsters in, the white one pushes them out — bullets fly along curves",
  "三個投影共用一條命：發亮的才是真身，打投影只有三分之一效果。真身會換！": "Three projections share one life: the glowing one is real, hitting a projection only does a third of the damage. The real one switches!",
  "越界的人": "Out of Bounds",
  "走進失序世界": "Enter the Disorder World",
  "法則崩潰之後": "After the Law Collapse",
  "撐過「法則崩潰」那一間": "Survive the \"Law Collapse\" room",
  "不存在的勝利": "Impossible Victory",
  "打倒不存在之物": "Defeat The Unthing",
  "看穿真身": "See Through the Real",
  "最後一擊打在不存在之物的真身上": "Land the final blow on The Unthing's real form",
  "失序的常客": "Disorder Regular",
  "打倒不存在之物 5 次": "Defeat The Unthing 5 times",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "兩種法則同時壞掉了": "Both laws broke at once",
  "<div class=\"ic\">⟁</div><b>進入失序世界（測試）</b><span>隨機生成的裂隙地圖：無限迴廊、空間摺痕、時間流速、時間殘影、時間凝滯、重力異常，王房前是法則崩潰，最後是「不存在之物」。通關多拿結晶</span>": "<div class=\"ic\">⟁</div><b>Enter the Unordered World (Test)</b><span>Randomly generated rift map: Infinite Corridor, Space Fold, Time Flow, Time Echo, Time Freeze, Gravity Anomaly. Before the boss room is Law Collapse, and at the end is \"The Thing That Does Not Exist.\" Clear it for extra Crystals</span>",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）5 條
Object.assign(window.ABYSS_EN, {
  "📣 刷新本週幽幽之王紀錄！": "📣 New weekly King of Wisps record!",
  "📣 刷新本週不存在之物紀錄！": "📣 New weekly Nothingness record!",
  "📣 全服廣播：{0} {1} 打倒了第 {2} 層的{3}，刷新本週紀錄！": "📣 Server broadcast: {0} {1} defeated {3} on floor {2} — new weekly record!",
  "👑 打倒第 {0} 層的幽幽之王": "👑 Defeat the King of Wisps on floor {0}",
  "⟁ 打倒第 {0} 層的不存在之物": "⟁ Defeat the Nothingness on floor {0}",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "幽幽之王倒下的地方，空間裂開了一道縫。可以帶著 {0} 結晶離開，或走進隱藏的「失序世界」——那裡的空間、時間、法則都不正常。倒下一樣只留 30%。": "Where the King of Wisps fell, a rift tore open in space. You can leave with {0} Crystals, or step into the hidden \"Disorder World\" — where space, time, and laws are all wrong. Dying there still only keeps 30%.",
  "<div class=\"ic\">⟁</div><b>進入失序世界</b><span>隨機生成的裂隙地圖：無限迴廊、空間摺痕、時間流速、時間殘影、時間凝滯、重力異常，王房前是法則崩潰，最後是「不存在之物」。通關多拿結晶</span>": "<div class=\"ic\">⟁</div><b>Enter the Disorder World</b><span>Randomly generated rift maps: endless corridors, space folds, time flow, time echoes, time freeze, gravity anomalies. Before the boss room is a law collapse, and at the end is \"the Thing That Does Not Exist.\" Clear it for extra Crystals</span>",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）5 條
Object.assign(window.ABYSS_EN, {
  "<div class=\"ic\">⟁</div><b>進入失序世界</b><span>幽幽之王倒下的地方裂開了一道縫：空間、時間、法則都不正常，最深處是「不存在之物」。打完一樣可以撤離或繼續下一輪</span><span style=\"color:#ff9a9a\">倒下：{0} 結晶全部歸零</span>": "<div class=\"ic\">⟁</div><b>Enter the Unordered World</b><span>Where the King of Wisps fell, a rift tore open: space, time, and laws are all broken, and at the very bottom lies \"the Thing That Does Not Exist.\" After clearing it, you can still Extract or go another round</span><span style=\"color:#ff9a9a\">Down: all {0} Crystals lost</span>",
  "等待房主決定：撤離、繼續下一輪，還是進入失序世界…": "Waiting for the host: Extract, go another round, or enter the Unordered World…",
  "等待房主決定：撤離、繼續往下，還是進入失序世界…": "Waiting for the host: Extract, go deeper, or enter the Unordered World…",
  "等待房主決定：通關，還是進入失序世界…": "Waiting for the host: clear the run, or enter the Unordered World…",
  "傳送門：撤離、繼續深入或進入失序世界": "Portal: Extract, Go Deeper, or enter the Unordered World",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "伺服器回應不完整": "Incomplete server response",
});

// 2026-12-15 tools/auto_translate.js 自動翻譯（DeepSeek）5 條
Object.assign(window.ABYSS_EN, {
  "🌀 失序世界榜第 {0} 名": "🌀 Disorder World Rank #{0}",
  "🌀 失序世界榜：打倒「不存在之物」時在第幾層；同層比難度，再比整局花的時間。本週從 {0} 開始，每週一 00:00（台灣時間）重置": "🌀 Disorder World Board: which floor you're on when you defeat \"That Which Does Not Exist\"; same floor compares difficulty, then total run time. This week starts {0}, resets every Monday 00:00 (Taiwan time)",
  "這週還沒有人上榜：打倒幽幽之王後進入失序世界，擊敗「不存在之物」就能上榜！": "No one's on the board this week yet: enter the Disorder World after beating the King of Wisps, then defeat \"That Which Does Not Exist\" to get on it!",
  "<b>{0}</b><span></span><small>{1}　{2}</small><i>第 {3} 層</i>": "<b>{0}</b><span></span><small>{1}　{2}</small><i>Floor {3}</i>",
  "🌀 失序世界": "🌀 Disorder World",
});

// 2026-12-16 tools/auto_translate.js 自動翻譯（DeepSeek）9 條
Object.assign(window.ABYSS_EN, {
  "燃燒": "Burn",
  "其他（道具、尖刺、衝撞、召喚物…）": "Other (items, spikes, rams, summons…)",
  "⚔ 總傷害 {0}　平均每秒 {1}": "⚔ Total Damage {0}　Avg/sec {1}",
  "⚔ 總傷害 {0}　平均每秒 {1}　最高一擊 {2}": "⚔ Total Damage {0}　Avg/sec {1}　Best Hit {2}",
  "其他武器": "Other Weapons",
  "連線房客只統計總傷害。平均每秒＝總傷害 ÷ 戰鬥時間 {0}:{1}": "Online guests only track total damage. Avg/sec = total damage ÷ combat time {0}:{1}",
  "平均每秒＝總傷害 ÷ 戰鬥時間 {0}:{1}（房間裡有怪的時間）": "Avg/sec = total damage ÷ combat time {0}:{1} (time with enemies in the room)",
  "每秒傷害（DPS）": "Damage per Second (DPS)",
  "隱藏": "Hide",
});

// 2026-12-16 tools/auto_translate.js 自動翻譯（DeepSeek）12 條
Object.assign(window.ABYSS_EN, {
  "怪物強度 {0}（強度倍率 {1}%，含難度共 {2}%）": "Monster Power {0} (Power ×{1}%, {2}% with difficulty)",
  "本局結晶 {0}。撤離就全部帶走；繼續深入怪物會更強（現在{1}），倒下會失去 {2} 結晶（只剩 30%）。": "Crystals this run: {0}. Extract to keep them all; go deeper and monsters get stronger (now {1}); if you fall you lose {2} Crystals (only 30% left).",
  "<div class=\"ic\">⇧</div><b>結算並返回大廳</b><span>穩穩帶走 {0} 結晶，結束這一局</span>": "<div class=\"ic\">⇧</div><b>Cash Out and Return to Lobby</b><span>Keep {0} Crystals and end this run</span>",
  "<div class=\"ic\">{0}</div><b>{1}</b><span>怪物強度 +{2}：{3} → {4}（強度倍率 {5}%，含難度共 {6}%）{7}</span><span style=\"color:#ff9a9a\">倒下只剩 {8} 結晶</span>": "<div class=\"ic\">{0}</div><b>{1}</b><span>Monster Power +{2}: {3} → {4} (Power ×{5}%, {6}% with difficulty){7}</span><span style=\"color:#ff9a9a\">If you fall, only {8} Crystals left</span>",
  "以目前狀態進入下一層": "Enter the next floor as you are",
  "。前往第 {0} 層：回到苔石地窖開始第 {1} 輪（地圖重來、怪物更強，天賦和結晶都保留）": ". Go to Floor {0}: back to Mossstone Cellar for round {1} (map resets, monsters stronger, Relics and Crystals kept)",
  "。前往第 {0} 層": ". Go to Floor {0}",
  "以精英狀態進入下一層": "Enter the next floor as an elite",
  "無盡模式：已經到第 {0} 層。撤離就帶走 {1} 結晶；繼續往下，敵人會更強（現在{2}），你也會繼續成長。": "Endless Mode: you're on Floor {0}. Extract to keep {1} Crystals; go deeper and enemies get stronger (now {2}), but you keep growing too.",
  "<div class=\"ic\">⇩</div><b>深入：{0}</b><span>{1}</span><span>怪物強度 +1（等於「以目前狀態」再加這個修飾）</span><span style=\"color:#ff9a9a\">倒下只剩 {2} 結晶</span>": "<div class=\"ic\">⇩</div><b>Go Deeper: {0}</b><span>{1}</span><span>Monster Power +1 (on top of \"as you are\")</span><span style=\"color:#ff9a9a\">If you fall, only {2} Crystals left</span>",
  "☠ 怪物強度 {0}（強度倍率 {1}%）": "☠ Monster Power {0} (Power ×{1}%)",
  "☠強度{0}": "☠Power {0}",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "<div class=\"ic\">{0}</div><b>{1}</b><span>怪物強度 +{2}：{3} → {4}（強度倍率 {5}%，含難度共 {6}%）{7}</span><span>結晶倍率 ×{8}</span><span style=\"color:#ff9a9a\">倒下只剩 {9} 結晶</span>": "<div class=\"ic\">{0}</div><b>{1}</b><span>Monster Strength +{2}: {3} → {4} (strength ×{5}%, {6}% with difficulty){7}</span><span>Crystal multiplier ×{8}</span><span style=\"color:#ff9a9a\">Down to {9} Crystals if you fall</span>",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）39 條
Object.assign(window.ABYSS_EN, {
  "分身！": "Clone!",
  "💨 空包彈！": "💨 Blank Shot!",
  "🏺 獵魂瓶裝滿了！": "🏺 Soulhunter Bottle is full!",
  "✨ 組合技「{0}{1}」：{2}": "✨ Combo \"{0}{1}\": {2}",
  "<span style=\"color:#ffe07a\">✨ 湊齊組合技：{0}</span>": "<span style=\"color:#ffe07a\">✨ Combo complete: {0}</span>",
  "（已啟動）": "(Active)",
  "✨ 組合技 {0}{1}（＋{2}）：{3}{4}": "✨ Combo {0}{1} (+{2}): {3}{4}",
  "節拍器": "Metronome",
  "連續命中、沒被打到，每次命中傷害 +2%（最多 +40%）；被打到就歸零（多個是相加）": "Land hits without getting hit: +2% damage per hit (max +40%). Getting hit resets it (stacks add up)",
  "開場重擊": "Opening Strike",
  "對血量還有 90% 以上的敵人，傷害 +60%（多個是相加）": "+60% damage to enemies still above 90% HP (stacks add up)",
  "站樁準星": "Standing Reticle",
  "站著不動 0.6 秒後傷害 +30%（可以邊站邊打），一移動就沒了（多個是相加）": "Stand still for 0.6s for +30% damage (you can still shoot while standing). Moving cancels it (stacks add up)",
  "空包彈": "Blank Shot",
  "每間房第一次被打到時，清掉畫面上所有敵人子彈、把身邊的怪震開（多個＝每間房多觸發一次）": "The first time you get hit in each room, clear all enemy bullets on screen and knock nearby enemies back (stacks = one extra trigger per room)",
  "殉爆火藥": "Chain Powder",
  "打倒敵人時牠會小爆炸，傷到旁邊的怪（多個：爆炸傷害相加）": "Killed enemies explode a little, hurting nearby enemies (stacks add up explosion damage)",
  "獵魂瓶": "Soulhunter Bottle",
  "（稀有，只能拿一次）每打倒 1 隻敵人，這一局傷害永久 +0.5%（最多 +50%）": "(Rare, one only) Each enemy killed gives +0.5% permanent damage for this run (max +50%)",
  "冰火反應": "Ice-Fire Reaction",
  "燃燒中的敵人被冰凍時，會炸開傷到旁邊的怪": "Burning enemies that get frozen explode, hurting nearby enemies",
  "全距離": "All Range",
  "不管離敵人多遠，傷害至少 +20%": "At least +20% damage no matter how far the enemy is",
  "彈跳穿刺": "Bounce Pierce",
  "子彈碰牆反彈之後，傷害 +30%": "+30% damage after a bullet bounces off a wall",
  "蜂群": "Swarm",
  "子彈追蹤更強，傷害 +10%": "Stronger bullet homing, +10% damage",
  "生命共鳴": "Life Resonance",
  "擊殺回血機率再 +10%（可以超過上限）": "+10% more kill-heal chance (can go over the cap)",
  "財神": "Fortune God",
  "存錢筒的加成上限從 +30% 變成 +45%": "Piggy bank bonus cap goes from +30% to +45%",
  "疾影": "Shadowstep",
  "翻滾結束後，再多 0.3 秒不會被打到": "0.3s more invulnerability after a dash ends",
  "破釜沉舟": "Last Stand",
  "殘血時，護盾回充速度變兩倍": "Shield recharge is twice as fast at low HP",
  "分身": "Clone",
  "火痕": "Fire Trail",
  "磁暴": "Magnetic Storm",
  "守護": "Guardian",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）9 條
Object.assign(window.ABYSS_EN, {
  "🌱 田園": "🌱 Garden",
  "🔧 工坊": "🔧 Workshop",
  "（空的展示台）": "(Empty display stand)",
  "還在整理中，下次更新就能種田": "Still being set up. You can farm in the next update.",
  "還在整理中，下次更新就能製作": "Still being set up. You can craft in the next update.",
  "往右走回大廳 →": "Walk right to return to the lobby →",
  "← 往左走回大廳": "← Walk left to return to the lobby",
  "左半邊拖曳移動・點門口直接走回大廳": "Drag on the left half to move · Tap the doorway to walk back to the lobby",
  "WASD 移動・也可以直接點門口走回大廳": "WASD to move · Or tap the doorway to walk back to the lobby",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）25 條
Object.assign(window.ABYSS_EN, {
  "種田教學": "Farming Guide",
  "🌱 園丁": "🌱 Gardener",
  "鐵砧": "Anvil",
  "🔨 工匠": "🔨 Blacksmith",
  "🌱 種子櫃": "🌱 Seed Cabinet",
  "🌸 靈花祭壇": "🌸 Spirit Flower Altar",
  "換一次性遺物": "Trade for one-time Relics",
  "🌱 田地": "🌱 Field",
  "亮的 4 塊可種，其他用結晶開": "4 lit plots are plantable; unlock the rest with Crystals",
  "🔥 熔爐": "🔥 Furnace",
  "製作坐騎・機甲": "Craft mounts & mechs",
  "📐 製圖桌": "📐 Drafting Table",
  "畫藍圖": "Draw blueprints",
  "⭐ 展示台": "⭐ Display Stand",
  "做好的坐騎・機甲停這裡": "Finished mounts & mechs park here",
  "📦 倉庫": "📦 Storage",
  "材料・作物": "Materials & crops",
  "🔧 組裝台": "🔧 Assembly Bench",
  "花真實時間・時之砂加速": "Takes real time; Time Sand speeds it up",
  "🌱 田園 ←": "🌱 Farm ←",
  "← 回大廳": "← Back to Lobby",
  "工坊 🔧 →": "Workshop 🔧 →",
  "回大廳 →": "Back to Lobby →",
  "園丁：「田地還在整理，下次更新就能種了。前面亮著的四塊先給你種，後面長滿藤蔓的要用結晶開墾。種出來的靈花可以拿去祭壇換一次性遺物。」": "Gardener: \"The field's still being cleared. You can plant in the next update. The 4 lit plots are open now; the vine-covered ones need Crystals to clear. Spirit Flowers you grow can be traded at the altar for one-time Relics.\"",
  "工匠：「熔爐剛生好火。等下次更新，就能在製圖桌畫藍圖、在組裝台組坐騎和機甲；Boss 掉的時之砂可以讓組裝快一點。」": "Blacksmith: \"The furnace just got lit. Next update you'll be able to draw blueprints at the Drafting Table and build mounts and mechs at the Assembly Bench. Time Sand from Bosses speeds up assembly.\"",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）41 條
Object.assign(window.ABYSS_EN, {
  "全部成就一覽": "All Achievements",
  "🏆 榮譽獎盃": "🏆 Trophy Hall",
  "你的冒險數字": "Your Adventure Stats",
  "📊 紀錄石碑": "📊 Record Stone",
  "館長 伊索": "Curator Iso",
  "🗝 快要達成的": "🗝 Almost There",
  "新 +{0}": "New +{0}",
  "🏆 成就展示廳 ↓": "🏆 Achievement Hall ↓",
  "↑ 回大廳": "↑ Back to Lobby",
  "有新成就可以看": "New achievements to see",
  "按按鈕看": "Press the button to view",
  "E 查看": "E View",
  "{0} {1} / {2}　{3}": "{0} {1} / {2}　{3}",
  "左半邊拖曳移動・點牆上的成就牌直接走過去": "Drag on the left side to move · Tap a plaque on the wall to walk there",
  "WASD 移動・E 查看・也可以直接點牆上的成就牌": "WASD to move · E to view · Or tap a plaque on the wall",
  "<em>新！</em>": "<em>New!</em>",
  "已達成　+1 🔴": "Unlocked　+1 🔴",
  "{0}　{1} / {2}": "{0}　{1} / {2}",
  "這一類全部拿到了！牌子換成了金色的月桂框，頂上鑲著一顆紅寶石。": "All of this category unlocked! The plaque now has a gold laurel frame with a ruby on top.",
  "牌子上每一枚金章就是一個拿到的成就（每個 +1 顆紅寶石）。暗著的凹槽，就是還在等你的。": "Each gold medal on a plaque is an achievement you've earned (+1 Ruby each). Dark slots are still waiting for you.",
  "你在深淵裡做到的每一件事，都刻在這座獎盃底下。點一類看詳細。": "Everything you've done in the Abyss is carved under this trophy. Tap a category for details.",
  "已達成 {0} / {1}": "Unlocked {0} / {1}",
  "石碑上的字會自己長出來。每一局結束，它就多記下一點。": "The words on the stone write themselves. Every run adds a little more.",
  "冒險次數": "Runs",
  "{0} 局": "{0} runs",
  "通關": "Clears",
  "{0} 次": "{0} times",
  "最深到過": "Deepest Floor",
  "無盡模式最深": "Endless Mode Deepest",
  "待在深淵的時間": "Time in the Abyss",
  "{0} 小時 {1} 分": "{0}h {1}m",
  "打倒的怪物": "Monsters Defeated",
  "打倒的精英": "Elites Defeated",
  "打倒的首領": "Bosses Defeated",
  "造成的傷害": "Damage Dealt",
  "開過的寶箱": "Chests Opened",
  "撿到的金幣": "Gold Collected",
  "找到的紙條": "Notes Found",
  "🗝 館長 伊索": "🗝 Curator Iso",
  "伊索：「牆上每一塊牌子是一類成就，拿到的會亮起一枚金章。你已經點亮 {0} 枚了。要我說的話……下面這幾個，你已經快摸到了。」": "Iso: \"Each plaque on the wall is an achievement category. Earned ones light up a gold medal. You've lit {0} so far. If you ask me... these few below are almost within reach.\"",
  "伊索：「……全部？你把整面牆都點亮了。我在這裡看守了這麼久，你是第一個。」": "Iso: \"...All of them? You lit up the whole wall. I've been guarding this place a long time, and you're the first.\"",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）10 條
Object.assign(window.ABYSS_EN, {
  "櫃子裡一格一格放著各種種子。種田下次更新開放：在這裡挑種子，拿去前面的田地種。": "The cabinet has a slot for every kind of seed. Farming opens in the next update: pick seeds here and plant them in the field ahead.",
  "把種出來的靈花放上祭壇，就能換一個一次性遺物，下一局開場帶著走。種田開放後就能用。": "Put a grown spirit flower on the altar to trade it for a one-time relic you carry into the next run. Available once farming opens.",
  "前面亮著的 4 塊田可以直接種，後面長滿藤蔓的要用結晶開墾。種田下次更新開放。": "The 4 lit plots ahead can be planted right away; the vine-covered ones behind need Crystals to clear. Farming opens in the next update.",
  "做坐騎和機甲的地方：材料丟進熔爐，照藍圖做出零件。製作功能之後開放。": "Where mounts and mechs are made: drop materials into the furnace and build parts from blueprints. Crafting opens later.",
  "在這裡畫藍圖：決定要做哪一台坐騎或機甲、需要哪些材料。之後開放。": "Draw blueprints here: choose which mount or mech to build and what materials it needs. Opens later.",
  "做好的坐騎、機甲會停在這裡，可以挑一台帶出門。之後開放。": "Finished mounts and mechs park here, and you can pick one to take out. Opens later.",
  "放材料和作物的箱子。種田、製作開放後，收成和材料都會收在這裡。": "A chest for materials and crops. Once farming and crafting open, harvests and materials go in here.",
  "照藍圖組裝要花真實時間；Boss 掉的時之砂可以讓它快一點。之後開放。": "Assembling from a blueprint takes real time; Time Sand from Bosses speeds it up. Opens later.",
  "WASD 移動・E 互動・也可以直接點門口走回大廳": "WASD to move · E to interact · or just click the doorway to walk back to the hall",
  "{0}（準備中）": "{0} (Coming soon)",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）79 條
Object.assign(window.ABYSS_EN, {
  "{0} 分 {1} 秒": "{0}m {1}s",
  "{0} 秒": "{0}s",
  "新手種子已經領過了": "Starter seeds already claimed",
  "這塊田還沒開墾": "This plot isn't cleared yet",
  "這塊田已經種了東西": "Something's already planted here",
  "沒有這種種子了": "No seeds like that",
  "還沒長好": "Not ready yet",
  "田都開墾完了": "All plots are cleared",
  "倉庫裡沒有這種靈花": "No Spirit Flowers like that in storage",
  "這朵靈花換不到這個遺物": "This Spirit Flower can't get that relic",
  "包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來": "You already have an altar relic in your bag. Use it on a run first.",
  "連不到進度伺服器，現在不能種田": "Can't reach the progress server. Farming is off for now.",
  "{0} 撿到 {1}的種子": "{0} found {1} seeds",
  "🌸 撿到 {0}的種子！回大廳左邊的田園種下，長出來可以放上靈花祭壇換遺物": "🌸 Found {0} seeds! Plant them in the garden left of the lobby. When they grow, put them on the Spirit Flower Altar for a relic.",
  "<div style=\"margin:6px 0 2px;color:#a8f0b8\">🌱 帶回種子：{0}（大廳左邊的田園可以種）</div>": "<div style=\"margin:6px 0 2px;color:#a8f0b8\">🌱 Seeds brought back: {0} (plant them in the garden left of the lobby)</div>",
  "🌱 種子櫃・倉庫": "🌱 Seed Cabinet · Storage",
  "💎{0} 開墾": "💎{0} Clear",
  "✿ 可以收成": "✿ Ready to harvest",
  "🌱 可以種": "🌱 Ready to plant",
  "按按鈕": "Press button",
  "{0} 開墾（💎{1}）": "{0} Clear (💎{1})",
  "{0} 種田": "{0} Plant",
  "{0}長好了！{1} 收成": "{0} is ready! {1} Harvest",
  "{0} 還要 {1}": "{0} {1} left",
  "還沒有長好的": "Nothing ready to harvest",
  "（種子還你 {0} 顆）": "(Seeds returned: {0})",
  "🧺 收成：{0}{1}": "🧺 Harvest: {0}{1}",
  "🌸 靈花": "🌸 Spirit Flower",
  "的作物": " crops",
  "🎁 領新手種子（{0}）": "🎁 Claim starter seeds ({0})",
  "🎁 拿到新手種子了！找一塊亮著的田種下去吧": "🎁 Got starter seeds! Plant them in a lit plot.",
  "怎麼拿種子：在深淵清完房間有機會撿到這一關的作物種子；打倒每一關的守護者一定掉一顆，還有機會掉靈花種子。倒下也帶得回來（每日挑戰、連線當隊友不會掉）。": "How to get seeds: clearing rooms in the Abyss can drop seeds for that floor's crops. Beating each floor's guardian always drops one, and may drop Spirit Flower seeds. You keep them even if you go down (not in Daily Challenge or as a co-op teammate).",
  "園丁：「種子種下去，就算你去冒險、把網頁關掉，它也會照真實時間慢慢長。一般作物收成時會還你一顆種子，田不會斷種；靈花只能靠守護者掉的種子，長出來可以拿去祭壇換遺物。」": "Gardener: \"Once planted, crops grow in real time even while you're on a run or the page is closed. Normal crops return one seed when harvested, so you never run out. Spirit Flowers only come from guardian seeds, and you can trade them at the altar for relics.\"",
  "櫃子裡收著你的種子，旁邊的箱子放收成。作物之後可以拿去料理、做裝備（之後的更新）；靈花現在就能拿去祭壇換遺物。": "The cabinet holds your seeds, and the box next to it holds your harvest. Crops will be used for cooking and gear later (future update); Spirit Flowers can be traded at the altar for relics right now.",
  "把靈花放上祭壇，換一個遺物：它會放進流浪商人的包包，下一局開場帶著（用一次就沒了）。包包裡同時只能放一個祭壇換的遺物。": "Put a Spirit Flower on the altar to get a relic. It goes into the Wandering Merchant's bag and comes with you at the start of your next run (one use). You can only hold one altar relic in your bag at a time.",
  "田都開墾完了。": "All plots are cleared.",
  "後面長滿藤蔓的石花台，用結晶清乾淨就能種。現在開了 {0} / {1} 塊（照順序開：前排先、後排後）。": "The stone planters in back are overgrown with vines. Clear them with Crystals to plant. {0} / {1} open now (in order: front row first, back row last).",
  "確定花 💎{0} 開墾？": "Clear for 💎{0}?",
  "💎 {0} 開墾第 {1} 塊田": "💎 {0} Clear plot {1}",
  "🌱 開墾好了！現在有 {0} 塊田": "🌱 Cleared! You now have {0} plots",
  "還要 {0}（全部要 {1}）": "Need {0} more ({1} total)",
  "長好收成 1 朵靈花，可以拿去祭壇換遺物。": "Harvested 1 Spirit Flower. Trade it at the altar for a Relic.",
  "長好收成 ×{0}，再還你 1 顆種子。": "Harvested ×{0}, and you get 1 seed back.",
  "🧺 收成其他長好的（{0} 塊）": "🧺 Harvest the rest ({0} plots)",
  "要種什麼？種下去就開始照真實時間長，去冒險、關掉網頁都照樣長。": "What to plant? Once planted, it grows in real time—even while you're adventuring or the page is closed.",
  "你還沒有種子。": "You have no seeds.",
  "長出 1 朵靈花": "Grows 1 Spirit Flower",
  "收成 ×{0}＋還 1 顆種子": "Harvest ×{0} + 1 seed back",
  "有 {0} 顆・要長 {1}・{2}": "{0} seeds · takes {1} · {2}",
  "🌱 種下": "🌱 Plant",
  "🌱 種下了{0}，{1}後回來收": "🌱 Planted {0}. Come back in {1} to harvest.",
  "，{0} 塊長好了": ", {0} plots ready",
  "你的田：開了 {0} / {1} 塊，種著 {2} 塊{3}。\n1. 走到亮著的田旁邊按互動，挑種子種下。\n2. 等它長大（10 分鐘～1 小時，看種類）。\n3. 長好了走過去按互動就收成，收成放在種子櫃旁邊的倉庫。\n4. 靈花拿去右邊的靈花祭壇換遺物。": "Your field: {0} / {1} plots open, {2} planted{3}.\n1. Walk up to a lit plot and press Interact to pick a seed and plant it.\n2. Wait for it to grow (10 min–1 hr, depending on type).\n3. When it's ready, walk over and press Interact to harvest. Harvests go to the storage next to the seed cabinet.\n4. Trade Spirit Flowers at the Spirit Flower Altar on the right for Relics.",
  "🧺 全部收成（{0} 塊）": "🧺 Harvest All ({0} plots)",
  "🌱 種子": "🌱 Seeds",
  "{0} 顆・要長 {1}": "{0} seeds · takes {1}",
  "還沒有種子。": "No seeds yet.",
  "🧺 倉庫（收成）": "🧺 Storage (Harvests)",
  "朵": "flowers",
  "可以拿去靈花祭壇換遺物": "Trade at the Spirit Flower Altar for Relics",
  "之後可以拿去料理、做裝備": "Can be used later for cooking and crafting",
  "還沒有收成。": "No harvests yet.",
  "空的": "Empty",
  "包包裡已經有一個祭壇換的遺物了，先去冒險用掉再來。": "You already have an altar Relic in your bag. Use it on a run first, then come back.",
  "{0}　×{1}": "{0}　×{1}",
  "選一個要換的遺物：": "Pick a Relic to trade for:",
  "還沒有。{0}的守護者有機會掉它的種子，種 {1} 就開花。": "None yet. The guardian of {0} can drop its seed. Plant it and wait {1} for it to bloom.",
  "確定用 1 朵{0}換？": "Trade 1 {0} for this?",
  "🌸 換這個": "🌸 Trade",
  "🌸 {0}放進包包了，下一局開場帶著": "🌸 {0} added to your bag. It'll be with you at the start of your next run.",
  "鈴光草": "Bellgrass",
  "金穗": "Goldspike",
  "晶芽": "Crystal Sprout",
  "霜鈴莓": "Frostberry",
  "赤焰菇": "Flamecap",
  "熔岩椒": "Magma Pepper",
  "苔光靈花": "Mosslight Spirit Flower",
  "霜息靈花": "Frostbreath Spirit Flower",
  "焰心靈花": "Flameheart Spirit Flower",
});

// 2026-12-17 tools/auto_translate.js 自動翻譯（DeepSeek）2 條
Object.assign(window.ABYSS_EN, {
  "{0} 小時": "{0}h",
  "{0} 分鐘": "{0}m",
});

// 2026-12-18 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "🎁 園丁送你新手種子：鈴光草 ×2、金穗 ×2！找一塊空田種下去吧": "🎁 The Gardener gave you starter seeds: Bellglow Grass ×2, Golden Ear ×2! Find an empty plot and plant them",
});

// 2026-12-18 tools/auto_translate.js 自動翻譯（DeepSeek）42 條
Object.assign(window.ABYSS_EN, {
  "不認得的料理": "Unknown dish",
  "這道料理放滿了": "This dish is full of",
  "材料不夠": "Not enough ingredients",
  "沒有這道料理": "No such dish",
  "🍲 吃了{0}：{1}": "🍲 Ate {0}: {1}",
  "🍲 料理鍋": "🍲 Cooking Pot",
  "下一局帶：{0}（還有 {1} 份）": "Next run: {0} ({1} left)",
  "下一局沒有帶料理": "No dish for next run",
  "煮好的料理按「帶這道」，下一局開場就會吃掉它。": "Tap \"Take This\" on a cooked dish to eat it at the start of your next run.",
  "不帶了": "Take none",
  "下一局不帶料理": "No dish for next run",
  "有 {0} 份": "{0} servings",
  "還沒煮過": "Not cooked yet",
  "材料：": "Ingredients:",
  "🍲 煮 1 份": "🍲 Cook 1",
  "🍲 煮好了{0}！": "🍲 Cooked {0}!",
  "煮 5 份": "Cook 5",
  "🍲 煮好了 5 份{0}！": "🍲 Cooked 5 {0}!",
  "🎒 帶這道": "🎒 Take This",
  "🎒 下一局開場吃{0}：{1}": "🎒 Next run starts with {0}: {1}",
  "✔ 下一局帶這道": "✔ Taken for next run",
  "作物不夠的話：去田地種、長好收成，收成都在種子櫃旁邊的倉庫。": "Short on crops? Plant them in the field, wait for them to grow, and harvest. Harvests go to the storage next to the seed cabinet.",
  "把倉庫裡的作物煮成料理。下一局開場可以帶 1 道，只在那一局有效，吃了就沒了（每日挑戰、連線當隊友時不會吃掉）。": "Cook crops from storage into dishes. You can take 1 dish into your next run — it only lasts that run and is gone once eaten (not consumed in Daily Challenge or when joining as a teammate).",
  "你的田：開了 {0} / {1} 塊，種著 {2} 塊{3}。\n1. 走到亮著的田旁邊按互動，挑種子種下。\n2. 等它長大（10 分鐘～1 小時，看種類）。\n3. 長好了走過去按互動就收成，收成放在種子櫃旁邊的倉庫。\n4. 靈花拿去右邊的靈花祭壇換遺物。\n5. 一般作物拿去右下角的料理鍋煮成料理，下一局開場帶 1 道。": "Your field: {0} / {1} plots open, {2} planted{3}.\n1. Walk up to a lit plot and press Interact to pick a seed and plant it.\n2. Wait for it to grow (10 min–1 hr, depending on type).\n3. When it's ready, walk up and press Interact to harvest. Harvests go to the storage next to the seed cabinet.\n4. Trade Spirit Flowers at the Spirit Flower Altar on the right for Relics.\n5. Cook regular crops at the Cooking Pot in the bottom right, then take 1 dish into your next run.",
  "可以拿去料理鍋煮料理": "Can be cooked into dishes at the Cooking Pot",
  "🍲 料理": "🍲 Dishes",
  "{0} 份・{1}": "{0} servings · {1}",
  "🍲 帶著 <b style=\"color:#ffb070\">{0}</b>": "🍲 Carrying <b style=\"color:#ffb070\">{0}</b>",
  "鈴光湯": "Belllight Soup",
  "這局最大生命 +2": "+2 Max HP this run",
  "金穗麵包": "Golden Wheat Bread",
  "這局開場多 30 金幣": "+30 Gold at the start of this run",
  "晶芽沙拉": "Crystal Sprout Salad",
  "這局最大護盾 +2": "+2 Max Shield this run",
  "霜莓凍": "Frostberry Jelly",
  "這局移動速度 +10%": "+10% Move Speed this run",
  "赤焰菇燉肉": "Red Flame Mushroom Stew",
  "這局傷害 +10%": "+10% Damage this run",
  "熔岩椒炒": "Magma Pepper Stir-Fry",
  "這局射速 +10%": "+10% Fire Rate this run",
  "豐收拼盤": "Harvest Platter",
  "這局掉種子的機率 ×2": "Seed drop chance ×2 this run",
});

// 2026-12-18 tools/auto_translate.js 自動翻譯（DeepSeek）1 條
Object.assign(window.ABYSS_EN, {
  "這局自動攻擊：有怪就自己朝最近的打，按住攻擊鍵還是可以自己瞄": "Auto-attack this run: it fires at the nearest enemy on its own, but holding the attack button still lets you aim yourself",
});

Object.assign(window.ABYSS_EN, {
  "高對比敵彈": "High-contrast enemy shots",
  "減少閃光": "Reduce flashes",
  "跟著金色箭頭走出房間": "Follow the gold arrows to the next room"
});

Object.assign(window.ABYSS_EN, {
  "泛光": "Bloom",
  "泛光強度：{0}%": "Bloom intensity: {0}%",
  "粒子特效": "Particles",
  "動態光影": "Dynamic lighting",
  "低": "Low",
  "效能": "Performance",
  "均衡": "Balanced",
  "極致": "Ultra",
  "月影苔庭": "Moonlit Moss Court"
});
Object.assign(window.ABYSS_EN, {
  "練習不結算": "Practice only",
  "此模式不帶回結晶": "No crystals kept in this mode",
  "帶回比例 50%": "Keep 50%",
  "已計入帳號上限": "Account cap applied",
  "已計入單局上限": "Run cap applied",
  "現在通關 +{0}": "Finish now +{0}",
  "現在撤離 +{0}": "Extract now +{0}",
  "本局 💎{0}": "Run 💎{0}",
  "若現在倒下 +{0}": "Fall now +{0}",
  "付費後若倒下 +{0} 結晶": "If you fall after paying +{0} crystals",
  "三層已通關。挑戰幽幽之王需花 {0} 結晶。": "Three floors cleared. Fight the Wraith King for {0} crystals.",
  "無盡模式 · 第 {0} 層": "Endless · Floor {0}",
  "已啟動": "Active",
  "選取即啟動": "Activates on pick",
  "還缺 {0}": "Need {0}",
  "還缺 💰{0} 💎{1}": "Need 💰{0} 💎{1}",
  "剩餘 💰{0} 💎{1}": "Left 💰{0} 💎{1}",
  "刷新 💰{0} 💎{1}　{2}　下次 💰{3} 💎{4}": "Reroll 💰{0} 💎{1} · {2} · Next 💰{3} 💎{4}",
  "詛咒房 · 撐過三波得寶箱": "Curse · 3 waves for loot"
});
Object.assign(window.ABYSS_EN, {
  "星環迴力鏢": "Halo Disc",
  "迫擊砲": "Mortar",
  "震地巨槌": "Quake Hammer",
  "霜狼": "Frost Wolf",
  "熔心機甲": "Forge Titan",
  "去回各傷害一次，接住立刻再擲": "Hits once each way. Catch to throw again.",
  "越過掩體，在標記處爆炸": "Arcs over cover and blasts the marker.",
  "震暈近敵，消除範圍內的敵彈": "Stuns nearby foes and clears shots.",
  "互動騎乘，可開槍衝撞，技能鍵下馬": "Interact to mount. Shoot or ram. Skill dismounts.",
  "每層一次，裝甲維持 25 秒，技能齊射導彈": "Once per floor for 25s. Skill fires rockets.",
  "齒輪": "Gears",
  "核心": "Cores",
  "時之砂": "Time Sand",
  "操作未完成，請確認材料與進度": "Check your materials and progress.",
  "藍圖": "Blueprints",
  "開始製作": "Craft",
  "領取成品": "Collect",
  "已裝備": "Equipped",
  "帶出門": "Equip",
  "未取得藍圖": "Blueprint needed",
  "時之砂 −1 · 加速 5 分鐘": "−1 sand · skip 5 min",
  "展示台": "Showcase",
  "收藏手冊": "Collections",
  "倉庫": "Storage",
  "藍圖工坊": "Blueprint Forge",
  "擊敗守護者收集時之砂。第 4 局起，首次擊敗各區守護者必得藍圖。": "Guardians drop Time Sand. From run 4, your first win against each guardian guarantees a blueprint.",
  "製成後可在這裡選擇出戰裝備。": "Choose your loadout here after crafting."
});
Object.assign(window.ABYSS_EN, {
  "霜狼 · 移動衝撞，按技能下馬": "Frost Wolf · Move to ram, skill to dismount",
  "霜狼已恢復": "Frost Wolf recovered",
  "霜狼負傷 · 24 秒後恢復": "Wolf down · recovers in 24s",
  "下馬": "Dismount",
  "互動騎乘霜狼": "Interact to ride",
  "E · 騎乘霜狼": "E · Ride wolf"
});
Object.assign(window.ABYSS_EN, {
  "召喚機甲": "Call mech",
  "熔心機甲 · 按技能齊射導彈": "Forge Titan · Skill fires rockets",
  "等待目標進入射程": "Waiting for targets",
  "導彈齊射": "Salvo"
});
Object.assign(window.ABYSS_EN, {
  "料理圖鑑": "Recipe book",
  "藍圖圖鑑": "Blueprints",
  "作物可料理或製作裝備，靈花可換遺物。": "Cook or craft with crops. Trade spirit flowers for relics.",
  "七味名廚": "Seven Flavors",
  "完成 7 種料理": "Cook all 7 dishes",
  "熔爐巧匠": "Master Smith",
  "收集 5 張工坊藍圖": "Collect all 5 blueprints"
});
Object.assign(window.ABYSS_EN, {
  "月井浮起一枚生鏽的銀幣。": "A rusty coin floats up from the moonwell.",
  "苔庭的守夜人伸出空碗。": "The garden watchman holds out an empty bowl.",
  "霜鏡裡的你，傷口已經癒合。": "In the ice mirror, your wounds have healed.",
  "熔爐還留著最後一點餘火。": "One ember remains in the forge.",
  "石門後，有人用指節敲了三下。": "Three knocks sound behind the stone door.",
  "迷路的霜狼叼來一袋錢。": "A lost wolf brings a purse.",
  "無名墓碑前，鈴蘭開了。": "Lilies bloom at a nameless grave.",
  "星圖少了一顆指路的星。": "The guide star is missing from the chart.",
  "渡船人只載有影子的人。": "The ferryman takes only those with shadows.",
  "黑市商人攤開一張舊契約。": "A dealer unfolds an old pact.",
  "裂開的護符裡傳出心跳聲。": "A heartbeat pulses in the cracked charm.",
  "老凱的背包裡藏著一封家書。": "Kai hid a letter from home in his pack.",
  "獻血換金": "Blood for gold",
  "祈願": "Pray",
  "重鑄": "Reforge",
  "締約": "Make a pact",
  "休息": "Rest",
  "離開": "Leave",
  "永凍法杖": "Permafrost",
  "燼星手槍": "Cinderstar",
  "流星霰彈": "Meteor scattergun",
  "獵物標記": "Hunter's mark",
  "首擊標記目標，全隊對其傷害 +25%，擊殺後轉移至最近的敵人": "Mark the first enemy hit for +25% team damage. Transfers to the nearest enemy on death.",
  "擦彈充能": "Graze charge",
  "擦過敵彈，下次攻擊傷害 +50%，最多三層": "Graze bullets for +50% next attack damage, up to 3 stacks.",
  "彈幕回收": "Volley salvage",
  "翻滾穿過敵彈，將它化為追蹤彈": "Roll through bullets to convert them to homing shots."
});
Object.assign(window.ABYSS_EN, {
  "引雷": "Stormcall",
  "投射物保護": "Projectile ward",
  "爆炸保護": "Blast ward",
  "火焰保護": "Fire ward",
  "海之祝福": "Sea blessing",
  "魚餌": "Lure",
  "追蹤": "Homing",
  "激流": "Riptide",
  "名刀·司命": "Fatekeeper",
  "虛空閃避": "Voidstep",
  "命中時連鎖雷擊機率": "Chain lightning chance",
  "抵擋敵彈機率": "Shot block chance",
  "抵擋爆炸機率": "Blast block chance",
  "抵擋燃燒與岩漿機率，滿級免疫": "Fire block chance, immune at max",
  "金幣掉落量": "Coin yield",
  "戰鬥中吸金範圍": "Coin pull radius in combat",
  "子彈導引強度": "Shot guidance",
  "翻滾距離": "Roll distance",
  "致命傷保留一顆心機率，每局一次": "Chance to survive at 1 HP once per run",
  "閃避直接傷害機率": "Direct hit dodge chance",
  "零域巡衛": "Null Sentinel",
  "終夜冥騎": "Nightfall Knight",
  "系統限定": "System only",
  "終焉限定": "Doom only",
  "稜鏡頭盔": "Prism helm",
  "晶格胸甲": "Lattice plate",
  "光路護腿": "Circuit greaves",
  "殘月冠": "Waning crown",
  "夜幕甲": "Gloaming plate",
  "踏影靴": "Shadow boots",
  "子彈追蹤 +2": "Homing +2",
  "翻滾距離 +10%": "Roll +10%",
  "射速 +10%": "Fire rate +10%",
  "護盾上限 +2": "Shield cap +2",
  "移動速度 +8%": "Speed +8%",
  "傷害 +10%": "Damage +10%",
  "每局一次，致命傷保留一顆心": "Survive at 1 HP once per run"
});
Object.assign(window.ABYSS_EN, {
  "危險提示加強": "Enhanced warnings",
  "自身特效亮度": "My effects",
  "隊友特效亮度": "Ally effects"
});
