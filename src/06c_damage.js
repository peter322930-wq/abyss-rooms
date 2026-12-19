import { CTRL, G, LANG, RH, RW, T, TAU, clamp, cx, isTouch } from './00_setup.js';
import { SFX, beep } from './02_audio.js';
import { DF, alivePL, banner, coach, hasSyn, scale, threat, withP } from './04_run.js';
import { armDmgK, armHurt, armKill } from './04a_armor.js';
import { sysHit } from './04s_sys.js';
import { projDmg, projSync } from './04x_anomaly.js';
import { addEnemy } from './05_rooms.js';
import { distSq, hitCircle, hits, move } from './06a_collision.js';
import { bossDown } from './07_enemies.js';
import { simOn } from './08_player.js';
import { lorePlace, stAdd } from './09_story.js';
import { die, esc } from './11_panels.js';
import { NET } from './12_net.js';
import { modFire } from './16_mods.js';
function enemyShot(e, a, speed, dmg = 1, r = 6, color = "#ff5a8a", fx = {}) {
  const diff = DF();
  if (diff.bulletCap && G.bullets.length > diff.bulletCap) return;   // 12-09 系統模式：三隻王一起出招，畫面上的子彈太多就先不放（防手機卡）
  if (e.ghost) {   // 11-30 幽幽之王：吸收的天賦套在每一發子彈上；子彈太多就不放（防卡）
    if (G.bullets.length > DATA.ghost.bulletCap) return;
    if (e.extraShots && !fx.extra) for (let k = 1; k <= e.extraShots; k++) enemyShot(e, a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.14, speed, dmg, r, color, { ...fx, extra: true });
    dmg *= (e.dmgMul ?? 1) * (Math.random() < (e.critE ?? 0) ? 2 : 1);
    fx = { ...fx, phase: e.phaseShots, bounce: e.bounceN, homing: e.homingE, vamp: e.vamp, burnE: e.burnE, src: e.id, orbE: e.orbitE };
  }
  if (e.modPow) dmg = Math.max(1, Math.round(dmg * e.modPow));   // 12-03 積木模組「攻擊力 ×」
  // 兩軸共用這次射擊的倍率，保持乘法順序。敵彈不記穿透命中名單，反彈成玩家子彈時才會建立。
  const scaleK = scale().bullet, haste = e.hasteT > 0 ? 1.2 : 1;
  G.bullets.push({ phase: !!fx.phase, homing: fx.homing || 0, vamp: fx.vamp || 0, burnE: fx.burnE || 0, src: fx.src, slow: fx.slow ?? 0, freeze: fx.freeze || 0, seed: fx.seed, seedP: fx.seedP ?? 0, life2: fx.life, x: e.x, y: e.y, curse: e.curse ? 1 : 0, vx: Math.cos(a) * speed * G.R.bulletMul * scaleK * diff.bullet * haste, vy: Math.sin(a) * speed * G.R.bulletMul * scaleK * diff.bullet * haste, r, dmg, own: "e", life: fx.life ?? 4, color: fx.freeze ? "#eafcff" : fx.slow ? "#9adfff" : color, hit: null, pierce: 0, bounce: fx.bounce || 0 });
  if (fx.orbE) {   // 12-09 幽幽之王吸收了環星儀：子彈不往前飛，改成繞著它轉（跟著它移動；撞牆照樣消失，吸了回彈就反過來轉，吸了尋蹤半徑會貼向玩家）
    const b = G.bullets[G.bullets.length - 1], O = DATA.ghost.orbit, v = Math.hypot(b.vx, b.vy) || speed, R = clamp(v * O.rK, O.rMin, O.rMax);
    b.orb = { a, r: e.r ?? 18, R, w: clamp(v / R, O.wMin, O.wMax), lap: 0, eid: e.id, v };
    b.life *= O.life + O.lifePer * fx.orbE;
  }
}
function hurtPlayer(n, src = "mob", ward = "") {
  if (G.R?.god) return;   // 12-07 創造模式（只在特效測試網址有入口，15_main.js）：無敵
  if (src === "mob") coach("roll", isTouch ? "💡 被打到了？按翻滾鍵（藍色雙箭頭），翻滾的時候不會受傷" : "💡 被打到了？按空白鍵翻滾，翻滾的時候不會受傷");   // 12-03 第一局小提示
  if (G.P.inv > 0 || G.P.rollT > 0 || G.P.jumpT > 0 || G.P.down || !simOn()) return;   /* 12-04 反重力推進器在空中不會被打 */
  const guard=G.P["en_"+(src==="dot"?"flameward":ward)]||0;
  if(n>0&&((guard&&Math.random()<guard)||(src==="mob"&&G.P.en_evade&&Math.random()<G.P.en_evade))){
    G.P.inv=.35;burst(G.P.x,G.P.y,"#8edcff",12);return;
  }
  globalThis.window?.MoonSkins?.hit(G.P, G.R);
  G.P.medT = 0;   // 12-05 被打中斷冥想
  if ((G.P.mossSh ?? 0) > 0 && src !== "dot" && n > 0) { G.P.mossSh = 0; G.P.inv = 0.6; burst(G.P.x, G.P.y, "#8ad07a", 16); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: "🌿 苔甲擋下", c: "#a8e07a", life: 0.8 }); SFX.hit(); return; }   // 12-13 苔石守衛三件
  if ((G.P.gold ?? 0) > 0 && src !== "dot" && n > 0) { G.P.gold--; G.P.inv = 0.6; burst(G.P.x, G.P.y, "#ffd25a", 14); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: `🛡 金身擋下（剩 ${G.P.gold}）`, c: "#ffd25a", life: 0.8 }); SFX.hit(); return; }   // 12-05 試煉祝福「金身」
  if ((G.P.prot ?? 0) > 0 && src !== "dot" && n > 0 && Math.random() < G.P.prot) { G.P.inv = 0.5; burst(G.P.x, G.P.y, "#c89aff", 10); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: "✨ 保護擋下", c: "#d8b0ff", life: 0.7 }); return; }   // 12-13 附魔「保護」
  if (G.P.metro) G.P.metroN = 0;   // 12-17 節拍器：被打到歸零
  if (G.P.blank > 0 && n > 0 && src !== "dot") blankPulse(G.P);   // 12-17 空包彈（不擋這一下，只清彈＋震開）
  /* 11-30 受傷手機震動：12-03 改成在 14c feelTick 偵測自己掉血時震（房客也會震） */
  // 11-29 owner: endless from floor 10 on - every monster hit also costs 1 coin and 1 of this run's crystals
  if (src === "mob" && G.R.endless && G.R.depth >= 10) { const c = G.P.coins > 0, k = G.R.crystals >= 1; if (c) G.P.coins--; if (k) G.R.crystals = Math.max(0, G.R.crystals - 1); if (c || k) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: `${c ? "-1💰 " : ""}${k ? "-1💎" : ""}`, c: "#ffb84a", life: 0.9 }); }
  if (n > 0 && src !== "dot") n = Math.ceil(n * (DATA.enemyDmgMul?.[G.R.floor - 1] ?? 1) * DF().dmg * threat().dmg * (src === "mob" && G.R.floor === 4 ? ghostAmp(G.P) : 1)) + scale().dmg;   /* 12-09 幽幽之王吸收的遠視鏡／貼臉拳套／背水一戰 */   // 12-01 ×依玩家強度
  { const PH = DATA.pctHit; if (n > 0 && src === "mob" && G.R.endless && G.R.depth >= PH.fromDepth) n += Math.ceil((G.P.baseMaxHp ?? 6) * (PH.base + PH.perLoop * (G.R.loop ?? 0)));   /* 12-04 用基礎血量算，堆血不吃虧 */ }   // 12-01 血越厚被打越痛   // 11-30 dot＝持續傷害（灼燒、藤蔓）每跳固定，不吃樓層／難度倍率   // 11-29 owner: harder - stage damage multiplier
  G.P.shieldT = G.P.shieldDelay; if (n > 0) sysHit(src);   // 12-09 系統任務：打守護者時被打中幾次
  if(G.rig?.hurt(G.P,n))return;
  const SB = DATA.armor.shieldBlock + (G.R.endless ? (DATA.armor.blockPerLoop ?? 0) * (G.R.loop ?? 0) : 0);   // 12-04 無盡模式每一輪護盾多擋 5
  // 12-01 每格護盾最多擋 SB 點；12-05 主人：護盾溢流——沒擋完的傷害接著用下一格，護盾全用完才扣血（至少用掉 1 格，跟以前一樣）
  const modHp0 = G.P.hp, sh0 = G.P.shield;   /* 12-05 積木模組「這一下的傷害」＝實際扣掉的血 */
  if (G.P.shield > 0) { let left = n, used = 0; do { G.P.shield--; used++; left = Math.max(0, left - SB); } while (left > 0 && G.P.shield > 0); G.P.hp -= left; if (used > 1 || left > 0) G.texts.push({ x: G.P.x, y: G.P.y - 30, t: left > 0 ? `護盾 ×${used} 擋 ${n - left}，穿透 ${left}` : `護盾 ×${used} 擋下 ${n}`, c: "#7ad0ff", life: 0.7 }); } else { G.P.hp -= n; }
  if (src === "mob" && G.R.floor === 4 && !G.R.stolen && Math.random() < DATA.ghost.steal && G.enemies.some((q) => q.ghost && !q.dead)) stealWeapon(G.P);   // 11-30
  { const MD = DATA.mana.drain; if (src === "mob" && G.R.mana && MD.floors.includes(G.R.floor) && (G.P.mp ?? 0) > 0 && Math.random() < MD.chance) { const d = Math.min(G.P.mp, MD.amount); G.P.mp -= d; G.texts.push({ x: G.P.x, y: G.P.y - 46, t: `💧 MP -${d}`, c: "#7ab8ff", life: 1 }); burst(G.P.x, G.P.y, "#3a7aff", 8); } }   // 12-01 主人：藍量模式第二、三大關被怪打中 15% 扣 MP
  // 12-01 終焉難度：被怪打中會被傳送到房間裡的隨機位置（離怪物遠一點，不會卡牆）
  if (src === "mob" && DF().hitTp && G.P.hp > 0 && Math.random() < DF().hitTp) { for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (!hits(x, y, G.P.r ?? 12, "player") && G.enemies.every((q) => q.dead || Math.hypot(q.x - x, q.y - y) > 110) && G.bullets.every((b) => b.own === "p" || Math.hypot(b.x - x, b.y - y) > 90)) {   /* 12-04 也避開敵人子彈，不會被傳進彈幕連吃兩下 */ burst(G.P.x, G.P.y, "#c050ff", 14); G.P.x = x; G.P.y = y; burst(x, y, "#c050ff", 14); G.texts.push({ x, y: y - 36, t: "⟲ 被傳送了！", c: "#d8a8ff", life: 1 }); stAdd("doomTps"); break; } } }
  armHurt(sh0, src);   // 12-13 盔甲：荊棘反傷、霜晶冰爆
  if (src === "mob" && (G.P.enThorns ?? 0) > 0) {   // 12-13 附魔「尖刺」：對身邊 120 像素內的敵人造成 基礎傷害×倍數（基礎＝起始武器傷害×傷害倍率）
    const d = (DATA.weapons[DATA.start.weapon]?.dmg ?? 1) * G.P.dmgMul * G.P.enThorns; let k = 0;
    for (const e of G.enemies) if (!e.dead && e.spawn <= 0 && Math.hypot(e.x - G.P.x, e.y - G.P.y) < 120 + (e.r ?? 0)) { damageEnemy(e, d, false, "thorns"); k++; }
    if (k) burst(G.P.x, G.P.y, "#9adf5a", 10);
  }
  G.P.inv = 1; G.shake = 8; SFX.hurt();
  if (G.R.modRun && n > 0) { const d = Math.max(0, modHp0 - G.P.hp); modFire("hurt", { who: "player", dmg: d }); if (src === "mob") modFire("hitP", { who: "boss", dmg: d }); }   /* 12-03 積木模組；12-05 加「Boss 打中玩家時」 */
  burst(G.P.x, G.P.y, "#ff4a4a", 12);
  if (G.P.hp <= 0) {
    if(G.P.nightLife||(!G.P.fateUsed&&G.P.en_fate&&Math.random()<G.P.en_fate)){
      if(G.P.nightLife)G.P.nightLife=false;else G.P.fateUsed=true;
      G.P.hp=1;G.P.inv=2;burst(G.P.x,G.P.y,"#eebaff",35);return true;
    }
    if (G.P.phoenix) { G.P.phoenix = 0; G.P.hp = Math.ceil(G.P.maxHp / 2); G.P.inv = 2; burst(G.P.x, G.P.y, "#ff8a3a", 40); burst(G.P.x, G.P.y, "#ffd25a", 24); G.shake = Math.max(G.shake, 10); banner(`🪶 ${G.PL.length > 1 ? G.P.name + " 的" : ""}不死鳥之羽：浴火重生！`); return true; }   // 12-05 試煉祝福（只生效一次）
    if (G.P.revive > 0) { G.P.revive = Number(G.P.revive) - 1; G.P.hp = Math.ceil(G.P.maxHp / 2); G.P.inv = 2; banner(`✚ 復活！（還剩 ${G.P.revive} 次）`); for (const e of G.enemies.slice()) if (!e.boss && !e.dead) {
        e.hp -= 30; if (e.hp <= 0) killEnemy(e);
      }
      return true; }
    if (G.PL.length > 1) {   // co-op: you go down and come back when the room is cleared; the run ends only when everyone is down
      G.P.hp = 0; G.P.down = true; G.P.rollT = 0; G.P.inp.fire = false; burst(G.P.x, G.P.y, G.P.col, 30);
      G.texts.push({ x: G.P.x, y: G.P.y - 30, t: `${G.P.name} 倒下了`, c: "#ff8a8a", life: 1.6 });
      if (!G.PL.some((q) => !q.down)) die(); else   /* 12-13 修：分頭探索時 alivePL() 只看同一間，一人倒下會整隊結束 */ banner(`☠ ${G.P.name} 倒下了！清完這間房就會復活`);
      return;
    }
    die();
  }
  return true;   // 傷害判定通過，才套用這次攻擊的附加效果
}
function damageEnemy(e, dmg, crit, src, b) {
  if (e.dead || e.spawn > 0) return;
  if (e.boss && e.inv > 0) return;
  if(dmg>0)dmg=G.variety?.marked(e,dmg,src)??dmg;
  if (src === true && dmg > 0 && G.P.metro) G.P.metroN = Math.min(Math.ceil(DATA.amp2.metro.cap / DATA.amp2.metro.per), (G.P.metroN || 0) + 1);   // 12-17 節拍器：連續命中
  if (b?.bounced && dmg > 0 && hasSyn(G.P, "ricochet")) dmg *= DATA.amp2.syn.ricochet;   // 12-17 組合技「彈跳穿刺」
  if (src && dmg > 0 && !e.guard && !e.boss && guardNear(e)) dmg *= DATA.amp2.elite.guard.k;   // 12-17 精英「守護」：旁邊的怪比較耐打
  if (src === true && dmg > 0 && G.P.fork > 0 && !b?.fork && Math.random() < G.P.fork) forkShot(e, dmg, b);   /* 12-07 遺物「裂變晶核」 */
  let ampC = null; if (src === true && dmg > 0 && !b?.item) { const m = hitAmp(e); if (m.k !== 1) { dmg *= m.k; ampC = m.c; } }   /* 12-07 遺物：遠視鏡／貼臉拳套／存錢筒／背水一戰（炸彈道具不吃） */
  if (src === true && dmg > 0) dmg *= armDmgK(G.P);   // 12-13 熔岩魔裔三件：半血以下加傷
  if (src && dmg > 0) dmg *= e.boss ? (G.P.enSmite ?? 1) : (G.P.enBane ?? 1);   // 12-13 附魔：不死剋星／節肢剋星
  if (src && (G.P.enFire ?? 0) > 0 && !e.burnImm && Math.random() < G.P.enFire) e.burn = Math.max(e.burn ?? 0, 2.5);   // 12-13 附魔：火焰附加
  if (src && b?.chill && !e.frostImm) e.slowT = Math.max(e.slowT ?? 0, b.chill);   // 12-15 修：短緩速不蓋掉較長的
  if (src) freezeOn(e, G.P);   // 11-30: each extra 寒霜之心 freezes 30% longer
  let shAbs = 0; if (e.maxShield > 0) e.shRegen = 8;   /* 12-04 護盾：被打中就重新計時（以前不管有沒有被打，每 8 秒直接補滿） */
  if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; shAbs = a; if (e.shield <= 0) { burst(e.x, e.y, "#7ad0ff", 14); G.texts.push({ x: e.x, y: e.y - e.r - 10, t: "護盾破了！", c: "#7ad0ff", life: 0.8 }); } }
  if (src && e.reflect && (e.reflT ?? 0) <= 0 && Math.random() < e.reflect) { e.reflT = 0.35; enemyShot(e, Math.atan2(G.P.y - e.y, G.P.x - e.x), 260, 1, 6, "#ffffff"); }
  if (src && e.st === "grab") { e.hitsN = (e.hitsN ?? 0) + 1; e.grip = (e.grip ?? 0) + DATA.ai.vine.hitPow; }   // 11-30 掙扎值   // 11-30 纏藤怪：纏住玩家時被打中的次數（掙脫條件之一）
  if (e.projG && dmg > 0) dmg = projDmg(e, dmg);   // 12-15 失序世界的王：打投影只有一部分效果
  if (dmg > 0 || shAbs > 0) dmgRec(Math.min(Math.max(0, dmg), Math.max(0, e.hp)) + shAbs, Math.max(0, dmg) + shAbs, b);   // 12-16 傷害統計（不算溢出、算打掉的護盾）
  if (dmg > 0) stAdd("dmg", Math.min(dmg, Math.max(0, e.hp))); e.hp -= dmg; e.flash = 0.08;
  if (e.projG) projSync(e);   // 三個投影共用一條命
  if (e.twin && !e.twinDone && e.hp > 0 && e.hp <= e.maxHp * DATA.amp2.elite.twin.at) twinSplit(e);   // 12-17 精英「分身」
  if (G.R.modRun && e.boss && dmg > 0) modFire("hurt", { who: "boss", dmg });   /* 12-03 積木模組 */
  if (e.ghost && src) {   // 11-30 幽幽之王：玩家打中它有機會奪回武器；吸收了幻影披風會閃開
    if (G.R.stolen && Math.random() < DATA.ghost.retake) { returnWeapon("⚔ 奪回了"); stAdd("ghostRetakes"); }
    if (e.dodge && (e.dodgeCd ?? 0) <= 0 && Math.random() < e.dodge && e.hp > 0) { e.dodgeCd = 3; const a = Math.random() * TAU, x = e.x + Math.cos(a) * 110, y = e.y + Math.sin(a) * 110; if (x > 80 && y > 80 && x < G.room.grid[0].length * T - 80 && y < G.room.grid.length * T - 80) { burst(e.x, e.y, "#b8a8ff", 14); e.x = x; e.y = y; burst(x, y, "#b8a8ff", 14); } }
  }
  if (dmg <= 0 && shAbs > 0) G.texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: "🛡" + (Math.round(shAbs * 10) / 10), c: "#7ad0ff", life: 0.6 });   /* 12-04 打在護盾上：顯示藍色盾牌數字，不再顯示 0 */
  else G.texts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - e.r, t: crit ? "✦" + bigNum(dmg) : dmg >= 1e4 ? bigNum(dmg) : String(Math.round(dmg * 10) / 10), c: crit ? "#ffd25a" : ampC ?? "#fff", life: 0.6 });
  if (src && (G.P.burn || b?.ignite) && !e.burnImm) { e.burn = 2.5; }
  if (e.hp <= 0) killEnemy(e);
  if(src===true&&dmg>0&&G.P.en_thunder&&Math.random()<G.P.en_thunder){
    let from=e;
    const seen=new Set([e]);
    for(let j=0;j<2;j++){
      let to=null,best=190;
      for(const q of G.enemies)if(!seen.has(q)&&!q.dead&&q.spawn<=0){
        const d=Math.hypot(q.x-from.x,q.y-from.y);if(d<best){to=q;best=d;}
      }
      if(!to)break;
      seen.add(to);G.lines.push({x0:from.x,y0:from.y,x1:to.x,y1:to.y,c:"#94efff",life:.22});
      damageEnemy(to,dmg*.5,false,false);from=to;
    }
  }
}
function freezeOn(e, p) { if (p?.freezeHit && !e.frostImm && (e.freezeCd ?? 0) <= 0) { if (e.burn > 0 && !ICEF && hasSyn(p, "icefire")) iceFire(e, p); const fk = 1 + 0.3 * (Math.max(1, +p.freezeHit) - 1); e.frozenT = Math.max(e.frozenT ?? 0, (e.boss ? 0.3 : 0.8) * fk);   /* 12-15 修：短冰凍不蓋掉較長的 */ e.freezeCd = e.boss ? 3 : 1.6; } }
// 12-11 主人：不會造成傷害的神器（掃帚、傳送槍、違建槍、引力干涉炮、反重力推進器落地）碰到敵人時，也吃寒霜之心的冰凍和餘燼核心的燃燒
// （不扣血、不觸發其他命中效果；冰凍冷卻跟一般命中共用）。p＝用神器的那個玩家
function artHit(e, p) {
  if (!e || e.dead || e.spawn > 0 || !p) return;
  freezeOn(e, p);
  if (p.burn && !e.burnImm) e.burn = Math.max(e.burn ?? 0, 2.5);
}
// 12-07 遺物「裂變晶核」（主人設計）：玩家的攻擊打中敵人時有機率分裂成 DATA.fork.n 發，各自飛向附近別的敵人；
// 附近沒有別的敵人就往外飛一小段再繞回來打同一隻（打王也有用）。分裂出來的（b.fork）不會再分裂，炸彈道具也不會觸發。
// 12-07 主人選的遺物：打中敵人那一刻的傷害倍率（所有武器共用）。回傳 [倍率, 傷害數字的顏色]。
// 遠視鏡／貼臉拳套看「敵人離玩家多遠」（扣掉敵人半徑）；存錢筒看身上金幣；背水一戰看是不是殘血。數值在 DATA.amp。
function hitAmp(e) {
  const P = G.P, A = DATA.amp, A2 = DATA.amp2; if (!P || !(P.scope || P.knuckle || P.piggy || P.laststand || P.metro || P.opener || P.steady || P.soul)) return { k: 1, c: null };
  let m = 1, c = null; const c01 = (v) => Math.max(0, Math.min(1, v));
  if (P.scope || P.knuckle) { const d = Math.max(0, Math.hypot(e.x - P.x, e.y - P.y) - (e.r ?? 12));
    if (P.scope) { const k = c01((d - A.scope.from) / (A.scope.full - A.scope.from)); m += A.scope.max * P.scope * k; if (k > 0.5) c = "#9ad8ff"; }
    if (P.knuckle) { const k = c01((A.knuckle.far - d) / (A.knuckle.far - A.knuckle.near)); m += A.knuckle.max * P.knuckle * k; if (k > 0.5) c = "#ffb07a"; }
    if (hasSyn(P, "allrange")) m = Math.max(m, 1 + A2.syn.allrange); }   // 12-17 組合技「全距離」
  // 12-17 玩法多樣性第一批：節拍器（連續命中）、開場重擊（幾乎滿血的怪）、站樁準星（站著不動）、獵魂瓶（這局擊殺數）
  if (P.metro && P.metroN > 0) { const v = Math.min(A2.metro.cap * P.metro, A2.metro.per * P.metro * P.metroN); m += v; if (v >= A2.metro.cap * P.metro) c = c ?? "#ffe07a"; }
  if (P.opener && e.hp >= e.maxHp * A2.opener.hp) { m += A2.opener.dmg * P.opener; c = c ?? "#ffcf8a"; }
  if (P.steady && (P.steadyT ?? 0) >= A2.steady.t) { m += A2.steady.dmg * P.steady; c = c ?? "#b8ffb0"; }
  if (P.soul) m *= 1 + Math.min(A2.soul.cap, A2.soul.per * (P.soulK || 0));
  if (P.piggy) m *= 1 + piggyK(P);
  if (P.laststand && lowHpP(P)) { m *= 1 + A.laststand.dmg * P.laststand; c = "#ff7a7a"; }
  return { k: m, c };
}
// 12-09 主人：幽幽之王也吃得到遠視鏡／貼臉拳套／背水一戰（玩家有才吸）。距離＝被打的玩家離它多遠（扣掉它的半徑），殘血＝它的血量 ≤ 上限×pct；數值跟玩家共用 DATA.amp
function ghostLow(e) { return e.lastE > 0 && !e.dead && e.hp > 0 && e.hp <= e.maxHp * DATA.amp.laststand.pct; }
function ghostAmp(P) {
  const e = G.enemies.find((q) => q.ghost && !q.dead && (q.scopeE || q.knuckleE || q.lastE)); if (!e || !P) return 1;
  const A = DATA.amp, c01 = (v) => Math.max(0, Math.min(1, v)), d = Math.max(0, Math.hypot(e.x - P.x, e.y - P.y) - (e.r ?? 12)); let m = 1;
  if (e.scopeE) m += A.scope.max * e.scopeE * c01((d - A.scope.from) / (A.scope.full - A.scope.from));
  if (e.knuckleE) m += A.knuckle.max * e.knuckleE * c01((A.knuckle.far - d) / (A.knuckle.far - A.knuckle.near));
  if (ghostLow(e)) m *= 1 + A.laststand.dmg * e.lastE;
  return m;
}
function piggyK(P) { const A = DATA.amp.piggy; return P.piggy > 0 ? Math.min(A.cap + (hasSyn(P, "fortune") ? DATA.amp2.syn.fortune : 0), Math.floor((P.coins || 0) / A.per) * A.dmg) * P.piggy : 0; }
function lowHpP(p) { const L = DATA.amp.laststand; return !p.down && p.hp > 0 && p.hp <= Math.max(L.hp, Math.floor(p.maxHp * L.pct)); }
// 12-07 遺物「溢血護盾」：補血都走這裡。補到滿之後多出來的，有溢血護盾就變成額外的護盾（可以超過護盾上限 cap×個數 格；用掉不會自己補回來）。回傳實際補了幾點血。
function healP(p, n) {
  const got = Math.min(n, Math.max(0, p.maxHp - p.hp)); p.hp += got; const over = n - got;
  if (over > 0 && p.overheal > 0) { const cap = (p.maxShield || 0) + DATA.amp.overheal.cap * p.overheal, add = Math.min(Math.ceil(over), Math.max(0, cap - (p.shield || 0)));
    if (add > 0) { p.shield = (p.shield || 0) + add; G.texts.push({ x: p.x, y: p.y - 36, t: `💟 +${add} 護盾`, c: "#7ad0ff", life: 0.9 }); burst(p.x, p.y, "#7ad0ff", 8); } }
  return got;
}
function forkShot(e, dmg, b) {
  const F = DATA.fork, P = G.P, sz = 5 * Math.min(1.6, P.sizeMul || 1);
  const near = G.enemies.filter((q) => q !== e && !q.dead && !(q.spawn > 0) && hitCircle(q, e, F.reach)).sort((a, c) => distSq(a, e) - distSq(c, e));
  const base = b && (b.vx || b.vy) ? Math.atan2(b.vy, b.vx) : Math.atan2(e.y - P.y, e.x - P.x);
  for (let i = 0; i < F.n; i++) {
    const t = near[i], a = t ? Math.atan2(t.y - e.y, t.x - e.x) : base + (i % 2 ? -1 : 1) * (0.9 + 0.5 * Math.floor(i / 2)), off = (e.r ?? 12) + sz + 3;
    G.bullets.push({ x: e.x + Math.cos(a) * off, y: e.y + Math.sin(a) * off, vx: Math.cos(a) * F.speed, vy: Math.sin(a) * F.speed, r: sz, dmg: dmg * F.dmg, crit: false, own: "p", life: F.life, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: t ? F.homing : F.backHoming, blast: 0, color: F.color, hit: new Set(near.length ? [e] : []), pp: P, fork: true, wid: b?.wid });
  }
  burst(e.x, e.y, F.color, 8);
  { const now = performance.now(); if (now - (G.forkSndT ?? 0) > 90) { G.forkSndT = now; beep(1100, 0.05, "triangle", 0.03, 500); } }
}
// 11-30 幽幽之王奪武器：拿 2 把就奪走其中一把；只拿 1 把（不是開局手槍）就換成開局手槍；只剩開局手槍就不奪
function stealWeapon(p) {
  const S = DATA.start.weapon; let id, ph = false;
  if (p.weapons.length >= 2) { const i = Math.floor(Math.random() * p.weapons.length); id = p.weapons[i]; p.weapons.splice(i, 1); }
  else if (p.weapons[0] !== S) { id = p.weapons[0]; p.weapons = [S]; ph = true; }
  else return;
  p.wi = 0; p.fireT = 0.3; G.R.stolen = { pid: p.id, id, ph }; G.R.ghostSteals = (G.R.ghostSteals ?? 0) + 1;
  burst(p.x, p.y, "#b8a8ff", 20); G.texts.push({ x: p.x, y: p.y - 40, t: `👑 ${DATA.weapons[id].name} 被奪走了！打它有機會搶回來`, c: "#d8c8ff", life: 2 });
}
function returnWeapon(why) {
  const s = G.R.stolen; if (!s) return; G.R.stolen = null;
  const p = G.PL.find((q) => q.id === s.pid) ?? G.ME;
  if (s.ph && p.weapons.length === 1 && p.weapons[0] === DATA.start.weapon) p.weapons = [s.id];
  else if (p.weapons.length < 2 && !p.weapons.includes(s.id)) p.weapons.push(s.id);
  else G.pickups.push({ kind: "weapon", id: s.id, x: p.x + 30, y: p.y, r: 16 });
  p.wi = Math.min(p.wi, p.weapons.length - 1); burst(p.x, p.y, "#ffd25a", 18);
  G.texts.push({ x: p.x, y: p.y - 40, t: `${why} ${DATA.weapons[s.id].name}！`, c: "#ffd25a", life: 1.6 });
}
// ---------------------------------------------------------------- 12-17 玩法多樣性第一批（plans/variety_plan_20261217.md；數值在 DATA.amp2）
function baseDmgOf(p) { return (DATA.weapons[p?.weapons?.[p.wi]]?.dmg ?? 2) * (p?.dmgMul || 1); }
// 精英「守護」：範圍內有活著的守護精英，這隻怪受到的傷害變少（守護者自己不算）
function guardNear(e) { const R = DATA.amp2.elite.guard.r; for (const q of G.enemies) if (q.guard && q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < R) return true; return false; }
// 精英「分身」：血量掉到一半時分出一隻複製體（不帶精英詞綴、不會再分）
function twinSplit(e) {
  e.twinDone = 1; const T2 = DATA.amp2.elite.twin, a = Math.random() * TAU;
  const s = addEnemy(e.type, e.x + Math.cos(a) * (e.r + 14), e.y + Math.sin(a) * (e.r + 14), Math.random, { instant: true, noElite: true, noTp: true });
  s.spawn = 0; s.hp = s.maxHp = e.maxHp * T2.hp; s.twinOf = e.id; s.r = e.r * 0.85;
  burst(e.x, e.y, "#d8a8ff", 16); G.texts.push({ x: e.x, y: e.y - e.r - 20, t: "分身！", c: "#d8a8ff", life: 0.9 });
}
// 空包彈：每間房前 n 次被打到時，清掉敵彈（Boss 的也清）、把身邊的怪推開
function blankPulse(P) {
  const room = G.room; if (!room) return; room.blankN = room.blankN || {}; const used = room.blankN[P.id] ?? 0; if (used >= P.blank) return; room.blankN[P.id] = used + 1;
  const B = DATA.amp2.blank; let k = 0;
  for (let i = G.bullets.length - 1; i >= 0; i--) if (G.bullets[i].own === "e") { if (k++ < 40) burst(G.bullets[i].x, G.bullets[i].y, "#eaf6ff", 1); G.bullets.splice(i, 1); }
  for (const e of G.enemies) if (!e.dead && !e.boss && e.spawn <= 0) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < B.r + e.r) { const a = Math.atan2(e.y - P.y, e.x - P.x); move(e, Math.cos(a) * B.push, Math.sin(a) * B.push, e.d.ghost ? "ghost" : "walk"); } }
  burst(P.x, P.y, "#eaf6ff", 26); G.shake = Math.max(G.shake, 6); G.texts.push({ x: P.x, y: P.y - 46, t: "💨 空包彈！", c: "#eaf6ff", life: 1 }); beep(180, 0.12, "sine", 0.05, 600);
}
// 殉爆火藥：打倒的敵人小爆炸（不傷玩家、不會被別的殉爆再觸發同一隻）
let CHAIN = 0;
function chainBoom(e, P) {
  if (CHAIN > 6) return; const C = DATA.amp2.chain, d = C.k * baseDmgOf(P) * P.chainX; e.chainBoom = 1; CHAIN++;
  try { burst(e.x, e.y, "#ffb04a", 12); for (const q of G.enemies) if (q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < C.r + q.r) damageEnemy(q, d, false, "chain", { wid: "_etc" }); } finally { CHAIN--; }
  { const now = performance.now(); if (now - (G.chainSndT ?? 0) > 80) { G.chainSndT = now; beep(140, 0.08, "square", 0.04, -60); } }
}
// 組合技「冰火反應」：燃燒中的敵人被冰凍時炸開（ICEF 防止炸到的怪又觸發、無限連鎖）
let ICEF = false;
function iceFire(e, p) {
  const S = DATA.amp2.syn.icefire, d = S.k * baseDmgOf(p); burst(e.x, e.y, "#ff9a5a", 10); burst(e.x, e.y, "#bfefff", 10); ICEF = true; try {
  for (const q of G.enemies) if (q !== e && !q.dead && q.spawn <= 0 && Math.hypot(q.x - e.x, q.y - e.y) < S.r + q.r) damageEnemy(q, d, false, "icefire", { wid: "_etc" });
  if (!e.dead) damageEnemy(e, d, false, "icefire", { wid: "_etc" }); } finally { ICEF = false; }
}function killEnemy(e) {
  e.dead = true; G.variety?.transfer(e); if (G.R.modRun && !e.boss) modFire("kill", { who: "player" });   /* 12-03 積木模組 */ if (e.grabPid) { const p = G.PL.find((q) => q.id === e.grabPid); if (p && p.grabId === e.id) p.grabId = 0; e.grabPid = 0; } G.R.kills++; stAdd("kills"); if (G.R.diff === "doom") stAdd("doomKills"); if (e.elite) stAdd("elites"); burst(e.x, e.y, e.d.color, e.boss ? 60 : 16);   /* 12-07 主人：擊殺的煙雲（pixelfx poof）沒必要 → 拿掉，只留原本的方塊粒子 */ if (CTRL.feel) { G.shake = Math.max(G.shake, e.boss ? 14 : e.elite ? DATA.feel.kill.eliteShake : DATA.feel.kill.shake); G.hitstop = Math.max(G.hitstop, DATA.feel.kill.stop); burst(e.x, e.y, "#ffffff", DATA.feel.kill.spark); } else G.shake = Math.max(G.shake, e.boss ? 14 : 3); SFX.hit();
  if(!e.boss)G.forge?.loot(e);
  const coins = Math.round((e.d.coins ?? 1) * G.P.coinMul * (e.elite ? 2 : 1));
  for (let i = 0; i < coins; i++) G.pickups.push({ kind: "coin", x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, r: 7 });
  if (e.elite) G.pickups.push({ kind: "crystal", n: 1, x: e.x, y: e.y, r: 8 });
  if (Math.random() < 0.06 * DF().heal * (G.R.healMul ?? 1) && !e.boss) G.pickups.push({ kind: "heartsmall", x: e.x, y: e.y, r: 9 });
  // 11-29 owner: rare one-shot items - bomb (blows up every monster in the room, hurts you if you stay close) and magnet (pulls in all drops)
  if (!e.boss && Math.random() < 0.015) G.pickups.push({ kind: "bombitem", x: e.x + 8, y: e.y, r: 12 });
  if (!e.boss && Math.random() < 0.02) G.pickups.push({ kind: "magnetitem", x: e.x - 8, y: e.y, r: 12 });
  if (G.R?.mana) {   // 12-01 藍量模式：MP 球（一般 8%＋魔力磁石、菁英 30%、Boss 必掉大瓶）；魔力虹吸擊殺回 1
    const M = DATA.mana, ch = e.boss ? 1 : (e.elite ? M.dropElite : M.drop) + (G.P.mpDrop || 0);
    const pity = !e.boss && (G.R.mpDry = (G.R.mpDry ?? 0) + 1) >= M.pity;   // 12-03 保底：連續 M.pity 隻沒掉，這隻必掉
    if (pity || Math.random() < ch) (G.R.mpDry = 0, G.pickups.push({ kind: "mp", n: e.boss ? M.bossOrb : M.orb, x: e.x + (Math.random() - 0.5) * 20, y: e.y + (Math.random() - 0.5) * 20, r: e.boss ? 13 : 9 }));
    if (G.P.siphon > 0 && Math.random() < G.P.siphon && G.P.mp < G.P.maxMp) { G.P.mp = Math.min(G.P.maxMp, G.P.mp + 1); G.texts.push({ x: G.P.x, y: G.P.y - 22, t: "+1 MP", c: "#7ab8ff", life: 0.7 }); }
    if (e.boss && (G.P.mp ?? 0) < 1) stAdd("manaBoss0");
    if (e.ramKill) stAdd("ramKills");
    if (e.boss && e.ghost) stAdd("manaGhost");
  }
  if (G.R.bless?.id === "vamp" && !e.boss && !G.P.down && (G.P.hp < G.P.maxHp || G.P.overheal > 0) && (G.room.vampN ?? 0) < DATA.trial.vampMax) { G.room.vampN = (G.room.vampN ?? 0) + 1; healP(G.P, 1); G.texts.push({ x: G.P.x, y: G.P.y - 24, t: `🦇 +1❤（${G.room.vampN}/${DATA.trial.vampMax}）`, c: "#ff7a9a", life: 0.9 }); }   // 12-05 試煉祝福「吸血契約」
  if (Math.random() < G.P.lifesteal) { healP(G.P, 1); G.texts.push({ x: G.P.x, y: G.P.y - 20, t: "+1❤", c: "#ff7a9a", life: 0.8 }); }
  if (G.P.soul && !G.P.down) { G.P.soulK = (G.P.soulK || 0) + 1; if (G.P.soulK === Math.round(DATA.amp2.soul.cap / DATA.amp2.soul.per)) G.texts.push({ x: G.P.x, y: G.P.y - 40, t: "🏺 獵魂瓶裝滿了！", c: "#d8b0ff", life: 1.4 }); }   // 12-17 獵魂瓶
  if (G.P.chainX > 0 && !e.chainBoom) chainBoom(e, G.P);   // 12-17 殉爆火藥
  if (e.d.splitInto) for (let i = 0; i < 2; i++) { const s = addEnemy(e.d.splitInto, e.x + (i ? 10 : -10), e.y, Math.random, { instant: true, noElite: true }); s.spawn = 0; }
  if (e.deathBurst) for (let i = 0; i < e.deathBurst; i++) enemyShot(e, i / e.deathBurst * TAU, 160);
  armKill(e);   // 12-13 熔岩魔裔三件：擊殺小爆炸
  if (e.boss) { if (e.ghost) { G.R.ghostD = Math.max(G.R.ghostD ?? 0, G.R.depth); stAdd("ghostKills"); if (G.R.diff === "doom") stAdd("doomGhost"); if (!G.R.ghostSteals) stAdd("ghostNoSteal"); if ((e.absorbed ?? []).reduce((s, [, n]) => s + n, 0) >= 10) stAdd("ghostBig"); returnWeapon("👑 幽幽之王倒下，拿回了"); } bossDown(e); }
}
function explode(x, y, rad, dmgE, hurtsPlayer, wid) {   // wid＝12-16 傷害統計：哪把武器的爆炸（怪物自爆＝不算玩家的）
  const wb = wid ? { wid } : hurtsPlayer ? { wid: "_no" } : undefined;
  burst(x, y, "#ffb04a", 30); burst(x, y, "@boom", rad > 110 ? 2 : 1); G.shake = Math.max(G.shake, 10); SFX.boom();
  for (const t of G.temps) if (t.kind === "icewall" && t.warn <= 0 && t.life > 0 && Math.hypot(t.tx * T + 20 - x, t.ty * T + 20 - y) < rad + 20) { t.life = 0; burst(t.tx * T + 20, t.ty * T + 20, "#bfefff", 10); }   // 12-07 爆炸直接炸碎二王的冰牆
  if (dmgE > 0) for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < rad + e.r) damageEnemy(e, dmgE, false, true, wb);
  if (hurtsPlayer) for (const p of alivePL()) if (!(hurtsPlayer === "lava" && p.lavaImmune) && Math.hypot(p.x - x, p.y - y) < rad + p.r) withP(p, () => hurtPlayer(2, hurtsPlayer === "lava" ? "env" : "mob",hurtsPlayer==="lava"?"flameward":"blastward"));
  // crates in the blast break
  for (let ty = Math.floor((y - rad) / T); ty <= Math.floor((y + rad) / T); ty++) for (let tx = Math.floor((x - rad) / T); tx <= Math.floor((x + rad) / T); tx++) if (G.room.grid[ty]?.[tx] === 2) breakCrate(tx, ty);
}
function breakCrate(tx, ty) {
  G.room.grid[ty][tx] = 0; burst(tx * T + 20, ty * T + 20, "#a07a4a", 10); stAdd("crates");
  { const L = G.room.lore; if (L && L.where === "crate" && !L.placed && (!L.tgt || (L.tgt[0] === tx && L.tgt[1] === ty))) lorePlace(G.room, tx * T + 20, ty * T + 20); }
  const r = Math.random();
  if (G.R?.mana && Math.random() < DATA.mana.crate) G.pickups.push({ kind: "mp", n: DATA.mana.orb, x: tx * T + 20, y: ty * T + 20, r: 9 });   // 12-01 木箱 1% 掉 MP
  if (r < 0.35) G.pickups.push({ kind: "coin", x: tx * T + 20, y: ty * T + 20, r: 7 });
  else if (r < 0.35 + 0.07 * DF().heal * (G.R.healMul ?? 1)) G.pickups.push({ kind: "heartsmall", x: tx * T + 20, y: ty * T + 20, r: 9 });
  else if (r < 0.45) G.pickups.push({ kind: "weapon", id: G.R.weaponDeck.draw(G.R.rng, G.P.weapons) ?? DATA.start.fallbackDrop, x: tx * T + 20, y: ty * T + 20, r: 16 });
}
// 月影苔庭的暴擊、爆炸、拾取動畫。沿用 burst 事件與連線同步，可用 ?pfx=0 關閉。
const PFX = { on: (() => { try { const q = new URLSearchParams(location.search).get("pfx"); return q !== "0"; } catch (e) { return true; } })(),   /* 12-07 主人看過編號影片：四個都留、上正式版 → 預設開（?pfx=0 關） */
  list: /** @type {any[]} */ ([]), room: /** @type {any} */ (null), critT: 0, img: /** @type {any} */ ({}),
  def: /** @type {any} */ ({ crit: { w: 216, h: 136, n: 11, cols: 4, ax: 84, ay: 80, fps: 15 }, boom: { w: 224, h: 200, n: 13, cols: 5, ax: 112, ay: 100, fps: 15 }, pick: { w: 112, h: 108, n: 16, cols: 4, ax: 56, ay: 54, fps: 15 } }) };
