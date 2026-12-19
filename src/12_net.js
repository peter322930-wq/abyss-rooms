import { $, G, T, VH, VW, clamp, dist, i18nAny, icHtml } from './00_setup.js';
import { ACC, accRunEnd, accRunStart, meta, saveNow, saveSoon } from './01_save.js';
import { SFX } from './02_audio.js';
import { PCOL, banner, here, startRun, withP } from './04_run.js';
import { armClean, armWear } from './04a_armor.js';
import { enClean } from './04b_ench.js';
import { anomGuestTick, anomK, anomPack, anomUnpack, riftAvail, wdist } from './04x_anomaly.js';
import { floorKind, inRoom, locked, rmOf, roomsSplit } from './05_rooms.js';
import { move } from './06a_collision.js';
import { nearestEnemy } from './06b_weapons.js';
import { burst, dmgHtml, ghostCurse, hurtPlayer } from './06c_damage.js';
import { beamLength } from './07_enemies.js';
import { giveRelic, interact, nearItem, ownedChar, roll, swapWeapon, useSkill } from './08_player.js';
import { ST_KEYS, achCheck, codexMerge, loreGain, statsMerge } from './09_story.js';
import { broomCast } from './14e_artifact_fx.js';
import { SKINS, ownedSkin, playFx } from './10_skins.js';
import { choiceCard, payoutLine, die, nextReasons, renderLobby, setState, surveyOffer } from './11_panels.js';
import { bulletHitPlayer, readLocalInput, updateHint } from './13_update.js';
import { BC } from './16b_mod_blockly.js';
// ---------------------------------------------------------------- 11-29 co-op: room code + P2P (net.js / PeerJS)
// The host's browser runs the whole game; guests only send input (move / aim / fire / actions) and draw the snapshots the host
// sends 15 times a second. Up to 4 players. Everyone keeps their own permanent upgrades and gets the crystals of the run.
const NET = { kfx: [], role: null, link: null, guests: [], code: "", myName: "", myId: "", closer: null, sendT: 0, inT: 0, eid: 1, fx: [], sfx: [], wait: "", waitFor: "", pick: null, gridSig: "", snapN: 0, alive: false,
  txN: 0, clk: 0, hclk: 0, off: undefined, ex: 0, exd: 0, curHt: undefined, viewHt: undefined, delay: 0.1, eKnown: new Map(), hist: [], qSend: new Map(), inQ: 0,
  iv: 0, ivDown: 0, lastSn: 0, choiceSn: 0, curRm: "", round: 0, earlySnap: null, mapSn: 0,
  fps: 60, rtt: 0, hostFps: 0, pgT: 0, rcv: /** @type {number[][]} */ ([]) };   // 12-05 連線狀態小字（延遲、漏掉的快照、房主／本機 FPS）
