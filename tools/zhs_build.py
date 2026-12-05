# 12-05 簡體中文：把遊戲所有要翻譯的繁中字串（跟英文同一套抽取規則，含積木模組）用 OpenCC tw2sp 轉成簡體＋大陸用語 → lang/zhs.js
#   python -I -X utf8 tools/zhs_build.py      （加了中文字串就重跑；跟 auto_translate 一樣不用手翻）
# 全部都放（繁簡一樣的也放，遊戲才不會記成沒翻）。tw2sp：滑鼠→鼠标、資訊→信息、網路→网络、軟體→软件。
import json, os, subprocess, sys, tempfile
import opencc

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = os.path.join(tempfile.gettempdir(), "abyss_all_keys.json")
# i18n_check --json-out 寫的是「英文還沒翻的」；這裡要全部 → 用一個不存在的翻譯檔比對不了，所以直接讀 --keys 產生的 keys.json
subprocess.run(["node", os.path.join(R, "tools", "i18n_check.js"), "--keys"], cwd=R, stdout=subprocess.DEVNULL, check=True)
keys = json.load(open(os.path.join(R, "lang", "keys.json"), encoding="utf-8"))
cc = opencc.OpenCC("tw2sp")
FIX = {   # tw2sp 偶爾轉得不好的遊戲用詞
    "遊戲": "游戏",
}
out = {}
for k in keys:
    v = cc.convert(k)
    for a, b in FIX.items(): v = v.replace(a, b)
    out[k] = v   # 一樣的也放（不然遊戲會記成「沒翻」）
s = "// 12-05 深淵房間簡體中文（key＝繁中原文，value＝簡體）。由 tools/zhs_build.py 用 OpenCC tw2sp 自動產生，不要手改。\nwindow.ABYSS_ZHS = Object.assign(window.ABYSS_ZHS || {}, {\n"
for k, v in out.items(): s += "  " + json.dumps(k, ensure_ascii=False) + ": " + json.dumps(v, ensure_ascii=False) + ",\n"
s += "});\n"
open(os.path.join(R, "lang", "zhs.js"), "w", encoding="utf-8", newline="\n").write(s)
print("zhs entries", len(out), "of", len(keys))

# ---- 12-05 社區頁＋規則頁＋製作說明頁的簡體
# 1) community/zhs.js：社區頁用的字典（key 跟 community/en.js 一樣，OpenCC 詞組轉換）
dump = subprocess.run(["node", "-e", "const vm=require('vm'),fs=require('fs');const c={window:{}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('community/en.js','utf8'),c);process.stdout.write(JSON.stringify(Object.keys(c.COMM_EN||c.window.COMM_EN||{})))"], cwd=R, capture_output=True, text=True, encoding="utf-8", check=True)
ckeys = json.loads(dump.stdout)
s = "// 12-05 玩家社區頁簡體（key＝繁中原文）。由 tools/zhs_build.py 產生，不要手改。\nwindow.COMM_ZHS = Object.assign(window.COMM_ZHS || {}, {\n"
for k in ckeys: s += "  " + json.dumps(k, ensure_ascii=False) + ": " + json.dumps(cc.convert(k), ensure_ascii=False) + ",\n"
open(os.path.join(R, "community", "zhs.js"), "w", encoding="utf-8", newline="\n").write(s + "});\n")
print("community zhs", len(ckeys))
# 2) lang/zhs_page.js：逐字轉換表（規則頁、製作說明頁這種整段固定文字用；載入後把畫面上的繁體字換成簡體）
chars = set()
for f in ["community/index.html", "community/rules.html", "credits.html", "credits.json", "../wujie_engine/kit/credits_template.html"]:
    p = os.path.join(R, f)
    if os.path.exists(p): chars |= set(open(p, encoding="utf-8").read())
cc1 = opencc.OpenCC("tw2s")
cmap = {}
for ch in sorted(chars):
    if "㐀" <= ch <= "鿿":
        v = cc1.convert(ch)
        if v != ch and len(v) == 1: cmap[ch] = v
js = ("// 12-05 簡體：逐字轉換（社區規則頁、製作說明頁的整段文字）。由 tools/zhs_build.py 產生。\n"
      "window.ABYSS_ZHS_MAP = " + json.dumps(cmap, ensure_ascii=False) + ";\n"
      "window.ABYSS_ZHS_PAGE = function (root, skip) { var M = window.ABYSS_ZHS_MAP, cv = function (s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i]; o += M[c] || c; } return o; };\n"
      "  if (!root) return; var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode);\n"
      "  L.forEach(function (n) { var p = n.parentElement; if (p && p.closest('script,style' + (skip ? ',' + skip : ''))) return; var v = cv(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });\n"
      "  (root.querySelectorAll ? root.querySelectorAll('[placeholder],[title]') : []).forEach(function (el) { ['placeholder', 'title'].forEach(function (a) { var v = el.getAttribute(a); if (v) el.setAttribute(a, cv(v)); }); });\n"
      "  if (root === document.body || root === document.documentElement) document.title = cv(document.title); };\n")
open(os.path.join(R, "lang", "zhs_page.js"), "w", encoding="utf-8", newline="\n").write(js)
print("zhs_page chars", len(cmap))
