import { CTRL, G, I18N_MISS, VH, VW, cv, cx, isTouch } from './00_setup.js';
import { ACC, accInit, meta } from './01_save.js';
import { musicTick } from './02_audio.js';
import { enterFloor, resumeRun, saveRun, startRun } from './04_run.js';
import { addEnemy, floorKind, goRoom, spawnBoss } from './05_rooms.js';
import { breakCrate, damageEnemy } from './06c_damage.js';
import { doAct, giveRelic, interact, simOn } from './08_player.js';
import { achDone, campSetup, codexTick, loreGain, lorePlanFloor, npcTalk, runStats, statsNow } from './09_story.js';
import { ownedSkin, playFx, renderSkins, rubies } from './10_skins.js';
import { endRun, floorDone, openPanel, quickStartMaybe, renderAch, renderJournal, renderLobby, setState, toastTick } from './11_panels.js';
import { NET, guestTick, hostNet, joinFromUrl, makeSnap, mpHost, mpJoin, mpStartRun } from './12_net.js';
import { update } from './13_update.js';
import { draw } from './14a_draw_world.js';
import { HL, hudFrameEnd, hudFrameStart } from './14c_draw_hud.js';
import { PF, anaErr, anaTick } from './14d_analytics.js';
import { modValidate } from './16_mods.js';
import { hubActive, hubDraw, hubTick } from './17_hub.js';
// ---------------------------------------------------------------- loop + resize
function resize() {
  G.lowFx = CTRL.quality === "low" || (CTRL.quality === "auto" && !!G.autoLow);
  let s = Math.min(innerWidth / VW, innerHeight / VH); const dpr = G.lowFx ? 1 : Math.min(2, devicePixelRatio || 1);
  // 12-04 朋友回報：手機橫向時右下的按鈕會擋住角色 → 把畫面往左靠，左右兩邊的黑邊集中到右邊給按鈕用；
  // 黑邊不夠的話畫面最多縮小 12% 讓出空間，剩下重疊的部分靠「角色靠近按鈕時按鈕變透明」（14c btnFade）
  let lg = null;
  if (isTouch && innerWidth > innerHeight) {
    const bw = (230 * (CTRL.size || 1) + 30);   // 12-06 按鍵排開一點 → 右邊多留一些
    if (innerWidth - VW * s < bw) s = Math.max(s * 0.88, Math.min(s, (innerWidth - bw) / VW));
    const free = innerWidth - VW * s; lg = Math.max(0, Math.round(free - bw)); if (lg > free / 2) lg = Math.round(free / 2);
  }
  G.cvLeft = lg;
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.style.marginLeft = lg == null ? "" : lg + "px"; cv.style.marginRight = lg == null ? "" : "auto";
  { const wr = document.getElementById("wrap"); if (wr) wr.style.justifyContent = lg == null ? "" : "flex-start"; } cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
  hudLayout(s, dpr);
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
  { const rm = tl ? (G.cvLeft ?? 0) : innerWidth - VW * s - side, Ws = Math.min(260, Math.floor((rm - 8) / s)); let sc = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudSide"));
    HL.side = !HL.dock && (tl ? Ws >= 120 : !isTouch && Ws >= 150);
    if (HL.side && !sc) { sc = document.createElement("canvas"); sc.id = "hudSide"; sc.style.cssText = "position:fixed;pointer-events:none;z-index:2;border-radius:0;box-shadow:none"; document.body.appendChild(sc); }
    if (sc) {
      if (HL.side) {
        const top = tl ? Math.max(ctop, 60) : ctop, hh = tl ? innerHeight - top - 4 : VH * s;   // 手機：讓開上面的暫停鈕
        sc.style.display = "block"; sc.style.left = Math.round(tl ? ((G.cvLeft ?? 0) - Ws * s) / 2 : side + VW * s + 6) + "px"; sc.style.top = Math.round(top) + "px"; sc.style.width = Math.round(Ws * s) + "px"; sc.style.height = Math.round(hh) + "px";
        sc.width = Math.round(Ws * dpr); sc.height = Math.round(hh / s * dpr); HL.sEl = sc; HL.sW = Ws; HL.sCtx = sc.getContext("2d");
        HL.sCtx.setTransform(dpr, 0, 0, dpr, -(VW - Ws) * dpr, 0); HL.sCtx.imageSmoothingEnabled = false;   // 照遊戲座標畫：x 在 VW-Ws～VW 的東西會落在側邊畫布
      } else { sc.style.display = "none"; HL.sCtx = null; HL.sEl = null; }
    } }
  { // 12-06 日本創作者回饋：手機橫屏時撿東西的提示字整行橫跨到兩邊黑邊（被小地圖和按鈕蓋住、不換行）→ 提示字只能在遊戲畫面寬度內、自動換行；橫屏放畫面下緣
    const hn = document.getElementById("hint"); if (hn) {
      if (HL.dock) { hn.style.left = ""; hn.style.width = ""; hn.style.right = ""; hn.style.top = ""; hn.style.bottom = ""; hn.style.fontSize = ""; }
      else { hn.style.left = Math.round(side + 10) + "px"; hn.style.width = Math.round(VW * s - 20) + "px"; hn.style.right = "auto";
        if (tl) { hn.style.top = "auto"; hn.style.bottom = Math.round(innerHeight - ctop - VH * s + 4) + "px"; hn.style.fontSize = Math.max(11, Math.min(14, Math.round(15 * s))) + "px"; } else { hn.style.top = ""; hn.style.bottom = ""; hn.style.fontSize = ""; } }
    } }
  if (pb) {
    if (!isTouch || HL.dock) { pb.style.left = ""; pb.style.right = ""; pb.style.top = ""; pb.style.transform = ""; }
    else if (side >= 52) { pb.style.left = Math.round(side / 2 - 20) + "px"; pb.style.right = "auto"; pb.style.top = "8px"; pb.style.transform = "none"; }
    else { pb.style.left = "auto"; pb.style.right = Math.round(side + (9 * 9 + 20) * s + 8) + "px"; pb.style.top = "6px"; pb.style.transform = "none"; }
  }
}
addEventListener("resize", resize); resize();
let last = performance.now(); const perf = { avg: 16, slow: 0 };
// 12-04 發熱與耗電：很多手機螢幕 120Hz，requestAnimationFrame 會每秒叫 120 次 → 最多畫 60 格；
// 大廳、選單、暫停這些靜態畫面只畫 30 格（連線房主要幫房客跑遊戲，維持 60）
const FAST_STATES = ["play", "choice", "extract", "netwait", "btntut"];
function frameGap() { return FAST_STATES.includes(G.state) || NET.role || hubActive() ? 1000 / 60 : 1000 / 30; }
function frame(now) {
  const gap = frameGap();
  if (now - last < gap - 3) { requestAnimationFrame(frame); return; }   // 還沒到時間：這次跳過（-3 毫秒容許誤差，60Hz 螢幕每格都會畫）
  const raw = now - last, dt = Math.min(0.05, raw / 1000); last = Math.max(last + gap, now - gap);   // 固定節奏：144Hz 螢幕也維持約 60 格
  // 11-30 畫質自動：遊戲中平均每幀超過 24 毫秒（低於約 40 FPS）連續 2 秒 → 改成省電畫質（解析度 1 倍、粒子減半），這一次開著就不再切回
  if (CTRL.quality === "auto" && !G.autoLow && G.state === "play" && raw < 100) { perf.avg += (raw - perf.avg) * 0.1; perf.slow = perf.avg > 24 ? perf.slow + raw : 0; if (perf.slow > 2000) { G.autoLow = true; resize(); } }
  // 11-30 最後一道保險：某一幀出錯（例如畫到壞掉的物件）也要繼續跑下一幀，不能整個遊戲卡死、玩家和東西全部消失
  if (raw > 0 && raw < 1000) NET.fps += (1000 / raw - NET.fps) * 0.05;   // 12-05 連線狀態用的本機 FPS（平滑）
  if (G.state === "play" && raw < 1000) { PF.f++; PF.ms += raw; if (raw > 33) PF.s33++; if (raw > 50) PF.s50++; }   // 12-03 玩家裝置效能（只算遊戲中）
  hudFrameStart();
  try { tick(dt); hudFrameEnd(); } catch (err) { anaErr("frame", err); if (!G.tickErrT || now - G.tickErrT > 5000) { G.tickErrT = now; console.error(err); } try { cx.reset?.(); } catch { } resize(); }
  requestAnimationFrame(frame);
}
// 12-03 每一段分開計時、分開保護：某一段出錯只跳過那一段這一格（例如更新壞了畫面照畫），錯誤回報位置（anaErr）
function stage(k, fn) { const t0 = performance.now(); try { fn(); } catch (err) { anaErr(k, err); } finally { if (G.state === "play") PF[k] += performance.now() - t0; } }
function tick(dt) {
  stage("misc", () => { toastTick(dt); musicTick(dt); anaTick(dt); codexTick(dt); });
  if (NET.role === "guest") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) stage("upd", () => guestTick(dt)); }
  else if (simOn() && !(G.mapBig && !NET.role)) {   /* 12-05 單人時大地圖打開＝暫停 */ G.slowK = 1; if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.2; G.slowK = 0.2; } stage("upd", () => update(dt)); G.slowK = 1; }   /* 12-05 F050：命中停頓只讓怪物和子彈變慢，玩家照常速度（13_update updatePlayer 用 dt / slowK） */
  if (NET.role === "host") stage("net", () => hostNet(dt));
  stage("drw", () => { if (G.R && G.room?.grid && G.floorMap && G.ME && !["lobby", "mp"].includes(G.state)) { G.P = G.ME; draw(); } else if (hubActive()) { hubTick(dt); hubDraw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); } });
}
renderLobby(); setState("lobby"); requestAnimationFrame(frame); accInit(); setTimeout(joinFromUrl, 900); quickStartMaybe();   /* 12-05 第一次來：跳過大廳 */   // 12-04 邀請連結 ?join=代碼
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { G, goCurse() { const c = [...G.floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...G.floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0; G.room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return G.temps; }, step(dt) { if (G.state === "play") update(dt); if (G.R && G.room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { G.enemies.length = 0; G.room.cleared = true; G.bullets = []; }, setT(t) { G.R.t = t; }, setAuto() { G.usingMouse = false; }, get floorMap() { return G.floorMap; }, get pickups() { return G.pickups; }, get P() { return G.P; }, get R() { return G.R; }, get enemies() { return G.enemies; }, get room() { return G.room; }, startRun, setState, interact, floorDone, get state() { return G.state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return G.PL; }, get ME() { return G.ME; }, get bullets() { return G.bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return G.parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return G.drones; }, get lines() { return G.lines; }, snap() { return makeSnap(); }, get ACC() { return ACC; }, i18nMiss() { return [...I18N_MISS]; }, goShop() { const c = [...G.floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; }, modValidate };   // test hook（12-04 加 modValidate：兩套檢查器比對用）
export { last, stage };
