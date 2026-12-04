import { $, G, clamp, i18nAny, icHtml, isTouch } from './00_setup.js';
import { ACC, accRunEnd, accRunStart, meta, saveNow, saveSoon } from './01_save.js';
import { SFX } from './02_audio.js';
import { PCOL, banner, startRun, withP } from './04_run.js';
import { locked } from './05_rooms.js';
import { nearestEnemy } from './06b_weapons.js';
import { burst } from './06c_damage.js';
import { giveRelic, interact, nearItem, ownedChar, roll, swapWeapon, useSkill } from './08_player.js';
import { ST_KEYS, achCheck, codexMerge, loreGain, statsMerge } from './09_story.js';
import { SKINS, ownedSkin, playFx } from './10_skins.js';
import { nextReasons, renderLobby, setState } from './11_panels.js';
import { itemLabel, readLocalInput } from './13_update.js';
// ---------------------------------------------------------------- 11-29 co-op: room code + P2P (net.js / PeerJS)
// The host's browser runs the whole game; guests only send input (move / aim / fire / actions) and draw the snapshots the host
// sends 15 times a second. Up to 4 players. Everyone keeps their own permanent upgrades and gets the crystals of the run.
const NET = { kfx: [], role: null, link: null, guests: [], code: "", myName: "", myId: "", closer: null, sendT: 0, inT: 0, eid: 1, fx: [], sfx: [], wait: "", waitFor: "", pick: null, gridSig: "", snapN: 0, alive: false };
for (const k of Object.keys(SFX)) { const f = SFX[k]; SFX[k] = (...a) => { if (NET.role === "host" && NET.sfx.length < 24 && !NET.sfx.includes(k)) NET.sfx.push(k); return f(...a); }; }
function netSend(o) { NET.link?.send(o); }
function netBroadcast(o) { for (const g of NET.guests) g.link.send(o); }
function mpMsg(t) { $("mpInfo").textContent = t; }
function mpReset() { try { NET.closer?.close(); } catch { } Object.assign(NET, { role: null, link: null, guests: [], code: "", closer: null, pick: null, wait: "", waitFor: "", alive: false }); }
function mpRender() {
  const host = NET.role === "host", guest = NET.role === "guest";
  $("mpStart").style.display = host ? "flex" : "none"; $("mpJoinBox").style.display = NET.role ? "none" : "flex"; $("bMpHost").style.display = NET.role ? "none" : "block";
  $("mpCodeShow").textContent = host && NET.code ? NET.code : ""; $("mpCodeWrap").style.display = host && NET.code ? "block" : "none";
  const names = host ? ["P1（你，房主）", ...NET.guests.map((g) => g.name)] : NET.roster ?? [];
  $("mpRoster").innerHTML = names.length ? "隊伍：" + names.map((n, i) => `<b style="color:${PCOL[i % 4]}">${n}</b>`).join("　") : "";
  $("bMpLeave").textContent = NET.role ? "離開房間" : "返回大廳"; $("bWaitLeave").style.display = guest ? "block" : "none";
}
function sanitizeUp(up) { const o = {}; for (const u of DATA.meta) o[u.id] = clamp(Math.floor(+up?.[u.id] || 0), 0, u.max); return o; }
function hostRoster() { NET.guests.forEach((g, i) => { g.name = "P" + (i + 2); }); const names = ["P1（房主）", ...NET.guests.map((g) => g.name)]; NET.guests.forEach((g, i) => g.link.send({ t: "roster", names, me: i + 1 })); mpRender(); }
async function mpHost() {
  mpReset(); NET.role = "host"; NET.myName = "P1"; mpRender(); mpMsg("正在建立房間…");
  try {
    NET.closer = await AbyssNet.host({
      onOpen(code) { NET.code = code; NET.alive = true; mpMsg("把房間代碼告訴朋友，他們在「加入房間」輸入就能進來（最多 4 人）。人到齊再按開始。"); mpRender(); },
      onConn() { },
      onData: hostOnData,
      onClose(link) { hostDrop(link); },
      onError(e) { mpMsg("⚠ " + e.message); if (!NET.code) { mpReset(); mpRender(); } },
    });
  } catch (e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
}
function hostOnData(link, m) {
  if (!m || typeof m !== "object") return;
  let g = NET.guests.find((q) => q.link === link);
  if (m.t === "hello") {
    if (g) return;
    if (G.R && !["lobby", "mp", "over"].includes(G.state)) { link.send({ t: "deny", why: "房主正在遊戲中，請等這局結束再加入" }); return; }
    if (NET.guests.length >= 3) { link.send({ t: "deny", why: "房間已滿（最多 4 人）" }); return; }
    NET.guests.push({ link, up: sanitizeUp(m.up), ch: DATA.chars[m.ch] ? m.ch : "rookie", skin: SKINS[m.sk] ? m.sk : "explorer", name: "" }); hostRoster(); SFX.pick(); return;
  }
  const p = g?.p; if (!p || !G.R || !G.PL.includes(p)) return;
  if (m.t === "in") { const i = p.inp; i.mx = clamp(+m.mx || 0, -1, 1); i.my = clamp(+m.my || 0, -1, 1); i.aim = +m.a || 0; i.hasAim = true; i.fire = !!m.f; }
  else if (m.t === "act" && ["roll", "swap", "use", "skill"].includes(m.a)) withP(p, { roll, swap: swapWeapon, use: interact, skill: useSkill }[m.a]);
  else if (m.t === "pick" && NET.pick && NET.pick.p === p && NET.pick.ids.includes(m.id)) { NET.pick = null; G.waitTxt = ""; withP(p, () => giveRelic(m.id)); if (G.state === "netwait") setState("play"); }
}
function hostDrop(link) {
  const g = NET.guests.find((q) => q.link === link); if (!g) return;
  NET.guests = NET.guests.filter((q) => q !== g);
  if (g.p && G.R && G.PL.includes(g.p)) {
    G.PL = G.PL.filter((q) => q !== g.p); banner(`${g.p.name} 離開了`);
    if (NET.pick?.p === g.p) { NET.pick = null; setState("play"); }
    for (const b of G.bullets) if (b.pp === g.p) b.pp = G.ME;
  }
  if (["mp", "lobby", "over"].includes(G.state)) hostRoster(); else mpRender();
}
async function mpJoin() {
  const code = $("mpCode").value.trim().toUpperCase(); if (code.length < 4) { mpMsg("請輸入房主給你的房間代碼"); return; }
  mpReset(); NET.role = "guest"; mpRender(); mpMsg("連線中…（第一次可能要 5～10 秒）");
  try {
    NET.closer = await AbyssNet.join(code, {
      onConn(link) { NET.link = link; NET.alive = true; link.send({ t: "hello", up: meta.up, ch: ownedChar(meta.char), sk: ownedSkin(meta.skin), v: 1 }); mpMsg("已加入房間 " + code + "，等房主按開始…"); },
      onData(link, m) { guestOnData(m); },
      onClose() { guestLost("房主離開了，連線中斷"); },
      onError(e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); },
    });
  } catch (e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
}
function guestLost(why) {
  if (NET.role !== "guest") return;
  const inRun = G.R && !["lobby", "mp"].includes(G.state);
  mpReset(); G.R = null; G.PL = []; G.ME = null; G.P = null;
  if (inRun || G.state === "over") { $("overTitle").textContent = "連線中斷"; $("overBody").textContent = why; setState("over"); } else { renderLobby(); setState("mp"); mpRender(); mpMsg("⚠ " + why); }
}
// ---- host -> guests snapshot
const rd = (v) => Math.round(v * 10) / 10;
function makeSnap() {
  const sig = GEN.key(G.room.x, G.room.y) + ":" + G.room.grid.reduce((s, row) => s + row.filter((v) => v === 2).length, 0) + ":" + G.R.depth;
  // 12-03 誰在做選擇（房客畫面上方小字提示，不再蓋住畫面）
  const [wt, wf] = NET.pick ? [`等待 ${NET.pick.p.name} 選遺物…`, NET.pick.p.id] : G.state === "choice" ? [`等待 ${G.ME?.name ?? "P1"} 選遺物…`, G.ME?.id ?? ""] : G.state === "extract" ? ["等待房主決定：撤離，還是繼續深入…", G.ME?.id ?? ""] : ["", ""];
  if (NET.pick) G.waitTxt = wt;
  let wt2 = wt, wf2 = wf; if (!wt && G.doorW) { wt2 = `${G.doorW.p.name} 要去下一間，靠過去集合… ${Math.ceil(G.doorW.t)}`; wf2 = G.doorW.p.id; }   /* 12-04 出門集合 */
  const s = { t: "s", lk: locked() ? 1 : 0, wt: wt2, wf: wf2, dw: G.doorCall || 0,
    R: { f: G.R.floor, d: G.R.depth, l: G.R.loop, e: G.R.endless ? 1 : 0, m: G.R.mult, c: G.R.crystals, t: rd(G.R.t), k: G.R.kills, df: G.R.diff, cw: G.room.curse ? G.room.wave : 0, so: G.R.stolen?.id ?? 0, mn: G.R.mana ? 1 : 0 },
    rm: GEN.key(G.room.x, G.room.y),
    P: G.PL.map((p) => ({ id: p.id, n: p.name, c: p.col, kn: p.skin, x: rd(p.x), y: rd(p.y), hp: p.hp, mh: p.maxHp, sh: p.shield, ms: p.maxShield, iv: rd(p.inv), rt: rd(p.rollT), jt: p.jumpT > 0 ? rd(p.jumpT) : 0, jd: p.jumpDur || 0, mx: rd(p.mx || 0), my: rd(p.my || 0), a: rd(p.aim), w: p.weapons, wi: p.wi, co: p.coins, rl: p.relics, bt: rd(p.buffT), sl: rd(p.slowT), fr: rd(p.frozenT || 0), bn: rd(p.burnT || 0), gb: p.grabId || 0, fi: p.frostImmune ? 1 : 0, rc: rd(p.rollCdT), rcd: p.rollCd, dn: p.down ? 1 : 0, mp: rd(p.mp ?? 0), mmp: p.maxMp ?? 0, cs: rd(p.curseT || 0), sn: p.swingN || 0, ch: p.char, sk: rd(p.skillT || 0), sc: rd(p.skillCd || 0), pt: p.pet ? [rd(p.pet.x), rd(p.pet.y), Math.ceil(p.pet.hp), p.pet.maxHp] : 0, ob: p.orbT > 0 ? [rd(p.orbT), p.orbN, p.orbRad, p.orbRr || 10] : 0 })),
    E: G.enemies.map((e) => ({ i: e.id, ty: e.type, x: rd(e.x), y: rd(e.y), r: e.r, hp: Math.ceil(e.hp), mh: Math.ceil(e.maxHp), b: e.boss ? 1 : 0, n: e.name, c: e.boss ? e.d.color : undefined, st: e.st, gh: e.hitsN || 0, gr: e.rollsN || 0, gp: Math.round(e.grip || 0), sT: rd(e.stT || 0), tt: rd(e.t || 0), fl: e.flash > 0 ? 1 : 0, el: e.elite, sp: rd(e.spawn || 0), fz: rd(e.frozenT || 0), sw: rd(e.slowT || 0), bu: e.burn > 0 ? 1 : 0, aa: rd(e.aimA || 0), sd: Math.ceil(e.shield || 0), msd: Math.ceil(e.maxShield || 0), bz: e.bz ? 1 : 0, hs: e.hasteT > 0 ? 1 : 0, cu: e.curse ? 1 : 0 })),
    B: G.bullets.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), b.own === "e" ? 1 : 0, b.color, b.slow ? 1 : 0]),
    I: G.pickups.map((it) => ({ k: it.kind, x: Math.round(it.x), y: Math.round(it.y), r: it.r, id: it.id, pr: it.price, t: it.t, lv: it.lava, n: it.n, t0: it.t0, sx: it.sx, sy: it.sy, u: it.used ? 1 : undefined, h: it.hold ? Math.round(it.hold * 10) / 10 : undefined })),
    Dr: G.drones.map((d) => [Math.round(d.x), Math.round(d.y), rd(d.life)]), Tm: G.temps, L: G.lines, X: G.texts.slice(-40).map((t) => [Math.round(t.x), Math.round(t.y), t.t, t.c, rd(t.life)]),
    fx: NET.fx, sfx: NET.sfx, kf: NET.kfx, bn: G.bannerT > 0 ? [G.bannerTxt, rd(G.bannerT)] : 0, sh: rd(G.shake), fd: rd(G.fade), wx: rd(G.whiteFx ?? 0), Pt: (G.portals || []).map((q) => [Math.round(q.x), Math.round(q.y), rd(q.t)]) };   /* 12-04 傳送門同步給房客 */
  if (sig !== NET.gridSig || NET.snapN % 30 === 0) { NET.gridSig = sig; s.G = G.room.grid; s.M = [...G.floorMap.values()].map((c) => [c.x, c.y, c.type, c.seen ? 1 : 0, c.visited ? 1 : 0, c.curse ? 1 : 0]); }
  NET.snapN++;
  return s;
}
function hostNet(dt) {
  if (NET.role !== "host" || !G.R || !G.room || !NET.guests.length || ["lobby", "mp", "over"].includes(G.state)) return;
  NET.sendT -= dt; if (NET.sendT > 0) return; NET.sendT = 1 / 15;
  netBroadcast(makeSnap()); NET.fx = []; NET.sfx = []; NET.kfx = [];
}
// ---- guest side
function guestOnData(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "roster") { NET.roster = m.names; NET.myName = "P" + (m.me + 1); mpRender(); return; }
  if (m.t === "deny") { mpMsg("⚠ " + m.why); mpReset(); mpRender(); return; }
  if (m.t === "start") {
    meta.runs++; saveSoon(); NET.myId = m.you;
    G.R = { endless: !!m.endless, floor: 1, depth: 1, loop: 0, mult: 1, crystals: 0, t: 0, kills: 0, mods: [], mana: !!m.mn, diff: m.df }; DATA.setMode(m.df); accRunStart(m.endless, m.df, !!m.mn);
    G.PL = []; G.ME = null; G.P = null; G.enemies = []; G.bullets = []; G.pickups = []; G.temps = []; G.lines = []; G.drones = []; G.texts = []; G.parts = []; G.floorMap = null; G.room = null; NET.gridMap = new Map();
    setState("play"); return;
  }
  if (m.t === "s") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) applySnap(m); return; }
  if (m.t === "choice") {
    const box = $("choiceCards"); box.innerHTML = "";
    for (const id of m.ids) { const d = DATA.relics[id]; if (!d) continue; const b = document.createElement("button"); b.className = "card"; b.innerHTML = `<div class="ic">${icHtml(d.icon)}</div><b>${d.name}</b><span>${d.desc}</span>`; b.onclick = () => { netSend({ t: "pick", id }); setState("play"); }; box.appendChild(b); }
    setState("choice"); return;
  }
  if (m.t === "lore") { if (Number.isInteger(m.id)) loreGain(m.id, false); return; }
  if (m.t === "over") {
    const st = {}; for (const k of ST_KEYS) if (+m.st?.[k] > 0 && k !== "talkXh") st[k] = +m.st[k];   // the run as the host counted it + my own chats
    if (G.R?.st?.talkXh) st.talkXh = G.R.st.talkXh; if (G.R?.st?.gmask) st.gmask = G.R.st.gmask; st.time = Math.round(G.R?.t || 0); if (G.R) G.R.statsDone = true;
    codexMerge();   // 12-02 客人自己的收藏圖鑑
    if (!ACC.on) statsMerge(st);
    if (!ACC.on) { meta.crystals += m.got; if (m.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, m.depth); else meta.best = Math.max(meta.best, m.floor); if (m.win) meta.wins++; saveNow(); }
    $("overTitle").textContent = i18nAny(m.title); $("overBody").innerHTML = i18nAny(m.body) + `<br>你的遺物：${(G.ME?.relics ?? []).map((k) => DATA.relics[k] ? DATA.relics[k].icon + DATA.relics[k].name : "").join("、") || "無"}`;
    $("overBody").insertAdjacentHTML("beforeend", nextReasons(m.got, m.win, !!m.info?.extracted));   // 12-03 客人也看得到下一局的理由
    setState("over");
    if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", `<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got: m.got, depth: m.depth, floor: m.floor, win: !!m.win, endless: !!m.endless, st, info: m.info, codex: G.R?.cx }); }
    achCheck(); return;
  }
}
function applySnap(s) {
  Object.assign(G.R, { floor: s.R.f, depth: s.R.d, loop: s.R.l, endless: !!s.R.e, mult: s.R.m, crystals: s.R.c, t: s.R.t, kills: s.R.k, diff: s.R.df, curseWave: s.R.cw, stolen: s.R.so ? { id: s.R.so } : null, mana: !!s.R.mn });
  if (s.M) { const old = G.floorMap; G.floorMap = new Map(); for (const [x, y, type, seen, visited, curse] of s.M) { const k = GEN.key(x, y), c = old?.get(k) && old.get(k).type === type && G.R.depth === NET.mapDepth ? old.get(k) : { x, y, type }; c.seen = !!seen; c.visited = !!visited; c.curse = !!curse; G.floorMap.set(k, c); } NET.mapDepth = G.R.depth; }
  if (!G.floorMap) return;
  const rk = s.rm + ":" + s.R.d, newRoom = NET.lastRm !== rk; NET.lastRm = rk;   /* 12-04 換房：位置直接跳過去（不要從遠處滑過整個畫面），自己的角色閃一圈 */
  if (newRoom) G.meMark = 1.6;
  G.room = G.floorMap.get(s.rm) ?? G.room; if (!G.room) return;
  if (s.G) G.room.grid = s.G;
  if (!G.room.grid) return;
  G.room.cleared = !s.lk; NET.lk = !!s.lk;
  // players (keep objects so the position can be smoothed)
  const oldP = new Map(G.PL.map((p) => [p.id, p]));
  G.PL = s.P.map((q) => { const p = oldP.get(q.id) ?? { id: q.id, x: q.x, y: q.y, r: 12, inp: {}, rollCd: 1 }; Object.assign(p, { skin: SKINS[q.kn] ? q.kn : "explorer", name: q.n, col: q.c, tx: q.x, ty: q.y, hp: q.hp, maxHp: q.mh, shield: q.sh, maxShield: q.ms, inv: q.iv, rollT: q.rt, jumpT: q.jt || 0, jumpDur: q.jd || 0.55, mx: q.mx, my: q.my, aim: q.a, face: Math.cos(q.a) >= 0 ? 1 : -1, weapons: q.w, wi: q.wi, coins: q.co, relics: q.rl, buffT: q.bt, slowT: q.sl, frozenT: q.fr || 0, burnT: q.bn || 0, grabId: q.gb || 0, frostImmune: !!q.fi, rollCdT: q.rc, rollCd: q.rcd, down: !!q.dn, mp: q.mp ?? 0, maxMp: q.mmp ?? 0, curseT: q.cs, char: q.ch, skillT: q.sk, skillCd: q.sc, pet: q.pt ? { x: q.pt[0], y: q.pt[1], hp: q.pt[2], maxHp: q.pt[3], r: 11 } : null, orbT: q.ob ? q.ob[0] : 0, orbN: q.ob ? q.ob[1] : 0, orbRad: q.ob ? q.ob[2] : 0, orbRr: q.ob ? q.ob[3] || 10 : 10 }); if ((q.sn || 0) !== (p.swingN || 0)) { if (p.swingN !== undefined) p.swingAt = performance.now(); p.swingN = q.sn || 0; } if (!oldP.has(q.id) || newRoom) { p.x = q.x; p.y = q.y; } return p; });
  G.ME = G.PL.find((p) => p.id === NET.myId) ?? G.PL[0]; G.P = G.ME;
  const oldE = new Map(G.enemies.map((e) => [e.id, e]));
  G.enemies = s.E.map((q) => { const e = oldE.get(q.i) ?? { id: q.i, x: q.x, y: q.y, ang: 0 }; Object.assign(e, { type: q.ty, tx: q.x, ty: q.y, r: q.r, hp: q.hp, maxHp: q.mh, boss: !!q.b, name: i18nAny(q.n), st: q.st, hitsN: q.gh, rollsN: q.gr, grip: q.gp, stT: q.sT, t: q.tt, flash: q.fl ? 0.05 : 0, elite: q.el, spawn: q.sp, frozenT: q.fz, slowT: q.sw, burn: q.bu, aimA: q.aa, shield: q.sd, maxShield: q.msd, bz: q.bz, hasteT: q.hs ? 1 : 0, curse: q.cu, d: q.b ? { name: i18nAny(q.n), color: q.c } : DATA.enemies[q.ty] }); if (newRoom || Math.hypot(e.x - q.x, e.y - q.y) > 120) { e.x = q.x; e.y = q.y; } return e; });
  G.bullets = s.B.map(([x, y, vx, vy, r, e, color, slow]) => ({ x, y, vx, vy, r, own: e ? "e" : "p", color, slow, life: 1 }));
  G.pickups = s.I.map((q) => ({ kind: q.k, x: q.x, y: q.y, r: q.r, id: q.id, price: q.pr, t: q.t, lava: q.lv, n: q.n, t0: q.t0, sx: q.sx, sy: q.sy, used: !!q.u, hold: q.h }));
  G.drones = (s.Dr ?? []).map(([x, y, life]) => ({ x, y, life })); G.portals = (s.Pt ?? []).map(([x, y, t]) => ({ x, y, t })); G.temps = s.Tm; G.lines = s.L; G.texts = s.X.map(([x, y, t, c, life]) => ({ x, y, t: i18nAny(t), c, life }));   // 12-01 房主的語言 → 自己的語言
  for (const [x, y, c, n] of s.fx) burst(x, y, c, n);
  for (const k of s.sfx) SFX[k]?.();
  for (const [sk, kind, x, y] of s.kf ?? []) playFx(sk, kind, x, y);
  if (s.bn) { G.bannerTxt = i18nAny(s.bn[0]); G.bannerT = s.bn[1]; }
  G.shake = Math.max(G.shake, s.sh); G.fade = Math.max(G.fade, s.fd); G.whiteFx = Math.max(G.whiteFx ?? 0, s.wx ?? 0);   /* 12-03 Boss 倒下白閃也同步給房客 */
  // shared pause for a decision someone else is making
  G.doorCall = s.dw || 0;
  G.waitTxt = s.wt && s.wf !== NET.myId ? i18nAny(s.wt) : s.dw && s.dw[1] === NET.myId ? i18nAny(`等隊友靠過來… ${Math.ceil(s.dw[2])}`) : "";   // 12-03 別人在選：只顯示上方小字，照常移動
  if (G.state === "netwait" || (!s.wt && G.state === "choice")) setState("play");
}
function guestTick(dt) {
  G.R.t += dt;
  const k = 1 - Math.exp(-dt * 16);
  for (const p of G.PL) if (p.tx !== undefined) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
  for (const e of G.enemies) if (e.tx !== undefined) { e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; }
  for (const b of G.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  G.parts = G.parts.filter((p) => p.life > 0); if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
  for (const t of G.texts) { t.life -= dt; t.y -= 30 * dt; } G.texts = G.texts.filter((t) => t.life > 0);
  G.shake = Math.max(0, G.shake - 40 * dt); G.bannerT -= dt; G.fade = Math.max(0, G.fade - dt);
  if (!G.ME || !G.room?.grid) return;
  // input -> host (aim is worked out here so mouse / auto-aim feel the same as playing alone)
  const inp = readLocalInput(G.ME);
  if (!inp.hasAim) { G.P = G.ME; const tgt = nearestEnemy(); inp.aim = tgt ? Math.atan2(tgt.y - G.ME.y, tgt.x - G.ME.x) : Math.hypot(inp.mx, inp.my) > 0.2 ? Math.atan2(inp.my, inp.mx) : G.ME.aim; }
  if (G.state !== "play") { inp.mx = inp.my = 0; inp.fire = false; }
  NET.inT -= dt;
  const sig = `${rd(inp.mx)},${rd(inp.my)},${inp.fire ? 1 : 0},${Math.round(inp.aim * 20)}`;
  if ((sig !== NET.inSig && NET.inT <= 0) || NET.inT <= -0.2) { netSend({ t: "in", mx: rd(inp.mx), my: rd(inp.my), a: Math.round(inp.aim * 100) / 100, f: inp.fire ? 1 : 0 }); NET.inSig = sig; NET.inT = 1 / 30; }
  const hint = G.state === "play" && !G.ME.down ? nearItem() : null; $("bUse").classList.toggle("on", !!hint);
  $("hintTxt").textContent = hint ? itemLabel(hint) + (isTouch ? "　按「互動」" : "　按 E") : "";
}
function mpStartRun(endless) {
  if (NET.role !== "host") return;
  startRun(endless);
  NET.gridSig = ""; NET.snapN = 0; NET.sendT = 0;
  for (const g of NET.guests) g.link.send({ t: "start", endless: G.R.endless, df: G.R.diff, mn: G.R.mana ? 1 : 0, you: g.p.id });
}

export { NET, guestTick, hostNet, makeSnap, mpHost, mpJoin, mpMsg, mpRender, mpReset, mpStartRun, netBroadcast, netSend, rd };
