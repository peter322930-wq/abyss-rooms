import { $, CTRL, G, RH, RW, T, VH, VW, clamp, dist, isTouch, updateUiText } from './00_setup.js';
import { saveNow } from './01_save.js';
import { SFX, beep } from './02_audio.js';
import { keys, mouse, stick, touchBtn } from './03_input.js';
import { DF, alivePL, banner, coach, hasSyn, here, nearestPL, saveRun, withP } from './04_run.js';
import { armName, armPlayerTick, armRoomClear, armTrailTick } from './04a_armor.js';
import { farmSeedRoll } from './04c_farm.js';
import { sysPortalTxt, sysTick } from './04s_sys.js';
import { anomBullet, anomK, anomShift, anomTick, anomUnshift, riftAvail, wdist } from './04x_anomaly.js';
import { addEnemy, addTemp, blessOn, floorKind, gatherTo, goRoom, hasRelic, inRoom, locked, relicExclude, rerollCost, rmOf, roomsSplit, soloMove, spawnWave, stageRelic, trialAccept, trialCleared } from './05_rooms.js';
import { distSq, hitCircle, hits, iceAt, move, solidAt, unstick } from './06a_collision.js';
import { bholeTick, jumpTick, makeBhole, makePortal, makeWall, nearestEnemy, orbStep, portalTick, shoot, tickDrones, tickOrbs, tickSpins } from './06b_weapons.js';
import { artHit, breakCrate, burst, damageEnemy, explode, ghostCurse, healP, hurtPlayer, lowHpP } from './06c_damage.js';
import { updateEnemy } from './07_enemies.js';
import { consumeRoll, nearItem, petHit, petHurt, petTick, simOn, validPickup } from './08_player.js';
import { loreGain, loreRoomCleared, npcLines, stAdd } from './09_story.js';
import { playFx } from './10_skins.js';
import { NET } from './12_net.js';
import { itemRarity } from './14b_draw_entities.js';
import { anaErr } from './14d_analytics.js';
import { modFire, modTick } from './16_mods.js';
// 12-04 連線：房客的「有沒有被敵人子彈／身體打到」改由房客自己的手機判定（看到閃過就算閃過，不會被空氣彈打中），房主這邊跳過；
// 房客判定中彈 → 傳 hit 給房主（12_net hostOnData）→ 房主用 bulletHitPlayer／接觸傷害照常扣血。陷阱、爆炸、雷射、熔岩還是房主判定。
function remoteHit(q) { return NET.role === "host" && !!q.link && q !== G.ME; }
function bulletHitPlayer(q, b) {
  b.life = 0;
  if (!withP(q, () => hurtPlayer(b.dmg,"mob","shotward")) || q.down || q.hp <= 0) return;
  if (b.slow && !q.frostImmune) q.slowT = Math.max(q.slowT ?? 0, 1.6);
  if (b.freeze && !q.frostImmune && (q.freezeImmT ?? 0) <= 0) {
    q.frozenT = b.freeze; q.freezeImmT = b.freeze + DATA.status.freezeImmune;
    G.texts.push({ x: q.x, y: q.y - 30, t: "🧊 冰凍！", c: "#cfefff", life: 0.9 });
  }
  if (b.curse) q.curseT = 3;
  const source = b.src && G.enemies.find(e => e.id === b.src);
  if (b.src) ghostCurse(q, source);
  if (b.vamp && source && !source.dead) source.hp = Math.min(source.maxHp, source.hp + source.maxHp * b.vamp);
  if (b.burnE && !q.lavaImmune) {
    if (!(q.burnT > 0)) q.burnTick = 1.1;
    q.burnT = Math.max(q.burnT ?? 0, b.burnE);
  }
}
// ---------------------------------------------------------------- update
function update(dt) {
  G.R.t += dt;
  if (G.R.sys && sysTick()) return;   // 12-09 系統模式：換層、戰鬥中旗標、系統任務
  G.runSaveT -= dt; if (G.runSaveT <= 0) { G.runSaveT = 4; saveRun(); }
  if (G.saveT > 0) { G.saveT -= dt; if (G.saveT <= 0) saveNow(); }
  if (G.rollIntents) for (const p of G.PL) if (p.down || NET.pick?.p === p) G.rollIntents.delete(p);
  readLocalInput(G.ME);
  // 12-03 連線：房主在選單裡（選遺物／撤離）時世界照跑 → 房主原地不動、暫時無敵；正在選遺物的房客也無敵
  if (G.state !== "play") { const i = G.ME.inp; i.mx = 0; i.my = 0; i.fire = false; G.ME.inv = Math.max(G.ME.inv || 0, 0.3); }
  if (NET.pick?.p) NET.pick.p.inv = Math.max(NET.pick.p.inv || 0, 0.3);
  // 12-05 主人：連線時改回「戰鬥房一個人進去全隊被拉進去」；沒在打仗時各自探索非戰鬥房（房主這邊一間一間算）
  const subs = G.PL.length > 1 ? new Map() : null; if (subs) for (const p of G.PL) { const c = rmOf(p); if (c !== G.room) { if (!subs.has(c)) subs.set(c, []); subs.get(c).push(p); } }
  for (const p of G.PL) { if (p.down || !here(p)) continue; G.P = p; if (updatePlayer(p, dt / (G.slowK || 1) * (G.room.anom ? anomK(p, true) : 1)) === "room") { G.P = G.ME; return; } if (!simOn()) { G.P = G.ME; return; } }
  G.P = G.ME;
  G.doorCall = 0;
  roomFx(dt);
  anomTick(dt);   // 12-15 失序世界
  updateWorld(dt);
  G.P = G.ME;
  if (!G.R || !G.ME || !subs) return;
  for (const [c, ps] of subs) { if (c === G.room) continue;
    const gather = inRoom(c, () => {
      for (const p of ps) { if (p.down || p.rm !== c) continue; G.P = p; if (updatePlayer(p, dt) === "room") break; }
      G.P = G.ME; if (G.pullTo) return false;
      roomFx(dt); updateWorld(dt); G.P = G.ME;
      return G.enemies.some((e) => !e.dead);   // 這間開打了（例如接了試煉）
    });
    if (G.pullTo) { const [n, d] = G.pullTo; G.pullTo = null; G.fade = 0.25; goRoom(n, d); return; }
    if (gather) { gatherTo(c); return; }
  }
  if (roomsSplit() && G.enemies.some((e) => !e.dead)) gatherTo(G.room);   // 房主這間開打了，別間的人拉回來
}
function roomFx(dt) {
  for (const t of G.temps) { if (t.warn > 0) { t.warn -= dt; if (t.warn <= 0 && (t.kind === "icewall" || t.kind === "pwall")) { burst(t.tx * T + 20, t.ty * T + 20, t.kind === "pwall" ? "#e88464" : "#eafcff", 5); for (const e of G.enemies) if (!e.dead && hits(e.x, e.y, e.r, e.d.ghost ? "ghost" : "walk")) unstick(e, e.d.ghost ? "ghost" : "walk"); } }   /* 12-07 冰牆升起來的那一刻，站在上面的怪推到旁邊，不會卡在冰裡 */ else t.life -= dt; }
  for (const t of G.temps) if (t.kind === "pwall" && !t.gone && t.warn <= 0 && t.life <= 0) { burst(t.tx * T + 20, t.ty * T + 20, "#e88464", 10); G.texts.push({ x: t.tx * T + 20, y: t.ty * T - 6, t: "拆除", c: "#ffcf6a", life: 0.7 }); }   /* 12-07 違建槍的牆時間到 */
  G.temps = G.temps.filter((t) => !t.gone && (t.warn > 0 || t.life > 0));
  for (const l of G.lines) l.life -= dt; G.lines = G.lines.filter((l) => l.life > 0);
  armTrailTick(dt);   // 12-13 盔甲翻滾留下的冰霜／火焰／孢子
}
// local keyboard / mouse / touch -> p.inp (the same shape a guest sends over the network)
function readLocalInput(p) {
  let mx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0), my = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (stick.id !== null) { mx = stick.dx; my = stick.dy; }
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  if (p.confT > 0) { mx = -mx; my = -my; }   // 12-05 藍量模式幽幽之王「幽幽詛咒」：上下左右顛倒（只在讀本機輸入時反轉一次，房客送出去的已經是反過的）
  const inp = p.inp; inp.mx = mx; inp.my = my; inp.fire = mouse.down || keys.has("j") || touchBtn.fire;
  inp.hasAim = false;
  if (G.usingMouse) { inp.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x); inp.hasAim = true; }
  if (p.autoFire && !inp.fire && G.enemies.some((e) => !e.dead && !(e.spawn > 0))) { inp.fire = true; inp.hasAim = false; }   // 12-18 主人：料理「金穗麵包」這局自動攻擊（沒按攻擊鍵時自己瞄最近的怪；按住就照滑鼠瞄）
  return inp;
}
function updatePlayer(P, dt) {   // P shadows the global on purpose: everything below is about this one player
  const { mx, my } = P.inp, m = Math.hypot(mx, my);
  P.mx = mx; P.my = my;
  P.inv -= dt; P.rollCdT -= dt; P.buffT -= dt;
  if (G.rollIntents) consumeRoll(P);
  if (G.R?.mana) {   // 12-05 主人：藍量模式冥想——不移動、不攻擊、不翻滾 1 秒後快速回藍；被打就中斷（hurtPlayer 歸零）
    const M = DATA.mana.meditate, still = m < 0.15 && !P.inp.fire && !(P.rollT > 0) && !(P.jumpT > 0);
  if (P.steady) { const was = P.steadyT ?? 0; P.steadyT = m < 0.15 && !(P.rollT > 0) && !(P.jumpT > 0) ? was + dt : 0; if (was < DATA.amp2.steady.t && P.steadyT >= DATA.amp2.steady.t) burst(P.x, P.y + 10, "#b8ffb0", 8); }   // 12-17 站樁準星（可以邊站邊打）
    P.medT = still ? (P.medT ?? 0) + dt : 0; P.medOn = P.medT >= M.delay && (P.mp ?? 0) < (P.maxMp ?? 0);
    if (P.medOn) { P.mp = Math.min(P.maxMp, P.mp + M.rate * dt); if (Math.random() < 0.3) G.parts.push({ x: P.x + (Math.random() - 0.5) * 26, y: P.y + 10, vx: 0, vy: -55, life: 0.6, c: Math.random() < 0.5 ? "#7ab8ff" : "#bfe2ff", s: 3 }); }
  }
  // 11-30 冰凍（不能移動、不能翻滾）、纏藤（不能移動）、灼燒（每秒扣血，翻滾滅火）
  P.frozenT = (P.frozenT ?? 0) - dt; P.freezeImmT = (P.freezeImmT ?? 0) - dt;
  if (P.grabId && !G.enemies.some((q) => q.id === P.grabId && !q.dead && q.st === "grab")) P.grabId = 0;
  if (P.burnT > 0) { P.burnT -= dt; P.burnTick = (P.burnTick ?? 0.5) - dt; if (Math.random() < 0.5) G.parts.push({ x: P.x + (Math.random() - 0.5) * 14, y: P.y - 4, vx: 0, vy: -60, life: 0.35, c: Math.random() < 0.5 ? "#ff8a2a" : "#ffd25a", s: 3 });
    if (P.rollT > 0 || P.lavaImmune) { P.burnT = 0; G.texts.push({ x: P.x, y: P.y - 26, t: "滅火！", c: "#7ad0ff", life: 0.7 }); } else if (P.burnTick <= 0) { P.burnTick = DATA.status.burnTick; hurtPlayer(1, "dot"); } }
  const stuck = P.frozenT > 0 || !!P.grabId;
  if (P.jumpT > 0) { jumpTick(P, dt); return; }   /* 12-04 反重力推進器：在空中不能移動、射擊，也不會被打 */
  if (P.rollT > 0) { P.rollT -= dt; move(P, P.rx * 520 * dt * (P.rollScale||1), P.ry * 520 * dt * (P.rollScale||1), "player"); G.parts.push({ x: P.x, y: P.y, vx: 0, vy: 0, life: 0.2, c: blessOn("thunder") ? "#ffe14a" : "#7ad0ff", s: 5 });
    if (blessOn("thunder") && NET.role !== "guest") {   // 12-05 雷霆步伐：翻滾撞到的敵人吃傷害（每次翻滾每隻只撞一次）
      P.rollHit = P.rollHit ?? []; const wd = DATA.weapons[P.weapons[P.wi]]?.dmg ?? 2;
      for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && !P.rollHit.includes(e.id) && dist(e, P) < e.r + P.r + 8) { P.rollHit.push(e.id); G.lines.push({ x0: P.x, y0: P.y, x1: e.x, y1: e.y, life: 0.15, c: "#ffe14a" }); withP(P, () => damageEnemy(e, DATA.trial.rollDmg * wd * P.dmgMul, false, true)); }
    } }
  else {
    P.rollHit = null;
    const fk = floorKind(P.x, P.y), slowF = (!P.frostImmune && (fk === "frost" || fk === "rime") ? 0.4 : 1) * (!P.frostImmune && P.slowT > 0 ? 0.55 : 1);
    const speed=P.speed*slowF*(P.ride?1.38:1);
    if (!stuck) move(P, mx * speed * dt, my * speed * dt, "player");
  }
  P.slowT -= dt; P.curseT = (P.curseT ?? 0) - dt; P.confT = (P.confT ?? 0) - dt; P.skillT -= dt; P.skillCd -= dt; P.rollDmgT -= dt;
  if (P.pet) petTick(P, dt);
  armPlayerTick(P, dt);   // 12-13 盔甲：翻滾痕跡、苔甲
  { const fk = floorKind(P.x, P.y);
    if (fk === "rime" && !P.frostImmune && P.rollT <= 0) { if (P.inv <= 0) G.texts.push({ x: P.x, y: P.y - 26, t: "凍傷！", c: "#9adfff", life: 0.7 }); hurtPlayer(1, "env"); }   // 12-07 二王大招冰封：站在結冰的外圈會一直受傷
    if ((fk === "frost" || fk === "rime") && !P.frostImmune && Math.random() < 0.3) G.parts.push({ x: P.x + (Math.random() - 0.5) * 16, y: P.y + 10, vx: 0, vy: -20, life: 0.4, c: "#cfefff", s: 3 });
    if (fk === "lava" && !P.lavaImmune && P.rollT <= 0) { if (P.inv <= 0) G.texts.push({ x: P.x, y: P.y - 26, t: "灼燒！", c: "#ff8a3a", life: 0.7 }); hurtPlayer(1, "env","flameward"); } }
  if (P.down) return;
  // aim: mouse on desktop, auto-aim on touch (or keyboard-only); guests send their own aim
  const tgt = P.inp.hasAim ? null : nearestEnemy();
  if (P.inp.hasAim) P.aim = P.inp.aim;
  else if (tgt) P.aim = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  else if (m > 0.2) P.aim = Math.atan2(my, mx);
  P.face = Math.cos(P.aim) >= 0 ? 1 : -1;
  // shield regen
  if (P.shield < P.maxShield) { P.shieldT -= dt * (hasSyn(P, "nofall") && lowHpP(P) ? 2 : 1);   /* 12-17 組合技「破釜沉舟」 */ if (P.shieldT <= 0) { P.shield++; P.shieldT = 1.2 * (P.armRegen ?? 1) / (P.enMend ?? 1); } }   /* 12-13 附魔「護盾修補」 */   /* 12-13 霜晶兩件：回復快 30% */
  G.rig?.tick(P,dt);
  G.forge?.tick(P,dt);
  shoot(dt); P.grazeMul=1;
  tickOrbs(P, dt);
  tickSpins(P, dt);   /* 12-07 環星儀：近戰迴旋斬／激光繞身掃 */
  // room exit
  if (!locked() && (G.PL.length < 2 || !P.down)) {   // 12-04 主人：連線時誰都可以帶隊出門（以前只有房主）
    let dir = null;
    if (P.y < 4) dir = "n"; else if (P.y > VH - 4) dir = "s"; else if (P.x < 4) dir = "w"; else if (P.x > VW - 4) dir = "e";
    // 12-05 主人：大家比較喜歡「一個人進戰鬥房全隊被拉進去」→ 拿掉 12-04 的門口等集合；非戰鬥房（已清完／商店／寶箱）各走各的
    if (dir && G.room.doors[dir]) { if (G.room.type === "start" && !G.guideOff && P === G.ME) { G.guideOff = true; try { localStorage.setItem("abyss_leftstart", "1"); } catch { } }   // 12-03 走出起始房間一次後就不再顯示指路箭頭
      const [dx, dy] = GEN.DIRS[dir]; const next = G.floorMap.get(GEN.key(G.room.x + dx, G.room.y + dy));
      if (G.PL.length > 1 && next.cleared) { soloMove(P, next, dir); return "moved"; }
      if (G.sub) { G.pullTo = [next, dir]; return "room"; }   // 在算別間時不能直接換，回到房主那間再拉全隊
      G.fade = 0.25; goRoom(next, dir); return "room"; }
  }
}
// 依原順序移除過期項目。命中時可能新增裂變彈／觸發模組，等整輪結束才整理。
function compactLive(list) {
  let write = 0;
  for (let read = 0; read < list.length; read++) {
    const obj = list[read];
    if (!(obj.life > 0)) continue;
    if (write !== read) list[write] = obj;
    write++;
  }
  if (write !== list.length) list.length = write;
}
function updateWorld(dt) {
  // enemies (each one chases / shoots at the nearest standing player)
  for (const e of G.enemies) if (!e.dead) try {   // 12-03 單隻怪出錯：記錄錯誤；一般怪連錯 3 次就移除（不給獎勵），Boss 只跳過這一格
    G.P = nearestPL(e) ?? G.ME;
    const wsh = G.room.wrapY && anomShift(e, G.P);   // 12-15 無限迴廊：往繞邊界比較近的那邊追
    updateEnemy(e, (blessOn("sands") ? dt * DATA.trial.sands : dt) * (G.room.anom ? anomK(e) : 1));
    if (wsh) anomUnshift(e);   // 12-05 時之沙：敵人整體變慢
    if (!e.dead && e.spawn <= 0 && e.d.touch) for (const p of G.PL) if (p.pet && here(p) && dist(e, p.pet) < e.r + p.pet.r && (p.pet.inv ?? 0) <= 0) { petHurt(p, e.d.touch); p.pet && (p.pet.inv = 0.6); }
    // 12-01 藍量模式：沒 MP 的玩家碰到怪＝衝撞；翻滾中撞 ×2
    // 12-03 主人：衝撞改良——先算衝撞再算接觸傷害；撞中後 ram.inv 秒不吃接觸傷害、把怪撞飛（Boss 不飛）、回 ram.mp 點 MP
    if (G.R.mana && !e.dead && e.spawn <= 0) for (const p of alivePL()) if ((p.mp ?? 0) < 1 + DATA.mana.ram.mp && dist(e, p) < e.r + p.r + 2) {
      e.ramT = e.ramT || {}; if ((e.ramT[p.id] ?? 0) > G.R.t) continue; const RM = DATA.mana.ram; e.ramT[p.id] = G.R.t + RM.cd;
      const dmg = (RM.base + RM.perDepth * (G.R.depth - 1)) * (p.dmgMul || 1) * (p.rollT > 0 ? RM.rollMul : 1);
      p.ramUntil = G.R.t + RM.inv;
      withP(p, () => { e.ramKill = true; damageEnemy(e, dmg, p.rollT > 0, true); if (!e.dead) e.ramKill = false; G.texts.push({ x: e.x, y: e.y - e.r - 8, t: p.rollT > 0 ? "💥 翻滾衝撞！" : "衝撞", c: "#9ad8ff", life: 0.5 }); });
      if (!e.dead && !e.boss) { const d = dist(e, p) || 1; move(e, (e.x - p.x) / d * RM.push, (e.y - p.y) / d * RM.push, "walk"); }
      p.mp = Math.min(p.maxMp, (p.mp ?? 0) + RM.mp);
    }
    if (!e.dead && e.spawn <= 0 && e.d.touch && !e.bh) for (const p of alivePL()) if (!remoteHit(p) && (G.room.wrapY ? wdist(e, p) : dist(e, p)) < e.r + p.r - 2 + (e.reach ?? 0) && !(G.R.mana && (p.ramUntil ?? 0) > G.R.t)) withP(p, () => { if (hurtPlayer(e.d.touch) && !p.down) { if (e.curse) p.curseT = 3; ghostCurse(p, e); } });   // 12-03 衝撞後短暫不吃接觸傷害
  } catch (err) { anaErr("enemy:" + (e.type || "?"), err); e.errN = (e.errN || 0) + 1; if (!e.boss && e.errN >= 3) e.dead = true; }
  G.P = G.ME;
  // 12-03 主人：藍量模式房間藍晶——戰鬥房打超過 crystal.every 秒，有人 MP 偏低就在房裡長出一顆藍晶（每房最多 max 顆）
  if (G.R.mana && !G.room.cleared && G.enemies.some((q) => !q.dead)) {
    const C = DATA.mana.crystal; G.room.mpT = (G.room.mpT ?? 0) + dt;
    if (G.room.mpT >= C.every && (G.room.mpN ?? 0) < C.max && alivePL().some((p) => (p.mp ?? 0) < C.need)) {
      G.room.mpT = 0;
      for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (hits(x, y, 14, "player") || G.enemies.some((q) => !q.dead && Math.hypot(q.x - x, q.y - y) < 80)) continue;
        G.room.mpN = (G.room.mpN ?? 0) + 1; G.pickups.push({ kind: "mp", crystal: true, n: C.n, x, y, r: 13 }); burst(x, y, "#4a8aff", 16); G.texts.push({ x, y: y - 30, t: "🔷 地上長出了藍晶！", c: "#9ac8ff", life: 1.6 }); break; }
    }
  }
  // keep enemies from stacking
  for (let i = 0; i < G.enemies.length; i++) for (let j = i + 1; j < G.enemies.length; j++) {
    const a = G.enemies[i], b = G.enemies[j]; if (a.dead || b.dead) continue;
    const mn = a.r + b.r;
    if (Math.abs(a.x - b.x) >= mn || Math.abs(a.y - b.y) >= mn) continue;
    const d = dist(a, b);
    if (d > 0 && d < mn) { const push = (mn - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (!a.boss) move(a, -ux * push, -uy * push, "walk"); if (!b.boss) move(b, ux * push, uy * push, "walk"); }
  }
  G.enemies = G.enemies.filter((e) => !e.dead);
  if (!G.room.cleared && !G.enemies.length && (G.room.curse || G.room.waves) && G.room.wave < (G.room.waves || 3)) { G.room.wave++; spawnWave(G.room, G.room.wave); banner(`${G.room.waves ? "⟁" : "☠"} 第 ${G.room.wave} / ${G.room.waves || 3} 波`); SFX.door(); }   /* 12-15 失序世界最後一間也是好幾波 */
  if (!G.room.cleared && !G.enemies.length) {
    G.room.cleared = true; SFX.door(); loreRoomCleared(G.room); if (G.room.type === "normal") coach("door", "💡 門開了：走到門口去下一間，右上角小地圖看得到還沒去過的房間"); for (const q of alivePL()) playFx(q.skin, "clear", q.x, q.y); if (G.room.curse) stAdd("curse");
    for (const q of G.PL) if (q.pet) q.pet.hp = Math.min(q.pet.maxHp, q.pet.hp + Math.ceil(q.pet.maxHp / 2));
    if (G.R.mana && G.room.type !== "start") for (const q of alivePL()) { q.mp = Math.min(q.maxMp, (q.mp ?? 0) + DATA.mana.room); G.texts.push({ x: q.x, y: q.y - 34, t: `+${DATA.mana.room} MP（清房）`, c: "#7ab8ff", life: 1 }); }   // 12-01
    trialCleared(G.room);   // 12-05 試煉之間
    G.variety?.offer();
    armRoomClear();   // 12-13 苔石守衛兩件：清房回血
    if (G.room.type === "normal") farmSeedRoll(false);   // 12-18 田園：清房有機率掉種子
    if (G.room.curse) { const n = Math.round(3 * G.R.mult); G.R.crystals += n; G.pickups.push({ kind: "chest", x: VW / 2, y: VH / 2 - 30, r: 22 }); G.texts.push({ x: VW / 2, y: VH / 2 - 70, t: `詛咒解除！+${n}💎`, c: "#d8a8ff", life: 2 }); banner("☠ 詛咒房完成！打開寶箱"); }
    if (G.room.type === "normal" && Math.random() < 0.3) G.pickups.push({ kind: Math.random() < 0.5 * DF().heal * (G.R.healMul ?? 1) ? "heartsmall" : "coin", x: VW / 2, y: VH / 2, r: 9 });
    const sr = stageRelic(); if (sr && (G.R.endless || !hasRelic(sr)) && G.room.type === "normal" && Math.random() < 0.15) { G.pickups.push({ kind: "relic", id: sr, x: VW / 2, y: VH / 2 - 40, r: 16 }); banner(`${DATA.relics[sr].icon} 地上出現了「${DATA.relics[sr].name}」！`); }
    if (DF().roomRelic && G.room.type === "normal" && Math.random() < DF().roomRelic) { const rid = G.R.relicDeck.draw(G.R.rng, relicExclude()); if (rid && DATA.relics[rid]) { G.pickups.push({ kind: "relic", id: rid, x: VW / 2 - 40, y: VH / 2 + 30, r: 16 }); burst(VW / 2 - 40, VH / 2 + 30, "#ffe14a", 18); } }   // 12-03 究極簡單：清房掉遺物
    for (const [aid, A] of Object.entries(DATA.artifacts)) if (G.room.type === "normal" && !G.PL.some((q) => q.weapons.includes(aid)) && !G.pickups.some((q) => q.id === aid) && Math.random() < A.drop) { G.pickups.push({ kind: "weapon", id: aid, x: VW / 2 + 40, y: VH / 2 - 40, r: 16 }); burst(VW / 2 + 40, VH / 2 - 40, "#ff3a3a", 40); G.shake = Math.max(G.shake, 6); banner(`✦ 傳說中的神器出現了：${DATA.weapons[aid].name}！`); break; }   // 12-02 神器：清房時極低機率出現
  }
  // co-op: downed players get back up 1.5 s after the room is clear
  if (G.room.cleared && !G.enemies.length) for (const p of G.PL) if (p.down && here(p) && (p.downT = (p.downT ?? 0) + dt) > 1.5) { p.down = false; p.downT = 0; p.hp = Math.ceil(p.maxHp / 2); p.inv = 2; G.texts.push({ x: p.x, y: p.y - 30, t: `✚ ${p.name} 復活`, c: "#7affc8", life: 1.6 }); SFX.pick(); }
  // bullets
  const sprout = (b) => { if (!b.seed || G.room.cleared || Math.random() >= b.seedP) return; const sc = G.enemies.filter((q) => !q.dead && q.type === b.seed).length; if (sc >= DATA.status.sproutCap || G.enemies.length >= 14 || hits(b.x, b.y, 9, "walk")) return; const s = addEnemy(b.seed, b.x, b.y, Math.random, { noElite: true }); s.spawn = 0.5; burst(b.x, b.y, "#7ad45a", 8); };   // 11-30
  const shots = G.bullets;
  for (const b of shots) {
    // bossDown 在迴圈中清空敵彈時，舊迭代器仍指向原陣列。已清掉的子彈不能再命中或發芽。
    if (b.own === "e" && shots !== G.bullets) continue;
    const bdt = (b.own === "e" && blessOn("sands") ? dt * DATA.trial.sands : dt) * (G.room.anom ? anomK(b) : 1);   // 12-15 失序世界：時間區   // 12-05 時之沙：敵人子彈變慢（射程不變）
    b.life -= bdt; G.P = b.pp ?? G.ME; if (b.life <= 0 && b.own === "e") { sprout(b); continue; }
    if (b.portal && b.life <= 0) { makePortal(b.x, b.y, b.pp); continue; }   /* 12-04 傳送槍：飛到盡頭開門 */
    if (b.bhole && b.life <= 0) { makeBhole(b.x, b.y, b.pp); continue; }   /* 12-05 引力干涉炮：飛到盡頭開黑洞 */
    if (b.wall && b.life <= 0) { makeWall(b.x, b.y); continue; }   /* 12-07 違建槍：飛到盡頭蓋牆 */
    if (b.orb) orbStep(b, bdt);   /* 12-07 遺物「環星儀」：繞著玩家轉（下面照常算撞牆、打怪）；12-09 幽幽之王吸收後它的子彈也會繞著它轉 */
    if (b.homing && b.own === "p" && !b.orb) {
      let t = null, bestSq = 260 * 260;
      for (const e of G.enemies) {
        if (e.dead || e.spawn > 0) continue;
        const d2 = distSq(b, e);
        if (d2 < bestSq && !b.hit.has(e)) { bestSq = d2; t = e; }
      }
      if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = cur + clamp(d, -b.homing * dt, b.homing * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
    const nx = b.x + b.vx * bdt, ny = b.y + b.vy * bdt;
    const tx = Math.floor(nx / T), ty = Math.floor(ny / T);
    if (b.homing && b.own === "e" && !b.orb) { let t = null, bd = 900; for (const q of G.PL) { if (q.down || !here(q)) continue; const d = dist(b, q); if (d < bd) { bd = d; t = q; } } if (t) { const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); const na = cur + clamp(d, -b.homing * dt, b.homing * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }   // 11-30 幽幽之王的追蹤彈
    if (b.wall && solidAt(tx, ty, "bullet")) { b.life = 0; const own = iceAt(tx, ty); if (own?.kind === "pwall") makeWall(nx, ny); else makeWall(b.x, b.y); continue; }   /* 12-07 違建槍：打到牆就蓋在牆前面那一格；打到自己蓋的牆＝補強 */
    if (b.bhole && solidAt(tx, ty, "bullet")) { b.life = 0; makeBhole(b.x, b.y, b.pp); continue; }   /* 12-05 引力干涉炮：打到牆開黑洞 */
    if (b.portal && solidAt(tx, ty, "bullet")) { b.life = 0; makePortal(b.x, b.y, b.pp); continue; }   /* 12-04 傳送槍：打到牆／掩體開門（用撞牆前的位置） */
    if ((!(b.phase && b.own === "e") || G.room.grid[ty]?.[tx] === 6) && solidAt(tx, ty, "bullet")) {   /* 12-04 穿牆彈也會被 Boss 房掩體擋下 */
      if (G.room.grid[ty]?.[tx] === 2 && b.own === "p") { const k = tx + "," + ty; G.room.crateHp[k] = (G.room.crateHp[k] ?? 6) - b.dmg; if (G.room.crateHp[k] <= 0) breakCrate(tx, ty); }
      if (b.own === "e") { const pw = iceAt(tx, ty); if (pw?.kind === "pwall") { pw.hp -= 1; burst(nx, ny, "#e88464", 3); if (pw.hp <= 0) { pw.life = 0; pw.gone = true; burst(tx * T + 20, ty * T + 20, "#e88464", 14); G.texts.push({ x: tx * T + 20, y: ty * T - 6, t: "被打垮了", c: "#ffcf6a", life: 0.8 }); } } }   /* 12-07 違建槍的牆：敵人子彈每打一下扣 1 */
      if (b.own === "p") { const iw = iceAt(tx, ty); if (iw && iw.kind === "icewall") { iw.hp -= b.dmg; if (iw.hp <= 0) { iw.life = 0; burst(tx * T + 20, ty * T + 20, "#bfefff", 12); } } }   // 12-07 玩家子彈打得碎二王的冰牆
      if (b.orb && b.bounce > 0) { b.bounce--; b.orb.w *= -1; continue; }   /* 12-07 環繞的子彈＋回彈彈簧：撞牆就反過來轉 */
      if (b.bounce > 0) { b.bounce--; if (b.own === "p") b.bounced = 1; if (solidAt(Math.floor(nx / T), Math.floor(b.y / T), "bullet")) b.vx *= -1; else b.vy *= -1; continue; }
      b.life = 0; if (b.own === "e") sprout(b); if (b.blast) explode(b.x, b.y, b.blast, b.dmg * 0.8, false, b.wid); else burst(b.x, b.y, b.color, 4); continue;
    }
    b.x = nx; b.y = ny;
    if(b.own==="e")for(const p of G.PL)if(here(p))G.variety?.pass(b,p);
    if (G.room.anom) anomBullet(b);   // 12-15 失序世界：迴廊換邊、裂縫轉彎
    if (b.own === "p") {
      for (const e of G.enemies) {
        if (e.dead || e.spawn > 0) continue;
        if ((G.room.wrapY ? wdist(e, b) < e.r + b.r : hitCircle(e, b, e.r + b.r)) && !b.hit.has(e)) {   /* 12-15 無限迴廊：隔著上下邊界也打得到 */
          b.hit.add(e);
          if (b.bhole) { b.life = 0; artHit(e, G.P); makeBhole(b.x, b.y, b.pp); break; }   /* 12-05 引力干涉炮：打到敵人開黑洞，不受傷 */
          if (b.wall) { b.life = 0; artHit(e, G.P); makeWall(b.x, b.y); break; }   /* 12-07 違建槍：打到敵人就蓋在牠那一格（牆好了會把牠推開），不受傷 */
          if (b.portal) { b.life = 0; artHit(e, G.P); makePortal(b.x, b.y, b.pp); break; }   /* 12-04 傳送槍：打到敵人開門，不受傷 */
          if (b.blast) { explode(b.x, b.y, b.blast, b.dmg, false, b.wid); b.life = 0; break; }
          damageEnemy(e, b.dmg, b.crit, true, b);
          if (G.R.modRun && !b.modB && (b.pp ?? G.ME) === G.ME) modFire("bhit", { who: "player", e, dmg: b.dmg });   /* 12-04 積木模組「我的子彈打中敵人時」（模組自己射的子彈不算，避免連鎖） */
          const hsOk = performance.now() - (G.hsLast || 0) > 150; if (hsOk) G.hsLast = performance.now();   /* 12-05 F050 大陸玩家：移速忽快忽慢＝連射時每一發命中都進慢動作，整個遊戲（含玩家）一直被拖慢 → 玩家不吃停頓（15_main slowK），停頓最多每 0.15 秒一次 */ if (!CTRL.feel) { if (hsOk) G.hitstop = Math.max(G.hitstop, 0.015); } else { const F = DATA.feel.hit; if (hsOk || b.crit) G.hitstop = Math.max(G.hitstop, b.crit ? F.critStop : F.stop); G.shake = Math.max(G.shake, F.shake * (b.crit ? 2 : 1)); burst(b.x, b.y, b.crit ? "#ffd25a" : "#fffbe0", b.crit ? F.spark * 2 : F.spark); if (b.crit) burst(b.x, b.y, "@crit", 1); e.pop = F.pop;
            { const now = performance.now(); if (now - (G.hitSndT ?? 0) > 45) { G.hitSndT = now; beep(b.crit ? 900 : 520, 0.035, "square", 0.03, -300); } }   /* 12-03 打擊感：爆擊多停一下＋小擊退（每隻怪 0.15 秒最多推一次，免得連射把怪推到動不了） */
            if (!e.dead && (e.knT ?? 0) <= G.R.t) { e.knT = G.R.t + 0.15; const sp = Math.hypot(b.vx, b.vy) || 1, k = e.boss ? F.bossKnock : e.elite ? F.eliteKnock : F.knock; if (k > 0) move(e, b.vx / sp * k, b.vy / sp * k, e.d?.ghost ? "ghost" : "walk"); } }
          if (b.chain > 0) { let from = e, dmg = b.dmg * 0.7; const done = new Set([e]); for (let c = 0; c < b.chain; c++) { let nxt = null, bd = 170; for (const q of G.enemies) { if (q.dead || q.spawn > 0 || done.has(q)) continue; const d = dist(from, q); if (d < bd) { bd = d; nxt = q; } } if (!nxt) break; done.add(nxt); G.lines.push({ x0: from.x, y0: from.y, x1: nxt.x, y1: nxt.y, life: 0.18, c: b.color }); damageEnemy(nxt, dmg, false, true, b); from = nxt; dmg *= 0.8; } }
          if (b.pierce-- <= 0) { b.life = 0; break; }
        }
      }
    } else if (!petHit(b)) for (const q of G.PL) { if (q.down || remoteHit(q) || !here(q)) continue; if (G.room.wrapY ? wdist(q, b) < q.r + b.r - 3 : hitCircle(q, b, q.r + b.r - 3)) { bulletHitPlayer(q, b); break; } }
  }
  G.P = G.ME;
  compactLive(G.bullets);
  if (G.bullets.length > 600) { let over = G.bullets.length - 600; G.bullets = G.bullets.filter((b) => !(over > 0 && b.own === "p" && over-- > 0)); }   // 12-03 防手機卡：玩家子彈太多時刪最舊的
  // pickups
  for (const it of G.pickups) {
    if (!validPickup(it)) { if (it) it.gone = true; continue; }   // 舊存檔中失效的武器／遺物／祝福
    if (it.kind === "safe") { it.t -= dt; if (it.t <= -0.3) it.gone = true; continue; }
    if (it.kind === "nuke") { it.t -= dt; if (it.t <= 0) { it.gone = true; G.shake = 20; burst(VW / 2, VH / 2, "#ff5a3a", 60); SFX.boom(); const zones = G.pickups.filter((q) => q.kind === "safe"); for (const p of alivePL()) if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r)) withP(p, () => { p.inv = 0; hurtPlayer(2); }); } continue; }
    if (it.kind === "fuse") {
      it.t -= dt; if (it.t > 0) continue; it.gone = true;
      G.shake = 22; burst(it.x, it.y, "#ffb04a", 60); SFX.boom(); G.fade = Math.max(G.fade, 0.12);
      let n = 0; for (const e of G.enemies) { if (e.dead || e.spawn > 0 || Math.hypot(e.x - it.x, e.y - it.y) > it.r + e.r) continue; burst(e.x, e.y, "#ff8a3a", 14); damageEnemy(e, e.boss ? e.maxHp * DATA.items.bomb.bossPct : (e.hp + (e.shield ?? 0)) * 3 + 999, false, true, { fork: true, item: true }); n++; }   // 11-30 只炸紅圈內
      for (const q of alivePL()) if (Math.hypot(q.x - it.x, q.y - it.y) < it.r + q.r) withP(q, () => hurtPlayer(2, "env"));
      G.texts.push({ x: it.x, y: it.y - 30, t: `💥 炸到 ${n} 隻`, c: "#ffb04a", life: 1.2 });
      continue;
    }
    if (it.kind === "ebomb") { it.t -= dt; if (it.t <= 0) { it.gone = true; G.shake = Math.max(G.shake, 7); burst(it.x, it.y, "#ff8a3a", 26); burst(it.x, it.y, "#ffd25a", 10); SFX.boom();
      for (const p of alivePL()) if (Math.hypot(p.x - it.x, p.y - it.y) < it.r + p.r) withP(p, () => { if (hurtPlayer(it.dmg) && !p.down && it.burn && !p.lavaImmune) { if (!(p.burnT > 0)) p.burnTick = 1.1; p.burnT = Math.max(p.burnT ?? 0, it.burn); G.texts.push({ x: p.x, y: p.y - 34, t: "🔥 灼燒！翻滾可以滅火", c: "#ff8a3a", life: 1.2 }); } });
      for (let ty = Math.floor((it.y - it.r) / T); ty <= Math.floor((it.y + it.r) / T); ty++) for (let tx = Math.floor((it.x - it.r) / T); tx <= Math.floor((it.x + it.r) / T); tx++) if (G.room.grid[ty]?.[tx] === 2) breakCrate(tx, ty); } continue; }   // 11-30 怪物的延遲炸彈
    if (it.kind === "warn") { it.t -= dt; if (it.t <= 0) { it.gone = true; if (it.lava) for (const p of alivePL()) if (!p.lavaImmune && p.rollT <= 0 && Math.hypot(p.x - it.x, p.y - it.y) < it.r + p.r) p.burnT = Math.max(p.burnT ?? 0, 2.5); if (it.lava) { const tx = Math.floor(it.x / T), ty = Math.floor(it.y / T); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) addTemp(tx + dx, ty + dy, "lava", 0, 2.5); } explode(it.x, it.y, it.r, 0, it.lava ? "lava" : true); } continue; }
    G.P = nearestPL(it) ?? G.ME; if (G.P.down) continue;
    const d = dist(G.P, it);
    // 12-06 主人（日本實況主建議）：清完房間金幣一律自動吸過來；金幣磁鐵改成戰鬥中也會吸
    if ((it.kind === "coin" || it.kind === "crystal" || it.kind === "mp" || (it.pull && it.kind === "heartsmall")) && (G.P.magnet || d < 90 || it.kind === "crystal" || it.kind === "coin" || it.pull) && (!locked() || it.pull || ((G.P.magnet || (G.P.en_lure && d<90*(1+G.P.en_lure))) && it.kind === "coin"))) { const a = Math.atan2(G.P.y - it.y, G.P.x - it.x), s = G.P.magnet ? 420 : 300; it.x += Math.cos(a) * s * dt; it.y += Math.sin(a) * s * dt; }
    if (it.kind === "altar" && !it.used && d >= G.P.r + it.r) it.hold = 0;   // 12-02 離開祭壇就重來
    if (it.kind === "trialgo" && !it.gone) { if (d < G.P.r + it.r) { it.hold = (it.hold ?? 0) + dt; if (it.hold >= DATA.trial.hold) trialAccept(it); } else it.hold = Math.max(0, (it.hold ?? 0) - dt * 2); continue; }   // 12-05 試煉法陣
    if (d < G.P.r + it.r) {
      if (it.kind === "coin") { for (const q of G.PL) q.coins++; it.gone = true; SFX.coin(); stAdd("coins"); }   // 12-06 主人：聯機不搶金幣——誰撿到，全隊每人各 +1（各自的錢包，跟單人一樣多）
      else if (it.kind === "lore") { it.gone = true; loreGain(it.id, true); }
      else if (it.kind === "armor") { it.gone = true; G.texts.push({ x: it.x, y: it.y - 30, t: "🛡 " + armName(it.id), c: DATA.gear.sets[String(it.id).split(".")[0]]?.col ?? "#fff", life: 1.4 }); SFX.pick(); }   // 12-13 掉落時已經存進帳號，這裡只是撿起來的動畫
      else if (it.kind === "crystal") { G.R.crystals += it.n * G.R.mult; it.gone = true; G.texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(it.n * G.R.mult)}💎`, c: "#7ae8ff", life: 1 }); SFX.pick(); }
      else if (it.kind === "heartsmall" && (G.P.hp < G.P.maxHp || (G.P.overheal > 0 && (G.P.shield || 0) < (G.P.maxShield || 0) + DATA.amp.overheal.cap * G.P.overheal))) { healP(G.P, 1); it.gone = true; SFX.pick(); }   /* 12-07 溢血護盾：滿血也撿得起來，變成護盾 */
      else if (it.kind === "mp" && (G.P.mp ?? 0) < G.P.maxMp) { const got = Math.min(it.n, G.P.maxMp - G.P.mp); G.P.mp += got; it.gone = true; G.texts.push({ x: it.x, y: it.y - 20, t: `+${Math.round(got)} MP`, c: "#7ab8ff", life: 0.9 }); SFX.pick(); }   // 12-01
      else if (it.kind === "spring" && !it.used) { it.used = true; for (const q of G.PL) if (!q.down) q.mp = q.maxMp; stAdd("springs"); burst(it.x, it.y, "#7ab8ff", 30); banner("💧 喝了魔力泉，MP 全滿！"); SFX.pick(); }   // 12-01
      else if (it.kind === "altar" && !it.used) { it.hold = (it.hold ?? 0) + dt; if (it.hold >= DATA.altar.hold) { it.used = true; it.hold = 0; G.R.altar = G.R.depth; burst(it.x, it.y, "#ff3a4a", 40); burst(it.x, it.y, "#ffd25a", 16); G.shake = Math.max(G.shake, 8); G.fade = Math.max(G.fade, 0.1); SFX.boom(); banner("☠ 你接受了貪婪的詛咒：這層怪物更強，Boss 結晶 ×2！"); } }   // 12-02 貪婪祭壇（只有房主在算，客人看快照）
      else if (it.kind === "bombitem") { it.gone = true; G.pickups.push({ kind: "fuse", x: it.x, y: it.y, r: DATA.items.bomb.r, t: DATA.items.bomb.fuse }); banner("💣 炸彈點燃了！紅圈內的怪會被炸，你快離開紅圈！"); beep(300, 0.2, "square", 0.05, 400); }
      else if (it.kind === "magnetitem") { it.gone = true; let n = 0; for (const q of G.pickups) if (["coin", "crystal", "heartsmall", "mp"].includes(q.kind)) { q.pull = true; n++; } G.texts.push({ x: G.P.x, y: G.P.y - 30, t: `🧲 吸取 ${n} 個`, c: "#7ad0ff", life: 1 }); SFX.pick(); }
    }
  }
  G.P = G.ME;
  tickDrones(dt);
  portalTick(dt);   /* 12-04 傳送槍 */
  bholeTick(dt);   /* 12-05 引力干涉炮 */
  if (!G.sub) modTick(dt);   // 12-03 積木模組
  if (!G.R || !G.ME) return;   /* 12-04 測試發現：模組局打完 modEnd 會把 G.R／G.ME 清掉，這一格後面的程式不能再跑（以前會噴 TypeError） */
  if (G.room.cleared && G.room.lore && !G.room.lore.placed && !G.room.lore.tgt) loreRoomCleared(G.room);   // story note for a room cleared any way
  G.room.items = G.pickups = G.pickups.filter(validPickup);
  if(G.R.sys&&G.room.bossLoot)G.restoreChests?.();
  // fx
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  compactLive(G.parts); if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
  for (const t of G.texts) { t.life -= dt; t.y -= 30 * dt; } compactLive(G.texts);
  if (G.sub) return;   // 12-05 在算別間：畫面抖動、提示字只跟房主自己那間
  G.shake = Math.max(0, G.shake - 40 * dt); if (!G.ftl || G.bannerTxt === G.ftlBn) G.bannerT -= dt; /* 12-06 大關標題播放時，其他橫幅先等它播完 */ G.fade = Math.max(0, G.fade - dt);
  updateHint(nearItem());
}
let hintColor = "";
function updateHint(hint) {
  if(!hint&&G.rig?.near(G.ME)){ $("bUse").classList.add("on"); updateUiText($("hintTxt"),isTouch?"互動騎乘霜狼":"E · 騎乘霜狼");return;}
  $("bUse").classList.toggle("on", !!hint);
  const rarity = hint && itemRarity(hint), el = $("hintTxt"), color = rarity ? rarity.col : "";
  updateUiText(el, hint ? (rarity ? `【${rarity.tag}】` : "") + itemLabel(hint) + (isTouch ? "　按「互動」" : "　按 E") : "");
  if (color !== hintColor) { el.style.borderColor = color; hintColor = color; }
}
function itemLabel(it) {
  const pr = it.price ? `　💰${it.price}` : "";
  if (it.kind === "weapon" && DATA.weapons[it.id]?.artifact) { const w = DATA.weapons[it.id]; return `✦ ${w.name}：${w.desc}（${w.note}）${pr}`; }   // 12-02 神器
  if (it.kind === "weapon") { const w = DATA.weapons[it.id], tag = w.laser ? "瞬發激光、穿透整條直線" : w.shuriken ? `穿牆、${w.dur} 秒內每 ${w.zap} 秒電擊 ${w.zapN} 個敵人` : w.orbit ? `${w.orbs} 顆光球環繞 ${w.dur} 秒、可擋子彈、換武器也持續` : w.melee ? "近戰、可斬斷子彈" : w.chain ? `連鎖 ${w.chain} 個敵人` : w.spinup ? "越射越快" : w.ignite ? "點燃敵人" : w.chill ? "命中緩速" : w.bounceW ? `反彈 ${w.bounceW} 次` : w.pierce ? `穿透 ${w.pierce}` : ""; return `${it.trialQuit ? "⚔ 拿走＝結束試煉：" : ""}${w.name}（傷害 ${w.dmg}×${w.count}、射速 ${w.rate}${tag ? "、" + tag : ""}）${pr}`; }
  if (it.kind === "relic") return `${DATA.relics[it.id].icon} ${DATA.relics[it.id].name}：${DATA.relics[it.id].desc}${pr}`;
  if (it.kind === "heart") return `回復 2 點生命${pr}`;
  if (it.kind === "chest") return "寶箱：三選一遺物";
  if (it.kind === "bless") { const B = DATA.trial.bless[it.id]; return B ? `${B.icon} ${B.name}：${B.desc}（全隊，到下一層結束）` : ""; }   // 12-05 試煉之間
  if (it.kind === "reroll") {
    const now = rerollCost(), next = rerollCost({rerollN: (G.room.rerollN ?? 0) + 1});
    const coins = G.P.coins - now.coins, crystals = Math.floor(G.R.crystals - now.crystals);
    const balance = coins < 0 || crystals < 0 ? `還缺 💰${Math.max(0, -coins)} 💎${Math.max(0, -crystals)}` : `剩餘 💰${coins} 💎${crystals}`;
    return `刷新 💰${now.coins} 💎${now.crystals}　${balance}　下次 💰${next.coins} 💎${next.crystals}`;
  }
  if (it.kind === "npc") { const L = npcLines(it.id); return it.id === "xh" ? "🔒 鎖匠學徒 小禾：說話" : it.id === "cat" ? "🐱 麻糬：摸摸看" : `${L?.who ?? "鄰居"}：聊天`; }
  if (it.kind === "portal" && G.R.sys) return sysPortalTxt();   // 12-09
  if (it.kind === "portal") return riftAvail() && !G.R.sys ? (G.R.endless ? "傳送門：撤離、繼續深入或進入失序世界" : "傳送門：通關或進入失序世界") : G.R.floor === 3 && G.R.ghostAt !== G.R.depth ? (G.R.endless ? "傳送門：撤離、繼續深入或挑戰幽幽之王" : "傳送門：通關或挑戰幽幽之王") : !G.R.endless && G.R.floor >= 3 ? "離開深淵（通關）" : "傳送門：撤離或繼續深入";
  return "";
}

export { bulletHitPlayer, compactLive, readLocalInput, update, updateHint };
