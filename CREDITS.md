# 深淵房間 Abyss Rooms — 製作說明與授權

作者 GitHub：https://github.com/peter322930-wq　原始碼（MIT）：https://github.com/peter322930-wq/abyss-rooms

「月影苔庭」由 AI 協助製作。四座庭院底圖和應用程式圖示採用圖像生成，角色、怪物、物件與特效使用程式逐幀繪製。下列授權紀錄也包含舊版本使用的素材。

全部程式碼、數值、名稱、畫面都是原創（2026-11-29，無界伺服器）。下列專案只參考了「做法」，沒有複製任何程式碼或美術：

- **abyssal-walker** by EeroLai（MIT License, Copyright (c) 2026 EeroLai）— https://github.com/EeroLai/abyssal-walker
  - 參考：資料驅動的表格設計（武器／敵人／菁英詞條：權重、最低樓層、互斥、數值修正）、「打完 Boss 選擇撤離或繼續深入」的風險抉擇、深入修飾詞、存檔延遲寫入。
- **witchblast** by Cirrus-Minor（GPL-3.0）— https://github.com/Cirrus-Minor/witchblast
  - 只參考玩法機制（沒有使用程式碼）：房間格子地城、死巷房指定為 Boss／寶物／商店、條件不合整層重生、清完房間才開門。
- **Shattered Pixel Dungeon** by 00-Evan（GPL-3.0）— https://github.com/00-Evan/shattered-pixel-dungeon
  - 只參考機制：牌堆式掉落機率（抽中遞減、抽完重置）。

- 11-29 新增的 7 把武器（光劍、烈焰噴槍、轟鳴加特林、鷹眼狙擊槍、雷霆法杖、彈彈球槍、寒冰法杖）參考的是《元氣騎士》這類射擊肉鴿常見的**武器類型**（近戰斬子彈、噴火、加速射擊、狙擊、連鎖閃電、反彈、冰凍）。名稱、數值、外觀和程式都是自己做的，沒有使用該遊戲的素材。

- **PeerJS**（MIT License, Copyright (c) 2015 Michelle Bu and Eric Zhang）— https://github.com/peers/peerjs
  - 11-29 多人連線用它做房間代碼配對和 WebRTC 點對點連線；檔案原封不動放在 `vendor/peerjs.min.js`，授權全文 `vendor/PEERJS_LICENSE.txt`。配對用的是 PeerJS 官方免費公開伺服器（0.peerjs.com），遊戲資料走玩家之間的直連。
- **pixelfx** by Patch（MIT License）— https://github.com/patch-gg/pixelfx ；其中部分特效改自 Hugo Duprez 的 Sprite Fusion VFX（MIT License, Copyright (c) 2026 Hugo Duprez）— https://www.spritefusion.com/pixel-art-vfx
  - 12-07 起正式版使用：用它的工具把 3 個特效（crit-hit 暴擊星芒、plasma-explosion 改火焰色的爆炸火球、collect-burst 改金色的撿東西光圈）烘成圖放在 `art/claude/pfx/`，播放程式是自己寫的；授權全文 `vendor/PIXELFX_LICENSE.txt`。
- **俐方體11號 Cubic 11**（SIL Open Font License 1.1，ACh-K；基於 M+ BITMAP FONTS／JF Dot M+H 12）— https://github.com/ACh-K/Cubic-11
- 11-30 介面改成像素風用的中文點陣字型；檔案原封不動放在 `vendor/Cubic_11.woff2`，授權全文 `vendor/CUBIC11_OFL.txt`。
- **Galmuri11**（SIL Open Font License 1.1，Lee Minseo／quiple）— https://github.com/quiple/galmuri
- 12-06 韓文介面用的點陣字型；檔案原封不動放在 `vendor/Galmuri11.woff2`，授權全文 `vendor/Galmuri_OFL.txt`。
- 11-29 支線故事〈螢火與骰子〉（冒險者手記、營地的小禾與鄰居）：原創故事；和無界伺服器 Minecraft 福爾圖娜居民的版本是同一個故事。
