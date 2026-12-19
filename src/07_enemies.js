import { CTRL, G, RH, RW, T, TAU, VH, VW, clamp, dist } from './00_setup.js';
import { beep } from './02_audio.js';
import { DF, alivePL, banner, scale, withP } from './04_run.js';
import { armDrop } from './04a_armor.js';
import { farmSeedRoll } from './04c_farm.js';
import { sysGhostDown } from './04s_sys.js';
import { projPhase } from './04x_anomaly.js';
import { addEnemy, addTemp, altarOn, floorKind, tombFree } from './05_rooms.js';
import { hits, los, move, solidAt } from './06a_collision.js';
import { burst, damageEnemy, enemyShot, explode, ghostLow, hurtPlayer } from './06c_damage.js';
import { lorePlace, stAdd } from './09_story.js';
// ---------------------------------------------------------------- enemy AI
// 11-30 資料驅動：AI 參數＝DATA.ai[ai] 預設值，再用敵人自己的 aiCfg 蓋掉（依敵人種類快取，不放在敵人物件上，所以不影響連線同步／存檔）
const aiCache = new WeakMap();
function aiCfg(d) { let c = aiCache.get(d); if (!c) { c = Object.assign({}, DATA.ai[d.ai], d.aiCfg); aiCache.set(d, c); } return c; }
function updateEnemy(e, dt) {
  if (e.spawn > 0) { e.spawn -= dt; return; }
  if(e.quakeT>0){e.quakeT-=dt;return;}
  e.t += dt; e.flash -= dt;
  e.freezeCd = (e.freezeCd ?? 0) - dt; e.slowT = (e.slowT ?? 0) - dt; e.hasteT = (e.hasteT ?? 0) - dt; e.reflT = (e.reflT ?? 0) - dt;
  e.bz = e.berserk && e.hp < e.maxHp * 0.4 ? 1 : 0;
  { const ak = scale().atk ?? 1; if (ak > 1) { const ex = dt * (ak - 1); e.stT -= ex; if (e.shT !== undefined) e.shT -= ex; } }   // endless: attack timers run faster
  if (!e.boss && (e.bz || e.hasteT > 0)) { const extra = dt * (e.bz ? 0.7 : 0.4); e.stT -= extra; if (e.shT !== undefined) e.shT -= extra; }
  // 12-01 終焉難度：不定時瞬移到你附近（前 0.4 秒先冒紫光提示）
  if (e.doomTp && e.spawn <= 0 && !(e.frozenT > 0)) { e.doomTpT -= dt; if (e.doomTpT <= 0.4 && !e.doomTpWarn) { e.doomTpWarn = 1; burst(e.x, e.y, "#c050ff", 8); } if (e.doomTpT <= 0) { const D = DF(); e.doomTpT = D.tpEvery[0] + Math.random() * (D.tpEvery[1] - D.tpEvery[0]); e.doomTpWarn = 0; for (let k = 0; k < 12; k++) { const a = Math.random() * TAU, rr = 90 + Math.random() * 90, x = G.P.x + Math.cos(a) * rr, y = G.P.y + Math.sin(a) * rr; if (x > T && x < VW - T && y > T && y < VH - T && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#c050ff", 12); e.x = x; e.y = y; burst(x, y, "#c050ff", 12); break; } } } }
  if (e.blink && e.spawn <= 0 && !(e.frozenT > 0)) {   /* 12-15 修：解凍後 frozenT 是負數，以前會永遠不瞬移 */ e.blinkT -= dt; if (e.blinkT <= 0.4 && !e.blinkWarn) { e.blinkWarn = 1; burst(e.x, e.y, "#d8a8ff", 6); } if (e.blinkT <= 0) { e.blinkT = 3.5 + Math.random(); e.blinkWarn = 0; const a = Math.atan2(e.y - G.P.y, e.x - G.P.x) + Math.PI, x = G.P.x + Math.cos(a) * 70, y = G.P.y + Math.sin(a) * 70; if (!hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#d8a8ff", 12); e.x = x; e.y = y; burst(x, y, "#d8a8ff", 12); } } }
  if (e.d.support && e.spawn <= 0 && !(e.frozenT > 0) && !e.bh && !(e.kbT > 0)) supportTick(e, dt);   // 12-15 修：冰凍／黑洞／擊飛中不能施法
  if (!e.boss && floorKind(e.x, e.y) === "lava" && !e.d.fireproof && !e.burnImm) e.burn = Math.max(e.burn, 1);   // non-fire monsters get burnt by lava too
  if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0.5; damageEnemy(e, 1.2 * Math.max(1, G.P.burn) * (G.P.burnMul ?? 1), false, false, { wid: "_burn" }); G.parts.push({ x: e.x, y: e.y - e.r, vx: 0, vy: -40, life: 0.4, c: "#ff8a2a", s: 3 }); } if (e.dead) return; }
  if (e.regen) e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
  // 12-17 新精英詞綴：火痕（走過的格子留下短暫的岩漿，自己不怕火）、磁暴（每幾秒把附近的玩家往牠拉，前 warn 秒冒藍光預警；翻滾、跳起來不會被拉）
  if (e.ember) { const EM = DATA.amp2.elite.ember; e.emberT = (e.emberT ?? EM.every) - dt; if (e.emberT <= 0) { e.emberT = EM.every; if (G.temps.length < EM.max) addTemp(Math.floor(e.x / T), Math.floor(e.y / T), "lava", EM.warn, EM.life); } }
  if (e.storm && !(e.frozenT > 0) && !e.bh) { const S = DATA.amp2.elite.storm; e.stormT -= dt;
    if (e.stormT <= S.warn && !e.stormWarn) { e.stormWarn = 1; burst(e.x, e.y, "#7ab8ff", 10); beep(260, 0.1, "sawtooth", 0.02, 300); }
    if (e.stormT <= 0) { e.stormT = S.every; e.stormWarn = 0; e.stormOn = S.pull; }
    if (e.stormOn > 0) { e.stormOn -= dt; for (const p of alivePL()) if (!(p.rollT > 0) && !(p.jumpT > 0)) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < S.r && d > e.r + (p.r ?? 12) + 8) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * S.v * dt, Math.sin(a) * S.v * dt, "player"); if (Math.random() < 0.4) G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.3, c: "#7ab8ff", s: 3 }); } } } }
  const toP = Math.atan2(G.P.y - e.y, G.P.x - e.x), dP = dist(e, G.P), mode = e.d.ghost ? "ghost" : "walk";
  if (e.bh) return;   // 12-05 被引力干涉炮的黑洞吸住：位置由 bholeTick 控制，不能動、不能攻擊
  if (e.kbT > 0) {   // 12-02 被神器•掃帚擊飛中：越飛越慢，撞牆就停（撞牆冒白煙），飛行中不能行動
    const f = e.kbT / 0.55; e.kbT -= dt;
    if (move(e, e.kvx * dt * f * 1.6, e.kvy * dt * f * 1.6, mode)) { if (!e.kbHit) { e.kbHit = 1; burst(e.x, e.y, "#ffffff", 8); } e.kbT = Math.min(e.kbT, 0.05); }
    return;
  }
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  const sp = e.speed * dt * (e.slowT > 0 ? 0.5 : 1) * (e.bz ? 1.6 : 1) * (e.hasteT > 0 ? 1.4 : 1);
  if (e.boss) return updateBoss(e, dt, toP);
  const A = aiCfg(e.d), SH = e.d.shot, fire = (a) => { const n = SH.count ?? 1; for (let i = 0; i < n; i++) enemyShot(e, a + (n > 1 ? (i - (n - 1) / 2) * (SH.spread ?? 0.3) / Math.max(1, n - 1) : 0), SH.speed, SH.dmg ?? 1, SH.size ?? 6, e.d.color, { slow: SH.slow, freeze: SH.freeze, seed: SH.seed, seedP: SH.seedP }); };
  // 11-30 延遲圓形炸彈（任何 AI 都可以有 lob）：朝玩家腳下（稍微預判移動）丟一顆，地上出現紅圈，delay 秒後爆炸＋灼燒
  const LB = e.d.lob; if (LB) { e.lobT = (e.lobT ?? LB.every * (0.4 + Math.random() * 0.6)) - dt; if (e.lobT <= 0) { e.lobT = LB.every + Math.random(); if (dP < LB.range && los(e, G.P) && G.pickups.filter((q) => q.kind === "ebomb").length < 6) {
    const x = Math.max(T * 1.5, Math.min(VW - T * 1.5, G.P.x + (G.P.mx || 0) * 60)), y = Math.max(T * 1.5, Math.min(VH - T * 1.5, G.P.y + (G.P.my || 0) * 60));
    G.pickups.push({ kind: "ebomb", x, y, r: LB.r, t: LB.delay, t0: LB.delay, sx: Math.round(e.x), sy: Math.round(e.y), dmg: LB.dmg, burn: LB.burn }); beep(520, 0.06, "triangle", 0.03, -260); } } }
  if (SH && (e.d.ai === "chase" || e.d.ai === "swoop")) { e.shT = (e.shT ?? 1 + Math.random()) - dt; if (e.shT <= 0 && los(e, G.P)) { e.shT = 1 / (SH.rate * (DF().rate ?? 1)); fire(toP); } }
  switch (e.d.ai) {
    case "chase": move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); break;
    case "wisp": { const a = toP + Math.sin(e.t * A.wobbleHz) * A.wobble; move(e, Math.cos(a) * sp, Math.sin(a) * sp, mode); break; }
    case "kite": {
      const want = dP < A.near ? -1 : dP > A.far ? 1 : 0, side = Math.sin(e.t * 0.9) > 0 ? 1 : -1;
      move(e, (Math.cos(toP) * want + Math.cos(toP + Math.PI / 2) * side * A.strafe) * sp, (Math.sin(toP) * want + Math.sin(toP + Math.PI / 2) * side * A.strafe) * sp, mode);
      e.stT -= dt;
      if (e.stT <= 0 && los(e, G.P)) { e.st = "aim"; e.stT = A.aim; e.aimA = toP; }
      if (e.st === "aim" && e.stT <= 0.05) { e.st = "idle"; fire(e.aimA); e.stT = 1 / e.d.shot.rate + Math.random() * A.jitter; }
      break;
    }
    case "turret": {
      e.stT -= dt;
      if (e.stT <= 0) { e.ang = (e.ang ?? 0) + 0.2; if (SH.ring !== false && !SH.spread) for (let i = 0; i < SH.count; i++) enemyShot(e, e.ang + i / SH.count * TAU, SH.speed); else if (los(e, G.P)) fire(toP); e.stT = 1 / (SH.rate * (DF().rate ?? 1)); }
      break;
    }
    case "charge": {
      e.stT -= dt;
      if (e.st === "idle") { move(e, Math.cos(toP) * sp * A.approach, Math.sin(toP) * sp * A.approach, mode); if (e.stT <= 0 && dP < A.range && los(e, G.P)) { e.st = "wind"; e.stT = A.wind; e.aimA = toP; } }
      else if (e.st === "wind") { if (e.stT <= 0) { e.st = "dash"; e.stT = A.dash; } }
      else if (e.st === "dash") { if (move(e, Math.cos(e.aimA) * A.dashSpeed * dt, Math.sin(e.aimA) * A.dashSpeed * dt, mode)) { e.st = "stun"; e.stT = A.stun; G.shake = Math.max(G.shake, 4); } else if (e.stT <= 0) { e.st = "idle"; e.stT = A.rest; } }
      else if (e.st === "stun" && e.stT <= 0) { e.st = "idle"; e.stT = A.recover; }
      break;
    }
    case "swoop": {   // 冰晶蝙蝠: circles the player, then dives straight through
      e.stT -= dt;
      if (e.st === "dive") { move(e, Math.cos(e.aimA) * e.speed * A.diveMul * dt, Math.sin(e.aimA) * e.speed * A.diveMul * dt, mode); if (e.stT <= 0) { e.st = "idle"; e.stT = A.rest + Math.random(); } }
      else { const a = toP + Math.PI / 2 * (e.t % 4 < 2 ? 1 : -1), want = dP > A.orbit ? 1 : -0.4; move(e, (Math.cos(a) * 0.8 + Math.cos(toP) * want) * sp, (Math.sin(a) * 0.8 + Math.sin(toP) * want) * sp, mode); if (e.stT <= 0) { e.st = "dive"; e.stT = A.dive; e.aimA = toP; } }
      break;
    }
    case "blink": {   // 霜術士: keeps away, blinks to a new spot, then fires a slowing orb
      e.stT -= dt;
      const want = dP < A.near ? -1 : dP > A.far ? 1 : 0; move(e, Math.cos(toP) * want * sp, Math.sin(toP) * want * sp, mode);
      if (e.stT <= 0) {
        for (let k = 0; k < 20; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20, d = Math.hypot(x - G.P.x, y - G.P.y); if (d > A.minD && d < A.maxD && G.room.grid[Math.floor(y / T)][Math.floor(x / T)] === 0) { burst(e.x, e.y, "#cfe8ff", 10); e.x = x; e.y = y; burst(x, y, "#cfe8ff", 10); break; } }
        if (los(e, G.P)) fire(Math.atan2(G.P.y - e.y, G.P.x - e.x));
        e.stT = 1 / (SH.rate * (DF().rate ?? 1)) + A.extra;
      }
      break;
    }
    case "vine": {   // 11-30 纏藤怪：追上就纏住玩家（玩家不能移動、持續扣血）；翻滾 rolls 次＋被打中 hits 次才掙脫，掉在地上一下又繼續追
      if (e.st === "grab") {
        const p = G.PL.find((q) => q.id === e.grabPid);
        const free = (why) => { if (p && p.grabId === e.id) p.grabId = 0; e.grabPid = 0; e.st = "fallen"; e.stT = A.fall; e.cdT = A.cd; const a = Math.random() * TAU; for (let k = 0; k < 6; k++) { const x = (p ?? e).x + Math.cos(a + k) * 36, y = (p ?? e).y + Math.sin(a + k) * 36; if (!hits(x, y, e.r, "walk")) { e.x = x; e.y = y; break; } } burst(e.x, e.y, "#6ad45a", 14); if (why) G.texts.push({ x: e.x, y: e.y - 24, t: why, c: "#9aff7a", life: 1 }); };
        if (!p || p.down || p.grabId !== e.id) { free(""); break; }
        e.x = p.x; e.y = p.y - 2; e.grabT += dt; e.tickT -= dt;
        if (Math.hypot(p.inp?.mx || 0, p.inp?.my || 0) > 0.3) e.grip = (e.grip ?? 0) + A.wigglePow * dt;   // 11-30 推搖桿／方向鍵也在掙扎
        if (e.tickT <= 0) { e.tickT = A.tick; withP(p, () => hurtPlayer(A.dmg, "dot")); }
        if ((e.grip ?? 0) >= 100) free("掙脫了！"); else if (e.grabT >= A.maxT) free("藤蔓鬆開了");
        break;
      }
      if (e.st === "fallen") { e.stT -= dt; if (e.stT <= 0) e.st = "idle"; break; }
      e.cdT = (e.cdT ?? 0) - dt; move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode);
      if (e.cdT <= 0 && dP < e.r + G.P.r + A.reach && !G.P.grabId && !G.P.down && G.P.rollT <= 0 && G.PL.includes(G.P)) {
        e.st = "grab"; e.grabPid = G.P.id; G.P.grabId = e.id; e.grabT = 0; e.tickT = 0.5; e.hitsN = 0; e.rollsN = 0; e.grip = 0;
        G.texts.push({ x: G.P.x, y: G.P.y - 34, t: "被藤蔓纏住了！翻滾、射擊或推搖桿掙脫", c: "#9aff7a", life: 1.6 }); burst(G.P.x, G.P.y, "#3f9a3a", 16);
      }
      break;
    }
    case "core": {   // 12-07 一王的苔核：不會動、不會打人，活著就每半秒幫王回一點血（綠線連到王）；時間到或王不在就枯掉
      const C = DATA.boss1.cores, b = G.enemies.find((q) => q.boss && !q.dead); e.coreT = (e.coreT ?? C.life) - dt;
      if (!b || e.coreT <= 0) { e.dead = true; burst(e.x, e.y, "#9adf5a", 12); break; }
      e.tickT = (e.tickT ?? 0.5) - dt; if (e.tickT <= 0) { e.tickT = 0.5; if (b.hp < b.maxHp) { b.hp = Math.min(b.maxHp, b.hp + b.maxHp * C.heal * 0.5); G.texts.push({ x: b.x + (Math.random() - 0.5) * 30, y: b.y - b.r - 8, t: "+", c: "#9adf5a", life: 0.5 }); } G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(b.x), y1: Math.round(b.y), life: 0.3, c: "#9adf5a" }); }
      break;
    }
    case "bomber": {
      if (e.st === "fuse") { e.stT -= dt; if (e.stT <= 0) { e.dead = true; explode(e.x, e.y, e.d.blast, A.dmg, true); } }
      else { move(e, Math.cos(toP) * sp, Math.sin(toP) * sp, mode); if (dP < A.trigger) { e.st = "fuse"; e.stT = A.fuse; } }
      break;
    }
  }
}
// 11-29 support monsters: priest heals + shields allies, horn speeds the whole room up, sentinel calls reinforcements while it can see you
function supportTick(e, dt) {
  e.supT = (e.supT ?? 2 + Math.random() * 2) - dt; if (e.supT > 0) return;
  const kind = e.d.support, S = DATA.support[kind], near = G.enemies.filter((q) => q !== e && !q.dead && q.spawn <= 0);
  if (kind === "heal") { e.supT = S.every; let n = 0; for (const q of near) if (dist(q, e) < S.radius) { q.hp = Math.min(q.maxHp, q.hp + q.maxHp * S.heal); q.shield = Math.max(q.shield ?? 0, q.maxHp * S.shield); n++; G.lines.push({ x0: e.x, y0: e.y, x1: q.x, y1: q.y, life: 0.3, c: "#7affa8" }); } if (n) { burst(e.x, e.y, "#7affa8", 16); G.texts.push({ x: e.x, y: e.y - e.r - 12, t: "✚ 治療", c: "#7affa8", life: 0.8 }); } }
  else if (kind === "horn") { e.supT = S.every; for (const q of near) q.hasteT = S.dur; e.hasteT = S.dur; burst(e.x, e.y, "#ffb84a", 24); G.shake = Math.max(G.shake, 4); G.texts.push({ x: e.x, y: e.y - e.r - 12, t: "♪ 戰鼓！全體加速", c: "#ffb84a", life: 1.2 }); beep(180, 0.3, "sawtooth", 0.05, 80); }
  else if (kind === "alarm") { e.supT = S.every; if (!los(e, G.P) || G.enemies.length >= S.cap) { e.supT = 1; return; } const pool = DATA.floors[G.R.floor].pool; for (let i = 0; i < S.count; i++) { const a = Math.random() * TAU, x = e.x + Math.cos(a) * 50, y = e.y + Math.sin(a) * 50; if (!hits(x, y, 14, "walk")) addEnemy(pool[Math.floor(Math.random() * pool.length)], x, y, Math.random, { noElite: true }); } G.texts.push({ x: e.x, y: e.y - e.r - 12, t: "◉ 發現入侵者！增援來了", c: "#d8a8ff", life: 1.2 }); }
}
// 11-29 boss phases at 66% / 33%: brief invulnerability, shockwave, elite guards, faster patterns; phase 3 adds the "nuke" ultimate
function bossPhase(e) {
  if (e.projG) return projPhase(e);   // 12-15 失序世界的王：三個投影共用階段，換階段時改房間法則
  const BR = DATA.bossRules, ph = e.hp <= e.maxHp * BR.phaseAt[1] ? 3 : e.hp <= e.maxHp * BR.phaseAt[0] ? 2 : 1;
  if (ph <= (e.phase ?? 1)) return;
  e.phase = ph; e.inv = BR.phaseInv; e.st = "move"; e.stT = BR.phaseInv; G.shake = 16;
  for (let i = 0; i < BR.phaseRing; i++) enemyShot(e, i / BR.phaseRing * TAU, 150, 1, 8, e.d.color);
  const pool = DATA.floors[G.R.floor].pool;
  for (let i = 0; i < ph; i++) { const a = i / ph * TAU, x = e.x + Math.cos(a) * 90, y = e.y + Math.sin(a) * 90; if (!hits(x, y, 16, "walk")) { const g = addEnemy(pool[(i * 3) % pool.length], x, y, Math.random, { forceElite: true }); g.spawn = 0.6; } }
  { const ult = e.ghost ? "nuke" : DATA.bosses[G.R.floor]?.ult ?? "nuke"; if (ph === 3 && !e.patterns.includes(ult)) e.patterns = [...e.patterns, ult]; }   // 12-07 每隻王自己的大招（一王拉扯、二王冰封、三王和幽幽之王才是全場轟炸）
  const ult3 = e.patterns.includes("pull") ? `⚠⚠ ${e.name} 最終階段！小心藤蔓拉扯` : e.patterns.includes("icetomb") ? `⚠⚠ ${e.name} 最終階段！小心整個房間結冰` : `⚠⚠ ${e.name} 最終階段！小心全場轟炸`;
  banner(ph === 2 ? `⚠ ${e.name} 進入第二階段！` : ult3);
}
// 預警、實際光束和傷害沿用同一個取樣間距，只有頭目房掩體會攔截。
function beamLength(e) {
  const dx = Math.cos(e.aimA), dy = Math.sin(e.aimA);
  let len = 0;
  while (len < 1100) {
    const gx = Math.floor((e.x + dx * len) / T), gy = Math.floor((e.y + dy * len) / T);
    if (G.room.grid?.[gy]?.[gx] === 6) break;
    len += 8;
  }
  return len;
}
function updateBoss(e, dt, toP) {
  bossPhase(e); e.inv = (e.inv ?? 0) - dt;
  e.stT -= dt; e.ang += dt;
  const BR = DATA.bossRules, rage = BR.rage[Math.min(BR.rage.length, e.phase ?? 1) - 1] * (e.rateMul ?? 1) * (DF().rate ?? 1) * (e.ghost && ghostLow(e) ? 1 + DATA.amp.laststand.rate * e.lastE : 1);   // 12-01 終焉：Boss 出招也快 2 倍；12-09 幽幽之王吸收背水一戰：殘血出招更快
  if (e.ghost) ghostTick(e, dt);
  if (e.st === "move") { const a = toP + Math.sin(e.t) * 0.8, bs = e.speed * (DF().spd ?? 1); move(e, Math.cos(a) * bs * dt, Math.sin(a) * bs * dt, "walk"); if (e.stT <= 0) { e.st = nextPattern(e); e.stT = DATA.bossPatterns[e.st]; e.k = 0; e.vt = 0; e.aimA = toP; } return; }
  switch (e.st) {
    case "ring": if (e.k < 3 && e.stT < 1.2 - e.k * 0.4) { const n = Math.round(14 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.2, 170, 1, 7, e.d.color); e.k++; } break;
    case "spiral": e.k += dt; while (e.k > 0.07 / rage) { e.k -= 0.07 / rage; enemyShot(e, e.ang * 4, 190, 1, 6, e.d.color); enemyShot(e, e.ang * 4 + Math.PI, 190, 1, 6, e.d.color); } break;
    case "charge": if (e.stT > 1.1) e.aimA = toP; else if (e.stT > 0.4) { if (move(e, Math.cos(e.aimA) * 460 * rage * dt, Math.sin(e.aimA) * 460 * rage * dt, "walk")) { G.shake = 10; for (let i = 0; i < 10; i++) enemyShot(e, i / 10 * TAU, 150, 1, 6, e.d.color); e.stT = 0.4; } } break;
    case "rain": if (e.k < 5 && e.stT < 1.6 - e.k * 0.2) { G.pickups.push({ kind: "warn", x: G.P.x + (Math.random() - 0.5) * 120, y: G.P.y + (Math.random() - 0.5) * 120, r: 34, t: 0.9, lava: (e.theme ?? G.R.floor) === 3 }); e.k++; } break;
    // 苔石巨像: ground slam = two slow, wide rings; spores = big lingering clouds
    case "slam": if (e.k < 2 && e.stT < 1.4 - e.k * 0.6) { G.shake = 12; const n = Math.round(22 * rage); for (let i = 0; i < n; i++) enemyShot(e, i / n * TAU + e.k * 0.15, 120, 1, 9, "#9ad48a"); burst(e.x, e.y, "#7a5a32", 30); e.k++; } break;
    case "spore": if (e.k === 0) { e.k = 1; for (let i = 0; i < 7; i++) enemyShot(e, Math.atan2(G.P.y - e.y, G.P.x - e.x) + (i - 3) * 0.32, 70 + Math.random() * 40, 1, 13, "#c87ad4", { life: 6, seed: "sprout", seedP: 0.3 }); } break;
    // 12-07 一王新招（主人選「藤蔓與孢子」）：藤蔓鞭＝先跟著瞄、鎖定後地上出綠色預警線、warn 秒後整條抽下去，抽中會被往王身上拖；每階段多抽一下（k 的最低位＝已鎖定）
    case "vine": { const V = DATA.boss1.vine, n = Math.min(3, e.phase ?? 1), per = (DATA.bossPatterns.vine - 0.15) / n, i = e.k >> 1; e.vt += dt;
      if (i < n) { if (!(e.k & 1)) { e.aimA = toP; if (e.vt >= per - V.warn) { e.k |= 1; vineWarn(e, V); } } else if (e.vt >= per) { e.vt = 0; e.k = (i + 1) * 2; vineStrike(e, V); } } break; }
    // 種苔核：場上長出幾顆苔核（不會攻擊），活著就一直幫王回血，逼玩家選打王還是先清核；已經有的就補到滿
    case "cores": if (e.k === 0) { e.k = 1; const C = DATA.boss1.cores, isCore = (q) => !q.dead && q.type === "mosscore"; let alive = G.enemies.filter(isCore).length, made = 0;
      for (let t = 0; t < 60 && alive < C.n; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20;
        if (Math.hypot(x - e.x, y - e.y) < 120 || hits(x, y, 14, "walk") || G.enemies.some((q) => isCore(q) && Math.hypot(q.x - x, q.y - y) < 150) || alivePL().some((p) => Math.hypot(p.x - x, p.y - y) < 80)) continue;
        const c = addEnemy("mosscore", x, y, Math.random, { noElite: true }); c.spawn = 0.5; c.coreT = C.life; alive++; made++; }
      if (made) G.texts.push({ x: e.x, y: e.y - e.r - 24, t: "🌱 苔核在幫它回血，先打掉！", c: "#9adf5a", life: 1.8 }); } break;
    // 大招「拉扯」（取代全場轟炸）：王站定把所有人往身上拖（翻滾中不會被拖），同時一圈一圈放慢孢子
    case "pull": { const U = DATA.boss1.pull; if (e.k === 0) { e.k = 1; e.pt = 0; banner("🌿 藤蔓拉扯！往外跑，別被拖過去"); G.shake = Math.max(G.shake, 8); }
      for (const p of alivePL()) if (p.rollT <= 0) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * U.pow * dt, Math.sin(a) * U.pow * dt, "player"); }
      e.pt -= dt; if (e.pt <= 0) { e.pt = 0.12; for (const p of alivePL()) G.lines.push({ x0: e.x, y0: e.y, x1: p.x, y1: p.y, life: 0.14, c: "#4fae3a" }); }
      e.vt += dt; if (e.vt >= U.ring / rage) { e.vt = 0; const off = Math.random() * TAU; for (let i = 0; i < U.ringN; i++) enemyShot(e, off + i / U.ringN * TAU, U.ringSpeed, 1, 9, "#c87ad4", { life: 5 }); }
      break; }
    // 12-07 二王新招（主人選「冰牆切場地」）：全場結冰＝warn 秒後整個地板結冰（走路變慢），只留幾塊沒結冰的地方
    case "glaze": if (e.k === 0) { e.k = 1; const Z = DATA.boss2.glaze, isl = []; for (let t = 0; t < 60 && isl.length < Z.islands; t++) { const x = 2 + Math.floor(Math.random() * (RW - 4)), y = 2 + Math.floor(Math.random() * (RH - 4)); if (G.room.grid[y][x] === 0 && isl.every((q) => Math.hypot(q[0] - x, q[1] - y) > 4.5)) isl.push([x, y]); }
      G.temps = G.temps.filter((t) => t.kind !== "glaze"); G.temps.push({ tx: -1, ty: -1, kind: "glaze", warn: Z.warn, life: Z.life, isl, ir: Z.islandR }); banner("❄ 地板要結冰了！站到沒結冰的地方"); } break;
    // 冰牆：在玩家和王之間升起一排可以打碎的冰牆（第二階段起再加一排垂直的，把人夾在角落）
    case "icewall": if (e.k === 0) { e.k = 1; const ps = alivePL(), n = (e.phase ?? 1) >= 2 ? 2 : 1; for (let j = 0; j < n && ps.length; j++) iceWallLine(e, ps[Math.floor(Math.random() * ps.length)], j); } break;
    // 反彈冰球：大顆、慢、會在牆和冰牆之間反彈好幾次
    case "bounce": { const B = DATA.boss2.bounce, n = B.n[Math.min(B.n.length, e.phase ?? 1) - 1]; if (e.k < n && e.stT < 1.3 - e.k * (1.1 / n)) { enemyShot(e, toP + (e.k % 2 ? 1 : -1) * (0.18 + 0.14 * Math.floor(e.k / 2)), B.speed, 1, B.r, "#bfefff", { slow: 1, bounce: B.bounces, life: B.life }); e.k++; } break; }
    // 大招「冰封」（取代全場轟炸）：冰從四邊凍進來，只剩房間中央一塊；外面站著會凍傷。期間女王瞬移到外圈朝人射冰錐
    case "icetomb": { const U = DATA.boss2.tomb; if (e.k === 0) { e.k = 1; G.temps = G.temps.filter((t) => t.kind !== "tomb" && t.kind !== "glaze"); G.temps.push({ tx: -1, ty: -1, kind: "tomb", warn: U.warn, life: U.life, kx: U.kx, ky: U.ky }); banner("🧊 冰封！快回到房間中央"); G.shake = Math.max(G.shake, 8); }
      else if (e.k <= 3 && e.stT < DATA.bossPatterns.icetomb - U.warn - 0.5 - (e.k - 1) * 1.5) { e.k++;
        for (let t = 0; t < 40; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (!tombFree(U, Math.floor(x / T), Math.floor(y / T)) && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#bfefff", 20); e.x = x; e.y = y; burst(x, y, "#bfefff", 20); break; } }
        const p = alivePL().sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (p) { const a0 = Math.atan2(p.y - e.y, p.x - e.x); for (let i = -2; i <= 2; i++) enemyShot(e, a0 + i * 0.16, 230 * rage, 1, 6, "#bfefff", { slow: 1 }); } }
      break; }
    // 冰霜女王: aimed ice fans (slow), freezes the floor around you, blinks and drops an ice ring
    case "shards": if (e.k < 3 && e.stT < 1.4 - e.k * 0.4) { const a0 = Math.atan2(G.P.y - e.y, G.P.x - e.x); for (let i = -3; i <= 3; i++) enemyShot(e, a0 + i * 0.14, 260 * rage, 1, 6, "#bfefff", { slow: 1, freeze: i === 0 ? e.d.freeze : 0 }); e.k++; } break;
    case "frostfield": if (e.k === 0) { e.k = 1; const tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3) addTemp(tx + dx, ty + dy, "frost", 0.7, 5); } break;
    case "blink": if (e.k === 0) { e.k = 1; for (let k = 0; k < 30; k++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (Math.hypot(x - G.P.x, y - G.P.y) > 180 && !hits(x, y, e.r, "walk")) { burst(e.x, e.y, "#bfefff", 24); e.x = x; e.y = y; burst(x, y, "#bfefff", 24); break; } } } else if (e.k === 1 && e.stT < 0.6) { e.k = 2; for (let i = 0; i < 16; i++) enemyShot(e, i / 16 * TAU, 180, 1, 7, "#bfefff", { slow: 1, freeze: i % 4 === 0 ? e.d.freeze : 0 }); } break;
    // 熔岩魔神: cracks the floor into lava around and ahead of you
    case "lavafloor": if (e.k === 0) { e.k = 1; const tx = Math.floor(G.P.x / T), ty = Math.floor(G.P.y / T); for (let i = 0; i < 12; i++) addTemp(tx + Math.round((Math.random() - 0.5) * 6), ty + Math.round((Math.random() - 0.5) * 4), "lava", 0.9, 3.2); } break;
    // final phase ultimate: the whole room is bombarded except a few safe circles
    case "nuke": if (e.k === 0) { e.k = 1; const zones = []; for (let t = 0; t < 40 && zones.length < 3; t++) { const x = T * (2 + Math.floor(Math.random() * (RW - 4))) + 20, y = T * (2 + Math.floor(Math.random() * (RH - 4))) + 20; if (G.room.grid[Math.floor(y / T)][Math.floor(x / T)] === 0 && zones.every((z) => Math.hypot(z.x - x, z.y - y) > 160)) zones.push({ x, y }); } for (const z of zones) G.pickups.push({ kind: "safe", x: z.x, y: z.y, r: 46, t: 2.2 }); G.pickups.push({ kind: "nuke", x: VW / 2, y: VH / 2, r: 0, t: 2.2 }); banner("☢ 全場轟炸！快躲進綠色安全圈"); } break;
    // 11-30 幽幽之王吸收聚能透鏡後學會：先瞄準（地上一條細線），0.8 秒後整條線打一次
    case "beam": if (e.k === 0) { e.k = 1; e.aimA = toP; } else if (e.k === 1 && e.stT < 0.8) { e.k = 2; const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA); const L = beamLength(e); G.lines.push({ x0: e.x, y0: e.y, x1: e.x + cA * L, y1: e.y + sA * L, life: 0.3, c: "#ff4ad8", w: 10 }); G.shake = Math.max(G.shake, 8);
      for (const p of alivePL()) { const px = p.x - e.x, py = p.y - e.y, t = px * cA + py * sA, d = Math.abs(px * sA - py * cA); if (t > 0 && t < L + p.r && d < 16 + p.r) withP(p, () => hurtPlayer(1)); } } break;
    case "summon": if (e.k === 0) { e.k = 1; const th = e.theme ?? G.R.floor, pool = DATA.bosses[th]?.summon ?? DATA.floors[G.R.floor].pool; for (let i = 0; i < 2 + th && G.enemies.filter((q) => !q.dead).length < BR.summonCap; i++) addEnemy(pool[i % pool.length], e.x + Math.cos(i * 2) * 70, e.y + Math.sin(i * 2) * 70, Math.random, { noElite: true }); } break;
  }
  if (e.stT <= 0) { e.st = "move"; e.stT = BR.rest / rage; }
}
// 12-07 一王藤蔓鞭：從王身上往瞄準方向抽一條，碰到牆／木箱／掩體就停（可以躲在掩體後面）。預警線放在 G.lines（tg＝寬度），連線房客也看得到
function vineReach(e, V) { const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA); let L = e.r; while (L < V.len && !solidAt(Math.floor((e.x + cA * (L + 8)) / T), Math.floor((e.y + sA * (L + 8)) / T), "bullet")) L += 8; return L; }
function vineWarn(e, V) { const L = vineReach(e, V); G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(e.x + Math.cos(e.aimA) * L), y1: Math.round(e.y + Math.sin(e.aimA) * L), life: V.warn, c: "#7adf5a", tg: V.w * 2 }); beep(240, 0.08, "triangle", 0.03, 120); }
function vineStrike(e, V) {
  const cA = Math.cos(e.aimA), sA = Math.sin(e.aimA), L = vineReach(e, V);
  G.lines.push({ x0: Math.round(e.x), y0: Math.round(e.y), x1: Math.round(e.x + cA * L), y1: Math.round(e.y + sA * L), life: 0.35, c: "#3f9a3a", w: V.w, v: 1 }); G.shake = Math.max(G.shake, 7); beep(150, 0.12, "sawtooth", 0.05, -70);
  for (let d = e.r; d < L; d += 36) burst(e.x + cA * d, e.y + sA * d, "#6ad45a", 3);
  for (const p of alivePL()) { const px = p.x - e.x, py = p.y - e.y, t = px * cA + py * sA; if (t < 0 || t > L + p.r || Math.abs(px * sA - py * cA) > V.w + p.r) continue;
    const landed = withP(p, () => hurtPlayer(1));
    if (landed && !p.down) { const dd = Math.hypot(px, py) || 1; let d = Math.min(V.yank, Math.max(0, dd - e.r - p.r - 8)); while (d > 0) { const s = Math.min(10, d); if (move(p, -px / dd * s, -py / dd * s, "player")) break; d -= s; } burst(p.x, p.y, "#3f9a3a", 10); } }   // 抽中會被往王身上拖一段（分小步走，不會穿牆）
}
// 12-07 二王冰牆：第 0 排擋在玩家和王中間（跟王→玩家的方向垂直），第 1 排放在玩家側邊；不蓋在人和怪身上，總數有上限
function iceWallLine(e, p, j) {
  const W = DATA.boss2.wall, dx = e.x - p.x, dy = e.y - p.y, ptx = Math.floor(p.x / T), pty = Math.floor(p.y / T), horizGap = Math.abs(dx) > Math.abs(dy), side = Math.random() < 0.5 ? 1 : -1;
  let cxT = ptx, cyT = pty, vert;
  if (j === 0) { vert = horizGap; if (horizGap) cxT += Math.sign(dx || 1) * 2; else cyT += Math.sign(dy || 1) * 2; }
  else { vert = !horizGap; if (horizGap) cyT += (pty + side * 2 < 1 || pty + side * 2 > RH - 2 ? -side : side) * 2; else cxT += (ptx + side * 2 < 1 || ptx + side * 2 > RW - 2 ? -side : side) * 2; }
  let cnt = G.temps.filter((t) => t.kind === "icewall").length; const half = Math.floor(W.len / 2);
  for (let i = -half; i < W.len - half && cnt < W.max; i++) { const tx = vert ? cxT : cxT + i, ty = vert ? cyT + i : cyT; if (tx < 1 || ty < 1 || tx > RW - 2 || ty > RH - 2) continue;
    const v = G.room.grid[ty][tx], x = tx * T + 20, y = ty * T + 20; if (v !== 0 && v !== 4) continue;
    if (alivePL().some((q) => Math.abs(q.x - x) < 24 + q.r && Math.abs(q.y - y) < 24 + q.r) || G.enemies.some((q) => !q.dead && Math.abs(q.x - x) < 20 + q.r && Math.abs(q.y - y) < 20 + q.r)) continue;
    G.temps = G.temps.filter((t) => !(t.tx === tx && t.ty === ty)); G.temps.push({ tx, ty, kind: "icewall", warn: W.warn, life: W.life, hp: W.hp, hp0: W.hp }); cnt++; }
  beep(900, 0.1, "triangle", 0.03, 400);
}
// 11-30 幽幽之王：每 rotateEvery 招換模仿下一個王（換顏色、喊一聲）；第三階段每 6 招插一次全場轟炸
function nextPattern(e) {
  if (!e.ghost) return e.patterns[e.pi++ % e.patterns.length];
  e.pi++;
  if ((e.phase ?? 1) >= 3 && e.pi % 6 === 0) return "nuke";
  if (e.ti >= DATA.ghost.rotateEvery) { e.ti = 0; e.theme = e.theme % 3 + 1; const b = DATA.bosses[e.theme]; e.d.color = b.color; burst(e.x, e.y, b.color, 30); G.texts.push({ x: e.x, y: e.y - e.r - 24, t: `👑 模仿「${b.name}」！`, c: b.color, life: 1.6 }); }
  const list = DATA.bosses[e.theme].patterns.concat(e.beam ? ["beam"] : []);
  return list[(e.ti++ + e.pi) % list.length];
}
function ghostTick(e, dt) {
  e.dodgeCd = (e.dodgeCd ?? 0) - dt;
  if (e.lastE && !e.lastOn && ghostLow(e)) { e.lastOn = 1; burst(e.x, e.y, "#ff7a7a", 26); G.texts.push({ x: e.x, y: e.y - e.r - 24, t: "💢 幽幽之王背水一戰！", c: "#ff7a7a", life: 1.6 }); }   // 12-09 吸收了背水一戰：血量掉到四分之一以下提示一次
  if (e.maxShield > 0 && e.shield < e.maxShield) { e.shRegen = (e.shRegen ?? 8) - dt; if (e.shRegen <= 0) { e.shRegen = 8; e.shield = e.maxShield; burst(e.x, e.y, "#7ad0ff", 16); } }
  if (e.magnet && e.spawn <= 0) for (const p of alivePL()) if (p.rollT <= 0) { const a = Math.atan2(e.y - p.y, e.x - p.x); move(p, Math.cos(a) * e.magnet * dt, Math.sin(a) * e.magnet * dt, "player"); }
}
// 只記錄系統模式的守護者寶箱。任務、詛咒與寶物房獎勵各自獨立。
G.restoreChests=()=>{
  const c=G.room;
  if(!G.R?.sys||!c?.bossCount||!c.bossLoot)return;
  for(const drop of c.bossLoot){
    if(drop.opened||G.pickups.some(it=>it.bossBox===drop.id&&!it.gone))continue;
    let best=Infinity,x=VW/2,y=VH/2;
    for(let j=1;j<c.grid.length-1;j++)for(let i=1;i<c.grid[j].length-1;i++){
      if(c.grid[j][i]!==0)continue;
      const px=(i+.5)*T,py=(j+.5)*T;
      const blocked=G.pickups.some(it=>["chest","portal","relic","weapon"].includes(it.kind)&&Math.hypot(it.x-px,it.y-py)<60);
      const score=Math.hypot(px-drop.x,py-drop.y)+(blocked?1e4:0)+(Math.hypot(px-VW/2,py-VH/2-110)<85?1e4:0);
      if(score<best){x=px;y=py;best=score;}
    }
    G.pickups.push({kind:"chest",x,y,r:22,bossBox:drop.id});
  }
  c.items=G.pickups;
};
function bossDown(e) {
  // 12-09 系統模式一間有 1～3 隻王：每隻倒下都給結晶，全部倒下才算清房（開門、傳送門、成長）
  // 12-13 主人：有幾隻王就要有幾個寶箱 → 前面倒下的王也在倒下的位置掉一個寶箱（以前只有最後一隻掉）
  const bossLeft = G.enemies.filter((q) => q.boss && !q.dead).length;
  const tracked=G.R.sys&&G.room.bossCount;
  if(tracked){
    const loot=G.room.bossLoot??=[];
    const count=Math.min(3,G.room.bossCount-bossLeft);
    while(loot.length<count)loot.push({id:loot.length+1,x:e.x,y:e.y});
    G.restoreChests();
  }
  if (bossLeft > 0) {
    stAdd("bosses");
    if(!tracked){ let x = clamp(e?.x ?? VW / 2, 2 * T, VW - 2 * T), y = clamp(e?.y ?? VH / 2, 2 * T, VH - 2 * T); if (Math.hypot(x - VW / 2, y - (VH / 2 + 110)) < 70) y -= 80;   /* 別壓在之後的傳送門上 */
      const tx = Math.floor(x / T), ty = Math.floor(y / T); if (G.room.grid?.[ty]?.[tx] !== 0) { x = VW / 2 - 40 * bossLeft - 40; y = VH / 2; }   /* 倒在障礙物上就改放中間 */
      G.pickups.push({ kind: "chest", x, y, r: 22 }); }
    const n = Math.round((3 + G.R.floor * 2) * G.R.mult * (G.R.endless ? 1 + 0.25 * G.R.loop : 1));
    G.R.crystals += n; G.texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
    banner(`${DATA.bosses[G.R.floor].name} 倒下一隻！還剩 ${bossLeft} 隻`);
    return;
  }
  G.room.cleared = true; stAdd("bosses"); if (G.R.diff === "doom") stAdd("doomBosses");   // 12-01 終焉成就
  if(G.R.floor<=3)stAdd("guardRooms");
  G.forge?.loot(e,true);
  farmSeedRoll(true);   // 12-18 田園：打倒大關的王必掉作物種子，有機率掉靈花種子
  if (G.room.lore?.where === "boss") lorePlace(G.room, VW / 2 - 110, VH / 2 + 110);   // 12-13 修：這行以前被上面的註解吃掉，Boss 房的傳說碎片（9、10 號）拿不到
  const n = Math.round((3 + G.R.floor * 2 + (G.R.floor === 4 ? DATA.ghost.reward : 0)) * G.R.mult * (G.R.endless ? 1 + 0.25 * G.R.loop : 1) * (altarOn() ? DATA.altar.bossCry : 1));   // 12-02 貪婪祭壇 Boss 結晶 ×2
  G.R.crystals += n; G.texts.push({ x: VW / 2, y: VH / 2 - 40, t: `+${n} 💎`, c: "#7ae8ff", life: 2 });
  if (CTRL.feel) { const F = DATA.feel.boss; G.shake = Math.max(G.shake, F.shake); G.hitstop = Math.max(G.hitstop, F.stop); G.whiteFx = F.white; }   /* 12-03 打擊感：Boss 倒下大震＋慢動作＋白閃 */
  if(!tracked)G.pickups.push({ kind: "chest", x: VW / 2 + 40, y: VH / 2, r: 22 });
  G.pickups.push({ kind: "portal", x: VW / 2, y: VH / 2 + 110, r: 26 });
  banner(`${DATA.bosses[G.R.floor].name} 被擊倒了！`);
  armDrop();   // 12-13 三套大關盔甲：一二三關的王倒下時判定掉落（掉了的話橫幅會蓋掉上面那行）
  if (G.R.endless) {   // permanent growth for this run, stacks without limit
    const g = (G.R.growth ?? 0) + 1, EG = DATA.endlessGrowth;   // 12-01 打王成長改加法：第 g 個王後總加成＝1＋0.08g（傷害）、1＋0.03g（射速）
    const hpUp = 1 + Math.floor((G.R.loop ?? 0) / 2), shUp = 1;   // 12-04 主人：後期血量要有用 → 打王生命上限 +1＋輪數的一半（第三關王護盾照舊 +1）
    for (const q of G.PL) { q.maxHp += hpUp; q.hp = Math.min(q.maxHp, q.hp + 2 + hpUp); q.dmgMul *= (1 + EG.dmg * g) / (1 + EG.dmg * (g - 1)); q.rateMul *= (1 + EG.rate * g) / (1 + EG.rate * (g - 1)); if (G.R.floor === 3) { q.maxShield += shUp; q.shield = q.maxShield; } }
    let gtxt = `生命上限 +${hpUp}、傷害 +${Math.round(DATA.endlessGrowth.dmg * 100)}%、射速 +${Math.round(DATA.endlessGrowth.rate * 100)}%`;
    if (G.R.floor === 3) gtxt += `、護盾 +${shUp}`;
    G.R.growth = (G.R.growth ?? 0) + 1;
    setTimeout(() => banner(`∞ 成長：${gtxt}`), 1400);
  }
  if (G.R.sys && G.R.floor === 4) sysGhostDown();   // 12-09 系統模式：這一輪完成
  G.bullets = G.bullets.filter((b) => b.own === "p");
  // 12-04 主人：王倒下時，房間裡剩下的小怪（王叫出來的）一起消失。不掉金幣結晶、不算擊殺，不然可以拖著王刷小怪
  if (!G.enemies.some((q) => q.boss && !q.dead)) {
    let n = 0;
    for (const e of G.enemies) if (!e.dead && !e.boss) {
      e.dead = true; n++; burst(e.x, e.y, DATA.enemies[e.type]?.color || "#ccc", 10);
      if (e.grabPid) { const p = G.PL.find((q) => q.id === e.grabPid); if (p && p.grabId === e.id) p.grabId = 0; }   // 被藤蔓纏住的玩家放開
    }
    if (n) G.texts.push({ x: VW / 2, y: VH / 2 + 10, t: `剩下的 ${n} 隻小怪跟著消失了`, c: "#c8f0a0", life: 1.6 });
  }
}

export { beamLength, bossDown, updateEnemy };
