import { CTRL, G, I18N_MISS, VH, VW, cv, cx } from './00_setup.js';
import { accInit, meta } from './01_save.js';
import { musicTick } from './02_audio.js';
import { enterFloor, resumeRun, saveRun, startRun } from './04_run.js';
import { addEnemy, floorKind, goRoom, spawnBoss } from './05_rooms.js';
import { breakCrate, damageEnemy } from './06c_damage.js';
import { doAct, giveRelic, interact, simOn } from './08_player.js';
import { achDone, campSetup, loreGain, lorePlanFloor, npcTalk, runStats, statsNow } from './09_story.js';
import { ownedSkin, playFx, renderSkins, rubies } from './10_skins.js';
import { endRun, floorDone, openPanel, renderAch, renderJournal, renderLobby, setState, toastTick } from './11_panels.js';
import { NET, guestTick, hostNet, makeSnap, mpHost, mpJoin, mpStartRun } from './12_net.js';
import { update } from './13_update.js';
import { draw } from './14a_draw_world.js';
import { anaTick } from './14d_analytics.js';
// ---------------------------------------------------------------- loop + resize
function resize() {
  G.lowFx = CTRL.quality === "low" || (CTRL.quality === "auto" && !!G.autoLow);
  const s = Math.min(innerWidth / VW, innerHeight / VH), dpr = G.lowFx ? 1 : Math.min(2, devicePixelRatio || 1);
  cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; cv.width = VW * dpr; cv.height = VH * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize); resize();
let last = performance.now(); const perf = { avg: 16, slow: 0 };
function frame(now) {
  const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now;
  // 11-30 畫質自動：遊戲中平均每幀超過 24 毫秒（低於約 40 FPS）連續 2 秒 → 改成省電畫質（解析度 1 倍、粒子減半），這一次開著就不再切回
  if (CTRL.quality === "auto" && !G.autoLow && G.state === "play" && raw < 100) { perf.avg += (raw - perf.avg) * 0.1; perf.slow = perf.avg > 24 ? perf.slow + raw : 0; if (perf.slow > 2000) { G.autoLow = true; resize(); } }
  // 11-30 最後一道保險：某一幀出錯（例如畫到壞掉的物件）也要繼續跑下一幀，不能整個遊戲卡死、玩家和東西全部消失
  try { tick(dt); } catch (err) { if (!G.tickErrT || now - G.tickErrT > 5000) { G.tickErrT = now; console.error(err); } try { cx.reset?.(); } catch { } resize(); }
  requestAnimationFrame(frame);
}
function tick(dt) {
  toastTick(dt); musicTick(dt); anaTick(dt);
  if (NET.role === "guest") { if (G.R && !["lobby", "mp", "over"].includes(G.state)) guestTick(dt); }
  else if (simOn()) { if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.2; } update(dt); }
  if (NET.role === "host") hostNet(dt);
  if (G.R && G.room?.grid && G.floorMap && G.ME && !["lobby", "mp"].includes(G.state)) { G.P = G.ME; draw(); } else { cx.fillStyle = "#0b0c14"; cx.fillRect(0, 0, VW, VH); }
}
renderLobby(); setState("lobby"); requestAnimationFrame(frame); accInit();
if (location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__abyss = { goCurse() { const c = [...G.floorMap.values()].find((q) => q.curse); if (c) goRoom(c, null); return !!c; }, addEnemy(t, x, y, o) { return addEnemy(t, x, y, Math.random, o); }, goTrapRoom() { const c = [...G.floorMap.values()].find((q) => q.type === "normal" && q.grid.some((r) => r.includes(4) || r.includes(5))); if (c) goRoom(c, null); return !!c; }, spawn(type, x, y) { const e = addEnemy(type, x, y, Math.random, { noElite: true }); e.spawn = 0; return e; }, boss() { spawnBoss(); G.enemies[G.enemies.length - 1].spawn = 0; G.room.cleared = false; }, enterFloor(d) { enterFloor(d); }, giveRelic(id) { giveRelic(id, true); }, floorKind(x, y) { return floorKind(x, y); }, get temps() { return G.temps; }, step(dt) { if (G.state === "play") update(dt); if (G.R && G.room) draw(); }, hurt(e, n, src) { damageEnemy(e, n, false, !!src); }, clearRoom() { G.enemies.length = 0; G.room.cleared = true; G.bullets = []; }, setT(t) { G.R.t = t; }, setAuto() { G.usingMouse = false; }, get floorMap() { return G.floorMap; }, get pickups() { return G.pickups; }, get P() { return G.P; }, get R() { return G.R; }, get enemies() { return G.enemies; }, get room() { return G.room; }, startRun, setState, interact, floorDone, get state() { return G.state; }, tick, endRun, doAct, mpHost, mpJoin, mpStartRun, get NET() { return NET; }, get PL() { return G.PL; }, get ME() { return G.ME; }, get bullets() { return G.bullets; }, playFx, renderSkins, rubies, ownedSkin, get parts() { return G.parts; }, lorePlanFloor, loreGain, npcTalk, goRoom, statsNow, achDone, runStats, campSetup, get meta() { return meta; }, renderJournal, renderAch, openPanel, saveRun, resumeRun, breakCrate, get drones() { return G.drones; }, get lines() { return G.lines; }, snap() { return makeSnap(); }, i18nMiss() { return [...I18N_MISS]; }, goShop() { const c = [...G.floorMap.values()].find((q) => q.type === "shop"); if (c) goRoom(c, null); return !!c; } };   // test hook
export { last };