if (PFX.on && typeof Image !== "undefined") for (const k in PFX.def) { const im = new Image(); im.src = `art/claude/pfx/${k}.png?v=202612181937`; PFX.img[k] = im; }
// 這個特效現在要不要放：沒開、沒這種、省電畫質不放暴擊、暴擊每 0.12 秒最多一個（連射暴擊不要蓋滿畫面）
function pfxOk(kind) { if (!PFX.on || !PFX.def[kind]) return false; if (kind === "crit") { const now = performance.now(); if (G.particleTier === 0 || now - PFX.critT < 120) return false; PFX.critT = now; } return true; }
function pfxSpawn(kind, x, y, s) { if (!PFX.on || !PFX.def[kind]) return; if (G.room !== PFX.room) { PFX.list.length = 0; PFX.room = G.room; } if (PFX.list.length >= (G.maxPfx ?? 28)) PFX.list.shift(); PFX.list.push({ k: kind, x, y, t0: performance.now(), s: s > 1 ? 2 : 1 }); }
// 畫在粒子同一層（14a_draw_world）；用實際時間播，房客不跑 update 也會動
function pfxDraw() { if (!PFX.list.length) return; if (G.room !== PFX.room) { PFX.list.length = 0; return; } const now = performance.now(); let dead = false;
  for (const f of PFX.list) { const d = PFX.def[f.k], i = Math.floor((now - f.t0) / 1000 * d.fps); if (i >= d.n) { f.dead = dead = true; continue; } const im = PFX.img[f.k]; if (!im || !im.complete || !im.naturalWidth) continue;
    cx.drawImage(im, (i % d.cols) * d.w, Math.floor(i / d.cols) * d.h, d.w, d.h, Math.round(f.x - d.ax * f.s), Math.round(f.y - d.ay * f.s), d.w * f.s, d.h * f.s); }
  if (dead) PFX.list = PFX.list.filter((f) => !f.dead); }
