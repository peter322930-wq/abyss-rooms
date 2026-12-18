import { $, G, VH, VW, ctlScale, cv, isTouch, stickOnRight } from './00_setup.js';
import { NET, netSend } from './12_net.js';
import { doAct } from './08_player.js';
import { panelBack, renderLobby, setState, togglePause } from './11_panels.js';
import { readLocalInput } from './13_update.js';
import { hubActive } from './17_hub.js';
// ---------------------------------------------------------------- input
const keys = new Set();
// 記住游標在畫面上的位置，取樣時才換成房間座標。鏡頭平移或縮放時，不用晃動滑鼠也能瞄準游標下方。
const mouse = {
  vx: VW / 2, vy: VH / 2, down: false,
  get x() { const c = G.cam; return c?.on ? c.x + this.vx / c.z : this.vx; },
  get y() { const c = G.cam; return c?.on ? c.y + this.vy / c.z : this.vy; }
};
G.usingMouse = !isTouch;
// 11-29 fix: read the PHYSICAL key (e.code). With the Bopomofo IME on, e.key is "ㄋ"/"Process" instead of "s", so a key could go
// down as one name and up as another and stay "held" forever (S seemed to move up / sideways). Also drop every held key on blur.
const CODE = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", KeyJ: "j", KeyR: "r", Space: " ", Escape: "escape", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
const keyName = (e) => CODE[e.code] ?? (e.key || "").toLowerCase();
const typingTarget = (el) => el instanceof Element && !!el.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])");
// 僅取消自己的輸入。序號讓房主也能略過比取消事件更晚到達的舊按鍵。
function cancelLocalRoll() {
  G.rollIntents?.delete(G.ME);
  if (NET.role === "guest" && NET.rollSent) {
    NET.rollSent = false;
    netSend({ t: "rollCancel", rs: ++NET.rollSeq });
  }
}
// 方向鍵／搖桿剛轉向就翻滾時，上一幀的移動方向可能還沒更新。沿用每幀輸入的死區、詛咒反向和滑鼠瞄準。
function pressRoll() {
  if (!G.ME?.inp || G.state !== "play") return;
  const input = readLocalInput(G.ME), len = Math.hypot(input.mx, input.my);
  const aim = input.hasAim ? input.aim : G.ME.aim;
  const dir = len ? { mx: input.mx / len, my: input.my / len } : { mx: Math.cos(aim), my: Math.sin(aim) };
  doAct("roll", dir);
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target) || G.mapBig) return;
  const k = keyName(e);
  if (G.state === "play" || hubActive()) {
    if (CODE[e.code] || k === " ") e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
  } else if (e.repeat) return;
  if (G.state === "play") {
    if (k === "q") doAct("swap");
    if (k === "e") doAct("use");
    if (k === "r") doAct("skill");
    if (k === " ") pressRoll();
    if (k === "escape") togglePause();
  } else if (G.state === "pause" && k === "escape") togglePause();
  else if ((G.state === "journal" || G.state === "ach") && k === "escape") panelBack();
  else if (G.state === "skins" && k === "escape") { renderLobby(); setState("lobby"); }
});
addEventListener("keyup", (e) => keys.delete(keyName(e)), true);
const releaseAll = () => { cancelLocalRoll(); keys.clear(); mouse.down = false; resetTouch(); };
for (const name of ["blur", "orientationchange", "pagehide"]) addEventListener(name, releaseAll);
document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
// 同一版面重用矩形，避免高回報率滑鼠每次移動都要求瀏覽器重排。
let mouseRect = null, mouseClientX = null, mouseClientY = null;
addEventListener("resize", () => {
  mouseRect = null;
  if (G.usingMouse && mouseClientX !== null) requestAnimationFrame(() => {
    if (!mouseRect && G.usingMouse) pointMouse({ clientX: mouseClientX, clientY: mouseClientY });
  });
});
function pointMouse(e) {
  const r = mouseRect || cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  mouseRect = r; mouseClientX = e.clientX; mouseClientY = e.clientY;
  mouse.vx = (e.clientX - r.left) / r.width * VW;
  mouse.vy = (e.clientY - r.top) / r.height * VH;
  G.usingMouse = true;
}
// 擋下手機點選面板產生的模擬滑鼠事件。無法識別來源的瀏覽器才用 1 秒冷卻，避免觸控筆電切回實體滑鼠時失靈。
let lastTouch = -1e9;
const fakeMouse = (e) => e.sourceCapabilities?.firesTouchEvents ?? performance.now() - lastTouch < 1000;
addEventListener("touchstart", () => { lastTouch = performance.now(); G.usingMouse = false; mouse.down = false; }, { capture: true, passive: true });
for (const name of ["touchend", "touchcancel"]) addEventListener(name, () => { lastTouch = performance.now(); }, { capture: true, passive: true });
addEventListener("mousemove", (e) => {
  if (fakeMouse(e)) return;
  // 滑鼠在視窗外放開，回到頁面時補上可能漏掉的 mouseup。
  if (e.isTrusted && !(e.buttons & 1)) mouse.down = false;
  pointMouse(e);
});
cv.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || fakeMouse(e) || G.state !== "play" || G.mapBig) return;
  pointMouse(e); mouse.down = true;
});
addEventListener("mouseup", (e) => { if (e.button === 0 && !fakeMouse(e)) mouse.down = false; }, true);
// touch: left half = floating joystick, buttons on the right
const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }; const touchBtn = { fire: false };
const stickEl = $("stick"), knobEl = $("knob"), fireFingers = new Set();
// 12-03 主人：有些手機會「斷觸控」→ ①切出去／系統手勢取消觸控時全部放開 ②搖桿記著已經不存在的手指就重置 ③射擊鍵用「還有沒有手指在上面」判斷（兩指按、滑出通知都不會卡住或斷火）
function resetStick() { stick.id = null; stick.dx = stick.dy = 0; if (stickEl) stickEl.style.display = "none"; }
function resetTouch() { resetStick(); fireFingers.clear(); touchBtn.fire = false; }
const onBtn = (t, sel) => !!t.target?.closest?.(sel);
// 不假設每次都能收到 touchend，下一個事件以目前仍按住的手指校正。不能讓舊手指在暫停恢復後重新開火。
function reconcileTouches(e) {
  if (stick.id === null && !touchBtn.fire) return;
  const active = id => {
    for (const t of e.touches) if (t.identifier === id) return true;
    return false;
  };
  if (stick.id !== null && !active(stick.id)) resetStick();
  for (const id of fireFingers) if (!active(id)) fireFingers.delete(id);
  touchBtn.fire = fireFingers.size > 0;
}
document.addEventListener("touchstart", (e) => {
  reconcileTouches(e);
  if (G.mapBig || (G.state !== "play" && !hubActive())) return;
  for (const t of e.changedTouches) {
    if (onBtn(t, ".btn,.panel,.hubModal,.hb,#btnTut,#bigMap,input,textarea,select,button")) continue;   // 12-06 大廳廣場的視窗／按鈕不起搖桿
    if ((stickOnRight() ? t.clientX >= innerWidth * 0.5 : t.clientX < innerWidth * 0.5) && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.dx = stick.dy = 0; stickEl.style.display = "block"; stickEl.style.left = t.clientX - 60 + "px"; stickEl.style.top = t.clientY - 60 + "px"; knobEl.style.transform = "translate(0px,0px)"; }
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  reconcileTouches(e);
  for (const t of e.changedTouches) if (t.identifier === stick.id) {
    const dx = t.clientX - stick.ox, dy = t.clientY - stick.oy, m = Math.hypot(dx, dy), R = 55 * ctlScale();
    // 方向用原始向量，只有搖桿圓點要限制在圈內。超過半徑後仍然全速。
    const visual = R / Math.max(R, m);
    // 11-30 死區 15%（手指輕微抖動不會亂走）＋輕微曲線（小幅推＝慢慢走，推到底＝全速）
    const n = Math.min(1, m / R), DZ = 0.15, o = n <= DZ ? 0 : Math.pow((n - DZ) / (1 - DZ), 1.25);
    stick.dx = m ? dx / m * o : 0; stick.dy = m ? dy / m * o : 0;
    knobEl.style.transform = `translate(${dx * visual}px,${dy * visual}px)`;
  }
}, { passive: true });
for (const name of ["touchend", "touchcancel"]) document.addEventListener(name, reconcileTouches, { capture: true, passive: true });
document.addEventListener("touchcancel", (e) => {
  for (const t of e.changedTouches) if (onBtn(t, "#bRoll")) cancelLocalRoll();
}, { capture: true, passive: true });
function holdBtn(id, on) {
  const b = $(id);
  b.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (G.state === "play" && !G.mapBig) on(e);
  }, { passive: false });
  b.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || fakeMouse(e) || G.state !== "play" || G.mapBig) return;
    e.preventDefault();
    if (id === "bFire") mouse.down = true;
    else on();
  });
}
holdBtn("bFire", (e) => {
  for (const t of e.changedTouches) if (onBtn(t, "#bFire")) fireFingers.add(t.identifier);
  touchBtn.fire = fireFingers.size > 0;
});
holdBtn("bRoll", pressRoll); holdBtn("bSwap", () => doAct("swap")); holdBtn("bUse", () => doAct("use")); holdBtn("bPause", () => togglePause()); if ($("bSkill")) holdBtn("bSkill", () => doAct("skill"));

export { keys, mouse, releaseAll, stick, touchBtn, typingTarget };
