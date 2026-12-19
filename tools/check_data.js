// 11-30 資料表檢查：改 data.js 之後跑 `node tools/check_data.js`（test_all 也會跑）。
// 抓三種錯：1) 欄位名打錯（不認得的欄位）2) 數字型別／範圍不對 3) 引用到不存在的東西（怪物池、分裂、召喚、天賦武器…）
// 新增一種「機制欄位」（例如武器新旗標）時，要同時在下面的 SCHEMA 登記，不然會被當成打錯字。
const path = require("path");
const DATA = require(path.resolve(process.argv[2] || path.join(__dirname, "..", "data.js")));   // 可以指定別的檔案（測試用）
const errs = [], warns = [];
const err = (w, m) => errs.push(`${w}：${m}`), warn = (w, m) => warns.push(`${w}：${m}`);

// 型別：n＝數字（可加範圍 [min,max]）、s＝字串、b＝布林、c＝顏色 #rrggbb、f＝函式、a＝陣列、o＝物件、x＝任意
const num = (lo = -Infinity, hi = Infinity) => ({ t: "n", lo, hi });
const T = { s: { t: "s" }, b: { t: "b" }, c: { t: "c" }, f: { t: "f" }, a: { t: "a" }, o: { t: "o" }, x: { t: "x" } };
const SCHEMA = {
  weapons: {
    req: { name: T.s, color: T.c, dmg: num(0, 500), rate: num(0.05, 60), speed: num(0, 5000), spread: num(0, 3.2), count: num(0, 30), size: num(0, 60), range: num(0, 5000), price: num(0, 999) },
    opt: { pierce: num(0, 999), blast: num(0, 400), fan: num(0, 3.2), melee: num(0, 400), arc: num(0, 6.3), ignite: T.b, spinup: num(0, 10), chain: num(0, 20), bounceW: num(0, 20),
      chill: num(0, 10), homing: num(0, 20), laser: T.b, width: num(0, 200), shuriken: T.b, dur: num(0, 120), zap: num(0.05, 30), zapN: num(0, 20), zapR: num(0, 2000), maxOut: num(0, 20),
      orbit: T.b, orbs: num(0, 20), orbR: num(0, 400), spin: num(0, 50), orbSize: num(0, 100), hitCd: num(0, 10),
      artifact: T.b, kb: num(0, 3000), desc: T.s, note: T.s, mod: T.b, portal: T.b, jump: num(0, 600), jumpH: num(0, 300), jumpDur: num(0.2, 2), bh: T.o, six: T.o, wall: T.o },   /* 12-07 six＝六響左輪的第 n 發設定、wall＝違建槍的牆設定 */   /* 12-07 jumpH＝跳多高（畫面）、jumpDur＝在空中幾秒 */   // 12-05 bh＝引力干涉炮的黑洞設定   // 12-04 portal＝傳送槍、jump＝反重力推進器跳躍距離   // 12-04 mod＝積木模組自訂武器（modgun）   // 12-02 神器
  },
  // w 是牌堆權重（預設 2，可用小數），rare 的額外抽取機率由 amp2.soul.gate 設定。
  relics: { req: { name: T.s, desc: T.s, icon: T.s, apply: T.f }, opt: { stage: num(1, 3), needW: T.s, needMelee: T.b, mana: T.b, unique: T.b, noGift: T.b, rare: T.b, w: num(0.01, 1000) } },
  enemies: {
    req: { name: T.s, hp: num(1, 100000), speed: num(0, 1000), r: num(4, 80), color: T.c, ai: T.s, touch: num(0, 20), coins: num(0, 100) },
    opt: { shot: T.o, splitInto: T.s, ghost: T.b, support: T.s, blast: num(0, 400), fireproof: T.b, aiCfg: T.o, lob: T.o },
  },
  shot: { req: { rate: num(0.01, 20), speed: num(10, 2000) }, opt: { dmg: num(0, 20), count: num(1, 64), spread: num(0, 6.3), size: num(2, 40), ring: T.b, slow: num(0, 10), freeze: num(0, 5), seed: T.s, seedP: num(0, 1) } },
  lob: { req: { every: num(0.5, 60), delay: num(0.3, 5), r: num(10, 300), dmg: num(0, 10), range: num(50, 3000) }, opt: { burn: num(0, 15) } },
  elites: { req: { name: T.s, weight: num(0, 1000), minFloor: num(1, 3), incompatible: T.a, mods: T.o }, opt: {} },
  bosses: { req: { name: T.s, hp: num(1, 1e6), r: num(8, 120), color: T.c, patterns: T.a, desc: T.s }, opt: { summon: T.a, freeze: num(0, 5), rotate: T.b, ult: T.s, proj: T.b } },   // 12-07 ult＝第三階段的大招（沒寫＝nuke）
  proj: { req: { n: num(2, 64), swap: num(0.01), fake: num(0, 1), phaseAt: T.a, phaseRules: T.a, patterns: T.a }, opt: {} },
  floors: { req: { name: T.s, floor: T.c, wall: T.c, accent: T.c, pool: T.a, rooms: T.a }, opt: { trap: T.s } },
};
const AI_NO_CFG = ["chase", "turret"];   // 這兩種 AI 沒有可調參數
const SUPPORT_KINDS = Object.keys(DATA.support ?? {});
const TRAPS = ["frost", "lava"];
const RIFT_RULES = ["wrap", "fold", "time", "echo", "stasis", "grav"];

