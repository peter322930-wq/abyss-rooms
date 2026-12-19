import { $, G, VH, VW, dist, i18nAny, isTouch, storageWarning } from './00_setup.js';
import { ACC, accRunStart, meta, readSigned, saveNow, saveSoon, signSave } from './01_save.js';
import { armApply, armWear } from './04a_armor.js';
import { ENT, enClean, enRun, enchApply } from './04b_ench.js';
import { farmDishApply } from './04c_farm.js';
import { sysCanStart, sysMissionNew, sysResume, sysResumeAfter, sysSetup } from './04s_sys.js';
import { enterRift, riftGoTest } from './04x_anomaly.js';
import { blessExpire, goRoom, relicBan, trialPlan } from './05_rooms.js';
import { giveRelic, ownedChar } from './08_player.js';
import { lorePlanFloor, stAdd } from './09_story.js';
import { SKINS, ownedSkin } from './10_skins.js';
import { diffUnlocked, setState } from './11_panels.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- run state
G.state = "lobby"; G.R = null; G.P = null; G.room = null; G.floorMap = null;
G.drones = []; G.temps = []; G.lines = []; G.bullets = []; G.enemies = []; G.parts = []; G.texts = []; G.pickups = []; G.shake = 0; G.fade = 0; G.hitstop = 0; G.bannerT = 0; G.bannerTxt = "";

