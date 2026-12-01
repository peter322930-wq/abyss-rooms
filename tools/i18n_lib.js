// 12-01 中英切換：掃描 JS 原始碼，找出所有含中文的字串／範本字串。
// build.js 組 game.js 時用 transform() 自動包上 _L(...)／_L`...`（src/ 原始碼完全不用改、新加的中文也會自動被包到）；
// i18n_extract.js 用 collect 收集要翻譯的 key。
// key 規則：一般字串＝字串本身；範本字串＝把 ${...} 換成 {0}、{1}…（英文翻譯可以調整順序）。
// 不會包的：註解、正規表示式、物件的 key（{ "中文": … }）、case "中文":、已經有標籤的範本字串（xxx`…`）。
'use strict'
const CJK = /[　-〿㐀-鿿豈-﫿＀-￯]/
const KW = new Set(['return', 'typeof', 'case', 'in', 'of', 'else', 'yield', 'await', 'void', 'delete', 'throw', 'new', 'do', 'instanceof'])
const cook = (raw) => { try { return Function('"use strict";return `' + raw + '`')() } catch { return raw } }
const cookStr = (lit) => { try { return Function('"use strict";return ' + lit)() } catch { return lit.slice(1, -1) } }

function transform(src, collect, file = '') {
  let pos = 0
  function code(stop) {
    let out = '', depth = 0, last = ''
    while (pos < src.length) {
      const c = src[pos], d = src[pos + 1]
      if (c === '/' && d === '/') { let e = src.indexOf('\n', pos); if (e < 0) e = src.length; out += src.slice(pos, e); pos = e; continue }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', pos + 2); if (e < 0) throw new Error(file + ': 註解沒有結束'); out += src.slice(pos, e + 2); pos = e + 2; continue }
      if (c === '"' || c === "'") {
        let j = pos + 1; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') throw new Error(file + ': 字串換行 @' + pos); j++ }
        j++; const lit = src.slice(pos, j); let k = j; while (/\s/.test(src[k] || '')) k++
        const isKey = src[k] === ':' && (last === '{' || last === ','), skip = isKey || last === 'case' || !CJK.test(lit)
        if (!skip) { const v = cookStr(lit); collect && collect(v, file); out += '_L(' + lit + ')' } else out += lit
        pos = j; last = 'str'; continue
      }
      if (c === '`') {
        const tagged = last && (/^[A-Za-z_$][\w$]*$/.test(last) && !KW.has(last) || last === ')' || last === ']')
        const t = template(); if (!tagged && CJK.test(t.key)) { collect && collect(t.key, file); out += '_L' + t.out } else out += t.out
        last = 'str'; continue
      }
      if (c === '/') {   // 正規表示式還是除號
        const regexOk = !last || (!/^[\w$]+$/.test(last) || KW.has(last)) && last !== ')' && last !== ']' && last !== 'str' && last !== '}'
        if (regexOk) {
          let j = pos + 1, cls = false; while (j < src.length) { const ch = src[j]; if (ch === '\\') { j += 2; continue } if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) break; else if (ch === '\n') break; j++ }
          j++; while (/[a-z]/i.test(src[j] || '')) j++
          out += src.slice(pos, j); pos = j; last = 'str'; continue
        }
        out += c; pos++; last = c; continue
      }
      if (/[A-Za-z_$]/.test(c)) { let j = pos + 1; while (/[\w$]/.test(src[j] || '')) j++; const w = src.slice(pos, j); out += w; pos = j; last = w; continue }
      if (/[0-9]/.test(c)) { let j = pos + 1; while (/[\w.]/.test(src[j] || '')) j++; out += src.slice(pos, j); pos = j; last = '0'; continue }
      if (/\s/.test(c)) { out += c; pos++; continue }
      if (c === '{') depth++
      if (c === '}') { if (depth === 0 && stop) return out; depth-- }
      out += c; pos++; last = c
    }
    if (stop) throw new Error(file + ': ${ 沒有結束')
    return out
  }
  function template() {
    let out = '`', raw = [''], n = 0; pos++
    while (pos < src.length && src[pos] !== '`') {
      if (src[pos] === '\\') { out += src.slice(pos, pos + 2); raw[n] += src.slice(pos, pos + 2); pos += 2; continue }
      if (src[pos] === '$' && src[pos + 1] === '{') { pos += 2; out += '${' + code(true) + '}'; pos++; raw.push(''); n++; continue }
      out += src[pos]; raw[n] += src[pos]; pos++
    }
    pos++; out += '`'
    const key = raw.map((r, i) => cook(r) + (i < raw.length - 1 ? '{' + i + '}' : '')).join('')
    return { out, key }
  }
  return code(false)
}
module.exports = { transform, CJK }
