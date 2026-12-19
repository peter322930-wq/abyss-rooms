import { G, RH, RW, T, VH, VW } from './00_setup.js';
import { SFX, beep } from './02_audio.js';
import { DF, banner, scale, threat } from './04_run.js';
import { sysBossN } from './04s_sys.js';
import { anomArrive, projSetup } from './04x_anomaly.js';
import { weapon } from './06b_weapons.js';
import { burst } from './06c_damage.js';
import { placePet } from './08_player.js';
import { LORE, camp2Setup, campSetup, lorePlace, loreRoomCleared } from './09_story.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- rooms
const DOOR = { n: { x: VW / 2, y: 10 }, s: { x: VW / 2, y: VH - 10 }, w: { x: 10, y: VH / 2 }, e: { x: VW - 10, y: VH / 2 } };
function goRoom(c, fromDir) {
  G.room = c; G.portals = []; G.bholes = []; G.bullets = []; G.parts = [];   /* 12-04 換房間傳送門消失 */ G.texts = []; G.temps = []; G.lines = []; G.drones = []; G.atr = [];
  G.enemies = []; G.pickups = c.items; if (G.PL.length > 1) G.meMark = 1.6;   /* 12-04 連線換房：自己的角色閃一圈 */
  if (G.floorMap) for (const o of G.floorMap.values()) o.W = null;   // 12-05 分頭探索：全隊到齊 → 別間的暫存畫面不要了
  G.PL.forEach((q, i) => {   // co-op: everyone comes through the door together, side by side
    placeAtDoor(q, fromDir, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30);
    q.rm = c;
  });
  roomArrive(c);
}
// 12-05 站到門口（從 fromDir 那個門出去 → 出現在新房間對面的門口）；off＝並排的位移
function placeAtDoor(q, fromDir, off = 0) {
  q.armRolled = 0; q.armStill = 0; q.armTrT = 0;   // 12-15 修：換房不帶走翻滾中的盔甲效果、站立計時
  if (fromDir) { const d = GEN.OPP[fromDir], p = DOOR[d]; q.x = p.x + (d === "w" ? 50 : d === "e" ? -50 : 0) + (d === "n" || d === "s" ? off : 0); q.y = p.y + (d === "n" ? 50 : d === "s" ? -50 : 0) + (d === "w" || d === "e" ? off : 0); }
  else { q.x = VW / 2 + off; q.y = VH / 2 + 60; }
  q.rollT = 0;
  if (blessOn("gold") && NET.role !== "guest") q.gold = DATA.trial.gold;   // 12-05 金身：每間房補滿
  if (q.pet) placePet(q);
}
// ---------------------------------------------------------------- 12-05 主人：連線分頭探索
// 戰鬥房（還沒清完）有人走進去 → 全隊一起被拉進去（goRoom）；沒在打仗時，走進非戰鬥房（商店、寶箱房、清完的房間）各走各的，
// 每個人的畫面跟著自己。房主的瀏覽器一次算好幾間：G.room＝房主自己那間，別間的子彈／特效先收在 room.W，輪到算那間時換進來。
const W_KEYS = ["bullets", "enemies", "portals", "bholes", "temps", "lines", "drones", "parts", "texts", "atr"];   // 12-15 atr：盔甲軌跡每間房各自保存
function rmOf(p) { return p.rm || G.room; }
function wStash() { const c = G.room; c.items = G.pickups; const W = {}; for (const k of W_KEYS) W[k] = G[k] || []; c.W = W; }
function wLoad(c) { G.room = c; G.pickups = c.items || (c.items = []); const W = c.W || {}; for (const k of W_KEYS) G[k] = W[k] || []; c.W = null; }
function inRoom(c, fn) {   // 暫時把「目前這間」換成 c 來跑 fn（G.sub＝正在算別間）
  if (!c || c === G.room) return fn();
  const main = G.room, sub = G.sub; wStash(); wLoad(c); G.sub = c;
  try { return fn(); } finally { G.sub = sub; wStash(); wLoad(main); }
}
function roomsSplit() { return G.PL.length > 1 && G.PL.some((p) => rmOf(p) !== G.room); }
// 一個人自己走進非戰鬥房
function soloMove(p, next, dir) {
  const from = rmOf(p);
  placeAtDoor(p, dir); p.rm = next; p.ptLock = false;
  if (p === G.ME && from === G.room && !G.sub) { wStash(); wLoad(next); G.fade = 0.25; G.meMark = 1.6; }   // 房主自己換房：畫面跟著走
  if (!G.PL.some((q) => rmOf(q) === from)) from.W = null;   // 那間沒人了：暫存的子彈特效丟掉
  inRoom(next, () => roomArrive(next));
}
// 有人在別間開打（例如接了試煉）→ 其他人全部拉過去
function gatherTo(c) {
  if (c !== G.room) { wStash(); wLoad(c); G.fade = 0.25; }
  let i = 0; for (const q of G.PL) if (q.rm !== c) { placeAtDoor(q, null, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30); i++; q.rm = c; }
  for (const o of G.floorMap.values()) if (o !== c) o.W = null;
  G.meMark = 1.6; banner("⚔ 隊友開打了！全隊集合");
}
function roomArrive(c) {
  const first = !c.visited; c.visited = true;
  if (c.rift) anomArrive(c);   // 12-15 失序世界：套上這間的法則
  for (const [dx, dy] of Object.values(GEN.DIRS)) { const o = G.floorMap.get(GEN.key(c.x + dx, c.y + dy)); if (o) o.seen = true; }
  c.seen = true;
  if (!c.cleared) {
    if (c.type === "boss") spawnBoss(); else if (c.curse) { c.wave = 1; spawnWave(c, 1); banner("☠ 詛咒房：撐過 3 波敵人，獎勵寶箱！"); } else if (c.waves) { c.wave = 1; spawnWave(c, 1); }   /* 12-15 失序世界最後一間：好幾波 */ else if (c.trial && !c.tw) { c.tw = 1; spawnWave(c); banner("⚔ 試煉之間：先打倒這一波敵人"); } else spawnWave(c);
    if (first && c.type === "normal" && G.R.floor < 4 && !c.rift && !c.waves && !G.R.endless && !G.R.modRun && !G.R.sys && !G.R.daily) {
      if (!placeWaveEnemies(c)) {
        if (c.sampleLayout != null) {
          c.layout = c.sampleLayout; delete c.sampleLayout;
          c.grid = GEN.roomGrid(c.layout, c.doors, DATA.floors[G.R.floor].trap, c.seed, c.type);
          if (!placeWaveEnemies(c)) c.spawnFallback = true;
        } else c.spawnFallback = true;
      }
    }
    if (first && c.type === "normal" && G.R.waveSafety) G.waveGuard?.arrange(c);
    if (G.enemies.length) SFX.door();
  }
  if (first && c.type === "treasure") { c.items.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); if (c.lore?.where === "chest") lorePlace(c, VW / 2 + 60, VH / 2 - 22); }
  if (first && c.type === "shop") { stockShop(c); if (c.lore?.where === "shop") lorePlace(c, VW / 2 - 140, VH / 2 + 84); }
  if (first && c.type === "start" && G.R.depth === 1 && LORE && !c.camp && NET.role !== "guest") { c.camp = true; campSetup(c); }
  if (first && c.type === "start" && (G.R.floor === 2 || G.R.floor === 3) && !c.camp2 && NET.role !== "guest") { c.camp2 = true; camp2Setup(c); }   // 12-06 〈下一份宣告〉羅雯／小克
  if (c.cleared) loreRoomCleared(c);
  if (first && c.type === "start" && G.R.depth === 1 && !c.hinted) { c.hinted = true; const got = []; for (let i = 0; i < Math.max(1, G.PL.length); i++) { const id = i === 0 && G.R.newbie && DATA.weapons.sword ? "sword" : G.R.weaponDeck.draw(G.R.rng, got) ?? G.R.weaponDeck.draw(G.R.rng);   /* 12-06 第一次玩：必定光劍 */ got.push(id); c.items.push({ kind: "weapon", id, x: VW / 2 + 90 - i * 60, y: VH / 2 - 40, r: 16 }); } }   /* 12-04 主人：連線時幾個人就放幾把（不重複） */
}
function locked() { if (NET.role === "guest") return !!NET.lk; return !G.room.cleared && G.enemies.some((e) => !e.dead); }
function spawnWave(c, wave = 0) {
  const firstNew = G.enemies.length;
  const r = GEN.rng(c.seed + wave * 977), F = DATA.floors[G.R.floor], n = Math.min(14, 3 + G.R.floor + r.int(3) + G.R.countBonus + scale().count + wave * 2);
  // 用原版地形重現亂數消耗，再由 placeWaveEnemies 校正出生點。
  const grid = c.sampleLayout == null || wave ? c.grid : GEN.roomGrid(c.sampleLayout, c.doors, F.trap, c.seed, c.type);
  for (let i = 0; i < n; i++) {
    let x, y, ok = false;
    for (let t = 0; t < 40 && !ok; t++) { x = T * (2 + r.int(RW - 4)) + T / 2; y = T * (2 + r.int(RH - 4)) + T / 2; ok = grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - G.P.x, y - G.P.y) > 170; }
    if (ok) addEnemy(r.pick(F.pool), x, y, r, { eliteBonus: wave * 0.12, forceElite: wave >= 3 && i < 2 });
  }
  // 11-29: a support monster may join the wave (heal / war horn / alarm) - kill it first
  const sup = Object.keys(DATA.enemies).filter((k) => DATA.enemies[k].support);   // 11-30 敵人表有 support 欄位的就是支援怪
  for (let k = 0; k < (wave >= 2 ? 2 : 1); k++) if (r() < DF().support) {
    for (let t = 0; t < 30; t++) { const x = T * (2 + r.int(RW - 4)) + T / 2, y = T * (2 + r.int(RH - 4)) + T / 2; if (grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && Math.hypot(x - G.P.x, y - G.P.y) > 220) { addEnemy(r.pick(sup), x, y, r); break; } }
  }
  if (wave >= 2 && G.R.waveSafety) G.waveGuard?.arrange(c, firstNew);
}
// 只調整進房首波。保留原抽樣的順序、數量和菁英，並先替每格第一隻合規的怪保留位置。
function placeWaveEnemies(c) {
  const players = G.PL.filter((p) => rmOf(p) === c);
  const occupied = new Set(), pending = [];
  const safe = (e, x, y) => {
    const radius = e.d.support ? 220 : 170;
    for (const p of players) if ((p.x - x) ** 2 + (p.y - y) ** 2 <= radius * radius) return false;
    return true;
  };
  for (const e of G.enemies) {
    const tx = Math.floor(e.x / T), ty = Math.floor(e.y / T), cell = ty * RW + tx;
    if (occupied.has(cell) || !safe(e, e.x, e.y) || !waveCellFits(c.grid, tx, ty, e)) pending.push(e);
    else occupied.add(cell);
  }
  // 先安排距離門檻較大的支援怪。同距離固定由上到下、由左到右，不消耗任何亂數。
  pending.sort((a, b) => Number(!!b.d.support) - Number(!!a.d.support));
  const moves = [];
  for (const e of pending) {
    let best = -1, distance = Infinity;
    for (let ty = 2; ty < RH - 2; ty++) for (let tx = 2; tx < RW - 2; tx++) {
      const cell = ty * RW + tx;
      if (occupied.has(cell)) continue;
      const x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = (x - e.x) ** 2 + (y - e.y) ** 2;
      if (d >= distance || !safe(e, x, y) || !waveCellFits(c.grid, tx, ty, e)) continue;
      best = cell; distance = d;
    }
    if (best < 0) return false;   // 狹小地圖無可用格，整波保留原座標，避免少刷或只搬一部分。
    occupied.add(best);
    moves.push({ e, x: (best % RW + 0.5) * T, y: (Math.floor(best / RW) + 0.5) * T });
  }
  for (const { e, x, y } of moves) { e.x = x; e.y = y; }
  return true;
}
// 首波只在內圈空地格心生成，此時沒有臨時牆。依 hits() 的嚴格相交規則，
// 巨型菁英（半徑最大 30）到相鄰直格的距離是 T/2，斜格是 T/√2。
function waveCellFits(grid, tx, ty, e) {
  if (grid[ty][tx] !== 0) return false;
  if (e.r <= T / 2) return true;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (dx && dy && e.r ** 2 <= T * T / 2) continue;
    const v = grid[ty + dy][tx + dx];
    if (v === 1 || v === 6 || (!e.d.ghost && (v === 2 || v === 3))) return false;
  }
  return true;
}
function pickElite(r) {
  const cand = Object.entries(DATA.elites).filter(([, e]) => e.minFloor <= G.R.floor);
  const tot = cand.reduce((s, [, e]) => s + e.weight, 0); let x = r() * tot;
  for (const [k, e] of cand) { x -= e.weight; if (x <= 0) return k; }
  return cand[0][0];
}
function addEnemy(type, x, y, r, opts = {}) {
  const d = DATA.enemies[type], hpScale = scale().hp * G.R.hpMul * DF().hp * threat().hp * (altarOn() ? DATA.altar.hp : 1);   // 12-01 依玩家強度
  const e = { type, d, x, y, r: d.r, hp: d.hp * hpScale, maxHp: d.hp * hpScale, speed: d.speed * (scale().spd ?? 1) * (DF().spd ?? 1), spawn: opts.instant ? 0 : 0.7, t: r() * 2, flash: 0, burn: 0, burnT: 0, vx: 0, vy: 0, st: "idle", stT: 0, elite: null };
  const ec = 0.1 + 0.06 * G.R.floor + G.R.eliteBonus + scale().elite + DF().elite + (opts.eliteBonus ?? 0);
  if (!opts.noElite && (opts.forceElite || r() < ec)) {
    const a = pickElite(r), b = r() < 0.25 * G.R.floor ? pickElite(r) : null, list = [a];
    if (b && b !== a && !DATA.elites[a].incompatible.includes(b) && !DATA.elites[b].incompatible.includes(a)) list.push(b);
    e.elite = list;
    for (const k of list) { const m = DATA.elites[k].mods; if (m.hp) { e.hp *= m.hp; e.maxHp *= m.hp; } if (m.speed) e.speed *= m.speed; if (m.r) e.r *= m.r; if (m.regen) e.regen = m.regen; if (m.deathBurst) e.deathBurst = m.deathBurst; if (m.reflect) e.reflect = m.reflect; if (m.berserk) e.berserk = 1; if (m.shield) e.shield = e.maxShield = e.maxHp * m.shield; if (m.curse) e.curse = 1; if (m.blink) { e.blink = 1; e.blinkT = 2 + r() * 2; } if (m.twin) e.twin = 1; if (m.ember) { e.ember = 1; e.burnImm = true; } if (m.storm) { e.storm = 1; e.stormT = 2 + r() * 2; } if (m.guard) e.guard = 1; }   /* 12-17 新詞綴：分身／火痕（自己不怕火）／磁暴／守護 */
  }
  if (DF().tp && !opts.noTp && r() < DF().tp) { e.doomTp = 1; e.doomTpT = DF().tpEvery[0] + r() * (DF().tpEvery[1] - DF().tpEvery[0]); }   // 12-01 終焉：有些怪會不定時瞬移
  e.id = NET.eid++; G.enemies.push(e); return e;
}
function spawnBoss() {
  const b = DATA.bosses[G.R.floor]; let hp = b.hp * G.R.hpMul * scale().boss * DF().hp * threat().hp * (altarOn() ? DATA.altar.hp : 1);
  // 11-30 幽幽之王吸收全隊天賦（玩家當下有幾層它就吸幾層，連線時每種取隊上最多的那個人；巨彈模組不吸）
  const ab = {}; if (b.rotate) { for (const p of G.PL) { const m = {}; for (const k of p.relics) m[k] = (m[k] ?? 0) + 1; for (const k in m) if (k !== "big" && DATA.relics[k]) ab[k] = Math.max(ab[k] ?? 0, m[k]); } hp *= 1 + 0.2 * (ab.heart ?? 0); }
  // 12-09 系統模式：每關的王 1～3 隻（幽幽之王固定 1 隻），血量再 ×bossHp；多隻時左右排開、出招時間錯開
  const bn = sysBossN(); if(G.R.sys)G.room.bossCount=bn; if (G.R.sys) hp *= DF().bossHp ?? 1;
  for (let i = 0; i < bn; i++) {
    G.enemies.push({ id: NET.eid++, type: "boss", boss: true, d: { name: b.name, color: b.color, touch: 2, coins: 12, freeze: b.freeze ?? 0 }, name: b.name, x: VW / 2 + (i - (bn - 1) / 2) * 150, y: VH / 2 - 60, r: b.r, hp, maxHp: hp, speed: 70 * (scale().spd ?? 1),
      spawn: 1.2, t: i * 1.7, flash: 0, burn: 0, burnT: 0, patterns: b.patterns, pi: i, st: "move", stT: 2 + i * 0.8, ang: 0, vx: 0, vy: 0 });
    if (b.rotate) ghostSetup(G.enemies[G.enemies.length - 1], ab);
  }
  if (b.proj) projSetup();   // 12-15 失序世界的王：拆成三個投影
  banner(bn > 1 ? `⚠ ${b.name} ×${bn}` : `⚠ ${b.name}`);
}
// 11-30 天賦 → 幽幽之王的對應強化（說明文字也從這裡來）
const GHOST_FX = {
  power: ["子彈傷害 +25%", (e, n) => { e.dmgMul = 1 + 0.25 * n; }],   // 12-01 跟玩家一樣改成加法
  haste: ["出招速度 +20%", (e, n) => { e.rateMul = 1 + 0.2 * n; }],
  split: ["每發子彈多 1 發", (e, n) => { e.extraShots = n; }],
  pierce: ["子彈穿牆", (e) => { e.phaseShots = true; }],
  bounce: ["子彈碰牆反彈", (e, n) => { e.bounceN = 2 * n; }],
  seek: ["子彈追蹤你", (e, n) => { e.homingE = 0.9 * n; }],
  vamp: ["打中你會回血", (e, n) => { e.vamp = 0.02 * n; }],
  heart: ["血量 +20%", () => { }],
  shield: ["會長護盾", (e, n) => { e.maxShield = e.maxHp * Math.min(0.25, 0.1 * n); e.shield = e.maxShield; }],   /* 12-04 朋友回報機槍打它傷害都是 0：護盾疊太多層＋每 8 秒補滿 → 上限 25%，被打就重新計時 */
  boots: ["移動速度 +15%", (e, n) => { e.speed *= 1 + 0.15 * n; }],
  crit: ["15% 子彈雙倍傷害", (e, n) => { e.critE = 0.15 * n; }],
  burn: ["子彈會灼燒你", (e, n) => { e.burnE = Math.max(e.burnE ?? 0, 2 + n); }],
  magnet: ["把你吸過去", (e, n) => { e.magnet = 40 * n; }],
  frostheart: ["免疫冰凍和緩速", (e) => { e.frostImm = true; }],
  lavaheart: ["免疫灼燒、灼燒加倍", (e) => { e.burnImm = true; e.burnE = (e.burnE || 2) * 2; }],
  beam: ["學會激光掃射", (e) => { e.beam = true; }],
  reach: ["碰撞範圍變大", (e, n) => { e.reach = 24 * n; }],
  mirror: ["反彈你的子彈", (e, n) => { e.reflect = Math.min(0.9, 0.15 * n); }],
  roll: ["被打會閃現躲開", (e, n) => { e.dodge = 0.1 * n; }],
  // 12-09 主人：這四個遺物幽幽之王也吃得到（玩家有才吸；跟玩家一樣多個是相加）。傷害加成在 06c ghostAmp、子彈繞行在 enemyShot／orbStep、殘血出招變快在 07 Boss 出招速度
  orbit: ["子彈繞著它轉圈", (e, n) => { e.orbitE = n; }],
  scope: ["你離它越遠越痛", (e, n) => { e.scopeE = n; }],
  knuckle: ["你離它越近越痛", (e, n) => { e.knuckleE = n; }],
  laststand: ["殘血時更兇", (e, n) => { e.lastE = n; }],
};
function ghostSetup(e, ab) {
  Object.assign(e, { ghost: true, theme: 1, ti: 0, absorbed: Object.entries(ab) });
  e.d.color = DATA.bosses[1].color; e.d.freeze = DATA.bosses[2].freeze ?? 0.9;
  for (const [k, n] of e.absorbed) GHOST_FX[k]?.[1](e, n);
  const names = e.absorbed.filter(([k]) => GHOST_FX[k]).map(([k, n]) => `${DATA.relics[k].icon}${GHOST_FX[k][0]}${n > 1 ? "×" + n : ""}`);
  if (names.length) setTimeout(() => banner(`👑 幽幽之王吸收了你的天賦：${names.slice(0, 4).join("、")}${names.length > 4 ? ` 等 ${names.length} 種` : ""}`), 2800);
}
function stockShop(c, re) {
  const r = re ? G.R.rng : GEN.rng(c.seed), xs = [VW / 2 - 140, VW / 2, VW / 2 + 140];
  const sr = stageRelic(), relic = sr && (G.R.endless || !hasRelic(sr)) && r() < 0.45 ? sr : G.R.relicDeck.draw(r, relicExclude()), weapon = G.R.weaponDeck.draw(r, G.P.weapons);
  // 11-30 fix: 遺物牌堆排除掉玩家已有的之後可能抽不到（回傳 null）。以前照樣上架「空的遺物」，畫面一畫就出錯、整個卡住、東西全不見。
  // 沒遺物可賣就改擺另一把武器；連武器都沒有就空著這格。
  if (relic && DATA.relics[relic]) c.items.push({ kind: "relic", id: relic, x: xs[0], y: VH / 2, r: 16, price: 28 + 6 * G.R.depth });
  else { const w2 = G.R.weaponDeck.draw(r, [...G.P.weapons, weapon].filter(Boolean)); if (w2) c.items.push({ kind: "weapon", id: w2, x: xs[0], y: VH / 2, r: 16, price: DATA.weapons[w2].price + 4 * G.R.depth }); }
  c.items.push({ kind: "heart", x: xs[1], y: VH / 2, r: 14, price: 10 });
  if (weapon) c.items.push({ kind: "weapon", id: weapon, x: xs[2], y: VH / 2, r: 16, price: DATA.weapons[weapon].price + 4 * G.R.depth });
  // 12-01 藍量模式：MP 藥水（有機率上架；越後面越貴、無盡每輪更貴；同一家最多買 potion.max 瓶）
  if (G.R.mana && (c.potBought ?? 0) < DATA.mana.potion.max && r() < DATA.mana.potion.chance) { const PO = DATA.mana.potion; c.items.push({ kind: "mppot", x: VW / 2, y: VH / 2 - 105, r: 14, price: Math.round(PO.base * Math.pow(PO.perFloor, (G.R.endless ? G.R.depth : G.R.floor) - 1) * (G.R.endless ? Math.pow(PO.perLoop, G.R.loop) : 1)) }); }
  if (!re) c.items.push({ kind: "reroll", x: VW / 2, y: VH / 2 + 110, r: 18 });   // 11-29 owner: refresh the shop for 5 coins + 5 crystals
}
// 12-01 主人：同一家商店每刷新一次，下次費用翻倍（5→10→20…）
function rerollCost(room = G.room) { const R2 = DATA.reroll, m = Math.pow(R2.growth, room?.rerollN ?? 0); return { coins: Math.round(R2.coins * m), crystals: Math.round(R2.crystals * m) }; }
function rerollShop(it) {
  const RC = rerollCost();
  if (G.P.coins < RC.coins || G.R.crystals < RC.crystals) { G.texts.push({ x: it.x, y: it.y - 26, t: `需要 ${RC.coins} 金幣＋${RC.crystals} 結晶`, c: "#ff6a6a", life: 1 }); beep(120, 0.1); return; }
  G.P.coins -= RC.coins; G.R.crystals -= RC.crystals; G.room.rerollN = (G.room.rerollN ?? 0) + 1;
  G.room.items = G.pickups;
  for (let i = G.pickups.length - 1; i >= 0; i--) { const q = G.pickups[i]; if (q.price && ["relic", "heart", "weapon", "mppot"].includes(q.kind)) G.pickups.splice(i, 1); }
  stockShop(G.room, true);
  burst(it.x, it.y, "#7ae8ff", 20); G.texts.push({ x: it.x, y: it.y - 30, t: "🔄 商店刷新！", c: "#7ae8ff", life: 1.2 }); SFX.pick();
}