// 11-29 co-op: PL = every player in the run (host simulates all of them), ME = the one this browser controls.
// Most game code still works on the global P ("the player being processed right now"); withP() swaps it.
G.PL = []; G.ME = null;
const PCOL = ["#4a8aff", "#5ae08a", "#ffb04a", "#ff7ad0"];
function withP(p, fn) { const old = G.P; G.P = p; try { return fn(); } finally { G.P = old; } }
// 12-05 主人：連線分頭探索——沒在打仗時大家可以各自去不同的非戰鬥房。房主：p.rm＝那個人所在的房間（G.room＝目前正在算的那間）；
//   房客：p.away＝那個隊友不在我這間（快照帶的）。here(p)＝這個玩家在「目前這間」，怪物、子彈、撿東西、畫圖都只看同一間的人
function here(p) { return p.rm ? p.rm === G.room : !p.away; }
function alivePL() { return G.PL.filter((p) => !p.down && here(p)); }
function nearestPL(o) { let best = null, bd = 1e9; for (const p of G.PL) { if (p.down || !here(p)) continue; const d = dist(o, p); if (d < bd) { bd = d; best = p; } } return best; }
function newPlayer(up = meta.up, slot = 0, name = "", ch = "rookie", skin = "explorer", wear = {}, ench = {}) {   // 12-13 wear＝穿的盔甲（04a_armor）；ench＝附魔等級（04b_ench）
  const L = (id) => Math.min(up?.[id] ?? 0, DATA.meta.find((u) => u.id === id)?.max ?? Infinity);
  const p = { x: VW / 2, y: VH / 2, r: 12, hp: 6, maxHp: 6, shield: 2, maxShield: 2, shieldDelay: 3, shieldT: 0, inv: 0, speed: 190,
    dmgMul: 1, rateMul: 1, extraShots: 0, pierce: 0, bounce: 0, homing: 0, lifesteal: 0, crit: 0.05, burn: 0, sizeMul: 1, magnet: false, coinMul: 1,
    rollCd: 1, rollBuff: false, burnMul: 1, spin: 0, slowT: 0, frostImmune: false, lavaImmune: false, freezeHit: false, rollT: 0, rollCdT: 0, buffT: 0, rx: 0, ry: 0, aim: 0,
    weapons: [DATA.start.weapon], wi: 0, fireT: 0, relics: [], coins: 0, revive: L("revive"), face: 1,
    id: "p" + slot, slot, name: name || "P" + (slot + 1), col: PCOL[slot % 4], down: false, inp: { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }, relicLv: L("relic"), char: DATA.chars[ch] ? ch : "rookie", skillT: 0, skillCd: 0, rollDmgT: 0, pet: null, skin: SKINS[skin] ? skin : "explorer" };
  p.maxHp += L("hp"); p.hp = p.maxHp; p.baseMaxHp = p.maxHp;   // 12-04 依血量加傷用這個（不含天賦、打王成長）
  p.dmgMul *= 1 + 0.08 * L("dmg"); p.coins += 15 * L("coins");   // 12-12 修：12-04 加上面那行註解時把這兩個永久升級一起註解掉了（基礎傷害、開局金幣從那時起所有難度都沒生效）
  p.maxMp = DATA.mana.start + DATA.mana.perUp * L("mana"); p.mp = p.maxMp; p.mpDrop = 0; p.siphon = 0; p.thrift = 0;   // 12-01 藍量模式（沒開也有欄位，不會用到）
  armApply(p, wear);   // 12-13 三套大關盔甲
  enchApply(p, ench);   // 12-13 附魔台
  return p;
}
function makeDecks() {
  return { relicDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage).map((k) => [k, DATA.relics[k].w ?? 2]))),
           weaponDeck: GEN.deck(Object.fromEntries(Object.keys(DATA.weapons).filter((k) => k !== DATA.start.weapon && !DATA.forge?.[k] && !DATA.weapons[k].artifact && !DATA.weapons[k].mod).map((k) => [k, 2]))) };   // 12-02 神器不進商店／寶箱
}
// ---------------------------------------------------------------- 11-29 run save (single player): leave mid-run, continue later from the lobby.
// Saved only at safe moments (no living enemy, player standing): every few seconds, when the tab is hidden, and from the pause menu.
// Closing the page mid-fight therefore resumes from the last cleared room. Co-op runs are not saved.
const RUN_KEY = "abyss_rooms_run_v1";
G.runSaveT = 3;
function runSafe() { return G.R && !G.R.modRun && G.R.floor < 4 && !NET.role && G.ME && !G.ME.down && G.room && G.floorMap && (G.state === "play" || G.state === "pause") && !G.enemies.some((e) => !e.dead); }
function saveRun() {
  if (!runSafe()) return false;
  const pl = { ...G.ME }; delete pl.inp; delete pl.link; delete pl.rm; delete pl.spins; if (pl.pet) pl.pet = { ...pl.pet, tgt: null };
  const r = { ...G.R }; delete r.rng; delete r.relicDeck; delete r.weaponDeck;
  const data = { v: 1, at: Date.now(), R: r, rd: G.R.relicDeck.state(), wd: G.R.weaponDeck.state(), P: pl, room: GEN.key(G.room.x, G.room.y), rooms: [...G.floorMap.values()].map((c) => c.W ? { ...c, W: undefined } : c) };
  try { localStorage.setItem(RUN_KEY, signSave(data)); return true; } catch { storageWarning(); return false; }
}
function loadRunSave() { const r = readSigned(RUN_KEY); if (r.status === "tampered") { clearRunSave(); G.saveWarn = "⚠ 「繼續上一局」的存檔被手動修改過，已刪除。"; return null; } const s = r.data; return s && s.v === 1 && s.R && s.P && s.rooms ? s : null; }
function clearRunSave() { try { localStorage.removeItem(RUN_KEY); } catch { } }
function resumeRun() {
  const s = loadRunSave(); if (!s) return false;
  try {
    G.R = Object.assign({}, s.R, makeDecks()); G.R.relicDeck.load(s.rd); G.R.weaponDeck.load(s.wd);
    G.R.rng = GEN.rng(((G.R.seed ^ s.at) >>> 0) || 1); DATA.setMode(G.R.diff);
    if (DF().ultra && !G.R.endless && G.R.ultraFree && G.R.mult > 0) { delete G.R.ultraFree; G.R.keepMul = DF().keep ?? 0.5; }   // 12-06 改版前存的究極簡單局：也改成帶回 5 成（模組局 mult＝0 不動）
    const p = Object.assign(newPlayer(G.R.daily ? {} : meta.up, 0, ""), s.P); if (s.P.sharp == null && !G.R.daily) enchApply(p, enClean(meta.ench));   /* 12-13 附魔上線前存的局：補上附魔 */
    { const C = DATA.caps; p.crit = Math.min(C.chance, p.crit ?? 0); p.lifesteal = Math.min(C.chance + (hasSyn(p, "lifeline") ? 0.1 : 0), p.lifesteal ?? 0); p.sizeMul = Math.min(C.range, p.sizeMul ?? 1); if (p.meleeMul) p.meleeMul = Math.min(C.range, p.meleeMul); if (p.beamMul) p.beamMul = Math.min(C.range, p.beamMul); }   // 12-01 舊存檔也套上限
    p.inp = { mx: 0, my: 0, aim: 0, hasAim: false, fire: false }; p.down = false; p.inv = 1.5; p.rollT = 0; p.armRolled = 0; p.armTrT = 0; p.armStill = 0; p.fireT = 0.3;
    // 已下架的造型只在本局改用預設外觀，保留帳號內的購買紀錄。
    if (!SKINS[p.skin]) p.skin = "explorer";
    G.PL = [p]; G.P = G.ME = p; if (G.R.sys) sysResume(p);   // 12-09 系統模式：上次在戰鬥中離開 → 扣 1 條命
    G.floorMap = new Map(s.rooms.map((c) => [GEN.key(c.x, c.y), c]));
    G.room = G.floorMap.get(s.room) ?? [...G.floorMap.values()].find((c) => c.type === "start");
    G.bullets = []; G.parts = []; G.texts = []; G.temps = []; G.lines = []; G.drones = []; G.atr = []; G.bholes = []; G.portals = []; G.enemies = []; G.pickups = G.room.items;   /* 12-15 修：上一局殘留的盔甲軌跡 */
    if (!G.room.cleared && !["start", "shop", "treasure"].includes(G.room.type)) G.room.cleared = true;   // saves are only taken with no enemy alive
    G.restoreChests?.();
    G.runSaveT = 3; setState("play");
    banner(`▶ 繼續上一局：${G.R.endless ? "∞ " : ""}第 ${G.R.depth} 層　${DATA.floors[G.R.floor].name}`);
    sysResumeAfter();
    return true;
  } catch (err) { console.error(err); clearRunSave(); G.R = null; return false; }
}
// 手機剛開局就切分頁時，延遲寫入的永久進度還沒等到下一幀。即使在戰鬥中也要先寫入它。
function saveBeforeHide() {
  if (G.saveT > 0) saveNow();
  saveRun();
}
addEventListener("pagehide", saveBeforeHide);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveBeforeHide(); });
// 12-16 主人：難度倍率 × 怪物強度倍率。普通、強度 0 ＝ 100%（血量 0.85、彈速 0.9 是普通原本實際跑的數值，保留）。
//   總倍率 m ＝ 難度 mul × (1 + 0.1 × 強度 S)；血量、傷害完全照 m（不設上限）；彈速、移速、攻速只吃 m 的一部分（soft）並有硬上限，不然疊高了玩不了。
//   數量（精英、支援怪、補血）和結晶不吃。其他欄位（name、ultra、sys、elite…）照 DATA.difficulty 原樣傳出去。
function diffMulOf(k, S) { const b = DATA.difficulty[k] ?? DATA.difficulty.normal; return (b.mul ?? 1) * (1 + DATA.strength.per * Math.max(0, S | 0)); }
let DF_C = null;   // 快取（難度、強度沒變就不重算；每顆子彈都會呼叫 DF()）
function DF() {
  const k = DATA.difficulty[G.R?.diff] ? G.R.diff : "normal", S = Math.max(0, (G.R?.str ?? 0) | 0), c = DF_C;
  if (c && c.k === k && c.S === S && c.d === DATA.difficulty[k]) return c.v;
  const v = difficultyAt(k, S);
  DF_C = { k, S, d: DATA.difficulty[k], v }; return v;
}
// 同一套公式供大廳的初始難度說明與遊戲內的快取使用。
function difficultyAt(k, S) {
  const ST = DATA.strength, b = DATA.difficulty[k], m = diffMulOf(k, S), soft = 1 + (m - 1) * ST.soft;
  return { ...b, hp: ST.base.hp * m, dmg: m, bullet: Math.min(ST.cap.bullet, ST.base.bullet * soft), spd: Math.min(ST.cap.spd, soft), rate: Math.min(ST.cap.rate, soft), mulTot: m, str: S };
}
// 選「繼續往下」時加怪物強度（一般模式與無盡共用）；只在這裡改 G.R.str
function addStrength(n) { G.R.str = Math.max(0, (G.R.str | 0) + n); if (n > 0) G.R.mult *= DATA.strength.crystal ** n; }   // 12-17 主人：怪物強度每 +1，結晶倍率 ×1.3（+2 ＝ ×1.69）
// 12-03 主人：第一局的小提示（不能擋畫面）：只在前 3 局、每則一輩子只出現一次，畫面邊緣小字、點不到，5～7 秒自己消失
let COACH_T = 0;
function coach(id, txt, sec = 6) {
  if (NET.role === "guest" && id !== "ctl") return;
  if (!(meta.runs <= 3)) return;
  let seen = {}; try { seen = JSON.parse(localStorage.getItem("abyss_coach") || "{}"); } catch { }
  if (seen[id]) return; seen[id] = 1; try { localStorage.setItem("abyss_coach", JSON.stringify(seen)); } catch { }
  const el = document.getElementById("coach"); if (!el) return;
  el.textContent = txt; el.style.opacity = "1"; clearTimeout(COACH_T); COACH_T = setTimeout(() => { el.style.opacity = "0"; }, sec * 1000);
}
// 12-03 每日挑戰：台灣時間的日期 → 固定種子（全服同一張地圖）
function dailyDay() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
function dailySeed(day) { let h = 2166136261; for (const ch of "abyss-daily-" + day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 1e9; }
// 12-03 每日深淵狀態：依台灣日期固定抽一個（全服一樣）
function todayState() { const L = DATA.dailyStates; return L[dailySeed("state-" + dailyDay()) % L.length]; }
// 12-07 主人：流浪商人。今天的三樣貨（全服一樣）、包包裡還沒用的貨、開局時把包包裡的貨帶上
function merchN(t = Date.now()) { return Math.floor((t + 8 * 3600000) / 86400000); }   // 台灣日期的天數
function merchDay(t = Date.now()) { return new Date(t + 8 * 3600000).toISOString().slice(0, 10); }
function merchStock(n = merchN()) { const Ls = DATA.merchant.lists, c = Math.floor(n / Ls[0].ids.length); return Ls.map((L, i) => ({ slot: i, kind: L.kind, id: L.ids[(n + c * i) % L.ids.length], price: L.price })); }
function merchOk(it) { return !!it && (it.k === "w" ? !!DATA.weapons[it.id] && !DATA.weapons[it.id].artifact && !DATA.weapons[it.id].mod : it.k === "r" && !!DATA.relics[it.id]); }
function merchBag() { const b = meta.merch?.bag; return Array.isArray(b) ? b.filter(merchOk).slice(0, DATA.merchant.bagMax) : []; }
function merchGot() { const m = meta.merch; return m && m.day === merchDay() && Array.isArray(m.got) ? m.got : []; }
function merchApply() {
  const bag = merchBag(); if (!bag.length) return false; const names = [];
  for (const it of bag) {
    if (it.k === "w") { if (G.ME.weapons[0] === DATA.start.weapon) G.ME.weapons[0] = it.id; else if (G.ME.weapons.length < 2 && !G.ME.weapons.includes(it.id)) G.ME.weapons.push(it.id); else continue; names.push(DATA.weapons[it.id].name); }
    else { withP(G.ME, () => giveRelic(it.id, true)); names.push((it.a ? "🌸" : "") + DATA.relics[it.id].name); }   // 12-18 🌸＝靈花祭壇換的
  }
  meta.merch = { ...(meta.merch || {}), bag: [] }; if (!ACC.on) saveNow();   // 有帳號的：伺服器在「開局」那一步清掉包包
  G.R.merch = names.length;
  if (names.length) setTimeout(() => { if (G.R && G.state === "play") banner(`🧳 流浪商人的貨：這局開局帶著 ${names.join("、")}`); }, 900);
  return true;
}
function startRun(endless = false, daily = false, modRun = false) {   // 12-03 modRun：積木模組測試房間（16_mods modStart 接手後面的流程）
  if (daily || modRun) endless = false; if (modRun) daily = false;
  let diff0 = daily ? "normal" : DATA.difficulty[meta.diff] && diffUnlocked(meta.diff) ? meta.diff : "normal";
  if (DATA.difficulty[diff0].sys) { if (sysCanStart(daily, modRun)) endless = true; else diff0 = ["doom", "hell", "hard"].find((k) => diffUnlocked(k)) ?? "normal"; }   // 12-09 系統模式：只能單人、一定是無盡；連線／模組測試／沒過開局關卡就退回「已解鎖的最高難度」（終焉→地獄→困難→普通）
  G.R = { diff: diff0, endless, depth: 1, loop: 0, seed: Math.floor(Math.random() * 1e9), floor: 1, crystals: 0, mult: 1, mods: [], kills: 0, t: 0, eliteBonus: 0, hpMul: 1, countBonus: 0, bulletMul: 1, str: 0,   // 12-16 str＝怪物強度（整局累積）
    ...makeDecks() };
  // 12-03 主人改：究極簡單也可以開無盡，但不給結晶（複利疊加＋無盡深度會讓結晶爆掉）
  DATA.setMode(G.R.diff);
  if (DF().ultra) { if (G.R.endless) G.R.ultraFree = true; else G.R.keepMul = DF().keep ?? 0.5; }   // 12-06 主人：究極簡單一般模式結算帶回 5 成（死掉照樣再 ×30%）；無盡還是不帶回（複利疊加＋無盡深度會讓結晶爆掉）
  if (!daily && !(meta.runs > 0)) G.R.newbie = 1;   // 12-06 主人：第一次玩的那局，起始房間必定放光劍，新手比較好打
  if (daily) { G.R.daily = dailyDay(); G.R.seed = dailySeed(G.R.daily); }   // 12-03 每日挑戰（普通難度、不套永久升級和神器，比的是技術）
  // 新局由房主選址。舊存檔、每日種子與模組自訂生成沿用原規則。
  if (!daily && !modRun && !ENT.lv) G.R.waveSafety = 1;
  // 一般單人新局預設啟用；只有本機演練場能覆寫。舊局沿用原有存檔。
  if (!daily && !modRun && !endless && !NET.role) {
    const options=G.roomLab && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? G.roomLab : null;
    if(options?.rhythm!==false)G.R.rhythm=1;
    if(options?.hint!==false)G.R.curseHint=1;
  }
  G.R.rng = GEN.rng(G.R.seed); G.R.mult = DF().crystals;
  G.R.mana = daily || modRun || DF().sys ? false : !NET.role || NET.role === "host" ? manaOn() : false; if (G.R.mana) { G.R.mult *= DATA.mana.crystals; G.R.npcMp = {}; }   // 12-01 藍量模式：結晶 ×1.5
  G.PL = [newPlayer(daily ? {} : meta.up, 0, NET.role ? NET.myName : "", ownedChar(meta.char), ownedSkin(meta.skin), daily ? {} : armWear(), daily ? {} : enRun())];   /* 12-13 主人：盔甲任何難度都能穿，每日挑戰不能 */
  if (ENT.lv && !daily) { G.R.sandbox = 1; setTimeout(() => banner("🛠 測試附魔等級：這一局不結算、不帶回結晶"), 1200); }   // 12-13 測試網址的附魔測試等級（04b_ench）
  if (NET.role === "host") for (const g of NET.guests) { const p = newPlayer(g.up, G.PL.length, g.name, g.ch, g.skin, daily ? {} : g.ar, daily ? {} : g.en); p.armHide = !!g.ah; p.link = g.link; g.p = p; G.PL.push(p); }
  G.P = G.ME = G.PL[0]; G.ME.armHide = !!meta.armHide;   // 12-13 隱藏盔甲外觀（只影響畫面）
  if (DF().sys) sysSetup();   // 12-09 系統模式：3 條命、帳號結晶扣押、這一局的伺服器編號
  if (!modRun) { const S = todayState(); G.R.ds = S.id; G.R.mult *= S.crystals ?? 1; G.R.eliteBonus += S.elite ?? 0; G.R.hpMul *= S.hp ?? 1; G.R.healMul = S.heal ?? 1;   // 12-03 每日深淵狀態
    for (const p of G.PL) { p.dmgMul *= S.dmg ?? 1; p.speed *= S.speed ?? 1; p.coinMul *= S.coin ?? 1; }
    setTimeout(() => { if (G.R && G.state === "play") banner(`🌑 今日深淵：${S.name}（${S.desc}）`); }, 5200); }
  if (G.R.ultraFree && !modRun) setTimeout(() => { if (G.R && G.state === "play") banner("⭐ 究極簡單無盡：結晶只能在這局裡用（刷新商店等），結算不會帶回"); }, 2600);
  else if (G.R.keepMul && !modRun) setTimeout(() => { if (G.R && G.state === "play") banner("⭐ 究極簡單：結算時結晶帶回一半（換普通難度可以全部帶回）"); }, 2600);
  { const c = meta.carry; if (!daily && c && DATA.weapons[c]?.artifact && meta.arts?.[c] && !G.ME.weapons.includes(c)) G.ME.weapons.push(c); }   // 12-02 開場帶自己買下的神器
  const merchUsed = !daily && !modRun && NET.role !== "guest" ? merchApply() : false;
  const dishUsed = farmDishApply(daily, modRun);   // 12-18 階段 C：帶的料理   // 12-07 流浪商人的貨（每日挑戰比技術、模組測試都不帶；沒用掉的留在包包）
  if (!NET.role && !modRun) clearRunSave();   // a new solo run replaces the old save（模組測試不動玩家的存檔）
  for (const p of G.PL) for (let i = 0; i < (p.relicLv || 0) + (DF().relics ?? 0); i++) withP(p, () => giveRelic(G.R.relicDeck.draw(G.R.rng, [...relicBan(), ...Object.keys(DATA.relics).filter((k) => DATA.relics[k].noGift)]), true));   /* 12-07 noGift（環星儀）不會被開局隨機送到 */   // 12-03 究極簡單開局多送遺物
  if (!modRun && !daily) G.forge?.equip();
  if (modRun) return;   // 12-03 模組測試：不記局數、不通知伺服器開局（伺服器那邊就不會有這局可以結算＝不給結晶）
  meta.runs++; saveSoon(); if (!G.R.sid) accRunStart(G.R.endless, G.R.diff, G.R.mana, !!G.R.daily, merchUsed, dishUsed);   /* 12-09 系統模式開局前就跟伺服器登記好了（sysGate） */ if (G.R.mana) stAdd("manaRuns"); if (G.R.diff === "doom") stAdd("doomRuns");
  enterFloor(1);
  if (riftGoTest()) { G.R.sandbox = 1; enterRift(); setTimeout(() => banner("🛠 失序世界測試捷徑：這一局不結算、不帶回結晶"), 4200); }   // 12-15 測試網址 ?riftgo：開局直接進失序世界
  setState("play");
  const startedRun = G.R;
  setTimeout(() => { if (G.R === startedRun && G.state === "play" && !G.mapBig && !$("btnTut")) coach("ctl", isTouch ? "💡 按鈕忘了是什麼？暫停 ❚❚ 裡可以再看" : "💡 按鍵忘了？按 Esc 暫停，裡面可以再看一次按鍵說明", 5); }, 1200);
}
// 11-29 endless mode: depth counts up forever, the three themes repeat (loop = how many times round). Enemies and bosses scale with
// depth without a cap (HP grows faster than linear, +1 damage per loop); the player grows after every boss and relics can stack.
function scale() {
  if (!G.R.endless) return { hp: 1 + 0.35 * (G.R.floor - 1), dmg: 0, count: 0, elite: 0, bullet: 1, boss: 1, spd: 1, atk: 1 };
  // 11-29 owner: enemies grow forever and much faster - no caps (only the enemy count per wave stays capped for performance)
  const D = G.R.depth, L = G.R.loop, g = Math.pow(1.12, D - 1);
  return { hp: (1 + 0.5 * (D - 1)) * g, dmg: 3 * L + Math.floor((D - 1) / 2), count: Math.min(6, L), elite: 0.05 * L, bullet: 1 + 0.06 * L,
    boss: (1 + 0.8 * L) * g, spd: 1 + 0.08 * (D - 1), atk: 1 + 0.1 * (D - 1) };
}

// 房間拓撲和原始抽樣已定案。只改重複的普通房，優先讓相鄰房換一種走位方式。
// 直線火力、掩體、繞行。詛咒與試煉保留原版型，避免改動後續波次。
const layoutTempo = ["line", "cover", "detour", "cover", "detour", "line", "cover"];
function varyLayouts(cells, trap) {
  const normal = [...cells.values()].filter(c => c.type === "normal");
  const fixed = new Set(normal.filter(c => c.curse || c.trial));
  for (const c of normal.sort((a, b) => a.dist - b.dist)) {
    if (fixed.has(c)) continue;
    const near = Object.values(GEN.DIRS).map(([x, y]) => cells.get(GEN.key(c.x + x, c.y + y))).filter(o => o && o.type === "normal");
    fixed.add(c);
    // 多波戰鬥前後優先安排掩體。連著兩間同路線時讓第三間換個打法。
    const pressure = o => o.curse || o.trial;
    const rest = G.R.waveSafety && near.some(pressure);
    const repeat = G.R.waveSafety && near.some(o => o.dist < c.dist && layoutTempo[o.layout] === layoutTempo[c.layout] &&
      Object.values(GEN.DIRS).some(([dx, dy]) => {
        const prev = cells.get(GEN.key(o.x + dx, o.y + dy));
        return prev?.type === "normal" && prev.dist < o.dist && layoutTempo[prev.layout] === layoutTempo[o.layout];
      }));
    if (!near.some(o => fixed.has(o) && o.layout === c.layout) && !repeat && !(rest && layoutTempo[c.layout] !== "cover")) continue;
    const candidates = layoutTempo.map((_, i) => (c.seed + i) % layoutTempo.length).filter(i => near.every(o => o.layout !== i));
    const pick = (rest && !(repeat && layoutTempo[c.layout] === "cover") ? candidates.find(i => layoutTempo[i] === "cover") : undefined) ??
      candidates.find(i => near.every(o => layoutTempo[o.layout] !== layoutTempo[i])) ??
      candidates.find(i => layoutTempo[i] !== layoutTempo[c.layout]) ?? candidates[0];
    c.sampleLayout = c.layout;
    c.layout = pick;
    c.grid = GEN.roomGrid(pick, c.doors, trap, c.seed, c.type);
  }
}
function enterFloor(depth) {
  G.R.depth = depth; G.R.loop = Math.floor((depth - 1) / 3); const n = ((depth - 1) % 3) + 1;
  G.R.floor = n; G.floorMap = GEN.floor(G.R.seed, depth, DATA.floors[n].rooms);
  for (const c of G.floorMap.values()) { c.visited = false; c.cleared = c.type !== "normal" && c.type !== "boss"; c.items = []; c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[n].trap, c.seed, c.type); c.crateHp = {}; }
  { const cr = GEN.rng(G.R.seed + depth * 131), cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 2); cr.shuffle(cand); for (const c of cand.slice(0, Math.min(1, DF().curse))) c.curse = true; }   // 12-04 主人：每層最多 1 間詛咒房（地獄、終焉原本 2 間，會連續碰到）
  lorePlanFloor();   // 11-29 side story
  if (G.R.mana && G.R.rng() < DATA.mana.spring) { const cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1); if (cand.length) { const c = cand[Math.floor(G.R.rng() * cand.length)]; c.items.push({ kind: "spring", x: VW / 2, y: VH / 2 + 50, r: 22 }); c.spring = true; } }   // 12-01 魔力泉
  if (!G.R.endless && depth === 1) { const ar = GEN.rng(G.R.seed + 777), cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1 && !c.curse && !c.spring); if (cand.length) { const c = cand[Math.floor(ar() * cand.length)]; c.items.push({ kind: "altar", x: VW / 2, y: VH / 2 + 50, r: 24 }); c.altar = true; } }   // 12-02 貪婪祭壇（用自己的亂數，不影響這局其他隨機）
  trialPlan(depth); blessExpire(); sysMissionNew();   /* 12-09 系統模式：這關的系統任務 */   // 12-05 試煉之間（每層最多 1 間）；上一層拿的祝福到期就拿掉
  if (G.R.rhythm && !G.R.daily && !G.R.endless && !G.R.modRun && !NET.role) varyLayouts(G.floorMap, DATA.floors[n].trap);
  G.variety?.plan();
  const start = [...G.floorMap.values()].find((c) => c.type === "start");
  goRoom(start, null);
  const tr = DATA.floors[n].trap;
  if (tr) setTimeout(() => banner(tr === "frost" ? "❄ 冰霜地板會讓你大幅減速，繞開它！（寒霜之心可以免疫）" : "♨ 發光的地板會噴出岩漿，等它退了再走！（熔心護符可以免疫）"), 3900);
  if (!G.R.endless && depth === 1) setTimeout(() => banner("💎 打倒這層的守護者後：帶著結晶撤離，還是賭一把繼續深入？"), 3900);   // 12-02 主打「貪心賭注」：第一局就讓玩家知道有這個抉擇
  if (G.R.endless && depth === 10) setTimeout(() => banner("⚠ 從這層開始：每被怪物打中一次，扣 1 金幣和 1 結晶！"), 5400);
  // 12-04 玩家反應「打到 Boss 下一關怎麼重新開始了」：無盡模式打完第三關會回到苔石地窖開始新的一輪，看起來像重來 → 講清楚
  if (G.R.endless && G.R.loop > 0 && n === 1) { const lp = G.R.loop, RR = G.R; setTimeout(() => { if (G.R === RR) banner(`∞ 第 ${lp + 1} 輪開始！地圖回到第一關，但這不是重來：天賦、武器、結晶都還在，怪物更強`); }, 3900); }   /* 12-13 修：3.9 秒內存檔離開 → G.R 已清空（正式站錯誤回報 G.R.loop） */
  floorTitle(n, G.R.endless ? `∞ 第 ${depth} 層・第 ${G.R.loop + 1} 輪` : `第 ${n} 層`, DATA.floors[n].name);   // 12-06 主人：大關名字改成置中的淡入淡出標題
}
// 11-30 幽幽之境：只有一間王房，進去就開打
function enterGhost() {
  G.R.floor = 4; G.R.ghostAt = G.R.depth; G.R.stolen = null; G.R.ghostSteals = 0; if (G.R.sys) G.R.sysM = null;
  const c = { x: 4, y: 4, type: "boss", dist: 0, doors: {}, seed: 4444 + G.R.depth, layout: 0, visited: false, cleared: false, items: [], crateHp: {} };
  c.grid = GEN.roomGrid(0, {}, null, c.seed, "boss");
  G.floorMap = new Map([[GEN.key(c.x, c.y), c]]);
  goRoom(c, null); for (const p of G.PL) p.y = VH - 80;
  floorTitle(4, "👑 幽幽之王現身了", "幽幽之境");
}
// 12-01 依玩家強度成長：回傳 { n＝算進去的遺物數, hp, dmg 倍率 }
function threat() { if (DF().ultra) return { n: 0, hp: 1, dmg: 1 };   /* 12-03 究極簡單不跟著變強 */ const A = DATA.adaptive, top = Math.max(0, ...(G.PL ?? []).map((p) => p.relics?.length ?? 0)), n = Math.max(0, top - A.free); return { n, hp: 1 + A.hp * n, dmg: 1 + A.dmg * n }; }
function banner(t) { G.bannerTxt = t; G.bannerT = 2.6; }
// 12-06 大關標題：畫面中間淡入（字一個一個浮上來、兩側金線拉開、副標題），停一下再淡出；畫在 14c drawFloorTitle。連線的房客照舊收到一行橫幅
const FLOOR_SUB = { 1: "苔蘚底下，有東西在動", 2: "冷得連說話都會結霜", 3: "熔岩的聲音，像在呼吸", 4: "你手上的東西，在這裡不一定是你的", 5: "被囚禁的不是怪物，是法則本身" };
const FLOOR_COL = { 1: "#a8e07a", 2: "#8ad8ff", 3: "#ff9a4a", 4: "#c8a0ff", 5: "#dfe6ff" };
function floorTitle(n, top, name) {
  G.ftl = { n, top, name: String(name), sub: i18nAny(FLOOR_SUB[n] ?? ""), col: FLOOR_COL[n] ?? "#ffd25a", t0: performance.now() };
  if (NET.role === "host") { G.ftlBn = top + "　" + name; banner(G.ftlBn); }
}
// 12-01 藍量模式開關（大廳，記在這台瀏覽器）
function manaOn() { try { return localStorage.getItem("abyss_mana") === "1"; } catch { return false; } }
function setManaOn(v) { try { localStorage.setItem("abyss_mana", v ? "1" : "0"); } catch { } }

// 12-17 主人：遺物組合技（DATA.synergies）。撿到遺物後檢查，湊齊就記在 p.syn（跟著存檔），只改數值的在 apply，其他效果在各處用 hasSyn 判斷
function hasSyn(p, id) { return !!p?.syn?.includes(id); }
function synCheck(q) {
  const S = DATA.synergies, got = []; if (!S || !q) return got;
  for (const id in S) {
    if (hasSyn(q, id)) continue; const s = S[id];
    if (!s.need.every((n) => Array.isArray(n) ? n.some((k) => q.relics.includes(k)) : q.relics.includes(n))) continue;
    (q.syn = q.syn || []).push(id); s.apply?.(q); got.push(id);
  }
  return got;
}
export { DF, PCOL, RUN_KEY, addStrength, alivePL, banner, clearRunSave, coach, diffMulOf, difficultyAt, enterFloor, enterGhost, floorTitle, hasSyn, here, loadRunSave, manaOn, merchBag, merchDay, merchGot, merchStock, nearestPL, resumeRun, runSafe, saveRun, scale, setManaOn, startRun, synCheck, threat, todayState, withP };
