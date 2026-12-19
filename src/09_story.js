import { G, RH, RW, T, VH, VW, cx } from './00_setup.js';
import { ACC, api, meta, saveNow } from './01_save.js';
import { SFX, beep } from './02_audio.js';
import { banner } from './04_run.js';
import { DOOR } from './05_rooms.js';
import { isDoorTile } from './06a_collision.js';
import { NET, netBroadcast } from './12_net.js';
// ---------------------------------------------------------------- 11-29 side story 〈螢火與骰子〉 (lore.js)
// Fragments turn up now and then during normal runs (at most 1 per floor, 2 per run / 3 in endless, planned when a floor is made)
// in a room that suits them: a cleared room's corner (fireflies), a crate, next to a treasure chest, under the shop counter, after a
// curse room, where a boss fell. Walking over one keeps it for good in meta.lore (server-side on the website), death or not; a
// missed one can come back in a later run. 小禾, his cat and one neighbour sit at the camp (start room of depth 1).
const LORE = window.ABYSS_LORE, LORE2 = window.ABYSS_LORE2, ACH = window.ABYSS_ACH ?? [];
const LORE_PENDING = "abyss_lore_pending";
const loreHave = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && i >= 0 && i < (LORE?.N ?? 0)));
// 12-06 second story 〈下一份宣告〉: ids 100..110 in the same meta.lore list (the ending 111 is never stored, it unlocks at 11)
const lore2Have = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && LORE2 && i >= 100 && i < 100 + LORE2.N));
const loreFrag = (id) => (id >= 100 ? LORE2?.FRAGS.find((f) => f.id === id) : LORE?.FRAGS[id]);
function lore2Pick(have, planned) { const fl = G.R?.floor; return (LORE2?.FRAGS ?? []).filter((f) => f.area === fl && !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size); }
G.loreToast = null; G.npcSay = null; const npcLast = {};
function lorePlanFloor() {
  if (!LORE || NET.role === "guest" || !G.R) return;
  G.R.lore = G.R.lore || { plan: [] };
  const planned = new Set(G.R.lore.plan), p2 = G.R.lore.plan.filter((i) => i >= 100).length;
  let ok = [];
  { const have2 = lore2Have(), ok2 = p2 < (G.R.endless ? 3 : 2) ? lore2Pick(have2, planned) : []; if (ok2.length && Math.random() < 0.7) ok = ok2; }   // 12-06 floors 2-3: 〈下一份宣告〉 first
  if (!ok.length) {
    if (G.R.lore.plan.length - p2 >= (G.R.endless ? 3 : 2) || Math.random() > (G.R.endless ? 0.5 : 0.6)) return;
    const have = loreHave(); ok = LORE.FRAGS.filter((f) => !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size && f.minDepth <= G.R.depth);
  }
  if (!ok.length) return;
  const f = ok[Math.floor(Math.random() * Math.random() * ok.length)];   // earlier pieces are likelier, so the story mostly comes in order
  const rooms = [...G.floorMap.values()], pick = (a) => (a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const normals = rooms.filter((c) => c.type === "normal" && !c.curse);
  let where = f.where, c = null;
  if (where === "chest") c = pick(rooms.filter((q) => q.type === "treasure"));
  else if (where === "shop") c = pick(rooms.filter((q) => q.type === "shop"));
  else if (where === "curse") c = pick(rooms.filter((q) => q.curse));
  else if (where === "boss") c = pick(rooms.filter((q) => q.type === "boss"));
  else if (where === "crate") c = pick(normals.filter((q) => q.grid.some((row) => row.includes(2))));
  if (!c) { where = "firefly"; c = pick(normals); }
  if (!c) return;
  c.lore = { id: f.id, where, placed: false };
  G.R.lore.plan.push(f.id);
}
function loreFreeSpot(c) {   // a free tile in a corner, away from doors (never in the way of a fight)
  const out = [];
  for (let ty = 1; ty < RH - 1; ty++) for (let tx = 1; tx < RW - 1; tx++) {
    if (c.grid[ty][tx] !== 0 || isDoorTile(tx, ty)) continue;
    if (Math.min(tx, RW - 1 - tx) > 3 || RH - 1 - ty > 3) continue;   // bottom corners only: the HUD and the minimap cover the top ones
    const x = tx * T + T / 2, y = ty * T + T / 2;
    if (Object.values(DOOR).some((d) => Math.hypot(d.x - x, d.y - y) < T * 4)) continue;
    out.push([x, y]);
  }
  return out.length ? out[Math.floor(Math.random() * out.length)] : [T * 2.5, T * 2.5];
}
function freeAt(c, x, y) { const v = c.grid[Math.floor(y / T)]?.[Math.floor(x / T)]; return v === 0; }
function lorePlace(c, x, y) {
  if (!c?.lore || c.lore.placed) return;
  if (x === undefined || !freeAt(c, x, y)) [x, y] = loreFreeSpot(c);
  c.lore.placed = true; c.items.push({ kind: "lore", id: c.lore.id, x, y, r: 14 });
}
function loreRoomCleared(c) {   // called when a room is cleared (and when entering an already-cleared one)
  const L = c.lore; if (!L || L.placed) return;
  if (L.where === "firefly") lorePlace(c);
  else if (L.where === "curse" && c.cleared) lorePlace(c, VW / 2 + 56, VH / 2 - 30);
  else if (L.where === "crate" && !L.tgt) {   // fireflies gather over one of the crates left; no crate left -> it lies in a corner
    const cr = []; c.grid.forEach((row, ty) => row.forEach((v, tx) => { if (v === 2) cr.push([tx, ty]); }));
    if (cr.length) L.tgt = cr[Math.floor(Math.random() * cr.length)]; else lorePlace(c);
  }
}
function loreGain(id, bc) {
  const f = loreFrag(id); if (!f) return;
  if (bc && NET.role === "host") netBroadcast({ t: "lore", id });
  const two = id >= 100, B = two ? LORE2 : LORE, haveB = two ? lore2Have() : loreHave(), fresh = !haveB.has(id);
  if (fresh) {
    haveB.add(id); meta.lore = [...new Set([...(Array.isArray(meta.lore) ? meta.lore : []), id])].sort((a, b) => a - b);
    if (ACC.on) loreSync(id); else saveNow();
  }
  G.loreToast = { t: `📜 ${fresh ? "撿到" : "又看到了"}〈${f.t}〉`, sub: fresh ? `收進「冒險者手記」〈${two ? LORE2.title : "螢火與骰子"}〉（${haveB.size} / ${B.N}）　大廳或暫停選單可以閱讀` : "這張已經在冒險者手記裡了", until: performance.now() + 5200 };
  SFX.pick();
  if (fresh && haveB.size === B.N) setTimeout(() => banner(two ? "🏮 冒險者手記〈下一份宣告〉的最後一頁，多了一張〈小克的回信〉" : "🏮 冒險者手記的最後一頁，多了一張〈一張很鹹的紙〉"), 2200);
  achCheck();
}
function lorePendingGet() { try { const a = JSON.parse(localStorage.getItem(LORE_PENDING) || "[]"); return Array.isArray(a) ? a.filter((i) => Number.isInteger(i)) : []; } catch { return []; } }
function lorePendingSet(a) { try { if (a.length) localStorage.setItem(LORE_PENDING, JSON.stringify([...new Set(a)])); else localStorage.removeItem(LORE_PENDING); } catch { } }
function loreSync(id) {   // website: the server keeps it (checks the run is open); if it fails, try again next visit
  if (!ACC.ok) { lorePendingSet([...lorePendingGet(), id]); return; }
  api("lore", { id, run: G.R?.sid }).then(() => lorePendingSet(lorePendingGet().filter((i) => i !== id))).catch(() => lorePendingSet([...lorePendingGet(), id]));
}
function loreFlush() { for (const id of lorePendingGet()) loreSync(id); }
// camp at the abyss mouth: 小禾 with his firefly lamp and 麻糬, plus one neighbour per run
function campSetup(c) {
  const spot = (x, y) => (freeAt(c, x, y) ? [x, y] : loreFreeSpot(c));
  const [xx, xy] = spot(T * 3.5, T * 5.5), [gx, gy] = spot(VW - T * 3.5, T * 5.5);   // below the HUD and the minimap
  c.items.push({ kind: "npc", id: "xh", x: xx, y: xy, r: 16 }, { kind: "npc", id: "cat", x: xx + 46, y: xy + 22, r: 12 },
    { kind: "npc", id: "g" + (G.R.seed % LORE.GOSSIP.length), x: gx, y: gy, r: 16 });
}
// 12-06 〈下一份宣告〉: 羅雯 (floor 2) / 小克 (floor 3) in the start room of every depth there; the first talk each run drops a fragment
function camp2Setup(c) {
  const id = G.R.floor === 2 ? "rw" : G.R.floor === 3 ? "ke" : ""; if (!id || !LORE2) return;
  const [x, y] = freeAt(c, T * 4.5, T * 5.5) ? [T * 4.5, T * 5.5] : loreFreeSpot(c);
  c.items.push({ kind: "npc", id, x, y, r: 16 });
}
function npc2Gift(it) {   // host / solo only; at most once per run per NPC; the server still caps fragments per run
  if (!LORE2 || NET.role === "guest" || !G.R || !G.room) return;
  G.R.lore = G.R.lore || { plan: [] }; G.R.lore.gift = G.R.lore.gift || {};
  if (G.R.lore.gift[it.id]) return;
  const have = lore2Have(), planned = new Set(G.R.lore.plan), on = new Set(G.room.items.filter((q) => q.kind === "lore").map((q) => q.id));
  const ok = (LORE2.FRAGS).filter((f) => !have.has(f.id) && !planned.has(f.id) && !on.has(f.id) && f.gate <= have.size && f.area === G.R.floor);
  if (!ok.length) return;
  G.R.lore.gift[it.id] = 1;
  const f = ok[0]; G.R.lore.plan.push(f.id);
  setTimeout(() => { if (G.room && G.R) G.room.items.push({ kind: "lore", id: f.id, x: it.x + 40, y: it.y + 26, r: 14 }); }, 1600);
}
// 12-01 主人：NPC 會看你的職業、這一局的狀況、成就和進度說話（加進原本的台詞池，隨機抽到）
function npcCtx(full) {
  const P = G.ME ?? G.P, R = G.R, out = []; if (!P || !R) return out;
  const ch = { rookie: "見習生啊……第一次下來的人，眼睛都跟你一樣亮。", walker: "遊行者？你走路沒聲音，難怪我剛才沒發現你。", firex: "火力克斯，你身上的火藥味從走廊另一頭就聞到了。", druid: "德魯伊……地底下也長得出你那些小東西嗎？", priest: "慕斯？這裡很久沒有人帶光下來了。" }[P.char];
  if (ch) out.push(ch);
  if (P.hp <= 2) out.push("你在流血。先喘口氣吧，這裡暫時安全。");
  if (!full) return out;
  const s = statsNow(false);
  if ((P.relics?.length ?? 0) >= 8) out.push(`你身上帶著 ${P.relics.length} 件遺物，走路不會叮噹響嗎？`);
  if (R.mana) out.push((P.mp ?? 0) < 10 ? "你的魔力快見底了。泉水在哪，我也只知道個大概。" : "藍光在你手上流動……省著點用，越深越難補。");
  if (R.endless && R.loop > 0) out.push(`又繞回來了？這是你第 ${R.loop + 1} 次走過這裡。`);
  const fl = { 1: "苔蘚底下有東西在動，小心腳邊。", 2: "這裡冷得連說話都會結霜。再往下，就換成燙了。", 3: "熔岩的聲音像在呼吸。最下面那位，一直醒著。" }[R.floor]; if (fl) out.push(fl);
  if ((meta.wins || 0) === 0 && (meta.runs || 0) >= 5) out.push("你下來好幾次了吧？每次倒下，地窖都記得你。");
  if ((meta.wins || 0) >= 3) out.push("聽說有人好幾次帶著結晶活著出去。是你吧。");
  if ((s.bosses || 0) >= 10) out.push("守門者們開始傳你的名字了。不是好話，但聽得出敬意。");
  if ((s.ghostKills || 0) > 0) out.push("……你見過幽幽之王，而且回來了。");
  return out;
}
function npcLines(id) {
  if ((id === "rw" || id === "ke") && LORE2) { const n2 = lore2Have().size, tiers = id === "rw" ? LORE2.ROWEN : LORE2.KE; let tier = tiers[0]; for (const t of tiers) if (n2 >= t.min) tier = t; return { who: id === "rw" ? "鐘錶匠 羅雯" : "黃銅智械 小克", lines: [...tier.lines, ...npcCtx(false)] }; }
  const n = loreHave().size;
  if (id === "xh") { let tier = LORE.XIAOHE[0]; for (const t of LORE.XIAOHE) if (n >= t.min) tier = t; return { who: "鎖匠學徒 小禾", lines: [...tier.lines, ...npcCtx(false)] }; }   // 小禾的主線台詞照舊，只多職業／受傷兩句
  if (id === "cat") return { who: "麻糬", lines: ["麻糬瞇起眼睛，沒有理你。", "麻糬把頭轉開，看著那盞螢火蟲燈。", "麻糬打了個呵欠。", ...(n >= LORE.N ? ["麻糬讓你摸了一下。小禾看起來有點驚訝。"] : [])] };
  const g = LORE.GOSSIP[+String(id).slice(1)]; return g ? { who: g.who, lines: [...g.lines, ...npcCtx(true)] } : null;
}
function npcTalk(it) {
  const L = npcLines(it.id); if (!L) return;
  let i; do { i = Math.floor(Math.random() * L.lines.length); } while (L.lines.length > 1 && i === npcLast[it.id]);
  npcLast[it.id] = i; G.npcSay = { x: it.x, y: it.y, who: L.who, t: L.lines[i], t0: performance.now(), until: performance.now() + Math.max(4500, [...String(L.lines[i])].length * 90 + 2500) };   // 12-05 對話框逐字打出，字多就停久一點
  if (G.R) { G.R.st = G.R.st || {}; if (it.id === "xh") G.R.st.talkXh = (G.R.st.talkXh || 0) + 1; else if (it.id[0] === "g") G.R.st.gmask = (G.R.st.gmask || 0) | (1 << +it.id.slice(1)); }
  // 12-01 藍量模式：每層每位 NPC 第一次對話，MP 上限 +10 並補 10
  if (G.R?.mana && G.P && NET.role !== "guest") { const Q = G.P, k = it.id + ":" + G.R.depth + ":" + Q.id; G.R.npcMp = G.R.npcMp || {}; if (!G.R.npcMp[k]) { G.R.npcMp[k] = 1; Q.maxMp += DATA.mana.npc; Q.mp = Math.min(Q.maxMp, (Q.mp ?? 0) + DATA.mana.npc); if (Q === G.ME) { G.R.npcTalks = (G.R.npcTalks ?? 0) + 1; if (G.R.npcTalks === 3) stAdd("manaNpc3"); } G.texts.push({ x: Q.x, y: Q.y - 40, t: `💧 MP 上限 +${DATA.mana.npc}`, c: "#7ab8ff", life: 1.6 }); } }   // 12-05 修：連線時房客找 NPC 聊天，加的是房客自己（以前加到房主身上）；每個人各算一次
  if (it.id === "rw" || it.id === "ke") npc2Gift(it);
  beep(520, 0.05, "triangle", 0.03); achCheck();
}
// ---------------------------------------------------------------- 11-29 achievements (achieve.js): one ruby each
const ACH_SEEN = "abyss_ach_seen";
const ST_KEYS = ["time", "kills", "elites", "bosses", "guardRooms", "dmg", "chests", "crates", "coins", "relics", "buys", "curse", "talkXh", "winsHard", "winsHell", "manaRuns", "ramKills", "manaBoss0", "manaWins", "manaDeep10", "manaHell", "springs", "manaGhost", "doomRuns", "doomBosses", "doomTps", "doomKills", "doomExtract", "doomWins", "doomMana", "doomDeep10", "doomGhost", "sweeps"];   // 12-01 藍量模式：客人也拿得到房主那局的成就統計
function stAdd(k, n = 1) { if (!G.R || NET.role === "guest" && !["talkXh", "gmask"].includes(k)) return; /* 12-03 究極簡單不累積成就統計 */ if (DATA.difficulty[G.R.diff]?.ultra) return; G.R.st = G.R.st || {}; G.R.st[k] = (G.R.st[k] || 0) + n; }
function statsNow(withRun = true) {   // kept totals (+ the run going on) and the derived numbers
  const s = { ...(meta.stats || {}) };
  if (withRun && G.R?.st) for (const [k, v] of Object.entries(G.R.st)) s[k] = k === "gmask" ? (s.gmask || 0) | v : (s[k] || 0) + v;
  if (withRun && G.R && !G.R.st?.time) s.time = (s.time || 0) + (G.R.t || 0);
  let gm = s.gmask || 0, g = 0; while (gm) { g += gm & 1; gm >>>= 1; }
  return { ...s, runs: meta.runs || 0, wins: meta.wins || 0, best: meta.best || 0, bestEndless: meta.bestEndless || 0, lore: loreHave().size, lore2: lore2Have().size,
    chars: Object.keys(DATA.chars).filter((k) => DATA.chars[k].price && meta.chars?.[k]).length, upTotal: Object.values(meta.up || {}).reduce((a, b) => a + (+b || 0), 0), gossip: g, ...G.folio?.counts(), ...codexCounts() };
}
function achDone(s = statsNow()) { return ACH.filter((a) => (s[a.stat] || 0) >= a.n); }
G.achT = 2; let achQueue = [];
function achCheck() {
  const done = achDone(); let seen; try { seen = new Set(JSON.parse(localStorage.getItem(ACH_SEEN) || "[]")); } catch { seen = new Set(); }
  const fresh = done.filter((a) => !seen.has(a.id));
  if (!fresh.length) return;
  for (const a of fresh) { seen.add(a.id); achQueue.push(a); }
  try { localStorage.setItem(ACH_SEEN, JSON.stringify([...seen])); } catch { }
}
function runStats() {   // what this run adds to meta.stats (time is the run clock)
  const st = { ...(G.R?.st || {}) }; st.time = Math.round(G.R?.t || 0);
  if (G.R && !G.R.endless && G.R.win) { if (G.R.diff === "hard") st.winsHard = 1; if (G.R.diff === "hell") st.winsHell = 1; }
  if (G.R?.diff === "doom") { if (!G.R.endless && G.R.win) { st.doomWins = 1; if (G.R.mana) st.doomMana = 1; } if (G.R.endless && G.R.depth >= 10) st.doomDeep10 = 1; if (G.R.extracted) st.doomExtract = 1; }   // 12-01 終焉成就
  if (G.R?.mana) { if (!G.R.endless && G.R.win) { st.manaWins = 1; if (G.R.diff === "hell") st.manaHell = 1; } if (G.R.endless && G.R.depth >= 10) st.manaDeep10 = 1; }   // 12-01 藍量模式成就
  return st;
}
function statsMerge(st) { meta.stats = meta.stats || {}; for (const [k, v] of Object.entries(st)) { if (!(+v > 0)) continue; meta.stats[k] = k === "gmask" ? (meta.stats.gmask || 0) | v : (meta.stats[k] || 0) + +v; } }

// 12-02 收藏圖鑑：w 武器、a 神器、r 遺物、e 怪物、b 首領（DATA.bosses 的層號）。這局新看到的先放 G.R.cx，結算時併進 meta.codex（網站版由伺服器存）
const CODEX_KINDS = ["w", "a", "r", "e", "b"];
function codexHave(k) { return new Set([...(meta.codex?.[k] || []), ...(G.R?.cx?.[k] || [])]); }
function codexCounts() { const c = {}; for (const k of CODEX_KINDS) c["codex" + k.toUpperCase()] = codexHave(k).size; return c; }
function codexName(k, id) { return k === "w" || k === "a" ? DATA.weapons[id]?.name : k === "r" ? DATA.relics[id]?.name : k === "e" ? DATA.enemies[id]?.name : DATA.bosses[id]?.name; }
G.codexT = 1;
function codexTick(dt) {
  if (!G.R || !G.ME || !["play", "pause"].includes(G.state)) return;
  G.codexT -= dt; if (G.codexT > 0) return; G.codexT = 1;
  const cx = G.R.cx || (G.R.cx = { w: [], a: [], r: [], e: [], b: [] });
  const add = (k, id) => {
    if (id == null || !codexName(k, id)) return; id = String(id);
    if (cx[k].includes(id) || meta.codex?.[k]?.includes(id)) return;
    cx[k].push(id);
    // 只在本人畫面排隊顯示，不佔用角色頭頂或連線共用的戰鬥飄字。
    if (G.codexNotice?.owner !== cx) G.codexNotice = { owner: cx, names: [] };
    G.codexNotice.names.push(codexName(k, id));
  };
  for (const w of G.ME.weapons || []) if (!DATA.weapons[w]?.mod) add(DATA.weapons[w]?.artifact ? "a" : "w", w);
  for (const r of G.ME.relics || []) add("r", r);
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; if (e.boss) add("b", G.R.floor); else add("e", e.type); }
}
function codexMerge() {   // 結算：這局的新收藏併進永久紀錄（離線版直接存；網站版之後會被伺服器回傳的覆蓋，伺服器也會併）
  if (!G.R?.cx) return; meta.codex = meta.codex || {};
  for (const k of CODEX_KINDS) meta.codex[k] = [...new Set([...(meta.codex[k] || []), ...(G.R.cx[k] || [])])];
}
export { ACH, LORE, LORE2, ST_KEYS, achCheck, achDone, achQueue, camp2Setup, campSetup, codexHave, codexMerge, codexTick, lore2Have, loreFlush, loreGain, loreHave, lorePlace, lorePlanFloor, loreRoomCleared, npcLines, npcTalk, runStats, stAdd, statsMerge, statsNow };
