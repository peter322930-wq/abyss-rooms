// 改完程式跑這一個就好：node tools/test_all.js
// 1. src/ 跟 game.js 一致（有改 src/ 但忘了 build 會擋下來）
// 2. 地圖生成測試 tests/gen_test.js
// 3. 無頭 Edge 開 test_bot.html：無敵機器人實際玩約 3 分鐘（虛擬時間），收集所有 JS 錯誤
const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
let fail = 0
const step = (name, fn) => { process.stdout.write(`▶ ${name} … `); try { const r = fn(); console.log(r || '通過'); } catch (e) { fail++; console.log('失敗\n' + String(e.stdout || e.message).slice(0, 1500)) } }

step('src/ 與 game.js 一致', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'build.js'), '--check'], { cwd: R, stdio: 'pipe' }) })
step('資料表檢查（data.js）', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'check_data.js')], { cwd: R, stdio: 'pipe' }); execFileSync(process.execPath, [path.join(R, 'tests', 'check_data_test.js')], { cwd: R, stdio: 'pipe' }) })
// 12-01 中英切換：程式裡新加的中文沒翻成英文就失敗（node tools/i18n_check.js 看哪些沒翻）
step('前後端數值一致（data.js／skins.js ↔ server/abyss_api.py）', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'check_server_sync.js')], { cwd: R, stdio: 'pipe' }) })   // 12-11
step('英文翻譯（lang/en.js，有漏翻就失敗）', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'i18n_check.js'), '--strict'], { cwd: R, stdio: 'pipe' }) })
step('型別檢查（TypeScript）', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'typecheck.js')], { cwd: R, stdio: 'pipe' }) })
step('積木模組直譯器（tests/mod_runtime_test.js）', () => { execFileSync(process.execPath, [path.join(R, 'tests', 'mod_runtime_test.js')], { cwd: R, stdio: 'pipe' }); execFileSync('python', ['-I', '-X', 'utf8', path.join(R, 'server', 'test_mod_api.py')], { cwd: R, stdio: 'pipe' }) })
// 12-04 載入加速：美術改了但忘了重拼 atlas → 擋下來（舊 atlas 會讓玩家看到舊圖）
step('美術 atlas 是最新的（art/claude/atlas.json）', () => {
  const A = path.join(R, 'art', 'claude'), crypto = require('crypto')
  const man = JSON.parse(fs.readFileSync(path.join(A, 'manifest.json'), 'utf8')), at = JSON.parse(fs.readFileSync(path.join(A, 'atlas.json'), 'utf8'))
  const bad = Object.keys(man).filter((p) => fs.existsSync(path.join(A, p)) && (!at.map[p] || at.map[p][5] !== crypto.createHash('sha1').update(fs.readFileSync(path.join(A, p))).digest('hex').slice(0, 12)))
  if (bad.length) throw new Error(`有 ${bad.length} 張圖改過或新增但沒拼進 atlas（例：${bad.slice(0, 3).join('、')}）→ 跑 python -I tools/build_atlas.py`)
})
step('地圖生成測試', () => { execFileSync(process.execPath, [path.join(R, 'tests', 'gen_test.js')], { cwd: R, stdio: 'pipe', timeout: 300000 }) })
step('機器人實玩（無頭瀏覽器）', () => {
  const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p))
  if (!edge) return '略過（找不到 Edge）'
  const url = 'file:///' + path.join(R, 'test_bot.html').replace(/\\/g, '/')
  const r = spawnSync(edge, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=200000', '--dump-dom', url], { encoding: 'utf8', timeout: 400000, maxBuffer: 64 << 20 })
  const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '')
  if (!m || m[1].trim() === 'running') throw new Error('沒有拿到測試結果（瀏覽器可能提早結束）')
  const j = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
  if (j.nErrors) throw new Error(`遊戲裡出現 ${j.nErrors} 個錯誤：\n` + j.errors.join('\n'))
  return `通過（清了 ${j.rooms} 間房、擊殺 ${j.kills}、Boss ${j.boss}、${j.frames} 個檢查點，0 個錯誤）`
})
console.log(fail ? `✗ ${fail} 項失敗` : '✓ 全部通過')
process.exit(fail ? 1 : 0)
