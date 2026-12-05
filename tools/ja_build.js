// 12-05 build lang/ja.js from lang_work/ja/ja_*.txt (idx<TAB>JSON string) + keys.json (frozen key order)
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '..', 'lang_work', 'ja');
const keys = JSON.parse(fs.readFileSync(path.join(W, 'keys.json'), 'utf8'));
const out = {}; let bad = 0;
const sig = (s, re) => (String(s).match(re) || []).sort().join('|');
for (const f of fs.readdirSync(W).filter(f => /^ja_\d+\.txt$/.test(f)).sort()) {
  for (const line of fs.readFileSync(path.join(W, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const t = line.indexOf('\t'); const i = +line.slice(0, t); const v = JSON.parse(line.slice(t + 1)); const k = keys[i];
    if (k == null) { console.log('no key', f, i); bad++; continue; }
    const chk = [[/\{[\w]+\}/g, 'placeholder'], [/<\/?[a-z][^>]*>/gi, 'tag']];
    for (const [re, n] of chk) if (sig(k, re) !== sig(v, re)) { console.log(n, 'mismatch', i, JSON.stringify(k).slice(0, 60), '=>', JSON.stringify(v).slice(0, 60)); bad++; }
    if ((k.match(/\n/g) || []).length !== (v.match(/\n/g) || []).length) { console.log('newline mismatch', i); bad++; }
    out[k] = v;
  }
}
let s = '// 12-05 深淵房間日文翻譯（key＝程式裡的中文原文，value＝日文）。由 tools/ja_build.js 從 lang_work/ja/ja_*.txt 產生，不要手改；\n// 積木模組（封閉測試）的字串先不翻，日文模式會顯示中文。名詞表見 lang/GLOSSARY_JA.md。\nwindow.ABYSS_JA = Object.assign(window.ABYSS_JA || {}, {\n';
for (const [k, v] of Object.entries(out)) s += '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',\n';
s += '});\n';
fs.writeFileSync(path.join(__dirname, '..', 'lang', 'ja.js'), s);
console.log('ja entries', Object.keys(out).length, 'of', keys.length, 'bad', bad);
