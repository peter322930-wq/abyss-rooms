import { $, CTRL, G, RH, RW, T, VH, VW, cv, cx } from './00_setup.js';
import { MUS, SFX, beep } from './02_audio.js';
import { banner, enterFloor, floorTitle } from './04_run.js';
import { goRoom } from './05_rooms.js';
import { hits, move, unstick } from './06a_collision.js';
import { burst } from './06c_damage.js';
import { stAdd } from './09_story.js';
import { endRun, setState } from './11_panels.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- 12-15 失序世界（異常時空系列原型，主人企劃）
// 幽幽之王打完後的隱藏關（G.R.floor === 5）。每間房 room.anom 是一組「法則」：
//   wrap＝上下邊界相連（06a solidAt／pushInside／move 會看 room.wrapY）、fold＝成對的空間裂縫、time＝局部時間流速、echo＝玩家時間殘影。
// 沒有 anom 的房間完全不經過這裡（原本三大關＋幽幽之境不受影響）。目前只開單人。12-15 主人說上線 → riftOn() 全面開放（要緊急關掉：改回 return false 再發佈）。
// 數值在 DATA.rift。房主／單機才跑模擬（連線還沒開放，見 riftAvail）。
function riftOn() { return true; }
function riftTestSite() { try { return /\/rogue_rift\//.test(location.pathname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:"; } catch { return false; } }
// 測試網址加 ?riftgo：每一局開局直接進失序世界（標成 sandbox，不結算、不給結晶）
function riftGoTest() { try { return riftTestSite() && new URLSearchParams(location.search).has("riftgo") && !G.R?.daily && !G.R?.modRun && !NET.role; } catch { return false; } }
function riftAvail() { const R = G.R; return !!R && riftOn() && R.floor === 4 && !R.modRun && NET.role !== "guest" && R.riftAt !== R.depth; }   // 12-15 主人：所有模式都要能到（系統、每日也開；系統模式的選單在 04s sysFloorDone）
const AN = { frags: null, tear: 0, glitchT: 6, glitch: 0, mus: 1, warp: 0 };
function anomOn(k) { return !!G.room?.anom?.includes(k); }
// ---- 進入失序世界：12-15 主人「要像其他大關一樣隨機生成，不要一直線」→ 用 GEN.floor 長出分岔的地圖（起點、寶箱、商店、王房都在死路）
// 王房唯一的鄰房＝「法則崩潰」（一定要經過）；其他戰鬥房依離起點遠近，近的先發單一法則（6 種洗牌），多出來的遠房間發兩種法則的組合
function enterRift() {
  const R = G.R, D = DATA.rift; R.floor = 5; R.riftAt = R.depth;
  const map = GEN.floor(R.seed + 5555, R.depth, DATA.floors[5].rooms), rr = GEN.rng(R.seed * 7 + R.depth * 131 + 5);
  const byId = Object.fromEntries(D.rooms.map((d) => [d.id, d])), all = [...map.values()], boss = all.find((c) => c.type === "boss");
  const core = all.find((c) => c.type === "normal" && Math.abs(c.x - boss.x) + Math.abs(c.y - boss.y) === 1);
  const fights = all.filter((c) => c.type === "normal" && c !== core).sort((a, b) => a.dist - b.dist);
  const themes = rr.shuffle(["wrap", "fold", "time", "echo", "stasis", "grav"]);
  fights.forEach((c, i) => {
    if (i < themes.length) c.rift = byId[themes[i]];
    else { const combo = D.cycle[rr.int(D.cycle.length)]; c.rift = { id: "mix", rules: [...combo], title: combo.map(ruleName).join("＋"), tip: "兩種法則同時壞掉了" }; }
  });
  for (const c of all) {
    if (c.type === "start") c.rift = byId.gate; else if (c === boss) c.rift = byId.boss; else if (c === core) c.rift = byId.core;
    if (c.rift && (c.rift.rules.includes("wrap") || c === core || c === boss)) c.layout = 0;   // 迴廊、崩潰、王房用空曠的房型
    Object.assign(c, { visited: false, cleared: c.type !== "normal" && c.type !== "boss", items: [], crateHp: {}, waves: c.rift?.waves || 0 });
    c.grid = GEN.roomGrid(c.layout, c.doors, null, c.seed, c.type);
  }
  G.floorMap = map; stAdd("riftEnters");
  AN.frags = null;
  goRoom(all.find((c) => c.type === "start"), null);
  floorTitle(5, "⟁ 現實在這裡裂開了", DATA.floors[5].name);
}
// roomArrive 一開始呼叫：套上這間的法則
function anomArrive(c) {
  if (!c.rift) return;
  if (!c.anom) c.anom = [...c.rift.rules];
  anomApply(c);
  AN.tear = 0.55; G.riftEcho = new Map();
  if (!c.riftTold) { c.riftTold = true; setTimeout(() => { if (G.room === c) banner(`⟁ ${c.rift.title}：${c.rift.tip}`); }, 650); }
}
// 依 room.anom 建好／拆掉各法則需要的東西
function anomApply(c) {
  const on = (k) => c.anom.includes(k);
  setWrap(c, on("wrap"));
  if (on("fold") && !c.folds) c.folds = makeFolds(); else if (!on("fold")) c.folds = null;
  if (on("time") && !c.zones) c.zones = makeZones(); else if (!on("time")) c.zones = null;
  if (on("stasis") && !c.stasis) c.stasis = makeStasis(); else if (!on("stasis")) { c.stasis = null; for (const b of G.bullets) b.stz = null; }
  if (on("grav") && !c.wells) c.wells = makeWells(); else if (!on("grav")) c.wells = null;
  if (!on("echo")) G.riftEcho = new Map();
}
function setWrap(c, on) {
  if (!!c.wrapY === on) return;
  c.wrapY = on;
  if (on) c.wrapSave = [[...c.grid[0]], [...c.grid[RH - 1]]];   // 記住原本上下牆（有南北門的房間，關掉時門要留著）
  for (const [k, y] of [[0, 0], [1, RH - 1]]) for (let x = 1; x < RW - 1; x++) c.grid[y][x] = on ? 0 : (c.wrapSave?.[k]?.[x] ?? 1);
  if (!on && c === G.room) {   // 關掉迴廊：卡在上下外圈的東西推回房間裡
    for (const p of G.PL) unstick(p, "player");
    for (const e of G.enemies) { if (e.y < T + e.r) e.y = T + e.r + 1; else if (e.y > VH - T - e.r) e.y = VH - T - e.r - 1; }
    for (const b of G.bullets) if (b.y < T || b.y > VH - T) b.life = 0;
  }
}
function freeSpot(r, minDoor = 90) {
  for (let k = 0; k < 60; k++) {
    const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4));
    if (hits(x, y, r, "walk")) continue;
    if (Math.hypot(x - 0, y - VH / 2) < minDoor || Math.hypot(x - VW, y - VH / 2) < minDoor || Math.hypot(x - VW / 2, y) < minDoor || Math.hypot(x - VW / 2, y - VH) < minDoor) continue;
    return { x, y };
  }
  return { x: VW / 2, y: VH / 2 };
}
function makeFolds() {
  const F = DATA.rift.fold, out = [];
  for (let i = 0; i < F.pairs; i++) out.push({ a: freeSpot(24), b: freeSpot(24), rot: [1, 2, 3][i % 3], hue: i, t: 0 });
  return out;
}
function makeZones() {
  const Z = DATA.rift.time, out = [];
  for (let i = 0; i < Z.n; i++) {   // 平均分在房間左中右，上下錯開，不要疊在一起
    const a = Math.random() * Math.PI * 2, x = VW * (i + 1) / (Z.n + 1) + (Math.random() - 0.5) * 60, y = VH * (i % 2 ? 0.66 : 0.36) + (Math.random() - 0.5) * 50;
    out.push({ x, y, r: Z.r[0] + Math.random() * (Z.r[1] - Z.r[0]), fast: i % 2 === 1, vx: Math.cos(a) * Z.drift, vy: Math.sin(a) * Z.drift });
  }
  return out;
}
// ---- 給 13_update 用：這個東西現在的時間倍率（玩家吃比較溫和的）
// 12-15 第二批 凝滯場：圈子凝住的時候，裡面的怪物停住、子彈被「抓住」停在半空（每圈最多 cap 發，b.stz＝被哪個圈抓住），玩家只是變慢
function makeStasis() {
  const S = DATA.rift.stasis, out = [];
  for (let i = 0; i < S.n; i++) {
    const r = S.r[0] + Math.random() * (S.r[1] - S.r[0]), x = VW * (i + 1) / (S.n + 1) + (Math.random() - 0.5) * 80, y = VH / 2 + (i % 2 ? 60 : -60) + (Math.random() - 0.5) * 30;
    out.push({ x, y, r, hold: true, t: S.hold * (0.45 + 0.55 * i), n: 0 });   // 兩個圈錯開放開的時間
  }
  return out;
}
// 重力奇點：s＝1 吸、-1 推；每 moveEvery 秒全部反轉
function makeWells() {
  const W = DATA.rift.grav, out = [];
  for (let i = 0; i < W.wells; i++) { let p = { x: VW * (i + 1) / (W.wells + 1), y: VH / 2 + (i % 2 ? 50 : -50) }; if (hits(p.x, p.y, 14, "walk")) p = freeSpot(14, 120); out.push({ x: p.x, y: p.y, s: i % 2 ? -1 : 1, t: 0 }); }
  return out;
}
// 無限迴廊裡的距離：上下隔著邊界也算近
function wdist(a, b) { const dx = a.x - b.x; let dy = Math.abs(a.y - b.y); if (G.room?.wrapY && dy > VH / 2) dy = VH - dy; return Math.hypot(dx, dy); }
function anomK(o, isPlayer = false) {
  const c = G.room; if (!c) return 1;
  if (c.stasis) {
    if (o.stz) return o.stz.hold ? 0 : 1;
    if (o.own === undefined) for (const f of c.stasis) if (f.hold && Math.hypot(o.x - f.x, o.y - f.y) < f.r) return isPlayer ? DATA.rift.stasis.pK : 0;
  }
  const zs = c.zones; if (!zs) return 1;
  const Z = DATA.rift.time;
  for (const z of zs) if (Math.hypot(o.x - z.x, o.y - z.y) < z.r) return z.fast ? (isPlayer ? Z.pFast : Z.fast) : (isPlayer ? Z.pSlow : Z.slow);
  return 1;
}
// ---- 給 06a move 用：移動完之後的座標換算（迴廊、裂縫）
function anomPost(o) {
  const c = G.room; if (!c) return;
  if (c.wrapY) { if (o.y < 0) o.y += VH; else if (o.y >= VH) o.y -= VH; }
  if (c.folds) foldCheck(o, false);
}
// 子彈：迴廊＋裂縫（裂縫會轉彎）
function anomBullet(b) {
  const c = G.room;
  if (c.wrapY) { if (b.y < 0) b.y += VH; else if (b.y >= VH) b.y -= VH; }
  if (c.folds) foldCheck(b, true);
}
function foldCheck(o, isBullet) {
  const F = DATA.rift.fold, now = G.R.t;
  if ((o.foldT ?? -1) > now) return;
  if (isBullet && (o.foldN ?? 0) >= F.maxPass) return;
  for (const f of G.room.folds) for (const [from, to, sgn] of [[f.a, f.b, 1], [f.b, f.a, -1]]) {
    if (Math.hypot(o.x - from.x, o.y - from.y) > F.r) continue;
    let ox = o.x - from.x, oy = o.y - from.y;
    if (isBullet) {   // 子彈：轉 rot×90 度飛出去
      const k = (f.rot * sgn + 4) % 4; for (let i = 0; i < k; i++) { [o.vx, o.vy] = [-o.vy, o.vx]; [ox, oy] = [-oy, ox]; }
      const sp = Math.hypot(o.vx, o.vy) || 1; o.x = to.x + o.vx / sp * (F.r + 4); o.y = to.y + o.vy / sp * (F.r + 4);
      o.foldN = (o.foldN ?? 0) + 1;
    } else {
      const mx = o.mx ?? 0, my = o.my ?? 0, m = Math.hypot(mx, my);
      const ux = m > 0.1 ? mx / m : (Math.hypot(ox, oy) > 0.1 ? ox / Math.hypot(ox, oy) : 1), uy = m > 0.1 ? my / m : (Math.hypot(ox, oy) > 0.1 ? oy / Math.hypot(ox, oy) : 0);
      o.x = to.x + ux * (F.r + (o.r ?? 12) + 2); o.y = to.y + uy * (F.r + (o.r ?? 12) + 2);
      if (hits(o.x, o.y, o.r ?? 12, "walk")) { o.x = to.x; o.y = to.y; }
      burst(from.x, from.y, "#dfe6ff", 6); burst(o.x, o.y, "#b48aff", 8);
      if (o === G.ME) { SFX.pick?.(); AN.warp = 0.35; }
    }
    o.foldT = now + F.cd; f.t = 0.4;
    return;
  }
}
// ---- 給 13_update 的 updateWorld：敵人追人時，迴廊裡要走「繞邊界比較近」的那一邊 → 先把敵人搬到玩家附近的那個鏡像位置，算完再換回來
function anomShift(e, p) {
  if (!G.room?.wrapY || !p) return false;
  const dy = p.y - e.y;
  if (dy > VH / 2) { e.y += VH; return true; }
  if (dy < -VH / 2) { e.y -= VH; return true; }
  return false;
}
function anomUnshift(e) { if (e.y < 0) e.y += VH; else if (e.y >= VH) e.y -= VH; }
// ---- 每格更新（13_update update() 裡、updateWorld 之前呼叫）
function anomTick(dt) {
  const R = G.R;
  // 音樂：失序世界裡配樂偶爾變慢、失真；離開就恢復
  { const a = MUS.el?.b4; if (a) { const want = R?.floor === 5 ? (AN.warp > 0 ? 0.72 : 0.93 + 0.04 * Math.sin((R.t || 0) * 0.7)) : 1; if (Math.abs((a.playbackRate || 1) - want) > 0.01) { try { a.preservesPitch = false; a.playbackRate = want; } catch { } } } }
  AN.warp = Math.max(0, AN.warp - dt); AN.tear = Math.max(0, AN.tear - dt);
  const c = G.room; if (!R || R.floor !== 5 || !c?.rift) return;
  AN.glitchT -= dt; if (AN.glitchT <= 0) { AN.glitchT = 7 + Math.random() * 7; AN.glitch = 0.14; } AN.glitch = Math.max(0, AN.glitch - dt);
  // 時間區慢慢飄
  if (c.zones) for (const z of c.zones) { z.x += z.vx * dt; z.y += z.vy * dt; if (z.x < T * 2 || z.x > VW - T * 2) z.vx *= -1; if (z.y < T * 2 || z.y > VH - T * 2) z.vy *= -1; }
  // 裂縫：每隔一段時間換位置
  if (c.folds) { for (const f of c.folds) f.t = Math.max(0, f.t - dt); c.foldMv = (c.foldMv ?? 0) + dt; if (c.foldMv >= DATA.rift.fold.moveEvery && !c.cleared) { c.foldMv = 0; const f = c.folds[Math.floor(Math.random() * c.folds.length)]; burst(f.a.x, f.a.y, "#dfe6ff", 10); f.a = freeSpot(24); burst(f.a.x, f.a.y, "#b48aff", 12); G.texts.push({ x: f.a.x, y: f.a.y - 30, t: "裂縫移動了", c: "#dfe6ff", life: 1 }); } }
  // 殘影：記錄每個玩家的動作，delay 秒後重演
  if (anomOn("echo")) echoTick(dt);
  // 凝滯場：凝住 hold 秒 → 放開 free 秒，輪流；凝住時把圈裡的子彈抓住（每圈最多 cap 發）
  if (c.stasis) { const S = DATA.rift.stasis;
    for (const f of c.stasis) {
      f.t -= dt;
      if (f.t <= 0) { f.hold = !f.hold; f.t = f.hold ? S.hold : S.free; if (!f.hold) { burst(f.x, f.y, "#ffffff", 16); for (const b of G.bullets) if (b.stz === f) b.stz = null; if (f.n > 4) { G.texts.push({ x: f.x, y: f.y - f.r - 8, t: `⏸→▶ ${f.n} 發子彈一起放出去`, c: "#ffffff", life: 1 }); } } }
      if (f.hold) { let n = 0; for (const b of G.bullets) if (b.stz === f) n++; for (const b of G.bullets) if (!b.stz && n < S.cap && Math.hypot(b.x - f.x, b.y - f.y) < f.r) { b.stz = f; n++; } f.n = n; }
    } }
  // 重力奇點：吸／推子彈（只轉彎、速度不變）、怪物和玩家（玩家很輕、翻滾中不受影響）
  if (c.wells) { const W = DATA.rift.grav;
    c.wellMv = (c.wellMv ?? 0) + dt;
    if (c.wellMv >= W.moveEvery && !c.cleared) { c.wellMv = 0; for (const w of c.wells) { w.s *= -1; w.t = 0.5; burst(w.x, w.y, w.s > 0 ? "#b48aff" : "#ffffff", 14); } G.texts.push({ x: VW / 2, y: 70, t: "⟲ 奇點反轉了", c: "#dfe6ff", life: 1.2 }); }
    for (const w of c.wells) {
      w.t = Math.max(0, w.t - dt);
      for (const b of G.bullets) { if (b.stz) continue; const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy); if (d > W.range || d < 6) continue;
        const sp = Math.hypot(b.vx, b.vy) || 1, k = (1 - d / W.range) * W.bullet * w.s * dt / d; b.vx += dx * k; b.vy += dy * k; const ns = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / ns; b.vy *= sp / ns; }
      const pull = (o, pow, mode) => { const dx = w.x - o.x, dy = w.y - o.y, d = Math.hypot(dx, dy); if (d > W.range || d < 10) return; const k = (1 - d / W.range) * pow * w.s * dt / d; move(o, dx * k, dy * k, mode); };
      for (const e of G.enemies) if (!e.dead && !e.boss && !(e.spawn > 0)) pull(e, W.mob, "walk");
      for (const p of G.PL) if (!p.down && !(p.rollT > 0)) pull(p, W.player, "player");
    } }
  // 王房：每 swap 秒換一個投影當真身
  if (c.rift.id === "boss" && !c.cleared) { const g = G.enemies.find((q) => q.projG && !q.dead && !(q.spawn > 0))?.projG;
    if (g && g.hp > 0) { const P = DATA.rift.proj; g.swapT -= dt; if (g.swapT <= 0) { g.swapT = P.swap; let n = g.real; for (let k = 0; k < 8 && n === g.real; k++) n = Math.floor(Math.random() * g.members.length); g.real = n; const m = g.members[n]; burst(m.x, m.y, "#ffffff", 22); G.texts.push({ x: m.x, y: m.y - m.r - 22, t: "✦ 真身移到這裡了", c: "#ffffff", life: 1.2 }); beep(1320, 0.08, "triangle", 0.03, -400); } } }
  // 最後一間：法則輪流崩潰（打完就停）
  const rt = c.rift.rotate;
  if (rt && !c.cleared) {
    c.rotT = (c.rotT ?? 0) + dt; c.rotI = c.rotI ?? -1;
    const next = DATA.rift.cycle[(c.rotI + 1) % DATA.rift.cycle.length];
    if (c.rotT >= rt - c.rift.warn && !c.rotWarned) { c.rotWarned = true; banner(`⚠ 法則即將崩潰 → ${next.map(ruleName).join("＋")}`); AN.glitch = 0.3; }
    if (c.rotT >= rt) { c.rotT = 0; c.rotWarned = false; c.rotI++; c.anom = [...next]; anomApply(c); AN.tear = 0.4; AN.warp = 0.6; G.shake = Math.max(G.shake, 5); SFX.door?.(); }
  }
  // 法則崩潰那間清完：寶箱，往右是王房
  if (c.rift.id === "core" && c.cleared && !c.riftDone) {
    c.riftDone = true; c.anom = []; anomApply(c); stAdd("riftCores");
    G.pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
    banner("⟁ 法則暫時拼回來了。往右——有個不該存在的東西在等你"); AN.tear = 0.6;
  }
  // 王房清完（bossDown 已經放了寶箱和出口）：失序世界通關獎勵
  if (c.rift.id === "boss" && c.cleared && !c.riftDone) {
    c.riftDone = true; c.anom = []; anomApply(c); stAdd("riftClears"); R.riftD = Math.max(R.riftD ?? 0, R.depth);   /* 12-15 結算頁、全服紀錄用 */
    const k = Math.round(DATA.rift.reward * R.mult); R.crystals += k; R.riftClear = (R.riftClear ?? 0) + 1;
    G.texts.push({ x: VW / 2, y: VH / 2 - 70, t: `⟁ 失序世界通關 +${k} 💎`, c: "#dfe6ff", life: 2.4 });
    AN.tear = 0.7;
  }
  // 戰鬥房清完：法則平靜下來（回頭經過不用再忍受；有南北門的迴廊也才能正常出門）
  if (c.cleared && !c.riftCalm) { c.riftCalm = true; if (c.anom?.length) { c.anom = []; anomApply(c); AN.tear = 0.3; } }
}
function ruleName(k) { return { wrap: "無限迴廊", fold: "空間摺痕", time: "時間流速", echo: "時間殘影", stasis: "時間凝滯", grav: "重力異常" }[k] ?? k; }
// ---------------------------------------------------------------- 12-15 第二批：王「不存在之物」
// 高維生命的三個投影，共用一條命（g.hp）。只有 g.real 那個是真身：打投影只吃 DATA.rift.proj.fake 倍傷害。每 swap 秒換真身。
// 05_rooms spawnBoss 放完王呼叫 projSetup；06c damageEnemy 用 projDmg／projSync；07 bossPhase 交給 projPhase（換階段＝換房間法則）。
function projSetup() {
  const P = DATA.rift.proj, src = G.enemies.filter((q) => q.boss && !q.dead && !q.projG); if (!src.length) return;
  const lead = src[0]; for (const q of src.slice(1)) q.dead = true;
  const g = { hp: lead.hp, maxHp: lead.maxHp, members: [], real: 0, swapT: P.swap, phase: 1 };
  for (let i = 0; i < P.n; i++) {
    const m = i === 0 ? lead : { ...lead, id: NET.eid++, d: { ...lead.d } };
    let x = VW * (i + 1) / (P.n + 1), y = VH / 2 - 60 + (i % 2) * 70; if (hits(x, y, m.r, "walk")) { const s = freeSpot(m.r, 120); x = s.x; y = s.y; }
    Object.assign(m, { x, y, patterns: [...P.patterns[i % P.patterns.length]], pi: 0, stT: 2 + i * 1.1, t: i * 1.7, projG: g, projI: i, hp: g.hp, maxHp: g.maxHp });
    if (i) G.enemies.push(m); g.members.push(m);
  }
}
function projDmg(e, dmg) { const g = e.projG; return e.projI === g.real ? dmg : dmg * DATA.rift.proj.fake; }
function projSync(e) {
  const g = e.projG; g.hp = e.hp;
  for (const m of g.members) if (m !== e) m.hp = g.hp;
  if (g.hp <= 0) { if (e.projI === g.real) stAdd("riftReal"); for (const m of g.members) if (m !== e && !m.dead) { m.dead = true; burst(m.x, m.y, "#dfe6ff", 30); } }
}
function projPhase(e) {
  const g = e.projG, P = DATA.rift.proj, ph = g.hp <= g.maxHp * P.phaseAt[1] ? 3 : g.hp <= g.maxHp * P.phaseAt[0] ? 2 : 1;
  if (ph <= g.phase) return; g.phase = ph;
  for (const m of g.members) { m.phase = ph; m.inv = 1.2; m.st = "move"; m.stT = 1.2 + m.projI * 0.6; }
  const c = G.room; c.anom = [...P.phaseRules[ph - 2]]; anomApply(c);
  AN.tear = 0.5; AN.warp = 0.6; G.shake = Math.max(G.shake, 12); SFX.door?.();
  banner(ph === 2 ? "⟁ 不存在之物扭曲了空間：上下邊界接起來了" : "⟁⟁ 最終階段：時間也開始崩潰");
}
function echoTick(dt) {
  const E = DATA.rift.echo, now = G.R.t, M = G.riftEcho || (G.riftEcho = new Map());
  for (const p of G.PL) {
    if (p.down) continue;
    let h = M.get(p.id); if (!h) { h = { buf: [], fireT: 0, x: p.x, y: p.y, aim: 0, on: false }; M.set(p.id, h); }
    h.buf.push({ t: now, x: p.x, y: p.y, aim: p.aim ?? 0, fire: !!p.inp?.fire && !(p.rollT > 0) });
    while (h.buf.length > 2 && h.buf[1].t <= now - E.delay) h.buf.shift();
    const f = h.buf[0]; h.on = f.t <= now - E.delay + 0.05;
    if (!h.on) continue;
    h.x = f.x; h.y = f.y; h.aim = f.aim; h.fireT -= dt;
    if (f.fire && h.fireT <= 0 && !G.room.cleared) {
      const w = DATA.weapons[p.weapons[p.wi]] ?? {}, rate = Math.max(1, Math.min(8, (w.rate || 3) * (p.rateMul || 1)));
      h.fireT = 1 / rate;
      const dmg = Math.max(1, (w.dmg || 3) * (p.dmgMul || 1) * E.dmg);
      G.bullets.push({ x: h.x + Math.cos(h.aim) * 16, y: h.y + Math.sin(h.aim) * 16, vx: Math.cos(h.aim) * E.speed, vy: Math.sin(h.aim) * E.speed, r: E.size, dmg, crit: false, own: "p", life: E.range / E.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: "#cfe0ff", hit: new Set(), pp: p, echo: true });
    }
  }
}
// ---- 打倒幽幽之王後的選單（11_panels floorDone 開頭呼叫；回傳 true＝已經處理）
function riftMenu() {
  if (!riftAvail() || G.R.sys) return false;
  const R = G.R, box = $("extractBody"); box.innerHTML = "";
  const bank = Math.floor(R.crystals * (R.keepMul ?? 1));
  $("extractInfo").textContent = `幽幽之王倒下的地方，空間裂開了一道縫。可以帶著 ${bank} 結晶離開，或走進隱藏的「失序世界」——那裡的空間、時間、法則都不正常。倒下一樣只留 30%。`;
  const w = document.createElement("button"); w.className = "card safe";
  w.innerHTML = R.endless ? `<div class="ic">⇧</div><b>撤離</b><span>帶走 ${bank} 結晶</span>` : `<div class="ic">🏆</div><b>通關</b><span>帶走 ${bank} 結晶</span>`;
  w.onclick = () => R.endless ? endRun(false, true) : endRun(true); box.appendChild(w);
  const g = document.createElement("button"); g.className = "card risk"; g.style.borderColor = "#dfe6ff";
  g.innerHTML = `<div class="ic">⟁</div><b>進入失序世界</b><span>隨機生成的裂隙地圖：無限迴廊、空間摺痕、時間流速、時間殘影、時間凝滯、重力異常，王房前是法則崩潰，最後是「不存在之物」。通關多拿結晶</span>`;
  g.onclick = () => { setState("play"); enterRift(); }; box.appendChild(g);
  if (R.endless) { const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = `<div class="ic">∞</div><b>繼續往下</b><span>前往第 ${R.depth + 1} 層</span>`; c.onclick = () => { setState("play"); enterFloor(R.depth + 1); }; box.appendChild(c); }
  setState("extract");
  return true;
}
// ---------------------------------------------------------------- 畫面
function fragsInit() {
  AN.frags = []; for (let i = 0; i < 16; i++) AN.frags.push({ x: Math.random() * VW, y: Math.random() * VH, s: 6 + Math.random() * 18, a: Math.random() * 6.28, w: (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 8, k: i % 3, al: 0.08 + Math.random() * 0.14 });
}
// 地板上、怪物底下：漂浮碎片、時間區、裂縫、迴廊邊界
function anomDrawUnder() {
  if (G.R?.floor !== 5) return;
  const c = G.room, sec = performance.now() / 1000;
  if (!AN.frags) fragsInit();
  cx.save(); cx.lineWidth = 1;
  for (const f of AN.frags) {
    f.x = (f.x + f.vx / 60 + VW) % VW; f.y = (f.y + f.vy / 60 + VH) % VH; f.a += f.w / 60;
    cx.globalAlpha = f.al; cx.strokeStyle = f.k === 0 ? "#dfe6ff" : "#8a6ad0";
    cx.beginPath(); const n = f.k === 0 ? 3 : 4;
    for (let i = 0; i <= n; i++) { const a = f.a + i * Math.PI * 2 / n; const px = f.x + Math.cos(a) * f.s, py = f.y + Math.sin(a) * f.s * (f.k === 2 ? 0.55 : 1); if (i) cx.lineTo(px, py); else cx.moveTo(px, py); }
    cx.stroke();
  }
  cx.globalAlpha = 1;
  // 牆面偶爾錯位：隨機一段牆畫出錯開的亮線
  if (!CTRL.dimFlash && Math.random() < 0.08) { const y = T * (Math.random() < 0.5 ? 0 : RH - 1) + Math.random() * T, x = Math.random() * VW; cx.fillStyle = "rgba(223,230,255,.35)"; cx.fillRect(x, y, 30 + Math.random() * 80, 2); cx.fillStyle = "rgba(10,6,20,.8)"; cx.fillRect(x + 4, y + 2, 30 + Math.random() * 60, 2); }
  if (c?.zones) for (const z of c.zones) {
    const col = z.fast ? "255,90,110" : "90,150,255";
    cx.fillStyle = `rgba(${col},0.13)`; cx.beginPath(); cx.arc(z.x, z.y, z.r, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = `rgba(${col},0.55)`; cx.setLineDash([6, 6]); cx.lineDashOffset = (z.fast ? -1 : 1) * sec * (z.fast ? 40 : 10); cx.beginPath(); cx.arc(z.x, z.y, z.r, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = `rgba(${col},0.8)`; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(z.fast ? "▶▶ 快" : "◀ 慢", z.x, z.y - z.r + 14);
  }
  if (c?.folds) for (const f of c.folds) {
    cx.strokeStyle = "rgba(223,230,255,0.10)"; cx.setLineDash([3, 9]); cx.beginPath(); cx.moveTo(f.a.x, f.a.y); cx.lineTo(f.b.x, f.b.y); cx.stroke(); cx.setLineDash([]);
    for (const p of [f.a, f.b]) {
      const r = DATA.rift.fold.r * (1 + 0.08 * Math.sin(sec * 4 + f.hue)) * (1 + f.t);
      cx.save(); cx.translate(p.x, p.y); cx.rotate(sec * (f.hue ? -0.8 : 0.8));
      cx.fillStyle = "#05030a"; cx.beginPath(); cx.ellipse(0, 0, r * 0.45, r, 0, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = f.hue ? "#b48aff" : "#dfe6ff"; cx.lineWidth = 2; cx.stroke();
      cx.restore();
    }
  }
  if (c?.stasis) for (const f of c.stasis) {   // 凝滯場：凝住＝實線白圈＋時鐘刻度；放開＝閃爍虛線
    const S = DATA.rift.stasis, k = f.hold ? f.t / S.hold : 0;
    cx.fillStyle = f.hold ? "rgba(235,240,255,0.10)" : `rgba(235,240,255,${0.05 + 0.05 * Math.sin(sec * 20)})`; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = f.hold ? "rgba(240,244,255,0.75)" : "rgba(240,244,255,0.3)"; cx.lineWidth = 2; if (!f.hold) cx.setLineDash([4, 8]);
    cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, Math.PI * 2); cx.stroke(); cx.setLineDash([]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; cx.beginPath(); cx.moveTo(f.x + Math.cos(a) * (f.r - 8), f.y + Math.sin(a) * (f.r - 8)); cx.lineTo(f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r); cx.stroke(); }
    if (f.hold) { cx.strokeStyle = "rgba(255,255,255,0.9)"; cx.lineWidth = 3; cx.beginPath(); cx.arc(f.x, f.y, f.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); cx.stroke(); }
    cx.fillStyle = "rgba(240,244,255,0.85)"; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(f.hold ? `⏸ 凝滯 ${f.t.toFixed(1)}` : "▶ 流動", f.x, f.y - f.r + 16);
  }
  if (c?.wells) for (const w of c.wells) {   // 重力奇點：吸＝紫色往內轉的螺旋；推＝白色往外擴的環
    const R = DATA.rift.grav.range, att = w.s > 0, col = att ? "180,138,255" : "235,240,255";
    cx.strokeStyle = `rgba(${col},0.10)`; cx.lineWidth = 1; cx.beginPath(); cx.arc(w.x, w.y, R, 0, Math.PI * 2); cx.stroke();
    for (let i = 0; i < 3; i++) { const ph = ((sec * 0.6 + i / 3) % 1), rr = att ? R * 0.5 * (1 - ph) : R * 0.5 * ph; cx.strokeStyle = `rgba(${col},${0.45 * (att ? ph : 1 - ph)})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(w.x, w.y, Math.max(2, rr), 0, Math.PI * 2); cx.stroke(); }
    cx.save(); cx.translate(w.x, w.y); cx.rotate(sec * (att ? 2 : -2)); cx.strokeStyle = `rgba(${col},0.7)`; cx.lineWidth = 2;
    for (let j = 0; j < 3; j++) { cx.beginPath(); for (let s = 0; s <= 20; s++) { const a = j * 2.094 + s * 0.22, r = 4 + s * 1.6; if (s) cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else cx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } cx.stroke(); }
    cx.fillStyle = att ? "#05030a" : "#ffffff"; cx.beginPath(); cx.arc(0, 0, 7 * (1 + w.t), 0, Math.PI * 2); cx.fill(); cx.restore();
    cx.fillStyle = `rgba(${col},0.85)`; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillText(att ? "◎ 吸" : "◉ 推", w.x, w.y - 40);
  }
  if (c?.wrapY) {
    for (const y of [1, VH - 1]) { cx.strokeStyle = `rgba(223,230,255,${0.35 + 0.25 * Math.sin(sec * 3)})`; cx.lineWidth = 2; cx.setLineDash([10, 8]); cx.lineDashOffset = sec * 30; cx.beginPath(); cx.moveTo(T, y); cx.lineTo(VW - T, y); cx.stroke(); cx.setLineDash([]); }
  }
  cx.restore();
}
// 怪物、子彈之上：迴廊邊界的「另一邊」影子、時間殘影
function anomDrawOver() {
  if (G.R?.floor !== 5) return;
  const c = G.room;
  cx.save();
  if (c?.wrapY) {   // 靠近上下邊界的東西，在另一邊畫半透明影子
    cx.globalAlpha = 0.35;
    const ghost = (o, col, r) => { const near = o.y < 60 ? VH : o.y > VH - 60 ? -VH : 0; if (!near) return; cx.fillStyle = col; cx.beginPath(); cx.arc(o.x, o.y + near, r, 0, Math.PI * 2); cx.fill(); };
    for (const e of G.enemies) if (!e.dead) ghost(e, "#b48aff", e.r);
    for (const p of G.PL) if (!p.down) ghost(p, "#dfe6ff", p.r ?? 12);
    for (const b of G.bullets) ghost(b, b.own === "e" ? "#ff8aa0" : "#cfe0ff", b.r);
  }
  if (anomOn("echo") && G.riftEcho) for (const [, h] of G.riftEcho) if (h.on) {
    cx.globalAlpha = 0.28 + 0.1 * Math.sin(performance.now() / 120); cx.fillStyle = "#9ab8ff";
    cx.beginPath(); cx.arc(h.x, h.y, 13, 0, Math.PI * 2); cx.fill();
    cx.globalAlpha = 0.6; cx.strokeStyle = "#dfe6ff"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(h.x, h.y); cx.lineTo(h.x + Math.cos(h.aim) * 20, h.y + Math.sin(h.aim) * 20); cx.stroke();
  }
  cx.restore();
}
// ---------------------------------------------------------------- 12-15 主人：所有模式都要能進（連線也是）
// 房主每份快照帶 s.A（這間的法則狀態，12_net makeSnap），房客套上去只拿來畫圖＋算自己角色和子彈（不跑 anomTick 的模擬）
function anomPack(c) {
  const r = (v) => Math.round(v), A = { a: c.anom ?? [], w: c.wrapY ? 1 : 0 };
  if (c.folds) A.f = c.folds.map((f) => [r(f.a.x), r(f.a.y), r(f.b.x), r(f.b.y), f.hue, f.rot]);
  if (c.zones) A.z = c.zones.map((z) => [r(z.x), r(z.y), r(z.r), z.fast ? 1 : 0]);
  if (c.stasis) A.s = c.stasis.map((f) => [r(f.x), r(f.y), r(f.r), f.hold ? 1 : 0, Math.round(f.t * 10) / 10]);
  if (c.wells) A.g = c.wells.map((w) => [r(w.x), r(w.y), w.s]);
  if (anomOn("echo") && G.riftEcho) A.e = [...G.riftEcho.values()].filter((h) => h.on).map((h) => [r(h.x), r(h.y), Math.round(h.aim * 100) / 100]);
  const ps = G.enemies.filter((e) => e.projG && !e.dead); if (ps.length) { A.p = ps.map((e) => [e.id, e.projI]); A.r = ps[0].projG.real; }
  return A;
}
function anomUnpack(c, A) {
  if (!c) return;
  if (!A) { if (c.anom) { c.anom = null; c.wrapY = false; c.folds = c.zones = c.stasis = c.wells = null; } return; }
  if (!c.anom && G.R?.floor === 5) AN.tear = 0.55;   // 房客剛進這間：撕裂效果
  c.anom = A.a; c.wrapY = !!A.w;
  c.folds = A.f ? A.f.map(([ax, ay, bx, by, hue, rot]) => ({ a: { x: ax, y: ay }, b: { x: bx, y: by }, hue, rot, t: 0 })) : null;
  c.zones = A.z ? A.z.map(([x, y, r, fast]) => ({ x, y, r, fast: !!fast })) : null;
  c.stasis = A.s ? A.s.map(([x, y, r, hold, t]) => ({ x, y, r, hold: !!hold, t })) : null;
  c.wells = A.g ? A.g.map(([x, y, s]) => ({ x, y, s, t: 0 })) : null;
  G.riftEcho = new Map((A.e ?? []).map(([x, y, aim], i) => [i, { x, y, aim, on: true }]));
  if (A.p) { const g = { real: A.r ?? 0, members: [] }; for (const [id, pi] of A.p) { const e = G.enemies.find((q) => q.id === id); if (e) { e.projG = g; e.projI = pi; g.members.push(e); } } }
}
// 房客：自己的角色（時間區／凝滯變慢、奇點拉扯）和畫面上的子彈（時間區、凝滯、迴廊換邊）；畫面效果的計時
function anomGuestTick(dt, me) {
  const c = G.room; AN.tear = Math.max(0, AN.tear - dt); AN.warp = Math.max(0, AN.warp - dt);
  if (G.R?.floor === 5) { AN.glitchT -= dt; if (AN.glitchT <= 0) { AN.glitchT = 7 + Math.random() * 7; AN.glitch = 0.14; } AN.glitch = Math.max(0, AN.glitch - dt); }
  if (!c?.anom) return;
  for (const b of G.bullets) {
    let k = anomK(b); if (c.stasis) for (const f of c.stasis) if (f.hold && Math.hypot(b.x - f.x, b.y - f.y) < f.r) k = 0;
    if (k !== 1) { b.x -= b.vx * dt * (1 - k); b.y -= b.vy * dt * (1 - k); }   // 12_net 已經照原速推過一次：扣回去
    if (c.wrapY) { if (b.y < 0) b.y += VH; else if (b.y >= VH) b.y -= VH; }
  }
  if (me && c.wells && !me.down && !(me.rollT > 0)) { const W = DATA.rift.grav; for (const w of c.wells) { const dx = w.x - me.x, dy = w.y - me.y, d = Math.hypot(dx, dy); if (d > W.range || d < 10) continue; const k = (1 - d / W.range) * W.player * w.s * dt / d; move(me, dx * k, dy * k, "player"); } }
}
// 王「不存在之物」：四維立方體（兩層立方體的投影，緩慢在第四維旋轉）。真身＝亮白實線＋光暈，投影＝半透明、偶爾閃斷
function anomDrawProj(e) {
  const g = e.projG, real = e.projI === g.real, sec = performance.now() / 1000 + e.projI * 2.1, s = e.r * 0.95;
  const a4 = sec * 0.7, aY = sec * 0.5, aX = 0.5 + Math.sin(sec * 0.3) * 0.3, pts = [];
  for (let i = 0; i < 16; i++) {
    let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, w = i & 8 ? 1 : -1;
    [x, w] = [x * Math.cos(a4) - w * Math.sin(a4), x * Math.sin(a4) + w * Math.cos(a4)];
    [x, z] = [x * Math.cos(aY) - z * Math.sin(aY), x * Math.sin(aY) + z * Math.cos(aY)];
    [y, z] = [y * Math.cos(aX) - z * Math.sin(aX), y * Math.sin(aX) + z * Math.cos(aX)];
    const k = 1.6 / (2.6 - w); pts.push([x * k * s * 0.8, y * k * s * 0.8]);
  }
  cx.save(); cx.translate(e.x, e.y);
  // 投影持續可見，藉由晶核、眼睛和輪廓區分真身。
  const flash = !CTRL.dimFlash && e.flash > 0, inv = (e.inv ?? 0) > 0;
  cx.globalAlpha = real ? 1 : 0.42; cx.strokeStyle = flash ? "#ffffff" : real ? "#f4f6ff" : "#9a7ae0"; cx.lineWidth = real ? 2.2 : 1.5;
  if (real && G.bloomK && !G.lowFx) { cx.shadowColor = "#a18aff"; cx.shadowBlur = 12 * G.bloomK; }
  if (inv) cx.setLineDash([3, 4]);
  cx.beginPath();
  for (let i = 0; i < 16; i++) for (const b of [1, 2, 4, 8]) { const j = i ^ b; if (j > i) { cx.moveTo(pts[i][0], pts[i][1]); cx.lineTo(pts[j][0], pts[j][1]); } }
  cx.stroke(); cx.setLineDash([]); cx.shadowBlur = 0;
  cx.fillStyle = real ? "rgba(255,255,255,0.9)" : "rgba(180,138,255,0.6)"; for (const p of pts) { cx.beginPath(); cx.arc(p[0], p[1], real ? 2.2 : 1.6, 0, Math.PI * 2); cx.fill(); }
  // 菱形晶核包住月瞳，內層高光與反射皆落在整數像素。
  cx.globalAlpha = real ? 1 : .82;
  const gem = (x,y,w,h,c) => { cx.fillStyle=c; cx.fillRect(x,y,w,h); };
  for(let y=-9;y<=9;y++){
    const d = 2 * Math.floor(7 * (1 - Math.abs(y) / 10));
    gem(-d-3,y*2,2*d+6,2,"#0c0b24");
    gem(-d-1,y*2,2*d+2,2,real ? (y<0?"#ffe3a0":"#b67946") : "#7d72be");
    if(d>1) {
      gem(-d+1,y*2,d-1,2,y<0?"#8965da":"#4e448a");
      gem(0,y*2,d-1,2,y<0?"#544590":"#2c2a62");
    }
  }
  if(real){
    gem(-11,-2,22,6,"#19142a");gem(-8,-4,16,10,"#1c1431");
    gem(-9,0,18,2,"#ffe88e");gem(-6,-2,12,6,"#ffca50");
    gem(-2,-3,4,8,"#352034");gem(-4,-2,3,2,"#ffffe8");
    gem(-1,-12,2,5,"#fff7cf");gem(-3,-10,6,1,"#fff7cf");
  } else {gem(-7,0,14,2,"#c7b7ff");gem(-3,2,6,2,"#9e7ede");}
  cx.globalAlpha = 1; cx.font = "12px Cubic11, sans-serif"; cx.textAlign = "center"; cx.fillStyle = real ? "#ffffff" : "rgba(180,150,240,0.8)";
  cx.fillText(real ? "✦ 真身" : "投影", 0, -e.r - 10);
  cx.restore();
}
// 背景專用的短暫錯位，必須在實體、危險提示和 HUD 之前繪製。
function anomDrawScreen() {
  if (G.R?.floor !== 5 || !cv) return;
  const W = cv.width, H = cv.height;
  if (AN.tear > 0 || AN.glitch > 0) {
    const k = AN.tear > 0 ? AN.tear / 0.55 : 0.35, n = AN.tear > 0 ? 9 : 3;
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(AN.tear > 0 ? Math.random() * H : H * 0.2 + Math.random() * H * 0.75), h = Math.floor(4 + Math.random() * (AN.tear > 0 ? 40 : 10)), off = Math.round((Math.random() - 0.5) * (AN.tear > 0 ? 60 : 8) * k);
      try { cx.drawImage(cv, 0, y, W, h, off, y, W, h); } catch { }
      if (AN.tear > 0) { cx.fillStyle = Math.random() < 0.5 ? "rgba(223,230,255,.25)" : "rgba(120,80,220,.25)"; cx.fillRect(0, y, W, 1); }
    }
    if (AN.tear > 0) { cx.globalAlpha = 0.25 * k; cx.fillStyle = "#05030a"; cx.fillRect(0, 0, W, H); }
    cx.restore();
  }
}
export { anomArrive, anomBullet, anomDrawOver, anomDrawProj, anomDrawScreen, anomDrawUnder, anomGuestTick, anomK, anomPack, anomPost, anomShift, anomTick, anomUnpack, anomUnshift, enterRift, projDmg, projPhase, projSetup, projSync, riftAvail, riftGoTest, riftMenu, wdist };
