// 12-05 自動翻譯：找出還沒有英文／日文的字串，用 DeepSeek 批次翻譯，檢查格式後寫回翻譯檔。
//   （借 lingo.dev／jta 的做法自己寫：只翻缺的、名詞表一起送、{0}／HTML／換行對不上就重翻。研究紀錄 C:\AI\Engineering_Library\projects\ai-i18n-translate）
//   node tools/auto_translate.js en            補英文 → 接在 lang/en.js 後面（Object.assign 一段）
//   node tools/auto_translate.js ja            補日文 → 加進 lang_work/ja（keys.json 接在後面＋新的 ja_N.txt）再跑 ja_build.js
//   node tools/auto_translate.js ja --mods     日文連積木模組的字串一起翻
//   加 --dry 只翻不寫（印前 15 條看看）；--limit N 最多翻 N 條
// 金鑰：C:/MC_Bedrock_Server/deepseek_key.txt（不印出來）。只送遊戲文字，不送玩家資料。
'use strict'
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process')
const R = path.join(__dirname, '..')
const LANG = process.argv[2]
if (!['en', 'ja', 'ko'].includes(LANG)) { console.log('用法：node tools/auto_translate.js en|ja|ko [--mods] [--dry] [--limit N]'); process.exit(1) }   // 12-06 加韓文 ko
const DRY = process.argv.includes('--dry'), MODS = process.argv.includes('--mods')
const LIMIT = (() => { const i = process.argv.indexOf('--limit'); return i > 0 ? +process.argv[i + 1] : Infinity })()
const KEY = fs.readFileSync('C:/MC_Bedrock_Server/deepseek_key.txt', 'utf8').trim()

// 1) 還沒翻的字串（跟 test_all 用同一套抽取規則）
const tmp = path.join(os.tmpdir(), 'abyss_missing_' + LANG + '.json')
execFileSync(process.execPath, [path.join(__dirname, 'i18n_check.js'), ...(LANG === 'ja' ? ['--ja'] : LANG === 'ko' ? ['--ko'] : []), ...(MODS ? ['--mods'] : []), '--json-out', tmp], { stdio: 'ignore' })
const missing = JSON.parse(fs.readFileSync(tmp, 'utf8'))
let todo = Object.keys(missing).slice(0, LIMIT)
console.log(`${LANG}：還沒翻 ${Object.keys(missing).length} 條，這次翻 ${todo.length} 條`)
if (!todo.length) process.exit(0)

// 2) 名詞表＋風格
const gloss = fs.readFileSync(path.join(R, LANG === 'ja' ? 'lang/GLOSSARY_JA.md' : LANG === 'ko' ? 'lang/GLOSSARY_KO.md' : 'lang/GLOSSARY.md'), 'utf8').slice(0, 6000)
const SYS = LANG === 'en'
  ? `You translate UI text of "Abyss Rooms", a small pixel-art roguelite shooter web game, from Traditional Chinese (Taiwan) to natural, concise game English.
Rules: keep every placeholder exactly ({0}, {1}, {name}...), keep HTML tags exactly, keep the same number of line breaks (\\n), keep emoji and symbols (💎 ☠ ⬡ ▶ etc.). Short, casual, clear; no marketing words. Use the glossary terms exactly.
Glossary (Chinese | English):\n${gloss}`
  : LANG === 'ko' ? `당신은 픽셀 아트 로그라이트 슈팅 웹게임 「심연의 방（Abyss Rooms）」의 UI 텍스트를 번체 중국어（대만）에서 자연스럽고 간결한 한국어로 번역합니다.
규칙: 플레이스홀더（{0}, {1}, {name} 등）는 그대로 유지. HTML 태그도 그대로. 줄바꿈（\\n） 개수를 같게. 이모지와 기호（💎 ☠ ⬡ ▶ 등）는 유지. 게임 UI답게 짧게, 버튼은 명사형, 설명문은 해요체. 한자나 중국어를 남기지 말 것. 용어집의 번역어를 반드시 사용.
용어집：\n${gloss}`
  : `あなたはピクセルアートのローグライトシューター「深淵の部屋（Abyss Rooms）」のUIテキストを、繁体字中国語（台湾）から自然で簡潔な日本語に翻訳します。
ルール：プレースホルダー（{0}, {1}, {name} など）はそのまま残す。HTMLタグもそのまま。改行（\\n）の数を同じにする。絵文字・記号（💎 ☠ ⬡ ▶ など）は残す。ゲームのUIらしく短く、です・ます調は説明文だけ、ボタンは体言止め。中国語を残さない。用語集の訳語を必ず使う。
用語集：\n${gloss}`

