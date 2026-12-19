// 改完程式跑這一個就好：node tools/test_all.js
// 1. src/ 跟 game.js 一致（有改 src/ 但忘了 build 會擋下來）
// 2. 地圖生成測試 tests/gen_test.js
// 3. 無頭 Chromium 開 test_bot.html：無敵機器人實際玩約 3 分鐘（虛擬時間），收集所有 JS 錯誤
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const R = path.join(__dirname, '..')
let fail = 0
const step = (name, fn) => { process.stdout.write(`▶ ${name} … `); try { const r = fn(); console.log(r || '通過'); } catch (e) { fail++; console.log('失敗\n' + String(e.stdout || e.message).slice(0, 1500)) } }

step('src/ 與 game.js 一致', () => { execFileSync(process.execPath, [path.join(R, 'tools', 'build.js'), '--check'], { cwd: R, stdio: 'pipe' }) })
step('戰鬥、操控、連線、繪製及進度回歸', () => {
  for (const file of ['room_regression_test.js', 'spawn_placement_test.cjs', 'save_retry_test.js', 'registration_test.js', 'defense_test.js',
    'combat_regression_test.js', 'controls_regression_test.js', 'network_regression_test.js', 'abc_network_test.cjs', 'progress_regression_test.js', 'd_decisions.cjs', 'render_cache_test.js']) {
    execFileSync(process.execPath, [path.join(R, 'tests', file)], { cwd: R, stdio: 'inherit' })
  }
})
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
step('關卡節奏、詛咒房標記與清房對照', () => {
  execFileSync(process.execPath, [path.join(R, 'tests', 'spawn_placement_test.cjs'), '--tempo'], {cwd:R, stdio:'pipe', timeout:60000})
  execFileSync(process.execPath, [path.join(R, 'tests', 'd_tempo_browser.cjs')], {cwd:R, stdio:'inherit', timeout:90000})
})
step('瀏覽器介面與多指操作', () => {
  execFileSync(process.execPath, [path.join(R, 'tests', 'browser_test.js')], { cwd: R, stdio: 'inherit', timeout: 180000 })
  execFileSync(process.execPath, [path.join(R, 'tests', 'moon_test.js')], { cwd: R, stdio: 'inherit', timeout: 90000 })
  execFileSync(process.execPath, [path.join(R, 'tests', 'moon_rooms_test.js')], { cwd: R, stdio: 'inherit', timeout: 90000 })
  execFileSync(process.execPath, [path.join(R, 'tests', 'moon_hub_test.js')], { cwd: R, stdio: 'inherit', timeout: 90000 })
  execFileSync(process.execPath, [path.join(R, 'tests', 'abc_layers.cjs')], { cwd: R, stdio: 'inherit', timeout: 90000 })
})
step('機器人實玩（無頭瀏覽器）', () => {
  execFileSync(process.execPath, [path.join(R, 'tools', 'run_pages.js'), 'test_bot.html'], { cwd: R, stdio: 'inherit', timeout: 360000 })
})
console.log(fail ? `✗ ${fail} 項失敗` : '✓ 全部通過')
process.exit(fail ? 1 : 0)
