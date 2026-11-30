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
| `src/09_story.js` | 支線故事〈螢火與骰子〉、成就判定 |
| `src/10_skins.js` | 造型 |
| `src/11_panels.js` | 選單面板（遺物三選一、撤離、手記、成就） |
| `src/12_net.js` | 多人：房主同步、客人端 |
| `src/13_update.js` | 每一幀的遊戲更新 |
| `src/14a_draw_world.js` | 畫面：主繪製流程、地磚、岩漿、螢火蟲、紙條 |
| `src/14b_draw_entities.js` | 畫面：NPC、道具、敵人、揮砍、玩家 |
| `src/14c_draw_hud.js` | 畫面：血量、金幣、小地圖等 HUD |
| `src/15_main.js` | 主迴圈、啟動 |
| `src/00_setup.js` 開頭的 `G` | **共用遊戲狀態**：玩家 `G.P`、這一局 `G.R`、目前房間 `G.room`、`G.state`、子彈／敵人／道具清單…（11-30 第 2 階段：別的模組要改這些狀態一律透過 G） |
| `src/_wrap.json` | 閉包頭尾＋**組裝順序**（新增模組檔要加進 `order`） |
| `index.html` | 介面（11-30 改成像素風：Cubic 11 字型、苔石磚、缺角按鈕） |

## 工具
| 指令 | 用途 |
|---|---|
| `node tools/build.js` | 把 `src/` 組成 `game.js`（舊版自動備份到 `_build_backups/`） |
| `node tools/build.js --check` | 檢查 `src/` 跟 `game.js` 有沒有一致 |
| `node tools/test_all.js` | 一致性＋型別檢查＋地圖生成測試＋無頭瀏覽器機器人實玩（收集 JS 錯誤） |
| `node tools/run_pages.js [關鍵字]` | 跑所有 `test_*.html` 專項測試頁（多人、存檔、造型、手記、武器、遺物、陷阱…）。`test_api` 要伺服器 API、離線一定失敗；`test_bot_ime` 是 11-29 早上的舊測試（沒載入後來加的 lore/achieve/skins/net），已過時 |
| `node tools/typecheck.js` | TypeScript 型別檢查；16 個已知誤報記在 `types/tsc_baseline.json`，只有新問題會失敗 |
| `node tools/split_module.js` | 把模組在某個函式前切開，自動重算 import／export（用法見檔頭） |
| `node tools/phase3_modules.js --write --regen` | 新增／搬動函式後重算所有模組的 import／export |

## 上線
把改過的檔上傳到你的網站主機，記得改 `index.html` 裡 `game.js?v=` 的版本號讓手機重新抓。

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