// ---------------------------------------------------------------- 11-29 stage traps
// frost (4): slows the player to 40%. lava vent (5): every 5 s it warns (0.5 s) then is lava for 1.2 s; two staggered groups.
// temps: boss-made temporary frost / lava patches {tx, ty, kind, warn, life}
function ventPhase(tx, ty) { return (G.R.t + ((tx + ty) % 2) * 2.5) % 5; }
function floorKind(x, y) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T), v = G.room.grid[ty]?.[tx];
  for (const t of G.temps) if (t.tx === tx && t.ty === ty) { if (t.warn > 0) return "warn"; return t.kind; }
  // 12-07 二王的整場效果（一筆資料代表整個房間，連線才不用每格都傳）：glaze＝全場結冰（isl 是沒結冰的幾塊）、tomb＝冰封（只剩房間中央的橢圓，外面是會凍傷的 rime）
  for (const t of G.temps) if (t.tx < 0 && v !== 1 && v !== 2 && v !== 3 && v !== 6) {
    if (t.kind === "glaze" && !glazeFree(t, tx, ty)) return t.warn > 0 ? "warn" : "frost";
    if (t.kind === "tomb" && !tombFree(t, tx, ty)) return t.warn > 0 ? "warn" : "rime";
  }
  if (v === 4) return "frost";
  if (v === 5) { const ph = ventPhase(tx, ty); return ph >= 3.8 ? "lava" : ph >= 3.3 ? "warn" : "vent"; }
  return "";
}
function glazeFree(t, tx, ty) { for (const q of t.isl) if (Math.hypot(q[0] - tx, q[1] - ty) <= t.ir) return true; return false; }
function tombFree(t, tx, ty) { const dx = (tx + 0.5 - RW / 2) / t.kx, dy = (ty + 0.5 - RH / 2) / t.ky; return dx * dx + dy * dy <= 1; }
function addTemp(tx, ty, kind, warn, life) { if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2) return; const v = G.room.grid[ty][tx]; if (v === 1 || v === 2 || v === 3 || v === 6) return; if (G.temps.some((t) => t.tx === tx && t.ty === ty)) return; G.temps.push({ tx, ty, kind, warn, life }); }
function stageRelic() { return Object.keys(DATA.relics).find((k) => DATA.relics[k].stage === G.R.floor) ?? null; }
function hasRelic(id) { return G.P.relics.includes(id); }
// 11-30 主人：一般模式優先給沒拿過的遺物；一般遺物全部拿過一輪之後，就開放重複（效果可以一直往上疊）。extra＝這次已經抽出來、不要再重複的
function relicExclude(extra = []) {
  const ban = relicBan(); if (G.R.endless) { const C = DATA.caps, P = G.P; if (P.crit >= C.chance && !DATA.ultra) ban.push("crit"); if (P.lifesteal >= C.chance) ban.push("vamp"); if ((P.meleeMul ?? 1) >= C.range) ban.push("reach"); if (P.extraShots >= C.split && !DATA.ultra) ban.push("split"); if ((P.fork || 0) >= C.chance) ban.push("fork"); return [...extra, ...ban]; }
  // 12-01：已經到上限、拿了也沒效果的不給（巨彈封頂後還有 +10% 傷害，照給）
  const C = DATA.caps, P = G.P; if (P.crit >= C.chance && !DATA.ultra) ban.push("crit"); if (P.lifesteal >= C.chance) ban.push("vamp"); if ((P.meleeMul ?? 1) >= C.range) ban.push("reach"); if (P.extraShots >= C.split && !DATA.ultra) ban.push("split"); if ((P.fork || 0) >= C.chance) ban.push("fork");
  const fresh = Object.keys(DATA.relics).filter((k) => !DATA.relics[k].stage && !DATA.relics[k].unique && !DATA.relics[k].rare && !ban.includes(k) && !G.P.relics.includes(k) && !extra.includes(k));   // 12-01 只能拿一次的稀有天賦不算在「一輪」裡
  return fresh.length ? [...G.P.relics, ...extra, ...ban] : [...extra, ...ban];
}
function relicBan() { const melee = G.P.weapons.some((w) => DATA.weapons[w]?.melee);
  // 12-01 藍量模式：mana 遺物只在藍量模式出現；unique（魔力虹吸、節能核心）只能拿一次，而且每次抽只有 rareRelic 的機率會放進來
  return Object.keys(DATA.relics).filter((k) => { const d = DATA.relics[k]; return (d.needW && !G.P.weapons.includes(d.needW)) || (d.needMelee && !melee) || (d.mana && !G.R?.mana) || (d.unique && (G.P.relics.includes(k) || Math.random() >= DATA.mana.rareRelic)) || (d.rare && (G.P.relics.includes(k) || Math.random() >= DATA.amp2.soul.gate)); });   /* 12-17 稀有遺物（獵魂瓶）：只能拿一次＋每次抽還要過 gate 機率 */ }   // e.g. 聚能透鏡 only while holding the laser

