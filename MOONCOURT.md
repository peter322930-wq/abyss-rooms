# 深淵房間 · 月影苔庭 v3.33

[進入遊戲](https://abyss.wujiegames.com/) · [本機試玩](PLAY-LOCAL.md) · [開發說明](DEV.md)

這個版本對應正式站前端 `202612181946`。它整合了 v3.32 的遊戲內容與月影苔庭改版，包含第五層失序世界、四房大廳、田園、料理、金穗麵包自動攻擊及遺物組合技。公開倉庫的 `server/` 沿用 v3.23，與正式服後端版本有別。本機試玩使用瀏覽器存檔。

## 試玩

完整解壓縮後雙擊 Play-Abyss.cmd，需要 Node.js 18 以上。瀏覽器本機版與正式服的帳號進度分開。大廳或戰鬥暫停時，打開操作設定就能調整泛光、強度、畫質、粒子、動態光影、減少閃光及敵彈對比。

泛光預設自動，可自行選開或關。選關或將強度設成 0，繪製時會跳過泛光。選效能畫質時，自動泛光也會關閉。畫面上仍有燈籠、月色與攻擊提示本身的顏色。低階手機建議從效能、泛光關、低粒子開始。設定只儲存在目前瀏覽器。

## 畫面與操作

- 重繪大廳、玩家、生物、首領與裝備共 176 組素材、408 幀，其中 74 組是大廳素材。第五層的空間撕裂只影響背景。
- 新圖鑑提示每次列出最多兩個名稱。劇情與成就優先顯示，暫停時保留後續提示。房客只會看到自己的收錄通知。
- 修正失序世界跨越邊界時的多人位置預測。離線啟動器不再請求站上的社群服務。

## 素材與測試

以 src/ 為準，建置流程見 DEV.md。更改模組依賴後先跑 `node tools/phase3_modules.js --write --regen`，再跑 `node tools/build.js`。遊戲不需要即時生成圖片。

- 靜態庭院存放於 art/moon/。每次按需載入一張，快取保留兩個主題。碰撞、門鎖、危險區、子彈、道具、角色與 UI 均由程式繪製。
- 動畫與圖示的重建入口在 art/claude_src/，使用 Node 執行 moon_player.js、moon_monsters.cjs、moon_loot.cjs、moon_world.cjs、moon_hub.cjs 和 moon_hud.cjs。要修改圖格大小或幀數，記得同步修改 art/claude/manifest.json。最後用 `python -I tools/build_atlas.py` 重建圖集，需要 Pillow。
- 執行 `node tools/test_all.js`，再執行 `node tools/run_pages.js`。執行 `node tests/moon_rooms_test.js ../rooms` 可用固定角色位置和測試彈幕比較五層與泛光開關。執行 `node tests/moon_hub_test.js ../hub` 會重跑大廳、田園、工坊、料理與成就廳的瀏覽器測試。兩者都使用測試檔案與本機資料。
- 執行 `node tests/codex_notices_test.js` 檢查圖鑑通知與手機版面。執行 `node tools/bench_moon.js` 比較泛光及低效能設定。若有舊版前端目錄，可另執行 `node tests/save_compat.cjs <舊版前端目錄>` 測試進度往返。