function burst(x, y, c, n) { const pk = c[0] === "@" ? c.slice(1) : ""; if (pk && !pfxOk(pk)) return; if (NET.role === "host" && NET.fx.length < 60) { const f = /** @type {any} */ ([Math.round(x), Math.round(y), c, n]); f.rm = G.room; NET.fx.push(f); }   /* 12-05 分頭探索：記下是哪一間的特效 */
  if (pk) { pfxSpawn(pk, x, y, n); return; }
  n = Math.min(Math.ceil(n * (G.particleRate ?? 1)), (G.particleCap ?? 420) - G.parts.length);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 40 + Math.random() * 180; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, c, s: 2 + Math.random() * 3 }); } }

// 12-03 究極簡單：傷害數字很大時縮寫（中文 1.2萬／3.4億／5.6兆，英文 1.2K／3.4M／5.6B）
function bigNum(v) { v = Math.round(v); if (!isFinite(v)) return "∞"; const en = LANG === "en", N = en ? [1e12, 1e9, 1e6, 1e3] : [1e12, 1e8, 1e4], S = en ? ["T", "B", "M", "K"] : LANG === "ko" ? ["조", "억", "만"] : ["兆", "億", "萬"];   /* 12-06 韓文單位 */ for (let i = 0; i < N.length; i++) { const n = N[i]; if (v >= (en ? n * 10 : n)) return (v / n).toFixed(v >= n * 100 ? 0 : 1).replace(".0", "") + S[i]; } return String(v); }
// ---------------------------------------------------------------- 12-16 主人：傷害統計（後期平衡前先看得到傷害）
// 每個玩家 p.dg＝這局總傷害（房主／單人算，快照送給房客）；G.R.dmg＝只記「自己」的細項：t 總傷害、w 各武器、max 最高一擊（含溢出、炸彈道具不算）、mw 那一擊的武器、ct 戰鬥時間
// 算法：打到血的部分不算溢出（跟成就統計 dmg 一樣夾在剩餘血量），打掉的護盾也算；武器 id 由子彈／斬擊帶的 b.wid 決定，沒有的歸「其他」，燃燒另算
function dmgRec(n, hit, b) {
  const P = G.P, wid = b?.wid || "_etc"; if (!P || !(n > 0) || wid === "_no") return;
  P.dg = (P.dg || 0) + n;
  if (P !== G.ME || !G.R) return;
  const D = G.R.dmg || (G.R.dmg = { t: 0, w: {}, max: 0, mw: "", ct: 0 });
  D.t += n; D.w[wid] = (D.w[wid] || 0) + n;
  if (!b?.item && hit > D.max) { D.max = hit; D.mw = wid; }
}
// 每秒傷害：每 0.25 秒記一次 G.ME.dg，取 5 秒前那筆相減 ÷ 5（房客也一樣，用快照的 dg）；戰鬥時間＝房間裡還有活著的怪（出生動畫結束）的秒數
const DPS = { R: /** @type {any} */ (null), ring: new Float64Array(20), i: 0, acc: 0, val: 0, idle: 99 };
function dmgTick(dt) {
  const R = G.R, me = G.ME; if (!R || !me || G.state !== "play") return;
  const now = me.dg || 0;
  if (DPS.R !== R) { DPS.R = R; DPS.ring.fill(now); DPS.i = 0; DPS.acc = 0; DPS.val = 0; DPS.idle = 99; }
  for (const e of G.enemies) if (!e.dead && !(e.spawn > 0)) { const D = R.dmg || (R.dmg = { t: 0, w: {}, max: 0, mw: "", ct: 0 }); D.ct += dt; break; }
  DPS.acc += dt; if (DPS.acc < 0.25) return; DPS.acc = Math.min(0.25, DPS.acc - 0.25);
  const old = DPS.ring[DPS.i]; DPS.ring[DPS.i] = now; DPS.i = (DPS.i + 1) % DPS.ring.length;
  DPS.val = Math.max(0, (now - old) / (DPS.ring.length * 0.25)); DPS.idle = DPS.val > 0 ? 0 : DPS.idle + 0.25;
}
function dmgName(id) { return id === "_burn" ? "燃燒" : id === "_etc" ? "其他（道具、尖刺、衝撞、召喚物…）" : DATA.weapons[id]?.name ?? id; }
function dmgSummary() {
  const R = G.R, me = G.ME; if (!R || !me) return null; const D = R.dmg || { t: 0, w: {}, max: 0, mw: "", ct: 0 }, guest = NET.role === "guest";
  const tot = guest ? me.dg || 0 : D.t || 0, ct = D.ct || 0;
  return { tot, ct, dps: ct >= 1 ? tot / ct : 0, max: D.max || 0, mw: D.mw || "", guest, ws: guest ? [] : Object.entries(D.w || {}).sort((a, c) => c[1] - a[1]) };
}
// 結算畫面那一塊（包在註解記號裡：房主廣播結算畫面給房客時會拿掉，房客自己算自己的）
function dmgHtml() {
  const S = dmgSummary(); if (!S || !(S.tot > 0)) return "";
  const mm = Math.floor(S.ct / 60), ss = String(Math.floor(S.ct % 60)).padStart(2, "0"), esc = (t) => String(t).replace(/[<>&]/g, "");
  const head = S.guest ? `⚔ 總傷害 ${bigNum(S.tot)}　平均每秒 ${bigNum(S.dps)}` : `⚔ 總傷害 ${bigNum(S.tot)}　平均每秒 ${bigNum(S.dps)}　最高一擊 ${bigNum(S.max)}`;
  let h = `<!--dmgS--><div class="dmgStats" style="margin:8px auto 2px;max-width:440px;text-align:left;font-size:13px;line-height:1.55"><div style="color:#ffd25a">${head}</div>`;
  const top = S.ws.slice(0, 6), rest = S.ws.slice(6).reduce((s, w) => s + w[1], 0);
  if (rest > 0) top.push(["_more", rest]);
  for (const [id, v] of top) {
    const pct = Math.round(v / S.tot * 1000) / 10, col = DATA.weapons[id]?.color ?? "#9aa", nm = id === "_more" ? "其他武器" : dmgName(id);
    h += `<div style="display:flex;gap:6px;align-items:center"><span style="flex:0 0 38%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:${col}">${esc(nm)}</span><span style="flex:1 1 auto;height:6px;background:#1c2028"><i style="display:block;height:6px;width:${Math.min(100, pct)}%;background:${col}"></i></span><span style="flex:0 0 auto;min-width:92px;text-align:right">${bigNum(v)} (${pct}%)</span></div>`;
  }
  const note = S.guest ? `連線房客只統計總傷害。平均每秒＝總傷害 ÷ 戰鬥時間 ${mm}:${ss}` : `平均每秒＝總傷害 ÷ 戰鬥時間 ${mm}:${ss}（房間裡有怪的時間）`;
  return h + `<small style="color:#8a8f99">${note}</small></div><!--/dmgS-->`;
}
// 遊玩紀錄用的精簡版：d 總傷害、ps 平均每秒、mx 最高一擊、mw 那一擊的武器、ct 戰鬥秒數、tw 前 3 名武器 [id, 傷害]
function dmgBrief() {
  const S = dmgSummary(); if (!S || !(S.tot > 0)) return null; const r = (v) => Math.round(v);
  return { d: r(S.tot), ps: r(S.dps), mx: r(S.max), mw: S.mw || undefined, ct: r(S.ct), tw: S.ws.slice(0, 3).map(([id, v]) => [id, r(v)]) };
}
// 12-05 主人：藍量模式限定「幽幽詛咒」——被幽幽之王（子彈或本體）打到，接下來 4 秒上下左右顛倒；再被打到重新計時
function ghostCurse(p, e) {
  if (!G.R?.mana || !e?.ghost || !e.boss || !p || p.down) return;
  const fresh = !(p.confT > 0); p.confT = DATA.mana.ghostCurse.dur;
  if (fresh) { burst(p.x, p.y, "#b070ff", 16); G.texts.push({ x: p.x, y: p.y - 46, t: "👻 幽幽詛咒！方向顛倒", c: "#d8a8ff", life: 1.4 }); }
}
export { DPS, PFX, artHit, bigNum, breakCrate, burst, damageEnemy, dmgBrief, dmgHtml, dmgTick, enemyShot, explode, ghostCurse, ghostLow, healP, hurtPlayer, lowHpP, pfxDraw };
