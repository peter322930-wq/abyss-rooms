# 深淵房間：開發說明（2026-11-30 起）

## 規則（最重要）
- **不要直接改 `game.js`**。它是組出來的檔。程式碼在 `src/`，改完跑 `node tools/build.js` 組回 `game.js`。
- 改完一定跑 `node tools/test_all.js`（約 3～4 分鐘），全部通過才上傳。
- `src/` 每個檔開頭的 `import`、結尾的 `export` 是**給人和工具看的**（看依賴、編輯器跳轉、型別檢查），組裝時會被拿掉。新增或搬動函式後跑 `node tools/phase3_modules.js --write --regen` 自動重算，不要手寫。
- `game.js` 整個包在一個閉包裡（11-29 防主控台作弊：玩家不能在瀏覽器主控台改武器數值）。`src/` 的檔案是閉包「裡面」的內容，執行時彼此共用同一個範圍（import／export 只是標示依賴，組裝時拿掉）；**不要把它們改成直接用 `<script>` 一個一個載入，也不要用打包工具重排順序**，那樣閉包或啟動順序就會變。

## 檔案地圖
| 檔案 | 內容 |
|---|---|
| `data.js` | 數值表：武器、敵人、遺物、角色、難度（遊戲載入時會凍結，主控台改不了） |
| `gen.js` | 樓層／房間生成 |
| `lore.js`、`achieve.js`、`skins.js` | 手記紙條、成就、造型資料 |
| `net.js` | 多人連線（PeerJS 房間代碼） |
| `src/00_setup.js` | 常數、畫布、美術素材載入 |
| `src/01_save.js` | 永久進度存檔（含伺服器帳號同步） |
| `src/02_audio.js` | 音效合成 |
| `src/03_input.js` | 鍵盤、滑鼠、觸控 |
| `src/04_run.js` | 一局的狀態、中途存檔 |
| `src/05_rooms.js` | 房間、陷阱 |
| `src/06a_collision.js` | 地形碰撞、視線 |
| `src/06b_weapons.js` | 武器：射擊、近戰、雷射、手裡劍、無人機、法球 |
| `src/06c_damage.js` | 受傷、擊殺、爆炸、打破箱子、粒子 |
| `src/07_enemies.js` | 敵人 AI |
| `src/08_player.js` | 玩家動作、角色技能 |
| `src/09_story.js` | 支線故事〈螢火與骰子〉、成就判定、收藏圖鑑紀錄 |
| `src/10_skins.js` | 造型 |
| `src/11_panels.js` | 選單面板（遺物三選一、撤離、結算、難度、手記、成就、收藏圖鑑、排行榜、戰績卡） |
| `src/12_net.js` | 多人：房主同步、客人端 |
| `src/13_update.js` | 每一幀的遊戲更新 |
| `src/14a_draw_world.js` | 畫面：主繪製流程、地磚、岩漿、螢火蟲、紙條 |
| `src/14b_draw_entities.js` | 畫面：NPC、道具、敵人、揮砍、玩家 |
| `src/14c_draw_hud.js` | 畫面：血量、金幣、小地圖等 HUD |
| `src/14d_analytics.js` | 匿名遊玩紀錄（12-01，見下方） |
| `src/15_main.js` | 主迴圈、啟動、手機 HUD 版面 |
| `src/00_setup.js` 開頭的 `G` | **共用遊戲狀態**：玩家 `G.P`、這一局 `G.R`、目前房間 `G.room`、`G.state`、子彈／敵人／道具清單…（11-30 第 2 階段：別的模組要改這些狀態一律透過 G） |
| `src/_wrap.json` | 閉包頭尾＋**組裝順序**（新增模組檔要加進 `order`） |
| `index.html` | 介面（11-30 改成像素風：Cubic 11 字型、苔石磚、缺角按鈕） |

## 工具

本機試玩與安裝說明見 [PLAY-LOCAL.md](PLAY-LOCAL.md)。首次開發請執行 `npm ci`。

| 指令 | 用途 |
|---|---|
| `node tools/build.js` | 把 `src/` 組成 `game.js`（舊版自動備份到 `_build_backups/`） |
| `node tools/build.js --check` | 檢查 `src/` 跟 `game.js` 有沒有一致 |
| `node tools/test_all.js` | 一致性、型別、地圖、戰鬥、連線、存檔、五語介面、多點觸控及機器人實玩 |
| `node tools/run_pages.js [關鍵字]` | 專項頁面測試，另含模擬封包亂序。無參數時排除截圖工具與主測試已跑的機器人。 |
| `node tools/typecheck.js` | TypeScript 型別檢查，目前基準為 0 個已知警告。 |
| `node tools/split_module.js` | 把模組在某個函式前切開，自動重算 import／export（用法見檔頭） |
| `node tools/phase3_modules.js --write --regen` | 新增／搬動函式後重算所有模組的 import／export |

## 上線
月影苔庭 M5 包含從 202612181337 公開前端合併的變更。先讀 [MOONCOURT.md](MOONCOURT.md)，保留現行後端及玩家進度。

把改過的檔 scp 到 VPS `/root/wujie-site/rogue/`（金鑰 `%USERPROFILE%\.ssh\swiss_vps_ed25519`），記得改 `index.html` 裡 `game.js?v=` 的版本號讓手機重新抓。

## 重整路線（主人 11-30 選 C：原地拆檔重整，不換引擎）
1. ✅ 第 1 階段：拆成 16 個模組＋組裝工具＋一鍵測試（組回來跟原本一個位元組都不差）。
2. ✅ 第 2 階段：29 個被各模組互相改來改去的狀態收進共用狀態 `G`（工具 `tools/phase2_state.js` 有作用域分析，改了 1,287 處；之後「被別的模組直接改的變數」＝0）。全部測試頁通過（單人、無盡、多人 21 步、存檔、造型、手記、武器、遺物、陷阱…）。
3. ✅ 第 3 階段：每個模組加上自動產生的 import／export（看得出誰依賴誰）＋ TypeScript 型別檢查（打錯名字會被抓到，已實測）。為了不改變執行順序，沒有用打包工具重排，而是組裝時拿掉宣告、照原順序接；組出來跟第 2 階段一個位元組都不差。
4. ✅ 第 4 階段（拆分部分）：最大的兩個模組拆成 6 個，現在 20 個模組、最大 190 行。
5. ⏳ 之後（要再決定）：把武器行為、敵人 AI 改成資料表（新增武器／敵人不用改程式）——會改到遊戲行為，要先跟主人確認；把 `types/globals.d.ts` 的 `any` 換成真正的資料表型別，讓 TypeScript 也能檢查 data.js 的欄位名稱。

## 11-30 像素 HUD＋手機操作設定
- HUD：畫布字型一律 `NNpx Cubic11, sans-serif`；`14c_draw_hud.js` 的 `pixPanel()` 畫缺角深色底板（寬度依內容量），文字有 1 像素黑影，結尾要把 shadow 歸零。
- 操作設定 `CTRL`（`00_setup.js`，localStorage `abyss_ctrl`）：size 0.85/1/1.2（CSS 變數 --bs）、left（body.ctl-left 鏡像按鈕、搖桿改右半邊）、vib（受傷震動 35ms，只震自己）、quality auto/high/low。介面在大廳與暫停選單的「📱 操作設定」（`11_panels.js` renderCtl）。
- 搖桿：死區 15%＋1.25 次方曲線；黏性瞄準：`06b` nearestEnemy 用 WeakMap 記上一個目標（1.35 倍距離內不換）。
- 畫質 auto：遊戲中平均幀 >24ms 持續 2 秒 → G.autoLow，解析度 1 倍、burst 粒子減半、粒子總數上限 160（平常 420）。