// 最近 10 秒漏掉幾份快照（晚到的不算漏）：期待收到的編號範圍 − 實際收到的份數
function netMiss() { const r = NET.rcv; if (r.length < 2) return 0; let lo = Infinity, hi = 0; const got = new Set(); for (const [, sn] of r) { lo = Math.min(lo, sn); hi = Math.max(hi, sn); got.add(sn); } return Math.max(0, hi - lo + 1 - got.size); }   // 12-05 快照頻率、通道不照順序用的快照編號   // 12-04 卡頓優化用（見下面 guestTick）
for (const k of Object.keys(SFX)) { const f = SFX[k]; SFX[k] = (...a) => { if (NET.role === "host" && NET.sfx.length < 24 && !NET.sfx.includes(k)) NET.sfx.push(k); return f(...a); }; }
function netSend(o) { if (NET.round && o.t !== "po" && o.t !== "pg") o.rn = NET.round; NET.link?.send(o); }
function netBroadcast(o) { if (NET.round) o.rn = NET.round; for (const g of NET.guests) g.link.send(o); }
function mpMsg(t) { $("mpInfo").textContent = t; }
// 先撤銷舊連線的回呼再 close。即使 PeerJS 仍在載入，或 close 同步觸發 onClose，也不會清掉下一間房。
let mpGeneration = 0;
function mpReset() {
  const closer = NET.closer;
  mpGeneration++;
  Object.assign(NET, { role: null, link: null, guests: [], code: "", closer: null, pick: null, wait: "", waitFor: "", alive: false,
    roster: [], myId: "", myName: "", round: 0, earlySnap: null, rtt: 0, pgT: 0, fx: [], sfx: [], kfx: [] });
  try { closer?.close(); } catch { }
}
async function mpConnect(open, callbacks) {
  /** @type {any} */ (window).ABYSS_LOADEN?.();
  const generation = mpGeneration, guarded = {};
  for (const [event, callback] of Object.entries(callbacks)) {
    guarded[event] = (...args) => { if (generation === mpGeneration) callback(...args); };
  }
  try {
    const closer = await open(guarded);
    if (generation === mpGeneration) NET.closer = closer;
    else closer.close();
  } catch (e) {
    if (generation === mpGeneration) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); }
  }
}
function mpRender() {
  const host = NET.role === "host", guest = NET.role === "guest";
  $("mpStart").style.display = host ? "flex" : "none"; $("mpJoinBox").style.display = NET.role ? "none" : "flex"; $("bMpHost").style.display = NET.role ? "none" : "block";
  $("mpCodeShow").textContent = host && NET.code ? NET.code : ""; $("mpCodeWrap").style.display = host && NET.code ? "block" : "none";
  const names = host ? [`${NET.myName}（你，房主）`, ...NET.guests.map((g) => g.name)] : NET.roster ?? [];
  $("mpRoster").innerHTML = names.length ? "隊伍：" + names.map((n, i) => `<b style="color:${PCOL[i % 4]}">${n}</b>`).join("　") : "";
  $("bMpLeave").textContent = NET.role ? "離開房間" : "返回大廳"; $("bWaitLeave").style.display = guest ? "block" : "none";
}
function sanitizeUp(up) { const o = {}; for (const u of DATA.meta) o[u.id] = clamp(Math.floor(+up?.[u.id] || 0), 0, u.max); return o; }
// 12-05 主人：聯機時有取名字就顯示名字，沒取名才用 P1～P4（名字是房客自己送來的 → 房主這邊先清掉怪字元、限 12 字、撞名加編號）
function cleanName(s) { return String(s ?? "").replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, "").trim().slice(0, 12); }
function hostRoster() {
  NET.myName = cleanName(ACC.name) || "P1";
  const used = new Set([NET.myName]);
  NET.guests.forEach((g, i) => { let n = g.nm || "P" + (i + 2); if (used.has(n)) n = (n + "·" + (i + 2)).slice(0, 14); used.add(n); g.name = n; });
  const pn = [NET.myName, ...NET.guests.map((g) => g.name)], names = [`${NET.myName}（房主）`, ...pn.slice(1)];
  NET.guests.forEach((g, i) => g.link.send({ t: "roster", names, pn, me: i + 1 })); mpRender();
}
async function mpHost() {
  mpReset(); NET.role = "host"; NET.myName = cleanName(ACC.name) || "P1"; mpRender(); mpMsg("正在建立房間…");
  return mpConnect(cb => AbyssNet.host(cb), {
    onOpen(code) { NET.code = code; NET.alive = true; mpMsg("把房間代碼告訴朋友，他們在「加入房間」輸入就能進來（最多 4 人）。人到齊再按開始。"); mpRender(); },
    onConn() { },
    onData: hostOnData,
    onClose(link) { hostDrop(link); },
    onError(e) { mpMsg("⚠ " + e.message); if (!NET.code) { mpReset(); mpRender(); } },
  });
}
function hostOnData(link, m) {
  if (!m || typeof m !== "object") return;
  let g = NET.guests.find((q) => q.link === link);
  if (m.t === "pg") { link.send({ t: "po", c: m.c }); return; }   // 12-05 連線狀態：量來回延遲
  if (m.t === "po") { if (g && typeof m.c === "number") { const r = performance.now() - m.c; if (r >= 0 && r < 10000) g.rtt = g.rtt ? g.rtt * 0.6 + r * 0.4 : r; } return; }
  if (m.t === "hello") {
    if (g) return;
    if (G.R && !["lobby", "mp", "over"].includes(G.state)) { link.send({ t: "deny", why: "房主正在遊戲中，請等這局結束再加入" }); return; }
    if (NET.guests.length >= 3) { link.send({ t: "deny", why: "房間已滿（最多 4 人）" }); return; }
    NET.guests.push({ link, nm: cleanName(m.nm), up: sanitizeUp(m.up), ch: DATA.chars[m.ch] ? m.ch : "rookie", skin: SKINS[m.sk] ? m.sk : "explorer", ar: armClean(m.ar), ah: !!m.ah, en: enClean(m.en ?? {}), name: "", eSent: new Set(), txN: 0, pend: { fx: [], sfx: [], kf: [] }, needG: true, z: !!m.z && ZOK, bd: !!m.bd, bClr: true }); hostRoster(); SFX.pick(); return;
  }
  if (m.rn && m.rn !== NET.round) return;
  const p = g?.p; if (!p || !G.R || !G.PL.includes(p)) return;
  // 無序通道上只接受最新的翻滾或取消事件。未帶序號的舊版仍可加入。
  if (m.t === "rollCancel" || (m.t === "act" && m.a === "roll" && m.rs != null)) {
    if (!Number.isSafeInteger(m.rs) || m.rs <= (g.rollSeq ?? 0)) return;
    g.rollSeq = m.rs;
    G.rollIntents?.delete(p);
    if (m.t === "rollCancel") return;
    const room = rmOf(p);
    if (m.rd !== G.R.depth || !room || m.rm !== GEN.key(room.x, room.y)) return;
  }
  if (m.t === "in") {
    if (m.q && m.q <= (p.inQ || 0)) return;  // 晚到的舊輸入不要蓋掉新的
    g.lastInput = performance.now();
    const i = p.inp;
    i.mx = clamp(+m.mx || 0, -1, 1); i.my = clamp(+m.my || 0, -1, 1);
    i.aim = Number.isFinite(m.a) ? m.a : 0; i.hasAim = true; i.fire = !!m.f;
    if (m.q > (p.inQ || 0)) { p.inQ = m.q | 0; p.inQt = G.R.t; }
  }
  else if (m.t === "hit") hostGuestHit(p, m);   // 12-04 房客自己判定中彈
  else if (m.t === "act" && ["roll", "swap", "use", "skill"].includes(m.a)) {
    // 翻滾和方向鍵可能同幀送出，無序通道下動作自帶方向，舊客戶端仍沿用上一筆輸入。
    const directed = m.a === "roll" && Number.isFinite(m.dx) && Number.isFinite(m.dy) && Math.abs(Math.hypot(m.dx, m.dy) - 1) <= 0.0001;
    const act = directed ? () => roll({ mx: m.dx, my: m.dy }) : { roll, swap: swapWeapon, use: interact, skill: useSkill }[m.a];
    inRoom(rmOf(p), () => withP(p, act));
  }
  else if (m.t === "pick" && NET.pick && NET.pick.p === p && NET.pick.ids.includes(m.id)) { NET.pick = null; G.waitTxt = ""; withP(p, () => giveRelic(m.id)); if (G.state === "netwait") setState("play"); }
}
function hostDrop(link) {
  const g = NET.guests.find((q) => q.link === link); if (!g) return;
  NET.guests = NET.guests.filter((q) => q !== g);
  if (g.p && G.R && G.PL.includes(g.p)) {
    G.PL = G.PL.filter((q) => q !== g.p); banner(`${g.p.name} 離開了`);
    if (NET.pick?.p === g.p) { NET.pick = null; G.waitTxt = ""; if (G.state === "netwait") setState("play"); }
    for (const b of G.bullets) if (b.pp === g.p) b.pp = G.ME;
    if (G.PL.length && !G.PL.some((q) => !q.down) && ["play", "netwait"].includes(G.state)) { die(); return; }   /* 12-13 修：房主倒下時唯一活著的房客斷線 → 卡死 */
  }
  if (["mp", "lobby", "over"].includes(G.state)) hostRoster(); else mpRender();
}
// 12-04 邀請連結：房主按「傳邀請連結」→ 網址帶 ?join=代碼；朋友點開就自動進房（不用手打代碼）
function inviteUrl(code) { return location.origin + location.pathname + "?join=" + encodeURIComponent(code); }
async function shareInvite() {
  if (!NET.code) return; const url = inviteUrl(NET.code), msg = $("mpInvMsg");
  try { if (navigator.share) { await navigator.share({ title: "深淵房間", text: `來跟我一起打深淵房間！點連結直接進我的房間（代碼 ${NET.code}）`, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); if (msg) msg.textContent = "✔ 已複製邀請連結，貼給朋友就好"; } catch { prompt("複製這個邀請連結給朋友：", url); }
}
function joinFromUrl() {
  let code = ""; try { code = (new URLSearchParams(location.search).get("join") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); } catch { }
  if (code.length < 4) return;
  try { const u = new URL(location.href); u.searchParams.delete("join"); history.replaceState(null, "", u.toString()); } catch { }
  joinCode(code, `朋友邀請你加入房間 ${code}`);
}
function joinCode(code, why) {   // 邀請連結／好友邀請共用：打開連線畫面、填好代碼、直接加入
  if (NET.role) mpReset(); setState("mp"); mpRender(); /** @type {HTMLInputElement} */ ($("mpCode")).value = code; if (why) mpMsg(why); mpJoin();
}
async function mpJoin() {
  const code = /** @type {HTMLInputElement} */ ($("mpCode")).value.trim().toUpperCase(); if (code.length < 4) { mpMsg("請輸入房主給你的房間代碼"); return; }
  mpReset(); NET.role = "guest"; mpRender(); mpMsg("連線中…（第一次可能要 5～10 秒）");
  return mpConnect(cb => AbyssNet.join(code, cb), {
    onConn(link) { NET.link = link; NET.alive = true; link.send({ t: "hello", up: meta.up, ch: ownedChar(meta.char), sk: ownedSkin(meta.skin), ar: armWear(), ah: meta.armHide ? 1 : 0, en: enClean(meta.ench), v: 1, nm: ACC.name || "", z: ZOK ? 1 : 0, bd: 1 }); mpMsg("已加入房間 " + code + "，等房主按開始…"); },
    onData(link, m) { guestOnData(m); },
    onClose() { guestLost("房主離開了，連線中斷"); },
    onError(e) { mpMsg("⚠ " + e.message); mpReset(); mpRender(); },
  });
}
function guestLost(why) {
  if (NET.role !== "guest") return;
  const inRun = G.R && !["lobby", "mp"].includes(G.state);
  mpReset(); G.R = null; G.PL = []; G.ME = null; G.P = null;
  if (inRun || G.state === "over") { $("overTitle").textContent = "連線中斷"; $("overBody").textContent = why; setState("over"); } else { renderLobby(); setState("mp"); mpRender(); mpMsg("⚠ " + why); }
}
// ---- host -> guests snapshot
const rd = (v) => Math.round(v * 10) / 10;
// 12-04 主人：房客看不到幽幽之王選項 → 等待文字照實列出房主現在能選的（通關／撤離／繼續往下／挑戰幽幽之王）
function extractWaitTxt() {
  const R = G.R; if (!R) return "";
  const g = R.floor === 3 && R.ghostAt !== R.depth;
  if (riftAvail()) return R.sys ? "等待房主決定：撤離、繼續下一輪，還是進入失序世界…" : R.endless ? "等待房主決定：撤離、繼續往下，還是進入失序世界…" : "等待房主決定：通關，還是進入失序世界…";   // 12-15
  if (g) { const c = DATA.ghost.cost, have = Math.floor(R.crystals); return R.endless ? `等待房主決定：撤離、繼續往下，還是挑戰幽幽之王（要 💎${c}，本局有 ${have}）…` : `等待房主決定：通關，還是挑戰幽幽之王（要 💎${c}，本局有 ${have}）…`; }
  return "等待房主決定：撤離，還是繼續深入…";
}
function makeSnap(sub = false, noB = false) {   // 12-06 noB＝不打包子彈（房客都看得懂 Bd 時，子彈改成每位房客各自送「新的／變向的」）   // 12-05 sub＝做「別間」的快照（給在別的房間的房客；房主那間才算編號、等待字）
  const split = roomsSplit();
  let crates = 0;
  for (const row of G.room.grid) for (const tile of row) if (tile === 2) crates++;
  // 換房時 g.room 另外重設差量表。箱子或迴廊開關改變時只更新格子與地圖。
  NET.lastSig = G.R.depth + ":" + G.R.floor + ":" + crates + (G.room.wrapY ? "w" : "");
  // 12-03 誰在做選擇（房客畫面上方小字提示，不再蓋住畫面）
  const [wt, wf] = NET.pick ? [`等待 ${NET.pick.p.name} 選遺物…`, NET.pick.p.id] : G.state === "choice" ? [`等待 ${G.ME?.name ?? "P1"} 選遺物…`, G.ME?.id ?? ""] : G.state === "extract" ? [extractWaitTxt(), G.ME?.id ?? ""] : ["", ""];
  if (NET.pick && !sub) G.waitTxt = wt;
  let wt2 = wt, wf2 = wf; if (!wt && G.doorW) { wt2 = `${G.doorW.p.name} 要去下一間，靠過去集合… ${Math.ceil(G.doorW.t)}`; wf2 = G.doorW.p.id; }   /* 12-04 出門集合 */
  const s = { t: "s", lk: locked() ? 1 : 0, wt: wt2, wf: wf2, xp: G.state === "extract" && !NET.pick && !G.R.sys && !riftAvail() ? (G.R.floor === 3 && !G.R.endless ? 2 : 1) : undefined, dw: G.doorCall || 0,
    R: { ac:G.R.armorClears, f: G.R.floor, d: G.R.depth, l: G.R.loop, e: G.R.endless ? 1 : 0, m: G.R.mult, c: G.R.crystals, t: rd(G.R.t), k: G.R.kills, df: G.R.diff, cw: G.room.curse ? G.room.wave : 0, so: G.R.stolen?.id ?? 0, mn: G.R.mana ? 1 : 0, bl: G.R.bless?.id ?? 0, bu: G.R.bless?.until ?? 0, tw: G.room.trial ? G.room.tw ?? 0 : 0, sg: G.R.str | 0 },
    rm: GEN.key(G.room.x, G.room.y), rr: G.room.rerollN || undefined, rn: NET.round || undefined,
    P: G.PL.map((p) => ({ id: p.id, n: p.name, c: p.col, kn: p.skin, x: rd(p.x), y: rd(p.y), hp: p.hp, mh: p.maxHp, sh: p.shield, ms: p.maxShield, iv: rd(p.inv), rt: rd(p.rollT), jt: p.jumpT > 0 ? rd(p.jumpT) : 0, hl: p.healUntil > performance.now() ? Math.round(p.healUntil - performance.now()) : 0, gd: p.gold || undefined, md: p.medOn ? 1 : 0, jd: p.jumpDur || 0,
      // 僅施放時補足畫面需要的座標。較早版本的房客仍可使用原欄位。
      jf: p.jumpT > 0 ? [rd(p.jx0), rd(p.jy0), rd(p.jx1), rd(p.jy1)] : undefined,
      bf: p.weapons?.[p.wi] === "broom" && p.swingAt && performance.now() - p.swingAt < 1000 ? broomCast.get(p) : undefined,
      mx: rd(p.mx || 0), my: rd(p.my || 0), a: rd(p.aim), w: p.weapons, wi: p.wi, co: p.coins, rl: p.relics, bt: rd(p.buffT), sl: rd(p.slowT), fr: rd(p.frozenT || 0), bn: rd(p.burnT || 0), gb: p.grabId || 0, fi: p.frostImmune ? 1 : 0, rc: rd(p.rollCdT), rcd: p.rollCd, dn: p.down ? 1 : 0, mp: rd(p.mp ?? 0), mmp: p.maxMp ?? 0, cs: rd(p.curseT || 0), cf: rd(p.confT || 0), rk: split ? GEN.key(rmOf(p).x, rmOf(p).y) : undefined, sn: p.swingN || 0, sx: p.sixN || 0, ch: p.char, sk: rd(p.skillT || 0), sc: rd(p.skillCd || 0), pt: p.pet ? [rd(p.pet.x), rd(p.pet.y), Math.ceil(p.pet.hp), p.pet.maxHp] : 0, ob: p.orbT > 0 ? [rd(p.orbT), p.orbN, p.orbRad, p.orbRr || 10] : 0, sp: rd(p.speed || 0), ar: p.arm && !p.armHide && (p.arm.head || p.arm.chest || p.arm.legs) ? [p.arm.head || "", p.arm.chest || "", p.arm.legs || ""] : 0, ms2: p.mossSh > 0 ? 1 : 0, dg: p.dg > 0 ? Math.round(p.dg) : undefined, q: p.inQ || 0, qa: p.inQ ? Math.round((G.R.t - (p.inQt ?? G.R.t)) * 1000) : 0 })),
    E: G.enemies.map((e) => packE(e)),
    I: G.pickups.map((it) => ({ k: it.kind, x: Math.round(it.x), y: Math.round(it.y), r: it.r, id: it.id, pr: it.price, t: it.t, lv: it.lava, n: it.n, t0: it.t0, sx: it.sx, sy: it.sy, u: it.used ? 1 : undefined, h: it.hold ? Math.round(it.hold * 10) / 10 : undefined })),
    Dr: G.drones.map((d) => [Math.round(d.x), Math.round(d.y), rd(d.life)]), Tm: G.temps, L: G.lines, At: (G.atr || []).map((a) => [Math.round(a.x), Math.round(a.y), a.k, rd(a.life), a.r]),
    bn: G.bannerT > 0 ? [G.bannerTxt, rd(G.bannerT)] : 0, sh: rd(G.shake), fd: rd(G.fade), wx: rd(G.whiteFx ?? 0), Pt: (G.portals || []).map((q) => [Math.round(q.x), Math.round(q.y), rd(q.t)]), Bh: (G.bholes || []).map((q) => [Math.round(q.x), Math.round(q.y), rd(q.t), rd(q.life)]) };   /* 12-05 黑洞同步給房客 */   /* 12-04 傳送門同步給房客 */
  if (G.room.rift) s.A = anomPack(G.room);   // 12-15 失序世界：這間的法則狀態
  if (!noB) Object.assign(s, packB());
  for (const t of G.texts) if (!t._sn) t._sn = ++NET.txN;
  if (!sub) NET.snapN++;
  return s;
}
// 12-04 卡頓優化：資料瘦身
// 怪物：0／空的欄位不送；種類、名字、顏色、菁英這些不會變的，只在這位房客第一次看到這隻怪時送（ES），每 3 秒全部補送一次

function packE(e) {
  const o = { i: e.id, x: rd(e.x), y: rd(e.y), r: e.r, hp: Math.ceil(e.hp), mh: Math.ceil(e.maxHp), st: e.st, gh: e.hitsN || 0, gr: e.rollsN || 0, gp: Math.round(e.grip || 0), sT: rd(e.stT || 0), tt: rd(e.t || 0), fl: e.flash > 0 ? 1 : 0, sp: rd(e.spawn || 0), fz: rd(e.frozenT || 0), sw: rd(e.slowT || 0), bu: e.burn > 0 ? 1 : 0, aa: rd(e.aimA || 0), sd: Math.ceil(e.shield || 0), msd: Math.ceil(e.maxShield || 0), bz: e.bz ? 1 : 0, hs: e.hasteT > 0 ? 1 : 0, cu: e.curse ? 1 : 0 };
  for (const k in o) if (k !== "i" && k !== "x" && k !== "y" && !o[k]) delete o[k];
  // 招式欄位只在鎖定期間附加。傳送房主端截線長度，避免浮點取整使掩體邊緣失準。
  if (e.boss && e.st === "beam") {
    o.bk = e.k ?? 0;
    o.aa = Math.round((e.aimA || 0) * 10000) / 10000;
    if (e.k === 1) o.bl = beamLength(e);
  }
  if(e.hunt)o.hunt=1;
  if (e.bh) o.bh = 1;
  return o;
}
const eStatic = (e) => e.boss
  ? [e.type, 1, e.name, e.d.color, e.elite ?? 0, e.d.touch ?? 0, e.reach ?? 0]
  : [e.type, 0, e.name, 0, e.elite ?? 0];
// 子彈：顏色改成編號（每份快照附一張色表），敵人子彈全送（要閃），自己人的子彈最多送 160 顆（只是畫面，平均抽樣）
const B_MINE_CAP = 160, B_ENEMY_CAP = 400;
function packB() {
  const pal = [], pi = new Map(), out = [];
  const col = (c) => { let i = pi.get(c); if (i === undefined) { i = pal.length; pal.push(c); pi.set(c, i); } return i; };
  const add = (b, own) => { const a = [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), own, col(b.color), b.slow ? 1 : 0];
    if (own) a.push(b.dmg === 1 ? 0 : b.dmg, rd(b.freeze || 0), rd(b.burnE || 0), b.curse ? 1 : 0, b.src || 0);   /* 12-04 敵人子彈多帶傷害和效果，房客自己判定中彈用 */
    // 友彈不傳送傷害，使用尾端選填欄傳送玩家代號。舊封包沒有代號時維持原亮度。
    if(!own&&b.pp?.id)a.push(b.pp.id);
    while (a.length > 7 && !a[a.length - 1]) a.pop(); out.push(a); };
  let en = 0, mine = 0; for (const b of G.bullets) if (b.own === "e") en++; else mine++;
  const step = mine > B_MINE_CAP ? mine / B_MINE_CAP : 1; let acc = 0, ei = 0;
  for (const b of G.bullets) {
    if (b.own === "e") { if (ei++ < B_ENEMY_CAP) add(b, 1); }
    else { acc += 1; if (acc >= step) { acc -= step; add(b, 0); } }
  }
  return { B: out, BC: pal };
}
// 12-06 主人（手機當房主還是卡）：子彈改「事件同步」——子彈是直線飛的，房客知道起點和速度就能自己算。
//   每位房客記一張「已經告訴他的子彈」表（g.bK：子彈物件 → [編號, vx, vy, r, 送出時間]），每份快照只送：
//   n＝新出現的、速度或大小變了的（反彈、追蹤、被黑洞吸）、超過 2.5 秒沒更新的（保險重對一次）；x＝消失的編號；c＝換房間全部清掉。
//   跳過的快照不會呼叫這裡，所以下一份送出去的自然包含這段時間的所有變化（通道會補送，不會掉）。
NET.bid = 0;
function bulletEnc(b) {
  const own = b.own === "e" ? 1 : 0, a = [b.nid, Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), rd(b.r), own, b.color, b.slow ? 1 : 0];
  if (own) a.push(b.dmg === 1 ? 0 : b.dmg, rd(b.freeze || 0), rd(b.burnE || 0), b.curse ? 1 : 0, b.src || 0);
  if(!own&&b.pp?.id)a.push(b.pp.id);
  while (a.length > 9 && !a[a.length - 1]) a.pop(); return a;
}
function bulletDelta(g, bullets) {
  const clr = !!g.bClr || !g.bK; if (clr) g.bK = new Map(); g.bClr = false;
  const K = g.bK, now = NET.hclk, n = [], x = [], cur = new Set();
  let mine = 0; for (const b of bullets) if (b.own !== "e") mine++;
  const step = Math.max(1, Math.ceil(mine / B_MINE_CAP)); let ei = 0;
  for (const b of bullets) {
    if (b.own === "e" && ei++ >= B_ENEMY_CAP) continue;
    if (!b.nid) b.nid = ++NET.bid;
    if (b.own !== "e" && b.nid % step) continue;   // 自己人的子彈太多：只送一部分（只是畫面）
    cur.add(b); const k = K.get(b), r = rd(b.r);
    if (!k || Math.abs(k[1] - b.vx) + Math.abs(k[2] - b.vy) > 2 || k[3] !== r || k[5]!==b.own || k[6]!==b.pp?.id || now - k[4] > 2.5) { n.push(bulletEnc(b)); K.set(b, [b.nid, b.vx, b.vy, r, now,b.own,b.pp?.id]); }
  }
  for (const [b, k] of K) if (!cur.has(b)) { x.push(k[0]); K.delete(b); }
  /** @type {any} */ const o = {}; if (n.length) o.n = n; if (x.length) o.x = x; if (clr) o.c = 1; return o;
}
// 房客端：照快照編號判斷新舊（通道不照順序）。tomb＝已經消失的編號（晚到的舊資料不能把它變回來）
function applyBd(s) {
  const sn = s.sn || 0, D = s.Bd || {}, M = NET.bMap || (NET.bMap = new Map()), T = NET.bTomb || (NET.bTomb = new Map()), now = performance.now();
  if (D.c && sn > (NET.bClrSn || 0)) { NET.bClrSn = sn; for (const [id, r] of M) if (r.sn < sn) M.delete(id); }
  if (sn >= (NET.bClrSn || 0)) {
    for (const id of D.x || []) { const r = M.get(id); if (!r || r.sn <= sn) M.delete(id); if (!(T.get(id) >= sn)) T.set(id, sn); }
    for (const a of D.n || []) {
      const [id, x, y, vx, vy, r, e, col, slow, dm, fz, bn, cu, src] = a; const tb = T.get(id); if (tb !== undefined && tb >= sn) continue;
      const old = M.get(id); if (old && old.sn > sn) continue;
      const b = old?.b ?? {}; Object.assign(b, { x, y, vx, vy, r, own: e ? "e" : "p", color: col, slow, life: 1, ownerId: !e&&typeof dm==="string"?dm:undefined, dmg: e&&dm || 1, freeze: fz || 0, burnE: bn || 0, curse: cu || 0, src: src || 0 });
      M.set(id, { b, sn, at: now });
    }
  }
  for (const [id, r] of M) if (now - r.at > 6000) M.delete(id);   // 保險：6 秒沒消息的子彈拿掉（正常 2.5 秒內一定會重對）
  if (T.size > 4000) { let k = T.size - 3000; for (const id of T.keys()) { if (k-- <= 0) break; T.delete(id); } }
  G.bullets = Array.from(M.values(), r => r.b);
}
const SNAP_IV = 1 / 20;   // 每秒 20 份快照（以前 15）
// 12-06 主人：手機當房主上傳太慢 → 快照壓縮後再送（瀏覽器內建 deflate，快照是重複很多的 JSON，通常剩 1/4～1/6）。
//   房客 hello 帶 z:1 表示看得懂壓縮的 {t:"z", d:base64}；舊版房客不帶就照舊送原文。壓縮是非同步的，同一位房客最多同時壓 2 份，多的跳過
const ZOK = typeof CompressionStream === "function" && typeof DecompressionStream === "function" && !/[?&]netz=0/.test(location.search);   // ?netz=0＝關掉（除錯用）
function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, /** @type {any} */ (u8.subarray(i, i + 0x8000))); return btoa(s); }
async function zip(str) { return new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); }
async function unzip(d) { const bin = atob(d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text(); }
function sendSnap(g, s) {   // 回傳「大約送了多少字」（壓縮的用上次的壓縮比估）
  if (!g.z) return +g.link.send(s) || 0;
  const str = JSON.stringify(s); if (str.length < 1500) return +g.link.send(s) || 0;
  g.zBusy = (g.zBusy || 0) + 1;
  const current = () => (s.rn || 0) === NET.round && NET.guests.includes(g);
  zip(str).then((u) => { if (!current()) return; const d = b64(u); g.zr = d.length / str.length; g.link.send({ t: "z", d }); }).catch(() => { if (!current()) return; g.z = false; try { g.link.send(s); } catch { } }).finally(() => { g.zBusy--; });
  return Math.round(str.length * (g.zr || 0.3));
}
const NET_BUSY = 48 * 1024;   // 這位房客的連線還有超過 48KB 沒送出去 → 這次先跳過，不要越積越多（越積越卡的主因）
function hostNet(dt, away = false) {
  NET.hclk += dt;
  if (NET.role !== "host" || !G.R || !G.room || !NET.guests.length || ["lobby", "mp", "over"].includes(G.state)) return;
  NET.pgT = (NET.pgT ?? 0) - dt; if (NET.pgT <= 0) { NET.pgT = 2; const c = performance.now(); for (const g of NET.guests) g.link.send({ t: "pg", c }); }   // 12-05 每 2 秒量一次延遲
  NET.sendT -= dt; if (!away && NET.sendT > 0) return; NET.sendT = away ? 0 : NET.iv || SNAP_IV; let maxLen = 0;
  const now = performance.now();
  const allBd = NET.guests.every((g) => g.bd), base = makeSnap(false, allBd), baseSig = NET.lastSig, full = NET.snapN % 60 === 1, main = G.room;
  const subSnap = new Map();   // 12-05 分頭探索：在別間的房客收那間的快照（同一間只做一次）
  const fx = NET.fx, sfx = NET.sfx, kf = NET.kfx; NET.fx = []; NET.sfx = []; NET.kfx = [];
  for (const g of NET.guests) {
    const gc = g.p && G.PL.includes(g.p) ? rmOf(g.p) : main, isSub = gc !== main;
    if (isSub && !subSnap.has(gc)) subSnap.set(gc, inRoom(gc, () => [makeSnap(true, allBd), NET.lastSig, G.texts, G.bullets]));
    const [gs, gsig, gtexts, gbul] = isSub ? subSnap.get(gc) : [base, baseSig, G.texts, G.bullets];
    // 打破箱子只更新地圖，不重傳整間的敵人種類和彈幕。實際換房才重設差量表。
    if (g.room !== gc) { g.room = gc; g.needG = true; g.eSent.clear(); g.bClr = true; g.pend = { fx: [], sfx: [], kf: [] }; }
    if (gsig !== g.gridSig) { g.gridSig = gsig; g.needG = true; }
    // 房客斷網或被手機凍結時，不要無限重放最後一次方向或開火。
    if (g.p && g.lastInput != null && now - g.lastInput > 1200) {
      g.p.inp.mx = g.p.inp.my = 0; g.p.inp.fire = false; g.lastInput = null;
    }
    const pd = g.pend; pd.fx.push(...fx.filter((f) => (f.rm ?? main) === gc).map((f) => f.slice())); pd.sfx.push(...sfx.filter((k) => !pd.sfx.includes(k))); pd.kf.push(...kf.filter((f) => (f.rm ?? main) === gc).map((f) => f.slice()));
    if (pd.fx.length > 60) pd.fx.splice(0, pd.fx.length - 60); if (pd.sfx.length > 24) pd.sfx.splice(0, pd.sfx.length - 24); if (pd.kf.length > 30) pd.kf.splice(0, pd.kf.length - 30);
    // 12-06 主人回報（房主用手機網路、兩個房客都延遲 800ms+）：門檻原本固定 48KB，上傳慢時要排將近 1 秒才會跳過 →
    //   改成「上一份還有 3 成以上沒送出去就跳過」（門檻＝上一份大小 ×0.3，2KB～48KB），排隊最多約 1.3 份；本機模擬上傳 80KB/s：畫面落後 911→約 380ms（test_mpbw.html），房客看到的畫面不會越來越舊
    if (!away && ((g.link.busy?.() || 0) > clamp((g.lastLen || 0) * 0.3, 2048, NET_BUSY) || (g.z && (g.zBusy || 0) >= 2))) {   /* 12-06 壓縮還沒做完的也算塞住：要在組這份快照「之前」跳過，不然只送一次的怪物種類／地圖會被丟掉 */ g.skipN = (g.skipN || 0) + 1; maxLen = Math.max(maxLen, 30000); continue; }   // 塞住了 → 也一起降頻
    if (full) g.eSent.clear();
    /** @type {any} */ const s = { ...gs, aw: away ? 1 : 0, fx: pd.fx, sfx: pd.sfx, kf: pd.kf, sn: NET.snapN, ht: Math.round(NET.hclk * 1000), iv: Math.round((NET.iv || SNAP_IV) * 1000), hf: Math.round(NET.fps || 0) };
    if (g.bd) { s.Bd = bulletDelta(g, gbul); delete s.B; delete s.BC; }   // 12-06 子彈只送新的／變向的＋消失的編號
    const ES = {}; let es = 0; if (!isSub) for (const e of G.enemies) if (!g.eSent.has(e.id) || (e.boss && e.st === "beam" && e.k === 1)) { ES[e.id] = eStatic(e); g.eSent.add(e.id); es++; }
    if (es) s.ES = ES;
    const X = []; for (const t of gtexts) if (t._sn > g.txN) X.push([Math.round(t.x), Math.round(t.y), t.t, t.c, rd(t.life)]);
    g.txN = NET.txN; if (X.length) s.X = X.slice(-40);
    if (g.needG || NET.snapN % 90 === 0) { g.needG = false; s.G = gc.grid; s.M = [...G.floorMap.values()].map((c) => [c.x, c.y, c.type, c.seen ? 1 : 0, c.visited ? 1 : 0, c.curse ? 1 : 0, c.trial && (c.tw ?? 0) < 5 ? 1 : 0]); }
    g.lastLen = away ? +g.link.send(s) || 0 : sendSnap(g, s); maxLen = Math.max(maxLen, g.lastLen); g.pend = { fx: [], sfx: [], kf: [] };
  }
  if (away) return;
  // 12-05 快照很大（彈幕多）時降低頻率：每秒 20 → 15 → 10 份，房主上傳量不會爆（4 人時房主要送 3 份）；房客的補畫面會跟著調延後量
  const want = maxLen > 24000 ? 1 / 10 : maxLen > 13000 ? 1 / 15 : SNAP_IV;
  NET.iv = want > (NET.iv || SNAP_IV) ? want : (NET.ivDown = (NET.ivDown || 0) + 1) >= 20 ? (NET.ivDown = 0, want) : (NET.iv || SNAP_IV);   // 變慢立刻、變快要連續 20 次都小才回去（不要來回跳）
  if (want >= (NET.iv || SNAP_IV)) NET.ivDown = 0;
}
// 背景通知也按每位房客所在房間組包，保留各自的子彈差量表。頁面即將凍結，不等非同步壓縮。
document.addEventListener("visibilitychange", () => {
  if (!document.hidden || !G.R) return;
  try {
    if (NET.role === "host") hostNet(0, true);
    else if (NET.role === "guest") {
      netSend({ t: "in", q: ++NET.inQ, mx: 0, my: 0, a: G.ME?.aim || 0, f: 0 });
      NET.inT = 0; NET.inSig = "";
    }
  } catch { }
});
// ---- guest side
// 結算只接受本機會用的換行、粗體及小字。房主升級提示屬於房主的進度，房客另算自己的。
function guestSummary(body) {
  const summary = String(body ?? "").split('<div class="nextWhy">', 1)[0];
  return String(i18nAny(summary)).replace(/<(?!(?:br|\/?b|\/?small)>)/g, "&lt;");
}
function guestOnData(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "z") {
    const generation = mpGeneration;
    if (typeof m.d === "string" && m.d.length < 4e6) unzip(m.d).then((t) => {
      if (generation !== mpGeneration) return;
      const s = JSON.parse(t);
      if (s?.t === "s") guestOnData(s);
    }).catch(() => {});
    return;
  }
  // 同一房間再開一局時快照編號會歸零。新房主帶局號，舊版沒帶的訊息保留原有處理。
  if (m.rn && m.t !== "start" && m.rn !== NET.round) {
    if (m.t === "s" && m.rn > NET.round && m.M && m.G && (!NET.earlySnap || m.rn > NET.earlySnap.rn)) NET.earlySnap = m;
    return;
  }
  if (m.t === "roster") {
    if (!Array.isArray(m.names) || !Number.isInteger(m.me) || m.me < 1 || m.me > 3) return;
    NET.roster = m.names.slice(0, 4).map(n => String(n).replace(/[<>&]/g, "").slice(0, 48));
    NET.myName = (Array.isArray(m.pn) && cleanName(m.pn[m.me])) || "P" + (m.me + 1); mpRender(); return;
  }
  if (m.t === "pg") { netSend({ t: "po", c: m.c }); return; }   // 12-05 連線狀態
  if (m.t === "po") { if (typeof m.c === "number") { const r = performance.now() - m.c; if (r >= 0 && r < 10000) NET.rtt = NET.rtt ? NET.rtt * 0.6 + r * 0.4 : r; } return; }
  if (m.t === "deny") { mpMsg("⚠ " + m.why); mpReset(); mpRender(); return; }
  if (m.t === "start") {
    if (m.rn && m.rn <= NET.round) return;
    NET.round = m.rn || 0;
    const early = NET.earlySnap;
    NET.earlySnap = null; NET.mapSn = 0; NET.hostAway = false; NET.wasStale = false; NET.inT = 0; NET.inSig = ""; NET.hitCd = 0;
    meta.runs++; saveSoon(); NET.myId = m.you;
    G.R = { endless: !!m.endless, floor: 1, depth: 1, loop: 0, mult: 1, crystals: 0, t: 0, kills: 0, mods: [], mana: !!m.mn, diff: m.df }; DATA.setMode(m.df); if (DATA.difficulty[m.df]?.ultra) { if (m.endless) G.R.ultraFree = true; else G.R.keepMul = DATA.difficulty[m.df].keep ?? 0.5; }   /* 12-06 房客的究極簡單也帶回 5 成 */ accRunStart(m.endless, m.df, !!m.mn);
    G.PL = []; G.ME = null; G.P = null; G.enemies = []; G.bullets = []; G.pickups = []; G.temps = []; G.lines = []; G.drones = []; G.texts = []; G.parts = []; G.floorMap = null; G.room = null; NET.gridMap = new Map();
    cbClear(); CB.lag = 1; NET.hist = []; NET.qSend = new Map(); NET.eKnown = new Map(); NET.lastRm = undefined; NET.lastSn = 0; NET.choiceSn = 0; NET.rcv = []; NET.hostFps = 0; NET.off = undefined; NET.ex = 0; NET.exd = 0; NET.curHt = undefined; NET.bMap = new Map(); NET.bTomb = new Map(); NET.bClrSn = 0;
    setState("play"); if (early && early.rn === NET.round) applySnap(early); return;
  }
  if (m.t === "s") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) applySnap(m); return; }
  if (m.t === "choice") {
    if (!G.R || G.R.statsDone || !Array.isArray(m.ids)) return;
    NET.choiceSn = m.sn | 0;   // 12-05 比這張更早送出的快照不能把選單關掉（通道不照順序）
    const box = $("choiceCards"); box.innerHTML = "";
    for (const id of m.ids) { const d = DATA.relics[id]; if (!d) continue; const b = document.createElement("button"); choiceCard(b, id, G.ME ?? G.P); b.onclick = () => { netSend({ t: "pick", id }); setState("play"); }; box.appendChild(b); }
    setState("choice"); return;
  }
  if (m.t === "lore") { if (Number.isInteger(m.id)) loreGain(m.id, false); return; }
  if (m.t === "over") {
    if (!G.R || G.R.statsDone) return;
    if(m.rn===NET.round){G.R.depth=m.depth||G.R.depth;G.receiveArmor?.(m.ac);}
    const st = {}; for (const k of ST_KEYS) if (+m.st?.[k] > 0 && k !== "talkXh") st[k] = +m.st[k];   // the run as the host counted it + my own chats
    if (G.R?.st?.talkXh) st.talkXh = G.R.st.talkXh; if (G.R?.st?.gmask) st.gmask = G.R.st.gmask; st.time = Math.round(G.R?.t || 0); if (G.R) G.R.statsDone = true;
    codexMerge();   // 12-02 客人自己的收藏圖鑑
    if (!ACC.on) {G.forge?.settle(m.work); statsMerge(st);}
    if (!ACC.on) { meta.crystals = Math.min(DATA.crystalCap.hold, meta.crystals + Math.min(m.got, DATA.crystalCap.run)); if (m.endless) meta.bestEndless = Math.max(meta.bestEndless ?? 0, m.depth); else meta.best = Math.max(meta.best, m.floor); if (m.win) meta.wins++; saveNow(); }
    $("overTitle").textContent = i18nAny(m.title); $("overBody").innerHTML = guestSummary(m.body) + `<br>你的遺物：${(G.ME?.relics ?? []).map((k) => DATA.relics[k] ? DATA.relics[k].icon + DATA.relics[k].name : "").join("、") || "無"}`;
    $("overBody").insertAdjacentHTML("beforeend", dmgHtml());   // 12-16 房客自己的總傷害（房主算好放在快照 dg）
    $("overBody").insertAdjacentHTML("beforeend", nextReasons(m.got, m.win, !!m.info?.extracted));   // 12-03 客人也看得到下一局的理由
    if (G.forge) $("overBody").insertAdjacentHTML("beforeend",G.forge.summary(m.work));
    setState("over");
    if (ACC.on) { $("overBody").insertAdjacentHTML("beforeend", `<br><small id="overSrv">☁ 結算中…</small>`); accRunEnd({ got: m.got, depth: m.depth, floor: m.floor, win: !!m.win, endless: !!m.endless, st, info: m.info, codex: G.R?.cx }); }
    achCheck(); surveyOffer(!!m.win, !!m.info?.extracted); return;   // 12-05 新手問卷（房客也有）
  }
}
function applyMap(s) {
  // 同一深度可從幽幽之境進入失序世界，不沿用舊地圖的格子和房間狀態。
  const old = G.floorMap, floorKey = G.R.depth * 10 + G.R.floor;
  G.floorMap = new Map();
  for (const [x, y, type, seen, visited, curse, trial] of s.M) {
    const k = GEN.key(x, y), prev = old?.get(k);
    const c = prev && prev.type === type && floorKey === NET.mapDepth ? prev : { x, y, type };
    c.seen = !!seen; c.visited = !!visited; c.curse = !!curse; c.trial = !!trial; c.tw = trial ? 0 : 5;
    G.floorMap.set(k, c);
  }
  // 房客用與 gen.js 相同的相鄰規則還原通道，避免地圖斷路，快照不需增加欄位。
  const dirs = Object.entries(GEN.DIRS);
  for (const c of G.floorMap.values()) {
    c.doors = {};
    for (const [d, [dx, dy]] of dirs) if (G.floorMap.has(GEN.key(c.x + dx, c.y + dy))) c.doors[d] = true;
  }
  NET.mapDepth = floorKey; NET.mapSn = s.sn || 0;
}
function setEStatic(e, st) {
  // 舊房主只送五個欄位。普通頭目的接觸值與 spawnBoss 相同，缺延伸量視為零。
  const [ty, b, n, c, el, touch = 2, reach = 0] = st;
  Object.assign(e, { type: ty, boss: !!b, name: i18nAny(n), elite: el || undefined, reach,
    d: b ? { name: i18nAny(n), color: c, touch } : DATA.enemies[ty] });
}
function snapEvents(s) {   // 一次性的東西（飄字、特效、音效）：快照晚到也照樣播
  for (const [x, y, t, c, life] of s.X ?? []) G.texts.push({ x, y, t: i18nAny(t), c, life });   // 12-01 房主的語言 → 自己的語言；12-04 只送新的字，飄字自己算
  if (G.texts.length > 80) G.texts.splice(0, G.texts.length - 80);
  for (const [x, y, c, n] of s.fx ?? []) burst(x, y, c, n);
  for (const k of s.sfx ?? []) SFX[k]?.();
  for (const [sk, kind, x, y] of s.kf ?? []) playFx(sk, kind, x, y);
}
// 12-05 通道改成不照順序：比已經套用的還舊的快照，畫面狀態不用（會倒退），只收它帶的一次性資料：
//   怪物種類（ES）、飄字特效音效、這一層的地圖（M）和這間房的格子（G）——這些只在某一份快照裡送一次，不收會卡住
function staleSnap(s) {
  if (s.ES) for (const id in s.ES) { const k = Number.isNaN(+id) ? id : +id; if (!NET.eKnown.has(k)) { const e = { id: k, x: 0, y: 0, ang: 0 }; setEStatic(e, s.ES[id]); NET.eKnown.set(k, e); } }
  if (s.R.d !== G.R.depth || s.R.f !== G.R.floor) return;
  const floorKey = s.R.d * 10 + s.R.f;
  if (s.M && (!G.floorMap || NET.mapDepth !== floorKey || s.sn > NET.mapSn)) applyMap(s);
  if (s.rm !== NET.curRm) return;
  if (s.G && G.floorMap && NET.mapDepth === floorKey) {
    const r = G.floorMap.get(s.rm);
    if (r && (!r.grid || s.sn > (r.gridSn || 0))) { r.grid = s.G; r.gridSn = s.sn; G.room = r; }
  }
  if (s.Bd) applyBd(s);
  snapEvents(s);
}
function applySnap(s) {
  if (s.sn) { const now = performance.now(); NET.rcv.push([now, s.sn]); while (NET.rcv.length && NET.rcv[0][0] < now - 10000) NET.rcv.shift(); }   // 12-05 連線狀態：最近 10 秒收到哪幾份
  if (s.hf) NET.hostFps = s.hf;
  if (s.sn && s.sn <= (NET.lastSn || 0)) { staleSnap(s); return; }
  if (s.sn) NET.lastSn = s.sn;
  Object.assign(G.R, { floor: s.R.f, depth: s.R.d, loop: s.R.l, endless: !!s.R.e, mult: s.R.m, crystals: s.R.c, t: s.R.t, kills: s.R.k, diff: s.R.df, curseWave: s.R.cw, stolen: s.R.so ? { id: s.R.so } : null, mana: !!s.R.mn, bless: s.R.bl ? { id: s.R.bl, until: s.R.bu } : null, trialW: s.R.tw ?? 0, str: s.R.sg | 0 });
  if(s.rn===NET.round)G.receiveArmor?.(s.R.ac);
  NET.curRm = s.rm;
  if (s.M) applyMap(s);
  if (!G.floorMap || NET.mapDepth !== s.R.d * 10 + s.R.f) { staleSnap(s); return; }
  const room = G.floorMap.get(s.rm);
  if (!room || (!s.G && !room.grid)) { staleSnap(s); return; }
  const rk = s.rm + ":" + NET.mapDepth, newRoom = NET.lastRm !== rk; NET.lastRm = rk;
  if (newRoom) { NET.viewHt = undefined; G.meMark = 1.6; G.parts = []; G.texts = []; }
  G.room = room;
  if (s.G) { room.grid = s.G; room.gridSn = s.sn; }
  room.rerollN = s.rr || 0;
  room.cleared = !s.lk; NET.lk = !!s.lk;
  // players (keep objects so the position can be smoothed)
  // 12-04 補畫面的時間軸用「房主送出時的時間」（s.ht），不是到達時間 → 網路忽快忽慢不會讓動作一頓一頓。
  //   off＝自己時鐘減房主時鐘的最小值（＝最快那次的網路延遲），ex／exd＝比最快多慢了多少、忽快忽慢多少 → 畫面延後量 delay
  const ht = (s.ht ?? 0) / 1000, d = NET.clk - ht;
  if (NET.off === undefined || d < NET.off) NET.off = d; else NET.off += (d - NET.off) * 0.002;
  const extra = d - NET.off; NET.ex += (extra - NET.ex) * 0.1; NET.exd += (Math.abs(extra - NET.ex) - NET.exd) * 0.1;
  const iv = s.iv > 0 ? s.iv / 1000 : SNAP_IV; NET.delay = clamp(iv + NET.ex + 2 * NET.exd + 0.01, iv, 0.3);   /* 12-05 房主快照頻率會依大小調整（s.iv 毫秒） */ NET.curHt = ht;
  const oldP = new Map(G.PL.map((p) => [p.id, p]));
  G.PL = s.P.map((q) => { const p = oldP.get(q.id) ?? { id: q.id, x: q.x, y: q.y, r: 12, inp: {}, rollCd: 1 }; Object.assign(p, { skin: SKINS[q.kn] ? q.kn : "explorer", name: q.n, col: q.c, tx: q.x, ty: q.y, hp: q.hp, maxHp: q.mh, shield: q.sh, maxShield: q.ms, inv: q.iv, rollT: q.rt, jumpT: q.jt || 0, healUntil: q.hl ? performance.now() + q.hl : (p.healUntil || 0), gold: q.gd ?? 0, medOn: !!q.md, jumpDur: q.jd || 0.55, mx: q.mx, my: q.my, aim: q.a, face: Math.cos(q.a) >= 0 ? 1 : -1, weapons: q.w, wi: q.wi, coins: q.co, relics: q.rl, buffT: q.bt, slowT: q.sl, frozenT: q.fr || 0, burnT: q.bn || 0, grabId: q.gb || 0, frostImmune: !!q.fi, rollCdT: q.rc, rollCd: q.rcd, down: !!q.dn, mp: q.mp ?? 0, maxMp: q.mmp ?? 0, curseT: q.cs, confT: q.cf || 0, away: !!q.rk && q.rk !== s.rm, rk: q.rk, char: q.ch, skillT: q.sk, skillCd: q.sc, pet: q.pt ? { x: q.pt[0], y: q.pt[1], hp: q.pt[2], maxHp: q.pt[3], r: 11 } : null, orbT: q.ob ? q.ob[0] : 0, orbN: q.ob ? q.ob[1] : 0, orbRad: q.ob ? q.ob[2] : 0, orbRr: q.ob ? q.ob[3] || 10 : 10, sixN: q.sx || 0, arm: q.ar ? { head: q.ar[0], chest: q.ar[1], legs: q.ar[2] } : null, mossSh: q.ms2 || 0, dg: q.dg || 0 }); if ((q.sn || 0) !== (p.swingN || 0)) { if (p.swingN !== undefined || (q.bf && oldP.has(q.id))) p.swingAt = performance.now(); p.swingN = q.sn || 0; }
    if (Array.isArray(q.jf) && q.jf.length === 4 && q.jf.every(Number.isFinite)) [p.jx0, p.jy0, p.jx1, p.jy1] = q.jf;
    if (Array.isArray(q.bf) && q.bf.length === 4 && q.bf.every(Number.isFinite) && (q.bf[3] === 1 || q.bf[3] === 2)) broomCast.set(p, q.bf);
    p.speed = q.sp || p.speed || 0;
    if (q.id === NET.myId) meFromSnap(p, q, !oldP.has(q.id) || newRoom);
    else { if (!oldP.has(q.id) || newRoom) { p.x = q.x; p.y = q.y; p.sm = null; } pushSample(p, q.x, q.y); }
    return p; });
  G.ME = G.PL.find((p) => p.id === NET.myId) ?? G.PL[0]; G.P = G.ME;
  const oldE = new Map(G.enemies.map((e) => [e.id, e]));
  const ES = s.ES ?? {};
  G.enemies = s.E.map((q) => { const e = oldE.get(q.i) ?? NET.eKnown.get(q.i) ?? { id: q.i, x: q.x, y: q.y, ang: 0 }; const st = ES[q.i];
    if (st) { setEStatic(e, st); NET.eKnown.set(q.i, e); }
    Object.assign(e, { tx: q.x, ty: q.y, r: q.r ?? 0, hp: q.hp ?? 0, maxHp: q.mh ?? 0, st: q.st, hitsN: q.gh ?? 0, rollsN: q.gr ?? 0, grip: q.gp ?? 0, stT: q.sT ?? 0, t: q.tt ?? 0, flash: q.fl ? 0.05 : 0, spawn: q.sp ?? 0, frozenT: q.fz ?? 0, slowT: q.sw ?? 0, burn: q.bu ?? 0, aimA: q.aa ?? 0, shield: q.sd ?? 0, maxShield: q.msd ?? 0, bz: q.bz ?? 0, hasteT: q.hs ? 1 : 0, curse: q.cu ?? 0 });
    // 混版時用舊的剩餘時間保守提示。新資料明確區分未鎖定、瞄準與已開火。
    e.k = q.st === "beam" ? (q.bk ?? (q.sT >= 0.8 ? 1 : 2)) : 0;
    e.beamLen = e.k === 1 ? q.bl : undefined;
    e.hunt=!!q.hunt;
    e.bh = !!q.bh;
    if (e.k === 1 || newRoom || !e.sm || Math.hypot(e.x - q.x, e.y - q.y) > 120) { e.x = q.x; e.y = q.y; e.sm = null; } pushSample(e, q.x, q.y); return e; }).filter((e) => e.d);   // 還沒收到種類的怪（極少數：快照被跳過）先不畫
  if (newRoom || NET.eKnown.size > 400) { const live = new Set(s.E.map((q) => q.i)); for (const k of NET.eKnown.keys()) if (!live.has(k)) NET.eKnown.delete(k); }
  const BC = s.BC ?? [];
  if (s.Bd) applyBd(s); else if (s.B) { NET.bMap = new Map(); G.bullets = s.B.map(([x, y, vx, vy, r, e, ci, slow, dm, fz, bn, cu, src]) => ({ x, y, vx, vy, r, own: e ? "e" : "p", color: BC[ci] ?? ci, slow, life: 1, ownerId: !e&&typeof dm==="string"?dm:undefined, dmg: e&&dm || 1, freeze: fz || 0, burnE: bn || 0, curse: cu || 0, src: src || 0 })); }
  if (s.A || G.room.anom) anomUnpack(G.room, s.A);   // 12-15 失序世界
  NET.lastSnap = performance.now(); NET.hostAway = !!s.aw;
  G.pickups = s.I.map((q) => ({ kind: q.k, x: q.x, y: q.y, r: q.r, id: q.id, price: q.pr, t: q.t, lava: q.lv, n: q.n, t0: q.t0, sx: q.sx, sy: q.sy, used: !!q.u, hold: q.h }));
  G.drones = (s.Dr ?? []).map(([x, y, life]) => ({ x, y, life })); G.portals = (s.Pt ?? []).map(([x, y, t]) => ({ x, y, t })); G.bholes = (s.Bh ?? []).map(([x, y, t, life]) => ({ x, y, t, life })); G.temps = s.Tm; G.lines = s.L; G.atr = (s.At ?? []).map(([x, y, k, life, r]) => ({ x, y, k, life, r }));
  snapEvents(s);
  if (s.bn) { G.bannerTxt = i18nAny(s.bn[0]); G.bannerT = s.bn[1]; }
  G.shake = Math.max(G.shake, s.sh); G.fade = Math.max(G.fade, s.fd); G.whiteFx = Math.max(G.whiteFx ?? 0, s.wx ?? 0);   /* 12-03 Boss 倒下白閃也同步給房客 */
  // shared pause for a decision someone else is making
  G.doorCall = s.dw || 0;
  G.waitTxt = s.xp && s.wf !== NET.myId ? payoutLine(G.R, meta.crystals, s.xp === 2) : s.wt && s.wf !== NET.myId ? i18nAny(s.wt) : s.dw && s.dw[1] === NET.myId ? i18nAny(`等隊友靠過來… ${Math.ceil(s.dw[2])}`) : "";   // 12-03 別人在選：只顯示上方小字，照常移動
  if (G.state === "netwait" || (!s.wt && G.state === "choice" && !(s.sn <= (NET.choiceSn || 0)))) setState("play");
}
// ---- 12-04 卡頓優化（房客端）
// 1) 補畫面：別的玩家和怪物不再「追」最新位置，而是記下最近幾份快照，畫「稍早一點」的時間點、在兩份快照之間內插 → 動作連續不抖。
//    延後多少看快照實際到達的間隔（網路越不穩延越多，0.06～0.25 秒）。
function pushSample(o, x, y) { if (!o.sm) o.sm = []; o.sm.push([NET.curHt ?? NET.clk, x, y]); if (o.sm.length > 10) o.sm.shift(); }
// 最高延遲 300 ms，在 20 Hz 要留至少 7 份樣本。調整延遲或基準時鐘時，平滑追上新時間，避免倒退、跳格。
function guestViewTime(dt) {
  const target = NET.clk - (NET.off ?? 0) - NET.delay;
  if (NET.viewHt == null || Math.abs(target - NET.viewHt) > 0.5) NET.viewHt = target;
  else NET.viewHt += clamp(target - NET.viewHt, dt * 0.85, dt * 1.15);
  return NET.viewHt;
}
// 無限迴廊上下相接。479 → 1 的位移是兩格像素，不能沿直線穿過房間中心。
function netDY(d) {
  return G.room?.wrapY && Math.abs(d) > VH / 2 ? d - Math.sign(d) * VH : d;
}
function netY(y) {
  return G.room?.wrapY && (y < 0 || y >= VH) ? (y % VH + VH) % VH : y;
}
function sampleAt(o, t) {
  const s = o.sm; if (!s?.length) return null;
  if (t <= s[0][0]) return [s[0][1], s[0][2]];
  for (let i = s.length - 1; i > 0; i--) { const a = s[i - 1], b = s[i]; if (t >= a[0] && t <= b[0]) { const k = (t - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * k, netY(a[2] + netDY(b[2] - a[2]) * k)]; } }
  const b = s[s.length - 1], a = s[s.length - 2]; if (!a) return [b[1], b[2]];
  const ex = Math.min(t - b[0], 0.1), d = Math.max(b[0] - a[0], 1 / 60);   // 快照晚到：照最後的速度最多往前推 0.1 秒
  return [b[1] + (b[1] - a[1]) / d * ex, netY(b[2] + netDY(b[2] - a[2]) / d * ex)];
}
// 2) 本機預測：自己的角色按下就動（不用等房主回傳）。每份快照帶「房主處理到我第幾個輸入、處理了多久」，
//    拿來對照自己當時算的位置；有落差就在 0.1～0.2 秒內慢慢修正，差太多（被擊退、卡牆）直接跳過去。
function predictable(p) { return G.state === "play" && !p.down && !(p.frozenT > 0) && !p.grabId && !(p.rollT > 0) && !(p.jumpT > 0) && p.speed > 0; }
function histAt(t) {
  const h = NET.hist; if (!h.length || t < h[0][0]) return null;
  for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) { const a = h[i], b = h[i + 1]; if (!b) return [a[1], a[2]]; const k = (t - a[0]) / ((b[0] - a[0]) || 1); return [a[1] + (b[1] - a[1]) * k, netY(a[2] + netDY(b[2] - a[2]) * k)]; }
  return null;
}
// 12-14 修正緩衝（學 slither.io）：位置有落差時「邏輯位置」立刻改對（碰撞、中彈都用正確的），
//   畫面上的角色不跳：把落差反向存進一個環形緩衝，接下來約 0.2 秒按餘弦曲線慢慢吃掉。多次修正直接疊加。
//   以前是小落差慢慢拉、超過 90 直接瞬移（被擊退時角色會一閃）；現在 400 以內都滑過去。
const CB_STEP = 0.008, CB_N = 25, CB_W = new Float32Array(CB_N);
for (let i = 0; i < CB_N; i++) CB_W[i] = 0.5 * (1 - Math.cos(Math.PI * (CB_N - 1 - i) / (CB_N - 1)));
const CB = { x: new Float32Array(CB_N), y: new Float32Array(CB_N), pos: 0, acc: 0, ox: 0, oy: 0, lag: 1 };
function cbClear() { CB.x.fill(0); CB.y.fill(0); CB.pos = 0; CB.acc = 0; CB.ox = CB.oy = 0; }
function cbAdd(dx, dy) {   // 邏輯位置剛剛跳了 (dx, dy)：畫面先抵銷，之後慢慢放掉
  CB.ox -= dx; CB.oy -= dy;
  for (let j = 0, k = CB.pos; j < CB_N; j++, k = (k + 1) % CB_N) { CB.x[k] -= dx * CB_W[j]; CB.y[k] -= dy * CB_W[j]; }
}
function cbTick(dt) {   // 固定 8ms 一步，跟幀率無關
  CB.acc += dt; let n = 0;
  while (CB.acc >= CB_STEP && n++ < CB_N) { CB.acc -= CB_STEP; CB.ox = CB.x[CB.pos]; CB.oy = CB.y[CB.pos]; CB.x[CB.pos] = 0; CB.y[CB.pos] = 0; CB.pos = (CB.pos + 1) % CB_N; }
  if (n >= CB_N) CB.acc = 0;
}
function meOffset() { return NET.role === "guest" ? CB : null; }   // 畫圖時加在自己角色上的偏移（15_main）
function meFromSnap(p, q, reset) {
  if (reset || !predictable(p) || !NET.predOn) { p.x = reset ? q.x : p.x; p.y = reset ? q.y : p.y; p.cx = p.cy = 0; NET.hist = []; NET.follow = !reset; if (reset) cbClear(); return; }
  const sent = NET.qSend.get(q.q); if (sent === undefined) return;
  const h = histAt(sent + (q.qa || 0) / 1000); if (!h) return;
  const ex = q.x - h[0], ey = netDY(q.y - h[1]), d = Math.hypot(ex, ey);
  if (d <= 1.5) return;
  p.x += ex; p.y = netY(p.y + ey); for (const s of NET.hist) { s[1] += ex; s[2] = netY(s[2] + ey); }
  if (d > 400) cbClear(); else cbAdd(ex, ey);   // 太遠（傳送）就直接過去
}
function guestMove(me, inp, dt) {
  NET.predOn = predictable(me);
  if (!NET.predOn) {   // 翻滾、倒地、冰凍、被纏住：跟著房主的位置走
    const k = 1 - Math.exp(-dt * 18); me.x += (me.tx - me.x) * k; me.y = netY(me.y + netDY(me.ty - me.y) * k); NET.hist = []; me.cx = me.cy = 0; return;
  }
  const fk = floorKind(me.x, me.y), slowF = (!me.frostImmune && (fk === "frost" || fk === "rime") ? 0.4 : 1) * (!me.frostImmune && me.slowT > 0 ? 0.55 : 1);
  const sp = me.speed * slowF * CB.lag * (G.room?.anom ? anomK(me, true) : 1);   // 12-15 失序世界：時間區、凝滯   // 12-14 快照斷斷續續時自己也慢下來（CB.lag），不要一路猜到很遠再被拉回來
  move(me, inp.pmx * sp * dt, inp.pmy * sp * dt, "player");
  me.x = clamp(me.x, -2, VW + 2); me.y = clamp(me.y, -2, VH + 2);
  NET.hist.push([NET.clk, me.x, me.y]); while (NET.hist.length && NET.hist[0][0] < NET.clk - 2) NET.hist.shift();
}
// 12-04 房客自己判定中彈（看到閃過就是閃過）：自己的角色碰到敵人子彈／敵人身體 → 告訴房主扣血；送出後 0.4 秒內不重複送（房主那邊也有無敵時間）
function guestHits(dt) {
  NET.hitCd = (NET.hitCd ?? 0) - dt; const me = G.ME;
  if (NET.hitCd > 0 || G.state !== "play" || me.down || me.inv > 0 || me.rollT > 0 || me.jumpT > 0) return;
  for (const b of G.bullets) if (b.own === "e" && b.life > 0 && (G.room?.wrapY ? wdist(me, b) : Math.hypot(me.x - b.x, me.y - b.y)) < me.r + b.r - 3) {
    netSend({ t: "hit", k: "b", d: b.dmg ?? 1, x: Math.round(b.x), y: Math.round(b.y), sl: b.slow ? 1 : 0, fz: b.freeze || 0, bn: b.burnE || 0, cu: b.curse ? 1 : 0, s: b.src || 0 });
    b.life = 0; b.x = -9999; NET.hitCd = 0.4; return;
  }
  for (const e of G.enemies) {
    if (e.dead || e.spawn > 0 || !e.d?.touch || e.bh) continue;
    const d = G.room?.wrapY ? wdist(me, e) : dist(me, e);
    if (d < (e.r || 12) + me.r - 2 + (e.reach ?? 0)) {
      netSend({ t: "hit", k: "t", e: e.id }); NET.hitCd = 0.4; return;
    }
  }
}
// 房主收到房客的中彈：子彈→找房主這邊離那個位置最近的敵人子彈（拿它的效果，並讓它消失），找不到就用房客送來的數值；身體→那隻怪要還在、而且離得不會太遠
function hostGuestHit(p, m) {
  if (p.down || !G.room || !here(p) || (p.hitAt ?? -9) > G.R.t - 0.25) return; p.hitAt = G.R.t;
  if (m.k === "b") {
    let hb = null, bd = 90; for (const b of G.bullets) if (b.own === "e" && b.life > 0) { const d = Math.hypot(b.x - (+m.x || 0), b.y - (+m.y || 0)); if (d < bd) { bd = d; hb = b; } }
    const b = hb ?? { dmg: clamp(+m.d || 1, 1, 30), slow: m.sl ? 1 : 0, freeze: clamp(+m.fz || 0, 0, 3), burnE: clamp(+m.bn || 0, 0, 10), curse: !!m.cu, src: m.s | 0, life: 1 };
    bulletHitPlayer(p, b);
  } else if (m.k === "t") {
    const e = G.enemies.find((q) => q.id === m.e && !q.dead && q.spawn <= 0 && q.d?.touch && !q.bh);
    if (!e || (G.room.wrapY ? wdist(e, p) : dist(e, p)) > e.r + p.r + (e.reach ?? 0) + 140) return;
    if (G.R.mana && (p.ramUntil ?? 0) > G.R.t) return;
    withP(p, () => { if (hurtPlayer(e.d.touch) && !p.down) { if (e.curse) p.curseT = 3; ghostCurse(p, e); } });
  }
}
function guestTick(dt) {
  G.R.t += dt; NET.clk += dt;
  NET.pgT -= dt; if (NET.pgT <= 0) { NET.pgT = 2; netSend({ t: "pg", c: performance.now() }); }   // 12-05 每 2 秒量一次延遲
  const rt = guestViewTime(dt);
  for (const p of G.PL) if (p !== G.ME) { const v = sampleAt(p, rt); if (v) { p.x = v[0]; p.y = v[1]; } }
  for (const e of G.enemies) { const v = sampleAt(e, rt); if (v) { e.x = v[0]; e.y = v[1]; } }
  for (const b of G.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  anomGuestTick(dt, G.ME);   // 12-15 失序世界：子彈的時間區／凝滯／迴廊、自己被奇點拉
  for (const p of G.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
  G.parts = G.parts.filter((p) => p.life > 0); if (G.parts.length > 600) G.parts.splice(0, G.parts.length - 600);
  for (const t of G.texts) { t.life -= dt; t.y -= 30 * dt; } G.texts = G.texts.filter((t) => t.life > 0);
  G.shake = Math.max(0, G.shake - 40 * dt); G.bannerT -= dt; G.fade = Math.max(0, G.fade - dt);
  if (!G.ME || !G.room?.grid) return;
  // input -> host (aim is worked out here so mouse / auto-aim feel the same as playing alone)
  const inp = readLocalInput(G.ME);
  if (!inp.hasAim) { G.P = G.ME; const tgt = nearestEnemy(); inp.aim = tgt ? Math.atan2(tgt.y - G.ME.y, tgt.x - G.ME.x) : Math.hypot(inp.mx, inp.my) > 0.2 ? Math.atan2(inp.my, inp.mx) : G.ME.aim; }
  const stale = performance.now() - (NET.lastSnap ?? performance.now()) > 1200;
  if (G.state !== "play" || stale || document.hidden) { inp.mx = inp.my = 0; inp.fire = false; }
  NET.inT -= dt;
  // 12-04 本機預測用「送出去的那個值」（四捨五入到 0.1），房主和自己算的才會一樣；輸入固定每 0.05 秒送一次（有變化最快 1/30 秒），每次編號
  inp.pmx = rd(inp.mx); inp.pmy = rd(inp.my);
  const sig = `${inp.pmx},${inp.pmy},${inp.fire ? 1 : 0},${Math.round(inp.aim * 20)}`;
  if ((sig !== NET.inSig && NET.inT <= 0) || NET.inT <= -1 / 60) {
    NET.inQ++; netSend({ t: "in", q: NET.inQ, mx: inp.pmx, my: inp.pmy, a: Math.round(inp.aim * 100) / 100, f: inp.fire ? 1 : 0 }); NET.inSig = sig; NET.inT = 1 / 30;
    NET.qSend.set(NET.inQ, NET.clk); if (NET.qSend.size > 120) NET.qSend.delete(NET.inQ - 120);
  }
  if (stale) { G.waitTxt = NET.hostAway ? "房主切到背景了，遊戲暫停中…" : "等待房主的畫面中…（房主可能切到背景，或網路不穩）"; }
  else if (NET.wasStale) G.waitTxt = "";
  NET.wasStale = stale;
  // 12-14 學 slither.io 的 lag_mult：一陣子沒收到快照 → 自己的移動每 8ms 乘 0.85 慢下來（最低 0.2）；恢復後每 8ms 加 0.05 回到正常
  { const since = (performance.now() - (NET.lastSnap ?? performance.now())) / 1000, steps = dt / CB_STEP;
    CB.lag = since > Math.max(0.35, 2 * NET.delay + 0.1) ? Math.max(0.2, CB.lag * Math.pow(0.85, steps)) : Math.min(1, CB.lag + 0.05 * steps); }
  cbTick(dt);
  guestMove(G.ME, inp, dt);
  if (!stale) guestHits(dt);
  updateHint(G.state === "play" && !G.ME.down ? nearItem() : null);
}
function mpStartRun(endless) {
  if (NET.role !== "host") return;
  startRun(endless);
  NET.pick = null; G.waitTxt = ""; NET.round++; NET.gridSig = ""; NET.snapN = 0; NET.sendT = 0; NET.iv = SNAP_IV; NET.ivDown = 0;
  for (const g of NET.guests) { g.eSent = new Set(); g.lastInput = null; g.room = null; g.needG = true; g.bK = null; g.bClr = true; g.txN = NET.txN; g.pend = { fx: [], sfx: [], kf: [] }; }
  for (const g of NET.guests) g.link.send({ t: "start", rn: NET.round, endless: G.R.endless, df: G.R.diff, mn: G.R.mana ? 1 : 0, you: g.p.id });
}

export { NET, extractWaitTxt, guestTick, hostNet, joinCode, joinFromUrl, makeSnap, meOffset, mpHost, mpJoin, mpMsg, mpRender, mpReset, mpStartRun, netBroadcast, netMiss, netSend, rd, shareInvite };
