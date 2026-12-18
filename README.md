# Abyss Rooms 深淵房間

[![Play in browser](https://img.shields.io/badge/▶_Play-abyss.wujiegames.com-6a5acd)](https://abyss.wujiegames.com)
[![itch.io](https://img.shields.io/badge/itch.io-abyss--rooms-fa5c5c?logo=itch.io&logoColor=white)](https://peter322930-wc.itch.io/abyss-rooms)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Release](https://img.shields.io/github/v/release/peter322930-wq/abyss-rooms)](https://github.com/peter322930-wq/abyss-rooms/releases)

[![深淵房間・月影苔庭，點擊開始遊戲](art/share.jpg)](https://abyss.wujiegames.com/?s=github)

**[v3.33 月影苔庭](MOONCOURT.md)**　[本機試玩](PLAY-LOCAL.md) · [中文說明](#中文說明) · [更新紀錄](https://github.com/peter322930-wq/abyss-rooms/releases/tag/v3.33)

A free top-down roguelike shooter you can play in the browser, on PC or on your phone.

Play it here: [abyss.wujiegames.com](https://abyss.wujiegames.com) (also on [itch.io](https://peter322930-wc.itch.io/abyss-rooms))

## Why I made this

I'm a university student studying applied foreign languages, and I can't write code.
I used to really love Soul Knight. The game has changed a lot since then, and I don't enjoy what it is now, but I still love how it used to play.
So I wanted to make a roguelike that's actually fun for me today, and that works on both PC and phone.

I design the game, play it, and decide what goes in. The whole thing is vibe coded (with Claude), more on that [below](#how-it-was-made).

> 我是一個應用外語系在讀的大學生，本人不會寫程式。
> 以前我很喜歡元氣騎士這款遊戲，但這款遊戲變了很多，導致我不太喜歡它現在的樣子，但以前的玩法我真的很喜歡。
> 所以想做一款真正符合我現在會覺得好玩的肉鴿遊戲，而且是電腦和手機都能玩的。

| | |
|---|---|
| ![月影苔庭首領戰](docs/mooncourt-boss.png) | ![四房大廳](docs/mooncourt-hub.png) |

## What's in it

You clear a room to open the doors, pick up weapons and relics, and fight the boss at the end of each floor. Then you choose: take your crystals home, or keep going deeper for a bigger multiplier. If you die down there, you only keep 30%.

Explore five floors, including the Rift. Back in the four-room hub, you can grow crops and cook before your next run.

- On floor 1 there's an Altar of Greed. Stand on it and the floor gets harder, but the boss drops twice the crystals.
- Artifacts are rare red-named weapons. The first one is a broom. It knocks enemies across the room and does zero damage. You can find it, or buy it for 1000 crystals.
- A collection screen keeps everything you've picked up or run into, with pictures.
- 5 difficulties. New players start on Ultra Easy: relics multiply each other instead of adding up and the caps go way higher, so a run gets silly fast (half crystals, no Endless, no leaderboard, no achievements). The hardest one, Doom, unlocks with 5 rubies.
- Endless mode, and a Mana mode where every shot costs MP.
- Unlock characters, upgrades, achievements and skins.
- Online co-op for up to 4 people with a room code.
- A weekly leaderboard for the most crystals brought back in one run (website only). If the connection drops at the end of a run, the result is kept on your device and sent next time.
- After a run you can make a result card to share.
- Traditional Chinese, Simplified Chinese, English, Japanese and Korean.
- Turn bloom on or off, adjust its intensity, and choose particle and graphics settings.

## Controls

| | PC | Phone |
|---|---|---|
| Move | WASD / arrow keys | Drag on the left half |
| Shoot | Hold mouse (aim with mouse) | Hold Fire (auto-aims the nearest enemy) |
| Roll | Space | Roll button |
| Skill | R | Skill button |
| Switch weapon / interact | Q / E | Swap / Use buttons |
| Pause | Esc | ❚❚ button |

## Run it locally

On Windows with Node.js 18 or later, double-click `Play-Abyss.cmd`. You can also run `npm start` or serve this folder with Python.

```
python -m http.server 8000 --bind 127.0.0.1
```

For the Python server, open <http://127.0.0.1:8000/?api=0&localplay=1>. Locally, progress is saved in the browser.

On the official site, crystals, upgrades and characters are stored on a small progress server (`server/abyss_api.py`, Python standard library only). The server uses its own price list and caps the crystals per run, so editing values in the browser console doesn't stick. To test it locally: `python server/dev_server.py`, then open <http://127.0.0.1:8765/?api=1>.

## Development

- Run `npm ci` for development dependencies. Source code lives in `src/`. `game.js` is generated, so edit `src/` and then run `node tools/build.js`.
- `node tools/test_all.js` runs every check before a release:
  - `src/` and `game.js` in sync
  - data-table checks (typos, broken references)
  - English translation check (missing strings, placeholders, HTML tags)
  - TypeScript type check
  - map generator test (6,000 floors)
  - a headless browser bot that actually plays the game and fails on any JS error
- See [MOONCOURT.md](MOONCOURT.md) for the sprite generators, atlas build and browser tests.

| Path | What it is |
|---|---|
| `index.html` | Page, menus and styles |
| `src/` | Game source (input, rooms, weapons, damage, enemy AI, bosses, co-op, rendering…) |
| `data.js` | Data tables: weapons, artifacts, enemies, bosses, relics, floors, difficulties, caps |
| `gen.js` | Dungeon generator |
| `net.js` | Online co-op (room codes, host sync) |
| `lang/en.js` | English translation (key = Chinese source text) |
| `lore.js`, `achieve.js`, `skins.js` | Lore notes, achievements, skins |
| `server/` | Progress server (accounts, leaderboard, analytics), local dev server and tests |
| `tools/` | Build, tests, data checks, translation check |
| `art/` | Pixel art and the code that generates it |
| `vendor/` | PeerJS (MIT, unmodified) |
| `DEV.md` | Development notes and change log (Chinese) |

## How it was made

I'm not a programmer, this game is vibe coded. I come up with the ideas, play every build, and bring in feedback from my friends and players. Claude helped with the original code, pixel art and English translation. The Mooncourt update also used Codex. Each release goes through automated tests. The music is made by real people on OpenGameArt (CC0 / CC-BY) and credited in `CREDITS.md` and in the game.

## Feedback

Bug reports and ideas are welcome. Open an issue, or use the feedback button on the game's credits page. Pull requests are welcome too, please run `node tools/test_all.js` and include the result.

## License

MIT, see [`LICENSE`](LICENSE). Design references (ideas only, no copied code) and music credits are in [`CREDITS.md`](CREDITS.md).

## Support

If you like the game, you can buy me a coffee: [ko-fi.com/peter322930](https://ko-fi.com/peter322930)

---

## 中文說明

深淵房間是我做的免費網頁肉鴿射擊遊戲，電腦和手機都能玩，打開網頁就能玩：[abyss.wujiegames.com](https://abyss.wujiegames.com)

玩法：清完房間才會開門，撿武器、選遺物，打倒每層的 Boss 之後要選，帶著結晶回家，還是賭一把繼續往下（倍率會變高，但死了只剩 30%）。

**v3.33 月影苔庭** 更新了五層場景、角色、生物、裝備和戰鬥介面。四房大廳可種植作物、烹調料理，吃下金穗麵包後，下一局會自動攻擊。

Windows 安裝 Node.js 18 以上版本後，解壓縮原始碼並雙擊 `Play-Abyss.cmd` 即可試玩。詳見[本機說明](PLAY-LOCAL.md)。

- 第 1 層的貪婪祭壇：站上去這層會變難，但 Boss 掉的結晶變兩倍
- 紅字的「神器」：第一把是掃帚，可以把怪掃飛但完全沒傷害，可以撿到，也可以用 1000 結晶買
- 收藏圖鑑：拿過的東西、遇過的怪都會記下來，有圖有說明
- 5 種難度：第一次玩會自動選「究極簡單」，遺物效果改成互相相乘、上限放很寬，越疊越爆（結晶減半、不能開無盡、不上排行榜、不算成就）；最難的「終焉」要 5 顆紅寶石解鎖
- 無盡模式、藍量模式（每次攻擊扣 MP）
- 解鎖角色、永久升級、成就和造型
- 最多 4 人連線（房間代碼）
- 本週排行（網站版才有）；結算時網路斷掉，結晶會先存在手機上，下次打開自動補存
- 結算後可以產生戰績卡分享
- 支援繁體中文、簡體中文、英文、日文及韓文
- 暫停後可調整泛光開關、強度、畫質和粒子數量

製作方式：我不會寫程式，這款遊戲是用 vibe coding 完成的。遊戲的點子、測試和要加什麼是我決定的，也會參考朋友和玩家的意見；原版程式、像素美術和英文翻譯有 Claude 協助，月影苔庭改版也使用了 Codex。每次更新都要先通過自動測試。音樂是 OpenGameArt 上真人做的免費授權曲。

開發方式：改 `src/` → `node tools/build.js` → `node tools/test_all.js`，開發紀錄在 `DEV.md`。
