import { $, G } from './00_setup.js';
import { ACC, api, meta, saveNow } from './01_save.js';
import { SFX } from './02_audio.js';
import { DF, banner, enterFloor, enterGhost, merchBag, saveRun } from './04_run.js';
import { farmDishWill } from './04c_farm.js';
import { enterRift, riftAvail } from './04x_anomaly.js';
import { burst } from './06c_damage.js';
import { endRun, setState } from './11_panels.js';
import { NET } from './12_net.js';
// ---------------------------------------------------------------- 12-09 系統模式（主人定的規則）
// 一開始就解鎖、只能單人、一定是無盡。小怪＝終焉；每關的王 1～3 隻、血量 ×3（幽幽之王固定 1 隻）；結晶＝終焉的 4 倍。
// 每一輪打完第三關直接進幽幽之境，只有打倒幽幽之王之後的傳送門才能撤離。3 條命（復活升級再往上加）。
// 倒下或放棄＝這局結晶歸零＋帳號裡的結晶也歸零：進場時伺服器先把帳號結晶扣押（server/abyss_api.py 的 hold），撤離才還。
// 戰鬥中關掉網頁再回來＝扣 1 條命（不然存檔只在沒有怪的時候存，重開就能躲掉死亡）。
// 系統任務：每關一個（第四關沒有），完成當場發獎。數值在 data.js 的 difficulty.sys 和 sysMode。
const SYS = { busy: false, pre: null, fight: null, /** @type {HTMLElement | null} */ ask: null };
const SYS_FIGHT = "abyss_sys_fight";
// 還沒正式上線：只有測試網址 /rogue_sys/ 和本機看得到這個模式。主人說「上線」時把這裡改成 return true
function sysOn() { return true; }   // 12-09 主人說「直接上正式服」→ 全面開放（之前只認路徑含 rogue_sys 或本機）
function sysPicked() { return sysOn() && !NET.role && !!DATA.difficulty[meta.diff]?.sys; }
function sysLives(p) { return (Number(p?.revive) || 0) + 1; }
function sysBossN() { const R = G.R; return R?.sys && R.floor < 4 ? 1 + GEN.rng(R.seed + R.depth * 7919 + 31).int(DF().bossMax ?? 3) : 1; }
function sysGem() { return Math.round(DATA.sysMode.gem * G.R.mult * (1 + 0.25 * (G.R.loop ?? 0))); }
// 開局關卡：選了系統模式 → 先講清楚代價；有伺服器的版本要等伺服器把帳號結晶扣押好（回傳這一局的編號）才真的開始
function sysGate(go) {
  if (!sysPicked()) { go(); return; }
  if (SYS.busy || SYS.ask?.isConnected) return;
  const V = DATA.difficulty.sys, have = Math.floor(meta.crystals || 0);
  sysAsk(`【系統模式】\n・每關的守護者 1～${V.bossMax} 隻，血量是終焉的 ${V.bossHp} 倍；結晶是終焉的 4 倍\n・你有 ${V.lives} 條命，只有打倒幽幽之王之後才能撤離\n・倒下或放棄：這一局的結晶歸零，帳號裡現在的 ${have} 顆結晶也全部歸零\n・進場時帳號的結晶會先被扣押，成功撤離才還給你\n・戰鬥中關掉遊戲再回來會扣 1 條命\n\n確定要進去嗎？`, () => sysGate2(go));
}
// 12-12 主人：進場說明要滑到最下面「確定」才能按。以前用瀏覽器內建的 confirm，手機上只露出前幾行、不用看完就能按確定，
// 而且內建視窗沒辦法管捲動 → 改成遊戲自己的視窗（樣式寫在這裡，測試頁不用另外帶 CSS）。
// 說明框的高度故意比內容矮（最多內容的 62%、畫面高的 42%），所以不管螢幕多大都一定要往下捲；捲到底之後就算再捲回去也維持可以按。
// 視窗開著的時候鍵盤不會傳到大廳（不然可以在後面走去換難度）；Esc＝取消，方向鍵／空白鍵／PageDown 可以捲。
function sysAsk(txt, yes) {
  const mk = (tag, css, t) => { const e = document.createElement(tag); e.style.cssText = css; if (t != null) e.textContent = t; return e; };
  const BTN = "flex:1;padding:10px 8px;font:16px Cubic11,sans-serif;border:2px solid #5af0ff;cursor:pointer;touch-action:manipulation;";
  const ov = mk("div", "position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(4,3,10,.74);touch-action:none"); ov.id = "sysAsk";
  const card = mk("div", "box-sizing:border-box;width:min(440px,92vw);max-height:96vh;display:flex;flex-direction:column;gap:8px;padding:12px;background:#0d1418;border:3px solid #5af0ff;box-shadow:0 0 0 3px #000,4px 6px 0 rgba(0,0,0,.6);color:#e8f4f4;font:15px Cubic11,sans-serif");
  const box = mk("div", "overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;white-space:pre-wrap;text-align:left;line-height:1.7;padding:8px 10px;background:#070b0e;border:2px solid #2c5a62", txt); box.className = "saTxt";
  const hint = mk("div", "text-align:center;font-size:13px;color:#ffd25a", "↓ 往下滑到最下面，才能按確定"); hint.className = "saHint";
  const row = mk("div", "display:flex;gap:10px");
  const no = /** @type {HTMLButtonElement} */ (mk("button", BTN + "background:#1a2328;color:#cfe;border-color:#4a6a70", "取消")); no.className = "saNo";
  const ok = /** @type {HTMLButtonElement} */ (mk("button", BTN + "background:#1a2328;color:#fff;opacity:.4;cursor:default", "確定進入")); ok.className = "saYes"; ok.disabled = true;
  row.append(no, ok); card.append(box, hint, row); ov.append(card); document.body.append(ov); SYS.ask = ov;
  box.style.maxHeight = Math.max(72, Math.min(Math.round(box.scrollHeight * 0.62), Math.round(innerHeight * 0.42))) + "px";
  box.scrollTop = 0;
  const unlock = () => { if (!ok.disabled) return; ok.disabled = false; ok.style.opacity = "1"; ok.style.cursor = "pointer"; ok.style.background = "#0f6a78"; hint.style.visibility = "hidden"; };
  const check = () => { if (box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 6) unlock(); };
  const key = (e) => {
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    const d = e.key === "ArrowDown" || e.key === "s" ? 48 : e.key === "ArrowUp" || e.key === "w" ? -48 : e.key === "PageDown" || e.key === " " ? box.clientHeight * 0.8 : e.key === "PageUp" ? -box.clientHeight * 0.8 : 0;
    if (d) { e.preventDefault(); box.scrollTop += d; check(); }
  };
  const close = () => { removeEventListener("keydown", key, true); ov.remove(); if (SYS.ask === ov) SYS.ask = null; };
  box.addEventListener("scroll", check, { passive: true });
  addEventListener("keydown", key, true);
  for (const ev of ["touchstart", "touchmove", "touchend", "mousedown", "pointerdown"]) ov.addEventListener(ev, (e) => e.stopPropagation());   // 手指按在視窗上不會叫出大廳的搖桿
  no.onclick = close;
  ok.onclick = () => { if (ok.disabled) return; close(); yes(); };
}
async function sysGate2(go) {
  if (!sysPicked()) { go(); return; }   // 視窗開著的這段時間難度被換掉了（照理說換不了，保險）
  if (SYS.busy) return;
  if (ACC.on) {
    if (!ACC.ok) { alert("系統模式要連上進度伺服器才能玩，現在連不到，等一下再試。"); return; }
    SYS.busy = true;
    try {
      const j = await api("start", { endless: true, diff: "sys", mana: false, daily: false, merch: merchBag().length > 0, dish: !!farmDishWill() });
      if (!j.sys) { alert("伺服器現在還不能開系統模式，等一下再試。"); return; }
      SYS.pre = { sid: j.run, hold: j.hold || 0 };
    } catch (e) { alert("現在不能開始系統模式：" + e.message); return; } finally { SYS.busy = false; }
  }
  go();
}
// startRun 裡：這一局可不可以真的用系統模式（有伺服器的版本一定要先過 sysGate 拿到編號）
function sysCanStart(daily, modRun) { return sysPicked() && !daily && !modRun && (!ACC.on || !!SYS.pre); }
function sysSetup() {
  const R = G.R, p = G.ME; R.sys = 1; R.sysLoops = 0; R.sysM = null; R.hold = 0;
  p.revive = (Number(p.revive) || 0) + (DF().lives ?? 3) - 1;
  if (SYS.pre) { R.sid = SYS.pre.sid; R.hold = SYS.pre.hold; SYS.pre = null; }
  else if (!ACC.on) { R.hold = Math.floor(meta.crystals || 0); meta.sysHold = R.hold; meta.crystals = 0; saveNow(); }   // 本機版：自己記扣押了多少
  SYS.fight = null; try { localStorage.removeItem(SYS_FIGHT); } catch { }
  setTimeout(() => { if (G.R === R && G.state === "play") banner(`【系統】已啟動：你有 ${sysLives(p)} 條命，打倒幽幽之王才能撤離${R.hold ? `（扣押 ${R.hold} 結晶）` : ""}`); }, 2600);
}
// ---- 系統任務
function sysMissionNew() {
  const R = G.R; if (!R?.sys) return; if (R.floor === 4) { R.sysM = null; return; }
  const r = GEN.rng(R.seed + R.depth * 5231 + 17), f = R.floor, S = DATA.sysMode;
  const id = r.pick(["kills", "elites", "rooms", "bossFast", "bossHits"]), rw = r.pick(["life", "chest", "gem", "heal"]);
  const n = id === "kills" ? S.kills[f - 1] : id === "elites" ? S.elites[f - 1] : id === "bossFast" ? S.bossFast * sysBossN() : id === "bossHits" ? S.bossHits : 0;
  const m = { id, rw, n, k0: R.kills, e0: R.st?.elites || 0, hits: 0, t0: -1, st: 0, seen: 0 };   // st：0 進行中、1 完成、2 失敗
  R.sysM = m;
  setTimeout(() => { if (G.R === R && R.sysM === m && G.state === "play") banner(`【系統】任務：${sysMissionTxt(m)}　獎勵：${sysRewardTxt(m)}`); }, 5600);
}
function sysMissionTxt(m) {
  return m.id === "kills" ? `這層打倒 ${m.n} 隻怪` : m.id === "elites" ? `這層打倒 ${m.n} 隻菁英怪` : m.id === "rooms" ? "清空這層所有戰鬥房"
    : m.id === "bossFast" ? `${m.n} 秒內打倒這層的守護者` : `打守護者時被打中不超過 ${m.n} 次`;
}
function sysRewardTxt(m) { return m.rw === "life" ? "＋1 條命" : m.rw === "chest" ? "一個寶箱" : m.rw === "gem" ? `💎 ${sysGem()}` : "生命和護盾補滿"; }
function sysRooms() { const L = [...(G.floorMap?.values() ?? [])].filter((c) => c.type === "normal"); return [L.filter((c) => c.cleared).length, L.length]; }
function sysProgTxt(m) {
  const R = G.R;
  if (m.id === "kills") return `${Math.min(m.n, R.kills - m.k0)}/${m.n}`;
  if (m.id === "elites") return `${Math.min(m.n, (R.st?.elites || 0) - m.e0)}/${m.n}`;
  if (m.id === "rooms") { const [a, b] = sysRooms(); return `${a}/${b}`; }
  if (m.id === "bossFast") return m.t0 < 0 ? "" : `剩 ${Math.max(0, Math.ceil(m.n - (R.t - m.t0)))} 秒`;
  return `${m.hits}/${m.n}`;
}
function sysMissionDone(m) {
  const R = G.R, p = G.ME; m.st = 1;
  if (m.rw === "life" && sysLives(p) >= (DF().lifeCap ?? 5)) m.rw = "gem";   // 命已經滿了就改給結晶
  const txt = sysRewardTxt(m);
  if (m.rw === "life") p.revive = (Number(p.revive) || 0) + 1;
  else if (m.rw === "chest") G.pickups.push({ kind: "chest", x: p.x, y: p.y, r: 22 });
  else if (m.rw === "gem") R.crystals += sysGem();
  else { p.hp = p.maxHp; p.shield = p.maxShield; }
  banner(`【系統】任務完成！獎勵：${txt}`); SFX.pick(); burst(p.x, p.y, "#5af0ff", 30);
  G.texts.push({ x: p.x, y: p.y - 44, t: "任務完成", c: "#5af0ff", life: 1.6 });
}
function sysMissionFail(m) { m.st = 2; G.texts.push({ x: G.ME.x, y: G.ME.y - 44, t: "【系統】任務失敗", c: "#ff9a9a", life: 1.6 }); }
// 被怪打中（06c hurtPlayer 呼叫）：打守護者時的受擊次數
function sysHit(src) { const m = G.R?.sysM; if (!m || m.st || src !== "mob" || G.room?.type !== "boss" || !G.enemies.some((e) => e.boss && !e.dead)) return; m.hits++; }
// 每一格（13_update 開頭呼叫）：回傳 true＝這一格換了樓層，後面不用算了
function sysTick() {
  const R = G.R; if (!R?.sys) return false;
  if (R.sysNext) { const k = R.sysNext; R.sysNext = null; if (k === "ghost") { enterGhost(); banner("【系統】打倒幽幽之王才能撤離"); } else enterFloor(R.depth + 1); return true; }
  const fight = !G.room.cleared && G.enemies.some((e) => !e.dead);
  if (fight !== SYS.fight) { SYS.fight = fight; try { if (fight) localStorage.setItem(SYS_FIGHT, String(R.seed)); else localStorage.removeItem(SYS_FIGHT); } catch { } }
  const m = R.sysM; if (!m || m.st) return false;
  const bossRoom = G.room.type === "boss", bossAlive = bossRoom && G.enemies.some((e) => e.boss && !e.dead);
  if (m.id === "kills") { if (R.kills - m.k0 >= m.n) sysMissionDone(m); }
  else if (m.id === "elites") { if ((R.st?.elites || 0) - m.e0 >= m.n) sysMissionDone(m); }
  else if (m.id === "rooms") { const [a, b] = sysRooms(); if (b > 0 && a >= b) sysMissionDone(m); }
  else if (m.id === "bossFast") { if (bossAlive && m.t0 < 0) m.t0 = R.t; if (m.t0 >= 0) { if (bossRoom && G.room.cleared) sysMissionDone(m); else if (R.t - m.t0 > m.n) sysMissionFail(m); } }
  else { if (bossAlive) m.seen = 1; if (m.hits > m.n) sysMissionFail(m); else if (m.seen && bossRoom && G.room.cleared) sysMissionDone(m); }
  return false;
}
// 幽幽之王倒下（07_enemies bossDown 呼叫）：這一輪完成，補 1 條命（不超過上限）
function sysGhostDown() {
  const R = G.R, p = G.ME; R.sysLoops = (R.sysLoops || 0) + 1;
  const add = sysLives(p) < (DF().lifeCap ?? 5) ? DATA.sysMode.ghostLife : 0; if (add) p.revive = (Number(p.revive) || 0) + add;
  setTimeout(() => { if (G.R === R && G.state === "play") banner(`【系統】第 ${R.sysLoops} 輪完成${add ? `，補 ${add} 條命` : ""}：走進傳送門可以撤離，或繼續下一輪`); }, 2800);
}
// 傳送門（11_panels floorDone 呼叫）：前三關直接往下，第三關後強制進幽幽之境，只有幽幽之境可以撤離
function sysFloorDone() {
  const R = G.R;
  if (R.floor < 4) { R.sysNext = R.floor === 3 ? "ghost" : "floor"; return; }   // 4＝幽幽之境、5＝失序世界：都可以撤離
  const box = $("extractBody"); box.innerHTML = ""; const bank = Math.floor(R.crystals), hold = Math.floor(R.hold || 0);
  $("extractInfo").textContent = `【系統】第 ${R.sysLoops} 輪完成。撤離：帶走這一局的 ${bank} 結晶${hold ? `，扣押的 ${hold} 結晶也還給你` : ""}。繼續：回到第一關開始下一輪，怪物更強；倒下就全部歸零。`;
  const go = document.createElement("button"); go.className = "card safe"; go.innerHTML = `<div class="ic">⇧</div><b>撤離</b><span>帶走 ${bank} 結晶${hold ? `，拿回扣押的 ${hold} 結晶` : ""}，結束這一局</span>`; go.onclick = () => endRun(false, true); box.appendChild(go);
  const c = document.createElement("button"); c.className = "card risk"; c.innerHTML = `<div class="ic">∞</div><b>繼續下一輪</b><span>前往第 ${R.depth + 1} 層（第 ${R.loop + 2} 輪）：天賦和結晶都保留，怪物更強</span><span style="color:#ff9a9a">倒下：${bank + hold} 結晶全部歸零</span>`; c.onclick = () => { setState("play"); enterFloor(R.depth + 1); }; box.appendChild(c);
  if (riftAvail()) { const g = document.createElement("button"); g.className = "card risk"; g.style.borderColor = "#dfe6ff"; g.innerHTML = `<div class="ic">⟁</div><b>進入失序世界</b><span>幽幽之王倒下的地方裂開了一道縫：空間、時間、法則都不正常，最深處是「不存在之物」。打完一樣可以撤離或繼續下一輪</span><span style="color:#ff9a9a">倒下：${bank + hold} 結晶全部歸零</span>`; g.onclick = () => { setState("play"); enterRift(); }; box.appendChild(g); }   // 12-15 主人：系統模式也能進失序世界
  setState("extract");
}
function sysPortalTxt() { const f = G.R.floor; return f >= 4 ? "傳送門：撤離，或繼續下一輪" : f === 3 ? "傳送門：前往幽幽之境（打倒幽幽之王才能撤離）" : "傳送門：前往下一層（系統模式不能在這裡撤離）"; }
// 繼續上一局（04_run resumeRun 呼叫）：上次是在戰鬥中離開的 → 扣 1 條命；沒有命了＝倒下
function sysResume(p) {
  let f = null; try { f = localStorage.getItem(SYS_FIGHT); localStorage.removeItem(SYS_FIGHT); } catch { }
  SYS.fight = false; G.R.sysNext = null;
  if (f !== String(G.R.seed)) return;
  if ((Number(p.revive) || 0) > 0) { p.revive = Number(p.revive) - 1; G.R.sysWarn = 1; } else G.R.sysDead = 1;
}
function sysResumeAfter() {
  const R = G.R; if (!R?.sys) return;
  if (R.sysDead) { endRun(false, false); return; }
  if (R.sysWarn) { delete R.sysWarn; saveRun(); setTimeout(() => { if (G.R === R && G.state === "play") banner(`【系統】上次在戰鬥中離開：扣 1 條命（還剩 ${sysLives(G.ME)} 條）`); }, 2800); }
}
// 結算（11_panels endRun 呼叫）：本機版自己處理扣押的結晶；有伺服器的版本由伺服器算
function sysEnd(extracted) {
  try { localStorage.removeItem(SYS_FIGHT); } catch { } SYS.fight = null;
  if (ACC.on) return;
  if (extracted) { meta.crystals = Math.min(DATA.crystalCap.hold, (meta.crystals || 0) + (meta.sysHold || 0)); meta.bestSys = Math.max(meta.bestSys ?? 0, G.R.sysLoops || 0); }
  meta.sysHold = 0;
}
// 開新的一局會蓋掉存檔：上一局如果是系統模式＝放棄（扣押的結晶拿不回來），告訴伺服器那一局結束了
function sysAbandon(s) {
  if (!s?.R?.sys) return;
  try { localStorage.removeItem(SYS_FIGHT); } catch { }
  if (!ACC.on) { meta.sysHold = 0; saveNow(); return; }
  if (ACC.ok && s.R.sid) api("end", { run: s.R.sid, got: 0, depth: s.R.depth || 1, floor: Math.min(4, s.R.floor || 1), win: false, endless: true, sys: 1 }).catch(() => { });
}
// HUD 下方一行：幾條命＋這關的系統任務
function sysHudTxt() {
  const R = G.R; if (!R?.sys || !G.ME) return null;
  const m = R.sysM, lives = `命 ×${sysLives(G.ME)}`;
  if (!m) return { t: lives, c: "#5af0ff" };
  if (m.st === 1) return { t: `${lives}　【系統任務】完成`, c: "#8affc8" };
  if (m.st === 2) return { t: `${lives}　【系統任務】失敗`, c: "#ff9a9a" };
  const pg = sysProgTxt(m);
  return { t: `${lives}　【系統任務】${sysMissionTxt(m)}${pg ? `（${pg}）` : ""}　獎勵：${sysRewardTxt(m)}`, c: "#5af0ff" };
}
export { SYS, sysAbandon, sysBossN, sysCanStart, sysEnd, sysFloorDone, sysGate, sysGhostDown, sysHit, sysHudTxt, sysMissionNew, sysOn, sysPortalTxt, sysResume, sysResumeAfter, sysSetup, sysTick };
