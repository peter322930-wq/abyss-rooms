import { $, G, TAU, VH, VW, clamp, cx, dist } from './00_setup.js';
import { ACC, accDo, meta, saveNow } from './01_save.js';
import { SFX, beep } from './02_audio.js';
import { banner, hasSyn, here, synCheck, withP } from './04_run.js';
import { blessSet, rerollShop } from './05_rooms.js';
import { hits, los, move } from './06a_collision.js';
import { weapon } from './06b_weapons.js';
import { burst, healP } from './06c_damage.js';
import { npcTalk, stAdd } from './09_story.js';
import { playFx } from './10_skins.js';
import { buyOk, floorDone, openChoice, renderLobby } from './11_panels.js';
import { NET, netSend } from './12_net.js';
import { frame } from './15_main.js';
// ---------------------------------------------------------------- player actions
function doAct(a, dir = null) {
  if (a === "use" && G.ME && !G.ME.down && G.state === "play") {
    const it = withP(G.ME, nearItem);
    if (it?.kind === "npc") { npcTalk(it); return; }
  }
  if (NET.role === "guest") {
    // 翻滾與方向一起送，避免房主先收到翻滾、稍後才收到轉向。舊房主會略過新增欄位。
    if (a === "roll" && dir) {
      NET.rollSeq = (NET.rollSeq ?? 0) + 1; NET.rollSent = true;
      netSend({ t: "act", a, dx: dir.mx, dy: dir.my, rs: NET.rollSeq, rd: G.R.depth, rm: NET.curRm });
    } else netSend({ t: "act", a });
    return;
  }
  withP(G.ME, { roll: () => roll(dir), swap: swapWeapon, use: interact, skill: useSkill }[a]);
}
function simOn() { return G.state === "play" || (NET.role === "host" && (["pause", "journal", "ach"].includes(G.state) || (NET.guests.length > 0 && ["choice", "extract", "netwait"].includes(G.state)))); }   // 12-03 主人：連線時房主選遺物／選撤離，遊戲照跑，房客可以自由移動   // co-op: the host's pause menu does not stop the game
// 翻滾冷卻用遊戲秒數，房主以每位玩家各自的計時器判定。暫存不進玩家存檔。
function consumeRoll(p) {
  const pending = G.rollIntents?.get(p);
  if (!pending) return;
  if (pending.run !== G.R || pending.room !== G.room || pending.role !== NET.role ||
      p.down || p.frozenT > 0 || p.jumpT > 0 || p.grabId || p.rollCdT > pending.remaining ||
      (p === G.ME ? G.mapBig || G.state !== "play" : NET.pick?.p === p)) {
    G.rollIntents.delete(p);
    return;
  }
  if (p.rollCdT <= 0) roll(pending.dir);
}
function roll(dir = null) {
  const p = G.P;
  G.rollIntents?.delete(p);
  if (!simOn() || p.down || (p !== G.ME && NET.pick?.p === p)) return;
  if (G.P.grabId) { const v = G.enemies.find((q) => q.id === G.P.grabId && q.st === "grab"); if (v) { v.rollsN = (v.rollsN ?? 0) + 1; v.grip = (v.grip ?? 0) + DATA.ai.vine.rollPow; G.shake = Math.max(G.shake, 4); burst(G.P.x, G.P.y, "#9aff7a", 8); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: "掙扎！", c: "#9aff7a", life: 0.6 }); beep(300, 0.06, "square", 0.03, 120); return; } G.P.grabId = 0; }   // 11-30
  if (p.frozenT > 0) return;
  if (p.rollCdT > 0) {
    if (p.rollCdT <= 0.060 && !(p.jumpT > 0) && !(p === G.ME && (G.mapBig || G.state !== "play"))) {
      const facing = dir ?? (p.mx || p.my ? { mx: p.mx, my: p.my } : { mx: Math.cos(p.aim), my: Math.sin(p.aim) });
      G.rollIntents ??= new WeakMap();
      G.rollIntents.set(p, { dir: facing, room: G.room, run: G.R, remaining: p.rollCdT, role: NET.role });
    }
    return;
  }
  let dx = dir?.mx ?? G.P.mx, dy = dir?.my ?? G.P.my; if (!dx && !dy) { dx = Math.cos(G.P.aim); dy = Math.sin(G.P.aim); } const m = Math.hypot(dx, dy); G.P.rx = dx / m; G.P.ry = dy / m; G.P.rollT = G.P.char === "walker" && G.P.skillT > 0 ? 0.48 : 0.24; if (G.P.char === "walker" && G.P.skillT > 0) G.P.rollDmgT = G.P.rollT + 2; G.P.rollCdT = 0.9 * G.P.rollCd; G.P.rollHit = []; if (hasSyn(G.P, "phantom")) G.P.inv = Math.max(G.P.inv || 0, G.P.rollT + DATA.amp2.syn.phantom);   /* 12-17 組合技「疾影」 */ if (G.P.rollBuff) G.P.buffT = 1.2; playFx(G.P.skin, "roll", G.P.x, G.P.y); beep(400, 0.08, "triangle", 0.04, -200); }
