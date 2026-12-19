import { G, TAU, VH, VW, cx } from './00_setup.js';
import { moonGlow } from './00a_moon.js';
import { ACC, api, apiPermFail, meta, saveNow, startingRuns } from './01_save.js';
import { SFX } from './02_audio.js';
import { DF, alivePL, banner } from './04_run.js';
import { burst, damageEnemy, explode, healP } from './06c_damage.js';
import { NET } from './12_net.js';
import { anaEv } from './14d_analytics.js';
// 12-13 主人：三套大關盔甲（資料、數值在 data.js armor；規劃 plans/armor_sets_plan_20261213.md）
// 擁有：meta.armor = { "moss.head": 1, ... }（帳號模式存在伺服器 abyss_api.py，op "armor" 登記掉落、op "set" 存穿著）
// 穿著：meta.wear = { head: "moss", chest: "frost", legs: "" }（每個部位選一套，可以混搭；只算擁有的）
// 一局開始時 newPlayer → armApply 把效果加到玩家身上；每日挑戰不穿（startRun 傳空的）
const AR_SLOTS = ["head", "chest", "legs"];
function armOwned(set, slot, m = meta) { return !!m.armor?.[set + "." + slot]; }
// 目前要穿的（只留擁有的、資料裡有的）
function armWear(m = meta) { const w = {}, src = m.wear || {}; for (const s of AR_SLOTS) { const k = src[s]; if (k && DATA.gear.sets[k] && armOwned(k, s, m)) w[s] = k; } return w; }
// 連線房客送來的穿著：只檢查名字合法（擁有與否由房客自己的帳號管）
function armClean(w) { const o = {}; if (w && typeof w === "object") for (const s of AR_SLOTS) { const k = w[s]; if (typeof k === "string" && DATA.gear.sets[k]) o[s] = k; } return o; }
function armCounts(w) { const c = {}; for (const s of AR_SLOTS) if (w?.[s]) c[w[s]] = (c[w[s]] ?? 0) + 1; return c; }
function armApply(p, wear) {
  const N = DATA.gear.n, w = armClean(wear), c = armCounts(w); p.arm = w;
  if(w.head==="circuit")p.homing+=2;
  const shield=Number(w.chest==="circuit")+(c.circuit>=3?2:0);
  if(shield){p.maxShield+=shield;p.shield=p.maxShield;}
  if(w.legs==="circuit")p.rollScale=1.1;
  if(c.circuit>=2)p.rateMul*=1.1;
  if(w.head==="night")p.crit=Math.min(DATA.caps.chance,p.crit+.05);
  if(w.chest==="night"){p.hp=++p.maxHp;p.baseMaxHp++;}
  if(w.legs==="night")p.speed*=1.08;
  if(c.night>=2)p.dmgMul*=1.1;
  if(c.night>=3)p.nightLife=true;
  if (w.head === "moss") { p.maxHp += N.moss.hp; p.hp = p.maxHp; p.baseMaxHp = (p.baseMaxHp ?? p.maxHp) + N.moss.hp; }
  if (w.chest === "moss") p.thorns = N.moss.thorns;
  if (w.legs === "moss") p.armSpore = 1;
  if (c.moss >= 2) p.armHeal = N.moss.heal;
  if (c.moss >= 3) p.armMoss = 1;
  if (w.head === "frost") p.frostImmune = true;
  if (w.chest === "frost") { p.maxShield += N.frost.shield; p.shield = p.maxShield; }
  if (w.legs === "frost") p.armTrail = "f";
  if (c.frost >= 2) { p.shieldDelay *= 1 - N.frost.regen; p.armRegen = 1 - N.frost.regen; }
  if (c.frost >= 3) p.armBurst = 1;
  if (w.head === "lava") p.crit = Math.min(DATA.caps.chance, p.crit + N.lava.crit);
  if (w.chest === "lava") p.lavaImmune = true;
  if (w.legs === "lava") p.armTrail = "l";
  if (c.lava >= 2) p.burn += 1;
  if (c.lava >= 3) p.armMagma = 1;
}
function armName(id) { const [s, k] = String(id).split("."), S = DATA.gear.sets[s]; return S && S[k] ? `${S.name}・${S[k].name}` : id; }
// ---------------------------------------------------------------- 掉落（07_enemies bossDown：這間的王全倒時叫一次；只有房主／單人在算）
// 房主只同步各大關已通關次數，房客依自己的收藏判定。快照重送或跳號都不重抽。
G.receiveArmor=(counts)=>{
  const r=G.R;
  if(NET.role!=="guest"||!r||r.statsDone||!Array.isArray(counts))return;
  const seen=r.armorSeen??=[0,0,0];
  for(let i=0;i<3;i++){
    const total=counts[i];
    if(!Number.isSafeInteger(total)||total<0||total>Math.max(1,Math.ceil(r.depth/3)))continue;
    while(seen[i]<total){seen[i]++;armDrop(i+1);}
  }
};
function armDrop(grant=0) {
  const R=G.R,guest=NET.role==="guest",floor=guest?grant:R?.floor;
  if(!R||R.modRun||R.sandbox||!(floor>=1&&floor<=3))return;
  if(NET.role==="host"){
    const marks=R.armorClears??=[0,0,0];
    marks[floor-1]++;
  }
  const A = DATA.gear, keys=Object.keys(A.sets).filter(k=>A.sets[k].floor===floor);
  const set=keys.find(k=>A.sets[k].mode===R.diff&&AR_SLOTS.some(s=>!armOwned(k,s)))||keys.find(k=>!A.sets[k].mode); if (!set) return;
  const miss = AR_SLOTS.filter((s) => !armOwned(set, s)); if (!miss.length) return;
  const ch = DF().ultra ? A.drop.ultra : miss.length === 3 ? A.drop.first : A.drop.chance;
  if (Math.random() >= ch) return;
  const slot = miss[Math.floor(Math.random() * miss.length)], id = set + "." + slot, S = A.sets[set];
  armGrant(id);
  const x = VW / 2 - 70, y = VH / 2 + 10;
  if(!guest)G.pickups.push({ kind: "armor", id, x, y, r: 20 });
  burst(x, y, S.col, 40); burst(x, y, "#ffffff", 16); G.shake = Math.max(G.shake, 6); SFX.pick?.();
  banner(`🛡 掉落盔甲：${armName(id)}！永久擁有，回大廳打開「衣櫃」穿上`);
  anaEv("armor", { a: "drop", id, d: R.diff });
}
const ARM_PEND = "abyss_armor_pending";
function armPend() { try { const a = JSON.parse(localStorage.getItem(ARM_PEND) || "[]"); return Array.isArray(a) ? a.filter((b) => b?.id && b.run) : []; } catch { return []; } }
function armPendSet(a) { try { if (a.length) localStorage.setItem(ARM_PEND, JSON.stringify(a.slice(-12))); else localStorage.removeItem(ARM_PEND); } catch { } }
function armGrant(id) {
  meta.armor = { ...(meta.armor || {}), [id]: 1 };
  if (!ACC.on) { saveNow(); return; }
  const run = G.R, body = { id, run: run?.sid || "", acct: ACC.acct };
  if (!body.run) {
    startingRuns.get(run?.startKey)?.armor.add(id);
    return;
  }
  armSend(body);
}
// 送到伺服器：先記在這台裝置，成功或被明確拒收才刪（網路斷掉下次打開大廳再補送）
// 12-15 修：同一筆＝同帳號＋同局＋同部位；逾時（408）照樣保留重試；換帳號時別的帳號的待送不刪（切回來再送）
const armSame = (x, b) => x && x.id === b.id && x.run === b.run && x.acct === b.acct;
const armValid = (b) => b && typeof b.id === "string" && typeof b.run === "string" && b.run && typeof b.acct === "string" && b.acct;
function armSend(b) {
  if (!armValid(b)) return;
  armPendSet([...armPend().filter((x) => !armSame(x, b)), b]);
  if (!ACC.ok || b.acct !== ACC.acct) return;
  api("armor", { id: b.id, run: b.run, acct: b.acct }).then(() => armPendSet(armPend().filter((x) => !armSame(x, b))))
    .catch((e) => { if (apiPermFail(e)) armPendSet(armPend().filter((x) => !armSame(x, b))); });
}
function armFlush() { if (!ACC.on || !ACC.ok) return; const all = armPend(), ok = all.filter(armValid); if (ok.length !== all.length) armPendSet(ok); for (const b of ok) if (b.acct === ACC.acct) armSend(b); }
// ---------------------------------------------------------------- 戰鬥中的效果（13_update／06c_damage 叫）
// 地上的痕跡 G.atr：{ x, y, k: "f" 冰霜／"l" 火焰／"s" 孢子, life, r }（房主算效果、快照同步給房客畫）
G.atr = [];
function atrAdd(x, y, k) { const T0 = DATA.gear.n.trail, sp = DATA.gear.n.moss.spore; G.atr.push({ x, y, k, life: k === "s" ? sp[1] + 0.6 : T0.life, r: k === "s" ? sp[0] : T0.r }); if (G.atr.length > T0.max) G.atr.shift(); }
function armPlayerTick(P, dt) {
  if (!P.arm || P.down) return; const N = DATA.gear.n;
  if (P.rollT > 0) { P.armRolled = 1; if (P.armTrail) { P.armTrT = (P.armTrT ?? 0) - dt; if (P.armTrT <= 0) { P.armTrT = N.trail.every; atrAdd(P.x, P.y + 6, P.armTrail); } } }
  else if (P.armRolled) { P.armRolled = 0; if (P.armSpore) { atrAdd(P.x, P.y, "s"); burst(P.x, P.y, "#9adf7a", 14); } }
  if (P.armMoss && G.room) {   // 苔石三件：站著不動 still 秒長出一層苔甲（每間房一次，最多 1 層）
    const still = Math.hypot(P.inp?.mx || 0, P.inp?.my || 0) < 0.15 && !(P.rollT > 0);
    P.armStill = still ? (P.armStill ?? 0) + dt : 0;
    const got = G.room.mossGot || (G.room.mossGot = []);
    if (P.armStill >= N.moss.still && !(P.mossSh > 0) && !got.includes(P.id)) { got.push(P.id); P.mossSh = 1; burst(P.x, P.y, "#8ad07a", 18); G.texts.push({ x: P.x, y: P.y - 34, t: "🌿 長出苔甲", c: "#a8e07a", life: 1 }); }
  }
}
function armTrailTick(dt) {
  if (!G.atr.length) return; const N = DATA.gear.n;
  for (const a of G.atr) {
    a.life -= dt; if (a.life <= 0 || NET.role === "guest") continue;
    a.cd = (a.cd ?? 0) - dt; if (a.cd > 0) continue; a.cd = 0.2;
    for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && Math.hypot(e.x - a.x, e.y - a.y) < a.r + (e.r ?? 12)) {
      if (a.k === "l") { if (!e.burnImm) e.burn = Math.max(e.burn ?? 0, 2.5); }
      else if (!e.frostImm) e.slowT = Math.max(e.slowT ?? 0, a.k === "s" ? N.moss.spore[1] : N.frost.trail);
    }
  }
  G.atr = G.atr.filter((a) => a.life > 0);
}
// 受傷後（hurtPlayer 叫，G.P＝被打的人）：荊棘胸甲反傷、霜晶三件護盾破了冰爆。sh0＝這一下之前的護盾
function armHurt(sh0, src) {
  const P = G.P, N = DATA.gear.n; if (!P?.arm) return;
  if (P.thorns && src === "mob") for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && Math.hypot(e.x - P.x, e.y - P.y) < N.moss.thornR + (e.r ?? 12)) {
    G.lines.push({ x0: P.x, y0: P.y, x1: e.x, y1: e.y, life: 0.15, c: "#9adf7a" }); damageEnemy(e, P.thorns * (P.dmgMul || 1), false, false); }
  if (P.armBurst && sh0 > 0 && P.shield <= 0 && (P.armBurstT ?? -1) <= G.R.t) {
    P.armBurstT = G.R.t + N.frost.burstCd;
    for (const e of G.enemies) if (!e.dead && !(e.spawn > 0) && !e.frostImm && Math.hypot(e.x - P.x, e.y - P.y) < N.frost.burstR + (e.r ?? 12)) e.frozenT = Math.max(e.frozenT ?? 0, e.boss ? 0.5 : N.frost.burstT);
    burst(P.x, P.y, "#cfefff", 36); burst(P.x, P.y, "#7ad0ff", 20); G.shake = Math.max(G.shake, 6); G.texts.push({ x: P.x, y: P.y - 40, t: "❄ 冰爆！", c: "#cfefff", life: 1 });
  }
}
// 熔岩三件：血量一半以下傷害加成（damageEnemy 叫，回傳倍率）
function armDmgK(P) { const L = DATA.gear.n.lava; return P?.armMagma && !P.down && P.hp <= P.maxHp * L.low ? 1 + L.lowDmg : 1; }
// 熔岩三件：擊殺小爆炸（killEnemy 叫；爆炸再炸死的不會連鎖）
let MAGMA = false;
function armKill(e) {
  const P = G.P, B = DATA.gear.n.lava.boom; if (!P?.armMagma || MAGMA || Math.random() >= B[0]) return;
  MAGMA = true; try { explode(e.x, e.y, B[1], B[2] * (DATA.weapons[P.weapons?.[P.wi]]?.dmg ?? 2) * (P.dmgMul || 1), false); } finally { MAGMA = false; }
}
// 清完一間戰鬥房（13_update 叫）：苔石兩件回血
function armRoomClear() { if (G.room?.type === "start") return; for (const q of alivePL()) if (q.armHeal > 0 && q.hp < q.maxHp) { healP(q, q.armHeal); G.texts.push({ x: q.x, y: q.y - 40, t: `🌿 +${q.armHeal}❤`, c: "#a8e07a", life: 1 }); } }
// ---------------------------------------------------------------- 畫
// 14 × 12 像素。冠飾留兩行，頭盔中間開口讓造型的眼睛透出來。
// 下方三個部位共用色階，玉扣和飾金另上色。掉落物、大廳、裝備欄都取同一份快取。
const ARM_PLATE = {
  head: ["....ghhg....", "..ghaaaamg..", ".ghmawwamdg.", ".gaagmmggmd.", ".agd....dda.", ".gm......dg.", ".ad......da.", "..g......g.."],
  chest: [".hg......hg.", "hamg....gamd", "gmmagwwgmmmg", ".dgmaggaagd.", ".ammgwagamd.", ".damaggamdd.", ".ggmaaaamgg.", "..dmggggmd.."],
  legs: [".hgggwwgggg.", ".mmaggggamm.", ".gaaaddaaag.", ".amd....dma.", ".gma....amg.", ".aam....maa.", ".gmd....dmg.", "gaad....daag"],
};
const ARM_CREST = {
  circuit:[".w...aa...w.",".aa.hwwh.aa."],
  night:["g..h....h..g","ma..haah..am"],
  moss: ["..a......h..", ".amh....amg."],
  frost: [".a...ww...a.", ".mh.haah.hm."],
  lava: ["h..........h", "ga........ag"],
};
const armorArt = new Map();
function drawArmIcon(g, set, slot, x, y, px, ghost = false) {
  const S = DATA.gear.sets[set], base = ARM_PLATE[slot]; if (!S || !base) return;
  const key = set + "/" + slot + (ghost ? "/locked" : "");
  let c = armorArt.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = 14; c.height = 12;
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
    const rows = [...(slot === "head" ? ARM_CREST[set] : ["",""]), ...base];
    const colors = ghost ? { h:"#696179",g:"#5a5068",a:"#4d425c",m:"#3f394e",d:"#261f36",w:"#766981" }
      : { h:"#fff4cd", g:"#dda765", a:S.col, m:S.dark, d:"#25303e", w:({moss:"#ceff99",frost:"#e5ffff",lava:"#ffdd52",circuit:"#deffff",night:"#ffaeca"})[set] };
    ctx.fillStyle = "#0b101e";
    for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++) if(rows[j][i] !== ".") {
      ctx.fillRect(i, j+1, 3, 1); ctx.fillRect(i+1, j, 1, 3);
    }
    for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++) if(rows[j][i] !== ".") {
      ctx.fillStyle = colors[rows[j][i]]; ctx.fillRect(i+1,j+1,1,1);
    }
    armorArt.set(key, c);
  }
  g.drawImage(c, Math.round(x - px * 7), Math.round(y - px * 7), px * 14, px * 12);
}
// 地上掉的盔甲（14b drawItem 叫）：光柱＋圖示＋名字
function drawArmItem(it) {
  const [set, slot] = String(it.id).split("."), S = DATA.gear.sets[set]; if (!S) { it.gone = true; return; }
  const t = performance.now() / 1000, y = it.y + Math.sin(t * 3 + it.x) * 3;
  if (G.bloomK) moonGlow(it.x, y, 40, set === "moss" ? "120,225,130" : set === "lava" ? "255,110,50" : "126,207,255", .7);
  cx.fillStyle = S.col + "33"; cx.fillRect(Math.round(it.x - 10), Math.round(y - 70), 20, 70);
  drawArmIcon(cx, set, slot, it.x, y, 3);
  cx.font = "11px Cubic11, sans-serif"; cx.textAlign = "center"; const tag = "盔甲・永久", w = cx.measureText(tag).width + 8; cx.fillStyle = "rgba(8,8,16,0.78)"; cx.fillRect(Math.round(it.x - w / 2), Math.round(y - 44), Math.round(w), 14); cx.fillStyle = S.col; cx.fillText(tag, it.x, y - 33);
  cx.font = "12px Cubic11, sans-serif"; cx.fillStyle = "#fff"; cx.fillText(armName(it.id), it.x, it.y + 38);
}
// 玩家身上穿的（14b 畫完角色之後疊上去；hub＝大廳廣場的小人）
function drawArmOn(p, x, y) {
  const w = p?.arm; if (!w || p.armHide || !(w.head || w.chest || w.legs)) return;   // 12-13 主人：可以隱藏盔甲外觀（效果照樣有）
  cx.save(); cx.globalAlpha *= 0.95;
  if (w.legs) drawArmIcon(cx, w.legs, "legs", x, y + 8, 1);
  if (w.chest) drawArmIcon(cx, w.chest, "chest", x, y - 2, 1);
  if (w.head) drawArmIcon(cx, w.head, "head", x, y - 15, 1);
  cx.restore();
}
function drawArmTrails() {
  if (!G.atr?.length) return; const t = performance.now() / 1000; cx.save();
  for (const a of G.atr) {
    const k = Math.min(1, a.life / 0.6);
    if (a.k === "s") { cx.globalAlpha = 0.28 * k; cx.fillStyle = "#7ad45a"; cx.beginPath(); cx.arc(a.x, a.y, a.r * (1.05 - 0.1 * k), 0, TAU); cx.fill(); cx.globalAlpha = 0.6 * k; cx.fillStyle = "#c8f0a0"; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + t; cx.fillRect(Math.round(a.x + Math.cos(an) * a.r * 0.6), Math.round(a.y + Math.sin(an) * a.r * 0.4), 3, 3); } continue; }
    cx.globalAlpha = (a.k === "l" ? 0.45 + 0.15 * Math.sin(t * 14 + a.x) : 0.4) * k; cx.fillStyle = a.k === "l" ? "#ff6a2a" : "#bfefff"; cx.beginPath(); cx.ellipse(a.x, a.y, a.r, a.r * 0.55, 0, 0, TAU); cx.fill();
    cx.globalAlpha = 0.7 * k; cx.fillStyle = a.k === "l" ? "#ffd25a" : "#ffffff"; cx.fillRect(Math.round(a.x - 2), Math.round(a.y - 1), 4, 2);
  }
  cx.restore();
}
export { AR_SLOTS, armApply, armClean, armCounts, armDmgK, armDrop, armFlush, armHurt, armKill, armName, armOwned, armPlayerTick, armRoomClear, armSend, armTrailTick, armWear, drawArmIcon, drawArmItem, drawArmOn, drawArmTrails };
