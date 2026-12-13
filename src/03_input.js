import { $, G, VH, VW, ctlScale, cv, isTouch, stickOnRight } from './00_setup.js';
import { doAct } from './08_player.js';
import { panelBack, renderLobby, setState, togglePause } from './11_panels.js';
// ---------------------------------------------------------------- input
const keys = new Set(); const mouse = { x: VW / 2, y: VH / 2, down: false }; G.usingMouse = !isTouch;
// 11-29 fix: read the PHYSICAL key (e.code). With the Bopomofo IME on, e.key is "ㄋ"/"Process" instead of "s", so a key could go
// down as one name and up as another and stay "held" forever (S seemed to move up / sideways). Also drop every held key on blur.
const CODE = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", KeyJ: "j", KeyR: "r", Space: " ", Escape: "escape", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
const keyName = (e) => CODE[e.code] ?? (e.key || "").toLowerCase();
addEventListener("keydown", (e) => { if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])")) return;
  const k = keyName(e); if (CODE[e.code] || k === " ") e.preventDefault(); if (e.repeat) return; keys.add(k); if (G.state === "play") { if (k === "q") doAct("swap"); if (k === "e") doAct("use"); if (k === "r") doAct("skill"); if (k === " ") doAct("roll"); if (k === "escape") togglePause(); } else if (G.state === "pause" && k === "escape") togglePause(); else if ((G.state === "journal" || G.state === "ach") && k === "escape") panelBack(); else if (G.state === "skins" && k === "escape") { renderLobby(); setState("lobby"); } });
addEventListener("keyup", (e) => keys.delete(keyName(e)));
const releaseAll = () => { keys.clear(); mouse.down = false; resetTouch(); };
addEventListener("blur", releaseAll);
addEventListener("orientationchange", releaseAll); document.addEventListener("visibilitychange", () => { if (document.hidden) releaseAll(); });
function toView(e) { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH, C = G.cam; return C?.on ? { x: C.x + x / C.z, y: C.y + y / C.z } : { x, y }; }   // 12-05 鏡頭跟隨：螢幕座標換回房間座標
// 11-29 fix: after tapping a panel button (relic / extract after the boss) the browser fires a fake "mouse" event at the tap point
// once the panel closes; that switched a phone to mouse-aim and the player kept facing that spot (top-right). Mouse events within
// 1 s of a touch are ignored and any touch goes back to auto-aim. The mouse position is tracked over the whole page so it is never stale.
let lastTouch = -1e9; const fakeMouse = () => performance.now() - lastTouch < 1000;
addEventListener("touchstart", () => { lastTouch = performance.now(); G.usingMouse = false; mouse.down = false; }, { capture: true, passive: true });
addEventListener("touchend", () => { lastTouch = performance.now(); }, { capture: true, passive: true });
addEventListener("mousemove", (e) => { if (fakeMouse()) return; const p = toView(e); mouse.x = p.x; mouse.y = p.y; G.usingMouse = true; });
cv.addEventListener("mousedown", (e) => { if (fakeMouse()) return; const p = toView(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; G.usingMouse = true; });
addEventListener("mouseup", () => { mouse.down = false; touchBtn.fire = false; });
// touch: left half = floating joystick, buttons on the right
const stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 }; const touchBtn = { fire: false };
const stickEl = $("stick"), knobEl = $("knob");
// 12-03 主人：有些手機會「斷觸控」→ ①切出去／系統手勢取消觸控時全部放開 ②搖桿記著已經不存在的手指就重置 ③射擊鍵用「還有沒有手指在上面」判斷（兩指按、滑出通知都不會卡住或斷火）
function resetTouch() { stick.id = null; stick.dx = stick.dy = 0; if (stickEl) stickEl.style.display = "none"; touchBtn.fire = false; }
const onBtn = (t, sel) => !!t.target?.closest?.(sel);
document.addEventListener("touchstart", (e) => {
  if (stick.id !== null && ![...e.touches].some((t) => t.identifier === stick.id)) { stick.id = null; stick.dx = stick.dy = 0; }   /* 搖桿的手指已經不在了（漏掉 touchend）＝重置 */
  for (const t of e.changedTouches) {
    if (onBtn(t, ".btn,.panel,.hubModal,.hb,#btnTut,input,textarea,select,button")) continue;   // 12-06 大廳廣場的視窗／按鈕不起搖桿
    if ((stickOnRight() ? t.clientX >= innerWidth * 0.5 : t.clientX < innerWidth * 0.5) && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.dx = stick.dy = 0; stickEl.style.display = "block"; stickEl.style.left = t.clientX - 60 + "px"; stickEl.style.top = t.clientY - 60 + "px"; knobEl.style.transform = "translate(0px,0px)"; }
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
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
const endTouch = (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.id = null; stick.dx = stick.dy = 0; stickEl.style.display = "none"; } if (touchBtn.fire && ![...e.touches].some((t) => onBtn(t, "#bFire"))) touchBtn.fire = false; };
document.addEventListener("touchend", endTouch); document.addEventListener("touchcancel", endTouch);
function holdBtn(id, on, off) { const b = $(id); b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); }, { passive: false }); b.addEventListener("touchend", (e) => { e.preventDefault(); if (!e.targetTouches.length) off?.(); }); b.addEventListener("touchcancel", (e) => { if (!e.targetTouches.length) off?.(); }); b.addEventListener("mousedown", (e) => { e.preventDefault(); on(); }); b.addEventListener("mouseup", () => off?.()); }
holdBtn("bFire", () => { touchBtn.fire = true; }, () => { touchBtn.fire = false; });
holdBtn("bRoll", () => doAct("roll")); holdBtn("bSwap", () => doAct("swap")); holdBtn("bUse", () => doAct("use")); holdBtn("bPause", () => togglePause()); if ($("bSkill")) holdBtn("bSkill", () => doAct("skill"));

export { keys, mouse, releaseAll, stick, touchBtn };