function swapWeapon() { if (!simOn() || G.P.down || G.P.weapons.length < 2) return; G.P.wi = (G.P.wi + 1) % G.P.weapons.length; G.P.fireT = 0.15; G.texts.push({ x: G.P.x, y: G.P.y - 24, t: weapon().name, c: weapon().color, life: 0.9 }); }
// 舊存檔可能有已下架的物品，顯示提示和扣錢之前先排除。
function validPickup(it) {
  if (!it || it.gone) return false;
  if (it.kind === "relic") return Object.hasOwn(DATA.relics, it.id) && !!DATA.relics[it.id];
  if (it.kind === "weapon") return Object.hasOwn(DATA.weapons, it.id) && !!DATA.weapons[it.id];
  if (it.kind === "bless") return !!DATA.trial?.bless && Object.hasOwn(DATA.trial.bless, it.id) && !!DATA.trial.bless[it.id];
  return true;
}
function itemOk(it) { return validPickup(it); }
function nearItem() { let best = null, bd = 60; for (const it of G.pickups) { if (!validPickup(it) || !["weapon", "relic", "heart", "chest", "portal", "reroll", "npc", "mppot", "bless"].includes(it.kind)) continue; const d = dist(G.P, it); if (d < bd) { bd = d; best = it; } } return best; }
function interact() {
  if (!simOn() || G.P.down) return; const it = nearItem(); if(!it&&G.rig?.ride(G.P))return; if (!it || !itemOk(it)) return;
  if (it.kind === "npc") { if (G.P === G.ME) npcTalk(it); return; }
  if (it.kind === "reroll") { rerollShop(it); return; }
  if (it.price && G.P.coins < it.price) { G.texts.push({ x: it.x, y: it.y - 26, t: "金幣不足", c: "#ff6a6a", life: 0.8 }); beep(120, 0.1); return; }
  if (it.price) { G.P.coins -= it.price; stAdd("buys"); }
  if (it.kind === "bless") {   // 12-05 試煉之間：選一個祝福，全隊共享
    const B = DATA.trial.bless[it.id]; if (!B) return;
    blessSet(it.id); for (const q of G.pickups) if (q.kind === "bless") q.gone = true; G.room.tw = 5;
    for (const q of G.PL) if (!q.down) burst(q.x, q.y, "#ffd25a", 20);
    SFX.pick(); banner(`${B.icon} 全隊獲得祝福「${B.name}」：${B.desc}（到第 ${G.R.bless.until} 層結束）`); return;
  }
  if (it.kind === "weapon") {
    if (it.trialQuit) { it.trialQuit = false; G.room.tw = 5; for (const q of G.pickups) if (q.kind === "trialgo") q.gone = true; }   // 12-05 拿武器＝結束試煉
    if (G.P.weapons.length < 2) { G.P.weapons.push(it.id); G.P.wi = G.P.weapons.length - 1; G.pickups.splice(G.pickups.indexOf(it), 1); }
    else {   // 11-29 swap: the old weapon always stays on the floor (bought ones used to be deleted)
      const old = G.P.weapons[G.P.wi]; G.P.weapons[G.P.wi] = it.id;
      if (it.price) { G.pickups.splice(G.pickups.indexOf(it), 1); G.pickups.push({ kind: "weapon", id: old, x: clamp(G.P.x, 40, VW - 40), y: clamp(G.P.y + 34, 40, VH - 40), r: 16 }); }
      else { it.id = old; it.price = 0; }
    }
    G.texts.push({ x: G.P.x, y: G.P.y - 24, t: "取得 " + weapon().name, c: weapon().color, life: 1.2 }); burst(G.P.x, G.P.y, "@pick", 1); SFX.pick();
  } else if (it.kind === "relic") { giveRelic(it.id); G.pickups.splice(G.pickups.indexOf(it), 1); }
  else if (it.kind === "heart") { healP(G.P, 2); G.pickups.splice(G.pickups.indexOf(it), 1); burst(G.P.x, G.P.y, "@pick", 1); SFX.pick(); }
  else if (it.kind === "mppot") { G.P.mp = Math.min(G.P.maxMp, (G.P.mp ?? 0) + DATA.mana.potion.amount); G.pickups.splice(G.pickups.indexOf(it), 1); G.room.potBought = (G.room.potBought ?? 0) + 1; stAdd("manaPotions"); G.texts.push({ x: G.P.x, y: G.P.y - 26, t: `+${DATA.mana.potion.amount} MP`, c: "#7ab8ff", life: 1 }); SFX.pick(); }   // 12-01
  else if (it.kind === "chest") { if(it.bossBox){const d=G.room.bossLoot?.find(q=>q.id===it.bossBox);if(!d||d.opened)return;d.opened=true;} G.pickups.splice(G.pickups.indexOf(it), 1); stAdd("chests"); openChoice(); }
  else if (it.kind === "portal") { floorDone(); }
}
// ---------------------------------------------------------------- 11-29 characters: skill key (R / touch) and the druid's forest spirit
function ownedChar(k) { return DATA.chars[k] && (DATA.chars[k].price === 0 || meta.chars?.[k]) ? k : "rookie"; }
function useSkill() {
  if (!simOn() || G.P.down || G.rig?.skill(G.P)) return; const c = DATA.chars[G.P.char]; if (!c?.skill) return;
  if (G.P.skillCd > 0) { G.texts.push({ x: G.P.x, y: G.P.y - 28, t: `${c.skill} 冷卻中 ${G.P.skillCd.toFixed(1)}s`, c: "#aaa", life: 0.7 }); return; }
  G.P.skillCd = c.cd; G.P.skillT = c.dur;
  if (G.P.char === "druid") summonPet(G.P);
  if (G.P.char === "priest") {   // 12-04 牧師：自己和所有還站著的隊友各回 1 顆心，身上出現光環（healUntil 給畫面用，連線會同步）
    // 12-05 主人：固定 1 顆心到後期沒用 → 改成各回最大血量 20%、護盾 20%（無條件進位，至少 1），藍量模式再回 20% 藍
    const pct = c.healPct ?? 0.2, until = performance.now() + 1100;
    for (const q of G.PL) { if (q.down) continue;
      const hb = q.hp, sb = q.shield ?? 0;
      healP(q, Math.max(1, Math.ceil(q.maxHp * pct)));
      if (q.maxShield > 0 && (q.shield ?? 0) < q.maxShield) q.shield = Math.min(q.maxShield, (q.shield ?? 0) + Math.max(1, Math.ceil(q.maxShield * pct)));
      let mpGain = 0; if (G.R?.mana && q.maxMp > 0) { const mb = q.mp ?? 0; q.mp = Math.min(q.maxMp, mb + q.maxMp * pct); mpGain = Math.round(q.mp - mb); }
      q.healUntil = until; burst(q.x, q.y, "#ffe9a0", 16);
      const parts = []; if (q.hp > hb) parts.push(`+${q.hp - hb} ❤`); if ((q.shield ?? 0) > sb) parts.push(`+${q.shield - sb} 🛡`); if (mpGain > 0) parts.push(`+${mpGain} MP`);
      G.texts.push({ x: q.x, y: q.y - 42, t: parts.length ? parts.join(" ") : "已滿", c: "#ffb0c0", life: 1.2 }); }
  }
  playFx(G.P.skin, "skill", G.P.x, G.P.y);
  if (!globalThis.window?.MoonSkins?.has(G.P.skin)) {
    burst(G.P.x, G.P.y, c.color, 20); G.texts.push({ x: G.P.x, y: G.P.y - 30, t: `${c.icon} ${c.skill}！`, c: c.color, life: 1.2 });
  }
  beep(520, 0.2, "triangle", 0.06, 300);
}
function placePet(p) {
  const pt = p.pet; if (!pt) return;
  for (const [ox, oy] of [[-28, 10], [28, 10], [0, 30], [0, -30], [-28, -20], [28, -20], [-45, 0], [45, 0], [0, 0]]) {
    const x = p.x + ox, y = p.y + oy;
    if (!hits(x, y, pt.r, "walk")) { pt.x = x; pt.y = y; pt.stuckT = 0; return; }
  }
  pt.x = p.x; pt.y = p.y; pt.stuckT = 0;
}
function summonPet(p) {
  const hp = 8 + 2 * G.R.depth;
  if (p.pet) { p.pet.hp = p.pet.maxHp = hp; return; }   // re-cast while alive = full heal
  p.pet = { x: p.x - 26, y: p.y + 10, r: 11, hp, maxHp: hp, fireT: 0.5, inv: 0, t: 0 }; placePet(p);
}
function petTick(p, dt) {
  // 11-29 owner: in a fight the spirit hunts enemies on its own (keeps ~110 px away, circles, shoots);
  // with no enemy left (or outside combat) it comes back and follows the player.
  const pt = p.pet; pt.t += dt; pt.inv -= dt; pt.fireT -= dt;
  if (hits(pt.x, pt.y, pt.r, "walk")) { placePet(p); return; }   // ended up inside a wall / crate -> back next to the owner
  const ox = pt.x, oy = pt.y; let tried = false;
  const step0 = (tx, ty, speed) => {
    const d = Math.hypot(tx - pt.x, ty - pt.y); if (d < 4) return; tried = true;
    const sp = Math.min(d, speed * dt), ux = (tx - pt.x) / d, uy = (ty - pt.y) / d;
    if (move(pt, ux * sp, uy * sp, "walk")) {   // blocked: slide sideways around the obstacle
      pt.side = pt.side || (Math.random() < 0.5 ? 1 : -1);
      if (move(pt, -uy * sp * pt.side, ux * sp * pt.side, "walk")) pt.side = -pt.side;
    }
  };
  const step = (tx, ty, speed) => {
    step0(tx, ty, speed);
    // wanted to move but barely did for 0.8 s -> stuck on geometry: hop next to the owner
    if (tried && Math.hypot(pt.x - ox, pt.y - oy) < speed * dt * 0.15) { pt.stuckT = (pt.stuckT ?? 0) + dt; if (pt.stuckT > 0.8) placePet(p); } else pt.stuckT = 0;
  };
  let tgt = null, bd = 1e9;
  for (const e of G.enemies) { if (e.dead || e.spawn > 0) continue; const dd = dist(pt, e) * (los(pt, e) ? 1 : 1.6); if (dd < bd) { bd = dd; tgt = e; } }
  if (tgt) {
    if (pt.tgt !== tgt) { pt.tgt = tgt; pt.orbit = Math.atan2(pt.y - tgt.y, pt.x - tgt.x); pt.dir = Math.random() < 0.5 ? 1 : -1; }
    const d = dist(pt, tgt), see = los(pt, tgt);
    if (!see || d > 170) step(tgt.x, tgt.y, 240);                                   // close in / go around walls
    else {                                                                           // circle the target at fighting range
      pt.orbit += pt.dir * dt * 1.1; const want = 110 + tgt.r;
      step(tgt.x + Math.cos(pt.orbit) * want, tgt.y + Math.sin(pt.orbit) * want, 200);
    }
    if (pt.fireT <= 0 && see && d < 400) {
      pt.fireT = 0.55; const a = Math.atan2(tgt.y - pt.y, tgt.x - pt.x), sp = 330;
      G.bullets.push({ x: pt.x, y: pt.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, dmg: 5 * p.dmgMul * (1 + 0.15 * (G.R.depth - 1)), crit: false, own: "p", life: 1.3, pierce: 0, bounce: 0, chain: 0, ignite: false, chill: 0, homing: 0, blast: 0, color: "#9aff8a", hit: new Set(), pp: p });
    }
    return;
  }
  pt.tgt = null;
  // no enemies: follow the owner, a little behind
  const tx = p.x - Math.cos(p.aim) * 34, ty = p.y - Math.sin(p.aim) * 34, d = Math.hypot(tx - pt.x, ty - pt.y);
  if (d > 420) { pt.x = p.x; pt.y = p.y; } else step(tx, ty, d > 120 ? 300 : 220);
}function petHurt(p, n) {
  const pt = p.pet; if (!pt) return; pt.hp -= n; burst(pt.x, pt.y, "#9aff8a", 6);
  if (pt.hp <= 0) { burst(pt.x, pt.y, "#9aff8a", 24); G.texts.push({ x: pt.x, y: pt.y - 20, t: "森靈倒下了", c: "#9aff8a", life: 1.2 }); p.pet = null; }
}
function petHit(b) { for (const q of G.PL) { const pt = q.pet; if (pt && here(q) && Math.hypot(pt.x - b.x, pt.y - b.y) < pt.r + b.r - 2) { petHurt(q, b.dmg); b.life = 0; return true; } } return false; }
// 森靈以兩種葉姿和眨眼交替，移動與受傷判定仍由 petTick 管理。
const spiritFrames = [];
function spiritSprite(frame) {
  if (spiritFrames[frame]) return spiritFrames[frame];
  const leaf = frame === 1 ? [".ll.......l..",".lhl....lhhl.","..laml.laml..","...ldl.ldl..."] :
    ["..l......ll..","..lhl...lhl..","..laml.laml..","...ldl.ldl..."];
  const mask = [...leaf, "....llgll....", "...lahhhal...", "..lhaaaaaml..", ".lagdddddgal.",
    ".lamdwdwdmal.", "lhaldddddlaml", ".lmlmawamldl.", "..ldmagamdl..", "...ldmalml...", "....ll.ll...."];
  const c = document.createElement("canvas"); c.width = 13; c.height = 14;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  const colors = { l:"#081b28", h:"#e9ffa6", a:"#9ed854", m:"#369e64", d:"#184054", g:"#ffbd5b", w:"#f6ffcd" };
  mask.forEach((row, j) => { for (let i=0;i<row.length;i++) {
    const v = row[i]; if (v === ".") continue;
    g.fillStyle = frame === 2 && j === 8 && v === "w" ? colors.m : colors[v]; g.fillRect(i,j,1,1);
  } });
  spiritFrames[frame] = c; return c;
}
function drawPet(pt) {
  const t = pt.t ?? performance.now() / 1000, bob = Math.sin(t * 6) * 2;
  cx.fillStyle = "rgba(0,0,0,0.3)"; cx.beginPath(); cx.ellipse(pt.x, pt.y + 11, 10, 4, 0, 0, TAU); cx.fill();
  cx.drawImage(spiritSprite(t % 3 > 2.84 ? 2 : bob > 0 ? 1 : 0), Math.round(pt.x)-13, Math.round(pt.y+bob)-17, 26, 28);
  cx.fillStyle = "#091522"; cx.fillRect(pt.x - 13, pt.y - 24, 26, 5); cx.fillStyle = "#9aff8a"; cx.fillRect(pt.x - 12, pt.y - 23, 24 * Math.max(0, pt.hp / pt.maxHp), 3);
}
function renderChars() {
  const box = $("charRow"); if (!box) return; box.innerHTML = ""; meta.chars = meta.chars || {};
  const cur = ownedChar(meta.char);
  for (const [k, c] of Object.entries(DATA.chars)) {
    const own = c.price === 0 || meta.chars[k], b = document.createElement("button"); b.className = "meta"; b.style.minWidth = "120px";
    b.style.borderColor = k === cur ? c.color : "#33385a"; if (k === cur) b.style.boxShadow = `0 0 10px ${c.color}`;
    b.innerHTML = `<b style="color:${c.color}">${c.icon} ${c.name}</b><span>${k === cur ? "✔ 使用中" : own ? "點一下選擇" : `💎${c.price} 購買`}</span>`;
    b.onclick = () => {
      if (!own && !buyOk("ch:" + k, b, `💎${c.price}`, "charInfo", `${c.icon} ${c.name}：${c.desc}${meta.crystals < c.price ? `（結晶不足：你有 ${meta.crystals}）` : ""}`)) return;   /* 12-03 沒買過的角色：第一下先預覽 */
      if (ACC.on) { if (!ACC.ok) { ACC.msg = "⚠ 連不到進度伺服器，現在不能購買或切換。　"; renderLobby(); return; } if (!own && meta.crystals < c.price) { $("charInfo").textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } accDo("buy", { kind: "char", id: k }, !own); return; }
      if (!own) { if (meta.crystals < c.price) { $("charInfo").textContent = `結晶不足：${c.name} 要 ${c.price} 結晶（你有 ${meta.crystals}）`; return; } meta.crystals -= c.price; meta.chars[k] = true; SFX.pick(); }
      meta.char = k; saveNow(); renderLobby();
    };
    box.appendChild(b);
  }
  $("charInfo").textContent = `${DATA.chars[cur].icon} ${DATA.chars[cur].name}：${DATA.chars[cur].desc}`;
}
function giveRelic(id, silent) { if (!id) return; for (const q of (!silent && G.PL.length > 1 ? G.PL : [G.P])) { q.relics.push(id); DATA.relics[id].apply(q); const sy = synCheck(q); if (q === (G.ME ?? G.P)) for (const s of sy) setTimeout(() => { const d = DATA.synergies[s]; banner(`✨ 組合技「${d.icon}${d.name}」：${d.desc}`); stAdd("synergy"); }, silent ? 1500 : 2200); } /* 11-29 co-op: relics are shared by the whole team */ /* 12-17 遺物組合技 */ if (!silent) { stAdd("relics"); banner(`${DATA.relics[id].icon} ${DATA.relics[id].name}：${DATA.relics[id].desc}`); if (G.P) burst(G.P.x, G.P.y, "@pick", 1); SFX.pick(); } }

export { consumeRoll, doAct, drawPet, giveRelic, interact, nearItem, ownedChar, petHit, petHurt, petTick, placePet, renderChars, roll, simOn, swapWeapon, useSkill, validPickup };
