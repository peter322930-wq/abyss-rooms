# Abyss Rooms 深淵房間

[![Play in browser](https://img.shields.io/badge/▶_Play-abyss.wujiegames.com-6a5acd)](https://abyss.wujiegames.com)
[![itch.io](https://img.shields.io/badge/itch.io-abyss--rooms-fa5c5c?logo=itch.io&logoColor=white)](https://peter322930-wc.itch.io/abyss-rooms)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Release](https://img.shields.io/github/v/release/peter322930-wq/abyss-rooms)](https://github.com/peter322930-wq/abyss-rooms/releases)

![Abyss Rooms](docs/cover.png)

A free top-down roguelike shooter that runs in the browser — on PC and on your phone. Clear a room to open the doors, grab weapons and relics, beat the boss at the bottom of each floor, then decide: **extract with your crystals, or risk them and go deeper.**

一款免費的網頁版俯視射擊肉鴿，電腦和手機都能玩。清完房間才開門，撿武器、選遺物，打倒每層的守護者後要決定：**帶著結晶撤離，還是賭一把繼續往下。**

- **Play / 線上試玩：** [abyss.wujiegames.com](https://abyss.wujiegames.com)
- **itch.io：** [peter322930-wc.itch.io/abyss-rooms](https://peter322930-wc.itch.io/abyss-rooms)

| | |
|---|---|
| ![Floor 1 – Mossy Cellar](docs/claude_scene1.png) | ![Floor 3 – Lava Temple](docs/claude_scene3.png) |

## Features

- **17 weapons, 23 relics** (pick one of three), 21 enemy types, 4 three-phase bosses (one is hidden)
- **Extract or go deeper** after every boss — going deeper raises the crystal multiplier, but you keep only 30% if you die
- **Altar of Greed** on floor 1 — take the curse for tougher enemies and double boss crystals
- **Artifacts** (red-named weapons): the Artifact • Broom sends enemies flying but deals no damage - a very rare drop, or buy it for 1000 crystals and bring it into every run
- **Collection showcase**: every weapon, artifact and relic you've held and every monster and boss you've met, with pictures and descriptions
- **Weekly leaderboard** for the most crystals brought back in one run (normal and endless, optional nickname; website version only)
- **Normal run** (3 floors) and **Endless mode** (the dungeon loops and keeps getting harder)
- **4 difficulties** — Normal, Hard, Hell and Doom (enemies teleport, and getting hit teleports *you*) — plus **Mana mode**, where every shot costs MP
- 10 elite affixes, support monsters, cursed challenge rooms
- 4 characters with skills, permanent upgrades, 61 achievements, 10 skins
- **Online co-op for up to 4 players** with a room code (PeerJS, peer-to-peer)
- Touch controls built for phones, keyboard and mouse on PC
- English and Traditional Chinese (auto-detected, switchable in the lobby)

## Controls

| | PC | Phone |
|---|---|---|
| Move | WASD / arrow keys | Drag on the left half |
| Shoot | Hold mouse (aim with mouse) | Hold **Fire** (auto-aims the nearest enemy) |
| Roll | Space | **Roll** button |
| Skill | R | **Skill** button |
| Switch weapon / interact | Q / E | **Swap** / **Use** buttons |
| Pause | Esc | ❚❚ button |

## Run it locally

No install needed — serve the folder with any static web server:

```
python -m http.server 8000
```

Then open <http://localhost:8000/>. Locally, progress is saved in the browser.

On the official site, crystals, upgrades and characters are stored on a small progress server (`server/abyss_api.py`, Python standard library only). The server applies its own price list and caps the crystals per run, so editing values in the browser console is not kept. To test it locally: `python server/dev_server.py`, then open <http://127.0.0.1:8765/?api=1>.

## Development

- Source code lives in `src/` (21 modules). `game.js` is **generated** — edit `src/`, then run `node tools/build.js`.
- `node tools/test_all.js` runs every check before a release:
  - `src/` and `game.js` in sync
  - data-table checks (typos, broken references)
  - English translation check (missing strings, placeholders, HTML tags)
  - TypeScript type check
  - map generator test (6,000 floors)
  - a headless browser bot that actually plays the game and fails on any JS error
- All pixel art is drawn by code: `pip install pillow`, then `python art/claude_src/gen.py`.

| Path | What it is |
|---|---|
| `index.html` | Page, menus and styles |
| `src/` | Game source (input, rooms, weapons, damage, enemy AI, bosses, co-op, rendering…) |
| `data.js` | Data tables: weapons, enemies, bosses, relics, floors, difficulties |
| `gen.js` | Dungeon generator |
| `net.js` | Online co-op (room codes, host sync) |
| `lang/en.js` | English translation (key = Chinese source text) |
| `server/` | Progress server, local dev server and tests |
| `tools/` | Build, tests, data checks, translation check |
| `art/` | Pixel art and the code that generates it |
| `vendor/` | PeerJS (MIT, unmodified) |
| `DEV.md` | Development notes and change log (Chinese) |

## How it was made

Abyss Rooms is made by a solo hobby developer from Taiwan, with heavy help from an AI coding assistant (Claude). The game design, testing direction and feedback come from people; the code, the code-drawn pixel art and the English translation were produced with AI and checked by the automated tests above. Music is human-made, from OpenGameArt (CC0 / CC-BY), credited in `CREDITS.md` and in-game.

## Contributing

Bug reports and feedback are welcome — open an issue, or use the feedback button in the game's credits page. Pull requests are welcome too; please run `node tools/test_all.js` and include the result.

## License

MIT — see [`LICENSE`](LICENSE). Design references (ideas only, no copied code) and music credits are listed in [`CREDITS.md`](CREDITS.md).

## Support

If you enjoy the game, you can buy me a coffee: [ko-fi.com/peter322930](https://ko-fi.com/peter322930)

---

## 中文說明

**深淵房間**是「無界伺服器」做的原創網頁遊戲，純 HTML5 Canvas＋原生 JavaScript。

- **玩法**：房間制地城，清完房間才開門；每層有 Boss、寶箱、商店、詛咒挑戰房。打完 Boss 選擇撤離（帶走結晶）或繼續深入（倍率提高，但死了只留 30%）。第 1 層有「貪婪祭壇」：接受詛咒，這層怪物變強、Boss 結晶 ×2。新增紅字「神器」：神器•掃帚可以把敵人肘飛但不造成傷害，極低機率掉落，或用 1000 結晶買下每局開場帶著。大廳「📚 收藏圖鑑」展示拿過的武器、神器、遺物和遇過的怪物、首領（有圖和說明）。網站版有「本週排行」：單局帶回最多結晶（一般／無盡分開，可取暱稱）。結晶可以買永久升級和角色。
- **內容**：17 把武器、23 種遺物、21 種怪物、4 隻 Boss（含隱藏關）、3 大關＋1 個隱藏關、10 種菁英詞條、3 種支援怪、4 個角色、61 個成就、10 種造型、6 種永久升級。
- **模式與難度**：一般模式（3 層通關）、無盡模式；普通／困難／地獄／終焉（5 紅寶石解鎖），另有藍量模式（每次攻擊扣 MP）。
- **多人連線**：輸入房間代碼，最多 4 人合作。
- **操作**：電腦用 WASD 移動、滑鼠瞄準按住射擊、空白鍵翻滾、R 技能、Q 換槍、E 互動、Esc 暫停；手機左半邊拖曳移動、按住「射擊」自動瞄準。
- **語言**：繁體中文、英文，依瀏覽器自動選，大廳可以切換。
- **開發**：改 `src/` → `node tools/build.js` → `node tools/test_all.js`；開發紀錄在 `DEV.md`。
- **製作方式**：由台灣的個人開發者主導設計和測試，程式、用程式畫的像素美術和英文翻譯是用 AI（Claude）協助完成；音樂是 OpenGameArt 上真人創作的免費授權曲。
