// node tools/prepare_room_lab.cjs <新資料夾>。在專案外建立只含前端與本機試玩工具的副本。
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
if (!process.argv[2]) throw Error('需要新的輸出資料夾')
const out = path.resolve(process.argv[2])
if (fs.existsSync(out) || out.startsWith(root + path.sep)) throw Error('請使用專案外尚不存在的新資料夾')
require('node:child_process').execFileSync(process.execPath, [path.join(__dirname, 'build.js'), '--check'], {cwd:root})
fs.mkdirSync(out)
const assets = ['art','icons','lang','music','tut','vendor','index.html','achieve.js','data.js','game.js','gen.js','i18n.js',
  'lore.js','manifest.webmanifest','net.js','skins.js','moon-skins.js','favicon.ico','credits.html']
for (const name of assets) fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true})
for (const name of ['trial.css','trial.js','serve.cjs','restart.cjs','重新啟動試玩.cmd']) {
  fs.copyFileSync(path.join(__dirname,'room-lab',name),path.join(out,name))
}
console.log('已建立本機試玩包',out)
