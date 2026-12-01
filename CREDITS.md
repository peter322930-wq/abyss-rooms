# 深淵房間 Abyss Rooms — 製作說明與授權

作者 GitHub：https://github.com/peter322930-wq　原始碼（MIT）：https://github.com/peter322930-wq/abyss-rooms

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
- **俐方體11號 Cubic 11**（SIL Open Font License 1.1，ACh-K；基於 M+ BITMAP FONTS／JF Dot M+H 12）— https://github.com/ACh-K/Cubic-11
- 11-30 介面改成像素風用的中文點陣字型；檔案原封不動放在 `vendor/Cubic_11.woff2`，授權全文 `vendor/CUBIC11_OFL.txt`。
- 11-29 支線故事〈螢火與骰子〉（冒險者手記、營地的小禾與鄰居）：原創故事；和無界伺服器 Minecraft 福爾圖娜居民的版本是同一個故事。

## Music / 音樂（`music/`，全部來自 OpenGameArt.org，只轉檔與調整音量）

| 用在 | 曲名 | 作者 | 授權 | 來源 |
|---|---|---|---|---|
| 第一關 苔石地窖 | Psycho Furs - Underground Theme | Spring Spring | CC0 | https://opengameart.org/content/psycho-furs-underground-theme |
| 第二關 冰晶礦坑 | Crystal Cave (song18) | cynicmusic（The Cynic Project / pixelsphere.org） | CC0 | https://opengameart.org/content/crystal-cave-song18 |
| 第三關 熔岩神殿 | Fire Level | Spring Spring | CC0 | https://opengameart.org/content/fire-level |
| 苔石巨像 | Boss Battle Music | SubspaceAudio | CC0 | https://opengameart.org/content/boss-battle-music |
| 冰霜女王 | Battle in the winter | jobromedia | CC-BY 3.0 | https://opengameart.org/content/battle-in-the-winter |
| 熔岩魔神 | The Demon King | congusbongus | CC-BY 4.0 | https://opengameart.org/content/the-demon-king |
| 幽幽之王 | WTF! Ghost! | Alexandr Zhelanov | CC-BY 3.0 | https://opengameart.org/content/wtf-ghost |

各曲原始頁面連結見 `credits.html`。CC-BY 曲目再散布時請保留以上署名。

## Pixel icons / 像素圖示

`art/claude/icons/` 由 `art/claude_src/icons_1201.py` 產生（原創，MIT，同本專案）。