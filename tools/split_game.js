// 一次性：把 game.js 依區段拆成 src/ 底下的模組檔（只做一次；之後改 src/，用 tools/build.js 組回 game.js）。
// game.js 整個包在一個閉包 (() => { "use strict"; ... })() 裡（11-29 防主控台作弊），所以 src/ 檔案是「閉包內部」的內容，
// 由 build.js 統一包回去。拆完會自動驗證：組回來必須跟原本 game.js 一個位元組都不差。
// 用法：node tools/split_game.js --write
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
const SRC = fs.readFileSync(path.join(R, 'game.js'), 'utf8')
const lines = SRC.split('\n')
const HEAD = 3 // 第 1～3 行：註解、"(() => {"、"use strict"
const TAIL_LINE = lines.findIndex(l => l.startsWith('})();')) // 閉包結尾那一行（0 起）
if (lines[1] !== '(() => {' || !lines[2].startsWith('"use strict"') || TAIL_LINE < 0) { console.log('檔案開頭／結尾跟預期不同，停止'); process.exit(1) }

// [檔名, 起始行(1 起)]：照 game.js 原本的區段標題切
const PARTS = [
  ['00_setup.js', 4], ['01_save.js', 50], ['02_audio.js', 128], ['03_input.js', 142], ['04_run.js', 184],
  ['05_rooms.js', 282], ['06_combat.js', 379], ['07_enemies.js', 635], ['08_player.js', 762], ['09_story.js', 879],
  ['10_skins.js', 1003], ['11_panels.js', 1064], ['12_net.js', 1207], ['13_update.js', 1385], ['14_draw.js', 1542], ['15_main.js', 1852]
]
if (!process.argv.includes('--write')) { console.log('加 --write 才會寫檔'); process.exit(0) }
const dir = path.join(R, 'src'); fs.mkdirSync(dir, { recursive: true })
for (let i = 0; i < PARTS.length; i++) {
  const a = PARTS[i][1] - 1; const b = i + 1 < PARTS.length ? PARTS[i + 1][1] - 1 : TAIL_LINE
  fs.writeFileSync(path.join(dir, PARTS[i][0]), lines.slice(a, b).join('\n') + '\n')
}
fs.writeFileSync(path.join(dir, '_wrap.json'), JSON.stringify({
  head: lines.slice(0, HEAD).join('\n') + '\n', tail: lines.slice(TAIL_LINE).join('\n'), order: PARTS.map(p => p[0])
}, null, 1))
console.log(`寫出 src/ ${PARTS.length} 個模組檔＋_wrap.json`)
