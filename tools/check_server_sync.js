// 12-11 遊戲端 ↔ 伺服器 數值一致性檢查（借 Claude Code Game Studios 的 consistency-check／entity registry 做法）
// 用法：node tools/check_server_sync.js     （test_all 也會跑）
// 比對 data.js／skins.js 跟 server/abyss_api.py 裡「兩邊都要寫一樣」的數值；不一樣＝玩家畫面看到的跟伺服器實際收的不同。
// 流浪商人 MERCHANT 已經在 check_data.js 比對，這裡不重複。
// 讀不到或解析不到某一項 → 標「無法判斷」並且算失敗（不准當成通過；借 CCGS 的 NOT ASSESSED 規則）。
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");
const D = require(path.join(R, "data.js"));
const py = fs.readFileSync(process.env.ABYSS_REFERENCE_API || path.join(R, "server", "abyss_api.py"), "utf8").replace(/\r\n/g, "\n");
const skinsSrc = fs.readFileSync(path.join(R, "skins.js"), "utf8");
const bad = [], na = [], ok = [];

// 把 python 的字面值（dict／數字）轉成 JS 物件：只處理這裡用到的簡單格式
function pyVal(name) {
  const m = new RegExp("^" + name + "\\s*=\\s*(.+)$", "m").exec(py);
  if (!m) return undefined;
  let s = m[1].replace(/\s+#.*$/, "").trim();
  // 數字運算式（例 10 ** 9、9 * 10 ** 15）或 {"key": 數字／_tier(...)} 這種 dict：寫法剛好也是合法的 JS
  if (!/^[\d*\s.]+$/.test(s) && !/^\{[\s\w":.,*()]*\}$/.test(s)) return undefined;
  try { return Function("_tier", '"use strict";return (' + s + ")")(tierJs); } catch (e) { return undefined; }
}
const tierJs = (base, growth, n) => Array.from({ length: n }, (_, i) => Math.round(base * Math.pow(growth, i)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function check(label, mine, srv) {
  if (srv === undefined || mine === undefined) return na.push(`${label}：${srv === undefined ? "伺服器那邊" : "遊戲那邊"}找不到或解析不了`);
  if (same(mine, srv)) ok.push(label); else bad.push(`${label}\n    遊戲端：${JSON.stringify(mine)}\n    伺服器：${JSON.stringify(srv)}`);
}
const pick = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));
const sortKeys = (o) => o && Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));

// 1 神器價格：data.js artifacts.*.price ↔ ARTIFACTS
check("神器價格（artifacts ↔ ARTIFACTS）", sortKeys(pick(D.artifacts, (v) => v.price)), sortKeys(pyVal("ARTIFACTS")));
// 2 角色價格：data.js chars.*.price ↔ CHARS
check("角色價格（chars ↔ CHARS）", sortKeys(pick(D.chars, (v) => v.price)), sortKeys(pyVal("CHARS")));
// 3 難度結晶倍率：data.js difficulty.*.crystals ↔ DIFF_MUL
check("難度結晶倍率（difficulty.*.crystals ↔ DIFF_MUL）", sortKeys(pick(D.difficulty, (v) => v.crystals)), sortKeys(pyVal("DIFF_MUL")));
// 4 解鎖紅寶石：data.js difficulty.*.lock ↔ DIFF_UNLOCK
const locks = Object.fromEntries(Object.entries(D.difficulty || {}).filter(([, v]) => v.lock != null).map(([k, v]) => [k, v.lock]));
check("難度解鎖紅寶石（difficulty.*.lock ↔ DIFF_UNLOCK）", sortKeys(locks), sortKeys(pyVal("DIFF_UNLOCK")));
// 5 究極簡單帶回比例
check("究極簡單帶回比例（difficulty.ultra.keep ↔ ULTRA_KEEP）", D.difficulty?.ultra?.keep, pyVal("ULTRA_KEEP"));
// 6 結晶上限
check("每局結晶上限（crystalCap.run ↔ RUN_MAX）", D.crystalCap?.run, pyVal("RUN_MAX"));
check("帳號結晶上限（crystalCap.hold ↔ HOLD_MAX）", D.crystalCap?.hold, pyVal("HOLD_MAX"));
// 7 永久升級每級價格：data.js meta[].cost ↔ UPGRADES
check("永久升級價格（meta ↔ UPGRADES）", sortKeys(Object.fromEntries((D.meta || []).map((m) => [m.id, m.cost]))), sortKeys(pyVal("UPGRADES")));
// 8 造型價格與貨幣：skins.js ↔ SKINS
const skinsMine = {};
for (const m of skinsSrc.matchAll(/^\s*(\w+):\s*\{[^\n]*?\bcost:\s*(\d+),\s*cur:\s*"(\w)"/gm)) skinsMine[m[1]] = [+m[2], m[3]];
let skinsSrv;
const sm = /^SKINS\s*=\s*\{([\s\S]*?)\}\s*$/m.exec(py);
if (sm) { skinsSrv = {}; for (const m of sm[1].matchAll(/"(\w+)":\s*\((\d+),\s*"(\w)"\)/g)) skinsSrv[m[1]] = [+m[2], m[3]]; }
check("造型價格（skins.js ↔ SKINS）", Object.keys(skinsMine).length ? sortKeys(skinsMine) : undefined, skinsSrv && sortKeys(skinsSrv));

// 9 12-13 盔甲：每套哪一大關掉 data.js armor.sets.*.floor ↔ ARMOR
check("盔甲掉落大關（gear.sets ↔ ARMOR）", sortKeys(pick(D.gear?.sets, (v) => v.floor)), sortKeys(pyVal("ARMOR")));
// 10 12-13 附魔台：附魔種類、255 級每一級的價格（伺服器那段用 python 真的算一次）
{
  const m = /^ENCH = [\s\S]*?(?=^ARMOR = )/m.exec(py); let srv;
  if (m) { try { const out = require("child_process").execFileSync("python", ["-I", "-c", "import math,json,sys\nexec(sys.stdin.read())\nprint(json.dumps({'ids':sorted(ENCH),'cost':[_ench_cost(l) for l in range(ENCH_MAX)]}))"], { input: m[0], encoding: "utf8" }); srv = JSON.parse(out); } catch (e) { srv = undefined; } }
  const E = D.ench, mine = E && { ids: Object.keys(E.list).sort(), cost: Array.from({ length: E.max }, (_, l) => Math.round(E.base * Math.pow(E.top / E.base, l / (E.max - 1)))) };
  check("附魔種類與每級價格（ench ↔ ENCH／_ench_cost）", mine, srv);
}

for (const l of ok) console.log("✓ " + l);
for (const l of na) console.log("？無法判斷 " + l);
for (const l of bad) console.log("✗ 不一致 " + l);
const total = ok.length + na.length + bad.length;
console.log(`前後端一致性：${ok.length}/${total} 一致${bad.length ? `、${bad.length} 項不一致` : ""}${na.length ? `、${na.length} 項無法判斷` : ""}`);
process.exit(bad.length || na.length ? 1 : 0);
