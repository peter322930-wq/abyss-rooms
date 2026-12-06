// 12-06 玩家社區頁的韓文（community/ko.js）：拿 community/ja.js 的中文 key，DeepSeek 翻成韓文。
//   node tools/comm_ko.js        只翻 ko.js 裡還沒有的；社區頁加新字串後在 ja.js／en.js 加好再跑一次
// 金鑰：C:/MC_Bedrock_Server/deepseek_key.txt（不印出來）。只送介面文字。
'use strict'
const fs = require('fs'), path = require('path'), vm = require('vm')
const R = path.join(__dirname, '..'), KEY = fs.readFileSync('C:/MC_Bedrock_Server/deepseek_key.txt', 'utf8').trim()
const load = (f, g) => { const c = { window: {} }; c.window = c; vm.createContext(c); if (fs.existsSync(f)) vm.runInContext(fs.readFileSync(f, 'utf8'), c); return c[g] || {} }
const JA = load(path.join(R, 'community/ja.js'), 'COMM_JA'), EN = load(path.join(R, 'community/en.js'), 'COMM_EN')
const KOF = path.join(R, 'community/ko.js'), KO = load(KOF, 'COMM_KO')
const keys = [...new Set([...Object.keys(EN), ...Object.keys(JA)])].filter((k) => KO[k] == null)
console.log('community ko 要翻', keys.length)
const gloss = fs.readFileSync(path.join(R, 'lang/GLOSSARY_KO.md'), 'utf8')
const SYS = `웹게임 「심연의 방（Abyss Rooms）」의 플레이어 커뮤니티 페이지 UI를 번체 중국어에서 자연스러운 한국어로 번역합니다. 플레이스홀더（{0}）, HTML 태그, 줄바꿈 수, 이모지는 그대로. 짧게, 해요체. 한자를 남기지 말 것.\n용어집：\n${gloss}`
const sig = (s, re) => (String(s).match(re) || []).sort().join('|')
const ok = (k, v) => typeof v === 'string' && v.trim() && sig(k, /\{\w+\}/g) === sig(v, /\{\w+\}/g) && sig(k, /<\/?[a-z][^>]*>/gi) === sig(v, /<\/?[a-z][^>]*>/gi) && !/[\u3400-\u9fff]/u.test(v)
async function call(batch) {
  const body = { model: 'deepseek-chat', temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS }, { role: 'user', content: 'Translate each "zh" (English reference in "en"). Reply ONLY JSON {"t":[{"id":0,"v":"..."}]}\n' + JSON.stringify(batch.map((k, i) => ({ id: i, zh: k, en: EN[k] || '' }))) }] }
  for (let a = 0; a < 3; a++) {
    try { const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY }, body: JSON.stringify(body) }); const j = await r.json(), o = JSON.parse(j.choices[0].message.content); const out = {}; for (const t of o.t || []) if (batch[t.id] !== undefined) out[batch[t.id]] = t.v; return out } catch (e) { await new Promise((r) => setTimeout(r, 2000)) }
  }
  return {}
}
;(async () => {
  const done = {}; let fail = 0
  for (let i = 0; i < keys.length; i += 40) { const b = keys.slice(i, i + 40), g = await call(b); for (const k of b) { if (ok(k, g[k])) done[k] = g[k]; else { const g2 = await call([k]); if (ok(k, g2[k])) done[k] = g2[k]; else fail++ } } }
  const all = Object.assign({}, KO, done)
  let s = '// 12-06 玩家社區韓文（遊戲設成 한국어 時用；key 是 index.html 的中文原文）。tools/comm_ko.js 產生，可以手改。\nwindow.COMM_KO = {\n'
  for (const [k, v] of Object.entries(all)) s += '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',\n'
  fs.writeFileSync(KOF, s + '};\n')
  console.log('翻好', Object.keys(done).length, '失敗', fail, '共', Object.keys(all).length)
})()
