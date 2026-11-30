import { G, RH, RW, T, VH, VW } from './00_setup.js';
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
const LORE = window.ABYSS_LORE, ACH = window.ABYSS_ACH ?? [];
const LORE_PENDING = "abyss_lore_pending";
const loreHave = () => new Set((Array.isArray(meta.lore) ? meta.lore : []).filter((i) => Number.isInteger(i) && i >= 0 && i < (LORE?.N ?? 0)));
G.loreToast = null; G.npcSay = null; const npcLast = {};
function lorePlanFloor() {
  if (!LORE || NET.role === "guest" || !G.R) return;
  G.R.lore = G.R.lore || { plan: [] };
  if (G.R.lore.plan.length >= (G.R.endless ? 3 : 2) || Math.random() > (G.R.endless ? 0.5 : 0.6)) return;
  const have = loreHave(), planned = new Set(G.R.lore.plan);
  const ok = LORE.FRAGS.filter((f) => !have.has(f.id) && !planned.has(f.id) && f.gate <= have.size && f.minDepth <= G.R.depth);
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
  const f = LORE?.FRAGS[id]; if (!f) return;
  if (bc && NET.role === "host") netBroadcast({ t: "lore", id });
  const have = loreHave(), fresh = !have.has(id);
  if (fresh) {
    have.add(id); meta.lore = [...have].sort((a, b) => a - b);
    if (ACC.on) loreSync(id); else saveNow();
  }
  G.loreToast = { t: `📜 ${fresh ? "撿到" : "又看到了"}〈${f.t}〉`, sub: fresh ? `收進「冒險者手記」（${meta.lore.length} / ${LORE.N}）　大廳或暫停選單可以閱讀` : "這張已經在冒險者手記裡了", until: performance.now() + 5200 };
  SFX.pick();
  if (fresh && meta.lore.length === LORE.N) setTimeout(() => banner("🏮 冒險者手記的最後一頁，多了一張〈一張很鹹的紙〉"), 2200);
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
function npcLines(id) {
  const n = loreHave().size;
  if (id === "xh") { let tier = LORE.XIAOHE[0]; for (const t of LORE.XIAOHE) if (n >= t.min) tier = t; return { who: "鎖匠學徒 小禾", lines: tier.lines }; }
  if (id === "cat") return { who: "麻糬", lines: ["麻糬瞇起眼睛，沒有理你。", "麻糬把頭轉開，看著那盞螢火蟲燈。", "麻糬打了個呵欠。", ...(n >= LORE.N ? ["麻糬讓你摸了一下。小禾看起來有點驚訝。"] : [])] };
  const g = LORE.GOSSIP[+String(id).slice(1)]; return g ? { who: g.who, lines: g.lines } : null;
}
function npcTalk(it) {
  const L = npcLines(it.id); if (!L) return;
  let i; do { i = Math.floor(Math.random() * L.lines.length); } while (L.lines.length > 1 && i === npcLast[it.id]);
  npcLast[it.id] = i; G.npcSay = { x: it.x, y: it.y, who: L.who, t: L.lines[i], until: performance.now() + 5500 };
  if (G.R) { G.R.st = G.R.st || {}; if (it.id === "xh") G.R.st.talkXh = (G.R.st.talkXh || 0) + 1; else if (it.id[0] === "g") G.R.st.gmask = (G.R.st.gmask || 0) | (1 << +it.id.slice(1)); }
  beep(520, 0.05, "triangle", 0.03); achCheck();
}
// ---------------------------------------------------------------- 11-29 achievements (achieve.js): one ruby each
const ACH_SEEN = "abyss_ach_seen";
const ST_KEYS = ["time", "kills", "elites", "bosses", "dmg", "chests", "crates", "coins", "relics", "buys", "curse", "talkXh", "winsHard", "winsHell"];
function stAdd(k, n = 1) { if (!G.R || NET.role === "guest" && !["talkXh", "gmask"].includes(k)) return; G.R.st = G.R.st || {}; G.R.st[k] = (G.R.st[k] || 0) + n; }
function statsNow(withRun = true) {   // kept totals (+ the run going on) and the derived numbers
  const s = { ...(meta.stats || {}) };
  if (withRun && G.R?.st) for (const [k, v] of Object.entries(G.R.st)) s[k] = k === "gmask" ? (s.gmask || 0) | v : (s[k] || 0) + v;
  if (withRun && G.R && !G.R.st?.time) s.time = (s.time || 0) + (G.R.t || 0);
  let gm = s.gmask || 0, g = 0; while (gm) { g += gm & 1; gm >>>= 1; }
  return { ...s, runs: meta.runs || 0, wins: meta.wins || 0, best: meta.best || 0, bestEndless: meta.bestEndless || 0, lore: loreHave().size,
    chars: Object.keys(DATA.chars).filter((k) => DATA.chars[k].price && meta.chars?.[k]).length, upTotal: Object.values(meta.up || {}).reduce((a, b) => a + (+b || 0), 0), gossip: g };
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
  return st;
}
function statsMerge(st) { meta.stats = meta.stats || {}; for (const [k, v] of Object.entries(st)) { if (!(+v > 0)) continue; meta.stats[k] = k === "gmask" ? (meta.stats.gmask || 0) | v : (meta.stats[k] || 0) + +v; } }

export { ACH, LORE, ST_KEYS, achCheck, achDone, achQueue, campSetup, loreFlush, loreGain, loreHave, lorePlace, lorePlanFloor, loreRoomCleared, npcLines, npcTalk, runStats, stAdd, statsMerge, statsNow };