// 12-02 貪婪祭壇：這一層（第一層）接受了詛咒
function altarOn() { return !!G.R && G.R.altar === G.R.depth && G.R.floor < 4; }
// 12-05 試煉之間（朋友點子）：c.tw＝1 第一波、2 選擇（拿武器走人／站法陣）、3 困難波、4 選祝福、5 結束
// 祝福全隊共享，到「下一層」結束（G.R.bless = { id, until }）；同時只有一個，新的取代舊的
function trialPlan(depth) {
  if (!G.R || G.R.floor >= 4) return; const r = GEN.rng(G.R.seed + depth * 313 + 7);
  if (r() >= DATA.trial.chance) return;
  const cand = [...G.floorMap.values()].filter((c) => c.type === "normal" && c.dist >= 1 && !c.curse && !c.spring && !c.altar);
  if (cand.length) cand[Math.floor(r() * cand.length)].trial = true;
}
function blessOn(id) { return G.R?.bless?.id === id; }
function blessApply(p, id, s) {   // s＝1 套用、-1 拿掉（數值類用乘除／加減，拿掉剛好還原）
  if (id === "rage") p.dmgMul *= s > 0 ? 2 : 0.5;
  else if (id === "storm") p.extraShots += 3 * s;
  else if (id === "crit") p.crit += 0.4 * s;
  else if (id === "thunder") p.rollCd *= s > 0 ? 0.3 : 1 / 0.3;
  else if (id === "gold") p.gold = s > 0 ? DATA.trial.gold : 0;
  else if (id === "phoenix") p.phoenix = s > 0 ? 1 : 0;
}
function blessSet(id) {
  const old = G.R.bless; if (old) for (const p of G.PL) blessApply(p, old.id, -1);
  G.R.bless = id ? { id, until: G.R.depth + 1 } : null;
  if (id) for (const p of G.PL) blessApply(p, id, 1);
}
function blessExpire() {
  if (!G.R?.bless || G.R.depth <= G.R.bless.until) return;
  const B = DATA.trial.bless[G.R.bless.id]; blessSet(null);
  if (B) setTimeout(() => { if (G.R && G.state === "play") banner(`${B.icon} 祝福「${B.name}」的效果結束了`); }, 6000);
}
function trialWeapon() {
  const own = G.PL.flatMap((p) => p.weapons), got = [];
  for (let i = 0; i < 3; i++) { const w = G.R.weaponDeck.draw(G.R.rng, [...own, ...got]); if (w && DATA.weapons[w]) got.push(w); }
  got.sort((a, b) => (DATA.weapons[b].price ?? 0) - (DATA.weapons[a].price ?? 0));   // 抽 3 把挑最貴（最強）的
  return got[0] ?? DATA.start.fallbackDrop;
}
function trialCleared(c) {   // 13_update 清房時呼叫
  if (!c.trial) return;
  if (c.tw === 1) {
    c.tw = 2;
    c.items.push({ kind: "weapon", id: trialWeapon(), x: VW / 2 - 100, y: VH / 2 + 20, r: 16, trialQuit: true });
    c.items.push({ kind: "trialgo", x: VW / 2 + 100, y: VH / 2 + 20, r: 26 });
    banner("⚔ 拿走武器＝結束試煉；站上紅色法陣＝接受更難的試煉，打贏選一個祝福");
  } else if (c.tw === 3) {
    c.tw = 4; const ids = Object.keys(DATA.trial.bless), r = G.R.rng, pick = [];
    while (pick.length < 3 && pick.length < ids.length) { const k = ids[Math.floor(r() * ids.length)]; if (!pick.includes(k)) pick.push(k); }
    pick.forEach((id, i) => { c.items.push({ kind: "bless", id, x: VW / 2 + (i - 1) * 150, y: VH / 2, r: 20 }); burst(VW / 2 + (i - 1) * 150, VH / 2, "#ffd25a", 16); });
    banner("✨ 試煉完成！選一個祝福（全隊共享，效果到下一層結束）");
  }
}
function trialAccept(it) {   // 站滿法陣：開始困難波
  const c = G.room; it.gone = true; for (const q of G.pickups) if (q.trialQuit) q.gone = true;
  c.tw = 3; c.cleared = false; spawnWave(c, DATA.trial.hardWave);
  burst(it.x, it.y, "#ff5a3a", 40); G.shake = Math.max(G.shake, 8); SFX.door(); banner("⚔ 試煉開始！門已鎖上，打倒所有菁英");
}
export { DOOR, addEnemy, addTemp, altarOn, blessExpire, blessOn, blessSet, floorKind, gatherTo, glazeFree, goRoom, hasRelic, inRoom, locked, relicBan, relicExclude, rerollCost, rerollShop, rmOf, roomsSplit, soloMove, spawnBoss, spawnWave, stageRelic, tombFree, trialAccept, trialCleared, trialPlan, waveCellFits };