## 11-30 資料驅動（選項 4）：調數值、加武器／敵人只改 data.js
- 12-11：改了價格、難度倍率、結晶上限、永久升級、造型（data.js／skins.js 或 server/abyss_api.py 任一邊）→ 跑 `node tools/check_server_sync.js`，比對兩邊 9 組要一樣的數值（test_all 也會跑）；寫更新公告、做長時間遊玩測試前看 `plans/CHECKLISTS.md`；要加新的「兩邊都要同步」的數值，就在這支檔案加一行 `check(...)`。
- 改完 data.js 先跑 `node tools/check_data.js`（打錯欄位、引用不存在的怪／招式／武器、顏色格式、數字範圍都會指出是哪一行），再跑 `node tools/test_all.js`（已包含資料檢查＋「檢查工具會擋錯」的測試 `tests/check_data_test.js`）。
- 平衡總表：`node tools/data_sheet.js` → `DATA_SHEET.md`（武器粗估 DPS 排行、敵人出現在哪、Boss 招式秒數、AI 參數、難度）。自動產生，不要手改。
- 從程式搬進 data.js 的：`ai`（各 AI 預設手感參數，敵人可用 `aiCfg` 個別覆蓋）、`support`（治療／號角／警報的間隔與數值）、`bossPatterns`（每招秒數）、`bossRules`（換階段血量比、各階段加速倍數、休息、召喚上限）、`bosses[n].summon`（Boss 召喚池）、`start`（開局武器、牌堆抽光的備用武器）、敵人 `fireproof`（不怕岩漿；以前是看顏色 #ff 開頭）。支援怪名單改成「敵人表有 support 欄位的」。
- **加一把新武器**：在 `weapons` 加一行，組合現有旗標（pierce／blast／melee／ignite／spinup／chain／bounceW／chill／homing／laser／shuriken／orbit／fan）就不用改程式，會自動進武器牌堆、商店。**新旗標**＝要改 `src/06b_weapons.js` 並在 `tools/check_data.js` 的 SCHEMA 登記。
- **加一隻新怪**：在 `enemies` 加一行（ai 用 chase／turret／wisp／kite／charge／swoop／blink／bomber），再放進某層 `floors[n].pool` 或 Boss `summon`；手感不同就加 `aiCfg: { near: 120 }` 之類。沒有圖會自動用程式畫的圓形外觀。
- 一次性修補腳本 `tools/_patch_*_1130.js` 已經套用過，不要再跑。

## 11-30 新危險機制（主人要求）
- 撿到的炸彈只炸紅圈內的怪（DATA.items.bomb：r 130、Boss 扣 8%）。
- 延遲圓形炸彈：敵人 `lob` 欄位（火藥地精 grenadier 三關都有、熔岩祭司）。拾取物 kind `ebomb`（紅圈＋拋物線），爆炸扣血＋灼燒 `P.burnT`；翻滾滅火、熔心護符免疫。
- 冰凍：子彈 `shot.freeze` 秒（霜術士 1.1、霜岩魔 0.7、冰霜女王 `bosses.2.freeze` 0.9 的部分子彈）。`P.frozenT` 不能移動／翻滾，解凍後 `DATA.status.freezeImmune` 秒內不會再被凍；寒霜之心免疫。
- 苔癬關：孢子彈 `shot.seed/seedP` 落地長芽苗怪 sprout（上限 DATA.status.sproutCap、房間清空後不長；Boss 1 孢子雲也會）。纏藤怪 vine（ai `vine`，參數 DATA.ai.vine）：纏住 → `P.grabId`、不能移動、每 1.2 秒扣 1；被纏時翻滾＝掙扎（rolls 次）＋被打中 hits 次才掙脫；掉在地上 fall 秒後繼續追，cd 秒內不再纏；最多纏 maxT 秒防卡死。
- 持續傷害（灼燒、藤蔓）用 `hurtPlayer(n, "dot")`，每跳固定不吃樓層／難度倍率。
- 測試頁 `test_hazards.html`（`node tools/run_pages.js hazards`）。


## 11-30 新怪像素圖、狀態列、清理
- 新怪圖：`python -I art/claude_src/mobs_1130.py`（sprout／vine／grenadier，合併進 art/claude/manifest.json，不重跑 gen.py）。纏藤怪纏住玩家時半透明。
- 左上狀態（冰凍／灼燒／緩速／詛咒）和隊友血量都在同一個底板裡（14c `hudStatus()`）。
- **本機看美術一定要用網頁伺服器**（`python -I -m http.server 8765`，開 http://127.0.0.1:8765/），直接開 file:// 讀不到 manifest，所有角色會退回程式畫的外觀。
- 11-30 清理：舊備份、一次性修補腳本、壞掉的 test_api／test_bot_ime 已打包到 `_archive/cleanup_20261130.zip` 後丟資源回收筒；_build_backups 只留最新 5 份。


## 11-30 第四大關「幽幽之境」＋幽幽之王（原本的游魂）
- 入口：第三關 Boss 打完的傳送門選單（`floorDone`）多一個「挑戰幽幽之王（💎5，扣本局結晶）」；每次打完第三關可挑戰一次（`G.R.ghostAt`）。一般模式：打贏就通關；無盡模式：打完接著往下。`enterGhost()`（04_run）建單一王房，`G.R.floor = 4`，這一關不存檔。
- 資料：`bosses.4`（rotate:true）、`floors.4`、`DATA.ghost`（cost／steal／retake／rotateEvery／reward／bulletCap）、`bossPatterns.beam`。
- 招式：每 rotateEvery 招換模仿下一個王（`nextPattern`，換顏色），第三階段每 6 招插全場轟炸。
- 吸收天賦：玩家當下有幾層就吸幾層（主人定，不設上限；連線取隊上最多的人；巨彈模組不吸）。對應表 `GHOST_FX`（05_rooms），子彈效果在 `enemyShot` 的 e.ghost 分支，子彈超過 bulletCap 不再放。
- **12-09 主人：環星儀／遠視鏡／貼臉拳套／背水一戰也吸得到（玩家有才吸，多個相加；12-09 主人看過機器人實打結果後說「上線」→ 正式版 v3.1）**：`GHOST_FX` 多 `orbit`／`scope`／`knuckle`／`laststand`（設 `e.orbitE`／`scopeE`／`knuckleE`／`lastE`）。遠視鏡、貼臉拳套、背水一戰的傷害加成在 `06c_damage.js` 的 `ghostAmp(P)`（hurtPlayer 裡第四關、src=mob 才乘；距離＝被打的玩家離它多遠，數值共用 `DATA.amp`；殘血＝它的血量 ≤ 上限×`amp.laststand.pct`，`ghostLow(e)`），背水一戰另外讓出招速度 +20%×個數（`07_enemies.js` Boss 出招速度那行），第一次進殘血會跳「💢 幽幽之王背水一戰！」。環星儀：`enemyShot` 的幽幽之王分支替子彈加 `b.orb = { eid: 它的 id, … }`，`06b_weapons.js` 的 `ghostOrbStep` 讓子彈繞著它轉、跟著它走（它倒下就照切線直直飛走；吸了回彈＝撞牆反轉；吸了尋蹤＝半徑貼向最近的玩家），半徑＝彈速×`DATA.ghost.orbit.rK`（夾在 rMin～rMax）、壽命 ×(1.2＋0.3×個數)。測試在 test_ghost.html 第 7 段。
- 奪武器：打中玩家 15%（`stealWeapon`，全場最多一把；只剩開局手槍不奪；只有一把別的就先換成開局手槍），玩家打中它 15% 奪回（`returnWeapon`），王倒下一定歸還。
- 美術：`python -I art/claude_src/ghost_1130.py`（s4 圖塊＋boss4）。測試 `test_ghost.html`。

- 11-30 幽幽之王成就 6 個（achieve.js 分類「幽幽之王」）：ghostTries／ghostKills（1、5）／ghostRetakes（10）／ghostNoSteal／ghostBig（吸收 ≥10 層）。**新增成就統計一定要同時加進 `server/abyss_api.py` 的 STAT_CAP 白名單**，上傳到 VPS `/root/webmap/abyss_api.py` 後 `systemctl restart webmap`（模組只在啟動時載入），不然雲端帳號的玩家永遠拿不到。

- 11-30 修「刷新商店卡死、玩家和東西全不見」：遺物牌堆排除玩家已有的之後抽不到（null）時，商店照樣擺空遺物 → drawItem 讀 DATA.relics[null].icon 出錯 → 那一幀後面（怪物、玩家、HUD）全沒畫，而且迴圈停住。修三層：stockShop 沒遺物改擺武器；drawItem 遇到資料壞掉的物件直接移除；15_main 的 frame 用 try/catch，某一幀出錯也繼續跑。測試 test_shop.html。