// 3) 檢查（跟 i18n_check／ja_build 一樣的規則）
const sig = (s, re) => (String(s).match(re) || []).sort().join('|')
const IDEO = /[\u3400-\u9fff\uf900-\ufaff]/u, KANA = /[\u3040-\u30ff]/u   // 12-05 加 u 旗標＋用編碼寫：emoji（🗺）以前會被誤判成中文
function bad(k, v) {
  if (typeof v !== 'string' || !v.trim()) return '空的'
  if (sig(k, /\{[\w]+\}/g) !== sig(v, /\{[\w]+\}/g)) return '佔位符對不上'
  if (sig(k, /<\/?[a-z][^>]*>/gi) !== sig(v, /<\/?[a-z][^>]*>/gi)) return 'HTML 標籤對不上'
  if ((k.match(/\n/g) || []).length !== (v.match(/\n/g) || []).length) return '換行數對不上'
  if (LANG === 'en' && IDEO.test(v)) return '英文裡有中文'
  if (LANG === 'ko' && IDEO.test(v)) return '韓文裡有漢字'
  if (LANG === 'ko' && IDEO.test(k) && !/[\uac00-\ud7a3]/u.test(v) && k.replace(/[^\u3400-\u9fff]/gu, '').length > 1) return '沒翻成韓文'
  if (LANG === 'ja' && v === k && k.replace(/[^㐀-鿿]/g, '').length > 5) return '沒翻（跟原文一樣）'   // 短的漢字詞日文常常一樣（第二形態！），不算
  if (LANG === 'ja' && /[們這說從會個應對裡]/.test(v) && !KANA.test(v)) return '像中文不像日文'
  return ''
}

async function call(batch) {
  const items = batch.map((k, i) => ({ id: i, zh: k, where: (missing[k] || []).slice(0, 2).join(',') }))
  const body = { model: 'deepseek-chat', temperature: 0.2, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: SYS },
      { role: 'user', content: 'Translate each "zh". Reply ONLY JSON: {"t":[{"id":0,"v":"..."}, ...]} with every id.\n' + JSON.stringify(items) }] }
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY }, body: JSON.stringify(body) })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const j = await r.json(), o = JSON.parse(j.choices[0].message.content)
      const out = {}; for (const t of o.t || []) if (batch[t.id] !== undefined) out[batch[t.id]] = t.v
      return out
    } catch (e) { console.log('  重試', a + 1, e.message); await new Promise((r) => setTimeout(r, 2000 * (a + 1))) }
  }
  return {}
}

;(async () => {
  const done = {}, fails = []
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40), got = await call(batch)
    const retry = []
    for (const k of batch) { const why = bad(k, got[k]); if (why) retry.push(k); else done[k] = got[k] }
    if (retry.length) {   // 對不上的一條一條重翻一次
      for (const k of retry) { const g = await call([k]); const why = bad(k, g[k]); if (why) fails.push([k, why, g[k]]); else done[k] = g[k] }
    }
    process.stdout.write(`  ${Math.min(i + 40, todo.length)}/${todo.length}\r`)
  }
  console.log(`\n翻好 ${Object.keys(done).length} 條，失敗 ${fails.length} 條`)
  for (const [k, why, v] of fails.slice(0, 20)) console.log('  ✗', why, JSON.stringify(k).slice(0, 60), '→', JSON.stringify(v ?? '').slice(0, 60))
  if (DRY) { for (const [k, v] of Object.entries(done).slice(0, 15)) console.log('  ', JSON.stringify(k).slice(0, 50), '→', JSON.stringify(v).slice(0, 70)); return }
  if (!Object.keys(done).length) return
  const stamp = new Date().toISOString().slice(0, 10)
  if (LANG === 'en' || LANG === 'ko') {
    const G = LANG === 'en' ? 'ABYSS_EN' : 'ABYSS_KO', F = LANG === 'en' ? 'lang/en.js' : 'lang/ko.js'
    if (LANG === 'ko' && !fs.existsSync(path.join(R, F))) fs.writeFileSync(path.join(R, F), '// 12-06 深淵房間韓文翻譯（key＝程式裡的中文原文，value＝韓文）。tools/auto_translate.js ko 自動翻譯、一段段接在後面（後面蓋前面）。名詞表見 lang/GLOSSARY_KO.md。\nwindow.ABYSS_KO = window.ABYSS_KO || {};\n')
    let s = `\n// ${stamp} tools/auto_translate.js 自動翻譯（DeepSeek）${Object.keys(done).length} 條\nObject.assign(window.${G}, {\n`
    for (const [k, v] of Object.entries(done)) s += '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',\n'
    fs.appendFileSync(path.join(R, F), s + '});\n')
    console.log('已接在 ' + F + ' 後面')
  } else {
    const W = path.join(R, 'lang_work', 'ja'), kp = path.join(W, 'keys.json'), keys = JSON.parse(fs.readFileSync(kp, 'utf8'))
    const idx = new Map(keys.map((k, i) => [k, i])); const lines = []
    for (const [k, v] of Object.entries(done)) { let i = idx.get(k); if (i === undefined) { i = keys.length; keys.push(k); idx.set(k, i) } lines.push(i + '\t' + JSON.stringify(v)) }
    const n = Math.max(-1, ...fs.readdirSync(W).map((f) => (f.match(/^ja_(\d+)\.txt$/) || [])[1]).filter(Boolean).map(Number)) + 1
    fs.writeFileSync(kp, JSON.stringify(keys)); fs.writeFileSync(path.join(W, `ja_${n}.txt`), lines.join('\n') + '\n')
    console.log(`已寫 lang_work/ja/ja_${n}.txt，重建 lang/ja.js：`)
    console.log(execFileSync(process.execPath, [path.join(__dirname, 'ja_build.js')], { encoding: 'utf8' }).trim())
  }
})()
