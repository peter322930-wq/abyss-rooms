import { CTRL, G, RH, RW, T, TAU, VH, VW, clamp, cx, dist } from './00_setup.js';
import { moonGlow } from './00a_moon.js';
import { SFX, beep } from './02_audio.js';
import { here } from './04_run.js';
import { distSq, hitCircle, hits, iceAt, los, move, solidAt } from './06a_collision.js';
import { artHit, breakCrate, burst, damageEnemy, lowHpP } from './06c_damage.js';
import { stAdd } from './09_story.js';
import { compactLive } from './13_update.js';
import { draw } from './14a_draw_world.js';
import { modFire } from './16_mods.js';
function weapon() { return DATA.weapons[G.P.weapons[G.P.wi]]; }
// 12-16 傷害統計：武器物件 → 武器 id（子彈／斬擊／雷射帶 wid，06c damageEnemy 依它分武器記傷害）
let WKEY = null;
function wkey(w) { if (!WKEY) { WKEY = new Map(); for (const k in DATA.weapons) WKEY.set(DATA.weapons[k], k); } return WKEY.get(w) || "_etc"; }
// 11-30 黏性瞄準：上一個目標還活著、看得到、距離沒超過最近敵人的 1.35 倍，就繼續打它（不會在兩隻怪之間一直換）
const aimLock = new WeakMap();
function nearestEnemy() {
  let best = null, nearest = null, visibleDist = 1e9, nearDist = 1e9;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0) continue;
    const d = dist(G.P, e);
    if (d < nearDist) { nearDist = d; nearest = e; }
    if (d < visibleDist && los(G.P, e)) { visibleDist = d; best = e; }
  }
  if (!best) return nearest;
  const k = aimLock.get(G.P);
  if (k && k !== best && !k.dead && !(k.spawn > 0) && G.enemies.includes(k) && dist(G.P, k) < visibleDist * 1.35 && los(G.P, k)) best = k;
  aimLock.set(G.P, best);
  return best;
}
function shoot(dt) {
  G.P.fireT -= dt;
  const want = !!G.P.inp.fire;
  const w = weapon();
  if (w.spinup) G.P.spin = want ? Math.min(1.5, G.P.spin + dt) : Math.max(0, G.P.spin - dt * 2);
  if (!want || G.P.fireT > 0 || G.P.rollT > 0) return;
  G.P.fireT = 1 / (w.rate * G.P.rateMul * (w.spinup ? 1 + (w.spinup - 1) * G.P.spin / 1.5 : 1) * (G.P.curseT > 0 ? 0.6 : 1) * lastK(G.P));   /* 12-07 背水一戰：殘血射速加成 */
  if (G.R?.mana && !manaPay(w)) { echoBolt(); return; }   // 12-01 藍量模式：每次攻擊扣 MP；12-05 不夠就自動改射免費的殘響彈
  const fs = G.P.char === "firex" && G.P.skillT > 0;
  // 11-30 被藤蔓纏住時：藤蔓就貼在身上，子彈從身前射出會打不到 → 改成每一發直接打在藤蔓上（任何武器都算掙扎）
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId && !q.dead); if (v) { damageEnemy(v, (w.dmg || 4) * G.P.dmgMul * (fs ? 2 : 1), false, true, { wid: wkey(w) }); burst(v.x, v.y, w.color, 5); return; } }
  if (w.jump) { startJump(G.P, w); return; }   /* 12-04 神器•反重力推進器 */
  if (w.portal) { firePortal(w); return; }   /* 12-04 神器•傳送槍 */
  if (w.bh) { fireBhole(w); return; }   /* 12-05 神器•引力干涉炮 */
  if (w.wall) { fireWall(w); return; }   /* 12-07 神器•違建槍 */
  if (w.melee) { slashAll(w); if (fs) slashAll(w); return; }
  if (w.orbit) { if (G.P.orbT > 0) { G.P.fireT = 0.2; return; } castOrbs(w, fs); return; }
  if (w.laser && G.P.orbit) { spinStart("beam", w, G.P.aim, (1 + G.P.extraShots) * (fs ? 2 : 1), 1); G.shake = Math.max(G.shake, 3); beep(1400, 0.09, "sawtooth", 0.035, -900); return; }   /* 12-07 環星儀：激光繞身掃一圈 */
  if (w.laser) { const n = (1 + G.P.extraShots) * (fs ? 2 : 1); for (let i = 0; i < n; i++) fireLaser(w, G.P.aim + (i - (n - 1) / 2) * 0.07); G.shake = Math.max(G.shake, 3); return; }
  if (w.shuriken) { throwShuriken(w, (1 + G.P.extraShots) * (fs ? 2 : 1)); return; }
  const n = (w.count + G.P.extraShots + ((G.P.enMulti ?? 0) > 0 && Math.random() < G.P.enMulti ? 1 : 0)) * (fs ? 2 : 1), baseA = G.P.aim;   // 12-13 附魔「多重射擊」：機率多 1 發
  let six = null; if (w.six) { G.P.sixN = ((G.P.sixN || 0) + 1) % w.six.n; if (G.P.sixN === 0) six = w.six; }   /* 12-07 六響左輪：每 n 發的最後一發是爆炸大子彈 */
  for (let i = 0; i < n; i++) {
    let a = baseA;
    if (w.fan) a += (i - (n - 1) / 2) * w.fan; else if (n > 1) a += (i - (n - 1) / 2) * (w.spread > 0.2 ? w.spread / n : 0.12);
    a += (Math.random() - 0.5) * w.spread;
    const crit = (!!G.R?.allCrit || Math.random() < G.P.crit), buff = pBuff();
    const nb = { x: G.P.x + Math.cos(baseA) * 18, y: G.P.y + Math.sin(baseA) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size * G.P.sizeMul * (six ? six.size : 1), dmg: w.dmg * G.P.dmgMul * buff * (crit ? (G.P.critMul ?? 2) : 1) * (six ? six.dmg : 1), crit,
      own: "p", life: w.range / w.speed, pierce: (w.pierce ?? 0) + G.P.pierce, bounce: G.P.bounce + (w.bounceW ?? 0), chain: w.chain ?? 0, ignite: !!w.ignite, chill: w.chill ?? 0, homing: (w.homing ?? 0) + G.P.homing, blast: ((w.blast ?? 0) + (six ? six.blast : 0)) * areaK(), color: six ? "#ff7a3a" : w.color, hit: new Set(), pp: G.P, wid: wkey(w) };
    if (G.P.orbit) orbify(nb, w, i, n);   /* 12-07 環星儀 */
    G.bullets.push(nb);
  }
  for (let i = 0; i < 3; i++) G.parts.push({ x: G.P.x + Math.cos(baseA) * 20, y: G.P.y + Math.sin(baseA) * 20, vx: Math.cos(baseA + (Math.random() - 0.5)) * 120, vy: Math.sin(baseA + (Math.random() - 0.5)) * 120, life: 0.12, c: w.color, s: 3 });
  if (six) { G.texts.push({ x: G.P.x, y: G.P.y - 34, t: "第六發！", c: "#ff9a5a", life: 0.5 }); beep(180, 0.12, "square", 0.05, -90); G.shake = Math.max(G.shake, 4); }
  if (G.R.modRun && G.P === G.ME) modFire("fire", { who: "player" });   /* 12-04 積木模組「每開 N 槍」 */
  SFX.shoot(); if (CTRL.feel) G.P.recoil = DATA.feel.shoot.recoil; if (CTRL.feel && G.P === G.ME) G.shake = Math.max(G.shake, DATA.feel.shoot.shake);   /* 12-03 打擊感：開槍後座力 */
}
// 12-07 遺物「環星儀」（主人設計）：射出的子彈不往前飛，改成繞著玩家轉圈。b.orb＝{ a 目前角度, r 目前半徑, R 目標半徑, w 轉速（弧度／秒）, lap 這一圈轉了多少 }
// 一次射好幾發（霰彈、三向、分光稜鏡）就平均排成一圈；撞牆照樣消失（有回彈彈簧就反過來轉）；有穿透的每轉滿一圈可以再打同一隻；
// 尋蹤之眼＝半徑會自動貼向附近的敵人。神器（傳送槍、黑洞、推進器）不受影響。數值在 DATA.orbit。
function orbify(b, w, i = 0, n = 1) {
  const O = DATA.orbit, P = G.P, a = P.aim + (n > 1 ? i * TAU / n : 0);
  const R = clamp((w.range || 700) * O.rK, O.rMin, O.rMax) * (1 + (Math.random() - 0.5) * Math.min(0.5, w.spread || 0) * 0.8);
  b.x = P.x + Math.cos(a) * 18; b.y = P.y + Math.sin(a) * 18;
  b.orb = { a, r: 18, R, w: clamp((w.speed || 400) / R, O.wMin, O.wMax), lap: 0 };
  b.life *= O.life + O.lifePer * P.orbit;
  return b;
}
function orbStep(b, dt) {
  if (b.orb.eid != null) { ghostOrbStep(b, dt); return; }   // 12-09 幽幽之王的環星儀子彈：繞著它轉
  const o = b.orb, p = b.pp ?? G.ME, d = Math.max(dt, 1e-3);
  o.a += o.w * dt; o.lap += Math.abs(o.w) * dt; if (o.lap >= TAU) { o.lap -= TAU; b.hit.clear(); }
  let R = o.R, v = 400;
  if (b.homing) { let best = null, bd = 1e9; for (const e of G.enemies) { if (e.dead || e.spawn > 0 || b.hit.has(e)) continue; const de = dist(p, e); if (de > o.R * 2.2 + e.r) continue; const q = Math.abs(de - o.r); if (q < bd) { bd = q; best = de; } } if (best !== null) { R = clamp(best, 30, o.R * 2.2); v = 60 + 50 * b.homing; } }
  o.r += clamp(R - o.r, -v * dt, v * dt);
  b.vx = (p.x + Math.cos(o.a) * o.r - b.x) / d; b.vy = (p.y + Math.sin(o.a) * o.r - b.y) / d;
}
// 12-09 幽幽之王吸收了環星儀：它的子彈繞著它轉（它走到哪跟到哪）；它不在了就照原本的方向直直飛出去。吸了尋蹤之眼＝半徑會貼向最近的玩家
function ghostOrbStep(b, dt) {
  const o = b.orb, c = G.enemies.find((q) => q.id === o.eid && !q.dead), d = Math.max(dt, 1e-3);
  if (!c) { const a = o.a + Math.sign(o.w || 1) * Math.PI / 2; b.vx = Math.cos(a) * o.v; b.vy = Math.sin(a) * o.v; b.orb = null; return; }
  o.a += o.w * dt;
  let R = o.R, v = o.v;
  if (b.homing) { let best = null; for (const q of G.PL) { if (q.down || !here(q)) continue; const dq = dist(c, q); if (best === null || dq < best) best = dq; } if (best !== null) { R = clamp(best, 30, o.R * 2.2); v = 60 + 50 * b.homing; } }
  o.r += clamp(R - o.r, -v * dt, v * dt);
  b.vx = (c.x + Math.cos(o.a) * o.r - b.x) / d; b.vy = (c.y + Math.sin(o.a) * o.r - b.y) / d;
}
// 12-07 環星儀＋近戰／激光：攻擊不是只打前面，而是繞著玩家轉一整圈（DATA.orbit.spin 秒）。
// 近戰每一小段都用 slash() 掃過去（所以照樣斬子彈、反彈子彈、打箱子）；每把刀自己記打過誰，同一刀轉一圈每隻怪只中一次。
function spinStart(kind, w, aim, n, mul) {
  const P = G.P, L = P.spins || (P.spins = []);
  L.push({ kind, wid: P.weapons[P.wi], a0: aim, t: 0, dir: kind === "melee" ? ((P.swingN & 1) ? 1 : -1) : 1, n, mul, hits: Array.from({ length: n }, () => new Set()), cut: 0 });
  if (L.length > 6) L.shift();
}
function tickSpins(p, dt) {   // global P === p here (called from updatePlayer)
  const L = p.spins; if (!L?.length) return; const dur = DATA.orbit.spin;
  for (const s of L) {
    const w = DATA.weapons[s.wid], t0 = s.t; s.t = Math.min(dur, s.t + dt);
    if (!w) { s.t = dur; continue; }
    const da = TAU * (s.t - t0) / dur, steps = Math.max(1, Math.ceil(da / 0.5));
    for (let k = 1; k <= steps; k++) {
      const a = s.a0 + s.dir * TAU * (t0 + (s.t - t0) * k / steps) / dur;
      for (let i = 0; i < s.n; i++) { if (s.kind === "melee") s.cut += slash(w, a + i * TAU / s.n, s.hits[i], s.mul, 0.9); else beamSweep(w, a + i * TAU / s.n, da / steps, s.hits[i], k === steps); }
    }
    if (s.t >= dur && s.cut) G.texts.push({ x: p.x, y: p.y - 26, t: p.reflectCut || p.bounce > 0 ? `反彈 ${s.cut} 發` : `斬斷 ${s.cut} 發`, c: "#7affff", life: 0.6 });
  }
  p.spins = L.filter((s) => s.t < dur);
}
// 激光繞身掃：這一小段掃過的扇形（角度 a 往回 da）裡的敵人各中一次；牆會擋（有貫穿之針就不擋，Boss 房掩體照擋）
function beamPathOpen(p, e, d) {
  for (let step = 8; step < d; step += 8) {
    const tx = Math.floor((p.x + (e.x - p.x) * step / d) / T);
    const ty = Math.floor((p.y + (e.y - p.y) * step / d) / T);
    if (p.pierce > 0 ? G.room.grid[ty]?.[tx] === 6 : solidAt(tx, ty, "bullet")) return false;
  }
  return true;
}
function beamSweep(w, a, da, hit, draw) {
  const P = G.P, len = DATA.orbit.beamLen * areaK(), width = w.width * (P.beamMul ?? 1) * (P.sizeMul || 1), c = Math.cos(a), s = Math.sin(a);
  for (const e of [...G.enemies]) {
    if (e.dead || e.spawn > 0 || hit.has(e)) continue; const d = dist(P, e); if (d > len + e.r) continue;
    let q = Math.atan2(e.y - P.y, e.x - P.x) - (a - da / 2); q = Math.atan2(Math.sin(q), Math.cos(q));
    if (Math.abs(q) > da / 2 + (e.r + width / 2) / Math.max(d, 1)) continue;
    // 穿透仍受王房掩體阻擋。掃到的目標和畫出的光束共用相同的擋牆條件。
    if (!beamPathOpen(P, e, d)) continue;
    hit.add(e); const pd = pDmgBase(w); damageEnemy(e, +pd[0] * (P.beamDmg ?? 1), !!pd[1], true, { ignite: false, wid: wkey(w) });
  }
  if (!draw) return;
  let L = 0; while (L < len) {
    const tx = Math.floor((P.x + c * (L + 8)) / T), ty = Math.floor((P.y + s * (L + 8)) / T);
    if (solidAt(tx, ty, "bullet") && !(P.pierce > 0 && G.room.grid[ty]?.[tx] !== 6)) { if (G.room.grid[ty]?.[tx] === 2) { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - w.dmg * P.dmgMul; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); } break; }
    L += 8;
  }
  G.lines.push({ x0: Math.round(P.x + c * 14), y0: Math.round(P.y + s * 14), x1: Math.round(P.x + c * Math.max(14, L)), y1: Math.round(P.y + s * Math.max(14, L)), life: 0.14, c: w.color, w: Math.round(width) });
}
// 12-04 神器•傳送槍：一次只射一發（不吃分裂、穿透、反彈），子彈停下來的地方開傳送門（最多兩個，舊的消失）；怪物走進一個門就被送到另一個（每隻 1.2 秒冷卻、不受傷；Boss 不會被送）
function firePortal(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, portal: true });
  SFX.shoot();
}
function makePortal(x, y, pp) {
  const L = G.portals || (G.portals = []);
  x = clamp(x, T + 16, VW - T - 16); y = clamp(y, T + 16, VH - T - 16);
  L.push({ x, y, t: 0, pp }); if (L.length > 2) L.shift();
  burst(x, y, L.length === 2 ? "#ffa040" : "#7a9aff", 18);
}
function portalTick(dt) {
  const L = G.portals; if (!L?.length) return; for (const p of L) p.t += dt; if (L.length < 2) return;
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0 || e.boss) continue; e.ptCd = (e.ptCd ?? 0) - dt; if (e.ptCd > 0) continue;
    for (let i = 0; i < 2; i++) { const a = L[i], b = L[1 - i]; if (Math.hypot(e.x - a.x, e.y - a.y) < 18 + (e.r ?? 12) * 0.6) { e.x = b.x; e.y = b.y; e.ptCd = 1.2; artHit(e, a.pp ?? b.pp); burst(a.x, a.y, "#7a9aff", 10); burst(b.x, b.y, "#ffa040", 10); G.texts.push({ x: b.x, y: b.y - (e.r ?? 12) - 12, t: "送啦", c: "#d8c8ff", life: 0.9 }); break; } }
  }
  // 12-05 主人：玩家和隊友也能走傳送門。傳過去之後要先走出那個門的範圍才能再傳（不然站著會來回彈）；在空中（推進器）不傳
  for (const p of G.PL) {
    if (p.down || p.jumpT > 0 || !here(p)) continue; const R = 18 + (p.r ?? 12) * 0.6;
    const inIdx = L.findIndex((q) => Math.hypot(p.x - q.x, p.y - q.y) < R);
    if (inIdx < 0) { p.ptLock = false; continue; }
    if (p.ptLock) continue;
    const a = L[inIdx], b = L[1 - inIdx], pr = p.r ?? 12; let to = [b.x, b.y];
    if (hits(b.x, b.y, pr, "player")) { to = null; for (let s = 6; s <= 40 && !to; s += 6) for (let k = 0; k < 8; k++) { const x = b.x + Math.cos(k * Math.PI / 4) * s, y = b.y + Math.sin(k * Math.PI / 4) * s; if (!hits(x, y, pr, "player")) { to = [x, y]; break; } } }   // 門開在牆邊：找旁邊的空地，不會卡進牆
    if (!to) continue;
    p.x = to[0]; p.y = to[1]; p.ptLock = true;
    burst(a.x, a.y, "#7a9aff", 12); burst(b.x, b.y, "#ffa040", 12); beep(880, 0.08, "sine", 0.05, 1400);
    G.texts.push({ x: b.x, y: b.y - (p.r ?? 12) - 14, t: "咻～", c: "#d8c8ff", life: 0.8 });
  }
}
// 12-05 神器•引力干涉炮（主人設計）：黑洞彈打到敵人或牆（或飛到盡頭）就開一個黑洞，場上最多一個（開新的舊的會散掉）。
// 黑洞把附近的怪物和怪物子彈吸進去：子彈吸到中心就消失，怪物被吸住後在裡面轉圈（不能動、不能攻擊、沒有接觸傷害），
// 黑洞頭上紅色小字「轉轉回收中！」。不造成傷害、Boss 不受影響；黑洞消失時把怪物放出來。
function fireBhole(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, bhole: true });
  SFX.shoot(); beep(140, 0.18, "sawtooth", 0.04, -60);
}
// 12-07 神器•違建槍（主人選的）：子彈停下來的那一格蓋一面臨時的牆（放在 G.temps，kind "pwall"，連線跟著暫時地板同步）。
// 牆擋怪物、擋敵人子彈、也擋自己的子彈；敵人子彈每打一下扣 1 hp，hp 歸零或時間到就塌。場上最多 wall.max 面（再蓋就拆最舊的）；
// 打在自己蓋的牆上＝補強（時間和耐久回滿）。不造成傷害；蓋在怪物身上時把怪推到旁邊（13_update.js 預警結束那一刻）。
function fireWall(w) {
  const a = G.P.aim; G.bullets.push({ x: G.P.x + Math.cos(a) * 18, y: G.P.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.size, dmg: 0, crit: false, own: "p", life: w.range / w.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: w.color, hit: new Set(), pp: G.P, wall: true });
  SFX.shoot(); beep(240, 0.08, "square", 0.04, -60);
}
function wallFall(t, why) { t.life = 0; t.warn = 0; t.gone = true; const x = t.tx * T + 20, y = t.ty * T + 20; burst(x, y, "#e88464", 12); burst(x, y, "#c8c0b0", 6); if (why) G.texts.push({ x, y: y - 26, t: why, c: "#ffcf6a", life: 0.8 }); }
function makeWall(x, y) {
  const W = DATA.weapons.wallgun.wall, tx = Math.floor(x / T), ty = Math.floor(y / T), gx = tx * T + 20, gy = ty * T + 20;
  const old = G.temps.find((t) => t.kind === "pwall" && t.tx === tx && t.ty === ty && !t.gone && t.life > 0);
  if (old) { old.life = W.life; old.hp = old.hp0; burst(gx, gy, "#ffcf6a", 6); G.texts.push({ x: gx, y: gy - 26, t: "補強", c: "#ffcf6a", life: 0.6 }); beep(200, 0.06, "square", 0.03, 40); return; }   /* 打在自己蓋的牆上＝補強回全新（12-07 實測：原本是拆掉，按住連射會蓋了又拆一直閃） */
  const v = G.room.grid[ty]?.[tx];
  if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2 || v === undefined || v === 1 || v === 2 || v === 3 || v === 6 || G.temps.some((t) => t.kind === "icewall" && t.tx === tx && t.ty === ty && t.life > 0)) { G.texts.push({ x: gx, y: gy - 20, t: "這裡不能蓋", c: "#aaa", life: 0.7 }); return; }
  const mine = G.temps.filter((t) => t.kind === "pwall" && !t.gone); while (mine.length >= W.max) wallFall(mine.shift(), "");
  G.temps = G.temps.filter((t) => !(t.tx === tx && t.ty === ty)); G.temps.push({ tx, ty, kind: "pwall", warn: W.warn, life: W.life, hp: W.hp, hp0: W.hp });
  burst(gx, gy, "#e88464", 14); G.texts.push({ x: gx, y: gy - 26, t: DATA.weapons.wallgun.note, c: "#ff5a4a", life: 1.1 }); beep(120, 0.12, "square", 0.05, -30);
}
function bhRelease(h) { for (const e of G.enemies) if (e.bh === h) { e.bh = null; e.kbT = 0; burst(e.x, e.y, "#b070ff", 6); } }
function makeBhole(x, y, pp) {
  const B = DATA.weapons.gravcannon.bh; x = clamp(x, T + 16, VW - T - 16); y = clamp(y, T + 16, VH - T - 16);
  const L = G.bholes || (G.bholes = []); while (L.length) bhRelease(L.shift());
  L.push({ x, y, t: 0, life: B.life, txtT: 0, pp }); burst(x, y, "#7a3aff", 22); G.shake = Math.max(G.shake, 4); beep(90, 0.35, "sine", 0.06, -40);
}
function bholeTick(dt) {
  const L = G.bholes; if (!L?.length) return; const B = DATA.weapons.gravcannon.bh;
  for (let i = L.length - 1; i >= 0; i--) {
    const h = L[i]; h.t += dt; h.life -= dt;
    if (h.life <= 0) { bhRelease(h); burst(h.x, h.y, "#c8a0ff", 26); L.splice(i, 1); continue; }
    let held = 0;
    for (const e of G.enemies) {
      if (e.dead || e.spawn > 0 || e.boss) continue;
      if (e.bh === h) {   // 在黑洞裡轉圈：半徑慢慢縮到 B.orbit，轉速越轉越快
        held++; e.bhA = (e.bhA ?? 0) + dt * (4 + Math.min(4, h.t)); e.bhR = Math.max(B.orbit, (e.bhR ?? B.orbit) - 60 * dt);
        e.x = h.x + Math.cos(e.bhA) * e.bhR; e.y = h.y + Math.sin(e.bhA) * e.bhR * 0.75; continue;
      }
      if (e.bh) continue;
      const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy);
      if (d < B.catch + (e.r ?? 12) * 0.5) { e.bh = h; e.bhA = Math.atan2(-dy, -dx); e.bhR = d; e.kbT = 0; artHit(e, h.pp); burst(e.x, e.y, "#b070ff", 8); continue; }
      if (d < B.pull) { const k = (1 - d / B.pull) * 0.7 + 0.3, s = B.force * k * dt / (d || 1); move(e, dx * s, dy * s, e.d.ghost ? "ghost" : "walk"); }
    }
    for (const b of G.bullets) {   // 怪物的子彈：往黑洞彎過去，到中心就被吞掉
      if (b.own !== "e" || b.life <= 0) continue; const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
      if (d < B.eat) { b.life = 0; if (Math.random() < 0.4) G.parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.25, c: "#d8b8ff", s: 2 }); continue; }
      // 12-06 主人：吸子彈範圍大三倍（bulletR）、吸力更強：直接把子彈的方向往黑洞轉（越近轉越快），不會繞圈逃掉
      if (d < B.bulletR) { const k = 0.35 + 0.65 * (1 - d / B.bulletR), va = Math.atan2(b.vy, b.vx), ta = Math.atan2(dy, dx), sp = Math.hypot(b.vx, b.vy) || 1; let da = ta - va; da = Math.atan2(Math.sin(da), Math.cos(da)); const turn = Math.sign(da) * Math.min(Math.abs(da), B.bulletTurn * k * dt), na = va + turn; b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; b.life = Math.max(b.life, d / sp + 0.2); }
    }
    if (Math.random() < 0.5) { const a = Math.random() * TAU, r = B.pull * (0.6 + Math.random() * 0.4); G.parts.push({ x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.6, vy: -Math.sin(a) * r * 1.6, life: 0.55, c: Math.random() < 0.5 ? "#9a6aff" : "#3a1a6a", s: 2 }); }
    h.txtT -= dt; if (held && h.txtT <= 0) { h.txtT = 0.9; G.texts.push({ x: h.x, y: h.y - 40, t: "轉轉回收中！", c: "#ff4a4a", life: 0.85 }); }
  }
}
function drawBholes() {
  const L = G.bholes; if (!L?.length) return; const B = DATA.weapons.gravcannon.bh;
  for (const h of L) {
    const grow = Math.min(1, h.t * 4), fade = Math.min(1, Math.max(0, h.life) * 2.5), R = 26 * grow * (0.4 + 0.6 * fade), spin = h.t * 5;
    cx.save(); cx.translate(h.x, h.y);
    if (G.bloomK) moonGlow(0, 0, B.pull * .55 * grow, "100,44,190", .46);
    if (B.bulletR) { cx.globalAlpha = 0.22 * fade * grow; cx.strokeStyle = "#b080ff"; cx.lineWidth = 2; cx.setLineDash([6, 8]); cx.lineDashOffset = -h.t * 30; cx.beginPath(); cx.arc(0, 0, B.bulletR * grow, 0, TAU); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; }   // 12-06 吸子彈範圍的虛線圈
    for (let k = 0; k < 3; k++) {   // 吸積盤：三條旋轉的弧，像素風一格一格畫
      cx.strokeStyle = k === 0 ? "#c890ff" : k === 1 ? "#8a4aff" : "#ff7ad8"; cx.lineWidth = 3 - k * 0.6; cx.globalAlpha = 0.9 * fade;
      const rr = R * (1.25 + k * 0.32); cx.beginPath(); cx.ellipse(0, 0, rr, rr * 0.62, 0, spin * (1 + k * 0.35) + k * 2.1, spin * (1 + k * 0.35) + k * 2.1 + Math.PI * 1.1); cx.stroke();
    }
    cx.globalAlpha = 1; cx.fillStyle = "#05010c"; cx.beginPath(); cx.arc(0, 0, R * 0.78, 0, TAU); cx.fill();   // 事件視界
    cx.strokeStyle = "rgba(230,200,255,0.85)"; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(0, 0, R * 0.8, spin * 2, spin * 2 + Math.PI * 1.4); cx.stroke();
    cx.restore();
  }
}
// 12-04 神器•反重力推進器：往移動方向（沒在移動就往瞄準方向）跳 210 像素，找得到空地才落；0.55 秒在空中、不會被打、穿過牆和怪
function startJump(P, w) {
  const m = Math.hypot(P.inp.mx || 0, P.inp.my || 0), a = m > 0.2 ? Math.atan2(P.inp.my, P.inp.mx) : P.aim, r = P.r ?? 12;
  let to = null;
  for (let s = w.jump; s >= 0; s -= 10) { const x = clamp(P.x + Math.cos(a) * s, T + r + 2, VW - T - r - 2), y = clamp(P.y + Math.sin(a) * s, T + r + 2, VH - T - r - 2); if (!hits(x, y, r, "player")) { to = [x, y]; break; } }
  if (!to) to = [P.x, P.y];
  const jd = w.jumpDur ?? 0.55;   /* 12-07 主人：跳得不夠高也不夠遠 → 距離 210→400、高度 60→120、滯空 0.55→0.7 秒（數值在 data.js jetpack） */
  Object.assign(P, { jumpT: jd, jumpDur: jd, jx0: P.x, jy0: P.y, jx1: to[0], jy1: to[1] });
  burst(P.x, P.y + 10, "#5ad8ff", 14); SFX.shoot();
}
function jumpTick(P, dt) {
  P.jumpT -= dt; const k = 1 - Math.max(0, P.jumpT) / (P.jumpDur || 0.55);
  P.x = P.jx0 + (P.jx1 - P.jx0) * k; P.y = P.jy0 + (P.jy1 - P.jy0) * k;
  if (Math.random() < 0.7) G.parts.push({ x: P.x + (Math.random() - 0.5) * 8, y: P.y + 8, vx: 0, vy: 50, life: 0.3, c: Math.random() < 0.5 ? "#5ad8ff" : "#ffd25a", s: 3 });
  if (P.jumpT <= 0) { P.jumpT = 0; P.x = P.jx1; P.y = P.jy1; burst(P.x, P.y + 10, "#9adfff", 18); G.shake = Math.max(G.shake, 6); for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - P.x, e.y - P.y) < (DATA.weapons.jetpack.landR ?? 64) + (e.r ?? 12)) artHit(e, P); G.texts.push({ x: P.x, y: P.y - 34, t: "牛頓起床", c: "#9adfff", life: 1.2 }); }
}
function jumpH(P) { return P?.jumpT > 0 ? Math.sin(Math.PI * (1 - P.jumpT / (P.jumpDur || 0.55))) * (DATA.weapons.jetpack.jumpH ?? 60) : 0; }
function drawPortals() {
  const L = G.portals; if (!L?.length) return; const now = performance.now() / 1000;
  L.forEach((p, i) => { const c = i === 0 && L.length === 2 ? "#7a9aff" : L.length === 2 ? "#ffa040" : "#9a8aff", g = Math.min(1, p.t * 4);
    cx.save(); cx.translate(p.x, p.y); cx.scale(g, g); cx.globalAlpha = 0.25; cx.fillStyle = c; cx.beginPath(); cx.ellipse(0, 0, 20, 26, 0, 0, TAU); cx.fill(); cx.globalAlpha = 1;
    cx.strokeStyle = c; cx.lineWidth = 3; cx.shadowColor = c; cx.shadowBlur = G.bloomK ? G.bloomK * 12 : 0; cx.beginPath(); cx.ellipse(0, 0, 18, 24, 0, 0, TAU); cx.stroke();
    cx.lineWidth = 2; cx.strokeStyle = "#ffffff"; cx.beginPath(); cx.ellipse(0, 0, 18, 24, 0, now * 3 + i, now * 3 + i + 1.2); cx.stroke(); cx.restore(); });
}
// 11-29 光劍: arc slash in front of the player; hits every enemy in the arc once and cuts enemy bullets
// 11-30 owner: every relic works on every weapon and keeps stacking (endless). Shared helpers:
// 12-01 藍量模式：這次攻擊要幾點 MP（連射武器每 3 發扣 1、激光 2、光球／手裡劍 3）；節能核心 15% 不扣
function manaCost(w) { const C = DATA.mana.cost; return w.laser ? C.laser : w.orbit || w.shuriken ? C.cast : !w.melee && w.rate >= DATA.mana.rapidRate ? C.rapid : C.normal; }
function manaPay(w) {
  const c = manaCost(w);
  if ((G.P.mp ?? 0) + 1e-9 < c) return false;   // 12-05 主人：沒 MP 不再用血透支（新手最容易被搞死），改射殘響彈（echoBolt）＋站著冥想回藍
  if (false) {   // 舊的血透支（保留程式碼，不再使用）
    const B = DATA.mana.blood;
    if (G.P.hp > B.minHp) {
      G.P.bloodMp = (G.P.bloodMp ?? 0) + c;
      if (G.P.bloodMp + 1e-9 >= B.mpPerHp) { G.P.bloodMp -= B.mpPerHp; G.P.hp = Math.max(B.minHp, G.P.hp - 1); G.texts.push({ x: G.P.x, y: G.P.y - 34, t: "🩸 透支 -1❤", c: "#ff6a8a", life: 0.9 }); burst(G.P.x, G.P.y, "#c02040", 8); beep(110, 0.05, "sawtooth", 0.03); }
      if (!G.P.noMpT || performance.now() - G.P.noMpT > 2500) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 50, t: `🩸 沒 MP，正在用血透支（每 ${B.mpPerHp} MP 扣 1 血）`, c: "#ff9ab0", life: 1.3 }); }
      return true;
    }
    G.P.fireT = 0.3; if (!G.P.noMpT || performance.now() - G.P.noMpT > 1200) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: "💧 沒 MP、血也不夠透支！用身體撞怪（撞中回 MP）", c: "#7ab8ff", life: 1.1 }); beep(140, 0.06, "square", 0.03); } return false; }
  if (!(G.P.thrift > 0 && Math.random() < G.P.thrift)) G.P.mp = Math.max(0, G.P.mp - c);
  return true;
}
// 12-05 藍量模式：沒 MP 時的免費殘響彈（傷害約手槍的 45%、射速慢），保證任何時候都打得出去
function echoBolt() {
  const E = DATA.mana.echo, a = G.P.aim;
  G.P.fireT = Math.max(G.P.fireT, 1 / E.rate);
  const eb = { x: G.P.x + Math.cos(a) * 16, y: G.P.y + Math.sin(a) * 16, vx: Math.cos(a) * E.speed, vy: Math.sin(a) * E.speed, r: 5, dmg: E.dmg * G.P.dmgMul, crit: false, own: "p", life: E.range / E.speed, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0.5, blast: 0, color: "#7ab8ff", hit: new Set(), pp: G.P };
  if (G.P.orbit) orbify(eb, { range: E.range, speed: E.speed, spread: 0 });   /* 12-07 環星儀：殘響彈也繞著轉 */
  G.bullets.push(eb);
  if (!G.P.noMpT || performance.now() - G.P.noMpT > 3000) { G.P.noMpT = performance.now(); G.texts.push({ x: G.P.x, y: G.P.y - 34, t: "💧 沒 MP：改射殘響彈　站著不動可以冥想回藍", c: "#7ab8ff", life: 1.4 }); }
}
// 12-07 遺物「背水一戰」：lastK＝殘血時的射速倍率（殘血的判定在 06c_damage.js lowHpP）
function lastK(p) { return p.laststand > 0 && lowHpP(p) ? 1 + DATA.amp.laststand.rate * p.laststand : 1; }
function pBuff() { return (G.P.buffT > 0 ? 1 + 0.5 * Math.max(1, +G.P.rollBuff || 0) : 1) * (G.P.char === "walker" && G.P.skillT > 0 ? 1.1 : 1); }
function areaK() { return 1 + 0.5 * ((G.P.sizeMul || 1) - 1); }   // gentler growth for explosions / zap reach / orbit ring (巨彈模組 adds 0.5 to sizeMul each)
function meleeR(w, p = G.P) { return w.melee * (p.sizeMul || 1) * (p.meleeMul ?? 1); }
function meleeArc(w, p = G.P) { return Math.min(TAU, w.arc * (1 + 0.15 * ((p.sizeMul || 1) - 1))); }
// turn angle a toward the nearest live enemy within reach if it is inside maxTurn radians (尋蹤之眼 for laser / melee)
function seekAim(a, reach, maxTurn) {
  let best = null, bd = 1e9;
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const d = dist(G.P, e); if (d > reach + e.r) continue; let da = Math.atan2(e.y - G.P.y, e.x - G.P.x) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) <= maxTurn && d < bd) { bd = d; best = da; } }
  return best === null ? a : a + best;
}
// 光劍: 分光稜鏡 adds more blades spread round the player (front, back, ...); once the circle is full the rest becomes damage
function slashAll(w) {
  const A = meleeArc(w), fit = Math.max(1, Math.floor(TAU / A + 1e-6)), want = 1 + G.P.extraShots, n = Math.min(want, fit);
  const mul = (1 + 0.2 * (want - n)) * (1 + 0.15 * G.P.pierce), hit = new Set();
  let aim = G.P.aim; if (G.P.homing > 0) aim = seekAim(aim, meleeR(w) * 1.4, Math.min(Math.PI, 0.35 * G.P.homing));
  if (G.P.orbit) { G.P.swingN = (G.P.swingN || 0) + 1; G.P.swingAt = performance.now(); spinStart("melee", w, aim, n, mul); beep(820, 0.09, "sawtooth", 0.03, -300); return; }   /* 12-07 環星儀：迴旋斬（實際的斬擊在 tickSpins 一小段一小段掃） */
  let cut = 0; for (let i = 0; i < n; i++) cut += slash(w, aim + i * TAU / n, hit, mul);
  G.P.swingN = (G.P.swingN || 0) + 1; G.P.swingAt = performance.now();   // 11-29 swing animation (render only; guests see it via snapshot sn)
  const refl = G.P.reflectCut || G.P.bounce > 0;
  if (cut) G.texts.push({ x: G.P.x, y: G.P.y - 26, t: refl ? `反彈 ${cut} 發` : `斬斷 ${cut} 發`, c: "#7affff", life: 0.6 });
  beep(820, 0.06, "sawtooth", 0.03, -500);
}
function slash(w, aim, hit, mul, spinArc = 0) {   /* spinArc＞0＝環星儀的迴旋斬：這一小段只掃這麼寬，粒子也少放 */
  const crit = (!!G.R?.allCrit || Math.random() < G.P.crit), dmg = w.dmg * G.P.dmgMul * (G.P.sharp ?? 1) * pBuff() * mul * (crit ? (G.P.critMul ?? 2) : 1), R2 = meleeR(w), A = spinArc ? Math.min(meleeArc(w), spinArc) : meleeArc(w), pStep = spinArc ? 5 : 1;
  const inArc = (x, y, r = 0) => { const d = Math.hypot(x - G.P.x, y - G.P.y); if (d > R2 + r) return false; let da = Math.atan2(y - G.P.y, x - G.P.x) - aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= A / 2 + (r / Math.max(d, 1)); };
  for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && !hit.has(e) && inArc(e.x, e.y, e.r)) { hit.add(e); if (w.kb) { knockEnemy(e, w.kb); artHit(e, G.P); } else damageEnemy(e, dmg, crit, true, { ignite: false, wid: wkey(w) }); }
  // 11-29 owner: bullet-cut reach was too short - separate, larger reach + wider arc, counts bullet radius
  const CR = (w.cutR ?? w.melee * 1.7) * (G.P.sizeMul || 1) * (G.P.meleeMul ?? 1), CA = Math.min(Math.PI, A / 2 + (w.cutArc ?? 0.35));
  const inCut = (b) => { const d = Math.hypot(b.x - G.P.x, b.y - G.P.y), r = b.r || 6; if (d > CR + r) return false; let da = Math.atan2(b.y - G.P.y, b.x - G.P.x) - aim; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= CA + r / Math.max(d, 1); };
  // 鏡面劍刃 or 回彈彈簧: cut bullets fly back the way you swing, as yours (each extra copy of either makes them hit harder)
  const refl = (+G.P.reflectCut || 0) + Math.floor(G.P.bounce / 2);
  let cut = 0; for (const b of G.bullets) if (b.own === "e" && b.life > 0 && inCut(b)) {
    cut++; G.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 });
    if (refl > 0) {
      const sp = Math.max(260, Math.hypot(b.vx, b.vy) * 1.3), a = aim + (Math.random() - 0.5) * 0.25;
      Object.assign(b, { own: "p", orb: null, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, dmg: Math.max(w.dmg * G.P.dmgMul * 0.6, (b.dmg ?? 1) * 6) * (1 + 0.5 * (refl - 1)), crit: false, pierce: G.P.pierce, bounce: G.P.bounce, chain: 0, ignite: false, chill: 0, homing: 0.8 + G.P.homing, blast: 0, color: "#bff8ff", hit: new Set(), pp: G.P, slow: false, curse: 0, wid: wkey(w) });
    } else b.life = 0;
  }
  for (let ty = Math.floor((G.P.y - R2) / T); ty <= Math.floor((G.P.y + R2) / T); ty++) for (let tx = Math.floor((G.P.x - R2) / T); tx <= Math.floor((G.P.x + R2) / T); tx++) if (G.room.grid[ty]?.[tx] === 2 && inArc(tx * T + 20, ty * T + 20)) breakCrate(tx, ty);
  for (let i = 0; i <= 10; i += pStep) { const a = aim - CA + CA * 2 * i / 10; G.parts.push({ x: G.P.x + Math.cos(a) * CR * 0.9, y: G.P.y + Math.sin(a) * CR * 0.9, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.14, c: w.color, s: 3 }); }   // outer ring = bullet-cut reach
  for (let i = 0; i <= 10; i += pStep) { const a = aim - A / 2 + A * i / 10; G.parts.push({ x: G.P.x + Math.cos(a) * R2 * 0.85, y: G.P.y + Math.sin(a) * R2 * 0.85, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.18, c: w.color, s: 5 }); }
  return cut;
}
// 12-02 神器•掃帚：把敵人往遠離玩家的方向擊飛（不扣血）；Boss 只推一點點；正在纏住玩家的藤蔓不會被掃走
function knockEnemy(e, power) {
  e.flash = 0.1; if (e.st === "grab") return;
  const a = Math.atan2(e.y - G.P.y, e.x - G.P.x), k = e.boss ? 0.15 : 1;
  e.kvx = Math.cos(a) * power * k; e.kvy = Math.sin(a) * power * k; e.kbT = 0.55; e.kbHit = 0;
  burst(e.x, e.y, "#ff6a5a", 10); stAdd("sweeps");
  if (!e.boss) G.texts.push({ x: e.x, y: e.y - e.r - 12, t: "肘飛！", c: "#ff6a5a", life: 0.7 });
  G.shake = Math.max(G.shake, 3);
}
// 11-29 裂空激光: instant beam from the muzzle to the first wall / crate, hits every enemy whose body touches the line
/** @returns {[number, boolean]} */
function pDmgBase(w) { const crit = !!G.R?.allCrit || Math.random() < G.P.crit;   /* 12-07 創造模式：每一發都暴擊（測暴擊特效用） */ return [w.dmg * G.P.dmgMul * pBuff() * (crit ? (G.P.critMul ?? 2) : 1), crit]; }
// 11-30: 回彈彈簧 = the beam reflects off walls (P.bounce times), 貫穿之針 = it goes through inner walls (P.pierce walls),
// 尋蹤之眼 = it bends toward a nearby enemy, 巨彈模組 = wider. Every enemy is hit at most once per beam.
function fireLaser(w, a) {
  if (G.P.homing > 0) a = seekAim(a, w.range, Math.min(0.6, 0.12 * G.P.homing));
  let c = Math.cos(a), s = Math.sin(a), x0 = G.P.x + c * 16, y0 = G.P.y + s * 16;
  const width = w.width * (G.P.beamMul ?? 1) * (G.P.sizeMul || 1), step = 8, hit = new Set(), H = G.room.grid.length, Wd = G.room.grid[0]?.length ?? 0;
  let bounces = G.P.bounce, walls = G.P.pierce, x1 = x0, y1 = y0;
  for (let seg = 0; seg <= G.P.bounce + G.P.pierce && seg < 40; seg++) {
    let L = 0, stop = "range", inWall = false;
    while (L < w.range) {
      const nx = x0 + c * (L + step), ny = y0 + s * (L + step), tx = Math.floor(nx / T), ty = Math.floor(ny / T);
      if (nx < 0 || ny < 0 || nx > VW || ny > VH) { stop = "edge"; break; }
      if (solidAt(tx, ty, "bullet")) {
        if (!inWall && G.room.grid[ty]?.[tx] === 2) { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - w.dmg * G.P.dmgMul; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); }
        if (!inWall) { const iw = iceAt(tx, ty); if (iw && iw.kind === "icewall") { iw.hp -= w.dmg * G.P.dmgMul; if (iw.hp <= 0) { iw.life = 0; burst(tx * T + 20, ty * T + 20, "#bfefff", 12); } } }   // 12-07 雷射也打得碎二王的冰牆
        const inner = tx > 0 && ty > 0 && tx < Wd - 1 && ty < H - 1 && G.room.grid[ty]?.[tx] !== 6;   // 12-04 貫穿之針穿不過 Boss 房掩體
        if (inner && (inWall || walls > 0)) { if (!inWall) { walls--; inWall = true; } L += step; continue; }
        stop = "wall"; break;
      }
      inWall = false; L += step;
    }
    for (const e of [...G.enemies]) {
      if (e.dead || e.spawn > 0 || hit.has(e)) continue;
      const dx = e.x - x0, dy = e.y - y0, t = dx * c + dy * s;
      if (t < -e.r || t > L + e.r) continue;
      if (Math.abs(dx * s - dy * c) < e.r + width / 2) { hit.add(e); const [d, cr] = pDmgBase(w); damageEnemy(e, d * (G.P.beamDmg ?? 1), cr, true, { ignite: false, wid: wkey(w) }); }
    }
    x1 = x0 + c * L; y1 = y0 + s * L;
    G.lines.push({ x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), life: 0.18, c: w.color, w: Math.round(width) });
    if (stop !== "wall" || bounces <= 0) break;
    // reflect: flip the axis whose neighbouring tile is the wall we ran into
    bounces--;
    const hx = Math.floor((x1 + c * step) / T), hy = Math.floor((y1 + s * step) / T);
    const wallX = solidAt(hx, Math.floor(y1 / T), "bullet"), wallY = solidAt(Math.floor(x1 / T), hy, "bullet");
    if (wallX || !wallY) c = -c; if (wallY || !wallX) s = -s;
    x0 = x1; y0 = y1;
  }
  for (let i = 0; i < 6; i++) G.parts.push({ x: x1, y: y1, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.2, c: w.color, s: 3 });
  beep(1400, 0.09, "sawtooth", 0.035, -900);
}
// 11-29 電子手裡劍: no hit damage, flies through walls, hovers; every w.zap s it zaps the w.zapN nearest enemies (walls do not block)
function throwShuriken(w, n) {
  const mine = G.drones.filter((d) => d.pp === G.P && d.life > 0), cap = w.maxOut * Math.max(1, n);
  while (mine.length + n > cap) mine.shift().life = 0;
  for (let i = 0; i < n; i++) { const a = G.P.aim + (i - (n - 1) / 2) * 0.3; G.drones.push({ x: G.P.x + Math.cos(a) * 16, y: G.P.y + Math.sin(a) * 16, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.dur, zapT: 0.5, pp: G.P, c: w.color, oa: G.P.aim + (mine.length + i) * 2.1 }); }   /* oa＝環星儀繞身時的起始角度（每把錯開） */
  beep(900, 0.07, "square", 0.03, 400);
}
function tickDrones(dt) {
  const w = DATA.weapons.shuriken;
  for (const d of G.drones) {
    d.life -= dt; if (d.life <= 0) continue;
    G.P = d.pp ?? G.ME;
    const zapR = w.zapR * areaK();
    // 尋蹤之眼: the shuriken drifts toward the nearest enemy instead of just stopping
    if (G.P.orbit) {   /* 12-07 環星儀：手裡劍不飛出去，跟著玩家繞圈（照樣穿牆、照樣放電） */
      d.oa = (d.oa ?? 0) + 2.4 * dt; const R = DATA.orbit.shurR * areaK(), k2 = Math.min(1, 7 * dt);
      d.x = clamp(d.x + (G.P.x + Math.cos(d.oa) * R - d.x) * k2, 16, VW - 16); d.y = clamp(d.y + (G.P.y + Math.sin(d.oa) * R - d.y) * k2, 16, VH - 16); d.vx = 0; d.vy = 0;
    } else {
    if (G.P.homing > 0) { let t = null, bd = zapR * 2; for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const q = dist(d, e); if (q < bd) { bd = q; t = e; } } if (t && bd > 60) { const a = Math.atan2(t.y - d.y, t.x - d.x), acc = 90 * G.P.homing * dt; d.vx += Math.cos(a) * acc; d.vy += Math.sin(a) * acc; } }
    const k = Math.exp(-2.4 * dt); d.vx *= k; d.vy *= k; d.x = clamp(d.x + d.vx * dt, 16, VW - 16); d.y = clamp(d.y + d.vy * dt, 16, VH - 16);
    }
    d.zapT -= dt; if (d.zapT > 0) continue; d.zapT = w.zap;
    // 貫穿之針 = +1 target each; 回彈彈簧 = every zap jumps on to 1 more enemy each (70%, then 80% per jump)
    const near = G.enemies.filter((e) => !e.dead && e.spawn <= 0 && hitCircle(d, e, zapR)).sort((a, b) => distSq(d, a) - distSq(d, b)).slice(0, w.zapN + G.P.pierce), jumps = Math.floor(G.P.bounce / 2), done = new Set(near);
    for (const e of near) {
      G.lines.push({ x0: Math.round(d.x), y0: Math.round(d.y), x1: Math.round(e.x), y1: Math.round(e.y), life: 0.25, c: "#bff4ff" }); const [dm, cr] = pDmgBase(w); damageEnemy(e, dm, cr, true, { ignite: false, wid: "shuriken" }); burst(e.x, e.y, "#bff4ff", 6);
      let from = e, jd = dm * 0.7;
      for (let j = 0; j < jumps; j++) { let nxt = null, bd = 170; for (const q of G.enemies) { if (q.dead || q.spawn > 0 || done.has(q)) continue; const dd = dist(from, q); if (dd < bd) { bd = dd; nxt = q; } } if (!nxt) break; done.add(nxt); G.lines.push({ x0: Math.round(from.x), y0: Math.round(from.y), x1: Math.round(nxt.x), y1: Math.round(nxt.y), life: 0.25, c: "#bff4ff" }); damageEnemy(nxt, jd, false, true, { ignite: false, wid: "shuriken" }); from = nxt; jd *= 0.8; }
    }
    if (near.length) beep(1800, 0.05, "square", 0.025, -1200);
  }
  G.P = G.ME; compactLive(G.drones);
}
// 11-29 光球法杖: orbs circle the player for w.dur s (positions come from R.t so guests draw them without extra data)
function castOrbs(w, fs) {
  // 11-30: up to 10 orbs; every 分光稜鏡 past that makes them hit 15% harder instead
  const want = w.orbs + G.P.extraShots + (fs ? 2 : 0) + (G.P.orbit || 0);   /* 12-07 環星儀：光球本來就在轉，每個多 1 顆 */
  G.P.orbN = Math.min(10, want); G.P.orbDmg = 1 + 0.15 * (want - G.P.orbN); G.P.orbT = w.dur; G.P.orbRad = Math.round(w.orbR * areaK()); G.P.orbRr = Math.round(w.orbSize * (G.P.sizeMul || 1)); G.P.orbHit = {};
  burst(G.P.x, G.P.y, w.color, 18); G.texts.push({ x: G.P.x, y: G.P.y - 28, t: `☀ 光球 ×${G.P.orbN}（${w.dur} 秒）`, c: w.color, life: 1 }); beep(660, 0.2, "triangle", 0.05, 500);
}
function orbPos(p, i) { const a = G.R.t * DATA.weapons.orbstaff.spin + i * TAU / p.orbN; return { x: p.x + Math.cos(a) * p.orbRad, y: p.y + Math.sin(a) * p.orbRad }; }
function tickOrbs(p, dt) {   // global P === p here (called from updatePlayer)
  if (!(p.orbT > 0)) return;
  p.orbT -= dt; if (p.orbT <= 0) { p.orbT = 0; p.orbHit = {}; return; }
  const w = DATA.weapons.orbstaff, rr = p.orbRr ?? w.orbSize, hitCd = w.hitCd / (1 + 0.3 * p.pierce), refl = Math.floor(p.bounce / 2);
  // 尋蹤之眼: non-boss enemies near the ring get pulled toward it
  if (p.homing > 0) for (const e of G.enemies) { if (e.dead || e.spawn > 0 || e.boss) continue; const d = dist(p, e); if (d > p.orbRad + 40 && d < p.orbRad + 70 * p.homing) { const a = Math.atan2(p.y - e.y, p.x - e.x), v = 22 * p.homing * dt, nx = e.x + Math.cos(a) * v, ny = e.y + Math.sin(a) * v; if (!solidAt(Math.floor(nx / T), Math.floor(ny / T))) { e.x = nx; e.y = ny; } } }
  for (let i = 0; i < p.orbN; i++) {
    const o = orbPos(p, i);
    // 同一顆光球只掃開始時的怪，擊殺後分裂出來的留到下一顆，省去每顆複製整份陣列。
    for (let j = 0, n = G.enemies.length; j < n; j++) {
      const e = G.enemies[j];
      if (e.dead || e.spawn > 0 || (p.orbHit[e.id] ?? 0) > G.R.t) continue;
      const reach = e.r + rr;
      if (Math.abs(e.x - o.x) > reach || Math.abs(e.y - o.y) > reach || dist(e, o) > reach) continue;
      p.orbHit[e.id] = G.R.t + hitCd;
      const [dm, cr] = pDmgBase(w); damageEnemy(e, dm * (p.orbDmg ?? 1), cr, true, { ignite: false, wid: "orbstaff" });
    }
    for (const b of G.bullets) if (b.own === "e" && b.life > 0 && hitCircle(b, o, rr + (b.r || 6))) {   // orbs also block bullets
      G.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.15, c: w.color, s: 4 });
      if (refl > 0) { const a = Math.atan2(b.y - p.y, b.x - p.x), sp = Math.max(260, Math.hypot(b.vx, b.vy) * 1.3); Object.assign(b, { own: "p", orb: null, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, dmg: Math.max(w.dmg * p.dmgMul * 0.4, (b.dmg ?? 1) * 4) * (1 + 0.5 * (refl - 1)), crit: false, pierce: p.pierce, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0.8 + p.homing, blast: 0, color: "#fff7b0", hit: new Set(), pp: p, slow: false, curse: 0, wid: "orbstaff" }); }   // 回彈彈簧: bounce it back out
      else b.life = 0;
    }
  }
}
export { bholeTick, drawBholes, drawPortals, jumpH, jumpTick, makeBhole, makePortal, makeWall, meleeArc, meleeR, nearestEnemy, orbPos, orbStep, portalTick, shoot, tickDrones, tickOrbs, tickSpins, weapon };