function checkVal(where, k, v, sp) {
  if (sp.t === "x") return;
  if (sp.t === "n") { if (!Number.isFinite(v)) return err(where, `${k} 應該是有限數字，現在是 ${typeof v === "number" ? v : JSON.stringify(v)}`); if (v < sp.lo || v > sp.hi) err(where, `${k} = ${v} 超出合理範圍 ${sp.lo}～${sp.hi}`); return; }
  if (sp.t === "s" && typeof v !== "string") return err(where, `${k} 應該是文字`);
  if (sp.t === "b" && typeof v !== "boolean") return err(where, `${k} 應該是 true／false`);
  if (sp.t === "c" && !/^#[0-9a-fA-F]{6}$/.test(v)) return err(where, `${k} 應該是 #rrggbb 顏色，現在是 ${JSON.stringify(v)}`);
  if (sp.t === "f" && typeof v !== "function") return err(where, `${k} 應該是函式`);
  if (sp.t === "a" && !Array.isArray(v)) return err(where, `${k} 應該是陣列`);
  if (sp.t === "o" && (typeof v !== "object" || !v || Array.isArray(v))) return err(where, `${k} 應該是物件 { }`);
}
function checkRow(where, row, sc) {
  for (const [k, sp] of Object.entries(sc.req)) { if (!(k in row)) err(where, `少了必要欄位 ${k}`); else checkVal(where, k, row[k], sp); }
  for (const [k, v] of Object.entries(row)) {
    if (k in sc.req) continue;
    if (k in sc.opt) checkVal(where, k, v, sc.opt[k]);
    else err(where, `不認得的欄位「${k}」（打錯字？新機制要先在 tools/check_data.js 的 SCHEMA 登記）`);
  }
}
function table(name, sc = SCHEMA[name]) { const t = DATA[name]; if (!t || typeof t !== "object") return err(name, "整張表不見了"); for (const [id, row] of Object.entries(t)) checkRow(`${name}.${id}`, row, sc); return t; }

const W = table("weapons"), RL = table("relics"), E = table("enemies"), EL = table("elites"), B = table("bosses"), F = table("floors");

// --- 交叉引用
const has = (t, k) => Object.prototype.hasOwnProperty.call(t, k);
for (const [id, e] of Object.entries(E)) {
  const w = `enemies.${id}`;
  if (!AI_NO_CFG.includes(e.ai) && !has(DATA.ai ?? {}, e.ai)) err(w, `ai「${e.ai}」不存在（可用：${[...AI_NO_CFG, ...Object.keys(DATA.ai ?? {})].join("、")}）`);
  if (e.aiCfg) { const base = DATA.ai?.[e.ai] ?? {}; for (const k of Object.keys(e.aiCfg)) if (!has(base, k)) err(w, `aiCfg.${k} 不是 ${e.ai} 的參數（可用：${Object.keys(base).join("、") || "無"}）`); }
  if (e.splitInto && !has(E, e.splitInto)) err(w, `splitInto「${e.splitInto}」不是敵人`);
  if (e.splitInto === id) err(w, "splitInto 指到自己（會無限分裂）");
  if (e.support && !SUPPORT_KINDS.includes(e.support)) err(w, `support「${e.support}」不存在（可用：${SUPPORT_KINDS.join("、")}）`);
  if (e.shot) checkRow(`${w}.shot`, e.shot, SCHEMA.shot);
  if (e.lob) checkRow(`${w}.lob`, e.lob, SCHEMA.lob);
  if (e.shot?.seed && !has(E, e.shot.seed)) err(`${w}.shot.seed`, `「${e.shot.seed}」不是敵人`);
  if (e.shot?.seed && !(e.shot.seedP > 0)) err(`${w}.shot.seedP`, "有 seed 就要設 seedP（長芽機率 0～1）");
  if (["kite", "turret", "blink"].includes(e.ai) && !e.shot) err(w, `ai ${e.ai} 一定要有 shot（不然會當掉）`);
  if (e.ai === "bomber" && !e.blast) err(w, "ai bomber 一定要有 blast（爆炸範圍）");
}
for (const [id, f] of Object.entries(F)) {
  for (const k of f.pool) if (!has(E, k)) err(`floors.${id}.pool`, `「${k}」不是敵人`);
  if (f.pool.length === 0) err(`floors.${id}.pool`, "怪物池是空的");
  if (f.rooms.length !== 2 || f.rooms[0] > f.rooms[1]) err(`floors.${id}.rooms`, "要寫成 [最少, 最多]");
  if (f.trap && !TRAPS.includes(f.trap)) err(`floors.${id}.trap`, `「${f.trap}」不存在（可用：${TRAPS.join("、")}）`);
}
for (const [id, b] of Object.entries(B)) {
  for (const p of b.patterns) if (!has(DATA.bossPatterns ?? {}, p)) err(`bosses.${id}.patterns`, `招式「${p}」不存在（可用：${Object.keys(DATA.bossPatterns ?? {}).join("、")}）`);
  for (const k of b.summon ?? []) if (!has(E, k)) err(`bosses.${id}.summon`, `「${k}」不是敵人`);
  if (b.ult && !has(DATA.bossPatterns ?? {}, b.ult)) err(`bosses.${id}.ult`, `大招「${b.ult}」不存在`);
  if (!has(F, id)) err(`bosses.${id}`, "沒有對應的樓層 floors." + id);
}
for (const id of Object.keys(F)) if (!has(B, id)) err(`floors.${id}`, "這一層沒有 Boss（bosses." + id + "）");
// projSetup 會循環使用招式組，projPhase 會依序取出兩次轉階段的房間法則。
if (Object.values(B).some(b => b.proj === true)) {
  const p = DATA.rift?.proj;
  if (!p || typeof p !== "object" || Array.isArray(p)) err("rift.proj", "投影 Boss 缺少投影設定");
  else {
    checkRow("rift.proj", p, SCHEMA.proj);
    if (!Number.isInteger(p.n)) err("rift.proj.n", "投影數量要是整數");
    checkPhaseAt("rift.proj.phaseAt", p.phaseAt);
    if (Array.isArray(p.phaseRules)) {
      if (p.phaseRules.length !== 2) err("rift.proj.phaseRules", "第二、三階段各需要一組房間法則");
      p.phaseRules.forEach((rules, i) => {
        if (!Array.isArray(rules) || !rules.every(k => RIFT_RULES.includes(k))) err(`rift.proj.phaseRules[${i}]`, `法則只能用 ${RIFT_RULES.join("、")}`);
      });
    }
    if (Array.isArray(p.patterns)) {
      if (!p.patterns.length) err("rift.proj.patterns", "投影至少要有一組招式");
      p.patterns.forEach((group, i) => {
        const where = `rift.proj.patterns[${i}]`;
        if (!Array.isArray(group) || !group.length) return err(where, "要有至少一招");
        for (const k of group) if (typeof k !== "string" || !has(DATA.bossPatterns ?? {}, k)) err(where, `投影招式「${k}」不存在`);
      });
    }
  }
}
if (Object.values(RL).some(r => r.rare === true)) checkVal("amp2.soul", "gate", DATA.amp2?.soul?.gate, num(0, 1));
for (const [id, r] of Object.entries(RL)) {
  if (r.needW && !has(W, r.needW)) err(`relics.${id}.needW`, `「${r.needW}」不是武器`);
  if (r.stage && !has(F, String(r.stage))) err(`relics.${id}.stage`, `第 ${r.stage} 層不存在`);
}
for (const [id, el] of Object.entries(EL)) for (const k of el.incompatible) if (!has(EL, k)) err(`elites.${id}.incompatible`, `「${k}」不是菁英詞綴`);
// 12-17 遺物組合技：need 裡的遺物都要存在、至少兩格
for (const [id, s] of Object.entries(DATA.synergies || {})) { if (!Array.isArray(s.need) || s.need.length < 2) err(`synergies.${id}`, "need 至少要兩格"); for (const n of s.need || []) for (const k of Array.isArray(n) ? n : [n]) if (!has(RL, k)) err(`synergies.${id}.need`, `「${k}」不是遺物`); if (!s.name || !s.desc || !s.icon) err(`synergies.${id}`, "要有 name／desc／icon"); }
if (!DATA.start || !has(W, DATA.start.weapon)) err("start.weapon", `開局武器「${DATA.start?.weapon}」不存在`);
if (DATA.start && !has(W, DATA.start.fallbackDrop)) err("start.fallbackDrop", `「${DATA.start.fallbackDrop}」不存在`);
if (DATA.start?.weapon === DATA.start?.fallbackDrop) warn("start", "牌堆抽光時會掉開局武器");
const BR = DATA.bossRules;
function checkPhaseAt(where, ratios) {
  if (!Array.isArray(ratios) || ratios.length !== 2 || !ratios.every(Number.isFinite) || !(1 > ratios[0] && ratios[0] > ratios[1] && ratios[1] > 0)) err(where, "要寫成 [第二階段血量比, 第三階段血量比]，由大到小、在 0～1 之間");
}
if (!BR) err("bossRules", "整張表不見了");
else {
  checkPhaseAt("bossRules.phaseAt", BR.phaseAt);
  if (!(BR.rage?.length >= 3 && BR.rage.every((v) => v > 0))) err("bossRules.rage", "要有 3 個大於 0 的倍數（第 1／2／3 階段）");
  for (const k of ["rest", "phaseInv", "phaseRing", "summonCap"]) if (!(BR[k] > 0)) err(`bossRules.${k}`, "要大於 0");
}
for (const [k, v] of Object.entries(DATA.bossPatterns ?? {})) if (!(v > 0 && v < 20)) err(`bossPatterns.${k}`, `持續秒數 ${v} 不合理`);
for (const [kind, s] of Object.entries(DATA.support ?? {})) if (!(s.every > 0)) err(`support.${kind}.every`, "要大於 0（不然每一幀都放技能）");
for (const [ai, c] of Object.entries(DATA.ai ?? {})) for (const [k, v] of Object.entries(c)) if (typeof v !== "number" || !Number.isFinite(v) || v < 0) err(`ai.${ai}.${k}`, `應該是 ≥0 的數字，現在是 ${JSON.stringify(v)}`);
// 沒有任何樓層會生成、也不會被分裂／召喚／支援抽到的敵人 → 提醒（不算錯）
const used = new Set([...Object.values(F).flatMap((f) => f.pool), ...Object.values(B).flatMap((b) => b.summon ?? []), ...Object.values(E).map((e) => e.splitInto).filter(Boolean), ...Object.keys(E).filter((k) => E[k].support), ...Object.values(E).map((e) => e.shot?.seed).filter(Boolean), ...(B[1]?.patterns?.includes("cores") ? ["mosscore"] : [])]);   // 12-07 苔核由一王的 cores 招式種出來
for (const k of Object.keys(E)) if (!used.has(k)) warn(`enemies.${k}`, "目前不會出現在任何地方（沒放進怪物池／召喚／分裂）");

// 12-07 流浪商人：清單裡的東西要存在、買得到的類型要對，而且要跟伺服器 server/abyss_api.py 的 MERCHANT 一模一樣（不一樣的話畫面賣的和實際拿到的會不同）
{
  const M = DATA.merchant;
  if (!M || !Array.isArray(M.lists) || !M.lists.length) err("merchant", "整張表不見了");
  else {
    if (!(M.bagMax >= 1 && M.bagMax <= 9)) err("merchant.bagMax", "要在 1～9 之間");
    if (M.lists[0].kind !== "w") err("merchant.lists[0]", "第一條清單要是武器（輪替算法用它的長度當週期）");
    M.lists.forEach((L, i) => {
      if (!(L.price >= 1 && L.price <= 9999) || !Number.isInteger(L.price)) err(`merchant.lists[${i}].price`, "要是 1～9999 的整數");
      if (!Array.isArray(L.ids) || !L.ids.length) return err(`merchant.lists[${i}].ids`, "不能是空的");
      if (new Set(L.ids).size !== L.ids.length) err(`merchant.lists[${i}].ids`, "有重複的");
      for (const id of L.ids) {
        if (L.kind === "w") { const w = W[id]; if (!w) err(`merchant.lists[${i}]`, `武器「${id}」不存在`); else if (w.artifact || w.mod || id === DATA.start?.weapon) err(`merchant.lists[${i}]`, `「${id}」不能賣（神器／模組武器／起始武器）`); }
        else if (L.kind === "r") { const r = RL[id]; if (!r) err(`merchant.lists[${i}]`, `遺物「${id}」不存在`); else if (r.stage || r.needW || r.needMelee || r.mana || r.unique || r.rare) err(`merchant.lists[${i}]`, `「${id}」是有條件的遺物（關卡／指定武器／藍量／稀有），不能賣`); }
        else err(`merchant.lists[${i}].kind`, `「${L.kind}」只能是 w 或 r`);
      }
    });
    const rs = M.lists.filter((L) => L.kind === "r").flatMap((L) => L.ids); if (new Set(rs).size !== rs.length) err("merchant", "同一個遺物出現在兩條清單（同一天可能賣兩個一樣的）");
    try {
      const py = require("fs").readFileSync(process.env.ABYSS_REFERENCE_API || path.join(__dirname, "..", "server", "abyss_api.py"), "utf8").replace(/\r\n/g, "\n"), blk = /MERCHANT = \[([\s\S]*?)\n\]/.exec(py), bag = /MERCH_BAG_MAX = (\d+)/.exec(py);
      if (!blk) err("merchant", "server/abyss_api.py 裡找不到 MERCHANT");
      else {
        const srv = [...blk[1].matchAll(/\("(\w)",\s*(\d+),\s*\[([^\]]*)\]\)/g)].map((m) => ({ kind: m[1], price: +m[2], ids: [...m[3].matchAll(/"(\w+)"/g)].map((x) => x[1]) }));
        const mine = M.lists.map((L) => ({ kind: L.kind, price: L.price, ids: [...L.ids] }));
        if (JSON.stringify(srv) !== JSON.stringify(mine)) err("merchant", "跟 server/abyss_api.py 的 MERCHANT 不一樣（清單、順序、價格都要相同）");
        if (!bag || +bag[1] !== M.bagMax) err("merchant.bagMax", "跟 server/abyss_api.py 的 MERCH_BAG_MAX 不一樣");
      }
    } catch (e) { warn("merchant", "讀不到 server/abyss_api.py，沒比對伺服器的清單"); }
  }
}
// 12-18 田園：作物表要跟伺服器 FARM 一樣（只比伺服器用得到的欄位）；靈花的 pool 要指到遺物清單；貼圖要在 manifest 裡
{
  const FM = DATA.farm;
  if (!FM || !FM.crops) err("farm", "整張表不見了");
  else {
    const strip = (o) => ({ start: o.start, max: o.max, cost: o.cost, gift: o.gift, altarMax: o.altarMax, drop: o.drop, runCap: o.runCap, dishMax: o.dishMax, dishes: Object.fromEntries(Object.entries(o.dishes ?? {}).map(([k, d]) => [k, { need: d.need }])),
      crops: Object.fromEntries(Object.entries(o.crops).map(([k, c]) => [k, { floor: c.floor, grow: c.grow, yield: c.yield, ...(c.spirit ? { spirit: c.spirit, pool: c.pool } : {}) }])) });
    if (FM.cost.length !== FM.max - FM.start) err("farm.cost", "價格的個數要等於 max − start");
    for (const k of Object.keys(FM.gift)) if (!FM.crops[k] || FM.crops[k].spirit) err("farm.gift", `「${k}」不是一般作物`);
    for (const [k, d] of Object.entries(FM.dishes ?? {})) { for (const c of Object.keys(d.need)) if (!FM.crops[c] || FM.crops[c].spirit) err(`farm.dishes.${k}.need`, `「${c}」不是一般作物`); if (!d.fx || !Object.keys(d.fx).every((x) => ["hp", "shield", "coins", "speed", "dmg", "rate", "seed", "auto"].includes(x))) err(`farm.dishes.${k}.fx`, "效果只能是 hp／shield／coins／speed／dmg／rate／seed／auto"); }   // 12-18 階段 C
    for (const [k, c] of Object.entries(FM.crops)) {
      if (!(c.floor >= 1 && c.floor <= 3)) err(`farm.crops.${k}.floor`, "要是 1～3");
      if (c.spirit) for (const i of c.pool ?? []) if (DATA.merchant.lists[i]?.kind !== "r") err(`farm.crops.${k}.pool`, `第 ${i} 條不是遺物清單`);
      try { const man = JSON.parse(require("fs").readFileSync(path.join(__dirname, "..", "art", "claude", "manifest.json"), "utf8")); if (!man[`hub/${c.spr}.png`]) err(`farm.crops.${k}.spr`, `貼圖 hub/${c.spr}.png 不在 manifest`); } catch (e) { err("farm.crops", e.message); }
    }
    try {
      // 交接包附的示例後端較舊。預設對照 v3.32 的純數值，發布前指定本機版本再交叉檢查。
      const reference = require("../tests/farm_v332.json");
      const same = (other) => require("node:util").isDeepStrictEqual(strip(other), strip(FM));
      if (!same(reference)) err("farm", "和 v3.32 田園數值不一致");
      const localAPI = require("fs").readFileSync(require("path").join(__dirname,"../server/abyss_api.py"), "utf8").replace(/\r/g, "");
      const fm = /\nFARM = (\{[\s\S]*?\n\})\n/.exec(localAPI);
      const workshop = /\nFORGE = ([^\n]+)/.exec(localAPI);
      if (!fm || !same(JSON.parse(fm[1]))) err("farm","前後端資料不一致");
      if (!workshop || JSON.stringify(JSON.parse(workshop[1]))!==JSON.stringify(DATA.forge)) err("forge","配方不一致");
      if (process.env.ABYSS_REFERENCE_API) {
        const py = require("fs").readFileSync(process.env.ABYSS_REFERENCE_API, "utf8").replace(/\r\n/g, "\n");
        const blk = /\nFARM = (\{[\s\S]*?\n\})\n/.exec(py);
        if (!blk || !same(JSON.parse(blk[1]))) err("farm", "與本機 API 的田園資料不符");
      }
    } catch (e) { err("farm", e.message); }
  }
}
for (const w of warns) console.log("⚠ " + w);
if (errs.length) { for (const e of errs) console.log("✗ " + e); console.log(`資料檢查：${errs.length} 個錯誤`); process.exit(1); }
console.log(`資料檢查通過：武器 ${Object.keys(W).length}、遺物 ${Object.keys(RL).length}、敵人 ${Object.keys(E).length}、菁英 ${Object.keys(EL).length}、Boss ${Object.keys(B).length}、樓層 ${Object.keys(F).length}${warns.length ? `（提醒 ${warns.length} 個）` : ""}`);
