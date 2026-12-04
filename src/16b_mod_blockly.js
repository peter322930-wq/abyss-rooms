import { $, isTouch } from './00_setup.js';
import { NET } from './12_net.js';
import { MB, MODS, MOD_LIM, MOD_PN, MOD_VARS, modMsg, modRender, modStart, modSync, modValidate } from './16_mods.js';
// ---------------------------------------------------------------- 12-03 電腦版拖拉積木（學 Scratch；主人＋朋友：先讓一般玩家用手機卡片，進階的人用這個）
// 用 Blockly 13.5（Apache-2.0，vendor/blockly，Scratch 風格外觀 zelos）。積木直接從 16_mods 的積木表 MB 自動產生，
// 產出跟手機卡片同一份模組 JSON（再過一次 modValidate）。Blockly 只有打開這個編輯器時才載入（約 700KB）。
// 對應：帽子積木＝一條規則（誰／事件，可接「如果」條件）；C 形＝如果／否則、重複 N 次；六角＝條件（且／或／不是）；圓角＝數值（變數、＋−×÷）。
const BK = { loaded: false, ws: null, el: null };
const BC = { ev: "#ffbf00", cond: "#5cb1d6", act: "#9966ff", ctrl: "#ffab19", num: "#59c059" };
function bkLoad() {
  if (BK.loaded) return Promise.resolve();
  const add = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error("載入失敗：" + src)); document.head.appendChild(s); });
  const lang = document.documentElement.lang === "en" ? "en" : "zh-hant";
  return add("vendor/blockly/blockly_compressed.js").then(() => add(`vendor/blockly/msg/${lang}.js`)).then(() => { bkDefine(); BK.loaded = true; });
}
// 把積木表的「{參數}」中文樣板換成 Blockly 的 %1 %2 …；數字參數＝可以接數值積木的插槽，選項＝下拉，文字＝輸入框
function bkSpec(def) {
  const args = []; let i = 0;
  const msg = def.zh.replace(/\{(\w+)\}/g, (_, k) => {
    const p = def.p.find((q) => q.k === k); if (!p) return "";
    i++;
    if (p.t === "s") args.push({ type: "field_dropdown", name: k, options: Object.entries(p.o).map(([v, l]) => [String(l), v]) });
    else if (p.t === "t") args.push({ type: "field_input", name: k, text: String(p.d) });
    else args.push({ type: "input_value", name: k, check: "Number" });
    return "%" + i;
  });
  let extra = "";   /* 樣板沒寫到的參數（例如彈幕的速度、傷害）接在後面，前面加名稱 */
  for (const p of def.p) if (!def.zh.includes("{" + p.k + "}")) { i++; extra += ` ${MOD_PN[p.k] ?? p.k} %${i}`; args.push(p.t === "s" ? { type: "field_dropdown", name: p.k, options: Object.entries(p.o).map(([v, l]) => [String(l), v]) } : { type: "input_value", name: p.k, check: "Number" }); }
  return { msg: msg + extra, args };
}
function bkDefine() {
  const B = /** @type {any} */ (window).Blockly, defs = [];
  // 規則（帽子）：誰＋事件＋（可選）如果
  for (const [id, def] of Object.entries(MB.ev)) {
    const { msg, args } = bkSpec(def), n = args.length;
    const who = { type: "field_dropdown", name: "WHO", options: def.only === "player" ? [["🧙 玩家", "player"]] : [["👑 Boss", "boss"], ["🧙 玩家", "player"]] };
    defs.push({ type: "ev_" + id, message0: `%${n + 1} ${"當"} ${msg}`, args0: [...args, who], message1: `${"如果"} %1`, args1: [{ type: "input_value", name: "IF", check: "Boolean" }], message2: `${"就"} %1`, args2: [{ type: "input_statement", name: "DO" }], colour: BC.ev, tooltip: "一條規則：這件事發生時，條件成立就做下面的行為" });
  }
  for (const [id, def] of Object.entries(MB.cond)) { const { msg, args } = bkSpec(def); defs.push({ type: "cond_" + id, message0: msg, args0: args, output: "Boolean", colour: BC.cond }); }
  defs.push({ type: "c_and", message0: `%1 ${"且"} %2`, args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "input_value", name: "B", check: "Boolean" }], inputsInline: true, output: "Boolean", colour: BC.cond });
  defs.push({ type: "c_or", message0: `%1 ${"或"} %2`, args0: [{ type: "input_value", name: "A", check: "Boolean" }, { type: "input_value", name: "B", check: "Boolean" }], inputsInline: true, output: "Boolean", colour: BC.cond });
  defs.push({ type: "c_not", message0: `${"不是"} %1`, args0: [{ type: "input_value", name: "A", check: "Boolean" }], output: "Boolean", colour: BC.cond });
  for (const [id, def] of Object.entries(MB.act)) { const { msg, args } = bkSpec(def); defs.push({ type: "act_" + id, message0: msg, args0: args, inputsInline: true, previousStatement: null, nextStatement: null, colour: id === "wait" || id === "flag" || id === "cset" ? BC.ctrl : BC.act }); }
  defs.push({ type: "x_if", message0: `${"如果"} %1 ${"那麼"}`, args0: [{ type: "input_value", name: "IF", check: "Boolean" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], message2: `${"否則"}`, message3: "%1", args3: [{ type: "input_statement", name: "ELSE" }], previousStatement: null, nextStatement: null, colour: BC.ctrl });
  defs.push({ type: "x_repeat", message0: `${"重複"} %1 ${"次"}`, args0: [{ type: "input_value", name: "N", check: "Number" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], previousStatement: null, nextStatement: null, colour: BC.ctrl });
  defs.push({ type: "n_num", message0: "%1", args0: [{ type: "field_number", name: "N", value: 0 }], output: "Number", colour: BC.num });
  defs.push({ type: "n_var", message0: "%1", args0: [{ type: "field_dropdown", name: "V", options: Object.entries(MOD_VARS).map(([v, l]) => [String(l), v]) }], output: "Number", colour: "#ff8c1a" });
  defs.push({ type: "n_op", message0: "%1 %2 %3", args0: [{ type: "input_value", name: "A", check: "Number" }, { type: "field_dropdown", name: "OP", options: [["+", "+"], ["−", "-"], ["×", "*"], ["÷", "/"]] }, { type: "input_value", name: "B", check: "Number" }], inputsInline: true, output: "Number", colour: BC.num });
  B.defineBlocksWithJsonArray(defs);
}
// 工具箱（左邊分類，跟 Scratch 一樣用顏色分）
function bkToolbox() {
  const num = (v) => ({ shadow: { type: "n_num", fields: { N: v } } });
  const withNums = (tbl, pre, id) => { const def = tbl[id], inputs = {}; for (const p of def.p) if (p.t === "n") inputs[p.k] = num(p.d); return { kind: "block", type: pre + id, inputs }; };
  return { kind: "categoryToolbox", contents: [
    { kind: "category", name: "事件", colour: BC.ev, contents: Object.keys(MB.ev).map((id) => withNums(MB.ev, "ev_", id)) },
    { kind: "category", name: "行為", colour: BC.act, contents: Object.keys(MB.act).filter((id) => !["wait", "flag", "cset"].includes(id)).map((id) => withNums(MB.act, "act_", id)) },
    { kind: "category", name: "控制", colour: BC.ctrl, contents: [{ kind: "block", type: "x_if" }, { kind: "block", type: "x_repeat", inputs: { N: num(3) } }, withNums(MB.act, "act_", "wait"), withNums(MB.act, "act_", "flag"), withNums(MB.act, "act_", "cset")] },
    { kind: "category", name: "條件", colour: BC.cond, contents: [...Object.keys(MB.cond).map((id) => withNums(MB.cond, "cond_", id)), { kind: "block", type: "c_and" }, { kind: "block", type: "c_or" }, { kind: "block", type: "c_not" }] },
    { kind: "category", name: "數值", colour: BC.num, contents: [{ kind: "block", type: "n_num" }, { kind: "block", type: "n_var" }, { kind: "block", type: "n_op", inputs: { A: num(1), B: num(1) } }] },
  ] };
}
// ---- 模組 JSON → Blockly 積木
function bkNumState(v) {
  if (v && typeof v === "object") {
    if (v.op) return { block: { type: "n_op", fields: { OP: v.op }, inputs: { A: bkNumState(v.a), B: bkNumState(v.b) } } };
    const varB = { block: { type: "n_var", fields: { V: v.v } } }, k = v.k ?? 1, b = v.b ?? 0;   // 舊格式 b＋k×變數 → 算式積木
    const mul = k === 1 ? varB : { block: { type: "n_op", fields: { OP: "*" }, inputs: { A: { shadow: { type: "n_num", fields: { N: k } } }, B: varB } } };
    return b ? { block: { type: "n_op", fields: { OP: "+" }, inputs: { A: { shadow: { type: "n_num", fields: { N: b } } }, B: mul } } } : mul;
  }
  return { shadow: { type: "n_num", fields: { N: Number(v) || 0 } } };
}
function bkBlockState(tbl, pre, key, o) {
  const id = o[key], def = tbl[id]; if (!def) return null;
  const fields = {}, inputs = {};
  for (const p of def.p) { if (p.t === "n") inputs[p.k] = bkNumState(o[p.k] ?? p.d); else fields[p.k] = o[p.k] ?? p.d; }
  return { type: pre + id, fields, inputs };
}
function bkCondState(c) {
  let s = c.c === "any" ? (c.of ?? []).map((x) => bkCondState(x)).reduce((a, b) => (a ? { type: "c_or", inputs: { A: { block: a }, B: { block: b } } } : b), null) : bkBlockState(MB.cond, "cond_", "c", c);
  if (c.neg && s) s = { type: "c_not", inputs: { A: { block: s } } };
  return s;
}
function bkAnd(list) { return list.map(bkCondState).filter(Boolean).reduce((a, b) => (a ? { type: "c_and", inputs: { A: { block: a }, B: { block: b } } } : b), null); }
function bkStack(list) {
  /** @type {any} */ let first = null; /** @type {any} */ let cur = null;
  for (const a of list ?? []) {
    /** @type {any} */ let s;
    if (a.a === "if") { s = { type: "x_if", inputs: {} }; const c = bkAnd(a.if ?? []); if (c) s.inputs.IF = { block: c }; const d = bkStack(a.do), e = bkStack(a.else); if (d) s.inputs.DO = { block: d }; if (e) s.inputs.ELSE = { block: e }; }
    else if (a.a === "repeat") { s = { type: "x_repeat", inputs: { N: bkNumState(a.n) } }; const d = bkStack(a.do); if (d) s.inputs.DO = { block: d }; }
    else s = bkBlockState(MB.act, "act_", "a", a);
    if (!s) continue;
    if (!first) first = s; else cur.next = { block: s };
    cur = s;
  }
  return first;
}
function bkFromMod(m) {
  const blocks = m.rules.map((r, i) => { const s = bkBlockState(MB.ev, "ev_", "e", r.on); if (!s) return null; s.fields.WHO = r.who; s.x = 20; s.y = 20 + i * 260; const c = bkAnd(r.if ?? []); if (c) s.inputs.IF = { block: c }; const d = bkStack(r.do); if (d) s.inputs.DO = { block: d }; return s; }).filter(Boolean);
  return { blocks: { languageVersion: 0, blocks } };
}
// ---- Blockly 積木 → 模組 JSON（之後再過 modValidate；結構超過限制的地方記在 warn）
function bkNum(b) {
  if (!b) return 0;
  if (b.type === "n_num") return Number(b.getFieldValue("N")) || 0;
  if (b.type === "n_var") return { v: b.getFieldValue("V"), k: 1, b: 0 };
  if (b.type === "n_op") return bkSimplify({ op: b.getFieldValue("OP"), a: bkNum(b.getInputTargetBlock("A")), b: bkNum(b.getInputTargetBlock("B")) });
  return 0;
}
// 12-04 測試發現：「基本值＋倍數×變數」轉成積木再轉回來會變成算式，手機卡片就不能再用滑桿改 → 認得這兩種形狀就轉回 { v, k, b }
function bkSimplify(o) {
  const isV = (x) => x && typeof x === "object" && x.v && !x.op && (x.k ?? 1) === 1 && !x.b, num = (x) => typeof x === "number";
  const kv = (x) => x && typeof x === "object" && x.v && !x.op && !x.b ? { v: x.v, k: x.k ?? 1 } : x?.op === "*" && num(x.a) && isV(x.b) ? { v: x.b.v, k: x.a } : x?.op === "*" && isV(x.a) && num(x.b) ? { v: x.a.v, k: x.b } : null;
  if (o.op === "*") { const t = kv(o); if (t) return { v: t.v, k: t.k, b: 0 }; }
  if (o.op === "+") { const L = num(o.a) ? kv(o.b) : num(o.b) ? kv(o.a) : null; if (L) return { v: L.v, k: L.k, b: num(o.a) ? o.a : o.b }; }
  return o;
}
function bkFields(b, def, key, id) { const o = { [key]: id }; for (const p of def.p) o[p.k] = p.t === "n" ? bkNum(b.getInputTargetBlock(p.k)) : b.getFieldValue(p.k); return o; }
function bkConds(b, warn) {   // 回傳「全部成立」的條件清單（且＝攤平；或＝any；不是＝neg）
  if (!b) return [];
  if (b.type === "c_and") return [...bkConds(b.getInputTargetBlock("A"), warn), ...bkConds(b.getInputTargetBlock("B"), warn)];
  if (b.type === "c_not") { const x = bkConds(b.getInputTargetBlock("A"), warn); if (x.length !== 1) { warn.push("「不是」裡面只能放一個條件"); return x; } return [{ ...x[0], neg: !x[0].neg }]; }
  if (b.type === "c_or") { const of = [...bkConds(b.getInputTargetBlock("A"), warn), ...bkConds(b.getInputTargetBlock("B"), warn)].flatMap((x) => (x.c === "any" && !x.neg ? x.of : [x])); if (of.some((x) => x.c === "any")) warn.push("「或」裡面不能再放「不是（…或…）」"); return [{ c: "any", of: of.filter((x) => x.c !== "any") }]; }
  const id = b.type.replace(/^cond_/, ""); return MB.cond[id] ? [bkFields(b, MB.cond[id], "c", id)] : [];
}
function bkActs(b, warn, depth) {
  const out = [];
  for (; b; b = b.getNextBlock()) {
    if (b.type === "x_if" || b.type === "x_repeat") {
      if (depth > 0) { warn.push("分支／重複裡面不能再放分支或重複（手機也要能改），裡面那個先略過"); continue; }
      if (b.type === "x_if") out.push({ a: "if", if: bkConds(b.getInputTargetBlock("IF"), warn), do: bkActs(b.getInputTargetBlock("DO"), warn, 1), else: bkActs(b.getInputTargetBlock("ELSE"), warn, 1) });
      else out.push({ a: "repeat", n: bkNum(b.getInputTargetBlock("N")), do: bkActs(b.getInputTargetBlock("DO"), warn, 1) });
      continue;
    }
    const id = b.type.replace(/^act_/, ""); if (MB.act[id]) out.push(bkFields(b, MB.act[id], "a", id));
  }
  return out;
}
function bkToMod() {
  const warn = [], m = MODS.cur, rules = [];
  const tops = BK.ws.getTopBlocks(true).filter((b) => b.type.startsWith("ev_"));
  if (BK.ws.getTopBlocks(false).some((b) => !b.type.startsWith("ev_"))) warn.push("有積木沒有接在任何「當…」下面，不會生效");
  for (const b of tops) { const id = b.type.replace(/^ev_/, ""); rules.push({ who: b.getFieldValue("WHO"), on: bkFields(b, MB.ev[id], "e", id), if: bkConds(b.getInputTargetBlock("IF"), warn), do: bkActs(b.getInputTargetBlock("DO"), warn, 0) }); }
  const { mod, warn: w2 } = modValidate({ ...m, rules });
  return { mod, warn: [...warn, ...w2] };
}
// 12-04 學 Blockly 官方做法：拖的當下就在積木上掛 ⚠ 警告（超過上限、巢狀、沒接上），不用等套用／存檔才被默默略過
function bkCheck() {
  const ws = BK.ws; if (!ws) return 0;
  const W = new Map(), add = (b, t) => { if (!W.has(b)) W.set(b, []); W.get(b).push(t); };
  const chain = (b) => { const L = []; for (; b; b = b.getNextBlock()) L.push(b); return L; };
  const leaves = (b) => !b ? 0 : b.type === "c_and" || b.type === "c_or" ? leaves(b.getInputTargetBlock("A")) + leaves(b.getInputTargetBlock("B")) : b.type === "c_not" ? leaves(b.getInputTargetBlock("A")) : 1;
  const ctl = (b) => b.type === "x_if" || b.type === "x_repeat";
  let nRule = 0;
  for (const t of ws.getTopBlocks(true)) {
    if (!t.type.startsWith("ev_")) { add(t, "沒有接在任何「當…」下面，不會生效"); continue; }
    if (++nRule > MOD_LIM.rules) add(t, `規則最多 ${MOD_LIM.rules} 條，這條會被略過`);
    if (leaves(t.getInputTargetBlock("IF")) > MOD_LIM.conds) add(t, `條件最多 ${MOD_LIM.conds} 個，多的會被略過`);
    const L = chain(t.getInputTargetBlock("DO"));
    if (!L.length) add(t, "「就」下面還沒有行為，這條不會生效");
    if (L.length > MOD_LIM.acts) add(t, `「就」下面最多 ${MOD_LIM.acts} 個積木（如果、重複各算 1 個），第 ${MOD_LIM.acts + 1} 個起會被略過`);
    if (L.filter(ctl).length > MOD_LIM.branches) add(t, `每條規則最多 ${MOD_LIM.branches} 個如果／重複`);
    for (const b of L.filter(ctl)) {
      if (b.type === "x_if" && leaves(b.getInputTargetBlock("IF")) > MOD_LIM.conds) add(b, `條件最多 ${MOD_LIM.conds} 個`);
      for (const k of b.type === "x_if" ? ["DO", "ELSE"] : ["DO"]) {
        const I = chain(b.getInputTargetBlock(k));
        if (I.length > MOD_LIM.acts) add(b, `裡面最多 ${MOD_LIM.acts} 個積木，多的會被略過`);
        for (const x of I) if (ctl(x)) add(x, "如果／重複裡面不能再放如果或重複（手機也要能改），這個會被略過");
      }
    }
  }
  for (const b of ws.getAllBlocks(false)) {
    if (b.type === "c_not" && b.getInputTargetBlock("A")?.type === "c_and") add(b, "「不是」裡面只能放一個條件（或用「或」）");
    const w = W.get(b); b.setWarningText(w ? "⚠ " + w.join("\n⚠ ") : null);
  }
  const bad = W.size;
  $("bkMsg").textContent = bad ? `⚠ 有 ${bad} 個積木有問題，點積木上的 ⚠ 看原因（規則 ${nRule}/${MOD_LIM.rules}）` : `規則 ${nRule}/${MOD_LIM.rules}。從左邊拖積木出來；改好按「套用回卡片」或直接「進測試房間」。`;
  return bad;
}
// ---- 畫面
function bkOpen() {
  modSync();
  if (!BK.el) {
    const d = document.createElement("div"); d.id = "modBk";
    d.style.cssText = "position:fixed;inset:0;z-index:80;background:#111;display:flex;flex-direction:column;font-family:Cubic11,'Noto Sans TC',sans-serif";
    d.innerHTML = `<div style="display:flex;gap:8px;align-items:center;padding:6px 10px;background:#1d221c;border-bottom:3px solid #4a5a3a;flex-wrap:wrap"><b style="color:#f3e9d2" id="bkTitle"></b><button class="mbtn" id="bkApply"></button><button class="mbtn" id="bkTest"></button><button class="mbtn" id="bkClose"></button><span id="bkMsg" style="color:#ffd25a;font-size:14px"></span></div><div id="bkArea" style="flex:1;position:relative"></div>`;
    document.body.appendChild(d); BK.el = d;
    $("bkTitle").textContent = "🧩 拖拉積木（Scratch 風格）"; $("bkApply").textContent = "✓ 套用回卡片"; $("bkTest").textContent = "▶ 進測試房間"; $("bkClose").textContent = "✕ 不套用";
    $("bkClose").onclick = () => { d.style.display = "none"; };
    const apply = () => { const { mod, warn } = bkToMod(); MODS.cur = mod; MODS.curId = MODS.curId || ""; modRender(); modMsg(`🧩 已從拖拉積木套用（${mod.rules.length} 條規則）${warn.length ? "　⚠ " + warn[0] : ""}`); return { mod, warn }; };
    $("bkApply").onclick = () => { apply(); d.style.display = "none"; };
    $("bkTest").onclick = () => { if (NET.role) { $("bkMsg").textContent = "⚠ 連線房間裡不能測試模組，先離開房間再測"; return; } const { mod } = apply(); if (!mod.rules.length) { $("bkMsg").textContent = "⚠ 還沒有可以用的規則"; return; } d.style.display = "none"; const ed = $("modEd"); if (ed) ed.style.display = "none"; modStart(mod, true); };
  }
  BK.el.style.display = "flex"; $("bkMsg").textContent = "載入中…";
  bkLoad().then(() => {
    const B = /** @type {any} */ (window).Blockly;
    if (!BK.ws) {
      BK.ws = B.inject("bkArea", { toolbox: bkToolbox(), renderer: "zelos", trashcan: true, zoom: { controls: true, wheel: true, startScale: 0.75 }, grid: { spacing: 24, length: 2, colour: "#2a2f2a", snap: true }, move: { scrollbars: true, drag: true, wheel: true } });
      let tm = 0; BK.ws.addChangeListener((e) => { if (e.isUiEvent) return; clearTimeout(tm); tm = setTimeout(bkCheck, 150); });   /* 12-04 拖完就檢查 */
    }
    BK.ws.clear(); B.serialization.workspaces.load(bkFromMod(MODS.cur), BK.ws); BK.ws.cleanUp();   /* 規則由上往下排整齊，不會疊在一起 */
    bkCheck();
    B.svgResize(BK.ws);
  }).catch((e) => { $("bkMsg").textContent = "⚠ " + e.message; });
}
// 編輯器上的入口按鈕（電腦才顯示；手機太小不好拖）
function bkButton() {
  if (isTouch || $("modBkBtn")) return; const row = $("modExp")?.parentElement; if (!row) return;
  const b = document.createElement("button"); b.className = "mbtn"; b.id = "modBkBtn"; b.textContent = "🖥 拖拉積木（Scratch 風格）"; b.onclick = bkOpen; row.appendChild(b);
}
export { BC, bkButton };