- 11-30 遺物可重複：一般模式優先給沒拿過的，一般遺物全部拿過一輪後開放重複（`relicExclude()`，商店與寶箱共用；無盡模式本來就可重複）。測試 test_shop.html。
- 11-30 寶箱（含詛咒房）防呆：openChoice 抽不到任何天賦時改給金幣＋結晶，不開空的選擇畫面。
- 11-30 纏藤改「掙扎值」（主人：手機很難同時按翻滾＋攻擊）：翻滾 +45、射擊或被打中 +20（被纏時射擊直接打在藤蔓上，以前子彈從身前射出打不到）、推搖桿每秒 +30，滿 100 掙脫；最多纏 6 秒。數值在 DATA.ai.vine。
- 11-30 種子碼查詢：結算時遊戲多送 info（種子、難度、修飾、每個玩家的角色／武器／遺物），伺服器存進 VPS `/root/webmap/abyss_runs.jsonl`（只當紀錄、不影響結晶，內容會清理）。查詢：`powershell -File tools\seed_lookup.ps1 <種子碼>`、`-Recent 10`（= VPS 上 `python3 /root/webmap/abyss_admin.py seed|runs`）。11-30 之前結算的局沒有種子碼。
- 12-01 天賦上限（DATA.caps）：機率類最多 50%（幸運骰、血契戒指），攻擊範圍最多 ×2（巨彈、斬域、聚能透鏡寬度）；封頂後幸運骰／血契／斬域不再出現（relicExclude），繼續上一局的舊存檔也套上限。
- 12-01 後期平衡（主人選 1+2+3+5）：猛擊／連射／金幣磁鐵／巨彈傷害改加法疊加（`DATA.stack`，疊 n 個＝1＋每個×n）；商店刷新同一家每次翻倍（`DATA.reroll`，`rerollCost()`）；分光稜鏡最多多 6 發（`caps.split`，封頂不再出現）；無盡打王成長改加法 +8% 傷害／+3% 射速（`DATA.endlessGrowth`）。幽幽之王吸收的猛擊／連射／疾風也改加法。
- 12-01 怪物依玩家強度成長（`DATA.adaptive`，`threat()`）：隊上遺物最多的人超過 5 個的部分，每個讓怪物與王血量 +3%、傷害 +1%（一般、無盡都算）；右上角小地圖下方顯示目前加成。無盡模式的層數成長本來就沒上限（scale()：血量 (1+0.5(D-1))×1.12^(D-1)、傷害 +3/輪＋每 2 層 +1、速度、攻擊頻率），兩者相乘。
- 12-01 後期太肉（主人：無盡第 5 層就 76 血＋5 格護盾）：護盾每格最多擋 3 點（`DATA.armor`），無盡第 4 層起怪物每下多扣最大生命 2%＋每輪 1%（`DATA.pctHit`）。血量主要來自永久升級「生命上限 +1」可買 60 級——要不要削等主人決定。
- 12-05 主人選「護盾溢流」：每格還是最多擋 `shieldBlock`（＋無盡每輪 `blockPerLoop`），沒擋完的傷害接著用下一格，護盾全用完才扣血（`06c_damage.js` hurtPlayer；測試 `shieldOverflow`）。先放測試網址 /intro/rogue_shield/；12-05 主人說直接上，已上正式版。

- 12-01 匿名遊玩紀錄（主人：玩家做了什麼跟說了什麼一樣重要）：`src/14d_analytics.js`（隨機訪客碼 abyss_vid、每次開網頁 sid；事件 open／run／floor／boss／bossKill／end／beat／bye〔含武器使用秒數、技能次數、離開時在哪〕／err），每幀 `anaTick` 觀察狀態，不改遊戲邏輯；localStorage `abyss_noana=1` 可關。credits.html 也記 view／click（kofi、copy_evm／trx／lpm）／feedback。伺服器 `server/analytics_api.py`（VPS /root/webmap/，/api/ev，每天 analytics/YYYY-MM-DD.jsonl，不存 IP）；報表 `server/analytics_report.py`，本機 `powershell -File tools\stats.ps1 [天數]`。本機測試 `python -I tools\ana_testserver.py 8767`。

- 12-01 手機點卡片修正（朋友回報選遺物點不下去；遊玩紀錄 3 位玩家卡在第一個寶箱選遺物後離開，沒有 JS 錯誤）：11_panels.js 尾端對 `.panel .card` 用 pointerdown/pointerup 自己判斷點擊（移動 <24px 才算，觸控才走這條，滑鼠照舊 click），隨後 0.7 秒內真正的 click 擋掉避免選兩次；index.html `.panel .card { touch-action: none }`，高度 ≤520px 時卡片縮小。

- 12-01 藍量模式（MANA_MODE_PLAN.md，主人定案：泉 20%、木箱 1%、魔力虹吸／節能核心極低機率 3%＋只能拿一次＋不算一輪、結晶 ×1.5、翻滾撞 ×2）：DATA.mana（全部數值）、3 個遺物 manamag／siphon／thrift（mana／unique 旗標，check_data SCHEMA 已登記）、永久升級 mana。程式：04_run（manaOn／setManaOn 大廳開關 localStorage abyss_mana、newPlayer mp／maxMp、startRun 結晶 ×1.5、魔力泉放進隨機戰鬥房）、06b（manaCost／manaPay）、06c（MP 球掉落、虹吸、木箱、成就統計）、13_update（衝撞、清房 +3、撿 MP、泉）、05_rooms（商店藥水、relicBan／relicExclude）、08_player（買藥水）、09_story（NPC 升上限、runStats 旗標、ST_KEYS）、14b（畫 MP 球／藥水／泉）、14c（護盾下藍條 MPO()）、11_panels（大廳開關）、12_net（mn／mp／mmp 同步）、01_save（start 帶 mana）、server/abyss_api.py（UPGRADES mana、STAT_CAP 10 個新統計、run mana 旗標、結晶上限 ×1.5）。一次性修補 tools/_patch_mana*_1201.py 已套用，不要再跑。

