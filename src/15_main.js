import { CTRL, G, I18N_MISS, VH, VW, cv, cx, isTouch } from './00_setup.js';
import { accInit, meta } from './01_save.js';
import { musicTick } from './02_audio.js';
import { enterFloor, resumeRun, saveRun, startRun } from './04_run.js';
import { addEnemy, floorKind, goRoom, spawnBoss } from './05_rooms.js';
import { breakCrate, damageEnemy } from './06c_damage.js';
import { doAct, giveRelic, interact, simOn } from './08_player.js';
import { achDone, campSetup, codexTick, loreGain, lorePlanFloor, npcTalk, runStats, statsNow } from './09_story.js';
import { ownedSkin, playFx, renderSkins, rubies } from './10_skins.js';
import { endRun, floorDone, openPanel, renderAch, renderJournal, renderLobby, setState, toastTick } from './11_panels.js';
import { NET, guestTick, hostNet, makeSnap, mpHost, mpJoin, mpStartRun } from './12_net.js';
import { update } from './13_update.js';
import { draw } from './14a_draw_world.js';
import { HL, hudFrameEnd, hudFrameStart } from './14c_draw_hud.js';
import { PF, anaErr, anaTick } from './14d_analytics.js';
// ---------------------------------------------------------------- loop + resize
function resize() {
  G.lowFx = CTRL.quality === "low" || (CTRL.quality === "auto" && !!G.autoLow);
  const s = Math.min(innerWidth / VW, innerHeight / VH), dpr = G.lowFx ? 1 : Math.min(2, devicePixelRatio || 1);
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
  hudLayout(s, dpr);
}
// 12-02 手機版面：直立且上方空白夠大 → 角色資訊和小地圖畫到上方的 #hudTop；橫向 → 暫停鈕移到旁邊黑邊（沒有黑邊就放在小地圖左邊），不再擋住上面的門
function hudLayout(s, dpr) {
  const el = /** @type {HTMLCanvasElement|null} */ (document.getElementById("hudTop")), pb = document.getElementById("bPause");
  const top = (innerHeight - VH * s) / 2, side = (innerWidth - VW * s) / 2;
  HL.dock = !!el && isTouch && innerHeight > innerWidth && top >= 120;
  if (el) {
    if (HL.dock) {
      const h = Math.floor(top - 56);
      el.style.display = "block"; el.style.left = side + "px"; el.style.top = (top - h - 2) + "px"; el.style.width = VW * s + "px"; el.style.height = h + "px";
      el.width = Math.round(VW * dpr); el.height = Math.round(h / s * dpr);
      HL.el = el; HL.ctx = el.getContext("2d"); HL.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); HL.ctx.imageSmoothingEnabled = false;
    } else { el.style.display = "none"; HL.ctx = null; HL.el = null; }
  }
  if (pb) {
    if (!isTouch || HL.dock) { pb.style.left = ""; pb.style.right = ""; pb.style.top = ""; pb.style.transform = ""; }
    else if (side >= 52) { pb.style.left = Math.round(side / 2 - 20) + "px"; pb.style.right = "auto"; pb.style.top = "8px"; pb.style.transform = "none"; }
    else { pb.style.left = "auto"; pb.style.right = Math.round(side + (9 * 9 + 20) * s + 8) + "px"; pb.style.top = "6px"; pb.style.transform = "none"; }
  }
}
addEventListener("resize", resize); resize();
let last = performance.now(); const perf = { avg: 16, slow: 0 };
function frame(now) {
  const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
  // 11-30 畫質自動：遊戲中平均每幀超過 24 毫秒（低於約 40 FPS）連續 2 秒 → 改成省電畫質（解析度 1 倍、粒子減半），這一次開著就不再切回
  if (CTRL.quality === "auto" && !G.autoLow && G.state === "play" && raw < 100) { perf.avg += (raw - perf.avg) * 0.1; perf.slow = perf.avg > 24 ? perf.slow + raw : 0; if (perf.slow > 2000) { G.autoLow = true; resize(); } }
  // 11-30 最後一道保險：某一幀出錯（例如畫到壞掉的物件）也要繼續跑下一幀，不能整個遊戲卡死、玩家和東西全部消失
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
  else if (simOn()) { if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.2; } stage("upd", () => update(dt)); }
  if (NET.role === "host") stage("net", () => hostNet(dt));
  stage("drw", () => { if (G.R && G.room?.grid && G.floorMap && G.ME && !["lobby", "mp"].includes(G.state)) { G.P = G.ME; draw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); } });
}
renderLobby(); setState("lobby"); requestAnimationFrame(frame); accInit();
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { G, goCurse() { const c = [...G.floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...G.floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0; G.room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return G.temps; }, step(dt) { if (G.state === "play") update(dt); if (G.R && G.room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { G.enemies.length = 0; G.room.cleared = true; G.bullets = []; }, setT(t) { G.R.t = t; }, setAuto() { G.usingMouse = false; }, get floorMap() { return G.floorMap; }, get pickups() { return G.pickups; }, get P() { return G.P; }, get R() { return G.R; }, get enemies() { return G.enemies; }, get room() { return G.room; }, startRun, setState, interact, floorDone, get state() { return G.state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return G.PL; }, get ME() { return G.ME; }, get bullets() { return G.bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return G.parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return G.drones; }, get lines() { return G.lines; }, snap() { return makeSnap(); }, i18nMiss() { return [...I18N_MISS]; }, goShop() { const c = [...G.floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; } };   // test hook
export { last };
