import { $, G, LANG, TAU, VH, VW, cx, i18nAny, isTouch, spr } from './00_setup.js';
import { alivePL, banner, startRun, withP } from './04_run.js';
import { addEnemy, goRoom } from './05_rooms.js';
import { burst, damageEnemy, enemyShot } from './06c_damage.js';
import { renderLobby, setState } from './11_panels.js';
import { NET } from './12_net.js';
import { draw } from './14a_draw_world.js';
import { bkButton } from './16b_mod_blockly.js';
import { stage } from './15_main.js';
// ---------------------------------------------------------------- 12-03 積木模組（封閉測試）
// 玩家不寫程式：一個模組＝幾條「規則」，每條＝事件 → 條件（可疊，全部成立）→ 行為（可串，依序做）。存成 JSON，由這裡的直譯器執行；
// 不跑玩家的程式碼，碰不到帳號、結算、網路。所有積木都在 MB 這張表（RISKS_PLAN 第 5 項），數值一律夾在上下限內（第 3 項硬上限）。
// 有模組的局：不給結晶、不上排行、不算成就、不存「繼續上一局」（G.R.modRun；11_panels endRun 一開頭就轉到 modEnd）。
// 只有封閉測試網址（路徑含 rogue_mod 或 ?modbeta=1）才看得到入口；正式版不顯示。
const MOD_FORMAT = 1;
const MOD_LIM = { rules: 12, conds: 3, acts: 4, branches: 4, execPerSec: 40, execRule: 12, bullets: 260, enemies: 12, allies: 8, text: 20, name: 16, desc: 40 };
const MOD_BETA = /rogue_mod/.test(location.pathname) || new URLSearchParams(location.search).get("modbeta") === "1";
// 積木表：k＝參數名、t＝種類（n 數字／s 選項）、lo／hi 上下限、d 預設；zh 是卡片上顯示的字（{參數} 會換成值）
const MOD_FLAGS = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F" };
const MOD_CNT = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F" };   // 12-03 學 Scratch：自訂變數（計數器 A～F）
const MB = {
  ev: {
    start: { zh: "戰鬥開始時", p: [] },
    every: { zh: "每隔 {sec} 秒", p: [{ k: "sec", t: "n", lo: 1, hi: 60, d: 5, u: "秒" }] },
    hpBelow: { zh: "生命低於 {pct}% 時（{again}）", p: [{ k: "pct", t: "n", lo: 5, hi: 95, d: 30, u: "%" }, { k: "again", t: "s", o: { once: "只一次", again: "補回來再掉下去會再觸發" }, d: "once" }] },   /* 12-04 學 Scratch／GDevelop：條件從不成立變成立才觸發，可重複 */
    hurt: { zh: "受到傷害時", p: [] },
    kill: { zh: "擊殺敵人時", p: [], only: "player" },
    fire: { zh: "每開 {n} 槍時", p: [{ k: "n", t: "n", lo: 1, hi: 30, d: 5, u: "槍" }], only: "player" },   /* 12-04 自訂武器用 */
    bhit: { zh: "我的子彈打中敵人時", p: [], only: "player" },
    hitP: { zh: "打中玩家時（手下打中也算）", p: [], only: "boss" },   /* 12-05 封閉測試朋友要「攻擊能回血」：配變數「這一下的傷害」＝吸血 */
  },
  cond: {
    chance: { zh: "機率 {pct}%", p: [{ k: "pct", t: "n", lo: 1, hi: 100, d: 20, u: "%" }] },
    hp: { zh: "{who}生命低於 {pct}%", p: [{ k: "who", t: "s", o: { self: "自己", foe: "對手" }, d: "self" }, { k: "pct", t: "n", lo: 5, hi: 95, d: 50, u: "%" }] },
    flag: { zh: "開關 {f} {is}", p: [{ k: "f", t: "s", o: MOD_FLAGS, d: "A" }, { k: "is", t: "s", o: { on: "已打開", off: "還沒打開" }, d: "on" }] },   /* 12-03 朋友回報：要能「這段發生之後，下一段才開始」 */
    cvar: { zh: "計數器 {v} {cmp} {n}", p: [{ k: "v", t: "s", o: MOD_CNT, d: "A" }, { k: "cmp", t: "s", o: { gt: ">", lt: "<", eq: "=" }, d: "gt" }, { k: "n", t: "n", lo: -999, hi: 999, d: 3, u: "" }] },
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
    flag: { zh: "{on}開關 {f}", p: [{ k: "on", t: "s", o: { on: "打開", off: "關掉" }, d: "on" }, { k: "f", t: "s", o: MOD_FLAGS, d: "A" }] },
    cset: { zh: "計數器 {v} {op} {n}", p: [{ k: "v", t: "s", o: MOD_CNT, d: "A" }, { k: "op", t: "s", o: { add: "加上", set: "設成" }, d: "add" }, { k: "n", t: "n", lo: -999, hi: 999, d: 1, u: "" }] },
    wait: { zh: "等待 {sec} 秒", p: [{ k: "sec", t: "n", lo: 0.5, hi: 10, d: 1, step: 0.5, u: "秒" }] },
    say: { zh: "顯示「{msg}」", p: [{ k: "msg", t: "t", d: "火焰的怒吼！" }] },
  },
};
// 數值可以是固定數字，或「變數×倍數＋基本值」：{ v: "lost"（已損失血量 %）| "time"（戰鬥秒數）| "kills"（擊殺數）, k, b }
const MOD_VARS = { lost: "已損失血量 %", hp: "自己生命 %", time: "戰鬥秒數", kills: "擊殺數", foes: "場上怪物數", fired: "這條規則觸發次數", dmg: "這一下的傷害", cA: "計數器 A", cB: "計數器 B", cC: "計數器 C", cD: "計數器 D", cE: "計數器 E", cF: "計數器 F" };   // 12-03 朋友回報後多 3 種＋計數器
const MOD_OPS = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => (b === 0 ? 0 : a / b) };   // 12-03 學 Scratch：數值可以是算式 { op, a, b }（最多 3 層）
const MOD_PN = { sec: "間隔", pct: "百分比", n: "數量", speed: "子彈速度", dmg: "每發傷害", dur: "持續", amt: "數值", mul: "倍率" };   // 滑桿上的參數名稱
const MOD_SUMMON = { slime: "slime", bat: "icebat", skel: "archer", spark: "firewisp" };
const MOD_KIND = { fire: "#ff7a3a", ice: "#9adfff", plain: "#ffe14a" };
// 12-04 自訂武器：外觀從現有武器圖選、數值用滑桿；強度上限＝傷害×射速×發數 ≤ MOD_WDPS（超過就自動把傷害調低）
const MOD_WLOOK = { pistol: "手槍", shotgun: "霰彈槍", smg: "衝鋒槍", rail: "電磁槍", rocket: "火箭筒", flamer: "噴火槍", gatling: "加特林", sniper: "狙擊槍", bouncer: "彈跳槍", frost: "冰杖", orb: "星核", thunder: "雷電槍", laser: "雷射槍", shuriken: "手裡劍", trident: "三叉戟" };
const MOD_WFX = { none: "普通", ice: "冰凍減速", fire: "灼燒", blast: "小爆炸", homing: "追蹤" };
const MOD_WCOL = { "#ffd25a": "金", "#ff5a5a": "紅", "#ff9a3a": "橘", "#7aff9a": "綠", "#6ae0ff": "藍", "#c89aff": "紫", "#ffffff": "白" };
const MOD_WP = [["dmg", "每發傷害", 0.5, 30, 0.5], ["rate", "每秒開幾槍", 0.5, 12, 0.5], ["count", "一次幾發", 1, 6, 1], ["spread", "散射角度（度）", 0, 35, 1], ["speed", "子彈速度", 200, 1400, 20], ["size", "子彈大小", 3, 12, 1], ["range", "射程", 200, 1400, 20], ["pierce", "穿透幾隻", 0, 5, 1]];
const MOD_WDPS = 40;
function modWeaponClean(w, warn) {
  if (!w || typeof w !== "object") return null;
  const o = { look: MOD_WLOOK[w.look] ? w.look : "pistol", name: modText(w.name, 10) || "自訂武器", color: MOD_WCOL[w.color] ? w.color : "#ffd25a", fx: MOD_WFX[w.fx] ? w.fx : "none" };
  for (const [k, , lo, hi] of /** @type {[string, string, number, number, number][]} */ (MOD_WP)) { const v = Number(w[k]); o[k] = Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : (k === "count" ? 1 : lo))); }
  o.count = Math.round(o.count); o.pierce = Math.round(o.pierce);
  const dps = o.dmg * o.rate * o.count; if (dps > MOD_WDPS) { o.dmg = Math.max(0.5, Math.floor(MOD_WDPS / (o.rate * o.count) * 10) / 10); warn?.push(`武器太強了，傷害自動調成 ${o.dmg}（傷害×射速×發數最多 ${MOD_WDPS}）`); }
  return o;
}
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
  { format: 1, name: "看血量換招", desc: "每 3 秒：血多就噴一圈火，血少就朝你噴冰；30% 機率嘲諷", boss: { floor: 1, hp: 1.2 }, rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [
      { a: "if", if: [{ c: "hp", who: "self", pct: 50 }], do: [{ a: "bullets", n: 6, aim: "fan", kind: "ice", speed: 260, dmg: 1 }], else: [{ a: "bullets", n: 12, aim: "ring", kind: "fire", speed: 180, dmg: 1 }] },
      { a: "if", if: [{ c: "chance", pct: 30 }], do: [{ a: "say", msg: "就這點本事？" }], else: [] }] }] },
  { format: 1, name: "兩段變身 Boss", desc: "血少於 50% 之後換招：每 2 秒瞄準你噴冰彈", boss: { floor: 2, hp: 1.3 }, rules: [
    { who: "boss", on: { e: "every", sec: 4 }, if: [{ c: "flag", f: "A", is: "off" }], do: [{ a: "bullets", n: 10, aim: "ring", kind: "fire", speed: 180, dmg: 1 }] },
    { who: "boss", on: { e: "hpBelow", pct: 50 }, if: [], do: [{ a: "say", msg: "第二形態！" }, { a: "wait", sec: 1 }, { a: "speed", who: "self", mul: 1.3, dur: 0 }, { a: "flag", on: "on", f: "A" }] },
    { who: "boss", on: { e: "every", sec: 2 }, if: [{ c: "flag", f: "A", is: "on" }], do: [{ a: "bullets", n: 5, aim: "fan", kind: "ice", speed: 260, dmg: 1 }] }] },
  { format: 1, name: "連發冰槍", desc: "自訂武器：每開 6 槍多噴一圈冰彈；子彈打中有 10% 機率回 1 顆心", boss: { floor: 1, hp: 1.2 },   /* 12-04 自訂武器範本 */
    weapon: { look: "frost", name: "連發冰槍", color: "#6ae0ff", fx: "ice", dmg: 3, rate: 5, count: 1, spread: 4, speed: 620, size: 6, range: 800, pierce: 0 }, rules: [
    { who: "player", on: { e: "fire", n: 6 }, if: [], do: [{ a: "bullets", n: 8, aim: "ring", kind: "ice", speed: 300, dmg: 1 }] },
    { who: "player", on: { e: "bhit" }, if: [{ c: "chance", pct: 10 }], do: [{ a: "heal", who: "self", amt: 1 }] }] },
  /* 12-04 官方範例第 2 批：全部用現有積木重新組合（PLAN「重組合性、不追數量」），learn＝這個範例示範什麼（套用時拿掉，不存進模組） */
  { format: 1, name: "倒數炸彈", desc: "Boss 每秒倒數，數到 10 就炸出一圈 24 發火球", boss: { floor: 2, hp: 1.2 }, learn: "計數器＋分支：數到某個數字才做事", rules: [
    { who: "boss", on: { e: "every", sec: 1 }, if: [], do: [{ a: "cset", v: "A", op: "add", n: 1 },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "eq", n: 8 }], do: [{ a: "say", msg: "要爆了！" }], else: [] },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "gt", n: 9 }], do: [{ a: "bullets", n: 24, aim: "ring", kind: "fire", speed: 160, dmg: 1 }, { a: "cset", v: "A", op: "set", n: 0 }], else: [] }] },
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: 3, aim: "aim", kind: "plain", speed: 240, dmg: 1 }] }] },
  { format: 1, name: "冰火交替", desc: "Boss 每 3 秒輪流出招：一次火球圈、一次朝你噴冰", boss: { floor: 1, hp: 1 }, learn: "開關當成「輪流」：這次打開、下次關掉", rules: [
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [
      { a: "if", if: [{ c: "flag", f: "A", is: "on" }], do: [{ a: "bullets", n: 12, aim: "ring", kind: "fire", speed: 180, dmg: 1 }, { a: "flag", on: "off", f: "A" }],
        else: [{ a: "bullets", n: 5, aim: "fan", kind: "ice", speed: 260, dmg: 1 }, { a: "flag", on: "on", f: "A" }] }] }] },
  { format: 1, name: "連續掃射", desc: "每 6 秒朝你連射 4 輪；血少於 50% 動作變快", boss: { floor: 2, hp: 1 }, learn: "重複＋等待：一個事件做出連續動作", rules: [
    { who: "boss", on: { e: "every", sec: 6 }, if: [], do: [{ a: "repeat", n: 4, do: [{ a: "bullets", n: 5, aim: "fan", kind: "plain", speed: 300, dmg: 1 }, { a: "wait", sec: 0.5 }] }] },
    { who: "boss", on: { e: "hpBelow", pct: 50 }, if: [], do: [{ a: "speed", who: "self", mul: 1.3, dur: 0 }, { a: "say", msg: "認真了！" }] }] },
  { format: 1, name: "援軍號角", desc: "Boss 血到 70%、40% 各叫一次援軍；小兵太少會再補", boss: { floor: 1, hp: 1.5 }, learn: "好幾個血量門檻＋「場上數量」條件", rules: [
    { who: "boss", on: { e: "hpBelow", pct: 70 }, if: [], do: [{ a: "summon", type: "skel", n: 2, dur: 20 }, { a: "say", msg: "援軍！" }] },
    { who: "boss", on: { e: "hpBelow", pct: 40 }, if: [], do: [{ a: "summon", type: "bat", n: 3, dur: 15 }, { a: "say", msg: "全部上！" }] },
    { who: "boss", on: { e: "every", sec: 8 }, if: [{ c: "count", what: "mine", n: 2 }], do: [{ a: "summon", type: "slime", n: 1, dur: 12 }] }] },
  { format: 1, name: "獵人本能", desc: "每殺 5 隻，攻擊力 ×1.5 五秒；子彈打中有 4% 機率回 1 顆心", boss: { floor: 1, hp: 1 }, learn: "玩家規則＋計數器：自己做一個職業", rules: [
    { who: "player", on: { e: "kill" }, if: [], do: [{ a: "cset", v: "A", op: "add", n: 1 },
      { a: "if", if: [{ c: "cvar", v: "A", cmp: "gt", n: 4 }], do: [{ a: "power", who: "self", mul: 1.5, dur: 5 }, { a: "say", msg: "獵殺！" }, { a: "cset", v: "A", op: "set", n: 0 }], else: [] }] },
    { who: "player", on: { e: "bhit" }, if: [{ c: "chance", pct: 4 }], do: [{ a: "heal", who: "self", amt: 1 }] },
    { who: "boss", on: { e: "every", sec: 4 }, if: [{ c: "count", what: "mine", n: 6 }], do: [{ a: "summon", type: "slime", n: 2, dur: 10 }] }] },
  { format: 1, name: "越拖越強", desc: "戰鬥越久 Boss 子彈越多；你血少於 40% 會爆發（可以重複）", boss: { floor: 1, hp: 1.2 }, learn: "數字跟著時間變＋「補回來再掉下去會再觸發」", rules: [
    { who: "boss", on: { e: "every", sec: 4 }, if: [], do: [{ a: "bullets", n: { v: "time", k: 0.1, b: 4 }, aim: "ring", kind: "plain", speed: 200, dmg: 1 }] },
    { who: "player", on: { e: "hpBelow", pct: 40, again: "again" }, if: [], do: [{ a: "power", who: "self", mul: 2, dur: 6 }, { a: "speed", who: "self", mul: 1.3, dur: 6 }, { a: "say", msg: "背水一戰！" }] }] },
  { format: 1, name: "吸血伯爵", desc: "Boss 每打中你一次就吸血回復，打得越痛回越多；別讓它碰到你", boss: { floor: 2, hp: 1.2 }, learn: "「打中玩家時」＋數字跟著「這一下的傷害」變＝吸血", rules: [   /* 12-05 封閉測試朋友的吸血鬼Boss 想要「攻擊能回血」 */
    { who: "boss", on: { e: "every", sec: 3 }, if: [], do: [{ a: "bullets", n: 5, aim: "fan", kind: "plain", speed: 230, dmg: 1 }] },
    { who: "boss", on: { e: "hitP" }, if: [], do: [{ a: "heal", who: "self", amt: { v: "dmg", k: 2, b: 1 } }] },
    { who: "boss", on: { e: "hitP" }, if: [{ c: "chance", pct: 30 }], do: [{ a: "say", msg: "血的味道……" }] }] },
];
const MOD_TPL_INLINE = 6;   /* 12-04 編輯器上直接顯示前 6 個（教學影片第 1 段拍的就是這排），其他放「📚 全部範例」 */
// ---------------------------------------------------------------- 檢查器：不合規的直接修正或丟掉（回傳乾淨的模組＋問題清單）
const MOD_BAD = ["\u5e79\u4f60", "\u5e79\u59b3", "\u5e79\u4ed6", "\u5e79\u62ce", "\u5e79\u6797", "\u64cd\u4f60", "\u64cd\u59b3", "\u64cd\u4ed6", "\u808f", "\u5c44", "\u5c4c", "\u96de\u5df4", "\u9e21\u5df4", "\u96de\u63b0", "\u6a5f\u63b0", "\u9760\u5317", "\u9760\u676f", "\u4ed6\u5abd", "\u4f60\u5abd", "\u5abd\u7684", "\u5a4a", "\u8ce4\u4eba", "\u667a\u969c", "\u8166\u6b98", "\u767d\u7661", "\u767d\u75f4", "\u4f4e\u80fd", "\u53bb\u6b7b", "\u5f37\u59e6", "\u6027\u4ea4", "\u9670\u8396", "\u9670\u9053", "\u8272\u60c5", "\u652f\u90a3", "\u9ed1\u9b3c", "fuck", "shit", "bitch", "cunt", "nigg", "fag", "rape", "porn", "dick", "pussy", "whore", "slut", "retard", "kys"];   // 12-04 加強（和伺服器 mod_api.py 同一份）；用 \u 寫，翻譯工具才不會把它換成英文
const MOD_CONTACT = /(https?:|www\.|\.(com|net|org|tw|cn|io|gg|me|xyz)\b|discord\.gg|line\s*id|\u52a0line|\u52a0\u8cf4|t\.me|@\w{3,}|\d[\d\s-]{6,}\d)/i;   // 12-04 網址、聯絡方式、電話
function modText(s, n) { s = String(s ?? "").replace(/<[^>]*>/g, "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n); return MOD_BAD.some((w) => s.toLowerCase().includes(w)) || MOD_CONTACT.test(s) ? "" : s; }
// 算式樹檢查：{ op, a, b }（最多 3 層）、葉子＝數字或 { v: 變數 }（可帶 k、b）
function modExpr(v, depth) {
  if (typeof v === "number" || typeof v === "string") { const x = Number(v); return Number.isFinite(x) ? Math.max(-9999, Math.min(9999, x)) : 0; }
  if (!v || typeof v !== "object") return 0;
  if (v.op) return depth >= 3 || !MOD_OPS[v.op] ? 0 : { op: v.op, a: modExpr(v.a, depth + 1), b: modExpr(v.b, depth + 1) };
  return { v: MOD_VARS[v.v] ? v.v : "lost", k: Math.max(-5, Math.min(5, Number(v.k ?? 1) || 0)), b: Math.max(-9999, Math.min(9999, Number(v.b) || 0)) };
}
function modNum(v, p, warn) {
  if (v && typeof v === "object" && v.op) return modExpr(v, 0);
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
    if (MB.ev[e].only && MB.ev[e].only !== who) { warn.push(MB.ev[e].only === "boss" ? `「${MB.ev[e].zh}」只能用在 Boss 身上` : `「${MB.ev[e].zh}」只能用在玩家身上`); continue; }
    const on = { e, ...modBlock(MB.ev, e, r.on, warn) };
    const one = (c) => MB.cond[c?.c] ? { c: c.c, ...modBlock(MB.cond, c.c, c, warn), ...(c.neg ? { neg: true } : {}) } : null;   // 12-03 neg＝「不是」
    const conds = (list) => (Array.isArray(list) ? list : []).slice(0, MOD_LIM.conds).map((c) => c?.c === "any" ? (() => { const of = (Array.isArray(c.of) ? c.of : []).slice(0, MOD_LIM.conds).map(one).filter(Boolean); return of.length ? { c: "any", of, ...(c.neg ? { neg: true } : {}) } : null; })() : one(c)).filter(Boolean);   /* any＝「或」 */
    const plain = (list) => (Array.isArray(list) ? list : []).slice(0, MOD_LIM.acts).map((a) => { if (a?.a === "if" || a?.a === "repeat") { warn.push("分支或重複裡面不能再放分支／重複（只能一層），裡面那層已經略過"); return null; } if (a?.a && !MB.act[a.a]) warn.push(`不認得的行為 ${modText(a.a, 12)}，已略過`); return MB.act[a?.a] ? { a: a.a, ...modBlock(MB.act, a.a, a, warn) } : null; }).filter(Boolean);   /* 12-04 玩家情境模擬發現：「否則裡面再放如果」以前會被默默丟掉，現在會提醒 */
    const cond = conds(r.if); let nIf = 0;
    const acts = (Array.isArray(r.do) ? r.do : []).slice(0, MOD_LIM.acts).map((a) => {   // 12-03 分支（只一層：分支裡的 if 會被丟掉）
      if (a?.a === "if") { if (++nIf > MOD_LIM.branches) { warn.push(`每條規則最多 ${MOD_LIM.branches} 個分支`); return null; } const b = { a: "if", if: conds(a.if), do: plain(a.do), else: plain(a.else) }; return b.do.length || b.else.length ? b : null; }
      if (a?.a === "repeat") { if (++nIf > MOD_LIM.branches) { warn.push(`每條規則最多 ${MOD_LIM.branches} 個分支／重複`); return null; } const n = typeof a.n === "object" ? modExpr(a.n, 0) : Math.max(1, Math.min(10, Math.round(Number(a.n) || 1))); const d = plain(a.do); return d.length ? { a: "repeat", n, do: d } : null; }   /* 重複 1～10 次（只一層） */
      return MB.act[a?.a] ? { a: a.a, ...modBlock(MB.act, a.a, a, warn) } : null;
    }).filter(Boolean);
    if (!acts.length) { warn.push("有一條規則沒有行為，略過"); continue; }
    out.rules.push({ who, on, if: cond, do: acts });
  }
  if ((m?.rules?.length ?? 0) > MOD_LIM.rules) warn.push(`規則最多 ${MOD_LIM.rules} 條，多的略過`);
  { const w = modWeaponClean(m?.weapon, warn); if (w) out.weapon = w; }   /* 12-04 自訂武器 */
  return { mod: out, warn };
}
// ---------------------------------------------------------------- 直譯器
function modVal(v, R, owner, depth = 0) {
  if (!v || typeof v !== "object") return v;
  if (v.op) { if (depth > 3 || !MOD_OPS[v.op]) return 0; const r = MOD_OPS[v.op](Number(modVal(v.a, R, owner, depth + 1)) || 0, Number(modVal(v.b, R, owner, depth + 1)) || 0); return Number.isFinite(r) ? Math.max(-99999, Math.min(99999, r)) : 0; }
  if (typeof v.v === "string" && /^c[A-F]$/.test(v.v)) return (v.b ?? 0) + (v.k ?? 1) * (R.cnt[v.v[1]] ?? 0);
  const hpPct = owner ? Math.round(100 * Math.max(0, owner.hp) / owner.maxHp) : 100;
  const x = v.v === "time" ? R.t : v.v === "kills" ? G.R.kills : v.v === "hp" ? hpPct : v.v === "foes" ? G.enemies.filter((e) => !e.dead && !e.boss).length : v.v === "fired" ? (R.fired[R.mod.rules.indexOf(R.cur)] ?? 0) : v.v === "dmg" ? (R.ctxDmg ?? 0) : 100 - hpPct;   /* dmg＝觸發這次的那一下傷害（等待之後變 0） */
  return v.b + v.k * x;
}
function modOwner(R, who) { return who === "boss" ? G.enemies.find((e) => e.boss && !e.dead) : G.ME; }
function modFoe(who, owner) {
  if (who === "boss") { let best = null, bd = 1e9; for (const p of alivePL()) { const d = Math.hypot(p.x - owner.x, p.y - owner.y); if (d < bd) { bd = d; best = p; } } return best; }
  const cf = G.R?.modRun?.ctxFoe; if (cf && !cf.dead) return cf;
  let best = null, bd = 1e9; for (const e of G.enemies) if (!e.dead && !e.modAlly && e.spawn <= 0) { const d = Math.hypot(e.x - owner.x, e.y - owner.y); if (d < bd) { bd = d; best = e; } } return best;
}
function modCond(c, rule, owner, R) {   // 12-03 學 Scratch：{ c: "any", of: [...] }＝「或」，neg: true＝「不是」
  const r = c.c === "any" ? (c.of ?? []).some((x) => modCond0(x, rule, owner, R) !== !!x.neg) : modCond0(c, rule, owner, R);
  return c.neg ? !r : r;
}
function modCond0(c, rule, owner, R) {
  if (c.c === "cvar") { const x = R.cnt[c.v] ?? 0; return c.cmp === "lt" ? x < c.n : c.cmp === "eq" ? x === c.n : x > c.n; }
  if (c.c === "chance") return Math.random() * 100 < c.pct;
  if (c.c === "hp") { const t = c.who === "foe" ? modFoe(rule.who, owner) : owner; return !!t && t.hp / t.maxHp * 100 < c.pct; }
  if (c.c === "flag") return !!R.flags[c.f] === (c.is === "on");
  if (c.c === "count") { const n = c.what === "mine" ? (rule.who === "boss" ? G.enemies.filter((e) => !e.dead && e.modSum).length : R.allies.length) : G.enemies.filter((e) => !e.dead && !e.boss).length; return n < c.n; }
  return false;
}
function modFire(e, ctx = {}) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  for (const rule of R.mod.rules) {
    if (rule.on.e !== e || (ctx.who && rule.who !== ctx.who)) continue;
    const owner = modOwner(R, rule.who); if (!owner) continue;
    if (e === "hurt") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd[k] ?? 0) > R.t) continue; R.hurtCd[k] = R.t + 0.5; }   // 受傷事件每條規則最快 0.5 秒一次
    if (e === "fire") { const k = R.mod.rules.indexOf(rule); R.shots[k] = (R.shots[k] ?? 0) + 1; if (R.shots[k] % Math.max(1, rule.on.n || 1)) continue; }   /* 12-04 每開 N 槍 */
    if (e === "bhit") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd["b" + k] ?? 0) > R.t) continue; R.hurtCd["b" + k] = R.t + 0.1; R.ctxFoe = ctx.e; }   /* 子彈打中：每條最快 0.1 秒一次，「對手」＝被打中的那隻 */
    if (e === "hitP") { const k = R.mod.rules.indexOf(rule); if ((R.hurtCd["p" + k] ?? 0) > R.t) continue; R.hurtCd["p" + k] = R.t + 0.3; }   /* 12-05 打中玩家：每條最快 0.3 秒一次 */
    R.ctxDmg = Math.max(0, Number(ctx.dmg) || 0);
    if (!rule.if.every((c) => modCond(c, rule, owner, R))) continue;
    modRunActs(rule, owner, R, 0);
    R.ctxFoe = null;
  }
  R.ctxDmg = 0;
}
// 依序做行為；碰到「等待」就把後面的排進 R.pending，時間到了在 modTick 接著做（最多同時 40 個等待）
// 12-03 分支：do 裡可以有 { a: "if", if: [條件], do: [行為], else: [行為] }（只一層）。用「框架堆疊」記走到哪裡，等待／分支都能接著走。
// 12-04 學 Scratch 的執行緒做法：
//  ① 同一條規則同時只跑一份：上一次還在「等待」或被延後，這次觸發就略過（不會越疊越多，也不會吃光別條規則的等待名額）
//  ② 執行額度每條規則各自一份（每秒 execRule 個行為），全部加起來每秒 execPerSec 個；額度用完不是丟掉，而是排到下一秒從斷掉的地方接著做
// 回傳 true＝這次有開始跑（給 hpBelow 判斷要不要算「用掉這一次」）
function modRunActs(rule, owner, R, from, frames) {
  const k = R.mod.rules.indexOf(rule);
  if (!frames) {
    if (R.busy[k]) { R.skip++; modLog(R, k, "略過：上一次還沒做完", true); return false; }
    if (!from) R.fired[k] = (R.fired[k] ?? 0) + 1;
    frames = [{ list: rule.do, i: from }]; modLog(R, k, "觸發"); modHint(R, k);
  }
  R.cur = rule;
  const park = (at, why) => { R.busy[k] = true; R.pending.push({ at, rule, frames: frames.map((x) => ({ list: x.list, i: x.i, rep: x.rep })), why }); };
  let guard = 0;
  while (frames.length && guard++ < 200) {
    const f = frames[frames.length - 1];
    if (f.i >= f.list.length) { if (f.rep > 0) { f.rep--; f.i = 0; continue; } frames.pop(); continue; }   /* 重複 N 次：這串跑完再從頭 */
    const a = f.list[f.i++];
    if (a.a === "wait") { if (R.pending.length >= 40) { R.capHit++; break; } park(R.t + Math.max(0.5, Math.min(10, a.sec)), "wait"); return true; }
    if (a.a === "if") { const L = (a.if ?? []).every((c) => modCond(c, rule, owner, R)) ? a.do : a.else; if (L?.length) frames.push({ list: L, i: 0 }); continue; }
    if (a.a === "repeat") { const n = Math.max(1, Math.min(10, Math.round(Number(modVal(a.n, R, owner)) || 1))); if (a.do?.length) frames.push({ list: a.do, i: 0, rep: n - 1 }); continue; }
    if (R.exec >= MOD_LIM.execPerSec || (R.ex[k] ?? 0) >= MOD_LIM.execRule) {   /* 額度用完：退回這一格，下一秒接著做 */
      f.i--; R.capHit++; R.defer++; modLog(R, k, "額度用完，延到下一秒", true);
      if (R.pending.length >= 40) break; park(R.t + Math.max(0.05, 1 - R.secT), "defer"); return true;
    }
    R.exec++; R.ex[k] = (R.ex[k] ?? 0) + 1; try { modAct(a, rule, owner, R); } catch (err) { R.err = String(err).slice(0, 80); }
  }
  R.busy[k] = false;
  return true;
}
// 測試房間除錯紀錄（學 Scratch 執行中積木會發光）：最近 6 件事
// 12-04 規則白話化：給沒做過模組的玩家看（分享連結面板、遊戲中觸發提示）
function modActTxt(a) {
  if (!a) return "";
  if (a.a === "if") {   /* 12-04 沒有「否則」的分支要講出條件，不然「每 1 秒 → 噴 24 發」會誤導（其實數到 10 才噴） */
    const d = modActTxt((a.do || [])[0]), e = modActTxt((a.else || [])[0]); if (d && e) return `看情況：${d}，不然 ${e}`;
    const cs = (a.if || []).filter((c) => !(c.c === "flag" || c.c === "cvar")).map(modCondTxt);
    const one = d || e; if (!one || !(a.if || []).length) return one;
    return cs.length ? `如果${d ? "" : "不是"} ${cs.join(" 而且 ")} 就 ${one}` : `條件到了才 ${one}`;
  }
  if (a.a === "repeat") { const d = modActTxt((a.do || []).find((x) => !["flag", "cset", "wait"].includes(x.a))); return d ? `重複 ${typeof a.n === "number" ? a.n : "幾"} 次：${d}` : ""; }
  if (["flag", "cset", "wait"].includes(a.a)) return "";
  return MB.act[a.a] ? modFmt(MB.act[a.a], a) : "";
}
function modRuleTxt(r) {
  const ev = MB.ev[r.on?.e] ? modFmt(MB.ev[r.on.e], r.on) : "?";
  const conds = (r.if || []).filter((c) => !(c.c === "flag" || c.c === "cvar")).map(modCondTxt);
  const stage = (r.if || []).some((c) => c.c === "flag" && c.is === "on");
  const acts = (r.do || []).map(modActTxt).filter(Boolean);
  const what = acts.length ? acts.slice(0, 2).join("、") + (acts.length > 2 ? "…" : "") : "（切換到下一段）";
  return `${r.who === "boss" ? "👑 Boss" : "🧙 你"}｜${stage ? "（下一段）" : ""}${ev}${conds.length ? "，如果 " + conds.join(" 而且 ") : ""} → ${what}`;
}
function modWeaponTxt(w) { return w ? `🔫 你會拿到「${modText(w.name, 10)}」：${w.dmg} 傷害 × ${w.rate}／秒 × ${w.count} 發${w.fx && w.fx !== "none" ? "・" + MOD_WFX[w.fx] : ""}` : ""; }
function modHint(R, k) {   /* 從分享連結試玩的人：規則一觸發，上方小字說明（同一條 4 秒內只說一次）；從編輯器進來的人看左下角除錯框就好 */
  if (R.dbg || G.state !== "play") return; try { modHintShow(R, k); } catch { }   /* 測試環境（node）沒有畫面 */
}
function modHintShow(R, k) {
  R.hintT = R.hintT || {}; if ((R.hintT[k] ?? -9) > R.t - 4) return; R.hintT[k] = R.t;
  let el = $("modHint"); if (!el) { el = document.createElement("div"); el.id = "modHint"; el.style.cssText = "position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:40;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:3px;font:11px/15px Cubic11,'Noto Sans TC',sans-serif"; document.body.appendChild(el); }
  const d = document.createElement("div"); d.textContent = modRuleTxt(R.mod.rules[k]); d.style.cssText = "background:rgba(13,16,12,0.8);color:#ffe9a8;padding:1px 6px;border:1px solid #6a5a2a;max-width:56vw;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .4s";
  el.appendChild(d); while (el.children.length > 2) el.firstChild.remove();
  setTimeout(() => { d.style.opacity = "0"; }, 2300); setTimeout(() => d.remove(), 2800);
}
function modLog(R, k, what, bad = false) { R.log.unshift({ t: R.t, k, what, bad }); if (R.log.length > 6) R.log.length = 6; }
function modAct(a, rule, owner, R) {
  const isBoss = rule.who === "boss";
  if (a.a === "bullets") {
    const n = Math.max(1, Math.min(24, Math.round(modVal(a.n, R, owner)))), foe = modFoe(rule.who, owner), base = foe ? Math.atan2(foe.y - owner.y, foe.x - owner.x) : 0, col = MOD_KIND[a.kind];
    const spd = Math.max(80, Math.min(420, modVal(a.speed, R, owner))), dmg = Math.max(1, Math.min(3, Math.round(modVal(a.dmg, R, owner))));
    for (let i = 0; i < n; i++) {
      if (G.bullets.length >= MOD_LIM.bullets) { R.capHit++; break; }
      const ang = a.aim === "ring" ? (i / n) * TAU : a.aim === "fan" ? base + (i - (n - 1) / 2) * 0.18 : base + (i - (n - 1) / 2) * 0.05;
      if (isBoss) enemyShot(owner, ang, spd, dmg, 7, col, a.kind === "ice" ? { slow: 1.2 } : {});
      else G.bullets.push({ x: owner.x + Math.cos(ang) * 16, y: owner.y + Math.sin(ang) * 16, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 6, dmg: 6 * dmg * (owner.dmgMul ?? 1) * (R.pow ?? 1), crit: false, own: "p", life: 1.6, pierce: 0, bounce: 0, chain: 0, ignite: a.kind === "fire", chill: a.kind === "ice" ? 1 : 0, homing: 0, blast: 0, color: col, hit: new Set(), pp: owner, modB: true });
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
  } else if (a.a === "flag") { R.flags[a.f] = a.on === "on";
  } else if (a.a === "cset") { const n = Number(modVal(a.n, R, owner)) || 0; R.cnt[a.v] = Math.max(-9999, Math.min(9999, a.op === "set" ? n : (R.cnt[a.v] ?? 0) + n));
  } else if (a.a === "say") {
    G.texts.push({ x: owner.x, y: owner.y - 60, t: a.msg, c: "#fff2b0", life: 2 });
  }
}
// 每格畫面呼叫（13_update）：計時事件、生命門檻、召喚物壽命、友方單位、每秒執行次數歸零
function modTick(dt) {
  const R = G.R?.modRun; if (!R || G.state !== "play") return;
  R.t += dt; R.secT += dt; if (R.secT >= 1) { R.secT = 0; R.exec = 0; R.ex = {}; }
  if (R.pending.length) { const due = R.pending.filter((q) => q.at <= R.t); R.pending = R.pending.filter((q) => q.at > R.t); for (const q of due) { const o = modOwner(R, q.rule.who); if (o) modRunActs(q.rule, o, R, 0, q.frames); else R.busy[R.mod.rules.indexOf(q.rule)] = false; } }
  for (let k = 0; k < R.mod.rules.length; k++) {
    const rule = R.mod.rules[k], owner = modOwner(R, rule.who); if (!owner) continue;
    if (rule.on.e === "every") { R.timer[k] = (R.timer[k] ?? 0) + dt; if (R.timer[k] >= rule.on.sec) { R.timer[k] = 0; modFireOne(rule, owner, R); } }
    else if (rule.on.e === "hpBelow") {   /* 條件（例如上一段的開關）成立、真的開始跑才算「用掉這一次」 */
      if (owner.hp / owner.maxHp * 100 >= rule.on.pct) { if (rule.on.again === "again") R.done[k] = false; }   /* 12-04 可重複：血補回門檻以上就重新上膛 */
      else if (!R.done[k] && rule.if.every((c) => modCond(c, rule, owner, R)) && modRunActs(rule, owner, R, 0)) R.done[k] = true;
    }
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
  modRunActs(rule, owner, R, 0);
}
// Boss 攻擊力倍率（enemyShot 那邊乘上）
function modBossPow(e) { return e?.modPow ?? 1; }
function modDraw(cx) {
  const R = G.R?.modRun; modDbgPanel(R); if (!R) return;
  for (const u of R.allies) {
    const blink = u.t < 2 && Math.floor(u.t * 8) % 2 === 0; cx.globalAlpha = blink ? 0.45 : 1;
    cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(u.x, u.y + 9, 9, 4, 0, 0, TAU); cx.fill();
    cx.fillStyle = u.type === "skel" ? "#e8e4d0" : u.type === "slime" ? "#7ae87a" : u.type === "bat" ? "#9ab8ff" : "#ffb04a";
    cx.fillRect(u.x - 6, u.y - 10, 12, 14); cx.fillStyle = "#1a2a1a"; cx.fillRect(u.x - 4, u.y - 6, 3, 3); cx.fillRect(u.x + 1, u.y - 6, 3, 3);
    cx.fillStyle = "#7aff9a"; cx.fillRect(u.x - 7, u.y - 16, 14 * Math.max(0, Math.min(1, u.t / 15)), 2);
    cx.globalAlpha = 1;
  }
}
// 12-04 學 Scratch（執行中的積木會發光、變數即時監看）：從編輯器進測試房間時，左下角顯示哪條規則剛觸發、計數器、開關、額度
function modDbgPanel(R) {
  let el = $("modDbg");
  if (!el) { el = document.createElement("div"); el.id = "modDbg"; el.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:40;pointer-events:none;background:rgba(13,16,12,0.78);color:#e8e4d0;font:12px/15px Cubic11,'Noto Sans TC',sans-serif;padding:4px 7px;border:2px solid #4a5a3a;white-space:pre"; document.body.appendChild(el); }
  if (!R?.dbg || G.state !== "play") { el.style.display = "none"; return; }
  if (R.t - (R.dbgT ?? -1) < 0.2) return; R.dbgT = R.t;   /* 每 0.2 秒更新一次就好 */
  const cnt = Object.entries(R.cnt).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(" "), fl = Object.keys(R.flags).filter((k) => R.flags[k]).join(" ");
  const L = [[`🧩 除錯　本秒 ${R.exec}/${MOD_LIM.execPerSec}　等待中 ${R.pending.length}`, "#ffd25a"]];
  for (const e of R.log.slice(0, 4)) L.push([`規則 ${e.k + 1}：${e.what}（${(R.t - e.t).toFixed(1)} 秒前）`, e.bad ? "#ff9a6a" : "#e8e4d0"]);
  L.push([`計數器 ${cnt || "—"}　開關 ${fl || "—"}`, "#e8e4d0"]);
  if (R.defer || R.skip || R.capHit) L.push([`延後 ${R.defer}・略過 ${R.skip}・碰上限 ${R.capHit}`, "#ff9a6a"]);
  if (R.err) L.push([`錯誤：${R.err}`, "#ff5a5a"]);
  el.replaceChildren(...L.map(([s, c]) => { const d = document.createElement("div"); d.textContent = s; d.style.color = c; return d; }));
  el.style.display = "block";
}// ---------------------------------------------------------------- 測試房間：直接進那一層的王房開打
function modStart(mod, dbg = false) {   // dbg＝從編輯器進來的（顯示除錯面板）；分享連結試玩不顯示
  const { mod: m, warn } = modValidate(mod);
  startRun(false, false, true);
  G.R.mult = 0; G.R.ultraFree = true;
  G.R.modRun = { mod: m, t: 0, secT: 0, exec: 0, ex: {}, busy: {}, skip: 0, defer: 0, log: [], dbg: !!dbg, capHit: 0, timer: {}, done: {}, hurtCd: {}, allies: [], pending: [], flags: {}, cnt: {}, fired: {}, shots: {}, ctxFoe: null, cur: null, pow: 1, bossSeen: false, endT: 0, id: MODS.curId, startedAt: Date.now(), tk: "" };
  if (MODS.curId) { const R0 = G.R.modRun; modApi("mod/start", { id: MODS.curId }).then((j) => { R0.tk = j.tk; }).catch(() => { }); }   /* 12-04 開局票：結算時交回，伺服器才算一局（擋灌數字） */
  const f = m.boss.floor; G.R.floor = f; G.R.depth = f;
  const c = { x: 4, y: 4, type: "boss", dist: 0, doors: {}, seed: 5150 + f, layout: 0, visited: false, cleared: false, items: [], crateHp: {} };
  c.grid = GEN.roomGrid(0, {}, null, c.seed, "boss");
  G.floorMap = new Map([[GEN.key(c.x, c.y), c]]);
  goRoom(c, null); for (const p of G.PL) p.y = VH - 80;
  for (const e of G.enemies) if (e.boss) { e.hp *= m.boss.hp; e.maxHp *= m.boss.hp; }
  if (m.weapon) { Object.assign(ABYSS_MODW, m.weapon, { spread: m.weapon.spread * Math.PI / 180 }); G.ME.weapons = ["modgun"]; G.ME.wi = 0; }   /* 12-04 自訂武器：開局就拿這把 */
  setState("play");
  banner(`🧩 測試模組：${m.name}（不給結晶）`);
  if (warn.length) setTimeout(() => banner("⚠ " + warn[0]), 2800);
  modFire("start");
}
// 結算：不碰帳號、不給結晶、不算成就；有存到伺服器的模組才回報遊玩數字
function modEnd(win) {
  const R = G.R?.modRun; if (!R || R.ended) return; R.ended = true; const de = $("modDbg"); if (de) de.style.display = "none";
  const sec = Math.round(R.t);
  if (R.id) modApi("mod/play", { id: R.id, sec, win: !!win, dev: modDev(), tk: R.tk }).catch(() => { });
  const m = R.mod, RR = G.R;   /* 12-04 玩家倒下時是在這一格的更新途中呼叫的，馬上把 G.R 清掉會讓同一格後面讀 G.R 的地方噴錯 → 等這一格跑完再清 */
  setTimeout(() => { if (G.R === RR) { RR.modRun = null; G.R = null; G.PL = []; G.ME = null; G.P = null; } }, 0);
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
const MODS = { cur: null, curId: "", code: localStorage.getItem("abyss_mod_code") || "", el: null, /** @type {string|null} */ name: null, askedName: false };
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
#modEd .who{font-size:13px;color:#cfd3c0}#modBk .mbtn,#modEd .tools button,#modEd .mbtn,#modPick .mbtn{font:inherit;font-size:14px;padding:6px 10px;background:#3a4250;color:#f3e9d2;border:0;box-shadow:0 3px 0 #000;cursor:pointer}
#modEd .big2,#modPick .big2{font:inherit;font-size:18px;padding:10px 14px;background:#3a7a3a;color:#fff;border:0;box-shadow:0 4px 0 #0e3a0e;cursor:pointer}
#modEd .msg{min-height:20px;color:#ffd25a;font-size:14px;margin:6px 0}
#modPick{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.75);display:none;overflow-y:auto;padding:20px 10px}#modPick .mrow{display:flex;gap:8px;margin-top:14px}#modPick h3{margin:4px 0 8px}#modPick .mw{color:#f3e9d2;font-family:Cubic11,"Noto Sans TC",sans-serif;max-width:520px;margin:0 auto;background:#1a1d24;border:3px solid #5a6270;padding:10px}
#modBk .blocklyToolbox,#modBk .blocklyToolboxDiv{background:#1d221c!important}#modBk .blocklyTreeLabel,#modBk .blocklyToolboxCategoryLabel{color:#f3e9d2!important;font-family:Cubic11,"Noto Sans TC",sans-serif!important}#modPick label{display:block;margin:10px 0 2px;font-size:14px}#modPick input[type=range]{width:100%}#modPick select{font:inherit;font-size:16px;padding:6px;width:100%}`;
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
<div class="mrow"><button class="mbtn" id="modExp">📤 匯出 JSON</button><button class="mbtn" id="modImp">📥 匯入 JSON</button></div>
<div class="who">有模組的局不給結晶、不上排行、不算成就。存到伺服器的模組會記「玩過人數、通關率、平均時間」。</div></div>`;
  document.body.appendChild(d); MODS.el = d; $v("modName").placeholder = "模組名稱"; $v("modDesc").placeholder = "一句簡介";
  const p = document.createElement("div"); p.id = "modPick"; p.innerHTML = `<div class="mw" id="modPickIn"></div>`; document.body.appendChild(p);
  p.onclick = (e) => { if (e.target === p) p.style.display = "none"; };
  $("modClose").onclick = () => { d.style.display = "none"; };
  $("modAddB").onclick = () => modNewRule("boss"); $("modAddP").onclick = () => modNewRule("player");
  $("modTest").onclick = () => { if (NET.role) { modMsg("⚠ 連線房間裡不能測試模組，先離開房間再測"); return; } modSync(); d.style.display = "none"; modStart(MODS.cur, true); };   /* 12-04 測試發現：連線時開模組，房客收不到、房主多一個不會動的 P2 */
  $("modSave").onclick = modSave; $("modWant").onclick = modWant; $("modExp").onclick = modExport; $("modImp").onclick = modImport; bkButton();   /* 12-03 電腦版拖拉積木入口（16b） */
  { const sh = document.createElement("button"); sh.className = "mbtn"; sh.id = "modShareBtn"; sh.textContent = "🔗 分享"; sh.onclick = modShare; $("modSave").parentElement.insertBefore(sh, $("modSave").nextSibling);   /* 12-03 分享＋創作者名字 */
    const tu = document.createElement("button"); tu.className = "mbtn"; tu.id = "modTut"; tu.textContent = "📺 教學影片"; tu.style.background = "#3a5a8a"; tu.onclick = () => modTutorial(0); $("modClose").parentElement.appendChild(tu);   /* 12-04 主人：教學影片，自己決定要不要看、可以重複看 */
    const my = document.createElement("button"); my.className = "mbtn"; my.id = "modMine"; my.textContent = "📂 我的模組"; my.onclick = modMine; $("modSave").parentElement.insertBefore(my, $("modSave"));   /* 12-04 P0：找回存過的模組 */
    const av = document.createElement("button"); av.className = "mbtn"; av.id = "modAv"; av.title = "換頭像"; av.style.cssText = "padding:2px 4px;vertical-align:middle"; av.onclick = modAvatarPick; $("modClose").parentElement.appendChild(av);   /* 12-04 第 2 天：創作者頭像 */
    const wh = document.createElement("button"); wh.className = "mbtn"; wh.id = "modWho"; wh.onclick = modRename; $("modClose").parentElement.appendChild(wh); }
  for (const id of ["modName", "modDesc", "modFloor", "modHp"]) $(id).onchange = modSync;
  const tp = $("modTpl"); MOD_TEMPLATES.slice(0, MOD_TPL_INLINE).forEach((t) => { const b = document.createElement("button"); b.className = "mbtn"; b.textContent = t.name; b.onclick = () => modUseTpl(t); tp.appendChild(b); });
  { const b = document.createElement("button"); b.className = "mbtn"; b.id = "modTplAll"; b.style.background = "#5a4a2a"; b.textContent = `📚 全部範例（${MOD_TEMPLATES.length}）`; b.onclick = modTplList; tp.appendChild(b); }
  return d;
}
/** @param {string} id @returns {any} */ function $v(id) { return $(id); }
function modUseTpl(t) {
  if (!MODS.curId && MODS.cur?.rules?.length && !MOD_TEMPLATES.some((q) => q.name === MODS.cur.name) && !confirm("套用範本會換掉現在編輯器裡還沒存到伺服器的內容，確定嗎？")) return false;
  const { learn, ...m } = t; MODS.cur = JSON.parse(JSON.stringify(m)); MODS.curId = ""; modRender(); modMsg(`已套用範本「${t.name}」，可以直接進測試房間，或改一改再試`); return true;
}
// 12-04 官方範例清單：每個都寫「示範什麼」＋白話規則，看完再套用（學 Scratch 的範例專案）
function modTplList() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>📚 官方範例（${MOD_TEMPLATES.length} 個）</h3><p class="who">每個都只用現有的積木組出來。點「套用」放進編輯器，可以直接測試，或照著改。</p>`;
  for (const t of MOD_TEMPLATES) {
    const box = document.createElement("div"); box.className = "mcard"; box.style.cssText = "background:#1d221c;border:2px solid #4a5a3a;padding:6px 8px;margin:8px 0;font-size:14px;line-height:1.5";
    const h = document.createElement("b"); h.textContent = `🧩 ${t.name}`; box.appendChild(h);
    const ds = document.createElement("div"); ds.textContent = t.desc; box.appendChild(ds);
    if (t.learn) { const l = document.createElement("div"); l.style.color = "#ffd25a"; l.textContent = `💡 示範：${t.learn}`; box.appendChild(l); }
    const mm = modValidate(t).mod;
    for (const s of [modWeaponTxt(mm.weapon), ...mm.rules.map(modRuleTxt)].filter(Boolean)) { const x = document.createElement("div"); x.className = "who"; x.textContent = "・" + s; box.appendChild(x); }
    const b = document.createElement("button"); b.className = "mbtn"; b.style.marginTop = "4px"; b.textContent = "✓ 套用"; b.onclick = () => { if (modUseTpl(t)) P.style.display = "none"; }; box.appendChild(b);
    I.appendChild(box);
  }
  const row = document.createElement("div"); row.className = "mrow"; const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "關閉"; no.onclick = () => { P.style.display = "none"; }; row.appendChild(no); I.appendChild(row);
}
function modMsg(t) { const m = $("modMsg"); if (m) m.textContent = t; }
function modSync() { const m = MODS.cur; m.name = $v("modName").value; m.desc = $v("modDesc").value; m.boss = { floor: Number($v("modFloor").value), hp: Number($v("modHp").value) }; modDraftSave(); }
// 12-04 P0：草稿自動存在這台裝置（每次改動都存），重新整理、手機切 App 回來不會不見；存到伺服器的編號也一起記
const MOD_DRAFT = "abyss_mod_draft";
function modDraftSave() { try { if (MODS.cur) localStorage.setItem(MOD_DRAFT, JSON.stringify({ mod: MODS.cur, id: MODS.curId || "", t: Date.now() })); } catch { } }
function modDraftLoad() { try { const d = JSON.parse(localStorage.getItem(MOD_DRAFT) || "null"); if (!d?.mod) return null; return { mod: modValidate(d.mod).mod, id: /^[a-z0-9]{8}$/.test(d.id) ? d.id : "" }; } catch { return null; } }
function modExprTxt(v) { if (v == null || typeof v !== "object") return String(v); if (v.op) return `(${modExprTxt(v.a)} ${v.op === "*" ? "×" : v.op === "/" ? "÷" : v.op} ${modExprTxt(v.b)})`; return (v.k ?? 1) === 1 && !v.b ? MOD_VARS[v.v] : `${v.b}+${MOD_VARS[v.v]}×${v.k}`; }
function modFmt(def, o) { return def.zh.replace(/\{(\w+)\}/g, (_, k) => { const p = def.p.find((q) => q.k === k), v = o[k] ?? p?.d; if (!p) return "";   /* 12-04 舊草稿沒有新參數 → 顯示預設值 */ if (p.t === "s") return p.o[v] ?? v; if (v && typeof v === "object") return modExprTxt(v); return String(v); }); }
function modCondTxt(cd) { const t = cd.c === "any" ? `（${(cd.of ?? []).map(modCondTxt).join(" 或 ")}）` : MB.cond[cd.c] ? modFmt(MB.cond[cd.c], cd) : "?"; return (cd.neg ? "不是 " : "") + t; }   /* 12-03 「或」「不是」 */
function modRender() {
  modEl(); const m = MODS.cur; $v("modName").value = m.name || ""; $v("modDesc").value = m.desc || ""; $v("modFloor").value = String(m.boss?.floor ?? 1); { const s = $v("modHp"), hv = String(m.boss?.hp ?? 1); if (![...s.options].some((o) => o.value === hv)) { const o = document.createElement("option"); o.textContent = hv; s.appendChild(o); } s.value = hv; }   /* 12-04 測試發現：1.2、1.3 這種倍率選單裡沒有 → 會被偷偷改成 1，現在自動加進選單 */
  const box = $("modRules"); box.innerHTML = "";
  { /* 12-04 自訂武器卡：玩家開局拿這把；搭配「每開 N 槍」「我的子彈打中敵人時」事件 */
    const c = document.createElement("div"); c.className = "mcard"; const b = document.createElement("button"); b.className = "blk ac";
    const w = m.weapon; b.textContent = w ? `🔫 自訂武器「${w.name}」：${w.dmg} 傷害 × ${w.rate}/秒 × ${w.count} 發${w.fx !== "none" ? "・" + MOD_WFX[w.fx] : ""}　✎` : "＋ 🔫 做一把自訂武器（玩家開局拿這把）";
    b.onclick = modWeaponEdit; c.appendChild(b); box.appendChild(c); }
  m.rules.forEach((r, i) => {
    const c = document.createElement("div"); c.className = "mcard";
    const head = document.createElement("div"); head.className = "mrow tools";
    head.innerHTML = `<span class="who">${r.who === "boss" ? "👑 Boss 規則" : "🧙 玩家規則"} #${i + 1}</span>`;
    for (const [t, f] of /** @type {[string, () => void][]} */ ([["⬆", () => { if (i) { [m.rules[i - 1], m.rules[i]] = [m.rules[i], m.rules[i - 1]]; modRender(); } }], ["⬇", () => { if (i < m.rules.length - 1) { [m.rules[i + 1], m.rules[i]] = [m.rules[i], m.rules[i + 1]]; modRender(); } }],
      ["⧉ 複製", () => { if (m.rules.length >= MOD_LIM.rules) return modMsg(`規則最多 ${MOD_LIM.rules} 條`); m.rules.splice(i + 1, 0, JSON.parse(JSON.stringify(r))); modRender(); }], ["🗑", () => { m.rules.splice(i, 1); modRender(); }]])) { const b = document.createElement("button"); b.textContent = t; b.onclick = f; head.appendChild(b); }
    c.appendChild(head);
    const add = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; c.appendChild(b); };
    add("ev", "當 " + modFmt(MB.ev[r.on.e], r.on), () => modPick("ev", r, r.on, (o) => { r.on = o; modRender(); }));
    r.if.forEach((cd, j) => add("cd", "如果 " + modCondTxt(cd) + "　✎", () => modPick("cond", r, cd, (o) => { if (o) r.if[j] = o; else r.if.splice(j, 1); modRender(); }, true)));
    if (r.if.length < MOD_LIM.conds) add("add", "＋ 加條件（全部成立才做）", () => modPick("cond", r, null, (o) => { if (o) r.if.push(o); modRender(); }));
    r.do.forEach((a, j) => {
      if (a.a === "repeat") {   // 12-03 學 Scratch：重複 N 次（C 形積木）
        const bx = document.createElement("div"); bx.style.cssText = "margin:6px 0 6px 18px;padding:6px;border:2px dashed #ffb04a;";
        const sub = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; bx.appendChild(b); };
        sub("ev", `${j ? "然後 " : "就 "}🔁 重複 ${typeof a.n === "object" ? modExprTxt(a.n) : a.n} 次　✎`, () => { const v = prompt("重複幾次？（1～10）", String(typeof a.n === "number" ? a.n : 3)); if (v != null) { a.n = Math.max(1, Math.min(10, Math.round(Number(v) || 1))); modRender(); } });
        a.do.forEach((x, q) => sub("ac", "　" + modFmt(MB.act[x.a], x) + "　✎", () => modPick("act", r, x, (o) => { if (o) a.do[q] = o; else a.do.splice(q, 1); modRender(); }, true)));
        if (a.do.length < MOD_LIM.acts) sub("add", "　＋ 重複做…", () => modPick("act", r, null, (o) => { if (o) a.do.push(o); modRender(); }));
        sub("add", "🗑 刪掉這個重複", () => { r.do.splice(j, 1); modRender(); });
        c.appendChild(bx); return;
      }
      if (a.a !== "if") { add("ac", (j ? "然後 " : "就 ") + modFmt(MB.act[a.a], a) + "　✎", () => modPick("act", r, a, (o) => { if (o) r.do[j] = o; else r.do.splice(j, 1); modRender(); }, true)); return; }
      // 12-03 分支方塊：縮排的小框，裡面「如果…就…否則…」各自可以加
      const bx = document.createElement("div"); bx.style.cssText = "margin:6px 0 6px 18px;padding:6px;border:2px dashed #7ac8ff;";
      const sub = (cls, txt, fn) => { const b = document.createElement("button"); b.className = "blk " + cls; b.textContent = txt; b.onclick = fn; bx.appendChild(b); };
      const tag = document.createElement("div"); tag.className = "who"; tag.textContent = `${j ? "然後" : "就"} 分支：`; bx.appendChild(tag);
      if (!a.if.length) sub("add", "＋ 加分支條件（不加＝一定成立）", () => modPick("cond", r, null, (o) => { if (o) a.if.push(o); modRender(); }));
      a.if.forEach((cd, q) => sub("cd", "如果 " + modCondTxt(cd) + "　✎", () => modPick("cond", r, cd, (o) => { if (o) a.if[q] = o; else a.if.splice(q, 1); modRender(); }, true)));
      if (a.if.length && a.if.length < MOD_LIM.conds) sub("add", "＋ 再加條件（全部成立）", () => modPick("cond", r, null, (o) => { if (o) a.if.push(o); modRender(); }));
      for (const [key, word] of [["do", "　就 "], ["else", "　否則 "]]) {
        a[key].forEach((x, q) => sub("ac", word + modFmt(MB.act[x.a], x) + "　✎", () => modPick("act", r, x, (o) => { if (o) a[key][q] = o; else a[key].splice(q, 1); modRender(); }, true)));
        if (a[key].length < MOD_LIM.acts) sub("add", key === "do" ? "　＋ 條件成立時做…" : "　＋ 否則做…", () => modPick("act", r, null, (o) => { if (o) a[key].push(o); modRender(); }));
      }
      sub("add", "🗑 刪掉這個分支", () => { r.do.splice(j, 1); modRender(); });
      c.appendChild(bx);
    });
    if (r.do.length < MOD_LIM.acts) add("add", "＋ 加行為（依序做）", () => modPick("act", r, null, (o) => { if (o) r.do.push(o); modRender(); }));
    if (r.do.length < MOD_LIM.acts && r.do.filter((a) => a.a === "if" || a.a === "repeat").length < MOD_LIM.branches) add("add", "🔁 加重複（N 次）", () => { r.do.push({ a: "repeat", n: 3, do: [] }); modRender(); });
    if (r.do.length < MOD_LIM.acts && r.do.filter((a) => a.a === "if").length < MOD_LIM.branches) add("add", "⑂ 加分支（如果…就…否則…）", () => modPick("cond", r, null, (o) => { r.do.push({ a: "if", if: o ? [o] : [], do: [], else: [] }); modRender(); }));
    add("add", "⤵ 接著再加一段（這段發生過之後才開始）", () => modLinkNext(i));
    if (modLinked(m, i)) { c.style.marginLeft = "22px"; c.style.borderColor = "#8a7a3a"; head.querySelector(".who").textContent = `↳ 接著（第 ${modStage(m, i)} 段）`; }
    box.appendChild(c);
  });
  modDraftSave();
  if (!m.rules.length) box.innerHTML = `<div class="mcard who">還沒有規則。按下面「＋ 新增 Boss 規則」，或先點一個範本試試看。</div>`;
}
// 12-03 朋友回報「事件→條件→行為 之後沒辦法再接事件」：往下疊一段＝上一段最後自動「打開開關 X」，新的一段加條件「開關 X 已打開」
function modLinked(m, i) { const r = m.rules[i], p = m.rules[i - 1]; if (!p) return false; return r.if.some((c) => c.c === "flag" && c.is === "on" && p.do.some((a) => a.a === "flag" && a.on === "on" && a.f === c.f)); }
function modStage(m, i) { let k = 1; while (i > 0 && modLinked(m, i)) { k++; i--; } return k; }
function modLinkNext(i) {
  const m = MODS.cur, r = m.rules[i]; if (m.rules.length >= MOD_LIM.rules) return modMsg(`規則最多 ${MOD_LIM.rules} 段`);
  let L = r.do.find((a) => a.a === "flag" && a.on === "on")?.f;
  if (!L) { if (r.do.length >= MOD_LIM.acts) return modMsg(`這一段的行為已經 ${MOD_LIM.acts} 個了，先刪掉一個才能往下接`); const used = new Set(m.rules.flatMap((q) => [...q.do.filter((a) => a.a === "flag").map((a) => a.f), ...q.if.filter((c) => c.c === "flag").map((c) => c.f)])); L = Object.keys(MOD_FLAGS).find((k) => !used.has(k)); if (!L) return modMsg("開關都用完了（最多 6 個）"); r.do.push({ a: "flag", on: "on", f: L }); }
  modPick("ev", { who: r.who }, null, (on) => { if (!on) { modRender(); return; } const nr = { who: r.who, on, if: [{ c: "flag", f: L, is: "on" }], do: [] }; m.rules.splice(i + 1, 0, nr); modRender(); modPick("act", nr, null, (a) => { if (a) nr.do.push(a); modRender(); }); });
}
function modNewRule(who) {
  const m = MODS.cur; if (m.rules.length >= MOD_LIM.rules) return modMsg(`規則最多 ${MOD_LIM.rules} 條`);
  modPick("ev", { who }, null, (on) => { if (!on) return; m.rules.push({ who, on, if: [], do: [] }); modRender(); modPick("act", m.rules[m.rules.length - 1], null, (a) => { if (a) m.rules[m.rules.length - 1].do.push(a); modRender(); }); });
}
// 12-04 自訂武器編輯：名字、外觀、顏色、效果、8 個滑桿（強度上限在 modWeaponClean）
function modWeaponEdit() {
  const m = MODS.cur, o = Object.assign({ look: "pistol", name: "我的武器", color: "#ffd25a", fx: "none", dmg: 4, rate: 3, count: 1, spread: 3, speed: 520, size: 5, range: 740, pierce: 0 }, m.weapon || {});
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>🔫 自訂武器</h3><p class="who">玩家進測試房間就拿這把。強度上限：傷害×射速×發數最多 ${MOD_WDPS}（大約一般武器的 2～3 倍）。</p>`;
  const lab = (t) => { const l = document.createElement("label"); l.textContent = t; I.appendChild(l); return l; };
  lab("名字（最多 10 字）"); const nm = document.createElement("input"); nm.type = "text"; nm.maxLength = 10; nm.value = o.name; nm.oninput = () => { o.name = nm.value; }; I.appendChild(nm);
  for (const [k, title, tbl] of /** @type {[string, string, any][]} */ ([["look", "外觀", MOD_WLOOK], ["color", "子彈顏色", MOD_WCOL], ["fx", "子彈效果", MOD_WFX]])) { lab(title); const s = document.createElement("select"); for (const [v, t] of Object.entries(tbl)) { const op = document.createElement("option"); op.value = v; op.textContent = t; s.appendChild(op); } s.value = o[k]; s.onchange = () => { o[k] = s.value; }; I.appendChild(s); }
  const dps = lab(""); const showDps = () => { const d = o.dmg * o.rate * o.count; dps.textContent = `每秒傷害約 ${Math.round(d * 10) / 10}${d > MOD_WDPS ? `（超過 ${MOD_WDPS}，存檔時傷害會自動調低）` : ""}`; dps.style.color = d > MOD_WDPS ? "#ff8a8a" : "#9adfa0"; };
  for (const [k, title, lo, hi, st] of /** @type {[string, string, number, number, number][]} */ (MOD_WP)) { const l = lab(""); const r = document.createElement("input"); r.type = "range"; r.min = String(lo); r.max = String(hi); r.step = String(st); r.value = String(o[k]); const sh = () => { l.textContent = `${title}：${o[k]}`; }; r.oninput = () => { o[k] = Number(r.value); sh(); showDps(); }; sh(); I.appendChild(r); }
  showDps();
  const row = document.createElement("div"); row.className = "mrow";
  const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = "✓ 好"; ok.onclick = () => { const warn = []; m.weapon = modWeaponClean(o, warn); P.style.display = "none"; modRender(); modMsg(warn[0] ? "⚠ " + warn[0] : `🔫 「${m.weapon.name}」做好了，按「測試」試試看`); };
  const del = document.createElement("button"); del.className = "mbtn"; del.textContent = "🗑 不要自訂武器"; del.onclick = () => { delete m.weapon; P.style.display = "none"; modRender(); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "取消"; no.onclick = () => { P.style.display = "none"; };
  row.appendChild(ok); row.appendChild(del); row.appendChild(no); I.appendChild(row);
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
    if (!tbl[id]) {   /* 「或」這類進階積木：手機卡片只能刪，要改請用電腦版拖拉積木 */
      I.innerHTML = `<h3>${o0 ? modCondTxt(o0) : "?"}</h3><p class="who">這是進階積木，請用電腦版「拖拉積木」修改。</p>`;
      const b = document.createElement("button"); b.className = "blk add"; b.textContent = "🗑 刪掉這個"; b.onclick = () => { P.style.display = "none"; done(null); }; I.appendChild(b); return;
    }
    const def = tbl[id], o = { [key]: id }; for (const p of def.p) o[p.k] = o0?.[p.k] ?? p.d;
    if (kind === "cond" && o0?.neg) o.neg = true;
    I.innerHTML = `<h3>${def.zh.replace(/\{(\w+)\}/g, "…")}</h3>`;
    for (const p of def.p) {
      const l = document.createElement("label"); I.appendChild(l);
      if (p.t === "s") { const s = document.createElement("select"); for (const [k, v] of Object.entries(p.o)) { const op = document.createElement("option"); op.value = k; op.textContent = v; s.appendChild(op); } s.value = o[p.k]; s.onchange = () => { o[p.k] = s.value; }; l.textContent = p.k === "who" ? "對象" : p.k === "aim" ? "方向" : p.k === "kind" ? "種類" : p.k === "type" ? "召喚什麼" : "選項"; I.appendChild(s); }
      else if (p.t === "t") { const t = document.createElement("input"); t.type = "text"; t.maxLength = MOD_LIM.text; t.value = o[p.k]; t.oninput = () => { o[p.k] = t.value; }; l.textContent = "文字（最多 20 字）"; I.appendChild(t); }
      else {   // 12-03 朋友回報：數字也要能「跟著變」（基本值＋倍數×變數），範本有、自己卻做不出來
        const box = document.createElement("div"); I.appendChild(box);
        const draw = () => {
          box.innerHTML = "";
          if (o[p.k]?.op) { l.textContent = `${MOD_PN[p.k] ?? p.k}：${modExprTxt(o[p.k])}`; const b = document.createElement("button"); b.className = "mbtn"; b.textContent = "改回一般數字（算式要在電腦版改）"; b.onclick = () => { o[p.k] = p.d; draw(); }; box.appendChild(b); return; }
          const isVar = !!o[p.k] && typeof o[p.k] === "object";
          const upd = () => { l.textContent = `${MOD_PN[p.k] ?? p.k}：${isVar ? `${o[p.k].b}＋${MOD_VARS[o[p.k].v]}×${o[p.k].k}（最後會夾在 ${p.lo}～${p.hi}）` : o[p.k]} ${p.u ?? ""}`; };
          const slider = (label, min, max, step, get, set) => { const l2 = document.createElement("small"); const r = document.createElement("input"); r.type = "range"; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(get()); const sh = () => { l2.textContent = `${label}：${r.value}`; }; r.oninput = () => { set(Number(r.value)); sh(); upd(); }; sh(); if (label) box.appendChild(l2); box.appendChild(r); };
          if (!isVar) slider("", p.lo, p.hi, p.step ?? 1, () => o[p.k], (v) => { o[p.k] = v; });
          else {
            const s = document.createElement("select"); for (const [k, v] of Object.entries(MOD_VARS)) { const op = document.createElement("option"); op.value = k; op.textContent = v; s.appendChild(op); } s.value = o[p.k].v; s.onchange = () => { o[p.k].v = s.value; upd(); }; box.appendChild(s);
            slider("基本值", p.lo, p.hi, p.step ?? 1, () => o[p.k].b, (v) => { o[p.k].b = v; });
            slider("倍數（可以是負的）", -5, 5, 0.05, () => o[p.k].k, (v) => { o[p.k].k = v; });
          }
          const tg = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = isVar; tg.appendChild(cb); tg.appendChild(document.createTextNode(" 跟著變（例如血越少彈幕越多）")); tg.style.cssText = "display:flex;gap:6px;align-items:center;font-size:14px";
          cb.onchange = () => { o[p.k] = cb.checked ? { v: "lost", k: 0.1, b: typeof o[p.k] === "number" ? o[p.k] : p.d } : (o[p.k]?.b ?? p.d); draw(); };
          box.appendChild(tg); upd();
        };
        draw();
      }
    }
    if (kind === "cond") { const tg = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!o.neg; cb.onchange = () => { if (cb.checked) o.neg = true; else delete o.neg; }; tg.appendChild(cb); tg.appendChild(document.createTextNode(" 相反（「不是」這樣才成立）")); tg.style.cssText = "display:flex;gap:6px;align-items:center;font-size:14px;margin-top:10px"; I.appendChild(tg); }   /* 12-03 學 Scratch 的「不是」 */
    const row = document.createElement("div"); row.className = "mrow";
    const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = "✓ 好"; ok.onclick = () => { P.style.display = "none"; const { mod } = modValidate({ rules: [{ who: rule.who, on: kind === "ev" ? o : { e: "start" }, if: kind === "cond" ? [o] : [], do: kind === "act" ? [o] : [{ a: "say", msg: "x" }] }] }); const clean = mod.rules[0]; done(kind === "ev" ? clean.on : kind === "cond" ? clean.if[0] : clean.do[0]); };
    const back = document.createElement("button"); back.className = "mbtn"; back.textContent = "← 換一個"; back.onclick = list; row.appendChild(ok); row.appendChild(back); I.appendChild(row);
  };
  if (cur) edit(cur[key], cur); else list();
}
async function modSave() {
  modSync(); const { mod, warn } = modValidate(MODS.cur);
  if (!MODS.code) return modCode();
  try { const j = await modApi("mod/save", { code: MODS.code, id: MODS.curId, mod, consent: true, via: "editor" }); MODS.curId = j.id; modDraftSave(); modMsg(`☁ 已存到伺服器（編號 ${j.id}）${warn.length ? "　⚠ " + warn[0] : ""}`); modApi("mod/get", { id: j.id }).then((g) => { if (g.plays) modMsg(`☁ 已存（編號 ${j.id}）　📊 ${modStatsTxt(g)}`); }).catch(() => { }); } catch (e) { modMsg("⚠ " + e.message); }
}
// 12-03 主人：封閉測試開放 Agent／AI 做模組 → 匯出給 AI 改、把 AI 寫的 JSON 貼回來（一樣過檢查器）
function modExport() {
  modSync(); const t = JSON.stringify(modValidate(MODS.cur).mod);
  try { navigator.clipboard.writeText(t).then(() => modMsg("📤 已複製模組 JSON，可以貼給 AI 改，改完用「匯入」貼回來"), () => prompt("複製下面的 JSON：", t)); } catch { prompt("複製下面的 JSON：", t); }
}
function modImport() {
  const t = prompt("貼上模組 JSON（格式說明：封閉測試網址後面加 agent.md）"); if (!t) return;
  let j; try { j = JSON.parse(t); } catch { return modMsg("⚠ 這不是正確的 JSON"); }
  const { mod, warn } = modValidate(j); if (!mod.rules.length) return modMsg("⚠ 沒有可以用的規則" + (warn[0] ? "：" + warn[0] : ""));
  MODS.cur = mod; MODS.curId = ""; modRender(); modMsg(`📥 已匯入「${mod.name}」（${mod.rules.length} 條規則）${warn.length ? `　⚠ 有 ${warn.length} 個地方被修正：${warn[0]}` : ""}`);
}
// 12-03 創作者取名＋分享（第 2 天提前做）：名字存在伺服器這組邀請碼底下；分享＝手機叫系統分享，電腦複製連結＋Threads／X 按鈕
async function modWhoLoad() {
  if (MODS.name == null) { try { const j = await modApi("mod/me", { code: MODS.code }); MODS.name = j.name || ""; MODS.av = j.av || ""; } catch { MODS.name = ""; } }
  const a = $("modAv"); if (a) a.innerHTML = avImg(MODS.av || "p:player", 28);
  const w = $("modWho"); if (w) w.textContent = MODS.name ? `✎ 創作者：${MODS.name}` : "✎ 取一個創作者名字";
  if (!MODS.name && !MODS.askedName) { MODS.askedName = true; modRename(); }
}
function modRename() {
  const n = (prompt("你的創作者名字（1～12 個中英文、數字或底線，會顯示在你的模組上）", MODS.name || "") || "").trim(); if (!n) return;
  modApi("mod/name", { code: MODS.code, name: n }).then((j) => { MODS.name = j.name; modWhoLoad(); modMsg(`✓ 創作者名字：${j.name}`); }).catch((e) => modMsg("⚠ " + e.message));
}
async function modShare() {
  if (!MODS.curId) { await modSave(); if (!MODS.curId) return; }
  modSync(); const url = `${location.origin}/intro/rogue_mod/?mod=${MODS.curId}`, name = MODS.cur?.name || "我的模組";
  const text = `我在深淵房間做了一個模組「${name}」${MODS.name ? `（作者 ${MODS.name}）` : ""}，來挑戰看看！`;
  if (isTouch && navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch { } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch { }
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>🔗 分享「${modText(name, 16)}」</h3><p class="who">連結已經複製了，可以直接貼給朋友。沒有邀請碼的人也能試玩，但不能進編輯器。</p>`;
  const inp = document.createElement("input"); inp.type = "text"; inp.value = url; inp.readOnly = true; inp.style.cssText = "width:100%;font:inherit;padding:6px"; inp.onclick = () => inp.select(); I.appendChild(inp);
  const row = document.createElement("div"); row.className = "mrow";
  for (const [lab, href] of [["Threads", `https://www.threads.net/intent/post?text=${encodeURIComponent(text + " " + url)}`], ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`], ["LINE", `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`]]) { const a = document.createElement("a"); a.className = "mbtn"; a.textContent = "分享到 " + lab; a.href = href; a.target = "_blank"; a.rel = "noopener"; row.appendChild(a); }
  const ok = document.createElement("button"); ok.className = "big2"; ok.textContent = "✓ 好"; ok.onclick = () => { P.style.display = "none"; }; row.appendChild(ok); I.appendChild(row);
}
// 12-04 第 2 天：創作者頭像（預設＝遊戲角色造型，或上傳自己的圖：瀏覽器縮成 32×32 PNG，伺服器檢查格式；主人可移除）＋模組遊玩數據
const AV_PRE = ["player", "abyss", "astral", "ember", "engineer", "frost", "inkmiko", "lanternmaid", "lantern", "ninja", "prism", "ranger"];
function avSrc(av) {
  if (typeof av !== "string") return "";
  if (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(av)) return av;
  if (!av.startsWith("p:")) return "";
  const k = av.slice(2), s = spr(k === "player" ? "player/player_idle" : `player/skin_${k}_idle`); if (!s) return "";
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  const sz = Math.min(s.w, s.h); x.drawImage(s.img, Math.round((s.w - sz) / 2), 0, sz, sz, 0, 0, 32, 32); return c.toDataURL();
}
function avImg(av, px) { const s = avSrc(av); return s ? `<img src="${s}" width="${px}" height="${px}" style="image-rendering:pixelated;vertical-align:middle;background:#1d221c">` : "🙂"; }
function modStatsTxt(g) { const m = Math.floor((g.avgSec || 0) / 60), s = (g.avgSec || 0) % 60; return `${g.players || 0} 人玩過・${g.plays || 0} 局・通關率 ${g.clear || 0}%・平均 ${m}:${String(s).padStart(2, "0")}`; }
function modAvatarPick() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>🖼 選一個頭像</h3><p class="who">會顯示在你的模組旁邊。可以選遊戲裡的造型，或上傳自己的圖（會縮成 32×32 像素）。</p><div id="avGrid" style="display:flex;flex-wrap:wrap;gap:8px"></div>`;
  const set = (av) => modApi("mod/avatar", { code: MODS.code, av }).then((j) => { MODS.av = j.av; P.style.display = "none"; modWhoLoad(); modMsg("✓ 頭像換好了"); }).catch((e) => modMsg("⚠ " + e.message));
  for (const k of AV_PRE) { const b = document.createElement("button"); b.className = "mbtn"; b.innerHTML = avImg("p:" + k, 48); b.onclick = () => set("p:" + k); $("avGrid").appendChild(b); }
  const row = document.createElement("div"); row.className = "mrow";
  const up = document.createElement("label"); up.className = "mbtn"; up.textContent = "📷 上傳自己的圖"; up.style.cursor = "pointer";
  const fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*"; fi.style.display = "none"; up.appendChild(fi);
  fi.onchange = () => { const f = fi.files?.[0]; if (!f) return; const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); const sz = Math.min(img.width, img.height); x.drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, 32, 32); URL.revokeObjectURL(img.src); set(c.toDataURL("image/png")); }; img.onerror = () => modMsg("⚠ 這張圖讀不出來"); img.src = URL.createObjectURL(f); };
  const no = document.createElement("button"); no.className = "big2"; no.textContent = "取消"; no.onclick = () => { P.style.display = "none"; };
  row.appendChild(up); row.appendChild(no); I.appendChild(row);
}
// 分享連結打開時：模組名字、作者（頭像）、簡介、遊玩數據，再問要不要試玩
function modInvite(mid, j) {
  modEl(); const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>🧩 ${modText(j.mod.name, 16)}</h3><p class="who">${j.author ? `${avImg(j.authorAv || "p:player", 32)} 作者 ${modText(j.author, 12)}` : "作者還沒取名字"}</p>${j.mod.desc ? `<p>${modText(j.mod.desc, 40)}</p>` : ""}<p class="who">📊 ${j.plays ? modStatsTxt(j) : "還沒有人玩過，你是第一個！"}</p><p class="who">玩家用積木做的模組。試玩不會拿到結晶、也不算成就。</p>`;
  { /* 12-04 玩法說明：規則白話化 */ const box = document.createElement("div"); box.style.cssText = "background:#1d221c;border:2px solid #4a5a3a;padding:6px 8px;margin:6px 0;font-size:14px;line-height:1.5";
    const h = document.createElement("b"); h.textContent = "📜 玩法（這個模組會發生的事）"; box.appendChild(h);
    const lines = [modWeaponTxt(j.mod.weapon), ...(j.mod.rules || []).map(modRuleTxt)].filter(Boolean);
    for (const s of lines.slice(0, 13)) { const d = document.createElement("div"); d.textContent = "・" + s; box.appendChild(d); }
    const tip = document.createElement("div"); tip.className = "who"; tip.textContent = "打的時候，規則一觸發，畫面上方會用小字說是哪一條。"; box.appendChild(tip); I.appendChild(box); }
  const row = document.createElement("div"); row.className = "mrow";
  const go = document.createElement("button"); go.className = "big2"; go.textContent = "▶ 試玩"; go.onclick = () => { P.style.display = "none"; if (NET.role) { alert("⚠ 連線房間裡不能測試模組，先離開房間再測"); return; } MODS.curId = mid; modStart(j.mod); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "不用了"; no.onclick = () => { P.style.display = "none"; };
  const rp = document.createElement("button"); rp.className = "mbtn"; rp.textContent = "🚩 檢舉"; rp.onclick = () => modReport(mid);
  row.appendChild(go); row.appendChild(no); row.appendChild(rp); I.appendChild(row);
}
// 12-04 檢舉：選原因＋補充一句 → 伺服器先把模組隱藏、通知管理員
function modReport(mid) {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block";
  I.innerHTML = `<h3>🚩 檢舉這個模組</h3><p class="who">送出後這個模組會先隱藏，管理員看過再決定刪掉或恢復。</p>`;
  const why = { nsfw: "不雅／色情", ip: "侵權（用了別人的作品）", hate: "歧視／霸凌", spam: "廣告／洗版", other: "其他" };
  for (const [k, v] of Object.entries(why)) { const b = document.createElement("button"); b.className = "blk cd"; b.textContent = v; b.onclick = () => { const note = prompt("想補充說明嗎？（可以不填，最多 100 字）") || ""; modApi("mod/report", { id: mid, why: k, text: note.slice(0, 100) }).then(() => { I.innerHTML = `<h3>✓ 收到了</h3><p class="who">謝謝你，管理員會盡快處理。</p>`; setTimeout(() => { P.style.display = "none"; }, 1800); }).catch((e) => alert("⚠ " + e.message)); }; I.appendChild(b); }
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "取消"; no.onclick = () => { P.style.display = "none"; }; I.appendChild(no);
}
// 12-04 P0：「我的模組」：列出這組邀請碼存過的模組（伺服器 mod/list），點了就打開繼續改；也可以開一個新的
async function modMine() {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block"; I.innerHTML = `<h3>📂 我的模組</h3><p class="who">讀取中…</p>`;
  let L = []; try { L = (await modApi("mod/list", { code: MODS.code })).mods || []; } catch (e) { I.innerHTML = `<h3>📂 我的模組</h3><p class="who">⚠ ${modText(e.message, 60)}</p>`; }
  I.innerHTML = `<h3>📂 我的模組</h3><p class="who">${L.length ? "點一個繼續改（現在編輯器裡沒存的改動會被換掉）" : "還沒有存到伺服器的模組。做好之後按「☁ 存到伺服器」就會出現在這裡。"}</p>`;
  for (const x of L) {
    const b = document.createElement("button"); b.className = "blk ac"; const cur = x.id === MODS.curId;
    b.textContent = `${cur ? "✎ " : ""}${modText(x.name, 16) || "未命名模組"}　第 ${x.ver} 版・${x.players || 0} 人玩過${cur ? "（現在開著的）" : ""}${x.hidden ? "　🚩 被檢舉，暫時隱藏" : ""}`;
    b.onclick = async () => { try { const g = await modApi("mod/get", { id: x.id, code: MODS.code }); MODS.cur = g.mod; MODS.curId = x.id; P.style.display = "none"; modRender(); modMsg(`📂 已打開「${g.mod.name}」（編號 ${x.id}）`); } catch (e) { modMsg("⚠ " + e.message); } };
    I.appendChild(b);
  }
  const row = document.createElement("div"); row.className = "mrow";
  const nw = document.createElement("button"); nw.className = "big2"; nw.textContent = "＋ 開一個新模組"; nw.onclick = () => { if (!confirm("開新模組？現在編輯器裡的內容如果還沒存到伺服器會不見。")) return; MODS.cur = JSON.parse(JSON.stringify(MOD_TEMPLATES[0])); MODS.curId = ""; P.style.display = "none"; modRender(); modMsg("已開一個新模組（從「火球 Boss」範本開始）"); };
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "關閉"; no.onclick = () => { P.style.display = "none"; };
  row.appendChild(nw); row.appendChild(no); I.appendChild(row);
}
// 12-04 教學影片：6 段短片（自動重複播放），字幕跟著遊戲語言；面板裡可以切換段落、上一段／下一段
const MOD_TUT = [["先玩一個範本", 17], ["規則：當／如果／就", 30], ["數字跟著變、分支", 22], ["自訂武器", 33], ["存檔、我的模組、分享", 23], ["電腦版拖拉積木", 13]];
function modTutorial(i) {
  const P = $("modPick"), I = $("modPickIn"); P.style.display = "block"; i = Math.max(0, Math.min(MOD_TUT.length - 1, i));
  const lang = LANG === "en" ? "en" : "zh", n = i + 1;
  I.innerHTML = `<h3>📺 教學影片 ${n}／${MOD_TUT.length}：${i18nAny(MOD_TUT[i][0])}</h3>`;
  const v = document.createElement("video"); v.src = `tut/ch${n}.mp4`; v.poster = `tut/ch${n}.jpg`; v.loop = true; v.muted = true; v.autoplay = true; v.controls = true; v.playsInline = true; v.preload = "auto"; v.style.cssText = "width:100%;max-height:60vh;background:#000;display:block";
  const tr = document.createElement("track"); tr.kind = "subtitles"; tr.srclang = lang; tr.src = `tut/ch${n}.${lang}.vtt`; tr.default = true; v.appendChild(tr);
  v.addEventListener("loadedmetadata", () => { for (const q of v.textTracks) q.mode = "showing"; });
  I.appendChild(v); v.play?.().catch(() => { });
  const row = document.createElement("div"); row.className = "mrow"; row.style.flexWrap = "wrap";
  const nav = (txt, j, cls = "mbtn") => { const b = document.createElement("button"); b.className = cls; b.textContent = txt; b.onclick = () => modTutorial(j); row.appendChild(b); };
  if (i > 0) nav("◀ 上一段", i - 1); if (i < MOD_TUT.length - 1) nav("下一段 ▶", i + 1, "big2");
  const no = document.createElement("button"); no.className = "mbtn"; no.textContent = "關閉"; no.onclick = () => { v.pause(); P.style.display = "none"; }; row.appendChild(no); I.appendChild(row);
  const list = document.createElement("div"); list.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:10px";
  MOD_TUT.forEach(([name, sec], j) => { const b = document.createElement("button"); b.className = "mbtn"; b.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:2px;width:118px;${j === i ? "outline:3px solid #ffd25a" : ""}`; const img = document.createElement("img"); img.src = `tut/ch${j + 1}.jpg`; img.style.cssText = "width:110px;aspect-ratio:16/9;object-fit:cover"; const s = document.createElement("small"); s.textContent = `${j + 1}. ${i18nAny(name)}（${sec} 秒）`; b.appendChild(img); b.appendChild(s); b.onclick = () => modTutorial(j); list.appendChild(b); });
  I.appendChild(list);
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
  let restored = false;
  if (!MODS.cur) { const d = modDraftLoad(); if (d) { MODS.cur = d.mod; MODS.curId = d.id; restored = true; } else MODS.cur = JSON.parse(JSON.stringify(MOD_TEMPLATES[0])); }
  modEl().style.display = "block"; modRender(); modWhoLoad();
  if (!restored && !localStorage.getItem("abyss_mod_tut_hint")) { try { localStorage.setItem("abyss_mod_tut_hint", "1"); } catch { } modMsg("📺 第一次做模組？右上角「教學影片」有 6 段短片，忘了隨時可以回來看"); }
  if (restored) modMsg(`↩ 已恢復上次的草稿「${MODS.cur.name}」${MODS.curId ? `（編號 ${MODS.curId}）` : "（還沒存到伺服器）"}`);
}
// 大廳入口（只有封閉測試網址看得到）＋分享連結 ?mod=<id>（沒有邀請碼也能直接試玩，不能進編輯器；分享按鈕第 2 天做）
if (MOD_BETA) {
  const add = () => { const lob = $("lobby"); if (!lob || $("bMod")) return; const b = document.createElement("button"); b.className = "big"; b.id = "bMod"; b.textContent = "🧩 積木模組（封閉測試）"; b.style.background = "linear-gradient(180deg,#c89aff,#7a4ad0)"; b.onclick = modOpen; const st = $("bStart"); st?.parentNode?.insertBefore(b, st.nextSibling); };
  add(); setTimeout(add, 500);
  const mid = new URLSearchParams(location.search).get("mod");
  if (mid && /^[a-z0-9]{6,12}$/.test(mid)) setTimeout(() => modApi("mod/get", { id: mid }).then((j) => modInvite(mid, j)).catch((e) => { if (/\u96b1\u85cf/.test(e.message)) alert("🚩 " + e.message); }), 1200);
}
export { MB, MODS, MOD_LIM, MOD_PN, MOD_VARS, modDraw, modEnd, modFire, modMsg, modRender, modStart, modSync, modTick, modValidate };