- 12-01 暫停畫面持有天賦：#pauseRelics（togglePause 時 renderPauseRelics），點按鈕 showRelicInfo 跳 #relicInfo 說明視窗、右上 ✕（#riX）或點背景關閉；手機點擊修正的選擇器已含 .relicBtn、.riX。順便：手機（isTouch）左上 HUD、隊友列表、翻滾冷卻條放大 1.3 倍（14c_draw_hud.js 開頭 HK）；.btn:active 按壓回饋；手機直拿時大廳顯示 #rotHint 提示轉橫向。延後（主人清單）：Emoji 換自製像素圖示、角色立繪＋待機動畫、地牢裝飾（裂痕／苔蘚／火把／碎石／粒子）、完整直向版面或橫向模式、按鈕材質配地牢美術。
- 12-01 第二批優化（主人：部分外包給 Codex）：
  - 地牢裝飾＋環境動畫＋光影（14a：drawRoomDecor／drawAmbient／drawRoomLighting＝Codex 初版；Claude 補 hashRoom 加房間座標〔每間房不同〕、torchSpots／drawTorches 上牆每 5 格一支火把〔低畫質也畫，火焰不閃〕、熔岩格氣泡）。低畫質（G.autoLow／CTRL.quality low）略過粒子與漸層光。
  - 像素圖示取代 Emoji：`python -I art/claude_src/icons_1201.py` → art/claude/icons/*.png（16x16，px.py 同一套畫法）＋manifest；對照表 `ICON`／`icSpr`／`icDraw`／`icHtml` 在 00_setup.js，新增遺物要兩邊都加。Codex 交的圖示是雜訊方塊、風格不合，已捨棄（工作區 C:\AI\codex_work\abyss_icons）。
  - 14c：SM（金幣／結晶彈跳、MP 條與 Boss 血條白色殘影）＋CIN（Boss 登場黑邊字幕、換階段大字＋四邊泛色、倒下白光／衝擊波／光芒／碎片），只看畫面上的 G 狀態，客人也看得到；同一局同層同名 Boss 只播一次登場。
  - index.html：面板淡入、卡片依序彈出（prefers-reduced-motion 關掉）；觸控按鈕苔石材質（background-blend-mode luminosity 保留原色）。
  - 09_story npcCtx：閒話 NPC 會依職業、低血、遺物數、藍量、無盡輪數、樓層、勝場／敗場、打王數、打過幽幽之王說話；小禾只多職業／受傷兩句（主線不動）。
  - 還沒做：武器發光、動態陰影、戰鬥時音樂換節奏、角色立繪＋待機動畫、隱藏內容（彩蛋、秘密房間、特殊道具互動）、完整直向版面。
## 12-01 未來優化清單（主人）＋整合進無界引擎
- UI：資訊層級、操作便利性、介面轉場｜數值：武器平衡、難度曲線、資源產出｜AI：怪物行為、尋路、戰鬥策略｜相容性：手機、低階設備、不同瀏覽器｜穩定性：邊界情況、異常處理、存檔安全。
- 還沒做的表現類：動態陰影、武器發光、戰鬥時音樂換節奏與配器、角色立繪＋待機動畫、隱藏內容（彩蛋、秘密房間、特殊道具互動）、完整直向版面。
- 主人指示：所有優化之後都要整理成無界引擎（`wujie_engine\`）的共用模組。
- 12-01 Emoji 全面換像素圖示（第二批，主人指出大廳還是 Emoji）：icons_1201.py 共 73 個；00_setup.js 的 ICON 表＋ICON_RE；網頁文字由 MutationObserver＋icNode() 自動把字元換成 <img class=ic1>（排除 #hud-touch、input 等），畫布文字用 fillTextIc(t,x,y,size)（橫幅、飄字、狀態列、技能列、詛咒波數、纏住提示、怪物強度列）。新加 Emoji 要在 icons_1201.py 畫圖＋ICON 表加一行。沒做的：→ ⇧ ⇩ ❚ ✕ ★ 這些排版符號維持文字。
- 12-01 結算畫面顯示 [難度] 與「💧 藍量模式（結晶 ×1.5）」，標題加（💧 藍量模式）；runInfo 多送 mana。
- 12-01 主人：藍量模式第二、三大關被怪打中（src=mob，含子彈與碰撞，不含灼燒等持續傷害）15% 機率扣 10 MP；設定 DATA.mana.drain（floors／chance／amount），程式在 06c hurtPlayer；大廳說明同步。實測 400 次：第 1 關 0%、第 2 關 17%、第 3 關 11%。
- 12-01 音樂開關／音量在主人手機（Telegram 內建瀏覽器）無效：有些瀏覽器音樂不走 WebAudio，GainNode 沒用 → 02_audio musApply() 同時設 gain 和 audio.volume（各取平方根，兩邊都生效時相乘＝目標）、0 時 muted；滑桿 setMusicVol 立刻套用；關音樂 pause＋muted。桌面與模擬手機實測正常，真機待主人確認。

## 12-01 中英切換（I18N_PLAN.md）
- 架構：i18n.js（最先載入，決定語言；READY=false 時只有 ?lang=en 才進英文、切換鈕藏起來）→ lang/en.js（window.ABYSS_EN，中文原文→英文）→ data/lore/achieve/skins.js 凍結前呼叫 ABYSS_TR 翻譯資料表。
- src/ 不用改：tools/build.js 組 game.js 時由 tools/i18n_lib.js 把含中文的字串自動包成 _L("…")／_L`…`（範本字串的 key 把 ${} 換成 {0}{1}）；_L 定義在 00_setup.js（名字不能叫 L，04_run 有區域變數 L）。網頁上的中文文字節點由 trNode（MutationObserver）整段查表。
- 檢查：node tools/i18n_check.js [--all|--keys|--strict]（test_all 目前只顯示進度）；名詞表 lang/GLOSSARY.md。
- 切換：大廳 #bLang 按鈕 → ABYSS_SETLANG() 記 localStorage abyss_lang 後重新整理。
- 12-01 宣傳影片：promo\abyss_rooms_gameplay.mp4（1600x960、14 秒、無聲）＋.gif（800x480、15fps）。錄法：chrome-devtools 開 ?lang=en（1280x720），頁內 canvas.captureStream(30)＋MediaRecorder，機器人無敵自動打（第 2 關冰房戰鬥 → 第 3 關 Boss 登場／換階段／倒下），tools/_rec_decode.py 解 webm，ffmpeg 最近鄰放大 2 倍。promo\ 不要同步到 GitHub。
- 12-01 v1.7 結算畫面大改（照主人示意圖）：#over＝標題＋.overCard 結果卡＋🔄 再來一局（#bRetry，同模式直接再開；多人連線＝回房間）＋返回主選單（#bAgain）＋分隔線＋兩格入口（#oFb → credits.html#feedback、#oSup → credits.html#support），點擊記 anaClick（遊玩紀錄 click 事件 w=feedback/support）。
- 12-01 v1.9 終焉難度（主人）：DATA.difficulty.doom（hp 3.6＝地獄 2 倍、spd 2、rate 2、tp 0.35 一般怪不定時瞬移、hitTp 1 被打中隨機傳送、lock 5 紅寶石、結晶 ×4）；05_rooms addEnemy（速度、doomTp）、07_enemies（瞬移、1/(SH.rate*DF().rate)、Boss rage×rate、Boss 移速）、06c hurtPlayer（傳送＋doomTps）；11_panels diffUnlocked/unlockDiff（伺服器 buy kind=diff；離線 meta.diffs＋rubySpent）；10 個成就（achieve.js 終焉難度）；伺服器 DIFF_MUL doom 4、DIFF_UNLOCK、diff_ok、STAT_CAP（VPS 備份 .bak_20261201doom）。
- 12-01 v2.0 暫停畫面加操作說明（.pauseKeys：目前角色技能 #pauseSkill＋電腦／手機操作，依 pointer 只顯示對應那行）。

- 12-01 翻譯品質檢查（參考 bokucho 的 qa.py 做法自己寫）：`tools/i18n_check.js` 除了 {0} 之外，也檢查 HTML 標籤、換行數要跟原文一樣、英文裡不能殘留中文（這幾項在 --strict 下會失敗）；詞彙表譯名只提醒，`--glossary` 列出全部。
- 12-02 手機版面（朋友回報角色資訊、暫停、地圖擋畫面）：直立且上方空白 ≥120px → 角色資訊框＋小地圖畫到 #hudTop（00_setup 的 cx 改成 let＋setCx，14c 的 hudBegin/hudEnd 切換畫布，15_main 的 hudLayout 決定版面）；橫向 → 兩塊半透明，玩家／怪物／敵彈靠近變淡，小地圖縮小，樓層與怪物血量兩行只在進新樓層 6 秒內顯示；暫停鈕移到側邊黑邊，不再擋門。電腦版不變。
- 12-02 像素風音量滑桿（#musVol，--p 由 11_panels 設定已調比例）和全頁捲動條（::-webkit-scrollbar；Firefox 用 scrollbar-color），CSS 在 index.html 尾端。
- 12-02 主打「貪心賭注」第一步（不動經濟數值）：第一層開場提示有撤離／深入抉擇；角色資訊結晶旁顯示 ☠＝倒下剩多少（30%）；撤離畫面寫出會失去多少、深入卡片寫倒下剩多少；結算加「📸 分享戰績」產生 1200×630 戰績卡（手機系統分享、電腦下載）。本機測試入口 window.__abyss 多了 G／floorDone／endRun。

## 12-02～12-03 版本紀錄（v2.3～v2.9）
- **v2.3 貪婪祭壇＋本週排行榜**
  - 貪婪祭壇：只在一般模式第一層，隨機放在一間普通戰鬥房（用 `seed+777` 自己的亂數，不影響這局其他隨機）。站上去 `DATA.altar.hold`（1.5 秒）接受詛咒 → 這層怪物血量 ×1.3、Boss 結晶 ×2（`DATA.altar`，05_rooms `altarOn()`、07_enemies 結晶計算、13_update 站立判定、14b 畫祭壇）。只有房主在算，客人看快照。
  - 試煉之間（12-05，朋友點子）：每層 `DATA.trial.chance`（30%）機率把一間普通戰鬥房標成 `c.trial`（05_rooms `trialPlan`，自己的亂數）。`c.tw`：1 第一波 → 2 選擇（拿 trialQuit 武器＝結束；站 `trialgo` 法陣 `hold` 秒＝接受）→ 3 困難波（`spawnWave(c, hardWave)`，必出菁英、門鎖）→ 4 三選一祝福（kind `bless`）→ 5 結束。祝福 `G.R.bless = {id, until}` 全隊共享、到下一層結束（`blessExpire` 在 enterFloor），同時只有一個；數值類在 `blessApply` 套用／還原，其餘在 06c（金身、不死鳥、吸血）、13_update（時之沙 dt、雷霆翻滾傷害）。連線同步：快照 R.bl/bu/tw、玩家 gd、地圖第 7 欄。測試 `test_trial.html`。
  - 排行榜：伺服器 `server/abyss_api.py`（`BOARD_FILE`，`op=board`／`op=name`）。只記伺服器結算後帶回 ≥1 顆的局，一般／無盡分開，每個帳號每週只留最好的一局，每週一 00:00（台灣時間）重置；暱稱 1～12 字（中英數字底線，空字串＝匿名）。沒有伺服器的版本（itch.io）不顯示排行按鈕。
- **v2.4 神器•掃帚＋收藏圖鑑**
  - 神器（紅字武器）：`data.js` weapons 的 `artifact` 旗標＋`DATA.artifacts`（price 大廳買斷、drop 每清一間普通房掉落機率）。不進商店／寶箱牌堆；買下後永久擁有，可選開場帶不帶（`meta.arts`／`meta.carry`；伺服器 `ARTIFACTS` 要同步價格）。
  - 掃帚：把敵人往遠離玩家方向擊飛、不扣血（06b `knockEnemy`），Boss 只推一點點，正在纏人的藤蔓掃不走；被擊飛的怪越飛越慢、撞牆停（07_enemies `e.kbT`）。統計 `sweeps`。圖：`python -I art/claude_src/artifact_1202.py`。
  - 收藏圖鑑：w 武器／a 神器／r 遺物／e 怪物／b 首領，這局新看到的先放 `G.R.cx`，結算時併進 `meta.codex`（網站版由伺服器存，每類上限 `CODEX_N` 防灌爆）。9 個收藏成就（achieve.js 分類「收藏圖鑑」，現在共 70 個成就）。
- **v2.7 修遊玩紀錄洪水＋結算補送**
  - 14d：幽幽之境（floor 4）以前每一格畫面都送一次 floor 事件，手機網路會被塞爆；改成只在層數變化時送。
  - 01_save：結算送出前先存 localStorage `abyss_end_pending`（最多 5 筆），網路不穩重試 3 次；失敗就等下次打開遊戲（登入成功後 `endPendingFlush()`）自動補送。伺服器明確拒收（4xx、非 429）或超過 2.5 天就丟掉。起因：朋友回報死在幽幽之王，結晶沒存到。
- **v2.8 手機順暢度**
  - 14a：地板、牆、木箱、裝飾、四周暗角每間房只畫一次存成圖層（`BGC`／`bakeRoom`），之後每格只貼一張圖；房間、門鎖、木箱破損、像素圖載入、畫質、解析度任一變了才重畫。岩漿和會動的格子（`BGC.lava`／`BGC.amb`）照常即時畫。
  - 火把／玩家的光改成先畫好一張光暈圖再縮放貼上（以前每盞燈每格新建漸層）。
- **v2.9 究極簡單難度（主人 12-03）**
  - `DATA.difficulty.ultra`：怪物血量 ×0.6、傷害 ×0.5、結晶 ×0.5、沒有精英和詛咒房、開局多送 3 個遺物（`relics`）、清完戰鬥房 35% 掉遺物（`roomRelic`）。
  - 遺物改複利疊加（`DATA.stack` 在 ultra 下每個都再乘 1＋per），上限換成 `DATA.capsUltra`（暴擊／吸血 100%、範圍 ×3、分光最多 12 發、反彈 8、移速 ×2.2、追蹤 7）；超過上限的部分轉成傷害 ×1.08（`overflow`）；幸運骰滿 100% 後改加暴擊倍率（`p.critMul`，最多 ×6）；不跟著玩家強度變強（`threat()` 回 1）。
  - 模式開關 `ABYSS_MODE` 放在 DATA 外面（DATA 會被 deepFreeze），`DATA.setMode(diff)` 在 startRun／resumeRun／客人收到 start 時呼叫；`DATA.caps` 是 getter，依模式回傳 `capsBase` 或 `capsUltra`。
  - 限制：不能開無盡（大廳按鈕變淡、伺服器也強制 endless=false）、不累積成就統計（`stAdd` 直接 return）、不更新最佳紀錄、不上排行榜；收藏圖鑑照收。伺服器 `DIFF_MUL.ultra` 要跟 data.js 的 crystals 一致。
  - 第一次玩（`meta.runs` 為 0 且沒自己點過難度，localStorage `abyss_diff_picked`）自動選究極簡單。
  - 傷害數字很大時縮寫（06c `bigNum`：中文 萬／億／兆，英文 K／M／B／T）；玩家子彈超過 600 顆刪最舊的，防手機卡。- 12-04 連線卡頓優化（12_net.js＋net.js；測試 `test_mplag.html?lag=150`，要 http 開，本機回環模擬延遲 `?nettest=1&netlag=毫秒`）：
  - 房客本機預測：自己的角色按下就動（用送出去的四捨五入輸入、同一套 move／地板減速）；輸入每 0.05 秒送一次並編號 q，房主快照回傳 q 和處理了多久 qa（毫秒），房客對照自己當時的位置歷史 NET.hist 算落差，小的 0.1 秒內慢慢修、>90 直接跳。翻滾／倒地／冰凍／被纏住時改跟房主位置。
  - 補畫面：別的玩家、怪物用房主時間戳 s.ht 內插（NET.off＝最小延遲、NET.delay＝0.05＋平均多慢＋2×抖動，上限 0.3 秒），快照晚到最多照速度外推 0.1 秒。
  - 資料瘦身：快照每秒 20 份；怪物 0 值欄位不送、種類／名字／顏色／菁英只在第一次看到（ES，每 3 秒補送）；子彈顏色改色表 BC、自己人子彈最多 160 顆抽樣（敵彈全送上限 400）；飄字只送新的（t._sn／g.txN）；地圖格子只在換房或每 4.5 秒送。房主每位房客分開打包，連線還有 >48KB 沒送出去（link.busy）就跳過這次，特效／音效留到下次一起送。500 顆子彈的快照 ≈5KB（以前約 25KB 以上）。
  - test_mp.html 有 2 項是舊的斷言（房客選遺物時房主現在照常玩；存檔已簽章所以直接 JSON.parse 讀不到結晶），不是這次改壞的。

## 12-05 自動翻譯（加了中文字串之後）
- 英文：`node tools/auto_translate.js en`（補到 lang/en.js 後面）
- 日文：`node tools/auto_translate.js ja --mods`（加進 lang_work/ja 再自動跑 ja_build.js）
- 用 DeepSeek（金鑰 C:/MC_Bedrock_Server/deepseek_key.txt），每 40 條一批，名詞表 GLOSSARY.md／GLOSSARY_JA.md 一起送；{0}／HTML／換行對不上自動重翻，還是不行就列出來手動補。370 條約 30 秒。加 `--dry` 只看不寫。
- 翻完一樣跑 test_all（英文嚴格檢查）和 `node tools/i18n_check.js --ja --mods`。

- 12-05 簡體中文（zhs）：`python -I -X utf8 tools/zhs_build.py` 用 OpenCC tw2sp 把所有繁中字串轉成 lang/zhs.js（加了中文字串就重跑，跟 auto_translate 一起跑）。i18n.js：zh-CN／SG／Hans 瀏覽器自動簡體、語言按鈕 繁中→简中→English→日本語；00_setup LANG＝zhs 時查 ABYSS_ZHS；i18nAny 認得簡體房主的字（rev.zhs）。社區頁、製作說明頁還沒有簡體。


## 神器準則（主人 2026-12-05 定）

新增或修改神器（`DATA.artifacts`、weapons 裡 `artifact: true`）前，先確認符合這三項：

1. **不能直接造成傷害**（`dmg: 0`，靠位移、控場、吸怪、傳送這類效果）
2. **盡量要有趣**：要有幽默的小字（`note` 欄位，例如「送啦」「轉轉回收中！」）
3. **盡量要實用**：玩家真的會想拿來用

另外：價格 1000、掉率很低，伺服器 `server/abyss_api.py` 的 `ARTIFACTS` 要一起加。

## 12-09 系統模式（主人定的新模式；**12-09 11:26 已上正式版 v3.0**，主人說「直接上正式服，有問題再修」）
- 規則：一開始就解鎖、只能單人、一定是無盡。小怪＝終焉；每關的王 1～3 隻、血量 ×3（幽幽之王固定 1 隻、血量也 ×3）；結晶＝終焉的 4 倍（×16）；3 條命（復活升級再 +1，上限 5）；前三關的傳送門直接往下、第三關後強制進幽幽之境，**只有打倒幽幽之王後的傳送門能撤離**；倒下或放棄＝這局結晶 0、帳號結晶也歸零；打倒幽幽之王補 1 條命。
- 程式：`src/04s_sys.js`（開局關卡 `sysGate`、`sysSetup`、系統任務、`sysTick`、`sysFloorDone`、續玩扣命、結算）；數值在 `data.js` 的 `difficulty.sys`（bossHp／bossMax／lives／lifeCap／bulletCap）和 `sysMode`（任務目標、獎勵）。其他檔只有接線：04_run（startRun／enterFloor／resumeRun）、05_rooms（spawnBoss 多隻）、06c（任務受擊次數、子彈上限）、07（bossDown：每隻都掉結晶，全倒才開門）、11_panels（floorDone、endRun、難度鈕、排行榜、開局確認）、13_update、14c（合併血條、下方系統列）、01_save。
- **上線開關**：`sysOn()`（04s_sys.js 開頭）12-09 起 `return true`＝全面開放（之前只認路徑含 `rogue_sys` 或本機）。要緊急關掉：改回 `return false` 再發佈（選不到系統難度、排行榜不顯示那兩個分頁；已經開局的人伺服器照樣能結算），或直接 `node tools/rollback.mjs abyss`。連線／模組測試時選了系統難度會退回「已解鎖的最高難度」。
- 帳號結晶扣押（防關網頁躲死）：有伺服器的版本，開局前 `sysGate` 先呼叫 `/api/abyss/start`（diff=sys），伺服器把帳號結晶移到那一局的 `hold`、帳號歸 0，回傳局編號；結算時只有「info.extracted 且 floor=4 且時間夠打到第 3 層」才把 hold＋這局結晶還回去，其他一律當倒下。開新的系統局＝放棄舊的；沒打完的系統局留 30 天（`SYS_TTL`），過期不還。本機版（沒伺服器）用 `meta.sysHold` 自己記。
- 戰鬥中離開：有怪的時候寫 localStorage `abyss_sys_fight`（＝這局種子），清完拿掉；「繼續上一局」看到這個旗標就扣 1 條命，沒命了直接結算成倒下。
- 系統任務（每關一個，幽幽之境沒有）：kills／elites／rooms／bossFast／bossHits 隨機一個＋獎勵隨機（＋1 條命／寶箱／結晶／補滿），用 `種子＋層數` 固定；畫面下方那一行顯示進度。
- 排行榜：成功撤離的系統局同時進「無盡榜」和兩個新榜 `sys`（單局結晶）、`sysl`（撤離時的輪數）；伺服器 `abyss_board.json` 多兩個鍵。
- 伺服器 `server/abyss_api.py`：`DIFF_MUL.sys=16`（要跟 data.js 一致）、`SYS_TTL`、`run_cap` 的 sys 加項、start／end 的 sys 分支、`_public` 多 `sysHold`／`bestSys`。**12-09 已部署到 VPS**（備份 `/root/webmap/abyss_api.py.bak_20261209sys`；正式版用戶端不會送 diff=sys，所以對正式版沒影響）。
- 測試：`node tools/run_pages.js sys`（test_sys.html，本機規則全跑一遍）、`python -I -X utf8 tests/sys_server_test.py`（伺服器邏輯，暫存資料）、整條流程 `python -I -X utf8 tests/sys_dev_server.py 8769` 再開 `http://127.0.0.1:8769/index.html?api=1`（測完要關）。
- **結晶上限（12-09 主人：系統模式不要每局 10 億上限，因為輸了會歸零）**：`endRun` 裡系統局用 `crystalCap.hold`（帳號持有上限 9000 兆）而不是 `crystalCap.run`；伺服器 end 對系統局用 `HOLD_MAX` 取代 `RUN_MAX`，但依層數算的防作弊上限 `run_cap` 照套。`sys`／`sysl` 兩個榜和無盡榜都記系統局的完整數字（主人 12-09：無盡榜也要顯示完整數字）。其他模式照舊每局 10 億。
- 測試網址和正式版是同一個網域，**「繼續上一局」的存檔和帳號是共用的**：系統模式的局要在測試網址繼續，不要拿去正式版接著玩。
- 更新測試網址：改完 → build → test_all → 把 game.js／data.js／index.html（所有 `?v=` 一起換）／lang/*.js 傳到 VPS `/root/wujie-site/rogue_sys/`。改動前的原始檔備份在 `_backup_before_sysmode_20261209\`。
- 12-10 大廳文字框改成像素風橫橢圓牌子（主人要求）：`17_hub.js` 的 `ovalPlate()`（一格 2px 硬邊、銅框＋深色底，`OV_N` 調橢圓方度）；NPC 名牌 `sign()`（代表色只留在第一行字和兩端寶石）、提示泡泡 `bubble()`（亮色版）、難度石碑下的字都用它。牌子高度 `SIGN_H`，泡泡位置跟著它算。12-10 10:42 主人看圖後說上線 → 正式版 v3.2；改前備份 `_src_backups\20261210_ovalsign\`。

## 12-10 音樂來源：遊戲配樂／我的音樂／外部 App（主人要讓玩家聽自己的音樂；**12-10 18:31 主人回「上線」→ 正式版 v3.3**；測試網址 /intro/rogue_music/ 還留著）
- 暫停選單「🎵 音樂來源」按鈕三選一（localStorage `abyss_music_src`：game／mine／ext，預設 game）。程式在 `src/02_audio.js` 後半（`MY`、`myTick`、`myAdd`、`setMusicSrc`…），介面在 `11_panels.js`（bMusSrc 那段）＋index.html `#musMine`。
- **我的音樂**：玩家選自己裝置裡的音樂檔（可多選，最多 50 首，照順序輪播），只在瀏覽器裡播、不上傳；存進瀏覽器的 IndexedDB `abyss_mymusic`（總共超過 300MB 就不存，這次照播、下次要重選）。大廳也會播（不像遊戲配樂只在關卡裡）。播不了的檔自動跳下一首，全部播不了就停下來顯示提示。
- **外部 App**：遊戲完全不播音樂、只留音效；iPhone 上把 `navigator.audioSession.type` 設成 `ambient`（Safari 16.4 起才有），讓音效可以跟別的 App 的音樂混在一起。**iPhone 實機還沒驗證**（主人只有安卓手機；12-10 主人用安卓驗證過「我的音樂」選檔可以用）。
- 連線不同步音樂（各聽各的）。切換來源會記一筆遊玩紀錄 click `mus_game`／`mus_mine`／`mus_ext`。
- 不接 YouTube／Spotify：Spotify 開發者條款禁止用在遊戲；YouTube 嵌入播放器至少 200×200 且不能藏起來只留聲音。
- 改前備份 `_src_backups\20261210_mymusic\`；截圖 `_shots\mymusic_pause_20261210.png`。- **12-10 晚主人：音樂介面要在大廳的「操作設定」裡就能改，不用進關卡**（**12-10 18:58 主人回「上線」→ 正式版 v3.4**；測試網址 /intro/rogue_music/ 還留著）：聲音設定（音效開關、音樂開關、音量、音樂來源、我的音樂）改成由 `11_panels.js` 的 `musUI(host)` 用程式產生，放進每個 `.musBox`——暫停選單一份（`#pause > .musBox` 用 `display: contents`，外觀跟以前一樣）、大廳「☰ 更多 → 📱 操作設定」裡一份（橫向排列）；兩份共用 `musDrawAll()`，改一邊另一邊跟著變。index.html 不再有 `bMute`／`bMusic`／`musVol`／`bMusSrc` 這些 id（樣式改用 class `.musVol`、`.bMusSrc`、`.musNow`）。改前備份 `_src_backups\20261210_musiclobby\`。
- 12-10 19:50 遊玩紀錄的 open 事件多記 `ver`（index.html 裡 `game.js?v=` 後面那串發佈時間，itch 版沒有就是空字串）：玩家說「沒看到新功能」時，到 VPS `/root/webmap/analytics/<日期>.jsonl` 找他那台裝置的 open 就知道拿到哪一版（程式 `src\14d_analytics.js`；版本號仍是 v3.4，沒另外發 GitHub）。
- 12-10 23:50「選音樂檔」拿到外面（朋友說找不到自訂音樂；主人「照你說的改」）：按鈕（`.musPick`，資料夾圖示用 CSS `::before`，文字沿用原本的翻譯）不管音樂來源是什麼都看得到，排在「🎵 音樂來源」後面；選到音樂檔就自動切到「我的音樂」，音樂關著也順便打開；按下按鈕時先 `myRestore()` 把上次存的拿回來，新選的接在後面；選到的都不是音樂檔時提示亮 5 秒。「下一首／清空／目前曲目」還是只有來源＝我的音樂才出現。遊玩紀錄多一筆 click `mus_pick`。**12-10 23:53 主人回「上線」→ 正式版 v3.5**（測試網址 /intro/rogue_music/ 還留著）；改前備份 `_src_backups\20261210_muspick\`，截圖 `_shots\muspick_lobby_20261210.png`、`muspick_after_20261210.png`。本機實測：大廳操作設定和暫停選單兩邊都有、test_all 全過；真的手機選檔沒測。

- 12-11 v3.6：`credits.html`（手寫檔）GitHub 區塊下面加 `#ytaudio`「🎵 自訂音樂小工具」，連到 https://github.com/peter322930-wq/yt-audio-gui （主人的 Windows YouTube 轉音檔小工具）；點擊記 `ytaudio`（頁尾腳本）。credits.html 加了新中文字要重跑 `python -I -X utf8 tools/zhs_build.py`，`lang/zhs_page.js` 有變就改 credits.html 裡它的 `?v=`（現在 c1211y）。
- 12-11 v3.7：`credits.html` 的 `#ytaudio` 區塊補免責一句（和 YouTube 官方沒有關係、內容怎麼用使用者自己負責）；`community/rules.html` 加「內容的責任」一節（中／英／日三段都要改，簡體靠 zhs_page.js 轉；玩家上傳的內容由上傳的人負責、被盜用可從意見回饋通知移除），最後更新日改 12-11。兩頁的 `zhs_page.js?v=` 現在都是 c1211z。

- 12-11 主人：不造成傷害的神器也吃寒霜之心（冰凍）和餘燼核心（燃燒）。`06c_damage.js` artHit(e, p)（跟一般命中共用冰凍冷卻、不扣血、不觸發其他命中效果）；掛在：掃帚擊飛、傳送槍子彈打中＋怪物被傳送、違建槍子彈打中、引力干涉炮子彈打中＋怪被吸進黑洞、反重力推進器落地半徑 64（`jetpack.landR` 可調）。傳送門／黑洞記住開的人（pp）。測試網址 /intro/rogue_artfx/，**等主人說上線**；改前備份 `src\*.bak_20261211_artstatus`。

- 12-11 新手問卷（F101，系統難度＋無盡的手機玩家）：「打怪時一直點到右上角地圖、左上角資訊擋畫面，希望可以縮放」→ (1) `14c_draw_hud.js` 點小地圖的 pointerdown：手機而且小地圖在遊戲畫面裡（不是直立的 #hudTop）時，房間沒清完、還有活著的怪就不開大地圖，觸控照常給操作；(2) 操作設定加「介面大小：中／小／大」（`CTRL.hud`，`hudK()`＝0.8／1／1.15），左上資訊框（手機原本 ×1.3）和小地圖框一起縮放，中＝原本大小。測試網址 /intro/rogue_hud/（?v=202612112245），**等主人說上線**；備份 `_src_backups\20261211_hudscale\`。

- 12-11 玩家回報電腦版第一次進來不知道按鍵：電腦版也跳整頁按鍵說明（`11_panels.js` KEY_TUT／showKeyTut，鍵帽樣式 `#btnTut.keyTut`，存 localStorage `abyss_keytut`；單人暫停、按任何鍵或點一下關、關的那一下不會觸發遊戲動作）；暫停選單電腦版多「再看一次按鍵說明」(`bKeyTut`)；開局 coach 改成提示 Esc 可再看。test_bot.html 遇到 btntut 會點掉。測試網址 /intro/rogue_keytut/，**等主人說上線**；備份 `_src_backups\20261211_keytut\`。

- 12-12 程式清理（主人：把沒必要的刪了）：tsc --noUnusedLocals 找到 25 個沒用到的 import／變數／函式（autoFire、modBossPow、E_STATIC、fadeTo、px/py 等）全拿掉；沒有「匯出了卻沒人用」的函式。工作資料夾清掉 _build_backups 舊備份（留最近 20 份）、tools\_patch_* 一次性修補腳本、11～12-03 的 .bak（都丟資源回收筒）。lang 檔裡已沒用到的舊翻譯每語言約 80 條／9 KB，沒刪（效果小、ja 要連 lang_work 一起改）。改前 src 備份 `_src_backups\20261212_cleanup\`。跟電腦版按鍵說明一起放在測試網址 /intro/rogue_keytut/。
- 12-12 帳號碼預設遮住（陳小N 業配影片回報：開直播會外洩）：`11_panels.js` acctLine()，「☰ 更多」裡的帳號碼顯示成 ••••-••••-••••，按「👁 顯示」才露出、15 秒後自動遮回（大廳重畫也會遮回），翻譯 en／ja／ko 已補。測試網址 /intro/rogue_acct/（?v=202612121500），**等主人說上線**；備份 `_src_backups\20261212_acctmask\`，截圖 `_shots\acctmask_more_20261212.png`。

- 12-12 修永久升級沒生效（玩家回報系統難度開局金幣沒給）：`04_run.js` newPlayer() 那行在 12-04 加「依血量加傷」註解時，把後面的 `p.dmgMul *= 1 + 0.08 * L("dmg")`、`p.coins += 15 * L("coins")` 一起變成註解 → 從 12-04 起所有難度（不只系統）的「基礎傷害 +8%」「開局金幣 +15」都沒效。拆成兩行修好；其他永久升級（生命、開局遺物、復活、MP）檢查過有生效。用 node 實算 newPlayer：coins 3 級＝45 金幣、dmg 5 級＝×1.40。test_all 全過，測試網址 /intro/rogue_upg/（?v=202612122000），**等主人說上線**。備份 `_src_backups\20261212_upgfix\`。

- 12-12 系統模式進場說明改成遊戲內視窗、要滑到最下面才能按「確定進入」（主人要求；以前是瀏覽器內建 confirm，手機只露出前幾行就能按確定，而且內建視窗管不到捲動）：`04s_sys.js` 的 `sysGate` 拆成 `sysGate`（跳視窗）→ `sysAsk(txt, yes)`（視窗，樣式全部寫在程式裡、不靠 index.html）→ `sysGate2`（跟伺服器登記扣押、開局）。說明框高度故意比內容矮（最多內容的 62%、畫面高的 42%），任何螢幕都一定要捲；捲到底才解鎖，解鎖後捲回去也維持可按；視窗開著時鍵盤不會傳到大廳（Esc＝取消、方向鍵／空白鍵／PageDown 可捲）。說明文字沒改（翻譯沿用），新字串「↓ 往下滑到最下面，才能按確定」「確定進入」「取消」英日韓簡中已補。測試 `test_sys.html` 開頭多 11 個 ask* 檢查（測試頁要自己捲到底再按，`askOk()`）。測試網址 /intro/rogue_sysask/（?v=202612122155）；**12-12 主人回「上線」→ 正式版 v3.13**；備份 `_src_backups\20261212_sysask\`，截圖 `_shots\sysask_top_20261212.png`、`sysask_bottom_20261212.png`。

- 12-12 語言按鈕改成跳視窗（主人：輪流切太麻煩）：i18n.js 加 `ABYSS_LANGPICK()`，index.html 的 #bLang 改呼叫它；視窗列 繁體中文／简体中文／English／日本語／한국어（目前的打勾），點了才切換＋重新整理，點外面或 ✕ 關掉。各語言名稱用原文、不需要翻譯。舊的 ABYSS_NEXTLANG 留著沒刪。Chrome 實測：開視窗、選日本語切成日文、再開打勾在日本語、✕ 關閉都正常；截圖 `_shots\langpick_20261212.png`。測試網址 /intro/rogue_lang/（?v=202612122230），**等主人說上線**。備份 `_src_backups\20261212_langpick\`。

- 12-13 開場改法（主人選「載完直接進房加出口箭頭」；理由：載完沒開局掉 31 個百分點、業配創作者說不知道怎麼去下一間房）：① `11_panels.js` quickStartMaybe() 加 `AUTO_START`：全新裝置不再顯示「▶ 開始冒險」那一頁，載完（等帳號最多 4 秒）直接開第一局，數據事件 quick_auto；直式手機進場後 banner 提示橫過來；舊那頁程式留著，AUTO_START=false 回舊做法。② `14c_draw_hud.js` drawExitGuide()：前 3 局（meta.runs ≤ GUIDE_RUNS，每日挑戰除外）房間清完時，每個通往沒去過房間的門口都畫閃動箭頭，起始房間寫「往這裡出發」、其他寫「還沒去過」（只寫第一個）；老玩家照舊只有第一層起始房間在沒走出去過時有箭頭。翻譯 en／ja（手改成未探索）／ko／zhs。test_all 全過；Chrome 全新環境實測：載完直接進第一個房間（先跳電腦版按鍵說明），起始房間兩個門口都有箭頭。截圖 `_shots\autostart_*_20261213.png`。測試網址 /intro/rogue_start/（?v=202612131100），**等主人說上線**。備份 `_src_backups\20261213_autostart\`。

## 12-13 三套大關盔甲（主人規劃→開工；**測試網址 /intro/rogue_armor/（?v=202612131221），等主人說上線**）
- 資料 data.js `gear`（key 不能叫 armor，armor 已經是護盾數值）；程式 `src/04a_armor.js`（擁有／穿著、armApply 效果、掉落 armDrop、翻滾痕跡 G.atr、反傷／冰爆／熔岩加傷爆炸、像素圖示 drawArmIcon）。鉤子：04_run newPlayer(wear)、07 bossDown→armDrop、06c hurtPlayer（苔甲擋、armHurt）／damageEnemy（armDmgK）／killEnemy（armKill）、13_update（armPlayerTick、armTrailTick、清房 armRoomClear、護盾回復 armRegen、撿 armor 動畫）、12_net（hello 帶 ar、快照 ar／ms2／At）、17_hub 盔甲架 NPC（armBody、drawStand）。
- 規則：一二三大關王全倒時判定；該套一件都沒有＝必掉；之後 25%；究極簡單 2%；系統模式也會掉。每日挑戰不穿；連線各帶自己的（房客的掉落還沒做，只有房主／單人會掉）。
- 伺服器 abyss_api.py：ARMOR、op `armor`（這局還在跑或在最近 20 局 done 裡、耗時 ≥10 秒×大關、每局最多 9 件）、set 的 wear 只收擁有的；_public 多 armor／wear。check_server_sync 第 9 項比對 ARMOR。12-13 12:2x 已上傳 VPS /root/webmap/abyss_api.py（備份 .bak_20261213_armor）並 restart webmap。
- 測試：test_all 全過；Chrome 實測效果數值（反傷 3、冰爆凍 1.5 秒、半血傷害 ×1.25、擊殺爆炸約 15%、必掉／25%／究極 2.3%、每日不穿）；截圖 _shots\armor_*.png。備份 _src_backups\20261213_armor\。
- 12-13 12:30 主人改：盔甲架改成大廳的「衣櫃」（17_hub drawStand 畫木頭衣櫃，走近或打開視窗時門打開、裡面掛著穿的盔甲；名牌往上移）；衣櫃視窗多一個「盔甲外觀：顯示中／隱藏中」開關（meta.armHide，伺服器 set 收 armHide；隱藏只影響畫面，效果照樣有；連線快照隱藏時不送 ar）。測試網址 rogue_armor 已更新（?v=202612131230），伺服器同步上傳。截圖 _shots\wardrobe_*.png。

- 12-13 12:37 主人再改：衣櫃改成普通木衣櫃、兩扇木門不會打開、靠上面的牆擺（NPC 位置 530,122；名牌 y-56）。測試網址 ?v=202612131237。
- 12-13 v3.16 上正式版（publish.mjs）＋GitHub v3.16。
- 12-13 12:57 主人：大廳先放一座附魔台看看（17_hub NPC id ench、drawEnchTable，位置 272,250，點了只跳「準備中」說明；附魔功能還沒做）。測試網址 /intro/rogue_ench/（?v=202612131257），等主人看。

## 12-13 附魔台第一批（主人開工；測試網址 /intro/rogue_ench/ ?v=202612131309，等主人說上線）
- 5 種：鋒利（近戰傷害 +2%/級，06b slash 乘 P.sharp）、保護（被打中完全擋下機率 +0.2%/級，06c hurtPlayer）、快速填充（rateMul +0.3%/級）、輕盈（speed +0.15%/級）、護盾修補（原名經驗修補，主人說要改名；護盾回復速度 +0.4%/級，shieldDelay 和 13_update 回盾間隔除 P.enMend）。線性不遞減，最高 255 級。
- 價格 enCost(l)=round(1000×10000^(l/254))：第 1 級 1000、第 255 級 1000 萬，一種全滿約 2.8 億。資料 data.js ench；程式 src/04b_ench.js；介面 17_hub enchBody（+1／+10／升到買不起，按兩次才買）。
- 伺服器 abyss_api.py ENCH／_ench_cost，buy kind=ench 帶 n（買得起幾級升幾級）；meta.ench 存等級。check_server_sync 第 10 項逐級比對價格；伺服器測試 tests/ench_api_test.py。
- 每日挑戰不帶；連線房客由 hello 帶 en。伺服器 12-13 13:09 已上 VPS（備份 abyss_api.py.bak_20261213_ench）。
- 12-13 v3.17 附魔台第一批上正式版（publish.mjs）＋GitHub v3.17。

## 12-13 外部修復包（主人從 TG 傳來 Abyss-Rooms-v3.17-Claude.zip，原件在 telegram-bridge\inbox\files\2026-12-13T08-52-29-661Z\）
- 以 v3.17（262ff11）為基準的補丁。已套用：遊戲 src 16 檔＋語言檔＋index.html＋server/test_mod_api.py（備份 _src_backups\20261213_fixpatch）。重點：主迴圈掉幀時重複計時（30FPS 時遊戲快 1.5 倍）、搖桿拉出半徑反而變慢、按鈕大小在矮螢幕超出畫面、瀏覽器不能存資料時當機、配樂改成第一次觸碰才下載、大廳／提示字每幀重寫 DOM、存檔失敗不再丟掉當局、每日挑戰續玩不補附魔。
- 沒採用：tools/test_all.js、typecheck.js、browser.js、tests/browser_test.js、package.json（改成 npm 裝 Playwright／TypeScript），types/ 改動與刪 tsc_baseline。
- 注意：從 git worktree 複製出來會變 CRLF，要轉回 LF 不然 phase3/build 會報 import 格式錯。
- 測試網址 /intro/rogue_fix/（?v=202612131655）等主人說上線。

## 12-13 全面檢查修正（測試網址 /intro/rogue_audit/，等主人說上線）
- 伺服器（已直接上線，VPS 備份 abyss_api.py.bak_20261213_endcap）：一般模式結算深度最多算 4 層；之前掛機一小時謊報深度可領 10 億。測試 tests/end_cap_test.py。
- 遊戲端：多人分頭時一人倒下不再整隊結束（06c）；房主倒下時房客斷線會正常結束（12_net hostDrop）；Boss 房傳說碎片 9、10 號恢復（07 被註解吃掉）；無盡換輪橫幅 G.R 已清空錯誤（04_run）。
- 手機：選擇卡片 touch-action 改 pan-y（可以捲）；暫停畫面「繼續」排在標題下；「放棄這一局」要按兩下。
- 還沒修（待決定）：防具 30 秒買 9 件、開局登記失敗不重試、帳號找不到會開新帳號、Android 返回鍵離開遊戲、直拿大廳字太小、iPhone 瀏海、test_skins／test_shop／test_mplag 舊測試頁失敗。- 12-13 主人回報系統模式寶箱數不對：原本整間只在最後一隻王倒下時掉 1 個；改成每隻王倒下都在原地掉 1 個（倒在障礙物上改放中間、避開傳送門）。test_sys.html 加 oneChestPerBoss 檢查。

## 12-13 附魔台第二批（測試網址 /intro/rogue_ench2/，等主人說上線；伺服器已先上 VPS，備份 abyss_api.py.bak_20261213_ench2）
- 新 8 種（線性、價格同第一批）：不死剋星 smite（打 Boss +1%/級）、節肢剋星 bane（打一般怪 +1%/級）、穿刺 crit（暴擊率 +0.1%/級，跟遺物共用 50% 上限）、火焰附加 fire（點燃機率 +0.3%/級）、尖刺 thorns（被怪打中時對 120px 內敵人造成 起始武器傷害×傷害倍率×0.02/級）、多重射擊 multi（開槍多 1 發機率 +0.2%/級，只對一般槍）、迅捷潛行 swift（翻滾冷卻 -0.2%/級）、耐久 unbreak（每 50 級 +1 格護盾，滿級 +5）。
- 程式：data.js ench.list、04b_ench enchApply、06c damageEnemy（剋星、火焰）／hurtPlayer（尖刺）、06b fire（多重射擊）、17_hub enFmt（fmt int／x／neg）、server ENCH。
- 還沒做：引雷、投射物／爆炸／火焰保護、海之祝福、魚餌、忠誠（追蹤）、激流等；系統／終焉專屬盔甲、名刀·司命、虛空閃避。- 12-13 主人：測試網址沒結晶可以試 → 04b_ench ENT（路徑含 rogue_ench／rogue_pfx 或本機才有）：附魔台多「測試等級」（全部 255／50、每種 0／50／100／255），不花結晶；用了的局 G.R.sandbox＝不結算。正式網址沒有入口。

## 12-13 狀態列透明度／隱藏（玩家意見 F107，測試網址 /intro/rogue_hudalpha/，等主人說上線）
- 遊戲內意見「希望能將狀態列隱藏、縮小或調整透明度」。縮小已有（介面大小）。新加：操作設定「狀態列不透明度」滑桿 20%～100%（`CTRL.hudA`，電腦手機都有，跟按鈕滑桿放一起）＋「狀態列：顯示／隱藏（受傷時短暫出現）」（`CTRL.hudHide`）。只影響左上角資訊框，不動小地圖。
- `14c_draw_hud.js` boxA()：hudBegin("box") 乘上去；手機橫向原本的「靠近就變淡」照舊相乘。隱藏模式：血量／護盾／上限有變化就亮 2.5 秒、0.5 秒淡掉。
- 備份 `_src_backups\20261213_hudalpha\`；test_all 全過；翻譯 en／ja／ko 自動補 4 條。測試網址版本 ?v=202612132250。真機畫面沒看過。- **12-13 23:1x 主人回「可以 上線」→ 正式版 v3.21**（上一版 /root/webgame_releases/abyss/202612132252）。

## 12-14 移動調順（主人：用今天逆向學到的 slither.io／agar.io 技術；測試網址 /intro/rogue_smooth/ ?v=202612141517，等主人說上線）
- 單機／房主（15_main frame）：以前「時間到才畫」限 60 格，144／165Hz 螢幕會 2 格、3 格交錯畫（13.9／20.8ms）→ 一頓一頓。改成量螢幕更新率、固定每 N 次 rAF 畫一次（144→72、165→82、120→60、90→90、60→60），間隔一樣長；dt 照實際時間，遊戲速度不變。本機 144Hz 實測：畫格間隔幾乎都是 14ms。
- 房客（12_net，學 slither.io 修正緩衝）：自己角色的預測位置有落差時，邏輯位置立刻改對，畫面落差寫進 25 格×8ms 的環形緩衝、按餘弦曲線 0.2 秒吃掉（CB／cbAdd／cbTick／meOffset，15_main 畫圖時加偏移）。以前超過 90px 直接瞬移；現在 400px 以內都滑過去。實測房主把房客推 120px：房客畫面每格最多 11px、分 7 格。
- 房客（學 slither.io lag_mult）：超過 max(0.35 秒, 2×delay+0.1) 沒收到快照，自己的移動每 8ms 乘 0.85（最低 0.2），恢復每 8ms +0.05；1.2 秒停住的舊規則照舊。
- 飄字（14a drawTexts，學 agar.io 文字快取）：同字＋顏色＋縮放只畫一次到小畫布，之後在螢幕像素整數位置 1:1 貼上；最多 300 張；字型 Cubic11 還沒載好時畫的另外標記，載好自動換。
- 備份：src\12_net.js／15_main.js／14a_draw_world.js .bak_20261214_smooth；test_all 全過；兩個分頁實測聯機正常。