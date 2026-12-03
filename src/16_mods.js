import { $, G, TAU, VH, VW, cx } from './00_setup.js';
import { alivePL, banner, startRun, withP } from './04_run.js';
import { addEnemy, goRoom } from './05_rooms.js';
import { burst, damageEnemy, enemyShot } from './06c_damage.js';
import { renderLobby, setState } from './11_panels.js';
// ---------------------------------------------------------------- 12-03 積木模組（封閉測試）
// 玩家不寫程式：一個模組＝幾條「規則」，每條＝事件 → 條件（可疊，全部成立）→ 行為（可串，依序做）。存成 JSON，由這裡的直譯器執行；
// 不跑玩家的程式碼，碰不到帳號、結算、網路。所有積木都在 MB 這張表（RISKS_PLAN 第 5 項），數值一律夾在上下限內（第 3 項硬上限）。
// 有模組的局：不給結晶、不上排行、不算成就、不存「繼續上一局」（G.R.modRun；11_panels endRun 一開頭就轉到 modEnd）。
// 只有封閉測試網址（路徑含 rogue_mod 或 ?modbeta=1）才看得到入口；正式版不顯示。
const MOD_FORMAT = 1;
const MOD_LIM = { rules: 12, conds: 3, acts: 4, execPerSec: 30, bullets: 260, enemies: 12, allies: 8, text: 20, name: 16, desc: 40 };
const MOD_BETA = /rogue_mod/.test(location.pathname) || new URLSearchParams(location.search).get("modbeta") === "1";
// 積木表：k＝參數名、t＝種類（n 數字／s 選項）、lo／hi 上下限、d 預設；zh 是卡片上顯示的字（{參數} 會換成值）
const MB = {
  ev: {
    start: { zh: "戰鬥開始時", p: [] },
    every: { zh: "每隔 {sec} 秒", p: [{ k: "sec", t: "n", lo: 1, hi: 60, d: 5, u: "秒" }] },
    hpBelow: { zh: "生命低於 {pct}% 時（只一次）", p: [{ k: "pct", t: "n", lo: 5, hi: 95, d: 30, u: "%" }] },
    hurt: { zh: "受到傷害時", p: [] },
    kill: { zh: "擊殺敵人時", p: [], only: "player" },
  },
  cond: {
    chance: { zh: "機率 {pct}%", p: [{ k: "pct", t: "n", lo: 1, hi: 100, d: 20, u: "%" }] },
    hp: { zh: "{who}生命低於 {pct}%", p: [{ k: "who", t: "s", o: { self: "自己", foe: "對手" }, d: "self" }, { k: "pct", t: "n", lo: 5, hi: 95, d: 50, u: "%" }] },
    count: { zh: "場上{what}少於 {n} 個", p: [{ k: "what", t: "s", o: { mine: "我的召喚物", foes: "敵人" }, d: "mine" }, { k: "n", t: "n", lo: 1, hi: 12, d: 5, u: "個" }] },
  },
  act: {
    bullets: { zh: "發射彈幕 {n} 發（{aim}・{kind}）", p: [{ k: "n", t: "n", lo: 1, hi: 24, d: 8, u: "發" }, { k: "aim", t: "s", o: { ring: "一圈", aim: "瞄準對手", fan: "扇形" }, d: "ring" },
      { k: "kind", t: "s", o: { fire: "火球", ice: "冰彈（減速）", plain: "光彈" }, d: "fire" }, { k: "speed", t: "n", lo: 80, hi: 420, d: 200, u: "速度" }, { k: "dmg", t: "n", lo: 1, hi: 3, d: 1, u: "傷害" }] },
    summon: { zh: "召喚 {n} 隻{type}（{dur} 秒）", p: [{ k: "type", t: "s", o: { slime: "史萊姆", bat: "蝙蝠", skel: "骷髏", spark: "火花精靈" }, d: "skel" }, { k: "n", t: "n", lo: 1, hi: 5, d: 1, u: "隻" },
      { k: "dur", t: "n", lo: 3, hi: 60, d: 15, u: "秒" }] },
    heal: { zh: "{who}回復 {amt}", p: [{ k: "who", t: "s", o: { self: "自己", team: "全隊" }, d: "self" }, { k: "amt", t: "n", lo: 1, hi: 10, d: 2, u: "（玩家＝顆心、Boss＝%）" }] },
    speed: { zh: "{who}速度 ×{mul}（{dur} 秒）", p: [{ k: "who", t: "s", o: { self: "自己", foe: "對手" }, d: "self" }, { k: "mul", t: "n", lo: 0.5, hi: 2, d: 1.5, step: 0.1, u: "倍" }, { k: "dur", t: "n", lo: 0, hi: 60, d: 0, u: "秒（0＝一直）" }] },
    power: { zh: "{who}攻擊力 ×{mul}（{dur} 秒）", p: [{ k: "who", t: "s", o: { self: "自己" }, d: "self" }, { k: "mul", t: "n", lo: 0.5, hi: 3, d: 1.5, step: 0.1, u: "倍" }, { k: "dur", t: "n", lo: 0, hi: 60, d: 5, u: "秒（0＝一直）" }] },
    hit: { zh: "對{who}造成 {amt} 傷害", p: [{ k: "who", t: "s", o: { foe: "對手", foes: "所有敵人" }, d: "foe" }, { k: "amt", t: "n", lo: 1, hi: 50, d: 10, u: "傷害" }] },
    say: { zh: "顯示「{msg}」", p: [{ k: "msg", t: "t", d: "火焰的怒吼！" }] },
  },
};
// 數值可以是固定數字，或「變數×倍數＋基本值」：{ v: "lost"（已損失血量 %）| "time"（戰鬥秒數）| "kills"（擊殺數）, k, b }
const MOD_VARS = { lost: "已損失血量 %", time: "戰鬥秒數", kills: "擊殺數" };
const MOD_PN = { sec: "間隔", pct: "百分比", n: "數量", speed: "子彈速度", dmg: "每發傷害", dur: "持續", amt: "數值", mul: "倍率" };   // 滑桿上的參數名稱
const MOD_SUMMON = { slime: "slime", bat: "icebat", skel: "archer", spark: "firewisp" };
const MOD_KIND = { fire: "#ff7a3a", ice: "#9adfff", plain: "#ffe14a" };
// ---------------------------------------------------------------- 範本（主人示意圖 01、03＋一個沒預先設計的）
const MOD_TEMPLATES = [
  { format: 1, name: "火球 Boss", desc: "每 5 秒噴一圈火球，血少於 30% 會狂暴", boss: { floor: 1, hp: 1 }, rules: [
    { who: "boss", on: { e: "every", sec: 5 }, if: [], do: [{ a: "bullets", n: 8, aim: "ring", kind: "fire", speed: 200, dmg: 1 }] },
    { who: "boss", on: { e: "hpBelow", pct: 30 }, if: [], do: [{ a: "speed", who: "self", mul: 1.5, dur: 0 }, { a: "summon", type: "spark", n: 3, dur: 20 }, { a: "say", msg: "我生氣了！" }] }] },
  { format: 1, name: "亡靈召喚師", desc: "擊殺敵人有 20% 機率召喚友方骷髏", boss: { floor: 1, hp: 1 }, rules: [
    { who: "player", on: { e: "kill" }, if: [{ c: "chance", pct: 20 }, { c: "count", what: "mine", n: 5 }], do: [{ a: "summon", type: "skel", n: 1, dur: 15 }] },
    { who: "player", on: { e: "start" }, if: [], do: [{ a: "summon", type: "skel", n: 2, dur: 15 }] }] },
  { format: 1, name: "越打越痛", desc: "Boss 每 3 秒的彈幕數量跟著損失的血量變多", boss: { floor: 2, hp: 1.2 }, rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: { v: "lost", k: 0.2, b: 4 }, aim: "aim", kind: "ice", speed: 220, dmg: 1 }] },
    { who: "player", on: { e: "hurt" }, if: [{ c: "chance", pct: 50 }], do: [{ a: "power", who: "self", mul: 1.5, dur: 4 }, { a: "say", msg: "反擊！" }] }] },
];
// ---------------------------------------------------------------- 檢查器：不合規的直接修正或丟掉（回傳乾淨的模組＋問題清單）
const MOD_BAD = ["\u5e79\u4f60", "\u5e79\u59b3", "\u64cd\u4f60", "\u5c44", "\u5c4c", "\u96de\u5df4", "\u9e21\u5df4", "\u808f", "\u5a4a", "fuck", "shit", "bitch", "cunt", "nigg"];   // 用 \u 寫，翻譯工具才不會把它換成英文
function modText(s, n) { s = String(s ?? "").replace(/<[^>]*>/g, "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n); return MOD_BAD.some((w) => s.toLowerCase().includes(w)) ? "" : s; }
function modNum(v, p, warn) {
  if (v && typeof v === "object") { const k = MOD_VARS[v.v] ? v.v : "lost"; return { v: k, k: Math.max(-5, Math.min(5, Number(v.k) || 0)), b: Math.max(p.lo, Math.min(p.hi, Number(v.b) || p.lo)) }; }
  let x = Number(v); if (!Number.isFinite(x)) { warn.push(`${p.k} 不是數字，改成 ${p.d}`); x = p.d; }
  if (x < p.lo || x > p.hi) { warn.push(`${p.k} 超出範圍，夾到 ${p.lo}～${p.hi}`); x = Math.max(p.lo, Math.min(p.hi, x)); }
  return Math.round(x * 100) / 100;
}
function modBlock(table, id, src, warn) {
  const def = table[id]; if (!def) return null; const o = {};
  for (const p of def.p) { const v = src?.[p.k]; o[p.k] = p.t === "n" ? modNum(v ?? p.d, p, warn) : p.t === "t" ? (modText(v ?? p.d, MOD_LIM.text) || "…") : (p.o[v] ? v : p.d); }
  return o;
}
function modValidate(m) {
  const warn = [], out = { format: MOD_FORMAT, name: modText(m?.name, MOD_LIM.name) || "未命名模組", desc: modText(m?.desc, MOD_LIM.desc), boss: { floor: [1, 2, 3].includes(Number(m?.boss?.floor)) ? Number(m.boss.floor) : 1, hp: Math.max(0.5, Math.min(3, Number(m?.boss?.hp) || 1)) }, rules: [] };
  if (m?.format && m.format > MOD_FORMAT) warn.push("這個模組是用比較新的版本做的，有些積木可能不支援");
  for (const r of (Array.isArray(m?.rules) ? m.rules : []).slice(0, MOD_LIM.rules)) {
    const who = r?.who === "player" ? "player" : "boss", e = r?.on?.e; if (!MB.ev[e]) { warn.push(`不認得的事件 ${e}，整條規則略過`); continue; }
    if (MB.ev[e].only && MB.ev[e].only !== who) { warn.push(`「${MB.ev[e].zh}」只能用在玩家身上`); continue; }
    const on = { e, ...modBlock(MB.ev, e, r.on, warn) };
    const cond = (Array.isArray(r.if) ? r.if : []).slice(0, MOD_LIM.conds).map((c) => MB.cond[c?.c] ? { c: c.c, ...modBlock(MB.cond, c.c, c, warn) } : null).filter(Boolean);
    const acts = (Array.isArray(r.do) ? r.do : []).slice(0, MOD_LIM.acts).map((a) => MB.act[a?.a] ? { a: a.a, ...modBlock(MB.act, a.a, a, warn) } : null).filter(Boolean);
    if (!acts.length) { warn.push("有一條規則沒有行為，略過"); continue; }
    out.rules.push({ who, on, if: cond, do: acts });
  }
  if ((m?.rules?.length ?? 0) > MOD_LIM.rules) warn.push(`規則最多 ${MOD_LIM.rules} 條，多的略過`);
  return { mod: out, warn };
}
// ---------------------------------------------------------------- 直譯器
function modVal(v, R, owner) {
  if (!v || typeof v !== "object") return v;
  const x = v.v === "time" ? R.t : v.v === "kills" ? G.R.kills : owner ? Math.round(100 * (1 - Math.max(0, owner.hp) / owner.maxHp)) : 0;
  return v.b + v.k * x;
}
function modOwner(R, who) { return who === "boss" ? G.enemies.find((e) => e.boss && !e.dead) : G.ME; }
function modFoe(who, owner) {
  if (who === "boss") { let best = null, bd = 1e9; for (const p of alivePL()) { const d = Math.hypot(p.x - owner.x, p.y - owner.y); if (d < bd) { bd = d; best = p; } } return best; }
  let best = null, bd = 1e9; for (const e of G.enemies) if (!e.dead && !e.modAlly && e.spawn <= 0) { const d = Math.hypot(e.x - owner.x, e.y - owner.y); if (d < bd) { bd = d; best = e; } } return best;
}
function modCond(c, rule, owner, R) {
  if (c.c === "chance") return Math.random() * 100 < c.pct;
  if (c.c === "hp") { const t = c.who === "foe" ? modFoe(rule.who, owner) : owner; return !!t && t.hp / t.maxHp * 100 < c.pct; }
  if (c.c === "count") { const n = c.what === "mine" ? (rule.who === "boss" ? G.enemies.filter((e) => !e.dead && e.modSum).length : R.allies.length) : G.enemies.filter((e) => !e.dead && !e.boss).length; return n < c.n; }
  return false;
}
function modFire(e, ctx = {}) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  for (const rule of R.mod.rules) {
    if (rule.on.e !== e || (ctx.who && rule.who !== ctx.who)) continue;
    const owner = modOwner(R, rule.who); if (!owner) continue;
    if (e === "hurt") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd[k] ?? 0) > R.t) continue; R.hurtCd[k] = R.t + 0.5; }   // 受傷事件每條規則最快 0.5 秒一次
    if (!rule.if.every((c) => modCond(c, rule, owner, R))) continue;
    for (const a of rule.do) { if (R.exec >= MOD_LIM.execPerSec) { R.capHit++; return; } R.exec++; try { modAct(a, rule, owner, R); } catch (err) { R.err = String(err).slice(0, 80); } }
  }
}
function modAct(a, rule, owner, R) {
  const isBoss = rule.who === "boss";
  if (a.a === "bullets") {
    const n = Math.max(1, Math.min(24, Math.round(modVal(a.n, R, owner)))), foe = modFoe(rule.who, owner), base = foe ? Math.atan2(foe.y - owner.y, foe.x - owner.x) : 0, col = MOD_KIND[a.kind];
    const spd = Math.max(80, Math.min(420, modVal(a.speed, R, owner))), dmg = Math.max(1, Math.min(3, Math.round(modVal(a.dmg, R, owner))));
    for (let i = 0; i < n; i++) {
      if (G.bullets.length >= MOD_LIM.bullets) { R.capHit++; break; }
      const ang = a.aim === "ring" ? (i / n) * TAU : a.aim === "fan" ? base + (i - (n - 1) / 2) * 0.18 : base + (i - (n - 1) / 2) * 0.05;
      if (isBoss) enemyShot(owner, ang, spd, dmg, 7, col, a.kind === "ice" ? { slow: 1.2 } : {});
      else G.bullets.push({ x: owner.x + Math.cos(ang) * 16, y: owner.y + Math.sin(ang) * 16, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 6, dmg: 6 * dmg * (owner.dmgMul ?? 1) * (R.pow ?? 1), crit: false, own: "p", life: 1.6, pierce: 0, bounce: 0, chain: 0, ignite: a.kind === "fire", chill: a.kind === "ice" ? 1 : 0, homing: 0, blast: 0, color: col, hit: new Set(), pp: owner });
    }
  } else if (a.a === "summon") {
    const n = Math.max(1, Math.min(5, Math.round(modVal(a.n, R, owner)))), dur = Math.max(3, Math.min(60, modVal(a.dur, R, owner)));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * TAU, x = Math.max(60, Math.min(VW - 60, owner.x + Math.cos(ang) * 50)), y = Math.max(60, Math.min(VH - 60, owner.y + Math.sin(ang) * 50));
      if (isBoss) {
        if (G.enemies.filter((e) => !e.dead && e.modSum).length >= MOD_LIM.enemies) { R.capHit++; break; }
        const t = MOD_SUMMON[a.type] && DATA.enemies[MOD_SUMMON[a.type]] ? MOD_SUMMON[a.type] : "slime";
        const e = addEnemy(t, x, y, Math.random, { noElite: true, noTp: true }); const q = e ?? G.enemies[G.enemies.length - 1]; if (q) { q.modSum = true; q.modT = dur; }
      } else {
        if (R.allies.length >= MOD_LIM.allies) { R.capHit++; break; }
        R.allies.push({ x, y, t: dur, cd: 0.4, type: a.type, hp: 3 }); burst(x, y, "#9af0a8", 10);
      }
    }
  } else if (a.a === "heal") {
    const amt = Math.max(1, Math.min(10, modVal(a.amt, R, owner)));
    if (isBoss) { owner.hp = Math.min(owner.maxHp, owner.hp + owner.maxHp * amt / 100); G.texts.push({ x: owner.x, y: owner.y - 40, t: `+${Math.round(amt)}%`, c: "#7aff9a", life: 1 }); }
    else for (const p of a.who === "team" ? alivePL() : [owner]) { p.hp = Math.min(p.maxHp, p.hp + Math.round(amt)); G.texts.push({ x: p.x, y: p.y - 36, t: `+${Math.round(amt)} ❤`, c: "#7aff9a", life: 1 }); }
  } else if (a.a === "speed") {
    const t = a.who === "foe" ? modFoe(rule.who, owner) : owner; if (!t) return; const mul = Math.max(0.5, Math.min(2, modVal(a.mul, R, owner))), dur = Math.max(0, Math.min(60, modVal(a.dur, R, owner)));
    if (t.modBaseSpd == null) t.modBaseSpd = t.speed; t.speed = t.modBaseSpd * mul; t.modSpdT = dur > 0 ? dur : Infinity;
    G.texts.push({ x: t.x, y: t.y - 44, t: mul >= 1 ? "⚡ 加速" : "🐌 減速", c: "#ffd25a", life: 1 });
  } else if (a.a === "power") {
    const mul = Math.max(0.5, Math.min(3, modVal(a.mul, R, owner))), dur = Math.max(0, Math.min(60, modVal(a.dur, R, owner)));
    if (isBoss) { owner.modPow = mul; owner.modPowT = dur > 0 ? dur : Infinity; } else { R.pow = mul; R.powT = dur > 0 ? dur : Infinity; if (owner.modDmgBase == null) owner.modDmgBase = owner.dmgMul; owner.dmgMul = owner.modDmgBase * mul; }
    G.texts.push({ x: owner.x, y: owner.y - 50, t: `💪 攻擊 ×${mul}`, c: "#ff9a6a", life: 1 });
  } else if (a.a === "hit") {
    const amt = Math.max(1, Math.min(50, modVal(a.amt, R, owner)));
    const list = isBoss ? alivePL() : a.who === "foes" ? G.enemies.filter((e) => !e.dead && !e.boss) : [modFoe(rule.who, owner)].filter(Boolean);
    for (const t of list) { if (isBoss) withP(t, () => { G.P.hp -= Math.max(1, Math.round(amt / 10)); burst(t.x, t.y, "#ff4a4a", 10); if (G.P.hp <= 0) G.P.hp = 1; }); else damageEnemy(t, amt, false, "mod"); }
  } else if (a.a === "say") {
    G.texts.push({ x: owner.x, y: owner.y - 60, t: a.msg, c: "#fff2b0", life: 2 });
  }
}
// 每格畫面呼叫（13_update）：計時事件、生命門檻、召喚物壽命、友方單位、每秒執行次數歸零
function modTick(dt) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  R.t += dt; R.secT += dt; if (R.secT >= 1) { R.secT = 0; R.exec = 0; }
  for (let k = 0; k < R.mod.rules.length; k++) {
    const rule = R.mod.rules[k], owner = modOwner(R, rule.who); if (!owner) continue;
    if (rule.on.e === "every") { R.timer[k] = (R.timer[k] ?? 0) + dt; if (R.timer[k] >= rule.on.sec) { R.timer[k] = 0; modFireOne(rule, owner, R); } }
    else if (rule.on.e === "hpBelow" && !R.done[k] && owner.hp / owner.maxHp * 100 < rule.on.pct) { R.done[k] = true; modFireOne(rule, owner, R); }
  }
  for (const e of G.enemies) {
    if (e.modSum && !e.dead) { e.modT -= dt; if (e.modT <= 0) { e.dead = true; burst(e.x, e.y, "#888", 8); } }
    if (e.modSpdT != null) { e.modSpdT -= dt; if (e.modSpdT <= 0) { e.speed = e.modBaseSpd; e.modSpdT = null; } }
    if (e.modPowT != null) { e.modPowT -= dt; if (e.modPowT <= 0) { e.modPow = 1; e.modPowT = null; } }
  }
  const P = G.ME;
  if (P && P.modSpdT != null) { P.modSpdT -= dt; if (P.modSpdT <= 0) { P.speed = P.modBaseSpd; P.modSpdT = null; } }
  if (R.powT != null) { R.powT -= dt; if (R.powT <= 0) { R.pow = 1; R.powT = null; if (P && P.modDmgBase != null) P.dmgMul = P.modDmgBase; } }
  // 友方單位：走向最近的敵人，碰到就每 0.6 秒打一下
  for (const u of R.allies) {
    u.t -= dt; u.cd -= dt; let tgt = null, bd = 1e9;
    for (const e of G.enemies) if (!e.dead && e.spawn <= 0) { const d = Math.hypot(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; tgt = e; } }
    if (tgt) { if (bd > tgt.r + 10) { u.x += (tgt.x - u.x) / bd * 140 * dt; u.y += (tgt.y - u.y) / bd * 140 * dt; } else if (u.cd <= 0) { u.cd = 0.6; damageEnemy(tgt, 6 * (P?.dmgMul ?? 1), false, "mod"); burst(tgt.x, tgt.y, "#c8ffc8", 4); } }
    else if (P) { const d = Math.hypot(P.x - u.x, P.y - u.y); if (d > 40) { u.x += (P.x - u.x) / d * 120 * dt; u.y += (P.y - u.y) / d * 120 * dt; } }
  }
  R.allies = R.allies.filter((u) => u.t > 0);
  // Boss 打倒 → 結算
  if (R.bossSeen && !G.enemies.some((e) => e.boss && !e.dead) && !R.endT) R.endT = R.t + 1.5;
  if (G.enemies.some((e) => e.boss && !e.dead)) R.bossSeen = true;
  if (R.endT && R.t >= R.endT) modEnd(true);
}
function modFireOne(rule, owner, R) {
  if (!rule.if.every((c) => modCond(c, rule, owner, R))) return;
  for (const a of rule.do) { if (R.exec >= MOD_LIM.execPerSec) { R.capHit++; return; } R.exec++; try { modAct(a, rule, owner, R); } catch (err) { R.err = String(err).slice(0, 80); } }
}
// Boss 攻擊力倍率（enemyShot 那邊乘上）
function modBossPow(e) { return e?.modPow ?? 1; }
function modDraw(cx) {
  const R = G.R?.modRun; if (!R) return;
  for (const u of R.allies) {
    const blink = u.t < 2 && Math.floor(u.t * 8) % 2 === 0; cx.globalAlpha = blink ? 0.45 : 1;
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(u.x, u.y + 9, 9, 4, 0, 0, TAU); cx.fill();
    cx.fillStyle = u.type === "skel" ? "#e8e4d0" : u.type === "slime" ? "#7ae87a" : u.type === "bat" ? "#9ab8ff" : "#ffb04a";
    cx.fillRect(u.x - 6, u.y - 10, 12, 14); cx.fillStyle = "#1a2a1a"; cx.fillRect(u.x - 4, u.y - 6, 3, 3); cx.fillRect(u.x + 1, u.y - 6, 3, 3);
    cx.fillStyle = "#7aff9a"; cx.fillRect(u.x - 7, u.y - 16, 14 * Math.max(0, Math.min(1, u.t / 15)), 2);
    cx.globalAlpha = 1;
  }
}
// ---------------------------------------------------------------- 測試房間：直接進那一層的王房開打
function modStart(mod) {
  const { mod: m, warn } = modValidate(mod);
  startRun(false, false, true);
  G.R.mult = 0; G.R.ultraFree = true;
  G.R.modRun = { mod: m, t: 0, secT: 0, exec: 0, capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pow: 1, bossSeen: false, endT: 0, id: MODS.curId, startedAt: Date.now() };
  const f = m.boss.floor; G.R.floor = f; G.R.depth = f;
  const c = { x: 4, y: 4, type: "boss", dist: 0, doors: {}, seed: 5150 + f, layout: 0, visited: false, cleared: false, items: [], crateHp: {} };
  c.grid = GEN.roomGrid(0, {}, null, c.seed, "boss");
  G.floorMap = new Map([[GEN.key(c.x, c.y), c]]);
  goRoom(c, null); for (const p of G.PL) p.y = VH - 80;
  for (const e of G.enemies) if (e.boss) { e.hp *= m.boss.hp; e.maxHp *= m.boss.hp; }
  setState("play");
  banner(`🧩 測試模組：${m.name}（不給結晶）`);
  if (warn.length) setTimeout(() => banner("⚠ " + warn[0]), 2800);
  modFire("start");
}
// 結算：不碰帳號、不給結晶、不算成就；有存到伺服器的模組才回報遊玩數字
function modEnd(win) {
  const R = G.R?.modRun; if (!R || R.ended) return; R.ended = true;
  const sec = Math.round(R.t);
  if (R.id) modApi("mod/play", { id: R.id, sec, win: !!win, dev: modDev() }).catch(() => { });
  G.R.modRun = null; const m = R.mod; G.R = null; G.PL = []; G.ME = null; G.P = null;
  setState("lobby"); renderLobby(); modOpen();
  modMsg(`${win ? "🏆 打倒 Boss 了！" : "☠ 倒下了"}（${sec} 秒）${R.capHit ? `　⚠ 有 ${R.capHit} 次碰到效能上限（彈幕／召喚太多被擋下）` : ""}${R.err ? "　⚠ " + R.err : ""}`);
  MODS.cur = m;
}
// ---------------------------------------------------------------- 伺服器（邀請碼、存模組、遊玩數字）
async function modApi(op, body) {
  const r = await fetch("/api/abyss/" + op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || "連不到伺服器"); return j;
}
function modDev() { let d = localStorage.getItem("abyss_mod_dev"); if (!/^[0-9a-f]{16}$/.test(d || "")) { d = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("abyss_mod_dev", d); } return d; }
const MODS = { cur: null, curId: "", code: localStorage.getItem("abyss_mod_code") || "", el: null };
// ---------------------------------------------------------------- 手機規則卡片編輯器（電腦也能用；拖拉積木版之後用 Blockly 另外做，同一份 JSON）
function modCss() {
  if (document.getElementById("modCss")) return;
  const s = document.createElement("style"); s.id = "modCss";
  s.textContent = `#modEd{position:fixed;inset:0;z-index:60;overflow-y:auto;padding:14px 10px 90px;background:#0b0c14 url() ;display:none;color:var(--paper,#f3e9d2);font-family:Cubic11,"Noto Sans TC",sans-serif}
#modEd .mw{max-width:560px;margin:0 auto}#modEd h2{font-size:22px;margin:4px 0 8px;text-shadow:0 3px 0 #000}#modEd .mrow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}
#modEd input[type=text]{flex:1;min-width:120px;font:inherit;padding:8px;background:#1a1d24;color:#f3e9d2;border:2px solid #3a4250}
#modEd .mcard{background:#1d221c;border:3px solid #4a5a3a;margin:10px 0;padding:8px;box-shadow:0 4px 0 #000;clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px)}
#modEd .blk,#modPick .blk{display:block;width:100%;text-align:left;margin:4px 0;padding:8px 10px;font:inherit;font-size:15px;border:0;cursor:pointer;color:#111;box-shadow:0 3px 0 rgba(0,0,0,.6)}
#modEd .ev,#modPick .ev{background:#ffd25a}#modEd .cd,#modPick .cd{background:#7ac8ff}#modEd .ac,#modPick .ac{background:#c89aff}#modEd .add,#modPick .add{background:#2a2f3a;color:#cfd3c0;border:2px dashed #5a6270}
#modEd .who{font-size:13px;color:#cfd3c0}#modEd .tools button,#modEd .mbtn,#modPick .mbtn{font:inherit;font-size:14px;padding:6px 10px;background:#3a4250;color:#f3e9d2;border:0;box-shadow:0 3px 0 #000;cursor:pointer}
#modEd .big2,#modPick .big2{font:inherit;font-size:18px;padding:10px 14px;background:#3a7a3a;color:#fff;border:0;box-shadow:0 4px 0 #0e3a0e;cursor:pointer}
#modEd .msg{min-height:20px;color:#ffd25a;font-size:14px;margin:6px 0}
#modPick{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.75);display:none;overflow-y:auto;padding:20px 10px}#modPick .mrow{display:flex;gap:8px;margin-top:14px}#modPick h3{margin:4px 0 8px}#modPick .mw{color:#f3e9d2;font-family:Cubic11,"Noto Sans TC",sans-serif;max-width:520px;margin:0 auto;background:#1a1d24;border:3px solid #5a6270;padding:10px}
#modPick label{display:block;margin:10px 0 2px;font-size:14px}#modPick input[type=range]{width:100%}#modPick select{font:inherit;font-size:16px;padding:6px;width:100%}`;
  document.head.appendChild(s);
}
function modEl() {
  if (MODS.el) return MODS.el; modCss();
  const d = document.createElement("div"); d.id = "modEd"; d.innerHTML = `<div class="mw"><div class="mrow"><h2>🧩 積木模組（封閉測試）</h2><button class="mbtn" id="modClose">✕ 回大廳</button></div>
<div class="mrow"><input type="text" id="modName" maxlength="16"><input type="text" id="modDesc" maxlength="40"></div>
<div class="mrow"><span class="who">Boss：</span><select id="modFloor" class="mbtn"><option value="1">第 1 層的王</option><option value="2">第 2 層的王</option><option value="3">第 3 層的王</option></select>
<span class="who">血量 ×</span><select id="modHp" class="mbtn"><option>0.5</option><option selected>1</option><option>1.5</option><option>2</option><option>3</option></select></div>
<div class="mrow"><span class="who">範本：</span><span id="modTpl"></span></div>
<div id="modRules"></div>
<div class="mrow"><button class="blk add" id="modAddB">＋ 新增 Boss 規則</button><button class="blk add" id="modAddP">＋ 新增玩家（職業）規則</button></div>
<div class="msg" id="modMsg"></div>
<div class="mrow"><button class="big2" id="modTest">▶ 進測試房間</button><button class="mbtn" id="modSave">☁ 存到伺服器</button><button class="mbtn" id="modWant">💡 我想要但做不到</button></div>
<div class="who">有模組的局不給結晶、不上排行、不算成就。存到伺服器的模組會記「玩過人數、通關率、平均時間」。</div></div>`;
  document.body.appendChild(d); MODS.el = d; $v("modName").placeholder = "模組名稱"; $v("modDesc").placeholder = "一句簡介";
  const p = document.createElement("div"); p.id = "modPick"; p.innerHTML = `<div class="mw" id="modPickIn"></div>`; document.body.appendChild(p);
  p.onclick = (e) => { if (e.target === p) p.style.display = "none"; };
  $("modClose").onclick = () => { d.style.display = "none"; };
  $("modAddB").onclick = () => modNewRule("boss"); $("modAddP").onclick = () => modNewRule("player");
  $("modTest").onclick = () => { modSync(); d.style.display = "none"; modStart(MODS.cur); };
  $("modSave").onclick = modSave; $("modWant").onclick = modWant;
  for (const id of ["modName", "modDesc", "modFloor", "modHp"]) $(id).onchange = modSync;
  const tp = $("modTpl"); MOD_TEMPLATES.forEach((t) => { const b = document.createElement("button"); b.className = "mbtn"; b.textContent = t.name; b.onclick = () => { MODS.cur = JSON.parse(JSON.stringify(t)); MODS.curId = ""; modRender(); modMsg(`已套用範本「${t.name}」，可以直接進測試房間，或改一改再試`); }; tp.appendChild(b); });
  return d;
}
/** @param {string} id @returns {any} */ function $v(id) { return $(id); }
function modMsg(t) { const m = $("modMsg"); if (m) m.textContent = t; }
function modSync() { const m = MODS.cur; m.name = $v("modName").value; m.desc = $v("modDesc").value; m.boss = { floor: Number($v("modFloor").value), hp: Number($v("modHp").value) }; }
function modFmt(def, o) { return def.zh.replace(/\{(\w+)\}/g, (_, k) => { const p = def.p.find((q) => q.k === k), v = o[k]; if (!p) return ""; if (p.t === "s") return p.o[v] ?? v; if (v && typeof v === "object") return `${v.b}+${MOD_VARS[v.v]}×${v.k}`; return String(v); }); }
function modRender() {
  modEl(); const m = MODS.cur; $v("modName").value = m.name || ""; $v("modDesc").value = m.desc || ""; $v("modFloor").value = String(m.boss?.floor ?? 1); $v("modHp").value = String(m.boss?.hp ?? 1);
  const box = $("modRules"); box.innerHTML = "";
  m.rules.forEach((r, i) => {
    const c = document.createElement("div"); c.className = "mcard";
    const head = document.createElement("div"); head.className = "mrow tools";
    head.innerHTML = `<span class="who">${r.who === "boss" ? "👑 Boss 規則" : "🧙 玩家規則"} #${i + 1}</span>`;
    for (const [t, f] of /** @type {[string, () => void][]} */ ([["⬆", () => { if (i) { [m.rules[i - 1], m.rules[i]] = [m.rules[i], m.rules[i - 1]]; modRender(); } }], ["⬇", () => { if (i < m.rules.length - 1) { [m.rules[i + 1], m.rules[i]] = [m.rules[i], m.rules[i + 1]]; modRender(); } }],
      ["⧉ 複製", () => { if (m.rules.length >= MOD_LIM.rules) return modMsg(`規則最多 ${MOD_LIM.rules} 條`); m.rules.splice(i + 1, 0, JSON.parse(JSON.stringify(r))); modRender(); }], ["🗑", () => { m.rules.splice(i, 1); modRender(); }]])) { const b = document.createElement("button"); b.textContent = t; b.onclick = f; head.appendChild(b); }
    c.appendChild(head);
    const add = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; c.appendChild(b); };
    add("ev", "當 " + modFmt(MB.ev[r.on.e], r.on), () => modPick("ev", r, r.on, (o) => { r.on = o; modRender(); }));
    r.if.forEach((cd, j) => add("cd", "如果 " + modFmt(MB.cond[cd.c], cd) + "　✎", () => modPick("cond", r, cd, (o) => { if (o) r.if[j] = o; else r.if.splice(j, 1); modRender(); }, true)));
    if (r.if.length < MOD_LIM.conds) add("add", "＋ 加條件（全部成立才做）", () => modPick("cond", r, null, (o) => { if (o) r.if.push(o); modRender(); }));
    r.do.forEach((a, j) => add("ac", (j ? "然後 " : "就 ") + modFmt(MB.act[a.a], a) + "　✎", () => modPick("act", r, a, (o) => { if (o) r.do[j] = o; else r.do.splice(j, 1); modRender(); }, true)));
    if (r.do.length < MOD_LIM.acts) add("add", "＋ 加行為（依序做）", () => modPick("act", r, null, (o) => { if (o) r.do.push(o); modRender(); }));
    box.appendChild(c);
  });
  if (!m.rules.length) box.innerHTML = `<div class="mcard who">還沒有規則。按下面「＋ 新增 Boss 規則」，或先點一個範本試試看。</div>`;
}
function modNewRule(who) {
  const m = MODS.cur; if (m.rules.length >= MOD_LIM.rules) return modMsg(`規則最多 ${MOD_LIM.rules} 條`);
  modPick("ev", { who }, null, (on) => { if (!on) return; m.rules.push({ who, on, if: [], do: [] }); modRender(); modPick("act", m.rules[m.rules.length - 1], null, (a) => { if (a) m.rules[m.rules.length - 1].do.push(a); modRender(); }); });
}
// 選積木＋調參數（大按鈕清單 → 滑桿）
function modPick(kind, rule, cur, done, canDel) {
  const tbl = kind === "ev" ? MB.ev : kind === "cond" ? MB.cond : MB.act, key = kind === "ev" ? "e" : kind === "cond" ? "c" : "a";
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  const list = () => {
    I.innerHTML = `<h3>${kind === "ev" ? "選事件（什麼時候）" : kind === "cond" ? "選條件（如果）" : "選行為（做什麼）"}</h3>`;
    for (const [id, def] of Object.entries(tbl)) { if (def.only && def.only !== rule.who) continue; const b = document.createElement("button"); b.className = "blk " + (kind === "ev" ? "ev" : kind === "cond" ? "cd" : "ac"); b.textContent = def.zh.replace(/\{(\w+)\}/g, "…"); b.onclick = () => edit(id, null); I.appendChild(b); }
    if (canDel) { const b = document.createElement("button"); b.className = "blk add"; b.textContent = "🗑 刪掉這個"; b.onclick = () => { P.style.display = "none"; done(null); }; I.appendChild(b); }
  };
  const edit = (id, o0) => {
    const def = tbl[id], o = { [key]: id }; for (const p of def.p) o[p.k] = o0?.[p.k] ?? p.d;
    I.innerHTML = `<h3>${def.zh.replace(/\{(\w+)\}/g, "…")}</h3>`;
    for (const p of def.p) {
      const l = document.createElement("label"); I.appendChild(l);
      if (p.t === "s") { const s = document.createElement("select"); for (const [k, v] of Object.entries(p.o)) { const op = document.createElement("option"); op.value = k; op.textContent = v; s.appendChild(op); } s.value = o[p.k]; s.onchange = () => { o[p.k] = s.value; }; l.textContent = p.k === "who" ? "對象" : p.k === "aim" ? "方向" : p.k === "kind" ? "種類" : p.k === "type" ? "召喚什麼" : "選項"; I.appendChild(s); }
      else if (p.t === "t") { const t = document.createElement("input"); t.type = "text"; t.maxLength = MOD_LIM.text; t.value = o[p.k]; t.oninput = () => { o[p.k] = t.value; }; l.textContent = "文字（最多 20 字）"; I.appendChild(t); }
      else {
        const isVar = o[p.k] && typeof o[p.k] === "object", r = document.createElement("input"); r.type = "range"; r.min = String(p.lo); r.max = String(p.hi); r.step = String(p.step ?? 1); r.value = String(isVar ? o[p.k].b : o[p.k]);
        const show = () => { l.textContent = `${MOD_PN[p.k] ?? p.k}：${isVar ? `${o[p.k].b}＋${MOD_VARS[o[p.k].v]}×${o[p.k].k}` : r.value} ${p.u ?? ""}`; };
        r.oninput = () => { if (isVar) o[p.k].b = Number(r.value); else o[p.k] = Number(r.value); show(); }; show(); I.appendChild(r);
      }
    }
    const row = document.createElement("div"); row.className = "mrow";
    const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = "✓ 好"; ok.onclick = () => { P.style.display = "none"; const { mod } = modValidate({ rules: [{ who: rule.who, on: kind === "ev" ? o : { e: "start" }, if: kind === "cond" ? [o] : [], do: kind === "act" ? [o] : [{ a: "say", msg: "x" }] }] }); const clean = mod.rules[0]; done(kind === "ev" ? clean.on : kind === "cond" ? clean.if[0] : clean.do[0]); };
    const back = document.createElement("button"); back.className = "mbtn"; back.textContent = "← 換一個"; back.onclick = list; row.appendChild(ok); row.appendChild(back); I.appendChild(row);
  };
  if (cur) edit(cur[key], cur); else list();
}
async function modSave() {
  modSync(); const { mod, warn } = modValidate(MODS.cur);
  if (!MODS.code) return modCode();
  try { const j = await modApi("mod/save", { code: MODS.code, id: MODS.curId, mod, consent: true }); MODS.curId = j.id; modMsg(`☁ 已存到伺服器（編號 ${j.id}）${warn.length ? "　⚠ " + warn[0] : ""}`); } catch (e) { modMsg("⚠ " + e.message); }
}
function modWant() {
  const t = prompt("你想做但現在的積木做不到的是什麼？（會傳給開發者，最多 200 字）"); if (!t) return;
  modApi("mod/want", { code: MODS.code, text: String(t).slice(0, 200) }).then(() => modMsg("💡 收到了，謝謝！")).catch((e) => modMsg("⚠ " + e.message));
}
function modCode() {
  const c = (prompt("請輸入封閉測試邀請碼（例：ABYS-7K2M）") || "").trim().toUpperCase(); if (!c) return false;
  modApi("mod/code", { code: c }).then(() => { MODS.code = c; localStorage.setItem("abyss_mod_code", c); modMsg("✓ 邀請碼正確，可以開始做模組了"); if (!MODS.el || MODS.el.style.display !== "block") modOpen(); }).catch((e) => alert("⚠ " + e.message));
  return true;
}
function modOpen() {
  if (!MODS.code) { modCode(); return; }
  if (!MODS.cur) { MODS.cur = JSON.parse(JSON.stringify(MOD_TEMPLATES[0])); }
  modEl().style.display = "block"; modRender();
}
// 大廳入口（只有封閉測試網址看得到）＋分享連結 ?mod=<id>（沒有邀請碼也能直接試玩，不能進編輯器；分享按鈕第 2 天做）
if (MOD_BETA) {
  const add = () => { const lob = $("lobby"); if (!lob || $("bMod")) return; const b = document.createElement("button"); b.className = "big"; b.id = "bMod"; b.textContent = "🧩 積木模組（封閉測試）"; b.style.background = "linear-gradient(180deg,#c89aff,#7a4ad0)"; b.onclick = modOpen; const st = $("bStart"); st?.parentNode?.insertBefore(b, st.nextSibling); };
  add(); setTimeout(add, 500);
  const mid = new URLSearchParams(location.search).get("mod");
  if (mid && /^[a-z0-9]{6,12}$/.test(mid)) setTimeout(() => modApi("mod/get", { id: mid }).then((j) => { if (confirm(`🧩 「${j.mod.name}」${j.author ? "（作者 " + j.author + "）" : ""}\n${j.mod.desc || ""}\n\n要試玩嗎？（不給結晶）`)) { MODS.curId = mid; modStart(j.mod); } }).catch(() => { }), 1200);
}
export { modDraw, modEnd, modFire, modTick };
