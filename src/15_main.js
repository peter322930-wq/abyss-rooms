import { ART, CTRL, G, I18N_MISS, QS, RH, RW, T, VH, VW, ctlScale, cv, cx, isTouch, layNow, stickOnRight } from './00_setup.js';
import { moonPlateReady, syncVisualSettings } from './00a_moon.js';
import { ACC, accInit, meta, newsShow } from './01_save.js';
import { musicTick } from './02_audio.js';
import { banner, enterFloor, enterGhost, resumeRun, saveRun, startRun, withP } from './04_run.js';
import { armDrop, armWear } from './04a_armor.js';
import { farmSeedRoll } from './04c_farm.js';
import { SYS, sysGate, sysOn } from './04s_sys.js';
import { enterRift } from './04x_anomaly.js';
import { addEnemy, floorKind, goRoom, relicExclude, spawnBoss } from './05_rooms.js';
import { hits } from './06a_collision.js';
import { PFX, breakCrate, damageEnemy, dmgTick, hurtPlayer } from './06c_damage.js';
import { doAct, giveRelic, interact, roll, simOn } from './08_player.js';
import { achDone, campSetup, codexTick, loreGain, lorePlanFloor, npcTalk, runStats, statsNow } from './09_story.js';
import { ownedSkin, playFx, renderSkins, rubies } from './10_skins.js';
import { endRun, floorDone, layoutBtnTut, openPanel, quickStartMaybe, renderAch, renderJournal, renderLobby, setState, toastTick } from './11_panels.js';
import { NET, guestTick, hostNet, joinFromUrl, makeSnap, meOffset, mpHost, mpJoin, mpStartRun } from './12_net.js';
import { update } from './13_update.js';
import { draw } from './14a_draw_world.js';
import { HL, hudFrameEnd, hudFrameStart, mapStillCurrent } from './14c_draw_hud.js';
import { PF, anaErr, anaTick } from './14d_analytics.js';
import { modValidate } from './16_mods.js';
import { hubActive, hubDraw, hubOpen, hubTick } from './17_hub.js';
// ---------------------------------------------------------------- loop + resize
function resize() {
  HL.mapReady = false;
  syncVisualSettings();
  let s = Math.min(innerWidth / VW, innerHeight / VH); const dpr = G.lowFx ? 1 : Math.min(G.visualTier === 1 ? 1.5 : 2, devicePixelRatio || 1);
  // 12-04 朋友回報：手機橫向時右下的按鈕會擋住角色 → 把畫面往左靠，左右兩邊的黑邊集中到右邊給按鈕用；
  // 黑邊不夠的話畫面最多縮小 12% 讓出空間，剩下重疊的部分靠「角色靠近按鈕時按鈕變透明」（14c btnFade）
  let lg = null;
  if (isTouch && innerWidth > innerHeight) {
    const bw = 230 * ctlScale() + 30;   // 12-06 按鍵排開一點 → 右邊多留一些
    if (innerWidth - VW * s < bw) s = Math.max(s * 0.88, Math.min(s, (innerWidth - bw) / VW));
    const free = innerWidth - VW * s; lg = Math.max(0, Math.round(free - bw)); if (lg > free / 2) lg = Math.round(free / 2);
  }
  // 左手配置把可用邊距留在射擊鍵那一側。玩家自訂時以射擊鍵實際位置判定。
  if (lg != null && stickOnRight()) lg = Math.max(0, Math.floor(innerWidth - VW * s - lg));
  G.cvLeft = lg;
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.style.marginLeft = lg == null ? "" : lg + "px"; cv.style.marginRight = lg == null ? "" : "auto";
  { const wr = document.getElementById("wrap"); if (wr) wr.style.justifyContent = lg == null ? "" : "flex-start"; } cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
  hudLayout(s, dpr);
  layoutBtnTut();
}
// 12-02 手機版面：直立且上方空白夠大 → 角色資訊和小地圖畫到上方的 #hudTop；橫向 → 暫停鈕移到旁邊黑邊（沒有黑邊就放在小地圖左邊），不再擋住上面的門
function hudLayout(s, dpr) {
  const el = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudTop")), pb = document.getElementById("bPause");
  const top = (innerHeight - VH * s) / 2, side = G.cvLeft ?? (innerWidth - VW * s) / 2;   /* 12-04 畫面靠左時，左邊黑邊＝G.cvLeft */
  HL.dock = !!el && isTouch && innerHeight > innerWidth && top >= 120;
  if (el) {
    if (HL.dock) {
      const h = Math.floor(top - 56);
      el.style.display = "block"; el.style.left = side + "px"; el.style.top = (top - h - 2) + "px"; el.style.width = VW * s + "px"; el.style.height = h + "px";
      el.width = Math.round(VW * dpr); el.height = Math.round(h / s * dpr);
      HL.el = el; HL.ctx = el.getContext("2d"); HL.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); HL.ctx.imageSmoothingEnabled = false;
    } else { el.style.display = "none"; HL.ctx = null; HL.el = null; }
  }
  // 12-05 主人：電腦寬螢幕左右有黑邊 → 小地圖和樓層資訊移到右邊黑邊（#hudSide），不再蓋住遊戲畫面
  // 12-05 手機橫向：右邊黑邊給按鈕用 → 小地圖放左邊黑邊、暫停鈕下面
  const tl = isTouch && !HL.dock && innerWidth > innerHeight && G.cvLeft != null, ctop = (innerHeight - VH * s) / 2;
  const mirrored = tl && stickOnRight(), rightGap = Math.max(0, innerWidth - VW * s - side);
  { const rm = tl && !mirrored ? side : rightGap, Ws = Math.min(260, Math.floor((rm - 8) / s)); let sc = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudSide"));
    HL.side = !HL.dock && (tl ? Ws >= 120 : !isTouch && Ws >= 150);
    if (HL.side && !sc) { sc = document.createElement("canvas"); sc.id = "hudSide"; sc.style.cssText = "position:fixed;pointer-events:none;z-index:2;border-radius:0;box-shadow:none"; document.body.appendChild(sc); }
    if (sc) {
      if (HL.side) {
        const top = tl ? Math.max(ctop, 60) : ctop, hh = tl ? innerHeight - top - 4 : VH * s;   // 手機：讓開上面的暫停鈕
        sc.style.display = "block"; sc.style.left = Math.round(tl && !mirrored ? (side - Ws * s) / 2 : side + VW * s + 4) + "px"; sc.style.top = Math.round(top) + "px"; sc.style.width = Math.round(Ws * s) + "px"; sc.style.height = Math.round(hh) + "px";
        sc.width = Math.round(Ws * dpr); sc.height = Math.round(hh / s * dpr); HL.sEl = sc; HL.sW = Ws; HL.sCtx = sc.getContext("2d");
        HL.sCtx.setTransform(dpr, 0, 0, dpr, -(VW - Ws) * dpr, 0); HL.sCtx.imageSmoothingEnabled = false;   // 照遊戲座標畫：x 在 VW-Ws～VW 的東西會落在側邊畫布
      } else { sc.style.display = "none"; HL.sCtx = null; HL.sEl = null; }
    } }
  { // 12-06 日本創作者回饋：手機橫屏時撿東西的提示字整行橫跨到兩邊黑邊（被小地圖和按鈕蓋住、不換行）→ 提示字只能在遊戲畫面寬度內、自動換行；橫屏放畫面下緣
    const hn = document.getElementById("hint"); if (hn) {
      if (HL.dock) { hn.style.left = ""; hn.style.width = ""; hn.style.right = ""; hn.style.top = "auto"; hn.style.bottom = Math.round(innerHeight - top + 4) + "px"; hn.style.fontSize = ""; }
      else { hn.style.left = Math.round(side + 10) + "px"; hn.style.width = Math.round(VW * s - 20) + "px"; hn.style.right = "auto";
        if (tl) { hn.style.top = "auto"; hn.style.bottom = Math.round(innerHeight - ctop - VH * s + 4) + "px"; hn.style.fontSize = Math.max(11, Math.min(14, Math.round(15 * s))) + "px"; } else { hn.style.top = ""; hn.style.bottom = ""; hn.style.fontSize = ""; } }
    } }
  const notes = document.getElementById("notices");
  if (notes) {
    notes.style.left = Math.round(side + VW * s / 2) + "px";
    notes.style.width = Math.round(VW * s * (tl ? 0.59 : 0.95)) + "px";
    notes.style.top = isTouch ? Math.round(HL.dock ? Math.max(56, top - 132) : ctop + 6) + "px" : "";
  }
  if (pb && !layNow()?.bPause) {
    if (!isTouch || HL.dock) { pb.style.left = ""; pb.style.right = ""; pb.style.top = ""; pb.style.transform = ""; }
    else if (Math.max(side, rightGap) >= 52) { pb.style.left = Math.round((side > rightGap ? side / 2 : innerWidth - rightGap / 2) - 20) + "px"; pb.style.right = "auto"; pb.style.top = "8px"; pb.style.transform = "none"; }
    else { pb.style.left = "auto"; pb.style.right = Math.round(rightGap + 134 * s + 12) + "px"; pb.style.top = "6px"; pb.style.transform = "none"; }
  }
}
addEventListener("resize", resize); resize();
// 畫面排程和已消耗的時間要分開。掉幀時排程落後，不能把同一段時間再算進下一幀。
let renderedAt = performance.now();
const perf = { avg: 16, slow: 0 };
document.addEventListener("visibilitychange", () => {
  renderedAt = performance.now(); rafAt = 0; rafN = 0; rafIv = 1000 / 60;
  perf.avg = 16; perf.slow = 0;
});
// 12-04 發熱與耗電：很多手機螢幕 120Hz，requestAnimationFrame 會每秒叫 120 次 → 最多畫 60 格；
// 大廳、選單、暫停這些靜態畫面只畫 30 格（連線房主要幫房客跑遊戲，維持 60）
function frameGap() { return (G.state === "play" && !G.mapBig) || NET.role || hubActive() ? 1000 / 60 : 1000 / 30; }
// 12-14 畫面節奏：以前用「時間到了才畫」限 60 格，144Hz／165Hz 螢幕會變成隔 2 格、隔 3 格交錯畫（13.9ms、20.8ms 輪流）→ 移動看起來一頓一頓。
//   改成先量螢幕更新率，固定「每 N 次 requestAnimationFrame 畫一次」：144Hz→72 格、165Hz→82 格、120Hz→60 格、90Hz→90 格，間隔永遠一樣長。
//   遊戲速度不受影響（dt 照樣用實際經過的時間）。
let rafAt = 0, rafIv = 1000 / 60, rafN = 0;
function frame(now) {
  if (rafAt) { const iv = now - rafAt; if (iv > 2 && iv < 50) rafIv += (iv - rafIv) * 0.05; } rafAt = now;
  const gap = frameGap(), div = Math.max(1, Math.floor(gap / rafIv + 0.15));
  if (++rafN < div && now - renderedAt < gap * 1.5) { requestAnimationFrame(frame); return; }
  rafN = 0;
  const raw = Math.max(0, now - renderedAt), dt = Math.min(0.05, raw / 1000);
  renderedAt = now;

  // 11-30 畫質自動：遊戲中平均每幀超過 24 毫秒（低於約 40 FPS）連續 2 秒 → 改成省電畫質（解析度 1 倍、粒子減半），這一次開著就不再切回
  if (CTRL.quality === "auto" && !G.autoLow && G.state === "play" && !G.mapBig && raw < 100) { perf.avg += (raw - perf.avg) * 0.1; perf.slow = perf.avg > 24 ? perf.slow + raw : 0; if (perf.slow > 2000) { G.autoLow = true; resize(); } }
  // 11-30 最後一道保險：某一幀出錯（例如畫到壞掉的物件）也要繼續跑下一幀，不能整個遊戲卡死、玩家和東西全部消失
  if (raw > 0 && raw < 1000) NET.fps += (1000 / raw - NET.fps) * 0.05;   // 12-05 連線狀態用的本機 FPS（平滑）
  if (G.state === "play" && !G.mapBig && raw < 1000) { PF.f++; PF.ms += raw; if (raw > 33) PF.s33++; if (raw > 50) PF.s50++; }   // 12-03 玩家裝置效能（只算遊戲中）
  hudFrameStart();
  try { tick(dt); hudFrameEnd(); } catch (err) { anaErr("frame", err); if (!G.tickErrT || now - G.tickErrT > 5000) { G.tickErrT = now; console.error(err); } try { cx.reset?.(); } catch { } resize(); }
  requestAnimationFrame(frame);
}
// 12-03 每一段分開計時、分開保護：某一段出錯只跳過那一段這一格（例如更新壞了畫面照畫），錯誤回報位置（anaErr）
function stage(k, fn) { const t0 = performance.now(); try { fn(); } catch (err) { anaErr(k, err); } finally { if (G.state === "play") PF[k] += performance.now() - t0; } }
function tick(dt) {
  stage("misc", () => { toastTick(dt); musicTick(dt); anaTick(dt); codexTick(dt); dmgTick(dt); });   // 12-16 每秒傷害／戰鬥時間
  if (NET.role === "guest") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) stage("upd", () => guestTick(dt)); }
  else if (simOn() && !(G.mapBig && !NET.role)) {   /* 12-05 單人時大地圖打開＝暫停 */ G.slowK = 1; if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.2; G.slowK = 0.2; } stage("upd", () => update(dt)); G.slowK = 1; }   /* 12-05 F050：命中停頓只讓怪物和子彈變慢，玩家照常速度（13_update updatePlayer 用 dt / slowK） */
  if (NET.role === "host") stage("net", () => hostNet(dt));
  // 單人地圖打開時模擬已停，沿用上次畫面。連線中仍須更新隊友和房間資訊。
  if (G.mapBig && !NET.role && mapStillCurrent()) { HL.used = true; return; }
  stage("drw", () => { if (G.R && G.room?.grid && G.floorMap && G.ME && !["lobby", "mp"].includes(G.state)) { G.P = G.ME; const o = meOffset(), me = G.ME, ox = o?.ox || 0, oy = o?.oy || 0; me.x += ox; me.y += oy; try { draw(); } finally { me.x -= ox; me.y -= oy; } }   /* 12-14 房客：自己的角色畫在「邏輯位置＋修正偏移」 */ else if (hubActive()) { hubTick(dt); hubDraw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); } });
}
// 本機多人測試頁自行呼叫 tick()，同時啟動 rAF 會重複推進兩端時鐘，造成不實的延遲和跳格。
const manualNetTest = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && QS.get("nettest") === "1" && QS.get("manual") === "1";
renderLobby(); setState("lobby"); if (!manualNetTest) requestAnimationFrame(frame); accInit(); setTimeout(joinFromUrl, 900); quickStartMaybe();   /* 12-05 第一次來：跳過大廳 */   // 12-04 邀請連結 ?join=代碼
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { G, SYS, sysGate, sysOn, enterGhost, moonPlateReady, get sprites() { return ART; }, farmSeedRoll,   /* 12-18 田園測試 */ enterRift, newsShow, riftRoom(id) { const c = [...G.floorMap.values()].find((q) => q.rift?.id === id); if (c) goRoom(c, null); return !!c; },   /* 12-15 失序世界測試 */ goCurse() { const c = [...G.floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...G.floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0; G.room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return G.temps; }, step(dt) { if (G.state === "play") update(dt); if (G.R && G.room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { G.enemies.length = 0; G.room.cleared = true; G.bullets = []; }, setT(t) { G.R.t = t; }, setAuto() { G.usingMouse = false; }, get floorMap() { return G.floorMap; }, get pickups() { return G.pickups; }, get P() { return G.P; }, get R() { return G.R; }, get enemies() { return G.enemies; }, get room() { return G.room; }, startRun, setState, interact, floorDone, get state() { return G.state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return G.PL; }, get ME() { return G.ME; }, get bullets() { return G.bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return G.parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return G.drones; }, get lines() { return G.lines; }, snap() { return makeSnap(); }, get ACC() { return ACC; }, i18nMiss() { return [...I18N_MISS]; }, goShop() { const c = [...G.floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; }, modValidate, armDrop, armWear, hurtMe(n, src) { withP(G.ME, () => hurtPlayer(n, src ?? "mob")); }, get atr() { return G.atr; }, hubOpen, roll() { withP(G.ME, roll); }, relicExclude() { return relicExclude(); } };   /* 12-13 盔甲測試 */   /* 12-17 relicExclude：測稀有遺物出現率 */   // test hook（12-04 加 modValidate：兩套檢查器比對用）
// ---------------------------------------------------------------- 12-07 創造模式（主人測特效用，像麥塊的創造模式）
// 只在特效測試網址（路徑含 rogue_pfx）和本機出現，正式版沒有入口。畫面左邊一顆 🛠 → 面板：換任何武器、生怪／木樁／王、無敵、每發暴擊、
// 新舊特效切換、補血、金幣、遺物、跳關。用過的局標成 G.R.sandbox，結算時不碰帳號、不給結晶（11_panels endRun）。連線房客不能用。
const CRE = { on: QS.get("localplay") !== "1" && (/rogue_pfx/.test(location.pathname) || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)), btn: null, box: null, n: 1 };
function creSpot() { for (let k = 0; k < 40; k++) { const x = T * (2 + Math.random() * (RW - 4)), y = T * (2 + Math.random() * (RH - 4)); if (!hits(x, y, 18, "walk") && Math.hypot(x - G.P.x, y - G.P.y) > 110) return [x, y]; } return [VW / 2, VH / 2]; }
function creDo(a, id) {
  if (a === "x") { CRE.box.style.display = "none"; return; }
  if (a === "n") { CRE.n = CRE.n === 1 ? 5 : 1; creRender(); return; }
  if (!G.R || G.state !== "play" || !G.ME || NET.role === "guest") return;
  G.P = G.ME; if (!G.R.sandbox) { G.R.sandbox = 1; banner("🛠 創造模式：這一局不結算、不帶回結晶"); }
  if (a === "w" && DATA.weapons[id]) { G.P.weapons[G.P.wi] = id; G.P.fireT = 0.15; G.texts.push({ x: G.P.x, y: G.P.y - 24, t: DATA.weapons[id].name, c: DATA.weapons[id].color, life: 1.2 }); CRE.box.style.display = "none"; return; }
  if (a === "e" && DATA.enemies[id]) for (let i = 0; i < CRE.n; i++) { const [x, y] = creSpot(), e = addEnemy(id, x, y, Math.random, { noElite: true }); e.spawn = 0.3; }
  if (a === "elite" ) for (let i = 0; i < CRE.n; i++) { const pool = DATA.floors[G.R.floor].pool, [x, y] = creSpot(), e = addEnemy(pool[Math.floor(Math.random() * pool.length)], x, y, Math.random, { forceElite: true }); e.spawn = 0.3; }
  if (a === "dummy") { const [x, y] = creSpot(), e = addEnemy("slime", x, y, Math.random, { noElite: true }); e.d = { ...e.d, name: "木樁", touch: 0, ai: "none", shot: null, lob: null, splitInto: null, support: null }; e.speed = 0; e.hp = e.maxHp = 9999; e.regen = 99999; e.spawn = 0.3; }
  if (a === "boss") { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0.6; G.room.cleared = false; CRE.box.style.display = "none"; }
  if (a === "clear") { for (const p of G.PL) p.grabId = 0; G.enemies.length = 0; G.bullets = G.bullets.filter((b) => b.own === "p"); G.temps = []; }
  if (a === "god") G.R.god = !G.R.god;
  if (a === "crit") G.R.allCrit = !G.R.allCrit;
  if (a === "pfx") PFX.on = !PFX.on;
  if (a === "heal") for (const p of G.PL) { p.hp = p.maxHp; p.shield = p.maxShield ?? p.shield; if (p.maxMp) p.mp = p.maxMp; }
  if (a === "coin") G.P.coins += 1000;
  if (a === "coin20") G.P.coins += 20;   /* 12-07 測存錢筒用 */
  if (a === "coin0") G.P.coins = 0;
  if (a === "low") G.P.hp = Math.min(G.P.hp, 2);   /* 12-07 測背水一戰用 */
  if (a === "r" && DATA.relics[id]) giveRelic(id);
  if (a === "f") { enterFloor(+id); CRE.box.style.display = "none"; return; }
  creRender();
}
function creRender() {
  const b = (a, i, t, on) => `<button data-a="${a}" data-i="${i}" style="font:inherit;margin:3px;padding:7px 9px;border-radius:6px;border:2px solid ${on ? "#9aff7a" : "#4a5578"};background:${on ? "#245a2c" : "#1a2036"};color:#eef;cursor:pointer">${t}</button>`;
  const sec = (t) => `<div style="margin:12px 3px 4px;color:#ffd25a">${t}</div>`, cur = G.ME?.weapons?.[G.ME.wi];
  let h = `<div style="display:flex;justify-content:space-between;align-items:center;position:sticky;top:-10px;background:#0d1020;padding:6px 0"><b style="color:#9aff7a">🛠 創造模式</b>${b("x", "", "✕ 關閉")}</div>`;
  h += sec("武器（點了直接換到手上）") + Object.entries(DATA.weapons).filter(([k]) => k !== "modgun").map(([k, w]) => b("w", k, w.name, k === cur)).join("");
  h += sec("開關") + b("god", "", "無敵", G.R?.god) + b("crit", "", "每一發都暴擊", G.R?.allCrit) + b("pfx", "", "新版特效", PFX.on);
  h += sec("生怪") + b("n", "", `一次生 ${CRE.n} 隻`, CRE.n > 1) + b("dummy", "", "打不死的木樁") + b("elite", "", "菁英怪") + b("boss", "", "這一關的王") + b("clear", "", "清光怪物") + "<br>" + Object.entries(DATA.enemies).map(([k, e]) => b("e", k, e.name)).join("");
  h += sec("其他") + b("heal", "", "補滿血") + b("coin", "", "金幣 +1000") + b("coin20", "", "金幣 +20") + b("coin0", "", "金幣歸零") + b("low", "", "血量降到 2") + b("f", 1, "跳到第一關") + b("f", 2, "跳到第二關") + b("f", 3, "跳到第三關");
  h += sec("遺物（點了直接拿）") + Object.entries(DATA.relics).map(([k, r]) => b("r", k, `${r.icon} ${r.name}`)).join("");
  h += `<div style="margin:12px 3px 2px;color:#8a93b8;font-size:12px">用過創造模式的局不結算、不帶回結晶。</div>`;
  CRE.box.innerHTML = h;
}
if (CRE.on) {
  const btn = CRE.btn = document.createElement("button"); btn.textContent = "🛠"; btn.title = "創造模式";
  btn.style.cssText = "position:fixed;left:6px;top:38%;z-index:60;width:42px;height:42px;font-size:20px;border-radius:10px;border:2px solid #9aff7a;background:rgba(13,16,32,0.85);color:#fff;cursor:pointer;display:none;padding:0";
  const box = CRE.box = document.createElement("div");
  box.style.cssText = "position:fixed;left:0;top:0;bottom:0;width:min(430px,88vw);z-index:61;overflow-y:auto;-webkit-overflow-scrolling:touch;background:rgba(13,16,32,0.94);border-right:2px solid #9aff7a;padding:10px 10px 30px;font:14px Cubic11,sans-serif;color:#eef;display:none;box-sizing:border-box;touch-action:pan-y";
  document.body.append(btn, box);
  btn.addEventListener("click", () => { creRender(); box.style.display = "block"; btn.blur(); });
  box.addEventListener("click", (e) => { const t = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.("button[data-a]")); if (t) { creDo(t.dataset.a, t.dataset.i); t.blur(); } });
  for (const ev of ["mousedown", "touchstart", "touchmove", "touchend", "pointerdown", "keydown"]) box.addEventListener(ev, (e) => e.stopPropagation());
  setInterval(() => { const show = G.state === "play" && !!G.R && NET.role !== "guest"; btn.style.display = show ? "block" : "none"; if (!show) box.style.display = "none"; }, 300);
}
export { frame, stage };
