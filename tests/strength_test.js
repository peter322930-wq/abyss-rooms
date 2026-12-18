// 12-16 難度倍率 × 怪物強度測試（計劃 plans/difficulty_rebalance_PLAN_20261216.md）
// 從 src/04_run.js 把 diffMulOf／DF 原始碼抽出來，用 data.js 的真實資料算；不用開瀏覽器。
//   node tests/strength_test.js
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const R = path.join(__dirname, "..");
const DATA = require(path.join(R, "data.js"));
const src = fs.readFileSync(path.join(R, "src", "04_run.js"), "utf8");
const cut = (from, to) => { const i = src.indexOf(from); const j = src.indexOf(to, i); assert(i >= 0 && j > i, "抽不到原始碼：" + from); return src.slice(i, j); };
const code = cut("function diffMulOf(", "// 選「繼續往下」時加怪物強度");
const G = { R: null };
const { diffMulOf, DF } = new Function("DATA", "G", code + "\nreturn { diffMulOf, DF };")(DATA, G);
const near = (a, b, msg) => assert(Math.abs(a - b) < 1e-9, `${msg}：${a} ≠ ${b}`);
const at = (diff, str) => { G.R = { diff, str }; return DF(); };

// 1. 回歸：普通、強度 0 必須跟改版前「普通」實際跑的數值完全一樣（hp 0.85、dmg 1、bullet 0.9，沒有移速／攻速加成）
{ const d = at("normal", 0); near(d.hp, 0.85, "普通 hp"); near(d.dmg, 1, "普通 dmg"); near(d.bullet, 0.9, "普通 bullet"); near(d.spd, 1, "普通 spd"); near(d.rate, 1, "普通 rate"); }
// 沒有 G.R（大廳）也不能壞
{ G.R = null; const d = DF(); near(d.hp, 0.85, "無局時 hp"); }
// 舊存檔沒有 str 欄位
{ G.R = { diff: "normal" }; near(DF().dmg, 1, "舊存檔 dmg"); }
// 不認得的難度退回普通
{ G.R = { diff: "nope", str: 0 }; near(DF().hp, 0.85, "未知難度 hp"); }

// 2. 難度倍率表（主人：簡單 0.5、普通 1、困難 2；以此類推）
const M = { ultra: 0.5, normal: 1, hard: 2, hell: 3, doom: 4, sys: 4 };
for (const [k, m] of Object.entries(M)) { near(DATA.difficulty[k].mul, m, k + " mul"); const d = at(k, 0); near(d.hp, 0.85 * m, k + " hp"); near(d.dmg, m, k + " dmg"); near(d.mulTot, m, k + " mulTot"); }

// 3. 強度：每點 +10%、加算，再跟難度相乘（困難 M=2、強度 5 → 2 × 1.5 = 3.0）
near(diffMulOf("hard", 5), 3.0, "困難強度 5");
near(diffMulOf("normal", 10), 2.0, "普通強度 10（加算 +100%，不是 1.1^10）");
near(at("hard", 5).hp, 0.85 * 3.0, "困難強度 5 hp");
near(at("hard", 5).dmg, 3.0, "困難強度 5 dmg");
near(diffMulOf("normal", 1000), 101, "強度沒有上限");
near(at("normal", 1000).hp, 0.85 * 101, "強度 1000 的血量不設上限");
near(at("normal", 1000).dmg, 101, "強度 1000 的傷害不設上限");

// 4. 速度類：只吃倍率的 1/4，並有硬上限（不然疊高了玩不了）
{ const d = at("hard", 0); near(d.spd, 1.25, "困難 spd"); near(d.rate, 1.25, "困難 rate"); near(d.bullet, 0.9 * 1.25, "困難 bullet"); }
{ const d = at("normal", 1000); near(d.spd, DATA.strength.cap.spd, "spd 上限"); near(d.rate, DATA.strength.cap.rate, "rate 上限"); near(d.bullet, DATA.strength.cap.bullet, "bullet 上限"); }
{ const d = at("ultra", 0); assert(d.spd < 1 && d.spd >= 0.8, "究極簡單移速略慢但不能慢到玩不起來"); }

// 5. 不吃倍率的欄位照原樣傳出（數量、精英、補血、結晶、名字、旗標）
{ const d = at("hell", 7), b = DATA.difficulty.hell; for (const k of ["elite", "support", "heal", "curse", "crystals", "name"]) assert.strictEqual(d[k], b[k], "傳出欄位 " + k); assert.strictEqual(at("ultra", 3).ultra, true); assert.strictEqual(at("sys", 0).sys, true); assert.strictEqual(at("doom", 0).tp, DATA.difficulty.doom.tp); }

// 6. 舊欄位已移除（避免有人誤用舊值）
for (const k of Object.keys(DATA.difficulty)) for (const f of ["hp", "dmg", "bullet", "spd", "rate"]) assert(!(f in DATA.difficulty[k]), `${k}.${f} 應該已移除`);

// 7. 快取：強度改了要重算
{ G.R = { diff: "hard", str: 0 }; const a = DF().hp; G.R.str = 5; const b = DF().hp; near(b / a, 1.5, "強度改變後 DF() 要重算（強度 5 ＝ ×1.5）"); G.R.str = 0; near(DF().hp, a, "改回來要一樣"); }

console.log("難度倍率與怪物強度測試：通過");
